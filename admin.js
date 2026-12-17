// Painel SCTIE: usuário logado, página Minha conta e área de Administração (Usuários e Registro de acessos)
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
    ajusteDesfeito: "Desfez ajuste de dado",
    ajusteManual: "Ajustou dado",
    entrou: "Entrou",
    loginNegado: "Tentativa negada",
    saiu: "Saiu",
    trocaSenhaNegada: "Troca de senha negada",
    trocouSenha: "Trocou a senha",
    usuarioAlterar: "Alterou usuário",
    usuarioCriar: "Criou usuário",
    usuarioRedefinir: "Redefiniu senha"
  };
  const GESTAO = ["atualizador", "administrador"];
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
    document.querySelectorAll("[data-gestao]").forEach((el) => {
      el.hidden = !GESTAO.includes(eu.perfil);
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
  // Campo de senha com botão Mostrar/Ocultar (começa oculto)
  const campoSenha = (id, attrs) => `<span class="senha-campo"><input id="${id}" type="password" ${attrs}><button type="button" class="senha-ver" aria-controls="${id}" aria-pressed="false" aria-label="Mostrar ou ocultar a senha deste campo">Mostrar</button></span>`;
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
      <label for="s-atual">Senha atual${eu.trocarSenha ? " (a temporária)" : ""}</label>${campoSenha("s-atual", 'autocomplete="current-password" required')}
      <label for="s-nova">Nova senha</label>${campoSenha("s-nova", 'autocomplete="new-password" minlength="10" required aria-describedby="s-regra"')}
      <p class="adm-dica" id="s-regra">Pelo menos 10 caracteres, com letras e números.</p>
      <label for="s-conf">Repita a nova senha</label>${campoSenha("s-conf", 'autocomplete="new-password" required aria-describedby="s-conf-erro"')}<p class="adm-erro" id="s-conf-erro" hidden></p>
      <div class="adm-acoes"><button class="adm-bt adm-pri" type="submit">Salvar nova senha</button></div>
    </form>
  </section>
</div>`;
    document.querySelectorAll("#f-senha .senha-ver").forEach((b) => b.addEventListener("click", () => {
      const inp = document.getElementById(b.getAttribute("aria-controls")); const ver = inp.type === "password";
      inp.type = ver ? "text" : "password"; b.setAttribute("aria-pressed", ver); b.textContent = ver ? "Ocultar" : "Mostrar";
    }));
    document.getElementById("f-senha").addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const msg = document.getElementById("senha-msg");
      const nova = document.getElementById("s-nova").value;
      const conf = document.getElementById("s-conf"), confErro = document.getElementById("s-conf-erro");
      if (nova !== conf.value) {
        confErro.textContent = "As duas novas senhas não são iguais."; confErro.hidden = false; conf.setAttribute("aria-invalid", "true"); conf.focus();
        return;
      }
      confErro.hidden = true; conf.removeAttribute("aria-invalid");
      try {
        await api("/api/eu", {body: JSON.stringify({atual: document.getElementById("s-atual").value, nova}), method: "POST"});
        const eraTemporaria = eu.trocarSenha;
        eu.trocarSenha = false;
        ev.target.reset();
        ev.target.querySelectorAll(".senha-ver").forEach((b) => { document.getElementById(b.getAttribute("aria-controls")).type = "password"; b.setAttribute("aria-pressed", "false"); b.textContent = "Mostrar"; });
        msg.innerHTML = aviso("ok", eraTemporaria ? "Senha criada. <a href=\"#/\">Ir para o Painel</a>" : "Senha alterada.");
      } catch (erro) {
        msg.innerHTML = aviso("erro", esc(erro.message));
      }
    });
  }

  // ---------------- Administração ----------------
  // Abas conforme o perfil: Ajustes de dados (Atualizador e Administrador); Usuários e Registro (Administrador)
  function pagina(main, aba) {
    if (!eu) {
      main.innerHTML = "<p>Carregando…</p>";
      setTimeout(() => pagina(main, aba), 400);
      return;
    }
    if (!GESTAO.includes(eu.perfil)) {
      main.innerHTML = `${cabecalho("Administração", "", "Administração")}${aviso("erro", "Esta área é restrita aos perfis Atualizador e Administrador.")}`;
      return;
    }
    const admin = eu.perfil === "administrador";
    const abas = [...admin ? [["usuarios", "Usuários", "#/admin"]] : [], ["ajustes", "Ajustes de dados", "#/admin/ajustes"], ...admin ? [["registro", "Registro de acessos", "#/admin/registro"]] : []];
    const atual = abas.some(([id]) => id === aba) ? aba : abas[0][0];
    main.innerHTML = `${cabecalho("Administração do Painel", admin ? "Gerencie quem acessa o Painel, corrija dados e acompanhe os acessos." : "Corrija dados do Painel. Cada ajuste fica registrado e pode ser desfeito.", "Administração")}
<nav class="adm-abas" aria-label="Seções da administração">${abas.map(([id, nome, link]) => `<a href="${link}" class="${id === atual ? "on" : ""}"${id === atual ? " aria-current=\"page\"" : ""}>${nome}</a>`).join("")}</nav>
<div id="adm-corpo"><p>Carregando…</p></div>`;
    const corpo = document.getElementById("adm-corpo");
    if (atual === "registro") {
      registro(corpo);
    } else if (atual === "ajustes") {
      ajustes(corpo, "");
    } else {
      usuarios(corpo);
    }
  }

  // ---------------- Ajustes de dados (correções feitas à mão) ----------------
  const valorTxt = (v) => ((v ?? null) === null ? "vazio" : Number(v).toLocaleString("pt-BR", {maximumFractionDigits: 2}));

  async function ajustes(corpo, bloco, mensagem = "") {
    let dados;
    try {
      dados = await api(`/api/gestao/ajustes?bloco=${encodeURIComponent(bloco)}`);
    } catch (erro) {
      corpo.innerHTML = aviso("erro", esc(erro.message));
      return;
    }
    const situacao = (a) => {
      if (a.ativo) {
        return "<span class=\"adm-ok\">Em uso</span>";
      }
      return a.desfeitoEm ? `Desfeito por ${esc(a.desfeitoPor)}` : `Substituído por ${esc(a.substituidoPor)}`;
    };
    corpo.innerHTML = `<div id="aj-aviso">${mensagem}</div>
${aviso("info", "<b>O valor de origem é preservado.</b> O ajuste fica por cima do número da base, com motivo, autor e data, e pode ser desfeito.<br>Use para corrigir um número errado ou desatualizado. Os ajustes em uso aparecem em <a href=\"#/fontes\">Fontes e metodologia</a>.")}
<div class="adm-ferr"><div class="adm-campo"><label for="aj-bloco">Parte dos dados</label><select id="aj-bloco"><option value="">Escolha…</option>${dados.blocos.map((b) => `<option value="${esc(b.id)}"${b.id === bloco ? " selected" : ""}>${esc(b.nome)}</option>`).join("")}</select></div></div>
${bloco ? `<section class="adm-caixa" aria-labelledby="t-campos"><h2 class="adm-h2" id="t-campos">${esc((dados.blocos.find((b) => b.id === bloco) || {}).nome)}</h2>
<label for="aj-motivo" class="adm-rot">Motivo do ajuste <small>(obrigatório; vale para o campo que você salvar)</small></label>
<input id="aj-motivo" class="adm-motivo" maxlength="300" placeholder="Ex.: valor corrigido conforme planilha do DECIT de 20/11/2026">
<div class="tabela-wrap" tabindex="0" role="region" aria-label="Campos que podem ser ajustados"><table class="adm-t"><caption class="sr-only">Campos que podem ser ajustados</caption>
<thead><tr><th scope="col">Campo</th><th scope="col">Valor em uso</th><th scope="col">Novo valor</th><th scope="col"><span class="sr-only">Ações</span></th></tr></thead><tbody>
${dados.campos.map((f, i) => `<tr><td>${esc(f.rotulo)}${f.ajuste ? `<br><small class="adm-ajustado">ajustado por ${esc(f.ajuste.autor)} - antes: ${valorTxt(f.ajuste.original)}</small>` : ""}</td>
<td>${valorTxt(f.valor)}</td>
<td><label class="sr-only" for="aj-v${i}">Novo valor para ${esc(f.rotulo)}</label><input id="aj-v${i}" class="adm-num" inputmode="decimal" placeholder="${esc(f.valor ?? "")}"></td>
<td class="adm-linha-acoes"><button type="button" class="adm-bt adm-ter" data-salvar="${i}">Salvar</button>${f.ajuste ? `<button type="button" class="adm-bt adm-ter" data-desfazer="${esc(f.ajuste.id)}">Desfazer</button>` : ""}</td></tr>`).join("")}
</tbody></table></div></section>` : ""}
<section class="adm-caixa" aria-labelledby="t-hist"><h2 class="adm-h2" id="t-hist">Histórico de ajustes</h2>
${dados.ajustes.length ? `<div class="tabela-wrap" tabindex="0" role="region" aria-label="Histórico de ajustes"><table class="adm-t"><caption class="sr-only">Histórico de ajustes</caption>
<thead><tr><th scope="col">Data</th><th scope="col">Por</th><th scope="col">Campo</th><th scope="col">Antes e depois</th><th scope="col">Motivo</th><th scope="col">Situação</th></tr></thead><tbody>
${dados.ajustes.map((a) => `<tr><td>${dataHora(a.quando)}</td><td>${esc(a.autor)}</td><td>${esc(a.rotulo)}</td><td>${valorTxt(a.original)} para <b>${valorTxt(a.valor)}</b></td><td>${esc(a.motivo)}</td><td>${situacao(a)}</td></tr>`).join("")}
</tbody></table></div>` : "<p>Nenhum ajuste feito até agora.</p>"}</section>`;

    const avisa = (html) => {
      document.getElementById("aj-aviso").innerHTML = html;
      document.getElementById("aj-aviso").scrollIntoView({block: "center"});
    };
    const envia = async (corpoReq, sucesso) => {
      try {
        await api("/api/gestao/ajustes", {body: JSON.stringify(corpoReq), method: "POST"});
        await ajustes(corpo, bloco, aviso("ok", sucesso));
        document.getElementById("aj-aviso").scrollIntoView({block: "center"});
      } catch (erro) {
        avisa(aviso("erro", esc(erro.message)));
      }
    };
    document.getElementById("aj-bloco").onchange = (ev) => ajustes(corpo, ev.target.value);
    let pendente = null;
    corpo.onclick = (ev) => {
      const b = ev.target.closest("button");
      if (!b) {
        return;
      }
      if (b.dataset.salvar) {
        // primeiro mostra a prévia (campo, valor atual, valor proposto e motivo); só grava ao confirmar
        const i = b.dataset.salvar; const f = dados.campos[Number(i)];
        const bruto = document.getElementById(`aj-v${i}`).value.trim();
        const valor = bruto === "-" ? "" : bruto.replace(/\./g, "").replace(",", ".");
        const motivo = document.getElementById("aj-motivo").value.trim();
        if (!bruto) {
          avisa(aviso("erro", "Digite o novo valor no campo (ou um traço “-” para deixar vazio)."));
          return;
        }
        if (valor !== "" && !Number.isFinite(Number(valor))) {
          avisa(aviso("erro", "O novo valor precisa ser um número, por exemplo 1.234,5."));
          return;
        }
        if (!motivo) {
          avisa(aviso("erro", "Escreva o motivo do ajuste antes de salvar."));
          document.getElementById("aj-motivo").focus();
          return;
        }
        pendente = {corpo: {acao: "ajustar", bloco, caminho: f.caminho, motivo, valor}, rotulo: f.rotulo, i};
        avisa(`<section class="adm-caixa adm-prev" aria-labelledby="t-prev"><h2 class="adm-h2" id="t-prev">Confira antes de confirmar</h2>
<dl class="adm-dl"><dt>Campo</dt><dd>${esc(f.rotulo)}</dd><dt>Valor atual</dt><dd>${valorTxt(f.valor)}</dd><dt>Valor proposto</dt><dd><b>${valor === "" ? "vazio" : valorTxt(valor)}</b></dd><dt>Motivo</dt><dd>${esc(motivo)}</dd></dl>
<div class="adm-acoes"><button type="button" class="adm-bt adm-pri" data-confirmar-aj="1">Confirmar ajuste</button><button type="button" class="adm-bt adm-sec" data-voltar-aj="1">Voltar e editar</button></div></section>`);
        document.querySelector("[data-confirmar-aj]").focus();
      } else if (b.dataset.confirmarAj && pendente) {
        envia(pendente.corpo, `Ajuste salvo: <b>${esc(pendente.rotulo)}</b>. O Painel mostra o novo valor em até 15 segundos.`);
        pendente = null;
      } else if (b.dataset.voltarAj) {
        // volta sem apagar o que foi digitado no valor e no motivo
        const i = pendente ? pendente.i : null; pendente = null;
        document.getElementById("aj-aviso").innerHTML = "";
        const campo = i !== null && document.getElementById(`aj-v${i}`);
        if (campo) {
          campo.focus();
        }
      } else if (b.dataset.desfazer) {
        if (b.dataset.confirmar !== "1") {
          b.dataset.confirmar = "1";
          b.textContent = "Confirmar?";
          b.classList.add("adm-confirma");
          return;
        }
        envia({acao: "desfazer", id: b.dataset.desfazer}, "Ajuste desfeito: o campo volta ao valor da base.");
      }
    };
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
<div class="adm-ferr"><div class="adm-campo adm-campo-larga"><label for="u-busca">Buscar usuário</label><input id="u-busca" type="search" placeholder="Nome, usuário ou área"></div>
<span class="adm-esp"></span><button type="button" class="adm-bt adm-pri" id="u-novo-ir" aria-controls="novo-usuario">+ Adicionar usuário</button></div>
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

    const uBusca = document.getElementById("u-busca"); if (!uBusca) return;
    // Desce até o formulário sem mudar o endereço (o # é usado pelas páginas do painel)
    document.getElementById("u-novo-ir").addEventListener("click", () => {
      document.getElementById("novo-usuario").scrollIntoView({behavior: "smooth", block: "start"});
      document.getElementById("n-usuario").focus({preventScroll: true});
    });
    uBusca.addEventListener("input", (ev) => {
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
<div class="adm-campo adm-campo-larga"><label for="r-filtro">Filtrar</label><input id="r-filtro" type="search" placeholder="Usuário ou ação"></div><span class="adm-total" id="r-total" role="status"></span><span class="adm-esp"></span><button type="button" class="adm-bt adm-sec" id="r-csv">Baixar CSV</button></div>
<div id="r-lista"><p>Carregando…</p></div>`;
    let eventos = [];
    let pag = 0;
    const POR_PAG = 50;
    // a busca e o período ficam guardados enquanto a aba do navegador estiver aberta
    try {
      const g = JSON.parse(sessionStorage.getItem("adm-registro") || "{}");
      if (g.dias) {
        document.getElementById("r-dias").value = g.dias;
      }
      if (g.filtro) {
        document.getElementById("r-filtro").value = g.filtro;
      }
    } catch (e) { /* sem sessionStorage: segue sem guardar */ }
    const guarda = () => {
      try {
        sessionStorage.setItem("adm-registro", JSON.stringify({dias: document.getElementById("r-dias").value, filtro: document.getElementById("r-filtro").value}));
      } catch (e) { /* idem */ }
    };
    const filtrados = () => {
      const t = document.getElementById("r-filtro").value.trim().toLowerCase();
      return eventos.filter((e) => !t || `${e.usuario} ${ACOES[e.acao] || e.acao} ${e.alvo || ""} ${e.detalhe || ""}`.toLowerCase().includes(t));
    };
    const desenha = () => {
      const t = document.getElementById("r-filtro").value.trim();
      const lista = filtrados();
      const paginas = Math.max(1, Math.ceil(lista.length / POR_PAG));
      pag = Math.min(pag, paginas - 1);
      const ini = pag * POR_PAG;
      const conta = `<p class="adm-dica">${t ? `${lista.length.toLocaleString("pt-BR")} de ${eventos.length.toLocaleString("pt-BR")} registros correspondem à busca` : `${eventos.length.toLocaleString("pt-BR")} registros no período`}${lista.length > POR_PAG ? ` - mostrando ${(ini + 1).toLocaleString("pt-BR")} a ${Math.min(ini + POR_PAG, lista.length).toLocaleString("pt-BR")}` : ""}</p>`;
      const nav = lista.length > POR_PAG ? `<div class="adm-pag"><button type="button" class="adm-bt adm-sec" id="r-ant"${pag ? "" : " disabled"}>Anterior</button><span>Página ${pag + 1} de ${paginas}</span><button type="button" class="adm-bt adm-sec" id="r-prox"${pag < paginas - 1 ? "" : " disabled"}>Próxima</button></div>` : "";
      document.getElementById("r-csv").textContent = t ? `Baixar CSV (${lista.length.toLocaleString("pt-BR")})` : "Baixar CSV";
      document.getElementById("r-total").innerHTML = conta.replace(/^<p class="adm-dica">|<\/p>$/g, "");
      document.getElementById("r-lista").innerHTML = lista.length ? `<div class="adm-caixa adm-sem-borda"><div class="tabela-wrap" tabindex="0" role="region" aria-label="Tabela do registro de acessos (role para os lados se precisar)"><table class="adm-t"><caption class="sr-only">Registro de acessos</caption>
<thead><tr><th scope="col">Data e hora</th><th scope="col">Usuário</th><th scope="col">Ação</th><th scope="col">Detalhe</th><th scope="col">IP</th></tr></thead><tbody>
${lista.slice(ini, ini + POR_PAG).map((e) => `<tr><td>${dataHora(e.quando)}</td><td>${esc(e.usuario)}</td><td${e.acao === "loginNegado" ? " class=\"adm-bloq\"" : ""}>${esc(ACOES[e.acao] || e.acao)}</td><td>${esc([e.alvo, e.detalhe].filter(Boolean).join(": ") || "—")}</td><td>${esc(e.ip || "")}</td></tr>`).join("")}
</tbody></table></div></div>${nav}` : `<p>${t && eventos.length ? "Nenhum registro corresponde à busca." : "Nenhum registro no período."}</p>`;
      const ant = document.getElementById("r-ant"), prox = document.getElementById("r-prox");
      if (ant) {
        ant.onclick = () => { pag--; desenha(); };
      }
      if (prox) {
        prox.onclick = () => { pag++; desenha(); };
      }
    };
    const carrega = async () => {
      try {
        ({eventos} = await api(`/api/admin/registro?dias=${document.getElementById("r-dias").value}`));
        desenha();
      } catch (erro) {
        document.getElementById("r-lista").innerHTML = aviso("erro", esc(erro.message));
      }
    };
    document.getElementById("r-dias").addEventListener("change", () => { pag = 0; guarda(); carrega(); });
    document.getElementById("r-filtro").addEventListener("input", () => { pag = 0; guarda(); desenha(); });
    document.getElementById("r-csv").addEventListener("click", () => {
      const linhas = [["data_hora", "usuario", "acao", "alvo", "detalhe", "ip"], ...filtrados().map((e) => [e.quando, e.usuario, ACOES[e.acao] || e.acao, e.alvo || "", e.detalhe || "", e.ip || ""])];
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
