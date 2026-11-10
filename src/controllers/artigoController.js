// POST /api/artigos — cadastro estruturado de artigos.
//
// Fluxo: valida o corpo -> grava no PostgreSQL em uma transação (artigoService) ->
// indexa no Typesense depois do COMMIT (indexacaoTypesense) -> responde 201 com o artigo.
// Falha no Typesense não desfaz o cadastro: a resposta informa "indexacao.status = pendente".

import { criarArtigo, gerarSlug, ErroCadastro } from '../services/artigoService.js';
import { buscarArtigoPorId } from '../services/buscaService.js';
import { indexarArtigos } from '../services/indexacaoTypesense.js';

const STATUS_VALIDOS = ['publicado', 'rascunho', 'arquivado'];
const CAMPOS_ACEITOS = ['titulo', 'resumo', 'conteudo', 'status', 'autores', 'categorias', 'tags'];
const MAXIMO_ITENS = 20;
const TEMPO_LIMITE_INDEXACAO_MS = 10000;

// Limites do schema (database/schema/01_schema.sql)
const LIMITES = { titulo: 200, autor: 254, categoria: 100, tag: 50 };

function textoObrigatorio(valor, campo, limite, erros) {
    if (typeof valor !== 'string' || !valor.trim()) {
        erros.push(`"${campo}" é obrigatório e deve ser um texto não vazio.`);
        return null;
    }
    const texto = valor.trim();
    if (limite && texto.length > limite) {
        erros.push(`"${campo}" deve ter no máximo ${limite} caracteres (recebido: ${texto.length}).`);
    }
    if (texto.includes('\u0000')) {
        erros.push(`"${campo}" contém caractere nulo.`);
    }
    return texto;
}

// Lista de textos sem repetição (sem diferenciar maiúsculas), mantendo a primeira grafia.
function listaDeTextos(valor, campo, { obrigatoria, limite }, erros) {
    if (valor === undefined && !obrigatoria) {
        return [];
    }
    if (!Array.isArray(valor)) {
        erros.push(`"${campo}" deve ser uma lista${obrigatoria ? ' com ao menos um item' : ''}.`);
        return [];
    }

    const itens = [];
    const vistos = new Set();

    for (const item of valor) {
        if (typeof item !== 'string' || !item.trim()) {
            erros.push(`"${campo}" deve conter apenas textos não vazios.`);
            return [];
        }
        const texto = item.trim();
        if (texto.length > limite) {
            erros.push(`Cada item de "${campo}" deve ter no máximo ${limite} caracteres ("${texto.slice(0, 30)}...").`);
            return [];
        }
        if (!vistos.has(texto.toLowerCase())) {
            vistos.add(texto.toLowerCase());
            itens.push(texto);
        }
    }

    if (obrigatoria && itens.length === 0) {
        erros.push(`"${campo}" deve ter ao menos um item.`);
    }
    if (itens.length > MAXIMO_ITENS) {
        erros.push(`"${campo}" aceita no máximo ${MAXIMO_ITENS} itens.`);
    }

    return itens;
}

// Valida o corpo da requisição. Devolve { dados } ou { erros }.
function validarCorpo(corpo) {
    if (corpo === null || typeof corpo !== 'object' || Array.isArray(corpo)) {
        return { erros: ['Envie um objeto JSON no corpo da requisição (Content-Type: application/json).'] };
    }

    const erros = [];

    const desconhecidos = Object.keys(corpo).filter(campo => !CAMPOS_ACEITOS.includes(campo));
    if (desconhecidos.length > 0) {
        erros.push(`Campo(s) não aceito(s): ${desconhecidos.join(', ')}. Campos aceitos: ${CAMPOS_ACEITOS.join(', ')}.`);
    }

    const titulo = textoObrigatorio(corpo.titulo, 'titulo', LIMITES.titulo, erros);
    const resumo = textoObrigatorio(corpo.resumo, 'resumo', null, erros);
    const conteudo = textoObrigatorio(corpo.conteudo, 'conteudo', null, erros);

    let status = 'rascunho';
    if (corpo.status !== undefined) {
        status = typeof corpo.status === 'string' ? corpo.status.trim().toLowerCase() : '';
        if (!STATUS_VALIDOS.includes(status)) {
            erros.push(`"status" inválido. Valores aceitos: ${STATUS_VALIDOS.join(', ')}.`);
        }
    }

    const autores = listaDeTextos(corpo.autores, 'autores', { obrigatoria: true, limite: LIMITES.autor }, erros);
    const categorias = listaDeTextos(corpo.categorias, 'categorias', { obrigatoria: true, limite: LIMITES.categoria }, erros);
    const tags = listaDeTextos(corpo.tags, 'tags', { obrigatoria: false, limite: LIMITES.tag }, erros);

    if (titulo && !gerarSlug(titulo)) {
        erros.push('"titulo" precisa conter letras ou números para gerar o slug.');
    }

    if (erros.length > 0) {
        return { erros };
    }

    return { dados: { titulo, resumo, conteudo, status, autores, categorias, tags } };
}

// Indexa no Typesense com tempo limite. Nunca lança erro: devolve a situação da indexação.
async function indexar(id) {
    let temporizador;
    try {
        const relatorio = await Promise.race([
            indexarArtigos([id]),
            new Promise((_, rejeitar) => {
                temporizador = setTimeout(
                    () => rejeitar(new Error(`tempo limite de ${TEMPO_LIMITE_INDEXACAO_MS / 1000} s excedido`)),
                    TEMPO_LIMITE_INDEXACAO_MS
                );
            })
        ]);

        if (relatorio.verificacaoFinal.consistente && relatorio.importacao.falhas.length === 0) {
            return { status: 'indexado' };
        }

        return {
            status: 'pendente',
            mensagem: 'O artigo foi gravado no PostgreSQL, mas o documento do Typesense não ficou consistente. Execute: npm run sync:typesense -- --ids ' + id
        };

    } catch (erro) {
        console.error(`Indexação do artigo ${id} pendente:`, erro.message);
        return {
            status: 'pendente',
            mensagem: 'O artigo foi gravado no PostgreSQL, mas não foi possível indexá-lo no Typesense agora. Execute: npm run sync:typesense -- --ids ' + id,
            erro: erro.message
        };

    } finally {
        clearTimeout(temporizador);
    }
}

export async function criar(req, res) {
    const { dados, erros } = validarCorpo(req.body);

    if (erros) {
        return res.status(400).json({ erro: 'Corpo da requisição inválido.', detalhes: erros });
    }

    let criado;
    try {
        criado = await criarArtigo(dados);
    } catch (erro) {
        if (erro instanceof ErroCadastro) {
            return res.status(erro.status).json({ erro: erro.message, ...erro.detalhes });
        }
        if (erro.code === '23514' || erro.code === '22001') {
            return res.status(400).json({ erro: 'Os dados violam uma restrição do banco de dados.' });
        }
        if (erro.code === 'P0001' || erro.code === '23503') {
            return res.status(422).json({ erro: 'Os relacionamentos do artigo são inválidos.' });
        }
        console.error('Erro ao cadastrar artigo:', erro);
        return res.status(500).json({ erro: 'Não foi possível cadastrar o artigo. Nenhum dado foi gravado.' });
    }

    // Depois do COMMIT: indexação no Typesense (falha não desfaz o cadastro)
    const indexacao = await indexar(criado.id);

    let artigo = null;
    try {
        artigo = await buscarArtigoPorId(criado.id);
    } catch (erro) {
        console.error(`Artigo ${criado.id} criado, mas não foi possível relê-lo:`, erro.message);
    }

    return res
        .status(201)
        .location(`/api/artigos/${criado.id}`)
        .json({
            mensagem: indexacao.status === 'indexado'
                ? 'Artigo cadastrado e indexado.'
                : 'Artigo cadastrado no PostgreSQL; indexação no Typesense pendente.',
            artigo: artigo ?? { id: criado.id, slug: criado.slug },
            tags_criadas: criado.tagsCriadas,
            indexacao
        });
}
