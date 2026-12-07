"""Gera data/farm/<UF>.js com as farmácias participantes de cada município (nome, endereço e bairro).

Uso: python3 scripts/gerar_farmacias.py <planilha de farmácias participantes do site do Ministério (.xlsx)> [posições .json de geo_farmacias.py]
Cada item: [razão social, endereço, bairro, RA (só DF), latitude, longitude, precisão]; os três últimos só quando há posição.
Só entram campos públicos da lista do site. E-mail e telefone do cadastro não entram.
"""
import collections
import json
import os
import re
import sys
import unicodedata

import openpyxl

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def chave(txt):
    t = unicodedata.normalize("NFKD", str(txt or "")).encode("ascii", "ignore").decode().upper()
    return re.sub(r"[^A-Z0-9]", "", t)


def titulo(txt):
    t = re.sub(r"\s+", " ", str(txt or "")).strip()
    return t


# municípios do Painel: [ibge, nome, uf, ...]
base = open(os.path.join(RAIZ, "data", "base.js"), encoding="utf-8").read()
B = json.loads(base[base.index("{"):base.rindex("}") + 1])
mun = {(m[2], chave(m[1])): m[0] for m in B["municipios"]}
# grafias antigas ou diferentes usadas na lista do site
APELIDO = {("RN", "JANUARIOCICCO"): "JANUARIOCICCOBOASAUDE", ("RN", "AUGUSTOSEVERO"): "AUGUSTOSEVEROCAMPOGRANDE", ("CE", "ITAPAGE"): "ITAPAJE",
           ("BA", "SANTATEREZINHA"): "SANTATERESINHA", ("PE", "SAOCAITANO"): "SAOCAETANO", ("SP", "FLORINEA"): "FLORINIA",
           ("SP", "SAOLUISDOPARAITINGA"): "SAOLUIZDOPARAITINGA", ("TO", "TABOCAO"): "FORTALEZADOTABOCAO"}

# DF: a lista traz o bairro; aqui ele vira a Região Administrativa (RA)
RAS = list(B.get("df_ras", {}).keys()) + ["PARK WAY", "SIA", "FERCAL", "SOL NASCENTE/PÔR DO SOL", "ÁGUA QUENTE"]
RA_CHAVE = sorted(((chave(r), r) for r in RAS), key=lambda x: -len(x[0]))
RA_BAIRRO = {"ASANORTE": "PLANO PILOTO", "ASASUL": "PLANO PILOTO", "SETORNOROESTE": "PLANO PILOTO", "SETORMILITARURBANO": "PLANO PILOTO",
             "ZONACIVICOADMINISTRATIVA": "PLANO PILOTO", "VILAPLANALTO": "PLANO PILOTO", "SETORSUDOESTE": "SUDOESTE/OCTOGONAL",
             "SUDOESTE": "SUDOESTE/OCTOGONAL", "AREAOCTOGONAL": "SUDOESTE/OCTOGONAL", "SETORDEHABITACOESINDIVIDUAISSUL": "LAGO SUL",
             "SETORDEHABITACOESINDIVIDUAISNORTE": "LAGO NORTE", "VILAESTRUTURAL": "SCIA", "SETORRESIDENCIALLESTE": "PLANALTINA",
             "SETORTRADICIONAL": "PLANALTINA", "NBANDEIRANTE": "NÚCLEO BANDEIRANTE", "RIACHOFUNDO1": "RIACHO FUNDO", "RIACHOFUNDOI": "RIACHO FUNDO"}


def ra_df(bairro):
    b = chave(bairro)
    for prefixo, ra in (("ARAPOANGA", "ARAPOANGA"),):
        if b.startswith(prefixo):
            return ra
    if "ARNIQUEIRA" in b:
        return "ARNIQUEIRA"
    m = re.search(r"\(([^)]*)\)?$", str(bairro or ""))
    if m:
        dentro = chave(m.group(1))
        for k, ra in RA_CHAVE:
            if k.startswith(dentro) or dentro.startswith(k):
                return ra
    if b in RA_BAIRRO:
        return RA_BAIRRO[b]
    for k, ra in RA_CHAVE:
        if k and k in b:
            return ra
    return ""


GEO = json.load(open(sys.argv[2])) if len(sys.argv) > 2 else {}
# no DF, a posição só vale se cair dentro da RA deduzida do bairro (senão o CEP do cadastro está trocado)
_t = open(os.path.join(RAIZ, "data", "mun", "DF_RA_LL.js"), encoding="utf-8").read()
RA_LL = json.loads(_t[_t.index("{"):_t.rindex("}") + 1])


def dentro(pt, poligono):
    y, x = pt; c = False
    for i in range(len(poligono)):
        y1, x1 = poligono[i]; y2, x2 = poligono[i - 1]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            c = not c
    return c


def posicao_ok(uf, ra, g):
    if uf != "DF":
        return True
    pol = next((v for k, v in RA_LL.items() if chave(k) == chave(ra)), None)
    return pol is None or any(dentro(g[:2], p) for p in pol)


com_pos = collections.Counter()
wb = openpyxl.load_workbook(sys.argv[1], read_only=True)
ws = wb.active
saida = collections.defaultdict(lambda: collections.defaultdict(list))
sem = collections.Counter()
sem_ra = collections.Counter()
cab = None
total = 0
for linha in ws.iter_rows(values_only=True):
    if cab is None:
        if linha and linha[0] == "CNPJ":
            cab = [str(c).strip() for c in linha]
        continue
    if not linha or not linha[0]:
        continue
    r = dict(zip(cab, linha))
    uf = str(r["UF"]).strip()
    k = (uf, APELIDO.get((uf, chave(r["Município"])), chave(r["Município"])))
    total += 1
    if k not in mun:
        sem[(uf, r["Município"])] += 1
        continue
    item = [titulo(r["Razão Social"]), titulo(r["Endereço"]), titulo(r["Bairro"])]
    if uf == "DF":
        item.append(ra_df(r["Bairro"]))
        if not item[3]:
            sem_ra[r["Bairro"]] += 1
    g = GEO.get(re.sub(r"\D", "", str(r["CNPJ"])).zfill(14))
    if g and posicao_ok(uf, item[3] if uf == "DF" else "", g):
        while len(item) < 4:
            item.append("")
        item += g; com_pos[g[2]] += 1
    else:
        com_pos["sem posição"] += 1
    saida[uf][mun[k]].append(item)

for uf, d in saida.items():
    for v in d.values():
        v.sort()
    txt = "window.FARM=window.FARM||{};window.FARM.%s=%s;\n" % (uf, json.dumps(d, ensure_ascii=False, separators=(",", ":"), sort_keys=True))
    open(os.path.join(RAIZ, "data", "farm", f"{uf}.js"), "w", encoding="utf-8").write(txt)
ok = sum(len(v) for d in saida.values() for v in d.values())
print(f"farmácias na lista: {total}; ligadas a um município: {ok}; sem município: {sum(sem.values())}")
for (uf, nome), q in sem.most_common(40):
    print("  sem município:", uf, nome, q)
print("posições:", dict(com_pos))
for b, q in sem_ra.most_common():
    print("  DF sem RA:", b, q)
