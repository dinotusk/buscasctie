// GET /api/eu · dados do usuário logado (nome, perfil, se precisa trocar a senha)
// POST /api/eu · troca a própria senha {atual, nova}
import {cookieApaga, leSessao} from "./_lib/sessao.js";
import {alteraUsuarios, carregaUsuarios, confere, embaralha, ipDe, publico, registra, senhaFraca} from "./_lib/usuarios.js";

const json = (dados, status = 200, extra = {}) => Response.json(dados, {headers: {"cache-control": "no-store", ...extra}, status});

export default {
  async fetch(request) {
    const sessao = await leSessao(request);
    if (!sessao) {
      return json({erro: "sessão expirada"}, 401);
    }
    const {lista} = await carregaUsuarios();
    const u = (lista || []).find((x) => x.usuario === sessao.u);
    if (!u || u.ativo === false) {
      return json({erro: "usuário sem acesso"}, 401, {"set-cookie": cookieApaga()});
    }
    if (request.method === "GET") {
      return json(publico(u));
    }
    if (request.method !== "POST") {
      return json({erro: "método não permitido"}, 405);
    }

    const corpo = await request.json().catch(() => ({}));
    if (!(await confere(String(corpo.atual || ""), u.senha))) {
      await registra({acao: "trocaSenhaNegada", ip: ipDe(request), usuario: u.usuario});
      return json({erro: "A senha atual está incorreta."}, 400);
    }
    const problema = senhaFraca(corpo.nova);
    if (problema) {
      return json({erro: problema}, 400);
    }
    if (corpo.nova === corpo.atual) {
      return json({erro: "A nova senha precisa ser diferente da atual."}, 400);
    }
    const novaSenha = await embaralha(String(corpo.nova));
    const r = await alteraUsuarios((l) => {
      const x = l.find((y) => y.usuario === u.usuario);
      if (!x) {
        return {erro: "Usuário não encontrado."};
      }
      x.senha = novaSenha;
      x.trocarSenha = false;
      return {ok: true};
    });
    if (r.erro) {
      return json({erro: r.erro}, 503);
    }
    await registra({acao: "trocouSenha", ip: ipDe(request), usuario: u.usuario});
    return json({ok: true});
  }
};
