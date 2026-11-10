#!/usr/bin/env python3
"""Gerador da expansão do Knowledge Base: 4.000 artigos fictícios.

Lê o banco de tópicos escritos à mão (seed/gerador/topicos/*.txt) e monta 20 artigos por
tópico, cada um em um formato diferente (guia, tutorial, estudo de caso, comparação etc.).

Garantias:
  * semente fixa: duas execuções produzem arquivos idênticos byte a byte;
  * os arquivos da base consolidada (seed/data/artigos.jsonl, autores.json,
    categorias.json e tags.json) são apenas LIDOS, nunca escritos;
  * autores escolhidos conforme as áreas em que já publicam na base consolidada;
  * categorias existentes reaproveitadas; tags existentes reaproveitadas por forma
    normalizada (sem acentos, hífens, maiúsculas e plural simples), criando novas só
    quando não há equivalente.

Saída:
  seed/data/artigos_expansao.jsonl   4.000 artigos (mesmo formato de artigos.jsonl)
  seed/data/tags_expansao.json       somente as tags novas

Uso:  .venv/bin/python seed/gerador/gerar_expansao.py [--destino DIR]
"""
import argparse
import hashlib
import json
import random
import re
import sys
import unicodedata
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
from pathlib import Path

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI))
import textos as TX  # noqa: E402

DADOS = AQUI.parent / "data"
TOPICOS = AQUI / "topicos"
SEMENTE = "knowledge-base-expansao-2026"
TOTAL_ESPERADO = 4000

CAT_FORMATO = {"Conceitos Fundamentais", "Tutoriais", "Boas Práticas"}
# Sinônimos de tags já existentes na base: a tag do tópico é substituída pela existente.
SINONIMOS_TAG = {"bloqueio": "lock", "logging": "logs", "recuperacao": "recuperacao-de-desastres",
                 "aprendizado": "aprendizado de máquina"}
INICIO = datetime(2023, 1, 1, tzinfo=timezone.utc)
FIM = datetime(2026, 11, 9, 23, 59, 59, tzinfo=timezone.utc)


# ----------------------------------------------------------------- utilidades de texto
def sem_acento(s):
    return "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn")


def slugify(s, limite=200):
    s = re.sub(r"[^a-z0-9]+", "-", sem_acento(s).lower()).strip("-")
    return s[:limite].rstrip("-")


def chave_tag(s):
    k = re.sub(r"[^a-z0-9]", "", sem_acento(s).lower())
    return k[:-1] if len(k) > 3 and k.endswith("s") else k


def cap(s):
    return s[:1].upper() + s[1:]


def low(s):
    """Primeira letra minúscula, exceto siglas (duas maiúsculas seguidas)."""
    if len(s) > 1 and s[1].isupper():
        return s
    return s[:1].lower() + s[1:]


def sem_ponto(s):
    return s.rstrip(" .")


def frase1(s):
    m = re.match(r"(.+?[.!?])(\s|$)", s)
    return m.group(1) if m else s


def lista(itens, numerada=False, marcador="- "):
    if numerada:
        return "\n".join(f"{i}. {cap(x)}" for i, x in enumerate(itens, 1))
    return "\n".join(f"{marcador}{cap(x)}" for x in itens)


# ----------------------------------------------------------------- leitura dos tópicos
CAMPOS = {"d": 1, "d2": 1, "f": 1, "ex": 1, "p": (4, 6), "e": 3, "b": 4, "t": 3, "q": 2, "u": 2, "x": 2, "r": (1, 3)}


def ler_topicos():
    topicos, erros = [], []
    for arq in sorted(TOPICOS.glob("*.txt")):
        atual = None
        for n, linha in enumerate(arq.read_text(encoding="utf-8").splitlines(), 1):
            linha = linha.strip()
            if not linha or linha.startswith("#"):
                continue
            onde = f"{arq.name}:{n}"
            if linha.startswith("@"):
                partes = [p.strip() for p in linha[1:].split("|")]
                if len(partes) != 4:
                    erros.append(f"{onde}: cabeçalho deve ter 4 partes")
                    continue
                atual = {"k": partes[0], "area": partes[1], "n": partes[2],
                         "tags": [t.strip() for t in partes[3].split(",") if t.strip()], "_onde": onde}
                topicos.append(atual)
                continue
            if atual is None or ":" not in linha:
                erros.append(f"{onde}: linha fora de um tópico")
                continue
            campo, valor = linha.split(":", 1)
            campo, valor = campo.strip(), valor.strip()
            if campo not in CAMPOS:
                erros.append(f"{onde}: campo desconhecido '{campo}'")
                continue
            if campo in ("d", "d2", "f", "ex"):
                atual[campo] = valor
            elif campo == "r":
                atual[campo] = [v.strip() for v in valor.split(",") if v.strip()]
            else:
                itens = [v.strip() for v in valor.split(" | ") if v.strip()]
                if campo == "e":
                    itens = [tuple(p.strip() for p in i.split(" => ", 1)) for i in itens]
                elif campo in ("t", "q"):
                    itens = [tuple(p.strip() for p in i.split(" :: ", 1)) for i in itens]
                atual[campo] = itens
    chaves = Counter(t["k"] for t in topicos)
    for t in topicos:
        if chaves[t["k"]] > 1:
            erros.append(f"{t['_onde']}: chave repetida '{t['k']}'")
        for campo, qtd in CAMPOS.items():
            v = t.get(campo)
            if v is None:
                erros.append(f"{t['_onde']} ({t['k']}): falta o campo '{campo}'")
                continue
            if isinstance(qtd, tuple):
                if not qtd[0] <= len(v) <= qtd[1]:
                    erros.append(f"{t['_onde']} ({t['k']}): '{campo}' deve ter de {qtd[0]} a {qtd[1]} itens (tem {len(v)})")
            elif qtd > 1 and len(v) != qtd:
                erros.append(f"{t['_onde']} ({t['k']}): '{campo}' deve ter {qtd} itens (tem {len(v)})")
            if campo in ("e", "t", "q") and any(len(i) != 2 or not all(i) for i in v):
                erros.append(f"{t['_onde']} ({t['k']}): item malformado em '{campo}'")
        if not 2 <= len(t["tags"]) <= 6:
            erros.append(f"{t['_onde']} ({t['k']}): informe de 2 a 6 tags")
    for t in topicos:
        for r in t.get("r", []):
            if r not in chaves:
                erros.append(f"{t['_onde']} ({t['k']}): relacionado inexistente '{r}'")
    return topicos, erros


# ----------------------------------------------------------------- formatos de artigo
def escolher(rng, opcoes, **kw):
    return rng.choice(opcoes).format(**kw)


def f_intro(T, rng, **_):
    n = T["n"]
    titulo = escolher(rng, ["O que é {n}", "Introdução a {n}", "{N}: conceitos essenciais", "Entendendo {n}"], n=n, N=cap(n))
    resumo = f"Introdução a {n}: {low(sem_ponto(frase1(T['d'])))}."
    termos = rng.sample(T["t"], 2)
    secoes = [(rng.choice(["Visão geral", "O conceito", "Definição"]), T["d"]),
              ("Para que serve", lista(T["u"])),
              (rng.choice(["Exemplo", "Um exemplo concreto", "Exemplo comentado"]), T["ex"]),
              ("Termos para guardar", lista([f"**{a}**: {b}" for a, b in termos]))]
    return titulo, resumo, secoes, "Conceitos Fundamentais"


def f_tutorial(T, rng, ctx, **_):
    n, p = T["n"], T["p"]
    titulo = escolher(rng, ["Tutorial: {n} passo a passo", "Guia passo a passo sobre {n}",
                            "{N} na prática: roteiro em {k} etapas"], n=n, N=cap(n), k=len(p))
    resumo = f"Roteiro em {len(p)} etapas sobre {n}, da preparação à conferência do resultado."
    k = rng.randrange(3)
    erro, cons = T["e"][k]
    secoes = [("Antes de começar", f"Este roteiro organiza o trabalho com {n} em etapas curtas e verificáveis. "
                                   f"Como referência, pense em um cenário como o de {ctx[1]}."),
              ("Passos", lista(p, numerada=True)),
              ("Atenção", f"Um tropeço comum nesta etapa é {low(sem_ponto(erro))}. {cons}"),
              ("Dica", T["b"][k])]
    return titulo, resumo, secoes, "Tutoriais"


def f_erros(T, rng, **_):
    n, e = T["n"], T["e"]
    titulo = escolher(rng, ["Erros comuns com {n}", "Três erros frequentes em {n}", "O que costuma dar errado em {n}"], n=n)
    resumo = f"Três erros frequentes em {n}, como reconhecê-los e como corrigi-los, a começar por {low(sem_ponto(e[0][0]))}."
    secoes = [("Por que falar de erros", escolher(rng, TX.ABERTURAS_ERROS, n=n))]
    ordem = list(range(3))
    rng.shuffle(ordem)
    for pos, i in enumerate(ordem, 1):
        erro, cons = e[i]
        secoes.append((f"Erro {pos}: {cap(sem_ponto(erro))}", f"{cons} Para corrigir: {low(T['b'][i])}"))
    secoes.append(("Como evitar desde o início", T["b"][3]))
    return titulo, resumo, secoes, "Boas Práticas"


def f_checklist(T, rng, ctx, **_):
    n = T["n"]
    titulo = escolher(rng, ["Checklist de {n} para {eq}", "Lista de verificação: {n}",
                            "{N}: checklist antes de ir para produção"], n=n, N=cap(n), eq=ctx[3])
    resumo = f"Lista de verificação sobre {n} com {len(T['b']) + 3} itens, pensada para {ctx[3]}."
    itens = [sem_ponto(b) for b in T["b"]] + [f"Evitar {low(sem_ponto(e))}" for e, _ in T["e"]]
    rng.shuffle(itens)
    secoes = [("Para que serve esta lista", escolher(rng, TX.ABERTURAS_CHECKLIST, n=n)),
              ("Itens", lista(itens, marcador="- [ ] ")),
              ("Como usar", f"Revise a lista antes de cada mudança relevante envolvendo {n} e registre "
                            f"os itens que não se aplicam ao projeto, com o motivo.")]
    return titulo, resumo, secoes, "Boas Práticas"


def f_faq(T, rng, **_):
    n = T["n"]
    titulo = escolher(rng, ["Perguntas frequentes sobre {n}", "{N}: dúvidas comuns respondidas", "Dúvidas sobre {n}"], n=n, N=cap(n))
    resumo = f"Respostas diretas para dúvidas sobre {n}, como: {low(T['q'][0][0])}"
    termo, defin = T["t"][2]
    secoes = [("Em uma frase", T["d2"])]
    secoes += [(q, a) for q, a in T["q"]]
    secoes.append((f"O que significa {termo}?", defin))
    return titulo, resumo, secoes, None


def f_glossario(T, rng, pares, idx, **_):
    n = T["n"]
    O = idx[pares[0]]
    titulo = escolher(rng, ["Glossário de {n}", "Vocabulário essencial de {n}", "{N}: termos que você precisa conhecer"], n=n, N=cap(n))
    resumo = f"Os termos essenciais de {n}: " + ", ".join(t for t, _ in T["t"]) + "."
    secoes = [("Contexto", T["d"]),
              ("Termos", "\n\n".join(f"**{a}**: {b}" for a, b in T["t"])),
              (f"Termos relacionados de {O['n']}", "\n\n".join(f"**{a}**: {b}" for a, b in O["t"][:2]))]
    return titulo, resumo, secoes, "Conceitos Fundamentais"


def f_caso(i):
    def gerar(T, rng, ctxs, **_):
        n, ctx, p = T["n"], ctxs[i], T["p"]
        erro, cons = T["e"][i]
        titulo = escolher(rng, ["Estudo de caso: {n} em {s}", "Como {o} resolveu um problema de {n}",
                                "{N} em {s}: relato de um projeto"], n=n, N=cap(n), s=ctx[0], o=ctx[1])
        resumo = f"Estudo de caso fictício sobre {n} em {ctx[1]}: o problema era {low(sem_ponto(erro))}."
        passos = [p[(2 * i) % len(p)], p[(2 * i + 1) % len(p)]]
        res = rng.choice(TX.RESULTADOS).format(n=n, a=rng.randint(3, 10), b=rng.choice([20, 25, 30, 35, 40, 45, 50, 60]))
        licao = [T["u"][0], T["u"][1], T["x"][0]][i]
        frase_licao = (f"Cenários como {low(sem_ponto(licao))} exigem atenção especial a {n}." if i < 2 else
                       f"A equipe também registrou um limite: {n} não é a melhor escolha em casos como {low(sem_ponto(licao))}.")
        secoes = [("Contexto", f"{ctx[2]} Nesse cenário, {n} se tornou um tema recorrente nas discussões técnicas."),
                  ("O problema", f"Durante uma revisão, o time percebeu que o problema de fundo era {low(sem_ponto(erro))}. {cons}"),
                  ("A solução", lista(passos) + f"\n\nAlém disso, a equipe adotou uma regra simples: {low(T['b'][i])}"),
                  ("Resultado", res),
                  ("Lições", frase_licao)]
        return titulo, resumo, secoes, None
    return gerar


def f_comparacao(j):
    def gerar(T, rng, pares, idx, **_):
        O = idx[pares[j]]
        n, m = T["n"], O["n"]
        if j == 0:
            titulo = escolher(rng, ["{N} ou {m}: quando usar cada um", "{N} versus {m}"], n=n, N=cap(n), m=m)
            resumo = f"Comparação entre {n} e {m}: o que cada um resolve e em quais situações escolher cada opção."
            secoes = [(cap(n), T["d2"]), (cap(m), O["d2"]),
                      (f"Quando escolher {n}", lista(T["u"])),
                      (f"Quando escolher {m}", lista(O["u"]))]
        else:
            titulo = escolher(rng, ["Diferenças entre {n} e {m}", "{N} e {m}: limites de cada abordagem"], n=n, N=cap(n), m=m)
            resumo = f"Diferenças entre {n} e {m}, com foco nos limites e nas situações em que cada um não é indicado."
            secoes = [(cap(n), T["d"]), (cap(m), O["d"]),
                      (f"Quando {n} não é a melhor opção", lista(T["x"])),
                      (f"Quando {m} não é a melhor opção", lista(O["x"]))]
        secoes.append(("Resumo", rng.choice(TX.FECHOS_COMPARACAO)))
        cat2 = O["area"] if O["area"] != T["area"] else None
        return titulo, resumo, secoes, cat2
    return gerar


def f_quando(T, rng, **_):
    n = T["n"]
    titulo = escolher(rng, ["Quando usar (e quando evitar) {n}", "{N}: quando vale a pena", "Critérios para adotar {n}"], n=n, N=cap(n))
    resumo = f"Critérios práticos para decidir se {n} é a escolha certa, incluindo casos a evitar, como {low(sem_ponto(T['x'][0]))}."
    secoes = [("Pergunta para orientar a decisão",
               f"Antes de adotar {n}, pergunte se o seu problema se parece com {low(sem_ponto(T['u'][0]))}. "
               f"Se a resposta for não, a complexidade adicional pode não compensar."),
              ("Quando usar", lista(T["u"])), ("Quando evitar", lista(T["x"])),
              ("Sinal de que algo saiu do controle", f"{T['e'][2][1]} Isso costuma acontecer ao {low(sem_ponto(T['e'][2][0]))}.")]
    return titulo, resumo, secoes, None


def f_entrevista(T, rng, **_):
    n = T["n"]
    titulo = escolher(rng, ["{N} em entrevistas técnicas", "Perguntas de entrevista sobre {n}",
                            "Prepare-se: {n} em processos seletivos"], n=n, N=cap(n))
    resumo = f"Perguntas sobre {n} que costumam aparecer em entrevistas técnicas, com respostas comentadas."
    secoes = [(f"O que significa {a}?", b) for a, b in rng.sample(T["t"], 2)]
    erro, cons = T["e"][rng.randrange(3)]
    secoes.append((f"Que problema pode surgir ao {low(sem_ponto(erro))}?", cons))
    secoes.append(("Dica final", escolher(rng, TX.DICAS_ENTREVISTA, n=n)))
    return titulo, resumo, secoes, None


def f_equipes(T, rng, ctx, **_):
    n = T["n"]
    titulo = escolher(rng, ["Boas práticas de {n} para equipes", "{N}: acordos de equipe que funcionam",
                            "Como padronizar {n} em um time"], n=n, N=cap(n))
    resumo = f"Recomendações para que {ctx[3]} apliquem {n} de forma consistente. Exemplo: {low(T['b'][1])}"
    verif = [f"Verificar nas revisões se o código não passou a {low(sem_ponto(e))}" for e, _ in T["e"][:2]]
    secoes = [("Por que padronizar", escolher(rng, TX.ABERTURAS_EQUIPES, n=n)),
              ("Acordos sugeridos", lista([T["b"][1], T["b"][2]], numerada=True)),
              ("Pontos de verificação", lista(verif)),
              ("Como combinar com a equipe", rng.choice(TX.COMBINAR_EQUIPE))]
    return titulo, resumo, secoes, "Boas Práticas"


def f_diagnostico(T, rng, **_):
    n = T["n"]
    titulo = escolher(rng, ["Como diagnosticar problemas de {n}", "{N}: sintomas, causas e correções",
                            "Investigando falhas em {n}"], n=n, N=cap(n))
    resumo = f"Guia de diagnóstico para {n}: sintomas observáveis, causa provável e correção de cada caso."
    secoes = [("Como usar este guia", f"Parta do sintoma observado e confirme a causa antes de aplicar a correção. "
                                      f"Em problemas de {n}, mudar várias coisas ao mesmo tempo costuma esconder a origem real.")]
    for i, (erro, cons) in enumerate(T["e"], 1):
        secoes.append((f"Caso {i}", f"**Sintoma:** {cons}\n\n**Causa provável:** {cap(sem_ponto(erro))}.\n\n**Correção:** {T['b'][i - 1]}"))
    return titulo, resumo, secoes, "Boas Práticas"


def f_revisao(T, rng, **_):
    n = T["n"]
    titulo = escolher(rng, ["Resumo para revisão: {n}", "{N} em um minuto", "Revisão rápida de {n}"], n=n, N=cap(n))
    resumo = f"Resumo de {n} para revisar antes de provas e entrevistas: conceito, termos e erro mais comum."
    secoes = [("Pontos-chave", lista([frase1(T["d2"]), frase1(T["f"]), T["b"][2]])),
              ("Para memorizar", ", ".join(f"**{a}**" for a, _ in T["t"]) + "."),
              ("Erro a evitar", f"{cap(sem_ponto(T['e'][0][0]))}. {T['e'][0][1]}")]
    return titulo, resumo, secoes, "Conceitos Fundamentais"


def f_exercicios(T, rng, **_):
    n = T["n"]
    titulo = escolher(rng, ["Exercícios sobre {n}", "{N}: exercícios para fixação", "Pratique {n} com exercícios"], n=n, N=cap(n))
    resumo = f"Exercícios comentados sobre {n}, do conceito à aplicação, com gabarito."
    termo, defin = rng.choice(T["t"])
    q, a = rng.choice(T["q"])
    erro, cons = T["e"][rng.randrange(3)]
    exs = [f"Explique com suas palavras o que é {termo}.",
           q,
           f"Uma colega propõe {low(sem_ponto(erro))}. Que risco você apontaria?",
           f"Ordene as etapas de um roteiro sobre {n} e justifique a primeira delas."]
    gab = [defin, a, cons, f"Uma ordem razoável: primeiro, {low(sem_ponto(T['p'][0]))}; por último, {low(sem_ponto(T['p'][-1]))}."]
    secoes = [("Exercícios", lista(exs, numerada=True)), ("Gabarito comentado", lista(gab, numerada=True))]
    return titulo, resumo, secoes, "Tutoriais"


def f_profundidade(T, rng, **_):
    n = T["n"]
    titulo = escolher(rng, ["{N} em profundidade", "Por dentro de {n}", "{N}: como funciona por dentro"], n=n, N=cap(n))
    resumo = f"Uma visão aprofundada de {n}: mecanismo, uma dúvida comum, limitações e recomendação."
    q, a = T["q"][1]
    termo, defin = T["t"][1]
    secoes = [("Mecanismo", T["f"]), (f"Conceito-chave: {termo}", defin), (q, a),
              ("Limitação importante", T["e"][2][1]), ("Recomendação", T["b"][1])]
    return titulo, resumo, secoes, None


def f_adocao(T, rng, ctx, **_):
    n, p = T["n"], T["p"]
    titulo = escolher(rng, ["{N} em um projeto existente: plano de ação", "Plano de ação para {n} em sistemas em produção",
                            "{N} em sistemas legados: por onde começar"], n=n, N=cap(n))
    resumo = f"Plano de ação para {n} em um sistema que já está em produção, tomando como exemplo {ctx[1]}."
    plano = [p[0], p[len(p) // 2], p[-1]]
    secoes = [("Ponto de partida", f"{ctx[2]} O sistema funciona, mas a equipe quer tratar {n} de forma organizada, sem interromper o serviço."),
              ("Plano em três movimentos", lista(plano, numerada=True)),
              ("Riscos da transição", lista([sem_ponto(e) for e, _ in T["e"]])),
              ("Critério de sucesso", escolher(rng, TX.CRITERIOS_SUCESSO, n=n))]
    return titulo, resumo, secoes, None


def f_decisao(T, rng, ctx, **_):
    n = T["n"]
    titulo = escolher(rng, ["{N} no setor de {s}: prós e contras", "Avaliando {n} para o setor de {s}",
                            "{N} no setor de {s}"], n=n, N=cap(n), s=ctx[0])
    resumo = f"Análise de prós e contras de {n} no setor de {ctx[0]}, com recomendação final."
    secoes = [("Cenário", ctx[2]), ("O que está em jogo", frase1(T["d2"])),
              ("Benefício esperado", f"Os maiores ganhos costumam aparecer em cenários como {low(sem_ponto(T['u'][0]))}."),
              ("Ponto de atenção", f"Em cenários como {low(sem_ponto(T['x'][1]))}, o benefício tende a ser pequeno e pode não justificar o esforço."),
              ("Risco de implementação", f"{cap(sem_ponto(T['e'][1][0]))}. {T['e'][1][1]}"),
              ("Recomendação", rng.choice(TX.RECOMENDACOES_DECISAO))]
    return titulo, resumo, secoes, None


FORMATOS = [("intro", f_intro), ("tutorial", f_tutorial), ("erros", f_erros), ("checklist", f_checklist),
            ("faq", f_faq), ("glossario", f_glossario), ("caso-a", f_caso(0)), ("caso-b", f_caso(1)),
            ("caso-c", f_caso(2)), ("comparacao-a", f_comparacao(0)), ("comparacao-b", f_comparacao(1)),
            ("quando", f_quando), ("entrevista", f_entrevista), ("equipes", f_equipes),
            ("diagnostico", f_diagnostico), ("revisao", f_revisao), ("exercicios", f_exercicios),
            ("profundidade", f_profundidade), ("adocao", f_adocao), ("decisao", f_decisao)]


# ----------------------------------------------------------------- vínculos
def areas_dos_autores(base, autores):
    cont = defaultdict(Counter)
    for a in base:
        for e in a["autores"]:
            for c in a["categorias"]:
                if c not in CAT_FORMATO:
                    cont[e.lower()][c] += 1
    areas = defaultdict(list)
    for au in autores:
        e = au["email"].lower()
        if not cont[e]:
            continue
        topo = cont[e].most_common(1)[0][1]
        for c, q in cont[e].items():
            if q >= max(3, 0.25 * topo):
                areas[c].append(au["email"])
    return {c: sorted(v) for c, v in areas.items()}


def montar_pares(topicos, idx):
    usados, pares = set(), {}
    por_area = defaultdict(list)
    for t in topicos:
        por_area[t["area"]].append(t["k"])
    for t in topicos:
        escolhidos = []
        mesma = por_area[t["area"]]
        pos = mesma.index(t["k"])
        candidatos = t["r"] + mesma[pos + 1:] + mesma[:pos] + [x["k"] for x in topicos]
        for c in candidatos:
            par = frozenset((t["k"], c))
            if c == t["k"] or par in usados or c in escolhidos:
                continue
            usados.add(par)
            escolhidos.append(c)
            if len(escolhidos) == 2:
                break
        pares[t["k"]] = escolhidos
    return pares


def resolver_tags(topicos, tags_base):
    mapa = {}
    for t in tags_base:
        mapa.setdefault(chave_tag(t["nome"]), t["nome"])
    novas = {}
    for t in topicos:
        res = []
        for tg in t["tags"]:
            tg = SINONIMOS_TAG.get(slugify(tg, 50), tg)
            k = chave_tag(tg)
            if k in mapa:
                nome = mapa[k]
            else:
                nome = slugify(tg, 50)
                mapa[k] = nome
                novas[nome] = True
            if nome not in res:
                res.append(nome)
        t["tags_res"] = res
    return sorted(novas)


# ----------------------------------------------------------------- geração
def gerar(topicos, base, autores, categorias, tags_base):
    idx = {t["k"]: t for t in topicos}
    pares = montar_pares(topicos, idx)
    areas = areas_dos_autores(base, autores)
    novas_tags = resolver_tags(topicos, tags_base)
    nomes_cat = {c["nome"] for c in categorias}
    duracao = int((FIM - INICIO).total_seconds())
    artigos = []
    for T in topicos:
        if T["area"] not in nomes_cat:
            raise SystemExit(f"Tópico {T['k']}: categoria inexistente '{T['area']}'")
        rng_t = random.Random(f"{SEMENTE}:{T['k']}")
        ctxs = rng_t.sample(TX.CONTEXTOS, 3)
        for nome_fmt, fn in FORMATOS:
            rng = random.Random(f"{SEMENTE}:{T['k']}:{nome_fmt}")
            ctx = rng.choice(TX.CONTEXTOS)
            titulo, resumo, secoes, cat2 = fn(T, rng, ctx=ctx, ctxs=ctxs, pares=pares[T["k"]], idx=idx)
            conteudo = "\n\n".join(f"## {h}\n\n{c}" for h, c in secoes)
            # autores: 1 a 3, escolhidos entre quem publica na área
            pool = areas.get(T["area"]) or areas.get(cat2 or "", [])
            qtd = rng.choices([1, 2, 3], weights=[65, 25, 10])[0]
            pool2 = pool + [e for e in areas.get(cat2 or "", []) if e not in pool]
            escolhidos = rng.sample(pool, 1)
            resto = [e for e in pool2 if e not in escolhidos]
            escolhidos += rng.sample(resto, min(qtd - 1, len(resto)))
            cats = [T["area"]] + ([cat2] if cat2 and cat2 != T["area"] else [])
            ntags = min(rng.choices([0, 1, 2, 3, 4, 5], weights=[10, 13, 27, 24, 17, 9])[0], len(T["tags_res"]))
            tags = rng.sample(T["tags_res"], ntags)
            criado = INICIO + timedelta(seconds=rng.randrange(duracao))
            if rng.random() < 0.55:
                atualizado = criado
            else:
                atualizado = min(FIM, criado + timedelta(seconds=rng.randrange(1, 300 * 86400)))
            status = rng.choices(["publicado", "rascunho", "arquivado"], weights=[71, 16, 13])[0]
            artigos.append({
                "titulo": titulo, "slug": slugify(titulo, 200), "resumo": resumo, "conteudo": conteudo,
                "status": status, "criado_em": criado.isoformat(), "atualizado_em": atualizado.isoformat(),
                "autores": sorted(escolhidos, key=str.lower), "categorias": sorted(cats), "tags": sorted(tags),
                "_topico": T["k"], "_formato": nome_fmt,
            })
    artigos.sort(key=lambda a: (a["criado_em"], a["slug"]))
    return artigos, novas_tags, areas


def ler_base():
    def j(nome):
        return json.loads((DADOS / nome).read_text(encoding="utf-8"))
    base = [json.loads(l) for l in (DADOS / "artigos.jsonl").read_text(encoding="utf-8").splitlines() if l.strip()]
    return base, j("autores.json"), j("categorias.json"), j("tags.json")


def gravar(destino, artigos, novas_tags):
    destino.mkdir(parents=True, exist_ok=True)
    with open(destino / "artigos_expansao.jsonl", "w", encoding="utf-8", newline="\n") as f:
        for a in artigos:
            f.write(json.dumps({k: v for k, v in a.items() if not k.startswith("_")}, ensure_ascii=False) + "\n")
    (destino / "tags_expansao.json").write_text(
        json.dumps([{"nome": t} for t in novas_tags], ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--destino", type=Path, default=DADOS, help="diretório de saída (padrão: seed/data)")
    args = p.parse_args()

    topicos, erros = ler_topicos()
    if erros:
        print(f"Banco de tópicos com {len(erros)} problema(s):")
        for e in erros[:40]:
            print("  -", e)
        return 1
    base, autores, categorias, tags_base = ler_base()
    artigos, novas_tags, areas = gerar(topicos, base, autores, categorias, tags_base)
    if len(artigos) != TOTAL_ESPERADO:
        print(f"ERRO: foram gerados {len(artigos)} artigos; o esperado é {TOTAL_ESPERADO} "
              f"({len(topicos)} tópicos x {len(FORMATOS)} formatos).")
        return 1
    gravar(args.destino, artigos, novas_tags)
    h = hashlib.sha256((args.destino / "artigos_expansao.jsonl").read_bytes()).hexdigest()
    print(f"{len(topicos)} tópicos x {len(FORMATOS)} formatos = {len(artigos)} artigos; "
          f"{len(novas_tags)} tags novas. Gravado em {args.destino}.")
    print(f"sha256(artigos_expansao.jsonl) = {h}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
