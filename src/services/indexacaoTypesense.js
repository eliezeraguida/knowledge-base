// Indexação dos artigos no Typesense (decisão D-002).
//
// Ponto único para preparar, serializar, importar e verificar documentos. Usado pela
// ferramenta de linha de comando (sincronizarTypesense.js, chamada também pelo Seeder) e,
// futuramente, pela API depois de cadastrar um artigo.
//
// Regras:
//   * o PostgreSQL é a fonte principal; este módulo só LÊ o banco e nunca desfaz nada nele;
//   * importar este módulo não executa sincronização nem fecha o pool de conexões;
//   * os documentos são enviados com caracteres não ASCII escapados (\uXXXX), de modo que o
//     corpo da requisição contém apenas bytes ASCII (ver D-002: dois acentos foram perdidos
//     pelo Typesense ao receber o corpo em UTF-8);
//   * toda importação pode ser seguida de verificação campo a campo contra o PostgreSQL.

import { pool } from '../config/database.js';
import typesense, { COLECAO } from '../config/typesense.js';

export const TAMANHO_LOTE = 250;

// Campos do documento comparados na verificação de consistência.
export const CAMPOS_DOCUMENTO = ['titulo', 'resumo', 'conteudo', 'status', 'criado_em', 'autores', 'categorias', 'tags'];

const SQL_DOCUMENTOS = `
    SELECT
        a.id::text AS id,
        a.titulo,
        a.resumo,
        a.conteudo,
        a.status,
        FLOOR(EXTRACT(EPOCH FROM a.criado_em))::bigint AS criado_em,

        COALESCE((
            SELECT json_agg(au.nome ORDER BY au.nome)
            FROM artigo_autores aa
            JOIN autores au ON au.id = aa.autor_id
            WHERE aa.artigo_id = a.id
        ), '[]'::json) AS autores,

        COALESCE((
            SELECT json_agg(c.nome ORDER BY c.nome)
            FROM artigo_categorias ac
            JOIN categorias c ON c.id = ac.categoria_id
            WHERE ac.artigo_id = a.id
        ), '[]'::json) AS categorias,

        COALESCE((
            SELECT json_agg(t.nome ORDER BY t.nome)
            FROM artigo_tags at
            JOIN tags t ON t.id = at.tag_id
            WHERE at.artigo_id = a.id
        ), '[]'::json) AS tags

    FROM artigos a
`;

function colecao() {
    return typesense.collections(COLECAO);
}

function normalizarIds(ids) {
    return [...new Set(ids.map(id => String(id)))];
}

// ----------------------------------------------------------------- preparação

// Monta os documentos a partir do PostgreSQL (somente leitura).
// ids: null para todos os artigos, ou lista de identificadores.
export async function consultarDocumentos(ids = null) {
    const parametros = [];
    let filtro = '';

    if (ids !== null) {
        parametros.push(normalizarIds(ids).map(Number));
        filtro = 'WHERE a.id = ANY($1::bigint[])';
    }

    const resultado = await pool.query(`${SQL_DOCUMENTOS} ${filtro} ORDER BY a.id`, parametros);

    return resultado.rows.map(linha => ({
        ...linha,
        criado_em: Number(linha.criado_em)
    }));
}

// ----------------------------------------------------------------- serialização

// JSON com todo caractere fora do ASCII escrito como \uXXXX.
// O resultado contém apenas bytes ASCII e, ao ser decodificado, produz exatamente o mesmo texto.
export function serializarDocumento(documento) {
    return JSON.stringify(documento).replace(
        /[\u007f-￿]/g,
        caractere => '\\u' + caractere.charCodeAt(0).toString(16).padStart(4, '0')
    );
}

export function serializarLote(documentos) {
    return documentos.map(serializarDocumento).join('\n');
}

// ----------------------------------------------------------------- importação

// Envia documentos ao Typesense em lotes, com upsert (cria ou substitui pelo id).
// Nunca lança erro por falha de um documento individual: devolve a lista de falhas.
// Lança erro somente se a requisição inteira falhar (Typesense indisponível, chave inválida etc.).
export async function importarDocumentos(documentos, { tamanhoLote = TAMANHO_LOTE, aoProgredir = null } = {}) {
    const falhas = [];
    let sucessos = 0;

    for (let inicio = 0; inicio < documentos.length; inicio += tamanhoLote) {
        const lote = documentos.slice(inicio, inicio + tamanhoLote);

        const resposta = await colecao()
            .documents()
            .import(serializarLote(lote), { action: 'upsert' });

        const resultados = String(resposta).trim().split('\n').map(linha => JSON.parse(linha));

        resultados.forEach((resultado, posicao) => {
            if (resultado.success) {
                sucessos++;
            } else {
                falhas.push({ id: lote[posicao]?.id, erro: resultado.error || 'falha sem mensagem' });
            }
        });

        if (aoProgredir) {
            aoProgredir({
                lote: Math.floor(inicio / tamanhoLote) + 1,
                processados: inicio + lote.length,
                total: documentos.length
            });
        }
    }

    return { sucessos, falhas };
}

// ----------------------------------------------------------------- verificação

// Lê documentos do Typesense (somente leitura).
// ids: null para exportar a coleção inteira, ou lista de identificadores.
export async function lerDocumentosIndexados(ids = null) {
    const indexados = new Map();

    if (ids === null) {
        const texto = await colecao().documents().export();

        for (const linha of String(texto).split('\n')) {
            if (linha.trim()) {
                const documento = JSON.parse(linha);
                indexados.set(documento.id, documento);
            }
        }

        return indexados;
    }

    for (const id of normalizarIds(ids)) {
        try {
            indexados.set(id, await colecao().documents(id).retrieve());
        } catch (erro) {
            if (erro?.httpStatus !== 404) {
                throw erro;
            }
        }
    }

    return indexados;
}

// Devolve os nomes dos campos cujo valor difere entre o PostgreSQL e o Typesense.
export function compararDocumento(original, indexado) {
    return CAMPOS_DOCUMENTO.filter(
        campo => JSON.stringify(original[campo]) !== JSON.stringify(indexado?.[campo])
    );
}

// Compara campo a campo os documentos do PostgreSQL com os do Typesense (somente leitura).
// ids: null para verificar todos (exporta a coleção uma única vez) ou lista de identificadores
// (consulta cada documento). documentos: documentos do PostgreSQL já consultados (opcional).
export async function verificarConsistencia({ ids = null, documentos = null } = {}) {
    const originais = documentos ?? await consultarDocumentos(ids);
    const indexados = await lerDocumentosIndexados(ids === null ? null : originais.map(d => d.id));

    const ausentes = [];
    const divergentes = [];

    for (const original of originais) {
        const indexado = indexados.get(original.id);

        if (!indexado) {
            ausentes.push(original.id);
            continue;
        }

        const campos = compararDocumento(original, indexado);

        if (campos.length > 0) {
            divergentes.push({ id: original.id, campos });
        }
    }

    // Documentos no Typesense sem artigo correspondente (apenas na verificação completa).
    const idsOriginais = new Set(originais.map(d => d.id));
    const semArtigo = ids === null
        ? [...indexados.keys()].filter(id => !idsOriginais.has(id))
        : [];

    return {
        verificados: originais.length,
        ausentes,
        divergentes,
        semArtigo,
        consistente: ausentes.length === 0 && divergentes.length === 0 && semArtigo.length === 0
    };
}

// ----------------------------------------------------------------- operações completas

// Importa os documentos, verifica e reenvia uma única vez os que falharem ou divergirem.
// completa: true quando "documentos" são todos os artigos (a verificação exporta a coleção).
async function importarVerificarECorrigir(documentos, { completa = false, ...opcoes } = {}) {
    const escopo = { ids: completa ? null : documentos.map(d => d.id), documentos };
    const importacao = await importarDocumentos(documentos, opcoes);
    const primeira = await verificarConsistencia(escopo);

    const idsCorrigir = new Set([
        ...importacao.falhas.map(f => f.id),
        ...primeira.ausentes,
        ...primeira.divergentes.map(d => d.id)
    ]);

    let reenvio = null;
    let final = primeira;

    if (idsCorrigir.size > 0) {
        const paraReenviar = documentos.filter(d => idsCorrigir.has(d.id));
        reenvio = await importarDocumentos(paraReenviar, { tamanhoLote: 1 });
        final = await verificarConsistencia(escopo);
    }

    return {
        total: documentos.length,
        importacao,
        primeiraVerificacao: primeira,
        reenviados: [...idsCorrigir],
        reenvio,
        verificacaoFinal: final
    };
}

// Indexa artigos específicos (uso previsto pela API, depois do COMMIT no PostgreSQL).
export async function indexarArtigos(ids) {
    const documentos = await consultarDocumentos(ids);
    const relatorio = await importarVerificarECorrigir(documentos);
    const encontrados = new Set(documentos.map(d => d.id));

    return {
        ...relatorio,
        naoEncontradosNoPostgres: normalizarIds(ids).filter(id => !encontrados.has(id))
    };
}

// Sincroniza todos os artigos do PostgreSQL com o Typesense.
// Documentos no Typesense sem artigo correspondente são apenas informados, nunca apagados.
export async function sincronizarTudo(opcoes = {}) {
    const documentos = await consultarDocumentos();
    return importarVerificarECorrigir(documentos, { ...opcoes, completa: true });
}
