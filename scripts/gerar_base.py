#!/usr/bin/env python3
"""Gera data/base.js (window.BASE) a partir dos arquivos conferidos do projeto.
Uso: python3 scripts/gerar_base.py <pasta_fontes> <saida.js>
A pasta de fontes deve conter os arquivos listados em FONTES (ver README)."""
import sys, os, csv, json, re, collections, unicodedata
from datetime import date
SRC, OUT = sys.argv[1], sys.argv[2]
P = lambda n: os.path.join(SRC, n)

manifesto = {
    'competencia': '202610',
    'diretorio_extracao': 'extracao_202610',
    'data_extracao': '2026-11-30',
    'data_publicacao': '2026-12-01',
    'data_lista_participantes': '2026-10-02',
    'arquivo_lista_participantes': 'participantes_02102026.xlsx',
}
if os.path.exists(P('manifesto.json')):
    with open(P('manifesto.json'), encoding='utf-8') as arquivo:
        manifesto.update(json.load(arquivo))

COMPETENCIA = manifesto['competencia']
EXTRACAO = date.fromisoformat(manifesto['data_extracao'])
PUBLICACAO = date.fromisoformat(manifesto['data_publicacao'])
DATA_LISTA = date.fromisoformat(manifesto['data_lista_participantes'])
EXTRACAO_BR = EXTRACAO.strftime('%d/%m/%Y')
PUBLICACAO_BR = PUBLICACAO.strftime('%d/%m/%Y')
LISTA_BR = DATA_LISTA.strftime('%d/%m/%Y')
MESES = 'janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro'.split()

def competencia(valor):
    partes = re.fullmatch(r'(\d{4})-?(0[1-9]|1[0-2])', valor)
    if not partes:
        raise ValueError(f'Competência inválida: {valor}')
    ano, mes = partes.groups()
    return ano, MESES[int(mes) - 1]

ANO_EXTRACAO, MES_EXTRACAO = competencia(COMPETENCIA)
EXT = lambda n: os.path.join(SRC, manifesto['diretorio_extracao'], n)
CAD = EXT(f'cadastro_pfpb_{EXTRACAO:%Y%m%d}.csv')
def norm(s): return unicodedata.normalize('NFKD', str(s)).encode('ascii', 'ignore').decode().lower()

UFN = {'AC': 'Acre', 'AL': 'Alagoas', 'AM': 'Amazonas', 'AP': 'Amapá', 'BA': 'Bahia', 'CE': 'Ceará', 'DF': 'Distrito Federal', 'ES': 'Espírito Santo', 'GO': 'Goiás', 'MA': 'Maranhão',
       'MG': 'Minas Gerais', 'MS': 'Mato Grosso do Sul', 'MT': 'Mato Grosso', 'PA': 'Pará', 'PB': 'Paraíba', 'PE': 'Pernambuco', 'PI': 'Piauí', 'PR': 'Paraná', 'RJ': 'Rio de Janeiro',
       'RN': 'Rio Grande do Norte', 'RO': 'Rondônia', 'RR': 'Roraima', 'RS': 'Rio Grande do Sul', 'SC': 'Santa Catarina', 'SE': 'Sergipe', 'SP': 'São Paulo', 'TO': 'Tocantins'}
REG = {'Norte': ['AC', 'AM', 'AP', 'PA', 'RO', 'RR', 'TO'], 'Nordeste': ['AL', 'BA', 'CE', 'MA', 'PB', 'PE', 'PI', 'RN', 'SE'], 'Centro-Oeste': ['DF', 'GO', 'MS', 'MT'], 'Sudeste': ['ES', 'MG', 'RJ', 'SP'], 'Sul': ['PR', 'RS', 'SC']}
UFR = {u: r for r, us in REG.items() for u in us}

# ---- consulta SQL Lab (13/11/2026)
B = collections.defaultdict(list)
for r in csv.DictReader(open(P('consulta_leitura_gerencial_20261113.csv'), encoding='utf-8')): B[r['bloco']].append(r)
uf = {u: {'sigla': u, 'nome': UFN[u], 'regiao': UFR[u]} for u in UFN}
for r in B['G_UF']:
    c, t = map(int, r['c3'].split('/'))
    uf[r['c1']].update({'pop': int(r['c2']), 'farmacias': int(float(r['valor'])), 'mun_com_farmacia': c, 'mun_total': t})

# ---- boletim por UF (pessoas 2022/2025, absorventes 2026)
sys.path.insert(0, SRC); from dados_uf import PFPB, ABS26
for u, (a, b) in PFPB.items(): uf[u].update({'pfpb_2022': a, 'pfpb_2025': b, 'abs_2026': ABS26[u]})

# ---- CEAF por UF (Drive: ceaf_usuarios_uf_ano.csv); linhas duplicadas = conflito na origem
ceaf_uf = collections.defaultdict(list)
for r in csv.DictReader(open(P('ceaf_usuarios_uf_ano.csv'), encoding='utf-8-sig'), delimiter=';'):
    ceaf_uf[(r['SG_UF'], r['NU_ANO_ATENDIMENTO'])].append(r)
for (u, a), rs in ceaf_uf.items():
    r = max(rs, key=lambda x: int(x['QT_PACIENTE']))
    uf[u].setdefault('ceaf', {})[a] = {'total': int(r['QT_PACIENTE']), '1A': int(r['QT_PACIENTE_GRUPO_1A']), '1B': int(r['QT_PACIENTE_GRUPO_1B']), '2': int(r['QT_PACIENTE_GRUPO_2']),
                                       'conflito': len(rs) > 1, 'linhas_origem': [int(x['QT_PACIENTE']) for x in rs]}
ceaf_br = {r['NU_ANO_ATENDIMENTO']: {'total': int(r['QT_PACIENTE']), '1A': int(r['QT_PACIENTE_GRUPO_1A']), '1B': int(r['QT_PACIENTE_GRUPO_1B']), '2': int(r['QT_PACIENTE_GRUPO_2'])}
           for r in csv.DictReader(open(P('ceaf_usuarios_brasil_ano.csv'), encoding='utf-8-sig'), delimiter=';')}

# ---- CEAF por medicamento (Drive)
cad = {r['CO_SEQ_PRODUTO'].strip(): r for r in csv.DictReader(open(P('ceaf_cadastro_medicamentos_grupos.csv'), encoding='utf-8-sig'), delimiter=';')}
meds = collections.defaultdict(dict)
for r in csv.DictReader(open(P('ceaf_medicamento_brasil_ano.csv'), encoding='utf-8-sig'), delimiter=';'):
    meds[r['CO_MEDICAMENTO']][r['NU_ANO_ATENDIMENTO']] = int(r['QT_PACIENTE'])
medicamentos = []
for c, s in meds.items():
    if c not in cad: continue  # -1 = medicamento não identificado na origem
    k = cad[c]; nome = re.sub(r'\s+GRUPO\s+[12](\.[AB])?\s*$', '', k['NO_PRODUTO'].strip())
    medicamentos.append({'codigo': c, 'nome': nome, 'grupo': k['DS_GRUPO_FINANCIAMENTO'].replace('GRUPO ', 'Grupo ').replace('.', ''), 'catmat': k['NU_CATMAT'], 'serie': s})
medicamentos.sort(key=lambda m: -m['serie'].get('2025', 0))

# ---- municípios (alertas) e DF
sem = [{'municipio': r['c2'], 'uf': r['c1'], 'ibge': r['c3'], 'pop': int(float(r['valor']))} for r in B['H_SEM_FARMACIA']]
menor = [{'municipio': r['c2'], 'uf': r['c1'], 'pop': int(r['c3']), 'taxa': round(float(r['valor']), 2)} for r in B['I_MENOR_TAXA_100MIL_HAB']]
df_ras = json.load(open(P('df_ativas_por_ra_contagem.json'), encoding='utf-8'))

# ---- séries nacionais
pfpb_mensal = sorted([r['PERIODO_REFERENCIA'][:7], int(r['QTD_PESSOAS'])] for r in csv.DictReader(open(EXT(f'pfpb_pessoas_mensal_brasil_202301_{COMPETENCIA}.csv'), encoding='utf-8-sig'), delimiter=';'))
dg = collections.defaultdict(dict)
for r in B['E_DGITS']:
    if r['valor'] and r['c1'].startswith('DGITS_'): dg[r['c1']][r['c2']] = int(float(r['valor']))
cesaf = collections.defaultdict(dict)
for r in B['C_CESAF']: cesaf[r['c2']]['tratamentos' if r['c1'].startswith('Trat') else 'unidades'] = round(float(r['valor']), 1)
for r in B['D_CESAF_ITENS']:
    if r['c1'].startswith('Trat'): cesaf[r['c2']]['medicamentos'] = int(r['c3'])
decit = collections.defaultdict(dict)
for r in csv.DictReader(open(P('decit_siplam_metas_401_402_403_20261111.csv'), encoding='utf-8')):
    decit[r['codigo_meta']][r['ano']] = {'previsto': float(r['previsto_cumulativo']), 'realizado': float(r['realizado_cumulativo']) if r['realizado_cumulativo'] else None}
    decit[r['codigo_meta']]['indicador'] = r['indicador']

# DBDMPOPFARMA (boletim de outubro/2026, extração 06/11/2026); 2026 parcial até outubro
BOL = json.load(open(P('boletim_pfpb.json'), encoding='utf-8'))


# ---- todos os municípios (IBGE) + farmácias participantes por município (lista gov.br 02/10/2026)
import openpyxl
def _n(x): return ''.join(c for c in unicodedata.normalize('NFD', str(x).upper().strip()) if unicodedata.category(c) != 'Mn').replace("'", ' ').replace('-', ' ').replace('  ', ' ')
_ufcod = {r['codigo_uf']: r['uf'] for r in csv.DictReader(open(P('estados_ibge.csv'), encoding='utf-8-sig'))}
_mun = [(r['codigo_ibge'], r['nome'], _ufcod[r['codigo_uf']]) for r in csv.DictReader(open(P('municipios_ibge.csv'), encoding='utf-8'))]
_ll = {r['codigo_ibge']: (round(float(r['latitude']), 3), round(float(r['longitude']), 3)) for r in csv.DictReader(open(P('municipios_ibge.csv'), encoding='utf-8'))}
# corrige sedes que caem muito longe do próprio município (erro da lista de coordenadas): usa um ponto dentro do contorno IBGE
def _corrige_ll():
    import glob as _g, math as _m
    def _an(g): return [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']
    def _in(x, y, polys):
        for poly in polys:
            ring, c, j = poly[0], False, len(poly[0]) - 1
            for i in range(len(ring)):
                xi, yi = ring[i][:2]; xj, yj = ring[j][:2]
                if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi + 1e-15) + xi: c = not c
                j = i
            if c: return True
        return False
    km = lambda a, b, c, d: 6371 * 2 * _m.asin(_m.sqrt(_m.sin(_m.radians(c - a) / 2) ** 2 + _m.cos(_m.radians(a)) * _m.cos(_m.radians(c)) * _m.sin(_m.radians(d - b) / 2) ** 2))
    fixes = []
    for f in _g.glob(P('geo/*.json')):
        for ft in json.load(open(f, encoding='utf-8'))['features']:
            c = str(ft['properties']['id']); g = _an(ft['geometry'])
            if c not in _ll or _in(_ll[c][1], _ll[c][0], g): continue
            if min(km(_ll[c][0], _ll[c][1], p_[1], p_[0]) for poly in g for p_ in poly[0]) < 50: continue
            ring = max((poly[0] for poly in g), key=len); x0 = sum(p_[0] for p_ in ring) / len(ring); y0 = sum(p_[1] for p_ in ring) / len(ring)
            if not _in(x0, y0, g):  # se o centro cair fora (formato côncavo), procura um ponto interno numa grade
                xs = [p_[0] for p_ in ring]; ys = [p_[1] for p_ in ring]
                cand = [(min(xs) + (max(xs) - min(xs)) * i / 20, min(ys) + (max(ys) - min(ys)) * k / 20) for i in range(1, 20) for k in range(1, 20)]
                cand = [q for q in cand if _in(q[0], q[1], g)]; x0, y0 = min(cand, key=lambda q: (q[0] - x0) ** 2 + (q[1] - y0) ** 2)
            fixes.append(c); _ll[c] = (round(y0, 3), round(x0, 3))
    print('coordenadas corrigidas:', len(fixes), fixes)
_corrige_ll()
_chave = {(_n(nm), u): c for c, nm, u in _mun}
_ALIAS = {('JANUARIO CICCO', 'RN'): '2405306', ('AUGUSTO SEVERO', 'RN'): '2401305', ('ITAPAGE', 'CE'): '2306306', ('SANTA TEREZINHA', 'BA'): '2928505',
          ('SAO CAITANO', 'PE'): '2613107', ('FLORINEA', 'SP'): '3516101', ('SAO LUIS DO PARAITINGA', 'SP'): '3550001', ('TABOCAO', 'TO'): '1708254'}
# farmácias participantes: CNPJs do cadastro DBDMPOPFARMA que constam da lista oficial do gov.br;
# o banco não tem campo de credenciamento, então a lista oficial identifica quais farmácias do cadastro são participantes
_gov = set()
for i, r in enumerate(openpyxl.load_workbook(P(manifesto['arquivo_lista_participantes']), read_only=True).active.iter_rows(values_only=True)):
    if i < 4 or not r[0]: continue
    _gov.add(''.join(ch for ch in str(r[0]) if ch.isdigit()).zfill(14))
_c7 = {c[:6]: c for c, _, _ in _mun}
_cad_rows = list(csv.DictReader(open(CAD, encoding='utf-8-sig'), delimiter=';'))
_mun_por_cnpj = {}
for r in _cad_rows:
    cnpj = r['NU_CNPJ'].strip().zfill(14)
    if cnpj not in _gov: continue
    c = _c7.get(r['CO_MUNICIPIO_IBGE'][:6])
    if not c or _mun_por_cnpj.get(cnpj, c) != c:
        raise ValueError('O cadastro tem município inválido ou divergente para farmácia participante.')
    _mun_por_cnpj[cnpj] = c
if not _gov or _gov != _mun_por_cnpj.keys():
    raise ValueError(f'Cobertura da lista de participantes no cadastro: {len(_mun_por_cnpj)}/{len(_gov)}.')
_far = collections.Counter(_mun_por_cnpj.values())
_pop = {m['ibge']: m['pop'] for m in sem if m.get('ibge')}
# população de todos os municípios, se o CSV do SQL Lab estiver na pasta de fontes (scripts/consulta_populacao_municipios.sql)
if os.path.exists(P('populacao_municipios.csv')):
    _txt = open(P('populacao_municipios.csv'), encoding='utf-8-sig').read(); _sep = ';' if _txt.split('\n', 1)[0].count(';') > _txt.split('\n', 1)[0].count(',') else ','
    for r in csv.DictReader(_txt.splitlines(), delimiter=_sep):
        c = str(r.get('codigo_ibge', '')).strip().split('.')[0]
        if len(c) == 6: c = next((k for k, _, _ in _mun if k[:6] == c), c)
        if r.get('populacao') not in (None, ''): _pop[c] = int(float(str(r['populacao']).replace(',', '.')))
    print('população municipal:', len(_pop), 'municípios')
_pop.update({_chave.get((_n(m['municipio']), m['uf'])): m['pop'] for m in menor})
municipios = sorted([[c, nm, u, _far.get(c, 0), _pop.get(c), *_ll[c]] for c, nm, u in _mun], key=lambda x: (x[2], x[1]))
for _u in uf:  # farmácias e municípios com farmácia por UF, a partir do mesmo cálculo
    _l = [m for m in municipios if m[2] == _u]; uf[_u]['farmacias'] = sum(m[3] for m in _l); uf[_u]['mun_com_farmacia'] = sum(1 for m in _l if m[3])


# ---- CEAF por PCDT (extração DAF com nomes dos protocolos, 22/09/2026; 2023-2025 idênticos à extração de 04/11/2026)
_pc = collections.defaultdict(lambda: {'br': collections.defaultdict(lambda: [0, 0, 0, 0]), 'uf': collections.defaultdict(dict)})
for r in csv.DictReader(open(P('ceaf_usuarios_por_pcdt_uf_ano_nomes.csv'), encoding='utf-8-sig')):
    x = _pc[r['pcdt'].strip()]; a = r['ano_atendimento']; v = [int(r[k]) for k in ('qtd_pacientes', 'qtd_pacientes_grupo_1a', 'qtd_pacientes_grupo_1b', 'qtd_pacientes_grupo_2')]
    x['br'][a] = [i + j for i, j in zip(x['br'][a], v)]
    if a >= '2023': x['uf'][r['sigla_uf']][a] = v[0]
pcdts = sorted([{'nome': k, 'br': dict(v['br']), 'uf': dict(v['uf'])} for k, v in _pc.items()], key=lambda x: -x['br'].get('2025', [0])[0])


# ---- medicamentos: por UF (04/11/2026), por faixa etária (22/09/2026) e ligação PCDT × medicamento (04/11/2026)
_med = {m['codigo']: m for m in medicamentos}
for r in csv.DictReader(open(P('ceaf_medicamento_uf_ano.csv'), encoding='utf-8-sig'), delimiter=';'):
    m = _med.get(r['CO_MEDICAMENTO'])
    if m and r['SG_UF'] in uf: m.setdefault('uf', {}).setdefault(r['SG_UF'], {})[r['NU_ANO_ATENDIMENTO']] = int(r['QT_PACIENTE'])
_nn = lambda x: re.sub(r'\s+', ' ', ''.join(c for c in unicodedata.normalize('NFD', x.upper()) if unicodedata.category(c) != 'Mn')).strip()
_cad_nome = {_nn(r['NO_PRODUTO']): r['CO_SEQ_PRODUTO'] for r in csv.DictReader(open(P('ceaf_cadastro_medicamentos_grupos.csv'), encoding='utf-8-sig'), delimiter=';')}
for r in csv.DictReader(open(P('ceaf_produto_faixa_etaria_ano.csv'), encoding='utf-8-sig')):
    m = _med.get(_cad_nome.get(_nn(r['produto']), ''))
    if m and r['ano_atendimento'] == '2025': m.setdefault('faixa', {})[r['faixa_etaria'].replace(' Anos', '').replace(' Ano', '')] = int(r['qtd_pacientes'])
_cod_pcdt = json.load(open(P('ceaf_pcdt_codigo_nome.json'), encoding='utf-8'))
_pcdt_by = {x['nome']: x for x in pcdts}
_codigos_por_nome = collections.defaultdict(list)
for codigo, nome in _cod_pcdt.items():
    _codigos_por_nome[nome].append(codigo)
for protocolo in pcdts:
    codigos = _codigos_por_nome.get(protocolo['nome'], [])
    if len(codigos) == 1:
        protocolo['codigo'] = codigos[0]
for r in csv.DictReader(open(P('ceaf_pcdt_medicamento_brasil_ano.csv'), encoding='utf-8-sig'), delimiter=';'):
    nm = _cod_pcdt.get(r['CO_PCDT']); m = _med.get(r['CO_MEDICAMENTO'])
    if not nm or not m or nm not in _pcdt_by: continue
    a = r['NU_ANO_ATENDIMENTO']; q = int(r['QT_PACIENTE'])
    pm = m.setdefault('pcdt', {}).setdefault(nm, {}); pm[a] = pm.get(a, 0) + q
    mp = _pcdt_by[nm].setdefault('med', {}).setdefault(m['codigo'], {}); mp[a] = mp.get(a, 0) + q


# ---- CESAF detalhado (planilha GAIA 3º tri/2026): por mês, por UF e por medicamento
cesaf_det = {'meses': ['jul/2026', 'ago/2026', 'set/2026'], 'mes': {}, 'uf': {}, 'med': []}
if os.path.exists(P('cesaf_gaia_3tri26.xlsx')):
    _med = collections.defaultdict(lambda: [0.0, 0.0])
    for k, r in enumerate(openpyxl.load_workbook(P('cesaf_gaia_3tri26.xlsx'), read_only=True, data_only=True).active.iter_rows(values_only=True)):
        if k == 0 or not r[3]: continue
        prog, med, uf_, trat, un = str(r[3]).strip(), re.sub(r'\s+', ' ', str(r[4]).strip()), str(r[1]).strip(), float(r[6] or 0), float(r[7] or 0)
        m = cesaf_det['mes'].setdefault(prog, [0, 0, 0])
        for i in range(3): m[i] += float(r[8 + i] or 0)
        u = cesaf_det['uf'].setdefault(uf_, {}); x = u.setdefault(prog, [0.0, 0.0]); x[0] += trat; x[1] += un
        _med[(prog, med)][0] += trat; _med[(prog, med)][1] += un
    cesaf_det['med'] = sorted([[p_, m_, round(v[0], 1), round(v[1])] for (p_, m_), v in _med.items()], key=lambda x: -x[3])
    for prog, v in cesaf.items():
        tu = sum(u.get(prog, [0, 0])[1] for u in cesaf_det['uf'].values())
        assert abs(tu - v['unidades']) < 1, (prog, tu, v['unidades'])
    print('CESAF detalhado: confere com os totais;', len(cesaf_det['med']), 'medicamentos,', len(cesaf_det['uf']), 'UFs')


# ---- aquisições centralizadas de medicamentos (ComprasGov · painel de Aquisições, SQL Lab 30/11/2026)
aquis = None
if os.path.exists(P('aquisicoes_totais.csv')):
    _t = open(P('aquisicoes_totais.csv'), encoding='utf-8-sig').read(); _sp = ';' if _t.split('\n', 1)[0].count(';') > _t.split('\n', 1)[0].count(',') else ','
    _R = list(csv.DictReader(_t.splitlines(), delimiter=_sp)); _f = lambda x: float(x or 0)
    aquis = {'anos': sorted({r['c1'] for r in _R}), 'ano': {}, 'unidade': {}, 'modalidade': {}, 'itens_sctie': {}, 'meds': [], 'forn': [], 'pdp': {}}
    _ok = lambda u: re.fullmatch(r"[A-Z]+\|[A-Z]+", u or '')
    for r in _R:
        if r['bloco'] != 'A_ANO_UNIDADE': continue
        a, fl = r['c1'], dict(x.split('=') for x in r['c4'].split('|')); v, q = _f(r['valor']), _f(r['quantidade'])
        y = aquis['ano'].setdefault(a, {'valor': 0, 'qtd': 0, 'labof': 0, 'labof_qtd': 0, 'pdp': 0, 'pdp_qtd': 0, 'inconsistente': 0, 'sem_unidade': 0})
        y['valor'] += v; y['qtd'] += q; y['labof'] += v if fl.get('labof') == '1' else 0; y['pdp'] += v if fl.get('pdp') == '1' else 0
        y['labof_qtd'] += q if fl.get('labof') == '1' else 0; y['pdp_qtd'] += q if fl.get('pdp') == '1' else 0
        y['inconsistente'] += v if fl.get('inc') == '1' else 0; y['sem_unidade'] += 0 if _ok(r['c2']) else v
        un = r['c2'] if _ok(r['c2']) else 'Não informada|—'; aquis['unidade'].setdefault(un, {}).setdefault(a, 0); aquis['unidade'][un][a] += v
        mo = r['c3'] or 'Não informada'; aquis['modalidade'].setdefault(mo, {}).setdefault(a, 0); aquis['modalidade'][mo][a] += v
    _meds = {}
    for r in _R:
        if r['bloco'] != 'B_MEDICAMENTO': continue
        a, un = r['c1'], r['c2']
        if un in ('CGAFB', 'CGCEAF', 'CGAFME'): aquis['itens_sctie'].setdefault(un, {}).setdefault(a, 0); aquis['itens_sctie'][un][a] += int(_f(r['itens']))
        m = _meds.setdefault(r['c3'], {'v': {}, 'q': 0, 'un': set(), 'lab': 0, 'pdp': 0}); m['v'][a] = m['v'].get(a, 0) + _f(r['valor']); m['q'] += _f(r['quantidade'])
        if un: m['un'].add(un)
        m['lab'] |= 'labof=1' in r['c4']; m['pdp'] |= 'pdp=1' in r['c4']
    aquis['meds'] = sorted([[k, {a: round(x) for a, x in m['v'].items()}, round(m['q']), sorted(m['un']), int(m['lab']), int(m['pdp'])] for k, m in _meds.items() if k], key=lambda x: -sum(x[1].values()))
    _fo = {}
    for r in _R:
        if r['bloco'] != 'C_FORNECEDOR': continue
        fo = _fo.setdefault(r['c2'] or 'Não informado', {'v': {}, 'lab': 0}); fo['v'][r['c1']] = fo['v'].get(r['c1'], 0) + _f(r['valor']); fo['lab'] |= r['c3'] == 'Laboratório Oficial'
    aquis['forn'] = sorted([[k, {a: round(x) for a, x in f_['v'].items()}, int(f_['lab'])] for k, f_ in _fo.items()], key=lambda x: -sum(x[1].values()))[:60]
    aquis['n_fornecedores'] = len(_fo)
    for r in _R:
        if r['bloco'] == 'D_PDP': aquis['pdp'].setdefault(r['c2'], {})[r['c1']] = [round(_f(r['valor'])), round(_f(r['quantidade']))]
    for a, y in aquis['ano'].items():
        for k in y: y[k] = round(y[k])
    aquis['unidade'] = {k: {a: round(x) for a, x in v.items()} for k, v in aquis['unidade'].items()}
    aquis['modalidade'] = {k: {a: round(x) for a, x in v.items()} for k, v in aquis['modalidade'].items()}
    _tot = sum(y['valor'] for y in aquis['ano'].values()); _tm = sum(sum(m[1].values()) for m in aquis['meds'])
    print(f'aquisições: R$ {_tot/1e9:.2f} bi; soma por medicamento R$ {_tm/1e9:.2f} bi; {len(aquis["meds"])} medicamentos; {aquis["n_fornecedores"]} fornecedores')


# ---- liga medicamentos do CEAF às compras centralizadas (mesmo princípio ativo + dose; senão só princípio ativo)
if aquis:
    _nm = lambda x: re.sub(r'\s+', ' ', ''.join(c for c in unicodedata.normalize('NFD', x.upper()) if unicodedata.category(c) != 'Mn'))
    def _ch(x):
        m = re.match(r'([A-Z +\-]+?)\s*,?\s*([\d.,]+)\s*(MG/ML|MCG|MG|UI|G|ML|%)', _nm(x))
        return (m.group(1).strip(' ,+-'), m.group(2).replace('.', '').replace(',', '.').rstrip('0').rstrip('.'), m.group(3)) if m else None
    def _pr(x):
        m = re.match(r'([A-Z][A-Z \-+]*?)\s*[,(]?\s*\d', _nm(x)); return (m.group(1) if m else _nm(x).split(',')[0]).strip(' ,+-')
    _ex, _pp = collections.defaultdict(list), collections.defaultdict(list)
    for m in aquis['meds']:
        if _ch(m[0]): _ex[_ch(m[0])].append(m)
        _pp[_pr(m[0])].append(m)
    for med in medicamentos:
        lst, tipo = _ex.get(_ch(med['nome'])), 'exata'
        if not lst: lst, tipo = _pp.get(_pr(med['nome'])), 'principio'
        if lst:
            v = collections.Counter()
            for m in lst: v.update(m[1])
            med['compra'] = {'tipo': tipo, 'itens': [m[0] for m in lst][:8], 'v': dict(v), 'q': sum(m[2] for m in lst), 'pdp': int(any(m[5] for m in lst)), 'lab': int(any(m[4] for m in lst)), 'un': sorted({u for m in lst for u in m[3]})}
    print('medicamentos do CEAF com compra centralizada:', sum(1 for m in medicamentos if m.get('compra', {}).get('tipo') == 'exata'), 'exatos,', sum(1 for m in medicamentos if m.get('compra', {}).get('tipo') == 'principio'), 'por princípio ativo')

# ---- catálogo dos 100 indicadores + ligação com os dados do Painel
cat = list(csv.DictReader(open(P('CRUZAMENTO_100_INDICADORES_PAINEL_20261113.csv'), encoding='utf-8-sig'), delimiter=';'))
DADO = {'SCTIE-102': 'pfpb_pessoas', 'SCTIE-104': 'absorventes', 'SCTIE-105': 'cond:Asma', 'SCTIE-106': 'cond:Contracepção', 'SCTIE-107': 'cond:Diabetes', 'SCTIE-108': 'cond:Hipertensão',
        'SCTIE-109': 'cond:Osteoporose', 'SCTIE-111': 'municipios', 'SCTIE-112': 'municipios_regiao', 'SCTIE-113': 'municipios_uf', 'SCTIE-114': 'farmacias', 'SCTIE-115': 'farmacias_municipio',
        'SCTIE-033': 'ceaf:total', 'SCTIE-034': 'ceaf:1A', 'SCTIE-035': 'ceaf:1B', 'SCTIE-036': 'ceaf:2', 'SCTIE-039': 'ceaf_medicamento', 'SCTIE-037': 'ceaf_pcdt', 'SCTIE-038': 'ceaf_pcdt_uf',
        'SCTIE-043': 'cesaf:DOENÇA DE CHAGAS', 'SCTIE-044': 'cesaf:MALÁRIA', 'SCTIE-045': 'cesaf:SÍFILIS', 'SCTIE-047': 'cesaf:HANSENIASE', 'SCTIE-048': 'cesaf:INFLUENZA', 'SCTIE-049': 'cesaf:COVID-19',
        'SCTIE-013': 'decit:4.03', 'SCTIE-014': 'decit:4.01', 'SCTIE-018': 'decit:4.02',
        'SCTIE-002': 'dgits:DGITS_TEC', 'SCTIE-003': 'dgits:DGITS_REC', 'SCTIE-004': 'dgits:DGITS_CP', 'SCTIE-005': 'dgits:DGITS_CONTRIB', 'SCTIE-006': 'dgits:DGITS_PAC', 'SCTIE-062': 'dgits:DGITS_REL'}
SIT = {'Com gráfico': 'com_dados', 'Parcial / a confirmar': 'parcial', 'Sem gráfico': 'sem_dados'}
indicadores = [{'id': r['indicador_id'], 'dep': r['departamento'], 'nome': r['indicador'], 'situacao': SIT[r['situacao_no_painel']], 'obs': r['onde_ou_observacao'],
                'dado': DADO.get(r['indicador_id'])} for r in cat]
for i in indicadores:
    if i['id'] == 'SCTIE-104': i['situacao'] = 'com_dados'; i['obs'] = 'DBDMPOPFARMA, extração 06/11/2026 (pessoas atendidas 2024–2026 e por UF).'
    if i['id'] == 'SCTIE-037': i['situacao'] = 'com_dados'; i['obs'] = f'Usuários do CEAF por PCDT ({len(pcdts)} protocolos), 2020–2026, extração DAF de 22/09/2026.'
    if i['id'] == 'SCTIE-038': i['situacao'] = 'com_dados'; i['obs'] = 'Usuários do CEAF por PCDT, ano e UF (2023–2026). Ver a página de cada PCDT.'
    if i['id'] == 'SCTIE-041': i['dado'] = 'ceaf_pcdt_med'; i['obs'] = 'Usuários por PCDT e medicamento, Brasil, 2023–2026 (página de cada PCDT e de cada medicamento). Por UF ainda não incluído no Painel.'
    if aquis and i['id'] in ('SCTIE-024', 'SCTIE-025', 'SCTIE-026'):
        i['situacao'] = 'com_dados'; i['dado'] = 'aq:' + {'SCTIE-024': 'CGAFB', 'SCTIE-025': 'CGCEAF', 'SCTIE-026': 'CGAFME'}[i['id']]
        i['obs'] = 'Itens distintos comprados pela unidade da SCTIE (painel de Aquisições, ComprasGov), por ano de assinatura. Conferir com a área.'
    if aquis and i['id'] == 'SCTIE-118':
        i['situacao'] = 'parcial'; i['dado'] = 'aq:pdp'; i['obs'] = 'Participação no valor das compras de itens marcados como PDP (painel de Aquisições). A ficha pede produtos PDP em fase III: conferir com o DECIS.'
    if i['id'] == 'SCTIE-039': i['obs'] = 'Usuários por medicamento, 2023–2026 (extração DBDMBNAFAR). Ver busca por medicamento.'

# ---- fontes: extração, período e acesso separados (sem inventar: "não informada" quando não há registro)
FONTES = [
 {'id': 'boletim', 'nome': 'DBDMPOPFARMA · dados anuais do Farmácia Popular', 'extracao': '06/11/2026', 'atualizado': '01/12/2026', 'periodo': '2022 a 2025 (anos completos); 2026: janeiro a outubro', 'acesso': 'Base interna do DAF', 'link': ''},
 {'id': 'lista', 'nome': 'DBDMPOPFARMA · farmácias participantes (cadastro filtrado pela lista oficial do gov.br)', 'extracao': f'{EXTRACAO_BR} (cadastro); lista oficial de {LISTA_BR}', 'atualizado': PUBLICACAO_BR, 'periodo': f'Farmácias da lista oficial de {LISTA_BR}, com município no cadastro de {EXTRACAO_BR}', 'dataLista': LISTA_BR, 'dataCadastro': EXTRACAO_BR, 'acesso': 'Base interna do DAF; lista oficial pública', 'link': 'https://www.gov.br/saude/pt-br/composicao/sectics/farmacia-popular/publicacoes/farmacias-participante-do-programa-farmacia-popular/view'},
 {'id': 'cadastro', 'nome': 'DBDMPOPFARMA · cadastro de farmácias', 'extracao': EXTRACAO_BR, 'atualizado': PUBLICACAO_BR, 'periodo': f'Posição em {EXTRACAO_BR}', 'acesso': 'Base interna do DAF', 'link': ''},
 {'id': 'oracle', 'nome': 'DBDMPOPFARMA · pessoas atendidas por mês', 'extracao': EXTRACAO_BR, 'atualizado': PUBLICACAO_BR, 'periodo': f'Mensal, janeiro/2023 a {MES_EXTRACAO}/{ANO_EXTRACAO}', 'acesso': 'Base interna do DAF', 'link': ''},
 {'id': 'dbdmbnafar', 'nome': 'Extração DBDMBNAFAR · CEAF', 'extracao': '30/11/2026', 'atualizado': '01/12/2026', 'periodo': '2023 a 2025 (anos completos); 2026: janeiro a setembro', 'acesso': 'Base interna do DAF', 'link': ''},
 {'id': 'pcdt', 'nome': 'Extração DAF · CEAF por PCDT e por faixa etária', 'extracao': '22/09/2026 (data do arquivo)', 'periodo': '2020 a 2025 (anos completos); 2026 parcial, mês de corte não identificado', 'acesso': 'Base interna do DAF', 'link': ''},
 {'id': 'aquis', 'nome': 'Painel de Aquisições centralizadas (ComprasGov) · consulta SQL Lab', 'extracao': '30/11/2026 (data da consulta)', 'periodo': 'Ano de assinatura do contrato, 2022 a 2026; 2026 até a data da consulta', 'acesso': 'DataHub / Superset (interno)', 'link': ''},
 {'id': 'cesaf', 'nome': 'Planilha de envios CESAF (GAIA)', 'extracao': 'não informada na planilha', 'periodo': '3º trimestre de 2026 (julho a setembro)', 'acesso': 'Planilha interna do DAF', 'link': ''},
 {'id': 'dgits', 'nome': 'Série anual DGITS/Conitec', 'extracao': 'não informada (arquivo recebido)', 'periodo': '2022 a 2025 (anos completos)', 'acesso': 'Arquivo recebido do DGITS', 'link': ''},
 {'id': 'qualifar', 'nome': 'Qualifar-SUS · habilitação de municípios (banco do DATASUS)', 'extracao': '30/11/2026', 'atualizado': '01/12/2026', 'periodo': 'Habilitações de 2012 a 2019 (última em 19/12/2019)', 'acesso': 'Base interna (DATASUS)', 'link': ''},
 {'id': 'popfarma', 'nome': 'DBDMPOPFARMA · pessoas, mulheres e Bolsa Família', 'extracao': EXTRACAO_BR, 'atualizado': PUBLICACAO_BR, 'periodo': f'Competência {MES_EXTRACAO}/{ANO_EXTRACAO}; ano {ANO_EXTRACAO} até {MES_EXTRACAO}; acumulado desde janeiro/2023', 'acesso': 'Base interna do DAF', 'link': ''},
 {'id': 'conitec', 'nome': 'Páginas públicas da Conitec (painéis e listas compilados em planilha)', 'extracao': '29/10/2026', 'periodo': '2012 a 2026; PCDT em andamento: posição em 29/10/2026', 'acesso': 'Pública', 'link': 'https://www.gov.br/conitec/pt-br/protocolos-clinicos-e-diretrizes-terapeuticas/pcdt-em-elaboracao'},
 {'id': 'oracle_daf', 'nome': 'DBDMPOPFARMA · patologias e dignidade menstrual', 'extracao': EXTRACAO_BR, 'atualizado': PUBLICACAO_BR, 'periodo': f'Patologias: 2023 a {int(ANO_EXTRACAO) - 1} e {ANO_EXTRACAO} (jan–{MES_EXTRACAO}); absorventes: {MES_EXTRACAO}/{ANO_EXTRACAO} comparado a {MES_EXTRACAO}/{int(ANO_EXTRACAO) - 1}', 'acesso': 'Base interna do DAF', 'link': ''},
 {'id': 'siplam', 'nome': 'Monitoramento das metas do DECIT no SIPLAM', 'extracao': '01/12/2026 (consolidação recebida do DECIT)', 'atualizado': '01/12/2026', 'periodo': 'Metas anuais 2024 a 2027; realizado acumulado até outubro/2026', 'acesso': 'SIPLAM (interno)', 'link': ''},
 {'id': 'ibge', 'nome': 'População IBGE 2026 (estimativa) · tabela do painel', 'extracao': '16/11/2026 (consulta SQL Lab)', 'periodo': 'Estimativa populacional 2026', 'acesso': 'IBGE, via DataHub', 'link': 'https://www.ibge.gov.br/estatisticas/sociais/populacao/9103-estimativas-de-populacao.html'},
 {'id': 'geoportal', 'nome': 'Geoportal do DF · limites das 37 Regiões Administrativas', 'extracao': 'novembro/2026 (download)', 'periodo': 'Limites vigentes no download', 'acesso': 'Pública', 'link': 'https://www.geoservicos.ide.df.gov.br/'},
 {'id': 'malha', 'nome': 'Contorno dos municípios (IBGE, via geodata-br)', 'extracao': '16/11/2026 (download)', 'periodo': 'Malha municipal', 'acesso': 'Pública', 'link': 'https://github.com/tbrugz/geodata-br'},
 {'id': 'rotas', 'nome': 'Distância por estrada · OpenRouteService (OpenStreetMap)', 'extracao': 'cálculo de 16/11/2026', 'periodo': 'Malha viária no momento do cálculo', 'acesso': 'Pública (API)', 'link': 'https://openrouteservice.org/'}]
for f_ in FONTES: f_['data'] = f_['extracao']  # compatibilidade com telas antigas

# ---- metadados centrais de cada indicador (disponibilidade NO SITE, validação, período, metodologia COMAV)
import difflib, openpyxl as _ox
def _nn(x): return re.sub(r'[^a-z0-9 ]', '', re.sub(r'\s+', ' ', ''.join(c for c in unicodedata.normalize('NFD', str(x or '').lower()) if unicodedata.category(c) != 'Mn'))).strip()
_COMAV = {}
if os.path.exists(P('comav_indicadores.xlsx')):
    _rows = list(_ox.load_workbook(P('comav_indicadores.xlsx'), read_only=True, data_only=True)['2ª Análise Comav  (2)'].iter_rows(values_only=True))[3:]
    for r in _rows:
        for c in (4, 5):
            if r[c]: _COMAV[_nn(r[c])] = r
def _comav(nome):
    k = _nn(nome); m = _COMAV.get(k) or (_COMAV[difflib.get_close_matches(k, list(_COMAV), 1, 0.9)[0]] if difflib.get_close_matches(k, list(_COMAV), 1, 0.9) else None)
    if not m: return None
    t = lambda v: re.sub(r'\s+', ' ', str(v)).strip() if v not in (None, '') else ''
    return {'definicao': t(m[7]), 'formula': t(m[12]), 'formula_comav': t(m[13]), 'onde': t(m[14]), 'origem': t(m[15]), 'link': t(m[16]) if str(m[16] or '').startswith('http') else '',
            'link_txt': t(m[16]) if not str(m[16] or '').startswith('http') else '', 'fqi': t(m[18]) or t(m[17]), 'coord': t(m[3]), 'obs_comav': t(m[19])}
PER = {
 'pfpb_pessoas': ('Anos completos 2022 a 2025; 2026 = acumulado de janeiro a outubro. Série mensal: janeiro/2023 a outubro/2026.', 'pessoas atendidas', 'Brasil e UF'),
 'cond': ('Anos completos 2022 a 2025; 2026 = acumulado de janeiro a outubro.', 'pessoas atendidas', 'Brasil'),
 'absorventes': ('2024 e 2025 (anos completos); 2026 = acumulado de janeiro a outubro.', 'pessoas atendidas', 'Brasil e UF'),
 'municipios': (f'Lista oficial de {LISTA_BR}. A série anual usa o boletim do Farmácia Popular.', 'municípios', 'Brasil, UF e município'),
 'municipios_regiao': ('2022 a 2025; 2026 = janeiro a outubro.', 'municípios', 'Região'),
 'municipios_uf': (f'Lista oficial de {LISTA_BR}.', 'municípios', 'UF'),
 'farmacias': (f'Lista oficial de {LISTA_BR}. A série anual usa o boletim do Farmácia Popular.', 'farmácias', 'Brasil, UF e município'),
 'farmacias_municipio': (f'Lista oficial de {LISTA_BR}.', 'farmácias', 'Município'),
 'ceaf': ('Anos completos 2023 a 2025; 2026: janeiro a agosto completos e setembro parcial (extração de 03/11/2026).', 'usuários (pessoas distintas no ano)', 'Brasil e UF'),
 'ceaf_medicamento': ('Anos completos 2023 a 2025; 2026: janeiro a agosto completos e setembro parcial (extração de 03/11/2026).', 'usuários (pessoas distintas no ano)', 'Brasil'),
 'ceaf_med_uf': ('Anos completos 2023 a 2025; 2026: janeiro a agosto completos e setembro parcial (extração de 03/11/2026).', 'usuários (pessoas distintas no ano)', 'Brasil e UF'),
 'ceaf_pcdt': ('Anos completos 2020 a 2025; 2026 parcial, mês de corte não identificado (arquivo de 22/09/2026).', 'soma das contagens de usuários por UF', 'Brasil'),
 'ceaf_pcdt_uf': ('UF: 2023 a 2025 completos; 2026: janeiro a agosto completos e setembro parcial (extração de 03/11/2026).', 'pessoas distintas por UF, somadas para o Brasil', 'Brasil e UF'),
 'ceaf_pcdt_med': ('Anos completos 2023 a 2025; 2026: janeiro a agosto completos e setembro parcial (extração de 03/11/2026).', 'usuários (pessoas distintas no ano)', 'Brasil'),
 'cesaf': ('3º trimestre de 2026 (julho a setembro). Não há outro período para comparação.', 'tratamentos enviados', 'Brasil e UF'),
 'decit': ('Meta anual; realizado acumulado até outubro/2026. Anos anteriores: 2024 e 2025.', 'conforme a meta', 'Brasil'),
 'dgits': ('Anos completos 2022 a 2025.', 'quantidade no ano', 'Brasil'),
 'aq': ('Ano de assinatura do contrato, 2022 a 2025 completos; 2026 até 30/11/2026 (data da consulta).', 'itens / valor contratado', 'Brasil (compra centralizada)'),
}
def _per(d):
    d = d or ''
    if d == 'pfpb_bf':
        ano, mes = competencia(_bf['comp'])
        return (f'Competência {mes[:3]}/{ano}; {ano} de jan a {mes[:3]}/{ano}; acumulado desde 07/06/2023.', 'pessoas (CPFs distintos no período)', 'Brasil')
    if d == 'pfpb_hd':
        return (f'Anos completos 2023 a {int(ANO_EXTRACAO) - 1}; {ANO_EXTRACAO}: janeiro a {MES_EXTRACAO} (extração de {EXTRACAO_BR}).', 'pessoas (CPFs distintos no ano)', 'Brasil')
    if d == 'pdm_mun':
        rotulos = [f'{mes[:3]}/{ano}' for ano, mes in map(competencia, sorted(_pdm))]
        rotulo = ('Competências ' + ', '.join(rotulos[:-1]) + ' e ' + rotulos[-1]) if len(rotulos) > 1 else 'Competência ' + rotulos[0]
        return (rotulo + '.', '% de municípios da UF', 'UF e Brasil, quando todas as UFs têm dados')
    if d.startswith('conitec:'): return (('Posição em 29/10/2026 (sem histórico).' if d != 'conitec:1' else 'Anos 2012 a 2025 completos; 2026 até 29/10/2026.'), 'documentos', 'Brasil')
    if d == 'qualifar': return ('Habilitações de 2012 a 2019 (última em 19/12/2019); acumulado.', 'municípios habilitados', 'Brasil e UF')
    for k in ('pfpb_pessoas', 'absorventes', 'municipios_regiao', 'municipios_uf', 'municipios', 'farmacias_municipio', 'farmacias', 'ceaf_medicamento', 'ceaf_med_uf', 'ceaf_pcdt_med', 'ceaf_pcdt_uf', 'ceaf_pcdt'):
        if d == k: return PER[k]
    for k in ('cond', 'ceaf', 'cesaf', 'decit', 'dgits', 'aq'):
        if d.startswith(k + ':'): return PER[k]
    return None
# disponibilidade calculada pelo que o SITE mostra (não pelo status herdado do painel)
for i in indicadores:
    if i['id'] == 'SCTIE-040': i['dado'] = 'ceaf_med_uf'
    if i['id'] == 'SCTIE-028': i['dado'] = 'qualifar'
    _novo = {'SCTIE-103': 'pfpb_bf', 'SCTIE-110': 'pfpb_hd', 'SCTIE-116': 'pdm_mun', 'SCTIE-001': 'conitec:1', 'SCTIE-009': 'conitec:7', 'SCTIE-010': 'conitec:8', 'SCTIE-011': 'conitec:9', 'SCTIE-012': 'conitec:10'}
    if i['id'] in _novo: i['dado'] = _novo[i['id']]
FALTA = {
 'SCTIE-001': 'Aproximação feita a partir das páginas públicas da Conitec: consultas públicas de PCDT, Diretrizes Brasileiras e Protocolos de Uso abertas no ano. Falta a área confirmar o critério de "diretriz submetida".',
 'SCTIE-012': 'Interpretação a confirmar: conta os documentos com status "Aprovado*" no painel da Conitec (aprovados e enviados à Secretaria responsável). Só a posição atual; sem histórico.',
 'SCTIE-116': 'Numerador: municípios com beneficiárias de absorventes no mês (município de atendimento). Falta a área confirmar o território (atendimento ou residência), o denominador e a vigência; o site usa o total de municípios da UF.',
 'SCTIE-028': 'O site mostra só municípios habilitados (acumulado até a última habilitação, 19/12/2019). Faltam: estados e DF (não constam no arquivo); confirmação de que as habilitações são do eixo estrutura; habilitações após 2019, se houver (fonte oficial da ficha: SIPLAM); data de extração. 2012 e 2013 têm 453 municípios cada, com portarias diferentes: conferir com o DAF.',
 'SCTIE-041': 'Falta o recorte por UF: o site mostra PCDT × medicamento só para o Brasil, por ano. A extração por UF existe no Drive (ceaf_pcdt_medicamento_uf_ano.csv), mas ainda não foi incorporada.',
 'SCTIE-118': 'O site mostra a participação de todos os itens marcados como PDP nas compras. A ficha pede apenas produtos PDP em fase III: falta a lista de produtos em fase III para aplicar o filtro.',
}
SEM_NO_SITE = {
 'SCTIE-101': 'Sem valor próprio no site. O site mostra o SCTIE-102 (pessoas atendidas pelo PFPB); falta o DAF confirmar se o 101 é o mesmo indicador.',
}
def _metadados_indicadores(indicadores):
    for i in indicadores:
        m = _comav(i['nome']); per = _per(i['dado'])
        if i['id'] in SEM_NO_SITE: disp, falta = 'sem_dados', SEM_NO_SITE[i['id']]
        elif i['id'] in FALTA and i['dado']: disp, falta = 'parcial', FALTA[i['id']]
        elif i['dado']: disp, falta = 'completo', ''
        else: disp, falta = 'sem_dados', f'Nenhum dado recebido pelo Painel até {PUBLICACAO_BR}.'
        i['meta'] = {'disp': disp, 'falta': falta, 'periodo': per[0] if per else '', 'unidade': per[1] if per else '', 'cobertura': per[2] if per else '',
                     'comav': m, 'painel_superset': i['situacao'], 'obs_painel': i['obs']}
        i['situacao'] = {'completo': 'com_dados', 'parcial': 'parcial', 'sem_dados': 'sem_dados'}[disp]  # compatibilidade
        i['obs'] = falta or (per[0] if per else i['obs'])


mapa = json.load(open(P('brasil_uf_svg.json'), encoding='utf-8'))
# Qualifar-SUS: municípios habilitados (S), por ano de habilitação e UF; ignora municípios extintos/transferidos (nenhum habilitado)
_q = [r for r in csv.DictReader(open(P('qualifar_municipios_datasus.csv'), encoding='utf-8-sig'), delimiter=';') if r['ST_HABILITADO_QUALIFARSUS'] == 'S']
qualifar = {'total': len(_q), 'ultima': max(r['DT_HABILITACAO_QUALIFARSUS'] for r in _q)[:10], 'ano': {}, 'uf': {}}
for r in _q:
    a = r['DT_HABILITACAO_QUALIFARSUS'][:4]; qualifar['ano'][a] = qualifar['ano'].get(a, 0) + 1; qualifar['uf'][r['SG_UF']] = qualifar['uf'].get(r['SG_UF'], 0) + 1
# PFPB: mulheres atendidas (não é indicador oficial) e total de pessoas da mesma consulta
import openpyxl as _ox
def _pf(nome):
    with open(EXT(nome), encoding='utf-8-sig') as arquivo:
        linhas = csv.reader(arquivo, delimiter=';')
        next(linhas, None)
        r = next(linhas, None)
    if not r or len(r) < 4 or r[0].replace('-', '') != COMPETENCIA:
        raise ValueError(f'{nome}: competência ausente ou incompatível com o manifesto.')
    return {'comp': COMPETENCIA, 'mes': int(r[1]), 'acum': int(r[2]), 'ano': int(r[3])}
pfpb_mulheres = {'mulheres': _pf(f'pfpb_mulheres_atendidas_{COMPETENCIA}.csv'), 'total': _pf(f'pfpb_pessoas_atendidas_{COMPETENCIA}.csv')}
# novos: Bolsa Família (SCTIE-103), hipertensão e diabetes (110), absorventes por município (116), Conitec (001, 009–012)
_bf = _pf(f'pfpb_bolsa_familia_{COMPETENCIA}.csv')
_hd = {}
for _r in csv.DictReader(open(EXT(f'pfpb_patologias_anual_202301_{COMPETENCIA}.csv'), encoding='utf-8-sig'), delimiter=';'):
    _hd[_r['PERIODO_REFERENCIA'][:4]] = int(_r['QTD_HIPERTENSAO_DIABETES'])
_pdm = {}
for _r in csv.DictReader(open(EXT(f'pdm_municipios_202301_{COMPETENCIA}.csv'), encoding='utf-8-sig'), delimiter=';'):
    _pdm.setdefault(_r['PERIODO_REFERENCIA'][:7], {})[_r['UF']] = int(_r['MUNICIPIOS_COM_BENEFICIARIAS'])
if not _pdm:
    raise ValueError('A extração de dignidade menstrual municipal está vazia.')
_ul = max(_pdm)
_pdm = {m: _pdm[m] for m in (f'{int(_ul[:4]) - 1}{_ul[4:]}', _ul) if m in _pdm}
_metadados_indicadores(indicadores)
_c = collections.Counter((i['dep'], i['meta']['disp']) for i in indicadores)
print('disponibilidade no site:', {d: {k: _c[(d, k)] for k in ('completo', 'parcial', 'sem_dados')} for d in ('DAF', 'DECIT', 'DECIS', 'DGITS')}, '| com metodologia COMAV:', sum(1 for i in indicadores if i['meta']['comav']))
_cw = list(_ox.load_workbook(P('conitec_indicadores_dgits_20261029.xlsx'), read_only=True, data_only=True)['Resumo'].iter_rows(values_only=True))
_ch = _cw[2]; conitec = {}
for _r in _cw[3:14]:
    conitec[str(_r[0])] = {'nome': _r[1], 'serie': {str(_ch[k]): _r[k] for k in range(5, 20) if isinstance(_r[k], (int, float))}, 'posicao': _r[20] if isinstance(_r[20], (int, float)) else None, 'como': _r[22]}
_fu = [r for r in _cad_rows if r['ST_FUNCIONAMENTO'] == 'S']
cad_func = {'data': EXTRACAO_BR, 'farmacias': len(_fu), 'municipios': len({r['CO_MUNICIPIO_IBGE'][:6] for r in _fu}), 'gov_no_cadastro': len(_mun_por_cnpj)}
base = {'atualizado_em': PUBLICACAO_BR, 'gerado_em': date.today().strftime('%d/%m/%Y'), 'leitura_em': '13/11/2026', 'fontes': FONTES, 'uf': uf, 'regioes': REG, 'ceaf_brasil': ceaf_br, 'medicamentos': medicamentos,
        'municipios': municipios, 'qualifar': qualifar, 'cad_func': cad_func, 'pfpb_mulheres': pfpb_mulheres, 'pfpb_bf': _bf, 'pfpb_hd': _hd, 'pdm_mun': _pdm, 'conitec': conitec, 'pcdts': pcdts, 'municipios_sem_farmacia': sem, 'municipios_menor_taxa': menor, 'df_ras': df_ras, 'pfpb_mensal': pfpb_mensal, 'dgits': dg, 'cesaf': cesaf, 'cesaf_det': cesaf_det, 'aquisicoes': aquis, 'decit': decit,
        'boletim': BOL, 'indicadores': indicadores, 'mapa_uf': mapa}
os.makedirs(os.path.dirname(OUT) or '.', exist_ok=True)
# distâncias por estrada (scripts/calcular_distancias.py): um arquivo por UF em data/rotas/, carregado sob demanda
if os.path.exists(P('distancias_estrada.json')):
    _rt = json.load(open(P('distancias_estrada.json'), encoding='utf-8')); _uf_de = {m[0]: m[2] for m in municipios}; _por = collections.defaultdict(dict)
    for o, d in _rt.items(): _por[_uf_de.get(o, 'XX')][o] = d
    _dir = os.path.join(os.path.dirname(OUT) or '.', 'rotas'); os.makedirs(_dir, exist_ok=True)
    for u_ in uf: _por.setdefault(u_, {})
    for u_, d in _por.items():
        open(os.path.join(_dir, u_ + '.js'), 'w', encoding='utf-8').write('window.ROTAS=window.ROTAS||{};window.ROTAS.' + u_ + '=' + json.dumps(d, separators=(',', ':')) + ';\n')
    print('rotas por estrada:', len(_rt), 'municípios em', len(_por), 'arquivos')
open(OUT, 'w', encoding='utf-8').write('/* Painel SCTIE · base de dados gerada por scripts/gerar_base.py em ' + date.today().strftime('%d/%m/%Y') + '. */\nwindow.BASE = ' + json.dumps(base, ensure_ascii=False, separators=(',', ':')) + ';\n')
print('ok', OUT, os.path.getsize(OUT), 'bytes | UFs', len(uf), '| medicamentos', len(medicamentos), '| indicadores', len(indicadores),
      '| conflitos CEAF', sum(1 for u in uf.values() for a in u.get('ceaf', {}).values() if a['conflito']))
