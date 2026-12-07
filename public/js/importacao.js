// Tela de importação de artigos por arquivo JSON (decisão D-003), na área do administrador.
//
// Fluxo: o administrador escolhe o arquivo -> "Ver prévia" envia o conteúdo do arquivo como JSON
// para POST /api/importacoes/previa (nada é gravado) -> "Confirmar importação" envia o MESMO
// conteúdo para POST /api/importacoes, que valida e analisa tudo de novo antes de gravar.
// O conteúdo vai como corpo application/json (sem upload multipart); o nome do arquivo fica
// só na tela. Todo texto vindo do arquivo ou do servidor é exibido com textContent.

(() => {
    const LIMITE_BYTES = 1024 * 1024; // mesmo limite do servidor (1 MB)

    const campoArquivo = document.getElementById('campo-arquivo');
    const botaoPrevia = document.getElementById('botao-previa');
    const botaoConfirmar = document.getElementById('botao-confirmar');
    const mensagem = document.getElementById('mensagem-importacao');
    const resultado = document.getElementById('resultado-importacao');

    let conteudoArquivo = null; // texto do arquivo, reenviado sem alteração na confirmação
    let enviando = false;

    // ------------------------------------------------------------- utilidades

    function elemento(tag, texto, classe) {
        const el = document.createElement(tag);
        if (texto !== undefined) el.textContent = texto;
        if (classe) el.className = classe;
        return el;
    }

    // Bloco com título e lista; não aparece quando a lista está vazia
    function secaoLista(titulo, itens, classe, contar = true) {
        if (!itens || itens.length === 0) return null;
        const secao = elemento('section', undefined, classe);
        secao.append(elemento('h3', contar ? `${titulo} (${itens.length})` : titulo));
        const lista = elemento('ul');
        for (const item of itens) lista.append(elemento('li', item));
        secao.append(lista);
        return secao;
    }

    function mostrarResultado(titulo, partes) {
        resultado.replaceChildren(elemento('h3', titulo, 'titulo-resultado'), ...partes.filter(Boolean));
        resultado.focus();
    }

    function limpar(texto = '') {
        resultado.replaceChildren();
        mensagem.textContent = texto;
        botaoConfirmar.disabled = true;
    }

    function atualizarBotoes() {
        botaoPrevia.disabled = enviando || conteudoArquivo === null;
        if (enviando) botaoConfirmar.disabled = true;
    }

    async function lerResposta(resposta) {
        try {
            return await resposta.json();
        } catch {
            return {};
        }
    }

    async function enviar(url) {
        const resposta = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: conteudoArquivo
        });
        const dados = await lerResposta(resposta);
        if (resposta.status === 401) {
            document.dispatchEvent(new Event('sessao-expirada'));
        }
        return { status: resposta.status, dados };
    }

    // Erros do servidor: mensagem principal e, quando houver, a lista de detalhes e a posição
    function mostrarErro(dados, padrao) {
        const detalhes = Array.isArray(dados.detalhes) ? dados.detalhes : [];
        const extras = [];
        if (dados.posicao) extras.push(`Posição no arquivo: ${dados.posicao}.`);
        if (dados.slug) extras.push(`Slug: ${dados.slug}.`);
        mensagem.textContent = 'O arquivo não foi importado. Veja os erros abaixo.';
        mostrarResultado('Erros encontrados', [
            elemento('p', dados.erro || padrao, 'texto-erro'),
            secaoLista('Detalhes', [...detalhes, ...extras], 'lista-erros')
        ]);
    }

    const descreverArtigo = a => `${a.titulo} (${a.posicao}, slug "${a.slug}"${a.status ? `, ${a.status}` : ''})`;
    const descreverIgnorado = a => `${a.titulo} (${a.posicao}): ${a.motivo} Artigo existente: #${a.artigo_existente.id} — ${a.artigo_existente.titulo}.`;

    // ------------------------------------------------------------- escolha do arquivo

    campoArquivo.addEventListener('change', async () => {
        conteudoArquivo = null;
        limpar();
        const arquivo = campoArquivo.files[0];

        if (arquivo) {
            if (arquivo.size > LIMITE_BYTES) {
                mensagem.textContent = `O arquivo "${arquivo.name}" tem mais de 1 MB e não pode ser importado.`;
            } else {
                try {
                    conteudoArquivo = await arquivo.text();
                    mensagem.textContent = `Arquivo "${arquivo.name}" selecionado. Clique em "Ver prévia".`;
                } catch {
                    mensagem.textContent = 'Não foi possível ler o arquivo selecionado.';
                }
            }
        }
        atualizarBotoes();
    });

    // ------------------------------------------------------------- prévia

    botaoPrevia.addEventListener('click', async () => {
        if (enviando || conteudoArquivo === null) return;
        enviando = true;
        limpar('Analisando o arquivo...');
        atualizarBotoes();

        try {
            const { status, dados } = await enviar('/api/importacoes/previa');

            if (status === 200) {
                const r = dados.resumo;
                mensagem.textContent = `Prévia pronta: ${r.artigos_a_criar} artigo(s) novo(s), ${r.artigos_ignorados} ignorado(s).`;
                mostrarResultado('Prévia da importação', [
                    elemento('p', dados.mensagem),
                    secaoLista('Resumo', [
                        `Artigos novos: ${r.artigos_a_criar}`,
                        `Artigos ignorados (já existem): ${r.artigos_ignorados}`,
                        `Autores a criar: ${r.autores_a_criar}`,
                        `Categorias a criar: ${r.categorias_a_criar}`,
                        `Tags a criar: ${r.tags_a_criar}`
                    ], undefined, false),
                    secaoLista('Artigos novos', dados.artigos.criar.map(descreverArtigo)),
                    secaoLista('Artigos ignorados', dados.artigos.ignorar.map(descreverIgnorado)),
                    secaoLista('Autores a criar', dados.autores.criar.map(a => `${a.nome} <${a.email}>`)),
                    secaoLista('Categorias a criar', dados.categorias.criar.map(c => c.nome)),
                    secaoLista('Tags a criar', dados.tags.criar),
                    secaoLista('Avisos', dados.avisos, 'lista-avisos')
                ]);
                botaoConfirmar.disabled = !dados.pode_confirmar;
            } else if (status !== 401) {
                mostrarErro(dados, 'Não foi possível gerar a prévia.');
            }
        } catch {
            mensagem.textContent = 'Não foi possível consultar o servidor.';
        } finally {
            enviando = false;
            atualizarBotoes();
        }
    });

    // ------------------------------------------------------------- confirmação

    botaoConfirmar.addEventListener('click', async () => {
        if (enviando || conteudoArquivo === null) return;
        enviando = true;
        mensagem.textContent = 'Importando... aguarde.';
        atualizarBotoes();

        try {
            const { status, dados } = await enviar('/api/importacoes');

            if (status === 201) {
                const r = dados.resumo;
                const indexacao = dados.indexacao.status === 'indexado'
                    ? 'Indexação no Typesense: concluída. Os artigos já aparecem na pesquisa.'
                    : `Indexação no Typesense: pendente. ${dados.indexacao.mensagem}`;
                mensagem.textContent = `Importação concluída: ${r.artigos_criados} artigo(s) criado(s).`;
                mostrarResultado('Importação concluída', [
                    elemento('p', dados.mensagem),
                    elemento('p', indexacao, dados.indexacao.status === 'indexado' ? undefined : 'texto-aviso'),
                    secaoLista('Resumo', [
                        `Artigos criados: ${r.artigos_criados}`,
                        `Artigos ignorados (já existiam): ${r.artigos_ignorados}`,
                        `Autores criados: ${r.autores_criados}`,
                        `Categorias criadas: ${r.categorias_criadas}`,
                        `Tags criadas: ${r.tags_criadas}`
                    ], undefined, false),
                    secaoLista('Artigos criados', dados.artigos.criados.map(a => `#${a.id} — ${descreverArtigo(a)}`)),
                    secaoLista('Artigos ignorados', dados.artigos.ignorados.map(descreverIgnorado)),
                    secaoLista('Avisos', dados.avisos, 'lista-avisos')
                ]);
                // Lote gravado: para importar outro, escolha um novo arquivo
                conteudoArquivo = null;
                campoArquivo.value = '';
            } else if (status === 200) {
                mensagem.textContent = 'Nada foi importado.';
                mostrarResultado('Nada foi importado', [
                    elemento('p', dados.mensagem),
                    secaoLista('Artigos ignorados', dados.artigos.ignorados.map(descreverIgnorado)),
                    secaoLista('Avisos', dados.avisos, 'lista-avisos')
                ]);
            } else if (status !== 401) {
                mostrarErro(dados, 'Não foi possível importar os artigos. Nada foi gravado.');
            }
        } catch {
            mensagem.textContent = 'Não foi possível confirmar o resultado. Gere a prévia de novo para ver o estado atual.';
        } finally {
            enviando = false;
            atualizarBotoes();
        }
    });

    // ------------------------------------------------------------- sessão

    // Ao sair ou perder a sessão, descarta o arquivo e o resultado da tela
    document.addEventListener('sessao-admin', (evento) => {
        if (!evento.detail.autenticado) {
            conteudoArquivo = null;
            campoArquivo.value = '';
            limpar();
            atualizarBotoes();
        }
    });
})();
