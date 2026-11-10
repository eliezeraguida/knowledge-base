// Ferramenta de linha de comando para sincronizar o Typesense com o PostgreSQL (decisão D-002).
// Toda a lógica fica em indexacaoTypesense.js; este arquivo só interpreta as opções,
// imprime o relatório, define o código de saída e fecha o pool de conexões.
//
// Uso:
//   npm run sync:typesense                              sincroniza todos os artigos e verifica
//   npm run sync:typesense -- --ids 221,1447            reindexa somente os artigos informados
//   npm run sync:typesense -- --somente-verificar       apenas compara (não grava nada)
//   npm run sync:typesense -- --somente-verificar --ids 221,1447
//
// Códigos de saída: 0 = consistente | 1 = falha de importação, divergência ou erro.
// O Seeder (seed/seed.py) executa este arquivo e trata o código 1 como falha no Typesense.

import 'dotenv/config';
import { pool } from '../config/database.js';
import { COLECAO } from '../config/typesense.js';
import { indexarArtigos, sincronizarTudo, verificarConsistencia } from './indexacaoTypesense.js';

function lerOpcoes(argv) {
    const opcoes = { somenteVerificar: false, ids: null };

    for (let i = 0; i < argv.length; i++) {
        if (argv[i] === '--somente-verificar') {
            opcoes.somenteVerificar = true;
        } else if (argv[i] === '--ids') {
            const valor = argv[++i] || '';
            const ids = valor.split(',').map(v => v.trim()).filter(Boolean);
            if (ids.length === 0 || ids.some(id => !/^\d+$/.test(id))) {
                throw new Error('Informe --ids com números separados por vírgula (ex.: --ids 221,1447).');
            }
            opcoes.ids = ids;
        } else {
            throw new Error(`Opção desconhecida: ${argv[i]}`);
        }
    }

    return opcoes;
}

function imprimirVerificacao(titulo, v) {
    console.log(`\n${titulo}: ${v.verificados} documento(s) verificados.`);
    console.log(`Ausentes no Typesense: ${v.ausentes.length}`);
    console.log(`Divergentes: ${v.divergentes.length}`);
    for (const d of v.divergentes.slice(0, 20)) {
        console.log(`  - artigo ${d.id}: campo(s) ${d.campos.join(', ')}`);
    }
    for (const id of v.ausentes.slice(0, 20)) {
        console.log(`  - artigo ${id}: ausente no Typesense`);
    }
    if (v.semArtigo.length > 0) {
        console.log(`Documentos no Typesense sem artigo no PostgreSQL (não são apagados): ${v.semArtigo.length}`);
    }
}

function imprimirRelatorio(r) {
    console.log('\nSincronização finalizada.');
    console.log(`Sucessos: ${r.importacao.sucessos}`);
    console.log(`Falhas: ${r.importacao.falhas.length}`);
    for (const f of r.importacao.falhas.slice(0, 20)) {
        console.log(`  - artigo ${f.id}: ${f.erro}`);
    }
    imprimirVerificacao('Verificação', r.primeiraVerificacao);
    if (r.reenviados.length > 0) {
        console.log(`\nReenviados individualmente: ${r.reenviados.length} (${r.reenviados.slice(0, 20).join(', ')})`);
        imprimirVerificacao('Verificação após o reenvio', r.verificacaoFinal);
    }
    if (r.naoEncontradosNoPostgres?.length) {
        console.log(`\nArtigos inexistentes no PostgreSQL (ignorados): ${r.naoEncontradosNoPostgres.join(', ')}`);
    }
}

async function main() {
    const opcoes = lerOpcoes(process.argv.slice(2));

    if (!process.env.TYPESENSE_API_KEY) {
        throw new Error('TYPESENSE_API_KEY não encontrada no .env');
    }

    console.log(`Coleção: ${COLECAO} | Node.js ${process.version}`);

    if (opcoes.somenteVerificar) {
        const v = await verificarConsistencia({ ids: opcoes.ids });
        imprimirVerificacao('Verificação (somente leitura)', v);
        return v.consistente;
    }

    const progresso = ({ lote, processados, total }) =>
        console.log(`Lote ${lote}: ${processados}/${total} processados`);

    const relatorio = opcoes.ids
        ? await indexarArtigos(opcoes.ids)
        : await sincronizarTudo({ aoProgredir: progresso });

    console.log(`Artigos encontrados no PostgreSQL: ${relatorio.total}`);
    imprimirRelatorio(relatorio);

    return relatorio.verificacaoFinal.consistente;
}

try {
    const consistente = await main();
    if (!consistente) {
        console.error('\nResultado: o Typesense NÃO está consistente com o PostgreSQL.');
        process.exitCode = 1;
    } else {
        console.log('\nResultado: Typesense consistente com o PostgreSQL.');
    }
} catch (erro) {
    console.error('Erro na sincronização:', erro.message);
    process.exitCode = 1;
} finally {
    await pool.end();
}
