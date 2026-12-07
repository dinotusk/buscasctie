"""Gera data/mun/DF_RA_LL.js: contorno simplificado de cada Região Administrativa do DF em latitude e longitude, para o mapa de ruas.

Uso: python3 scripts/gerar_ras_df_ll.py <ras_df_geoportal.geojson> <pasta_saida>
"""
import json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from gerar_mapas_mun import simplifica, aneis

fc = json.load(open(sys.argv[1], encoding='utf-8'))
saida = {}
for f in fc['features']:
    nome = f['properties']['ra_nome']
    for r in aneis(f['geometry']):
        pts = simplifica([(p[1], p[0]) for p in r], 0.0006)
        if len(pts) >= 3:
            saida.setdefault(nome, []).append([[round(a, 5), round(b, 5)] for a, b in pts])
out = os.path.join(sys.argv[2], 'DF_RA_LL.js')
open(out, 'w', encoding='utf-8').write('window.RA_LL=' + json.dumps(saida, ensure_ascii=False, separators=(',', ':')) + ';\n')
print(out, len(saida), 'RAs', os.path.getsize(out) // 1024, 'KB')
