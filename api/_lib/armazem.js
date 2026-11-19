// Acesso ao armazenamento privado do Painel (Vercel Blob, loja privada).
// controle/usuarios.json  → usuários, perfis e senhas embaralhadas (hash)
// registro/AAAA-MM-DD.json → registro de acessos e ações do dia
// (na prévia, tudo fica dentro de previa/)
//
// Leitura: chamada HTTP direta com a chave (funciona no middleware e nas funções).
// Gravação: biblioteca @vercel/blob (somente nas funções).
// Nos testes, globalThis.PAINEL_ARMAZEM substitui o Blob por um armazenamento em memória.

const URL_LOJA = () => {
  const token = process.env.BLOB_READ_WRITE_TOKEN || "";
  const [, , , id] = token.split("_");
  if (!id) {
    throw new Error("BLOB_READ_WRITE_TOKEN ausente");
  }
  return `https://${id}.private.blob.vercel-storage.com`;
};

// A prévia (preview) usa uma pasta separada, para testes nunca misturarem com os usuários da produção
const PASTA = () => (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production" ? "previa/" : "");

// Devolve {dados, etag} ou {dados: null, etag: null} se o arquivo não existe
export async function ler(arquivo) {
  const caminho = PASTA() + arquivo;
  if (globalThis.PAINEL_ARMAZEM) {
    return globalThis.PAINEL_ARMAZEM.ler(caminho);
  }
  // "cache=0" lê direto da origem (sem a cópia em cache), como a própria biblioteca @vercel/blob faz com useCache: false
  const resposta = await fetch(`${URL_LOJA()}/${caminho}?cache=0`, {
    cache: "no-store",
    headers: {authorization: `Bearer ${process.env.BLOB_READ_WRITE_TOKEN}`}
  });
  if (resposta.status === 404) {
    return {dados: null, etag: null};
  }
  if (!resposta.ok) {
    throw new Error(`armazenamento: leitura de ${caminho} falhou (${resposta.status})`);
  }
  // Com o arquivo comprimido no caminho, a versão vem marcada como "fraca" (W/"..."); a gravação espera só "..."
  const etag = (resposta.headers.get("etag") || "").replace(/^W\//, "");
  return {dados: await resposta.json(), etag: etag || null};
}

// Grava JSON. Com etag, só grava se ninguém alterou o arquivo desde a leitura.
export async function gravar(arquivo, dados, etag) {
  const caminho = PASTA() + arquivo;
  if (globalThis.PAINEL_ARMAZEM) {
    return globalThis.PAINEL_ARMAZEM.gravar(caminho, dados, etag);
  }
  const {put} = await import("@vercel/blob");
  const opcoes = {
    access: "private",
    addRandomSuffix: false,
    allowOverwrite: true,
    cacheControlMaxAge: 60,
    contentType: "application/json"
  };
  if (etag) {
    opcoes.ifMatch = etag;
  }
  return put(caminho, JSON.stringify(dados), opcoes);
}
