// Acesso por senha (Vercel Routing Middleware): protege todas as páginas e arquivos, inclusive data/.
// Usuário: sctie. A senha fica na variável de ambiente SITE_SENHA do projeto na Vercel (não fica no código).
export const config = { matcher: '/:path*' };

const USUARIO = 'sctie';

function negar(msg) {
  return new Response(msg, {
    status: 401,
    headers: { 'WWW-Authenticate': 'Basic realm="Painel SCTIE", charset="UTF-8"', 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

function iguais(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

export default function middleware(request) {
  const senha = process.env.SITE_SENHA;
  if (!senha) return new Response('Acesso indisponível: senha não configurada.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  const auth = request.headers.get('authorization') || '';
  if (!auth.startsWith('Basic ')) return negar('Informe usuário e senha para acessar o Painel SCTIE.');
  let txt = '';
  try { txt = new TextDecoder().decode(Uint8Array.from(atob(auth.slice(6)), (c) => c.charCodeAt(0))); } catch (e) { return negar('Usuário ou senha inválidos.'); }
  const i = txt.indexOf(':');
  if (i < 0 || !iguais(txt.slice(0, i), USUARIO) || !iguais(txt.slice(i + 1), senha)) return negar('Usuário ou senha inválidos.');
  // sem retorno: a requisição segue para o arquivo pedido
}
