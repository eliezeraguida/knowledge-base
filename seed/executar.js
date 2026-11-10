// Lançador do Seeder Python (chamado por "npm run seed").
// Usa o ambiente virtual do projeto (.venv); se não existir, cria e instala as dependências.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const windows = process.platform === 'win32';
const venv = path.join(raiz, '.venv');
const pythonVenv = windows
    ? path.join(venv, 'Scripts', 'python.exe')
    : path.join(venv, 'bin', 'python');

function executar(comando, args, opcoes = {}) {
    return spawnSync(comando, args, { cwd: raiz, encoding: 'utf-8', ...opcoes });
}

function localizarPython() {
    for (const candidato of ['python3', 'python', 'py']) {
        const r = executar(candidato, ['--version']);
        if (r.status === 0 && /Python 3\./.test(`${r.stdout}${r.stderr}`)) return candidato;
    }
    return null;
}

if (!existsSync(pythonVenv)) {
    const python = localizarPython();
    if (!python) {
        console.error('Python 3 não encontrado. Instale o Python 3.10+ e tente novamente.');
        process.exit(1);
    }
    console.log('Criando ambiente virtual Python em .venv ...');
    const r = executar(python, ['-m', 'venv', '.venv'], { stdio: 'inherit' });
    if (r.status !== 0) {
        console.error('Falha ao criar o .venv (no Debian/Ubuntu: sudo apt install python3-venv).');
        process.exit(1);
    }
}

if (executar(pythonVenv, ['-c', 'import psycopg']).status !== 0) {
    console.log('Instalando dependências Python (seed/requirements.txt) ...');
    const r = executar(pythonVenv, ['-m', 'pip', 'install', '-r', 'seed/requirements.txt'], { stdio: 'inherit' });
    if (r.status !== 0) {
        console.error('Falha ao instalar as dependências Python.');
        process.exit(1);
    }
}

// O projeto exige Node.js 22 a 24 (package.json, campo engines; .nvmrc). Apenas avisa.
const versaoNode = Number(process.versions.node.split('.')[0]);
if (versaoNode < 22 || versaoNode > 24) {
    console.warn(`AVISO: Node.js ${process.version} em uso; o projeto requer a versão 22 a 24 (execute "nvm use").`);
}

// KB_NODE: o Seeder Python executa o sincronizador do Typesense com o MESMO Node.js
// que iniciou este processo, em vez de procurar "node" no PATH.
const resultado = executar(pythonVenv, ['seed/seed.py'], {
    stdio: 'inherit',
    env: { ...process.env, PYTHONIOENCODING: 'utf-8', KB_NODE: process.execPath }
});
process.exit(resultado.status ?? 1);
