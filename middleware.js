// Acesso por senha com tela de login própria (Vercel Routing Middleware).
// Protege todas as páginas e arquivos, inclusive data/. A senha fica na variável SITE_SENHA da Vercel (não fica no código).
// Sessão: cookie assinado (HMAC) válido por 12 horas; trocar a senha invalida as sessões abertas.
export const config = { matcher: '/:path*' };

const COOKIE = 'sctie_sessao';
const HORAS = 12;
const LIVRES = ['/assets/logo-sus.png', '/favicon.svg'];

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
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&family=Plus+Jakarta+Sans:wght@700;800&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box}html,body{margin:0;min-height:100%}
body{font-family:'DM Sans',sans-serif;color:#183a51;background:#f2f6fa;min-height:100vh;display:flex;flex-direction:column}
.topo{position:relative;overflow:hidden;color:#fff;background:linear-gradient(117deg,#11344f 2%,#12445d 51%,#086b77 100%);border-bottom:4px solid #4dced2;padding:22px 0 120px}
.topo:after{content:"";position:absolute;width:680px;height:680px;right:-220px;top:-300px;background:radial-gradient(circle,#58d0cf33,transparent 70%)}
.wrap{width:min(1160px,calc(100% - 32px));margin:auto;position:relative;z-index:1}
.marca{display:flex;align-items:center;gap:12px;font-family:'Plus Jakarta Sans',sans-serif;font-weight:800;letter-spacing:.6px;font-size:17px}
.marca b{color:#87e3e2}.logo{display:flex;align-items:center;gap:10px;margin-left:6px;padding-left:14px;border-left:1px solid #ffffff40}
.logo img{height:30px;background:#fff;border-radius:6px;padding:3px 6px}.logo span{font-size:10px;letter-spacing:1.4px;line-height:1.25;color:#dcecf1;font-weight:700}
main{flex:1;display:flex;justify-content:center;margin-top:-90px;padding:0 16px 40px;position:relative;z-index:2}
.card{width:min(420px,100%);background:#fff;border:1px solid #dce8ee;border-radius:16px;box-shadow:0 18px 50px #0b29332e;padding:30px 28px}
.k{font-size:11px;letter-spacing:1.3px;font-weight:800;color:#29969e}
h1{font-family:'Plus Jakarta Sans',sans-serif;font-size:24px;letter-spacing:-.6px;margin:8px 0 6px}
p{color:#5f7180;font-size:14px;line-height:1.55;margin:0 0 20px}
label{display:block;font-size:12px;font-weight:700;color:#4b6878;margin-bottom:6px}
.campo{display:flex;align-items:center;border:1px solid #cadce4;border-radius:10px;padding:0 6px 0 12px;background:#fbfdfe}
.campo:focus-within{border-color:#1f8fa0;box-shadow:0 0 0 3px #60dadf55}
input{flex:1;border:0;outline:0;background:transparent;height:46px;font:inherit;font-size:16px;color:#183a51;min-width:0}
.ver{border:0;background:none;color:#1d6b7a;font:inherit;font-size:12px;font-weight:700;cursor:pointer;padding:8px}
button[type=submit]{width:100%;margin-top:16px;background:#133c58;color:#fff;border:0;border-radius:10px;font:inherit;font-weight:700;font-size:15px;padding:13px;cursor:pointer}
button[type=submit]:hover{background:#0a5b70}button:focus-visible{outline:3px solid #60dadf;outline-offset:3px}
.erro{background:#fdecec;color:#9b2c2c;border:1px solid #f3c4c4;border-radius:9px;padding:10px 12px;font-size:13px;margin-bottom:14px}
.nota{margin:18px 0 0;font-size:12px;color:#78909d}
footer{border-top:1px solid #dce7ec;background:#eaf1f5;padding:18px 0;color:#78909d;font-size:11px}footer b{color:#1d536b;letter-spacing:.5px}
</style></head><body>
<header class="topo"><div class="wrap marca"><span>PAINEL <b>SCTIE</b></span><span class="logo"><img src="/assets/logo-sus.png" alt="SUS" onerror="this.remove()"><span>MINISTÉRIO DA<br>SAÚDE</span></span></div></header>
<main><form class="card" method="post" action="/__entrar" id="f">
<div class="k">ACESSO RESTRITO</div><h1>Entrar no Painel</h1><p>Uso interno da SCTIE. Informe a senha de acesso para continuar.</p>
${erro ? `<div class="erro" role="alert">${esc(erro)}</div>` : ''}
<label for="senha">Senha de acesso</label>
<div class="campo"><input id="senha" name="senha" type="password" autocomplete="current-password" required autofocus><button type="button" class="ver" id="ver" aria-label="Mostrar senha">Mostrar</button></div>
<input type="hidden" name="volta" id="volta" value="${esc(volta)}">
<button type="submit">Entrar</button>
<p class="nota">A sessão fica aberta por ${HORAS} horas neste navegador. Em computador compartilhado, use “Sair” no rodapé do Painel.</p>
</form></main>
<footer><div class="wrap"><b>PAINEL SCTIE</b> · uso interno da Secretaria</div></footer>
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
