// POST /api/entrar · confere usuário e senha e abre a sessão
import {mesmaOrigem} from "./_lib/autorizacao.js";
import {cookieSessao, criaSessao, destinoSeguro, sessaoConfigurada} from "./_lib/sessao.js";
import {alteraUsuarios, bloqueioAte, carregaUsuarios, confere, embaralha, ipDe, registra, registraFalha, registraSessao, salvaUsuarios, usuarioValido} from "./_lib/usuarios.js";

const indisponivel = () => new Response("Não foi possível entrar agora. Tente novamente em instantes.", {headers: {"cache-control": "no-store"}, status: 503});

// Volta para a tela de login mantendo a página pedida (o trecho depois de "#")
const falha = (erro, volta) => {
  const [, hash] = destinoSeguro(volta).split("#");
  return new Response(null, {headers: {"cache-control": "no-store", location: `/?erro=${erro}${hash ? `#${hash}` : ""}`}, status: 303});
};

// Primeiro acesso: só o administrador inicial (ADMIN_INICIAL) entra, com a senha de implantação (SITE_SENHA).
// Ele é criado com senha temporária e precisa criar a senha pessoal.
async function criaAdminInicial(usuario, senha, ip) {
  const inicial = (process.env.ADMIN_INICIAL || "").toLowerCase();
  if (!inicial || usuario !== inicial || !process.env.SITE_SENHA || senha !== process.env.SITE_SENHA) {
    await registra({acao: "loginNegado", detalhe: "sem usuários cadastrados", ip, usuario});
    return null;
  }
  const lista = [{
    area: "COMAV/SCTIE",
    ativo: true,
    criadoEm: new Date().toISOString(),
    nome: inicial,
    perfil: "administrador",
    senha: await embaralha(senha),
    trocarSenha: true,
    usuario: inicial
  }];
  try {
    await salvaUsuarios(lista, null);
  } catch (erro) {
    const {lista: existente} = await carregaUsuarios();
    if (existente) {
      return existente;
    }
    throw erro;
  }
  await registra({acao: "administradorInicialCriado", ip, usuario});
  return lista;
}

async function entrar(request, form) {
  const usuario = String(form.get("usuario") || "").trim().toLowerCase();
  const senha = String(form.get("senha") || "");
  const volta = String(form.get("volta") || "/");
  const ip = ipDe(request);
  if (!usuarioValido(usuario) || !senha) {
    return falha("senha", volta);
  }

  let {lista} = await carregaUsuarios();

  // Primeiro acesso: ainda não há usuários
  if (!lista) {
    lista = await criaAdminInicial(usuario, senha, ip);
    if (!lista) {
      return falha("senha", volta);
    }
  }

  const u = lista.find((x) => x.usuario === usuario);
  if (!u || u.ativo === false) {
    await registra({acao: "loginNegado", detalhe: u ? "usuário bloqueado" : "usuário não cadastrado", ip, usuario});
    return falha("senha", volta);
  }
  if (bloqueioAte(u)) {
    await registra({acao: "loginNegado", detalhe: "muitas tentativas", ip, usuario});
    return falha("tentativas", volta);
  }
  if (!(await confere(senha, u.senha))) {
    const r = await alteraUsuarios((l) => {
      const x = l.find((y) => y.usuario === usuario);
      if (x && x.ativo !== false && x.senha === u.senha && !bloqueioAte(x)) {
        registraFalha(x);
      }
      return {travado: Boolean(x && bloqueioAte(x))};
    });
    await registra({acao: "loginNegado", detalhe: "senha incorreta", ip, usuario});
    return r.status === 503 ? indisponivel() : falha(r.travado ? "tentativas" : "senha", volta);
  }

  const {sessao, token} = await criaSessao(usuario);
  const r = await alteraUsuarios((l) => {
    const x = l.find((y) => y.usuario === usuario);
    if (!x || x.ativo === false || x.senha !== u.senha || bloqueioAte(x)) {
      return {erro: "credencial alterada", travado: Boolean(x && bloqueioAte(x))};
    }
    x.falhas = 0;
    delete x.bloqueadoAte;
    x.ultimoAcesso = new Date().toISOString();
    registraSessao(x, sessao);
    return {trocarSenha: x.trocarSenha};
  });
  if (r.erro) {
    return r.status === 503 ? indisponivel() : falha(r.travado ? "tentativas" : "senha", volta);
  }
  await registra({acao: "entrou", ip, usuario});

  const destino = r.trocarSenha ? "/#/conta" : destinoSeguro(volta);
  return new Response(null, {headers: {"cache-control": "no-store", location: destino, "set-cookie": cookieSessao(token)}, status: 303});
}

export default {
  async fetch(request) {
    if (request.method !== "POST") {
      return new Response("Método não permitido", {headers: {allow: "POST"}, status: 405});
    }
    if (!mesmaOrigem(request)) {
      return new Response("Origem não permitida", {status: 403});
    }
    if (!sessaoConfigurada()) {
      return indisponivel();
    }
    const form = await request.formData().catch(() => null);
    if (!form) {
      return new Response("Formulário de acesso inválido.", {headers: {"cache-control": "no-store"}, status: 400});
    }
    try {
      return await entrar(request, form);
    } catch {
      return indisponivel();
    }
  }
};
