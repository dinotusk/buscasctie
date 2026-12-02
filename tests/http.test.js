import assert from "node:assert/strict";
import test from "node:test";
import {criarServidor} from "../servidor/http.js";

test("servidor entrega código público, protege a página e limita os arquivos expostos", async () => {
  process.env.SESSAO_SEGREDO = "segredo-apenas-do-teste-com-mais-de-32-caracteres";
  const servidor = criarServidor("https://painel.test");
  await new Promise(ok => servidor.listen(0, "127.0.0.1", ok));
  const origem = `http://127.0.0.1:${servidor.address().port}`;
  try {
    const login = await fetch(origem + "/", {headers: {accept: "text/html"}});
    assert.equal(login.status, 401);
    assert.match(await login.text(), /Entrar no Painel/);
    const js = await fetch(origem + "/app.js");
    assert.equal(js.status, 200);
    assert.match(js.headers.get("content-type"), /javascript/);
    assert.equal(js.headers.get("x-content-type-options"), "nosniff");
    assert.equal((await fetch(origem + "/app.js", {method: "HEAD"})).status, 200);
    for (const caminho of ["/data/base.js", "/README.md", "/api/_lib/sessao.js", "/.env"]) {
      assert.equal((await fetch(origem + caminho)).status, 404);
    }
    assert.equal((await fetch(origem + "/api/base")).status, 401);
    assert.equal((await fetch(origem + "/api/entrar")).status, 405);
  } finally {
    await new Promise(ok => servidor.close(ok));
  }
});
