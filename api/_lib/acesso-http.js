import {autoriza} from "./autorizacao.js";
import {HORAS_SESSAO, cookieApaga} from "./sessao.js";

const PUBLICOS = new Set([
  "/admin.js", "/app.js", "/base-fallback.js", "/styles.css", "/favicon.svg", "/assets/busca.js", "/assets/fonts.css",
  "/assets/govbr-logo.png", "/assets/govbr-logo-branco.png", "/assets/logo-sus.png", "/assets/login.css", "/assets/login.js"
]);
// Todas as APIs desta lista validam o acesso no próprio controlador, quando aplicável.
const APIS = new Set(["/api/entrar", "/api/sair", "/api/eu", "/api/base", "/api/admin/registro", "/api/admin/usuarios", "/api/gestao/ajustes"]);
const SEGURANCA = {
  "referrer-policy": "same-origin",
  "x-content-type-options": "nosniff",
  "x-frame-options": "SAMEORIGIN",
  "content-security-policy": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'",
  "permissions-policy": "camera=(), microphone=(), geolocation=()"
};
const SEM_CACHE = {...SEGURANCA, "cache-control": "private, no-store"};
const MENSAGENS = {
  negado: ["erro", "Seu usuário não tem acesso ao Painel. Peça a liberação a um administrador."],
  saiu: ["ok", "Você saiu do Painel."],
  senha: ["erro", "Usuário ou senha incorretos."],
  tentativas: ["erro", "Muitas tentativas com senha errada. Aguarde 15 minutos ou peça a um administrador para redefinir sua senha."]
};

function telaLogin(url, status = 401, extra = {}) {
  const chave = url.searchParams.get("erro") || (url.searchParams.has("saiu") ? "saiu" : "");
  const msg = Object.hasOwn(MENSAGENS, chave) ? MENSAGENS[chave] : null;
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="UTF-8"><meta http-equiv="X-UA-Compatible" content="ie=edge"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Painel SCTIE · Acesso</title><meta name="robots" content="noindex"><link rel="icon" href="/favicon.svg">
<link rel="stylesheet" href="/assets/fonts.css">
<link rel="stylesheet" href="/assets/login.css"></head><body>
<header class="topo"><div class="wrap marca"><img src="/assets/govbr-logo.png" alt="gov.br" height="38"><span class="div"></span><span class="sign">Ministério da Saúde</span></div></header>
<main><form class="card" method="post" action="/api/entrar" id="f">
<div class="k">Acesso restrito</div><h1>Entrar no Painel SCTIE</h1><p>Uso interno da SCTIE. Entre com o seu usuário e senha do Painel.</p>
${msg ? `<div class="${msg[0]}" role="${msg[0] === "erro" ? "alert" : "status"}">${msg[1]}</div>` : ""}
<label for="usuario">Usuário</label>
<div class="campo"><input id="usuario" name="usuario" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" required autofocus></div>
<label for="senha" class="espaco">Senha</label>
<div class="campo"><input id="senha" name="senha" type="password" autocomplete="current-password" required><button type="button" class="ver" id="ver" aria-label="Mostrar senha">Mostrar</button></div>
<input type="hidden" name="volta" id="volta" value="/">
<button type="submit">Entrar</button>
<p class="nota">A sessão fica aberta por ${HORAS_SESSAO} horas neste navegador. Em computador compartilhado, use “Sair” ao terminar. Esqueceu a senha? Peça a um administrador do Painel para redefinir.</p>
</form></main>
<footer><div class="wrap"><img src="/assets/govbr-logo-branco.png" alt="gov.br" style="width:110px;display:block;margin-bottom:12px"><b>PAINEL SCTIE</b> · uso interno da Secretaria</div></footer>
<script src="/assets/login.js"></script></body></html>`;
  return new Response(html, {headers: {...SEM_CACHE, "content-type": "text/html; charset=utf-8", "x-robots-tag": "noindex", ...extra}, status});
}

function caminhoLivre(caminho) {
  return PUBLICOS.has(caminho) || APIS.has(caminho) || /^\/assets\/fonts\/rawline-[0-9a-z]+\.woff2$/.test(caminho);
}

export function cabecalhosAcesso(request) {
  return caminhoLivre(new URL(request.url).pathname) ? SEGURANCA : SEM_CACHE;
}

export async function avaliarAcesso(request) {
  const url = new URL(request.url);
  const caminho = url.pathname;
  if (caminhoLivre(caminho)) {
    return null;
  }
  if (caminho === "/data/base.js" || caminho.startsWith("/api/_lib/")) {
    return new Response("Arquivo não encontrado.", {headers: SEM_CACHE, status: 404});
  }
  const ehApi = caminho.startsWith("/api/");
  const pedePagina = (request.headers.get("accept") || "").includes("text/html");
  const {usuario, status, erro, codigo} = await autoriza(request, {permiteTemporaria: caminho === "/" || caminho === "/index.html"});
  if (usuario) {
    return null;
  }
  const headers = status === 401 ? {...SEM_CACHE, "set-cookie": cookieApaga()} : SEM_CACHE;
  if (ehApi) {
    return Response.json({erro, codigo}, {headers, status});
  }
  if (status === 401 && pedePagina) {
    return telaLogin(url, status, headers);
  }
  return new Response(erro, {headers, status});
}
