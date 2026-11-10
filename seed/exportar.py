#!/usr/bin/env python3
"""Exporta a massa consolidada do banco `knowledge_base` para seed/data/.

Somente leitura no PostgreSQL: executa apenas SELECTs (em transação READ ONLY).
Gera arquivos determinísticos (mesma entrada => mesmos bytes), prontos para versionar:

  seed/data/autores.json     [{nome, email, biografia}]
  seed/data/categorias.json  [{nome, descricao}]
  seed/data/tags.json        [{nome}]
  seed/data/artigos.jsonl    um artigo por linha, com vínculos por chave natural
                             (e-mail do autor, nome da categoria, nome da tag)

Uso:  .venv/bin/python seed/exportar.py [--destino DIR]

ATENÇÃO: este script foi usado para extrair a BASE CONSOLIDADA ORIGINAL (1.000 artigos).
Ele exporta TUDO o que estiver no banco. Depois que a expansão de 4.000 artigos for importada,
executá-lo sobre seed/data misturaria base e expansão nos arquivos da base (e duplicaria os
artigos de artigos_expansao.jsonl). Não o utilize após a expansão sem uma decisão específica;
se precisar inspecionar o banco, use --destino com uma pasta fora de seed/data.
"""
import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from seed import DADOS, carregar_config, conectar  # noqa: E402


def exportar(con):
    cur = con.cursor()
    cur.execute("SELECT nome, email, biografia FROM autores ORDER BY lower(email)")
    autores = [{"nome": n, "email": e, "biografia": b} for n, e, b in cur.fetchall()]
    cur.execute("SELECT nome, descricao FROM categorias ORDER BY nome")
    categorias = [{"nome": n, "descricao": d} for n, d in cur.fetchall()]
    cur.execute("SELECT nome FROM tags ORDER BY nome")
    tags = [{"nome": n} for (n,) in cur.fetchall()]
    cur.execute("""
        SELECT a.titulo, a.slug, a.resumo, a.conteudo, a.status,
               to_char(a.criado_em AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS') || '+00:00',
               to_char(a.atualizado_em AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS') || '+00:00',
               COALESCE((SELECT array_agg(au.email ORDER BY au.email) FROM artigo_autores x
                         JOIN autores au ON au.id = x.autor_id WHERE x.artigo_id = a.id), '{}'),
               COALESCE((SELECT array_agg(c.nome ORDER BY c.nome) FROM artigo_categorias x
                         JOIN categorias c ON c.id = x.categoria_id WHERE x.artigo_id = a.id), '{}'),
               COALESCE((SELECT array_agg(t.nome ORDER BY t.nome) FROM artigo_tags x
                         JOIN tags t ON t.id = x.tag_id WHERE x.artigo_id = a.id), '{}')
        FROM artigos a ORDER BY a.criado_em, a.slug
    """)
    campos = ("titulo", "slug", "resumo", "conteudo", "status", "criado_em", "atualizado_em",
              "autores", "categorias", "tags")
    artigos = [dict(zip(campos, linha)) for linha in cur.fetchall()]
    return autores, categorias, tags, artigos


def gravar(destino, autores, categorias, tags, artigos):
    destino.mkdir(parents=True, exist_ok=True)
    for nome, dados in (("autores.json", autores), ("categorias.json", categorias), ("tags.json", tags)):
        (destino / nome).write_text(json.dumps(dados, ensure_ascii=False, indent=1) + "\n",
                                  encoding="utf-8", newline="\n")
    with open(destino / "artigos.jsonl", "w", encoding="utf-8", newline="\n") as f:
        for a in artigos:
            f.write(json.dumps(a, ensure_ascii=False) + "\n")


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--destino", type=Path, default=DADOS, help="diretório de saída (padrão: seed/data)")
    args = p.parse_args()

    cfg = carregar_config()
    con = conectar(cfg)
    con.read_only = True
    try:
        with con.transaction():
            autores, categorias, tags, artigos = exportar(con)
    finally:
        con.close()
    gravar(args.destino, autores, categorias, tags, artigos)
    print(f"Exportados para {args.destino}: {len(artigos)} artigos, {len(autores)} autores, "
          f"{len(categorias)} categorias, {len(tags)} tags.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
