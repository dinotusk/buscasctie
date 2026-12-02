// O servidor Node registra o adaptador de pasta local ou de S3. O middleware da Vercel usa o Blob.
let armazemExterno;

export function registrarArmazenamento(adaptador) {
  armazemExterno = adaptador;
}
export const registrarS3 = registrarArmazenamento;

export function tipoDeArmazenamento() {
  const tipo = process.env.PAINEL_ARMAZENAMENTO ?? "vercel";
  if (!["pasta", "s3", "vercel"].includes(tipo)) {
    throw new Error("PAINEL_ARMAZENAMENTO deve ser pasta, s3 ou vercel.");
  }
  return tipo;
}

function adaptadorAtivo() {
  if (tipoDeArmazenamento() !== "vercel") {
    if (!armazemExterno) throw new Error("Armazenamento do servidor não configurado.");
    return armazemExterno;
  }
  return globalThis.PAINEL_ARMAZEM;
}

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
  const adaptador = adaptadorAtivo();
  if (adaptador) return adaptador.ler(armazemExterno === adaptador ? arquivo : PASTA() + arquivo);
  const caminho = PASTA() + arquivo;
  // "cache=0" lê direto da origem (sem a cópia em cache), como a própria biblioteca @vercel/blob faz com useCache: false
  const resposta = await fetch(`${URL_LOJA()}/${caminho}?cache=0`, {
    cache: "no-store",
    headers: {authorization: `Bearer ${process.env.BLOB_READ_WRITE_TOKEN}`},
    signal: AbortSignal.timeout(5000)
  });
  if (resposta.status === 404) {
    return {dados: null, etag: null};
  }
  if (!resposta.ok) {
    throw new Error(`armazenamento: leitura de ${caminho} falhou (${resposta.status})`);
  }
  // Com o arquivo comprimido no caminho, a versão vem marcada como "fraca" (W/"..."); a gravação espera só "..."
  const etag = (resposta.headers.get("etag") || "").replace(/^W\//, "");
  if (!etag) {
    throw new Error(`armazenamento: leitura de ${caminho} sem versão`);
  }
  return {dados: await resposta.json(), etag};
}

// Grava JSON. Com etag, só grava se ninguém alterou o arquivo desde a leitura.
export async function gravar(arquivo, dados, etag) {
  const adaptador = adaptadorAtivo();
  if (adaptador) return adaptador.gravar(armazemExterno === adaptador ? arquivo : PASTA() + arquivo, dados, etag);
  const caminho = PASTA() + arquivo;
  const {put} = await import("@vercel/blob");
  const opcoes = {
    access: "private",
    addRandomSuffix: false,
    allowOverwrite: Boolean(etag),
    cacheControlMaxAge: 60,
    contentType: "application/json"
  };
  if (etag) {
    opcoes.ifMatch = etag;
  }
  return put(caminho, JSON.stringify(dados), opcoes);
}
