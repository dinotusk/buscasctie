// GET /api/base · dados do Painel (base publicada + ajustes manuais), no formato window.BASE = {...}
import {montaBase} from "./_lib/dados.js";
import {autoriza} from "./_lib/autorizacao.js";

let guardada = {ate: 0, etag: "", texto: ""};

async function resumo(texto) {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
  return `"${[...new Uint8Array(hash)].slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("")}"`;
}

export default {
  async fetch(request) {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response(null, {status: 405, headers: {Allow: "GET, HEAD"}});
    }
    const acesso = await autoriza(request);
    if (!acesso.usuario) {
      return Response.json({erro: acesso.erro, codigo: acesso.codigo}, {status: acesso.status, headers: {"cache-control": "no-store"}});
    }
    // guarda por alguns segundos para não montar a base a cada página aberta
    if (guardada.ate < Date.now()) {
      try {
        const texto = `window.BASE = ${JSON.stringify(await montaBase())};\n`;
        guardada = {ate: Date.now() + 15e3, etag: await resumo(texto), texto};
      } catch (erro) {
        console.error("Falha ao carregar a versão publicada:", erro.message);
        return new Response("Base indisponível.", {status: 503, headers: {"cache-control": "no-store"}});
      }
    }
    const cabecalhos = {"cache-control": "private, no-cache", "content-type": "text/javascript; charset=utf-8", etag: guardada.etag};
    if (request.headers.get("if-none-match") === guardada.etag) {
      return new Response(null, {headers: cabecalhos, status: 304});
    }
    return new Response(request.method === "HEAD" ? null : guardada.texto, {headers: cabecalhos});
  }
};
