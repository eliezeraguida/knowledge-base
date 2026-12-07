# Knowledge Base — Smart-Base

Sistema de gerenciamento e recuperação de informações por meio de artigos e conteúdos técnicos.

**Disciplina:** Banco de Dados II  
**Curso:** Ciência da Computação — Unifacvest  
**Professor:** Willen Leolatto Carneiro  
**Prazo de entrega:** 10/11/2026  
**Desenvolvimento:** individual  
**Status:** MVP funcional — 5.000 artigos, busca no Typesense e cadastro pela API

---

## 1. Objetivo do projeto

Desenvolver um MVP de uma base de conhecimento capaz de armazenar, organizar e recuperar informações estruturadas por meio de artigos técnicos.

O projeto utiliza um banco de dados relacional para persistência e um mecanismo especializado para busca textual, demonstrando técnicas de modelagem, integridade dos dados, conteinerização e recuperação da informação.

O desenvolvimento é realizado de forma incremental, priorizando a compreensão das decisões técnicas e a implementação das funcionalidades.

## 2. Escopo da aplicação

A aplicação representa um catálogo de conhecimento que permite organizar artigos técnicos por autores, categorias e tags.

Cada artigo possui título, identificação por slug, resumo, conteúdo textual, status e datas de criação e atualização.

O sistema contempla:

- Armazenamento de artigos com textos longos.
- Cadastro e relacionamento de autores.
- Organização de artigos por categorias.
- Classificação de artigos por tags.
- Integridade dos relacionamentos.
- Cadastro estruturado de artigos pela API (`POST /api/artigos`), com transação no PostgreSQL e indexação no Typesense.
- Importação de vários artigos por arquivo JSON, com prévia antes de gravar.
- Acesso de administrador para o cadastro e a importação; busca e leitura continuam públicas.
- Pesquisa textual nos conteúdos.
- Recuperação de resultados conforme a relevância.
- Filtro opcional por status (`publicado`, `rascunho`, `arquivado`).
- Consulta individual de artigos.
- Identificação de artigos relacionados por categorias e tags.
- Paginação dos resultados.
- Sincronização e verificação de consistência entre PostgreSQL e Typesense.
- Interface web para demonstrar as funcionalidades.

O foco acadêmico principal continua sendo o backend, a persistência dos dados e a recuperação da informação.

**Observação:** a interface gráfica não é um dos critérios centrais de avaliação definidos no enunciado. Foi desenvolvida como recurso complementar para facilitar a demonstração e a utilização do sistema.

## 3. Tecnologias utilizadas

### 3.1. Base obrigatória

- **Docker:** conteinerização dos serviços.
- **Docker Compose:** gerenciamento da infraestrutura.
- **PostgreSQL 16:** banco de dados relacional principal.
- **Node.js 22:** ambiente de execução do backend.
- **Git:** controle de versão.
- **GitHub:** hospedagem do repositório.

### 3.2. Trilha de expansão escolhida

**Trilha B — Motor de Busca**

Ferramenta escolhida: **Typesense**.

O Typesense é utilizado como mecanismo externo de indexação e recuperação textual.

A integração permite pesquisar informações nos campos:

- Título.
- Resumo.
- Conteúdo.

A pesquisa utiliza pesos diferentes para os campos, priorizando o título, seguido pelo resumo e pelo conteúdo.

### 3.3. Dependências principais

- Express: criação das rotas HTTP e gerenciamento das requisições.
- pg: comunicação entre Node.js e PostgreSQL.
- dotenv: carregamento das variáveis de ambiente.
- typesense: comunicação com o mecanismo de busca.

### 3.4. Interface web

A interface foi desenvolvida com tecnologias web básicas:

- HTML: estrutura das páginas.
- CSS: apresentação visual e responsividade.
- JavaScript: comunicação com a API e interatividade.

Não foi utilizado um framework frontend.

## 4. Arquitetura da aplicação

A arquitetura utiliza o PostgreSQL como fonte principal dos dados e o Typesense como índice especializado de pesquisa.

### Responsabilidade dos componentes

**PostgreSQL**

- Armazenamento permanente dos dados.
- Integridade referencial.
- Restrições e validações.
- Relacionamentos entre entidades.
- Consulta dos dados completos dos artigos.

**Node.js e Express**

- Recebimento das requisições.
- Comunicação com o banco de dados.
- Integração com o Typesense.
- Organização das regras de negócio.
- Disponibilização da API REST.

**Typesense**

- Indexação dos artigos.
- Pesquisa textual.
- Recuperação de resultados.
- Ordenação por relevância.

**Frontend**

- Apresentação dos resultados da pesquisa.
- Paginação.
- Visualização dos detalhes dos artigos.
- Exibição de artigos relacionados.

**Docker**

- Execução dos serviços em contêineres.
- Padronização do ambiente de desenvolvimento.

### Fluxo de pesquisa

1. O usuário informa um termo na interface.
2. O frontend envia uma requisição à API.
3. O Express recebe a requisição.
4. A rota encaminha a solicitação ao controller.
5. O controller valida os parâmetros.
6. O serviço consulta o Typesense.
7. O mecanismo retorna os documentos encontrados.
8. A API entrega os resultados em formato JSON.
9. O frontend apresenta os resultados ao usuário.

O PostgreSQL permanece como fonte principal dos dados. O índice do Typesense é uma representação utilizada para acelerar a recuperação das informações.

### Fluxo de consulta de um artigo

1. O usuário seleciona um artigo nos resultados.
2. O frontend solicita os dados completos à API.
3. A API consulta o PostgreSQL.
4. O serviço recupera o artigo e seus relacionamentos.
5. O frontend apresenta o conteúdo completo em uma janela de detalhes.
6. A aplicação solicita os artigos relacionados ao artigo selecionado.

### Fluxo de cadastro de um artigo

1. O cliente (por exemplo, o Postman) envia `POST /api/artigos` com o artigo em JSON.
2. O controller valida o corpo.
3. O serviço grava artigo, tags novas e relacionamentos em uma única transação no PostgreSQL.
4. Depois do `COMMIT`, o artigo é indexado no Typesense.
5. A API responde 201 com o artigo completo (detalhes na seção 8.4).

### Recuperação de artigos relacionados

A identificação de artigos relacionados utiliza os relacionamentos armazenados no PostgreSQL.

O critério atual considera:

- Categorias em comum: 2 pontos.
- Tags em comum: 1 ponto.

Os artigos são ordenados pela pontuação de relevância, com limite de até 10 resultados. Somente artigos publicados entram como relacionados (decisão D-001).

Essa funcionalidade utiliza os relacionamentos existentes no banco de dados, sem depender de similaridade semântica ou inteligência artificial.

## 5. Modelagem do banco de dados

O modelo relacional utiliza sete tabelas.

| Tabela | Responsabilidade |
|---|---|
| `artigos` | Armazenar os artigos e seus conteúdos |
| `autores` | Armazenar os autores |
| `categorias` | Organizar os artigos por categoria |
| `tags` | Armazenar palavras-chave |
| `artigo_autores` | Relacionar artigos e autores |
| `artigo_categorias` | Relacionar artigos e categorias |
| `artigo_tags` | Relacionar artigos e tags |

### Relacionamentos

Os artigos podem possuir vários autores, categorias e tags.

Essas associações são implementadas por relacionamentos muitos-para-muitos (N:N), utilizando tabelas intermediárias.

### Regras de integridade

O banco contempla:

- Chaves primárias e estrangeiras.
- Restrições de unicidade.
- Campos obrigatórios.
- Validações por CHECK.
- Índices para consultas.
- Triggers para atualização automática de datas.
- Proteção da data de criação.
- Regras de associação entre artigos, autores e categorias.

O diagrama entidade-relacionamento e a documentação da modelagem estão disponíveis na pasta `docs` (`DER.md` e `MODELAGEM_LOGICA.md`). As decisões de comportamento do sistema estão em `docs/DECISOES.md`.

## 6. Massa de dados fictícios

O projeto utiliza registros fictícios para demonstrar o funcionamento da persistência e da recuperação de informações.

A massa é formada por duas partes:

1. **Base consolidada (1.000 artigos):** resultado da consolidação inicial de duas fontes independentes (Claude e Antigravity), exportado do banco `knowledge_base`.
2. **Expansão (4.000 artigos):** artigos fictícios gerados de forma reproduzível a partir de 200 tópicos técnicos novos, escritos à mão, que não repetem os tópicos da base.

**Massa completa importada pelo Seeder:**

| Registro | Base | Expansão | Total |
|---|---:|---:|---:|
| Artigos | 1.000 | 4.000 | 5.000 |
| Autores | 54 | — (reutiliza os da base) | 54 |
| Categorias | 17 | — (reutiliza as da base) | 17 |
| Tags | 385 | 310 novas | 695 |
| Relações artigo-autor | 1.439 | 5.832 | 7.271 |
| Relações artigo-categoria | 1.593 | 5.880 | 7.473 |
| Relações artigo-tag | 2.523 | 9.495 | 12.018 |

Os totais foram conferidos em um ambiente descartável (PostgreSQL e Typesense temporários). O ambiente local de desenvolvimento passa a ter os 5.000 artigos depois que `npm run seed` for executado nele.

Os dados foram produzidos para fins de demonstração acadêmica.

Os arquivos originais e os materiais de consolidação permanecem no repositório enquanto sua necessidade é avaliada.

### Massa versionada e Seeder

A massa consolidada foi **exportada do banco `knowledge_base`** (não é reconstruída a partir dos bancos originais) e está versionada em `seed/data/`:

| Arquivo | Conteúdo |
|---|---|
| `autores.json` | 54 autores (`nome`, `email`, `biografia`) |
| `categorias.json` | 17 categorias (`nome`, `descricao`) |
| `tags.json` | 385 tags (`nome`) |
| `artigos.jsonl` | 1.000 artigos, um por linha, com os vínculos por chave natural (e-mail do autor, nome da categoria e da tag) |
| `artigos_expansao.jsonl` | 4.000 artigos da expansão, no mesmo formato de `artigos.jsonl` |
| `tags_expansao.json` | 310 tags novas usadas pela expansão (nenhuma duplica uma tag da base) |

Os quatro arquivos da base consolidada não são alterados pela expansão; a integridade deles é conferida por hash SHA-256.

#### Como a expansão foi gerada

O gerador fica em `seed/gerador/` e não é executado pelo `npm run seed` — o Seeder apenas importa os arquivos já gerados e versionados.

- `topicos/*.txt`: 200 tópicos escritos à mão (definições, funcionamento, exemplo, passos, erros, boas práticas, termos, perguntas e situações de uso).
- `gerar_expansao.py`: monta 20 artigos por tópico, cada um em um formato diferente (guia, tutorial, estudos de caso, comparações, checklist, glossário, exercícios etc.), usando partes diferentes do tópico. Usa semente fixa: duas execuções produzem arquivos idênticos.
- Os autores são escolhidos entre os que já publicam na área do tópico na base; categorias e tags existentes são reaproveitadas, e tags novas só são criadas quando não há equivalente.
- `verificar_expansao.py`: confere, sem acessar bancos, quantidades, unicidade de títulos e slugs (inclusive contra a base), vínculos obrigatórios, tags e indicadores de diversidade do texto.

```bash
.venv/bin/python seed/gerador/gerar_expansao.py      # regenera seed/data/*_expansao.*
.venv/bin/python seed/gerador/verificar_expansao.py  # verificação somente leitura
```

Os IDs não são exportados: o PostgreSQL gera novos IDs e o Seeder resolve os vínculos pelas chaves naturais, que são únicas no schema (`LOWER(email)`, `LOWER(nome)`, `LOWER(slug)`).

O Seeder (`seed/seed.py`, em Python) é executado com um único comando:

```bash
npm run seed
```

Ele:

1. Lê a base e a expansão e valida os 5.000 artigos em conjunto (campos obrigatórios, tamanhos, status, datas, duplicidades e referências) antes de acessar o banco.
2. Importa autores, categorias, tags, artigos e vínculos em **uma única transação**. As regras do schema "artigo com pelo menos um autor e uma categoria" são conferidas no `COMMIT`; se algo falhar, nada é gravado.
3. É **idempotente**: registros já existentes (mesmo e-mail, nome ou slug) são ignorados e nunca atualizados. Reexecutar não duplica dados.
4. Só depois de a importação ser confirmada, verifica a coleção do Typesense: **cria apenas se não existir** (nunca apaga nem recria) e sincroniza os documentos com `upsert`, reutilizando `src/services/sincronizarTypesense.js` (seção 7). Ao final, os documentos indexados são comparados campo a campo com o PostgreSQL.

O sincronizador é executado com o **mesmo Node.js que iniciou `npm run seed`** (repassado por `seed/executar.js`). Se a versão estiver fora da faixa 22 a 24, o Seeder exibe um aviso; use `nvm use` antes.

Códigos de saída: `0` sucesso; `1` erro de validação ou de PostgreSQL (o Typesense não é acionado); `2` PostgreSQL importado, mas falha ou divergência no Typesense (os dados importados são preservados; basta rodar `npm run seed` ou `npm run sync:typesense` novamente).

O Seeder não altera o schema, não cria tabelas e não apaga bancos, dados ou coleções.

#### Sobre o `seed/exportar.py`

O script `seed/exportar.py` foi usado para extrair a **base consolidada original de 1.000 artigos** do banco `knowledge_base` (somente leitura, saída determinística). Ele exporta tudo o que estiver no banco.

**Não o execute sobre `seed/data` depois da importação da expansão** sem uma decisão específica: ele gravaria os 5.000 artigos nos arquivos da base, misturando base e expansão e duplicando os artigos de `artigos_expansao.jsonl`. Para apenas inspecionar o banco, use uma pasta fora de `seed/data`:

```bash
.venv/bin/python seed/exportar.py --destino /tmp/exportacao
```

## 7. Mecanismo de busca — Typesense

O Typesense é executado em contêiner Docker, separado do PostgreSQL.

A coleção utilizada chama-se `artigos`.

Os documentos indexados contêm:

- Identificação do artigo.
- Título.
- Resumo.
- Conteúdo.
- Autores.
- Categorias.
- Tags.
- Status.
- Data de criação.

### Critério de pesquisa

A consulta utiliza os campos `titulo`, `resumo` e `conteudo`, com pesos de relevância de 5, 3 e 1, respectivamente.

Isso significa que uma correspondência no título recebe prioridade maior do que uma correspondência apenas no conteúdo.

### Indexação e consistência

A indexação está concentrada em `src/services/indexacaoTypesense.js` (decisão [D-002](docs/DECISOES.md#d-002--indexação-centralizada-e-consistência-entre-postgresql-e-typesense)). O PostgreSQL é a fonte principal: o módulo apenas lê o banco e nunca desfaz nada nele.

- Os documentos são montados a partir do PostgreSQL e enviados ao Typesense em lotes de 250, com `upsert` (cria ou substitui pelo `id`). A coleção nunca é apagada nem recriada.
- O JSON enviado tem os caracteres não ASCII escapados (por exemplo, `á` vira `\u00e1`), de modo que o corpo da requisição contém apenas bytes ASCII. O Typesense armazena o texto original, com acentos.
- Após cada importação, os documentos são comparados campo a campo com o PostgreSQL; os que falharem ou divergirem são reenviados uma vez, individualmente, e verificados de novo.
- Documentos no Typesense sem artigo correspondente são apenas informados, nunca apagados.

Ferramenta de linha de comando:

```bash
npm run sync:typesense
```

```bash
npm run sync:typesense -- --somente-verificar
```

```bash
npm run sync:typesense -- --ids 221,1447
```

| Comando | O que faz | Grava no Typesense? |
|---|---|---|
| `npm run sync:typesense` | Sincroniza todos os artigos e verifica | Sim |
| `... -- --ids 221,1447` | Reindexa somente os artigos informados e verifica | Sim, apenas esses |
| `... -- --somente-verificar` | Compara PostgreSQL e Typesense e lista divergências | Não |

Código de saída: `0` quando o Typesense está consistente com o PostgreSQL; `1` em falha de importação, divergência ou erro de conexão.

**Situação atual (10/11/2026):** a verificação havia encontrado 2 documentos divergentes (artigos 221 e 1447, com um caractere acentuado perdido no campo `conteudo` durante uma carga anterior). Os dois foram reindexados com `--ids 221,1447`, e a verificação seguinte resultou em 5.000 documentos verificados, 0 ausentes e 0 divergentes. Ver D-002.

A sincronização automática do índice após alterações nos artigos pela API será feita pelo mesmo módulo (`indexarArtigos`), quando o cadastro for implementado.

## 8. API REST

A aplicação disponibiliza endpoints para pesquisa, consulta individual e recuperação de artigos relacionados.

### 8.1. Pesquisa de artigos

**Endpoint:**

`GET /api/busca`

**Parâmetros:**

| Parâmetro | Obrigatório | Descrição |
|---|---|---|
| `q` | Sim | Termo da pesquisa. `*` retorna todos os documentos (útil para demonstração) |
| `status` | Não | Filtra por `publicado`, `rascunho` ou `arquivado`. Sem o parâmetro, a busca considera **todos os status** |
| `pagina` | Não | Número da página. Padrão: 1 |
| `limite` | Não | Resultados por página. Padrão: 10. Máximo: 50 |

O valor de `status` não diferencia maiúsculas de minúsculas e ignora espaços nas pontas (`PUBLICADO` equivale a `publicado`). Informado vazio (`status=`), equivale a não filtrar. A regra está registrada na decisão [D-001](docs/DECISOES.md#d-001--status-dos-artigos-nas-buscas-da-api).

**Exemplos:**

Pesquisa simples (todos os status):

`GET http://localhost:3000/api/busca?q=refatoração`

Pesquisa com paginação:

`GET http://localhost:3000/api/busca?q=refatoração&pagina=2&limite=5`

Pesquisa somente em rascunhos:

`GET http://localhost:3000/api/busca?q=docker&status=rascunho`

Todos os documentos de um status (demonstração com `q=*`):

`GET http://localhost:3000/api/busca?q=*&status=arquivado`

**Exemplo de resposta:**

```json
{
  "termo": "docker",
  "status": "rascunho",
  "total": 29,
  "pagina": 1,
  "limite": 10,
  "resultados": []
}
```

O campo `status` da resposta mostra o filtro aplicado (`null` quando a busca considera todos os status). O campo `resultados` contém os artigos encontrados; o exemplo apresenta apenas a estrutura resumida da resposta.

Contagens conferidas em 10/11/2026 (API, Typesense e PostgreSQL iguais):

| Consulta | Todos | `publicado` | `rascunho` | `arquivado` |
|---|---:|---:|---:|---:|
| `q=*` | 5.000 | 3.567 | 807 | 626 |
| `q=docker` | 173 | 124 | 29 | 20 |

**Respostas:**

| Situação | Status HTTP |
|---|---|
| Pesquisa válida | 200 |
| `q` ausente ou vazio | 400 |
| `pagina` que não seja inteiro maior ou igual a 1 (ex.: `0`, `1.5`, `abc`) | 400 |
| `limite` que não seja inteiro entre 1 e 50 (ex.: `0`, `51`, `2.5`, `xyz`) | 400 |
| `status` fora de `publicado`, `rascunho` e `arquivado` (ex.: `invalido`, `publicados`) | 400 |
| Parâmetro repetido (ex.: `status=publicado&status=rascunho`) | 400 |
| Falha ao consultar o Typesense | 500 |

Quando `pagina` ou `limite` não são informados, são usados os padrões 1 e 10.

### 8.2. Consulta individual de artigo

**Endpoint:**

`GET /api/artigos/:id`

Permite recuperar os dados completos de um artigo por meio de seu identificador.

A resposta inclui:

- Identificação.
- Título.
- Slug.
- Resumo.
- Conteúdo.
- Status.
- Datas de criação e atualização.
- Autores.
- Categorias.
- Tags.

**Exemplo:**

`GET http://localhost:3000/api/artigos/405`

A consulta utiliza o PostgreSQL como fonte dos dados.

**Respostas:** 200 com o artigo; 400 para identificador inválido (não inteiro ou menor que 1); 404 para artigo inexistente.

### 8.3. Artigos relacionados

**Endpoint:**

`GET /api/busca/:id/relacionados`

Retorna artigos relacionados ao identificador informado.

A classificação utiliza categorias e tags em comum, considerando os pesos definidos na regra de relevância.

**Exemplo:**

`GET http://localhost:3000/api/busca/5/relacionados`

O endpoint retorna até 10 artigos, ordenados conforme a pontuação de relevância.

**Somente artigos publicados são retornados como relacionados** (decisão [D-001](docs/DECISOES.md#d-001--status-dos-artigos-nas-buscas-da-api)). O artigo de origem pode ter qualquer status. Cada item traz `id`, `titulo`, `resumo`, `status` e `relevancia`, o que permite conferir o filtro no Postman. Como rascunhos e arquivados não entram, alguns artigos podem ter menos de 10 relacionados.

**Respostas:** 200 com a lista (que pode estar vazia se não houver categorias ou tags em comum); 400 para identificador inválido; 404 quando o artigo de origem não existe.

### 8.4. Cadastro de artigo

**Endpoint:**

`POST /api/artigos` — corpo JSON (`Content-Type: application/json`). Exige login de administrador (seção 8.8); sem login, responde 401.

| Campo | Obrigatório | Regras |
|---|---|---|
| `titulo` | Sim | Texto não vazio, até 200 caracteres. Gera o `slug` (sem acentos, minúsculo, com hífens) |
| `resumo` | Sim | Texto não vazio |
| `conteudo` | Sim | Texto não vazio |
| `status` | Não | `publicado`, `rascunho` ou `arquivado` (sem diferenciar maiúsculas). Padrão: `rascunho` |
| `autores` | Sim | Lista de **e-mails** de autores já cadastrados (ao menos 1, até 20), no formato `nome@dominio.extensao` |
| `categorias` | Sim | Lista de **nomes** de categorias já cadastradas (ao menos 1, até 20) |
| `tags` | Não | Lista de nomes (até 50 caracteres cada, até 20). Tags inexistentes são **criadas automaticamente**; existentes são reaproveitadas sem diferenciar maiúsculas |

Autores e categorias são localizados sem diferenciar maiúsculas e **nunca são criados** pela API. Itens repetidos nas listas são ignorados. Campos fora da tabela (por exemplo, `slug` ou `id`) são rejeitados.

As regras do corpo ficam em `src/validacoes/artigo.js` (`validarArtigo`), módulo que também será usado pela importação de artigos por JSON. O e-mail de cada autor é conferido apenas quanto ao **formato** (sem espaços, um único `@`, domínio com ao menos um ponto e sem partes vazias entre os pontos, até 254 caracteres): `ana@`, `ana@dominio.`, `ana@.x.com` ou `ana@a..com` geram **400**; um e-mail bem formado que não está cadastrado continua gerando **422**.

**Funcionamento:**

1. Valida o corpo.
2. Em **uma transação** no PostgreSQL: localiza autores e categorias, gera o slug, insere o artigo, cria as tags inexistentes e grava os relacionamentos. Qualquer erro provoca `ROLLBACK` — nada fica gravado.
3. **Depois do `COMMIT`**, indexa o artigo no Typesense com `indexarArtigos` (`src/services/indexacaoTypesense.js`), que importa e confere o documento. Uma falha no Typesense **não desfaz** o cadastro: a resposta informa a indexação como `pendente` e o comando para concluí-la.

**Exemplo de requisição (Postman):**

```json
{
  "titulo": "Índices parciais na prática",
  "resumo": "Como indexar apenas as linhas que interessam.",
  "conteudo": "## Visão geral\n\nUm índice parcial cobre somente as linhas que atendem a uma condição.",
  "status": "publicado",
  "autores": ["marina.teles@knowledgebase.example"],
  "categorias": ["SQL e PostgreSQL"],
  "tags": ["postgresql", "indices-parciais"]
}
```

**Exemplo de resposta (201 Created, cabeçalho `Location: /api/artigos/5001`):**

```json
{
  "mensagem": "Artigo cadastrado e indexado.",
  "artigo": {
    "id": "5001",
    "titulo": "Índices parciais na prática",
    "slug": "indices-parciais-na-pratica",
    "status": "publicado",
    "autores": [{ "id": 1, "nome": "..." }],
    "categorias": [{ "id": 2, "nome": "SQL e PostgreSQL" }],
    "tags": [{ "id": 10, "nome": "postgresql" }, { "id": 696, "nome": "indices-parciais" }]
  },
  "tags_criadas": ["indices-parciais"],
  "indexacao": { "status": "indexado" }
}
```

O objeto `artigo` tem o mesmo formato de `GET /api/artigos/:id` (o exemplo omite `resumo`, `conteudo` e datas). Os identificadores são ilustrativos.

Se o Typesense estiver indisponível, a resposta continua **201**, com:

```json
"indexacao": {
  "status": "pendente",
  "mensagem": "O artigo foi gravado no PostgreSQL, mas não foi possível indexá-lo no Typesense agora. Execute: npm run sync:typesense -- --ids 5001",
  "erro": "connect ECONNREFUSED ..."
}
```

Até a indexação ser concluída, o artigo é encontrado em `GET /api/artigos/:id`, mas ainda não aparece em `GET /api/busca`.

**Respostas:**

| Situação | Status HTTP | Corpo |
|---|---|---|
| Artigo criado (indexado ou com indexação pendente) | 201 | `mensagem`, `artigo`, `tags_criadas`, `indexacao`; cabeçalho `Location` |
| Corpo inválido: campo obrigatório ausente, tamanho excedido, `status` inválido, listas vazias, e-mail de autor em formato inválido, campo não aceito, corpo que não é objeto JSON | 400 | `erro` e `detalhes` (lista de problemas) |
| JSON malformado | 400 | Resposta padrão do Express (HTML) |
| Autor ou categoria inexistente | **422** | `erro`, `autores_inexistentes`, `categorias_inexistentes` |
| Já existe artigo com o mesmo slug (títulos que diferem só em acentos, maiúsculas ou pontuação geram o mesmo slug) | 409 | `erro` e `slug` |
| Erro inesperado no banco | 500 | `erro` — nada foi gravado |

Foi adotado **422** para autor ou categoria inexistente porque a requisição está bem formada, mas referencia registros que não existem; **404** fica reservado para recursos acessados pela URL.

### 8.5. Validações implementadas

- Pesquisa sem termo retorna erro HTTP 400.
- `pagina` e `limite` são aceitos somente como números inteiros dentro da faixa permitida; valores inválidos retornam HTTP 400 com a indicação do parâmetro.
- O limite máximo de resultados por página é 50.
- `status` é aceito somente como `publicado`, `rascunho` ou `arquivado` (sem diferenciar maiúsculas); outros valores e parâmetros repetidos retornam HTTP 400. Apenas valores dessa lista chegam ao filtro do Typesense.
- Identificadores de artigo inválidos retornam HTTP 400, e artigos inexistentes retornam HTTP 404 (consulta individual e relacionados).
- Erros inesperados são tratados pela API e retornam HTTP 500 sem detalhes internos.
- Cadastro: validação de campos, tamanhos e valores conforme o schema; autores e categorias precisam existir (422); slug único (409); gravação transacional com `ROLLBACK` em qualquer erro.

### 8.6. Testes do cadastro (ambiente descartável, 10/11/2026)

Executados em contêineres descartáveis (PostgreSQL e Typesense temporários, com 2 autores, 2 categorias e 1 tag de teste), removidos ao final. Nenhum dado foi gravado nos serviços reais.

| Teste | Resultado |
|---|---|
| Cadastro válido | 201, `Location` correto, status padrão `rascunho`, slug gerado, autor localizado por e-mail sem diferenciar maiúsculas, documento indexado com acentos preservados |
| Várias tags | 201; repetições removidas; tag existente reaproveitada (`PostgreSQL` → `postgresql`); 2 tags novas criadas |
| Tag existente com outra grafia | reaproveitada, nenhuma tag criada |
| Autor inexistente / categoria inexistente | 422 com a lista dos inexistentes; nada gravado (nem tags novas) |
| Campos obrigatórios ausentes, listas vazias, tamanhos excedidos, título sem letras, tags inválidas, campo não aceito, corpo que não é objeto, JSON malformado | 400; nada gravado |
| Status inválido (`excluido`, numérico) / `PUBLICADO` | 400 / aceito como `publicado` |
| Título equivalente a um existente | 409 com o slug; nada gravado (sem tag órfã) |
| Falha provocada no PostgreSQL ao gravar os vínculos | 500; artigo e tag nova desfeitos pelo `ROLLBACK`; contagens iguais; o mesmo cadastro funciona depois |
| Typesense indisponível após o `COMMIT` | 201 com `indexacao.status = pendente`; artigo no PostgreSQL e ausente no Typesense; `npm run sync:typesense -- --ids <id>` concluiu a indexação |
| Busca do artigo cadastrado (com e sem `status`) | encontrado; filtro de status correto |
| Consulta individual e relacionados | 200, conteúdo idêntico ao enviado |

### 8.7. Testes realizados anteriormente

Registrados na primeira etapa da API, quando a base tinha 1.000 artigos (as quantidades de resultados mudaram com a expansão para 5.000).

| Teste | Resultado |
|---|---|
| Rota principal da API | Aprovado |
| Pesquisa por `refatoração` | 23 resultados encontrados |
| Pesquisa sem termo | Erro HTTP 400 esperado |
| Paginação na página 2 | 5 resultados retornados |
| Pesquisa com tolerância a erros de digitação | Testada |
| Consulta individual de artigo | Aprovada |
| Recuperação de artigos relacionados | Aprovada |
| Conexão com Typesense | Aprovada |
| Indexação inicial de 1.000 artigos | Aprovada |

### 8.8. Acesso de administrador e importação JSON

O cadastro e a importação são restritos a um único administrador, configurado no `.env` (seção 11). Regras, limites e exemplo de arquivo estão na [D-003](docs/DECISOES.md#d-003--importação-de-artigos-por-arquivo-json).

| Rota | Função |
|---|---|
| `POST /api/admin/login` | Confere `usuario` e `senha` e cria a sessão (cookie `HttpOnly`, 2 horas) |
| `POST /api/admin/logout` | Encerra a sessão |
| `GET /api/admin/sessao` | Informa se há sessão ativa |
| `POST /api/importacoes/previa` | Analisa o arquivo sem gravar: artigos novos e ignorados, autores, categorias, tags, avisos e erros |
| `POST /api/importacoes` | Analisa de novo e grava o lote em uma transação; indexa os artigos criados depois do `COMMIT` |

- O arquivo é enviado como corpo `application/json`, com até 1 MB e 100 artigos.
- Artigos cujo slug já existe são ignorados, nunca sobrescritos; erro em qualquer artigo desfaz o lote inteiro.
- Se o Typesense falhar, a importação é mantida e a resposta indica `indexacao.status = pendente` com o comando `npm run sync:typesense -- --ids ...`.

## 9. Interface web

Foi desenvolvida uma interface complementar para demonstrar o funcionamento do sistema.

### Funcionalidades implementadas

- Campo de pesquisa de artigos.
- Apresentação dos resultados em cartões.
- Exibição da quantidade de resultados encontrados.
- Paginação.
- Abertura dos detalhes de um artigo.
- Exibição de autores, categorias e tags.
- Apresentação do conteúdo completo.
- Exibição de artigos relacionados.
- Navegação entre artigos relacionados.
- Formatação básica de conteúdo Markdown.
- Layout responsivo para diferentes tamanhos de tela.
- Área do administrador (`/admin.html`, "LOGIN ADMINISTRADOR"): login e importação de arquivo JSON com prévia e confirmação.

A interface se comunica com o backend por meio dos endpoints REST.

O objetivo é facilitar a demonstração prática da recuperação de informações, sem substituir o foco acadêmico do projeto.

## 10. Estrutura do projeto

```text
knowledge-base/
├── .gitignore
├── .env              (não versionado)
├── .env.example
├── .nvmrc            (Node.js 22)
├── docker-compose.yml
├── package.json
├── package-lock.json
├── README.md
├── IA_LOG.md
│
├── database/
│   ├── schema/
│   │   └── 01_schema.sql
│   └── seeds/                (não versionado: massas originais e consolidação, ignorado pelo .gitignore)
│       ├── originais/
│       │   ├── antigravity/
│       │   └── claude/
│       ├── consolidado/
│       └── relatorios/
│
├── examples/
│   └── importacao.exemplo.json   (arquivo de exemplo da importação, dados fictícios)
│
├── docs/
│   ├── DECISOES.md
│   ├── DER.md
│   └── MODELAGEM_LOGICA.md
│
├── seed/
│   ├── data/                 (massa versionada: 5.000 artigos)
│   │   ├── artigos.jsonl             (base consolidada: 1.000)
│   │   ├── artigos_expansao.jsonl    (expansão: 4.000)
│   │   ├── autores.json
│   │   ├── categorias.json
│   │   ├── tags.json
│   │   └── tags_expansao.json
│   ├── gerador/              (gerador e verificador da expansão)
│   │   ├── topicos/                  (200 tópicos escritos à mão)
│   │   ├── gerar_expansao.py
│   │   ├── textos.py
│   │   └── verificar_expansao.py
│   ├── executar.js           (lançador do "npm run seed")
│   ├── exportar.py           (exportou a base original de 1.000 artigos; ver seção 6)
│   ├── requirements.txt
│   └── seed.py               (Seeder)
│
├── scripts/
│   ├── gerarHashAdmin.js     ("npm run admin:senha": hash da senha do administrador)
│   └── consolidacao/         (histórico: consolidação inicial; não faz parte da execução)
│       ├── 01_comparar_catalogos.py
│       └── 02_consolidar_bancos.js
│
├── tests/                    ("npm test": node:test, sem banco)
│
├── public/
│   ├── css/
│   │   └── style.css
│   ├── js/
│   │   ├── app.js
│   │   ├── admin.js          (login do administrador)
│   │   └── importacao.js     (tela de importação)
│   ├── admin.html
│   └── index.html
│
└── src/
    ├── config/
    │   ├── database.js
    │   └── typesense.js
    │
    ├── controllers/
    │   ├── adminController.js        (login, logout e sessão)
    │   ├── artigoController.js       (POST /api/artigos)
    │   ├── buscaController.js
    │   └── importacaoController.js   (prévia e confirmação da importação)
    │
    ├── middlewares/
    │   └── exigirAdmin.js            (rotas restritas ao administrador)
    │
    ├── routes/
    │   ├── adminRoutes.js
    │   ├── artigoRoutes.js
    │   ├── buscaRoutes.js
    │   └── importacaoRoutes.js
    │
    ├── services/
    │   ├── artigoService.js          (cadastro transacional de artigos)
    │   ├── autenticacaoAdmin.js      (senha, sessões e bloqueio de tentativas)
    │   ├── importacaoService.js      (prévia e gravação do lote)
    │   ├── buscaService.js
    │   ├── indexacaoTypesense.js     (preparação, envio e verificação dos documentos)
    │   └── sincronizarTypesense.js   (ferramenta "npm run sync:typesense")
    │
    ├── validacoes/                   (regras compartilhadas do artigo e do arquivo de importação)
    │
    └── server.js
```

## 11. Configuração do ambiente

### Sequência resumida (instalação nova)

Na pasta do projeto, depois de clonar o repositório (cada passo é detalhado nas subseções a seguir):

1. `cp .env.example .env` e troque a senha e a chave.
2. `nvm install` e `nvm use` (Node.js 22).
3. `npm install`
4. `docker compose up -d`
5. Aplicar o schema (comando na subseção "Aplicação do schema").
6. `npm run seed` — importa os 5.000 artigos e sincroniza o Typesense.
7. `npm run sync:typesense -- --somente-verificar` — confere a consistência (opcional).
8. `npm run dev` — inicia a API em `http://localhost:3000`.
9. Configurar o administrador (subseção "Administrador e importação") para cadastrar e importar artigos.

### Requisitos

- Docker.
- Docker Compose.
- Node.js versão 22 a 24 (declarado em `package.json`, campo `engines`, e em `.nvmrc`).
- Python 3.10 ou superior, com o módulo `venv` (no Debian/Ubuntu: `sudo apt install python3-venv`).
- Git.

### Variáveis de ambiente

O projeto utiliza um arquivo `.env` para armazenar configurações de conexão. Crie-o a partir do modelo e troque a senha e a chave:

```bash
cp .env.example .env
```

As variáveis necessárias são:

- `POSTGRES_USER`
- `POSTGRES_PASSWORD`
- `POSTGRES_DB`
- `DB_HOST`
- `DB_PORT`
- `TYPESENSE_API_KEY`

Opcionais: `TYPESENSE_HOST` (padrão `localhost`), `TYPESENSE_PORT` (padrão `8108`) e `TYPESENSE_COLLECTION` (padrão `artigos`).

Administrador: `ADMIN_USUARIO` e `ADMIN_SENHA_HASH` (sem elas, o cadastro e a importação ficam indisponíveis). Em produção, acessada por HTTPS, defina também `NODE_ENV=production` para o cookie de sessão usar `Secure`.

O mesmo `.env` é lido pelo Docker Compose, pela API e pelo Seeder. O arquivo `.env` não deve ser enviado ao GitHub.

### Inicialização dos contêineres

Na pasta principal do projeto:

```bash
docker compose up -d
```

Para verificar os serviços:

```bash
docker compose ps
```

### Versão do Node.js com NVM

O arquivo `.nvmrc` fixa o Node.js 22. Com o [NVM](https://github.com/nvm-sh/nvm) instalado, selecione a versão na pasta do projeto antes de qualquer comando `npm`:

```bash
nvm install
```

```bash
nvm use
```

```bash
node --version
```

O último comando deve mostrar `v22.x`. Se a máquina tiver outro Node.js instalado pelo sistema (por exemplo, a versão 20), ele pode ser usado por terminais em que o NVM não é carregado, como scripts automáticos e algumas ferramentas; nesses casos, execute `nvm use` antes ou chame o Node.js do NVM explicitamente. O campo `engines` faz o `npm` avisar quando a versão estiver fora da faixa 22 a 24.

### Instalação das dependências

```bash
npm install
```

### Aplicação do schema

O Docker Compose cria o banco vazio, mas **não aplica o schema** automaticamente. Em uma instalação nova, depois de iniciar o PostgreSQL, aplique-o uma única vez (o comando lê usuário e banco do `.env`):

```bash
(set -a; . ./.env; set +a; docker exec -i knowledge-base-postgres psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" < database/schema/01_schema.sql)
```

O schema cria as tabelas; executá-lo de novo em um banco já preparado resulta em erro de tabela existente, sem alterar os dados.

### Carga dos dados (Seeder)

Com os contêineres ativos e o schema aplicado:

```bash
npm run seed
```

Na primeira execução, o comando cria o ambiente virtual `.venv` e instala as dependências Python (`seed/requirements.txt`). Em seguida importa a massa de `seed/data/` no PostgreSQL e sincroniza o Typesense (detalhes na seção 6). Pode ser executado novamente a qualquer momento sem duplicar registros.

### Inicialização da API

O comando abaixo apenas inicia a API; ele **não** executa o Seeder.

Modo de desenvolvimento:

```bash
npm run dev
```

Modo normal:

```bash
npm start
```

A API fica disponível em:

`http://localhost:3000`

### Administrador e importação

A senha do administrador não fica no `.env`, apenas o hash. Gere-o com o comando abaixo (a senha é digitada sem aparecer na tela) e copie a linha `ADMIN_SENHA_HASH=...` exibida para o `.env`, junto com `ADMIN_USUARIO`; depois reinicie a API.

```bash
npm run admin:senha
```

Para importar, abra `http://localhost:3000/admin.html`, faça login, escolha o arquivo `.json`, clique em **Ver prévia** e, se estiver correta, em **Confirmar importação**. A confirmação grava no PostgreSQL e no Typesense.

O arquivo [`examples/importacao.exemplo.json`](examples/importacao.exemplo.json) é um exemplo pequeno e válido, com dados fictícios: 1 autor, 1 categoria e 1 artigo, com 1 tag. **Confirmar esse exemplo grava esses dados fictícios no banco e no Typesense**; use a prévia para apenas conferir o formato. Reenviar o arquivo depois não duplica nada: o artigo é ignorado pelo slug.

### Teste da rota principal

```bash
curl http://localhost:3000/
```

A raiz `/` responde `{"mensagem": "API Knowledge Base funcionando!"}` para clientes de API (curl, Postman). No navegador, que pede HTML, a mesma raiz abre a página da interface web (`public/index.html`).

### Teste da busca

```bash
curl -G "http://localhost:3000/api/busca" \
  --data-urlencode "q=refatoração"
```

### Teste de consulta individual

```bash
curl http://localhost:3000/api/artigos/405
```

### Teste de artigos relacionados

```bash
curl http://localhost:3000/api/busca/5/relacionados
```

### Teste de busca com filtro de status

```bash
curl -G "http://localhost:3000/api/busca" --data-urlencode "q=docker" --data-urlencode "status=rascunho"
```

### Teste de cadastro

O corpo de exemplo usa autor, categoria e tag existentes na massa de dados (seção 8.4). O cadastro exige login: o primeiro comando guarda o cookie da sessão em `/tmp/kb_sessao.txt` (fora do repositório), usado pelo segundo, que **grava** um artigo no PostgreSQL e no Typesense.

```bash
curl -c /tmp/kb_sessao.txt -X POST http://localhost:3000/api/admin/login -H "Content-Type: application/json" -d '{"usuario":"SEU_USUARIO","senha":"SUA_SENHA"}'
curl -i -b /tmp/kb_sessao.txt -X POST http://localhost:3000/api/artigos -H "Content-Type: application/json" -d '{"titulo":"Índices parciais na prática","resumo":"Como indexar apenas as linhas que interessam.","conteudo":"Um índice parcial cobre somente as linhas que atendem a uma condição.","status":"publicado","autores":["marina.teles@knowledgebase.example"],"categorias":["SQL e PostgreSQL"],"tags":["postgresql","indices-parciais"]}'
```

### Roteiro de demonstração (Postman)

| # | Requisição | Resultado esperado |
|---|---|---|
| 1 | `GET /api/busca?q=*` | 200, `total` 5.000 (antes de qualquer cadastro) |
| 2 | `GET /api/busca?q=*&status=publicado` | 200, `total` 3.567 |
| 3 | `GET /api/busca?q=docker&pagina=2&limite=5` | 200, 5 resultados da página 2 |
| 4 | `GET /api/busca?q=docker&pagina=1.5` | 400 |
| 5 | `GET /api/artigos/221` | 200, artigo completo com autores, categorias e tags |
| 6 | `GET /api/busca/221/relacionados` | 200, até 10 artigos publicados |
| 7 | `POST /api/artigos` com o corpo de exemplo | 201, cabeçalho `Location` e `indexacao.status = indexado` |
| 8 | Repetir a requisição 7 | 409 (slug duplicado) |
| 9 | `POST /api/artigos` com autor inexistente | 422 |
| 10 | `GET` na URL do cabeçalho `Location` da requisição 7 | 200, artigo recém-criado |
| 11 | `GET /api/busca?q=parciais` | 200, inclui o artigo recém-criado |

Antes da requisição 7, faça `POST /api/admin/login` com `usuario` e `senha`; o Postman guarda o cookie da sessão. Sem login, a requisição 7 responde 401.

Depois do cadastro, a quantidade de artigos passa a ser 5.001 no PostgreSQL e no Typesense; a consistência pode ser conferida com `npm run sync:typesense -- --somente-verificar`.

## 12. Controle de versão

O Git é utilizado para registrar a evolução do projeto.

O projeto foi desenvolvido **individualmente**; o histórico de commits contém um único autor, e todas as operações de versionamento foram feitas pelo aluno.

Os commits devem descrever as alterações realizadas, utilizando mensagens claras e objetivas.

Exemplos:

- `feat: cria modelagem relacional`
- `feat: configura PostgreSQL com Docker`
- `feat: integra Typesense ao backend`
- `feat: implementa endpoint de busca`
- `feat: implementa consulta de artigos`
- `feat: adiciona interface web`
- `feat: implementa artigos relacionados`
- `docs: atualiza documentação da API`

O repositório remoto está hospedado no GitHub.

## 13. Uso da inteligência artificial

A inteligência artificial é utilizada como copiloto técnico durante o desenvolvimento.

Sua utilização contempla:

- Apoio à modelagem de dados.
- Planejamento da infraestrutura.
- Geração e revisão de scripts.
- Apoio à criação da massa de dados fictícios.
- Orientação na integração entre PostgreSQL e Typesense.
- Explicação de conceitos e resolução de erros.
- Revisão da documentação.

O arquivo [`IA_LOG.md`](IA_LOG.md) apresenta os prompts consolidados utilizados em cada área (infraestrutura, modelagem, massa de dados, Typesense, API e testes), no formato recomendado pelas diretrizes, e as adaptações e decisões tomadas pelo aluno.

## 14. Etapas de desenvolvimento

### Concluídas

- [x] Preparação do ambiente.
- [x] Criação do repositório GitHub.
- [x] Modelagem DER.
- [x] Definição do modelo lógico.
- [x] Criação do schema PostgreSQL.
- [x] Configuração do PostgreSQL com Docker.
- [x] Configuração do Typesense com Docker.
- [x] Criação da estrutura Node.js.
- [x] Consolidação inicial dos dados fictícios.
- [x] Indexação inicial de 1.000 artigos no Typesense.
- [x] Integração do Typesense com o backend.
- [x] Implementação inicial da API de busca.
- [x] Testes da pesquisa e da paginação.
- [x] Implementação da consulta individual de artigos.
- [x] Implementação da recuperação de artigos relacionados.
- [x] Criação da interface web para demonstração.
- [x] Testes da navegação entre artigos.

### Concluídas nesta entrega — Seeder com 1.000 artigos

- [x] Exportação da massa consolidada do banco `knowledge_base` para `seed/data/` (versionada).
- [x] Seeder em Python com carga reproduzível em ambiente limpo (`npm run seed`).
- [x] Importação em transação única e reexecução sem duplicar registros.
- [x] Criação da coleção do Typesense somente quando inexistente e sincronização dos 1.000 artigos.
- [x] Validação do Seeder em banco e Typesense vazios, incluindo os cenários de falha.
- [x] Documentação da configuração e da execução (`.env.example`, Docker, schema, Seeder e API).
- [x] Atualização do `IA_LOG.md`.

### Concluídas nesta entrega — expansão para 5.000 artigos

- [x] Geração reproduzível de 4.000 artigos fictícios a partir de 200 tópicos novos (`seed/gerador/`).
- [x] Preservação dos arquivos da base consolidada, conferida por hash.
- [x] Seeder lendo base e expansão, com validação conjunta dos 5.000 artigos antes de acessar o banco.
- [x] Teste em ambiente descartável: 5.000 artigos no PostgreSQL e no Typesense, 0 duplicações na reexecução e base original inalterada.
- [x] Backup do banco `knowledge_base` verificado por restauração e importação da expansão no ambiente de desenvolvimento (5.000 artigos no PostgreSQL e no Typesense).

### Concluídas na segunda entrega — importação por JSON

- [x] Validação compartilhada entre o cadastro e a importação, com testes automatizados (`npm test`).
- [x] Acesso de administrador protegendo o cadastro e a importação.
- [x] Prévia e confirmação transacional da importação, com indexação do lote no Typesense.
- [x] Tela de importação na área do administrador.

### Pendências do MVP

As decisões de comportamento estão registradas em [`docs/DECISOES.md`](docs/DECISOES.md).

Obrigatórias:

- [x] Implementar `POST /api/artigos` para cadastro estruturado de artigos, com transação no PostgreSQL e indexação no Typesense (testado em ambiente descartável).
- [ ] Cadastrar um artigo de demonstração no ambiente de desenvolvimento pelo Postman — aguarda autorização.
- [x] Implementar o filtro opcional `status` em `GET /api/busca` e restringir os relacionados a artigos publicados ([D-001](docs/DECISOES.md#d-001--status-dos-artigos-nas-buscas-da-api)).
- [x] Registrar os prompts utilizados no `IA_LOG.md` e declarar que o projeto foi desenvolvido individualmente.
- [x] Revisar este README para quem acabou de clonar o repositório (aplicação do schema, rota `GET /`, números e estrutura de pastas) e incluir o roteiro de demonstração no Postman.

Importantes para estabilidade:

- [x] Validar `pagina` e `limite` como números inteiros na busca (antes, `pagina=1.5` gerava erro 500).
- [x] Responder 404 em `GET /api/busca/:id/relacionados` quando o artigo não existir.
- [x] Registrar `express.json()` antes das rotas, preparando o cadastro por `POST`.
- [x] Criar uma verificação de consistência entre PostgreSQL e Typesense (`npm run sync:typesense -- --somente-verificar`).
- [x] Separar as funções de indexação em um módulo reutilizável pela API e pelo Seeder (`src/services/indexacaoTypesense.js`).
- [x] Reindexar no ambiente de desenvolvimento os 2 documentos com um caractere acentuado perdido (artigos 221 e 1447); verificação seguinte com 0 divergências.
- [x] Declarar a versão do Node.js (22 a 24) no projeto (`engines` e `.nvmrc`).
- [ ] Adicionar verificação de saúde ao serviço Typesense no `docker-compose.yml`.

### Melhorias futuras

- [ ] Implementar sincronização automática entre PostgreSQL e Typesense após edições e exclusões de artigos (hoje a API só cadastra; o cadastro já indexa o novo artigo).
- [ ] Validar a instalação completa a partir de um clone novo do repositório.
- [ ] Aplicar o schema automaticamente na primeira inicialização do contêiner PostgreSQL.
- [ ] Responder em JSON quando o corpo da requisição for um JSON malformado (hoje: 400 com página HTML do Express).
- [ ] Realizar testes comparativos de desempenho da busca.

## 15. Considerações finais

O Knowledge Base foi desenvolvido para atender à proposta Smart-Base de recuperação de informação, utilizando uma arquitetura baseada em PostgreSQL e Typesense.

A escolha da Trilha B permite demonstrar a integração entre um banco de dados relacional e um mecanismo especializado em busca textual.

O PostgreSQL mantém os dados e seus relacionamentos, enquanto o Typesense oferece recursos especializados para indexação e recuperação textual.

O projeto também possui uma interface web complementar, que permite demonstrar a pesquisa, a visualização dos artigos e a recuperação de conteúdos relacionados.

O desenvolvimento prioriza a integridade dos dados, a recuperação de informações, a organização da arquitetura e a reprodução do ambiente por meio de ferramentas de conteinerização.

Nesta entrega, o projeto conta com uma carga reproduzível de 5.000 artigos (1.000 consolidados e 4.000 da expansão), busca textual com filtro de status, cadastro de artigos pela API com transação no PostgreSQL e indexação verificada no Typesense. As melhorias listadas na seção 14 seguem como próximas etapas.