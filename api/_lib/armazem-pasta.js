// Armazenamento em pasta local, para o servidor Node com um único processo por pasta.
// Somente os pontos de entrada Node importam este módulo.
import {createHash, randomUUID} from "node:crypto";
import {mkdir, readFile, rename, rm, writeFile} from "node:fs/promises";
import {dirname, join, resolve, sep} from "node:path";
import {registrarArmazenamento} from "./armazem.js";

const etagDe = (bytes) => `"${createHash("sha256").update(bytes).digest("hex").slice(0, 32)}"`;

function caminhoSeguro(raiz, arquivo) {
  if (!/^[a-zA-Z0-9._:/-]+$/.test(arquivo) || arquivo.split("/").some((parte) => !parte || parte === "." || parte === "..")) {
    throw new Error("Caminho de armazenamento inválido.");
  }
  const destino = resolve(raiz, arquivo);
  if (!destino.startsWith(raiz + sep)) {
    throw new Error("Caminho de armazenamento inválido.");
  }
  return destino;
}

async function lerBytes(destino) {
  try {
    return await readFile(destino);
  } catch (erro) {
    if (erro.code === "ENOENT") return null;
    throw erro;
  }
}

export function criarArmazenamentoPasta(pasta, ambiente) {
  if (!["homologacao", "producao"].includes(ambiente)) {
    throw new Error("PAINEL_AMBIENTE deve ser homologacao ou producao.");
  }
  if (!pasta || !pasta.startsWith("/")) {
    throw new Error("Configure PAINEL_PASTA com um caminho absoluto.");
  }
  const raiz = resolve(pasta, ambiente);
  // Gravações em fila: a conferência da versão e a troca do arquivo não se intercalam neste processo.
  let fila = Promise.resolve();
  const emFila = (tarefa) => {
    const atual = fila.then(tarefa, tarefa);
    fila = atual.catch(() => null);
    return atual;
  };
  return {
    gravar(arquivo, dados, etag) {
      const destino = caminhoSeguro(raiz, arquivo);
      return emFila(async () => {
        const atual = await lerBytes(destino);
        if (etag ? atual === null || etagDe(atual) !== etag : atual !== null) {
          throw Object.assign(new Error("O arquivo foi alterado por outra gravação."), {name: "PreconditionFailed"});
        }
        await mkdir(dirname(destino), {mode: 0o700, recursive: true});
        const temporario = join(dirname(destino), `.${randomUUID()}.tmp`);
        try {
          await writeFile(temporario, JSON.stringify(dados), {mode: 0o600});
          await rename(temporario, destino);
        } catch (erro) {
          await rm(temporario, {force: true});
          throw erro;
        }
      });
    },

    async ler(arquivo) {
      const bytes = await lerBytes(caminhoSeguro(raiz, arquivo));
      return bytes === null ? {dados: null, etag: null} : {dados: JSON.parse(bytes.toString("utf-8")), etag: etagDe(bytes)};
    }
  };
}

export function configurarArmazenamentoPasta() {
  registrarArmazenamento(criarArmazenamentoPasta(process.env.PAINEL_PASTA || "/srv/painel-sctie/armazem", process.env.PAINEL_AMBIENTE));
}
