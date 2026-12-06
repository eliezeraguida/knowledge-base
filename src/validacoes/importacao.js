// Validação do arquivo de importação de artigos (decisão D-003).
//
// Funções puras: não consultam nem alteram o banco. Recebem o conteúdo do arquivo já
// interpretado como JSON e devolvem { dados, avisos } ou { erros }.
// O que depende do banco (artigos já existentes, autores e categorias cadastrados,
// divergência de nome ou descrição) é verificado depois, na prévia e na importação.

import { gerarSlug } from '../services/artigoService.js';
import { CAMPOS_ACEITOS, LIMITES, emailValido, textoObrigatorio, validarArtigo } from './artigo.js';

export const CHAVES_ARQUIVO = ['autores', 'categorias', 'artigos'];
export const CAMPOS_AUTOR = ['nome', 'email', 'biografia'];
export const CAMPOS_CATEGORIA = ['nome', 'descricao'];

// Quantidades máximas por arquivo (D-003)
export const LIMITES_IMPORTACAO = { artigos: 100, autores: 50, categorias: 50 };

// Limite do schema (database/schema/01_schema.sql) que ainda não está em LIMITES
const LIMITE_NOME_AUTOR = 150;

function ehObjeto(valor) {
    return valor !== null && typeof valor === 'object' && !Array.isArray(valor);
}

// Campo opcional de texto livre (biografia, descricao). Ausente, null ou vazio vira null.
function textoOpcional(valor, campo, erros) {
    if (valor === undefined || valor === null) {
        return null;
    }
    if (typeof valor !== 'string') {
        erros.push(`"${campo}" deve ser um texto.`);
        return null;
    }
    const texto = valor.trim();
    if (texto.includes('\u0000')) {
        erros.push(`"${campo}" contém caractere nulo.`);
    }
    return texto || null;
}

// Lista opcional de declarações (autores ou categorias). Devolve os itens válidos.
function validarDeclaracoes(lista, chave, { campos, limite, validarItem, chaveUnica }, erros) {
    if (lista === undefined) {
        return [];
    }
    if (!Array.isArray(lista)) {
        erros.push(`"${chave}" deve ser uma lista.`);
        return [];
    }
    if (lista.length > limite) {
        erros.push(`"${chave}" aceita no máximo ${limite} itens (recebido: ${lista.length}).`);
        return [];
    }

    const itens = [];
    const vistos = new Map();

    lista.forEach((item, i) => {
        const caminho = `${chave}[${i}]`;
        if (!ehObjeto(item)) {
            erros.push(`"${caminho}" deve ser um objeto.`);
            return;
        }
        const desconhecidos = Object.keys(item).filter(campo => !campos.includes(campo));
        if (desconhecidos.length > 0) {
            erros.push(`"${caminho}": campo(s) não aceito(s): ${desconhecidos.join(', ')}. Campos aceitos: ${campos.join(', ')}.`);
        }

        const errosAntes = erros.length;
        const dados = validarItem(item, caminho, erros);
        if (erros.length > errosAntes || desconhecidos.length > 0) {
            return;
        }

        const chaveItem = chaveUnica(dados).toLowerCase();
        if (vistos.has(chaveItem)) {
            erros.push(`"${caminho}" repete a declaração de "${vistos.get(chaveItem)}".`);
            return;
        }
        vistos.set(chaveItem, caminho);
        itens.push(dados);
    });

    return itens;
}

function validarAutor(item, caminho, erros) {
    const nome = textoObrigatorio(item.nome, `${caminho}.nome`, LIMITE_NOME_AUTOR, erros);
    const email = textoObrigatorio(item.email, `${caminho}.email`, LIMITES.autor, erros);
    if (email && email.length <= LIMITES.autor && !emailValido(email)) {
        erros.push(`"${caminho}.email" está em formato inválido: ${email}.`);
    }
    const biografia = textoOpcional(item.biografia, `${caminho}.biografia`, erros);
    return { nome, email, biografia };
}

function validarCategoria(item, caminho, erros) {
    const nome = textoObrigatorio(item.nome, `${caminho}.nome`, LIMITES.categoria, erros);
    const descricao = textoOpcional(item.descricao, `${caminho}.descricao`, erros);
    return { nome, descricao };
}

// As mensagens de validarArtigo citam o campo sozinho ("titulo"); aqui ganham o caminho
// completo ("artigos[2].titulo"). Só o início da mensagem é alterado, nunca o texto do usuário.
const CAMPO_NO_INICIO = new RegExp(`^(Cada item de )?"(${CAMPOS_ACEITOS.join('|')})"`);

function comCaminho(mensagem, caminho) {
    if (CAMPO_NO_INICIO.test(mensagem)) {
        return mensagem.replace(CAMPO_NO_INICIO, (_, prefixo = '', campo) => `${prefixo}"${caminho}.${campo}"`);
    }
    return `"${caminho}": ${mensagem}`;
}

function validarArtigos(lista, erros) {
    if (!Array.isArray(lista)) {
        erros.push(`"artigos" é obrigatório e deve ser uma lista com 1 a ${LIMITES_IMPORTACAO.artigos} artigos.`);
        return [];
    }
    if (lista.length === 0 || lista.length > LIMITES_IMPORTACAO.artigos) {
        erros.push(`"artigos" deve ter de 1 a ${LIMITES_IMPORTACAO.artigos} artigos (recebido: ${lista.length}).`);
        return [];
    }

    const artigos = [];
    const slugs = new Map();

    lista.forEach((item, i) => {
        const caminho = `artigos[${i}]`;
        if (!ehObjeto(item)) {
            erros.push(`"${caminho}" deve ser um objeto.`);
            return;
        }

        const resultado = validarArtigo(item);
        if (resultado.erros) {
            erros.push(...resultado.erros.map(mensagem => comCaminho(mensagem, caminho)));
            return;
        }

        const slug = gerarSlug(resultado.dados.titulo);
        if (slugs.has(slug)) {
            erros.push(`"${caminho}.titulo" gera o slug "${slug}", o mesmo de "${slugs.get(slug)}.titulo".`);
            return;
        }
        slugs.set(slug, caminho);
        artigos.push({ ...resultado.dados, slug });
    });

    return artigos;
}

// Valida o arquivo inteiro. Devolve { dados: { autores, categorias, artigos }, avisos } ou { erros }.
// Autores e categorias declarados que nenhum artigo do arquivo cita não entram em "dados"
// e geram aviso (não serão criados).
export function validarImportacao(conteudo) {
    if (!ehObjeto(conteudo)) {
        return { erros: [`O arquivo deve conter um objeto JSON com as chaves: ${CHAVES_ARQUIVO.join(', ')}.`] };
    }

    const erros = [];

    const desconhecidas = Object.keys(conteudo).filter(chave => !CHAVES_ARQUIVO.includes(chave));
    if (desconhecidas.length > 0) {
        erros.push(`Chave(s) não aceita(s) no arquivo: ${desconhecidas.join(', ')}. Chaves aceitas: ${CHAVES_ARQUIVO.join(', ')}.`);
    }

    const autores = validarDeclaracoes(conteudo.autores, 'autores', {
        campos: CAMPOS_AUTOR,
        limite: LIMITES_IMPORTACAO.autores,
        validarItem: validarAutor,
        chaveUnica: autor => autor.email
    }, erros);

    const categorias = validarDeclaracoes(conteudo.categorias, 'categorias', {
        campos: CAMPOS_CATEGORIA,
        limite: LIMITES_IMPORTACAO.categorias,
        validarItem: validarCategoria,
        chaveUnica: categoria => categoria.nome
    }, erros);

    const artigos = validarArtigos(conteudo.artigos, erros);

    if (erros.length > 0) {
        return { erros };
    }

    // Declarações usadas: citadas por pelo menos um artigo do arquivo (sem diferenciar maiúsculas)
    const emailsCitados = new Set(artigos.flatMap(artigo => artigo.autores.map(email => email.toLowerCase())));
    const categoriasCitadas = new Set(artigos.flatMap(artigo => artigo.categorias.map(nome => nome.toLowerCase())));

    const avisos = [];
    const autoresUsados = autores.filter(autor => {
        const usado = emailsCitados.has(autor.email.toLowerCase());
        if (!usado) {
            avisos.push(`Autor declarado e não usado por nenhum artigo: ${autor.email} (não será criado).`);
        }
        return usado;
    });
    const categoriasUsadas = categorias.filter(categoria => {
        const usada = categoriasCitadas.has(categoria.nome.toLowerCase());
        if (!usada) {
            avisos.push(`Categoria declarada e não usada por nenhum artigo: ${categoria.nome} (não será criada).`);
        }
        return usada;
    });

    return { dados: { autores: autoresUsados, categorias: categoriasUsadas, artigos }, avisos };
}
