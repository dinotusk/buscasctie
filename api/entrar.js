// POST /api/entrar · confere usuário e senha e abre a sessão
import {cookieSessao, criaSessao, destinoSeguro} from "./_lib/sessao.js";
import {bloqueioAte, carregaUsuarios, confere, embaralha, ipDe, registra, registraFalha, salvaUsuarios, usuarioValido} from "./_lib/usuarios.js";

// Volta para a tela de login mantendo a página pedida (o trecho depois de "#")
const falha = (erro, volta) => {
  const [, hash] = destinoSeguro(volta).split("#");
  return new Response(null, {headers: {"cache-control": "no-store", location: `/?erro=${erro}${hash ? `#${hash}` : ""}`}, status: 303});
};

export default {
  async fetch(request) {
    if (request.method !== "POST") {
      return new Response("Método não permitido", {status: 405});
    }
    const form = await request.formData();
    const usuario = String(form.get("usuario") || "").trim().toLowerCase();
    const senha = String(form.get("senha") || "");
    const volta = String(form.get("volta") || "/");
    const ip = ipDe(request);
    if (!usuarioValido(usuario) || !senha) {
      return falha("senha", volta);
    }

    let {lista, etag} = await carregaUsuarios();

    // Primeiro acesso: ainda não há usuários. Só o administrador inicial entra, com a senha de implantação.
    if (!lista) {
      const inicial = (process.env.ADMIN_INICIAL || "").toLowerCase();
      if (!inicial || usuario !== inicial || !process.env.SITE_SENHA || senha !== process.env.SITE_SENHA) {
        await registra({acao: "loginNegado", detalhe: "sem usuários cadastrados", ip, usuario});
        return falha("senha", volta);
      }
      lista = [{
        area: "COMAV/SCTIE",
        ativo: true,
        criadoEm: new Date().toISOString(),
        nome: inicial,
        perfil: "administrador",
        senha: await embaralha(senha),
        trocarSenha: true,
        usuario: inicial
      }];
      etag = null;
      await salvaUsuarios(lista, etag);
      ({lista, etag} = await carregaUsuarios());
      await registra({acao: "administradorInicialCriado", ip, usuario});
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
      registraFalha(u);
      await salvaUsuarios(lista, etag).catch(() => null);
      await registra({acao: "loginNegado", detalhe: "senha incorreta", ip, usuario});
      return falha(bloqueioAte(u) ? "tentativas" : "senha", volta);
    }

    u.falhas = 0;
    delete u.bloqueadoAte;
    u.ultimoAcesso = new Date().toISOString();
    await salvaUsuarios(lista, etag).catch(() => null);
    await registra({acao: "entrou", ip, usuario});

    const sessao = await criaSessao({n: u.nome, p: u.perfil, u: u.usuario});
    const destino = u.trocarSenha ? "/#/conta" : destinoSeguro(volta);
    return new Response(null, {headers: {"cache-control": "no-store", location: destino, "set-cookie": cookieSessao(sessao)}, status: 303});
  }
};
