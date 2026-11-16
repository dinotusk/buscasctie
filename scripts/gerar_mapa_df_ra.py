"""Gera data/mun/DF_RA.js: contorno das Regiões Administrativas do DF (Geoportal DF) em SVG simplificado.

Uso: python3 scripts/gerar_mapa_df_ra.py <ras_df_geoportal.geojson> <pasta_saida>
"""
import json, math, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from gerar_mapas_mun import simplifica, aneis, LARG

fc = json.load(open(sys.argv[1], encoding='utf-8'))
todos = [p for f in fc['features'] for r in aneis(f['geometry']) for p in r]
k = math.cos(math.radians(sum(p[1] for p in todos) / len(todos)))
xs = [p[0] * k for p in todos]; ys = [-p[1] for p in todos]
x0, y0 = min(xs), min(ys); s = LARG / (max(xs) - x0); H = (max(ys) - y0) * s
paths = {}
for f in fc['features']:
    partes = []
    for r in aneis(f['geometry']):
        pts = simplifica([((p[0] * k - x0) * s, (-p[1] - y0) * s) for p in r], 0.35)
        if len(pts) >= 3: partes.append('M' + 'L'.join(f'{x:.1f},{y:.1f}' for x, y in pts) + 'Z')
    paths[f['properties']['ra_nome']] = paths.get(f['properties']['ra_nome'], '') + ''.join(partes)
out = os.path.join(sys.argv[2], 'DF_RA.js')
open(out, 'w', encoding='utf-8').write('window.MUNMAP=window.MUNMAP||{};window.MUNMAP.DF_RA=' + json.dumps({'viewBox': f'0 0 {LARG:.0f} {H:.0f}', 'p': paths}, ensure_ascii=False, separators=(',', ':')) + ';\n')
print(out, len(paths), 'RAs', os.path.getsize(out) // 1024, 'KB')
