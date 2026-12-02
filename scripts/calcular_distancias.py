"""Atualiza as distâncias de carro entre sedes municipais via OpenRouteService.

Os candidatos são as oito sedes mais próximas em linha reta e, para sedes sem
farmácia, até cinco sedes adicionais com farmácia. Execute uma instância por
arquivo de saída. Use um novo arquivo se as coordenadas das sedes mudarem.
"""

import argparse
from http.client import HTTPException
import json
import math
import os
from pathlib import Path
import sys
import tempfile
import time
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

URL = 'https://api.openrouteservice.org/v2/matrix/driving-car'
MAX_ELEMENTOS = 3400
TENTATIVAS = 5


class CotaEsgotada(RuntimeError):
    pass


def km(origem, destino):
    lat_origem, lon_origem = map(math.radians, origem)
    lat_destino, lon_destino = map(math.radians, destino)
    h = math.sin((lat_destino - lat_origem) / 2) ** 2
    h += math.cos(lat_origem) * math.cos(lat_destino) * math.sin((lon_destino - lon_origem) / 2) ** 2
    return 12742 * math.asin(math.sqrt(min(1, h)))


def matriz(locais, origens, destinos, chave):
    corpo = {
        'locations': locais,
        'sources': origens,
        'destinations': destinos,
        'metrics': ['distance', 'duration'],
        'units': 'km',
    }
    requisicao = Request(
        URL, data=json.dumps(corpo).encode(), method='POST',
        headers={'Content-Type': 'application/json', 'Authorization': chave},
    )
    for tentativa in range(1, TENTATIVAS + 1):
        try:
            with urlopen(requisicao, timeout=120) as resposta:
                return json.load(resposta)
        except HTTPError as erro:
            espera = erro.headers.get('Retry-After', '') if erro.headers else ''
            cota = erro.code == 403 and erro.fp is not None and b'quota' in erro.read(8192).lower()
            erro.close()
            if cota:
                raise CotaEsgotada('OpenRouteService informou que a cota foi esgotada.') from erro
            if erro.code == 429:
                if tentativa == TENTATIVAS:
                    raise CotaEsgotada('OpenRouteService manteve o limite de requisições (HTTP 429).') from erro
                time.sleep(min(120, int(espera)) if espera.isdecimal() and len(espera) < 5 else 30 * tentativa)
            elif 500 <= erro.code < 600 and tentativa < TENTATIVAS:
                time.sleep(10 * tentativa)
            else:
                raise RuntimeError(f'OpenRouteService retornou HTTP {erro.code}.') from erro
        except (URLError, OSError, HTTPException) as erro:
            if tentativa == TENTATIVAS:
                raise RuntimeError('Não foi possível conectar ao OpenRouteService.') from erro
            time.sleep(10 * tentativa)


def le_base(caminho):
    texto = caminho.read_text(encoding='utf-8-sig')
    _, prefixo, dados = texto.partition('window.BASE = ')
    return json.loads(dados.strip().removesuffix(';') if prefixo else texto)


def calcula_pedidos(municipios, posicoes, resultados, ufs, recalcular_sem_rota):
    pedidos = {}
    for codigo, _, uf, farmacias, *_ in municipios:
        if ufs and uf not in ufs:
            continue
        vizinhos = sorted(
            (m for m in municipios if m[0] != codigo),
            key=lambda m: km(posicoes[codigo], posicoes[m[0]]),
        )
        candidatos = [m[0] for m in vizinhos[:8]]
        if not farmacias:
            candidatos += [m[0] for m in vizinhos if m[3]][:5]
        anteriores = resultados.get(codigo, {})
        pendentes = [
            destino for destino in dict.fromkeys(candidatos)
            if destino not in anteriores or (recalcular_sem_rota and anteriores[destino] is None)
        ]
        if pendentes:
            pedidos[codigo] = pendentes
    return pedidos


def gravar_resultados(saida, resultados):
    temporario = None
    try:
        with tempfile.NamedTemporaryFile(mode='w', encoding='utf-8', dir=saida.parent, delete=False) as arquivo:
            temporario = Path(arquivo.name)
            json.dump(resultados, arquivo, separators=(',', ':'))
            arquivo.flush()
            os.fsync(arquivo.fileno())
        temporario.replace(saida)
    finally:
        if temporario is not None:
            temporario.unlink(missing_ok=True)


def medicoes(payload, total_origens, total_destinos):
    if not isinstance(payload, dict):
        raise RuntimeError('Resposta inválida do OpenRouteService: matriz ausente.')
    distancias = payload.get('distances')
    duracoes = payload.get('durations')
    for matriz_recebida in (distancias, duracoes):
        if (not isinstance(matriz_recebida, list) or len(matriz_recebida) != total_origens
                or any(not isinstance(linha, list) or len(linha) != total_destinos for linha in matriz_recebida)):
            raise RuntimeError('Resposta inválida do OpenRouteService: dimensões inesperadas.')
    saida = []
    for linha_distancias, linha_duracoes in zip(distancias, duracoes):
        linha = []
        for distancia, duracao in zip(linha_distancias, linha_duracoes):
            if distancia is None and duracao is None:
                linha.append(None)
                continue
            if not all(type(valor) in (int, float) and math.isfinite(valor) and valor >= 0 for valor in (distancia, duracao)):
                raise RuntimeError('Resposta inválida do OpenRouteService: distância ou duração inconsistente.')
            linha.append([round(distancia, 1), round(duracao / 3600, 2)])
        saida.append(linha)
    return saida


def calcula_lotes(pedidos, posicoes, resultados, saida, chave):
    origens = sorted(pedidos, key=lambda codigo: (round(posicoes[codigo][0]), posicoes[codigo][1]))
    lote, destinos_lote = [], set()
    for origem in origens:
        destinos = set(pedidos[origem])
        if lote and (len(lote) + 1) * len(destinos_lote | destinos) > MAX_ELEMENTOS:
            calcula_lote(lote, pedidos, posicoes, resultados, saida, chave)
            time.sleep(3)
            lote, destinos_lote = [], set()
        lote.append(origem)
        destinos_lote.update(destinos)
    if lote:
        calcula_lote(lote, pedidos, posicoes, resultados, saida, chave)


def calcula_lote(lote, pedidos, posicoes, resultados, saida, chave):
    destinos = list(dict.fromkeys(destino for origem in lote for destino in pedidos[origem]))
    indices = {codigo: indice for indice, codigo in enumerate(destinos)}
    locais = [[posicoes[codigo][1], posicoes[codigo][0]] for codigo in lote + destinos]
    payload = matriz(locais, list(range(len(lote))), list(range(len(lote), len(locais))), chave)
    valores = medicoes(payload, len(lote), len(destinos))
    for indice, origem in enumerate(lote):
        resultados.setdefault(origem, {}).update({
            destino: valores[indice][indices[destino]] for destino in pedidos[origem]
        })
    gravar_resultados(saida, resultados)
    print(f'Lote gravado: {len(lote)} origens × {len(destinos)} destinos.', flush=True)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--recalcular-sem-rota', action='store_true', help='Reconsulta os pares gravados como sem rota.')
    parser.add_argument('base', type=Path, help='Base no formato JSON ou window.BASE.')
    parser.add_argument('saida', type=Path, help='Arquivo JSON a atualizar.')
    parser.add_argument('ufs', nargs='*', help='Siglas das UFs de origem. Por padrão, todas.')
    args = parser.parse_args(argv)

    try:
        base = le_base(args.base)
        registros = base.get('municipios') if isinstance(base, dict) else None
        if not isinstance(registros, list) or any(not isinstance(m, list) or len(m) < 7 for m in registros):
            raise ValueError('Base inválida: era esperada a lista de municípios com coordenadas.')
        municipios = [m for m in registros if m[5] is not None and m[6] is not None]
        if any(type(v) not in (int, float) or not math.isfinite(v) for m in municipios for v in m[5:7]):
            raise ValueError('Base inválida: as coordenadas devem ser números finitos.')
        posicoes = {m[0]: (m[5], m[6]) for m in municipios}
        resultados = json.loads(args.saida.read_text(encoding='utf-8')) if args.saida.exists() else {}
        if not isinstance(resultados, dict) or any(not isinstance(linha, dict) for linha in resultados.values()):
            raise ValueError('Arquivo de rotas inválido: era esperado um objeto de origens e destinos.')
        pedidos = calcula_pedidos(municipios, posicoes, resultados, {uf.upper() for uf in args.ufs}, args.recalcular_sem_rota)
        if pedidos:
            chave = os.environ.get('OPENROUTESERVICE_API_KEY', '').strip()
            if not chave:
                raise RuntimeError('Defina OPENROUTESERVICE_API_KEY para consultar as rotas pendentes.')
            print(f'{len(pedidos)} municípios com rotas pendentes.', flush=True)
            calcula_lotes(pedidos, posicoes, resultados, args.saida, chave)
    except CotaEsgotada as erro:
        print(f'{erro} Execute o mesmo comando mais tarde para retomar.', file=sys.stderr)
        return 3
    except (OSError, ValueError, RuntimeError) as erro:
        print(f'Não foi possível atualizar as rotas: {erro}', file=sys.stderr)
        return 1
    print(f'{len(resultados)} municípios têm resultados gravados.', flush=True)
    return 0


if __name__ == '__main__':
    sys.exit(main())
