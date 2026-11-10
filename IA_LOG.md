# Registro de Uso da Inteligência Artificial — IA_LOG

**Projeto:** Knowledge Base — Smart-Base  
**Disciplina:** Banco de Dados II  
**Instituição:** Unifacvest

## 1. Objetivo

Este documento registra a utilização de ferramentas de Inteligência Artificial como apoio ao desenvolvimento do projeto, conforme solicitado nas diretrizes da disciplina.

A IA foi utilizada como copiloto técnico. As implementações, execuções de comandos, validações e decisões foram acompanhadas pelos integrantes da equipe.

## 2. Atividades realizadas com apoio da IA

### 2.1. Modelagem do banco de dados

**Objetivo:** apoiar a elaboração do modelo relacional, identificação das entidades, relacionamentos e restrições de integridade.

**Atuação da IA:** auxílio na análise da estrutura, relacionamentos muitos-para-muitos, chaves, índices e regras de integridade.

**Adaptação humana:** análise das propostas, definição das regras do projeto e validação do schema SQL.

### 2.2. Infraestrutura com Docker

**Objetivo:** configurar os serviços necessários para execução do projeto.

**Atuação da IA:** orientação para configuração do PostgreSQL e Typesense por meio do Docker Compose.

**Adaptação humana:** criação e execução dos arquivos de configuração e verificação dos contêineres.

### 2.3. Geração e consolidação de dados fictícios

**Objetivo:** construir uma massa de dados para demonstrar a persistência e a recuperação de informações.

**Atuação da IA:** apoio no planejamento, análise e desenvolvimento dos scripts de comparação e consolidação dos catálogos fictícios.

**Adaptação humana:** execução dos scripts, análise dos resultados e validação das quantidades consolidadas.

### 2.4. Integração com Typesense

**Objetivo:** implementar a Trilha B de expansão, utilizando um mecanismo externo de busca textual.

**Atuação da IA:** orientação para configuração do cliente Typesense, criação da coleção, indexação dos artigos e implementação do serviço de pesquisa.

**Adaptação humana:** configuração do ambiente, execução da sincronização e validação dos documentos indexados.

### 2.5. Desenvolvimento da API

**Objetivo:** disponibilizar a pesquisa textual por meio de uma API REST.

**Atuação da IA:** apoio à organização da arquitetura em rotas, controllers e services, além da implementação inicial do endpoint de busca.

**Adaptação humana:** criação e revisão dos arquivos, execução da aplicação e testes das requisições.

### 2.6. Documentação

**Objetivo:** documentar a arquitetura, tecnologias, instruções de execução e funcionalidades.

**Atuação da IA:** revisão e organização do README e apoio à análise de aderência às diretrizes da disciplina.

**Adaptação humana:** conferência das informações e atualização da documentação conforme o estado real do projeto.

### 2.7. Seeder com 1.000 artigos consolidados

**Objetivo:** permitir popular uma instalação limpa com um único comando (`npm run seed`), sem depender dos bancos de preparação usados na consolidação.

**Atuação da IA:** o ChatGPT analisou os requisitos e preparou as instruções; o Claude Code inspecionou as alterações pendentes, criou o script de exportação do banco `knowledge_base` para `seed/data/`, revisou o Seeder em Python (transação única, reexecução sem duplicidade, criação da coleção do Typesense apenas quando inexistente), corrigiu um trecho corrompido do `style.css`, passou a ler host, porta e coleção do Typesense pelo `.env` e atualizou o README.

**Adaptação humana:** definição das regras da etapa (não alterar o schema, não apagar dados nem coleções, manter os 1.000 artigos existentes), revisão dos resultados e execução exclusiva das operações Git.

**Validação:** a exportação reproduziu byte a byte a massa versionada; o Seeder foi testado em contêineres descartáveis (banco vazio, falha no PostgreSQL, falha no Typesense e reexecução) e no ambiente real, sem inserir duplicatas.

### 2.8. Expansão para 5.000 artigos

**Objetivo:** acrescentar 4.000 artigos fictícios à base consolidada, preservando integralmente os 1.000 artigos originais.

**Atuação da IA:** o ChatGPT organizou as etapas (análise, geração, integração e importação) e as instruções. O Claude Code analisou a base, propôs o plano, escreveu 200 tópicos técnicos novos e o gerador `seed/gerador/gerar_expansao.py` (20 formatos de artigo por tópico, semente fixa, autores escolhidos pelas áreas em que já publicam, reaproveitamento de categorias e tags), criou o verificador `verificar_expansao.py`, ajustou o Seeder para ler base e expansão e atualizou a documentação.

**Adaptação humana:** definição das regras (não alterar os 1.000 originais nem o schema, arquivos de expansão separados, conteúdo variado, autorização prévia para cada alteração e para gravações no ambiente real), aprovação de cada etapa e execução exclusiva das operações Git.

**Validação:**

- Hashes SHA-256 dos quatro arquivos da base e do schema idênticos antes e depois.
- Duas execuções do gerador produziram arquivos idênticos.
- Verificação sem erros: títulos, slugs, resumos e conteúdos únicos; todos os artigos com autor e categoria; nenhuma tag nova duplicando tag da base.
- Diversidade medida por reaproveitamento de frases: 42% das frases são exclusivas de um artigo (5,7% na base original), e nenhum par de artigos tem todas as frases em comum (1.107 pares na base original).
- Teste em contêineres descartáveis: 5.000 artigos, 54 autores, 17 categorias e 695 tags no PostgreSQL; 5.000 documentos no Typesense; reexecução sem duplicação; impressão digital dos 1.000 artigos originais igual antes e depois da expansão.

**Limitação registrada:** os artigos da expansão são compostos a partir de blocos de texto escritos por tópico; artigos do mesmo tópico compartilham parte das frases, embora em proporção menor que a base original.

## 3. Correções e adaptações técnicas

Durante o desenvolvimento, foram identificadas situações que exigiram ajustes:

- Conversão de valores numéricos retornados pelo PostgreSQL para o formato aceito pelo Typesense.
- Correção da importação dos documentos para evitar falhas durante a indexação.
- Ajustes na configuração das conexões entre os serviços.
- Validação dos parâmetros de pesquisa e paginação na API.

As correções foram testadas no ambiente de desenvolvimento.

## 4. Responsabilidade dos integrantes

A Inteligência Artificial foi utilizada como ferramenta de apoio, não como substituta do desenvolvimento e da compreensão técnica.

Os integrantes são responsáveis por revisar as sugestões, executar os procedimentos, compreender as implementações e validar os resultados.

## 5. Observação

Este registro apresenta as atividades realizadas com apoio da IA de forma resumida. Os prompts e as decisões específicas poderão ser complementados durante as próximas etapas do desenvolvimento.