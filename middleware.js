// Acesso por senha com tela de login própria (Vercel Routing Middleware).
// Protege todas as páginas e arquivos, inclusive data/. A senha fica na variável SITE_SENHA da Vercel (não fica no código).
// Sessão: cookie assinado (HMAC) válido por 12 horas; trocar a senha invalida as sessões abertas.
export const config = { matcher: '/:path*' };

const COOKIE = 'sctie_sessao';
const HORAS = 12;
const LIVRES = ['/assets/logo-sus.png', '/assets/govbr-logo.png', '/assets/govbr-logo-branco.png', '/favicon.svg'];

const enc = new TextEncoder();
async function assina(txt, senha) {
  const k = await crypto.subtle.importKey('raw', enc.encode('painel-sctie|' + senha), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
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
  const m = (req.headers.get('cookie') || '').split(/;\s*/).find((c) => c.startsWith(nome + '='));
  return m ? decodeURIComponent(m.slice(nome.length + 1)) : '';
}
async function sessaoValida(req, senha) {
  const v = lerCookie(req, COOKIE); const [exp, sig] = v.split('.');
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  return iguais(sig, await assina(exp, senha));
}
const destinoSeguro = (d) => (typeof d === 'string' && d.startsWith('/') && !d.startsWith('//') && !d.startsWith('/__') ? d : '/');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function telaLogin(erro, status = 401, volta = '') {
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Painel SCTIE · Acesso</title><meta name="robots" content="noindex"><link rel="icon" href="/favicon.svg">
<link rel="stylesheet" href="https://cdngovbr-ds.estaleiro.serpro.gov.br/design-system/fonts/rawline/css/rawline.css"><link href="https://fonts.googleapis.com/css2?family=Raleway:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box}html,body{margin:0;min-height:100%}
body{font-family:Rawline,Raleway,sans-serif;color:#333;background:#f8f8f8;min-height:100vh;display:flex;flex-direction:column}
.topo{background:#fff;box-shadow:0 1px 6px rgba(51,51,51,.16);padding:14px 0}
.wrap{width:min(1160px,calc(100% - 32px));margin:auto}
.marca{display:flex;align-items:center;gap:14px}
.marca img{height:38px;width:auto}.govbr{font-weight:800;font-size:24px;color:#1351b4;letter-spacing:-.5px}
.div{width:1px;height:28px;background:#ccc}.sign{font-size:14px;font-weight:500;color:#555}
main{flex:1;display:flex;justify-content:center;align-items:flex-start;padding:56px 16px 40px}
.card{width:min(440px,100%);background:#fff;border-radius:8px;box-shadow:0 1px 6px rgba(51,51,51,.16);padding:32px 28px}
.k{font-size:12px;letter-spacing:1px;font-weight:700;color:#1351b4;text-transform:uppercase}
h1{font-size:24px;font-weight:600;margin:8px 0 6px;color:#333}
p{color:#555;font-size:14px;line-height:1.55;margin:0 0 20px}
label{display:block;font-size:14px;font-weight:600;color:#333;margin-bottom:6px}
.campo{display:flex;align-items:center;border:1px solid #888;border-radius:4px;padding:0 4px 0 12px;background:#fff;height:40px}
.campo:focus-within{border-color:#1351b4;outline:4px dashed #c2850c;outline-offset:4px}
input{flex:1;border:0;outline:0;background:transparent;height:38px;font:inherit;font-size:16px;color:#333;min-width:0}
.ver{border:0;background:none;color:#1351b4;font:inherit;font-size:14px;font-weight:600;cursor:pointer;padding:6px 10px;border-radius:999em}
.ver:hover{background:rgba(19,81,180,.16)}
button[type=submit]{width:100%;margin-top:20px;background:#1351b4;color:#fff;border:0;border-radius:999em;font:inherit;font-weight:600;font-size:16px;height:40px;cursor:pointer}
button[type=submit]:hover{background:#155bcb}button:focus-visible{outline:4px dashed #c2850c;outline-offset:4px}
.erro{background:#fde0db;color:#8b0a03;border-left:4px solid #e52207;border-radius:4px;padding:10px 12px;font-size:14px;margin-bottom:16px}
.nota{margin:18px 0 0;font-size:12px;color:#636363}
footer{background:#071d41;color:#fff;padding:20px 0;font-size:13px}footer b{color:#fff}
</style></head><body>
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
<script>
if (location.pathname.indexOf('/__') !== 0) document.getElementById('volta').value = location.pathname + location.search + location.hash;
document.getElementById('ver').onclick = function () { var i = document.getElementById('senha'); var m = i.type === 'password'; i.type = m ? 'text' : 'password'; this.textContent = m ? 'Ocultar' : 'Mostrar'; this.setAttribute('aria-label', m ? 'Ocultar senha' : 'Mostrar senha'); };
</script></body></html>`;
  return new Response(html, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
}

export default async function middleware(request) {
  const url = new URL(request.url);
  if (LIVRES.includes(url.pathname)) return;
  const senha = process.env.SITE_SENHA;
  if (!senha) return new Response('Acesso indisponível: senha não configurada.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });

  if (url.pathname === '/__sair') {
    return new Response(null, { status: 303, headers: { Location: '/', 'Set-Cookie': `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`, 'Cache-Control': 'no-store' } });
  }
  if (url.pathname === '/__entrar' && request.method === 'POST') {
    let dados; try { dados = await request.formData(); } catch (e) { return telaLogin('Não foi possível ler o formulário. Tente de novo.', 400); }
    const tentativa = String(dados.get('senha') || '');
    if (!iguais(tentativa, senha)) { await new Promise((r) => setTimeout(r, 600)); return telaLogin('Senha incorreta. Confira e tente de novo.', 401, destinoSeguro(String(dados.get('volta') || '/'))); }
    const exp = String(Date.now() + HORAS * 3600 * 1000);
    const valor = `${exp}.${await assina(exp, senha)}`;
    return new Response(null, { status: 303, headers: { Location: destinoSeguro(String(dados.get('volta') || '/')), 'Set-Cookie': `${COOKIE}=${valor}; Path=/; Max-Age=${HORAS * 3600}; HttpOnly; Secure; SameSite=Lax`, 'Cache-Control': 'no-store' } });
  }
  if (url.pathname.startsWith('/__')) return new Response(null, { status: 303, headers: { Location: '/' } });
  if (await sessaoValida(request, senha)) return; // segue para o arquivo pedido
  // arquivos pedidos pelo próprio site (dados, scripts) sem sessão: só recusa; páginas recebem a tela de login
  const pedePagina = (request.headers.get('accept') || '').includes('text/html');
  return pedePagina ? telaLogin('') : new Response('Acesso restrito.', { status: 401, headers: { 'Cache-Control': 'no-store' } });
}
