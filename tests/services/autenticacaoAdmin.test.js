// Testes do acesso de administrador (decisão D-003): hash da senha, sessões e bloqueio por tentativas.
// Usam um relógio simulado; não acessam banco, Typesense nem servidor. Executar: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
    criarAutenticador, gerarHashSenha, hashValido, senhaConfere,
    DURACAO_SESSAO_MS, JANELA_FALHAS_MS, MAXIMO_FALHAS
} from '../../src/services/autenticacaoAdmin.js';

const SENHA = 'senha-de-teste-123';
const HASH = gerarHashSenha(SENHA);

function relogio(inicio = 1_000_000) {
    let instante = inicio;
    return { agora: () => instante, avancar: (ms) => { instante += ms; } };
}

function autenticador(relogioSimulado = relogio()) {
    return criarAutenticador({ usuario: 'admin', senhaHash: HASH, agora: relogioSimulado.agora });
}

test('hash da senha: formato sem "$", sal aleatório e conferência', () => {
    assert.match(HASH, /^scrypt:[0-9a-f]{32}:[0-9a-f]{128}$/);
    assert.ok(hashValido(HASH));
    assert.notEqual(gerarHashSenha(SENHA), HASH, 'cada hash usa um sal novo');
    assert.equal(senhaConfere(SENHA, HASH), true);
    assert.equal(senhaConfere('senha-errada', HASH), false);
    assert.equal(senhaConfere(SENHA, 'scrypt:abc:def'), false);
    assert.equal(hashValido('texto-qualquer'), false);
});

test('sem configuração completa, o login fica desativado', () => {
    for (const config of [{}, { usuario: 'admin' }, { senhaHash: HASH }, { usuario: ' ', senhaHash: HASH },
        { usuario: 'admin', senhaHash: SENHA }]) {
        const a = criarAutenticador(config);
        assert.equal(a.configurado, false);
        assert.deepEqual(a.entrar({ usuario: 'admin', senha: SENHA }), { erro: 'nao_configurado' });
    }
});

test('credencial incorreta é recusada e não cria sessão', () => {
    const a = autenticador();
    assert.deepEqual(a.entrar({ usuario: 'admin', senha: 'errada' }), { erro: 'credencial' });
    assert.deepEqual(a.entrar({ usuario: 'outro', senha: SENHA }), { erro: 'credencial' });
    assert.deepEqual(a.entrar({ usuario: 'ADMIN', senha: SENHA }), { erro: 'credencial' });
    assert.deepEqual(a.entrar({ usuario: 'admin', senha: 123 }), { erro: 'credencial' });
});

test('credencial correta cria sessão que expira em 2 horas', () => {
    const r = relogio();
    const a = autenticador(r);
    const { token, expiraEmMs } = a.entrar({ usuario: 'admin', senha: SENHA });
    assert.equal(expiraEmMs, DURACAO_SESSAO_MS);
    assert.match(token, /^[A-Za-z0-9_-]{43}$/);
    assert.equal(a.sessaoValida(token), true);
    assert.equal(a.sessaoValida('token-inventado'), false);
    assert.equal(a.sessaoValida(undefined), false);

    r.avancar(DURACAO_SESSAO_MS - 1);
    assert.equal(a.sessaoValida(token), true);
    r.avancar(1);
    assert.equal(a.sessaoValida(token), false);
});

test('logout encerra a sessão', () => {
    const a = autenticador();
    const { token } = a.entrar({ usuario: 'admin', senha: SENHA });
    a.sair(token);
    assert.equal(a.sessaoValida(token), false);
});

test('bloqueio após 5 falhas da mesma origem, liberado depois de 15 minutos', () => {
    const r = relogio();
    const a = autenticador(r);
    for (let i = 0; i < MAXIMO_FALHAS; i++) {
        assert.equal(a.entrar({ usuario: 'admin', senha: 'errada', origem: 'ip-1' }).erro, 'credencial');
    }
    const bloqueado = a.entrar({ usuario: 'admin', senha: SENHA, origem: 'ip-1' });
    assert.equal(bloqueado.erro, 'bloqueado', 'nem a senha correta entra durante o bloqueio');
    assert.equal(bloqueado.esperaSegundos, JANELA_FALHAS_MS / 1000);

    assert.ok(a.entrar({ usuario: 'admin', senha: SENHA, origem: 'ip-2' }).token, 'outra origem não é afetada');

    r.avancar(JANELA_FALHAS_MS);
    assert.ok(a.entrar({ usuario: 'admin', senha: SENHA, origem: 'ip-1' }).token);
});

test('login correto zera as falhas anteriores da origem', () => {
    const a = autenticador();
    for (let i = 0; i < MAXIMO_FALHAS - 1; i++) a.entrar({ usuario: 'admin', senha: 'errada', origem: 'ip-1' });
    assert.ok(a.entrar({ usuario: 'admin', senha: SENHA, origem: 'ip-1' }).token);
    for (let i = 0; i < MAXIMO_FALHAS - 1; i++) a.entrar({ usuario: 'admin', senha: 'errada', origem: 'ip-1' });
    assert.equal(a.entrar({ usuario: 'admin', senha: 'errada', origem: 'ip-1' }).erro, 'credencial');
});
