// Importação de artigos por JSON (decisão D-003). Rotas restritas ao administrador.
//
// POST /api/importacoes/previa — valida o arquivo (validarImportacao) -> consulta o PostgreSQL
//   somente para leitura (gerarPrevia) -> responde com o que seria criado, ignorado e
//   reaproveitado. Nada é gravado no PostgreSQL nem no Typesense.
//
// POST /api/importacoes — confirmação: valida o arquivo de novo -> refaz a análise e grava o
//   lote em UMA transação (confirmarImportacao) -> depois do COMMIT, indexa os artigos criados
//   no Typesense. Falha na indexação não desfaz a importação: a resposta informa "pendente".

import { ErroCadastro } from '../services/artigoService.js';
import { confirmarImportacao, gerarPrevia } from '../services/importacaoService.js';
import { indexarArtigos } from '../services/indexacaoTypesense.js';
import { validarImportacao } from '../validacoes/importacao.js';

const TEMPO_LIMITE_INDEXACAO_MS = 30000; // limite para indexar o lote (D-003)

const ERRO_REFERENCIAS = 'O arquivo cita autores ou categorias que não existem e não foram declarados.';

function arquivoInvalido(res, erros) {
    return res.status(400).json({ erro: 'Arquivo de importação inválido.', detalhes: erros });
}

export async function previa(req, res) {
    const validacao = validarImportacao(req.body);

    if (validacao.erros) {
        return arquivoInvalido(res, validacao.erros);
    }

    let resultado;
    try {
        resultado = await gerarPrevia(validacao.dados);
    } catch (erro) {
        console.error('Erro ao gerar a prévia da importação:', erro);
        return res.status(500).json({ erro: 'Não foi possível gerar a prévia da importação. Nada foi gravado.' });
    }

    if (resultado.erros) {
        return res.status(422).json({ erro: ERRO_REFERENCIAS, detalhes: resultado.erros });
    }

    const { previa: dadosPrevia } = resultado;
    return res.status(200).json({
        ...dadosPrevia,
        avisos: [...validacao.avisos, ...dadosPrevia.avisos]
    });
}

// Indexa os artigos criados, com tempo limite. Nunca lança erro: devolve a situação da indexação.
async function indexarLote(ids) {
    const pendente = (pendentes, motivo) => ({
        status: 'pendente',
        mensagem: `Os artigos foram gravados no PostgreSQL, mas ${motivo}. Execute: npm run sync:typesense -- --ids ${pendentes.join(',')}`,
        ids_pendentes: pendentes
    });

    let temporizador;
    try {
        const relatorio = await Promise.race([
            indexarArtigos(ids),
            new Promise((_, rejeitar) => {
                temporizador = setTimeout(
                    () => rejeitar(new Error(`tempo limite de ${TEMPO_LIMITE_INDEXACAO_MS / 1000} s excedido`)),
                    TEMPO_LIMITE_INDEXACAO_MS
                );
            })
        ]);

        const final = relatorio.verificacaoFinal;
        const pendentes = [...final.ausentes, ...final.divergentes.map(d => d.id), ...relatorio.naoEncontradosNoPostgres];
        if (final.consistente && pendentes.length === 0) {
            return { status: 'indexado', total: ids.length };
        }
        return pendente(pendentes, 'alguns documentos do Typesense não ficaram consistentes');

    } catch (erro) {
        console.error(`Indexação dos artigos ${ids.join(',')} pendente:`, erro.message);
        return { ...pendente(ids, 'não foi possível indexá-los no Typesense agora'), erro: erro.message };

    } finally {
        clearTimeout(temporizador);
    }
}

export async function confirmar(req, res) {
    const validacao = validarImportacao(req.body);

    if (validacao.erros) {
        return arquivoInvalido(res, validacao.erros);
    }

    let resultado;
    try {
        resultado = await confirmarImportacao(validacao.dados);
    } catch (erro) {
        const posicao = erro.posicao ?? erro.detalhes?.posicao;
        if (erro instanceof ErroCadastro && erro.status === 409) {
            return res.status(409).json({
                erro: 'Um artigo do lote passou a existir durante a importação. Nada foi gravado; envie o arquivo novamente.',
                ...erro.detalhes
            });
        }
        if (erro instanceof ErroCadastro) {
            return res.status(erro.status).json({ erro: `${erro.message} Nada foi gravado.`, ...erro.detalhes });
        }
        console.error(`Erro ao importar artigos${posicao ? ` (${posicao})` : ''}:`, erro);
        return res.status(500).json({
            erro: 'Não foi possível importar os artigos. Nada foi gravado.',
            ...(posicao ? { posicao } : {})
        });
    }

    if (resultado.erros) {
        return res.status(422).json({ erro: ERRO_REFERENCIAS, detalhes: resultado.erros });
    }

    const { previa: analise } = resultado;
    const avisos = [...validacao.avisos, ...analise.avisos];

    if (!resultado.gravado) {
        return res.status(200).json({
            mensagem: 'Nenhum artigo novo: todos os artigos do arquivo já existem. Nada foi gravado.',
            gravado: false,
            artigos: { criados: [], ignorados: analise.artigos.ignorar },
            avisos
        });
    }

    // Depois do COMMIT: indexação no Typesense (falha não desfaz a importação)
    const indexacao = await indexarLote(resultado.criados.map(a => a.id));

    return res.status(201).json({
        mensagem: indexacao.status === 'indexado'
            ? 'Importação concluída e artigos indexados.'
            : 'Importação concluída no PostgreSQL; indexação no Typesense pendente.',
        gravado: true,
        resumo: {
            artigos_criados: resultado.criados.length,
            artigos_ignorados: analise.artigos.ignorar.length,
            autores_criados: resultado.autores.length,
            categorias_criadas: resultado.categorias.length,
            tags_criadas: resultado.tags.length
        },
        artigos: { criados: resultado.criados, ignorados: analise.artigos.ignorar },
        autores_criados: resultado.autores,
        categorias_criadas: resultado.categorias,
        tags_criadas: resultado.tags,
        avisos,
        indexacao
    });
}
