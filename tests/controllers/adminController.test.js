// Testes das opções do cookie de sessão do administrador (decisão D-003).
// Não acessam banco, Typesense nem servidor. Executar: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { opcoesCookie } from '../../src/controllers/adminController.js';

const HTTP = { secure: false };
const HTTPS = { secure: true };

test('desenvolvimento local por HTTP: cookie sem Secure', () => {
    assert.deepEqual(opcoesCookie(HTTP, undefined), { httpOnly: true, sameSite: 'strict', path: '/', secure: false });
    assert.equal(opcoesCookie(HTTP, 'development').secure, false);
});

test('localhost com HTTPS: cookie com Secure', () => {
    assert.equal(opcoesCookie(HTTPS, undefined).secure, true);
});

test('produção: cookie sempre com Secure', () => {
    assert.equal(opcoesCookie(HTTP, 'production').secure, true);
    assert.equal(opcoesCookie(HTTPS, 'production').secure, true);
});
