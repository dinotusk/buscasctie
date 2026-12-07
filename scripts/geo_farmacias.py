"""Calcula a posição (latitude e longitude) de cada farmácia participante a partir do CNEFE 2022 do IBGE.

Uso: python3 scripts/geo_farmacias.py <lista .xlsx> <cadastro .csv> <pasta com os zips do CNEFE por UF> <saida .json> [UF ...]
O cadastro entra só para obter o CEP pelo CNPJ. A saída é {cnpj: [lat, lon, precisao]}:
  "end" = mesmo CEP e número (e mesma rua, quando o CEP é amplo); "rua" = centro da rua dentro do CEP; "cep" = centro dos endereços do CEP (CEP pequeno);
  "bairro" = centro da faixa de CEP (5 primeiros dígitos, quando concentrada); sem entrada = fica a busca no navegador.
"""
import collections
import csv
import io
import json
import os
import re
import statistics
import unicodedata
import sys
import zipfile

import openpyxl

lista, cadastro, pasta, saida = sys.argv[1:5]
so_ufs = set(sys.argv[5:])
dig = lambda x: re.sub(r"\D", "", str(x or ""))

# CEP e município (IBGE de 6 dígitos) pelo CNPJ, no cadastro
cep_cnpj = {}
with open(cadastro, encoding="utf-8-sig") as f:
    for r in csv.DictReader(f, delimiter=";"):
        c = dig(r["NU_CNPJ"]).zfill(14); cep = dig(r["NU_CEP"]).zfill(8)
        if cep != "00000000" and (c not in cep_cnpj or r["ST_FUNCIONAMENTO"] == "S"):
            cep_cnpj[c] = (cep, dig(r["CO_MUNICIPIO_IBGE"])[:6])

TIPOS = {"R", "RUA", "AV", "AVE", "AVENIDA", "TR", "TV", "TRAV", "TRAVESSA", "AL", "ALAMEDA", "PC", "PCA", "PRACA", "ROD", "RODOVIA", "EST", "ESTRADA", "LG", "LARGO",
         "VL", "VILA", "Q", "QD", "QUADRA", "DR", "DOUTOR", "PROF", "PROFESSOR", "PRES", "PRESIDENTE", "CEL", "CORONEL", "GOV", "GOVERNADOR", "SEN", "SENADOR", "STO", "SANTO",
         "STA", "SANTA", "SAO", "N", "NO", "NR", "NUMERO", "DE", "DA", "DO", "DAS", "DOS", "E"}


def rua_chave(txt):
    t = unicodedata.normalize("NFKD", str(txt or "")).encode("ascii", "ignore").decode().upper()
    t = re.sub(r"[^A-Z0-9 ]", " ", t)
    return "".join(w for w in t.split() if w not in TIPOS)


def mesma_rua(a, b):
    return bool(a) and bool(b) and (a == b or (min(len(a), len(b)) >= 6 and (a in b or b in a)))


wb = openpyxl.load_workbook(lista, read_only=True)
linhas = list(wb.active.iter_rows(values_only=True))
ini = next(i for i, l in enumerate(linhas) if l and str(l[0]).strip().upper().startswith("CNPJ"))
cab = [str(c).strip() for c in linhas[ini]]
farm = []
for l in linhas[ini + 1:]:
    r = dict(zip(cab, l))
    if not r.get("CNPJ"):
        continue
    c = dig(r["CNPJ"]).zfill(14); uf = str(r["UF"]).strip().upper()
    if so_ufs and uf not in so_ufs:
        continue
    end = str(r["Endereço"] or "")
    m = re.search(r",\s*(\d+)", end) or re.search(r"\b(\d+)\s*$", end)
    farm.append({"cnpj": c, "uf": uf, "num": m.group(1).lstrip("0") if m else "", "rua": rua_chave(end.split(",")[0]), "cep": cep_cnpj.get(c, ("", ""))})

por_uf = collections.defaultdict(list)
for f in farm:
    por_uf[f["uf"]].append(f)
res = json.load(open(saida)) if os.path.exists(saida) else {}
CODUF = {"RO": 11, "AC": 12, "AM": 13, "RR": 14, "PA": 15, "AP": 16, "TO": 17, "MA": 21, "PI": 22, "CE": 23, "RN": 24, "PB": 25, "PE": 26, "AL": 27, "SE": 28, "BA": 29,
         "MG": 31, "ES": 32, "RJ": 33, "SP": 35, "PR": 41, "SC": 42, "RS": 43, "MS": 50, "MT": 51, "GO": 52, "DF": 53}
for uf, fs in sorted(por_uf.items()):
    z = os.path.join(pasta, f"{CODUF[uf]}_{uf}.zip")
    if not os.path.exists(z):
        print(uf, "sem arquivo do CNEFE"); continue
    ceps = {f["cep"][0] for f in fs if f["cep"][0]}; ceps5 = {c[:5] for c in ceps}
    quer = {(f["cep"][0], f["num"]) for f in fs if f["num"]}
    for f in fs:
        res.pop(f["cnpj"], None)
    # somas para centro e dispersão: [n, soma lat, soma lon, soma lat², soma lon²]
    soma = collections.defaultdict(lambda: [0, 0.0, 0.0, 0.0, 0.0]); num = collections.defaultdict(list); muncep = collections.defaultdict(collections.Counter)
    ruas = collections.defaultdict(lambda: [0, 0.0, 0.0])
    with zipfile.ZipFile(z) as zf, zf.open(zf.namelist()[0]) as bruto:
        rd = io.TextIOWrapper(bruto, encoding="utf-8", errors="replace"); cabz = rd.readline().rstrip("\n").split(";")
        i_cep, i_mun, i_num, i_lat, i_lon, i_tit, i_nom = (cabz.index(k) for k in ("CEP", "COD_MUNICIPIO", "NUM_ENDERECO", "LATITUDE", "LONGITUDE", "NOM_TITULO_SEGLOGR", "NOM_SEGLOGR"))
        for linha in rd:
            p = linha.split(";")
            cep = p[i_cep]
            if cep[:5] not in ceps5:
                continue
            try:
                la, lo = float(p[i_lat]), float(p[i_lon])
            except ValueError:
                continue
            for k in ((cep, cep[:5]) if cep in ceps else (cep[:5],)):
                a = soma[k]; a[0] += 1; a[1] += la; a[2] += lo; a[3] += la * la; a[4] += lo * lo
            muncep[cep[:5]][p[i_mun][:6]] += 1
            if cep in ceps:
                n = p[i_num].lstrip("0")
                rk = rua_chave(f"{p[i_tit]} {p[i_nom]}")
                if (cep, n) in quer:
                    num[(cep, n)].append((la, lo, rk))
                a = ruas[(cep, rk)]; a[0] += 1; a[1] += la; a[2] += lo
    def centro(k, raio_max):
        a = soma.get(k)
        if not a:
            return None
        n, sl, so, sl2, so2 = a; ml, mo = sl / n, so / n
        raio = ((max(sl2 / n - ml * ml, 0) + max(so2 / n - mo * mo, 0)) ** 0.5) * 111
        return [round(ml, 6), round(mo, 6)] if raio <= raio_max else None
    cont = collections.Counter()
    for f in fs:
        cep, mun6 = f["cep"]
        if not cep or cep[:5] not in muncep or (mun6 and mun6 not in muncep[cep[:5]]):
            cont["sem"] += 1; continue
        # mesmo CEP e número: vale se for a mesma rua ou se os pontos estiverem juntos (CEP de uma rua só)
        l = num.get((cep, f["num"]), [])
        lr = [x for x in l if mesma_rua(f["rua"], x[2])]
        junto = l and (max(x[0] for x in l) - min(x[0] for x in l)) * 111 < 0.3 and (max(x[1] for x in l) - min(x[1] for x in l)) * 111 < 0.3
        esc = lr or (l if junto else [])
        if esc:
            res[f["cnpj"]] = [round(statistics.median(x[0] for x in esc), 6), round(statistics.median(x[1] for x in esc), 6), "end"]; cont["end"] += 1; continue
        c1 = centro(cep, 0.6)
        if c1:
            res[f["cnpj"]] = c1 + ["cep"]; cont["cep"] += 1; continue
        # CEP da cidade inteira: centro da rua dentro do CEP
        rr = [(k[1], v) for k, v in ruas.items() if k[0] == cep and mesma_rua(f["rua"], k[1])] if f["rua"] else []
        if rr:
            v = max(rr, key=lambda x: x[1][0])[1]
            res[f["cnpj"]] = [round(v[1] / v[0], 6), round(v[2] / v[0], 6), "rua"]; cont["rua"] += 1; continue
        c2 = centro(cep[:5], 1.5)
        if c2:
            res[f["cnpj"]] = c2 + ["bairro"]; cont["bairro"] += 1; continue
        cont["sem"] += 1
    print(uf, len(fs), dict(cont), flush=True)
json.dump(res, open(saida, "w"), separators=(",", ":"))
