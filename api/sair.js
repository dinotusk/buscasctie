// GET /api/sair · encerra a sessão
import {cookieApaga, leSessao} from "./_lib/sessao.js";
import {ipDe, registra} from "./_lib/usuarios.js";

export default {
  async fetch(request) {
    const sessao = await leSessao(request);
    if (sessao) {
      await registra({acao: "saiu", ip: ipDe(request), usuario: sessao.u});
    }
    return new Response(null, {headers: {"cache-control": "no-store", location: "/?saiu=1", "set-cookie": cookieApaga()}, status: 303});
  }
};
