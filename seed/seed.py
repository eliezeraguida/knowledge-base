#!/usr/bin/env python3
"""Seeder do Knowledge Base.

Importa INTEGRALMENTE a massa versionada em seed/data/ para o PostgreSQL, verifica/cria a
coleção do Typesense e sincroniza os documentos. Não gera dados e não pede quantidades.

Arquivos lidos (5.000 artigos no total):
  * base consolidada: artigos.jsonl (1.000), autores.json, categorias.json, tags.json;
  * expansão:         artigos_expansao.jsonl (4.000), tags_expansao.json
    (gerados por seed/gerador/gerar_expansao.py; reutilizam os autores e categorias da base).

Uso (ponto único de execução):  npm run seed

Garantias:
  * valida todos os dados ANTES de tocar no banco;
  * grava tudo em UMA transação (as regras do schema "artigo com autor e categoria"
    são conferidas no COMMIT; se falharem, nada é gravado);
  * é idempotente: registros já existentes (e-mail, nome, slug, sem diferenciar
    maiúsculas) são ignorados e nunca atualizados;
  * não altera o schema nem cria tabelas.

Códigos de saída: 0 = sucesso | 1 = erro de validação/banco | 2 = banco OK, falha no Typesense.
"""
import json
import os
import shutil
import subprocess
import sys
import urllib.error
import urllib.request
from datetime import datetime
from pathlib import Path

try:
    import psycopg
except ImportError:  # pragma: no cover
    sys.exit("psycopg não encontrado. Execute a carga com 'npm run seed' (instala as dependências).")

RAIZ = Path(__file__).resolve().parent.parent
DADOS = Path(__file__).resolve().parent / "data"

# Limites do schema (database/schema/01_schema.sql)
LIMITES = {"autor.nome": 150, "autor.email": 254, "categoria.nome": 100, "tag.nome": 50,
           "artigo.titulo": 200, "artigo.slug": 220}
STATUS_VALIDOS = {"rascunho", "publicado", "arquivado"}

# Schema da coleção do Typesense (idêntico ao da coleção já em uso)
SCHEMA_COLECAO = {
    "fields": [
        {"name": "titulo", "type": "string"},
        {"name": "resumo", "type": "string"},
        {"name": "conteudo", "type": "string"},
        {"name": "autores", "type": "string[]", "facet": True},
        {"name": "categorias", "type": "string[]", "facet": True},
        {"name": "tags", "type": "string[]", "facet": True},
        {"name": "status", "type": "string", "facet": True},
        {"name": "criado_em", "type": "int64"},
    ],
    "default_sorting_field": "criado_em",
}


# ----------------------------------------------------------------- configuração
VARIAVEIS = {"POSTGRES_USER", "POSTGRES_PASSWORD", "POSTGRES_DB", "DB_HOST", "DB_PORT",
             "TYPESENSE_API_KEY", "TYPESENSE_HOST", "TYPESENSE_PORT", "TYPESENSE_COLLECTION"}


def carregar_config():
    cfg = {}
    arq = RAIZ / ".env"
    if arq.exists():
        for linha in arq.read_text(encoding="utf-8").splitlines():
            linha = linha.strip()
            if linha and not linha.startswith("#") and "=" in linha:
                k, v = linha.split("=", 1)
                cfg[k.strip()] = v.strip().strip('"').strip("'")
    for k in set(cfg) | VARIAVEIS:
        if k in os.environ:  # variáveis do ambiente têm prioridade sobre o .env
            cfg[k] = os.environ[k]
    return cfg


def conectar(cfg):
    return psycopg.connect(host=cfg.get("DB_HOST", "localhost"), port=cfg.get("DB_PORT", "5432"),
                           dbname=cfg["POSTGRES_DB"], user=cfg["POSTGRES_USER"],
                           password=cfg["POSTGRES_PASSWORD"], connect_timeout=10)


# ----------------------------------------------------------------- carga e validação
def ler_json(nome):
    arq = DADOS / nome
    if not arq.exists():
        raise SystemExit(f"Arquivo de dados ausente: {arq}")
    return json.loads(arq.read_text(encoding="utf-8"))


def ler_jsonl(nome):
    arq = DADOS / nome
    if not arq.exists():
        raise SystemExit(f"Arquivo de dados ausente: {arq}")
    linhas = []
    for i, linha in enumerate(arq.read_text(encoding="utf-8").splitlines(), 1):
        if linha.strip():
            try:
                linhas.append(json.loads(linha))
            except json.JSONDecodeError as e:
                raise SystemExit(f"{nome}, linha {i}: JSON inválido ({e})")
    return linhas


def texto_ok(v, rotulo, limite, erros, obrigatorio=True):
    if v is None:
        if obrigatorio:
            erros.append(f"{rotulo}: obrigatório")
        return
    if not isinstance(v, str):
        erros.append(f"{rotulo}: deve ser texto")
    elif obrigatorio and not v.strip():
        erros.append(f"{rotulo}: vazio")
    elif limite and len(v) > limite:
        erros.append(f"{rotulo}: {len(v)} caracteres (máximo {limite})")
    elif "\x00" in v:
        erros.append(f"{rotulo}: contém caractere nulo")


def validar(autores, categorias, tags, artigos):
    erros = []
    chaves = {"autores": {}, "categorias": {}, "tags": {}}

    for i, a in enumerate(autores, 1):
        texto_ok(a.get("nome"), f"autores[{i}].nome", LIMITES["autor.nome"], erros)
        texto_ok(a.get("email"), f"autores[{i}].email", LIMITES["autor.email"], erros)
        texto_ok(a.get("biografia"), f"autores[{i}].biografia", None, erros, obrigatorio=False)
        k = (a.get("email") or "").strip().lower()
        if k in chaves["autores"]:
            erros.append(f"autores: e-mail duplicado '{a.get('email')}'")
        chaves["autores"][k] = True
    for i, c in enumerate(categorias, 1):
        texto_ok(c.get("nome"), f"categorias[{i}].nome", LIMITES["categoria.nome"], erros)
        texto_ok(c.get("descricao"), f"categorias[{i}].descricao", None, erros, obrigatorio=False)
        k = (c.get("nome") or "").strip().lower()
        if k in chaves["categorias"]:
            erros.append(f"categorias: nome duplicado '{c.get('nome')}'")
        chaves["categorias"][k] = True
    for i, t in enumerate(tags, 1):
        texto_ok(t.get("nome"), f"tags[{i}].nome", LIMITES["tag.nome"], erros)
        k = (t.get("nome") or "").strip().lower()
        if k in chaves["tags"]:
            erros.append(f"tags: nome duplicado '{t.get('nome')}'")
        chaves["tags"][k] = True

    slugs = set()
    for i, a in enumerate(artigos, 1):
        r = f"artigos[{i}]"
        texto_ok(a.get("titulo"), f"{r}.titulo", LIMITES["artigo.titulo"], erros)
        texto_ok(a.get("slug"), f"{r}.slug", LIMITES["artigo.slug"], erros)
        texto_ok(a.get("resumo"), f"{r}.resumo", None, erros)
        texto_ok(a.get("conteudo"), f"{r}.conteudo", None, erros)
        if a.get("status") not in STATUS_VALIDOS:
            erros.append(f"{r}.status inválido: {a.get('status')!r}")
        datas = {}
        for campo in ("criado_em", "atualizado_em"):
            try:
                datas[campo] = datetime.fromisoformat(a[campo])
                if datas[campo].tzinfo is None:
                    erros.append(f"{r}.{campo}: sem fuso horário")
            except (KeyError, TypeError, ValueError):
                erros.append(f"{r}.{campo}: data inválida")
        if len(datas) == 2 and datas["atualizado_em"] < datas["criado_em"]:
            erros.append(f"{r}: atualizado_em anterior a criado_em")
        k = (a.get("slug") or "").strip().lower()
        if k in slugs:
            erros.append(f"artigos: slug duplicado '{a.get('slug')}'")
        slugs.add(k)
        for campo, tipo, obrig in (("autores", "autores", True), ("categorias", "categorias", True), ("tags", "tags", False)):
            lista = a.get(campo)
            if not isinstance(lista, list):
                erros.append(f"{r}.{campo}: deve ser lista")
                continue
            if obrig and not lista:
                erros.append(f"{r} ({a.get('slug')}): precisa de pelo menos 1 em '{campo}'")
            vistos = set()
            for ref in lista:
                kr = str(ref).strip().lower()
                if kr not in chaves[tipo]:
                    erros.append(f"{r} ({a.get('slug')}): {campo} referencia '{ref}' inexistente")
                if kr in vistos:
                    erros.append(f"{r} ({a.get('slug')}): {campo} repete '{ref}'")
                vistos.add(kr)
    return erros


# ----------------------------------------------------------------- importação
def importar(con, autores, categorias, tags, artigos):
    rel = {}

    def contar(nome, inseridos, ignorados):
        rel[nome] = (inseridos, ignorados)

    with con.transaction():
        cur = con.cursor()

        def mapa(sql):
            cur.execute(sql)
            return {k: i for k, i in cur.fetchall()}

        # 1) autores, 2) categorias, 3) tags: chave natural em minúsculas
        ids_aut = mapa("SELECT lower(email), id FROM autores")
        ins = ign = 0
        for a in autores:
            k = a["email"].strip().lower()
            if k in ids_aut:
                ign += 1
                continue
            cur.execute("INSERT INTO autores (nome, email, biografia) VALUES (%s, %s, %s) RETURNING id",
                        (a["nome"], a["email"], a["biografia"]))
            ids_aut[k] = cur.fetchone()[0]
            ins += 1
        contar("autores", ins, ign)

        ids_cat = mapa("SELECT lower(nome), id FROM categorias")
        ins = ign = 0
        for c in categorias:
            k = c["nome"].strip().lower()
            if k in ids_cat:
                ign += 1
                continue
            cur.execute("INSERT INTO categorias (nome, descricao) VALUES (%s, %s) RETURNING id",
                        (c["nome"], c["descricao"]))
            ids_cat[k] = cur.fetchone()[0]
            ins += 1
        contar("categorias", ins, ign)

        ids_tag = mapa("SELECT lower(nome), id FROM tags")
        ins = ign = 0
        for t in tags:
            k = t["nome"].strip().lower()
            if k in ids_tag:
                ign += 1
                continue
            cur.execute("INSERT INTO tags (nome) VALUES (%s) RETURNING id", (t["nome"],))
            ids_tag[k] = cur.fetchone()[0]
            ins += 1
        contar("tags", ins, ign)

        # 4) artigos (somente os novos) e 5) vínculos
        cur.execute("SELECT lower(slug) FROM artigos")
        existentes = {r[0] for r in cur.fetchall()}
        ins = ign = 0
        v_aut, v_cat, v_tag = [], [], []
        ign_vinc = 0
        for a in artigos:
            if a["slug"].strip().lower() in existentes:
                ign += 1
                ign_vinc += len(a["autores"]) + len(a["categorias"]) + len(a["tags"])
                continue
            cur.execute(
                "INSERT INTO artigos (titulo, slug, resumo, conteudo, status, criado_em, atualizado_em) "
                "VALUES (%s, %s, %s, %s, %s, %s, %s) RETURNING id",
                (a["titulo"], a["slug"], a["resumo"], a["conteudo"], a["status"],
                 datetime.fromisoformat(a["criado_em"]), datetime.fromisoformat(a["atualizado_em"])))
            aid = cur.fetchone()[0]
            ins += 1
            v_aut += [(aid, ids_aut[e.strip().lower()]) for e in a["autores"]]
            v_cat += [(aid, ids_cat[c.strip().lower()]) for c in a["categorias"]]
            v_tag += [(aid, ids_tag[t.strip().lower()]) for t in a["tags"]]
        contar("artigos", ins, ign)

        for nome, tabela, coluna, linhas in (
                ("artigo_autores", "artigo_autores", "autor_id", v_aut),
                ("artigo_categorias", "artigo_categorias", "categoria_id", v_cat),
                ("artigo_tags", "artigo_tags", "tag_id", v_tag)):
            if linhas:
                cur.executemany(
                    f"INSERT INTO {tabela} (artigo_id, {coluna}) VALUES (%s, %s) ON CONFLICT DO NOTHING", linhas)
            contar(nome, len(linhas), 0)
        rel["_vinculos_ignorados"] = ign_vinc
    # o COMMIT acontece ao sair do bloco acima; os gatilhos adiados do schema rodam nesse momento
    return rel


def verificar(con, artigos):
    cur = con.cursor()
    cur.execute("SELECT count(*) FROM artigos WHERE lower(slug) = ANY(%s)", ([a["slug"].lower() for a in artigos],))
    presentes = cur.fetchone()[0]
    cur.execute("""SELECT count(*) FROM artigos a WHERE lower(a.slug) = ANY(%s) AND
                   (NOT EXISTS (SELECT 1 FROM artigo_autores x WHERE x.artigo_id = a.id)
                    OR NOT EXISTS (SELECT 1 FROM artigo_categorias x WHERE x.artigo_id = a.id))""",
                ([a["slug"].lower() for a in artigos],))
    sem_vinculo = cur.fetchone()[0]
    cur.execute("SELECT count(*) FROM artigos")
    total = cur.fetchone()[0]
    return presentes, sem_vinculo, total


# ----------------------------------------------------------------- Typesense
class Typesense:
    def __init__(self, cfg):
        self.base = f"http://{cfg.get('TYPESENSE_HOST', 'localhost')}:{cfg.get('TYPESENSE_PORT', '8108')}"
        self.chave = cfg.get("TYPESENSE_API_KEY", "")
        self.colecao = cfg.get("TYPESENSE_COLLECTION", "artigos")

    def req(self, metodo, caminho, corpo=None):
        dados = json.dumps(corpo).encode() if corpo is not None else None
        r = urllib.request.Request(self.base + caminho, data=dados, method=metodo,
                                   headers={"X-TYPESENSE-API-KEY": self.chave, "Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(r, timeout=15) as resp:
                return resp.status, json.loads(resp.read().decode() or "null")
        except urllib.error.HTTPError as e:
            try:
                return e.code, json.loads(e.read().decode())
            except Exception:
                return e.code, None

    def garantir_colecao(self):
        status, corpo = self.req("GET", "/health")
        if status != 200 or not (corpo or {}).get("ok"):
            raise RuntimeError(f"Typesense indisponível em {self.base} (HTTP {status}).")
        status, corpo = self.req("GET", f"/collections/{self.colecao}")
        if status == 200:
            return "já existia"
        if status != 404:
            raise RuntimeError(f"Erro ao consultar a coleção '{self.colecao}': HTTP {status} {corpo}")
        status, corpo = self.req("POST", "/collections", {"name": self.colecao, **SCHEMA_COLECAO})
        if status not in (200, 201):
            raise RuntimeError(f"Falha ao criar a coleção '{self.colecao}': HTTP {status} {corpo}")
        return "criada"

    def total_documentos(self):
        status, corpo = self.req("GET", f"/collections/{self.colecao}")
        return corpo["num_documents"] if status == 200 else None


def sincronizar_typesense(cfg):
    ts = Typesense(cfg)
    if not ts.chave:
        raise RuntimeError("TYPESENSE_API_KEY não definida no .env.")
    situacao = ts.garantir_colecao()
    print(f"  Coleção '{ts.colecao}': {situacao}.")
    # KB_NODE é definido por seed/executar.js com o Node.js que iniciou "npm run seed";
    # sem ele (execução direta do seed.py), usa o "node" encontrado no PATH.
    node = os.environ.get("KB_NODE") or shutil.which("node")
    if not node:
        raise RuntimeError("Node.js não encontrado (necessário para o sincronizador existente).")
    env = {**os.environ, **{k: v for k, v in cfg.items() if v is not None}}
    proc = subprocess.run([node, "src/services/sincronizarTypesense.js"], cwd=RAIZ, env=env,
                          capture_output=True, text=True, encoding="utf-8")
    saida = (proc.stdout or "") + (proc.stderr or "")
    for linha in saida.strip().splitlines():
        print("  | " + linha)
    if proc.returncode != 0:
        raise RuntimeError("O sincronizador terminou com erro.")
    return ts.total_documentos()


# ----------------------------------------------------------------- programa principal
def main():
    cfg = carregar_config()
    faltando = [k for k in ("POSTGRES_USER", "POSTGRES_PASSWORD", "POSTGRES_DB") if not cfg.get(k)]
    if faltando:
        print(f"ERRO: variáveis ausentes no .env: {', '.join(faltando)} (veja .env.example).")
        return 1

    print("== Knowledge Base - Seeder ==")
    autores = ler_json("autores.json")
    categorias = ler_json("categorias.json")
    tags_base, tags_exp = ler_json("tags.json"), ler_json("tags_expansao.json")
    artigos_base, artigos_exp = ler_jsonl("artigos.jsonl"), ler_jsonl("artigos_expansao.jsonl")
    tags = tags_base + tags_exp
    artigos = artigos_base + artigos_exp
    print(f"Massa lida de seed/data: {len(artigos)} artigos ({len(artigos_base)} da base consolidada + "
          f"{len(artigos_exp)} da expansão), {len(autores)} autores, {len(categorias)} categorias, "
          f"{len(tags)} tags ({len(tags_base)} + {len(tags_exp)}).")

    erros = validar(autores, categorias, tags, artigos)
    if erros:
        print(f"\nVALIDAÇÃO FALHOU ({len(erros)} erro(s)). Nada foi gravado.")
        for e in erros[:30]:
            print("  -", e)
        if len(erros) > 30:
            print(f"  ... e mais {len(erros) - 30}.")
        return 1
    print("Validação: OK (nenhum erro).")

    try:
        con = conectar(cfg)
    except psycopg.Error as e:
        print(f"\nERRO: não foi possível conectar ao PostgreSQL ({str(e).strip()}).")
        print("Verifique se os contêineres estão ativos ('docker compose up -d') e o .env.")
        return 1

    try:
        rel = importar(con, autores, categorias, tags, artigos)
    except psycopg.Error as e:
        print(f"\nERRO NO BANCO: {str(e).strip()}\nTransação desfeita: nada foi gravado.")
        con.close()
        return 1

    print("\nImportação concluída (transação única confirmada):")
    print(f"  {'tabela':<20}{'inseridos':>10}{'ignorados':>11}")
    for t in ("autores", "categorias", "tags", "artigos", "artigo_autores", "artigo_categorias", "artigo_tags"):
        i, g = rel[t]
        print(f"  {t:<20}{i:>10}{g:>11}")
    if rel["_vinculos_ignorados"]:
        print(f"  (vínculos de artigos já existentes não foram reprocessados: {rel['_vinculos_ignorados']})")

    presentes, sem_vinculo, total = verificar(con, artigos)
    con.close()
    print(f"\nVerificação: {presentes}/{len(artigos)} artigos da massa presentes no banco; "
          f"{sem_vinculo} sem autor/categoria; total de artigos no banco: {total}.")
    if presentes != len(artigos) or sem_vinculo:
        print("ERRO: verificação pós-importação falhou.")
        return 1

    print("\nTypesense:")
    try:
        docs = sincronizar_typesense(cfg)
    except (RuntimeError, urllib.error.URLError, OSError) as e:
        print(f"  ERRO: {e}\n  O PostgreSQL foi importado com sucesso; rode 'npm run seed' novamente quando o Typesense estiver disponível.")
        return 2
    print(f"  Documentos na coleção: {docs} (artigos no PostgreSQL: {total}).")
    if docs != total:
        print("  AVISO: a contagem do Typesense difere da do PostgreSQL.")
        return 2
    print("\nSeeder finalizado com sucesso.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
