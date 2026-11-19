// Acesso por senha com tela de login própria (Vercel Routing Middleware).
// Protege todas as páginas e arquivos, inclusive data/. A senha fica na variável SITE_SENHA da Vercel (não fica no código).
// Sessão: cookie assinado (HMAC) válido por 12 horas; trocar a senha invalida as sessões abertas.
export const config = {matcher: '/:path*'};

const COOKIE = 'sctie_sessao';
const HORAS = 12;
const LIVRES = ['/assets/logo-sus.png', '/assets/govbr-logo.png', '/assets/govbr-logo-branco.png', '/assets/login.css', '/assets/login.js', '/favicon.svg'];

const enc = new TextEncoder();
async function assina(txt, senha) {
  const k = await crypto.subtle.importKey('raw', enc.encode(`painel-sctie|${senha}`), {name: 'HMAC', hash: 'SHA-256'}, false, ['sign']);
  const s = new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(txt)));
  return Array.from(s, (b) => b.toString(16).padStart(2, '0')).join('');
}
function iguais(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
function lerCookie(req, nome) {
  const m = (req.headers.get('cookie') || '').split(/;\s*/).find((c) => c.startsWith(`${nome}=`));
  return m ? decodeURIComponent(m.slice(nome.length + 1)) : '';
}
async function sessaoValida(req, senha) {
  const v = lerCookie(req, COOKIE); const [exp, sig] = v.split('.');
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  return iguais(sig, await assina(exp, senha));
}
const destinoSeguro = (d) => (typeof d === 'string' && d.startsWith('/') && !d.startsWith('//') && !d.startsWith('/__') ? d : '/');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);

function telaLogin(erro, status = 401, volta = '') {
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="UTF-8"><meta http-equiv="X-UA-Compatible" content="ie=edge"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Painel SCTIE · Acesso</title><meta name="robots" content="noindex"><link rel="icon" href="/favicon.svg">
<link rel="stylesheet" href="https://cdngovbr-ds.estaleiro.serpro.gov.br/design-system/fonts/rawline/css/rawline.css"><link href="https://fonts.googleapis.com/css2?family=Raleway:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/login.css"></head><body>
<header class="topo"><div class="wrap marca"><img src="/assets/govbr-logo.png" alt="gov.br" height="38"><span class="div"></span><span class="sign">Ministério da Saúde</span></div></header>
<main><form class="card" method="post" action="/__entrar" id="f">
<div class="k">Acesso restrito</div><h1>Entrar no Painel SCTIE</h1><p>Uso interno da SCTIE. Informe a senha de acesso para continuar.</p>
${erro ? `<div class="erro" role="alert">${esc(erro)}</div>` : ''}
<label for="senha">Senha de acesso</label>
<div class="campo"><input id="senha" name="senha" type="password" autocomplete="current-password" required autofocus><button type="button" class="ver" id="ver" aria-label="Mostrar senha">Mostrar</button></div>
<input type="hidden" name="volta" id="volta" value="${esc(volta)}">
<button type="submit">Entrar</button>
<p class="nota">A sessão fica aberta por ${HORAS} horas neste navegador. Em computador compartilhado, use “Sair” no rodapé do Painel.</p>
</form></main>
<footer><div class="wrap"><img src="/assets/govbr-logo-branco.png" alt="gov.br" style="width:110px;display:block;margin-bottom:12px"><b>PAINEL SCTIE</b> · uso interno da Secretaria</div></footer>
<script src="/assets/login.js"></script></body></html>`;
  return new Response(html, {status, headers: {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex'}});
}

export default async function middleware(request) {
  const url = new URL(request.url);
  if (LIVRES.includes(url.pathname)) return;
  const senha = process.env.SITE_SENHA;
  if (!senha) return new Response('Acesso indisponível: senha não configurada.', {status: 503, headers: {'Content-Type': 'text/plain; charset=utf-8'}});

  if (url.pathname === '/__sair') {
    return new Response(null, {status: 303, headers: {Location: '/', 'Set-Cookie': `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`, 'Cache-Control': 'no-store'}});
  }
  if (url.pathname === '/__entrar' && request.method === 'POST') {
    let dados; try {
      dados = await request.formData();
    } catch (e) {
      return telaLogin('Não foi possível ler o formulário. Tente de novo.', 400);
    }
    const tentativa = String(dados.get('senha') || '');
    if (!iguais(tentativa, senha)) {
      await new Promise((r) => setTimeout(r, 600)); return telaLogin('Senha incorreta. Confira e tente de novo.', 401, destinoSeguro(String(dados.get('volta') || '/')));
    }
    const exp = String(Date.now() + HORAS * 3600 * 1000);
    const valor = `${exp}.${await assina(exp, senha)}`;
    return new Response(null, {status: 303, headers: {Location: destinoSeguro(String(dados.get('volta') || '/')), 'Set-Cookie': `${COOKIE}=${valor}; Path=/; Max-Age=${HORAS * 3600}; HttpOnly; Secure; SameSite=Lax`, 'Cache-Control': 'no-store'}});
  }
  if (url.pathname.startsWith('/__')) return new Response(null, {status: 303, headers: {Location: '/'}});
  if (await sessaoValida(request, senha)) return; // segue para o arquivo pedido
  // arquivos pedidos pelo próprio site (dados, scripts) sem sessão: só recusa; páginas recebem a tela de login
  const pedePagina = (request.headers.get('accept') || '').includes('text/html');
  return pedePagina ? telaLogin('') : new Response('Acesso restrito.', {status: 401, headers: {'Cache-Control': 'no-store'}});
}
