import {criarServidor} from "./http.js";
import {configurarArmazenamentoS3} from "../api/_lib/armazem-s3.js";
import {sessaoConfigurada} from "../api/_lib/sessao.js";

if (process.env.PAINEL_ARMAZENAMENTO !== "s3") throw new Error("Configure PAINEL_ARMAZENAMENTO=s3 para o servidor institucional.");
if (!sessaoConfigurada()) throw new Error("Configure SESSAO_SEGREDO com pelo menos 32 caracteres.");
configurarArmazenamentoS3();
const servidor = criarServidor(process.env.PAINEL_ORIGEM);
const host = process.env.HOST || "127.0.0.1";
const porta = Number(process.env.PORT || 3000);
servidor.listen(porta, host, () => console.log(`Painel escutando em ${host}:${porta}.`));
process.once("SIGTERM", () => servidor.close());
