import {criarServidor} from "./http.js";
import {sessaoConfigurada} from "../api/_lib/sessao.js";

// Pasta local (padrão) ou S3. A biblioteca da AWS só é carregada quando o S3 é escolhido.
const tipo = process.env.PAINEL_ARMAZENAMENTO || "pasta";
if (!["pasta", "s3"].includes(tipo)) throw new Error("Configure PAINEL_ARMAZENAMENTO=pasta ou s3 para o servidor institucional.");
if (!sessaoConfigurada()) throw new Error("Configure SESSAO_SEGREDO com pelo menos 32 caracteres.");
process.env.PAINEL_ARMAZENAMENTO = tipo;
if (tipo === "s3") {
  (await import("../api/_lib/armazem-s3.js")).configurarArmazenamentoS3();
} else {
  (await import("../api/_lib/armazem-pasta.js")).configurarArmazenamentoPasta();
}
const servidor = criarServidor(process.env.PAINEL_ORIGEM);
const host = process.env.HOST || "127.0.0.1";
const porta = Number(process.env.PORT || 3000);
servidor.listen(porta, host, () => console.log(`Painel escutando em ${host}:${porta} (armazenamento: ${tipo}).`));
process.once("SIGTERM", () => servidor.close());
