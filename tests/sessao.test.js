import assert from "node:assert/strict";
import {afterEach, beforeEach, test} from "node:test";
import {autoriza} from "../api/_lib/autorizacao.js";
import {registra} from "../api/_lib/usuarios.js";
import registro from "../api/admin/registro.js";
import usuarios from "../api/admin/usuarios.js";
import entrar from "../api/entrar.js";
import eu from "../api/eu.js";
import sair from "../api/sair.js";
import middleware from "../middleware.js";

const origem = "https://painel.test";
const senhaInicial = "temporaria123";
const senhaPessoal = "senhaPessoal456";
let falhaNaLeitura;

beforeEach(() => {
  process.env.SESSAO_SEGREDO = "chave-de-teste-independente-do-deploy";
  process.env.ADMIN_INICIAL = "admin-teste";
  process.env.SITE_SENHA = senhaInicial;
  const arquivos = new Map();
  let versao = 0;
  falhaNaLeitura = () => false;
  globalThis.PAINEL_ARMAZEM = {
    async ler(caminho) {
      if (falhaNaLeitura(caminho)) {
        throw new Error("Armazenamento indisponível no teste");
      }
      return structuredClone(arquivos.get(caminho) || {dados: null, etag: null});
    },
    async gravar(caminho, dados, etag) {
      if ((arquivos.get(caminho)?.etag ?? null) !== etag) {
        throw new Error("Versão desatualizada");
      }
      arquivos.set(caminho, {dados: structuredClone(dados), etag: `"${++versao}"`});
    }
  };
});

afterEach(() => {
  delete globalThis.PAINEL_ARMAZEM;
  delete process.env.SESSAO_SEGREDO;
  delete process.env.ADMIN_INICIAL;
  delete process.env.SITE_SENHA;
});

function requisicao(caminho, {cookie, corpo, method = "GET"} = {}) {
  const headers = new Headers({accept: "text/html"});
  if (cookie) {
    headers.set("cookie", cookie);
  }
  if (method === "POST") {
    headers.set("origin", origem);
  }
  if (corpo && !(corpo instanceof URLSearchParams)) {
    headers.set("content-type", "application/json");
    corpo = JSON.stringify(corpo);
  }
  return new Request(`${origem}${caminho}`, {method, headers, body: corpo});
}

const cookieDa = (resposta) => resposta.headers.get("set-cookie").split(";")[0];
const login = (usuario, senha) => entrar.fetch(requisicao("/api/entrar", {method: "POST", corpo: new URLSearchParams({usuario, senha})}));
const conta = (cookie) => eu.fetch(requisicao("/api/eu", {cookie}));
const mudaSenha = (cookie, atual, nova) => eu.fetch(requisicao("/api/eu", {cookie, method: "POST", corpo: {atual, nova}}));

async function adminDaSessao() {
  const primeira = await login("admin-teste", senhaInicial);
  assert.equal(primeira.status, 303);
  const mudanca = await mudaSenha(cookieDa(primeira), senhaInicial, senhaPessoal);
  assert.equal(mudanca.status, 200);
  return cookieDa(mudanca);
}

test("a senha temporária dá acesso à conta e a troca abre uma nova sessão", async () => {
  const resposta = await login("admin-teste", senhaInicial);
  assert.equal(resposta.status, 303);
  assert.equal(resposta.headers.get("location"), "/#/conta");
  assert.match(resposta.headers.get("set-cookie"), /HttpOnly; Secure; SameSite=Lax/);
  const temporaria = cookieDa(resposta);
  assert.equal((await (await conta(temporaria)).json()).trocarSenha, true);
  const base = await autoriza(requisicao("/api/base", {cookie: temporaria}));
  assert.equal(base.codigo, "troca_senha");
  assert.equal((await usuarios.fetch(requisicao("/api/admin/usuarios", {cookie: temporaria}))).status, 403);
  assert.equal((await middleware(requisicao("/", {cookie: temporaria}))).headers.get("x-middleware-next"), "1");
  assert.equal((await middleware(requisicao("/data/mun/DF.js", {cookie: temporaria}))).status, 403);

  const troca = await mudaSenha(temporaria, senhaInicial, senhaPessoal);
  assert.equal(troca.status, 200);
  assert.equal((await conta(temporaria)).status, 401);
  const pessoal = cookieDa(troca);
  assert.equal((await (await conta(pessoal)).json()).trocarSenha, false);
  const lista = await (await usuarios.fetch(requisicao("/api/admin/usuarios", {cookie: pessoal}))).json();
  assert.equal(lista.usuarios[0].perfil, "administrador");
  assert.equal(Object.hasOwn(lista.usuarios[0], "sessoes"), false);
  assert.equal(Object.hasOwn(lista.usuarios[0], "senha"), false);
});

test("sair encerra apenas a sessão solicitada", async () => {
  const primeira = await adminDaSessao();
  const segunda = cookieDa(await login("admin-teste", senhaPessoal));
  const encerramento = await sair.fetch(requisicao("/api/sair", {cookie: primeira, method: "POST"}));
  assert.equal(encerramento.status, 303);
  assert.match(encerramento.headers.get("set-cookie"), /Max-Age=0/);
  assert.equal((await conta(primeira)).status, 401);
  assert.equal((await conta(segunda)).status, 200);

  const resposta = await registro.fetch(requisicao("/api/admin/registro?dias=1", {cookie: segunda}));
  const auditoria = await resposta.json();
  assert.ok(auditoria.eventos.some(({acao}) => acao === "saiu"));
});

test("a redefinição administrativa revoga as sessões do usuário", async () => {
  const admin = await adminDaSessao();
  const criar = await usuarios.fetch(requisicao("/api/admin/usuarios", {
    cookie: admin,
    method: "POST",
    corpo: {acao: "criar", usuario: "consulta-teste", perfil: "consulta"}
  }));
  assert.equal(criar.status, 200);
  const {senhaTemporaria} = await criar.json();
  const inicial = cookieDa(await login("consulta-teste", senhaTemporaria));
  const pessoal = cookieDa(await mudaSenha(inicial, senhaTemporaria, senhaPessoal));
  assert.equal((await conta(pessoal)).status, 200);
  const redefinir = await usuarios.fetch(requisicao("/api/admin/usuarios", {
    cookie: admin,
    method: "POST",
    corpo: {acao: "redefinir", usuario: "consulta-teste"}
  }));
  assert.equal(redefinir.status, 200);
  assert.equal((await conta(pessoal)).status, 401);
});

test("dados protegidos dependem de um cadastro disponível, e arquivos da interface não dependem dele", async () => {
  const cookie = await adminDaSessao();
  falhaNaLeitura = (caminho) => caminho.endsWith("controle/usuarios.json");
  assert.equal((await conta(cookie)).status, 503);
  assert.equal((await middleware(requisicao("/data/mun/DF.js", {cookie}))).status, 503);
  assert.equal((await middleware(requisicao("/assets/busca.js"))).headers.get("x-middleware-next"), "1");
});

test("o primeiro dia de auditoria preserva gravações concorrentes", async () => {
  await Promise.all([registra({acao: "teste1"}), registra({acao: "teste2"})]);
  const cookie = await adminDaSessao();
  const resposta = await registro.fetch(requisicao("/api/admin/registro?dias=1", {cookie}));
  assert.equal(resposta.status, 200);
  const {eventos} = await resposta.json();
  assert.deepEqual(eventos.filter(({acao}) => acao.startsWith("teste")).map(({acao}) => acao).sort(), ["teste1", "teste2"]);
  falhaNaLeitura = (caminho) => caminho.includes("registro/");
  assert.equal((await registro.fetch(requisicao("/api/admin/registro?dias=1", {cookie}))).status, 503);
});
