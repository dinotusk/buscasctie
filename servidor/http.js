import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {extname} from "node:path";
import {avaliarAcesso, cabecalhosAcesso} from "../api/_lib/acesso-http.js";
import base from "../api/base.js";
import entrar from "../api/entrar.js";
import sair from "../api/sair.js";
import eu from "../api/eu.js";
import ajustes from "../api/gestao/ajustes.js";
import usuarios from "../api/admin/usuarios.js";
import registro from "../api/admin/registro.js";

const apis = new Map([
  ["/api/base", base], ["/api/entrar", entrar], ["/api/sair", sair], ["/api/eu", eu],
  ["/api/gestao/ajustes", ajustes], ["/api/admin/usuarios", usuarios], ["/api/admin/registro", registro]
]);
const arquivos = new Set(["/index.html", "/favicon.svg", "/styles.css", "/app.js", "/admin.js",
  "/assets/busca.js", "/assets/fonts.css", "/assets/login.css", "/assets/login.js",
  "/assets/govbr-logo.png", "/assets/govbr-logo-branco.png", "/assets/logo-sus.png"]);
const camada = /^\/data\/(?:mun|rotas)\/[A-Z]{2}(?:_RA)?\.js$/;
const fonte = /^\/assets\/fonts\/rawline-[0-9]+i?\.woff2$/;
const tipos = {".js":"text/javascript; charset=utf-8", ".html":"text/html; charset=utf-8",
  ".css":"text/css; charset=utf-8", ".svg":"image/svg+xml", ".png":"image/png", ".woff2":"font/woff2"};
const maximoCorpo = 64 * 1024;

async function servir(request) {
  const caminho = new URL(request.url).pathname;
  const api = apis.get(caminho);
  if (api) return api.fetch(request);
  const arquivo = caminho === "/" ? "/index.html" : caminho;
  if (!arquivos.has(arquivo) && !camada.test(arquivo) && !fonte.test(arquivo)) {
    return new Response(null, {status: 404});
  }
  if (!["GET", "HEAD"].includes(request.method)) return new Response(null, {status: 405, headers: {Allow:"GET, HEAD"}});
  const acesso = await avaliarAcesso(request);
  if (acesso) return acesso;
  try {
    const bytes = await readFile(new URL(".." + arquivo, import.meta.url));
    return new Response(request.method === "HEAD" ? null : bytes, {headers: {
      "content-type": tipos[extname(arquivo)], "content-length": String(bytes.length)
    }});
  } catch (erro) {
    if (erro.code === "ENOENT") return new Response(null, {status: 404});
    throw erro;
  }
}

// O proxy encerra TLS e encaminha a rota. A origem pública vem da configuração de implantação.
export function criarServidor(origem) {
  if (new URL(origem).origin !== origem || !origem.startsWith("https://")) {
    throw new Error("PAINEL_ORIGEM deve ser a origem HTTPS pública, sem caminho ou barra final.");
  }
  return createServer({requestTimeout: 30000, headersTimeout: 15000}, async (entrada, saida) => {
    try {
      if (!entrada.url.startsWith("/") || entrada.url.startsWith("//") || entrada.url.includes("\\")) {
        saida.writeHead(400).end();
        return;
      }
      let tamanho = 0;
      const partes = [];
      for await (const parte of entrada) {
        tamanho += parte.length;
        if (tamanho > maximoCorpo) {
          saida.writeHead(413, {"connection":"close"}).end();
          return;
        }
        partes.push(parte);
      }
      const request = new Request(origem + entrada.url, {
        headers: entrada.headers, method: entrada.method,
        body: tamanho && !["GET", "HEAD"].includes(entrada.method) ? Buffer.concat(partes) : undefined
      });
      const resposta = await servir(request);
      const headers = new Headers(cabecalhosAcesso(request));
      for (const [nome, valor] of resposta.headers) headers.set(nome, valor);
      saida.writeHead(resposta.status, Object.fromEntries(headers));
      saida.end(entrada.method === "HEAD" ? undefined : Buffer.from(await resposta.arrayBuffer()));
    } catch (erro) {
      console.error("Falha ao atender solicitação:", erro.name);
      if (!saida.headersSent) saida.writeHead(500, {"cache-control":"no-store"});
      saida.end();
    }
  });
}
