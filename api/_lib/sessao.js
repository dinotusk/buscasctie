// Sessão do Painel SCTIE: cookie assinado (HMAC-SHA256) com usuário, nome, perfil e validade.
// Usado pelo middleware (Edge) e pelas funções (Node). Não guarda estado no servidor.
const COOKIE = "painel_sessao";
const HORAS = 12;
const enc = new TextEncoder();

const b64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const deB64url = (txt) => Uint8Array.from(atob(txt.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

async function chave() {
  const segredo = process.env.SESSAO_SEGREDO;
  if (!segredo || segredo.length < 32) {
    throw new Error("SESSAO_SEGREDO ausente ou curto");
  }
  return crypto.subtle.importKey("raw", enc.encode(segredo), {hash: "SHA-256", name: "HMAC"}, false, ["sign", "verify"]);
}

export async function criaSessao(dados) {
  const conteudo = b64url(enc.encode(JSON.stringify({...dados, exp: Date.now() + HORAS * 3600e3})));
  const assinatura = b64url(await crypto.subtle.sign("HMAC", await chave(), enc.encode(conteudo)));
  return `${conteudo}.${assinatura}`;
}

export async function leSessao(request) {
  const valor = (request.headers.get("cookie") || "").split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`));
  if (!valor) {
    return null;
  }
  const [conteudo, assinatura] = valor.slice(COOKIE.length + 1).split(".");
  if (!conteudo || !assinatura) {
    return null;
  }
  try {
    const ok = await crypto.subtle.verify("HMAC", await chave(), deB64url(assinatura), enc.encode(conteudo));
    if (!ok) {
      return null;
    }
    const dados = JSON.parse(new TextDecoder().decode(deB64url(conteudo)));
    return dados.exp > Date.now() ? dados : null;
  } catch {
    return null;
  }
}

export const cookieSessao = (valor) => `${COOKIE}=${valor}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${HORAS * 3600}`;
export const cookieApaga = () => `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
export const HORAS_SESSAO = HORAS;

// Endereço de retorno seguro: só caminhos do próprio site, nunca as rotas internas
export const destinoSeguro = (d) => (typeof d === "string" && d.startsWith("/") && !d.startsWith("//") && !d.startsWith("/api/") ? d : "/");
