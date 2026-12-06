// Middleware das rotas restritas ao administrador (decisão D-003).
// A sessão é identificada pelo cookie HttpOnly criado no login (POST /api/admin/login).

import { obterAutenticador } from '../services/autenticacaoAdmin.js';

export const COOKIE_SESSAO = 'kb_admin';

export function tokenDaRequisicao(req) {
    const cabecalho = req.headers.cookie;
    if (!cabecalho) return undefined;
    for (const parte of cabecalho.split(';')) {
        const posicao = parte.indexOf('=');
        if (posicao > 0 && parte.slice(0, posicao).trim() === COOKIE_SESSAO) {
            return parte.slice(posicao + 1).trim();
        }
    }
    return undefined;
}

export function exigirAdmin(req, res, next) {
    if (!obterAutenticador().sessaoValida(tokenDaRequisicao(req))) {
        return res.status(401).json({ erro: 'Acesso restrito ao administrador. Faça login.' });
    }
    next();
}
