// Primeiro import: carrega o .env da raiz do projeto antes de qualquer módulo que use process.env
import './config/env.js';
import express from 'express';
import buscaRoutes from './routes/buscaRoutes.js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import artigoRoutes from './routes/artigoRoutes.js';
import importacaoRoutes from './routes/importacaoRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import { obterAutenticador } from './services/autenticacaoAdmin.js';

const app = express();
const PORTA = process.env.PORT || 3000;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Importação de artigos por JSON: registrada ANTES do express.json() global porque usa
// um parser próprio com limite de 1 MB (decisão D-003)
app.use('/api/importacoes', importacaoRoutes);

// Leitura de corpos JSON: registrada antes das demais rotas para valer em todas elas
app.use(express.json());

// Login do administrador; o cadastro e a importação exigem essa sessão (decisão D-003)
app.use('/api/admin', adminRoutes);

app.use('/api/artigos', artigoRoutes);

// Rota inicial para verificar se a API está funcionando. Registrada ANTES do express.static:
// do contrário, o public/index.html responderia "/" e este JSON nunca seria alcançado.
// Navegadores (que pedem text/html) seguem para a página inicial, servida pelo express.static;
// clientes de API (curl, Postman, Accept: */* ou application/json) recebem o JSON.
app.get('/', (req, res, next) => {
    if (req.accepts(['json', 'html']) === 'html') {
        return next();
    }
    res.json({
        mensagem: 'API Knowledge Base funcionando!'
    });
});

app.use(express.static(path.join(__dirname, '../public')));

// Rotas de pesquisa
app.use('/api/busca', buscaRoutes);

// Inicialização do servidor
app.listen(PORTA, () => {
    console.log(`API disponível em http://localhost:${PORTA}`);
    if (!obterAutenticador().configurado) {
        console.warn('Acesso de administrador não configurado (ADMIN_USUARIO e ADMIN_SENHA_HASH): '
            + 'cadastro e importação de artigos ficam indisponíveis.');
    }
});
