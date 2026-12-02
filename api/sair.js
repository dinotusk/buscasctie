import {autoriza, mesmaOrigem} from "./_lib/autorizacao.js";
import {cookieApaga} from "./_lib/sessao.js";
import {alteraUsuarios, ipDe, registra, sessaoAtiva} from "./_lib/usuarios.js";

const resposta = (texto, status, headers = {}) => new Response(texto, {status, headers: {"cache-control": "no-store", ...headers}});

export default {
  async fetch(request) {
    if (request.method !== "POST") {
      return resposta("Método não permitido.", 405, {allow: "POST"});
    }
    if (!mesmaOrigem(request)) {
      return resposta("Origem não permitida.", 403);
    }
    const acesso = await autoriza(request, {permiteTemporaria: true});
    if (acesso.status === 503) {
      return resposta(acesso.erro, 503);
    }
    if (acesso.usuario) {
      const r = await alteraUsuarios((lista) => {
        const u = lista.find(({usuario}) => usuario === acesso.sessao.u);
        if (!u || !sessaoAtiva(u, acesso.sessao)) {
          return {erro: "Sessão expirada.", status: 401};
        }
        u.sessoes = u.sessoes.filter(({id}) => id !== acesso.sessao.id);
        return {ok: true};
      }).catch(() => ({erro: "Não foi possível sair agora. Tente novamente em instantes.", status: 503}));
      if (r.status === 503) {
        return resposta(r.erro, 503);
      }
      if (r.ok) {
        await registra({acao: "saiu", ip: ipDe(request), usuario: acesso.sessao.u});
      }
    }
    return resposta(null, 303, {location: "/?saiu=1", "set-cookie": cookieApaga()});
  }
};
