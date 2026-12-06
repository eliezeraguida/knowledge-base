// Rotas de importação de artigos por JSON (decisão D-003).
//
// Esta rota é registrada em server.js ANTES do express.json() global: o arquivo é lido pelo
// parser próprio abaixo, com limite de 1 MB, enquanto o limite global (100 KB) não muda.

import express, { Router } from 'express';
import { confirmar, previa } from '../controllers/importacaoController.js';
import { exigirAdmin } from '../middlewares/exigirAdmin.js';

const LIMITE_ARQUIVO = '1mb';

const router = Router();

// Toda a importação (prévia e a futura confirmação) é restrita ao administrador.
// Fica antes do parser: sem login, o corpo do arquivo nem é lido.
router.use(exigirAdmin);

// O conteúdo do arquivo deve chegar como JSON
function exigirJson(req, res, next) {
    if (!req.is('application/json')) {
        return res.status(415).json({ erro: 'Envie o conteúdo do arquivo com Content-Type: application/json.' });
    }
    next();
}

const lerJson = express.json({ limit: LIMITE_ARQUIVO });

router.post('/previa', exigirJson, lerJson, previa);
router.post('/', exigirJson, lerJson, confirmar);

// Erros na leitura do corpo, respondidos em JSON (sem a página HTML padrão do Express)
router.use((erro, req, res, next) => {
    if (erro.type === 'entity.too.large') {
        return res.status(413).json({ erro: 'Arquivo acima do limite de 1 MB.' });
    }
    if (erro.type === 'entity.parse.failed') {
        return res.status(400).json({ erro: 'O arquivo não contém um JSON válido.', detalhes: [erro.message] });
    }
    if (erro.type === 'encoding.unsupported' || erro.type === 'charset.unsupported') {
        return res.status(415).json({ erro: 'Codificação não suportada. Envie o arquivo em UTF-8.' });
    }
    next(erro);
});

export default router;
