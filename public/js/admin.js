// Tela LOGIN ADMINISTRADOR (decisão D-003).
// A página não guarda credencial nem token: o servidor confere usuário e senha e devolve
// um cookie HttpOnly, que o navegador envia sozinho nas requisições seguintes.

const formularioLogin = document.getElementById('form-login');
const campoUsuario = document.getElementById('campo-usuario');
const campoSenha = document.getElementById('campo-senha');
const painelAdmin = document.getElementById('painel-admin');
const botaoSair = document.getElementById('botao-sair');
const mensagemAdmin = document.getElementById('mensagem-admin');
const areaImportacao = document.getElementById('area-importacao');

// Mostra o login ou a área do administrador (painel e importação) e avisa os outros scripts
function mostrarSessao(autenticado) {
    formularioLogin.hidden = autenticado;
    painelAdmin.hidden = !autenticado;
    areaImportacao.hidden = !autenticado;
    document.dispatchEvent(new CustomEvent('sessao-admin', { detail: { autenticado } }));
}

// A tela de importação avisa quando o servidor responde 401 (sessão expirada ou servidor reiniciado)
document.addEventListener('sessao-expirada', () => {
    mensagemAdmin.textContent = 'Sua sessão expirou. Faça login novamente.';
    mostrarSessao(false);
    campoUsuario.focus();
});

async function lerResposta(resposta) {
    try {
        return await resposta.json();
    } catch {
        return {};
    }
}

async function verificarSessao() {
    try {
        const resposta = await fetch('/api/admin/sessao');
        const dados = await lerResposta(resposta);
        mostrarSessao(dados.autenticado === true);
    } catch {
        mensagemAdmin.textContent = 'Não foi possível consultar o servidor.';
    }
}

formularioLogin.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    mensagemAdmin.textContent = 'Verificando...';

    try {
        const resposta = await fetch('/api/admin/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ usuario: campoUsuario.value, senha: campoSenha.value })
        });
        const dados = await lerResposta(resposta);
        campoSenha.value = '';

        if (resposta.ok) {
            mensagemAdmin.textContent = dados.mensagem || 'Login realizado.';
            mostrarSessao(true);
        } else {
            mensagemAdmin.textContent = dados.erro || 'Não foi possível fazer login.';
        }
    } catch {
        mensagemAdmin.textContent = 'Não foi possível consultar o servidor.';
    }
});

botaoSair.addEventListener('click', async () => {
    try {
        await fetch('/api/admin/logout', { method: 'POST' });
        mensagemAdmin.textContent = 'Sessão encerrada.';
    } catch {
        mensagemAdmin.textContent = 'Não foi possível consultar o servidor.';
    }
    await verificarSessao();
});

verificarSessao();
