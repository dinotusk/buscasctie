"""Prepara uma lista nova de farmácias participantes para scripts/gerar_farmacias.py.

Uso: python3 scripts/montar_lista.py <lista nova .xlsx> <lista anterior .xlsx> <pasta com data/farm da versão anterior> <saída .xlsx> <posições .json>
A lista de 30/11/2026 veio sem o tipo da rua e o número no endereço. Para as farmácias que já estavam na lista anterior,
fica o endereço completo dela. As posições já calculadas (CNEFE) são recuperadas da versão anterior de data/farm, pelo CNPJ.
Entradas do próprio Ministério da Saúde (CNPJ 00.394.544) são cadastro administrativo e não entram."""
import openpyxl, re, json, glob, os, sys, collections
NOVA, ANTERIOR, REPO, SAIDA, POS = sys.argv[1:6]
dig = lambda x: re.sub(r"\D", "", str(x or "")).zfill(14)
tit = lambda t: re.sub(r"\s+", " ", str(t or "")).strip()
def ler(p):
    rows = list(openpyxl.load_workbook(p, read_only=True).active.iter_rows(values_only=True))
    i = next(i for i, r in enumerate(rows) if r and r[0] == "CNPJ")
    out = {}
    for r in rows[i + 1:]:
        if r and r[0]: out.setdefault(dig(r[0]), r)
    return out
old = ler(ANTERIOR)
new = {c: r for c, r in ler(NOVA).items() if not c.startswith("00394544")}  # Ministério da Saúde (gabinete e SCTIE): cadastro administrativo, não é farmácia
# posições atuais: data/farm/<UF>.js, ligadas ao CNPJ pela lista antiga (razão social, endereço e bairro)
pos = collections.defaultdict(list)
for f in glob.glob(os.path.join(REPO, "data/farm/*.js")):
    uf = os.path.basename(f)[:2]
    d = json.loads(open(f, encoding="utf-8").read().split("=", 2)[2].rstrip().rstrip(";"))
    for ib, L in d.items():
        for it in L:
            if len(it) >= 7: pos[(uf, it[0], it[1], it[2])].append(it[4:7])
geo = {}; amb = 0
for c, r in old.items():
    p = pos.get((r[5], tit(r[1]), tit(r[2]), tit(r[3])))
    if not p: continue
    if len({tuple(x) for x in p}) > 1: amb += 1; continue
    geo[c] = p[0]
json.dump(geo, open(POS, "w"))
# lista nova com o endereço completo da lista antiga quando a farmácia já estava nela
wb = openpyxl.Workbook(); ws = wb.active
ws.append(["Farmácias participantes do Programa Farmácia Popular do Brasil"]); ws.append([]); ws.append(["Data : " + os.path.basename(NOVA)])
ws.append(["CNPJ", "Razão Social", "Endereço", "Bairro", "Município", "UF"])
ant = 0
for c, r in sorted(new.items(), key=lambda x: (x[1][5], x[1][4], x[1][1])):
    o = old.get(c)
    if o and o[5] == r[5]: ws.append([c, o[1], o[2], o[3], o[4], o[5]]); ant += 1
    else: ws.append([c, r[1], r[2], r[3], r[4], r[5]])
wb.save(SAIDA)
print("lista nova:", len(new), "| endereço da lista anterior:", ant, "| posições por CNPJ:", len(geo), "| ambíguas:", amb)
