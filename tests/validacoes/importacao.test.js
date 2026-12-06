// Testes de src/validacoes/importacao.js (decisão D-003).
// Usam o node:test do próprio Node.js; não acessam banco, Typesense nem servidor.
// Executar: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { validarImportacao, LIMITES_IMPORTACAO } from '../../src/validacoes/importacao.js';

// Exemplo da D-003 (docs/DECISOES.md)
const EXEMPLO_D003 = {
    autores: [{ nome: 'Rafael Souza', email: 'rafael.souza@knowledgebase.example', biografia: 'Administrador de bancos de dados.' }],
    categorias: [{ nome: 'Administração de Banco de Dados', descricao: 'Rotinas de manutenção, backup e desempenho.' }],
    artigos: [
        {
            titulo: 'Rotina de VACUUM no PostgreSQL',
            resumo: 'Quando e por que executar o VACUUM.',
            conteudo: '## Visão geral\n\nO VACUUM recupera o espaço ocupado por linhas removidas.',
            status: 'publicado',
            autores: ['rafael.souza@knowledgebase.example'],
            categorias: ['Administração de Banco de Dados'],
            tags: ['postgresql', 'vacuum']
        },
        {
            titulo: 'Backup lógico com pg_dump',
            resumo: 'Cópia de segurança de um banco PostgreSQL.',
            conteudo: '## Comando básico\n\nO pg_dump gera um arquivo com a estrutura e os dados.',
            autores: ['marina.teles@knowledgebase.example', 'rafael.souza@knowledgebase.example'],
            categorias: ['SQL e PostgreSQL', 'Administração de Banco de Dados']
        }
    ]
};

const ARTIGO = { titulo: 'Artigo base', resumo: 'r', conteudo: 'c', autores: ['ana@exemplo.com'], categorias: ['Banco de Dados'] };
const copia = obj => structuredClone(obj);
const erros = conteudo => {
    const r = validarImportacao(conteudo);
    assert.ok(r.erros, 'esperava erros, veio: ' + JSON.stringify(r));
    assert.equal(r.dados, undefined);
    return r.erros;
};
const contem = (lista, trecho) => assert.ok(lista.some(m => m.includes(trecho)), `nenhuma mensagem contém ${JSON.stringify(trecho)}:\n${lista.join('\n')}`);

test('exemplo da D-003 é válido', () => {
    const entrada = copia(EXEMPLO_D003);
    const r = validarImportacao(entrada);
    assert.equal(r.erros, undefined);
    assert.deepEqual(r.avisos, []);
    assert.equal(r.dados.autores.length, 1);
    assert.equal(r.dados.categorias.length, 1);
    assert.deepEqual(r.dados.artigos.map(a => [a.slug, a.status]), [
        ['rotina-de-vacuum-no-postgresql', 'publicado'],
        ['backup-logico-com-pg-dump', 'rascunho']
    ]);
    assert.deepEqual(r.dados.artigos[1].tags, []);
    assert.deepEqual(entrada, EXEMPLO_D003, 'a entrada não pode ser alterada');
});

test('arquivo precisa ser um objeto', () => {
    for (const valor of [null, [], 'texto', 42, [EXEMPLO_D003]]) {
        contem(erros(valor), 'deve conter um objeto JSON');
    }
});

test('somente as chaves autores, categorias e artigos', () => {
    contem(erros({ ...copia(EXEMPLO_D003), importacao: 1 }), 'Chave(s) não aceita(s) no arquivo: importacao');
    // "__proto__" vindo de JSON.parse vira chave própria e é recusada
    contem(erros(JSON.parse('{"__proto__": {"x": 1}, "artigos": []}')), 'Chave(s) não aceita(s) no arquivo: __proto__');
    // autores e categorias são opcionais
    const r = validarImportacao({ artigos: [copia(ARTIGO)] });
    assert.ok(r.dados);
});

test('artigos: obrigatório, de 1 a 100', () => {
    contem(erros({}), '"artigos" é obrigatório');
    contem(erros({ artigos: 'x' }), '"artigos" é obrigatório');
    contem(erros({ artigos: [] }), 'de 1 a 100 artigos (recebido: 0)');
    const muitos = Array.from({ length: LIMITES_IMPORTACAO.artigos + 1 }, (_, i) => ({ ...ARTIGO, titulo: `Artigo ${i}` }));
    contem(erros({ artigos: muitos }), '(recebido: 101)');
    const cem = muitos.slice(0, 100);
    assert.equal(validarImportacao({ artigos: cem }).dados.artigos.length, 100);
});

test('erros dos artigos trazem o caminho', () => {
    const lista = erros({
        artigos: [
            { ...ARTIGO, tags: ['t'.repeat(51)], slug: 'x' },
            'não é objeto',
            { ...ARTIGO, titulo: undefined, status: 'excluido', autores: ['ana@'] }
        ]
    });
    contem(lista, 'Cada item de "artigos[0].tags" deve ter no máximo 50 caracteres');
    contem(lista, '"artigos[0]": Campo(s) não aceito(s): slug.');
    contem(lista, '"artigos[1]" deve ser um objeto.');
    contem(lista, '"artigos[2].titulo" é obrigatório');
    contem(lista, '"artigos[2].status" inválido');
    contem(lista, '"artigos[2].autores" contém e-mail em formato inválido: ana@.');
});

test('slug repetido dentro do arquivo rejeita o lote', () => {
    const lista = erros({
        artigos: [
            { ...ARTIGO, titulo: 'Índices Parciais!' },
            { ...ARTIGO, titulo: 'Outro artigo' },
            { ...ARTIGO, titulo: 'indices parciais' }
        ]
    });
    assert.deepEqual(lista, ['"artigos[2].titulo" gera o slug "indices-parciais", o mesmo de "artigos[0].titulo".']);
});

test('autores declarados: campos e limites do schema', () => {
    const base = copia(EXEMPLO_D003);
    const lista = erros({
        ...base,
        autores: [
            { nome: 'A', email: 'a@exemplo.com', idade: 30 },
            { email: 'b@exemplo.com' },
            { nome: 'n'.repeat(151), email: 'c@exemplo.com' },
            { nome: 'D', email: 'd@' },
            { nome: 'E', email: 'e@exemplo.com', biografia: 7 },
            { nome: 'F', email: 'x'.repeat(250) + '@x.com' },
            'texto'
        ]
    });
    contem(lista, '"autores[0]": campo(s) não aceito(s): idade.');
    contem(lista, '"autores[1].nome" é obrigatório');
    contem(lista, '"autores[2].nome" deve ter no máximo 150 caracteres');
    contem(lista, '"autores[3].email" está em formato inválido: d@.');
    contem(lista, '"autores[4].biografia" deve ser um texto.');
    contem(lista, '"autores[5].email" deve ter no máximo 254 caracteres');
    assert.equal(lista.filter(m => m.startsWith('"autores[5]')).length, 1, 'e-mail longo gera uma única mensagem');
    contem(lista, '"autores[6]" deve ser um objeto.');
    contem(erros({ ...base, autores: {} }), '"autores" deve ser uma lista.');
    const muitos = Array.from({ length: 51 }, (_, i) => ({ nome: 'N', email: `n${i}@exemplo.com` }));
    contem(erros({ ...base, autores: muitos }), '"autores" aceita no máximo 50 itens (recebido: 51)');
});

test('declaração repetida (sem diferenciar maiúsculas) é erro', () => {
    const base = copia(EXEMPLO_D003);
    contem(erros({ ...base, autores: [...base.autores, { nome: 'Outro', email: 'RAFAEL.SOUZA@knowledgebase.example' }] }),
        '"autores[1]" repete a declaração de "autores[0]".');
    contem(erros({ ...base, categorias: [...base.categorias, { nome: 'administração de banco de dados' }] }),
        '"categorias[1]" repete a declaração de "categorias[0]".');
});

test('categorias declaradas: campos e limites do schema', () => {
    const base = copia(EXEMPLO_D003);
    const lista = erros({ ...base, categorias: [{ nome: 'c'.repeat(101) }, { nome: '  ' }, { nome: 'X', cor: 'azul' }, { nome: 'Y', descricao: ['x'] }] });
    contem(lista, '"categorias[0].nome" deve ter no máximo 100 caracteres');
    contem(lista, '"categorias[1].nome" é obrigatório');
    contem(lista, '"categorias[2]": campo(s) não aceito(s): cor.');
    contem(lista, '"categorias[3].descricao" deve ser um texto.');
});

test('campos opcionais e espaços são normalizados', () => {
    const r = validarImportacao({
        autores: [{ nome: '  Ana  ', email: ' ana@exemplo.com ', biografia: '   ' }],
        categorias: [{ nome: ' Banco de Dados ', descricao: null }],
        artigos: [copia(ARTIGO)]
    });
    assert.deepEqual(r.dados.autores, [{ nome: 'Ana', email: 'ana@exemplo.com', biografia: null }]);
    assert.deepEqual(r.dados.categorias, [{ nome: 'Banco de Dados', descricao: null }]);
});

test('declarações não usadas viram avisos e saem dos dados', () => {
    const base = copia(EXEMPLO_D003);
    base.autores.push({ nome: 'Sem Artigo', email: 'sem.artigo@exemplo.com' });
    base.categorias.push({ nome: 'Categoria Sobrando' });
    base.artigos[0].autores = ['RAFAEL.SOUZA@knowledgebase.example']; // citação com outras maiúsculas conta como uso
    const r = validarImportacao(base);
    assert.deepEqual(r.dados.autores.map(a => a.email), ['rafael.souza@knowledgebase.example']);
    assert.deepEqual(r.dados.categorias.map(c => c.nome), ['Administração de Banco de Dados']);
    assert.deepEqual(r.avisos, [
        'Autor declarado e não usado por nenhum artigo: sem.artigo@exemplo.com (não será criado).',
        'Categoria declarada e não usada por nenhum artigo: Categoria Sobrando (não será criada).'
    ]);
});

test('todos os erros do arquivo são reunidos', () => {
    const lista = erros({ extra: 1, autores: [{ nome: 'A' }], categorias: 'x', artigos: [{ titulo: 'Só título' }] });
    contem(lista, 'Chave(s) não aceita(s)');
    contem(lista, '"autores[0].email" é obrigatório');
    contem(lista, '"categorias" deve ser uma lista.');
    contem(lista, '"artigos[0].resumo" é obrigatório');
    contem(lista, '"artigos[0].autores" deve ser uma lista com ao menos um item.');
});

// Declarações únicas (nomes e e-mails diferentes) para não acionar a regra de declaração repetida.
const autoresUnicos = quantidade => Array.from({ length: quantidade }, (_, i) => ({ nome: `Autor ${i + 1}`, email: `autor${i + 1}@exemplo.com` }));
const categoriasUnicas = quantidade => Array.from({ length: quantidade }, (_, i) => ({ nome: `Categoria ${i + 1}` }));

// Artigos que citam todas as declarações (cada artigo aceita até 20 autores e 20 categorias).
function artigosCitando(autores, categorias) {
    const artigos = [];
    for (let i = 0; i < Math.max(autores.length, categorias.length, 1); i += 20) {
        const autoresDoArtigo = autores.slice(i, i + 20).map(a => a.email);
        const categoriasDoArtigo = categorias.slice(i, i + 20).map(c => c.nome);
        artigos.push({
            ...ARTIGO,
            titulo: `Artigo de limite ${i / 20 + 1}`,
            autores: autoresDoArtigo.length ? autoresDoArtigo : ARTIGO.autores,
            categorias: categoriasDoArtigo.length ? categoriasDoArtigo : ARTIGO.categorias
        });
    }
    return artigos;
}

test('limite de autores declarados: 50 aceitos, 51 rejeitados', () => {
    const cinquenta = autoresUnicos(LIMITES_IMPORTACAO.autores);
    const r = validarImportacao({ autores: cinquenta, artigos: artigosCitando(cinquenta, []) });
    assert.equal(r.erros, undefined, JSON.stringify(r.erros));
    assert.equal(r.dados.autores.length, 50);
    assert.deepEqual(r.avisos, []);

    const cinquentaEUm = autoresUnicos(LIMITES_IMPORTACAO.autores + 1);
    assert.deepEqual(erros({ autores: cinquentaEUm, artigos: artigosCitando(cinquentaEUm, []) }),
        ['"autores" aceita no máximo 50 itens (recebido: 51).']);
});

test('limite de categorias declaradas: 50 aceitas, 51 rejeitadas', () => {
    const cinquenta = categoriasUnicas(LIMITES_IMPORTACAO.categorias);
    const r = validarImportacao({ categorias: cinquenta, artigos: artigosCitando([], cinquenta) });
    assert.equal(r.erros, undefined, JSON.stringify(r.erros));
    assert.equal(r.dados.categorias.length, 50);
    assert.deepEqual(r.avisos, []);

    const cinquentaEUma = categoriasUnicas(LIMITES_IMPORTACAO.categorias + 1);
    assert.deepEqual(erros({ categorias: cinquentaEUma, artigos: artigosCitando([], cinquentaEUma) }),
        ['"categorias" aceita no máximo 50 itens (recebido: 51).']);
});
