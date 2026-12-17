// Acesso ao Painel SCTIE com login individual e perfis (Vercel Routing Middleware).
// Protege todas as páginas e arquivos, inclusive data/. A senha de cada pessoa é conferida em /api/entrar.
// Sessão: cookie assinado (HMAC, variável SESSAO_SEGREDO) válido por 12 horas.
// O middleware confere se o usuário continua ativo (resultado guardado por até 1 minuto), para o bloqueio valer logo.
import {next} from "@vercel/functions";
import {ler} from "./api/_lib/armazem.js";
import {HORAS_SESSAO, cookieApaga, leSessao} from "./api/_lib/sessao.js";

export const config = {matcher: "/:path*"};

const LIVRES = ["/assets/logo-sus.png", "/assets/govbr-logo.png", "/assets/govbr-logo-branco.png", "/assets/login.css", "/assets/login.js", "/assets/fonts.css", "/assets/favicons/favicon-32x32.png", "/assets/favicons/favicon-16x16.png", "/assets/favicons/apple-touch-icon.png", "/api/entrar", "/api/sair"];
const MENSAGENS = {
  negado: ["erro", "Seu usuário não tem acesso ao Painel. Peça a liberação a um administrador."],
  saiu: ["ok", "Você saiu do Painel."],
  senha: ["erro", "Usuário ou senha incorretos."],
  tentativas: ["erro", "Muitas tentativas com senha errada. Aguarde 15 minutos ou peça a um administrador para redefinir sua senha."]
};

function telaLogin(url, status = 401, extra = {}) {
  const chave = url.searchParams.get("erro") || (url.searchParams.has("saiu") ? "saiu" : "");
  const msg = MENSAGENS[chave];
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="UTF-8"><meta http-equiv="X-UA-Compatible" content="ie=edge"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Painel SCTIE - Acesso</title><meta name="robots" content="noindex"><link rel="icon" type="image/png" sizes="32x32" href="/assets/favicons/favicon-32x32.png"><link rel="icon" type="image/png" sizes="16x16" href="/assets/favicons/favicon-16x16.png"><link rel="apple-touch-icon" sizes="180x180" href="/assets/favicons/apple-touch-icon.png">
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
<footer><div class="wrap"><img src="/assets/govbr-logo-branco.png" alt="gov.br" style="width:110px;display:block;margin-bottom:12px"><b>PAINEL SCTIE</b> - uso interno da Secretaria</div></footer>
<script src="/assets/login.js"></script></body></html>`;
  return new Response(html, {headers: {"cache-control": "no-store", "content-type": "text/html; charset=utf-8", "x-robots-tag": "noindex", ...extra}, status});
}

// Situação de cada usuário (ativo e perfil), guardada por até 60 segundos
const situacao = new Map();
async function confereUsuario(usuario) {
  const guardada = situacao.get(usuario);
  if (guardada && guardada.ate > Date.now()) {
    return guardada.u;
  }
  const {dados} = await ler("controle/usuarios.json");
  const u = ((dados && dados.usuarios) || []).find((x) => x.usuario === usuario);
  const resumo = u && u.ativo !== false ? {perfil: u.perfil} : null;
  // só guarda quem está ativo: o desbloqueio vale na hora; o bloqueio, em até 1 minuto
  if (resumo) {
    situacao.set(usuario, {ate: Date.now() + 60e3, u: resumo});
  } else {
    situacao.delete(usuario);
  }
  return resumo;
}

// Áreas que exigem perfil: devolve a mensagem de recusa, ou "" se o perfil pode entrar
function areaRestrita(caminho, perfil) {
  if (caminho.startsWith("/api/admin/") && perfil !== "administrador") {
    return "Acesso restrito ao perfil Administrador.";
  }
  if (caminho.startsWith("/api/gestao/") && !["atualizador", "administrador"].includes(perfil)) {
    return "Acesso restrito aos perfis Atualizador e Administrador.";
  }
  return "";
}

export default async function middleware(request) {
  const url = new URL(request.url);
  if (LIVRES.includes(url.pathname) || /^\/assets\/fonts\/rawline-[0-9a-z]+\.woff2$/.test(url.pathname)) {
    return next();
  }
  if (url.pathname === "/__sair") {
    return Response.redirect(new URL("/api/sair", url), 303);
  }
  const ehApi = url.pathname.startsWith("/api/");
  const pedePagina = (request.headers.get("accept") || "").includes("text/html");
  const recusa = (motivo) => {
    if (ehApi) {
      return Response.json({erro: motivo}, {headers: {"cache-control": "no-store"}, status: 401});
    }
    return pedePagina ? telaLogin(url) : new Response("Acesso restrito.", {headers: {"cache-control": "no-store"}, status: 401});
  };

  if (!process.env.SESSAO_SEGREDO) {
    return new Response("Acesso indisponível: configuração de sessão ausente.", {headers: {"content-type": "text/plain; charset=utf-8"}, status: 503});
  }
  const sessao = await leSessao(request);
  if (!sessao) {
    return recusa("sessão expirada");
  }

  // Páginas, dados e áreas restritas: confere se o usuário continua ativo e com o perfil
  const sensivel = url.pathname === "/" || url.pathname === "/index.html" || url.pathname.startsWith("/data/") || url.pathname === "/api/base" || url.pathname.startsWith("/api/admin/") || url.pathname.startsWith("/api/gestao/");
  if (sensivel) {
    let atual;
    try {
      atual = await confereUsuario(sessao.u);
    } catch {
      atual = {perfil: sessao.p};
    }
    if (!atual) {
      const sem = new URL(url); sem.search = "?erro=negado";
      return pedePagina && !ehApi ? telaLogin(sem, 401, {"set-cookie": cookieApaga()}) : new Response("Acesso restrito.", {headers: {"set-cookie": cookieApaga()}, status: 401});
    }
    const restrito = areaRestrita(url.pathname, atual.perfil);
    if (restrito) {
      return Response.json({erro: restrito}, {status: 403});
    }
  }
  // segue para o arquivo ou a função pedida
  return next();
}
