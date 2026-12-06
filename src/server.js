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

app.use(express.static(path.join(__dirname, '../public')));

// Rota inicial para verificar se a API está funcionando
app.get('/', (req, res) => {
    res.json({
        mensagem: 'API Knowledge Base funcionando!'
    });
});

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
