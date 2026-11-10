# -*- coding: utf-8 -*-
"""Textos de apoio do gerador da expansão: contextos de organizações fictícias,
resultados de estudos de caso e variações de frases por formato de artigo.

Todos os nomes de organizações são genéricos e fictícios."""

# (setor, organização, descrição, equipe)
CONTEXTOS = [
    ("comércio eletrônico", "uma loja virtual de artigos esportivos",
     "Uma loja virtual de artigos esportivos processa cerca de 40 mil pedidos por mês e concentra metade das vendas em campanhas sazonais.",
     "times de produto"),
    ("saúde", "uma rede de clínicas",
     "Uma rede de clínicas com 18 unidades agenda consultas, guarda prontuários e emite laudos para milhares de pacientes por semana.",
     "equipes de sistemas de saúde"),
    ("logística", "uma transportadora regional",
     "Uma transportadora regional acompanha a posição de 600 caminhões e atualiza o status de cada entrega em tempo quase real.",
     "equipes de operações"),
    ("educação", "uma plataforma de cursos on-line",
     "Uma plataforma de cursos on-line atende 120 mil alunos, com picos de acesso nas semanas de prova.",
     "equipes de tecnologia educacional"),
    ("serviços financeiros", "uma cooperativa de crédito",
     "Uma cooperativa de crédito oferece conta digital e empréstimos a 90 mil associados e passa por auditorias frequentes.",
     "equipes de sistemas financeiros"),
    ("setor público", "uma secretaria municipal",
     "Uma secretaria municipal mantém o portal de serviços ao cidadão, com emissão de certidões e agendamentos.",
     "equipes de governo digital"),
    ("varejo físico", "uma rede de farmácias",
     "Uma rede de farmácias com 80 lojas integra estoque, programa de fidelidade e vendas no balcão.",
     "equipes de varejo"),
    ("agronegócio", "uma cooperativa agrícola",
     "Uma cooperativa agrícola coleta dados de sensores em silos e lavouras e emite relatórios diários de produtividade.",
     "equipes de dados do campo"),
    ("mídia", "um portal de notícias",
     "Um portal de notícias publica centenas de matérias por dia e recebe picos de tráfego a cada acontecimento importante.",
     "redações digitais"),
    ("turismo", "uma agência de viagens on-line",
     "Uma agência de viagens on-line consulta dezenas de fornecedores de passagens e hotéis a cada busca do cliente.",
     "equipes de integração"),
    ("telecomunicações", "um provedor de internet",
     "Um provedor de internet regional atende 35 mil assinantes e precisa diagnosticar falhas antes que o cliente ligue para o suporte.",
     "equipes de rede e suporte"),
    ("indústria", "uma fábrica de autopeças",
     "Uma fábrica de autopeças monitora linhas de produção e registra cada lote para fins de rastreabilidade.",
     "equipes de automação industrial"),
    ("startup de software", "uma startup de gestão de tarefas",
     "Uma startup de gestão de tarefas tem doze pessoas no time e lança novas versões várias vezes por semana.",
     "times pequenos de produto"),
    ("seguros", "uma seguradora de automóveis",
     "Uma seguradora de automóveis calcula cotações em segundos e analisa sinistros com base em fotos e documentos.",
     "equipes de sistemas de seguros"),
    ("energia", "uma distribuidora de energia",
     "Uma distribuidora de energia recebe leituras de medidores inteligentes a cada quinze minutos.",
     "equipes de sistemas de medição"),
    ("jogos", "um estúdio de jogos independentes",
     "Um estúdio de jogos independentes mantém servidores de partidas e um placar global para os jogadores.",
     "equipes de jogos on-line"),
    ("recursos humanos", "uma empresa de folha de pagamento",
     "Uma empresa de folha de pagamento processa salários de 300 clientes corporativos no fim de cada mês.",
     "equipes de sistemas corporativos"),
    ("imobiliário", "um portal de imóveis",
     "Um portal de imóveis reúne anúncios de corretores, fotos e filtros de busca por bairro e preço.",
     "equipes de marketplace"),
    ("alimentação", "um aplicativo de entrega de refeições",
     "Um aplicativo de entrega de refeições conecta restaurantes, entregadores e clientes nos horários de almoço e jantar.",
     "equipes de aplicativos"),
    ("pesquisa acadêmica", "um laboratório universitário",
     "Um laboratório universitário processa dados de experimentos e compartilha resultados com outros grupos de pesquisa.",
     "grupos de pesquisa"),
    ("terceiro setor", "uma organização não governamental",
     "Uma organização não governamental gerencia doações, voluntários e prestação de contas com uma equipe técnica reduzida.",
     "equipes enxutas de tecnologia"),
    ("transporte urbano", "uma empresa de ônibus metropolitanos",
     "Uma empresa de ônibus metropolitanos informa a previsão de chegada dos veículos em painéis e no aplicativo.",
     "equipes de mobilidade"),
    ("jurídico", "um escritório de advocacia",
     "Um escritório de advocacia organiza prazos processuais, documentos e pesquisas de jurisprudência.",
     "equipes de sistemas jurídicos"),
    ("hotelaria", "uma rede de hotéis",
     "Uma rede de hotéis integra reservas, check-in digital e controle de ocupação de 25 unidades.",
     "equipes de sistemas hoteleiros"),
]

# Resultados de estudos de caso. {n} = nome do tópico; {a}, {b} = números sorteados.
RESULTADOS = [
    "Depois de {a} semanas, os incidentes ligados a {n} caíram de forma consistente, e o time passou a tratar o tema nas revisões de código.",
    "Em {a} semanas, o tempo médio de resolução de problemas relacionados caiu cerca de {b}%, segundo os registros do próprio time.",
    "A mudança foi feita em etapas, sem interromper o serviço, e o número de chamados de suporte sobre o assunto diminuiu cerca de {b}%.",
    "O ganho mais visível não foi técnico: a equipe passou a explicar {n} aos novos integrantes com um roteiro único e documentado.",
    "Após {a} ciclos de entrega, o problema não voltou a aparecer, e o procedimento foi incorporado ao checklist de implantação.",
    "O custo de manutenção caiu e a equipe ganhou previsibilidade: as ocorrências deixaram de surpreender o plantão.",
    "O monitoramento mostrou queda de cerca de {b}% nas falhas observadas, e o time decidiu aplicar a mesma abordagem em outros sistemas.",
    "Em {a} semanas, a equipe eliminou as correções manuais de emergência que antes eram feitas quase toda sexta-feira.",
    "A principal lição foi medir antes de mudar: os números coletados no início ajudaram a justificar cada ajuste.",
    "Os usuários perceberam a melhora antes mesmo do anúncio oficial, e as reclamações no canal de atendimento diminuíram.",
]

ABERTURAS_ERROS = [
    "Os problemas com {n} raramente aparecem no primeiro dia. Eles surgem quando o volume cresce ou quando outra pessoa precisa manter o código.",
    "Quase todo mundo que trabalha com {n} já passou por pelo menos um dos erros abaixo. Conhecê-los antes economiza horas de investigação.",
    "Os erros a seguir foram reunidos a partir de situações frequentes em projetos reais e em revisões de código.",
]
ABERTURAS_CHECKLIST = [
    "Use esta lista antes de colocar em produção qualquer mudança que envolva {n}. Ela não substitui o conhecimento do sistema, mas evita esquecimentos.",
    "Listas curtas funcionam melhor do que documentos longos que ninguém lê. Os itens abaixo cobrem o essencial sobre {n}.",
    "Este checklist foi pensado para revisões de código e para a preparação de implantações que envolvem {n}.",
]
ABERTURAS_EQUIPES = [
    "Quando cada pessoa aplica {n} do seu jeito, o resultado é um sistema difícil de manter. Combinar regras simples evita esse problema.",
    "Boas práticas só funcionam quando a equipe inteira concorda com elas e consegue verificá-las de forma automática ou na revisão de código.",
    "As recomendações abaixo surgiram de discussões frequentes em equipes que usam {n} no dia a dia.",
]
COMBINAR_EQUIPE = [
    "Registre as regras no repositório, perto do código, e revise o documento sempre que um incidente mostrar uma lacuna.",
    "Transforme o que for possível em verificação automática no pipeline. O que não puder ser automatizado deve entrar no roteiro de revisão de código.",
    "Comece com poucas regras e acrescente outras apenas quando houver um problema concreto que justifique a mudança.",
    "Escolha uma pessoa de referência para o tema em cada ciclo, responsável por tirar dúvidas e atualizar a documentação.",
]
DICAS_ENTREVISTA = [
    "Em entrevistas, explicar o motivo de cada escolha costuma valer mais do que decorar definições. Use exemplos de projetos em que você trabalhou.",
    "Se não souber uma resposta, descreva como investigaria o problema. Mostrar raciocínio é tão importante quanto acertar o termo exato.",
    "Prepare um exemplo curto, de dois ou três minutos, em que {n} resolveu um problema concreto. Ele ajuda a responder perguntas abertas.",
]
FECHOS_COMPARACAO = [
    "Os dois recursos não são concorrentes diretos em todos os cenários. Em muitos sistemas, eles convivem e resolvem partes diferentes do problema.",
    "A escolha depende mais das restrições do projeto do que de qual recurso é melhor em abstrato. Meça antes de decidir.",
    "Na dúvida, comece pela opção mais simples de operar e reavalie quando houver dados reais de uso.",
]
CRITERIOS_SUCESSO = [
    "Defina antes da mudança como o sucesso será medido: tempo de resposta, número de incidentes ou esforço de manutenção.",
    "Considere a adoção concluída quando a equipe conseguir operar {n} sem depender de uma única pessoa.",
    "Combine uma data para avaliar os resultados e esteja disposto a voltar atrás se os números não melhorarem.",
]
RECOMENDACOES_DECISAO = [
    "A recomendação é começar por um piloto pequeno, medir o efeito e só então ampliar o uso.",
    "Vale a pena quando o problema descrito acima é real e frequente; caso contrário, a complexidade adicional pode não se pagar.",
    "Antes de decidir, converse com quem vai operar a solução no dia a dia. O custo de operação costuma ser subestimado.",
]
