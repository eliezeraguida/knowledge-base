# Knowledge Base — Smart-Base

Sistema de gerenciamento e recuperação de informações por meio de artigos e conteúdos técnicos.

**Disciplina:** Banco de Dados II  
**Curso:** Ciência da Computação — Unifacvest  
**Professor:** Willen Leolatto Carneiro  
**Prazo de entrega:** 10/11/2026  
**Status:** Em desenvolvimento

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
- Pesquisa textual nos conteúdos.
- Recuperação de resultados conforme a relevância.
- Consulta individual de artigos.
- Identificação de artigos relacionados por categorias e tags.
- Paginação dos resultados.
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

### Recuperação de artigos relacionados

A identificação de artigos relacionados utiliza os relacionamentos armazenados no PostgreSQL.

O critério atual considera:

- Categorias em comum: 2 pontos.
- Tags em comum: 1 ponto.

Os artigos são ordenados pela pontuação de relevância, com limite de até 10 resultados.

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

O diagrama entidade-relacionamento e a documentação da modelagem estão disponíveis na pasta `docs`.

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
4. Só depois de a importação ser confirmada, verifica a coleção do Typesense: **cria apenas se não existir** (nunca apaga nem recria) e sincroniza os documentos com `upsert`, reutilizando `src/services/sincronizarTypesense.js`.

Códigos de saída: `0` sucesso; `1` erro de validação ou de PostgreSQL (o Typesense não é acionado); `2` PostgreSQL importado, mas falha no Typesense (os dados importados são preservados; basta rodar `npm run seed` novamente).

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

### Estado da indexação

A carga inicial de 1.000 artigos foi executada com sucesso no ambiente de desenvolvimento (1.000 documentos, 0 falhas).

Com a expansão, o Seeder sincroniza os 5.000 artigos. Em ambiente descartável, a sincronização resultou em 5.000 documentos na coleção, igual ao total do PostgreSQL. A coleção existente é preservada: os documentos são enviados com `upsert`, sem apagar nem recriar a coleção.

A sincronização automática do índice após futuras alterações nos artigos permanece como etapa de desenvolvimento.

## 8. API REST

A aplicação disponibiliza endpoints para pesquisa, consulta individual e recuperação de artigos relacionados.

### 8.1. Pesquisa de artigos

**Endpoint:**

`GET /api/busca`

**Parâmetros:**

| Parâmetro | Obrigatório | Descrição |
|---|---|---|
| `q` | Sim | Termo da pesquisa |
| `pagina` | Não | Número da página. Padrão: 1 |
| `limite` | Não | Resultados por página. Padrão: 10. Máximo: 50 |

**Exemplos:**

Pesquisa simples:

`GET http://localhost:3000/api/busca?q=refatoração`

Pesquisa com paginação:

`GET http://localhost:3000/api/busca?q=refatoração&pagina=2&limite=5`

**Exemplo de resposta:**

```json
{
  "termo": "refatoração",
  "total": 23,
  "pagina": 1,
  "limite": 10,
  "resultados": []
}
```

O campo `resultados` contém os artigos encontrados. O exemplo apresenta apenas a estrutura resumida da resposta.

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

### 8.3. Artigos relacionados

**Endpoint:**

`GET /api/busca/:id/relacionados`

Retorna artigos relacionados ao identificador informado.

A classificação utiliza categorias e tags em comum, considerando os pesos definidos na regra de relevância.

**Exemplo:**

`GET http://localhost:3000/api/busca/5/relacionados`

O endpoint retorna até 10 artigos, ordenados conforme a pontuação de relevância.

### 8.4. Validações implementadas

- Pesquisa sem termo retorna erro HTTP 400.
- Paginação inválida é rejeitada.
- O limite máximo de resultados por página é 50.
- Erros inesperados são tratados pela API.

### 8.5. Testes realizados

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

A interface se comunica com o backend por meio dos endpoints REST.

O objetivo é facilitar a demonstração prática da recuperação de informações, sem substituir o foco acadêmico do projeto.

## 10. Estrutura do projeto

```text
knowledge-base/
├── .gitignore
├── .env              (não versionado)
├── .env.example
├── docker-compose.yml
├── package.json
├── package-lock.json
├── README.md
├── IA_LOG.md
│
├── database/
│   ├── schema/
│   │   └── 01_schema.sql
│   └── seeds/
│       ├── originais/
│       │   ├── antigravity/
│       │   └── claude/
│       ├── consolidado/
│       └── relatorios/
│
├── docs/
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
│   └── consolidacao/
│       ├── 01_comparar_catalogos.py
│       └── 02_consolidar_bancos.js
│
├── public/
│   ├── css/
│   │   └── style.css
│   ├── js/
│   │   └── app.js
│   └── index.html
│
└── src/
    ├── config/
    │   ├── database.js
    │   └── typesense.js
    │
    ├── controllers/
    │   └── buscaController.js
    │
    ├── routes/
    │   ├── buscaRoutes.js
    │   └── artigoRoutes.js
    │
    ├── services/
    │   ├── buscaService.js
    │   └── sincronizarTypesense.js
    │
    └── server.js
```

## 11. Configuração do ambiente

### Requisitos

- Docker.
- Docker Compose.
- Node.js versão 22 a 24.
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

### Instalação das dependências

```bash
npm install
```

### Aplicação do schema

Em uma instalação nova, depois de iniciar o PostgreSQL, o schema pode ser aplicado com:

```bash
cat database/schema/01_schema.sql | docker exec -i knowledge-base-postgres psql -U SEU_USUARIO -d SEU_BANCO
```

Os valores de usuário e banco devem corresponder às configurações do arquivo `.env`.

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

### Teste da rota principal

```bash
curl http://localhost:3000/
```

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

## 12. Controle de versão

O Git é utilizado para registrar a evolução do projeto.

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

As decisões técnicas, adaptações, testes e utilização da IA deverão ser registrados no arquivo `IA_LOG.md`, conforme solicitado nas diretrizes do trabalho.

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

### Pendente nesta entrega

- [ ] Importar a expansão no ambiente de desenvolvimento (após backup), com `npm run seed`.

### Melhorias futuras

- [ ] Implementar sincronização automática entre PostgreSQL e Typesense após alterações nos artigos.
- [ ] Validar a instalação completa a partir de um clone novo do repositório.
- [ ] Revisar o histórico de commits e a participação da dupla.
- [ ] Preparar a demonstração da recuperação de informação.
- [ ] Realizar testes comparativos de desempenho da busca.

## 15. Considerações finais

O Knowledge Base foi desenvolvido para atender à proposta Smart-Base de recuperação de informação, utilizando uma arquitetura baseada em PostgreSQL e Typesense.

A escolha da Trilha B permite demonstrar a integração entre um banco de dados relacional e um mecanismo especializado em busca textual.

O PostgreSQL mantém os dados e seus relacionamentos, enquanto o Typesense oferece recursos especializados para indexação e recuperação textual.

O projeto também possui uma interface web complementar, que permite demonstrar a pesquisa, a visualização dos artigos e a recuperação de conteúdos relacionados.

O desenvolvimento prioriza a integridade dos dados, a recuperação de informações, a organização da arquitetura e a reprodução do ambiente por meio de ferramentas de conteinerização.

Nesta entrega, o projeto conta com uma carga reproduzível de 5.000 artigos: 1.000 consolidados e 4.000 da expansão. As melhorias listadas na seção 14 seguem como próximas etapas.