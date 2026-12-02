// Somente os pontos de entrada Node importam este módulo.
import {addAbortSignal} from "node:stream";
import {S3Client, GetObjectCommand, PutObjectCommand} from "@aws-sdk/client-s3";
import {registrarArmazenamento} from "./armazem.js";

function nomeObjeto(ambiente, arquivo) {
  if (!/^[a-zA-Z0-9._:/-]+$/.test(arquivo) || arquivo.split("/").some((parte) => !parte || parte === "." || parte === "..")) {
    throw new Error("Caminho de armazenamento inválido.");
  }
  return `sctie/${ambiente}/${arquivo}`;
}

export function criarArmazenamentoS3(cliente, bucket, ambiente) {
  if (!["homologacao", "producao"].includes(ambiente)) {
    throw new Error("PAINEL_AMBIENTE deve ser homologacao ou producao.");
  }
  if (!bucket || !/^[a-z0-9][a-z0-9.-]*[a-z0-9]$/.test(bucket) || bucket.includes("..")) {
    throw new Error("Configure um S3_BUCKET válido.");
  }
  return {
    async ler(arquivo) {
      const Key = nomeObjeto(ambiente, arquivo);
      const signal = AbortSignal.timeout(10000);
      let resposta;
      try {
        resposta = await cliente.send(new GetObjectCommand({Bucket: bucket, Key}), {abortSignal: signal});
      } catch (erro) {
        if (erro.name === "NoSuchKey" && erro.$metadata?.httpStatusCode === 404) {
          return {dados: null, etag: null};
        }
        throw erro;
      }
      const {Body, ETag} = resposta;
      if (!Body || !ETag) {
        Body?.destroy();
        throw new Error("Leitura S3 sem conteúdo ou ETag.");
      }
      addAbortSignal(signal, Body);
      return {dados: JSON.parse(await Body.transformToString("utf-8")), etag: ETag};
    },

    async gravar(arquivo, dados, etag) {
      const Key = nomeObjeto(ambiente, arquivo);
      const comando = new PutObjectCommand({
        Bucket: bucket,
        Key,
        Body: JSON.stringify(dados),
        ContentType: "application/json",
        CacheControl: "private, no-store",
        ...(etag ? {IfMatch: etag} : {IfNoneMatch: "*"})
      });
      await cliente.send(comando, {abortSignal: AbortSignal.timeout(10000)});
    }
  };
}

export function configurarArmazenamentoS3() {
  const {S3_ENDPOINT, S3_REGION, S3_BUCKET, PAINEL_AMBIENTE} = process.env;
  if (!S3_ENDPOINT || !S3_REGION) throw new Error("Configure S3_ENDPOINT e S3_REGION.");
  const endpoint = new URL(S3_ENDPOINT);
  if (endpoint.protocol !== "https:" || endpoint.username || endpoint.password || endpoint.search || endpoint.hash) {
    throw new Error("S3_ENDPOINT deve ser uma URL HTTPS sem credenciais, parâmetros ou fragmento.");
  }
  const cliente = new S3Client({
    endpoint: endpoint.href,
    region: S3_REGION,
    forcePathStyle: true,
    followRegionRedirects: false,
    maxAttempts: 2
  });
  registrarArmazenamento(criarArmazenamentoS3(cliente, S3_BUCKET, PAINEL_AMBIENTE));
}
