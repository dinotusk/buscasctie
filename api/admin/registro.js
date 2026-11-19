// GET /api/admin/registro?dias=7 · registro de acessos e ações (somente Administrador)
import {ler} from "../_lib/armazem.js";
import {leSessao} from "../_lib/sessao.js";
import {carregaUsuarios} from "../_lib/usuarios.js";

const json = (dados, status = 200) => Response.json(dados, {headers: {"cache-control": "no-store"}, status});

export default {
  async fetch(request) {
    const sessao = await leSessao(request);
    const {lista} = await carregaUsuarios();
    const eu = (lista || []).find((x) => x.usuario === sessao?.u);
    if (!eu || eu.ativo === false || eu.perfil !== "administrador") {
      return json({erro: "Acesso restrito ao perfil Administrador."}, 403);
    }
    const dias = Math.min(31, Math.max(1, Number(new URL(request.url).searchParams.get("dias")) || 7));
    const datas = Array.from({length: dias}, (_, i) => new Date(Date.now() - i * 864e5).toISOString().slice(0, 10));
    const partes = await Promise.all(datas.map((d) => ler(`registro/${d}.json`).then((r) => (Array.isArray(r.dados) ? r.dados : [])).catch(() => [])));
    const eventos = partes.flat().sort((a, b) => b.quando.localeCompare(a.quando));
    return json({dias, eventos});
  }
};
