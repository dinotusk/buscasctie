// GET /api/base · dados do Painel (base publicada + ajustes manuais), no formato window.BASE = {...}
import {montaBase} from "./_lib/dados.js";
import {leSessao} from "./_lib/sessao.js";

let guardada = {ate: 0, etag: "", texto: ""};

async function resumo(texto) {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
  return `"${[...new Uint8Array(hash)].slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("")}"`;
}

export default {
  async fetch(request) {
    if (!(await leSessao(request))) {
      return new Response("Acesso restrito.", {status: 401});
    }
    // guarda por alguns segundos para não montar a base a cada página aberta
    if (guardada.ate < Date.now()) {
      const texto = `window.BASE = ${JSON.stringify(await montaBase())};\n`;
      guardada = {ate: Date.now() + 15e3, etag: await resumo(texto), texto};
    }
    const cabecalhos = {"cache-control": "private, no-cache", "content-type": "text/javascript; charset=utf-8", etag: guardada.etag};
    if (request.headers.get("if-none-match") === guardada.etag) {
      return new Response(null, {headers: cabecalhos, status: 304});
    }
    return new Response(guardada.texto, {headers: cabecalhos});
  }
};
