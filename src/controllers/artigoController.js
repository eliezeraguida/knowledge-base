// POST /api/artigos — cadastro estruturado de artigos.
//
// Fluxo: valida o corpo -> grava no PostgreSQL em uma transação (artigoService) ->
// indexa no Typesense depois do COMMIT (indexacaoTypesense) -> responde 201 com o artigo.
// Falha no Typesense não desfaz o cadastro: a resposta informa "indexacao.status = pendente".

import { criarArtigo, ErroCadastro } from '../services/artigoService.js';
import { buscarArtigoPorId } from '../services/buscaService.js';
import { indexarArtigos } from '../services/indexacaoTypesense.js';
import { validarArtigo } from '../validacoes/artigo.js';

const TEMPO_LIMITE_INDEXACAO_MS = 10000;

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
    const { dados, erros } = validarArtigo(req.body);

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
