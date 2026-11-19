// /api/admin/usuarios · somente perfil Administrador
// GET  → lista de usuários (sem senhas)
// POST → {acao: "criar" | "alterar" | "redefinir", usuario, nome, area, perfil, ativo}
import {leSessao} from "../_lib/sessao.js";
import {PERFIS, carregaUsuarios, embaralha, ipDe, publico, registra, salvaUsuarios, senhaTemporaria, usuarioValido} from "../_lib/usuarios.js";

const json = (dados, status = 200) => Response.json(dados, {headers: {"cache-control": "no-store"}, status});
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
    const sessao = await leSessao(request);
    const {lista, etag} = await carregaUsuarios();
    const eu = (lista || []).find((x) => x.usuario === sessao?.u);
    if (!eu || eu.ativo === false || eu.perfil !== "administrador") {
      return json({erro: "Acesso restrito ao perfil Administrador."}, 403);
    }
    if (request.method === "GET") {
      return json({perfis: PERFIS, usuarios: lista.map(publico).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))});
    }
    if (request.method !== "POST") {
      return json({erro: "método não permitido"}, 405);
    }

    const c = await request.json().catch(() => ({}));
    const resultado = await executa(lista, c, eu);
    if (resultado.erro) {
      return json({erro: resultado.erro}, 400);
    }
    const {alvo, detalhe, temporaria} = resultado;
    alvo.alteradoEm = new Date().toISOString();
    alvo.alteradoPor = eu.usuario;
    try {
      await salvaUsuarios(lista, etag);
    } catch {
      return json({erro: "Outra pessoa alterou a lista ao mesmo tempo. Atualize a página e tente de novo."}, 409);
    }
    await registra({acao: `usuario${c.acao[0].toUpperCase()}${c.acao.slice(1)}`, alvo: alvo.usuario, detalhe, ip: ipDe(request), usuario: eu.usuario});
    return json({ok: true, usuario: publico(alvo), ...(temporaria ? {senhaTemporaria: temporaria} : {})});
  }
};
