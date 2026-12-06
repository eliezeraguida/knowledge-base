// Importação de artigos por arquivo JSON (decisão D-003).
//
// Nesta etapa: somente a PRÉVIA. O banco é consultado em uma transação READ ONLY (o próprio
// PostgreSQL recusa qualquer escrita) e nada é gravado no PostgreSQL nem no Typesense.
//
// Divisão:
//   * consultarExistentes(cliente, dados): leitura do que já existe no banco;
//   * montarPrevia(dados, existentes): classificação pura (sem banco), testável isoladamente;
//   * gerarPrevia(dados): junta as duas.
// "dados" é o resultado válido de validarImportacao (src/validacoes/importacao.js).

import { pool } from '../config/database.js';

const chave = texto => texto.toLowerCase();

// Mantém a primeira grafia de cada item, sem diferenciar maiúsculas.
function semRepeticao(textos) {
    const vistos = new Map();
    for (const texto of textos) {
        if (!vistos.has(chave(texto))) {
            vistos.set(chave(texto), texto);
        }
    }
    return [...vistos.values()];
}

function porChave(linhas, coluna) {
    return new Map(linhas.map(linha => [chave(linha[coluna]), linha]));
}

// ------------------------------------------------------------------ leitura

// Consulta, somente para leitura, os artigos (por slug), autores (por e-mail), categorias e
// tags (por nome) citados ou declarados no arquivo. Consultas parametrizadas.
export async function consultarExistentes(cliente, dados) {
    const slugs = dados.artigos.map(artigo => artigo.slug);
    const emails = semRepeticao([...dados.artigos.flatMap(a => a.autores), ...dados.autores.map(a => a.email)]);
    const categorias = semRepeticao([...dados.artigos.flatMap(a => a.categorias), ...dados.categorias.map(c => c.nome)]);
    const tags = semRepeticao(dados.artigos.flatMap(a => a.tags));
    const minusculas = lista => lista.map(chave);

    const artigos = await cliente.query(
        'SELECT id::text AS id, titulo, slug FROM artigos WHERE lower(slug) = ANY($1::text[])',
        [minusculas(slugs)]
    );
    const autores = await cliente.query(
        'SELECT id::text AS id, nome, email FROM autores WHERE lower(email) = ANY($1::text[])',
        [minusculas(emails)]
    );
    const cats = await cliente.query(
        'SELECT id::text AS id, nome, descricao FROM categorias WHERE lower(nome) = ANY($1::text[])',
        [minusculas(categorias)]
    );
    const tagsExistentes = await cliente.query(
        'SELECT id::text AS id, nome FROM tags WHERE lower(nome) = ANY($1::text[])',
        [minusculas(tags)]
    );

    return {
        artigos: porChave(artigos.rows, 'slug'),
        autores: porChave(autores.rows, 'email'),
        categorias: porChave(cats.rows, 'nome'),
        tags: porChave(tagsExistentes.rows, 'nome')
    };
}

// ------------------------------------------------------------- classificação

// Classifica o conteúdo do arquivo a partir do que já existe. Função pura.
// "existentes": { artigos, autores, categorias, tags }, cada um um Map com chave em minúsculas
// (slug, e-mail, nome, nome). Devolve { erros } ou { previa }.
export function montarPrevia(dados, existentes) {
    const erros = [];
    const avisos = [];

    // 1. Artigos: slug existente -> ignorado (nunca sobrescrito); os demais seriam criados
    const artigosCriar = [];
    const artigosIgnorar = [];
    dados.artigos.forEach((artigo, i) => {
        const posicao = `artigos[${i}]`;
        const existente = existentes.artigos.get(chave(artigo.slug));
        if (existente) {
            artigosIgnorar.push({
                posicao, titulo: artigo.titulo, slug: artigo.slug,
                motivo: 'Já existe um artigo com o mesmo slug.',
                artigo_existente: { id: existente.id, titulo: existente.titulo }
            });
        } else {
            artigosCriar.push({ posicao, titulo: artigo.titulo, slug: artigo.slug, status: artigo.status, artigo });
        }
    });

    // 2. Autores e categorias citados pelos artigos que seriam criados ("usados")
    const declaradosAutores = porChave(dados.autores, 'email');
    const declaradasCategorias = porChave(dados.categorias, 'nome');

    const autoresCriar = [];
    const autoresReaproveitar = [];
    const categoriasCriar = [];
    const categoriasReaproveitar = [];
    const autoresUsados = new Set();
    const categoriasUsadas = new Set();

    for (const { posicao, artigo } of artigosCriar) {
        const ausentesAutores = [];
        for (const email of artigo.autores) {
            const k = chave(email);
            if (autoresUsados.has(k)) continue;
            if (existentes.autores.has(k)) {
                autoresUsados.add(k);
                const { id, nome, email: emailBanco } = existentes.autores.get(k);
                autoresReaproveitar.push({ id, nome, email: emailBanco });
            } else if (declaradosAutores.has(k)) {
                autoresUsados.add(k);
                const { nome, email: emailArquivo } = declaradosAutores.get(k);
                autoresCriar.push({ nome, email: emailArquivo });
            } else {
                ausentesAutores.push(email);
            }
        }
        if (ausentesAutores.length) {
            erros.push(`"${posicao}.autores" cita autor não cadastrado e não declarado em "autores": ${ausentesAutores.join(', ')}.`);
        }

        const ausentesCategorias = [];
        for (const nome of artigo.categorias) {
            const k = chave(nome);
            if (categoriasUsadas.has(k)) continue;
            if (existentes.categorias.has(k)) {
                categoriasUsadas.add(k);
                const { id, nome: nomeBanco } = existentes.categorias.get(k);
                categoriasReaproveitar.push({ id, nome: nomeBanco });
            } else if (declaradasCategorias.has(k)) {
                categoriasUsadas.add(k);
                categoriasCriar.push({ nome: declaradasCategorias.get(k).nome });
            } else {
                ausentesCategorias.push(nome);
            }
        }
        if (ausentesCategorias.length) {
            erros.push(`"${posicao}.categorias" cita categoria não cadastrada e não declarada em "categorias": ${ausentesCategorias.join(', ')}.`);
        }
    }

    if (erros.length > 0) {
        return { erros };
    }

    // 3. Declarações: já existentes (reaproveitadas sem atualizar) ou não usadas (não criadas)
    for (const autor of dados.autores) {
        const k = chave(autor.email);
        const noBanco = existentes.autores.get(k);
        if (!autoresUsados.has(k)) {
            avisos.push(`Autor declarado e não usado por nenhum artigo que será criado: ${autor.email} (não será criado).`);
        } else if (noBanco && noBanco.nome !== autor.nome) {
            avisos.push(`Autor ${noBanco.email} já existe com o nome "${noBanco.nome}"; o nome do arquivo ("${autor.nome}") será ignorado.`);
        }
    }
    for (const categoria of dados.categorias) {
        const k = chave(categoria.nome);
        const noBanco = existentes.categorias.get(k);
        if (!categoriasUsadas.has(k)) {
            avisos.push(`Categoria declarada e não usada por nenhum artigo que será criado: ${categoria.nome} (não será criada).`);
        } else if (noBanco && categoria.descricao !== null && (noBanco.descricao ?? '').trim() !== categoria.descricao) {
            avisos.push(`Categoria "${noBanco.nome}" já existe com outra descrição; a descrição do arquivo será ignorada.`);
        }
    }

    // 4. Tags dos artigos que seriam criados: existentes são reaproveitadas, as demais criadas
    const tagsCriar = [];
    const tagsReaproveitar = [];
    for (const tag of semRepeticao(artigosCriar.flatMap(({ artigo }) => artigo.tags))) {
        const existente = existentes.tags.get(chave(tag));
        if (existente) {
            tagsReaproveitar.push(existente.nome);
        } else {
            tagsCriar.push(tag);
        }
    }

    const podeConfirmar = artigosCriar.length > 0;

    return {
        previa: {
            mensagem: podeConfirmar
                ? 'Prévia da importação. Nada foi gravado.'
                : 'Nenhum artigo novo será criado: todos os artigos do arquivo já existem. Nada foi gravado.',
            pode_confirmar: podeConfirmar,
            resumo: {
                artigos_a_criar: artigosCriar.length,
                artigos_ignorados: artigosIgnorar.length,
                autores_a_criar: autoresCriar.length,
                categorias_a_criar: categoriasCriar.length,
                tags_a_criar: tagsCriar.length
            },
            artigos: {
                criar: artigosCriar.map(({ artigo, ...resto }) => resto),
                ignorar: artigosIgnorar
            },
            autores: { criar: autoresCriar, reaproveitar: autoresReaproveitar },
            categorias: { criar: categoriasCriar, reaproveitar: categoriasReaproveitar },
            tags: { criar: tagsCriar, reaproveitar: tagsReaproveitar },
            avisos
        }
    };
}

// ------------------------------------------------------------------- prévia

// Gera a prévia consultando o banco em uma transação somente leitura. Devolve { erros } ou { previa }.
export async function gerarPrevia(dados) {
    const cliente = await pool.connect();
    try {
        await cliente.query('BEGIN TRANSACTION READ ONLY');
        const existentes = await consultarExistentes(cliente, dados);
        return montarPrevia(dados, existentes);
    } finally {
        await cliente.query('ROLLBACK').catch(() => {});
        cliente.release();
    }
}
