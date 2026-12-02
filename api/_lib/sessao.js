// Cookie assinado. O identificador precisa continuar ativo no cadastro do usuário.
const COOKIE = "painel_sessao";
const HORAS = 12;
const enc = new TextEncoder();

const b64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const deB64url = (txt) => Uint8Array.from(atob(txt.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

export const sessaoConfigurada = () => (process.env.SESSAO_SEGREDO || "").length >= 32;

async function chave() {
  if (!sessaoConfigurada()) {
    throw new Error("SESSAO_SEGREDO ausente ou curto");
  }
  return crypto.subtle.importKey("raw", enc.encode(process.env.SESSAO_SEGREDO), {hash: "SHA-256", name: "HMAC"}, false, ["sign", "verify"]);
}

export async function criaSessao(usuario) {
  const sessao = {id: crypto.randomUUID(), exp: Date.now() + HORAS * 3600e3};
  const conteudo = b64url(enc.encode(JSON.stringify({u: usuario, ...sessao})));
  const assinatura = b64url(await crypto.subtle.sign("HMAC", await chave(), enc.encode(conteudo)));
  return {sessao, token: `${conteudo}.${assinatura}`};
}

export async function leSessao(request) {
  const valor = (request.headers.get("cookie") || "").split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`));
  if (!valor) {
    return null;
  }
  const [conteudo, assinatura, excesso] = valor.slice(COOKIE.length + 1).split(".");
  if (!conteudo || !assinatura || excesso !== undefined) {
    return null;
  }
  try {
    const ok = await crypto.subtle.verify("HMAC", await chave(), deB64url(assinatura), enc.encode(conteudo));
    if (!ok) {
      return null;
    }
    const dados = JSON.parse(new TextDecoder().decode(deB64url(conteudo)));
    return typeof dados.u === "string" && typeof dados.id === "string" && Number.isFinite(dados.exp) && dados.exp > Date.now() ? dados : null;
  } catch {
    return null;
  }
}

export const cookieSessao = (valor) => `${COOKIE}=${valor}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${HORAS * 3600}`;
export const cookieApaga = () => `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
export const HORAS_SESSAO = HORAS;

// O painel usa âncoras no documento principal para endereçar suas páginas.
export function destinoSeguro(destino) {
  if (typeof destino !== "string" || !destino.startsWith("/") || destino.startsWith("//") || /[\r\n\t\\]/.test(destino)) {
    return "/";
  }
  const origem = "https://painel.invalid";
  const url = new URL(destino, origem);
  return url.origin === origem && ["/", "/index.html"].includes(url.pathname) ? `/${url.search}${url.hash}` : "/";
}
