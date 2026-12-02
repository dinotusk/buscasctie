// GET /api/eu · dados do usuário logado (nome, perfil, se precisa trocar a senha)
// POST /api/eu · troca a própria senha {atual, nova}
import {autoriza, mesmaOrigem} from "./_lib/autorizacao.js";
import {cookieApaga, cookieSessao, criaSessao} from "./_lib/sessao.js";
import {alteraUsuarios, confere, embaralha, ipDe, publico, registra, registraSessao, senhaFraca, sessaoAtiva} from "./_lib/usuarios.js";

const json = (dados, status = 200, extra = {}) => Response.json(dados, {headers: {"cache-control": "no-store", ...extra}, status});

export default {
  async fetch(request) {
    const {usuario: u, sessao, erro, status, codigo} = await autoriza(request, {permiteTemporaria: true});
    if (!u) {
      return json({erro, codigo}, status, status === 401 ? {"set-cookie": cookieApaga()} : {});
    }
    if (request.method === "GET") {
      return json(publico(u));
    }
    if (request.method !== "POST") {
      return json({erro: "Método não permitido."}, 405, {allow: "GET, POST"});
    }
    if (!mesmaOrigem(request)) {
      return json({erro: "Origem não permitida."}, 403);
    }
    const corpo = await request.json().catch(() => null);
    if (typeof corpo?.atual !== "string" || typeof corpo.nova !== "string") {
      return json({erro: "Informe a senha atual e a nova senha."}, 400);
    }
    if (!(await confere(corpo.atual, u.senha))) {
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
    const novaSenha = await embaralha(corpo.nova);
    const nova = await criaSessao(u.usuario);
    const r = await alteraUsuarios((l) => {
      const x = l.find((y) => y.usuario === u.usuario);
      if (!x || !sessaoAtiva(x, sessao) || x.senha !== u.senha) {
        return {erro: "Sessão expirada.", status: 401};
      }
      x.senha = novaSenha;
      x.trocarSenha = false;
      x.sessoes = [];
      registraSessao(x, nova.sessao);
      x.falhas = 0;
      delete x.bloqueadoAte;
      return {ok: true};
    }).catch(() => ({erro: "Não foi possível gravar agora. Tente novamente em instantes.", status: 503}));
    if (r.erro) {
      return json({erro: r.erro}, r.status);
    }
    await registra({acao: "trocouSenha", ip: ipDe(request), usuario: u.usuario});
    return json({ok: true}, 200, {"set-cookie": cookieSessao(nova.token)});
  }
};
