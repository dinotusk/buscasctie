"""Gera data/mun/XX.js (contorno dos municípios de cada UF em SVG simplificado).

Uso: python3 scripts/gerar_mapas_mun.py <pasta_geojson> <pasta_saida>
Os GeoJSON vêm de github.com/tbrugz/geodata-br (dados IBGE, CC0): geojs-<codigo_uf>-mun.json salvos como <codigo_uf>.json.
"""
import json, math, os, sys

UF = {'11': 'RO', '12': 'AC', '13': 'AM', '14': 'RR', '15': 'PA', '16': 'AP', '17': 'TO', '21': 'MA', '22': 'PI', '23': 'CE', '24': 'RN',
      '25': 'PB', '26': 'PE', '27': 'AL', '28': 'SE', '29': 'BA', '31': 'MG', '32': 'ES', '33': 'RJ', '35': 'SP', '41': 'PR', '42': 'SC',
      '43': 'RS', '50': 'MS', '51': 'MT', '52': 'GO', '53': 'DF'}
LARG = 600.0


def simplifica(pts, tol):
    if len(pts) < 4: return pts
    keep = [False] * len(pts); keep[0] = keep[-1] = True; pilha = [(0, len(pts) - 1)]
    while pilha:
        a, b = pilha.pop(); (x1, y1), (x2, y2) = pts[a], pts[b]; dx, dy = x2 - x1, y2 - y1; L = math.hypot(dx, dy) or 1e-9
        dm, im = 0, None
        for i in range(a + 1, b):
            if L < 1e-6: d = math.hypot(pts[i][0] - x1, pts[i][1] - y1)  # anel fechado: início = fim
            else: d = abs(dy * pts[i][0] - dx * pts[i][1] + x2 * y1 - y2 * x1) / L
            if d > dm: dm, im = d, i
        if im is not None and dm > tol: keep[im] = True; pilha += [(a, im), (im, b)]
    return [p for p, k in zip(pts, keep) if k]


def aneis(g):
    if g['type'] == 'Polygon': return g['coordinates']
    if g['type'] == 'MultiPolygon': return [r for poly in g['coordinates'] for r in poly]
    return []


def main(src, out):
    os.makedirs(out, exist_ok=True)
    for cod, sig in UF.items():
        fc = json.load(open(os.path.join(src, cod + '.json'), encoding='utf-8'))
        todos = [p for f in fc['features'] for r in aneis(f['geometry']) for p in r]
        lat0 = sum(p[1] for p in todos) / len(todos); k = math.cos(math.radians(lat0))
        xs = [p[0] * k for p in todos]; ys = [-p[1] for p in todos]
        x0, y0, w, h = min(xs), min(ys), max(xs) - min(xs), max(ys) - min(ys); s = LARG / w; H = h * s
        tol = 0.45  # em unidades do desenho (largura 600)
        paths = {}
        for f in fc['features']:
            partes = []
            for r in aneis(f['geometry']):
                pts = [((p[0] * k - x0) * s, (-p[1] - y0) * s) for p in r]
                pts = simplifica(pts, tol)
                if len(pts) < 3: continue
                partes.append('M' + 'L'.join(f'{x:.1f},{y:.1f}' for x, y in pts) + 'Z')
            if partes: paths[str(f['properties']['id'])] = ''.join(partes)
        dados = {'viewBox': f'0 0 {LARG:.0f} {H:.0f}', 'p': paths}
        with open(os.path.join(out, sig + '.js'), 'w', encoding='utf-8') as fh:
            fh.write('window.MUNMAP=window.MUNMAP||{};window.MUNMAP.' + sig + '=' + json.dumps(dados, separators=(',', ':')) + ';\n')
        print(sig, len(paths), 'municípios', os.path.getsize(os.path.join(out, sig + '.js')) // 1024, 'KB')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
