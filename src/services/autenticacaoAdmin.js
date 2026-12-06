// Acesso de administrador (decisão D-003): um único administrador, sem cadastro nem tabela de usuários.
//
// A credencial fica fora do código, em variáveis de ambiente:
//   ADMIN_USUARIO     nome de usuário do administrador
//   ADMIN_SENHA_HASH  hash scrypt da senha, no formato "scrypt:<sal hex>:<hash hex>"
//                     (gerado por "npm run admin:senha"; a senha em si não é guardada)
// Sem essas variáveis, o login responde 503 e as rotas protegidas continuam recusando acesso.
//
// As sessões ficam em memória (token aleatório -> validade) e terminam quando o servidor reinicia.

import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

export const DURACAO_SESSAO_MS = 2 * 60 * 60 * 1000; // 2 horas
export const MAXIMO_FALHAS = 5;                       // tentativas erradas por origem...
export const JANELA_FALHAS_MS = 15 * 60 * 1000;       // ...dentro de 15 minutos

const TAMANHO_HASH = 64;
const TAMANHO_MAXIMO_SENHA = 1024;
const FORMATO_HASH = /^scrypt:([0-9a-f]{32,}):([0-9a-f]{128})$/i;

export function gerarHashSenha(senha, sal = randomBytes(16)) {
    const hash = scryptSync(senha, sal, TAMANHO_HASH);
    return `scrypt:${sal.toString('hex')}:${hash.toString('hex')}`;
}

export function hashValido(texto) {
    return typeof texto === 'string' && FORMATO_HASH.test(texto);
}

export function senhaConfere(senha, hashArmazenado) {
    const partes = typeof hashArmazenado === 'string' ? hashArmazenado.match(FORMATO_HASH) : null;
    if (!partes || typeof senha !== 'string') return false;
    const esperado = Buffer.from(partes[2], 'hex');
    const calculado = scryptSync(senha, Buffer.from(partes[1], 'hex'), esperado.length);
    return timingSafeEqual(calculado, esperado);
}

// Compara textos em tempo constante (resumos SHA-256 têm sempre o mesmo tamanho)
function textosIguais(a, b) {
    const resumo = (t) => createHash('sha256').update(String(t)).digest();
    return timingSafeEqual(resumo(a), resumo(b));
}

// Usado quando o usuário está errado, para que a resposta leve o mesmo tempo
const HASH_DE_COMPARACAO = gerarHashSenha(randomBytes(16).toString('hex'));

export function criarAutenticador({ usuario, senhaHash, agora = Date.now } = {}) {
    const configurado = typeof usuario === 'string' && usuario.trim() !== '' && hashValido(senhaHash);
    const sessoes = new Map(); // token -> instante em que expira
    const falhas = new Map();  // origem -> { quantidade, inicio }

    function bloqueio(origem) {
        const registro = falhas.get(origem);
        if (!registro) return 0;
        const restante = registro.inicio + JANELA_FALHAS_MS - agora();
        if (restante <= 0) {
            falhas.delete(origem);
            return 0;
        }
        return registro.quantidade >= MAXIMO_FALHAS ? restante : 0;
    }

    function registrarFalha(origem) {
        const registro = falhas.get(origem);
        if (registro) registro.quantidade += 1;
        else falhas.set(origem, { quantidade: 1, inicio: agora() });
    }

    function removerExpiradas() {
        const instante = agora();
        for (const [token, expira] of sessoes) {
            if (expira <= instante) sessoes.delete(token);
        }
    }

    return {
        configurado,

        // Resultado: { token, expiraEmMs } | { erro: 'nao_configurado' | 'bloqueado' | 'credencial', ... }
        entrar({ usuario: usuarioInformado, senha, origem = 'desconhecida' }) {
            if (!configurado) return { erro: 'nao_configurado' };

            const espera = bloqueio(origem);
            if (espera > 0) return { erro: 'bloqueado', esperaSegundos: Math.ceil(espera / 1000) };

            const formatoOk = typeof usuarioInformado === 'string' && typeof senha === 'string'
                && senha.length <= TAMANHO_MAXIMO_SENHA;
            const usuarioOk = formatoOk && textosIguais(usuarioInformado, usuario);
            // O scrypt roda sempre, para não revelar pelo tempo se o usuário existe
            const senhaOk = senhaConfere(formatoOk ? senha : '', usuarioOk ? senhaHash : HASH_DE_COMPARACAO);

            if (!usuarioOk || !senhaOk) {
                registrarFalha(origem);
                return { erro: 'credencial' };
            }

            falhas.delete(origem);
            removerExpiradas();
            const token = randomBytes(32).toString('base64url');
            sessoes.set(token, agora() + DURACAO_SESSAO_MS);
            return { token, expiraEmMs: DURACAO_SESSAO_MS };
        },

        sessaoValida(token) {
            if (typeof token !== 'string' || token === '') return false;
            const expira = sessoes.get(token);
            if (expira === undefined) return false;
            if (expira <= agora()) {
                sessoes.delete(token);
                return false;
            }
            return true;
        },

        sair(token) {
            sessoes.delete(token);
        }
    };
}

// Autenticador do servidor, criado na primeira utilização a partir das variáveis de ambiente
let autenticador;

export function obterAutenticador() {
    if (!autenticador) {
        autenticador = criarAutenticador({
            usuario: process.env.ADMIN_USUARIO,
            senhaHash: process.env.ADMIN_SENHA_HASH
        });
    }
    return autenticador;
}
