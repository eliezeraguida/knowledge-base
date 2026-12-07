// Carrega o .env da raiz do projeto, qualquer que seja a pasta de onde o processo foi iniciado.
//
// O "import 'dotenv/config'" procura o .env na pasta atual do processo (process.cwd()). Iniciado
// fora da raiz (por exemplo, "node /caminho/src/server.js" ou por um serviço do sistema), o
// arquivo não era encontrado. Aqui o caminho é resolvido a partir deste arquivo.
//
// Deve ser o PRIMEIRO import do server.js e dos módulos de configuração. Variáveis já definidas
// no ambiente do processo têm prioridade e não são sobrescritas (padrão do dotenv).

import dotenv from 'dotenv';

// quiet: sem a linha "injected env" que o dotenv 18 imprime ao carregar o arquivo
dotenv.config({ path: new URL('../../.env', import.meta.url), quiet: true });
