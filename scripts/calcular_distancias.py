"""Calcula distância e tempo por estrada (carro) entre cada município e seus vizinhos, via OpenRouteService (dados OpenStreetMap).

Uso: python3 scripts/calcular_distancias.py <data/base.js> <saida.json> [UF ...]
- Vizinhos = as 8 sedes mais próximas + (se o município não tem farmácia) as 5 mais próximas com farmácia.
- A chave da API é injetada pelo proxy do ambiente (cabeçalho Authorization); não fica no código nem no site.
- Resultado incremental: rodar de novo continua de onde parou. None = sem rota por estrada.
"""
import json, math, sys, time, urllib.request, urllib.error

URL = 'https://api.openrouteservice.org/v2/matrix/driving-car'
MAX_EL = 3400  # limite do plano gratuito: 3.500 elementos por consulta


class CotaEsgotada(Exception):
    pass


def km(a, b):
    r = math.pi / 180; dl = (b[0] - a[0]) * r; dn = (b[1] - a[1]) * r
    h = math.sin(dl / 2) ** 2 + math.cos(a[0] * r) * math.cos(b[0] * r) * math.sin(dn / 2) ** 2
    return 12742 * math.asin(math.sqrt(h))


def matriz(locs, srcs, dsts):
    corpo = {'locations': locs, 'sources': srcs, 'destinations': dsts, 'metrics': ['distance', 'duration'], 'units': 'km'}
    req = urllib.request.Request(URL, data=json.dumps(corpo).encode(), method='POST',
                                 headers={'Content-Type': 'application/json', 'Authorization': 'proxy-injected'})
    for tentativa in range(5):
        try:
            return json.load(urllib.request.urlopen(req, timeout=120))
        except urllib.error.HTTPError as e:
            msg = e.read().decode('utf-8', 'replace')
            if e.code == 429: time.sleep(30 * (tentativa + 1)); continue
            if e.code == 403 and 'uota' in msg: raise CotaEsgotada(msg[:200])
            raise RuntimeError(f'HTTP {e.code}: {msg[:400]}')
        except (urllib.error.URLError, TimeoutError):
            time.sleep(10 * (tentativa + 1))
    raise RuntimeError('falhou após várias tentativas')


def main(base_js, saida, ufs):
    B = json.loads(open(base_js, encoding='utf-8').read().split('window.BASE = ', 1)[1].rstrip(';\n'))
    M = [m for m in B['municipios'] if m[5] is not None]
    pos = {m[0]: (m[5], m[6]) for m in M}
    try: res = json.load(open(saida, encoding='utf-8'))
    except FileNotFoundError: res = {}
    pedidos = {}
    for m in M:
        if ufs and m[2] not in ufs: continue
        o = sorted((x for x in M if x[0] != m[0]), key=lambda x: km(pos[m[0]], pos[x[0]]))
        viz = [x[0] for x in o[:8]]
        if not m[3]: viz += [x[0] for x in o if x[3]][:5]
        falta = [v for v in dict.fromkeys(viz) if v not in res.get(m[0], {})]
        if falta: pedidos[m[0]] = falta
    print('municípios a calcular:', len(pedidos), '| pares:', sum(len(v) for v in pedidos.values()), flush=True)
    origens = sorted(pedidos, key=lambda c: (round(pos[c][0]), pos[c][1]))
    lote, n = [], 0
    def roda(lote):
        nonlocal n
        dst = list(dict.fromkeys(d for o in lote for d in pedidos[o]))
        locs = [[pos[c][1], pos[c][0]] for c in lote + dst]
        try:
            r = matriz(locs, list(range(len(lote))), list(range(len(lote), len(locs))))
        except CotaEsgotada:
            raise
        except RuntimeError as e:
            if len(lote) > 1:  # algum ponto sem estrada próxima: divide o lote
                h = len(lote) // 2; roda(lote[:h]); roda(lote[h:]); return
            print('  sem rota para', lote[0], str(e)[:160], flush=True)
            res.setdefault(lote[0], {}).update({d: None for d in pedidos[lote[0]]}); return
        for i, o in enumerate(lote):
            for d in pedidos[o]:
                j = dst.index(d); dk, dt = r['distances'][i][j], r['durations'][i][j]
                res.setdefault(o, {})[d] = None if dk is None else [round(dk, 1), round(dt / 3600, 2)]
        n += 1; json.dump(res, open(saida, 'w', encoding='utf-8'), separators=(',', ':'))
        print(f'  lote {n}: {len(lote)} origens x {len(dst)} destinos', flush=True); time.sleep(3)
    try:
        for o in origens:
            dst = set(d for x in lote + [o] for d in pedidos[x])
            if lote and (len(lote) + 1) * len(dst) > MAX_EL: roda(lote); lote = []
            lote.append(o)
        if lote: roda(lote)
    except CotaEsgotada as e:
        json.dump(res, open(saida, 'w', encoding='utf-8'), separators=(',', ':'))
        print('COTA DO PLANO GRATUITO ESGOTADA: resultados guardados; rode de novo depois para continuar.', e, flush=True); sys.exit(3)
    print('pronto:', len(res), 'municípios com distâncias', flush=True)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], set(sys.argv[3:]))
