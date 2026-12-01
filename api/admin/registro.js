// GET /api/admin/registro?dias=7 · registro de acessos e ações (somente Administrador)
import {ler} from "../_lib/armazem.js";
import {autoriza} from "../_lib/autorizacao.js";

const json = (dados, status = 200, headers = {}) => Response.json(dados, {headers: {"cache-control": "no-store", ...headers}, status});

export default {
  async fetch(request) {
    const {usuario, status, erro, codigo} = await autoriza(request, {perfis: ["administrador"]});
    if (!usuario) {
      return json({erro, codigo}, status);
    }
    if (request.method !== "GET") {
      return json({erro: "Método não permitido."}, 405, {allow: "GET"});
    }
    const dias = Math.min(31, Math.max(1, Math.trunc(Number(new URL(request.url).searchParams.get("dias")) || 7)));
    const datas = Array.from({length: dias}, (_, i) => new Date(Date.now() - i * 864e5).toISOString().slice(0, 10));
    const partes = await Promise.all(datas.map(async (d) => {
      const {dados} = await ler(`registro/${d}.json`);
      if (dados === null || Array.isArray(dados)) {
        return dados || [];
      }
      throw new Error("Registro de acesso inválido");
    })).catch(() => null);
    if (!partes) {
      return json({erro: "O registro de acessos está indisponível. Tente novamente em instantes."}, 503);
    }
    const eventos = partes.flat().sort((a, b) => b.quando.localeCompare(a.quando));
    return json({dias, eventos});
  }
};
