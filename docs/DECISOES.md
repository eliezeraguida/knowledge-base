# Registro de decisões — Knowledge Base

Cada decisão registra o contexto, o que foi decidido, as consequências e o estado da implementação. Decisões antigas não são apagadas: quando mudarem, uma nova decisão as substitui.

---

## D-001 — Status dos artigos nas buscas da API

**Data:** 10/11/2026
**Estado:** implementada em 10/11/2026 (testes de leitura aprovados; ver "Implementação e resultados")

### Contexto

Os artigos têm três status: `publicado`, `rascunho` e `arquivado` (restrição `ck_artigos_status` em `database/schema/01_schema.sql`). A massa atual tem 3.567 publicados, 807 rascunhos e 626 arquivados.

O objetivo acadêmico é demonstrar o banco de dados e a recuperação de informação por meio das rotas da API, sem interface administrativa. Os três status fazem parte da base e são úteis para demonstrar consultas e filtros.

A auditoria técnica observou que a busca retornava todos os status sem forma de filtrar (exemplo: para "docker", 124 publicados, 29 rascunhos e 20 arquivados).

### Decisão

| Rota | Comportamento decidido |
|---|---|
| `GET /api/busca` | Retorna artigos de **todos os status** por padrão. |
| `GET /api/busca?status=...` | Parâmetro **opcional** que restringe a um status: `publicado`, `rascunho` ou `arquivado`. |
| `GET /api/busca/:id/relacionados` | Considera **somente artigos publicados** como relacionados, inicialmente. O artigo de origem pode ter qualquer status. |
| `GET /api/artigos/:id` | Retorna o artigo com o **status atual**, qualquer que seja. |

PostgreSQL e Typesense preservam os três status. O filtro é um recurso de consulta, não uma área administrativa: não haverá autenticação, painel ou controle de permissões nesta versão.

### Análise técnica

- **Typesense:** o campo `status` já existe na coleção `artigos` como `string`, indexado e com `facet: true`. A filtragem funciona sem alterar a coleção nem reindexar. Teste de leitura com o termo "docker":
  - sem filtro: 173 resultados;
  - `filter_by=status:=publicado`: 124; `rascunho`: 29; `arquivado`: 20;
  - `filter_by=status:=invalido`: 0 resultados, **sem erro**. Por isso a API precisa validar o valor antes de enviá-lo.
- **PostgreSQL:** sem alteração. A restrição CHECK já limita os valores. Os relacionados passam a incluir a condição `a.status = 'publicado'` na consulta, coberta pelo índice `idx_artigos_status`.
- **Schema e modelo:** nenhuma incompatibilidade. Nenhuma tabela, coluna, índice ou campo novo é necessário.
- **Interface web (`public/js/app.js`):** não envia `status`, portanto continua buscando todos os status. Os relacionados exibidos na janela do artigo passam a mostrar apenas publicados.
- **Segurança:** o valor de `status` será aceito somente se pertencer à lista permitida, evitando que texto arbitrário seja inserido no `filter_by` do Typesense.

### Adaptações necessárias na API

1. `src/controllers/buscaController.js` (`pesquisar`): ler `req.query.status`; se informado, convertê-lo para minúsculas e aceitá-lo somente se for `publicado`, `rascunho` ou `arquivado`; caso contrário, responder **400** com mensagem indicando os valores aceitos.
2. `src/services/buscaService.js` (`buscarArtigos`): receber o status opcional e, quando informado, enviar `filter_by: status:=<valor>` ao Typesense. Incluir o filtro aplicado na resposta (por exemplo, `"status": "rascunho"` ou `null`).
3. `src/services/buscaService.js` (`buscarArtigosRelacionados`): acrescentar `AND a.status = 'publicado'` à seleção final dos artigos relacionados.
4. `README.md`: documentar o parâmetro `status` (seção 8.1) e a regra dos relacionados (seção 8.3).

### Testes previstos (somente leitura)

- Busca sem `status`: total igual à soma dos três status.
- Busca com cada status: todos os resultados com o status pedido.
- `status=PUBLICADO`: aceito (normalizado para minúsculas).
- `status=invalido`: **400**.
- Relacionados de um artigo em rascunho: todos os resultados com status `publicado`.
- `GET /api/artigos/:id` de um rascunho e de um arquivado: 200 com o status correto.

### Implementação e resultados

**Arquivos alterados:** `src/controllers/buscaController.js` (função `lerStatus` e validação), `src/services/buscaService.js` (`filter_by` na busca; `WHERE a.status = 'publicado'` e coluna `status` nos relacionados) e `README.md` (seções 8.1, 8.3 e 8.4). Schema, coleção e dados não foram alterados.

Além do previsto, os relacionados passaram a incluir o campo `status` de cada artigo, para facilitar a conferência no Postman.

**Testes executados em 10/11/2026** — somente leitura, API temporária na porta 3099 com Node.js 22, 41 verificações, 0 falhas:

| Verificação | Resultado |
|---|---|
| `q=*` sem status | 5.000 (`"status": null`) |
| `q=*` por status — API = Typesense = PostgreSQL | publicado 3.567 · rascunho 807 · arquivado 626 (soma 5.000) |
| `q=docker` sem status — API = Typesense | 173 |
| `q=docker` por status, percorrendo todas as páginas com `limite=50` | publicado 124 (3 páginas) · rascunho 29 · arquivado 20; todos os itens com o status pedido, sem repetição; soma 173 |
| `status=PUBLICADO` e `status=  Rascunho  ` | aceitos e normalizados (124 e 29) |
| `status=` (vazio) | sem filtro (173) |
| `status=invalido`, `publicados`, `publicado rascunho`, repetido | 400 |
| Regressão: `pagina=1.5`, `limite=0`, `limite=51`, `status` sem `q` | 400 |
| Relacionados de 6 origens (2 publicadas, 2 rascunhos, 2 arquivadas) | todos os itens publicados (conferido na resposta e no PostgreSQL); ordem igual à consulta de referência filtrada; em 5 das 6 listas havia de 1 a 6 itens não publicados no comportamento anterior |
| Relacionados `999999` / `abc` | 404 / 400 |
| `GET /api/artigos/:id` de rascunho, arquivado e publicado | 200 com o status correto |
| Interface web (`/`, `/js/app.js`) | 200 |
| Conferência final | 5.000 artigos no PostgreSQL e 5.000 documentos no Typesense; coleção não recriada |

Observação: nos testes, o Typesense também aceitou `status:=PUBLICADO` diretamente. A API não depende desse comportamento, pois normaliza e valida o valor antes de montar o filtro.

### Consequências

- A demonstração pode mostrar a recuperação de qualquer registro e, com o filtro, o uso de um campo estruturado combinado à busca textual.
- Relacionados podem retornar menos de 10 itens quando houver poucos publicados com categorias ou tags em comum.
- Uma futura área pública poderá mudar o padrão da busca para apenas publicados; isso exigirá uma nova decisão.

---

## D-002 — Indexação centralizada e consistência entre PostgreSQL e Typesense

**Data:** 10/11/2026
**Estado:** implementada (Fase A: código, testes de leitura e testes em ambiente descartável; Fase B: correção dos 2 documentos no ambiente de desenvolvimento, concluída em 10/11/2026).

### Contexto

- A busca usava o cliente oficial (`src/config/typesense.js`), enquanto a sincronização (`src/services/sincronizarTypesense.js`) usava `fetch` com endereço, chave e coleção configurados à parte. Além disso, o script executava a sincronização e fechava o pool do PostgreSQL ao ser importado, o que impedia a API de reaproveitá-lo.
- A auditoria encontrou 2 documentos divergentes no Typesense, com um caractere acentuado perdido no campo `conteudo`: artigo 221 (`máquina` → `mquina`) e artigo 1447 (`requisição` → `requisiço`).
- O diagnóstico (somente leitura) mostrou que o texto está correto no PostgreSQL, nos arquivos JSONL de origem e no corpo da requisição reconstruído byte a byte (`c3 a1` e `c3 a3` nas posições 252.893 do lote 1 e 243.803 do lote 6). O Typesense respondeu sucesso para os 5.000 documentos e não registrou aviso. A hipótese de corte em blocos de tamanho fixo (1 KB a 1 MB) foi descartada: nenhuma fronteira coincide com os caracteres perdidos.
- **Hipótese (não comprovada):** o corpo da importação é recebido pelo Typesense em partes de tamanho variável; quando a divisão cai entre os dois bytes de um caractere UTF-8, os dois pedaços seriam tratados como inválidos e descartados, sem erro. A tentativa de reprodução em ambiente descartável não reproduziu a perda (ver resultados abaixo); a causa permanece indeterminada.

### Decisão

1. **Módulo único de indexação** — `src/services/indexacaoTypesense.js`, sem efeitos ao ser importado:
   - `consultarDocumentos(ids?)`: monta os documentos a partir do PostgreSQL (somente leitura);
   - `serializarDocumento` / `serializarLote`: JSON com caracteres não ASCII escapados (por exemplo, `á` vira `\u00e1`), de modo que o corpo enviado contém apenas bytes ASCII;
   - `importarDocumentos`: upsert em lotes de 250 pelo cliente oficial, com o resultado de cada documento;
   - `lerDocumentosIndexados` e `verificarConsistencia`: comparação campo a campo (`titulo`, `resumo`, `conteudo`, `status`, `criado_em`, `autores`, `categorias`, `tags`), com lista de ausentes, divergentes e documentos sem artigo;
   - `indexarArtigos(ids)`: para a API, depois do COMMIT no PostgreSQL;
   - `sincronizarTudo()`: para a ferramenta de linha de comando e o Seeder.
   Toda importação é seguida de verificação; falhas e divergências são reenviadas individualmente uma vez e verificadas de novo.
2. **Ferramenta de linha de comando** — `src/services/sincronizarTypesense.js` passa a apenas usar o módulo, com o script `npm run sync:typesense` e as opções `--ids` e `--somente-verificar`. Código de saída 0 quando consistente e 1 em falha ou divergência. O caminho do arquivo não muda, então o Seeder continua chamando-o da mesma forma.
3. **Configuração única** — `src/config/typesense.js` exporta também o nome da coleção (`COLECAO`), usado pela busca e pela indexação.
4. **Regras preservadas** — o PostgreSQL é a fonte principal; nada é desfeito no banco por falha do Typesense; documentos no Typesense sem artigo correspondente são apenas informados, nunca apagados; a coleção não é recriada.

### Resultados já obtidos (somente leitura, ambiente atual)

| Verificação | Resultado |
|---|---|
| Importar o módulo | não abre conexões, não fecha o pool, não sincroniza; o processo termina sozinho |
| Serialização dos 5.000 documentos | 0 documentos com bytes fora do ASCII (antes: 5.000 de 5.000); 0 diferenças após decodificar; corpo total +10,2% (6,09 MB → 6,72 MB) |
| Artigos 221 e 1447 serializados | decodificação idêntica ao PostgreSQL (`máquina` e `requisição` presentes) |
| Caso sintético (emoji com par substituto, aspas, barra, quebra de linha, U+2028/U+2029, €) | ida e volta exata, somente ASCII |
| `npm run sync:typesense -- --somente-verificar` | 5.000 verificados, 0 ausentes, 2 divergentes (221 e 1447, campo `conteudo`), código de saída 1 |

5. **Uso pela API** — o cadastro `POST /api/artigos` chama `indexarArtigos` depois do `COMMIT`; se o Typesense falhar, o artigo permanece no PostgreSQL e a resposta (201) informa a indexação como pendente (README, seção 8.4).
6. **Node.js do Seeder** — `seed/executar.js` repassa `KB_NODE` (o Node.js que iniciou `npm run seed`) e avisa quando a versão está fora de 22 a 24; `seed/seed.py` usa `KB_NODE` e, sem ele, o `node` do PATH. Antes, o subprocesso usava o `node` do PATH, que em terminais não interativos é a versão 20 do sistema (foi o caso da carga real de 10/11/2026).

### Resultados dos testes em ambiente descartável (10/11/2026)

Contêineres `kbd2-pg` (`postgres:16`, porta 55432, banco `kb_teste`) e `kbd2-ts` (`typesense:30.2`, porta 18108), isolados dos serviços reais e removidos ao final. Schema aplicado e 5.000 artigos carregados pelo Seeder do repositório.

| Teste | Resultado |
|---|---|
| Seeder completo (Node 22) | código 0; 5.000 artigos; coleção criada; 5.000 sucessos; verificação com 0 divergentes |
| Reprodução com a serialização antiga (UTF-8, cópia fiel do envio anterior) | 10 rodadas (5 com Node 20, 5 com Node 22) e mais 20 rodadas com Node 20 — 150.000 importações de documentos — **0 divergências**: a perda **não foi reproduzida** |
| Nova serialização (ASCII) | 10 rodadas (5 com Node 20, 5 com Node 22) — 0 divergências |
| Divergência provocada no artigo 221 | `--somente-verificar` (completa e por `--ids`) lista o 221 e termina com código 1; `--ids 221` reindexa e verifica (código 0); verificação completa seguinte: 0 divergências |
| Divergência provocada no 1447 + sincronização completa | 5.000 sucessos, 0 divergências, código 0 |
| Documento só no Typesense (sem artigo) | informado na verificação (código 1) e **não apagado** |
| Ferramenta com Typesense ou PostgreSQL inacessível | código 1 com mensagem de erro |
| Seeder: reexecução / PostgreSQL inacessível / Typesense inacessível | 0 (0 artigos inseridos) / 1 / 2 (PostgreSQL preservado) |
| Seeder iniciado com Node 20 | aviso de versão; o sincronizador também roda com Node 20 (mesmo Node do processo) |
| Seeder iniciado com Node 22 | sem aviso; sincronizador com Node 22 |

**Serviços reais:** impressões digitais do PostgreSQL (artigos e vínculos) e do Typesense (exportação completa) idênticas antes e depois dos testes; coleção `artigos` com 5.000 documentos e a mesma data de criação.

**Conclusão sobre a causa:** não comprovada. O transporte em ASCII elimina a classe de problemas ligada a caracteres de vários bytes no corpo da requisição, e a verificação após cada importação passa a detectar e reenviar qualquer divergência, qualquer que seja a causa. Limitação: o reenvio automático só foi exercido pela opção `--ids` e pela sincronização completa; o caso de uma perda ocorrer dentro da própria importação não pôde ser provocado de forma controlada.

### Correção no ambiente de desenvolvimento (Fase B — concluída em 10/11/2026)

Executada com autorização específica, reenviando somente os 2 documentos (sem nova sincronização dos 5.000, sem recriar a coleção e sem alterar o PostgreSQL):

| Etapa | Resultado |
|---|---|
| `npm run sync:typesense -- --ids 221,1447` | 2 sucessos, 0 falhas; verificação dos 2 documentos com 0 divergências; código 0 |
| `npm run sync:typesense -- --somente-verificar` | 5.000 verificados, 0 ausentes, 0 divergentes; código 0 |
| Artigos 221 e 1447 no Typesense | "máquina" e "requisição" presentes; as formas corrompidas não existem mais |
| PostgreSQL | impressão digital idêntica antes e depois |
| Coleção `artigos` | 5.000 documentos, mesma data de criação |

---

## D-003 — Importação de artigos por arquivo JSON

**Data:** 05/12/2026
**Estado:** implementada (segunda entrega): validação, prévia, acesso de administrador, confirmação transacional, indexação do lote e tela de importação.

### Contexto

Para a segunda entrega, o Knowledge Base passa a permitir que vários artigos sejam incluídos de uma vez, enviando um arquivo JSON pela interface web. Hoje só existe o cadastro unitário `POST /api/artigos`, usado pelo Postman; a interface web apenas pesquisa e exibe artigos.

O que já existe e será reaproveitado:

- **validação compartilhada** (`src/validacoes/artigo.js`): `validarArtigo` valida cada artigo com as mesmas regras do cadastro, incluindo o formato do e-mail dos autores;
- **gravação transacional** (`src/services/artigoService.js`): localização de autores por e-mail e categorias por nome, geração do slug, criação de tags e vínculos; hoje abre a própria transação e precisará gravar dentro de uma transação recebida;
- **duplicidade de artigos**: reconhecida pelo **slug** gerado do título (sem acentos, minúsculo, com hífens), protegido pelo índice único `LOWER(slug)`;
- **regras do schema**: índices únicos sem diferenciar maiúsculas em e-mail de autor, nome de categoria, nome de tag e slug; gatilhos adiados que exigem ao menos 1 autor e 1 categoria por artigo no `COMMIT`;
- **indexação** (`indexarArtigos(ids)`, D-002): aceita vários artigos, importa em lotes e verifica a consistência; o comando `npm run sync:typesense -- --ids ...` conclui indexações pendentes.

### Decisão

**Formato do arquivo:** um objeto JSON com três listas, e nenhuma outra chave:

| Chave | Obrigatória | Conteúdo |
|---|---|---|
| `autores` | Não | Autores **novos** que os artigos usam: `nome` (obrigatório, até 150 caracteres), `email` (obrigatório, formato de e-mail, até 254) e `biografia` (opcional) |
| `categorias` | Não | Categorias **novas** que os artigos usam: `nome` (obrigatório, até 100 caracteres) e `descricao` (opcional) |
| `artigos` | Sim | De 1 a 100 artigos, cada um com **os mesmos campos e regras** do `POST /api/artigos` (`titulo`, `resumo`, `conteudo`, `status`, `autores` por e-mail, `categorias` por nome, `tags`) |

**Fluxo:**

1. Na área do administrador (`/admin.html`), o usuário escolhe o arquivo `.json`.
2. **Prévia** — `POST /api/importacoes/previa`: o navegador envia o conteúdo do arquivo como JSON; o servidor valida tudo e consulta o banco **somente para leitura**, inclusive para saber quais slugs já existem. Nada é gravado. A resposta mostra erros, artigos a criar, artigos a ignorar, autores, categorias e tags a criar e avisos.
3. O usuário confirma (botão habilitado só se o lote for válido e houver artigo novo).
4. **Confirmação** — `POST /api/importacoes`: o navegador reenvia o mesmo arquivo; o servidor **refaz toda a análise** (o banco pode ter mudado desde a prévia) e grava o lote em **uma transação**.
5. Depois do `COMMIT`, os artigos criados são indexados no Typesense, e a resposta informa o resultado.

**Regras:**

| Situação | Comportamento |
|---|---|
| Artigo cujo slug já existe no banco | **Ignorado**, nunca sobrescrito; listado na prévia e no resultado. Os demais são importados. O conteúdo do arquivo não é comparado com o do banco. |
| Todos os artigos já existem | A prévia informa que nenhum artigo novo será criado; nada é gravado. |
| Artigo com texto igual ao de um existente, mas título que gera outro slug | Tratado como **novo**. A detecção por conteúdo fica para uma evolução futura. |
| Dois artigos do arquivo com o mesmo slug | Lote **rejeitado por inteiro**. |
| Qualquer artigo, autor ou categoria inválido | Lote **rejeitado por inteiro**; a resposta lista **todos** os erros com a posição (por exemplo, `artigos[3]: "titulo" é obrigatório...`). |
| Autor citado por e-mail que não existe no banco nem está declarado | Erro de validação: lote rejeitado. O mesmo vale para categorias. |
| Autor declarado que já existe (mesmo e-mail) | Reaproveitado **sem atualizar** nome nem biografia; aviso se o nome do arquivo for diferente. |
| Categoria declarada que já existe (mesmo nome) | Reaproveitada **sem atualizar** a descrição; aviso se a descrição do arquivo for diferente. |
| Autor ou categoria declarado criado por outro cadastro entre a análise e a gravação | Reaproveitado sem ser alterado (`ON CONFLICT DO NOTHING`); o lote continua. |
| Autor ou categoria declarado e não usado | **Não é criado**; aviso na prévia. "Usado" significa citado por pelo menos um artigo que será criado (artigos ignorados não contam). |
| Tag inexistente | **Criada automaticamente**, como no cadastro unitário, e listada na prévia como tag nova. |
| Mesmo arquivo enviado de novo | O arquivo não é registrado. Os artigos já importados têm slug existente e são ignorados; se nenhum for novo, nada é gravado. |
| Falha no PostgreSQL durante a gravação | `ROLLBACK`: nada fica gravado; o mesmo arquivo pode ser reenviado. |
| Falha ou demora do Typesense (limite de **30 s** para o lote) | O cadastro **não é desfeito** (D-002). A resposta informa `indexacao.status = pendente`, os ids e o comando `npm run sync:typesense -- --ids ...`. Esse estado não é gravado no banco. |

**Identificação de artigos repetidos:** pelo **slug**, com a regra e o índice único `LOWER(slug)` que o projeto já tem. A prévia e a importação consultam os slugs existentes antes de gravar; o índice único garante a regra mesmo quando dois envios gravam ao mesmo tempo. Vale para qualquer arquivo: um artigo já importado por outro arquivo também é reconhecido, porque o título gera o mesmo slug.

Nesta fase não há hash do arquivo nem hash por artigo, e nada do arquivo é registrado (nem nome, nem data). Consequência aceita: um artigo com o mesmo texto de outro, mas com título que gere outro slug, entra como artigo novo. Exemplo na base atual: os artigos 151 e 359 têm o mesmo conteúdo, com títulos diferentes. A detecção por conteúdo fica para uma evolução futura.

**Transporte e limites:**

- o conteúdo do arquivo é enviado como corpo `application/json`; a rota de importação usa um `express.json()` próprio, com limite de **1 MB**, e fica registrada **antes** do `express.json()` global, cujo limite (100 KB) não muda;
- até **100 artigos**, **50 autores** e **50 categorias** declarados por arquivo; cada artigo mantém os limites do cadastro (até 20 autores, categorias e tags, título até 200 caracteres);
- nenhuma dependência nova e nenhum upload multipart.

**Cuidados com a entrada:**

- extensão e `Content-Type` não são confiáveis;
- o JSON é interpretado dentro de tratamento de erro;
- chaves desconhecidas são rejeitadas em todos os níveis;
- o nome do arquivo fica só na interface: não é enviado ao servidor nem registrado;
- as consultas continuam parametrizadas;
- a interface exibe o conteúdo do arquivo apenas com `textContent`.

### Exemplo de arquivo

Supondo que o autor `marina.teles@knowledgebase.example` e a categoria `SQL e PostgreSQL` já existam:

```json
{
  "autores": [
    {
      "nome": "Rafael Souza",
      "email": "rafael.souza@knowledgebase.example",
      "biografia": "Administrador de bancos de dados."
    }
  ],
  "categorias": [
    {
      "nome": "Administração de Banco de Dados",
      "descricao": "Rotinas de manutenção, backup e desempenho."
    }
  ],
  "artigos": [
    {
      "titulo": "Rotina de VACUUM no PostgreSQL",
      "resumo": "Quando e por que executar o VACUUM.",
      "conteudo": "## Visão geral\n\nO VACUUM recupera o espaço ocupado por linhas removidas.",
      "status": "publicado",
      "autores": ["rafael.souza@knowledgebase.example"],
      "categorias": ["Administração de Banco de Dados"],
      "tags": ["postgresql", "vacuum"]
    },
    {
      "titulo": "Backup lógico com pg_dump",
      "resumo": "Cópia de segurança de um banco PostgreSQL.",
      "conteudo": "## Comando básico\n\nO pg_dump gera um arquivo com a estrutura e os dados.",
      "autores": ["marina.teles@knowledgebase.example", "rafael.souza@knowledgebase.example"],
      "categorias": ["SQL e PostgreSQL", "Administração de Banco de Dados"]
    }
  ]
}
```

Prévia esperada:

- 2 artigos a criar (o segundo como `rascunho`, status padrão);
- 1 autor e 1 categoria a criar;
- tags novas: as que ainda não existirem entre `postgresql` e `vacuum`;
- nenhum aviso.

Se o banco já tivesse um artigo com o slug `rotina-de-vacuum-no-postgresql`, ele seria listado como ignorado, e apenas o segundo artigo seria criado.

### Mudança no banco

Nenhuma. A importação usa as tabelas, os índices únicos e os gatilhos que já existem em `01_schema.sql`. Não há tabela de importações, coluna de hash nem coluna com o estado da indexação, e não é preciso aplicar migração no banco de desenvolvimento.

### Acesso de administrador

O cadastro (`POST /api/artigos`) e toda a importação (`/api/importacoes`, prévia e confirmação) exigem login de administrador. Busca, leitura de artigos, relacionados e a interface de pesquisa continuam públicas.

- **Um único administrador**, sem cadastro público nem tabela de usuários. A credencial fica fora do código, no `.env`: `ADMIN_USUARIO` e `ADMIN_SENHA_HASH` (hash scrypt gerado por `npm run admin:senha`; a senha em si não é guardada). Sem essas variáveis, o login responde 503 e as rotas protegidas continuam recusando acesso.
- **Verificação no backend:** `POST /api/admin/login` confere a senha e cria uma sessão em memória de 2 horas, identificada por um token aleatório em cookie `HttpOnly` e `SameSite=Strict`. A página não contém credencial nem lê o token. As sessões terminam quando o servidor reinicia.
- **Respostas:** 401 sem login ou com credencial incorreta; 429 após 5 tentativas erradas da mesma origem em 15 minutos. Na importação, a sessão é verificada antes da leitura do arquivo.
- **Tela:** `/admin.html`, identificada por "LOGIN ADMINISTRADOR"; depois do login, a mesma página mostra a importação (arquivo, prévia e confirmação).

- **Cookie `Secure`:** sempre em produção (`NODE_ENV=production`) e, fora dela, quando a requisição chega por HTTPS. No desenvolvimento local por HTTP (WSL) o cookie fica sem `Secure`, senão o navegador não o devolveria. Em produção a aplicação precisa ser acessada por HTTPS; por HTTP, o navegador descarta o cookie e o login não se mantém.

Limitação: o servidor aceita conexões em todas as interfaces de rede da máquina e, sem `NODE_ENV=production`, aceita a sessão por HTTP. Por isso, fora de produção com HTTPS, o MVP continua restrito a **ambiente local ou rede privada**.

### Consequências

- Vários artigos podem ser incluídos de uma vez, com prévia antes de gravar e sem risco de sobrescrever artigos existentes.
- Um lote é gravado por completo ou não é gravado; artigos já existentes são a única parte que fica de fora, e isso aparece antes da confirmação.
- O cadastro unitário e a importação seguem as mesmas regras de validação, pelo mesmo módulo.
- A transação de um lote é mais longa que a do cadastro unitário; os limites de tamanho mantêm essa duração pequena.
- Se outro cadastro gravar o mesmo slug entre a verificação e a gravação do lote, o lote inteiro é desfeito e responde 409; o usuário pode repetir a importação.
- Artigos com indexação pendente ficam fora da busca até a execução do `sync:typesense`, mesma limitação da D-002.
- Artigos com o mesmo texto e títulos diferentes não são reconhecidos como repetidos; a detecção por conteúdo fica para uma evolução futura.

### Etapas de implementação

Cada etapa foi revisada e testada antes da seguinte, com testes que gravam dados somente em ambiente descartável. Todas estão concluídas; o registro de cada uma está no `IA_LOG.md`.

0. Registro desta decisão.
1. Validação do arquivo (`src/validacoes/importacao.js`), apenas funções e testes isolados.
2. Gravação de artigo dentro de uma transação recebida, sem mudar o `POST /api/artigos`.
3. Prévia (`POST /api/importacoes/previa`), somente leitura no banco.
   - Acesso de administrador protegendo o cadastro e a importação.
4. Importação transacional (`POST /api/importacoes`).
5. Indexação do lote depois do `COMMIT`.
   - As etapas 4 e 5 foram implementadas juntas, na confirmação: `confirmarImportacao` refaz a análise e grava o lote com `gravarArtigo` em uma transação; o controller indexa os artigos criados com limite de 30 s e responde 201 (`indexacao.status` `indexado` ou `pendente`, com os ids e o comando). Sem artigo novo, responde 200 sem gravar; erro em um artigo desfaz o lote (409 para slug criado durante a gravação, 500 para outras falhas), com a posição do artigo.
6. Tela de importação na interface web.
7. Documentação (README e IA_LOG).
