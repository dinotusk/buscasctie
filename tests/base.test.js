import assert from "node:assert/strict";
import {afterEach, beforeEach, test} from "node:test";
import {montaBase, ARQ_ESTADO, ARQ_AJUSTES} from "../api/_lib/dados.js";
import {lerArquivoBase, publicar} from "../scripts/publicar_base.js";
import {criaSessao, cookieSessao} from "../api/_lib/sessao.js";
import baseHttp from "../api/base.js";
import gestao from "../api/gestao/ajustes.js";

const memoria = new Map();
let etag;
let cookie;

function amostra(farmacias = 8) {
  const serie = [10, 11, 12, 13, 14];
  const usuariosCeaf = {total: 3};
  return {
    fontes: [{id: "fonte-local", nome: "Fonte sintética"}],
    indicadores: [{id: "teste", nome: "Indicador fictício", meta: {disp: "completo"}}],
    uf: {DF: {nome: "Distrito Federal", regiao: "Centro-Oeste", pop: 10, farmacias, mun_com_farmacia: 1, mun_total: 1, ceaf: {"2025": usuariosCeaf}}},
    regioes: {}, boletim: {
      anos: ["2022", "2023", "2024", "2025", "2026*"],
      pessoas: serie, repasse: serie, custo_pessoa_mes: serie, farmacias_participantes: serie, municipios: serie,
      condicoes: {}
    },
    ceaf_brasil: {"2023": usuariosCeaf, "2025": usuariosCeaf, "2026": usuariosCeaf},
    decit: {"4.01": {"2026": {}}, "4.02": {"2026": {}}, "4.03": {"2026": {}}},
    dgits: {DGITS_TEC: {}, DGITS_PAC: {}}, cesaf: {PROGRAMA_A: {}, PROGRAMA_B: {}, PROGRAMA_C: {}}, conitec: {},
    df_ras: {}, mapa_uf: {viewBox: "0 0 10 10", uf: {DF: "M0 0H1V1Z"}}, cad_func: {farmacias},
    municipios: [], medicamentos: [], pcdts: [],
    municipios_menor_taxa: [{municipio: "Município sintético", uf: "DF"}],
    municipios_sem_farmacia: [{municipio: "Município sintético", uf: "DF"}],
    pfpb_mensal: [["2026-10", 10]]
  };
}

beforeEach(async () => {
  process.env.SESSAO_SEGREDO = "segredo-isolado-para-testes-sinteticos";
  delete process.env.VERCEL_ENV;
  etag = 0;
  memoria.clear();
  globalThis.PAINEL_ARMAZEM = {
    async ler(caminho) {
      return structuredClone(memoria.get(caminho) ?? {dados: null, etag: null});
    },
    async gravar(caminho, dados, anterior) {
      const atual = memoria.get(caminho)?.etag ?? null;
      assert.equal(anterior, atual, "escrita concorrente");
      memoria.set(caminho, {dados: structuredClone(dados), etag: String(++etag)});
    }
  };
  const {sessao, token} = await criaSessao("gestor");
  cookie = cookieSessao(token).split(";")[0];
  await globalThis.PAINEL_ARMAZEM.gravar("controle/usuarios.json", {
    usuarios: [{usuario: "gestor", perfil: "atualizador", ativo: true, sessoes: [sessao]}]
  }, null);
});
afterEach(() => {
  delete globalThis.PAINEL_ARMAZEM;
});

function pedido(corpo) {
  return new Request("https://painel.test/api/gestao/ajustes?bloco=cad_func", {
    method: corpo ? "POST" : "GET",
    headers: {cookie, "content-type": "application/json"},
    body: corpo && JSON.stringify(corpo)
  });
}

test("a base institucional aceita JSON ou arquivo gerado e rejeita demonstrações", () => {
  const fonte = amostra();
  assert.deepEqual(lerArquivoBase(JSON.stringify(fonte)), fonte);
  assert.deepEqual(lerArquivoBase(`/* gerado */\nwindow.BASE = ${JSON.stringify(fonte)};\n`), fonte);
  assert.throws(() => lerArquivoBase(JSON.stringify({...fonte, exemplo: true})));
  assert.throws(() => lerArquivoBase("{}"));
});

test("repetir a publicação preserva versão e histórico; outro conteúdo muda a versão", async () => {
  const v1 = await publicar(amostra());
  const primeiroEstado = memoria.get(ARQ_ESTADO);
  assert.equal(await publicar(amostra()), v1);
  assert.deepEqual(memoria.get(ARQ_ESTADO), primeiroEstado);
  const v2 = await publicar(amostra(9));
  assert.notEqual(v1, v2);
  assert.equal((await montaBase()).cad_func.farmacias, 9);
  assert.equal(memoria.get(ARQ_ESTADO).dados.versoes.length, 2);
  await publicar(amostra());
  assert.equal((await montaBase()).versaoDados, v1);
});

test("falha na gravação de uma versão preserva a versão publicada", async () => {
  const versao = await publicar(amostra());
  globalThis.PAINEL_ARMAZEM.gravar = async () => { throw new Error("armazenamento indisponível"); };
  await assert.rejects(publicar(amostra(9)), /indisponível/);
  assert.equal((await montaBase()).versaoDados, versao);
});

test("uma edição incompleta não substitui a edição publicada", async () => {
  const versao = await publicar(amostra());
  const semBoletim = amostra(9);
  delete semBoletim.boletim.condicoes;
  await assert.rejects(publicar(semBoletim), /boletim/);
  const semContorno = amostra(9);
  delete semContorno.mapa_uf.uf.DF;
  await assert.rejects(publicar(semContorno), /contornos/);
  assert.equal((await montaBase()).versaoDados, versao);
});

test("uma versão ausente dá indisponibilidade e não usa cópia local", async () => {
  const requisicao = new Request("https://painel.test/api/base", {headers: {cookie}});
  await assert.rejects(montaBase());
  const v = await publicar(amostra());
  memoria.delete(`dados/versoes/${v}.json`);
  await assert.rejects(montaBase());
  assert.equal((await baseHttp.fetch(requisicao)).status, 503);
});

test("ajustes valem na versão conferida, preservam a origem e aguardam revisão na próxima carga", async () => {
  const versao = await publicar(amostra());
  const edicao = {acao: "ajustar", bloco: "cad_func", caminho: ["farmacias"], valor: 12, motivo: "Conferência", versao};
  assert.equal((await gestao.fetch(pedido(edicao))).status, 200);
  assert.equal((await montaBase()).cad_func.farmacias, 12);
  assert.equal((await gestao.fetch(pedido({...edicao, valor: 14}))).status, 200);
  assert.equal((await montaBase()).ajustesManuais[0].original, 8);
  const segunda = await publicar(amostra(9));
  assert.equal((await montaBase()).cad_func.farmacias, 9);
  const historico = await (await gestao.fetch(pedido())).json();
  assert.equal(historico.versao, segunda);
  assert.equal(historico.ajustes[0].pendente, true);
  assert.equal(historico.campos[0].ajuste, null);
  assert.equal((await gestao.fetch(pedido(edicao))).status, 409);
  assert.equal((await gestao.fetch(pedido({...edicao, versao: segunda}))).status, 200);
  const ajustada = await montaBase();
  assert.equal(ajustada.cad_func.farmacias, 12);
  assert.equal(ajustada.ajustesManuais[0].original, 9);
  const {ajustes} = await (await gestao.fetch(pedido())).json();
  assert.equal((await gestao.fetch(pedido({acao: "desfazer", id: ajustes[0].id, versao: segunda}))).status, 200);
  assert.equal((await montaBase()).cad_func.farmacias, 9);
});

test("um ajuste legado sem a versão de origem permanece disponível para revisão", async () => {
  await publicar(amostra());
  await globalThis.PAINEL_ARMAZEM.gravar(ARQ_AJUSTES, {ajustes: [
    {id: "legado", bloco: "cad_func", caminho: ["farmacias"], ativo: true, valor: 12, original: 8}
  ]}, null);
  assert.equal((await montaBase()).cad_func.farmacias, 8);
  const {ajustes} = await (await gestao.fetch(pedido())).json();
  assert.equal(ajustes[0].pendente, true);
});

test("a reversão de uma edição restaura seus ajustes ativos sem misturá-los", async () => {
  const original = amostra();
  const versaoA = await publicar(original);
  const edicao = {acao: "ajustar", bloco: "cad_func", caminho: ["farmacias"], motivo: "Conferência"};
  assert.equal((await gestao.fetch(pedido({...edicao, valor: 12, versao: versaoA}))).status, 200);
  const versaoB = await publicar(amostra(9));
  assert.equal((await gestao.fetch(pedido({...edicao, valor: 15, versao: versaoB}))).status, 200);
  assert.equal((await montaBase()).cad_func.farmacias, 15);

  await publicar(original);
  assert.equal((await montaBase()).cad_func.farmacias, 12);
  const {ajustes} = await (await gestao.fetch(pedido())).json();
  assert.equal(ajustes.find((item) => item.versao === versaoB).pendente, true);
});

test("a base aceita a revalidação pelo ETag", async () => {
  await publicar(amostra());
  const url = "https://painel.test/api/base";
  const inicial = await baseHttp.fetch(new Request(url, {headers: {cookie}}));
  assert.equal(inicial.status, 200);
  const tag = inicial.headers.get("etag");
  assert.ok(tag);
  const condicional = await baseHttp.fetch(new Request(url, {headers: {cookie, "if-none-match": tag}}));
  assert.equal(condicional.status, 304);
});
