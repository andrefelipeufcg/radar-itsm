#!/usr/bin/env python3
"""Publica uma edição do Radar ITSM. Só usa a biblioteca padrão do Python.

  python3 scripts/publicar.py nova.json   valida, acrescenta a edição e gera o feed
  python3 scripts/publicar.py --verificar confere os arquivos atuais, sem gravar

nova.json: {"note": "...", "status": "...",
            "items": [ {id, themes, title, summary, impact, actions, url, source, priority, kind} ],
            "atualizar": [ {"id": "id-existente", ...campos a corrigir} ],      (opcional)
            "versions": [ {version, status, detail, url} ]}                    (opcional: lista completa)
A data e a hora de publicação são preenchidas aqui. Nenhum item antigo é apagado.
"""
import json, re, sys
from datetime import datetime, timedelta, timezone
from email.utils import format_datetime
from pathlib import Path
from xml.sax.saxutils import escape

RAIZ = Path(__file__).resolve().parent.parent
DADOS, FEED = RAIZ / "data/edition.json", RAIZ / "feed.xml"
SITE = "https://andrefelipeufcg.github.io/radar-itsm/"
BRT = timezone(timedelta(hours=-3))
TEMAS = {"GLPI 11", "Google", "gov.br", "Segurança", "Plugins", "ITSM", "ITIL"}
TIPOS = {"Novidade", "Alerta", "Guia", "Histórico"}
PRIORIDADES = {"Crítico", "Atenção", "Planejar", "Referência"}
TEXTOS = ("id", "title", "summary", "impact", "url", "source", "priority", "kind")
CAMPOS = {*TEXTOS, "themes", "actions", "date", "publishedAt"}
DIAS_FEED = 7


def erros_item(i):
    e, n = [], i.get("id", "?")
    for c in TEXTOS:
        if not isinstance(i.get(c), str) or not i[c].strip():
            e.append(f"{n}: campo '{c}' vazio ou ausente")
    if e:
        return e
    if set(i) - CAMPOS: e.append(f"{n}: campos desconhecidos {sorted(set(i) - CAMPOS)}")
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]*", n): e.append(f"{n}: id deve ter só minúsculas, números e hífens")
    for c in ("themes", "actions"):
        if not isinstance(i.get(c), list) or not i[c] or not all(isinstance(x, str) and x.strip() for x in i[c]):
            e.append(f"{n}: '{c}' precisa ser uma lista de textos")
            return e
    if set(i["themes"]) - TEMAS: e.append(f"{n}: tema inválido {sorted(set(i['themes']) - TEMAS)}")
    if i["kind"] not in TIPOS: e.append(f"{n}: kind inválido")
    if i["priority"] not in PRIORIDADES: e.append(f"{n}: priority inválida")
    if not re.match(r"https://[^\s]+$", i["url"]): e.append(f"{n}: url precisa começar com https://")
    if not re.fullmatch(r"\d{4}-\d\d-\d\d", i.get("date", "")): e.append(f"{n}: date inválida")
    return e


def erros_edicao(d):
    e = [x for i in d["items"] for x in erros_item(i)]
    ids = [i.get("id") for i in d["items"]]
    e += [f"id repetido: {x}" for x in sorted({x for x in ids if ids.count(x) > 1})]
    for v in d["versions"]:
        if set(v) != {"version", "status", "detail", "url"} or not all(isinstance(x, str) and x for x in v.values()) or not v["url"].startswith("https://"):
            e.append(f"versão inválida: {v}")
    return e


def gerar_feed(d):
    ref = datetime.fromisoformat(d["checkedAt"].replace("Z", "+00:00"))
    itens = []
    for i in d["items"]:
        if "publishedAt" not in i or i["kind"] not in ("Novidade", "Alerta"):
            continue  # itens herdados do site antigo e guias não vão para o e-mail
        pub = datetime.fromisoformat(i["publishedAt"].replace("Z", "+00:00"))
        if ref - pub > timedelta(days=DIAS_FEED):
            continue
        desc = f"{i['summary']}\n\nImpacto: {i['impact']}\n\nChecklist: {'; '.join(i['actions'])}\n\nFonte oficial: {i['url']}"
        itens.append(f"<item><title>{escape(i['title'])}</title><link>{SITE}?item={i['id']}</link>"
                     f"<guid isPermaLink=\"false\">radar-itsm:{i['id']}</guid><pubDate>{format_datetime(pub, usegmt=True)}</pubDate>"
                     f"<description>{escape(desc)}</description></item>")
    return ('<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>Radar ITSM — novidades</title>'
            f"<link>{SITE}</link><description>Novidades e alertas de GLPI e gestão de serviços de TI, com fontes oficiais.</description>"
            f"<language>pt-BR</language>\n" + "\n".join(itens) + "\n</channel></rss>\n"), len(itens)


def parar(erros):
    if erros:
        sys.exit("NADA FOI GRAVADO:\n- " + "\n- ".join(erros))


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    d = json.loads(DADOS.read_text("utf-8"))
    if sys.argv[1] == "--verificar":
        parar(erros_edicao(d))
        if FEED.read_text("utf-8") != gerar_feed(d)[0]:
            sys.exit("feed.xml não corresponde a data/edition.json")
        print(f"OK: {len(d['items'])} itens, {gerar_feed(d)[1]} no feed, verificado em {d['checkedAt']}")
        return
    nova = json.loads(Path(sys.argv[1]).read_text("utf-8"))
    agora = datetime.now(timezone.utc).replace(microsecond=0)
    hoje, iso = agora.astimezone(BRT).date(), agora.isoformat().replace("+00:00", "Z")
    novos, erros = nova.get("items", []), []
    for i in novos:
        i.update(date=hoje.isoformat(), publishedAt=iso)
    if len(novos) < 3: erros.append("a edição precisa de pelo menos 3 itens novos")
    if not any("ITIL" in i.get("themes", []) for i in novos): erros.append("falta um item com o tema ITIL")
    if not str(nova.get("note", "")).strip(): erros.append("falta a nota da edição (note)")
    antigos = {i["id"]: i for i in d["items"]}
    for a in nova.get("atualizar", []):
        if a.get("id") not in antigos:
            erros.append(f"atualizar: id inexistente {a.get('id')}")
        elif {"date", "publishedAt"} & set(a):
            erros.append(f"atualizar {a['id']}: não altere a data")
        else:
            antigos[a["id"]].update(a)
    d.update(checkedAt=iso, edition=(hoje - timedelta(days=hoje.weekday())).isoformat(),
             note=nova.get("note"), status=nova.get("status") or "Curadoria verificada",
             items=novos + d["items"], versions=nova.get("versions") or d["versions"])
    parar(erros + erros_edicao(d))
    feed, n = gerar_feed(d)
    DADOS.write_text(json.dumps(d, ensure_ascii=False, indent=1) + "\n", "utf-8")
    FEED.write_text(feed, "utf-8")
    print(f"Gravado: {len(novos)} itens novos, {len(d['items'])} no total, {n} no feed")


if __name__ == "__main__":
    main()
