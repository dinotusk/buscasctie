// Painel SCTIE · usuário logado, página Minha conta e área de Administração (Usuários e Registro de acessos)
(function () {
  "use strict";
  const PERFIL_NOME = {administrador: "Administrador", atualizador: "Atualizador", consulta: "Consulta"};
  const PERFIL_DESC = {
    administrador: "Tudo do Atualizador + gerenciar usuários e ver o registro de acessos",
    atualizador: "Tudo do Consulta + publicar dados (próxima etapa)",
    consulta: "Ver páginas, gráficos, mapas e relatórios"
  };
  const ACOES = {
    administradorInicialCriado: "Administrador inicial criado",
    entrou: "Entrou",
    loginNegado: "Tentativa negada",
    saiu: "Saiu",
    trocaSenhaNegada: "Troca de senha negada",
    trocouSenha: "Trocou a senha",
    usuarioAlterar: "Alterou usuário",
    usuarioCriar: "Criou usuário",
    usuarioRedefinir: "Redefiniu senha"
  };
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({"\"": "&quot;", "&": "&amp;", "'": "&#39;", "<": "&lt;", ">": "&gt;"})[c]);
  const dataHora = (iso) => (iso ? new Date(iso).toLocaleString("pt-BR", {dateStyle: "short", timeStyle: "short"}) : "—");
  const tag = (p) => `<span class="adm-tag adm-${esc(p)}">${esc(PERFIL_NOME[p] || p)}</span>`;
  let eu = null;

  async function api(caminho, opcoes = {}) {
    const resposta = await fetch(caminho, {credentials: "same-origin", headers: {"content-type": "application/json"}, ...opcoes});
    if (resposta.status === 401) {
      location.href = "/";
      throw new Error("sessão expirada");
    }
    const dados = await resposta.json().catch(() => ({}));
    if (!resposta.ok) {
      throw new Error(dados.erro || "Não foi possível concluir. Tente de novo.");
    }
    return dados;
  }

  function mostraUsuario() {
    const chip = document.getElementById("usuario-topo");
    if (chip) {
      chip.innerHTML = `<span class="adm-avatar" aria-hidden="true">${esc(eu.nome.slice(0, 2).toUpperCase())}</span><span class="adm-quem">${esc(eu.nome)}<small>${esc(PERFIL_NOME[eu.perfil])}</small></span>`;
      chip.setAttribute("aria-label", `Minha conta: ${eu.nome}, perfil ${PERFIL_NOME[eu.perfil]}`);
      chip.hidden = false;
    }
    document.querySelectorAll("[data-so-admin]").forEach((el) => {
      el.hidden = eu.perfil !== "administrador";
    });
  }

  // Quem ainda usa senha temporária só navega depois de criar a senha pessoal
  function prendeNaConta() {
    if (eu && eu.trocarSenha && location.hash !== "#/conta") {
      location.hash = "#/conta";
    }
  }

  async function iniciar() {
    try {
      eu = await api("/api/eu");
      mostraUsuario();
      prendeNaConta();
      window.addEventListener("hashchange", prendeNaConta);
    } catch (erro) {
      console.warn("Painel: não foi possível ler o usuário", erro.message);
    }
  }

  const cabecalho = (titulo, sub, trilha) => `<nav class="trilha" aria-label="Você está em"><a href="#/">Início</a> › ${trilha}</nav>
<h1 class="titulo-pagina">${titulo}</h1><p class="adm-sub">${sub}</p>`;
  const aviso = (tipo, html) => `<div class="adm-msg adm-${tipo}" role="${tipo === "erro" ? "alert" : "status"}">${html}</div>`;

  // ---------------- Minha conta ----------------
  function conta(main) {
    if (!eu) {
      main.innerHTML = "<p>Carregando…</p>";
      setTimeout(() => conta(main), 400);
      return;
    }
    main.innerHTML = `${cabecalho("Minha conta", "Seus dados de acesso ao Painel.", "Minha conta")}
${eu.trocarSenha ? aviso("av", "<b>Crie sua senha pessoal para continuar.</b> Você entrou com uma senha temporária.") : ""}
<div class="adm-grid2">
  <section class="adm-caixa" aria-labelledby="t-dados"><h2 class="adm-h2" id="t-dados">Dados</h2>
    <table class="adm-t"><tr><th scope="row">Nome</th><td>${esc(eu.nome)}</td></tr><tr><th scope="row">Usuário</th><td>${esc(eu.usuario)}</td></tr>
    <tr><th scope="row">Área</th><td>${esc(eu.area || "—")}</td></tr><tr><th scope="row">Perfil</th><td>${tag(eu.perfil)}</td></tr>
    <tr><th scope="row">O que pode fazer</th><td>${esc(PERFIL_DESC[eu.perfil])}</td></tr></table>
  </section>
  <section class="adm-caixa" aria-labelledby="t-senha"><h2 class="adm-h2" id="t-senha">Trocar senha</h2>
    <form id="f-senha" class="adm-form">
      <div id="senha-msg"></div>
      <label for="s-atual">Senha atual${eu.trocarSenha ? " (a temporária)" : ""}</label><input id="s-atual" type="password" autocomplete="current-password" required>
      <label for="s-nova">Nova senha</label><input id="s-nova" type="password" autocomplete="new-password" minlength="10" required aria-describedby="s-regra">
      <p class="adm-dica" id="s-regra">Pelo menos 10 caracteres, com letras e números.</p>
      <label for="s-conf">Repita a nova senha</label><input id="s-conf" type="password" autocomplete="new-password" required>
      <div class="adm-acoes"><button class="adm-bt adm-pri" type="submit">Salvar nova senha</button></div>
    </form>
  </section>
</div>`;
    document.getElementById("f-senha").addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const msg = document.getElementById("senha-msg");
      const nova = document.getElementById("s-nova").value;
      if (nova !== document.getElementById("s-conf").value) {
        msg.innerHTML = aviso("erro", "As duas novas senhas não são iguais.");
        return;
      }
      try {
        await api("/api/eu", {body: JSON.stringify({atual: document.getElementById("s-atual").value, nova}), method: "POST"});
        const eraTemporaria = eu.trocarSenha;
        eu.trocarSenha = false;
        ev.target.reset();
        msg.innerHTML = aviso("ok", eraTemporaria ? "Senha criada. <a href=\"#/\">Ir para o Painel</a>" : "Senha alterada.");
      } catch (erro) {
        msg.innerHTML = aviso("erro", esc(erro.message));
      }
    });
  }

  // ---------------- Administração ----------------
  function pagina(main, aba) {
    if (!eu) {
      main.innerHTML = "<p>Carregando…</p>";
      setTimeout(() => pagina(main, aba), 400);
      return;
    }
    if (eu.perfil !== "administrador") {
      main.innerHTML = `${cabecalho("Administração", "", "Administração")}${aviso("erro", "Esta área é restrita ao perfil Administrador.")}`;
      return;
    }
    const atual = aba === "registro" ? "registro" : "usuarios";
    main.innerHTML = `${cabecalho("Administração do Painel", "Gerencie quem acessa o Painel e acompanhe os acessos.", "Administração")}
<nav class="adm-abas" aria-label="Seções da administração"><a href="#/admin" class="${atual === "usuarios" ? "on" : ""}"${atual === "usuarios" ? " aria-current=\"page\"" : ""}>Usuários</a><a href="#/admin/registro" class="${atual === "registro" ? "on" : ""}"${atual === "registro" ? " aria-current=\"page\"" : ""}>Registro de acessos</a></nav>
<div id="adm-corpo"><p>Carregando…</p></div>`;
    const corpo = document.getElementById("adm-corpo");
    if (atual === "registro") {
      registro(corpo);
    } else {
      usuarios(corpo);
    }
  }

  async function usuarios(corpo, mensagem = "") {
    let dados;
    try {
      dados = await api("/api/admin/usuarios");
    } catch (erro) {
      corpo.innerHTML = aviso("erro", esc(erro.message));
      return;
    }
    const opcoes = (sel) => dados.perfis.map((p) => `<option value="${p}"${p === sel ? " selected" : ""}>${PERFIL_NOME[p]}</option>`).join("");
    corpo.innerHTML = `<div id="adm-aviso">${mensagem}</div>
<div class="adm-ferr"><div class="adm-campo"><label for="u-busca">Buscar usuário</label><input id="u-busca" type="search" placeholder="Nome, usuário ou área"></div>
<span class="adm-esp"></span><a class="adm-bt adm-pri" href="#novo-usuario">+ Adicionar usuário</a></div>
<div class="adm-caixa adm-sem-borda"><div class="tabela-wrap" tabindex="0" role="region" aria-label="Tabela de usuários (role para os lados se precisar)"><table class="adm-t" id="u-tabela"><caption class="sr-only">Usuários do Painel</caption>
<thead><tr><th scope="col">Nome</th><th scope="col">Usuário</th><th scope="col">Área</th><th scope="col">Perfil</th><th scope="col">Situação</th><th scope="col">Último acesso</th><th scope="col"><span class="sr-only">Ações</span></th></tr></thead><tbody>
${dados.usuarios.map((u) => `<tr data-busca="${esc(`${u.nome} ${u.usuario} ${u.area}`.toLowerCase())}">
<td>${esc(u.nome)}${u.usuario === eu.usuario ? " <small>(você)</small>" : ""}</td><td>${esc(u.usuario)}</td><td>${esc(u.area || "—")}</td>
<td><label class="sr-only" for="p-${esc(u.usuario)}">Perfil de ${esc(u.nome)}</label><select id="p-${esc(u.usuario)}" data-perfil="${esc(u.usuario)}">${opcoes(u.perfil)}</select></td>
<td>${u.ativo ? "<span class=\"adm-ok\">Ativo</span>" : "<span class=\"adm-bloq\">Bloqueado</span>"}${u.trocarSenha ? "<br><small>senha temporária</small>" : ""}</td>
<td>${dataHora(u.ultimoAcesso)}</td>
<td class="adm-linha-acoes"><button type="button" class="adm-bt adm-ter" data-ativo="${esc(u.usuario)}" data-valor="${u.ativo ? "0" : "1"}">${u.ativo ? "Bloquear" : "Desbloquear"}</button><button type="button" class="adm-bt adm-ter" data-redefinir="${esc(u.usuario)}">Redefinir senha</button></td></tr>`).join("")}
</tbody></table></div></div>
<div class="adm-grid2">
<section class="adm-caixa" id="novo-usuario" aria-labelledby="t-novo"><h2 class="adm-h2" id="t-novo">Adicionar usuário</h2>
<form id="f-novo" class="adm-form">
<label for="n-usuario">Usuário</label><input id="n-usuario" required pattern="[a-z0-9][a-z0-9._\\-]{2,39}" placeholder="ex.: maria.silva" autocapitalize="none" spellcheck="false" aria-describedby="n-regra">
<p class="adm-dica" id="n-regra">Letras minúsculas, números, ponto ou hífen. Use o mesmo usuário da rede do Ministério, para facilitar a mudança para o DATASUS.</p>
<label for="n-nome">Nome</label><input id="n-nome" required maxlength="80">
<label for="n-area">Área</label><input id="n-area" maxlength="60" placeholder="ex.: DAF, DECIT, Gabinete">
<label for="n-perfil">Perfil</label><select id="n-perfil">${opcoes("consulta")}</select>
<div class="adm-acoes"><button class="adm-bt adm-pri" type="submit">Salvar</button></div></form></section>
<section class="adm-caixa" aria-labelledby="t-perfis"><h2 class="adm-h2" id="t-perfis">O que cada perfil pode fazer</h2>
<table class="adm-t">${dados.perfis.map((p) => `<tr><td>${tag(p)}</td><td>${esc(PERFIL_DESC[p])}</td></tr>`).join("")}</table>
<p class="adm-dica">Ao criar um usuário ou redefinir a senha, o Painel gera uma <b>senha temporária</b>, mostrada uma única vez. Envie-a à pessoa por um canal seguro; no primeiro acesso ela cria a senha pessoal.</p></section></div>`;

    const avisa = (html) => {
      document.getElementById("adm-aviso").innerHTML = html;
      document.getElementById("adm-aviso").scrollIntoView({block: "center"});
    };
    const temporaria = (usuario, senha) => aviso("ok", `Senha temporária de <b>${esc(usuario)}</b>: <code class="adm-senha">${esc(senha)}</code> <button type="button" class="adm-bt adm-ter" data-copiar="${esc(senha)}">Copiar</button><br><small>Ela não será mostrada de novo. A pessoa troca no primeiro acesso.</small>`);
    const executa = async (corpoReq, sucesso) => {
      try {
        const r = await api("/api/admin/usuarios", {body: JSON.stringify(corpoReq), method: "POST"});
        await usuarios(corpo, r.senhaTemporaria ? temporaria(r.usuario.usuario, r.senhaTemporaria) : aviso("ok", sucesso));
        document.getElementById("adm-aviso").scrollIntoView({block: "center"});
      } catch (erro) {
        avisa(aviso("erro", esc(erro.message)));
      }
    };

    document.getElementById("u-busca").addEventListener("input", (ev) => {
      const t = ev.target.value.trim().toLowerCase();
      corpo.querySelectorAll("#u-tabela tbody tr").forEach((tr) => {
        tr.hidden = Boolean(t) && !tr.dataset.busca.includes(t);
      });
    });
    // onchange/onclick (e não addEventListener): a lista é redesenhada a cada ação e não pode acumular ouvintes
    corpo.onchange = (ev) => {
      const usuario = ev.target.dataset.perfil;
      if (usuario) {
        executa({acao: "alterar", perfil: ev.target.value, usuario}, `Perfil de ${esc(usuario)} alterado para ${esc(PERFIL_NOME[ev.target.value])}.`);
      }
    };
    corpo.onclick = (ev) => {
      const b = ev.target.closest("button");
      if (!b) {
        return;
      }
      if (b.dataset.copiar) {
        navigator.clipboard.writeText(b.dataset.copiar).then(() => {
          b.textContent = "Copiada";
        });
      } else if (b.dataset.ativo || b.dataset.redefinir) {
        const ativar = b.dataset.valor === "1";
        // Ações que tiram o acesso pedem um segundo clique no próprio botão
        if (!ativar && b.dataset.confirmar !== "1") {
          b.dataset.confirmar = "1";
          b.dataset.texto = b.textContent;
          b.textContent = b.dataset.redefinir ? "Confirmar nova senha?" : "Confirmar bloqueio?";
          b.classList.add("adm-confirma");
          setTimeout(() => {
            if (b.isConnected) {
              b.dataset.confirmar = "";
              b.textContent = b.dataset.texto;
              b.classList.remove("adm-confirma");
            }
          }, 6000);
          return;
        }
        if (b.dataset.redefinir) {
          executa({acao: "redefinir", usuario: b.dataset.redefinir}, "");
        } else {
          executa({acao: "alterar", ativo: ativar, usuario: b.dataset.ativo}, `${esc(b.dataset.ativo)} ${ativar ? "desbloqueado" : "bloqueado"}.`);
        }
      }
    };
    document.getElementById("f-novo").addEventListener("submit", (ev) => {
      ev.preventDefault();
      executa({
        acao: "criar",
        area: document.getElementById("n-area").value,
        nome: document.getElementById("n-nome").value,
        perfil: document.getElementById("n-perfil").value,
        usuario: document.getElementById("n-usuario").value.trim().toLowerCase()
      }, "");
    });
  }

  async function registro(corpo) {
    corpo.innerHTML = `<div class="adm-ferr"><div class="adm-campo"><label for="r-dias">Período</label><select id="r-dias"><option value="1">Hoje</option><option value="7" selected>Últimos 7 dias</option><option value="31">Últimos 31 dias</option></select></div>
<div class="adm-campo"><label for="r-filtro">Filtrar</label><input id="r-filtro" type="search" placeholder="Usuário ou ação"></div><span class="adm-esp"></span><button type="button" class="adm-bt adm-sec" id="r-csv">Baixar CSV</button></div>
<div id="r-lista"><p>Carregando…</p></div>`;
    let eventos = [];
    const desenha = () => {
      const t = document.getElementById("r-filtro").value.trim().toLowerCase();
      const lista = eventos.filter((e) => !t || `${e.usuario} ${ACOES[e.acao] || e.acao} ${e.alvo || ""} ${e.detalhe || ""}`.toLowerCase().includes(t));
      document.getElementById("r-lista").innerHTML = lista.length ? `<div class="adm-caixa adm-sem-borda"><div class="tabela-wrap" tabindex="0" role="region" aria-label="Tabela do registro de acessos (role para os lados se precisar)"><table class="adm-t"><caption class="sr-only">Registro de acessos</caption>
<thead><tr><th scope="col">Data e hora</th><th scope="col">Usuário</th><th scope="col">Ação</th><th scope="col">Detalhe</th><th scope="col">IP</th></tr></thead><tbody>
${lista.slice(0, 500).map((e) => `<tr><td>${dataHora(e.quando)}</td><td>${esc(e.usuario)}</td><td${e.acao === "loginNegado" ? " class=\"adm-bloq\"" : ""}>${esc(ACOES[e.acao] || e.acao)}</td><td>${esc([e.alvo, e.detalhe].filter(Boolean).join(": ") || "—")}</td><td>${esc(e.ip || "")}</td></tr>`).join("")}
</tbody></table></div></div>${lista.length > 500 ? "<p class=\"adm-dica\">Mostrando os 500 mais recentes. Baixe o CSV para ver todos.</p>" : ""}` : "<p>Nenhum registro no período.</p>";
    };
    const carrega = async () => {
      try {
        ({eventos} = await api(`/api/admin/registro?dias=${document.getElementById("r-dias").value}`));
        desenha();
      } catch (erro) {
        document.getElementById("r-lista").innerHTML = aviso("erro", esc(erro.message));
      }
    };
    document.getElementById("r-dias").addEventListener("change", carrega);
    document.getElementById("r-filtro").addEventListener("input", desenha);
    document.getElementById("r-csv").addEventListener("click", () => {
      const linhas = [["data_hora", "usuario", "acao", "alvo", "detalhe", "ip"], ...eventos.map((e) => [e.quando, e.usuario, ACOES[e.acao] || e.acao, e.alvo || "", e.detalhe || "", e.ip || ""])];
      const csv = linhas.map((l) => l.map((v) => `"${String(v).replace(/"/g, "\"\"")}"`).join(";")).join("\r\n");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([`﻿${csv}`], {type: "text/csv;charset=utf-8"}));
      a.download = `painel-sctie-registro-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
    });
    carrega();
  }

  window.PainelAdmin = {conta, pagina};
  iniciar();
})();
