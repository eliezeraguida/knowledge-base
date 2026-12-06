// Login, logout e consulta da sessão do administrador (decisão D-003).

import { COOKIE_SESSAO, tokenDaRequisicao } from '../middlewares/exigirAdmin.js';
import { obterAutenticador } from '../services/autenticacaoAdmin.js';

// HttpOnly: o JavaScript da página não lê o cookie. SameSite=Strict: o navegador não o envia
// em requisições iniciadas por outros sites. Secure (só trafega por HTTPS): sempre em produção
// (NODE_ENV=production) e, fora dela, quando a requisição chega por HTTPS. No desenvolvimento
// local por HTTP o cookie fica sem Secure, senão o navegador não o devolveria.
export function opcoesCookie(req, ambiente = process.env.NODE_ENV) {
    return {
        httpOnly: true,
        sameSite: 'strict',
        path: '/',
        secure: ambiente === 'production' || req.secure === true
    };
}

// POST /api/admin/login  { "usuario": "...", "senha": "..." }
export function login(req, res) {
    const { usuario, senha } = req.body ?? {};
    if (typeof usuario !== 'string' || typeof senha !== 'string' || !usuario || !senha) {
        return res.status(400).json({ erro: 'Informe "usuario" e "senha" em um JSON.' });
    }

    const resultado = obterAutenticador().entrar({ usuario, senha, origem: req.ip });

    if (resultado.erro === 'nao_configurado') {
        return res.status(503).json({ erro: 'Acesso de administrador não configurado no servidor.' });
    }
    if (resultado.erro === 'bloqueado') {
        res.set('Retry-After', String(resultado.esperaSegundos));
        return res.status(429).json({ erro: 'Muitas tentativas de login. Tente novamente mais tarde.' });
    }
    if (resultado.erro) {
        return res.status(401).json({ erro: 'Usuário ou senha incorretos.' });
    }

    res.cookie(COOKIE_SESSAO, resultado.token, { ...opcoesCookie(req), maxAge: resultado.expiraEmMs });
    return res.status(200).json({ mensagem: 'Login realizado.' });
}

// POST /api/admin/logout
export function logout(req, res) {
    obterAutenticador().sair(tokenDaRequisicao(req));
    res.clearCookie(COOKIE_SESSAO, opcoesCookie(req));
    return res.status(200).json({ mensagem: 'Sessão encerrada.' });
}

// GET /api/admin/sessao
export function sessao(req, res) {
    res.set('Cache-Control', 'no-store');
    return res.status(200).json({ autenticado: obterAutenticador().sessaoValida(tokenDaRequisicao(req)) });
}
