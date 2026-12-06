// Testes da classificação da prévia de importação (montarPrevia, decisão D-003).
// A função é pura: recebe o arquivo já validado e o que "existe no banco" (montado aqui à mão).
// Não acessam banco, Typesense nem servidor. Executar: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { montarPrevia } from '../../src/services/importacaoService.js';
import { validarImportacao } from '../../src/validacoes/importacao.js';

// Simula o resultado de consultarExistentes: Maps com chave em minúsculas
function banco({ artigos = [], autores = [], categorias = [], tags = [] } = {}) {
    const mapa = (linhas, coluna) => new Map(linhas.map(l => [l[coluna].toLowerCase(), l]));
    return {
        artigos: mapa(artigos, 'slug'),
        autores: mapa(autores, 'email'),
        categorias: mapa(categorias, 'nome'),
        tags: mapa(tags, 'nome')
    };
}

function dadosValidos(conteudo) {
    const r = validarImportacao(conteudo);
    assert.equal(r.erros, undefined, JSON.stringify(r.erros));
    return r.dados;
}

const artigo = (titulo, extra = {}) => ({
    titulo, resumo: 'Resumo.', conteudo: 'Conteúdo.',
    autores: ['marina@exemplo.com'], categorias: ['SQL e PostgreSQL'], ...extra
});

const BANCO = banco({
    artigos: [{ id: '10', titulo: 'Rotina de VACUUM no PostgreSQL', slug: 'rotina-de-vacuum-no-postgresql' }],
    autores: [
        { id: '1', nome: 'Marina Teles', email: 'marina@exemplo.com' },
        { id: '2', nome: 'Bruno Neri', email: 'bruno@exemplo.com' }
    ],
    categorias: [
        { id: '5', nome: 'SQL e PostgreSQL', descricao: 'Consultas e recursos do PostgreSQL.' },
        { id: '6', nome: 'Banco de Dados', descricao: null }
    ],
    tags: [{ id: '20', nome: 'postgresql' }]
});

test('classifica artigos, autores, categorias e tags', () => {
    const dados = dadosValidos({
        autores: [
            { nome: 'Rafael Souza', email: 'rafael@exemplo.com' },
            { nome: 'Bruno N.', email: 'bruno@exemplo.com' }
        ],
        categorias: [
            { nome: 'Administração de Banco de Dados' },
            { nome: 'sql e postgresql', descricao: 'Outra descrição.' }
        ],
        artigos: [
            artigo('Rotina de VACUUM no PostgreSQL!'),
            artigo('Backup lógico com pg_dump', {
                autores: ['marina@exemplo.com', 'RAFAEL@exemplo.com', 'bruno@exemplo.com'],
                categorias: ['SQL e PostgreSQL', 'Administração de Banco de Dados'],
                tags: ['POSTGRESQL', 'backup']
            }),
            artigo('Replicação lógica', { status: 'publicado', tags: ['backup', 'replicacao'] })
        ]
    });

    const { previa, erros } = montarPrevia(dados, BANCO);
    assert.equal(erros, undefined);
    assert.equal(previa.pode_confirmar, true);
    assert.equal(previa.mensagem, 'Prévia da importação. Nada foi gravado.');
    assert.deepEqual(previa.resumo, { artigos_a_criar: 2, artigos_ignorados: 1, autores_a_criar: 1, categorias_a_criar: 1, tags_a_criar: 2 });

    assert.deepEqual(previa.artigos.ignorar, [{
        posicao: 'artigos[0]', titulo: 'Rotina de VACUUM no PostgreSQL!', slug: 'rotina-de-vacuum-no-postgresql',
        motivo: 'Já existe um artigo com o mesmo slug.',
        artigo_existente: { id: '10', titulo: 'Rotina de VACUUM no PostgreSQL' }
    }]);
    assert.deepEqual(previa.artigos.criar, [
        { posicao: 'artigos[1]', titulo: 'Backup lógico com pg_dump', slug: 'backup-logico-com-pg-dump', status: 'rascunho' },
        { posicao: 'artigos[2]', titulo: 'Replicação lógica', slug: 'replicacao-logica', status: 'publicado' }
    ]);

    assert.deepEqual(previa.autores, {
        criar: [{ nome: 'Rafael Souza', email: 'rafael@exemplo.com' }],
        reaproveitar: [
            { id: '1', nome: 'Marina Teles', email: 'marina@exemplo.com' },
            { id: '2', nome: 'Bruno Neri', email: 'bruno@exemplo.com' }
        ]
    });
    assert.deepEqual(previa.categorias, {
        criar: [{ nome: 'Administração de Banco de Dados' }],
        reaproveitar: [{ id: '5', nome: 'SQL e PostgreSQL' }]
    });
    assert.deepEqual(previa.tags, { criar: ['backup', 'replicacao'], reaproveitar: ['postgresql'] });
    assert.deepEqual(previa.avisos, [
        'Autor bruno@exemplo.com já existe com o nome "Bruno Neri"; o nome do arquivo ("Bruno N.") será ignorado.',
        'Categoria "SQL e PostgreSQL" já existe com outra descrição; a descrição do arquivo será ignorada.'
    ]);
});

test('declaração citada só por artigo ignorado não é criada e gera aviso', () => {
    const dados = dadosValidos({
        autores: [{ nome: 'Rafael Souza', email: 'rafael@exemplo.com' }],
        categorias: [{ nome: 'Nova Categoria' }],
        artigos: [
            artigo('Rotina de VACUUM no PostgreSQL', { autores: ['rafael@exemplo.com'], categorias: ['Nova Categoria'] }),
            artigo('Artigo novo')
        ]
    });
    const { previa } = montarPrevia(dados, BANCO);
    assert.deepEqual(previa.autores.criar, []);
    assert.deepEqual(previa.categorias.criar, []);
    assert.deepEqual(previa.avisos, [
        'Autor declarado e não usado por nenhum artigo que será criado: rafael@exemplo.com (não será criado).',
        'Categoria declarada e não usada por nenhum artigo que será criado: Nova Categoria (não será criada).'
    ]);
});

test('autor ou categoria não cadastrado e não declarado rejeita o lote', () => {
    const dados = dadosValidos({
        artigos: [
            artigo('Primeiro', { autores: ['marina@exemplo.com', 'ninguem@exemplo.com'] }),
            artigo('Segundo', { categorias: ['Culinária', 'SQL e PostgreSQL'] })
        ]
    });
    assert.deepEqual(montarPrevia(dados, BANCO), {
        erros: [
            '"artigos[0].autores" cita autor não cadastrado e não declarado em "autores": ninguem@exemplo.com.',
            '"artigos[1].categorias" cita categoria não cadastrada e não declarada em "categorias": Culinária.'
        ]
    });
});

test('artigo ignorado não exige autor nem categoria existentes', () => {
    const dados = dadosValidos({
        artigos: [
            artigo('Rotina de VACUUM no PostgreSQL', { autores: ['ninguem@exemplo.com'], categorias: ['Culinária'] }),
            artigo('Artigo novo')
        ]
    });
    const { previa, erros } = montarPrevia(dados, BANCO);
    assert.equal(erros, undefined);
    assert.equal(previa.resumo.artigos_a_criar, 1);
});

test('todos os artigos já existem: nada a confirmar', () => {
    const dados = dadosValidos({
        categorias: [{ nome: 'Nova Categoria' }],
        artigos: [artigo('ROTINA de vacuum no PostgreSQL', { categorias: ['Nova Categoria'], tags: ['nova-tag'] })]
    });
    const { previa } = montarPrevia(dados, BANCO);
    assert.equal(previa.pode_confirmar, false);
    assert.equal(previa.mensagem, 'Nenhum artigo novo será criado: todos os artigos do arquivo já existem. Nada foi gravado.');
    assert.deepEqual(previa.resumo, { artigos_a_criar: 0, artigos_ignorados: 1, autores_a_criar: 0, categorias_a_criar: 0, tags_a_criar: 0 });
    assert.deepEqual(previa.tags, { criar: [], reaproveitar: [] });
    assert.equal(previa.avisos.length, 1);
});

test('montarPrevia não altera os dados recebidos', () => {
    const dados = dadosValidos({ artigos: [artigo('Artigo novo', { tags: ['x'] })] });
    const copia = structuredClone(dados);
    montarPrevia(dados, BANCO);
    assert.deepEqual(dados, copia);
});
