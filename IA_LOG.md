# Registro de Uso da Inteligência Artificial — IA_LOG

**Projeto:** Knowledge Base — Smart-Base (Catálogo de Conhecimento Corporativo)  
**Disciplina:** Banco de Dados II — Ciência da Computação — Unifacvest  
**Professor:** Willen Leolatto Carneiro  
**Trilha de expansão:** Trilha B — Motor de Busca (Typesense)  
**Desenvolvimento:** individual  
**Última atualização:** 10/11/2026

---

## 1. Objetivo deste registro

Atender às seções 4 (O Papel da IA), 5 (Prompts Exemplares) e 6.4 (Auditoria — `IA_LOG.md`) das Diretrizes do Projeto: documentar os prompts utilizados e as adaptações manuais feitas durante o desenvolvimento.

**Como ler este documento:**

- Os seis prompts da seção 3 são **versões consolidadas e representativas** das solicitações feitas às ferramentas de IA ao longo do projeto, organizadas por área, no formato recomendado pelas Diretrizes (função atribuída à IA, contexto e tarefa). **Não são transcrições literais** de conversas.
- Depois de cada prompt, a seção **"Adaptações e decisões do aluno"** separa três coisas: o que foi **sugerido pela IA**, o que foi **decidido pelo aluno** e o que está **implementado** no repositório. Só foram registradas decisões que podem ser conferidas nos arquivos e na documentação do projeto.

## 2. Ferramentas utilizadas e forma de trabalho

| Ferramenta | Uso no projeto |
|---|---|
| ChatGPT | Análise de requisitos, organização das etapas, preparação das instruções técnicas e revisão dos resultados apresentados. |
| Claude Code | Inspeção do repositório, implementação de código e documentação, execução de testes (inclusive em contêineres descartáveis) e relatórios de verificação. |
| Claude e Antigravity | Geração das duas massas de dados fictícios originais que deram origem à base consolidada de 1.000 artigos (seção 6 do README). |

**Forma de trabalho adotada pelo aluno (desenvolvimento individual):**

1. O aluno apresentava a necessidade e definia as regras de cada etapa.
2. As instruções eram preparadas com apoio do ChatGPT.
3. O Claude Code inspecionava o projeto e **propunha** as alterações; arquivos só eram criados ou modificados **após autorização explícita** do aluno, etapa por etapa.
4. Gravações nos bancos reais (PostgreSQL e Typesense) exigiam autorização separada; testes com escrita eram feitos primeiro em contêineres descartáveis.
5. **Todas as operações Git** (commits, push, branches) foram executadas exclusivamente pelo aluno.

---

## 3. Prompts consolidados

### PROMPT 1 — INFRAESTRUTURA E DEVOPS

> "Atue como um Engenheiro DevOps Sênior. Estou desenvolvendo um projeto chamado Knowledge Base, um catálogo de conhecimento corporativo que utiliza PostgreSQL como banco de dados principal e Typesense como mecanismo de busca.
> Utilizo Docker para executar os serviços e Node.js para desenvolver a aplicação.
> Analise a estrutura da infraestrutura e crie ou revise o arquivo docker-compose.yml para orquestrar os serviços necessários, utilizando volumes persistentes, variáveis de ambiente e configurações adequadas.
> Forneça também orientações para inicializar, verificar e administrar os contêineres, garantindo que a infraestrutura possa ser reproduzida em outro computador."

**Resultado no projeto:** `docker-compose.yml` com `postgres:16` (com verificação de saúde `pg_isready`) e `typesense/typesense:30.2`, volumes persistentes `postgres_data` e `typesense_data`, configuração lida do `.env`; `.env.example` versionado sem credenciais reais; `.nvmrc` e campo `engines` fixando Node.js 22 a 24.

#### Adaptações e decisões do aluno

- **Decisão do aluno:** escolha da **Trilha B** com **Typesense** (as Diretrizes citam Elasticsearch ou alternativas). A escolha ficou registrada no README e encerra a pendência que constava no modelo lógico.
- **Decisão do aluno:** não incluir pgAdmin, presente no prompt exemplar das Diretrizes; a administração do banco é feita com `psql` dentro do contêiner.
- **Decisão do aluno:** um único `.env` para Docker Compose, API e Seeder, com `.env.example` versionado e `.env` protegido pelo `.gitignore`.
- **Sugestão da IA, aprovada pelo aluno:** declarar a versão do Node.js (`engines` e `.nvmrc`) depois de identificar que o terminal não interativo usava o Node.js 20 do sistema, fora da faixa exigida.
- **Pendente (registrado no README):** verificação de saúde do serviço Typesense no Compose; o schema é aplicado por comando manual, não automaticamente pelo Compose.

---

### PROMPT 2 — MODELAGEM DE DADOS

> "Atue como um Arquiteto de Banco de Dados Sênior. Estou desenvolvendo um catálogo de conhecimento corporativo chamado Knowledge Base, utilizando PostgreSQL 16.
> Preciso de uma modelagem relacional que permita armazenar artigos, autores, categorias e tags, considerando que um artigo pode possuir vários autores, categorias e tags.
> Projete um modelo normalizado, com chaves primárias, chaves estrangeiras, restrições de integridade e índices adequados.
> Crie o schema SQL e a documentação do modelo entidade-relacionamento. Explique as decisões de modelagem e considere a integridade dos relacionamentos."

**Resultado no projeto:** `database/schema/01_schema.sql` com sete tabelas (`autores`, `categorias`, `tags`, `artigos`, `artigo_autores`, `artigo_categorias`, `artigo_tags`); documentação em `docs/DER.md` e `docs/MODELAGEM_LOGICA.md`.

#### Adaptações e decisões do aluno

- **Decisão do aluno:** regras de negócio do DER — todo artigo com **ao menos um autor e uma categoria**, tags opcionais, status `rascunho`/`publicado`/`arquivado`, slug único e sem histórico de versões nesta etapa.
- **Implementação revisada pelo aluno:** como chave estrangeira não garante "ao menos uma associação", foram usados **gatilhos de restrição adiáveis** (`CONSTRAINT TRIGGER ... DEFERRABLE INITIALLY DEFERRED`), conferidos no `COMMIT`.
- **Decisão do aluno:** unicidade sem diferenciar maiúsculas para e-mail, slug, nome de categoria e de tag, por **índices únicos com `LOWER()`**.
- **Decisão do aluno:** `criado_em` imutável (gatilho que impede a alteração) e `atualizado_em` mantido por gatilho; `ON DELETE CASCADE` nas associações de artigos e `ON DELETE RESTRICT` para autores, categorias e tags.
- **Ajuste do aluno sobre a proposta inicial:** a ordem de autoria (`ordem_autoria`), cogitada no DER, **não foi implementada**; o modelo lógico registra que a ordem não é armazenada.
- **Implementação:** índices em `criado_em`, `status` e nas colunas de chave estrangeira do lado associativo.

---

### PROMPT 3 — MASSA DE DADOS E SEEDER

> "Atue como um Engenheiro de Dados Sênior. Estou desenvolvendo um catálogo de conhecimento corporativo utilizando PostgreSQL e Node.js.
> Preciso demonstrar a eficiência das consultas e da recuperação de informação utilizando uma base com milhares de registros fictícios.
> Desenvolva uma estratégia de geração automatizada de dados que produza artigos com títulos, resumos, conteúdos, autores, categorias, tags, datas e diferentes estados de publicação.
> Os dados devem manter coerência com o modelo relacional, respeitar os relacionamentos e permitir a reprodução dos testes.
> Implemente mecanismos de validação para conferir a quantidade de registros e a integridade dos dados antes da importação."

**Resultado no projeto:**

- Base consolidada de **1.000 artigos**, a partir de duas massas geradas com Claude e Antigravity e unificadas pelos scripts de `scripts/consolidacao/` (uso histórico).
- **4.000 artigos de expansão** gerados por `seed/gerador/gerar_expansao.py` a partir de 200 tópicos técnicos novos, com semente fixa (execuções repetidas produzem arquivos idênticos) e verificador `seed/gerador/verificar_expansao.py`.
- Massa versionada em `seed/data/` e Seeder `seed/seed.py` executado por `npm run seed`: validação completa antes de acessar o banco, importação em **uma transação** e reexecução **sem duplicar** registros.

#### Adaptações e decisões do aluno

- **Decisão do aluno:** o Seeder foi implementado em **Python** (o prompt cita Node.js); o comando de execução continua sendo `npm run seed`, por meio do lançador `seed/executar.js`.
- **Decisão do aluno:** exportar a base consolidada do banco `knowledge_base` em vez de reconstruí-la a partir dos bancos originais; a exportação reproduziu os arquivos byte a byte.
- **Decisão do aluno:** preservar integralmente os 1.000 artigos originais; a expansão fica em **arquivos separados** (`artigos_expansao.jsonl`, `tags_expansao.json`), e os arquivos originais foram conferidos por hash SHA-256 antes e depois.
- **Decisão do aluno:** exigir conteúdo variado, e não apenas troca de títulos. **Sugestão da IA aprovada:** 20 formatos de artigo por tópico, autores escolhidos pelas áreas em que já publicam e reaproveitamento de categorias e tags existentes.
- **Medição registrada:** 42% das frases da expansão são exclusivas de um artigo (5,7% na base original), e nenhum par de artigos tem todas as frases em comum. **Limitação:** artigos do mesmo tópico compartilham parte do texto.
- **Decisão do aluno:** **backup verificado** do banco real (restauração em contêiner descartável idêntica ao original) **antes** de importar a expansão no ambiente de desenvolvimento.
- **Resultado:** 5.000 artigos, 54 autores, 17 categorias e 695 tags no PostgreSQL; impressão digital dos 1.000 artigos originais igual antes e depois da importação.

---

### PROMPT 4 — MOTOR DE BUSCA TYPESENSE

> "Atue como um Engenheiro de Dados especializado em mecanismos de busca. Estou desenvolvendo o Knowledge Base, que utiliza PostgreSQL como banco principal e Typesense como motor de busca textual.
> Projete e implemente a integração entre os dois serviços, permitindo indexar os artigos armazenados no PostgreSQL e realizar pesquisas textuais rápidas.
> Considere campos como título, resumo, conteúdo, autores, categorias e status.
> Implemente mecanismos de sincronização, verificação de consistência e recuperação de documentos divergentes.
> A solução deve preservar o PostgreSQL como fonte principal dos dados e permitir reconstruir o índice do Typesense quando necessário."

**Resultado no projeto:** coleção `artigos` com título, resumo, conteúdo, autores, categorias, tags, status e data de criação; busca com pesos 5, 3 e 1 (título, resumo e conteúdo); módulo `src/services/indexacaoTypesense.js` e ferramenta `npm run sync:typesense` (sincronização completa, reindexação por `--ids` e verificação somente leitura por `--somente-verificar`).

#### Adaptações e decisões do aluno

- **Decisão do aluno:** o **PostgreSQL é a fonte principal**; falhas no Typesense nunca desfazem dados do banco, e a coleção nunca é apagada nem recriada (registrado em `docs/DECISOES.md`, D-002).
- **Problema encontrado e analisado:** a verificação de consistência identificou 2 documentos (artigos 221 e 1447) com um caractere acentuado perdido no Typesense, embora corretos no PostgreSQL e nos arquivos de origem. A IA levantou uma hipótese (divisão do corpo da requisição no meio de um caractere UTF-8); **a reprodução em ambiente descartável não confirmou a hipótese**, e a causa foi registrada como não comprovada.
- **Sugestão da IA, aprovada pelo aluno:** enviar os documentos com caracteres não ASCII escapados e **verificar campo a campo** depois de cada importação, reenviando os divergentes.
- **Decisão do aluno:** autorizar, separadamente, a reindexação **apenas** dos artigos 221 e 1447 no ambiente real. Resultado: 5.000 documentos verificados, 0 divergências.
- **Decisão do aluno:** a busca retorna todos os status por padrão, com filtro opcional `status`; os relacionados consideram apenas artigos publicados (D-001).

---

### PROMPT 5 — API BACKEND

> "Atue como um Desenvolvedor Backend Sênior especializado em Node.js e Express.
> Estou desenvolvendo uma API REST para o Knowledge Base, um catálogo de conhecimento corporativo que utiliza PostgreSQL e Typesense.
> Implemente rotas para pesquisar artigos, consultar registros individuais, recuperar artigos relacionados e cadastrar novos artigos.
> Considere validação de parâmetros, tratamento de erros, integridade referencial, transações no PostgreSQL e sincronização com o Typesense.
> Mantenha a arquitetura organizada em rotas, controllers e services, seguindo boas práticas de desenvolvimento."

**Resultado no projeto:** `GET /api/busca`, `GET /api/busca/:id/relacionados`, `GET /api/artigos/:id` e `POST /api/artigos`, organizados em `src/routes`, `src/controllers` e `src/services`.

#### Adaptações e decisões do aluno

- **Correções aprovadas pelo aluno após auditoria:** `pagina=1.5` gerava erro 500 e passou a responder 400; `limite` inválido deixou de ser trocado silenciosamente; relacionados de artigo inexistente passaram a responder 404; `express.json()` foi registrado antes das rotas.
- **Decisão do aluno:** implementar o cadastro (`POST /api/artigos`) para atender ao item "criação estruturada de registros" das Diretrizes, **sem** autenticação nem CRUD completo.
- **Decisões do aluno sobre o cadastro:** autores localizados por e-mail e categorias por nome, **sem criação automática**; tags inexistentes criadas automaticamente; slug gerado a partir do título; gravação em **uma transação** com `ROLLBACK` em qualquer erro; indexação no Typesense **somente depois do `COMMIT`**, sem desfazer o cadastro se o Typesense falhar (resposta 201 com indexação pendente).
- **Decisão do aluno:** HTTP **422** para autor ou categoria inexistente, documentado no README.
- **Limitação registrada:** JSON malformado responde 400 com a página de erro padrão do Express (HTML).

---

### PROMPT 6 — TESTES E CONSISTÊNCIA

> "Atue como um Engenheiro de Qualidade de Software especializado em aplicações backend e bancos de dados.
> Analise o projeto Knowledge Base, que utiliza Node.js, PostgreSQL e Typesense.
> Desenvolva testes para verificar a integridade dos dados, o funcionamento das rotas da API, a persistência das operações e a consistência entre o banco relacional e o mecanismo de busca.
> Utilize ambientes descartáveis para testes destrutivos, preservando os dados existentes no ambiente real.
> Apresente os resultados dos testes, identificando falhas, divergências e possíveis correções."

**Resultado no projeto:** testes executados durante o desenvolvimento, com resultados registrados no README (seções 8.6 e 8.7) e em `docs/DECISOES.md`.

#### Adaptações e decisões do aluno

- **Decisão do aluno:** testes que gravam dados foram executados **somente em contêineres descartáveis** (PostgreSQL e Typesense temporários, em portas diferentes), removidos ao final; nos serviços reais, apenas consultas de leitura, salvo autorizações específicas.
- **Validação da preservação dos dados reais:** impressões digitais do PostgreSQL (artigos e vínculos) e do Typesense (exportação completa) comparadas antes e depois dos testes.
- **Cenários cobertos:** Seeder (códigos de saída 0, 1 e 2, reexecução sem duplicação, falha no PostgreSQL e no Typesense); filtros e paginação da busca, comparando API, Typesense e PostgreSQL; relacionados apenas publicados; cadastro (válido, várias tags, autor ou categoria inexistente, corpo inválido, slug duplicado, falha no PostgreSQL com `ROLLBACK`, Typesense indisponível após o `COMMIT`); verificação e correção de divergências no índice.
- **Registro honesto de resultados:** a tentativa de reproduzir a perda de acentos não reproduziu o problema; isso foi documentado como limitação, sem afirmar uma causa não comprovada.
- **Os testes não ficaram versionados como suíte automatizada** no repositório: foram executados por scripts temporários durante as etapas, e seus resultados estão documentados.

---

## 4. Correções e adaptações técnicas relevantes

| Situação encontrada | Tratamento |
|---|---|
| Trecho de comando colado por engano no fim de `public/css/style.css` | Trecho corrigido, restaurando o conteúdo versionado |
| Endereço do Typesense fixo no código | Passou a ser lido do `.env` (`TYPESENSE_HOST`, `TYPESENSE_PORT`, `TYPESENSE_COLLECTION`) |
| Sincronizador encerrava com sucesso mesmo com documentos rejeitados | Passou a encerrar com erro e, depois, a verificar a consistência |
| Node.js 20 do sistema usado em terminais não interativos | `engines`, `.nvmrc`; o Seeder repassa ao sincronizador o mesmo Node.js que o iniciou e avisa versões fora de 22 a 24 |
| Validação de paginação e de status na busca | Respostas 400 para valores inválidos; filtro de status validado por lista fechada |
| 2 documentos com acento perdido no Typesense | Detectados pela verificação e reindexados com autorização; 0 divergências depois |

## 5. Responsabilidade e declaração de trabalho individual

O projeto foi desenvolvido **individualmente**. O histórico do Git contém commits de um único autor, e não há participação de outra pessoa a declarar.

A Inteligência Artificial foi utilizada como copiloto técnico, e não como substituta do entendimento do projeto. Cabe ao aluno:

- definir os requisitos e as regras de cada etapa;
- revisar e autorizar cada alteração proposta;
- decidir sobre gravações nos ambientes reais;
- executar todas as operações de versionamento;
- validar os resultados apresentados.

As decisões de comportamento do sistema estão registradas em `docs/DECISOES.md`.

---

## 6. Segunda entrega — evolução por etapas

Objetivo da entrega: importar artigos por JSON pela interface, com validação, prévia, bloqueio de reenvio e transação única por lote. O trabalho é feito em etapas pequenas, cada uma revisada e autorizada pelo aluno antes de avançar.

### Etapa 1 — Validação compartilhada

- **Pedido principal:** extrair a validação do cadastro (`POST /api/artigos`) para um módulo reutilizável pela futura importação e acrescentar a verificação do formato do e-mail dos autores.
- **Orientação recebida:** mover as regras sem alterar comportamento (`src/validacoes/artigo.js`, função `validarArtigo`), manter `gerarSlug` no service e só então acrescentar `emailValido`. O e-mail é conferido apenas quanto ao formato: a existência do autor continua no service (422).
- **Decisão e participação do aluno:** definiu a ordem dos passos (extrair, conectar o controller, validar e-mail), revisou cada diff antes de autorizar o seguinte e definiu que e-mail malformado passa a responder 400, sem consulta ao banco nessa validação.
- **Verificação:** sintaxe conferida; testes isolados da função (aceita `ana@sub.dominio.com.br`; rejeita `ana@`, `ana@.com`, `ana@dominio.`, entre outros); regressão da API em contêineres descartáveis, com a API rodando de uma cópia sem `.env`: 201 (válido), 400 (e-mails malformados, inclusive `ana@`), 409 (slug duplicado) e 422 (autor inexistente), sem gravações nos casos de erro. Ambiente removido ao final; contêineres e dados do projeto não foram usados.
- **Commit:** `e932bfa` (feat: extrai validacao compartilhada de artigos), enviado ao GitHub.

### Importação por JSON — Etapa 0: análise e decisões

- **Pedido principal:** analisar o código e a documentação atuais e planejar a importação de artigos por arquivo JSON pela interface, sem implementar nada.
- **Orientação recebida:** levantamento do que já existe e pode ser reaproveitado, proposta de fluxo (prévia sem gravação e confirmação que refaz a análise), tratamento de cada situação, decisões em aberto com vantagens e desvantagens, sequência de etapas, mudança no banco e riscos. Também foi confirmado que a API não tem autenticação.
- **Decisão e participação do aluno:** decidiu ignorar artigos existentes sem sobrescrever, usar o formato com `autores`, `categorias` e `artigos`, reconhecer artigos repetidos pelo slug (sem hash do arquivo nem por artigo nesta fase; detecção por conteúdo fica para uma evolução futura), adotar os limites de 1 MB, 100 artigos e 50 autores e categorias, reaproveitar autores e categorias existentes com aviso de divergência, não criar declarações não usadas, criar tags automaticamente, rejeitar o lote inteiro em caso de erro e indexar em até 30 s, informando a pendência apenas na resposta. Registrou a falta de autenticação como limitação, mantendo o MVP em ambiente local ou privado. Decisões registradas na D-003 (`docs/DECISOES.md`).
- **Verificação:** o JSON de exemplo da D-003 foi interpretado sem erro (1 autor, 1 categoria e 2 artigos). Nenhum código ou banco foi alterado.
- **Commit:** `0f74de2` (feat: valida arquivo de importacao JSON), enviado ao GitHub.

### Importação por JSON — Etapa 1: validação do arquivo

- **Pedido principal:** criar `src/validacoes/importacao.js` com validações puras do arquivo da D-003, sem banco, rota ou interface.
- **Orientação recebida:** reaproveitar `validarArtigo`, `textoObrigatorio`, `emailValido` e `gerarSlug`; aceitar só as chaves `autores`, `categorias` e `artigos`; validar autores (`nome` até 150, `email` até 254 e em formato válido, `biografia` opcional) e categorias (`nome` até 100, `descricao` opcional) conforme o schema; exigir de 1 a 100 artigos, até 50 autores e 50 categorias; indicar o caminho de cada erro (`artigos[2].titulo`); rejeitar slugs repetidos e declarações repetidas dentro do arquivo; devolver como aviso as declarações não citadas por nenhum artigo.
- **Decisão e participação do aluno:** definiu que, nesta fase, artigos repetidos são reconhecidos apenas pelo slug, sem hash do arquivo nem por artigo; manteve a verificação do banco (artigos existentes, autores e categorias cadastrados) para as etapas de prévia e importação.
- **Verificação:** sintaxe conferida (Node.js 22); 14 testes em `tests/validacoes/importacao.test.js`, executados com `npm test` (script que usa o `node:test` do próprio Node.js, sem dependências novas), todos aprovados (exemplo da D-003, formato do arquivo, chaves extras, limites, caminhos dos erros, slugs repetidos, declarações repetidas e não usadas); o exemplo JSON lido diretamente de `docs/DECISOES.md` é válido; `artigo.js`, controllers, services e rotas sem alteração.
- **Commit:** `0f74de2` (feat: valida arquivo de importacao JSON), enviado ao GitHub.

### Importação por JSON — Etapa 2: gravação em transação compartilhada

- **Pedido principal:** preparar `src/services/artigoService.js` para gravar artigos dentro de uma transação compartilhada, preservando o cadastro unitário; sem rota, prévia, interface ou mudança de schema.
- **Orientação recebida:** extrair os passos de gravação (autores e categorias, slug, artigo, tags e vínculos) para `gravarArtigo(cliente, dados)`, que usa o cliente recebido e não faz `BEGIN`, `COMMIT`, `ROLLBACK` nem libera a conexão; `criarArtigo(dados)` continua abrindo a própria transação e passa a chamar `gravarArtigo`. As respostas 409 e 422 continuam saindo de `ErroCadastro`.
- **Decisão e participação do aluno:** definiu o escopo da etapa (só o service), exigiu a preservação do comportamento do `POST /api/artigos` e a regressão em ambiente descartável, sem tocar nos bancos e contêineres em uso.
- **Verificação:** sintaxe conferida; `npm test` com 14 testes aprovados; regressão da API em contêineres descartáveis, com a API rodando de uma cópia sem `.env`: 201, 400 (e-mails malformados), 409 (slug duplicado), 422 (autor inexistente) e 500 com `ROLLBACK` após falha provocada no PostgreSQL, sem gravações nos casos de erro; `gravarArtigo` testado diretamente no banco descartável (dois artigos na mesma transação com `ROLLBACK` e com `COMMIT`; erro 409 ou 422 no segundo artigo desfaz o primeiro). Ambiente removido ao final; contêineres e dados do projeto não foram usados.
- **Commit:** `3c6b8d1` (refactor: prepara gravacao em transacao compartilhada), enviado ao GitHub.

### Importação por JSON — Etapa 3: prévia da importação

- **Pedido principal:** criar `POST /api/importacoes/previa`, que valida o arquivo e mostra o que seria criado, ignorado ou reaproveitado, sem gravar nada; sem rota de confirmação, gravação em lote ou interface.
- **Orientação recebida:** rota própria registrada antes do `express.json()` global, com limite de 1 MB e erros de leitura em JSON (400 para JSON malformado, 413 acima do limite, 415 sem `application/json`); `validarImportacao` para o formato (400); consultas parametrizadas em uma transação `READ ONLY`; classificação separada em uma função pura (`montarPrevia`): artigos com slug existente ignorados, autores e categorias reaproveitados ou a criar, tags novas e existentes, avisos de declaração não usada e de nome ou descrição divergentes, e 422 para autor ou categoria não cadastrado e não declarado.
- **Decisão e participação do aluno:** definiu o escopo da etapa e as regras de classificação da D-003, exigiu que a prévia não gravasse no PostgreSQL nem no Typesense e que a verificação fosse feita em ambiente descartável.
- **Verificação:** `npm test` com 20 testes aprovados (14 da validação e 6 da classificação da prévia); rota testada em contêineres descartáveis, com a API rodando de uma cópia sem `.env`: 200 com artigos a criar e a ignorar, autores, categorias e tags classificados e avisos; 200 sem confirmação quando todos os artigos já existem; 400 para formato inválido e JSON malformado; 422 para autor não declarado; 413 acima de 1 MB e 200 para cerca de 900 KB; 415 para `text/plain`; limite de 100 KB mantido em `/api/artigos`. Contagens das tabelas, dados de autores e categorias e documentos do Typesense idênticos antes e depois das prévias. Ambiente removido ao final; contêineres e dados do projeto não foram usados.
- **Commit:** `fcd2de8` (feat: adiciona acesso admin e previa de importacao), enviado ao GitHub.

### Acesso de administrador

- **Pedido principal:** criar um acesso único de administrador, com a tela "LOGIN ADMINISTRADOR", protegendo `POST /api/artigos`, a prévia e a futura confirmação da importação; busca e leitura continuam públicas; sem cadastro público, tabela de usuários ou segredos no JavaScript da página.
- **Orientação recebida:** credencial no `.env` (`ADMIN_USUARIO` e hash scrypt da senha em `ADMIN_SENHA_HASH`, gerado por `npm run admin:senha`); login verificado no backend, com sessão em memória de 2 horas em cookie `HttpOnly` e `SameSite=Strict`, com `Secure` em produção (`NODE_ENV=production`) ou quando a requisição chega por HTTPS, e sem `Secure` no desenvolvimento local por HTTP; middleware `exigirAdmin` nas rotas de escrita, antes da leitura do arquivo de importação; 429 após 5 tentativas erradas em 15 minutos; 503 se o acesso não estiver configurado.
- **Decisão e participação do aluno:** definiu o escopo (um administrador, sem tabela de usuários), as rotas protegidas e públicas, as verificações exigidas e que os testes fossem feitos em ambiente isolado, sem implementar ainda a confirmação da importação.
- **Verificação:** `npm test` com 30 testes aprovados (10 novos do acesso de administrador, 3 deles das opções do cookie). Cookie conferido em dois servidores isolados, sem banco: sem `Secure` no desenvolvimento por HTTP e com `Secure` no login e no logout com `NODE_ENV=production`. Em contêineres descartáveis, com a API rodando de uma cópia sem `.env`: sem login, 401 em `POST /api/artigos`, na prévia (inclusive com arquivo de 1,5 MB) e em `POST /api/importacoes`, sem nada gravado; 401 para senha ou usuário incorretos e para cookie forjado; com login, 201 no cadastro e 200 na prévia, mantidos 400, 409, 413 e 415; busca, leitura e relacionados respondendo 200 sem login; logout invalidando a sessão; 429 na sexta tentativa errada; servidor sem as variáveis de administrador respondendo 503 no login e 401 nas rotas protegidas. A tela e o `admin.js` não contêm usuário, senha nem hash. Ambiente removido ao final; contêineres e dados do projeto não foram usados.
- **Commit:** `fcd2de8` (feat: adiciona acesso admin e previa de importacao), enviado ao GitHub.

### Importação por JSON — confirmação e indexação do lote

- **Pedido principal:** criar a confirmação da importação (`POST /api/importacoes`), restrita ao administrador: validar o arquivo e consultar o banco de novo, ignorar artigos com slug existente, gravar autores, categorias, tags e artigos novos em uma única transação com `gravarArtigo`, desfazer o lote inteiro se um artigo falhar e indexar no Typesense só depois do `COMMIT`; sem interface, hash ou tabela nova.
- **Orientação recebida:** `confirmarImportacao` repete `consultarExistentes` e `montarPrevia` dentro da transação de gravação; autores e categorias declarados e usados são inseridos com `ON CONFLICT DO NOTHING`; erro de um artigo leva a `ROLLBACK` e informa a posição (409 para slug criado durante a gravação, 500 para outras falhas); depois do `COMMIT`, `indexarArtigos` com limite de 30 s, respondendo `indexado` ou `pendente` com os ids e o comando `npm run sync:typesense -- --ids ...`; sem artigo novo, 200 sem gravar. As etapas 4 e 5 da D-003 foram implementadas juntas.
- **Decisão e participação do aluno:** definiu o escopo (somente o backend da confirmação), as regras de não sobrescrever artigos, de transação única e de indexação após o `COMMIT`, e exigiu testes em banco descartável, sem tocar nos dados do projeto.
- **Verificação:** `npm test` com 30 testes aprovados. Em contêineres descartáveis, com a API rodando de uma cópia sem `.env`: 401 sem login; 400, 422, 413 e 415 sem gravar nada; 201 com artigo existente ignorado e não alterado, autor e categoria novos (com biografia e descrição), autor existente sem alteração, tags e vínculos gravados e 2 documentos novos no Typesense encontrados pela busca; reenvio do mesmo arquivo com 200 e nada gravado; artigo criado entre a prévia e a confirmação reconhecido como existente; falha provocada no 2º artigo (500) e conflito de slug provocado (409) desfazendo o lote inteiro, inclusive autor e tags novos; com o Typesense parado, 201 com indexação pendente, artigos mantidos no PostgreSQL e o comando indicado concluindo a indexação. Ambiente removido ao final; contêineres e dados do projeto não foram usados.
- **Commit:** `ec7e6ad` (feat: confirma importacao de artigos JSON), enviado ao GitHub.

### Importação por JSON — tela de importação

- **Pedido principal:** criar a tela de importação na área do administrador: escolher um arquivo JSON, ver a prévia (artigos novos e ignorados, avisos e erros) e confirmar; sem mudar banco, autenticação ou rotas e sem dependências.
- **Orientação recebida:** seção "Importar artigos (JSON)" em `admin.html`, visível só com a sessão ativa, e script próprio (`public/js/importacao.js`); o texto do arquivo é enviado sem alteração como `application/json` à prévia e, na confirmação, o mesmo texto é reenviado para o servidor validar e analisar de novo; botão de confirmar habilitado só quando a prévia permite; resposta 401 devolve a tela ao login; arquivo acima de 1 MB barrado antes do envio; conteúdo exibido com `textContent`, mensagens em região `aria-live` e foco levado ao resultado.
- **Decisão e participação do aluno:** definiu o escopo (somente a tela), o envio em JSON às rotas existentes, a revalidação na confirmação e a interface simples e acessível.
- **Verificação:** `npm test` com 30 testes aprovados. Fluxo conferido no navegador contra a API local isolada (contêineres descartáveis, cópia sem `.env`): login; prévia e confirmação de um lote com 3 artigos novos, indexados e encontrados pela busca pública; reenvio do mesmo arquivo sem botão de confirmar; artigo criado entre a prévia e a confirmação listado como ignorado (corpo reenviado idêntico ao arquivo); erros de formato (400), autor não declarado (422), JSON malformado e falha provocada no 2º artigo (500 com a posição, nada gravado); arquivo acima de 1 MB barrado na tela; sessão encerrada no servidor devolvendo a tela ao login; título com HTML exibido como texto. Ambiente removido ao final; contêineres e dados do projeto não foram usados.
- **Teste manual do aluno (WSL):** a importação pela tela criou 1 artigo, 1 autor, 1 categoria e 1 tag, com indexação no Typesense concluída; o reenvio do mesmo JSON foi ignorado pelo slug; o artigo apareceu na busca pública.
- **Commit:** `2d94d6e` (feat: adiciona tela de importacao JSON), enviado ao GitHub.
