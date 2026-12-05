// Validação dos dados de um artigo, compartilhada pelo cadastro (POST /api/artigos)
// e pela futura importação de artigos por JSON.
//
// Regras extraídas de src/controllers/artigoController.js. Acréscimo posterior:
// formato básico de e-mail dos autores (a existência continua sendo verificada no service).

import { gerarSlug } from '../services/artigoService.js';

export const STATUS_VALIDOS = ['publicado', 'rascunho', 'arquivado'];
export const CAMPOS_ACEITOS = ['titulo', 'resumo', 'conteudo', 'status', 'autores', 'categorias', 'tags'];
export const MAXIMO_ITENS = 20;

// Limites do schema (database/schema/01_schema.sql)
export const LIMITES = { titulo: 200, autor: 254, categoria: 100, tag: 50 };

// Formato básico nome@dominio.extensao: sem espaços, um único @ e domínio com ao menos
// um ponto, sem partes vazias entre os pontos (recusa ana@.x.com, ana@a..com, ana@dominio.).
// Não verifica se o e-mail existe nem se o autor está cadastrado.
const FORMATO_EMAIL = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;

export function emailValido(texto) {
    return typeof texto === 'string' && texto.length <= LIMITES.autor && FORMATO_EMAIL.test(texto);
}

export function textoObrigatorio(valor, campo, limite, erros) {
    if (typeof valor !== 'string' || !valor.trim()) {
        erros.push(`"${campo}" é obrigatório e deve ser um texto não vazio.`);
        return null;
    }
    const texto = valor.trim();
    if (limite && texto.length > limite) {
        erros.push(`"${campo}" deve ter no máximo ${limite} caracteres (recebido: ${texto.length}).`);
    }
    if (texto.includes('\u0000')) {
        erros.push(`"${campo}" contém caractere nulo.`);
    }
    return texto;
}

// Lista de textos sem repetição (sem diferenciar maiúsculas), mantendo a primeira grafia.
export function listaDeTextos(valor, campo, { obrigatoria, limite }, erros) {
    if (valor === undefined && !obrigatoria) {
        return [];
    }
    if (!Array.isArray(valor)) {
        erros.push(`"${campo}" deve ser uma lista${obrigatoria ? ' com ao menos um item' : ''}.`);
        return [];
    }

    const itens = [];
    const vistos = new Set();

    for (const item of valor) {
        if (typeof item !== 'string' || !item.trim()) {
            erros.push(`"${campo}" deve conter apenas textos não vazios.`);
            return [];
        }
        const texto = item.trim();
        if (texto.length > limite) {
            erros.push(`Cada item de "${campo}" deve ter no máximo ${limite} caracteres ("${texto.slice(0, 30)}...").`);
            return [];
        }
        if (!vistos.has(texto.toLowerCase())) {
            vistos.add(texto.toLowerCase());
            itens.push(texto);
        }
    }

    if (obrigatoria && itens.length === 0) {
        erros.push(`"${campo}" deve ter ao menos um item.`);
    }
    if (itens.length > MAXIMO_ITENS) {
        erros.push(`"${campo}" aceita no máximo ${MAXIMO_ITENS} itens.`);
    }

    return itens;
}

// Valida os dados de um artigo. Devolve { dados } ou { erros }.
export function validarArtigo(corpo) {
    if (corpo === null || typeof corpo !== 'object' || Array.isArray(corpo)) {
        return { erros: ['Envie um objeto JSON no corpo da requisição (Content-Type: application/json).'] };
    }

    const erros = [];

    const desconhecidos = Object.keys(corpo).filter(campo => !CAMPOS_ACEITOS.includes(campo));
    if (desconhecidos.length > 0) {
        erros.push(`Campo(s) não aceito(s): ${desconhecidos.join(', ')}. Campos aceitos: ${CAMPOS_ACEITOS.join(', ')}.`);
    }

    const titulo = textoObrigatorio(corpo.titulo, 'titulo', LIMITES.titulo, erros);
    const resumo = textoObrigatorio(corpo.resumo, 'resumo', null, erros);
    const conteudo = textoObrigatorio(corpo.conteudo, 'conteudo', null, erros);

    let status = 'rascunho';
    if (corpo.status !== undefined) {
        status = typeof corpo.status === 'string' ? corpo.status.trim().toLowerCase() : '';
        if (!STATUS_VALIDOS.includes(status)) {
            erros.push(`"status" inválido. Valores aceitos: ${STATUS_VALIDOS.join(', ')}.`);
        }
    }

    const autores = listaDeTextos(corpo.autores, 'autores', { obrigatoria: true, limite: LIMITES.autor }, erros);
    const emailsInvalidos = autores.filter(email => !emailValido(email));
    if (emailsInvalidos.length > 0) {
        erros.push(`"autores" contém e-mail em formato inválido: ${emailsInvalidos.join(', ')}.`);
    }
    const categorias = listaDeTextos(corpo.categorias, 'categorias', { obrigatoria: true, limite: LIMITES.categoria }, erros);
    const tags = listaDeTextos(corpo.tags, 'tags', { obrigatoria: false, limite: LIMITES.tag }, erros);

    if (titulo && !gerarSlug(titulo)) {
        erros.push('"titulo" precisa conter letras ou números para gerar o slug.');
    }

    if (erros.length > 0) {
        return { erros };
    }

    return { dados: { titulo, resumo, conteudo, status, autores, categorias, tags } };
}
