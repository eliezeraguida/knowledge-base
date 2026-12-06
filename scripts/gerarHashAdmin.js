// Gera o valor de ADMIN_SENHA_HASH para o .env (decisão D-003).
// Uso: npm run admin:senha
// A senha é digitada sem aparecer na tela e não é gravada em lugar nenhum; só o hash é exibido.

import { gerarHashSenha } from '../src/services/autenticacaoAdmin.js';

const TAMANHO_MINIMO = 10;

function lerSenhaOculta(pergunta) {
    return new Promise((resolve, reject) => {
        const entrada = process.stdin;
        if (!entrada.isTTY) {
            reject(new Error('Execute este comando em um terminal interativo.'));
            return;
        }
        process.stdout.write(pergunta);
        entrada.setRawMode(true);
        entrada.setEncoding('utf8');
        entrada.resume();

        let senha = '';
        function encerrar() {
            entrada.off('data', aoDigitar);
            entrada.setRawMode(false);
            entrada.pause();
            process.stdout.write('\n');
        }
        function aoDigitar(texto) {
            for (const caractere of texto) {
                if (caractere === '\r' || caractere === '\n') {
                    encerrar();
                    resolve(senha);
                    return;
                }
                if (caractere === '\u0003') { // Ctrl+C
                    encerrar();
                    reject(new Error('Cancelado.'));
                    return;
                }
                if (caractere === '\u007f' || caractere === '\b') {
                    senha = Array.from(senha).slice(0, -1).join('');
                } else {
                    senha += caractere;
                }
            }
        }
        entrada.on('data', aoDigitar);
    });
}

try {
    const senha = await lerSenhaOculta('Senha do administrador: ');
    if (senha.length < TAMANHO_MINIMO) {
        throw new Error(`A senha deve ter pelo menos ${TAMANHO_MINIMO} caracteres.`);
    }
    if (senha !== await lerSenhaOculta('Repita a senha: ')) {
        throw new Error('As senhas não conferem.');
    }
    console.log('\nCopie a linha abaixo para o .env (junto com ADMIN_USUARIO):\n');
    console.log(`ADMIN_SENHA_HASH=${gerarHashSenha(senha)}`);
} catch (erro) {
    console.error(erro.message);
    process.exitCode = 1;
}
