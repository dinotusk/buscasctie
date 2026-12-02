// /api/admin/usuarios · somente perfil Administrador
// GET  → lista de usuários (sem senhas)
// POST → {acao: "criar" | "alterar" | "redefinir", usuario, nome, area, perfil, ativo}
import {autoriza, mesmaOrigem} from "../_lib/autorizacao.js";
import {PERFIS, alteraUsuarios, embaralha, ipDe, publico, registra, senhaTemporaria, sessaoAtiva, usuarioValido} from "../_lib/usuarios.js";

const json = (dados, status = 200, headers = {}) => Response.json(dados, {headers: {"cache-control": "no-store", ...headers}, status});
const texto = (v, max) => String(v || "").replace(/[<>]/g, "").trim().slice(0, max);

// Cada ação devolve {erro} ou {alvo, temporaria, detalhe}
async function criar(lista, c, usuario, eu) {
  if (!usuarioValido(usuario)) {
    return {erro: "Usuário inválido: use de 3 a 40 letras minúsculas, números, ponto, hífen ou sublinhado (ex.: maria.silva)."};
  }
  if (lista.some((x) => x.usuario === usuario)) {
    return {erro: "Esse usuário já existe."};
  }
  if (!PERFIS.includes(c.perfil)) {
    return {erro: "Perfil inválido."};
  }
  const temporaria = senhaTemporaria();
  const alvo = {
    area: texto(c.area, 60),
    ativo: true,
    criadoEm: new Date().toISOString(),
    criadoPor: eu.usuario,
    nome: texto(c.nome, 80) || usuario,
    perfil: c.perfil,
    senha: await embaralha(temporaria),
    trocarSenha: true,
    usuario
  };
  lista.push(alvo);
  return {alvo, detalhe: `perfil ${alvo.perfil}`, temporaria};
}

async function redefinir(alvo) {
  const temporaria = senhaTemporaria();
  alvo.senha = await embaralha(temporaria);
  alvo.trocarSenha = true;
  alvo.sessoes = [];
  alvo.falhas = 0;
  delete alvo.bloqueadoAte;
  return {alvo, detalhe: "senha temporária gerada", temporaria};
}

function alterar(lista, alvo, c) {
  if ("perfil" in c && !PERFIS.includes(c.perfil)) {
    return {erro: "Perfil inválido."};
  }
  const novoPerfil = "perfil" in c ? c.perfil : alvo.perfil;
  const novoAtivo = "ativo" in c ? Boolean(c.ativo) : alvo.ativo !== false;
  // Evita ficar sem nenhum administrador ativo
  const outrosAdmins = lista.filter((x) => x !== alvo && x.perfil === "administrador" && x.ativo !== false).length;
  if (alvo.perfil === "administrador" && (novoPerfil !== "administrador" || !novoAtivo) && outrosAdmins === 0) {
    return {erro: "O Painel precisa de pelo menos um Administrador ativo."};
  }
  alvo.perfil = novoPerfil;
  alvo.ativo = novoAtivo;
  if (!novoAtivo) {
    alvo.sessoes = [];
  }
  if ("nome" in c) {
    alvo.nome = texto(c.nome, 80) || alvo.usuario;
  }
  if ("area" in c) {
    alvo.area = texto(c.area, 60);
  }
  return {alvo, detalhe: `perfil ${alvo.perfil}, ${alvo.ativo ? "ativo" : "bloqueado"}`, temporaria: ""};
}

async function executa(lista, c, eu) {
  const usuario = String(c.usuario || "").trim().toLowerCase();
  if (c.acao === "criar") {
    return criar(lista, c, usuario, eu);
  }
  const alvo = lista.find((x) => x.usuario === usuario);
  if (!alvo) {
    return {erro: "Usuário não encontrado."};
  }
  if (c.acao === "redefinir") {
    return redefinir(alvo);
  }
  if (c.acao === "alterar") {
    return alterar(lista, alvo, c);
  }
  return {erro: "Ação inválida."};
}

export default {
  async fetch(request) {
    const {usuario: eu, sessao, lista, status, erro, codigo} = await autoriza(request, {perfis: ["administrador"], incluiLista: request.method === "GET"});
    if (!eu) {
      return json({erro, codigo}, status);
    }
    if (request.method === "GET") {
      return json({perfis: PERFIS, usuarios: lista.map(publico).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))});
    }
    if (request.method !== "POST") {
      return json({erro: "Método não permitido."}, 405, {allow: "GET, POST"});
    }
    if (!mesmaOrigem(request)) {
      return json({erro: "Origem não permitida."}, 403);
    }

    const c = await request.json().catch(() => null);
    if (!c || typeof c.usuario !== "string" || !["criar", "alterar", "redefinir"].includes(c.acao) || ("ativo" in c && typeof c.ativo !== "boolean")) {
      return json({erro: "Informe uma ação e um usuário válidos."}, 400);
    }
    const resultado = await alteraUsuarios(async (l) => {
      const atual = l.find(({usuario}) => usuario === eu.usuario);
      if (!atual || !sessaoAtiva(atual, sessao)) {
        return {erro: "Sessão expirada.", status: 401};
      }
      if (atual.perfil !== "administrador" || atual.trocarSenha) {
        return {erro: "Acesso restrito ao perfil Administrador.", status: 403};
      }
      const r = await executa(l, c, atual);
      if (!r.erro) {
        r.alvo.alteradoEm = new Date().toISOString();
        r.alvo.alteradoPor = eu.usuario;
      }
      return r;
    }).catch(() => ({erro: "O cadastro de usuários está indisponível.", status: 503}));
    if (resultado.erro) {
      return json({erro: resultado.erro}, resultado.status || 400);
    }
    const {alvo, detalhe, temporaria} = resultado;
    await registra({acao: `usuario${c.acao[0].toUpperCase()}${c.acao.slice(1)}`, alvo: alvo.usuario, detalhe, ip: ipDe(request), usuario: eu.usuario});
    return json({ok: true, usuario: publico(alvo), ...(temporaria ? {senhaTemporaria: temporaria} : {})});
  }
};
