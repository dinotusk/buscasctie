import {createHash} from "node:crypto";
import {readFile} from "node:fs/promises";
import {pathToFileURL} from "node:url";
import {gravar, ler, tipoDeArmazenamento} from "../api/_lib/armazem.js";
import {ARQ_ESTADO, lerEstado, validarBase} from "../api/_lib/dados.js";

export function lerArquivoBase(texto) {
  const entrada = texto.trim();
  const prefixo = /^(?:\/\*[\s\S]*?\*\/\s*)?window\.BASE\s*=\s*/;
  const conteudo = prefixo.test(entrada) ? entrada.replace(prefixo, "").replace(/;\s*$/, "") : entrada;
  const base = JSON.parse(conteudo);
  validarBase(base);
  return base;
}

function idDaBase(base) {
  return createHash("sha256").update(JSON.stringify(base)).digest("hex");
}

export async function publicar(base) {
  validarBase(base);
  const versao = idDaBase(base);
  const arquivo = `dados/versoes/${versao}.json`;
  const {estado, etag} = await lerEstado();
  if (!Array.isArray(estado.versoes)) throw new Error("Histórico de versões inválido.");
  let gravada = await ler(arquivo);
  if (gravada.dados === null) {
    try {
      await gravar(arquivo, base, null);
    } catch (erro) {
      // Outra publicação pode ter criado o mesmo conteúdo.
      gravada = await ler(arquivo);
      if (gravada.dados === null) throw erro;
    }
    gravada = await ler(arquivo);
  }
  if (!gravada.dados || idDaBase(gravada.dados) !== versao) {
    throw new Error("A leitura da versão gravada diverge do arquivo de origem.");
  }
  if (estado.versaoAtual !== versao) {
    const publicadaEm = new Date().toISOString();
    const versoes = [...estado.versoes, {versao, publicadaEm}];
    await gravar(ARQ_ESTADO, {...estado, versaoAtual: versao, versoes}, etag);
  }
  return versao;
}

export async function configurarDestino(destino) {
  const tipo = tipoDeArmazenamento();
  const ambiente = tipo === "vercel" ? process.env.VERCEL_ENV : process.env.PAINEL_AMBIENTE;
  if (destino !== `${tipo}:${ambiente}`) throw new Error("O destino solicitado diverge do armazenamento ou ambiente configurado.");
  if (tipo === "pasta") {
    const {configurarArmazenamentoPasta} = await import("../api/_lib/armazem-pasta.js");
    configurarArmazenamentoPasta();
  } else if (tipo === "s3") {
    const {configurarArmazenamentoS3} = await import("../api/_lib/armazem-s3.js");
    configurarArmazenamentoS3();
  } else if (!["preview", "production"].includes(ambiente) || !process.env.BLOB_READ_WRITE_TOKEN) {
    throw new Error("Configure VERCEL_ENV e BLOB_READ_WRITE_TOKEN do armazenamento privado.");
  }
}

async function main() {
  const [arquivo, opcao, chaveDestino, destino] = process.argv.slice(2);
  const verificar = opcao === "--verificar" && process.argv.length === 4;
  const publicarEm = opcao === "--publicar" && chaveDestino === "--destino" && process.argv.length === 6;
  if (!arquivo || (!verificar && !publicarEm)) {
    throw new Error("Uso: node scripts/publicar_base.js ARQUIVO --verificar ou --publicar --destino PROVEDOR:AMBIENTE");
  }
  const base = lerArquivoBase(await readFile(arquivo, "utf8"));
  if (opcao === "--verificar") {
    console.log(`Arquivo validado. Versão ${idDaBase(base)}.`);
    return;
  }
  await configurarDestino(destino);
  const versao = await publicar(base);
  console.log(`Versão ${versao} publicada em ${destino}.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((erro) => {
    console.error(erro.message);
    process.exitCode = 1;
  });
}
