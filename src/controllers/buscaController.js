import {
    buscarArtigos,
    buscarArtigosRelacionados,
    buscarArtigoPorId
} from '../services/buscaService.js';

const LIMITE_PADRAO = 10;
const LIMITE_MAXIMO = 50;

// Lê um parâmetro inteiro da query string.
// Ausente ou vazio: devolve o valor padrão. Presente: aceita somente dígitos dentro da faixa.
// Devolve null quando o valor é inválido (ex.: "1.5", "0", "abc", parâmetro repetido).
function lerInteiro(valor, padrao, minimo, maximo) {
    if (valor === undefined || valor === '') {
        return padrao;
    }

    if (typeof valor !== 'string' || !/^\d+$/.test(valor)) {
        return null;
    }

    const numero = Number(valor);

    if (!Number.isSafeInteger(numero) || numero < minimo || numero > maximo) {
        return null;
    }

    return numero;
}

const STATUS_VALIDOS = ['publicado', 'rascunho', 'arquivado'];

// Lê o filtro opcional de status (decisão D-001).
// Ausente ou vazio: { valido: true, status: null } (todos os status).
// Informado: normaliza espaços e maiúsculas e aceita somente os valores de STATUS_VALIDOS.
// Parâmetro repetido (chega como lista) ou valor fora da lista: { valido: false }.
function lerStatus(valor) {
    if (valor === undefined) {
        return { valido: true, status: null };
    }

    if (typeof valor !== 'string') {
        return { valido: false };
    }

    const status = valor.trim().toLowerCase();

    if (status === '') {
        return { valido: true, status: null };
    }

    if (!STATUS_VALIDOS.includes(status)) {
        return { valido: false };
    }

    return { valido: true, status };
}

export async function pesquisar(req, res) {
    try {
        const termo = req.query.q;
        const pagina = lerInteiro(req.query.pagina, 1, 1, Number.MAX_SAFE_INTEGER);
        const limite = lerInteiro(req.query.limite, LIMITE_PADRAO, 1, LIMITE_MAXIMO);

        if (typeof termo !== 'string' || !termo.trim()) {
            return res.status(400).json({
                erro: 'Informe um termo para pesquisar.'
            });
        }

        if (pagina === null) {
            return res.status(400).json({
                erro: 'Parâmetro "pagina" inválido. Informe um número inteiro maior ou igual a 1.'
            });
        }

        if (limite === null) {
            return res.status(400).json({
                erro: `Parâmetro "limite" inválido. Informe um número inteiro entre 1 e ${LIMITE_MAXIMO}.`
            });
        }

        const filtro = lerStatus(req.query.status);

        if (!filtro.valido) {
            return res.status(400).json({
                erro: `Parâmetro "status" inválido. Valores aceitos: ${STATUS_VALIDOS.join(', ')}.`
            });
        }

        const resultado = await buscarArtigos(
            termo.trim(),
            pagina,
            limite,
            filtro.status
        );

        return res.status(200).json(resultado);

    } catch (erro) {
        console.error('Erro na pesquisa:', erro);

        return res.status(500).json({
            erro: 'Não foi possível realizar a pesquisa.'
        });
    }
}

// Retorna artigos relacionados por categorias e tags
export async function relacionados(req, res) {
    try {
        const id = Number(req.params.id);

        if (!Number.isSafeInteger(id) || id < 1) {
            return res.status(400).json({
                erro: 'ID do artigo inválido.'
            });
        }

        const resultado = await buscarArtigosRelacionados(id);

        if (resultado === null) {
            return res.status(404).json({
                erro: 'Artigo não encontrado.'
            });
        }

        return res.status(200).json({
            artigo_id: id,
            total: resultado.length,
            resultados: resultado
        });

    } catch (erro) {
        console.error('Erro ao buscar artigos relacionados:', erro);

        return res.status(500).json({
            erro: 'Não foi possível buscar artigos relacionados.'
        });
    }
}
// Busca os dados completos de um artigo pelo ID
export async function obterArtigo(req, res) {
    try {
        const id = Number(req.params.id);

        if (!Number.isSafeInteger(id) || id < 1) {
            return res.status(400).json({
                erro: 'ID do artigo inválido.'
            });
        }

        const artigo = await buscarArtigoPorId(id);

        if (!artigo) {
            return res.status(404).json({
                erro: 'Artigo não encontrado.'
            });
        }

        return res.status(200).json(artigo);

    } catch (erro) {
        console.error('Erro ao buscar artigo:', erro);

        return res.status(500).json({
            erro: 'Não foi possível buscar o artigo.'
        });
    }
}
