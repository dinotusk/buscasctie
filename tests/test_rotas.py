import io
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from urllib.error import HTTPError

from scripts import calcular_distancias as rotas


class TesteMatriz(unittest.TestCase):
    def test_envia_chave_e_tenta_novamente_apos_limite(self):
        limite = HTTPError(rotas.URL, 429, 'limite', {'Retry-After': '2'}, None)
        resposta = io.BytesIO(b'{"distances":[[8.24]],"durations":[[1800]]}')
        with patch.object(rotas, 'urlopen', side_effect=[limite, resposta]) as abrir:
            with patch.object(rotas.time, 'sleep') as espera:
                resultado = rotas.matriz([[0, 0]], [0], [0], 'chave-de-teste')
        self.assertEqual(rotas.medicoes(resultado, 1, 1), [[[8.2, 0.5]]])
        self.assertEqual(abrir.call_args.args[0].get_header('Authorization'), 'chave-de-teste')
        espera.assert_called_once_with(2)

    def test_falha_de_autorizacao_interrompe_a_consulta(self):
        negado = HTTPError(rotas.URL, 403, 'negado', {}, None)
        with patch.object(rotas, 'urlopen', side_effect=negado) as abrir:
            with self.assertRaisesRegex(RuntimeError, 'HTTP 403'):
                rotas.matriz([[0, 0]], [0], [0], 'chave-de-teste')
        abrir.assert_called_once()

    def test_exige_dimensoes_e_valores_compativeis(self):
        self.assertEqual(rotas.medicoes({'distances': [[None]], 'durations': [[None]]}, 1, 1), [[None]])
        for resposta in (
            {'distances': [], 'durations': [[None]]},
            {'distances': [[None]], 'durations': [[40]]},
            {'distances': [[-1]], 'durations': [[10]]},
        ):
            with self.subTest(resposta=resposta):
                with self.assertRaisesRegex(RuntimeError, 'Resposta inválida'):
                    rotas.medicoes(resposta, 1, 1)


class TesteRetomada(unittest.TestCase):
    def setUp(self):
        pasta = tempfile.TemporaryDirectory()
        self.addCleanup(pasta.cleanup)
        self.base = Path(pasta.name) / 'base.json'
        self.saida = Path(pasta.name) / 'rotas.json'
        self.base.write_text(json.dumps({'municipios': [
            ['1', 'Sede A', 'DF', 0, 1000, 0, 0],
            ['2', 'Sede B', 'DF', 1, 2000, 0, 0.1],
        ]}), encoding='utf-8')

    def executar(self, *opcoes):
        with patch.dict(rotas.os.environ, {'OPENROUTESERVICE_API_KEY': 'chave-de-teste'}):
            with patch.object(rotas.time, 'sleep'):
                with patch('sys.stdout', new_callable=io.StringIO), patch('sys.stderr', new_callable=io.StringIO):
                    return rotas.main([*opcoes, str(self.base), str(self.saida), 'DF'])

    def test_preserva_lote_concluido_e_retoma_apenas_pendencia(self):
        com_rota = {'distances': [[11]], 'durations': [[1800]]}
        sem_rota = {'distances': [[None]], 'durations': [[None]]}
        with patch.object(rotas, 'MAX_ELEMENTOS', 1):
            with patch.object(rotas, 'matriz', side_effect=[com_rota, RuntimeError('serviço indisponível')]):
                self.assertEqual(self.executar(), 1)
            self.assertEqual(json.loads(self.saida.read_text()), {'1': {'2': [11, 0.5]}})
            with patch.object(rotas, 'matriz', return_value=sem_rota) as matriz:
                self.assertEqual(self.executar(), 0)
                matriz.assert_called_once()
            self.assertEqual(json.loads(self.saida.read_text()), {'1': {'2': [11, 0.5]}, '2': {'1': None}})
            with patch.object(rotas, 'matriz', return_value=com_rota) as matriz:
                self.assertEqual(self.executar(), 0)
                matriz.assert_not_called()
                self.assertEqual(self.executar('--recalcular-sem-rota'), 0)
                matriz.assert_called_once()
            self.assertEqual(json.loads(self.saida.read_text()), {'1': {'2': [11, 0.5]}, '2': {'1': [11, 0.5]}})

    def test_resposta_com_erro_nao_altera_arquivo(self):
        self.saida.write_text('{"1":{"2":[11,0.5]}}', encoding='utf-8')
        anterior = self.saida.read_bytes()
        with patch.object(rotas, 'matriz', return_value={'distances': [[None]], 'durations': [[120]]}):
            self.assertEqual(self.executar(), 1)
        self.assertEqual(self.saida.read_bytes(), anterior)

    def test_cota_nao_grava_resultado_negativo(self):
        with patch.object(rotas, 'matriz', side_effect=rotas.CotaEsgotada('limite')):
            self.assertEqual(self.executar(), 3)
        self.assertFalse(self.saida.exists())

    def test_le_formato_legado_javascript(self):
        base_original = self.base.read_text()
        self.base.write_text(f'/* base sintética */\nwindow.BASE = {base_original};\n', encoding='utf-8')
        self.assertEqual(rotas.le_base(self.base), json.loads(base_original))


if __name__ == '__main__':
    unittest.main()
