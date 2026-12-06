// Cadastro de artigos no PostgreSQL (POST /api/artigos e, futuramente, importação por JSON).
//
// gravarArtigo grava um artigo usando um cliente com transação já aberta por quem chama;
// criarArtigo abre a própria transação para um único artigo e usa gravarArtigo.
// O artigo, as tags novas e os relacionamentos são gravados em UMA transação:
// qualquer erro provoca ROLLBACK e nada fica gravado. A indexação no Typesense é feita
// depois do COMMIT, pelo controller, e nunca desfaz o cadastro (decisão D-002).

import { pool } from '../config/database.js';

// Erro de regra de negócio com status HTTP definido (tratado pelo controller).
export class ErroCadastro extends Error {
    constructor(status, mensagem, detalhes = {}) {
        super(mensagem);
        this.status = status;
        this.detalhes = detalhes;
    }
}

// Slug a partir do título: sem acentos, minúsculo, palavras separadas por hífen.
// Limite de 220 caracteres, conforme a coluna artigos.slug.
export function gerarSlug(titulo) {
    return titulo
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 220)
        .replace(/-+$/g, '');
}

// Localiza registros por chave natural, sem diferenciar maiúsculas.
// Devolve { ids, inexistentes }.
async function localizar(cliente, tabela, coluna, valores) {
    const resultado = await cliente.query(
        `SELECT id, lower(${coluna}) AS chave FROM ${tabela} WHERE lower(${coluna}) = ANY($1::text[])`,
        [valores.map(v => v.toLowerCase())]
    );
    const encontrados = new Map(resultado.rows.map(linha => [linha.chave, linha.id]));

    return {
        ids: valores.map(v => encontrados.get(v.toLowerCase())).filter(Boolean),
        inexistentes: valores.filter(v => !encontrados.has(v.toLowerCase()))
    };
}

// Grava um artigo e seus relacionamentos usando o cliente recebido, que já deve estar
// dentro de uma transação (BEGIN feito por quem chama). Não faz BEGIN, COMMIT, ROLLBACK
// nem libera o cliente: em caso de erro, quem chama deve fazer o ROLLBACK.
// "dados" já foi validado: { titulo, resumo, conteudo, status, autores[], categorias[], tags[] }.
// Devolve { id, slug, tagsCriadas }.
export async function gravarArtigo(cliente, dados) {
    // 2. Autores (por e-mail) e categorias (por nome) precisam existir
    const autores = await localizar(cliente, 'autores', 'email', dados.autores);
    const categorias = await localizar(cliente, 'categorias', 'nome', dados.categorias);

    if (autores.inexistentes.length || categorias.inexistentes.length) {
        throw new ErroCadastro(422, 'Autor ou categoria inexistente.', {
            autores_inexistentes: autores.inexistentes,
            categorias_inexistentes: categorias.inexistentes
        });
    }

    // 3. Slug gerado a partir do título
    const slug = gerarSlug(dados.titulo);

    // 4. Artigo (o índice único LOWER(slug) impede duplicidade, inclusive em cadastros simultâneos)
    let id;
    try {
        const inserido = await cliente.query(
            `INSERT INTO artigos (titulo, slug, resumo, conteudo, status)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING id`,
            [dados.titulo, slug, dados.resumo, dados.conteudo, dados.status]
        );
        id = inserido.rows[0].id;
    } catch (erro) {
        if (erro.code === '23505') {
            throw new ErroCadastro(409, 'Já existe um artigo com o mesmo slug.', { slug });
        }
        throw erro;
    }

    // 5. Tags: cria as inexistentes (unicidade por LOWER(nome)) e obtém os ids de todas
    let tagsCriadas = [];
    let idsTags = [];

    if (dados.tags.length > 0) {
        const criadas = await cliente.query(
            `INSERT INTO tags (nome)
             SELECT unnest($1::text[])
             ON CONFLICT ((lower(nome))) DO NOTHING
             RETURNING nome`,
            [dados.tags]
        );
        tagsCriadas = criadas.rows.map(linha => linha.nome);

        const tags = await localizar(cliente, 'tags', 'nome', dados.tags);
        idsTags = tags.ids;
    }

    // 6. Relacionamentos
    await cliente.query(
        'INSERT INTO artigo_autores (artigo_id, autor_id) SELECT $1, unnest($2::bigint[])',
        [id, autores.ids]
    );
    await cliente.query(
        'INSERT INTO artigo_categorias (artigo_id, categoria_id) SELECT $1, unnest($2::bigint[])',
        [id, categorias.ids]
    );
    if (idsTags.length > 0) {
        await cliente.query(
            'INSERT INTO artigo_tags (artigo_id, tag_id) SELECT $1, unnest($2::bigint[])',
            [id, idsTags]
        );
    }

    return { id: String(id), slug, tagsCriadas };
}

// Cadastro de um único artigo em uma transação própria (POST /api/artigos).
// Devolve { id, slug, tagsCriadas }.
export async function criarArtigo(dados) {
    const cliente = await pool.connect();

    try {
        // 1. Inicia a transação
        await cliente.query('BEGIN');

        // 2 a 6. Autores, categorias, slug, artigo, tags e relacionamentos
        const criado = await gravarArtigo(cliente, dados);

        // 7. Confirma (os gatilhos adiados conferem autor e categoria obrigatórios aqui)
        await cliente.query('COMMIT');

        return criado;

    } catch (erro) {
        await cliente.query('ROLLBACK').catch(() => {});
        throw erro;

    } finally {
        cliente.release();
    }
}
