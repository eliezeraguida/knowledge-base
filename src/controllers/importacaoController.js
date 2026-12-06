// POST /api/importacoes/previa — prévia da importação de artigos por JSON (decisão D-003).
//
// Fluxo: valida o formato do arquivo (validarImportacao) -> consulta o PostgreSQL somente
// para leitura (gerarPrevia) -> responde com o que seria criado, ignorado e reaproveitado.
// Nada é gravado no PostgreSQL nem no Typesense.

import { gerarPrevia } from '../services/importacaoService.js';
import { validarImportacao } from '../validacoes/importacao.js';

export async function previa(req, res) {
    const validacao = validarImportacao(req.body);

    if (validacao.erros) {
        return res.status(400).json({ erro: 'Arquivo de importação inválido.', detalhes: validacao.erros });
    }

    let resultado;
    try {
        resultado = await gerarPrevia(validacao.dados);
    } catch (erro) {
        console.error('Erro ao gerar a prévia da importação:', erro);
        return res.status(500).json({ erro: 'Não foi possível gerar a prévia da importação. Nada foi gravado.' });
    }

    if (resultado.erros) {
        return res.status(422).json({
            erro: 'O arquivo cita autores ou categorias que não existem e não foram declarados.',
            detalhes: resultado.erros
        });
    }

    const { previa: dadosPrevia } = resultado;
    return res.status(200).json({
        ...dadosPrevia,
        avisos: [...validacao.avisos, ...dadosPrevia.avisos]
    });
}
