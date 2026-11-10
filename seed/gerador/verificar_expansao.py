#!/usr/bin/env python3
"""Verificação da expansão (somente leitura de arquivos; não acessa bancos).

Confere os arquivos gerados contra a base consolidada e o schema:
  * quantidades e limites de tamanho do schema;
  * unicidade de títulos e slugs (sem diferenciar maiúsculas), inclusive contra a base;
  * vínculos obrigatórios (>= 1 autor e >= 1 categoria) e referências existentes;
  * tags novas que não duplicam tags existentes por forma normalizada ou semelhança;
  * distribuição de status, autores, categorias e tags por artigo;
  * diversidade de texto: resumos únicos e reaproveitamento de frases.

Uso:  .venv/bin/python seed/gerador/verificar_expansao.py [--dados DIR]
"""
import argparse
import difflib
import json
import re
import sys
from collections import Counter, defaultdict
from datetime import datetime
from pathlib import Path

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI))
from gerar_expansao import chave_tag  # noqa: E402

BASE = AQUI.parent / "data"
LIM = {"titulo": 200, "slug": 220}


def jl(p):
    return [json.loads(l) for l in p.read_text(encoding="utf-8").splitlines() if l.strip()]


def frases(texto):
    texto = re.sub(r"^#+ .*$", " ", texto, flags=re.M)
    texto = re.sub(r"^\s*(?:[-*]|\d+\.|- \[ \])\s*", " ", texto, flags=re.M)
    return [f.strip().lower() for f in re.split(r"(?<=[.!?])\s+|\n+", texto) if len(f.strip()) >= 40]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dados", type=Path, default=BASE, help="pasta com os arquivos da expansão")
    a = ap.parse_args()

    base = jl(BASE / "artigos.jsonl")
    autores = json.loads((BASE / "autores.json").read_text(encoding="utf-8"))
    categorias = json.loads((BASE / "categorias.json").read_text(encoding="utf-8"))
    tags_base = json.loads((BASE / "tags.json").read_text(encoding="utf-8"))
    exp = jl(a.dados / "artigos_expansao.jsonl")
    tags_exp = json.loads((a.dados / "tags_expansao.json").read_text(encoding="utf-8"))

    erros, avisos = [], []
    emails = {x["email"].lower() for x in autores}
    cats = {x["nome"].lower() for x in categorias}
    nomes_tb = {x["nome"].lower() for x in tags_base}
    nomes_te = {x["nome"].lower() for x in tags_exp}
    todas_tags = nomes_tb | nomes_te

    # tags novas: duplicidade com a base
    if nomes_tb & nomes_te:
        erros.append(f"tags novas já existentes na base: {sorted(nomes_tb & nomes_te)}")
    chaves_base = {chave_tag(t): t for t in nomes_tb}
    for t in sorted(nomes_te):
        if chave_tag(t) in chaves_base:
            erros.append(f"tag nova '{t}' equivale a '{chaves_base[chave_tag(t)]}' da base")
        if len(t) > 50:
            erros.append(f"tag nova '{t}' com mais de 50 caracteres")
    parecidas = []
    lista_base = sorted(chaves_base)
    for t in sorted(nomes_te):
        k = chave_tag(t)
        m = difflib.get_close_matches(k, lista_base, n=1, cutoff=0.88)
        if m:
            parecidas.append((t, chaves_base[m[0]]))
    usadas_exp = Counter(t.lower() for x in exp for t in x["tags"])
    nao_usadas = sorted(nomes_te - set(usadas_exp))
    if nao_usadas:
        erros.append(f"tags novas não usadas por nenhum artigo: {nao_usadas[:10]}")

    # artigos
    titulos_b = {x["titulo"].strip().lower() for x in base}
    slugs_b = {x["slug"].strip().lower() for x in base}
    vt, vs = Counter(), Counter()
    for i, x in enumerate(exp, 1):
        r = f"expansao[{i}] ({x.get('slug')})"
        for c, lim in LIM.items():
            if not x.get(c) or len(x[c]) > lim:
                erros.append(f"{r}: {c} vazio ou acima de {lim}")
        for c in ("resumo", "conteudo"):
            if not (x.get(c) or "").strip():
                erros.append(f"{r}: {c} vazio")
        if x["status"] not in ("rascunho", "publicado", "arquivado"):
            erros.append(f"{r}: status inválido")
        c1, c2 = datetime.fromisoformat(x["criado_em"]), datetime.fromisoformat(x["atualizado_em"])
        if c1.tzinfo is None or c2 < c1:
            erros.append(f"{r}: datas inválidas")
        if not x["autores"] or not x["categorias"]:
            erros.append(f"{r}: sem autor ou sem categoria")
        for e in x["autores"]:
            if e.lower() not in emails:
                erros.append(f"{r}: autor inexistente {e}")
        for c in x["categorias"]:
            if c.lower() not in cats:
                erros.append(f"{r}: categoria inexistente {c}")
        for t in x["tags"]:
            if t.lower() not in todas_tags:
                erros.append(f"{r}: tag inexistente {t}")
        for campo in ("autores", "categorias", "tags"):
            if len({v.lower() for v in x[campo]}) != len(x[campo]):
                erros.append(f"{r}: {campo} repetidos")
        vt[x["titulo"].strip().lower()] += 1
        vs[x["slug"].strip().lower()] += 1
    for t, q in vt.items():
        if q > 1:
            erros.append(f"título repetido na expansão: {t}")
        if t in titulos_b:
            erros.append(f"título já existente na base: {t}")
    for s, q in vs.items():
        if q > 1:
            erros.append(f"slug repetido na expansão: {s}")
        if s in slugs_b:
            erros.append(f"slug já existente na base: {s}")

    # diversidade
    resumos = Counter(x["resumo"] for x in exp)
    conteudos = Counter(x["conteudo"] for x in exp)
    ocorr = Counter()
    por_art = []
    for x in exp:
        fs = set(frases(x["conteudo"]))
        por_art.append(fs)
        ocorr.update(fs)
    total_frases = sum(len(f) for f in por_art)
    exclusivas = sum(1 for f in por_art for s in f if ocorr[s] == 1)
    media_reuso = sum(ocorr[s] for f in por_art for s in f) / max(total_frases, 1)
    prop_unica = [sum(1 for s in f if ocorr[s] == 1) / len(f) for f in por_art if f]
    # semelhança máxima entre pares de artigos (frases em comum / menor conjunto)
    indice = defaultdict(list)
    for i, f in enumerate(por_art):
        for s in f:
            indice[s].append(i)
    comuns = Counter()
    for s, ids in indice.items():
        if 1 < len(ids) <= 60:
            for p in range(len(ids)):
                for q in range(p + 1, len(ids)):
                    comuns[(ids[p], ids[q])] += 1
    sim = sorted(((n / max(1, min(len(por_art[i]), len(por_art[j]))), i, j) for (i, j), n in comuns.items()), reverse=True)

    def dist(chave):
        return dict(sorted(Counter(len(x[chave]) for x in exp).items()))

    print("== Verificação da expansão ==")
    print(f"Artigos: {len(exp)} | tags novas: {len(tags_exp)} | base: {len(base)} artigos, {len(tags_base)} tags")
    print(f"Status: {dict(Counter(x['status'] for x in exp))}")
    print(f"Autores por artigo: {dist('autores')} | categorias: {dist('categorias')} | tags: {dist('tags')}")
    print(f"Autores usados: {len({e for x in exp for e in x['autores']})} de {len(autores)}")
    print(f"Categorias: {dict(Counter(c for x in exp for c in x['categorias']).most_common())}")
    print(f"Tags usadas na expansão: {len(usadas_exp)} (existentes reaproveitadas: {len(set(usadas_exp) & nomes_tb)}, novas: {len(set(usadas_exp) & nomes_te)})")
    print(f"Datas: {min(x['criado_em'] for x in exp)} a {max(x['criado_em'] for x in exp)}")
    print(f"Títulos únicos: {len(vt)} | resumos únicos: {len(resumos)} | conteúdos únicos: {len(conteudos)}")
    print(f"Tamanho do conteúdo (caracteres): mín {min(len(x['conteudo']) for x in exp)}, "
          f"mediana {sorted(len(x['conteudo']) for x in exp)[len(exp) // 2]}, máx {max(len(x['conteudo']) for x in exp)}")
    print(f"Frases (>= 40 caracteres): {total_frases}; exclusivas de um único artigo: {exclusivas} "
          f"({100 * exclusivas / max(total_frases, 1):.1f}%); cada frase aparece em média em {media_reuso:.1f} artigos")
    print(f"Proporção média de frases exclusivas por artigo: {100 * sum(prop_unica) / len(prop_unica):.1f}%")
    print("Pares de artigos mais parecidos (frases em comum / frases do menor):")
    for v, i, j in sim[:5]:
        print(f"  {100 * v:.0f}%  {exp[i]['titulo']}  <->  {exp[j]['titulo']}")
    acima = sum(1 for v, _, _ in sim if v >= 0.5)
    print(f"Pares com 50% ou mais de frases em comum: {acima}")
    if parecidas:
        print(f"Tags novas parecidas com tags da base (revisar): {parecidas}")
    if avisos:
        print("Avisos:", *avisos, sep="\n  - ")
    if erros:
        print(f"\nERROS ({len(erros)}):")
        for e in erros[:40]:
            print("  -", e)
        return 1
    print("\nNenhum erro de integridade encontrado.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
