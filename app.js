"use strict";
/* Painel SCTIE: site estático. Lê window.BASE (data/base.js) e monta as páginas por endereço (#/...). */
(function () {
  const nulo = (v) => v === null || typeof v === "undefined";
  const B = window.BASE;
  // ---------- ícones (Font Awesome Free 5.15.4 Solid, desenhos locais em icones.js) ----------
  const IC = window.ICONES || {desenhos: {}, porIndicador: {}, porDepartamento: {}, gerais: {}};
  const ICO_GEN = IC.gerais.generico || "fas fa-chart-bar"; const icoPendentes = new Set();
  // fonte única: o ID (SCTIE-NNN) decide o ícone; IDs sem mapa caem no genérico e ficam registrados
  function obterIconeIndicador(id) {
    const m = String(id == null ? "" : id).match(/(\d{1,3})\s*$/); const k = m ? `SCTIE-${m[1].padStart(3, "0")}` : "";
    if (k && IC.porIndicador[k]) return IC.porIndicador[k];
    icoPendentes.add(k || String(id)); return ICO_GEN;
  }
  window.obterIconeIndicador = obterIconeIndicador; window.iconesPendentes = icoPendentes;
  // desenha o ícone como SVG decorativo; só nomes que existem em icones.js (lista permitida)
  function ico(cls, tam) {
    const d = IC.desenhos[String(cls || "").replace(/^fas\s+fa-/, "")]; if (!d) return "";
    return `<svg class="ico${tam ? ` ico-${tam}` : ""}" aria-hidden="true" focusable="false" viewBox="0 0 ${d[0]} ${d[1]}" fill="currentColor"><path d="${d[2]}"/></svg>`;
  }
  const icoInd = (id, tam) => ico(obterIconeIndicador(id), tam);
  const icoDep = (dep, tam) => ico(IC.porDepartamento[dep], tam);
  const icoGer = (k, tam) => ico(IC.gerais[k], tam);

  const ORG = "Secretaria de Ciência, Tecnologia e Inovação em Saúde";
  // correções editoriais nos títulos e unidades cadastrados (a origem tem erros de digitação)
  const UNID_FIX = {"SCTIE-013": "estudos secundários", "SCTIE-014": "percentual (%)", "SCTIE-018": "sequências genômicas"};
  (B.indicadores || []).forEach((i) => {
    i.nome = String(i.nome || "").replace(/^Numero\b/, "Número").replace(/\balcamçaram\b/g, "alcançaram");
    if (i.meta) {
      if (UNID_FIX[i.id] && /conforme a meta/i.test(i.meta.unidade || "")) i.meta.unidade = UNID_FIX[i.id];
      ["cobertura", "periodo", "unidade"].forEach((k) => { if (i.meta[k]) i.meta[k] = String(i.meta[k]).replace(/\bufs\b/gi, "UFs"); });
    }
  });
  const AVISO_PCDT = '<p class="w">Dados preliminares de 2026: o último mês incluído ainda não foi identificado. Arquivo recebido em 22/09/2026.</p>';
  // lista de participantes: data e totais; uma base publicada antes desta mudança não tem o bloco, então os totais saem dos municípios
  if (!B.lista) B.lista = {data: "02/10/2026", farmacias: B.municipios.reduce((a, m) => a + m[3], 0), municipios: B.municipios.filter((m) => m[3]).length};
  const main = document.getElementById("conteudo");
  const campo = document.getElementById("campo-busca");
  if (!B) {
    main.innerHTML = '<p class="vazio">Base de dados não encontrada. Gere <code>data/base.js</code> com <code>scripts/gerar_base.py</code>.</p>'; return;
  }

  // ---------- utilidades ----------
  const esc = (s) => String(nulo(s) ? "" : s).replace(/[&<>"']/g, (c) => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
  const norm = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
  const n = (v, d = 0) => (nulo(v) || isNaN(v) ? "—" : Number(v).toLocaleString("pt-BR", {minimumFractionDigits: d, maximumFractionDigits: d}));
  const brl = (v) => `R$ ${(v / 1e9).toLocaleString("pt-BR", {minimumFractionDigits: 2, maximumFractionDigits: 2})} bi`;
  const pct = (a, b) => (a / b - 1) * 100;
  const pl = (q, sing, plur) => `${n(q)} ${q === 1 ? sing : plur}`;
  const sinal = (v, d = 0) => `${(v >= 0 ? "+" : "−") + n(Math.abs(v), d)}%`;
  const UFS = Object.keys(B.uf).sort();
  const PER_BOL = (B.boletim.referencia || {}).periodo || "jan–set/2026", PER_BOL_LONGO = (B.boletim.referencia || {}).periodo_longo || "janeiro a setembro";
  const fonte = (id) => (B.fontes.find((f) => f.id === id) || {nome: id, data: ""});
  const PER_DECIT = ((String(fonte("siplam").periodo || "").match(/acumulado (até [a-zç]+)/) || [])[1] || "até outubro");
  const PER_CEAF = ((String(fonte("dbdmbnafar").periodo || "").match(/2026:\s*([^;)]+)/) || [])[1] || "janeiro a setembro").trim();
  const fonteTxt = (id) => esc(fonteCurta(id));
  // Rodapé de cada card: fonte resumida, período de referência e data da atualização (extração)
  const CURTO = {boletim: "DBDMPOPFARMA - dados anuais", cadastro: "DBDMPOPFARMA - cadastro", lista: "Lista oficial do gov.br", oracle: "DBDMPOPFARMA - mensal", "oracle_daf": "DBDMPOPFARMA - patologias", popfarma: "DBDMPOPFARMA", dbdmbnafar: "DBDMBNAFAR (CEAF)", pcdt: "DAF - CEAF por PCDT", aquis: "ComprasGov (SQL Lab)", cesaf: "GAIA - CESAF", dgits: "DGITS/Conitec", conitec: "Conitec (páginas públicas)", siplam: "SIPLAM - DECIT", ibge: "IBGE 2026", rotas: "OpenRouteService", qualifar: "DATASUS - Qualifar-SUS"};
  function fonteCurta(id) {
    return id ? CURTO[id] || fonte(id).nome.split(" - ")[0] : "Catálogo de indicadores do Painel";
  }
  // período de referência: o informado no card ou, na falta, o período da própria fonte
  const refPadrao = (id) => (id ? String(fonte(id).periodo || "").replace(/\s*\(anos completos\)/g, "") : "");
  const dataAtual = (id) => {
    if (!id) return B.gerado_em;
    const f = fonte(id); if (f.atualizado) return f.atualizado;
    const m = /\d{2}\/\d{2}\/\d{4}/.exec(`${f.extracao || ""} ${f.data || ""}`); return m ? m[0] : "não informada";
  };
  // uma linha só; a data de atualização fica na nota da página e no texto ao passar o mouse
  const rodape = (id, ref) => {
    let fc = fonteCurta(id), r = ref || refPadrao(id);
    // a lista já diz "lista oficial" no nome; o período só acrescenta a data
    if (id === "lista" && (!r || /lista/i.test(r))) { fc = `${fc} de ${B.lista.data}`; r = ""; }
    return `<p class="card-meta" title="Atualizado em ${esc(dataAtual(id))}"><b>Fonte:</b> ${esc(fc)}${r ? `, ${esc(r)}` : ""}</p>`;
  };

  // ---------- métricas por UF ----------
  const pop = (u) => B.uf[u].pop;
  // o DF tem um só município (Brasília): a cobertura dele é contada pelas Regiões Administrativas com farmácia
  const RAS_DF_N = 37;
  const rasDFcom = () => Object.keys(B.df_ras || {}).length;
  const coberturaMun = (u) => (u === "DF" ? rasDFcom() / RAS_DF_N * 100 : B.uf[u].mun_com_farmacia / B.uf[u].mun_total * 100);
  const coberturaTxt = (u) => (u === "DF" ? `${rasDFcom()} de ${RAS_DF_N} RAs` : `${B.uf[u].mun_com_farmacia} de ${B.uf[u].mun_total}`);
  const METRICAS = {
    pfpb: {nome: "Pessoas atendidas pelo Farmácia Popular", unid: "por 100 habitantes - pessoas 2025 / população IBGE 2026", d: 1, fonte: "boletim", val: (u) => B.uf[u].pfpb_2025 / pop(u) * 100},
    ceaf: {nome: "Usuários do CEAF", unid: "por 100 habitantes - usuários 2025 / população IBGE 2026", d: 2, fonte: "dbdmbnafar", val: (u) => {
      const c = B.uf[u].ceaf && B.uf[u].ceaf["2025"]; return c ? c.total / pop(u) * 100 : null;
    }},
    farm: {nome: "Farmácias participantes", unid: `por 100 mil habitantes - lista de ${B.lista.data} / população IBGE 2026`, d: 1, fonte: "lista", val: (u) => B.uf[u].farmacias / pop(u) * 1e5},
    mun: {nome: "Municípios com farmácia participante", unid: "% dos municípios", d: 0, fonte: "lista", val: coberturaMun},
    abs: {nome: "Pessoas atendidas com absorventes", unid: `por 100 habitantes - atendidos ${PER_BOL} / população IBGE 2026`, d: 2, fonte: "boletim", val: (u) => B.uf[u].abs_2026 / pop(u) * 100}
  };
  // Detalhe da dica do mapa: número absoluto, unidade e população do IBGE usada no denominador
  const DET = {
    pfpb: (u) => `${n(B.uf[u].pfpb_2025)} pessoas atendidas em 2025 - população IBGE 2026: ${n(pop(u))}`,
    ceaf: (u) => {
      const c = B.uf[u].ceaf && B.uf[u].ceaf["2025"]; return c ? `${n(c.total)} usuários em 2025${c.conflito ? " - A conferir: valores conflitantes na origem" : ""} - população IBGE 2026: ${n(pop(u))}` : "Sem dado";
    },
    farm: (u) => `${n(B.uf[u].farmacias)} farmácias participantes - população IBGE 2026: ${n(pop(u))}`,
    mun: (u) => (u === "DF" ? `O DF tem um só município (Brasília). Por Região Administrativa: ${rasDFcom()} de ${RAS_DF_N} com farmácia` : `${B.uf[u].mun_com_farmacia} de ${B.uf[u].mun_total} municípios com farmácia participante`),
    abs: (u) => `${n(B.uf[u].abs_2026)} pessoas atendidas ${PER_BOL} - população IBGE 2026: ${n(pop(u))}`
  };
  const valores = (k) => {
    const o = {}; UFS.forEach((u) => {
      const v = METRICAS[k].val(u); if (!nulo(v)) o[u] = v;
    }); return o;
  };
  const posicao = (k, u) => {
    const vs = valores(k); const ord = Object.keys(vs).sort((a, b) => vs[b] - vs[a]); return {p: ord.indexOf(u) + 1, de: ord.length, ord};
  };
  const mediaBR = {
    pfpb: () => B.boletim.pessoas[3] / UFS.reduce((s, u) => s + pop(u), 0) * 100,
    ceaf: () => B.ceaf_brasil["2025"].total / UFS.reduce((s, u) => s + pop(u), 0) * 100,
    farm: () => UFS.reduce((s, u) => s + B.uf[u].farmacias, 0) / UFS.reduce((s, u) => s + pop(u), 0) * 1e5,
    mun: () => UFS.reduce((s, u) => s + B.uf[u].mun_com_farmacia, 0) / UFS.reduce((s, u) => s + B.uf[u].mun_total, 0) * 100,
    abs: () => UFS.reduce((s, u) => s + B.uf[u].abs_2026, 0) / UFS.reduce((s, u) => s + pop(u), 0) * 100
  };

  // ---------- componentes visuais ----------
  // utilitários usados por várias funções (declarados antes do primeiro uso)
  const tabela = (cab, linhas, num = []) => `<div class="tabela-wrap"><table class="tbl"><thead><tr>${cab.map((c, i) => `<th scope="col" class="${num.includes(i) ? "n" : ""}">${c}</th>`).join("")}</tr></thead><tbody>${linhas.map((l) => `<tr>${l.map((c, i) => `<td class="${num.includes(i) ? "n" : ""}">${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  const PEQ = new Set(["de", "da", "do", "das", "dos", "e", "em", "com", "a", "o", "na", "no", "nas", "nos", "por", "para", "ao", "aos", "à", "às", "ou"]);
  const ACENTO = {distribuicao: "distribuição", farmaceuticos: "farmacêuticos", farmaceutica: "farmacêutica", farmaceuticas: "farmacêuticas", farmaceutico: "farmacêutico", comercio: "comércio", industria: "indústria", laboratorio: "laboratório", laboratorios: "laboratórios", quimica: "química", quimico: "químico", quimicos: "químicos", biologico: "biológico", farmacos: "fármacos", medicinais: "medicinais", genericos: "genéricos", biociencias: "biociências", ciencias: "ciências", biologicos: "biológicos", importacao: "importação", exportacao: "exportação", saude: "saúde", servicos: "serviços", tecnologia: "tecnologia", hemoderivados: "hemoderivados", fundacao: "fundação", instituto: "instituto", farmacia: "farmácia"};
  const SIGLA = new Set(["tdah", "hiv", "dpoc", "nph", "pdp", "ptc", "covid19", "ucb", "gsk", "msd", "ems", "eireli", "epp", "sus", "fiocruz", "hemobras", "lfm", "iquego", "lafepe", "funed", "tecpar", "bahiafarma", "nuplam", "lifal", "furp", "lqfex", "lafergs", "far-manguinhos", "dna", "rna", "imunoglobulina-g"]);
  const UNIDADE = /^(\d+[.,]?\d*)?(mg|mcg|ug|ml|g|ui|u|vg|gv|kg|l|mmol|meq|cm|mm)(\/(mg|mcg|ml|g|ui|vg|kg|l|dose|h|cm2|m2|kg))*$/;
  const titulo = (t) => String(t).toLowerCase().split(" ").map((w, i) => {
    const m = /^([(]?)(.*?)([.,;:)]*)$/.exec(w); let c = m[2];
    if (ACENTO[c]) c = ACENTO[c];
    if (/^(i|ii|iii|iv|v|vi|vii|viii|ix|x|xi|xii|xiii)$/.test(c) || SIGLA.has(c)) c = c.toUpperCase().replace("COVID19", "COVID-19").replace("HEMOBRAS", "Hemobrás").replace("FIOCRUZ", "Fiocruz").replace("BAHIAFARMA", "Bahiafarma").replace("FAR-MANGUINHOS", "Farmanguinhos").replace("EIRELI", "EIRELI");
    else if (c === "s.a" || c === "s/a" || c === "sa") c = c.toUpperCase();
    else if (UNIDADE.test(c)) c = c.replace(/ml/g, "mL").replace(/ui/g, "UI").replace(/(^|\d)u(\/|$)/, "$1U$2").replace(/(^|\/|\d)l$/, "$1L");
    else if (!(i && PEQ.has(c))) c = c.charAt(0).toUpperCase() + c.slice(1);
    return m[1] + c + m[3];
  }).join(" ").replace(/ S a\.?$/, " S.A.").replace(/^Não Informado$/, "Não informado").replace(/^Abbvie\b/, "AbbVie");
  const MUN = (B.municipios || []).map(([ibge, nome, uf, farm, pop, lat, lon]) => ({ibge, nome, uf, farm, pop, lat, lon}));
  const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
  // ---------- tema claro, escuro ou do sistema (a escolha fica salva no navegador; o PDF sai sempre claro) ----------
  const escuro = () => document.documentElement.getAttribute("data-theme") === "dark";
  const temaSalvo = () => { try { return localStorage.getItem("busca-sctie-tema") || "claro"; } catch (e) { return "claro"; } };
  const mqEscuro = window.matchMedia ? matchMedia("(prefers-color-scheme: dark)") : null;
  function aplicaTema(redesenha) {
    const t = temaSalvo(), novo = t === "escuro" || (t === "sistema" && mqEscuro && mqEscuro.matches) ? "dark" : "light";
    const mudou = document.documentElement.getAttribute("data-theme") !== novo; document.documentElement.setAttribute("data-theme", novo);
    const NOMES = {claro: "Claro", escuro: "Escuro", sistema: "Igual ao sistema"}; const bt = document.getElementById("tema-btn");
    if (bt) bt.setAttribute("aria-label", `Tema de cores: ${NOMES[t] || "Claro"}`);
    document.querySelectorAll("#tema-lista [data-tema]").forEach((x) => x.setAttribute("aria-checked", x.dataset.tema === t ? "true" : "false"));
    if (mudou && redesenha && typeof rota === "function") rota(); // mapas e gráficos são desenhados com as cores do tema
  }
  function cor(t) {
    const tt = Math.max(0, Math.min(1, t));
    // escala sequencial azul do Design System gov.br: blue-warm-vivid-10 (#d4e5ff) -> 50 (#2670e8) -> 90 (#071d41)
    // no tema escuro a escala se inverte (mais = mais claro), para o tom mais forte não sumir no fundo escuro
    const A = escuro() ? [21, 91, 203] : [212, 229, 255], M = [38, 112, 232], Z = escuro() ? [212, 229, 255] : [7, 29, 65]; const [p, q, u] = tt <= 0.5 ? [A, M, tt / 0.5] : [M, Z, (tt - 0.5) / 0.5];
    const [r, g, b] = [0, 1, 2].map((k) => p[k] + (q[k] - p[k]) * u);
    return `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
  }
  // faixas de cor no padrão gov.br: tons blue-warm-vivid 10, 30, 50, 70 e 90
  const FAIXAS_CLARO = ["#d4e5ff", "#81aefc", "#2670e8", "#1351b4", "#071d41"], FAIXAS_ESCURO = ["#155bcb", "#2670e8", "#5992ed", "#81aefc", "#d4e5ff"]; // blue-warm-vivid 60, 50, 40, 30 e 10
  const brDe = (k) => (mediaBR[k] ? mediaBR[k]() : null);
  function mapa(vals, fmt, destaque, titulo, det, br) {
    const dica = (u) => (det ? ` - ${det(u)}` : "");
    const vs = Object.values(vals).sort((x, y) => x - y);
    // até 5 faixas com número parecido de estados (quantis)
    const qt = Math.min(5, new Set(vs).size) || 1;
    let cortes = [...new Set(Array.from({length: qt + 1}, (_, i) => vs[Math.round(i / qt * (vs.length - 1))]))];
    if (cortes.length < 2) cortes = [cortes[0], cortes[0]];
    const nf = cortes.length - 1;
    const FAIXAS = escuro() ? FAIXAS_ESCURO : FAIXAS_CLARO;
    const cores = nf === 5 ? FAIXAS : Array.from({length: nf}, (_, i) => FAIXAS[nf === 1 ? 2 : Math.round(i * 4 / (nf - 1))]);
    const faixa = (v) => { const i = cortes.slice(1).findIndex((c) => v <= c + 1e-9); return i < 0 ? nf - 1 : i; };
    const num = (v) => { const t = fmt(v); const m = String(t).match(/^-?[\d.,]+%?/); return m ? m[0] : t; };
    const qtd = (i) => vs.filter((v) => faixa(v) === i).length;
    let marca = "";
    if (!nulo(br) && vs.length) {
      const i = faixa(br), a0 = cortes[i], a1 = cortes[i + 1];
      const pos = Math.max(0, Math.min(100, (i + (a1 > a0 ? (Math.max(a0, Math.min(a1, br)) - a0) / (a1 - a0) : 0.5)) / nf * 100));
      marca = `<span class="faixa-br" style="left:${pos.toFixed(1)}%"><em>Brasil ${esc(num(br))}</em></span>`;
    }
    const semDado = vs.length < Object.keys(B.mapa_uf.uf).length;
    const legenda = `<div class="faixas${marca ? " com-br" : ""}"><div class="fx-b">${cores.map((c, i) => `<div><i style="background:${c}"></i><b>${esc(num(cortes[i]))} a ${esc(num(cortes[i + 1]))}</b><span>${qtd(i)} UF${qtd(i) === 1 ? "" : "s"}</span></div>`).join("")}${marca}</div>${semDado ? '<div class="faixa-sem"><i></i><b>Sem dado</b><span>' + (Object.keys(B.mapa_uf.uf).length - vs.length) + " UF" + (Object.keys(B.mapa_uf.uf).length - vs.length === 1 ? "" : "s") + "</span></div>" : ""}</div>`;
    const paths = Object.entries(B.mapa_uf.uf).map(([u, d]) => {
      const tem = !nulo(vals[u]); const f = tem ? cores[faixa(vals[u])] : "url(#sem-dado)";
      return `<path d="${d}" fill="${f}" class="${u === destaque ? "uf-destaque" : ""}" data-uf="${u}" data-t="${esc(B.uf[u].nome)}" data-v="${tem ? esc(fmt(vals[u]) + dica(u)) : "Sem dado"}"><title>${esc(B.uf[u].nome)}: ${tem ? esc(fmt(vals[u]) + dica(u)) : "Sem dado"}</title></path>`;
    }).join("");
    return `<figure class="mapa"><svg viewBox="${B.mapa_uf.viewBox}" role="img" aria-label="${esc(titulo || "Mapa do Brasil por UF")}">${paths}</svg>
      <div class="mapa-dica" hidden></div><figcaption>${legenda}<small>Cada cor reúne um número parecido de estados.${marca ? " A linha marca a taxa nacional." : ""} Toque ou passe o mouse no estado para ver o valor.</small></figcaption></figure><details class="tab-acess"><summary>Ver dados em tabela</summary>${tabela(["UF", esc(titulo || "Valor")], Object.keys(B.uf).sort((a, b) => (vals[b] ?? -1) - (vals[a] ?? -1)).map((u) => [esc(B.uf[u].nome), !nulo(vals[u]) ? esc(fmt(vals[u])) : "sem dado"]), [1])}</details>`;
  }
  function carregaMapaMun(u, cb) {
    if (window.MUNMAP && window.MUNMAP[u]) return cb();
    const sc = document.createElement("script"); sc.src = `data/mun/${u}.js`; sc.onload = () => cb(); sc.onerror = () => cb(true); document.head.appendChild(sc);
  }
  function mapaMun(el, u, destaque, modo = "farm") {
    el.dataset.uf = u; el.dataset.dest = destaque || ""; el.classList.add("mapa-mun-box");
    if (!(window.MUNMAP && window.MUNMAP[u])) el.innerHTML = '<p class="e">Carregando mapa dos municípios…</p>';
    carregaMapaMun(u, (erro) => {
      const g = window.MUNMAP && window.MUNMAP[u]; if (erro || !g) {
        el.innerHTML = '<p class="e">Mapa dos municípios indisponível.</p>'; return;
      }
      const ms = MUN.filter((x) => x.uf === u); const semCont = ms.filter((x) => !g.p[x.ibge]); const taxa = (x) => (x.pop ? x.farm / x.pop * 1e5 : 0);
      let corDe, lo, hi, legenda;
      if (modo === "taxa") {
        const vs = ms.filter((x) => x.farm && x.pop).map(taxa).sort((a, b) => a - b); lo = vs[0] || 0; hi = vs[Math.floor(vs.length * 0.95)] || 1;
        corDe = (x) => (x.farm ? cor(Math.min(1, (taxa(x) - lo) / (hi - lo || 1))) : "url(#sem-dado)"); legenda = [n(lo, 1), `${n(hi, 1)}+`, "Farmácias por 100 mil habitantes (escala até o percentil 95)."];
      } else {
        const mx = Math.max(1, ...ms.map((x) => x.farm)); corDe = (x) => (x.farm ? cor(mx > 1 ? Math.log(x.farm) / Math.log(mx) : 0.5) : "url(#sem-dado)"); legenda = ["1", n(mx), "Farmácias participantes por município (escala logarítmica)."];
      }
      const paths = ms.filter((x) => g.p[x.ibge]).map((x) => `<path d="${g.p[x.ibge]}" fill="${corDe(x)}" class="${x.ibge === destaque ? "uf-destaque" : ""}" data-t="${esc(x.nome)}" data-v="${x.farm ? `${n(x.farm)} farmácia${x.farm > 1 ? "s" : ""} participante${x.farm > 1 ? "s" : ""}${x.pop ? ` - ${n(taxa(x), 1)} por 100 mil habitantes` : ""}` : "Sem farmácia participante"}${x.pop ? ` - população IBGE 2026: ${n(x.pop)}` : " - população: Sem dado"}" data-href="#/municipio/${x.ibge}" data-lk="Abrir município" data-farm="${x.farm ? 1 : 0}" data-pop="${x.pop || 0}"></path>`).join("");
      const mostra = el.dataset.mostra || "todos", faixa = el.dataset.faixa || "todas";
      const op = (v, t, a) => `<option value="${v}"${v === a ? " selected" : ""}>${t}</option>`;
      const filtrosMun = `<div class="mm-filtros"><label>Exibir<select data-f="mostra">${op("todos", "Todos os municípios", mostra)}${op("sem", "Municípios sem farmácia participante", mostra)}${op("com", "Municípios com farmácia participante", mostra)}</select></label>
        <label>Porte populacional<select data-f="faixa">${op("todas", "Todos os portes", faixa)}${op("ate20", "Até 20 mil habitantes", faixa)}${op("20a100", "De 20 mil a 100 mil habitantes", faixa)}${op("mais100", "Acima de 100 mil habitantes", faixa)}</select></label>
        <p class="mm-conta" aria-live="polite"></p></div>`;
      el.innerHTML = `<div class="seg" data-seg="mapamun"><button type="button" class="${modo === "farm" ? "on" : ""}" data-k="farm">Farmácias</button><button type="button" class="${modo === "taxa" ? "on" : ""}" data-k="taxa">Por 100 mil hab.</button></div>
        ${filtrosMun}<figure class="mapa mapa-mun"><svg viewBox="${g.viewBox}" role="img" aria-label="Municípios de ${esc(B.uf[u].nome)}">${paths}</svg>
        <div class="mapa-dica" hidden></div><figcaption><div class="escala"><span class="sem-cx"></span><span style="margin-right:6px">Sem farmácia</span><span>${legenda[0]}</span><i></i><span>${legenda[1]}</span></div><small>${legenda[2]} Toque no município para ver os números.${semCont.length ? ` Sem contorno no mapa: ${semCont.map((x) => esc(x.nome)).join(", ")}.` : ""}</small></figcaption></figure><details class="tab-acess"><summary>Ver dados em tabela</summary>${tabela(["Município", "Farmácias participantes", "Por 100 mil hab."], ms.slice().sort((a, b) => b.farm - a.farm || a.nome.localeCompare(b.nome)).map((x) => [esc(x.nome), n(x.farm), x.pop ? n(taxa(x), 1) : "—"]), [1, 2])}</details>`;
      const filtra = () => {
        const mo = el.dataset.mostra || "todos", fx = el.dataset.faixa || "todas"; let vis = 0, tot = 0;
        el.querySelectorAll(".mapa-mun path[data-pop]:not(.destaque-halo)").forEach((p) => {
          const f = p.dataset.farm === "1", pp = +p.dataset.pop;
          const ok = (mo === "todos" || (mo === "sem" ? !f : f)) && (fx === "todas" || (fx === "ate20" ? pp <= 20000 : fx === "20a100" ? pp > 20000 && pp <= 100000 : pp > 100000));
          p.classList.toggle("mm-fora", !ok && !p.classList.contains("uf-destaque")); p.classList.toggle("mm-sem", ok && mo === "sem"); tot++; if (ok) vis++;
        });
        const c = el.querySelector(".mm-conta"); if (c) c.textContent = mo === "todos" && fx === "todas" ? `${n(tot)} municípios no mapa` : (vis ? `Exibindo ${n(vis)} de ${n(tot)} municípios${mo === "sem" ? ", destacados em vermelho" : ""}` : "Nenhum município com esses filtros");
      };
      el.querySelectorAll(".mm-filtros select").forEach((sl) => sl.addEventListener("change", () => { el.dataset[sl.dataset.f] = sl.value; filtra(); }));
      filtra();
    });
  }
  // farmácias participantes por RA (lista de 30/11/2026), quando a lista do DF já foi carregada
  const partRA = () => {
    const L = window.FARM && window.FARM.DF && window.FARM.DF["5300108"]; if (!L) return null; const c = {}; L.forEach((f) => (c[f[3]] = (c[f[3]] || 0) + 1)); return c;
  };
  const linkRA = (ra, pc) => (pc ? `Ver as ${n(pc[ra] || 0)} farmácias participantes desta RA (lista de 30/11/2026)` : "Ver as farmácias participantes desta RA (lista de 30/11/2026)");
  // tabela das RAs: mesmos números do mapa, as participantes da lista e o link que o balão do mapa oferece (acessível por teclado)
  function tabelaRAs() {
          const pc = partRA(); return `<div class="tab-ras">${tabela(["Região Administrativa", "Em funcionamento (13/11)", ...(pc ? ["Participantes (30/11)"] : []), "Mapa"], Object.entries(B.df_ras).sort((a, b) => b[1] - a[1]).map(([r, v]) => [esc(titulo(r)), n(v), ...(pc ? [n(pc[r] || 0)] : []), `<a href="#/municipio/5300108/ra/${encodeURIComponent(r)}">Abrir<span class="sr-only"> as farmácias participantes de ${esc(titulo(r))}</span></a>`]), pc ? [1, 2] : [1])}</div><p class="e">Em funcionamento: cadastro de 13/11/2026. Participantes: lista oficial de 30/11/2026. As duas bases podem diferir; o link abre as participantes.</p>`;
          }
  // DF: a RA escolhida fica destacada no mapa, na tabela e na lista ao mesmo tempo
  let RA_DEST = "";
  function destacaRA(ra) {
    RA_DEST = ra || ""; const mp = document.getElementById("mapa-df");
    if (mp) {
      mp.querySelectorAll("path.destaque-halo").forEach((h) => h.remove());
      mp.querySelectorAll("path[data-ra]").forEach((pt) => { pt.classList.toggle("uf-destaque", pt.dataset.ra === RA_DEST); pt.removeAttribute("data-real"); });
      realcaDestaque(mp);
    }
    document.querySelectorAll(".tab-ras tbody tr").forEach((tr) => tr.classList.toggle("linha-dest", Boolean(RA_DEST) && Boolean(tr.querySelector(`a[href$="/ra/${encodeURIComponent(RA_DEST)}"]`))));
    const ld = document.querySelector(".tab-ras tr.linha-dest"); if (ld && typeof pgMostraLinha === "function") pgMostraLinha(ld);
  }
  document.addEventListener("change", (ev) => { if (ev.target.id === "farm-ra") destacaRA(ev.target.value); });
  function mapaDF(el) {
    el.innerHTML = '<p class="e">Carregando mapa das Regiões Administrativas…</p>';
    carregaMapaMun("DF_RA", (erro) => {
      const g = window.MUNMAP && window.MUNMAP.DF_RA; if (erro || !g) {
        el.innerHTML = '<p class="e">Mapa indisponível.</p>'; return;
      }
      const mx = Math.max(...Object.values(B.df_ras)); const pc = partRA();
      const paths = Object.entries(g.p).map(([ra, d]) => {
        const q = B.df_ras[ra] || 0;
        return `<path d="${d}" data-ra="${esc(ra)}" fill="${q ? cor(Math.log(q) / Math.log(mx)) : "url(#sem-dado)"}" data-t="${esc(titulo(ra))}" data-v="${q ? `${n(q)} farmácia${q > 1 ? "s em funcionamento" : " em funcionamento"} (cadastro de 13/11/2026)` : "Sem farmácia em funcionamento identificada"}" data-href="#/municipio/5300108/ra/${encodeURIComponent(ra)}" data-lk="${esc(linkRA(ra, pc))}"></path>`;
      }).join("");
      el.innerHTML = `<figure class="mapa mapa-mun"><svg viewBox="${g.viewBox}" role="img" aria-label="Regiões Administrativas do DF por farmácias ativas">${paths}</svg>
        <div class="mapa-dica" hidden></div><figcaption><div class="escala"><span class="sem-cx"></span><span style="margin-right:6px">Nenhuma</span><span>1</span><i></i><span>${n(mx)}</span></div><small>Farmácias do Farmácia Popular em funcionamento no cadastro de 13/11/2026, por Região Administrativa (escala logarítmica). Toque na RA para ver o número e abrir as farmácias dela no mapa de Brasília. Limites: Geoportal do DF.</small></figcaption></figure>`;
      if (RA_DEST) destacaRA(RA_DEST);
    });
  }
  const reais = (v) => `R$ ${v >= 1e9 ? `${n(v / 1e9, 2)} bi` : v >= 1e6 ? `${n(v / 1e6, 1)} mi` : v >= 1e3 ? `${n(v / 1e3, 1)} mil` : n(v, 0)}`;
  const compacto = (v) => (v >= 1e9 ? `${n(v / 1e9, v % 1e9 ? 1 : 0)} bi` : v >= 1e6 ? `${n(v / 1e6, v % 1e6 ? 1 : 0)} mi` : v >= 1e3 ? `${n(v / 1e3, v % 1e3 ? 1 : 0)} mil` : n(v, v % 1 ? 1 : 0));
  function escala(max, div = 4) {
    if (!max) return [1, 0.25]; const bruto = max / div; const e = Math.pow(10, Math.floor(Math.log10(bruto))); const f = bruto / e;
    const passo = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * e; return [Math.ceil(max * 1.04 / passo) * passo, passo];
  }
  function barras(pts, opts = {}) {
    const vals = pts.map((p) => p[1] || 0); let [top, passo] = escala(Math.max(...vals), 4); if (opts.mini) {
      top = Math.max(...vals) * 1.22 || 1; passo = top;
    } const h = opts.h || 150; const fmt = opts.fmt || n;
    const nl = opts.mini ? 0 : Math.round(top / passo); const grade = Array.from({length: nl + 1}, (_, k) => `<div class="gb-linha${k ? "" : " gb-base"}" style="bottom:${nl ? k / nl * 100 : 0}%"><span>${(opts.eixo || compacto)(k * passo)}</span></div>`).join("");
    const cols = pts.map(([a, v]) => {
      const par = String(a).includes("*");
      return `<div class="gb-col"><i class="${par ? "gb-par" : ""}" style="height:${(v || 0) / top * 100}%">${opts.semValor ? "" : `<b>${nulo(v) ? "—" : fmt(v)}</b>`}</i></div>`;
    }).join("");
    const xs = pts.map(([a]) => `<span>${esc(String(a).replace("*", ""))}${String(a).includes("*") ? "<small>parcial</small>" : ""}</span>`).join("");
    // conector tracejado com a variação % entre colunas vizinhas de anos completos (ano parcial fica sem conector)
    const conect = opts.conector ? pts.slice(1).map(([a, v], k) => {
      const [a0, v0] = pts[k]; if (String(a).includes("*") || String(a0).includes("*") || !v || !v0) return "";
      const x0 = (k + 0.5) / pts.length * 100, x1 = (k + 1.5) / pts.length * 100, y0 = 100 - v0 / top * 100, y1 = 100 - v / top * 100;
      return `<svg class="gb-con-svg" viewBox="0 0 100 100" preserveAspectRatio="none"><line x1="${x0 + 3}" y1="${y0 - 9}" x2="${x1 - 3}" y2="${y1 - 9}" class="gb-con"/></svg><span class="gb-con-l" style="left:${(x0 + x1) / 2}%;bottom:${100 - (y0 + y1) / 2 + 13}%">${sinal(pct(v, v0), 1)}</span>`;
    }).join("") : "";
    const varTab = opts.conector ? pts.slice(1).map(([a, v], k) => (String(a).includes("*") || String(pts[k][0]).includes("*") ? "" : `<tr><th scope="row">Variação ${esc(String(pts[k][0]))}–${esc(String(a))}</th><td>${sinal(pct(v, pts[k][1]), 1)}</td></tr>`)).join("") : "";
    return `<table class="sr-only"><caption>Valores do gráfico</caption>${pts.map(([a, v]) => `<tr><th scope="row">${esc(String(a).replace("*", " (parcial)"))}</th><td>${nulo(v) ? "sem dado" : n(v)}</td></tr>`).join("")}${varTab}</table><div class="gb${opts.mini ? " gb-mini" : ""}" aria-hidden="true" style="min-height:${h + 40}px"><div class="gb-plot">${grade}<div class="gb-cols">${cols}</div>${conect}</div><div class="gb-x">${xs}</div></div>`;
  }
  // várias séries ao longo do tempo: linhas com rótulo direto, traço e marcador diferentes por série (gov.br/ds)
  // Gráfico de várias linhas. O desenho é refeito na largura real do cartão (ajustaLinhas): assim as letras ficam
  // sempre do mesmo tamanho, em vez de crescerem quando o cartão ocupa a página toda.
  let LM = [];
  function linhasMulti(rotulos, series, opts = {}) {
    const id = LM.push({rotulos, series, opts}) - 1;
    return linhasMultiFim(rotulos, series, opts, id);
  }
  function svgMulti(rotulos, series, opts, W) {
    const fmt = opts.fmt || compacto; const H = opts.h || (W > 800 ? 270 : 230), pl = 52, pt = 14, pb = 30;
    // espaço à direita para o nome de cada linha: cabe o maior nome, até 30% da largura; nome maior é cortado com reticências
    const CW = 7; const maior = Math.max(...series.map((x) => String(x.nome).length), 14);
    const pr = Math.round(Math.min(Math.max(maior * CW + 18, 120), Math.max(W * 0.3, 120))); const cabe = Math.max(8, Math.floor((pr - 18) / CW));
    const nomeC = (t) => (String(t).length > cabe ? `${String(t).slice(0, cabe - 1).trim()}…` : String(t));
    const mx = Math.max(...series.flatMap((x) => x.vals.map((v) => v || 0))) || 1; const [top, passo] = escala(mx, 4);
    const X = (i) => pl + (rotulos.length > 1 ? i * (W - pl - pr) / (rotulos.length - 1) : (W - pl - pr) / 2), Y = (v) => pt + (H - pt - pb) * (1 - (v || 0) / top);
    const TR = ["", "7 4", "2 3"], MK = ["c", "q", "d"];
    const mark = (k, x, y, cor, par) => {
      const f = par ? "#fff" : cor; return k === "c" ? `<circle cx="${x}" cy="${y}" r="4.5" fill="${f}" stroke="${cor}" stroke-width="2"/>` : k === "q" ? `<rect x="${x - 4}" y="${y - 4}" width="8" height="8" fill="${f}" stroke="${cor}" stroke-width="2"/>` : `<path d="M${x} ${y - 5.5}L${x + 5.5} ${y}L${x} ${y + 5.5}L${x - 5.5} ${y}Z" fill="${f}" stroke="${cor}" stroke-width="2"/>`;
    };
    let g = ""; for (let v = 0; v <= top + 1e-9; v += passo) g += `<line x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}" stroke="${v ? "#e6e6e6" : "#888"}"/><text x="${pl - 6}" y="${Y(v) + 4}" text-anchor="end" class="eixo-y">${(opts.eixo || compacto)(v)}</text>`;
    const xs = rotulos.map((r, i) => `<text x="${X(i)}" y="${H - 12}" text-anchor="middle" class="eixo">${esc(String(r).replace("*", ""))}</text>${String(r).includes("*") ? `<text x="${X(i)}" y="${H - 1}" text-anchor="middle" class="eixo" style="font-size:9px">parcial</text>` : ""}`).join("");
    const ult = rotulos.length - 1; const par = (i) => String(rotulos[i]).includes("*"); let uc = ult; while (uc > 0 && par(uc)) uc--; const ys = series.map((x) => Y(x.vals[uc])); const lab = ys.map((y) => y);
    const ord = ys.map((y, i) => i).sort((a, b) => ys[a] - ys[b]); for (let k = 1; k < ord.length; k++) if (lab[ord[k]] - lab[ord[k - 1]] < 32) lab[ord[k]] = lab[ord[k - 1]] + 32;
    const lim = H - pb - 16; if (ord.length && lab[ord[ord.length - 1]] > lim) {
      const d = lab[ord[ord.length - 1]] - lim; ord.forEach((i) => (lab[i] -= d));
    } ord.forEach((i) => (lab[i] = Math.max(lab[i], pt + 10)));
    const lin = series.map((x, si) => {
      const d = x.vals.slice(0, uc + 1).map((v, i) => `${i ? "L" : "M"}${X(i)},${Y(v)}`).join(" "); const dp = uc < ult ? `M${X(uc)},${Y(x.vals[uc])} ${x.vals.slice(uc + 1).map((v, j) => `L${X(uc + 1 + j)},${Y(v)}`).join(" ")}` : "";
      return `<path d="${d}" fill="none" stroke="${x.cor}" stroke-width="2.5" stroke-dasharray="${TR[si % 3]}" stroke-linejoin="round"/>${dp ? `<path d="${dp}" fill="none" stroke="${x.cor}" stroke-width="2" stroke-dasharray="2 4" opacity=".4"/>` : ""}${x.vals.map((v, i) => `<g${par(i) ? ' opacity=".5"' : ""}>${mark(MK[si % 3], X(i), Y(v), x.cor, par(i))}<title>${esc(x.nome)} - ${esc(String(rotulos[i]).replace("*", " (parcial)"))}: ${fmt(v || 0)}</title></g>`).join("")
      }<text x="${X(ult) + 10}" y="${lab[si] - 2}" class="rotulo-serie" fill="${x.cor === "#c2850c" ? "#8a5a00" : x.cor}"><title>${esc(x.nome)}</title>${esc(nomeC(x.nome))}</text><text x="${X(ult) + 10}" y="${lab[si] + 12}" class="rotulo-valor">${fmt(x.vals[uc] || 0)} em ${esc(String(rotulos[uc]))}</text>`;
    }).join("");
    return `<svg viewBox="0 0 ${W} ${H}" class="linha">${g}${xs}${lin}</svg>`;
  }
  // refaz cada gráfico de linhas na largura em que ele aparece (1 unidade do desenho = 1 pixel)
  function ajustaLinhas(raiz = main) {
    raiz.querySelectorAll(".gl-multi[data-lm]").forEach((el) => {
      const d = LM[+el.dataset.lm]; const w = Math.round(el.clientWidth); if (!d || w < 200 || Math.abs(w - (+el.dataset.w || 0)) < 6) return;
      el.dataset.w = w; const sv = el.querySelector("svg"); if (sv) sv.outerHTML = svgMulti(d.rotulos, d.series, d.opts, w);
    });
  }
  function linhasMultiFim(rotulos, series, opts, id) {
    const fmt = opts.fmt || compacto;
    const tab = `<table class="sr-only"><caption>Valores do gráfico</caption><tr><th scope="col">Período</th>${series.map((x) => `<th scope="col">${esc(x.nome)}</th>`).join("")}</tr>${rotulos.map((r, i) => `<tr><th scope="row">${esc(String(r).replace("*", " (parcial)"))}</th>${series.map((x) => `<td>${fmt(x.vals[i] || 0)}</td>`).join("")}</tr>`).join("")}</table>`;
    return `${tab}<div class="gl-multi" aria-hidden="true" data-lm="${id}">${svgMulti(rotulos, series, opts, 560)}<div class="gb-ex">Ano</div></div>`;
  }
  function barrasAgrup(rotulos, series, opts = {}) {
    const mx = Math.max(...series.flatMap((x) => x.vals.map((v) => v || 0))); const [top, passo] = escala(mx, 4); const nl = Math.round(top / passo);
    const grade = Array.from({length: nl + 1}, (_, k) => `<div class="gb-linha${k ? "" : " gb-base"}" style="bottom:${k / nl * 100}%"><span>${compacto(k * passo)}</span></div>`).join("");
    const cols = rotulos.map((r, i) => `<div class="gb-col gb-grupo">${series.map((x, si) => `<i class="${si ? "gb-listra" : ""}" style="height:${(x.vals[i] || 0) / top * 100}%;background-color:${x.cor};${String(r).includes("*") ? "opacity:.45" : ""}" title="${esc(x.nome)} - ${esc(String(r))}: ${n(x.vals[i] || 0)}">${nulo(x.vals[i]) ? "" : `<b>${compacto(x.vals[i])}</b>`}</i>`).join("")}</div>`).join("");
    const xs = rotulos.map((a) => `<span>${esc(String(a).replace("*", ""))}${String(a).includes("*") ? "<small>parcial</small>" : ""}</span>`).join("");
    const tab = `<table class="sr-only"><caption>Valores do gráfico</caption><tr><th scope="col">Período</th>${series.map((x) => `<th scope="col">${esc(x.nome)}</th>`).join("")}</tr>${rotulos.map((r, i) => `<tr><th scope="row">${esc(String(r).replace("*", " (parcial)"))}</th>${series.map((x) => `<td>${n(x.vals[i] || 0)}</td>`).join("")}</tr>`).join("")}</table>`;
    return `${tab}<div class="legenda" aria-hidden="true">${series.map((x, si) => `<span><i class="${si ? "gb-listra" : ""}" style="background-color:${x.cor}"></i>${esc(x.nome)}</span>`).join("")}</div><div class="gb" aria-hidden="true" style="min-height:${(opts.h || 170) + 40}px"><div class="gb-plot">${grade}<div class="gb-cols">${cols}</div></div><div class="gb-x">${xs}</div></div>`;
  }
  function miniBarras(pts) {
    const ok = pts.filter((p) => !String(p[0]).includes("*") && !nulo(p[1])); const ult = ok[ok.length - 1], [pri] = ok; const v = ult && pri && pri[1] && ult !== pri ? pct(ult[1], pri[1]) : null;
    return `<div class="mini2">${!nulo(v) ? `<span class="mb-var ${v >= 0 ? "up" : "down"}">${v >= 0 ? "▲" : "▼"} ${sinal(v, 0)} <small>de ${esc(String(pri[0]))} a ${esc(String(ult[0]))}</small></span>` : ""}${barras(pts, {h: 96, mini: true, fmt: compacto})}</div>`;
  }
  const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  const MES_LONGO = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  const cap = (t) => { t = String(t || "").trim(); return t ? t[0].toUpperCase() + t.slice(1) : t; };
  const mesLongo = (ym) => cap(`${MES_LONGO[+ym.slice(5, 7) - 1]} de ${ym.slice(0, 4)}`);
  const dataLonga = (d) => { const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(d || "")); return m ? `${+m[1]} de ${MES_LONGO[+m[2] - 1]} de ${m[3]}` : d; };
  const ICO_INFO = `<svg class="ico" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 11v6M12 7.2v.1" stroke-linecap="round"/></svg>`;
  const ICO_SIT = {
    com_dados: `<svg class="ico" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M7.2 12.4l3.1 3.1 6.5-6.6" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    parcial: `<svg class="ico" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/></svg>`,
    sem_dados: null};
  const icoSit = (s2) => ICO_SIT[s2] || ico("clock");
  const SIT_NOME = {com_dados: "Dados completos", parcial: "Dados parciais", sem_dados: "Aguardando dados"};
  const ICO_SETA = '<svg class="ico ico-seta" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
const ICO_X = `<svg class="ico" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>`;
  const SETA_VAR = (sobe) => `<svg class="ico" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="${sobe ? "M12 19V5M5 12l7-7 7 7" : "M12 5v14M5 12l7 7 7-7"}"/></svg>`;
  const mesTxt = (ym) => `${MES[+ym.slice(5, 7) - 1]}/${ym.slice(0, 4)}`;
  const mi = (v, d = 1) => `${n(v / 1e6, d)} mi`;
  function linha(pts, opts = {}) {
    const W = opts.largo ? 1120 : 640, H = opts.largo ? 260 : 230, pl = 46, pr = 14, pt = 18, pb = 28;
    const vs = pts.map((p) => p[1]); const vmax = Math.max(...vs), vmin = Math.min(...vs);
    const passo = vmax > 4e6 ? 2e6 : vmax > 2e6 ? 1e6 : 5e5; const lo = Math.floor(vmin * 0.9 / passo) * passo, hi = Math.ceil(vmax / passo) * passo;
    const x = (i) => pl + i * (W - pl - pr) / (pts.length - 1), y = (v) => pt + (H - pt - pb) * (1 - (v - lo) / (hi - lo));
    const d = pts.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p[1]).toFixed(1)}`).join(" ");
    let grade = ""; for (let v = lo; v <= hi + 1; v += passo) grade += `<line x1="${pl}" x2="${W - pr}" y1="${y(v)}" y2="${y(v)}" class="grade"/><text x="${pl - 6}" y="${y(v) + 4}" class="eixo-y">${n(v / 1e6, 0)} mi</text>`;
    const anos = pts.map((p, i) => (p[0].endsWith("-01") ? `<line x1="${x(i)}" x2="${x(i)}" y1="${pt}" y2="${H - pb}" class="grade-v"/><text x="${x(i) + 4}" y="${H - 9}" class="eixo">${p[0].slice(0, 4)}</text>` : "")).join("");
    const ult = pts.length - 1; const imax = vs.indexOf(vmax);
    const dados = esc(JSON.stringify(pts.map((p) => [mesTxt(p[0]), p[1]])));
    const tabL = `<table class="sr-only"><caption>${esc(opts.titulo || "Série mensal")}</caption>${pts.map((p) => `<tr><th scope="row">${mesTxt(p[0])}</th><td>${n(p[1])}</td></tr>`).join("")}</table>`;
    return `${tabL}<div class="grafico-linha" data-pts="${dados}" data-x0="${pl}" data-x1="${W - pr}" data-w="${W}">
      <svg class="linha" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opts.titulo || "Série mensal")}">
        <defs><linearGradient id="gArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1351b4" stop-opacity=".28"/><stop offset="1" stop-color="#1351b4" stop-opacity="0"/></linearGradient></defs>
        ${grade}${anos}<path d="${d}" fill="none" stroke="#155bcb" stroke-width="2.5" stroke-linejoin="round"/>
        ${imax !== ult ? `<circle cx="${x(imax)}" cy="${y(vmax)}" r="4" fill="#fff" stroke="#155bcb" stroke-width="2"/>` : ""}
        <circle cx="${x(ult)}" cy="${y(vs[ult])}" r="5.5" fill="#c2850c" stroke="#fff" stroke-width="2"/>
        <text x="${x(ult) - 8}" y="${y(vs[ult]) - 10}" class="rotulo" text-anchor="end">${mesTxt(pts[ult][0])}: ${mi(vs[ult], 2)}</text>
        <line class="guia" x1="0" x2="0" y1="${pt}" y2="${H - pb}" visibility="hidden"/><circle class="ponto" r="5" fill="#071d41" visibility="hidden"/>
      </svg><div class="linha-dica" hidden></div></div>`;
  }
  function serieMensal(pts, opts = {}) {
    const ult = pts[pts.length - 1]; const ant = pts.find((p) => p[0] === `${+ult[0].slice(0, 4) - 1}${ult[0].slice(4)}`);
    const rec = pts.reduce((a, b) => (b[1] > a[1] ? b : a));
    return `<div class="serie-topo"><div><div class="big">${mi(ult[1], 2)}</div><p class="e">pessoas atendidas em ${mesTxt(ult[0])}${rec === ult ? ` - <b>maior valor mensal desde ${mesTxt(pts[0][0])}</b>` : ""}</p></div>
      ${ant ? `<div class="var ${ult[1] >= ant[1] ? "up" : "down"}"><b>${sinal(pct(ult[1], ant[1]), 1)}</b><span>vs ${mesTxt(ant[0])}</span></div>` : ""}</div>
      ${linha(pts, opts)}<p class="e">Pessoas distintas atendidas em cada mês, de ${mesTxt(pts[0][0])} a ${mesTxt(ult[0])}. A mesma pessoa pode ser atendida em vários meses. Toque ou passe o mouse na linha para ver cada mês, ou abra a tabela.</p>
      <details class="tab-acess"><summary>Ver dados em tabela</summary>${tabela(["Mês", "Pessoas atendidas", "Variação sobre o mês anterior", "Variação sobre o mesmo mês do ano anterior"], pts.slice().reverse().map((p) => {
        const k = pts.indexOf(p); const a1 = pts.find((q) => q[0] === `${+p[0].slice(0, 4) - 1}${p[0].slice(4)}`);
        return [mesTxt(p[0]), n(p[1]), k ? sinal(pct(p[1], pts[k - 1][1]), 1) : "—", a1 ? sinal(pct(p[1], a1[1]), 1) : "—"];
      }), [1, 2, 3])}</details>`;
  }
  // Mesmo mês em cada ano da série (comparação sem somar meses)
  const MESES_NOME = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  function mesmoMes(pts, mmPedido) {
    const ult = pts[pts.length - 1]; const mm = mmPedido || ult[0].slice(4); const l = pts.filter((p) => p[0].slice(4) === mm);
    const meses = [...new Set(pts.map((p) => p[0].slice(4)))].sort();
    return `<div class="filtro-mun"><label>Mês<select id="mm-mes">${meses.map((m) => `<option value="${m}"${m === mm ? " selected" : ""}>${MESES_NOME[+m.slice(1) - 1]}</option>`).join("")}</select></label></div>` + tabela(["Mês", "Pessoas atendidas", "Variação sobre o mesmo mês do ano anterior"], l.map((p, k) => [mesTxt(p[0]), n(p[1]), k ? sinal(pct(p[1], l[k - 1][1]), 1) : "—"]), [1, 2]);
  }
  // Perfil das pessoas atendidas (Boletim de setembro/2026): números absolutos e percentuais sobre o total do período
  function perfilPfpb() {
    const P = B.boletim.perfil; if (!P) return "";
    const k = P.anos.length - 1, tot = B.boletim.pessoas[k], per = PER_BOL;
    const sx = Object.entries(P.sexo).map(([r, v]) => [r, v[k], `${n(v[k] / tot * 100, 2)}%`]);
    const fx = Object.entries(P.faixa).map(([r, v]) => [r, v[k], `${n(v[k] / tot * 100, 1)}% do total`]);
    const meta = `<p class="card-meta" title="Atualizado em ${esc(dataAtual("boletim"))}"><b>Fonte:</b> ${esc(fonteCurta("boletim"))}, ${per}, Brasil</p>`;
    return `<div class="card "><div class="kind"><span>PESSOAS ATENDIDAS POR SEXO - ${per.toUpperCase()}</span></div>${barrasH(sx)}
        <p class="e">Denominador: ${n(tot)} pessoas distintas atendidas no Brasil de ${PER_BOL_LONGO} de 2026 (100%).</p>${meta}</div>` +
      `<div class="card "><div class="kind"><span>PESSOAS ATENDIDAS POR FAIXA ETÁRIA - ${per.toUpperCase()}</span></div>
        <div class="aviso-sobre" role="note"><b>Como interpretar os percentuais</b><p>Uma pessoa pode aparecer em mais de uma faixa etária. Por isso, a soma dos percentuais pode ultrapassar 100%. Não some as faixas para obter o total de pessoas.</p></div>${barrasH(fx)}
        <p class="e">Percentual calculado sobre as ${n(tot)} pessoas distintas atendidas no período. A idade de referência e a regra de contagem por faixa ainda serão confirmadas com o DAF.</p>${meta}</div>`;
  }
  function dicaLinha(ev) {
    const g = ev.target.closest && ev.target.closest(".grafico-linha"); if (!g) return;
    const pts = JSON.parse(g.dataset.pts), svg = g.querySelector("svg"), r = svg.getBoundingClientRect(), k = r.width / +g.dataset.w;
    const x0 = +g.dataset.x0, x1 = +g.dataset.x1; const xs = (ev.clientX - r.left) / k;
    const i = Math.max(0, Math.min(pts.length - 1, Math.round((xs - x0) / (x1 - x0) * (pts.length - 1))));
    const px = x0 + i * (x1 - x0) / (pts.length - 1); const linhaP = svg.querySelector('path[stroke]').getAttribute("d").split(/[ML ]/).filter(Boolean)[i].split(",");
    const guia = svg.querySelector(".guia"), pto = svg.querySelector(".ponto");
    guia.setAttribute("x1", px); guia.setAttribute("x2", px); guia.setAttribute("visibility", "visible");
    pto.setAttribute("cx", linhaP[0]); pto.setAttribute("cy", linhaP[1]); pto.setAttribute("visibility", "visible");
    const d = g.querySelector(".linha-dica"); const ant = pts[i - 12];
    d.innerHTML = `<b>${pts[i][0]}</b><span>${n(pts[i][1])}</span>${ant ? `<small>${sinal(pct(pts[i][1], ant[1]), 1)} vs ${ant[0]}</small>` : ""}`; d.hidden = false;
    d.style.left = `${Math.min(Math.max(px * k, 70), r.width - 70)}px`; d.style.top = `${Math.max(+linhaP[1] * k - 12, 30)}px`;
  }
  document.addEventListener("pointermove", (ev) => {
    if (ev.target.closest && ev.target.closest(".grafico-linha")) dicaLinha(ev);
  });
  document.addEventListener("pointerdown", (ev) => {
    if (ev.target.closest && ev.target.closest(".grafico-linha")) dicaLinha(ev);
  });
  document.addEventListener("pointerleave", (ev) => {
    const g = ev.target.closest && ev.target.closest(".grafico-linha"); if (g && ev.pointerType === "mouse") {
      g.querySelector(".linha-dica").hidden = true; g.querySelectorAll(".guia,.ponto").forEach((e) => e.setAttribute("visibility", "hidden"));
    }
  }, true);
  // atalho "Ir para o conteúdo": não troca o endereço (o roteador leria #conteudo como página); só leva o foco ao conteúdo
  document.addEventListener("click", (ev) => {
    const a = ev.target.closest(".skip-link"); if (!a) return; ev.preventDefault();
    const m = document.getElementById("conteudo"); m.focus({preventScroll: true});
    const h = document.querySelector(".br-header, header"); const y = m.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8;
    window.scrollTo(0, Math.max(0, y));
  });
  const badgeSit = Object.fromEntries(Object.entries({com_dados: "b-ok", parcial: "b-p", sem_dados: "b-no"}).map(([k, c]) => [k, `<span class="badge ${c} badge-sit">${icoSit(k)}${SIT_NOME[k]}</span>`]));
  // quatro cartões de disponibilidade (total, completos, parciais, aguardando); levam ao catálogo filtrado
  function cartoesDisp(dep, ativo) {
    const l = B.indicadores.filter((i) => !dep || i.dep === dep); const tot = l.length; const c = (s2) => l.filter((i) => i.situacao === s2).length;
    const nDeps = new Set(l.map((i) => i.dep)).size;
    const itens = [
      {k: "", t: "Total de indicadores", v: tot, s: dep ? dep : pl(nDeps, "departamento", "departamentos"), ic: ico("clipboard-list"), cls: "d-tot", info: "Todos os indicadores do catálogo oficial da SCTIE, com ou sem dados no painel."},
      {k: "com", t: "Com dados completos", v: c("com_dados"), ic: icoSit("com_dados"), cls: "d-ok", info: "A ficha tem o resultado previsto na definição oficial do indicador."},
      {k: "parcial", t: "Com dados parciais", v: c("parcial"), ic: icoSit("parcial"), cls: "d-p", info: "Há dados no painel, mas falta parte do que a definição pede, como um recorte, um período ou o denominador."},
      {k: "sem_dados", t: "Aguardando dados", v: c("sem_dados"), ic: icoSit("sem_dados"), cls: "d-no", info: "O dado ainda não chegou ao painel. Não significa resultado zero nem avalia o desempenho da área."}];
    return `<section class="kpis kpis-4 kpis-disp" aria-label="Disponibilidade dos indicadores${dep ? ` do ${dep}` : ""}">${itens.map((x) => {
      const pc = tot ? x.v / tot * 100 : 0; const on = ativo !== undefined && x.k === ativo;
      return `<div class="kpi kpi-h kpi-d ${x.cls}${on ? " on" : ""}"><div class="kh-top">${x.ic}<span class="kh-prog">${x.t}</span><button type="button" class="kh-info" aria-label="Sobre este número: ${esc(x.info)}" data-dica="${esc(x.info)}">${ICO_INFO}</button></div>
        <a class="kh-t kd-v" href="#/catalogo?sit=${x.k}&dep=${dep || ""}"${on ? ' aria-current="true"' : ""}><span class="v">${n(x.v)}</span> <span class="kd-s">${x.s || `${n(pc, 0)}% do total`}</span><span class="sr-only">. Abrir no catálogo</span></a>
        <div class="kd-barra" aria-hidden="true"><i style="width:${x.k ? pc : 100}%"></i></div></div>`;
    }).join("")}</section>`;
  }
  // status central: disponibilidade dos dados no Painel (meta.disp)
  const DISP = {completo: ["b-ok", "Dados completos"], parcial: ["b-p", "Dados parciais"], "sem_dados": ["b-no", "Aguardando dados"]};
  const divergencia = '<span class="badge b-p" title="A origem traz mais de uma linha para o mesmo estado e ano">Dado em validação</span>';
  const dispTxt = (i) => DISP[i.meta.disp][1];
  // o que cada selo quer dizer, o que já existe e o que falta, numa linha só
  const DISP_EXPL = {completo: "Segue a definição oficial do indicador.", parcial: "Há dado no Painel, mas ele ainda não cobre toda a definição oficial.", sem_dados: "A área responsável ainda não enviou os dados."};
  // texto do que falta em lista quando vier no formato "Faltam: a; b; c." (o texto continua integral)
  const faltaHtml = (t) => {
    const m = /^(.*?)\bFaltam?:\s*(.+?\.)(\s+[A-Z0-9].*)?$/s.exec(t || "");
    if (!m || !m[2].includes(";")) return `<p>${esc(t)}</p>`;
    return `${m[1].trim() ? `<p>${esc(m[1].trim())}</p>` : ""}<ul>${m[2].replace(/\.$/, "").split(/;\s*/).map((x) => `<li>${esc(x)}</li>`).join("")}</ul>${m[3] ? `<p>${esc(m[3].trim())}</p>` : ""}`;
  };
  const dispLinha = (i) => {
    const m = i.meta;
    if (m.disp === "parcial" && m.periodo && m.falta) return `<div class="disp-linha disp-${m.disp} disp-2"><p class="disp-expl">${DISP_EXPL[m.disp] || ""}</p><div class="disp-cols"><div><h2 class="disp-t">Cobertura disponível</h2><p>${esc(m.periodo)}</p></div><div><h2 class="disp-t">O que falta</h2>${faltaHtml(m.falta)}</div></div></div>`;
    const p = [`<span>${DISP_EXPL[m.disp] || ""}</span>`];
    if (m.periodo) p.push(`<span><b>Disponível:</b> ${esc(m.periodo)}</span>`);
    if (m.falta) p.push(`<span><b>Falta:</b> ${esc(m.falta)}</span>`);
    return `<div class="disp-linha disp-${m.disp}">${p.join("")}</div>`;
  };
  const stDisp = (i) => `<span class="badge badge-sit ${DISP[i.meta.disp][0]}">${icoSit({completo: "com_dados"}[i.meta.disp] || i.meta.disp)}${DISP[i.meta.disp][1]}</span>`;
  const statusInd = (i) => stDisp(i);
  const indDe = (dado) => B.indicadores.find((i) => i.dado === dado);
  // Tira o "Sim." / "Não:" do começo do texto: os destaques têm título, não pergunta
  const semSimNao = (a) => String(a).replace(/^(Sim|Não)[.:,]\s*/, "");
  function leitura(itens, pad) {
    if (!itens.length) return "";
    const fid = (i) => ("f" in i ? i.f : pad ? pad.f : null);
    const per = (i) => i.ref || (pad && pad.ref) || refPadrao(fid(i));
    const fontes = [...new Set(itens.map(fid).filter(Boolean))];
    return `<section class="leitura" aria-label="Resumo desta página"><div class="grid3">${itens.map((i) => `<article class="qa"><h3 class="q">${esc(i.q)}</h3><p class="a">${semSimNao(i.a)}</p>${i.e ? `<p class="e">${i.e}</p>` : ""}${i.w ? `<p class="w">${i.w}</p>` : ""}${per(i) ? `<p class="card-meta">${esc(per(i))}</p>` : ""}</article>`).join("")}</div>${fontes.length ? `<p class="nota-leitura"><b>Fonte:</b> ${fontes.map(fonteTxt).join("; ")} - <a href="#/fontes" class="lk-fontes">fontes e metodologia</a></p>` : ""}</section>`;
  }

  const btnRel = (tipo, id, rot) => `<button type="button" class="b2" data-rel="${tipo}|${esc(id)}" data-rot="${esc(rot)}">${cesta().some((c) => c.k === `${tipo}|${id}`) ? "Remover do relatório" : "Adicionar ao relatório"}</button>`;
  const cardWrap = (inner, cls = "") => `<div class="card ${cls}">${inner}</div>`;
  // Cartão compacto de resultado (mesmo desenho dos cartões da visão estratégica, sem link no título)
  const kpiRes = (o) => `<div class="kpi kpi-h kpi-p"><div class="kh-top">${o.ic}<span class="kh-prog">${o.prog}</span>${o.info ? `<button type="button" class="kh-info" aria-label="Sobre este número: ${esc(o.info)}" data-dica="${esc(o.info)}">${ICO_INFO}</button>` : ""}</div><div class="v">${o.v}</div><div class="kh-per">${o.per}</div>${o.extra ? `<div class="kh-extra">${o.extra}</div>` : ""}${o.f ? `<p class="card-meta" title="Atualizado em ${esc(dataAtual(o.f))}"><b>Fonte:</b> ${o.fTxt || fonteTxt(o.f)}</p>` : ""}</div>`;
  // Seções de uma página em abas (padrão Tab do DS gov.br). A aba ativa vai para o endereço (?sec=), então voltar de um detalhe reabre a mesma aba.
  function secoesPag(id, rotulo, lista) {
    lista = lista.filter((x) => x && x[2]); if (!lista.length) return "";
    const pedida = new URLSearchParams(location.hash.split("?")[1] || "").get("sec");
    const ativa = lista.some((x) => x[0] === pedida) ? pedida : lista[0][0];
    return `<div class="secoes" id="${id}"><div class="abas-pag abas-sec" role="tablist" aria-label="${esc(rotulo)}">${lista.map(([k, t]) => `<button type="button" role="tab" id="${id}-t-${k}" aria-controls="${id}-p-${k}" aria-selected="${k === ativa}" tabindex="${k === ativa ? 0 : -1}" data-sec="${k}"${k === ativa ? ' class="on"' : ""}>${esc(t)}</button>`).join("")}</div>${lista.map(([k, , html]) => `<div class="sec-painel" role="tabpanel" id="${id}-p-${k}" aria-labelledby="${id}-t-${k}" tabindex="0"${k === ativa ? "" : " hidden"}>${html}</div>`).join("")}</div>`;
  }
  function abreSecao(bt, foco) {
    const lista = bt.closest(".abas-sec"); if (!lista || bt.getAttribute("aria-selected") === "true") { if (foco) bt.focus(); return; }
    lista.querySelectorAll("[role=tab]").forEach((b) => { const on = b === bt; b.setAttribute("aria-selected", on); b.tabIndex = on ? 0 : -1; b.classList.toggle("on", on); const pn = document.getElementById(b.getAttribute("aria-controls")); if (pn) pn.hidden = !on; });
    if (foco) bt.focus();
    const [cam, qs] = location.hash.split("?"); const q = new URLSearchParams(qs || ""); q.set("sec", bt.dataset.sec);
    history.replaceState(history.state, "", `${cam}?${q}`);
    window.dispatchEvent(new Event("resize"));
  }
  document.addEventListener("click", (ev) => { const bt = ev.target.closest(".abas-sec [role=tab]"); if (bt) abreSecao(bt); });
  // atalhos dentro da página: rolam até o trecho e levam o foco junto (o endereço não muda)
  document.addEventListener("click", (ev) => { const b = ev.target.closest && ev.target.closest("[data-ir]"); if (!b) return; const alvo = document.getElementById(b.dataset.ir); if (!alvo) return; alvo.scrollIntoView({behavior: "smooth", block: "start"}); alvo.focus({preventScroll: true}); });
  document.addEventListener("keydown", (ev) => {
    const bt = ev.target.closest && ev.target.closest(".abas-sec [role=tab]"); if (!bt) return;
    const todas = [...bt.parentElement.querySelectorAll("[role=tab]")]; const i = todas.indexOf(bt);
    const alvo = {ArrowRight: todas[(i + 1) % todas.length], ArrowLeft: todas[(i - 1 + todas.length) % todas.length], Home: todas[0], End: todas[todas.length - 1]}[ev.key];
    if (alvo) { ev.preventDefault(); abreSecao(alvo, true); }
  });
  // Ícone "i" com a explicação de um campo: abre ao passar o mouse, ao focar pelo teclado ou ao tocar.
  const infoTip = (txt) => `<span class="info-tip"><button type="button" class="info-i" aria-label="O que é este campo" aria-expanded="false">i</button><span class="info-txt" role="tooltip">${esc(txt)}</span></span>`;
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest && ev.target.closest(".info-i");
    document.querySelectorAll(".info-tip.aberto").forEach((t) => {
      if (!b || t !== b.parentElement) {
        t.classList.remove("aberto"); t.querySelector(".info-i").setAttribute("aria-expanded", "false");
      }
    });
    if (b) {
      const ab = b.parentElement.classList.toggle("aberto"); b.setAttribute("aria-expanded", String(ab));
    }
  });
  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") document.querySelectorAll(".info-tip.aberto").forEach((t) => t.classList.remove("aberto"));
  });
  // O balão fica fixo na tela para não ser cortado pela rolagem da tabela.
  function posicionaInfo(ev) {
    const b = ev.target.closest && ev.target.closest(".info-i"); if (!b) return;
    const r = b.getBoundingClientRect(), t = b.nextElementSibling, larg = Math.min(280, window.innerWidth - 24);
    t.style.maxWidth = `${larg}px`; t.style.left = `${Math.max(12, Math.min(r.left - 8, window.innerWidth - larg - 12))}px`; t.style.top = `${r.bottom + 8}px`;
  }
  ["mouseover", "focusin", "click"].forEach((tp) => document.addEventListener(tp, posicionaInfo, true));
  window.addEventListener("scroll", () => document.querySelectorAll(".info-tip.aberto").forEach((t) => t.classList.remove("aberto")), {passive: true});

  // ---------- cesta do relatório (no navegador) ----------
  // padrão de gráficos gov.br/ds: nomear eixos e colocar a fonte na área de rodapé do gráfico
  const GRAF = ".gb:not(.gb-mini), .grafico-linha, .gl-multi, .mapa, .barras-h, .tabela-decit";
  const SIGLAS = /^(SCTIE|CEAF|CESAF|PFPB|UFS?|PCDTS?|DAF|DECIT|DECIS|DGITS|SUS|PDPS?|IBGE|CATMAT|SIPLAM|CONITEC|DF|RAS?|CGCEAF|CGAFB|CGAFME|MS|IFA)$/;
  function frase(texto) {
    const t = (texto || "").replace(/\s-\s.*$/, "").trim(); const p = t.split(/(\s+)/).map((w) => (SIGLAS.test(w.replace(/[^\p{L}]/gu, "")) ? w : w.toLowerCase())).join(""); return p.charAt(0).toUpperCase() + p.slice(1);
  }
  // ---------- Tabelas no padrão do componente Table do DS gov.br ----------
  // Barra de título com o título e ações (baixar CSV), título acessível (caption), ordenação pelo cabeçalho
  // (crescente, decrescente, original) e destaque da linha. Vale para todas as tabelas, sem mudar quem as monta.
  const ICO_CSV = '<svg viewBox="0 0 512 512" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M216 0h80c13.3 0 24 10.7 24 24v168h87.7c17.8 0 26.7 21.5 14.1 34.1L269.7 378.3c-7.5 7.5-19.8 7.5-27.3 0L90.1 226.1c-12.6-12.6-3.7-34.1 14.1-34.1H192V24c0-13.3 10.7-24 24-24zm296 376v112c0 13.3-10.7 24-24 24H24c-13.3 0-24-10.7-24-24V376c0-13.3 10.7-24 24-24h146.7l49 49c20.1 20.1 52.5 20.1 72.6 0l49-49H488c13.3 0 24 10.7 24 24z"/></svg>';
  const ICO_ORD = {
    ascending: '<path d="M279 224H41c-21.4 0-32.1-25.9-17-41L143 64c9.4-9.4 24.6-9.4 33.9 0l119 119c15.2 15.1 4.5 41-16.9 41z"/>',
    descending: '<path d="M41 288h238c21.4 0 32.1 25.9 17 41L177 448c-9.4 9.4-24.6 9.4-33.9 0L24 329c-15.1-15.1-4.4-41 17-41z"/>',
    none: '<path d="M41 288h238c21.4 0 32.1 25.9 17 41L177 448c-9.4 9.4-24.6 9.4-33.9 0L24 329c-15.1-15.1-4.4-41 17-41zm255-105L177 64c-9.4-9.4-24.6-9.4-33.9 0L24 183c-15.1 15.1-4.4 41 17 41h238c21.4 0 32.1-25.9 17-41z"/>'
  };
  const icoOrd = (estado) => `<svg class="tbl-ord-ico" viewBox="0 0 320 512" width="10" height="14" fill="currentColor" aria-hidden="true">${ICO_ORD[estado]}</svg>`;
  // Número em formato brasileiro ("1.234,5", "12%", "3,4 mi"); null quando a célula não é número
  function numeroCelula(txt) {
    const t = txt.replace(/\s+/g, " ").trim();
    if (/^[A-Za-zÀ-ú]+-\d+$/.test(t)) return null; // códigos como SCTIE-118: o hífen não é sinal de menos
    const m = /^[^\d-]*(-?[\d.]+(?:,\d+)?)\s*(mil|mi|bi)?\b/i.exec(t);
    if (!m || !/\d/.test(m[1])) return null;
    const mult = {bi: 1e9, mi: 1e6, mil: 1e3}[(m[2] || "").toLowerCase()] || 1;
    return Number(m[1].replace(/\./g, "").replace(",", ".")) * mult;
  }
  function ordena(th) {
    const tabelaEl = th.closest("table"); const [corpo] = tabelaEl.tBodies; if (!corpo) return;
    const col = [...th.parentElement.children].indexOf(th);
    const atual = th.getAttribute("aria-sort") || "none";
    const proximo = {ascending: "descending", descending: "none", none: "ascending"}[atual];
    tabelaEl.querySelectorAll("thead th[aria-sort]").forEach((x) => {
      x.setAttribute("aria-sort", "none"); x.querySelector(".tbl-ord-ico").outerHTML = icoOrd("none");
    });
    th.setAttribute("aria-sort", proximo); th.querySelector(".tbl-ord-ico").outerHTML = icoOrd(proximo);
    const linhas = [...corpo.rows];
    const celula = (tr) => (tr.cells[col] ? tr.cells[col].textContent : "");
    const numerica = linhas.filter((tr) => numeroCelula(celula(tr)) !== null).length >= linhas.length / 2;
    const chave = (tr) => (numerica ? numeroCelula(celula(tr)) : celula(tr).trim());
    linhas.sort((a, b) => {
      if (proximo === "none") return a.dataset.ordem - b.dataset.ordem;
      const x = chave(a); const y = chave(b);
      const vx = nulo(x) || x === ""; const vy = nulo(y) || y === "";
      if (vx || vy) return vx - vy; // vazios sempre no fim
      const r = numerica ? x - y : String(x).localeCompare(String(y), "pt-BR", {numeric: true});
      return proximo === "ascending" ? r : -r;
    }).forEach((tr) => corpo.appendChild(tr));
  }
  function tituloDaTabela(t, kind) {
    if (kind) return frase((kind.querySelector("span") || kind).textContent);
    const det = t.closest("details");
    if (det) return det.querySelector("summary").textContent.trim();
    // sem título logo acima: usa o último título do mesmo bloco que vem antes da tabela
    const bloco = t.closest(".card, .rel-bloco, section, main") || document.body;
    const antes = [...bloco.querySelectorAll(".kind, .rel-tit, h1, h2, h3")].filter((h) => h.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_FOLLOWING);
    const h = antes.pop();
    if (h) return h.classList.contains("kind") ? frase((h.querySelector("span") || h).textContent) : h.textContent.trim();
    const pagina = document.querySelector("main h1");
    return pagina ? pagina.textContent.trim() : "";
  }
  function cabecalhoOrdenavel(t) {
    const [corpo] = t.tBodies;
    [...(corpo ? corpo.rows : [])].forEach((tr, k) => {
      tr.dataset.ordem = k;
    });
    if (!corpo || corpo.rows.length < 3 || t.closest(".doc")) return;
    t.querySelectorAll("thead th").forEach((th) => {
      if (th.querySelector(".sem-ordem")) return; // coluna de ações: não se ordena
      const rotulo = th.innerHTML; th.setAttribute("aria-sort", "none");
      th.innerHTML = `<button type="button" class="tbl-ord" title="Ordenar">${rotulo}${icoOrd("none")}</button>`;
      th.querySelector("button").onclick = () => ordena(th);
    });
  }
  // Barra de título: troca o cabeçalho do card pelo título da tabela e, se o card não tiver, o botão de baixar CSV
  function barraDeTitulo(t, kind, titulo, i) {
    const card = kind.closest(".card, .rel-bloco") || kind.parentElement;
    const temCSV = card.querySelector("[id^='csv-'], [id^='baixar-'], #rel-csv");
    const nome = `${titulo.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 60) || "tabela"}.csv`;
    const extra = kind.querySelector(":scope > span.d");
    const barra = document.createElement("div"); barra.className = "tbl-barra";
    const icoK = kind.querySelector(":scope > span:first-child > svg.ico");
    barra.innerHTML = `<span class="tbl-titulo${icoK ? " com-ico" : ""}">${icoK ? icoK.outerHTML : ""}${esc(titulo)}</span>${temCSV ? "" : `<span class="tbl-acoes nao-imprime"><button type="button" class="tbl-acao" id="tbl-csv-${i}" aria-label="Baixar a tabela “${esc(titulo)}” em CSV" data-dica="Baixar em CSV">${ICO_CSV}</button></span>`}`;
    const acs = kind.querySelector(":scope > .kind-acoes"); // ícone de relatório já posto no cabeçalho
    if (acs) { let ac = barra.querySelector(".tbl-acoes"); if (!ac) { ac = document.createElement("span"); ac.className = "tbl-acoes nao-imprime"; barra.appendChild(ac); } [...acs.children].forEach((x) => ac.appendChild(x)); }
    kind.replaceWith(barra);
    // fonte embaixo da tabela, como nos gráficos
    if (extra && extra.textContent.trim()) {
      let ancora = t.closest(".tabela-wrap") || t; while (ancora.nextElementSibling && ancora.nextElementSibling.matches("p.e")) ancora = ancora.nextElementSibling;
      ancora.insertAdjacentHTML("afterend", `<p class="fonte-graf"><b>Fonte:</b> ${extra.innerHTML} - <a href="#/fontes" class="lk-fontes">fontes e metodologia</a></p>`);
    }
    const bt = barra.querySelector(".tbl-acao");
    const fonteTxt0 = extra ? extra.textContent.replace(/\s+/g, " ").trim() : "";
    if (bt) bt.onclick = () => {
      const w = t.closest(".tabela-wrap") || t; const notas = []; let q = w.nextElementSibling; while (q && q.matches("p.e")) {
        notas.push(q.textContent.replace(/\s+/g, " ").trim()); q = q.nextElementSibling;
      }
      const cardT = t.closest(".card"); if (cardT) cardT.querySelectorAll(".aviso-sobre, p.w").forEach((a) => notas.unshift(a.textContent.replace(/\s+/g, " ").trim()));
      baixarCSV(nome, [[...t.tHead.rows[0].cells].map((c) => c.textContent.replace(/\s+/g, " ").trim()), ...[...t.tBodies[0].rows, ...(t.tFoot ? t.tFoot.rows : [])].map((tr) => [...tr.cells].map((c) => c.textContent.replace(/\s+/g, " ").trim())), [], ...notas.map((x) => ["Nota", x]), ...(fonteTxt0 ? [["Fonte", fonteTxt0]] : []), ["Versão do painel", B.gerado_em]]);
    };
  }
  // ---------- modelo de tabela: busca, Tabela/Com barras, total no rodapé e títulos em caixa de frase ----------
  const TB_ICO = {busca: '<svg class="tb-ico" viewBox="0 0 512 512" fill="currentColor" aria-hidden="true" focusable="false"><path d="M505 442.7L405.3 343c-4.5-4.5-10.6-7-17-7H372c27.6-35.3 44-79.7 44-128C416 93.1 322.9 0 208 0S0 93.1 0 208s93.1 208 208 208c48.3 0 92.7-16.4 128-44v16.3c0 6.4 2.5 12.5 7 17l99.7 99.7c9.4 9.4 24.6 9.4 33.9 0l28.3-28.3c9.4-9.4 9.4-24.6.1-34zM208 336c-70.7 0-128-57.2-128-128 0-70.7 57.2-128 128-128 70.7 0 128 57.2 128 128 0 70.7-57.2 128-128 128z"/></svg>', tabela: '<svg class="tb-ico" viewBox="0 0 512 512" fill="currentColor" aria-hidden="true" focusable="false"><path d="M464 32H48C21.49 32 0 53.49 0 80v352c0 26.51 21.49 48 48 48h416c26.51 0 48-21.49 48-48V80c0-26.51-21.49-48-48-48zM224 416H64v-96h160v96zm0-160H64v-96h160v96zm224 160H288v-96h160v96zm0-160H288v-96h160v96z"/></svg>', barras: '<svg class="tb-ico" viewBox="0 0 512 512" fill="currentColor" aria-hidden="true" focusable="false"><path d="M332.8 320h38.4c6.4 0 12.8-6.4 12.8-12.8V172.8c0-6.4-6.4-12.8-12.8-12.8h-38.4c-6.4 0-12.8 6.4-12.8 12.8v134.4c0 6.4 6.4 12.8 12.8 12.8zm96 0h38.4c6.4 0 12.8-6.4 12.8-12.8V76.8c0-6.4-6.4-12.8-12.8-12.8h-38.4c-6.4 0-12.8 6.4-12.8 12.8v230.4c0 6.4 6.4 12.8 12.8 12.8zm-288 0h38.4c6.4 0 12.8-6.4 12.8-12.8v-70.4c0-6.4-6.4-12.8-12.8-12.8h-38.4c-6.4 0-12.8 6.4-12.8 12.8v70.4c0 6.4 6.4 12.8 12.8 12.8zm96 0h38.4c6.4 0 12.8-6.4 12.8-12.8V108.8c0-6.4-6.4-12.8-12.8-12.8h-38.4c-6.4 0-12.8 6.4-12.8 12.8v198.4c0 6.4 6.4 12.8 12.8 12.8zM496 384H64V80c0-8.84-7.16-16-16-16H16C7.16 64 0 71.16 0 80v336c0 17.67 14.33 32 32 32h464c8.84 0 16-7.16 16-16v-32c0-8.84-7.16-16-16-16z"/></svg>', pino: '<svg class="tb-ico" viewBox="0 0 384 512" fill="currentColor" aria-hidden="true" focusable="false"><path d="M172.268 501.67C26.97 291.031 0 269.413 0 192 0 85.961 85.961 0 192 0s192 85.961 192 192c0 77.413-26.97 99.031-172.268 309.67-9.535 13.774-29.93 13.773-39.464 0zM192 272c44.183 0 80-35.817 80-80s-35.817-80-80-80-80 35.817-80 80 35.817 80 80 80z"/></svg>'};
  const SIGLAS_T = Object.fromEntries(["SCTIE", "CEAF", "CESAF", "DAF", "DECIT", "DECIS", "DGITS", "PDP", "PCDT", "PCDTs", "UF", "UFs", "DF", "RA", "RAs", "IBGE", "SUS", "SQL", "IVS", "SIPLAM", "CATMAT", "CNES", "PFPB", "HIV", "DPOC", "TDAH", "DBDMBNAFAR", "DBDMPOPFARMA", "1A", "1B", "BR", "CSV", "PDF", "CID"].map((x) => [x.toLowerCase(), x]));
  let NOMES_RE = null;
  const escRe = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // Títulos escritos em maiúsculas passam para caixa de frase, mantendo siglas e nomes próprios
  function fraseCaso(txt, extra = []) {
    const letras = txt.replace(/[^\p{L}]/gu, ""); const mai = letras.replace(/[^\p{Lu}]/gu, "").length;
    if (!letras || mai / letras.length < 0.7) return txt;
    if (!NOMES_RE) NOMES_RE = ["Farmácia Popular", "Mais Médicos", "Bolsa Família", "Distrito Federal", "Brasil", "Conitec", "ComprasGov", "Centro-Oeste", "Nordeste", "Norte", "Sudeste", "Sul", ...UFS.map((u) => B.uf[u].nome)].sort((a, b) => b.length - a.length);
    let s = txt.toLowerCase().replace(/[\p{L}\p{N}]+/gu, (w) => SIGLAS_T[w] || w);
    [...extra, ...NOMES_RE].forEach((nm) => { s = s.replace(new RegExp(`(?<![\\p{L}])${escRe(nm)}(?![\\p{L}])`, "giu"), nm); });
    return s.replace(/^(\s*)(\p{Ll})/u, (m, a, c) => a + c.toUpperCase());
  }
  function titulosFrase(raiz = main) {
    const mun = (location.hash.match(/^#\/municipio\/(\d+)/) || [])[1]; const m = mun && MUN.find((x) => x.ibge === mun); const extra = m ? [m.nome] : [];
    raiz.querySelectorAll(".kind > span:first-child:not([data-fc]), .tbl-titulo:not([data-fc])").forEach((el) => {
      if (el.closest(".doc")) return; el.dataset.fc = "1";
      const nos = []; const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); while (w.nextNode()) nos.push(w.currentNode);
      const tudo = nos.map((x) => x.nodeValue).join(""); const novo = fraseCaso(tudo, extra); if (novo === tudo) return;
      let i = 0; nos.forEach((x) => { const t = novo.slice(i, i + x.nodeValue.length); i += x.nodeValue.length; x.nodeValue = t; });
    });
  }
  const PLURAL_T = {"mês": "meses", "país": "países", UF: "UFs", RA: "RAs"};
  function entidadeTab(t) {
    const th = t.tHead && t.tHead.rows[0] && t.tHead.rows[0].cells[0]; const w = (th ? th.textContent : "").replace(/\s+/g, " ").trim().split(/[\s(/]/)[0] || "";
    if (!/^\p{L}{2,}$/u.test(w)) return {s: "", p: "itens"};
    const s = SIGLAS_T[w.toLowerCase()] || w.toLowerCase();
    const p = PLURAL_T[s] || (/^[A-Z]+$/.test(s) ? `${s}s` : /s$/.test(s) ? s : /ão$/.test(s) ? `${s.slice(0, -2)}ões` : /[rz]$/.test(s) ? `${s}es` : /m$/.test(s) ? `${s.slice(0, -1)}ns` : /l$/.test(s) ? `${s.slice(0, -1)}is` : `${s}s`);
    return {s, p};
  }
  const txtCel = (c) => (c ? c.textContent.replace(/\s+/g, " ").trim() : "");
  // total da tabela fica no rodapé, fora da ordenação e da paginação
  function arrumaTotal(t) {
    const corpo = t.tBodies[0]; if (!corpo || corpo.rows.length < 3) return;
    const eh = (tr) => tr && tr.cells[0] && /^total\b/i.test(txtCel(tr.cells[0]));
    const cand = [corpo.rows[0], corpo.rows[corpo.rows.length - 1]].filter((tr, k, a) => eh(tr) && a.indexOf(tr) === k); if (!cand.length) return;
    const tf = t.tFoot || t.createTFoot(); tf.innerHTML = ""; cand.forEach((tr) => tf.appendChild(tr));
  }
  // colunas que aceitam barra: números não negativos, sem sinal, mesma unidade e mesmo número de casas decimais
  function colunasBarras(t) {
    const cab = t.tHead && t.tHead.rows[0]; const corpo = t.tBodies[0]; if (!cab || !corpo || corpo.rows.length < 3) return [];
    if (/^(medida|indicador|contagem|item|campo|m[eé]trica|per[ií]odo|nº)/i.test(txtCel(cab.cells[0]))) return [];
    const res = [];
    [...cab.cells].forEach((th, i) => {
      if (!i || !th.classList.contains("n") || /varia|diferen|posi[cç]|ordem|c[oó]digo|da meta/i.test(txtCel(th))) return;
      let ok = true, pc = null, rs = null, dec = null; const vals = [];
      [...corpo.rows].forEach((tr) => {
        const c = tr.cells[i]; const x = txtCel(c); if (!ok || !x || /^(sem dado|n\/d|[—–-])$/i.test(x)) return;
        if (c.querySelector("input, select, button, .meta-barra, svg:not(.ico)") || /^[+−-]/.test(x)) { ok = false; return; }
        const v = numeroCelula(x); if (v == null || v < 0) { ok = false; return; }
        const p = x.includes("%"), r = x.includes("R$"), d = ((x.match(/,(\d+)/) || [])[1] || "").length;
        if (pc === null) { pc = p; rs = r; dec = d; } else if (pc !== p || rs !== r || dec !== d) ok = false;
        vals.push(v);
      });
      if (ok && vals.length >= 3 && Math.max(...vals) > 0 && !vals.every((v) => Number.isInteger(v) && v >= 1990 && v <= 2100)) res.push(i);
    });
    return res.length <= 4 ? res : [];
  }
  const modoTab = () => { try { return localStorage.getItem("tab-modo") === "barras" ? "barras" : "tabela"; } catch (e) { return "tabela"; } };
  function aplicaModo(t, modo) {
    const cols = (t.dataset.colsB || "").split(",").filter(Boolean).map(Number); const wrap = t.closest(".tabela-wrap"); if (!cols.length || !wrap) return;
    wrap.dataset.modo = modo; const pilha = t.tHead.rows[0].cells.length >= 4; wrap.dataset.barra = pilha ? "pilha" : "lado"; const fe = wrap.previousElementSibling;
    if (fe && fe.classList.contains("tb-ferr")) fe.querySelectorAll(".tb-modo button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.modo === modo)));
    if (modo !== "barras") return;
    cols.forEach((i, k) => {
      const th = t.tHead.rows[0].cells[i]; if (th) th.classList.add(`tb-c${k}`);
      const cel = [...t.tBodies[0].rows].map((tr) => tr.cells[i]).filter(Boolean);
      const mx = Math.max(...cel.map((c) => numeroCelula(txtCel(c)) || 0)) || 1;
      cel.forEach((c) => {
        const v = numeroCelula(txtCel(c)); let tk = c.querySelector(":scope > .tb-trk");
        if (v == null) { if (tk) tk.remove(); return; }
        if (!tk) { c.insertAdjacentHTML(pilha ? "beforeend" : "afterbegin", '<span class="tb-trk" aria-hidden="true"><i></i></span>'); tk = pilha ? c.lastElementChild : c.firstElementChild; }
        c.classList.add(`tb-c${k}`); tk.firstElementChild.style.width = `${Math.max(0, v) / mx * 100}%`;
      });
    });
  }
  function buscaTab(t) {
    const fe = t.closest(".tabela-wrap").previousElementSibling; const inp = fe && fe.querySelector(".tb-q"); if (!inp) return;
    const q = norm(inp.value.trim()); let vis = 0;
    [...t.tBodies[0].rows].forEach((tr) => { const ok = !q || norm(tr.textContent).includes(q); if (ok) { tr.removeAttribute("data-busca"); if (!tr.hidden) vis++; } else tr.dataset.busca = "fora"; });
    if (t.tFoot) t.tFoot.hidden = !!q;
    const wrap = t.closest(".tabela-wrap"); let vz = wrap.parentElement.querySelector(`.tb-vazio[data-de="${t.dataset.kit}"]`);
    if (q && !vis) {
      if (!vz) { wrap.insertAdjacentHTML("afterend", `<p class="tb-vazio" role="status" data-de="${t.dataset.kit}"></p>`); vz = wrap.nextElementSibling; }
      vz.innerHTML = `Nenhum resultado para “${esc(inp.value.trim())}”. <button type="button" class="tb-limpa">Limpar busca</button>`;
    } else if (vz) vz.remove();
    t.dataset.pg = "1"; pgAplica(t);
  }
  let TB_N = 0;
  function kitTabela(t) {
    if (t.dataset.kit || t.closest(".doc, .sr-only, .adm-caixa, details, .tab-cat, .sem-kit")) return;
    const corpo = t.tBodies[0]; const wrap = t.closest(".tabela-wrap"); if (!corpo || !wrap) return;
    t.dataset.kit = String(++TB_N); arrumaTotal(t);
    // nome do lugar na primeira coluna com o marcador de mapa
    [...corpo.rows].forEach((tr) => { const a = tr.cells[0] && tr.cells[0].querySelector(':scope > a[href^="#/uf/"], :scope > a[href^="#/municipio/"]'); if (a && !a.querySelector("svg")) { a.classList.add("tb-lugar"); a.insertAdjacentHTML("afterbegin", TB_ICO.pino); } });
    const card = wrap.closest(".card, .seg-box") || wrap.parentElement;
    const busca = corpo.rows.length > PG_MIN && !(wrap.closest(".li-box") || card).querySelector('input[type="search"]:not(.tb-q), input[type="text"]:not(.tb-q)');
    const cols = colunasBarras(t); if (cols.length) t.dataset.colsB = cols.join(",");
    if (!busca && !cols.length) return;
    const ent = entidadeTab(t); const rot = ent.s ? `Buscar ${ent.s}` : "Buscar na tabela";
    wrap.insertAdjacentHTML("beforebegin", `<div class="tb-ferr nao-imprime">${busca ? `<label class="tb-busca">${TB_ICO.busca}<input type="search" class="tb-q" placeholder="${esc(rot)}" aria-label="${esc(rot)}" autocomplete="off"></label>` : ""}${cols.length ? `<div class="tb-modo" role="group" aria-label="Exibição da tabela"><button type="button" data-modo="tabela" aria-pressed="false">${TB_ICO.tabela}Tabela</button><button type="button" data-modo="barras" aria-pressed="false">${TB_ICO.barras}Com barras</button></div>` : ""}</div>`);
    if (cols.length) aplicaModo(t, modoTab());
    // linhas refeitas por outro filtro: refaz total, busca e barras
    new MutationObserver(() => { arrumaTotal(t); if (t.dataset.colsB) aplicaModo(t, wrap.dataset.modo || "tabela"); if (busca) buscaTab(t); }).observe(corpo, {childList: true});
  }
  document.addEventListener("input", (ev) => { if (!ev.target.classList || !ev.target.classList.contains("tb-q")) return; const t = ev.target.closest(".tb-ferr").nextElementSibling.querySelector("table"); if (t) buscaTab(t); });
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest && ev.target.closest(".tb-modo button, .tb-limpa"); if (!b) return;
    if (b.classList.contains("tb-limpa")) { const t = document.querySelector(`table[data-kit="${b.parentElement.dataset.de}"]`); const inp = t && t.closest(".tabela-wrap").previousElementSibling.querySelector(".tb-q"); if (inp) { inp.value = ""; buscaTab(t); inp.focus(); } return; }
    const fe = b.closest(".tb-ferr"); if (!fe) return;
    const t = fe.nextElementSibling.querySelector("table"); if (!t) return;
    try { localStorage.setItem("tab-modo", b.dataset.modo); } catch (e) { /* preferência só nesta visita */ }
    aplicaModo(t, b.dataset.modo);
  });
  function ajustaTabelas(raiz) {
    raiz.querySelectorAll("table.tbl:not([data-ds])").forEach((t, i) => {
      t.dataset.ds = "1";
      const wrap = t.closest(".tabela-wrap") || t;
      const ant = wrap.previousElementSibling;
      const kind = ant && ant.classList.contains("kind") ? ant : null;
      const titulo = tituloDaTabela(t, kind);
      if (titulo && !t.caption) t.createCaption().outerHTML = `<caption class="sr-only">${esc(titulo)}</caption>`;
      cabecalhoOrdenavel(t);
      if (kind && titulo && !t.closest("details")) barraDeTitulo(t, kind, titulo, i);
      kitTabela(t);
    });
  }
  // Paginação das tabelas longas no padrão do DS gov.br (rodapé com Exibir, "1 a 10 de N itens", página e setas),
  // no lugar da rolagem dentro do cartão. Linha fora da página ganha data-pg="fora" (não mexe em classes).
  const PG_MIN = 10; let PG_N = 0;
  const SETA_PG = '<svg viewBox="0 0 320 512" width="10" height="14" fill="currentColor" aria-hidden="true"><path d="M34.52 239.03L228.87 44.69c9.37-9.37 24.57-9.37 33.94 0l22.67 22.67c9.36 9.36 9.37 24.52.04 33.9L131.49 256l154.02 154.75c9.34 9.38 9.32 24.54-.04 33.9l-22.67 22.67c-9.37 9.37-24.57 9.37-33.94 0L34.52 272.97c-9.37-9.37-9.37-24.57 0-33.94z"/></svg>';
  function paginaTabelas(raiz = main) {
    if (/^#\/relatorio/.test(location.hash)) return;
    raiz.querySelectorAll(".tabela-wrap > table.tbl").forEach((t) => {
      if (t.dataset.pgOk || t.closest(".sr-only, .doc, details, .adm-caixa")) return;
      const corpo = t.tBodies[0]; if (!corpo || corpo.rows.length <= PG_MIN) return;
      t.dataset.pgOk = "1"; t.dataset.pp = t.dataset.pp || "10"; t.dataset.pg = t.dataset.pg || "1";
      const wrap = t.parentElement; wrap.style.maxHeight = "none"; wrap.style.overflowY = "visible";
      const id = ++PG_N; const nome = t.caption ? t.caption.textContent.trim() : "tabela";
      wrap.insertAdjacentHTML("afterend", `<nav class="pag-tab nao-imprime" aria-label="Paginação: ${esc(nome)}"><span class="pg-info" role="status" aria-live="polite"></span><span class="pg-setas"><button type="button" class="pg-ant" aria-label="Página anterior">${SETA_PG}</button><b class="pg-np"></b><button type="button" class="pg-prox" aria-label="Próxima página">${SETA_PG}</button></span></nav>`);
      // ordenar ou filtrar volta para a primeira página
      new MutationObserver((ms) => { if (!ms.some((m) => m.target === corpo || m.type === "attributes")) return; t.dataset.pg = "1"; pgAplica(t); }).observe(corpo, {childList: true, attributes: true, attributeFilter: ["hidden"], subtree: true});
      pgAplica(t);
    });
  }
  function pgAplica(t) {
    const nav = t.parentElement.nextElementSibling; if (!nav || !nav.classList.contains("pag-tab")) return;
    const todas = [...t.tBodies[0].rows]; const rows = todas.filter((r) => !r.hidden && r.dataset.busca !== "fora");
    const pp = t.dataset.pp === "todos" ? Math.max(rows.length, 1) : +t.dataset.pp || 10; const np = Math.max(1, Math.ceil(rows.length / pp));
    const pg = Math.min(Math.max(1, +t.dataset.pg || 1), np); t.dataset.pg = pg;
    const ini = (pg - 1) * pp, fim = Math.min(ini + pp, rows.length);
    todas.forEach((r) => r.removeAttribute("data-pg")); rows.forEach((r, i) => { if (i < ini || i >= fim) r.dataset.pg = "fora"; });
    const buscando = todas.some((r) => r.dataset.busca === "fora");
    nav.hidden = rows.length <= PG_MIN && !buscando || !rows.length;
    const ent = entidadeTab(t);
    nav.querySelector(".pg-info").textContent = rows.length ? `${n(ini + 1)}–${n(fim)} de ${n(rows.length)} ${rows.length === 1 ? (ent.s || "item") : ent.p}` : "";
    nav.querySelector(".pg-setas").hidden = np <= 1;
    nav.querySelector(".pg-np").textContent = `${n(pg)} de ${n(np)}`; nav.querySelector(".pg-ant").disabled = pg <= 1; nav.querySelector(".pg-prox").disabled = pg >= np;
  }
  // mostra a página onde está uma linha (ex.: RA escolhida no mapa)
  function pgMostraLinha(tr) {
    const t = tr && tr.closest("table"); if (!t || !t.dataset.pgOk || tr.hidden) return;
    const rows = [...t.tBodies[0].rows].filter((r) => !r.hidden); const pp = t.dataset.pp === "todos" ? rows.length : +t.dataset.pp;
    t.dataset.pg = Math.floor(rows.indexOf(tr) / pp) + 1; pgAplica(t);
  }
  document.addEventListener("change", (ev) => {
    const nav = ev.target.closest && ev.target.closest(".pag-tab"); if (!nav) return; const t = nav.previousElementSibling && nav.previousElementSibling.querySelector("table"); if (!t) return;
    if (ev.target.classList.contains("pg-pp")) { t.dataset.pp = ev.target.value; t.dataset.pg = "1"; } else if (ev.target.classList.contains("pg-pag")) t.dataset.pg = ev.target.value;
    pgAplica(t);
  });
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest && ev.target.closest(".pg-ant, .pg-prox"); if (!b) return; const nav = b.closest(".pag-tab"); const t = nav.previousElementSibling && nav.previousElementSibling.querySelector("table"); if (!t) return;
    t.dataset.pg = (+t.dataset.pg || 1) + (b.classList.contains("pg-ant") ? -1 : 1); pgAplica(t);
    const card = nav.closest(".card"); if (card && card.getBoundingClientRect().top < 70) card.scrollIntoView({block: "start"});
  });
  function ajustaGraficos(raiz) {
    ajustaTabelas(raiz); paginaTabelas(raiz); titulosFrase(raiz);
    raiz.querySelectorAll(".gb:not(.gb-mini):not([data-eixos])").forEach((g) => {
      g.dataset.eixos = "1"; const card = g.closest(".card, .rel-bloco, .seg-box") || g.parentElement;
      let kind = null; for (const k of card.querySelectorAll(".kind")) {
        if (k.compareDocumentPosition(g) & Node.DOCUMENT_POSITION_FOLLOWING) kind = k;
      }
      const rot = [...g.querySelectorAll(".gb-x span")].map((e) => (e.firstChild && e.firstChild.textContent || "").trim());
      const ex = rot.length && rot.every((r) => /^\d{4}$/.test(r)) ? "Ano" : rot.length && rot.every((r) => /^[a-z]{3}(\/\d{2,4})?$/i.test(r)) ? "Mês" : rot.length && rot.every((r) => /tri|^\d{1,2}º/i.test(r)) ? "Período" : "";
      const ey = kind ? frase(kind.querySelector("span").textContent) : "";
      if (ey) g.insertAdjacentHTML("afterbegin", `<div class="gb-ey">${esc(ey)}</div>`);
      if (ex) g.insertAdjacentHTML("beforeend", `<div class="gb-ex">${ex}</div>`);
    });
    raiz.querySelectorAll(".barras-h:not([data-eixos])").forEach((g) => {
      g.dataset.eixos = "1"; const card = g.closest(".card") || g.parentElement; let kind = null; for (const k of card.querySelectorAll(".kind")) {
        if (k.compareDocumentPosition(g) & Node.DOCUMENT_POSITION_FOLLOWING) kind = k;
      }
      const rot = [...g.querySelectorAll(".bh-r")].map((e) => e.textContent.trim()); const ufs = new Set(UFS.map((u) => B.uf[u].nome)); const regs = new Set(["Norte", "Nordeste", "Centro-Oeste", "Sudeste", "Sul"]); const muns = new Set(MUN.map((m) => m.nome));
      const ex = rot.every((r) => ufs.has(r)) ? "Estado" : rot.every((r) => regs.has(r)) ? "Região" : rot.every((r) => /anos$/.test(r)) ? "Faixa etária" : rot.every((r) => muns.has(r)) ? "Município" : rot.every((r) => B.medicamentos.some((m) => m.nome === r)) ? "Medicamento" : "";
      const tk = kind ? kind.querySelector("span").textContent.split(" - ").map((x) => x.trim()) : []; const per = (x) => /^(\d{4}|jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)/i.test(x); const ey = tk.length > 1 && !per(tk[tk.length - 1]) ? frase(tk[tk.length - 1]) : "";
      if (ex || ey) g.insertAdjacentHTML("afterbegin", `<div class="bh bh-cab" aria-hidden="true"><span class="bh-r">${ex}</span><span class="bh-t"></span><b>${esc(ey)}</b></div>`);
    });
    raiz.querySelectorAll(".grafico-linha:not([data-eixos]), .gl-multi:not([data-eixos])").forEach((g) => {
      g.dataset.eixos = "1"; const card = g.closest(".card") || g.parentElement; let kind = null; for (const k of card.querySelectorAll(".kind")) {
        if (k.compareDocumentPosition(g) & Node.DOCUMENT_POSITION_FOLLOWING) kind = k;
      }
      const ey = kind ? frase(kind.querySelector("span").textContent.split(" - ").pop()) : ""; if (ey) g.insertAdjacentHTML("afterbegin", `<div class="gb-ey gb-ey-linha">${esc(ey)}${g.classList.contains("grafico-linha") ? " (milhões)" : ""}</div>`); if (g.classList.contains("grafico-linha")) g.insertAdjacentHTML("beforeend", '<div class="gb-ex">Mês</div>');
    });
    raiz.querySelectorAll(".card").forEach((card) => {
      const filhos = [...card.children];
      filhos.forEach((k, i) => {
        if (!k.classList.contains("kind")) return; const d = k.querySelector(":scope > span.d"); if (!d || !d.textContent.trim()) return;
        let alvo = null; for (let j = i + 1; j < filhos.length; j++) {
          const f = filhos[j]; if (f.classList.contains("kind")) break; if (f.matches(GRAF) || f.querySelector(GRAF) || f.id === "mapa-mun" || f.id === "mapa-df") {
            alvo = f; break;
          }
        }
        if (!alvo) return;
        const notas = []; let nx = alvo.nextElementSibling; while (nx && nx.matches("p.e") && !nx.classList.contains("fonte-graf")) {
          notas.push(nx); nx = nx.nextElementSibling;
        }
        const ancora = notas.length ? notas[notas.length - 1] : alvo;
        ancora.insertAdjacentHTML("afterend", `<p class="fonte-graf"><b>Fonte:</b> ${d.innerHTML} - <a href="#/fontes" class="lk-fontes">fontes e metodologia</a></p>`); d.remove();
      });
    });
  }
  let _ajuste = 0; new MutationObserver(() => {
    cancelAnimationFrame(_ajuste); _ajuste = requestAnimationFrame(() => ajustaGraficos(main));
  }).observe(main, {childList: true, subtree: true});
  // Menu (componente br-menu do gov.br/ds): abre pelo botão ☰ do cabeçalho; fecha no fundo escurecido, no X, no Esc ou ao escolher uma seção
  const menuBox = document.getElementById("menu-principal"), menuBtn = document.getElementById("abrir-menu");
  function abreMenu() {
    menuBox.hidden = false; menuBtn.setAttribute("aria-expanded", "true"); document.body.classList.add("menu-aberto"); const h = location.hash || "#/"; menuBox.querySelectorAll("nav a").forEach((x) => x.classList.toggle("on", x.getAttribute("href") === h || (h.startsWith(x.getAttribute("href")) && x.getAttribute("href").length > 2))); menuBox.querySelector(".menu-fechar").focus();
  }
  function fechaMenu(volta = true) {
    if (menuBox.hidden) return; menuBox.hidden = true; menuBtn.setAttribute("aria-expanded", "false"); document.body.classList.remove("menu-aberto"); if (volta) menuBtn.focus();
  }
  menuBtn.addEventListener("click", abreMenu);
  menuBox.addEventListener("click", (ev) => {
    if (ev.target.closest("[data-fechar-menu]")) fechaMenu(); else if (ev.target.closest("nav a")) fechaMenu(false);
  });
  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") fechaMenu();
    // com o menu aberto, o Tab circula só dentro dele
    if (ev.key === "Tab" && !menuBox.hidden) {
      const f = [...menuBox.querySelectorAll("button, a[href]")].filter((x) => !x.hidden && x.offsetParent !== null); if (!f.length) return;
      const pri = f[0], ult = f[f.length - 1];
      if (ev.shiftKey && (document.activeElement === pri || !menuBox.contains(document.activeElement))) { ev.preventDefault(); ult.focus(); } else if (!ev.shiftKey && (document.activeElement === ult || !menuBox.contains(document.activeElement))) { ev.preventDefault(); pri.focus(); }
    }
  });
  // ações sem JavaScript embutido no HTML (guia de HTML do gov.br/ds: scripts em arquivos próprios)
  document.addEventListener("click", (ev) => {
    if (ev.target.closest("[data-acao='imprimir']")) window.print();
  });
  document.addEventListener("error", (ev) => {
    const t = ev.target; if (t && t.tagName === "IMG" && t.matches(".logo-sus, .doc-marca img")) t.remove();
  }, true);
  function cesta() {
    try {
      return JSON.parse(localStorage.getItem("busca-sctie-relatorio") || "[]");
    } catch (e) {
      return [];
    }
  }
  function salvarCesta(c) {
    try {
      localStorage.setItem("busca-sctie-relatorio", JSON.stringify(c));
    } catch (e) { /* armazenamento do navegador indisponível: o relatório segue sem salvar */ } atualizarContador();
  }
  function atualizarContador() {
    const c = cesta().length; const el = document.getElementById("contador-relatorio"); el.textContent = c; el.hidden = !c;
  }
  // cartões dos painéis (DAF, DECIT, Aquisições, Análise preditiva, Brasil, início): o relatório guarda uma cópia do cartão como está na tela
  const PAG_CARTAO = /^#\/($|\?|dep\/|compra\/|analise-preditiva|previsoes|uf\/BR\b)/;
  const tituloCartao = (card) => { const s2 = card.querySelector(":scope > .kind > span:first-child, :scope > .tbl-barra > .tbl-titulo"); return s2 ? s2.textContent.trim() : ""; };
  // ícone de relatório no canto do cartão: folha com "+" para adicionar, folha com visto quando já está no relatório
  const ICO_REL_ADD = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M12 11v6M9 14h6"/></svg>';
  const ICO_REL_OK = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M9 15l2 2 4-4"/></svg>';
  function estadoIcoRel(b, dentro) {
    const t = b.dataset.rot; b.innerHTML = dentro ? ICO_REL_OK : ICO_REL_ADD; b.setAttribute("aria-pressed", dentro ? "true" : "false"); b.classList.toggle("no-rel", dentro);
    b.dataset.dica = dentro ? "Remover do relatório" : "Adicionar ao relatório"; b.removeAttribute("title"); b.setAttribute("aria-label", dentro ? `Remover “${t}” do relatório` : `Adicionar “${t}” ao relatório`);
  }
  // filtros e escolhas ativos no cartão, em texto, para o relatório dizer o que estava selecionado
  function filtrosDe(card) {
    const l = []; const rot = (el) => { const lb = el.closest("label"); const t = lb ? [...lb.childNodes].filter((x) => x.nodeType === 3).map((x) => x.textContent).join(" ").trim() : el.getAttribute("aria-label") || ""; return t.replace(/:$/, ""); };
    card.querySelectorAll("select").forEach((sl) => { if (sl.selectedIndex > 0 && sl.selectedOptions[0]) l.push(`${rot(sl)}: ${sl.selectedOptions[0].textContent.replace(/\s*\(\d[\d.]*\)$/, "").trim()}`); });
    card.querySelectorAll('input[type="search"]').forEach((i) => { if (i.value.trim()) l.push(`busca por “${i.value.trim()}”`); });
    card.querySelectorAll('input[type="checkbox"]:checked').forEach((i) => l.push(rot(i)));
    card.querySelectorAll(".seg").forEach((sg) => { const on = sg.querySelector("button.on"); if (on && on !== sg.querySelector("button")) l.push(on.textContent.replace(/\s*\(\d[\d.]*\)$/, "").trim()); });
    return l.filter(Boolean);
  }
  function guardaCartao(k, card) {
    if (!card) return false; const filt = filtrosDe(card); const cp = card.cloneNode(true);
    cp.querySelectorAll(".card-rel, .rel-ico, .kind-acoes, .tbl-acoes, .seg, .vz-filtros, .mm-filtros, .sim-meta, .mapa-dica, path.halo, path.destaque-halo, button, select, input, #prio-conta").forEach((x) => x.remove());
    cp.querySelectorAll(".tocado").forEach((x) => x.classList.remove("tocado")); cp.querySelectorAll(".tabela-wrap[style]").forEach((x) => x.removeAttribute("style"));
    cp.querySelectorAll(".pag-tab").forEach((x) => x.remove()); cp.querySelectorAll("[data-pg]").forEach((x) => x.removeAttribute("data-pg"));
    cp.querySelectorAll("table.tbl").forEach((t) => {
      const c = t.tBodies[0]; if (!c) return; [...c.rows].filter((r) => r.hidden).forEach((r) => r.remove());
      if (c.rows.length > 100) { const tot = c.rows.length; [...c.rows].slice(100).forEach((r) => r.remove()); t.closest(".tabela-wrap").insertAdjacentHTML("afterend", `<p class="e">O relatório traz as 100 primeiras linhas de ${n(tot)}, na ordem em que estavam na tela. A lista completa sai no CSV do painel.</p>`); }
    });
    const kd = cp.querySelector(":scope > .kind, :scope > .tbl-barra"); if (kd) kd.remove();
    const h1 = main.querySelector("h1"); const d = new Date(); const dd = (x) => String(x).padStart(2, "0");
    try {
      localStorage.setItem(`busca-sctie-rel:${k}`, JSON.stringify({pag: h1 ? h1.textContent.trim() : "Painel SCTIE", tit: tituloCartao(card), html: cp.innerHTML, em: `${dd(d.getDate())}/${dd(d.getMonth() + 1)}/${d.getFullYear()}`, rota: location.hash, filt, base: B.gerado_em}));
      return true;
    } catch (e) { alert("Não foi possível guardar este cartão no relatório: o armazenamento do navegador está cheio ou bloqueado."); return false; }
  }
  function decoraRel() {
    if (!PAG_CARTAO.test(location.hash || "#/")) return; const rota2 = (location.hash || "#/").split("?")[0].replace(/\|/g, "/"); const noCesta = new Set(cesta().map((x) => x.k));
    main.querySelectorAll(".card").forEach((card) => {
      if (card.dataset.relok || card.querySelector("[data-rel]") || card.closest(".doc, .nao-imprime")) return; const tit = tituloCartao(card); if (!tit) return;
      const cab = card.querySelector(":scope > .kind, :scope > .tbl-barra"); if (!cab) return;
      // os vazios assistenciais têm bloco próprio no relatório (tabela inteira, sem filtros)
      card.dataset.relok = "1"; const k = card.querySelector(".mapa-vazios") ? "vz|prioritarios" : `card|${rota2}#${tit.replace(/\|/g, "/")}`;
      const b = document.createElement("button"); b.type = "button"; b.className = "tbl-acao rel-ico nao-imprime"; b.dataset.rel = k; b.dataset.rot = tit.charAt(0) + tit.slice(1).toLowerCase();
      estadoIcoRel(b, noCesta.has(k));
      if (cab.classList.contains("tbl-barra")) { let ac = cab.querySelector(".tbl-acoes"); if (!ac) { ac = document.createElement("span"); ac.className = "tbl-acoes nao-imprime"; cab.appendChild(ac); } ac.appendChild(b); }
      else { let ac = cab.querySelector(":scope > .kind-acoes"); if (!ac) { ac = document.createElement("span"); ac.className = "kind-acoes nao-imprime"; cab.appendChild(ac); } ac.appendChild(b); }
      if (noCesta.has(k) && k.startsWith("card|")) guardaCartao(k, card); // atualiza a cópia com os dados de agora
    });
  }

  document.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-rel]"); if (!b) return;
    const k = b.dataset.rel; let c = cesta();
    if (c.some((x) => x.k === k)) {
      c = c.filter((x) => x.k !== k); if (b.classList.contains("rel-ico")) estadoIcoRel(b, false); else b.textContent = "Adicionar ao relatório";
      if (k.startsWith("card|")) try { localStorage.removeItem(`busca-sctie-rel:${k}`); } catch (e) { /* sem armazenamento */ }
    } else {
      if (k.startsWith("card|") && !guardaCartao(k, b.closest(".card"))) return;
      c.push({k, rot: b.dataset.rot}); if (b.classList.contains("rel-ico")) estadoIcoRel(b, true); else b.textContent = "Remover do relatório";
    }
    salvarCesta(c);
  });

  // ---------- etiqueta do mapa (funciona com toque e com mouse) ----------
  // selecionado: vai para a frente dos vizinhos, com borda escura sobre um contorno branco (aparece em qualquer cor)
  const limpaSel = (fig) => {
    fig.querySelectorAll("path.tocado").forEach((x) => x.classList.remove("tocado")); fig.querySelectorAll("path.halo").forEach((x) => x.remove());
  };
  const marcaSel = (fig, p) => {
    if (p.classList.contains("tocado")) return; limpaSel(fig);
    const h = p.cloneNode(false); h.setAttribute("class", "halo"); h.setAttribute("aria-hidden", "true"); p.parentNode.append(h, p); p.classList.add("tocado");
  };
  function dica(ev, fixar) {
    const p = ev.target.closest && ev.target.closest(".mapa path:not(.mapa-fundo)"); if (!p) return;
    const fig = p.closest(".mapa"), d = fig.querySelector(".mapa-dica"), r = fig.getBoundingClientRect();
    if (fig.dataset.fixo && !fixar) return; // etiqueta fixada: passar o mouse não troca
    marcaSel(fig, p);
    const link = p.dataset.lk === "-" ? "" : `<a class="lk" href="${p.dataset.href || `#/uf/${p.dataset.uf}`}">${p.dataset.lk || "Abrir estado"}</a>`;
    d.innerHTML = `${fixar ? '<button class="dica-x" type="button" aria-label="Fechar">×</button>' : ""}<b>${p.dataset.t}</b><span>${p.dataset.v}</span>${link}${!fixar && ev.pointerType === "mouse" ? '<small class="dica-h">clique para fixar</small>' : ""}`;
    d.hidden = false; d.classList.toggle("fixa", !!fixar); if (fixar) fig.dataset.fixo = "1";
    const x = Math.min(Math.max(ev.clientX - r.left, 90), r.width - 90), y = ev.clientY - r.top;
    d.style.left = `${x}px`; d.style.top = `${Math.max(y - 12, 40)}px`;
  }
  function soltaDicas(exceto) {
    document.querySelectorAll(".mapa").forEach((f) => {
      if (f === exceto) return; delete f.dataset.fixo; const d = f.querySelector(".mapa-dica"); if (d) d.hidden = true; limpaSel(f);
    });
  }
  document.addEventListener("click", (ev) => {
    if (ev.target.closest(".dica-x")) {
      soltaDicas(); return;
    }
    const p = ev.target.closest(".mapa path:not(.mapa-fundo)");
    if (p) {
      ev.preventDefault(); const fig = p.closest(".mapa"); soltaDicas(fig); delete fig.dataset.fixo; dica(ev, true); return;
    }
    if (!ev.target.closest(".mapa-dica")) soltaDicas();
  });
  document.addEventListener("pointermove", (ev) => {
    if (ev.pointerType === "mouse") dica(ev, false);
  });
  document.addEventListener("pointerout", (ev) => {
    if (ev.pointerType !== "mouse" || !(ev.target.closest && ev.target.closest(".mapa path"))) return; const fig = ev.target.closest(".mapa"); if (fig.dataset.fixo) return;
    if (!(ev.relatedTarget && ev.relatedTarget.closest && ev.relatedTarget.closest(".mapa path, .mapa-dica"))) {
      fig.querySelector(".mapa-dica").hidden = true; limpaSel(fig);
    }
  });

  // ---------- índice de busca ----------
  const INDICE = [];
  INDICE.push({tipo: "Lugar", t: "Brasil", sub: "BR - país, 27 UFs", href: "#/uf/BR", k: norm("Brasil BR país pais nacional")});
  UFS.forEach((u) => INDICE.push({tipo: "Lugar", t: B.uf[u].nome, sub: `${u} - ${B.uf[u].regiao}`, href: `#/uf/${u}`, k: norm(`${B.uf[u].nome} ${u} ${B.uf[u].regiao}`)}));
  B.indicadores.forEach((i) => INDICE.push({tipo: "Indicador", t: i.nome, sub: `${i.id} - ${i.dep}`, href: `#/indicador/${i.id}`, k: norm(`${i.nome} ${i.id} ${i.dep} ${i.dep === "DAF" ? "assistencia farmaceutica" : ""}`), sit: i.situacao, i}));
  B.medicamentos.forEach((m) => INDICE.push({tipo: "Medicamento", t: m.nome, sub: `CEAF - ${m.grupo}`, href: `#/medicamento/${m.codigo}`, k: norm(`${m.nome} ceaf medicamento ${m.grupo}`), m}));
  Object.keys(B.boletim.condicoes).forEach((c) => INDICE.push({tipo: "Programa", t: `Farmácia Popular - ${c}`, sub: "Pessoas atendidas por condição de saúde", href: `#/condicao/${encodeURIComponent(c)}`, k: norm(`farmacia popular pfpb ${c}`)}));
  Object.keys(B.cesaf).forEach((c) => INDICE.push({tipo: "Programa", t: `CESAF - ${c[0] + c.slice(1).toLowerCase()}`, sub: "Tratamentos equivalentes enviados jul–set/2026", href: `#/cesaf/${encodeURIComponent(c)}`, k: norm(`cesaf estrategico ${c}`)}));
  const slug = (t) => norm(t).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const idsPcdt = new Map(); const PCDT = (B.pcdts || []).map((x) => {
    const base = slug(x.nome); const ordem = (idsPcdt.get(base) || 0) + 1; idsPcdt.set(base, ordem); return {...x, t: titulo(x.nome), id: ordem === 1 ? base : `${base}-${ordem}`};
  });
  PCDT.forEach((x) => INDICE.push({tipo: "PCDT", t: x.t, sub: `Protocolo clínico - ${x.br["2025"] ? `${n(x.br["2025"][0])} usuários do CEAF em 2025` : "sem usuários em 2025"}`, href: `#/pcdt/${x.id}`, k: norm(`${x.nome} pcdt protocolo ceaf`), pc: x}));
  const km = (a, b) => {
    const R = 6371, r = Math.PI / 180, dl = (b.lat - a.lat) * r, dn = (b.lon - a.lon) * r; const h = Math.sin(dl / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h));
  };
  MUN.forEach((m) => INDICE.push({tipo: "Município", t: `${m.nome} (${m.uf})`, sub: m.farm ? `${n(m.farm)} farmácia${m.farm > 1 ? "s" : ""} participante${m.farm > 1 ? "s" : ""} do Farmácia Popular` : "Sem farmácia participante na lista", href: `#/municipio/${m.ibge}`, k: norm(`${m.nome} ${m.uf}`), mun: m}));
  Object.keys(B.df_ras).forEach((ra) => INDICE.push({tipo: "Município", t: `${ra} (DF)`, sub: `Região Administrativa - ${B.df_ras[ra]} farmácias em funcionamento (cadastro)`, href: "#/uf/DF", k: norm(`${ra} df distrito federal regiao administrativa`)}));

  // nomes repetidos na busca ganham um detalhe que separa um do outro
  const REPET = {}; INDICE.forEach((r) => { const c = `${r.tipo}|${norm(r.t)}`; REPET[c] = (REPET[c] || 0) + 1; });
  INDICE.forEach((r) => { if (REPET[`${r.tipo}|${norm(r.t)}`] > 1) r.sub += r.m ? ` - código ${r.m.codigo}, CATMAT ${r.m.catmat}` : r.pc ? ` - ${r.pc.id}` : r.href ? ` - ${r.href.replace("#/", "")}` : ""; });

  function buscar(q) {
    const termos = norm(q).split(/\s+/).filter(Boolean); if (!termos.length) return [];
    return INDICE.map((it) => {
      if (!termos.every((t) => it.k.includes(t))) return null;
      let s = 0; termos.forEach((t) => {
        if (norm(it.t).startsWith(t)) s += 3; if (norm(it.t).includes(t)) s += 2;
      });
      if (it.tipo === "Lugar") s += 4; if (it.mun && norm(it.mun.nome) === norm(q)) s += 6; if (it.sit === "com_dados") s += 1; if (it.m) s += Math.min(2, (it.m.serie["2025"] || 0) / 1e5); if (it.pc) s += 1 + Math.min(2, ((it.pc.br["2025"] || [0])[0]) / 1e5);
      return {...it, s};
    }).filter(Boolean).sort((a, b) => b.s - a.s);
  }

  // ---------- páginas ----------
  const TIPOS = ["Tudo", "Lugar", "Indicador", "PCDT", "Medicamento", "Programa", "Município"];
  const TIPO_PL = {Lugar: ["lugar", "lugares"], Indicador: ["indicador", "indicadores"], PCDT: ["PCDT", "PCDTs"], Medicamento: ["medicamento", "medicamentos"], Programa: ["programa", "programas"], "Município": ["município", "municípios"]};
  function filtros(ativo, q) {
    document.getElementById("filtros").innerHTML = q ? `<div class="filter-pills">${TIPOS.map((t) => `<a class="pill ${t === ativo ? "on" : ""}" href="#/busca?q=${encodeURIComponent(q)}&tipo=${t}">${t}</a>`).join("")}</div>` : "";
  }

  // ---------- visão estratégica (início) ----------
  const DGNOME = Object.fromEntries(B.indicadores.filter((i) => (i.dado || "").startsWith("dgits:")).map((i) => [i.dado.slice(6), i]));
  const DECNOME = {"4.01": "Percentual de pesquisas prioritárias fomentadas", "4.02": "Número de sequências genômicas completas geradas", "4.03": "Número de estudos secundários ofertados para apoiar a tomada de decisão no SUS"};
  const DECPER = {"4.01": "mensal", "4.02": "bimestral", "4.03": "mensal"};
  // achado da página inicial: área, conclusão curta (link para o detalhe), comparação em barras, nota, fonte e período
  const achado = (o) => {
    const mx = o.meta ? Math.max(110, ...o.barras.map((x) => x.v)) : Math.max(...o.barras.map((x) => x.v), 0) || 1;
    const bar = (x) => `<div class="ab${x.cls ? ` ab-${x.cls}` : ""}"><span class="ab-r"${x.dica ? ` title="${esc(x.dica)}"` : ""}>${esc(x.r)}${x.dica ? `<span class="sr-only">: ${esc(x.dica)}</span>` : ""}</span><span class="ab-trilho" aria-hidden="true"><i style="width:${Math.max(0, x.v) / mx * 100}%"></i>${o.meta ? `<b class="ab-100" style="left:${100 / mx * 100}%"></b>` : ""}</span><b class="ab-v">${x.t}</b></div>`;
    return `<article class="kpi kpi-h achado"><div class="kh-top">${o.ic}<span class="kh-prog">${esc(o.k)}</span><button type="button" class="kh-info" aria-label="Sobre este achado: ${esc(o.info)}" data-dica="${esc(o.info)}">${ICO_INFO}</button></div>
      <a class="kh-t ach-t" href="${o.href}">${o.h}</a><div class="ach-barras">${o.barras.map(bar).join("")}</div>${o.tag ? `<div class="kh-extra">${o.tag}</div>` : ""}${o.nota ? `<p class="ach-nota">${o.nota}</p>` : ""}
      <p class="card-meta ach-meta" title="Atualizado em ${esc(dataAtual(o.f))}"><span><b>Fonte:</b> ${o.fTxt || fonteTxt(o.f)}</span><span class="ach-per">${esc(o.ref)}</span></p></article>`;
  };
  const cardsDep = (itens) => `<section class="dep-cards">${itens.map((c) => `<a class="dep-card" href="${c.href}"><div class="dep-k">${esc(c.k)}</div><h3>${c.h}</h3><p>${c.t}</p>${"f" in c ? rodape(c.f, c.ref) : ""}<span class="dep-mais lk">Ver ${esc(c.k === c.k.toUpperCase() ? c.k : c.k.toLowerCase())}</span></a>`).join("")}</section>`;
  const hl = (t) => `<em>${t}</em>`;
  const PCDT_CURTO = {"DISLIPIDEMIA PARA PREVENÇÃO DE EVENTOS CARDIOVASCULARES E PANCREATITE": "dislipidemia", "DIABETES MELITO TIPO 2": "diabetes tipo 2", ASMA: "asma", ESQUIZOFRENIA: "esquizofrenia", "DOENÇA PULMONAR OBSTRUTIVA CRÔNICA": "DPOC"};
  const pcdtCurto = (x) => PCDT_CURTO[x.nome] || x.t.toLowerCase();
  const listaPt = (l) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} e ${l[l.length - 1]}` : l.join(""));
  const top5Pcdt = (o, v, t) => ({q: "5 protocolos do CEAF com mais usuários em 2025", a: `<b>${esc(listaPt(o.slice(0, 5).map(pcdtCurto)))}</b>.`, e: `${o.slice(0, 5).map((x) => `${esc(pcdtCurto(x))}: ${n(v(x, "2025"))}`).join(" - ")}. Juntos, somam ${n(o.slice(0, 5).reduce((s2, x) => s2 + v(x, "2025"), 0) / t * 100, 0)}% das contagens de usuários por protocolo em 2025.`, w: "Uma pessoa pode aparecer em mais de um protocolo; por isso a soma das contagens é maior que o número de pessoas atendidas."});
  document.addEventListener("change", (ev) => { if (ev.target.id !== "mm-mes") return; const bx = document.getElementById("mm-box"); if (bx) bx.innerHTML = mesmoMes(B.pfpb_mensal, ev.target.value); });
  const simMeta = (r, p, pm, mr) => { const fim = r + pm * mr; return `fecha 2026 com <b>${n(fim)}</b>, ${n(fim / p * 100, 0)}% da meta de ${n(p)}${fim >= p ? ": meta cumprida" : `: faltariam ${n(p - fim)}`}.`; };
  document.addEventListener("input", (ev) => { if (!ev.target.classList || !ev.target.classList.contains("sim-in")) return; const d = ev.target.closest(".sim-meta").dataset; ev.target.closest(".sim-meta").querySelector(".sim-res").innerHTML = simMeta(+d.r, +d.p, Math.max(0, +ev.target.value || 0), +d.mr); });
  function blocoDecit() {
    // ordem: primeiro a meta mais longe de ser cumprida
    const ordem = Object.keys(DECNOME).sort((a, b) => B.decit[a]["2026"].realizado / B.decit[a]["2026"].previsto - B.decit[b]["2026"].realizado / B.decit[b]["2026"].previsto);
    const TETO = 120; // a barra vai até 120% da meta; o traço marca 100%
    const ls = ordem.map((k) => {
      const m = B.decit[k]["2026"]; const pc = m.realizado / m.previsto * 100; const perc = k === "4.01"; const dif = m.realizado - m.previsto;
      return `<tr><td><b>${k}</b> - ${esc(DECNOME[k])}</td><td>${cap(DECPER[k])}</td><td class="n">${perc ? `${n(m.previsto, 0)}%` : n(m.previsto)}</td><td class="n">${perc ? `${n(m.realizado, 2)}%` : n(m.realizado)}</td>
        <td class="barra-meta"><span class="bm-trk" role="img" aria-label="${n(pc, 0)}% da meta"><i style="width:${Math.min(pc, TETO) / TETO * 100}%" class="${pc >= 100 ? "ok" : ""}"></i><b class="bm-100" style="left:${100 / TETO * 100}%"></b></span><span class="bm-pc">${n(pc, 0)}%</span></td>
        <td class="n ${dif >= 0 ? "pos" : "neg"}">${dif >= 0 ? `+${perc ? `${n(dif, 2)} p.p.` : n(dif)}` : `Faltam ${perc ? `${n(-dif, 2)} p.p.` : n(-dif)}`}</td></tr>`;
    }).join("");
    return `<div class="tabela-wrap"><table class="tbl tb-metas"><thead><tr><th scope="col">Indicador (SIPLAM)</th><th scope="col">Periodicidade</th><th scope="col" class="n">Meta anual</th><th scope="col" class="n">Realizado</th><th scope="col">Execução</th><th scope="col" class="n">Diferença</th></tr></thead><tbody>${ls}</tbody></table></div>
      <p class="e">Realizado acumulado ${PER_DECIT} de 2026; o ano ainda está em andamento. O traço vertical marca 100% da meta. Ordem: da meta mais distante para a mais próxima. A 4.02 é bimestral no SIPLAM: o último período informado é o acumulado ${PER_DECIT}. Na 4.01 a diferença está em pontos percentuais (p.p.).</p>`;
  }
  function blocoSimDecit() {
    const mesesR = 2; // dados acumulados até outubro: restam novembro e dezembro
    const sim = Object.keys(DECNOME).filter((k) => k !== "4.01" && B.decit[k]["2026"].realizado < B.decit[k]["2026"].previsto);
    return sim.map((k) => {
      const m = B.decit[k]["2026"]; const pm = Math.ceil((m.previsto - m.realizado) / mesesR); const un = k === "4.03" ? "Estudos" : "Sequências";
      return cardWrap(`<div class="kind"><span>SIMULAR O FECHAMENTO DA META ${k}</span></div>
        <div class="sim-meta" data-k="${k}" data-r="${m.realizado}" data-p="${m.previsto}" data-mr="${mesesR}"><label>${un} por mês em novembro e dezembro <input type="number" min="0" step="1" value="${pm}" class="sim-in" aria-label="${un} por mês na simulação da meta ${k}"></label><span class="sim-tag">${ico("info-circle", "p")}Simulação</span><span class="sim-res" aria-live="polite">${simMeta(m.realizado, m.previsto, pm, mesesR)}</span></div>
        <p class="e">Cenário local: não altera o realizado de ${n(m.realizado)} nem a meta de ${n(m.previsto)}. Para chegar à meta são necessários cerca de ${n(pm)} por mês.</p>`, "span2");
    }).join("");
  }
  function barrasH(lista, fmt = n, mxFixo) {
    const mx = mxFixo || Math.max(...lista.map((l) => l[1])) || 1;
    return `<div class="barras-h">${lista.map(([r, v, sub, href]) => `<div class="bh"><span class="bh-r">${href ? `<a href="${href}">${esc(r)}</a>` : esc(r)}</span><span class="bh-t"><i style="width:${v / mx * 100}%"></i></span><b>${fmt(v)}</b>${sub ? `<small>${sub}</small>` : ""}</div>`).join("")}</div>`;
  }
  function blocoPosConitec() {
    const C = B.conitec || {}; const it = [[7, "Em elaboração"], [8, "Em atualização"], [9, "Em análise pela Conitec"], [10, "Em tramitação"]].filter(([k]) => C[k] && !nulo(C[k].posicao));
    if (!it.length) return "";
    const ind = (k) => B.indicadores.find((i) => i.dado === `conitec:${k}`);
    return cardWrap(`<div class="kind"><span>PCDT: POSIÇÃO DOS PROCESSOS EM 29/10/2026</span><span class="d">${fonteTxt("conitec")}</span></div>
      ${tabela(["Situação do PCDT", "Documentos", "Indicador"], it.map(([k, t]) => { const i = ind(k); return [t, `<b>${n(C[k].posicao)}</b>`, i ? `<a href="#/indicador/${i.id}">${i.id}</a>${i.situacao === "parcial" ? " <small>(interpretação a confirmar)</small>" : ""}` : ""]; }), [1])}
      <p class="e">É a situação no dia da consulta, sem série histórica. Não se soma nem se compara com a produção anual ao lado.</p>`);
  }
  function blocoConitec(k = "DGITS_TEC") {
    const sr = B.dgits[k]; const ind = DGNOME[k];
    return `<div class="seg" data-seg="conitec">${Object.keys(B.dgits).map((x) => `<button type="button" class="${x === k ? "on" : ""}" data-k="${x}">${({DGITS_TEC: "Tecnologias avaliadas", DGITS_REC: "Recomendações", DGITS_CP: "Consultas públicas", DGITS_CONTRIB: "Contribuições", DGITS_PAC: "Chamadas c/ pacientes", DGITS_REL: "Relatórios"})[x] || x}</button>`).join("")}</div>
      ${barras(Object.entries(sr).sort(), {h: 140})}<p class="e">${ind ? `<a class="lk" href="#/indicador/${ind.id}">${esc(ind.nome)}</a>` : ""} - ${fonteTxt("dgits")}</p>`;
  }
  function blocoMapaFarm(modo = "total") {
    const vals = {}; UFS.forEach((u) => (vals[u] = modo === "total" ? B.uf[u].farmacias : B.uf[u].farmacias / pop(u) * 1e5));
    return `<div class="seg" data-seg="mapafarm"><button type="button" class="${modo === "total" ? "on" : ""}" data-k="total">Total</button><button type="button" class="${modo === "taxa" ? "on" : ""}" data-k="taxa">Por 100 mil hab.</button></div>
      ${mapa(vals, (v) => (modo === "total" ? `${n(v)} farmácias` : `${n(v, 1)} farmácias por 100 mil habitantes`), null, "Farmácias participantes por UF", (u) => (modo === "total" ? `${n(B.uf[u].farmacias / pop(u) * 1e5, 1)} por 100 mil habitantes - população IBGE 2026: ${n(pop(u))}` : DET.farm(u)), modo === "total" ? null : brDe("farm"))}`;
  }
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest(".seg button"); if (!b) return; const {seg} = b.parentElement.dataset; const box = b.closest(".seg-box");
    if (seg === "mapamun") {
      const el = b.closest(".mapa-mun-box"); mapaMun(el, el.dataset.uf, el.dataset.dest || null, b.dataset.k); return;
    }
    if (seg === "fxfarm") { box.innerHTML = blocoFaixasFarm((document.getElementById("fx-uf") || {}).value || "", b.dataset.k); return; }
    if (seg === "conitec") box.innerHTML = blocoConitec(b.dataset.k); if (seg === "mapafarm") box.innerHTML = blocoMapaFarm(b.dataset.k); if (seg === "mapabr") box.innerHTML = blocoMapaBR(b.dataset.k); if (seg === "mapaprev") box.innerHTML = blocoMapaPrev(b.dataset.k); if (seg === "cond") box.innerHTML = blocoCondicoes(+b.dataset.k);
  });
  // Farmácia Popular: pessoas atendidas por condição, com escolha do ano e doenças separadas de outros itens
  const ITENS_PFPB = ["Fraldas geriátricas", "Contracepção"];
  const vezesDe = (a, b) => (a / b >= 10 ? `${n(a / b, 0)} vezes o número de 2022` : `${sinal(pct(a, b), 0)} desde 2022`);
  const rotAnoCond = (a) => (String(a).includes("*") ? `${String(a).replace("*", "")} (${(B.boletim.referencia.periodo || "parcial").split("/")[0]})` : String(a));
  // duas condições lado a lado, em anos completos (2022 a 2025), com 2026 à parte
  function blocoCmpCond(a, b) {
    const C = B.boletim.condicoes, br = B.boletim, ks = Object.keys(C).sort((x, y) => x.localeCompare(y)); if (!C[a]) a = ks[0]; if (!C[b] || b === a) b = ks.find((x) => x !== a);
    const sel = (id, v, rot) => `<label>${rot}<select id="${id}">${ks.map((x) => `<option${x === v ? " selected" : ""}>${esc(x)}</option>`).join("")}</select></label>`;
    const anos = br.anos.slice(0, 4).map(String); const A = C[a], Bc = C[b]; const dA = A[3] - A[0], dB = Bc[3] - Bc[0];
    const lin = (nome, v) => [esc(nome), n(v[0]), n(v[3]), `${v[3] - v[0] >= 0 ? "+" : ""}${n(v[3] - v[0])}`, sinal(pct(v[3], v[0]), 0), n(v[4])];
    const maisPct = pct(A[3], A[0]) >= pct(Bc[3], Bc[0]) ? a : b, maisAbs = dA >= dB ? a : b;
    return `<div class="filtro-mun">${sel("cc-a", a, "Condição 1")}${sel("cc-b", b, "Condição 2")}</div>
      ${linhasMulti(anos, [{nome: a, cor: "#1351b4", vals: A.slice(0, 4)}, {nome: b, cor: "#c2850c", vals: Bc.slice(0, 4)}], {fmt: compacto})}
      ${tabela(["Condição", "2022", "2025", "Diferença em pessoas", "Variação", `${rotAnoCond(br.anos[4])}`], [lin(a, A), lin(b, Bc)], [1, 2, 3, 4, 5])}
      <p class="e">De 2022 a 2025, ${esc(maisPct)} cresceu mais em percentual. Em número de pessoas, quem mais ganhou foi ${esc(maisAbs)} (${(maisAbs === a ? dA : dB) >= 0 ? "+" : ""}${n(maisAbs === a ? dA : dB)}). A comparação usa anos completos; 2026 aparece à parte porque o ano ainda não terminou.</p>`;
  }
  document.addEventListener("change", (ev) => { if (ev.target.id !== "cc-a" && ev.target.id !== "cc-b") return; const bx = document.getElementById("cc-box"); if (bx) bx.innerHTML = blocoCmpCond(document.getElementById("cc-a").value, document.getElementById("cc-b").value); });
  function blocoCondicoes(k = 3) {
    const br = B.boletim, anos = br.anos, parcial = String(anos[k]).includes("*");
    const cs = Object.entries(br.condicoes).sort((a, b) => b[1][k] - a[1][k]);
    const mx = Math.max(...cs.map((c) => c[1][k]));
    const sub = (v) => (k === 0 ? "" : parcial ? (v[k] >= v[k - 1] ? `já passou 2025 (${n(v[k] / v[k - 1] * 100, 0)}%)` : `${n(v[k] / v[k - 1] * 100, 0)}% do total de 2025`) : vezesDe(v[k], v[0]).replace("o número de 2022", "o de 2022"));
    const lin = (lista) => lista.map(([c, v]) => [c, v[k], sub(v), `#/condicao/${encodeURIComponent(c)}`]);
    return `<div class="seg" data-seg="cond">${anos.map((a, i) => `<button type="button" class="${i === k ? "on" : ""}" data-k="${i}">${esc(rotAnoCond(a))}</button>`).join("")}</div>
      <p class="e">Pessoas atendidas em ${esc(rotAnoCond(anos[k]))}${parcial ? ", ano ainda em andamento; a comparação é com o total de 2025" : ""}.</p>
      <h3 class="cond-grupo">Condições de saúde</h3><div class="bh-largo">${barrasH(lin(cs.filter((c) => !ITENS_PFPB.includes(c[0]))), n, mx)}</div>
      <h3 class="cond-grupo">Outros itens do programa</h3><div class="bh-largo">${barrasH(lin(cs.filter((c) => ITENS_PFPB.includes(c[0]))), n, mx)}</div>`;
  }
  const FRENTES = [["Farmácia Popular", "Atendimento mensal, referência anual e rede territorial", "Anuais de 2023–2025; acumulado com corte em outubro; conciliar referência de setembro"],
    ["CEAF", "Usuários por grupo, UF, medicamento e PCDT", "Conciliar registros por UF (RJ, GO, SP) e obter empenhos 1A/1B"],
    ["CESAF", "Remessas por mês, UF e medicamento (3º tri/2026)", "Definir regras e cobertura dos indicadores oficiais por doença"],
    ["Aquisições", "Compras 2022–2026 por unidade, medicamento, fornecedor, lab. oficial e PDP", "Confirmar itens por componente (SCTIE-024 a 026) e conceito de PDP fase III com o DECIS"],
    ["DAF - Outros", "Indicadores organizados no catálogo", "Completar fontes, períodos e resultados das fichas pendentes"],
    ["DECIT", "Três metas com resultados até outubro/2026", "Completar os demais indicadores"],
    ["DECIS", "Um indicador com dados parciais (PDP nas compras); demais fichas no catálogo", "Identificar os produtos de PDP fase III e receber os primeiros resultados completos"],
    ["DGITS", "Séries da Conitec 2022–2025", "Resolver definições das posições de PCDTs e completar lacunas"]];

  // sugestões que trocam sozinhas; nomes longos ficam de fora para não aparecerem cortados
  const POOL_EXP = (() => [...UFS.map((u) => B.uf[u].nome), ...PCDT.slice(0, 30).map((x) => x.t).filter((t) => t.length <= 26), ...B.medicamentos.slice(0, 40).map((m) => titulo(m.nome.split(" ")[0].replace(/,$/, ""))), ...Object.keys(B.boletim.condicoes), "CEAF", "CESAF", "farmácias", "influenza", "malária", "Conitec", "DECIT", "aquisições", "PDP",
    ...MUN.filter((m) => m.pop > 300000).map((m) => m.nome), "Parintins", "Francisco Morato", "SCTIE-102"].filter((v, i, a) => v && a.indexOf(v) === i))();
  function trocaExperimente(animar) {
    const el = document.querySelector("#experimente .qs-lista"); if (!el) return;
    const novo = POOL_EXP.slice().sort(() => Math.random() - 0.5).slice(0, window.innerWidth < 620 ? 6 : 8);
    const pinta = () => {
      el.innerHTML = novo.map((a) => `<a href="#/busca?q=${encodeURIComponent(a)}">${esc(a)}</a>`).join(""); el.classList.remove("saindo");
    };
    if (animar && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.classList.add("saindo"); setTimeout(pinta, 280);
    } else pinta();
  }
  function pgInicio() {
    filtros(null, "");
    document.getElementById("filtros").innerHTML = `<div class="quick-searches" id="experimente"><span>Experimente:</span><span class="qs-lista"></span></div>`; trocaExperimente(); clearInterval(window.__exp); window.__exp = setInterval(() => {
      if (!document.getElementById("experimente")) return clearInterval(window.__exp); trocaExperimente(true);
    }, 6500);
    const br = B.boletim; const pm = B.pfpb_mensal; const ult = pm[pm.length - 1];
    const vf = valores("farm"); const of = Object.keys(vf).sort((a, b) => vf[b] - vf[a]);
    const reg = {}; UFS.forEach((u) => {
      const r = B.uf[u].regiao; reg[r] = reg[r] || [0, 0]; reg[r][0] += B.uf[u].farmacias; reg[r][1] += pop(u);
    });
    const rt = Object.fromEntries(Object.entries(reg).map(([r, v]) => [r, v[0] / v[1] * 1e5])); const ro = Object.keys(rt).sort((a, b) => rt[b] - rt[a]);
    const vc = valores("ceaf"); const oc = Object.keys(vc).sort((a, b) => vc[b] - vc[a]);
    const d = B.decit; const tec = B.dgits.DGITS_TEC; const tecMax = Math.max(...Object.values(tec));
    const nDep = (dep, sit) => B.indicadores.filter((i) => i.dep === dep && (!sit || i.situacao === sit)).length;
    const cg = pct(B.ceaf_brasil["2025"].total, B.ceaf_brasil["2023"].total);
    // o período já vai junto do número; o rodapé do card fica só com a fonte curta
    // cartão da página inicial: programa e (i) no topo, título, número, período, um detalhe e a fonte; o cartão todo é clicável
    const kpiH = (o) => `<div class="kpi kpi-h"><div class="kh-top">${o.ic}<span class="kh-prog">${o.prog}</span><button type="button" class="kh-info" aria-label="Sobre este número: ${esc(o.info)}" data-dica="${esc(o.info)}">${ICO_INFO}</button></div><a class="kh-t" href="${o.href}">${o.t}</a><div class="v">${o.v}</div><div class="kh-per">${o.per}</div>${o.extra ? `<div class="kh-extra">${o.extra}</div>` : ""}<p class="card-meta" title="Atualizado em ${esc(dataAtual(o.f))}"><b>Fonte:</b> ${fonteTxt(o.f)}</p></div>`;
    const kpi = (t, v, sub, href, f) => `<a class="kpi kpi-g" href="${href}"><div class="k">${t}</div><div class="v">${v}</div><div class="s">${sub}</div><p class="card-meta" title="Atualizado em ${esc(dataAtual(f))}"><b>Fonte:</b> ${fonteTxt(f)}</p></a>`;
    const [semGrande] = B.municipios_sem_farmacia.slice().sort((a, b) => b.pop - a.pop);
    const nSit = (st) => B.indicadores.filter((i) => i.situacao === st).length; const RM = B.boletim.resumo_mes;
    main.innerHTML = `<div class="faixa-visao cab-pag"><h1 class="titulo-pagina">Visão estratégica</h1><p class="cab-versao">${ico("calendar-alt")}Versão do painel de ${esc(B.gerado_em)}</p></div>
      ${cartoesDisp("")}
      <section class="kpis kpis-4 kpis-home">
        ${kpiH({ic: icoInd("SCTIE-102"), prog: "Farmácia Popular", t: "Pessoas atendidas no mês", v: n(ult[1]), per: mesLongo(ult[0]), extra: (() => { const ant = B.pfpb_mensal.find((x) => x[0] === `${+ult[0].slice(0, 4) - 1}${ult[0].slice(4)}`); if (!ant) return ""; const d = ult[1] - ant[1]; return `<span class="tag-var ${d >= 0 ? "pos" : "neg"}">${SETA_VAR(d >= 0)}${sinal(pct(ult[1], ant[1]), 1)}</span><span>${d >= 0 ? "+" : ""}${n(d)} ante ${mesTxt(ant[0])}</span>`; })(), href: "#/indicador/SCTIE-102/mensal", f: "oracle", info: "Cada pessoa conta uma vez no mês, mesmo que tenha sido atendida mais de uma vez. A comparação é com o mesmo mês do ano anterior."})}
        ${kpiH({ic: icoInd("SCTIE-102"), prog: "Farmácia Popular", t: "Pessoas atendidas no ano", v: n(br.pessoas[4]), per: `${cap(PER_BOL_LONGO)} de 2026`, extra: "<span>Cada pessoa é contada uma vez.</span>", href: "#/indicador/SCTIE-102/anual", f: "boletim", info: "O acumulado do ano conta cada pessoa uma vez, por isso pode ser menor que a soma dos meses."})}
        ${kpiH({ic: icoInd("SCTIE-033"), prog: "CEAF", t: "Usuários atendidos no ano", v: n(B.ceaf_brasil["2026"].total), per: `${cap(PER_CEAF)} de 2026`, extra: `<span class="tag-aviso">${ico("clock", "p")}${cap(PER_CEAF.split(/\s+/).pop())} parcial</span>`, href: "#/indicador/SCTIE-033", f: "dbdmbnafar", info: "Pessoas atendidas pelo Componente Especializado da Assistência Farmacêutica (CEAF) em 2026. O último mês ainda não está completo na base."})}
        ${kpiH({ic: ico("clinic-medical"), prog: "Farmácia Popular", t: "Farmácias participantes", v: n(B.lista.farmacias), per: `Lista de ${dataLonga(B.lista.data)}`, extra: `<span>Presentes em <b>${n(B.lista.municipios)} municípios</b>.</span>`, href: "#/dep/DAF/pfpb/rede", f: "lista", info: "Farmácias que constam na lista oficial de participantes do programa, publicada no gov.br."})}</section>
      <div class="cab-secao"><h2 class="leitura-tit">Principais achados</h2><p class="e">O período de referência varia conforme a fonte.</p></div>
      <section class="achados">${(() => {
    const A = [];
    const an = br.anos.filter((a) => !/\*/.test(a)); const i0 = br.anos.indexOf(an[0]), i1 = br.anos.indexOf(an[an.length - 1]);
    const gR = pct(br.repasse[i1], br.repasse[i0]), gP = pct(br.pessoas[i1], br.pessoas[i0]);
    A.push({ic: icoInd("SCTIE-102"), k: "Farmácia Popular", f: "boletim", ref: `${an[0]} a ${an[an.length - 1]}`, href: "#/indicador/SCTIE-102/anual",
      h: `Os repasses subiram ${hl(`${n(gR, 0)}%`)} e o número de pessoas atendidas, ${hl(`${n(gP, 0)}%`)}.`,
      barras: [{r: "Repasses", v: gR, t: sinal(gR, 0)}, {r: "Pessoas", v: gP, t: sinal(gP, 0), cls: "claro"}],
      nota: `Em ${an[an.length - 1]}, foram ${n(br.pessoas[i1] / 1e6, 2)} milhões de pessoas.`, info: `Variação de ${an[0]} a ${an[an.length - 1]}, só anos completos. Repasse é o valor pago às farmácias; pessoas atendidas conta cada pessoa uma vez no ano.`});
    const rMax = ro[0], rMin = ro[ro.length - 1];
    A.push({ic: ico("clinic-medical"), k: "Rede de farmácias", f: "lista", fTxt: `${fonteTxt("lista")} e IBGE`, ref: B.lista.data, href: "#/dep/DAF/pfpb/rede",
      h: `A taxa de farmácias no ${esc(rMax)} é ${hl(`${n(rt[rMax] / rt[rMin], 1)} vezes`)} a do ${esc(rMin)}.`,
      barras: [{r: rMax, v: rt[rMax], t: n(rt[rMax], 1)}, {r: rMin, v: rt[rMin], t: n(rt[rMin], 1), cls: "claro"}],
      nota: "Farmácias participantes por 100 mil habitantes (população IBGE 2026).", info: `Farmácias da lista de ${B.lista.data} divididas pela população de cada região. Mostra a região com a maior e a com a menor taxa.`});
    const ac = ["2023", "2024", "2025"].filter((a) => B.ceaf_brasil[a]); const c0 = B.ceaf_brasil[ac[0]].total, c1 = B.ceaf_brasil[ac[ac.length - 1]].total;
    A.push({ic: icoInd("SCTIE-033"), k: "CEAF", f: "dbdmbnafar", ref: `${ac[0]} a ${ac[ac.length - 1]}`, href: "#/indicador/SCTIE-033",
      h: `O número de usuários ${c1 >= c0 ? "aumentou" : "caiu"} ${hl(`${n(Math.abs(pct(c1, c0)), 0)}%`)} de ${ac[0]} a ${ac[ac.length - 1]}.`,
      barras: ac.map((a, k) => ({r: a, v: B.ceaf_brasil[a].total, t: `${n(B.ceaf_brasil[a].total / 1e6, 2)} mi`, cls: k === ac.length - 1 ? "" : "claro"})),
      nota: `${c1 >= c0 ? "Aumento" : "Redução"} de ${n(Math.abs(c1 - c0) / 1e6, 2)} milhão de usuários.`, info: "Usuários distintos atendidos no ano, só anos completos. 2026 fica de fora porque o ano ainda está em andamento."});
    const MET = [["4.01", "Pesquisas", ["ponto percentual", "pontos percentuais"]], ["4.02", "Sequências", ["sequência", "sequências"]], ["4.03", "Estudos", ["estudo", "estudos"]]].filter(([k2]) => d[k2] && d[k2]["2026"]);
    const ex = MET.map(([k2]) => d[k2]["2026"].realizado / d[k2]["2026"].previsto * 100); const ok = ex.filter((v) => v >= 100).length;
    const falta = MET.map(([k2, r, u], k) => ({k2, r, u, f: d[k2]["2026"].previsto - d[k2]["2026"].realizado, p: d[k2]["2026"].previsto, e: ex[k]})).filter((x) => x.e < 100);
    A.push({ic: icoDep("DECIT"), k: "DECIT", f: "siplam", ref: `${cap(PER_DECIT)} de 2026`, href: "#/dep/DECIT", meta: true,
      h: `${cap(PER_DECIT)}, o DECIT alcançou ${hl(`${ok} das ${MET.length} metas`)} anuais.`,
      barras: MET.map(([k2, r], k) => ({r, v: ex[k], t: `${n(ex[k], 0)}%`, cls: ex[k] >= 100 ? "ok" : "atencao", dica: d[k2].indicador})),
      nota: falta.length ? falta.map((x) => `Faltam ${n(x.f)} ${x.f === 1 ? x.u[0] : x.u[1]} para a meta de ${n(x.p)}${x.k2 === "4.01" ? "%" : ""}.`).join(" ") : "Todas as metas do ano já foram atingidas.",
      info: "Percentual de execução da meta anual: realizado acumulado dividido pela meta do ano. A linha marca 100%. O ano ainda está em andamento."});
    const ta = Object.keys(tec).sort(); const t1 = ta[ta.length - 1], t0 = ta[ta.length - 2];
    A.push({ic: icoDep("DGITS"), k: "DGITS", f: "dgits", ref: `${ta[0]} a ${t1}`, href: "#/dep/DGITS",
      h: `A Conitec avaliou ${hl(`${n(Math.abs(pct(tec[t1], tec[t0])), 0)}% ${tec[t1] >= tec[t0] ? "mais" : "menos"} tecnologias`)} em ${t1} que em ${t0}.`,
      barras: ta.map((a) => ({r: a, v: tec[a], t: n(tec[a]), cls: a === t1 ? "" : "claro"})),
      tag: `<span class="tag-aviso">${ico("clock", "p")}Série em validação</span>`, info: "Tecnologias avaliadas pela Conitec por ano, conforme o DGITS. Alguns anos diferem das contagens públicas e a área técnica está conferindo a série."});
    if (B.aquisicoes) {
      const Q = B.aquisicoes; const fe = Q.anos.filter((a) => a !== "2026"); const tq = fe.reduce((s2, a) => s2 + Q.ano[a].valor, 0); const [pk] = fe.slice().sort((a, b) => Q.ano[b].valor - Q.ano[a].valor);
      A.push({ic: ico("shopping-cart"), k: "Aquisições", f: "aquis", ref: `${fe[0]} a ${fe[fe.length - 1]}`, href: "#/dep/DAF/aquisicoes/geral",
        h: `O valor contratado em medicamentos somou ${hl(`R$ ${n(tq / 1e9, 1)} bilhões`)} de ${fe[0]} a ${fe[fe.length - 1]}.`,
        barras: fe.map((a) => ({r: a, v: Q.ano[a].valor, t: `${n(Q.ano[a].valor / 1e9, 1)} bi`, cls: a === pk ? "" : "claro"})),
        nota: `Maior valor anual em ${pk}. 2026 fica de fora por estar em andamento.`, info: "Valor dos contratos assinados em cada ano, só anos completos. Assinatura de contrato não é pagamento."});
    }
    return A.map(achado).join("");
  })()}</section>

      <section class="grid2" style="margin-top:18px">
        ${cardWrap(`<div class="kind"><span>FARMÁCIA POPULAR - PESSOAS ATENDIDAS POR MÊS</span><span class="d">${fonteTxt("oracle")}</span></div>${serieMensal(pm, {titulo: "Pessoas atendidas por mês"})}
          <div class="kind" style="margin-top:14px"><span>PESSOAS ATENDIDAS NO ANO</span><span class="d">${fonteTxt("boletim")}</span></div>${barras(br.anos.map((a, k) => [a, br.pessoas[k]]), {h: 90, fmt: (v) => mi(v, 1)})}<p class="e">2026* = ${PER_BOL_LONGO}.</p>`)}
        ${cardWrap(`<div class="kind"><span>FARMÁCIAS PARTICIPANTES POR UF - 30/11/2026</span><span class="d">${fonteTxt("lista")}</span></div><div class="seg-box">${blocoMapaFarm()}</div><p class="e">CNPJs distintos por UF; não representa pessoas atendidas. Detalhe por município na página de cada estado.</p>`)}
        ${cardWrap(`<div class="kind"><span>DECIT - META ANUAL E REALIZADO ACUMULADO</span><span class="d">${fonteTxt("siplam")}</span></div>${blocoDecit()}<p class="e">Realizado acumulado ${PER_DECIT} de 2026 comparado à meta do ano; o exercício está em andamento.</p>`, "span2")}
        ${cardWrap(`<div class="kind"><span>DGITS - CONITEC POR ANO</span></div><div class="seg-box">${blocoConitec()}</div>`)}
        ${cardWrap(`<div class="kind"><span>CESAF - UNIDADES DE MEDICAMENTOS ENVIADAS POR PROGRAMA - JUL–SET/2026</span><span class="d">${fonteTxt("cesaf")}</span></div>${barrasH(Object.entries(B.cesaf).sort((a, b) => b[1].unidades - a[1].unidades).map(([k2, x]) => [titulo(k2), x.unidades, `${n(x.tratamentos, 0)} tratamentos`]))}<p class="e">Unidades por programa; itens e apresentações não são equivalentes. Não representa pacientes.</p>`)}
      </section>`;
  }

  // ---------- abas por departamento ----------
  const DEPS = {DAF: "Departamento de Assistência Farmacêutica e Insumos Estratégicos", DECIT: "Departamento de Ciência e Tecnologia", DECIS: "Departamento do Complexo Econômico-Industrial da Saúde", DGITS: "Departamento de Gestão e Incorporação de Tecnologias em Saúde"};
  // ---------- DAF com sub-abas (mesma organização do painel) ----------
  const subAbas = (lista, ativo, base) => `<nav class="sub-abas" aria-label="${base === "#/dep/DAF" ? "Frentes do DAF" : "Seções desta frente"}">${lista.map(([k, t]) => `<a href="${base}/${k}" class="${k === ativo ? "on" : ""}">${t}</a>`).join("")}</nav>`;
  const FRENTES_DAF = [["pfpb", "Farmácia Popular"], ["ceaf", "CEAF"], ["cesaf", "CESAF"], ["aquisicoes", "Aquisições"], ["outros", "Outros"]];
  const SUBS = {
    pfpb: [["atendimento", "Atendimento e histórico"], ["condicoes", "Condições de saúde"], ["rede", "Rede de farmácias"], ["territorial", "Distribuição territorial"], ["indicadores", "Indicadores"]],
    ceaf: [["atendimento", "Atendimento e grupos"], ["uf", "Por UF"], ["medicamentos", "Medicamentos"], ["pcdts", "PCDTs"], ["indicadores", "Indicadores"]],
    cesaf: [["programas", "Programas"], ["indicadores", "Indicadores"]],
    aquisicoes: [["geral", "Geral"], ["sctie", "Unidades SCTIE"], ["medicamentos", "Medicamentos"], ["fornecedores", "Fornecedores"], ["labof", "Laboratórios oficiais e PDP"], ["indicadores", "Indicadores"]],
    outros: [["indicadores", "Indicadores"]]};
  function frenteDe(i) {
    const d = i.dado || "", t = norm(i.nome);
    if (/^(pfpb|cond:|absorventes|municipios|farmacias)/.test(d) || /farmacia popular|pfpb|farmacias privadas/.test(t)) return "pfpb";
    if (/^ceaf/.test(d) || /ceaf|especializado/.test(t)) return "ceaf";
    if (/^aq:/.test(d)) return "aquisicoes";
    if (/^cesaf/.test(d) || /estrategico|tratamentos|cesaf|vitamina/.test(t)) return "cesaf"; return "outros";
  }
  // tema dos indicadores da aba Outros do DAF, pelo assunto do nome
  const temaOutros = (i) => { const t = norm(i.nome); return /pendencia|distribu|entrega/.test(t) ? "Distribuição e entrega" : /qualifar|bnafar|entes federativos|oficinas/.test(t) ? "Gestão e qualificação" : /cuidado farmaceutico|pesquisas/.test(t) ? "Cuidado farmacêutico e pesquisa" : /adquiridos|aquisi/.test(t) ? "Aquisição" : /absorvente|menstrual/.test(t) ? "Saúde menstrual" : "Outros temas"; };
  function listaIndicadores(inds, temas) {
    const por = (s2) => inds.filter((i) => i.situacao === s2);
    const com = por("com_dados"), par = por("parcial"), sem = por("sem_dados").sort((a, b) => (temas ? temaOutros(a).localeCompare(temaOutros(b)) : 0)); const tot = inds.length;
    // situação: três grupos que não se repetem; conjunto curto ganha uma linha só
    const grupos = [["com_dados", "Com dados completos", com.length, "d-ok"], ["parcial", "Com dados parciais", par.length, "d-p"], ["sem_dados", "Aguardando dados", sem.length, "d-no"]];
    const resumo = tot <= 4 ? `<p class="li-resumo">${grupos.filter((g) => g[2]).map((g) => `<span>${icoSit(g[0])}<b>${n(g[2])}</b> de ${n(tot)} ${g[1].toLowerCase()}</span>`).join("")}</p>`
      : `<section class="kpis kpis-4 kpis-disp li-disp" aria-label="Situação dos indicadores desta frente"><div class="kpi kpi-h kpi-d d-tot"><div class="kh-top">${ico("clipboard-list")}<span class="kh-prog">Indicadores</span></div><button type="button" class="kh-t kd-v li-sit-bt" data-sit=""><span class="v">${n(tot)}</span> <span class="kd-s">no catálogo</span></button><div class="kd-barra" aria-hidden="true"><i style="width:100%"></i></div></div>${grupos.map(([k, t, v, cls]) => `<div class="kpi kpi-h kpi-d ${cls}"><div class="kh-top">${icoSit(k)}<span class="kh-prog">${t}</span></div><button type="button" class="kh-t kd-v li-sit-bt" data-sit="${k}"><span class="v">${n(v)}</span> <span class="kd-s">de ${n(tot)}</span><span class="sr-only">. Mostrar só estes</span></button><div class="kd-barra" aria-hidden="true"><i style="width:${tot ? v / tot * 100 : 0}%"></i></div></div>`).join("")}</section>`;
    const filtro = tot > 3 ? `<div class="filtro-mun li-filtros"><input type="search" class="li-busca" placeholder="Buscar por código ou nome" aria-label="Buscar indicador por código ou nome"><label>Situação<select class="li-sit"><option value="">Todas (${tot})</option>${grupos.map(([k, t, v]) => `<option value="${k}">${t} (${v})</option>`).join("")}</select></label><span class="e li-conta" aria-live="polite"></span></div>` : "";
    const cartao = (i, refComum) => {
      const x = serieInd(i); const temValor = x && !nulo(x.valor);
      const un = x && x.unid !== "%" && i.meta && i.meta.unidade && !/^(n[uú]mero|percentual|quantidade)\b/i.test(i.meta.unidade) ? i.meta.unidade : "";
      const corpo = temValor ? `<div class="v">${n(x.valor, x.unid === "%" ? 2 : 0)}${x.unid || ""}</div>${un ? `<div class="s li-un">${esc(un)}</div>` : ""}${refComum ? "" : `<div class="s">${esc(x.ref || "")}</div>`}` : `<p class="s li-nota">${esc((x && x.nota) || "Resultado em tabela ou mapa na ficha.")}</p>`;
      const falta = i.situacao === "parcial" && i.obs ? `<p class="li-falta"><b>Pendência:</b> ${esc(i.obs)}</p>` : "";
      return `<a class="ind-card${x && x.serie ? " com-serie" : ""}" href="#/indicador/${i.id}" data-id="${i.id}"><div class="dep-k">${i.id}</div><h3>${esc(i.nome)}</h3>${i.situacao === "parcial" ? `<div class="li-st">${statusInd(i)}</div>` : ""}${corpo}${falta}${x && x.serie ? miniBarras(x.serie) : ""}<span class="dep-mais lk">Ver ficha</span></a>`;
    };
    const grade = (lista) => {
      const refs = [...new Set(lista.map((i) => { const x = serieInd(i); return x && !nulo(x.valor) ? x.ref || "" : "?"; }))]; const refComum = lista.length > 1 && refs.length === 1 && refs[0] && refs[0] !== "?" ? refs[0] : "";
      return {refComum, html: `<section class="ind-grid${lista.length <= 2 ? " n2" : ""}">${lista.map((i) => cartao(i, refComum)).join("")}</section>`};
    };
    const cab = (k, t, v, extra = "") => `<h2 class="li-grupo" data-grupo="${k}">${icoSit(k)}${t} <span class="li-n">(${n(v)})</span>${extra}</h2>`;
    const gc = com.length ? grade(com) : null, gp = par.length ? grade(par) : null;
    const obsComum = sem.length && sem.every((i) => i.obs === sem[0].obs) ? sem[0].obs : "";
    return `<div class="li-box">${resumo}${filtro}
      ${gc ? `<div class="li-sec" data-grupo="com_dados">${cab("com_dados", "Com dados completos", com.length, gc.refComum ? `<span class="li-ref">${ico("calendar-alt", "p")}Referência: ${esc(gc.refComum)}</span>` : "")}${gc.html}</div>` : ""}
      ${gp ? `<div class="li-sec" data-grupo="parcial">${cab("parcial", "Com dados parciais", par.length, gp.refComum ? `<span class="li-ref">${ico("calendar-alt", "p")}Referência: ${esc(gp.refComum)}</span>` : "")}<p class="e li-exp">Há dados no painel, mas falta parte do que a definição oficial pede. A pendência de cada ficha aparece no cartão.</p>${gp.html}</div>` : ""}
      ${sem.length ? `<div class="li-sec" data-grupo="sem_dados">${cardWrap(`<div class="kind"><span>Aguardando dados (${sem.length})</span></div><p class="e li-exp">${obsComum ? `${esc(obsComum)} ` : ""}Aguardando dados não significa resultado zero nem avalia o desempenho da área.</p>${tabela(["Código", "Indicador", ...(temas ? ["Tema"] : []), ...(obsComum ? [] : ["Observação"]), '<span class="sem-ordem">Detalhes</span>'], sem.map((i) => [`<a href="#/indicador/${i.id}">${i.id}</a>`, esc(i.nome), ...(temas ? [esc(temaOutros(i))] : []), ...(obsComum ? [] : [`<small>${esc(i.obs)}</small>`]), `<a class="lk" href="#/indicador/${i.id}">Ver ficha</a>`]))}${temas ? '<p class="e">Tema atribuído pelo assunto do nome de cada indicador, para facilitar a leitura.</p>' : ""}`)}</div>` : ""}</div>`;
  }
  const INDP = Object.fromEntries(B.indicadores.map((i) => [i.id, i]));
  function filtraLI(bx) {
    const q = norm((bx.querySelector(".li-busca") || {}).value || ""), st = (bx.querySelector(".li-sit") || {}).value || ""; let k = 0;
    const ok = (id) => { const i = INDP[id]; return i && (!st || i.situacao === st) && (!q || norm(`${i.id} ${i.nome}`).includes(q)); };
    bx.querySelectorAll(".ind-card").forEach((c) => { const v = ok(c.dataset.id); c.hidden = !v; k += v; });
    bx.querySelectorAll(".li-sec .tbl tbody tr").forEach((tr) => { const v = ok(tr.cells[0].textContent.trim()); tr.hidden = !v; k += v; });
    bx.querySelectorAll(".li-sec").forEach((sc) => { sc.hidden = ![...sc.querySelectorAll(".ind-card, .tbl tbody tr")].some((x) => !x.hidden); });
    bx.querySelectorAll(".li-sit-bt").forEach((b) => b.closest(".kpi-d").classList.toggle("on", b.dataset.sit === st && (st !== "" || false)));
    const c = bx.querySelector(".li-conta"); if (c) c.textContent = q || st ? (k ? `${k} de ${bx.querySelectorAll(".ind-card, .li-sec .tbl tbody tr").length} ${k === 1 ? "indicador" : "indicadores"}` : "Nenhum indicador com esse filtro") : "";
  }
  document.addEventListener("click", (ev) => { const b = ev.target.closest && ev.target.closest(".li-sit-bt"); if (!b) return; const bx = b.closest(".li-box"); const sel = bx.querySelector(".li-sit"); if (sel) { sel.value = b.dataset.sit; filtraLI(bx); } });
  document.addEventListener("input", (ev) => { if (ev.target.classList && ev.target.classList.contains("li-busca")) filtraLI(ev.target.closest(".li-box")); });
  document.addEventListener("change", (ev) => { if (ev.target.classList && ev.target.classList.contains("li-sit")) filtraLI(ev.target.closest(".li-box")); });
  function regiaoPfpb() {
    const r = {}; UFS.forEach((u) => {
      const g = B.uf[u].regiao; r[g] = r[g] || {p22: 0, p25: 0, pop: 0, farm: 0}; r[g].p22 += B.uf[u].pfpb_2022; r[g].p25 += B.uf[u].pfpb_2025; r[g].pop += pop(u); r[g].farm += B.uf[u].farmacias;
    }); return r;
  }
  function resumoMesPfpb() {
    const RM = B.boletim.resumo_mes; if (!RM) return "";
    const conta = RM.pessoas ? RM.repasse / RM.pessoas : null; const ano = +(RM.mes.match(/\d{4}/) || [0])[0];
    const mesNome = RM.mes.split("/")[0];
    return `<div class="cab-secao cab-resumo"><h2>Resumo de ${esc(RM.mes.replace("/", " de "))}</h2><p>${ico("database", "p")}Fonte: ${fonteTxt("boletim")}</p></div>
      <section class="kpis kpis-4 kpis-res">
      ${kpiRes({ic: ico("users"), prog: "Pessoas atendidas", v: n(RM.pessoas), per: `${sinal(RM.variacao_ano_anterior, 1)} sobre ${mesNome} de ${ano - 1}`, info: "Pessoas distintas atendidas no mês. A mesma pessoa pode aparecer em meses diferentes."})}
      ${kpiRes({ic: ico("hand-holding-usd"), prog: "Repasse no mês", v: `R$ ${n(RM.repasse / 1e6, 1)} mi`, per: "Total informado no boletim", info: "Valor repassado às farmácias no mês, segundo o boletim do DAF."})}
      ${kpiRes({ic: ico("clinic-medical"), prog: "Com atendimento", v: n(RM.farmacias_ativas), per: "Farmácias que atenderam no mês", info: "Farmácias participantes que registraram pelo menos um atendimento no mês."})}
      ${kpiRes({ic: ico("map-marker-alt"), prog: "Municípios", v: n(RM.municipios), per: "Com atendimento no mês", extra: `<span>${n(RM.cobertura_pop, 2)}% da população vive nesses municípios.</span>`, info: "Mostra onde o programa está disponível, não quantas pessoas usaram."})}
      </section>
      <div class="aviso-curto" role="note">${ico("info-circle")}<div><b>R$ ${n(RM.valor_medio, 2)} por pessoa</b> é a média publicada no boletim de ${esc(mesNome)}. O DAF ainda precisa confirmar a fórmula.${conta ? `<details class="aviso-det"><summary>Por que confirmar</summary><p>O repasse do mês dividido pelas pessoas atendidas daria R$ ${n(conta, 2)}, diferente do valor publicado. O painel mostra o número do boletim sem recalcular.</p></details>` : ""}</div></div>`;
  }
  function leituraPfpb() {
    const br = B.boletim, pm = B.pfpb_mensal, ult = pm[pm.length - 1], ant = pm.find((p) => p[0] === `${+ult[0].slice(0, 4) - 1}${ult[0].slice(4)}`);
    const mesesUlt = pm.filter((p) => p[0].startsWith(ult[0].slice(0, 4))).map((p) => p[0].slice(5)); const media = (a) => {
      const l = pm.filter((p) => p[0].startsWith(a) && mesesUlt.includes(p[0].slice(5))); return l.reduce((s2, p) => s2 + p[1], 0) / l.length;
    };
    const rec = pm.reduce((a, b) => (b[1] > a[1] ? b : a)); const R = regiaoPfpb(); const tx = (g) => R[g].p25 / R[g].pop * 100; const rg = Object.keys(R).sort((a, b) => tx(a) - tx(b));
    const fx = (g) => R[g].farm / R[g].pop * 1e5; const rf = Object.keys(R).sort((a, b) => fx(b) - fx(a));
    const mm = MUN.length ? MUN.filter((x) => x.farm).length / MUN.length * 100 : 0; const ufp = UFS.slice().sort((a, b) => coberturaMun(a) - coberturaMun(b));
    const [sg] = B.municipios_sem_farmacia.slice().sort((a, b) => b.pop - a.pop), [mt] = B.municipios_menor_taxa.slice().sort((a, b) => a.taxa - b.taxa);
    return [
      {q: "Pessoas atendidas pelo Farmácia Popular por mês", a: `Sim. <b>${mesTxt(ult[0])}</b>${rec === ult ? ` teve o maior valor mensal desde ${mesTxt(pm[0][0])}` : ""}: <b>${mi(ult[1], 2).replace(" mi", " milhões")}</b> de pessoas.`, e: `${ant ? `${sinal(pct(ult[1], ant[1]), 1)} sobre ${mesTxt(ant[0])}. ` : ""}Média mensal de janeiro a ${MES[+ult[0].slice(5, 7) - 1]}: ${mi(media("2023"), 1).replace(" mi", " milhões")} em 2023 e ${mi(media(ult[0].slice(0, 4)), 1).replace(" mi", " milhões")} em ${ult[0].slice(0, 4)} (mesmos meses). Em 2025 foram ${n(br.pessoas[3] / 1e6, 1)} milhões de pessoas no ano, ${sinal(pct(br.pessoas[3], br.pessoas[0]), 1)} desde 2022.`, w: "Cada mês conta pessoas distintas naquele mês; a mesma pessoa pode ser atendida em vários meses."},
      {q: "Repasse do Farmácia Popular e pessoas atendidas, 2022 a 2025", a: `O repasse cresceu <b>${sinal(pct(br.repasse[3], br.repasse[0]), 0)}</b> e as pessoas atendidas, <b>${sinal(pct(br.pessoas[3], br.pessoas[0]), 0)}</b>, de 2022 a 2025.`, e: `Repasse: de ${brl(br.repasse[0])} em 2022 para ${brl(br.repasse[3])} em 2025 (${sinal(pct(br.repasse[3], br.repasse[0]), 0)}), contra ${sinal(pct(br.pessoas[3], br.pessoas[0]), 1)} de pessoas.`},
      {q: "Repasse médio por pessoa atendida, por mês", a: `Em média <b>R$ ${n(br.custo_pessoa_mes[4], 2)}</b> por pessoa por mês em 2026 (${PER_BOL.replace("/2026", "")}), ${br.custo_pessoa_mes[4] / br.custo_pessoa_mes[0] > 1.8 ? "quase o <b>dobro</b>" : sinal(pct(br.custo_pessoa_mes[4], br.custo_pessoa_mes[0]), 0)} de 2022.`, e: `${br.anos.slice(0, 4).map((a, k) => `${a}: R$ ${n(br.custo_pessoa_mes[k], 2)}`).join(" - ")}. O aumento coincide com as gratuidades de 2025; a relação não foi testada com dados por item.`},
      {q: "Farmácias participantes por 100 mil habitantes, por região", a: `O ${esc(rf[0])} tem <b>${n(fx(rf[0]) / fx(rf[rf.length - 1]), 0)} vezes mais</b> farmácias participantes por habitante que o ${esc(rf[rf.length - 1])}.`, e: `${Object.keys(R).sort((a, b) => fx(b) - fx(a)).map((g) => `${esc(g)}: ${n(fx(g), 1)}`).join(" - ")} por 100 mil hab. Brasil: ${n(mediaBR.farm(), 1)}.`},
      {f: "lista", ref: `lista de ${B.lista.data}`, q: `Municípios com farmácia participante: ${n(mm, 2)}%`, a: `<b>${n(MUN.filter((x) => x.farm).length)} de ${n(MUN.length)}</b> municípios têm farmácia participante, com <b>${n(B.lista.farmacias)}</b> farmácias participantes.`, e: `Menores coberturas: ${ufp.slice(0, 2).map((u) => `${esc(B.uf[u].nome)}: ${B.uf[u].mun_com_farmacia} de ${B.uf[u].mun_total} (${n(B.uf[u].mun_com_farmacia / B.uf[u].mun_total * 100, 2)}%)`).join(" e ")}. Lista oficial de participantes de ${B.lista.data}.`, w: `Participante não é o mesmo que em funcionamento: o cadastro de ${B.cad_func.data} registra ${n(B.cad_func.farmacias)} farmácias em funcionamento em ${n(B.cad_func.municipios)} municípios. A diferença entre as duas bases não indica perda de atendimento.`},
      {q: "Região com menos pessoas atendidas pelo Farmácia Popular por 100 habitantes", a: `No ${esc(rg[0])}, <b>${n(tx(rg[0]), 1)} em cada 100</b> habitantes foram atendidos em 2025.`, e: `${rg.slice().reverse().map((g) => `${esc(g)}: ${n(tx(g), 1)}`).join(" - ")}. Brasil: ${n(mediaBR.pfpb(), 1)}. O ${esc(rg[0])} cresceu ${sinal(pct(R[rg[0]].p25, R[rg[0]].p22), 0)} desde 2022. Numerador de 2025 e população IBGE 2026; confirmar residência ou local de atendimento antes de interpretar cobertura.`},
      {q: "Cidades grandes sem farmácia", a: `<b>${esc(sg.municipio)} (${sg.uf})</b>, com ${n(sg.pop / 1000, 0)} mil habitantes, é a maior cidade sem farmácia na lista.`, e: `A lista completa está em Rede de farmácias e na página de cada estado.`},
      {q: "Menos farmácias participantes por 100 mil habitantes, entre cidades grandes", a: `Em <b>${esc(mt.municipio)} (${mt.uf})</b>: ${n(mt.taxa, 2)} farmácia por 100 mil habitantes.`, e: `Entre cidades com mais de 100 mil habitantes. Taxa nacional: ${n(mediaBR.farm(), 1)}.`}];
  }
  function leituraCeaf() {
    const c = B.ceaf_brasil; const g = (k) => pct(c["2025"][k], c["2023"][k]); const gs = ["1A", "1B", "2"].sort((a, b) => g(b) - g(a));
    const vc = valores("ceaf"); const oc = Object.keys(vc).sort((a, b) => vc[b] - vc[a]); const t5 = oc.slice(0, 5); const tot = UFS.reduce((s2, u) => s2 + (B.uf[u].ceaf["2025"] ? B.uf[u].ceaf["2025"].total : 0), 0); const popT = UFS.reduce((s2, u) => s2 + pop(u), 0);
    const share = t5.reduce((s2, u) => s2 + B.uf[u].ceaf["2025"].total, 0) / tot * 100, shareP = t5.reduce((s2, u) => s2 + pop(u), 0) / popT * 100;
    const conf = UFS.filter((u) => Object.values(B.uf[u].ceaf || {}).some((x) => x.conflito));
    return [
      {q: "Usuários do CEAF por ano", a: `<b>${n(c["2025"].total / 1e6, 1)} milhões</b> de usuários em 2025, <b>${sinal(pct(c["2025"].total, c["2023"].total), 0)}</b> desde 2023.`, e: `2023: ${n(c["2023"].total / 1e6, 2)} mi - 2024: ${n(c["2024"].total / 1e6, 2)} mi - 2025: ${n(c["2025"].total / 1e6, 2)} mi. 2026: ${n(c["2026"].total / 1e6, 2)} milhões de ${PER_CEAF} (setembro parcial), extração de ${esc(fonte("dbdmbnafar").extracao)}; não é comparável com anos completos.`},
      {q: "Grupo do CEAF com maior crescimento de usuários, 2023 a 2025", a: `O <b>Grupo ${gs[0]}</b>: <b>${sinal(g(gs[0]), 0)}</b> de usuários entre 2023 e 2025.`, e: `${["1A", "1B", "2"].map((k) => `Grupo ${k}: ${sinal(g(k), 0)}`).join(" - ")}. Maior grupo em 2025: Grupo 2, com ${n(c["2025"]["2"] / 1e6, 2)} milhões.`, w: "Uma pessoa pode usar medicamentos de mais de um grupo. O Grupo 2 reúne medicamentos sob responsabilidade das Secretarias Estaduais de Saúde e do DF, que financiam, adquirem e dispensam esses medicamentos. É uma classificação dos medicamentos, não um grupo exclusivo de pacientes."},
      {q: "Usuários do CEAF por 100 habitantes: maior e menor UF", a: `${esc(B.uf[oc[0]].nome)}: <b>${n(vc[oc[0]], 1)} em cada 100</b> habitantes; ${esc(B.uf[oc[oc.length - 1]].nome)}: <b>${n(vc[oc[oc.length - 1]], 1)}</b>.`, e: `Os maiores registros por UF são ${t5.join(", ")}. O total nacional vem de apuração própria: a soma das UFs não corresponde a ele.`},
      {q: "Cuidados de leitura", a: `<b>${conf.length} estados</b> têm linhas em conflito na origem: ${conf.join(", ")}.`, e: "Nesses anos o site usa a maior linha e marca “a conferir”. O total nacional vem da consulta Brasil; a distribuição por UF depende de conciliação com o DAF.", w: "Confirmar com o DAF antes de apresentar o ranking por UF."}];
  }
  function leituraCesaf() {
    const e = Object.entries(B.cesaf).sort((a, b) => b[1].tratamentos - a[1].tratamentos); const tot = e.reduce((s2, x) => s2 + x[1].tratamentos, 0); const top3 = e.slice(0, 3).reduce((s2, x) => s2 + x[1].tratamentos, 0);
    const [cx] = Object.entries(B.cesaf).sort((a, b) => b[1].medicamentos - a[1].medicamentos); const inf = B.cesaf.INFLUENZA;
    return [
      {q: "Envios por programa", a: `<b>${esc(titulo(e[0][0]))}</b>: ${n(e[0][1].tratamentos / tot * 100, 0)}% dos <b>${n(tot / 1000, 0)} mil</b> tratamentos equivalentes enviados de julho a setembro de 2026.`, e: `${e.slice(0, 3).map((x) => esc(titulo(x[0]))).join(", ")} somam ${n(top3 / tot * 100, 0)}% dos tratamentos equivalentes do período.`},
      {q: "Programa com mais medicamentos no período", a: `<b>${esc(titulo(cx[0]))}</b>: são <b>${cx[1].medicamentos} medicamentos</b> diferentes.`, e: `Os outros programas tiveram 1 ou 2 medicamentos enviados. ${esc(titulo(cx[0]))}: ${n(cx[1].unidades)} unidades enviadas.`},
      {q: "Unidades enviadas e tratamentos equivalentes", a: `São <b>medidas diferentes</b>.`, e: `Unidades são os itens físicos enviados, como comprimidos, cápsulas ou frascos, conforme a apresentação. Tratamentos equivalentes estimam quantos esquemas de tratamento o volume enviado pode cobrir; não contam pacientes tratados.${inf ? ` Na influenza, neste recorte, ${n(inf.unidades)} unidades enviadas correspondem a ${n(inf.tratamentos)} tratamentos equivalentes; essa relação vale só para esse medicamento.` : ""}`, w: "Há dados apenas do 3º trimestre de 2026, sem outro período para comparar."}];
  }
  // Vazios assistenciais: municípios prioritários (Mais Médicos com IVS alto ou muito alto) sem farmácia participante (data/prioritarios.js)
  function blocoPrioritarios(frente, sub) {
    if (!window.PRIO) {
      if (!blocoPrioritarios.pediu) {
        blocoPrioritarios.pediu = 1; const v = document.querySelector('script[src*="app.js"]').src.split("v=")[1] || ""; const sc = document.createElement("script");
        sc.src = `data/prioritarios.js?v=${v}`; sc.onload = () => (location.hash.includes("/pfpb/territorial") ? pgDAF(frente, sub) : location.hash.startsWith("#/relatorio") && rota()); document.head.appendChild(sc);
      }
      return `<section class="grid2" style="margin-top:16px">${cardWrap('<p class="e">Carregando os municípios prioritários…</p>', "span2")}</section>`;
    }
    const P = window.PRIO, M = Object.fromEntries(B.municipios.map((m) => [m[0], m]));
    const S = P.sem.map(([c, iv, md, vz, km, h, kr]) => ({c, iv, md, vz, km, h, kr, m: M[c], v: M[vz]})).filter((o) => o.m);
    const popS = S.reduce((a, o) => a + (o.m[4] || 0), 0), medS = S.reduce((a, o) => a + (o.md || 0), 0);
    const ks = S.filter((o) => o.km != null).map((o) => o.km).sort((a, b) => a - b), semE = S.length - ks.length;
    const hT = (h) => { const mi2 = Math.round(h * 60); return mi2 < 60 ? `${mi2} min` : `${Math.floor(mi2 / 60)} h${mi2 % 60 ? ` ${String(mi2 % 60).padStart(2, "0")}` : ""}`; };
    const dist = (o) => (o.km == null ? `<b>Sem estrada</b><br><span class="e">cerca de ${n(o.kr)} km em linha reta</span>`
      : `<b>${n(o.km)} km</b><br><span class="e">${o.km / o.h < 25 ? "trajeto com balsa ou trecho lento" : `cerca de ${hT(o.h)} de carro`}</span>`);
    const kp = (k2, v, sb, cls = "") => `<div class="kpi ${cls}"><div class="k">${k2}</div><div class="v">${v}</div><div class="s">${sb}</div></div>`;
    const fxD = (o) => (o.km == null ? "sem" : o.km <= 50 ? "50" : o.km <= 100 ? "100" : "mais");
    const atr = (o) => `data-uf="${o.m[2]}" data-reg="${esc(B.uf[o.m[2]].regiao)}" data-iv="${o.iv}" data-dist="${fxD(o)}"`;
    const reg = Object.entries(P.regiao).sort((a, b) => b[1][1] / b[1][0] - a[1][1] / a[1][0]);
    const ufsS = [...new Set(S.map((o) => o.m[2]))].sort();
    const linhas = S.slice().sort((a, b) => (b.km == null ? 1e6 + b.kr : b.km) - (a.km == null ? 1e6 + a.kr : a.km)).map((o) => `<tr ${atr(o)} data-pop="${o.m[4] || 0}" data-md="${o.md || 0}" data-km="${o.km == null ? "" : o.km}"><td><a href="#/municipio/${o.c}">${esc(o.m[1])}</a></td><td>${o.m[2]}</td><td>${o.iv === 1 ? "Muito alto" : "Alto"}</td><td class="n">${nulo(o.m[4]) ? "—" : n(o.m[4])}</td><td class="n">${o.md == null ? "—" : n(o.md)}</td><td>${o.v ? `<a href="#/municipio/${o.v[0]}">${esc(o.v[1])}</a> (${o.v[2]})` : "—"}</td><td>${dist(o)}</td></tr>`).join("");
    const medD = P.dsei.reduce((a, x) => a + x[2], 0);
    const merc = (la) => Math.log(Math.tan(Math.PI / 4 + la * Math.PI / 360)) * 180 / Math.PI;
    const px = (lon) => 15.723 * lon + 1160.16, py = (lat) => -15.435 * merc(lat) + 83.22;
    const ponto = (o) => {
      const x = px(o.m[6]), y = py(o.m[5]), mt = o.iv === 1; const r = mt ? 4.2 : 3.6;
      const ref = o.v ? ` - farmácia mais próxima: ${esc(o.v[1])} (${o.v[2]}), ${o.km == null ? `sem estrada, cerca de ${n(o.kr)} km em linha reta` : `${n(o.km)} km por estrada`}` : "";
      return `<path class="${mt ? "vz-mt" : "vz-a"}" ${atr(o)} d="M${(x - r).toFixed(1)} ${y.toFixed(1)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0" data-t="${esc(o.m[1])} (${o.m[2]})" data-v="IVS ${mt ? "muito alto" : "alto"}${nulo(o.m[4]) ? "" : ` - ${n(o.m[4])} hab.`}${ref}" data-href="#/municipio/${o.c}" data-lk="Abrir município"></path>`;
    };
    const comLL = S.filter((o) => !nulo(o.m[5])); const nMT = comLL.filter((o) => o.iv === 1).length;
    const mapaVz = `<figure class="mapa mapa-vazios"><svg viewBox="${B.mapa_uf.viewBox}" role="img" aria-label="Mapa do Brasil com ${n(comLL.length)} municípios prioritários sem farmácia participante">${Object.values(B.mapa_uf.uf).map((d) => `<path class="mapa-fundo" d="${d}"></path>`).join("")}${comLL.filter((o) => o.iv !== 1).map(ponto).join("")}${comLL.filter((o) => o.iv === 1).map(ponto).join("")}</svg>
      <div class="mapa-dica" hidden></div><figcaption><div class="vz-leg"><span><i class="vz-mt"></i>IVS muito alto (${n(nMT)})</span><span><i class="vz-a"></i>IVS alto (${n(comLL.length - nMT)})</span></div><small>Cada ponto é um município prioritário sem farmácia participante, na sede do município. Toque no ponto para ver o nome, a população e a farmácia mais próxima. Os mesmos dados estão na tabela abaixo.</small></figcaption></figure>`;
    return `<section class="grid2" style="margin-top:16px">${cardWrap(`<div class="kind" id="t-vazios" tabindex="-1"><span>VAZIOS ASSISTENCIAIS - MUNICÍPIOS PRIORITÁRIOS SEM FARMÁCIA PARTICIPANTE</span><span class="d">${fonteTxt("lista")} - Mais Médicos</span></div>
      <p class="e">Prioritário é o município com médico do Mais Médicos e IVS (Índice de Vulnerabilidade Social) alto ou muito alto, o mesmo critério do artigo da Saúde em Debate (e10993, 2026). Nesses lugares há médico receitando, mas o paciente não tem onde retirar o medicamento pelo programa na própria cidade.</p>
      <section class="kpis kpis-4">${kp("Municípios prioritários", n(P.total), "Mais Médicos e IVS alto ou muito alto")}${kp("Sem farmácia participante", n(S.length), `${n(S.length / P.total * 100, 1)}% dos prioritários`, "kpi-alerta")}${kp("Habitantes", `${n(popS / 1e6, 1)} mi`, `vivem nesses ${n(S.length)} municípios`)}${kp("Distância mediana", `${n(ks[ks.length >> 1])} km`, `por estrada até a farmácia mais próxima; ${n(semE)} sem ligação por estrada`)}</section>
      <div class="grid2" style="margin-top:12px"><div><p class="e"><b>Por região</b> - % dos prioritários sem farmácia</p>${barrasH(reg.map(([r, [t, s2]]) => [r, s2 / t * 100, `${n(s2)} de ${n(t)}`]), (v) => `${n(v, 1)}%`)}</div>
      <div><p class="e"><b>Por faixa de IVS</b> - % dos prioritários sem farmácia</p>${barrasH([["Muito alto", 1], ["Alto", 2]].map(([r, k]) => [r, P.ivs[k][1] / P.ivs[k][0] * 100, `${n(P.ivs[k][1])} de ${n(P.ivs[k][0])}`]), (v) => `${n(v, 1)}%`)}
      <p class="e" style="margin-top:14px" id="t-dist" tabindex="-1"><b>Distância até a farmácia participante mais próxima</b> - municípios</p>${barrasH([["Até 50 km", "50"], ["De 50 a 100 km", "100"], ["Mais de 100 km", "mais"], ["Sem estrada", "sem"]].map(([r, k]) => { const q = S.filter((o) => fxD(o) === k).length; return [r, q, `${n(q / S.length * 100, 1)}% dos ${n(S.length)}`]; }))}
      <p class="e">${n(medS)} médicos do Mais Médicos atuam nesses municípios.</p></div></div>
      <h3 class="vz-tit">Onde estão os municípios</h3>
      <div class="vz-filtros" role="group" aria-label="Filtros do mapa e da tabela">
        <label>Região<select id="prio-reg"><option value="">Todas</option>${[...new Set(S.map((o) => B.uf[o.m[2]].regiao))].sort().map((r) => `<option>${esc(r)}</option>`).join("")}</select></label>
        <label>UF<select id="prio-uf"><option value="">Todas</option>${ufsS.map((u) => `<option>${u}</option>`).join("")}</select></label>
        <label>IVS<select id="prio-iv"><option value="">Alto e muito alto</option><option value="1">Muito alto</option><option value="2">Alto</option></select></label>
        <label>Distância até a farmácia<select id="prio-dist"><option value="">Todas</option><option value="50">Até 50 km</option><option value="100">De 50 a 100 km</option><option value="mais">Mais de 100 km</option><option value="sem">Sem estrada</option></select></label>
        <button type="button" class="b2" id="prio-limpar" hidden>Limpar filtros</button>
      </div>
      <p class="e" aria-live="polite"><span id="prio-conta">${resumoVz(S.map((o) => ({pop: o.m[4] || 0, md: o.md || 0, km: o.km})))}</span></p>${mapaVz}
      <p class="e" style="margin-top:12px">Na tabela, do mais distante ao mais perto da farmácia.</p>
      <div class="tabela-wrap" style="max-height:480px;overflow:auto"><table class="tbl"><thead><tr><th scope="col">Município</th><th scope="col">UF</th><th scope="col">IVS</th><th scope="col" class="n">População</th><th scope="col" class="n">Médicos</th><th scope="col">Farmácia mais próxima</th><th scope="col">Distância</th></tr></thead><tbody id="prio-corpo">${linhas}</tbody></table></div>
      <p class="e">Os 34 Distritos Sanitários Especiais Indígenas (${n(medD)} médicos do programa) ficam fora da conta: cada distrito atende aldeias de vários municípios e, nas aldeias, o medicamento chega pela equipe do DSEI. Fontes: Mais Médicos, profissionais ativos em 09/11/2026 (faixa de IVS do Atlas do Ipea, base Censo 2010); lista de farmácias participantes de ${P.lista}; população IBGE 2026; distâncias por estrada calculadas em 16/11/2026 (OpenRouteService). Médicos sem dado (—) em municípios que perderam farmácia depois de 09/11/2026.</p>`, "span2")}</section>`;
  }
  // resumo do que está na tela: muda junto com os filtros
  function resumoVz(l) {
    if (!l.length) return "Nenhum município com esses filtros";
    const pop = l.reduce((a, o) => a + o.pop, 0), md = l.reduce((a, o) => a + o.md, 0); const ks = l.filter((o) => o.km != null).map((o) => o.km).sort((a, b) => a - b); const sem = l.length - ks.length;
    return `<b>${n(l.length)}</b> ${l.length === 1 ? "município" : "municípios"} - <b>${pop >= 1e6 ? `${n(pop / 1e6, 1)} mi` : n(pop)}</b> habitantes - <b>${n(md)}</b> ${md === 1 ? "médico" : "médicos"} do Mais Médicos${ks.length ? ` - distância mediana de <b>${n(ks[ks.length >> 1])} km</b> por estrada` : ""}${sem ? ` - ${n(sem)} sem ligação por estrada` : ""}`;
  }
  // filtros dos vazios: valem para o mapa e para a tabela ao mesmo tempo
  const PRIO_F = {reg: "prio-reg", uf: "prio-uf", iv: "prio-iv", dist: "prio-dist"};
  function filtraPrio() {
    const v = Object.fromEntries(Object.entries(PRIO_F).map(([k, id]) => [k, (document.getElementById(id) || {}).value || ""]));
    const ok = (el) => Object.entries(v).every(([k, x]) => !x || el.dataset[k] === x); const vis = [];
    document.querySelectorAll("#prio-corpo tr").forEach((tr) => { const s2 = ok(tr); tr.hidden = !s2; if (s2) vis.push({pop: +tr.dataset.pop, md: +tr.dataset.md, km: tr.dataset.km === "" ? null : +tr.dataset.km}); });
    document.querySelectorAll(".mapa-vazios path[data-uf]").forEach((pt) => pt.classList.toggle("vz-fora", !ok(pt)));
    const c = document.getElementById("prio-conta"); if (c) c.innerHTML = resumoVz(vis);
    const lp = document.getElementById("prio-limpar"); if (lp) lp.hidden = !Object.values(v).some(Boolean);
    soltaDicas();
  }
  document.addEventListener("change", (ev) => {
    if (!Object.values(PRIO_F).includes(ev.target.id)) return;
    if (ev.target.id === "prio-reg") { const r = ev.target.value; const su = document.getElementById("prio-uf");
      if (su) { [...su.options].forEach((op) => { op.hidden = !!(r && op.value && B.uf[op.value].regiao !== r); }); if (su.value && su.selectedOptions[0].hidden) su.value = ""; } }
    filtraPrio();
  });
  document.addEventListener("click", (ev) => {
    if (ev.target.id !== "prio-limpar") return; Object.values(PRIO_F).forEach((id) => { const el = document.getElementById(id); if (el) el.value = ""; });
    document.querySelectorAll("#prio-uf option").forEach((op) => (op.hidden = false)); filtraPrio();
  });
  function pgDAF(frentePedida, subPedida) {
    filtros(null, ""); const frente = SUBS[frentePedida] ? frentePedida : "pfpb"; const sub = SUBS[frente].some((x) => x[0] === subPedida) ? subPedida : SUBS[frente][0][0];
    const base = `#/dep/DAF/${frente}`; const br = B.boletim; let corpo = "";
    const indsF = B.indicadores.filter((i) => i.dep === "DAF" && frenteDe(i) === frente);
    if (frente === "pfpb") {
      if (sub === "atendimento") corpo = `${resumoMesPfpb()}${secoesPag("sec-pfpb", "Seções do atendimento", [
        ["mensal", "Evolução mensal", `<section class="grid2">${cardWrap(`<div class="kind"><span>PESSOAS ATENDIDAS PELO FARMÁCIA POPULAR POR MÊS - JAN/2023 A ${mesTxt(B.pfpb_mensal[B.pfpb_mensal.length - 1][0]).toUpperCase()}</span><span class="d">${fonteTxt("oracle")}</span></div>${serieMensal(B.pfpb_mensal, {largo: true})}`, "span2")}</section>`],
        ["mesmo-mes", "Mesmo mês em cada ano", `<section class="grid2">${cardWrap(`<div class="kind"><span>PESSOAS ATENDIDAS NO MESMO MÊS DE CADA ANO</span><span class="d">${fonteTxt("oracle")}</span></div><div id="mm-box">${mesmoMes(B.pfpb_mensal)}</div>`, "span2")}</section>`],
        ["perfil", "Perfil das pessoas", `<section class="grid2">${perfilPfpb()}
        ${B.pfpb_mulheres ? (() => {
    const W = B.pfpb_mulheres.mulheres, T = B.pfpb_mulheres.total; const cp = `${MES[+W.comp.slice(4) - 1]}/${W.comp.slice(0, 4)}`;
    return cardWrap(`<div class="kind"><span>MULHERES ATENDIDAS</span><span class="d">${fonteTxt("popfarma")}</span></div><div class="big">${n(W.mes)}</div><p class="e">mulheres atendidas em ${cp} - <b>${n(W.mes / T.mes * 100, 1)}%</b> das ${n(T.mes)} pessoas do mês</p>
            ${tabela(["Período", "Mulheres", "Total de pessoas", "% mulheres"], [[cp, n(W.mes), n(T.mes), `${n(W.mes / T.mes * 100, 1)}%`], [`jan–${cp}`, n(W.ano), n(T.ano), `${n(W.ano / T.ano * 100, 1)}%`], [`jan/2023–${cp}`, n(W.acum), n(T.acum), `${n(W.acum / T.acum * 100, 1)}%`]], [1, 2, 3])}
            <p class="e">Pessoas distintas em cada período: a mesma pessoa pode aparecer em mais de um mês. Dado complementar: não faz parte dos 100 indicadores oficiais.${(() => {
      const m = B.pfpb_mensal.find((x) => x[0] === `${W.comp.slice(0, 4)}-${W.comp.slice(4)}`); return m && m[1] !== T.mes ? ` O total do mês nesta consulta (${n(T.mes)}) difere da série mensal acima (${n(m[1])}) porque as extrações têm datas diferentes.` : "";
    })()}</p>`, "span2");
  })() : ""}
</section>`],
        ["anual", "Histórico anual", `${leitura([1, 2].map((k) => leituraPfpb()[k]).filter(Boolean), {f: "boletim"})}<section class="grid2">
        ${cardWrap(`<div class="kind"><span>PESSOAS ATENDIDAS NO ANO</span><span class="d">${fonteTxt("boletim")}</span></div>${barras(br.anos.map((a, k) => [a, br.pessoas[k]]), {fmt: (v) => mi(v, 1)})}`)}
        ${cardWrap(`<div class="kind"><span>REPASSE NO ANO</span><span class="d">${fonteTxt("boletim")}</span></div>${barras(br.anos.map((a, k) => [a, br.repasse[k]]), {fmt: brl, eixo: (v) => (v ? `R$ ${n(v / 1e9, 0)} bi` : "0")})}`)}
        ${cardWrap(`<div class="kind"><span>CUSTO POR PESSOA POR MÊS</span><span class="d">${fonteTxt("boletim")}</span></div>${barras(br.anos.map((a, k) => [a, br.custo_pessoa_mes[k]]), {fmt: (v) => `R$ ${n(v, 2)}`, eixo: (v) => (v ? `R$ ${n(v, 0)}` : "0")})}`)}
        ${cardWrap(`<div class="kind"><span>MUNICÍPIOS ATENDIDOS NO ANO</span><span class="d">${fonteTxt("boletim")}</span></div>${barras(br.anos.map((a, k) => [a, br.municipios[k]]))}`)}</section><p class="e">2026* = ${PER_BOL_LONGO}.</p>`]])}`;
      if (sub === "condicoes") {
        const cs = Object.entries(br.condicoes).sort((a, b) => b[1][3] - a[1][3]);
        const doencas = cs.filter((c) => !ITENS_PFPB.includes(c[0])), itens = cs.filter((c) => ITENS_PFPB.includes(c[0]));
        const MESES_L = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
        const nm = MESES_L.indexOf(String(br.referencia.mes || "").split("/")[0]) + 1;
        const pass = doencas.filter(([, v]) => v[4] >= v[3]).sort((a, b) => b[1][4] / b[1][3] - a[1][4] / a[1][3]);
        const perto = doencas.filter(([, v]) => v[4] < v[3] && v[4] >= v[3] * 0.95).sort((a, b) => b[1][4] / b[1][3] - a[1][4] / a[1][3]);
        const itPass = itens.filter(([, v]) => v[4] >= v[3]);
        const lista = (l) => l.map((c) => esc(c[0])).join(", ").replace(/, ([^,]*)$/, " e $1");
        const [g] = doencas.filter((c) => c[1][0] > 50000).sort((a, b) => b[1][3] / b[1][0] - a[1][3] / a[1][0]);
        const ref26 = `${String(br.anos[4]).replace("*", "")}: ${br.referencia.periodo_longo || "parcial"} (parcial)`;
        const tabCond = (l, rot) => tabela([rot, ...br.anos.map(rotAnoCond), "Variação 2022 a 2025"], l.map(([c, v]) => [`<a href="#/condicao/${encodeURIComponent(c)}">${esc(c)}</a>`, ...v.map((x) => n(x)), `${sinal(pct(v[3], v[0]), 0)}${v[3] / v[0] >= 10 ? ` (${n(v[3] / v[0], 0)} vezes)` : ""}`]), [1, 2, 3, 4, 5, 6]);
        corpo = `<section class="grid2">${cardWrap(`<div class="kind"><span>COMPARAR DUAS CONDIÇÕES</span><span class="d">${fonteTxt("boletim")}</span></div><div id="cc-box">${blocoCmpCond(doencas[0][0], doencas[1][0])}</div>`, "span2")}</section>
          ${secoesPag("sec-cond", "Seções de condições de saúde", [
            ["ranking", "Por condição", `<section class="grid2">${cardWrap(`<div class="kind"><span>PESSOAS ATENDIDAS POR CONDIÇÃO</span><span class="d">${fonteTxt("boletim")}</span></div><div class="seg-box">${blocoCondicoes(3)}</div>`, "span2")}</section>`],
            ["serie", "Série anual", `<section class="grid2">${cardWrap(`<div class="kind"><span>CONDIÇÕES DE SAÚDE - SÉRIE ANUAL, 2022 A ${String(br.anos[4]).replace("*", "")}</span><span class="d">${fonteTxt("boletim")}</span></div>${tabCond(doencas, "Condição")}<p class="e">${esc(ref26)}.</p>`, "span2")}
              ${itens.length ? cardWrap(`<div class="kind"><span>OUTROS ITENS DO PROGRAMA - SÉRIE ANUAL</span><span class="d">${fonteTxt("boletim")}</span></div>${tabCond(itens, "Item")}<p class="e">Itens que não são condições de saúde, como absorventes e fraldas geriátricas.</p>`, "span2") : ""}</section>`],
            ["destaques", "Destaques", `${leitura([
          {f: "boletim", ref: "2022 a 2025", q: "Condição com mais pessoas atendidas no Farmácia Popular em 2025", a: `<b>${esc(doencas[0][0])}</b>: ${n(doencas[0][1][3] / 1e6, 1)} milhões de pessoas em 2025.`, e: `Depois: ${doencas.slice(1, 3).map((c) => `${esc(c[0])} (${n(c[1][3] / 1e6, 1)} mi)`).join(" e ")}.`},
          {f: "boletim", ref: "2022 a 2025", q: "Condição com maior crescimento de pessoas atendidas desde 2022", a: `<b>${esc(g[0])}</b>: ${vezesDe(g[1][3], g[1][0])}.`, e: `De ${n(g[1][0])} para ${n(g[1][3])} pessoas, de 2022 a 2025. Gratuidade instituída em fevereiro de 2025 (Portaria GM/MS nº 6.613).`},
          {f: "boletim", ref: ref26, q: `Condições que já passaram o total de 2025${nm ? ` em ${nm} meses de 2026` : " em 2026"}`,
            a: pass.length ? `<b>${pass.length} ${pass.length === 1 ? "condição" : "condições"}</b>: ${lista(pass)}.` : "Nenhuma condição passou o total de 2025 até agora.",
            e: `${pass.length ? `Maior salto: ${esc(pass[0][0])}, ${mi(pass[0][1][4], 2)} em 2026 contra ${mi(pass[0][1][3], 2)} em 2025.` : ""}${perto.length ? ` Perto de passar: ${perto.map((c) => `${esc(c[0])} (${n(c[1][4] / c[1][3] * 100, 0)}%)`).join(", ").replace(/, ([^,]*)$/, " e $1")}.` : ""}${itPass.length ? ` Entre os outros itens, ${lista(itPass)} também já passou.` : ""}`}])}`]])}`;
      }
      if (sub === "rede") corpo = `<div class="cab-secao cab-resumo"><h2>Três contagens da rede</h2><p>${ico("calendar-alt", "p")}Lista e cadastro de ${esc(B.lista.data)}</p></div>
        <section class="kpis kpis-3 kpis-res">
        ${kpiRes({ic: ico("clinic-medical"), prog: "Participantes", v: n(B.lista.farmacias), per: `Na lista oficial - ${esc(B.lista.data)}`, extra: `<a class="lk" href="${esc(fonte("lista").link)}" target="_blank" rel="noopener">Lista completa no gov.br</a>`, f: "lista", info: "Farmácias na lista oficial publicada no gov.br. É a base dos mapas, das listas por município e da busca do painel."})}
        ${kpiRes({ic: ico("clipboard-check"), prog: "Em funcionamento", v: n(B.cad_func.farmacias), per: `Situação cadastral - ${esc(B.cad_func.data)}`, extra: `<span>Em ${n(B.cad_func.municipios)} municípios.</span>`, f: "cadastro", info: "Farmácias com situação ativa no cadastro do programa. Pode diferir da lista porque as duas bases são atualizadas em momentos diferentes."})}
        ${kpiRes({ic: ico("users"), prog: "Com atendimento", v: n(B.boletim.resumo_mes.farmacias_ativas), per: `Pelo menos um atendimento em ${esc(B.boletim.resumo_mes.mes.replace("/", " de "))}`, f: "boletim", info: "Farmácias que registraram pelo menos um atendimento no mês, segundo o boletim. Mostra a rede que de fato funcionou naquele mês."})}
        </section>
        <div class="aviso-curto aviso-info" role="note">${ico("info-circle")}<div>As três contagens têm critérios e datas diferentes. Não some os valores nem interprete a diferença como perda de atendimento.</div></div>
        <section class="colunas2 rede-par"><div class="col-a">${cardWrap(`<div class="kind"><span>FARMÁCIAS PARTICIPANTES POR UF</span><span class="d">${fonteTxt("lista")}</span></div><div class="seg-box">${blocoMapaFarm()}</div>`)}
</div><div class="col-b">${cardWrap(`<div class="kind"><span>MUNICÍPIOS SEM FARMÁCIA PARTICIPANTE</span><span class="d">${fonteTxt("lista")}</span></div>${(() => {
    const com = MUN.filter((x) => x.farm).length, sem = MUN.length - com;
    const bar = (r, v, cls) => `<div class="ab${cls ? ` ab-${cls}` : ""}"><span class="ab-r">${r}</span><span class="ab-trilho" aria-hidden="true"><i style="width:${v / MUN.length * 100}%"></i></span><b class="ab-v">${n(v)}</b></div>`;
    return `<div class="big">${n(sem)}</div><p class="e">de ${n(MUN.length)} municípios (${n(sem / MUN.length * 100, 2)}%) não têm farmácia na lista de ${esc(B.lista.data)}</p><div class="ach-barras barras-mun">${bar("Com farmácia", com, "claro")}${bar("Sem farmácia", sem, "")}</div><h3 class="sub-tit">Maiores cidades sem farmácia</h3>`;
  })()}${tabela(["Município", "UF", "População"], B.municipios_sem_farmacia.slice().sort((a, b) => b.pop - a.pop).map((m) => {
    const x = MUN.find((y) => y.nome === m.municipio && y.uf === m.uf); return [x ? `<a href="#/municipio/${x.ibge}">${esc(m.municipio)}</a>` : esc(m.municipio), m.uf, n(m.pop)];
  }), [2])}
          `)}
</div></section>
        ${leitura([3, 7].map((k) => leituraPfpb()[k]).filter(Boolean), {f: "lista"})}
        <section class="colunas2"><div class="col-a">${cardWrap(`<div class="kind"><span>FARMÁCIAS PARTICIPANTES POR REGIÃO E UF</span><span class="d">${fonteTxt("lista")} - ${fonteTxt("ibge")}</span></div>${(() => {
    const ordR = ["Norte", "Nordeste", "Centro-Oeste", "Sudeste", "Sul"]; const us = UFS.slice().sort((a, b) => ordR.indexOf(B.uf[a].regiao) - ordR.indexOf(B.uf[b].regiao) || B.uf[a].nome.localeCompare(B.uf[b].nome));
    const linhas = us.map((u) => [`<a href="#/uf/${u}">${esc(B.uf[u].nome)}</a>`, esc(B.uf[u].regiao), coberturaTxt(u), n(B.uf[u].farmacias), n(B.uf[u].farmacias / pop(u) * 1e5, 1)]);
    const tf = UFS.reduce((s2, u) => s2 + B.uf[u].farmacias, 0), tm = UFS.reduce((s2, u) => s2 + B.uf[u].mun_com_farmacia, 0), tt = UFS.reduce((s2, u) => s2 + B.uf[u].mun_total, 0), tp = UFS.reduce((s2, u) => s2 + pop(u), 0);
    return tabela(["UF", "Região", "Municípios com farmácia", "Farmácias", "Por 100 mil hab."], [...linhas, ["<b>Total Brasil</b>", "", `<b>${n(tm)} de ${n(tt)}</b>`, `<b>${n(tf)}</b>`, `<b>${n(tf / tp * 1e5, 1)}</b>`]], [3, 4]) + `<p class="e">Taxa por 100 mil habitantes com a população IBGE 2026.</p>`;
  })()}`)}</div><div class="col-b">${cardWrap(`<div class="kind"><span>100 MIL+ HAB. COM MENOS FARMÁCIAS - POR 100 MIL HAB.</span><span class="d">${fonteTxt("lista")}</span></div>${tabela(["Município", "UF", "Por 100 mil hab."], B.municipios_menor_taxa.slice().sort((a, b) => a.taxa - b.taxa).map((m) => {
    const x = MUN.find((y) => y.nome === m.municipio && y.uf === m.uf); return [x ? `<a href="#/municipio/${x.ibge}">${esc(m.municipio)}</a>` : esc(m.municipio), m.uf, n(m.taxa, 2)];
  }), [2])}`)}</div></section>`;
      if (sub === "territorial") corpo = `<nav class="atalhos nao-imprime" aria-label="Ir para uma parte desta página"><span>Ir para:</span><button type="button" data-ir="t-uf">${ico("chart-bar", "p")}Comparativo por UF</button><button type="button" data-ir="t-vazios">${ico("map-marker-alt", "p")}Vazios assistenciais</button><button type="button" data-ir="t-dist">${ico("truck", "p")}Distâncias até a farmácia</button></nav>
        <section class="grid2">${cardWrap(`<div class="kind"><span>PESSOAS ATENDIDAS 2025 POR 100 HAB. IBGE 2026</span><span class="d">${fonteTxt("boletim")}</span></div>${mapa(valores("pfpb"), (v) => `${n(v, 1)} por 100 habitantes`, null, "Pessoas atendidas por 100 habitantes", DET.pfpb, brDe("pfpb"))}`)}
        ${cardWrap(`<div class="kind"><span>ABSORVENTES - PESSOAS ${PER_BOL.toUpperCase()} POR 100 HABITANTES (IBGE 2026)</span><span class="d">${fonteTxt("boletim")}</span></div>${mapa(valores("abs"), (v) => `${n(v, 2)} por 100 habitantes`, null, "Absorventes por 100 habitantes", DET.abs, brDe("abs"))}`)}
        ${cardWrap(`<div class="kind" id="t-uf" tabindex="-1"><span>PESSOAS ATENDIDAS POR UF - 2022 E 2025</span><span class="d">${fonteTxt("boletim")} - ${fonteTxt("ibge")}</span></div>${tabela(["UF", "Região", "Pessoas 2022", "Pessoas 2025", "Variação", "Por 100 hab. (2025 / IBGE 2026)", "Absorventes 2026"], UFS.slice().sort((a, b) => METRICAS.pfpb.val(b) - METRICAS.pfpb.val(a)).map((u) => {
    const U = B.uf[u]; return [`<a href="#/uf/${u}">${esc(U.nome)}</a>`, esc(U.regiao), n(U.pfpb_2022), n(U.pfpb_2025), sinal(pct(U.pfpb_2025, U.pfpb_2022), 0), n(U.pfpb_2025 / pop(u) * 100, 1), n(U.abs_2026)];
  }), [2, 3, 4, 5, 6])}`, "span2")}</section>`;
      if (sub === "territorial") corpo += blocoPrioritarios(frente, sub);
      if (sub === "df") corpo = `<section class="grid-mapa">${cardWrap(`<div class="kind"><span>DF - FARMÁCIAS EM FUNCIONAMENTO POR REGIÃO ADMINISTRATIVA (CADASTRO DE 13/11/2026)</span><span class="d">${fonteTxt("cadastro")} - ${fonteTxt("geoportal")}</span></div><div id="mapa-df"></div>`)}
        ${cardWrap(`<div class="kind"><span>DF - FARMÁCIAS EM FUNCIONAMENTO POR REGIÃO ADMINISTRATIVA</span><span class="d">${fonteTxt("cadastro")}</span></div>${barrasH(Object.entries(B.df_ras).sort((a, b) => b[1] - a[1]).map(([r, v]) => [titulo(r), v]))}<p class="e">Ponte Alta e 26 de Setembro: nenhum endereço identificado; limites a conferir.</p>`)}</section>`;
    }
    if (frente === "ceaf") {
      const c = B.ceaf_brasil, as = ["2023", "2024", "2025", "2026"], lb = (a) => (a === "2026" ? "2026*" : a);
      const kp = (k2, v, sb, cls = "", f = "dbdmbnafar", ref = "") => `<div class="kpi ${cls}"><div class="k">${k2}</div><div class="v">${v}</div><div class="s">${sb}</div>${rodape(f, ref)}</div>`;
      const [gMax] = ["1A", "1B", "2"].sort((a, b) => c["2025"][b] - c["2025"][a]);
      if (sub === "atendimento") corpo = `<div class="cab-secao cab-resumo"><h2>Usuários do CEAF</h2><p>${ico("calendar-alt", "p")}2023 a ${esc(PER_CEAF.split(/\s+/).pop())} de 2026</p></div>
        <section class="kpis kpis-3 kpis-res">
        ${kpiRes({ic: icoInd("SCTIE-033"), prog: "Usuários em 2025", v: n(c["2025"].total), per: "Pessoas distintas no último ano completo", f: "dbdmbnafar", info: "Cada pessoa é contada uma vez no ano, mesmo que tenha retirado medicamentos de mais de um grupo."})}
        ${kpiRes({ic: ico("chart-line"), prog: "Crescimento", v: sinal(pct(c["2025"].total, c["2023"].total), 1), per: "De 2023 a 2025, anos completos", f: "dbdmbnafar", info: "Variação entre dois anos completos. Crescimento de usuários não mede, sozinho, melhora do atendimento."})}
        ${kpiRes({ic: ico("clock"), prog: `${cap(PER_CEAF)} de 2026`, v: n(c["2026"].total), per: "Acumulado do ano em andamento", extra: `<span class="tag-aviso">${ico("clock", "p")}${cap(PER_CEAF.split(/\s+/).pop())} parcial</span>`, f: "dbdmbnafar", info: "Ano ainda aberto: não é comparado com os anos completos."})}
        </section>
        <section class="grid2">${cardWrap(`<div class="kind"><span>USUÁRIOS DO CEAF POR ANO</span><span class="d">${fonteTxt("dbdmbnafar")}</span></div>${barras(as.map((a) => [lb(a), c[a].total]), {fmt: (v) => mi(v, 2), conector: true})}<p class="e">A linha tracejada mostra a variação entre anos completos. 2026 é parcial (janeiro a agosto completos e setembro parcial) e não é comparado com anos completos.</p>`)}
        ${cardWrap(`<div class="kind"><span>COMPARAR ANOS COMPLETOS POR GRUPO</span><span class="d">${fonteTxt("dbdmbnafar")}</span></div><div id="ceaf-anos-box">${blocoCeafAnos("2024", "2025")}</div>`)}</section>
        <div class="aviso-curto aviso-info" role="note">${ico("info-circle")}<div><b>Grupos do CEAF</b> são uma classificação dos medicamentos, não de pacientes. O Grupo 2 reúne medicamentos sob responsabilidade das Secretarias Estaduais de Saúde e do DF, que financiam, adquirem e dispensam esses itens. Uma pessoa pode aparecer em mais de um grupo.</div></div>
        <section class="grid2">${cardWrap(`<div class="kind"><span>USUÁRIOS POR GRUPO E ANO</span><span class="d">${fonteTxt("dbdmbnafar")}</span></div>${linhasMulti(as.map(lb), [{nome: "Grupo 1A", cor: "#155bcb", vals: as.map((a) => c[a]["1A"])}, {nome: "Grupo 1B", cor: "#c2850c", vals: as.map((a) => c[a]["1B"])}, {nome: "Grupo 2", cor: "#071d41", vals: as.map((a) => c[a]["2"])}])}<p class="e">Uma pessoa pode usar medicamentos de mais de um grupo, por isso os grupos não se somam.</p>`)}
        ${cardWrap(`<div class="kind"><span>SÉRIE POR GRUPO</span><span class="d">${fonteTxt("dbdmbnafar")}</span></div>${tabela(["Grupo", ...as.map(lb)], [["Total", ...as.map((a) => n(c[a].total))], ...["1A", "1B", "2"].map((k) => [`Grupo ${k}`, ...as.map((a) => n(c[a][k]))])], [1, 2, 3, 4])}`)}</section>`;
      if (sub === "uf") corpo = `${(() => {
    const cf = UFS.filter((u) => Object.values(B.uf[u].ceaf || {}).some((x) => x.conflito)).sort();
    return cf.length ? `<div class="aviso-curto" role="note">${ico("info-circle")}<div><b>${esc(listaPt(cf))} ${cf.length > 1 ? "têm" : "tem"} registros a conferir.</b> A origem trouxe mais de um registro para ${cf.length > 1 ? "esses estados" : "esse estado"} em alguns anos, e o DAF precisa validar os valores. A posição ${cf.length > 1 ? "deles" : "dele"} na classificação é provisória.</div></div>` : "";
  })()}
        <section class="grid2">${cardWrap(`<div class="kind"><span>USUÁRIOS DO CEAF EM 2025 POR 100 HABITANTES (POPULAÇÃO IBGE 2026)</span><span class="d">${fonteTxt("dbdmbnafar")}</span></div>${mapa(valores("ceaf"), (v) => `${n(v, 2)} usuários por 100 habitantes`, null, "Usuários do CEAF por 100 habitantes", DET.ceaf, brDe("ceaf"))}<p class="e">Escala por 100 habitantes (não por 100 mil, como as taxas de farmácias do Farmácia Popular). Usuários de janeiro a dezembro de 2025. Estados marcados “A conferir” têm valores conflitantes na origem.</p>`)}
        ${cardWrap(`<div class="kind"><span>COMPARAR DUAS UFS NO CEAF</span><span class="d">${fonteTxt("dbdmbnafar")} - ${fonteTxt("ibge")}</span></div><div id="ceaf-ufs-box">${blocoCeafUFs("SP", "MG")}</div>`)}</section>
        <div class="aviso-curto aviso-info" role="note">${ico("info-circle")}<div>Os totais estaduais podem incluir a mesma pessoa em mais de uma UF, por isso a soma das UFs não é o total do país. O total nacional vem de uma consulta própria.</div></div>
        ${secoesPag("sec-ceaf-uf", "Lista das UFs", [["classificacao", "Classificação em 2025", `<section class="grid2">${cardWrap(`<div class="kind"><span>UFS POR USUÁRIOS DO CEAF POR 100 HABITANTES - 2025</span><span class="d">${fonteTxt("dbdmbnafar")} - ${fonteTxt("ibge")}</span></div><div class="bh-compacto">${barrasH(Object.entries(valores("ceaf")).sort((a, b) => b[1] - a[1]).map(([u, v]) => [`${B.uf[u].nome}${(B.uf[u].ceaf["2025"] || {}).conflito ? " (A conferir)" : ""}`, v]), (v) => n(v, 2))}</div><p class="e">Ordem indicativa: estados “A conferir” têm valores conflitantes na origem, e a posição deles pode mudar.</p>`).replace('<div class="card ', '<div class="card span2 ')}</section>`], ["tabela", "Tabela por ano", `<section class="grid2">${cardWrap(`<div class="kind"><span>POR UF - USUÁRIOS DO CEAF</span><span class="d">${fonteTxt("dbdmbnafar")}</span></div>${tabela(["UF", ...as.map(lb), "Por 100 hab. (2025 / IBGE 2026)"], UFS.slice().sort((a, b) => (valores("ceaf")[b] || 0) - (valores("ceaf")[a] || 0)).map((u) => {
    const q = B.uf[u].ceaf || {}; const cf = Object.values(q).some((x) => x.conflito); return [`<a href="#/uf/${u}">${esc(B.uf[u].nome)}</a>${cf ? ' <span class="badge b-p">A conferir</span>' : ""}`, ...as.map((a) => (q[a] ? `${n(q[a].total)}${q[a].conflito ? ' <span class="badge b-p" title="Mais de um registro na origem para este ano">a conferir</span>' : ""}` : "Sem dado")), nulo(valores("ceaf")[u]) ? "Sem dado" : n(valores("ceaf")[u], 2)];
  }), [1, 2, 3, 4, 5])}<p class="e">"A conferir" marca o ano em que a origem trouxe mais de um registro para a UF. O valor precisa ser validado com a área.</p>`, "span2")}</section>`]])}`;
      if (sub === "medicamentos") corpo = `<div class="aviso-curto aviso-info" role="note">${ico("info-circle")}<div>A mesma pessoa pode usar mais de um medicamento e é contada em cada um, por isso os números não se somam. Cada apresentação (dose e forma) aparece separada: nomes parecidos não são juntados. 2026 é parcial (${esc(PER_CEAF)}).</div></div>
        <section class="grid2">${cardWrap(`<div class="kind"><span>USUÁRIOS POR MEDICAMENTO</span><span class="d">${fonteTxt("dbdmbnafar")}</span></div><div id="top-med-box" data-ano="2025" data-qtd="5">${topCeaf("med", "2025", 5)}</div>`, "par-fixo")}
        ${cardWrap(`<div class="kind"><span>COMPARAR DOIS MEDICAMENTOS</span><span class="d">${fonteTxt("dbdmbnafar")}</span></div><div id="cmp-med-box" data-modo="tabela">${blocoCmpCeaf("med", B.medicamentos[0].codigo, B.medicamentos[1].codigo)}</div>`, "par-fixo")}</section>
        <section class="grid2">${cardWrap(`<div class="kind" id="lista-med-card"><span>TODOS OS ${B.medicamentos.length} MEDICAMENTOS DO CEAF</span><span class="d">${fonteTxt("dbdmbnafar")}</span></div><div id="lista-meds"></div>`, "span2")}</section>`;
      if (sub === "pcdts") corpo = `<div class="aviso-curto aviso-info" role="note">${ico("info-circle")}<div>A mesma pessoa pode estar em mais de um protocolo, por isso as contagens não se somam. 2026 é parcial e o último mês incluído ainda não foi identificado (arquivo recebido em 22/09/2026). Os nomes seguem a origem: entradas parecidas continuam separadas.</div></div>
        <section class="grid2">${cardWrap(`<div class="kind"><span>PROTOCOLOS COM MAIS USUÁRIOS</span><span class="d">${fonteTxt("pcdt")}</span></div><div id="top-pcdt-box" data-ano="2025" data-qtd="5">${topCeaf("pcdt", "2025", 5)}</div>`, "par-fixo")}
        ${cardWrap(`<div class="kind"><span>COMPARAR DOIS PROTOCOLOS (PCDT)</span><span class="d">${fonteTxt("pcdt")}</span></div><div id="cmp-pcdt-box" data-modo="tabela">${(() => { const o = PCDT.slice().sort((a, b) => ((b.br["2025"] || [0])[0]) - ((a.br["2025"] || [0])[0])); return blocoCmpCeaf("pcdt", o[0].id, o[1].id); })()}</div>`, "par-fixo")}</section>
        <section class="grid2">${cardWrap(`<div class="kind" id="lista-pcdt-card"><span>TODAS AS ${PCDT.length} ENTRADAS DE PCDT</span><span class="d">${fonteTxt("pcdt")}</span></div><div id="lista-pcdt-box"></div>`, "span2")}</section>`;
    }
    if (frente === "cesaf") {
      const CD = B.cesaf_det || {meses: [], mes: {}, uf: {}, med: []};
      let extraCesaf = "";
      if (sub === "programas" && CD.med.length) {
        const progs = Object.keys(B.cesaf).sort((a, b) => B.cesaf[b].unidades - B.cesaf[a].unidades);
        const totMes = CD.meses.map((_, k) => progs.reduce((s2, p2) => s2 + ((CD.mes[p2] || [])[k] || 0), 0));
        const ufTrat = {}; UFS.forEach((u) => {
          const x = CD.uf[u]; if (x && Object.keys(x).length) ufTrat[u] = Object.values(x).reduce((s2, v) => s2 + v[0], 0) / pop(u) * 1e5;
        });
        extraCesaf = `
        ${cardWrap(`<div class="kind"><span>UNIDADES DE MEDICAMENTOS ENVIADAS POR MÊS - JUL–SET/2026</span><span class="d">${fonteTxt("cesaf")}</span></div>${barras(CD.meses.map((m, k) => [m, totMes[k]]), {fmt: compacto})}`)}
        ${cardWrap(`<div class="kind"><span>UNIDADES DE MEDICAMENTOS ENVIADAS POR MÊS E PROGRAMA</span><span class="d">${fonteTxt("cesaf")}</span></div>${tabela(["Programa", ...CD.meses, "Total"], progs.map((p2) => [`<a href="#/cesaf/${encodeURIComponent(p2)}">${esc(titulo(p2))}</a>`, ...(CD.mes[p2] || [0, 0, 0]).map((v) => (v ? n(v) : "—")), n(B.cesaf[p2].unidades)]), [1, 2, 3, 4])}<p class="e">Envios concentrados em meses diferentes por programa: não é consumo mensal.</p>`)}
        ${cardWrap(`<div class="kind"><span>TRATAMENTOS EQUIVALENTES POR 100 MIL HABITANTES (POPULAÇÃO IBGE 2026) - POR UF</span><span class="d">${fonteTxt("cesaf")} - ${fonteTxt("ibge")}</span></div>${mapa(ufTrat, (v) => `${n(v, 0)} tratamentos equivalentes por 100 mil habitantes`, null, "Tratamentos equivalentes por 100 mil habitantes", (u) => `${n(Object.values(CD.uf[u] || {}).reduce((s2, v) => s2 + v[0], 0), 0)} tratamentos equivalentes - população IBGE 2026: ${n(pop(u))}`)}<p class="e">Envios do 3º trimestre de 2026 por população IBGE 2026. Não representa pessoas atendidas nem cobertura; cinza indica UF sem registro na origem.</p>`)}
        ${cardWrap(`<div class="kind"><span>TRATAMENTOS EQUIVALENTES POR UF E PROGRAMA - JUL–SET/2026</span><span class="d">${fonteTxt("cesaf")}</span></div>${tabela(["UF", ...progs.map((p2) => titulo(p2)), "Total"], UFS.slice().sort((a, b) => (ufTrat[b] ?? -1) - (ufTrat[a] ?? -1)).map((u) => {
    const x = CD.uf[u] || {}; return [`<a href="#/uf/${u}">${u}</a>`, ...progs.map((p2) => (x[p2] ? n(x[p2][0], 0) : "—")), Object.keys(x).length ? n(Object.values(x).reduce((s2, v) => s2 + v[0], 0), 0) : "—"];
  }), progs.map((_, k) => k + 1).concat([progs.length + 1]))}`)}
        ${cardWrap(`<div class="kind"><span>POR MEDICAMENTO</span><span class="d">${CD.med.length} itens</span></div>${tabela(["Programa", "Medicamento", "Tratamentos", "Unidades"], CD.med.map((m) => [esc(titulo(m[0])), `<small>${esc(m[1])}</small>`, n(m[2], m[2] % 1 ? 1 : 0), n(m[3])]), [2, 3])}`, "span2")}`;
      }
      if (sub === "programas") {
        const ordem = Object.entries(B.cesaf).sort((a, b) => b[1].tratamentos - a[1].tratamentos);
        corpo = `<div class="aviso-curto aviso-info" role="note">${ico("info-circle")}<div><b>Trimestre disponível: jul–set/2026.</b> Os dois gráficos seguem a mesma ordem de programas, cada um na sua escala. <b>Unidade física</b> é cada comprimido, frasco ou ampola enviado. <b>Tratamento equivalente</b> é a quantidade enviada dividida pela dose de um tratamento completo: não é o número de pacientes tratados.</div></div>
        <section class="grid2">${cardWrap(`<div class="kind"><span>TRATAMENTOS EQUIVALENTES - JUL–SET/2026</span><span class="d">${fonteTxt("cesaf")}</span></div>${barrasH(ordem.map(([k2, x]) => [titulo(k2), x.tratamentos, pl(x.medicamentos, "medicamento", "medicamentos")]), (v) => `${n(v, 0)}`)}<p class="e">Em tratamentos equivalentes.</p>`, "par-fixo")}
        ${cardWrap(`<div class="kind"><span>UNIDADES FÍSICAS ENVIADAS - JUL–SET/2026</span><span class="d">${fonteTxt("cesaf")}</span></div>${barrasH(ordem.map(([k2, x]) => [titulo(k2), x.unidades, pl(x.medicamentos, "medicamento", "medicamentos")]))}<p class="e">Em unidades físicas (comprimidos, frascos, ampolas).</p>`, "par-fixo")}${typeof extraCesaf !== "undefined" ? extraCesaf : ""}</section>`;
      }
    }
    const L = {"pfpb/territorial": () => [5].map((k) => leituraPfpb()[k]),
      "pfpb/df": () => {
        const e = Object.entries(B.df_ras).sort((a, b) => b[1] - a[1]); const t = e.reduce((s2, x) => s2 + x[1], 0); const sem = 37 - e.length;
        return [{q: "Farmácias no DF", a: `O <b>${esc(titulo(e[0][0]))}</b> concentra <b>${n(e[0][1] / t * 100, 0)}%</b> das ${n(t)} farmácias em funcionamento no cadastro.`, e: `Depois: ${e.slice(1, 4).map((x) => `${esc(titulo(x[0]))} (${x[1]})`).join(", ")}.`},
          {q: "Regiões sem farmácia", a: `Sim: <b>${sem}</b> das 37 Regiões Administrativas não têm farmácia em funcionamento identificada no cadastro.`, e: "Inclui Sol Nascente/Pôr do Sol, Ponte Alta e 26 de Setembro.", w: "Limites e endereços a conferir com o Geoportal."}];
      },
      
      "cesaf/programas": () => leituraCesaf().slice(0, 2)};
    if (L[`${frente}/${sub}`] && corpo) corpo = leitura(L[`${frente}/${sub}`]().filter(Boolean), {f: {"pfpb/rede": "lista", "pfpb/df": "cadastro", "ceaf/pcdts": "pcdt"}[`${frente}/${sub}`] || {pfpb: "boletim", ceaf: "dbdmbnafar", cesaf: "cesaf"}[frente] || null}) + corpo;
    if (frente === "aquisicoes" && B.aquisicoes) corpo = pgAquisicoes(sub) || corpo;
    if (sub === "indicadores") {
      const com = indsF.filter((i) => i.situacao === "com_dados"), par = indsF.filter((i) => i.situacao === "parcial"), sem = indsF.filter((i) => i.situacao === "sem_dados");
      corpo = listaIndicadores(indsF, frente === "outros");
    }
    main.innerHTML = `<div class="trilha"><a href="#/">Visão estratégica</a> › DAF</div><div class="sec-kicker">DAF</div><h1 class="titulo-pagina">${esc(DEPS.DAF)}</h1>
      ${subAbas(FRENTES_DAF, frente, "#/dep/DAF")}${subAbas(SUBS[frente], sub, base).replace('class="sub-abas"', 'class="sub-abas sub2"')}<div class="daf-corpo">${corpo}</div>`;
    if (document.getElementById("mapa-df")) mapaDF(document.getElementById("mapa-df"));
    if (document.getElementById("lista-meds")) listaMeds(document.getElementById("lista-meds"));
    if (document.getElementById("lista-pcdt-box")) listaPcdt(document.getElementById("lista-pcdt-box"));
    if (document.getElementById("lista-aq")) listaAq(document.getElementById("lista-aq"));
  }
  // CSV de tabela filtrável: um botão baixa o que está na tela; quando há filtro, outro baixa a lista inteira
  const btnCSV = (id) => `<button type="button" class="b2" id="${id}">Baixar CSV</button><button type="button" class="b2" id="${id}-todos" hidden>Baixar todos</button>`;
  function ligaCSV(id, todos, filtrados, arq, linhas, cab) {
    const b1 = document.getElementById(id), b2 = document.getElementById(`${id}-todos`); const filtrou = filtrados.length !== todos.length;
    b1.textContent = filtrou ? `Baixar ${n(filtrados.length)} ${filtrados.length === 1 ? "resultado" : "resultados"} (CSV)` : `Baixar todos os ${n(todos.length)} (CSV)`;
    b2.hidden = !filtrou; b2.textContent = `Baixar todos os ${n(todos.length)}`;
    b1.onclick = () => baixarCSV(filtrou ? arq.replace(".csv", "_filtrado.csv") : arq, [cab, ...filtrados.map(linhas)]);
    b2.onclick = () => baixarCSV(arq, [cab, ...todos.map(linhas)]);
  }
  function listaMeds(el) {
    const v = (m, a) => m.serie[a] || 0; const grupos = [...new Set(B.medicamentos.map((m) => m.grupo))].sort();
    el.innerHTML = `<div class="filtro-mun"><input type="search" id="f-med" placeholder="Filtrar medicamento (ex.: insulina, adalimumabe)" aria-label="Filtrar medicamento">
      <select id="f-grupo" aria-label="Grupo"><option value="">Todos os grupos</option>${grupos.map((g) => `<option>${esc(g)}</option>`).join("")}</select>${btnCSV("csv-med")}</div><div id="tab-meds"></div>`;
    const desenha = () => {
      const f = norm(document.getElementById("f-med").value), g = document.getElementById("f-grupo").value;
      const l = B.medicamentos.filter((m) => (!f || norm(m.nome).includes(f)) && (!g || m.grupo === g));
      ligaCSV("csv-med", B.medicamentos, l, "medicamentos_ceaf.csv", (m) => [m.codigo, m.nome, m.grupo, v(m, "2023"), v(m, "2024"), v(m, "2025"), v(m, "2026")], ["Código", "Medicamento", "Grupo", "Usuários 2023", "Usuários 2024", "Usuários 2025", `Usuários 2026 (${PER_CEAF}, parcial)`]);
      document.getElementById("tab-meds").innerHTML = `${tabela(["Medicamento", "Grupo", "2023", "2024", "2025", "2026*", "Variação 2023–2025"], l.map((m) => [`<a href="#/medicamento/${m.codigo}">${esc(m.nome)}</a>`, esc(m.grupo), n(v(m, "2023")), n(v(m, "2024")), n(v(m, "2025")), n(v(m, "2026")), v(m, "2023") ? sinal(pct(v(m, "2025"), v(m, "2023")), 0) : "novo"]), [2, 3, 4, 5, 6])}<p class="e">${l.length} de ${B.medicamentos.length} medicamentos - 2026 parcial.</p>`;
    };
    document.getElementById("f-med").oninput = desenha; document.getElementById("f-grupo").onchange = desenha; desenha();
  }
  function pgListaMeds() {
    filtros(null, ""); main.innerHTML = `<div class="trilha"><a href="#/">Início</a> › Medicamentos</div><div class="sec-kicker">CEAF - MEDICAMENTOS</div><h1 class="titulo-pagina">${B.medicamentos.length} medicamentos com dados</h1>${cardWrap(`<div id="lista-meds"></div>`)}`; listaMeds(document.getElementById("lista-meds"));
  }

  const UNID = {CGCEAF: "CGCEAF - Componente Especializado", CGAFB: "CGAFB - Componente Básico", CGAFME: "CGAFME - Componente Estratégico", DPNI: "DPNI - Imunizações (SVSA)", SAES: "SAES", CGJUD: "CGJUD - demandas judiciais (SE)", DATHI: "DATHI - HIV, aids, hepatites e ISTs (SVSA)", SESAI: "SESAI", DEDT: "DEDT (SVSA)"};
  // aquisições de um ano só: os anos fechados e, à parte, 2026 parcial
  function blocoAqAno(ano) {
    const Q = B.aquisicoes; const bi = (v) => (Math.abs(v) >= 1e9 ? `R$ ${n(v / 1e9, 2)} bi` : Math.abs(v) >= 1e6 ? `R$ ${n(v / 1e6, 1)} mi` : `R$ ${n(v, 0)}`); const t = Q.ano[ano].valor;
    const mods = Object.entries(Q.modalidade).map(([m, o]) => [m, o[ano] || 0]).filter((x) => x[1]).sort((a, b) => b[1] - a[1]);
    const uns = Object.entries(Q.unidade).map(([u, o]) => [u, o[ano] || 0]).filter((x) => x[1]).sort((a, b) => b[1] - a[1]).slice(0, 10);
    return `<div class="filtro-mun"><label>Ano<select id="aq-ano">${Q.anos.map((a) => `<option value="${a}"${a === ano ? " selected" : ""}>${a === "2026" ? "2026 (parcial, consulta à parte)" : a}</option>`).join("")}</select></label><span class="e">${bi(t)} contratados em ${ano}${ano === "2026" ? ", ano ainda em andamento" : ""}.</span></div>
      <div class="grid2"><div><p class="e"><b>Por modalidade</b></p>${barrasH(mods.map(([m, v]) => [m, v, `${n(v / t * 100, 1)}% de ${ano}`]), bi)}</div>
      <div><p class="e"><b>Por unidade requisitante (10 maiores)</b></p><div class="bh-largo">${barrasH(uns.map(([u, v]) => { const [sec, sg] = u.split("|"); return [UNID[sg] || `${sg} (${sec})`, v, `${n(v / t * 100, 1)}% de ${ano}`]; }), bi)}</div></div></div>`;
  }
  // Unidades da SCTIE: uma linha por unidade, valor e itens em colunas, no ano escolhido
  function blocoAqSctie(ano) {
    const Q = B.aquisicoes; const bi = (v) => (Math.abs(v) >= 1e9 ? `R$ ${n(v / 1e9, 2)} bi` : Math.abs(v) >= 1e6 ? `R$ ${n(v / 1e6, 1)} mi` : `R$ ${n(v, 0)}`);
    const U = [["CGCEAF", "Especializado", "SCTIE-025"], ["CGAFME", "Estratégico", "SCTIE-026"], ["CGAFB", "Básico", "SCTIE-024"]];
    const vU = (u) => (Q.unidade[`SCTIE|${u}`] || {})[ano] || 0; const parcial = ano === Q.anos[Q.anos.length - 1];
    return `<div class="filtro-mun"><label>Ano<select id="aq-sctie-ano">${Q.anos.map((a) => `<option value="${a}"${a === ano ? " selected" : ""}>${a === Q.anos[Q.anos.length - 1] ? `${a} (em andamento)` : a}</option>`).join("")}</select></label></div>
      ${tabela(["Unidade", "Componente", `Valor contratado em ${ano}`, "Itens diferentes (CATMAT)", "Indicador"], U.map(([u, c, id]) => [`<b>${u}</b>`, c, bi(vU(u)), n(Q.itens_sctie[u][ano] || 0), `<a class="lk" href="#/indicador/${id}">${id}</a>`]), [2, 3])}
      <p class="e">Itens diferentes contam códigos CATMAT distintos com contrato assinado no ano.${parcial ? ` ${ano} está em andamento: não compare com anos fechados.` : ""}</p>`;
  }
  document.addEventListener("change", (ev) => { if (ev.target.id !== "aq-sctie-ano") return; const bx = document.getElementById("aq-sctie-box"); if (bx) bx.innerHTML = blocoAqSctie(ev.target.value); });
  document.addEventListener("change", (ev) => { if (ev.target.id !== "aq-ano") return; const bx = document.getElementById("aq-ano-box"); if (bx) bx.innerHTML = blocoAqAno(ev.target.value); });
  // CEAF: dois anos completos por grupo
  function blocoCeafAnos(a, b) {
    const c = B.ceaf_brasil, fech = ["2023", "2024", "2025"]; const op = (v) => fech.map((x) => `<option${x === v ? " selected" : ""}>${x}</option>`).join("");
    const lin = (k, rot) => { const va = c[a][k], vb = c[b][k]; return [rot, n(va), n(vb), `${vb - va >= 0 ? "+" : ""}${n(vb - va)}`, sinal(pct(vb, va), 1)]; };
    return `<div class="filtro-mun"><label>De<select id="ceaf-a">${op(a)}</select></label><label>Para<select id="ceaf-b">${op(b)}</select></label></div>
      ${tabela(["Grupo", a, b, "Diferença em usuários", "Variação"], [lin("total", "<b>Total</b>"), ...["1A", "1B", "2"].map((k) => lin(k, `Grupo ${k}`))], [1, 2, 3, 4])}
      <p class="e">Só anos completos. 2026 fica à parte: até agora são ${n(c["2026"].total)} usuários (janeiro a agosto completos e setembro parcial). Uma pessoa pode estar em mais de um grupo, por isso os grupos somam mais que o total.</p>`;
  }
  // CEAF: duas UFs na mesma unidade e no mesmo período
  function blocoCeafUFs(a, b) {
    const op = (v) => UFS.slice().sort((x, y) => B.uf[x].nome.localeCompare(B.uf[y].nome)).map((u) => `<option value="${u}"${u === v ? " selected" : ""}>${esc(B.uf[u].nome)}</option>`).join("");
    const cel = (u, ano, k = "total") => { const q = (B.uf[u].ceaf || {})[ano]; return q ? `${n(q[k])}${q.conflito ? ' <span class="badge b-p">a conferir</span>' : ""}` : "Sem dado"; };
    const taxa = (u) => { const q = (B.uf[u].ceaf || {})["2025"]; return q ? n(q.total / pop(u) * 100, 2) : "Sem dado"; };
    const linhas = [["Usuários em 2023", ...[a, b].map((u) => cel(u, "2023"))], ["Usuários em 2024", ...[a, b].map((u) => cel(u, "2024"))], ["Usuários em 2025", ...[a, b].map((u) => cel(u, "2025"))],
      ["Usuários por 100 habitantes (2025, população IBGE 2026)", taxa(a), taxa(b)], ...["1A", "1B", "2"].map((k) => [`Grupo ${k} em 2025`, ...[a, b].map((u) => cel(u, "2025", k))]), ["2026 até agora (parcial)", ...[a, b].map((u) => cel(u, "2026"))]];
    const tx = (u) => { const q = (B.uf[u].ceaf || {})["2025"]; return q ? q.total / pop(u) * 100 : null; }; const br = brDe("ceaf");
    const bl = [[B.uf[a].nome, tx(a), (B.uf[a].ceaf["2025"] || {}).conflito, ""], [B.uf[b].nome, tx(b), (B.uf[b].ceaf["2025"] || {}).conflito, "claro"], ...(br != null ? [["Brasil", br, false, "br"]] : [])].filter((x) => x[1] != null);
    const mx = Math.max(...bl.map((x) => x[1]), 0) || 1;
    const barrasUF = `<div class="ach-barras barras-uf" role="list" aria-label="Usuários por 100 habitantes em 2025">${bl.map(([r, v, cf, cls]) => `<div class="ab${cls ? ` ab-${cls}` : ""}" role="listitem"><span class="ab-r">${esc(r)}${cf ? ' <span class="badge b-p">a conferir</span>' : ""}</span><span class="ab-trilho" aria-hidden="true"><i style="width:${v / mx * 100}%"></i></span><b class="ab-v">${n(v, 2)}</b></div>`).join("")}</div>`;
    return `<div class="filtro-mun"><label>UF 1<select id="ceaf-u1">${op(a)}</select></label><label>UF 2<select id="ceaf-u2">${op(b)}</select></label></div>${barrasUF}<p class="e">Usuários por 100 habitantes em 2025 (população IBGE 2026).</p>${tabela(["Medida", B.uf[a].nome, B.uf[b].nome], linhas, [1, 2])}
      <p class="e">Para comparar estados de tamanhos diferentes, use a linha por 100 habitantes. Os números absolutos mostram o tamanho de cada rede.</p>`;
  }
  // CEAF: dois medicamentos ou dois protocolos lado a lado
  function topCeaf(tipo, ano, qtd) {
    const anos = tipo === "med" ? ["2023", "2024", "2025", "2026"] : ANOS_P;
    const itens = (tipo === "med" ? B.medicamentos.map((m) => ({t: titulo(m.nome), v: m.serie[ano] || 0, sub: esc(m.grupo), href: `#/medicamento/${m.codigo}`}))
      : PCDT.map((x) => ({t: x.t, v: (x.br[ano] || [0])[0] || 0, sub: "", href: `#/pcdt/${x.id}`}))).filter((x) => x.v > 0).sort((a, b) => b.v - a.v);
    const l = itens.slice(0, qtd); const nome = tipo === "med" ? "medicamentos" : "protocolos"; const lista = tipo === "med" ? "lista-med-card" : "lista-pcdt-card";
    let cresce = "";
    if (tipo === "pcdt") {
      const v = (x, a) => (x.br[a] || [0])[0] || 0;
      const [cr] = PCDT.filter((x) => v(x, "2023") >= 1000).sort((a, b) => v(b, "2025") / v(b, "2023") - v(a, "2025") / v(a, "2023"));
      if (cr) cresce = `<p class="e">Maior crescimento de 2023 a 2025, entre protocolos com pelo menos mil usuários em 2023: <a href="#/pcdt/${cr.id}">${esc(cr.t)}</a> (${sinal(pct(v(cr, "2025"), v(cr, "2023")), 0)}).</p>`;
    }
    return `<div class="top-cab"><label>Ano<select id="top-${tipo}-ano" aria-label="Ano da classificação">${anos.map((a) => `<option value="${a}"${a === ano ? " selected" : ""}>${a === "2026" ? "2026 (parcial)" : a}</option>`).join("")}</select></label><span>Ordem: usuários no ano${ano === "2026" ? ", ano em andamento" : ""}</span></div>
      <div class="bh-nome">${barrasH(l.map((x) => [x.t, x.v, x.sub, x.href]))}</div>
      <div class="top-rod"><span>${l.length >= itens.length ? `Todos os ${n(itens.length)} ${nome}` : `${l.length} primeiros de ${n(itens.length)} ${nome}`}</span><span class="top-acoes">${itens.length > 5 ? `<button type="button" class="top-mais" data-tipo="${tipo}" aria-expanded="${qtd > 5}">${qtd > 5 ? "Mostrar menos" : "Mostrar 15"}</button>` : ""}<button type="button" class="top-mais" data-ir="${lista}">Ver lista completa</button></span></div>${cresce}`;
  }
  function blocoCmpCeaf(tipo, a, b, modo = "tabela") {
    const itens = tipo === "med" ? B.medicamentos.map((m) => ({k: m.codigo, t: `${titulo(m.nome)} (${m.grupo})`, c: titulo(m.nome), s: m.serie})) : PCDT.map((x) => ({k: x.id, t: x.t, c: x.t, s: Object.fromEntries(Object.entries(x.br).map(([an, v]) => [an, v[0]]))}));
    const curto = (o) => (o.c.length > 36 ? `${o.c.slice(0, 35).trim()}…` : o.c);
    const ord = itens.slice().sort((x, y) => x.t.localeCompare(y.t)); const A = itens.find((x) => x.k === a) || ord[0], Bi = itens.find((x) => x.k === b) || ord[1];
    const anos = [...new Set([...Object.keys(A.s), ...Object.keys(Bi.s)])].sort().filter((x) => x !== "2026"); const pre = `cmp-${tipo}`;
    const op = (v) => ord.map((x) => `<option value="${esc(x.k)}"${x.k === v ? " selected" : ""}>${esc(x.t)}</option>`).join("");
    const f = anos[0], l = anos[anos.length - 1]; const vr = (o) => (o.s[f] ? sinal(pct(o.s[l] || 0, o.s[f]), 0) : "—");
    const rot = tipo === "med" ? "Medicamento" : "Protocolo";
    const corpo = modo === "grafico"
      ? `${linhasMulti(anos, [{nome: curto(A), cor: "#1351b4", vals: anos.map((x) => A.s[x] || 0)}, {nome: curto(Bi), cor: "#c2850c", vals: anos.map((x) => Bi.s[x] || 0)}], {fmt: compacto})}<p class="e">Anos completos. 2026 fica de fora do gráfico porque o ano não terminou.</p>`
      : `<div class="sem-kit">${tabela(["Ano", esc(A.c), esc(Bi.c)], [...anos.map((x) => [x, A.s[x] ? n(A.s[x]) : "—", Bi.s[x] ? n(Bi.s[x]) : "—"]), ["2026 (parcial)", A.s["2026"] ? n(A.s["2026"]) : "—", Bi.s["2026"] ? n(Bi.s["2026"]) : "—"], [`Variação ${f} a ${l}`, vr(A), vr(Bi)]], [1, 2])}</div><p class="e">Usuários do CEAF por ano. 2026 é parcial e não entra na variação.</p>`;
    return `<div class="filtro-mun cmp-ceaf"><label>${rot} 1<select id="${pre}-a" class="cmp-sel">${op(A.k)}</select></label><label>${rot} 2<select id="${pre}-b" class="cmp-sel">${op(Bi.k)}</select></label></div>
      <div class="tb-modo cmp-modo" role="group" aria-label="Forma de exibição"><button type="button" data-cmp="${tipo}" data-modo="tabela" aria-pressed="${modo !== "grafico"}">${TB_ICO.tabela}Tabela</button><button type="button" data-cmp="${tipo}" data-modo="grafico" aria-pressed="${modo === "grafico"}">${ico("chart-line", "p")}Gráfico</button></div>
      ${corpo}`;
  }
  document.addEventListener("click", (ev) => {
    const m = ev.target.closest(".cmp-modo button[data-cmp]");
    if (m) {
      const t = m.dataset.cmp, box = document.getElementById(`cmp-${t}-box`); if (!box) return;
      box.dataset.modo = m.dataset.modo;
      box.innerHTML = blocoCmpCeaf(t, document.getElementById(`cmp-${t}-a`).value, document.getElementById(`cmp-${t}-b`).value, m.dataset.modo);
      ajustaGraficos(box); ajustaTabelas(box); box.querySelector(`.cmp-modo [data-modo="${m.dataset.modo}"]`).focus();
      return;
    }
    const b = ev.target.closest(".top-mais[data-tipo]");
    if (b) {
      const t = b.dataset.tipo, box = document.getElementById(`top-${t}-box`); if (!box) return;
      box.dataset.qtd = box.dataset.qtd === "5" ? "15" : "5";
      box.innerHTML = topCeaf(t, box.dataset.ano, +box.dataset.qtd); ajustaGraficos(box);
      box.querySelector(".top-mais[data-tipo]").focus();
    }
  });
  document.addEventListener("change", (ev) => {
    const id = ev.target.id; const v = (x) => document.getElementById(x).value;
    if (id === "ceaf-a" || id === "ceaf-b") document.getElementById("ceaf-anos-box").innerHTML = blocoCeafAnos(v("ceaf-a"), v("ceaf-b"));
    if (id === "ceaf-u1" || id === "ceaf-u2") document.getElementById("ceaf-ufs-box").innerHTML = blocoCeafUFs(v("ceaf-u1"), v("ceaf-u2"));
    if (id === "cmp-med-a" || id === "cmp-med-b" || id === "cmp-pcdt-a" || id === "cmp-pcdt-b") {
      const t = id.split("-")[1], box = document.getElementById(`cmp-${t}-box`);
      box.innerHTML = blocoCmpCeaf(t, v(`cmp-${t}-a`), v(`cmp-${t}-b`), box.dataset.modo); ajustaGraficos(box); ajustaTabelas(box);
      document.getElementById(id).focus();
    }
    if (id === "top-med-ano" || id === "top-pcdt-ano") {
      const t = id.split("-")[1], box = document.getElementById(`top-${t}-box`);
      box.dataset.ano = v(id); box.innerHTML = topCeaf(t, box.dataset.ano, +box.dataset.qtd); ajustaGraficos(box);
      document.getElementById(id).focus();
    }
  });
  function pgAquisicoes(sub) {
    const Q = B.aquisicoes, as = Q.anos, lb = (a) => (a === "2026" ? "2026*" : a), fech = as.filter((a) => a !== "2026");
    const sv = (o, lista = fech) => lista.reduce((s2, a) => s2 + (o[a] || 0), 0); const tot = sv(Object.fromEntries(as.map((a) => [a, Q.ano[a].valor])));
    const anoV = Object.fromEntries(as.map((a) => [a, Q.ano[a].valor])); const [pico] = fech.slice().sort((a, b) => anoV[b] - anoV[a]);
    const kp = (k2, v, sb, cls = "", f = "aquis", ref = "") => `<div class="kpi ${cls}"><div class="k">${k2}</div><div class="v">${v}</div><div class="s">${sb}</div>${rodape(f, ref)}</div>`;
    const bi = (v) => (Math.abs(v) >= 1e9 ? `R$ ${n(v / 1e9, 2)} bi` : Math.abs(v) >= 1e6 ? `R$ ${n(v / 1e6, 1)} mi` : `R$ ${n(v, 0)}`); const eixoBi = (v) => (v ? `R$ ${n(v / 1e9, 0)} bi` : "0");
    const fonte = `<p class="e">Fonte: ${fonteTxt("aquis")}. Valores por ano de assinatura do contrato (não é execução financeira). 2026 parcial.</p>`;
    if (sub === "geral") {
      const mods = Object.entries(Q.modalidade).map(([m, o]) => [m, sv(o)]).sort((a, b) => b[1] - a[1]); const inc = sv(Object.fromEntries(as.map((a) => [a, Q.ano[a].inconsistente]))), semU = sv(Object.fromEntries(as.map((a) => [a, Q.ano[a].sem_unidade]))) + (Q.unidade["Não informada|—"] ? 0 : 0);
      const L = [{q: "Compras de medicamentos", a: `<b>${bi(tot)}</b> em contratos assinados de ${fech[0]} a ${fech[fech.length - 1]}.`, e: `Maior ano: <b>${pico}</b>, com ${bi(anoV[pico])}. Em 2026, até agora, ${bi(anoV["2026"])}.`},
        {q: "Formas de compra", a: `<b>${esc(mods[0][0])}</b> responde por ${n(mods[0][1] / tot * 100, 0)}% do valor.`, e: `${mods.slice(1, 4).map(([m, v]) => `${esc(m)}: ${n(v / tot * 100, 0)}%`).join(" - ")}.`},
        {q: "Cuidados de leitura", a: `<b>${bi(inc)}</b> em registros marcados como inconsistentes na origem.`, e: `${bi(Q.unidade["Não informada|—"] ? sv(Q.unidade["Não informada|—"]) : 0)} sem unidade requisitante informada. Os dois continuam nos totais, como no painel.`, w: "Valores por ano de assinatura; um contrato pode ser pago em vários anos."}];
      const perTodo = `${as[0]} a ${as[as.length - 1]}, inclui o ano em andamento`;
      return `<div class="aviso-curto aviso-info" role="note">${ico("info-circle")}<div>Valores por <b>ano de assinatura do contrato</b>: assinatura não é pagamento. O total soma só os anos fechados (${fech[0]} a ${fech[fech.length - 1]}); ${as[as.length - 1]} aparece à parte, até a data da consulta.</div></div>
        <section class="kpis kpis-4 kpis-res">
        ${kpiRes({ic: ico("hand-holding-usd"), prog: "Valor contratado", v: bi(tot), per: `Anos fechados: ${fech[0]} a ${fech[fech.length - 1]}`, extra: `<span>Maior ano: ${pico}, com ${bi(anoV[pico])}.</span>`, f: "aquis", info: "Soma dos contratos de medicamentos assinados nos anos fechados."})}
        ${kpiRes({ic: ico("clock"), prog: `${as[as.length - 1]} até agora`, v: bi(anoV[as[as.length - 1]]), per: "Contratos assinados até a data da consulta", extra: `<span class="tag-aviso">${ico("clock", "p")}Ano em andamento</span>`, f: "aquis", info: "Ano ainda aberto: não entra no total dos anos fechados nem se compara a eles."})}
        ${kpiRes({ic: ico("pills"), prog: "Medicamentos diferentes", v: n(Q.meds.length), per: `Descrições normalizadas - ${perTodo}`, f: "aquis", info: "Contagem de descrições de medicamentos depois de padronizar a escrita; não é recalculada por ano."})}
        ${kpiRes({ic: ico("building"), prog: "Fornecedores", v: n(Q.n_fornecedores), per: `Empresas e laboratórios - ${perTodo}`, f: "aquis", info: "Fornecedores distintos com contrato no período inteiro; não é recalculado por ano."})}
        </section>
        <section class="grid2">${cardWrap(`<div class="kind"><span>VALOR CONTRATADO POR ANO</span><span class="d">${fonteTxt("aquis")}</span></div>${barras(as.map((a) => [lb(a), anoV[a]]), {fmt: bi, eixo: eixoBi})}`)}
        ${cardWrap(`<div class="kind"><span>QUANTIDADE CONTRATADA POR ANO - UNIDADES FARMACÊUTICAS</span><span class="d">${fonteTxt("aquis")}</span></div>${barras(as.map((a) => [lb(a), Q.ano[a].qtd]), {fmt: compacto})}`)}
        ${cardWrap(`<div class="kind"><span>VALOR POR MODALIDADE - ${fech[0]}–${fech[fech.length - 1]}</span><span class="d">${fonteTxt("aquis")}</span></div>${barrasH(mods.map(([m, v]) => [m, v, `${n(v / tot * 100, 1)}%`]), bi)}`)}
        ${cardWrap(`<div class="kind"><span>VALOR POR UNIDADE REQUISITANTE</span></div><div class="bh-largo">${barrasH(Object.entries(Q.unidade).map(([u, o]) => [u, sv(o)]).sort((a, b) => b[1] - a[1]).map(([u, v]) => {
    const [sec, sg] = u.split("|"); return [UNID[sg] || `${sg} (${sec})`, v, `${n(v / tot * 100, 1)}% - ${esc(sec)}`];
  }), bi)}</div>`)}
        ${cardWrap(`<div class="kind"><span>UM ANO DE CADA VEZ: MODALIDADE E UNIDADE</span><span class="d">${fonteTxt("aquis")}</span></div><div id="aq-ano-box">${blocoAqAno(fech[fech.length - 1])}</div>`, "span2")}</section>${fonte}`;
    }
    if (sub === "sctie") {
      const us = ["CGCEAF", "CGAFB", "CGAFME"]; const vU = (u) => Q.unidade[`SCTIE|${u}`] || {}; const tS = us.reduce((s2, u) => s2 + sv(vU(u)), 0);
      const L = [{q: "Compras da SCTIE", a: `<b>${bi(tS)}</b>: ${n(tS / tot * 100, 0)}% de todas as compras centralizadas.`, e: `${us.map((u) => `${u}: ${bi(sv(vU(u)))}`).join(" - ")}.`},
        {q: "Itens por componente", a: `Em 2025: <b>${Q.itens_sctie.CGCEAF["2025"]}</b> itens no Especializado, <b>${Q.itens_sctie.CGAFME["2025"]}</b> no Estratégico e <b>${Q.itens_sctie.CGAFB["2025"]}</b> no Básico.`, e: "Itens distintos (código CATMAT) com contrato assinado no ano. Indicadores SCTIE-024, 025 e 026."}];
      return `${leitura(L, {f: "aquis"})}<section class="grid2">${cardWrap(`<div class="kind"><span>VALOR POR UNIDADE DA SCTIE E ANO</span><span class="d">${fonteTxt("aquis")}</span></div>${linhasMulti(as.map(lb), [{nome: "CGCEAF", cor: "#155bcb", vals: as.map((a) => vU("CGCEAF")[a] || 0)}, {nome: "CGAFME", cor: "#c2850c", vals: as.map((a) => vU("CGAFME")[a] || 0)}, {nome: "CGAFB", cor: "#071d41", vals: as.map((a) => vU("CGAFB")[a] || 0)}])}`)}
        ${cardWrap(`<div class="kind"><span>ITENS DIFERENTES COMPRADOS POR ANO</span><span class="d">${fonteTxt("aquis")}</span></div>${linhasMulti(as.map(lb), [{nome: "Especializado (CGCEAF)", cor: "#155bcb", vals: as.map((a) => Q.itens_sctie.CGCEAF[a] || 0)}, {nome: "Estratégico (CGAFME)", cor: "#c2850c", vals: as.map((a) => Q.itens_sctie.CGAFME[a] || 0)}, {nome: "Básico (CGAFB)", cor: "#071d41", vals: as.map((a) => Q.itens_sctie.CGAFB[a] || 0)}])}`)}
        ${cardWrap(`<div class="kind"><span>COMPRAS DA SCTIE POR UNIDADE NO ANO</span></div><div id="aq-sctie-box">${blocoAqSctie(fech[fech.length - 1])}</div>`, "span2")}</section>${fonte}`;
    }
    if (sub === "medicamentos") {
      const t10 = Q.meds.slice(0, 10).reduce((s2, m) => s2 + sum(m[1]), 0);
      const L = [{q: "Medicamentos de maior valor", a: `<b>${esc(titulo(Q.meds[0][0]))}</b> lidera: ${bi(sum(Q.meds[0][1]))} desde ${as[0]}.`, e: `Os 10 primeiros somam ${n(t10 / sum(Object.fromEntries(as.map((a) => [a, anoV[a]]))) * 100, 0)}% do valor de ${Q.meds.length} medicamentos.`}];
      return `${cardWrap(`<div class="kind"><span>TODOS OS ${Q.meds.length} MEDICAMENTOS</span></div><div id="lista-aq"></div>`)}
        ${secoesPag("sec-aq-med", "Classificações de medicamentos", [["valor", "Maior valor", `<section class="grid2">${cardWrap(`<div class="kind"><span>20 MEDICAMENTOS COM MAIOR VALOR - ${as[0]}–${as[as.length - 1]}</span></div><div class="bh-largo">${barrasH(Q.meds.slice(0, 20).map((m) => [titulo(m[0]), sum(m[1]), `${m[3].join(", ")}${m[4] ? " - lab. oficial" : ""}${m[5] ? " - PDP" : ""}`, hrefCompra(m[0])]), bi)}</div>`).replace('<div class="card ', '<div class="card span2 ')}</section>`], ["quantidade", "Maior quantidade", `<section class="grid2">${cardWrap(`<div class="kind"><span>20 MEDICAMENTOS COM MAIOR QUANTIDADE CONTRATADA - ${as[0]}–${as[as.length - 1]}</span><span class="d">${fonteTxt("aquis")}</span></div>${barrasH(Q.meds.filter((m) => m[2] > 0).sort((x, y) => y[2] - x[2]).slice(0, 20).map((m) => [titulo(m[0]), m[2], m[3].join(", "), hrefCompra(m[0])]), compacto)}<p class="e">Unidades farmacêuticas (comprimido, frasco, dose, unidade etc., conforme a apresentação). Medicamentos com apresentações diferentes não são comparáveis só pela quantidade.</p>`, "span2")}</section>`], ["preco", "Maior preço médio", `<section class="grid2">${cardWrap(`<div class="kind"><span>20 MEDICAMENTOS COM MAIOR PREÇO MÉDIO POR UNIDADE - ${as[0]}–${as[as.length - 1]}</span><span class="d">${fonteTxt("aquis")}</span></div>${barrasH(Q.meds.filter((m) => m[2] > 0).map((m) => [m, sum(m[1]) / m[2]]).sort((x, y) => y[1] - x[1]).slice(0, 20).map(([m, pu]) => [titulo(m[0]), pu, `${n(m[2])} unidade${m[2] > 1 ? "s" : ""} - ${bi(sum(m[1]))}`, hrefCompra(m[0])]), (v) => `R$ ${n(v, v < 100 ? 2 : 0)}`)}<p class="e">Preço médio = valor total contratado ÷ quantidade contratada do medicamento no período. É diferente do “valor unitário médio” do painel de aquisições do Superset, que é a média dos preços de cada compra.</p>`)}</section>`]])}
        ${leitura(L, {f: "aquis"})}${fonte}`;
    }
    if (sub === "fornecedores") {
      const t = sum(Object.fromEntries(as.map((a) => [a, anoV[a]]))); const [f0] = Q.forn;
      const L = [{q: "Maiores fornecedores", a: `<b>${esc(titulo(f0[0]))}</b>: ${bi(sum(f0[1]))} (${n(sum(f0[1]) / t * 100, 0)}% do valor).`, e: `${Q.n_fornecedores} fornecedores no total. Os 5 maiores somam ${n(Q.forn.slice(0, 5).reduce((s2, f) => s2 + sum(f[1]), 0) / t * 100, 0)}%.`}];
      const rk = cardWrap(`<div class="kind"><span>20 MAIORES FORNECEDORES - ${as[0]}–${as[as.length - 1]}</span></div><div class="bh-largo">${barrasH(Q.forn.slice(0, 20).map((f) => [/n[aã]o informado/i.test(f[0]) ? "Fornecedor não informado" : titulo(f[0]), sum(f[1]), /n[aã]o informado/i.test(f[0]) ? "categoria sem empresa identificada, entra nos totais" : f[2] ? "laboratório oficial" : ""]), bi)}</div>`);
      return leitura(L, {f: "aquis"}) + secoesPag("sec-forn", "Seções de fornecedores", [["ranking", "20 maiores", rk], ["tabela", "Tabela por ano", cardWrap(`<div class="kind"><span>40 FORNECEDORES COM MAIOR VALOR CONTRATADO, POR ANO DE ASSINATURA - ${as[0]}–${as[as.length - 1]} (${as[as.length - 1]} PARCIAL)</span><span class="d">${fonteTxt("aquis")}</span></div>${tabela(["Fornecedor", ...as.map(lb), "Total"], Q.forn.slice(0, 40).map((f) => [esc(titulo(f[0])) + (f[2] ? ' <span class="badge b-ok">lab. oficial</span>' : ""), ...as.map((a) => (f[1][a] ? bi(f[1][a]) : "—")), bi(sum(f[1]))]), as.map((_, k) => k + 1).concat([as.length + 1]))}`)], ["evolucao", "Evolução dos 5 maiores", (() => {
        const t5 = Q.forn.filter((f) => !/n[aã]o informado/i.test(f[0])).sort((a, b) => sum(b[1]) - sum(a[1])).slice(0, 5); const CR = ["#1351b4", "#c2850c", "#071d41", "#168821", "#8a4fbf"];
        return cardWrap(`<div class="kind"><span>OS 5 MAIORES AO LONGO DO TEMPO: PARTICIPAÇÃO NO VALOR DE CADA ANO</span><span class="d">${fonteTxt("aquis")}</span></div>${linhasMulti(as.map(lb), t5.map((f, k) => ({nome: titulo(f[0]), cor: CR[k], vals: as.map((a) => (f[1][a] || 0) / anoV[a] * 100)})), {fmt: (v) => `${n(v, 1)}%`, eixo: (v) => `${n(v, 0)}%`})}
          ${tabela(["Fornecedor", ...as.map(lb)], t5.map((f) => [esc(titulo(f[0])), ...as.map((a) => `${n((f[1][a] || 0) / anoV[a] * 100, 1)}%`)]), as.map((_, k) => k + 1))}
          <p class="e">O grupo é fixo: os 5 fornecedores identificados com maior valor somado de ${as[0]} a ${as[as.length - 1]} (contratos sem fornecedor informado ficam de fora). Cada ano mostra a parte deles no total contratado naquele ano.</p>`);
      })()]]) + fonte;
    }
    if (sub === "labof") {
      const lab = Object.fromEntries(as.map((a) => [a, Q.ano[a].labof])), pdp = Object.fromEntries(as.map((a) => [a, Q.ano[a].pdp])); const pl = Object.entries(Q.pdp).map(([k2, o]) => [k2, Object.values(o).reduce((s2, x) => s2 + x[0], 0)]).sort((a, b) => b[1] - a[1]);
      const tudo = (k) => as.reduce((s2, a) => s2 + Q.ano[a][k], 0); const totT = tudo("valor"), qT = tudo("qtd");
      const per = `${as[0]} a ${as[as.length - 1]}, por ano de assinatura (2026 até a data da consulta)`;
      const quadro = (tit, ic, kv, kq, nota) => `<div class="lab-quadro"><h2 class="lab-tit">${ic}${tit}</h2><div class="kpis kpis-2 kpis-res">
        ${kpiRes({ic: ico("hand-holding-usd"), prog: "Participação no valor", v: `${n(tudo(kv) / totT * 100, 1)}%`, per: `${bi(tudo(kv))} de ${bi(totT)} contratados`, f: "aquis", info: `Denominador: valor de todos os contratos de medicamentos de ${per}.`})}
        ${kpiRes({ic: ico("boxes"), prog: "Participação na quantidade", v: `${n(tudo(kq) / qT * 100, 1)}%`, per: `${compacto(tudo(kq))} de ${compacto(qT)} unidades farmacêuticas`, f: "aquis", info: `Denominador: quantidade de todos os contratos de medicamentos de ${per}. Valor e quantidade medem coisas diferentes e não se comparam entre si.`})}
        </div>${nota ? `<p class="e">${nota}</p>` : ""}</div>`;
      const i118 = B.indicadores.find((i) => i.id === "SCTIE-118");
      return `<div class="aviso-curto" role="note">${ico("info-circle")}<div><b>SCTIE-118 - ${esc(i118 && i118.situacao === "parcial" ? "dados parciais" : "em validação")}.</b> A base identifica os itens de PDP, mas falta a lista de produtos em fase III para calcular o indicador oficial. Os percentuais de PDP abaixo são de todos os itens PDP, não só da fase III. <a class="lk" href="#/indicador/SCTIE-118">Ver a ficha do SCTIE-118</a></div></div>
        <p class="lab-per">${ico("calendar-alt", "p")}${esc(per)}</p>
        <div class="lab-par">${quadro("Laboratórios oficiais", ico("industry"), "labof", "labof_qtd", `Por ano (valor): ${as.map((a) => `${lb(a)}: ${n(lab[a] / anoV[a] * 100, 0)}%`).join(" - ")}.`)}
        ${quadro("Itens marcados como PDP", ico("handshake"), "pdp", "pdp_qtd", `Maior parceiro: ${esc(titulo(pl[0][0]))}, com ${bi(pl[0][1])}. Aproximação do SCTIE-118, sem o recorte da fase III.`)}</div>
        <section class="grid2">${cardWrap(`<div class="kind"><span>PARTICIPAÇÃO NO VALOR CONTRATADO</span><span class="d">${fonteTxt("aquis")}</span></div>${linhasMulti(as.map(lb), [{nome: "Laboratório oficial", cor: "#155bcb", vals: as.map((a) => lab[a] / anoV[a] * 100)}, {nome: "PDP", cor: "#c2850c", vals: as.map((a) => pdp[a] / anoV[a] * 100)}], {fmt: (v) => `${n(v, 1)}%`, eixo: (v) => `${n(v, 0)}%`})}<p class="e">Percentual do valor de cada ano.</p>`)}
        ${cardWrap(`<div class="kind"><span>PDP POR LABORATÓRIO PARCEIRO</span></div><div class="bh-largo">${barrasH(pl.map(([k2, v]) => [titulo(k2).replace(/ Governador Miguel Arraes S\/a/i, "").replace(/Empresa Brasileira de Hemoderivados e Biotecnologia - /i, ""), v]), bi)}</div>`)}
        ${cardWrap(`<div class="kind"><span>PDP POR LABORATÓRIO E ANO</span><span class="d">${fonteTxt("aquis")}</span></div>${tabela(["Laboratório", ...as.map(lb)], pl.map(([k2]) => [esc(titulo(k2)), ...as.map((a) => (Q.pdp[k2][a] ? bi(Q.pdp[k2][a][0]) : "—"))]), as.map((_, k) => k + 1))}`, "span2")}
        ${cardWrap(`<div class="kind"><span>PARTICIPAÇÃO NO VALOR: DIFERENÇA ENTRE ANOS COMPLETOS</span><span class="d">${fonteTxt("aquis")}</span></div>${tabela(["Ano", "Laboratório oficial", "Diferença", "Itens PDP", "Diferença"], fech.map((a, k) => { const pl0 = lab[a] / anoV[a] * 100, pp0 = pdp[a] / anoV[a] * 100; const ant = fech[k - 1]; const pp = (v) => `${v >= 0 ? "+" : "−"}${n(Math.abs(v), 1)} p.p.`;
    return [a, `${n(pl0, 1)}%`, ant ? pp(pl0 - lab[ant] / anoV[ant] * 100) : "—", `${n(pp0, 1)}%`, ant ? pp(pp0 - pdp[ant] / anoV[ant] * 100) : "—"]; }), [1, 2, 3, 4])}
          <p class="e">Diferença em pontos percentuais (p.p.) sobre o ano anterior. ${n(lab["2026"] / anoV["2026"] * 100, 1)}% e ${n(pdp["2026"] / anoV["2026"] * 100, 1)}% em 2026, ano ainda parcial e fora da comparação. Indicador relacionado: <a class="lk" href="#/indicador/SCTIE-118">SCTIE-118</a> (a ficha pede só produtos PDP em fase III).</p>`, "span2")}</section>${fonte}`;
    }
    return null;
  }
  function listaAq(el) {
    const Q = B.aquisicoes, as = Q.anos;
    el.innerHTML = `<div class="filtro-mun"><input type="search" id="f-aq" placeholder="Filtrar medicamento comprado" aria-label="Filtrar">${btnCSV("csv-aq")}</div><div id="tab-aq"></div>`;
    // volta do detalhe do medicamento: recupera o filtro, a página da tabela, itens por página e a posição da tela
    let volta = null; try { volta = JSON.parse(sessionStorage.getItem("aq-lista") || "null"); sessionStorage.removeItem("aq-lista"); } catch (e) { volta = null; }
    if (volta) document.getElementById("f-aq").value = volta.f || "";
    el.addEventListener("click", (ev) => {
      const a = ev.target.closest('a[href^="#/compra/"]'); if (!a) return; const t = document.querySelector("#tab-aq table");
      try { sessionStorage.setItem("aq-lista", JSON.stringify({f: document.getElementById("f-aq").value, pg: t ? t.dataset.pg : "1", pp: t ? t.dataset.pp : "10", y: scrollY})); } catch (e) { /* sem armazenamento */ }
    });
    const desenha = () => {
      const f = norm(document.getElementById("f-aq").value); const l = Q.meds.filter((m) => !f || norm(m[0]).includes(f));
      ligaCSV("csv-aq", Q.meds, l, "aquisicoes_medicamentos.csv", (m) => [m[0], m[3].join(", "), ...as.map((a) => m[1][a] || 0), m[2], m[4], m[5]], ["Medicamento", "Unidades", ...as.map((a) => (a === "2026" ? "2026 (parcial)" : a)), "Quantidade total", "Lab. oficial", "PDP"]);
      document.getElementById("tab-aq").innerHTML = `${tabela(["Medicamento", "Unidade", ...as.map((a) => (a === "2026" ? "2026*" : a)), "Total"], l.map((m) => [`<a class="quebra" href="${hrefCompra(m[0])}">${esc(m[0])}</a>` + (m[5] ? ' <span class="badge b-p">PDP</span>' : ""), m[3].join(", "), ...as.map((a) => (m[1][a] ? compacto(m[1][a]) : "—")), `R$ ${compacto(sum(m[1]))}`]), as.map((_, k) => k + 2).concat([as.length + 2]))}<p class="e">${n(l.length)} medicamentos${f ? " na busca" : ""}. Valores em R$. O CSV traz todos os da lista${f ? " filtrada" : ""}.</p>`;
    };
    document.getElementById("f-aq").oninput = () => desenha(); desenha();
    if (volta) { const t = document.querySelector("#tab-aq table"); if (t) { t.dataset.pg = volta.pg || "1"; t.dataset.pp = volta.pp || "10"; } paginaTabelas(el); if (volta.y) setTimeout(() => scrollTo(0, volta.y), 80); }
  }
  const hrefCompra = (nome) => `#/compra/${encodeURIComponent(nome)}`;
  function pgCompra(nome) {
    const Q = B.aquisicoes; const i = Q ? Q.meds.findIndex((x) => x[0] === nome) : -1;
    if (i < 0) return pgNaoEncontrado();
    const m = Q.meds[i], as = Q.anos, lb = (a) => (a === "2026" ? "2026*" : a), tv = sum(m[1]);
    const comValor = as.filter((a) => m[1][a]); const [pico] = comValor.slice().sort((a, b) => m[1][b] - m[1][a]);
    const rank = Q.meds.slice().sort((x, y) => sum(y[1]) - sum(x[1])).findIndex((x) => x[0] === nome) + 1;
    const ceaf = (B.medicamentos || []).filter((x) => x.compra && (x.compra.itens || []).includes(nome));
    const it = [{q: "Valor contratado", a: `<b>${reais(tv)}</b> de ${as[0]} a ${as[as.length - 1]}.`, e: `É o ${n(rank)}º de ${n(Q.meds.length)} medicamentos em valor.${pico ? ` Maior ano: ${lb(pico)}, com ${reais(m[1][pico])}.` : ""}`},
      {q: "Quem comprou", a: m[3].length ? `<b>${m[3].map((u) => esc(UNID[u] || u)).join(", ")}</b>.` : "Unidade requisitante não informada.", e: [m[4] ? "Tem compra de laboratório oficial." : "", m[5] ? "Tem item de PDP." : ""].filter(Boolean).join(" ") || "Sem compra de laboratório oficial nem PDP."}];
    if (m[2] > 0) it.push({q: "Quantidade e preço médio", a: `<b>${n(m[2])}</b> unidades farmacêuticas contratadas.`, e: `Preço médio de R$ ${n(tv / m[2], tv / m[2] < 100 ? 2 : 0)} por unidade (valor total ÷ quantidade).`});
    const per = `${as[0]} a ${as[as.length - 1]} (${as[as.length - 1]} parcial)`;
    main.innerHTML = `<div class="trilha"><a href="#/dep/DAF/aquisicoes/medicamentos">Aquisições</a> › Medicamento</div><div class="sec-kicker">AQUISIÇÕES - MEDICAMENTO</div><h1 class="titulo-pagina">${esc(titulo(nome))}</h1>
      <div class="cab-secao cab-resumo"><h2>Compras centralizadas</h2><p>${ico("calendar-alt", "p")}${per}, por ano de assinatura do contrato</p></div>
      <section class="kpis kpis-3 kpis-res">
        ${kpiRes({ic: ico("hand-holding-usd"), prog: "Valor contratado", v: reais(tv), per: `${n(rank)}º de ${n(Q.meds.length)} medicamentos em valor${pico ? `. Pico em ${lb(pico)}: ${reais(m[1][pico])}` : ""}`, f: "aquis", info: "Soma dos contratos assinados no período. Não é execução financeira nem dispensação."})}
        ${kpiRes({ic: ico("boxes"), prog: "Quantidade e preço médio", v: m[2] > 0 ? n(m[2]) : "—", per: m[2] > 0 ? `unidades farmacêuticas. Preço médio: R$ ${n(tv / m[2], tv / m[2] < 100 ? 2 : 0)} por unidade (valor total ÷ quantidade)` : "Quantidade não informada", f: "aquis", info: "Mesmo período do valor. O preço médio divide o valor total pela quantidade total."})}
        ${kpiRes({ic: ico("building"), prog: "Quem comprou", v: `<span class="v-txt">${m[3].length ? m[3].map((u) => esc(u)).join(", ") : "Não informado"}</span>`, per: m[3].length ? m[3].map((u) => esc(UNID[u] || u)).join(", ") : "Unidade requisitante não informada", extra: [m[4] ? '<span class="tag-aviso">Laboratório oficial</span>' : "", m[5] ? '<span class="tag-aviso">Item de PDP</span>' : ""].join(""), f: "aquis"})}
      </section>
      <section class="grid2">${cardWrap(`<div class="kind"><span>VALOR CONTRATADO POR ANO</span><span class="d">${fonteTxt("aquis")}</span></div>${barras(as.map((a) => [lb(a), m[1][a] || 0]), {fmt: reais, eixo: (v) => (v ? reais(v) : "0")})}<p class="e">${as[as.length - 1]} é parcial, até a data da consulta. Ano sem contrato aparece como zero no gráfico e como “—” na tabela.</p>`)}
      ${cardWrap(`<div class="kind"><span>VALOR CONTRATADO POR ANO - ${as[0]} A ${as[as.length - 1]} (${as[as.length - 1]} PARCIAL)</span><span class="d">${fonteTxt("aquis")}</span></div>${tabela(["Ano", "Valor contratado"], as.map((a) => [lb(a), m[1][a] ? reais(m[1][a]) : "—"]).concat([["<b>Total</b>", `<b>${reais(tv)}</b>`]]), [1])}`)}
      ${ceaf.length ? cardWrap(`<div class="kind"><span>APRESENTAÇÕES DO CEAF LIGADAS A ESTA COMPRA</span><span class="d">${fonteTxt("dbdmbnafar")}</span></div>${tabela(["Apresentação no CEAF", "Grupo", "Usuários 2025"], ceaf.map((x) => [`<a href="#/medicamento/${x.codigo}">${esc(titulo(x.nome))}</a>`, esc(x.grupo), n(x.serie["2025"])]), [2])}<p class="e">A ligação é feita pelo princípio ativo e pela dose. Não garante que seja a mesma apresentação, e compra não é dispensação.</p>`, "span2") : ""}</section>
      <p class="e">Fonte: ${fonteTxt("aquis")}. Valores por ano de assinatura do contrato (não é execução financeira). 2026 parcial.</p>`;
  }
  function leituraDep(dep) {
    if (dep === "DECIT") {
      const d = B.decit; const m = (k) => d[k]["2026"]; return [
        {q: "Pesquisas prioritárias fomentadas (4.01): realizado e meta de 2026", a: m("4.01").realizado >= m("4.01").previsto ? `Cumprida: <b>${n(m("4.01").realizado, 2)}%</b>, acima da meta de <b>${n(m("4.01").previsto, 0)}%</b> para 2026.` : `Ainda não: <b>${n(m("4.01").realizado, 2)}%</b> para meta de ${n(m("4.01").previsto, 0)}%.`, e: `2024: ${n(d["4.01"]["2024"].realizado, 2)}% - 2025: ${n(d["4.01"]["2025"].realizado, 2)}%.`},
        {q: "Sequências genômicas completas geradas (4.02): realizado e meta de 2026", a: m("4.02").realizado >= m("4.02").previsto ? `Cumprida: <b>${n(m("4.02").realizado)}</b> sequências, acima da meta de <b>${n(m("4.02").previsto)}</b> para 2026.` : `Está em <b>${n(m("4.02").realizado / m("4.02").previsto * 100, 1)}%</b> da meta: faltam <b>${n(m("4.02").previsto - m("4.02").realizado)}</b> sequências.`, e: `${n(m("4.02").realizado)} realizadas até outubro (acumulado), para uma meta de ${n(m("4.02").previsto)}.`, w: `Indicador de periodicidade bimestral no SIPLAM. Último período informado: acumulado ${PER_DECIT} de 2026.`},
        {q: "Estudos secundários ofertados (4.03): realizado e meta de 2026", a: `Está em <b>${n(m("4.03").realizado / m("4.03").previsto * 100, 1)}%</b> da meta: faltam <b>${n(m("4.03").previsto - m("4.03").realizado)}</b> estudos.`, e: `${n(m("4.03").realizado)} realizados até outubro (acumulado), para uma meta de ${n(m("4.03").previsto)}.`}];
    }
    if (dep === "DGITS") {
      const g = B.dgits; const mc = (a) => g.DGITS_CONTRIB[a] / g.DGITS_CP[a]; return [
        {q: "Tecnologias avaliadas pela Conitec por ano", a: `Sim. <b>${n(g.DGITS_TEC["2025"])} tecnologias</b> avaliadas em 2025, <b>${sinal(pct(g.DGITS_TEC["2025"], g.DGITS_TEC["2024"]), 0)}</b> sobre 2024.`, e: `Recomendações publicadas: de ${n(g.DGITS_REC["2024"])} para ${n(g.DGITS_REC["2025"])} (${sinal(pct(g.DGITS_REC["2025"], g.DGITS_REC["2024"]), 0)}).`, w: "Informação em validação: as contagens feitas a partir das páginas públicas da Conitec diferem desta série em alguns anos. O DGITS está conferindo quais anos e qual série vale como oficial."},
        {q: "Contribuições por consulta pública da Conitec", a: `Cada consulta pública recebeu, em média, <b>${n(mc("2025"), 0)} contribuições</b> em 2025, contra ${n(mc("2022"), 0)} em 2022.`, e: `Contribuições: de ${n(g.DGITS_CONTRIB["2022"] / 1000, 1)} mil para ${n(g.DGITS_CONTRIB["2025"] / 1000, 1)} mil (${sinal(pct(g.DGITS_CONTRIB["2025"], g.DGITS_CONTRIB["2022"]), 0)}). Isso não mede pessoas distintas.`},
        {q: "Chamadas públicas com participação de pacientes", a: `Mais que <b>dobrou</b> o número de chamadas: de ${n(g.DGITS_PAC["2022"])} chamadas públicas em 2022 para <b>${n(g.DGITS_PAC["2025"])}</b> em 2025.`, e: `${["2022", "2023", "2024", "2025"].map((a) => n(g.DGITS_PAC[a])).join(", ")}.`, w: "Número de chamadas, não de participantes efetivos. Série anual recebida do DGITS."},
        {f: "conitec", ref: "posição em 29/10/2026", q: "Protocolos clínicos (PCDT) na Conitec: posição atual", a: `<b>${n(B.conitec["7"].posicao)}</b> em elaboração, <b>${n(B.conitec["8"].posicao)}</b> em atualização, <b>${n(B.conitec["9"].posicao)}</b> em análise e <b>${n(B.conitec["10"].posicao)}</b> em tramitação.`, e: "Contagem de documentos (PCDT, Diretrizes e Protocolos de Uso) na posição do painel da Conitec.", w: "Em 2026 o indicador de PCDT passou a ser medido como contagem; nos anos anteriores era percentual. Por isso os valores não são ligados numa mesma série."}];
    }
    if (dep === "DECIS") {
      const ids = B.indicadores.filter((i) => i.dep === "DECIS"); const com = ids.filter((i) => i.situacao === "com_dados").length, par = ids.filter((i) => i.situacao === "parcial").length;
      return [{q: "Situação dos indicadores do DECIS", a: `<b>${com}</b> com dados completos, <b>${par}</b> com dados parciais e <b>${ids.length - com - par}</b> sem dados, de ${ids.length}.`, e: "O resultado parcial é a participação de itens de PDP nas compras: falta identificar os produtos em fase III conforme a ficha oficial. Os demais estão sem dados disponíveis."},
        {q: "O que falta", a: "Confirmar para cada indicador <b>valor, unidade, período, fonte e definição</b>.", e: "A ordem de prioridade deve ser definida com o DECIS."}];
    }
    return [];
  }
  const ICO_PARCIAL = ICO_SIT.parcial;
  function kpisSituacao(inds, com, par, sem) {
    const t = inds.length || 1; const barra = (q, c) => `<div class="sit-trk" aria-hidden="true"><i class="${c}" style="width:${q / t * 100}%"></i></div>`;
    return `<section class="kpis kpis-4 kpis-res kpis-sit">
      ${kpiRes({ic: ico("clipboard-list"), prog: "Indicadores", v: n(inds.length), per: "no catálogo", extra: barra(inds.length, "s-tot"), info: "Indicadores deste departamento no catálogo do painel."})}
      ${kpiRes({ic: ico("clipboard-check"), prog: "Com dados completos", v: n(com.length), per: `de ${inds.length}`, extra: barra(com.length, "s-ok"), info: "Indicadores com valor, período e fonte disponíveis."})}
      ${kpiRes({ic: ICO_PARCIAL, prog: "Com dados parciais", v: n(par.length), per: `de ${inds.length}`, extra: barra(par.length, "s-par"), info: "Há dado, mas falta parte da informação ou a interpretação precisa ser confirmada."})}
      ${kpiRes({ic: ico("clock"), prog: "Aguardando dados", v: n(sem.length), per: `de ${inds.length}`, extra: barra(sem.length, "s-sem"), info: "Nenhum dado recebido pelo painel. Não significa resultado zero."})}</section>`;
  }
  function pgDep(dep) {
    if (!DEPS[dep]) return pgNaoEncontrado(); filtros(null, "");
    const inds = B.indicadores.filter((i) => i.dep === dep); const com = inds.filter((i) => i.situacao === "com_dados"), par = inds.filter((i) => i.situacao === "parcial"), sem = inds.filter((i) => i.situacao === "sem_dados");
    const cartoesDe = (l) => l.map((i) => {
      const x = serieInd(i); if (!x) return "";
      return `<a class="ind-card" href="#/indicador/${i.id}"><div class="dep-k">${i.id}</div><h3>${esc(i.nome)}</h3>${!nulo(x.valor) ? `<div class="v">${n(x.valor, x.unid === "%" ? 2 : 0)}${x.unid || ""}</div><div class="s">${esc(x.ref || "")}</div>` : `<p class="s" style="font-size:13px;line-height:1.5">${esc(x.nota || "Detalhamento em tabela.")}</p><span class="dep-mais lk" style="margin-top:auto">Ver detalhamento</span>`}${x.serie ? miniBarras(x.serie) : ""}</a>`;
    }).join("");
    const cartoes = cartoesDe(com);
    const listaPend = (tit) => cardWrap(`<div class="kind"><span>${tit}</span><a href="#/catalogo?dep=${dep}" class="d lk">ver no catálogo</a></div>${tabela(["ID", "Indicador", "Situação", "Observação"], [...par, ...sem].map((i) => [`<a href="#/indicador/${i.id}">${i.id}</a>`, esc(i.nome), statusInd(i), `<small>${esc(i.obs)}</small>`]))}`);
    const cab = `<div class="trilha"><a href="#/">Visão estratégica</a> › Departamento</div><div class="sec-kicker">${dep}</div><h1 class="titulo-pagina">${esc(DEPS[dep])}</h1>${kpisSituacao(inds, com, par, sem)}`;
    if (dep === "DECIT") {
      const d26 = Object.keys(DECNOME).map((k) => B.decit[k]["2026"]); const ok = d26.filter((m) => m.realizado >= m.previsto).length;
      main.innerHTML = `${cab}
      <section class="grid2">${cardWrap(`<div class="kind"><span>METAS DO SIPLAM - 2026</span><span class="d">${fonteTxt("siplam")}</span></div><p class="meta-res"><b>${ok} das ${d26.length} metas</b> já alcançadas no acumulado ${PER_DECIT} de 2026.</p>${blocoDecit()}`, "span2")}
      ${blocoSimDecit()}</section>
      ${com.length ? `<div class="sec-kicker" style="margin-top:8px">INDICADORES COM DADOS</div><section class="ind-grid">${cartoes}</section>` : ""}
      ${par.length + sem.length ? listaPend(par.length ? "PARCIAIS E AGUARDANDO DADOS" : `AGUARDANDO DADOS (${sem.length})`) : ""}`;
      return;
    }
    if (dep === "DGITS") {
      const anual = com.filter((i) => !String(i.dado).startsWith("conitec:"));
      main.innerHTML = `${cab}
      <div class="cab-secao cab-resumo"><h2>Produção anual da Conitec</h2><p>${ico("calendar-alt", "p")}Anos encerrados, 2022 a 2025 - ${fonteTxt("dgits")}</p></div>
      <div class="aviso-curto aviso-info" role="note">${ico("info-circle")}<div><span class="tag-aviso">${ICO_PARCIAL}Em validação</span> As contagens feitas a partir das páginas públicas da Conitec diferem desta série em alguns anos. O DGITS está conferindo quais anos e qual série vale como oficial. Contribuições não medem pessoas distintas, e chamadas públicas contam chamadas, não participantes.</div></div>
      <section class="ind-grid">${cartoesDe(anual)}</section>
      <div class="cab-secao cab-resumo"><h2>Situação dos processos de PCDT</h2><p>${ico("calendar-alt", "p")}Posição em 29/10/2026, sem série histórica - ${fonteTxt("conitec")}</p></div>
      <div class="aviso-curto aviso-info" role="note">${ico("info-circle")}<div>Em 2026 o acompanhamento dos PCDTs passou a ser uma contagem de documentos; antes era um percentual. Por isso a posição atual não é ligada à série anual, nem somada a ela.</div></div>
      <section class="grid2">${blocoPosConitec()}${par.length + sem.length ? listaPend(par.length ? `DADOS PARCIAIS (${par.length})` : `AGUARDANDO DADOS (${sem.length})`) : ""}</section>`;
      return;
    }
    if (dep === "DECIS") { main.innerHTML = `${cab}${blocoDecis(par, sem)}`; return; }
    const extra = dep === "DAF" ? cardWrap(`<div class="kind"><span>FARMÁCIA POPULAR POR MÊS</span><span class="d">${fonteTxt("oracle")}</span></div>${serieMensal(B.pfpb_mensal)}`) + cardWrap(`<div class="kind"><span>CESAF - UNIDADES DE MEDICAMENTOS ENVIADAS POR PROGRAMA - JUL–SET/2026</span><span class="d">${fonteTxt("cesaf")}</span></div>${barrasH(Object.entries(B.cesaf).sort((a, b) => b[1].unidades - a[1].unidades).map(([k2, x]) => [titulo(k2), x.unidades, `${n(x.tratamentos, 0)} tratamentos`]))}`) : "";
    main.innerHTML = `${cab}
      ${leitura(leituraDep(dep), {f: null})}
      ${extra ? `<section class="grid2">${extra}</section>` : ""}
      ${com.length ? `<div class="sec-kicker" style="margin-top:8px">INDICADORES COM DADOS</div><section class="ind-grid">${cartoes}</section>` : ""}
      ${par.length + sem.length ? listaPend("PARCIAIS E AGUARDANDO DADOS") : ""}`;
  }
  const GRUPOS_DECIS = [
    ["Projetos e instrumentos do Complexo Econômico-Industrial da Saúde", ["SCTIE-085", "SCTIE-086", "SCTIE-087", "SCTIE-088", "SCTIE-089", "SCTIE-090"]],
    ["Análises técnicas de PDP e projetos", ["SCTIE-091", "SCTIE-100"]],
    ["Transferência de tecnologia", ["SCTIE-092", "SCTIE-093"]],
    ["PDP: fases, tempos e instrumentos", ["SCTIE-094", "SCTIE-095", "SCTIE-096", "SCTIE-097", "SCTIE-098", "SCTIE-099"]],
    ["PDP: resultados para o SUS", ["SCTIE-119", "SCTIE-120", "SCTIE-121", "SCTIE-123", "SCTIE-124", "SCTIE-125"]],
  ];
  function blocoDecis(par, sem) {
    const usados = new Set(GRUPOS_DECIS.flatMap((g) => g[1]));
    const grupos = GRUPOS_DECIS.map(([t, ids]) => [t, sem.filter((i) => ids.includes(i.id))]).filter((g) => g[1].length);
    const resto = sem.filter((i) => !usados.has(i.id)); if (resto.length) grupos.push(["Outros", resto]);
    const p118 = par.map((i) => cardWrap(`<div class="kind"><span>${i.id} - ${esc(i.nome)}</span></div>
      <p class="dec-acoes">${statusInd(i)}<a href="#/dep/DAF/aquisicoes/labof">Ver nas Aquisições ${ICO_SETA}</a><a href="#/indicador/${i.id}">Ver ficha ${ICO_SETA}</a></p><p class="dec-obs">${esc(i.obs)}</p>`, "dec-destaque")).join("");
    const lista = grupos.map(([t, l], k) => `<details class="dec-grupo" data-ids="${l.map((i) => i.id).join(" ")}"><summary><span class="dg-t">${esc(t)}</span><span class="dg-n">${pl(l.length, "indicador", "indicadores")}</span></summary><ul class="grupo-ind">${l.map((i) => `<li id="dec-${i.id}"><a href="#/indicador/${i.id}">${i.id}</a> ${esc(i.nome)}</li>`).join("")}</ul></details>`).join("");
    return `${p118}${cardWrap(`<div class="kind"><span>AGUARDANDO DADOS POR ASSUNTO</span></div><p class="meta-res"><b>${pl(sem.length, "indicador", "indicadores")}</b> em ${pl(grupos.length, "assunto", "assuntos")}. Abra um assunto para ver os códigos.</p>
      <div class="dec-ferr"><label class="tb-busca">${TB_ICO.busca}<input type="search" id="dec-q" placeholder="Localizar código (ex.: SCTIE-094)" aria-label="Localizar indicador por código ou nome"></label><button type="button" class="top-mais" id="dec-todos" aria-expanded="false">Abrir todos</button><a class="top-mais" href="#/catalogo?dep=DECIS">Ver no catálogo ${ICO_SETA}</a></div>
      <p class="tb-vazio" id="dec-vazio" role="status" hidden></p>
      ${lista}
      <p class="e">Nenhum destes indicadores recebeu dados até ${esc(B.gerado_em)}. Para cada um falta confirmar valor, unidade, período, fonte e definição. Os grupos seguem o assunto da ficha; a ordem de prioridade deve ser definida com o DECIS.</p>`)}`;
  }
  document.addEventListener("input", (ev) => {
    if (ev.target.id !== "dec-q") return;
    const q = norm(ev.target.value.trim()); const vz = document.getElementById("dec-vazio"); let achou = 0;
    document.querySelectorAll(".dec-grupo").forEach((g) => {
      let tem = 0; g.querySelectorAll("li").forEach((li) => { const ok = !q || norm(li.textContent).includes(q); li.hidden = !ok; if (ok) tem++; });
      g.hidden = !tem; g.open = !!q && tem > 0; achou += tem;
    });
    if (vz) { vz.hidden = achou > 0; vz.textContent = achou ? "" : `Nenhum indicador encontrado para “${ev.target.value.trim()}”.`; }
  });
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest("#dec-todos"); if (!b) return;
    const abrir = b.getAttribute("aria-expanded") !== "true";
    document.querySelectorAll(".dec-grupo").forEach((g) => { g.open = abrir; });
    b.setAttribute("aria-expanded", abrir); b.textContent = abrir ? "Fechar todos" : "Abrir todos";
  });


  function pgBusca(q, tipoPedido) {
    const tipo = TIPOS.includes(tipoPedido) ? tipoPedido : "Tudo"; filtros(tipo, q); campo.value = q;
    let rs = q ? buscar(q) : (tipo === "Lugar" ? INDICE.filter((i) => i.tipo === "Lugar") : []);
    const cont = {}; rs.forEach((r) => (cont[r.tipo] = (cont[r.tipo] || 0) + 1));
    if (tipo !== "Tudo") rs = rs.filter((r) => r.tipo === tipo);
    const lugar = rs.find((r) => r.tipo === "Lugar" && norm(q) && (norm(r.t) === norm(q) || r.sub.startsWith(`${q.toUpperCase()} `)));
    if (lugar && tipo === "Tudo" && !rs.some((r) => r.mun && norm(r.mun.nome) === norm(q))) {
      location.replace(lugar.href); return;
    }
    const itemRes = (r) => `<a class="res" href="${r.href}"><span class="res-tipo t-${norm(r.tipo)}">${esc(r.tipo)}</span><span class="res-t">${esc(r.t)}</span><span class="res-sub">${esc(r.sub)}</span>${r.sit ? badgeSit[r.sit] : ""}${r.m && r.m.serie["2025"] ? `<span class="res-n">${n(r.m.serie["2025"])} usuários em 2025</span>` : ""}</a>`;
    main.innerHTML = `<div class="sec-kicker">RESULTADOS</div><h1 class="titulo-pagina">${q ? `Resultados para “${esc(q)}”` : "Todos os estados"}</h1>
      ${rs.length ? `<p class="sub busca-total">${pl(rs.length, "resultado", "resultados")}${tipo !== "Tudo" ? ` em ${(TIPO_PL[tipo] || [tipo, tipo])[1]}` : ""}</p>${tipo === "Tudo" && Object.keys(cont).length > 1 ? `<nav class="busca-grupos" aria-label="Ir para um tipo de resultado">${Object.entries(cont).map(([t, c]) => `<a href="#/busca?q=${encodeURIComponent(q)}&tipo=${encodeURIComponent(t)}"><b>${n(c)}</b> ${c === 1 ? (TIPO_PL[t] || [t])[0] : (TIPO_PL[t] || [t, t])[1]}</a>`).join("")}</nav>` : ""}` : `<div class="vazio-cat" role="status"><p><b>Nenhum resultado para “${esc(q)}”.</b></p><p class="e">Confira a grafia ou tente outro termo, como o nome de um estado, um medicamento, um programa ou um código SCTIE.</p><p><a class="b2" href="#/busca?q=">Limpar a busca</a> <a href="#/catalogo">Ver o catálogo</a></p></div>`}
      <div class="lista-res">${rs.slice(0, 60).map(itemRes).join("")}</div>
      ${rs.length > 60 ? `<p class="sub" id="busca-conta">Mostrando 60 de ${n(rs.length)}.</p><button type="button" class="b2" id="busca-mais">Mostrar mais ${n(Math.min(60, rs.length - 60))}</button>` : ""}`;
    if (rs.length > 60) {
      let ja = 60; const bm = document.getElementById("busca-mais");
      bm.onclick = () => {
        document.querySelector(".lista-res").insertAdjacentHTML("beforeend", rs.slice(ja, ja + 60).map(itemRes).join("")); ja = Math.min(rs.length, ja + 60);
        document.getElementById("busca-conta").textContent = `Mostrando ${n(ja)} de ${n(rs.length)}.`;
        if (ja >= rs.length) bm.remove(); else bm.textContent = `Mostrar mais ${n(Math.min(60, rs.length - ja))}`;
      };
    }
  }

  // ---------- dados do estado: PCDTs, medicamentos, CESAF e os 100 indicadores ----------
  const PREP = {AC: "no", AL: "em", AP: "no", AM: "no", BA: "na", CE: "no", DF: "no", ES: "no", GO: "em", MA: "no", MT: "em", MS: "em", MG: "em", PA: "no", PB: "na", PR: "no", PE: "em", PI: "no", RJ: "no", RN: "no", RS: "no", RO: "em", RR: "em", SC: "em", SP: "em", SE: "em", TO: "no"};
  const noUF = (u) => `${PREP[u] || "em"} ${esc(B.uf[u].nome)}`;
  function valorIndUF(i, u) {
    const U = B.uf[u], d = i.dado || "", c25 = (U.ceaf || {})["2025"];
    const r = (v, ref, fmt = n) => ({tipo: "uf", v: fmt(v), ref});
    if (d === "pfpb_pessoas") return r(U.pfpb_2025, "2025");
    if (d === "absorventes") return r(U.abs_2026, `2026, ${PER_BOL.replace("/2026", "")}`);
    if (d.startsWith("ceaf:") && c25) return r(c25[d.slice(5)], `2025${c25.conflito ? " - A conferir" : ""}`);
    if (d === "municipios" || d === "municipios_uf") return r(U.mun_com_farmacia, `de ${U.mun_total} - ${B.lista.data}`);
    if (d === "farmacias") return r(U.farmacias, B.lista.data);
    if (d === "farmacias_municipio") return r(MUN.filter((x) => x.uf === u && x.farm).length, "municípios com farmácia");
    if (d === "municipios_regiao") return r(UFS.filter((x) => B.uf[x].regiao === U.regiao).reduce((s2, x) => s2 + B.uf[x].mun_com_farmacia, 0), `região ${U.regiao}`);
    if (d === "ceaf_pcdt" || d === "ceaf_pcdt_uf") return r(PCDT.filter((x) => ((x.uf[u] || {})["2025"] || 0) > 0).length, "PCDTs com usuários em 2025");
    if (d === "ceaf_pcdt_med") return {tipo: "br"};
    if (d === "pdm_mun" && B.pdm_mun) {
      const ms = Object.keys(B.pdm_mun).sort(), ul = ms[ms.length - 1]; return r((B.pdm_mun[ul][u] || 0) / U.mun_total * 100, `dos municípios - ${MES[+ul.slice(5) - 1]}/${ul.slice(0, 4)}`, (v) => `${n(v, 1)}%`);
    }
    if (d === "qualifar" && B.qualifar) return r(B.qualifar.uf[u] || 0, `de ${U.mun_total} municípios - habilitados até 2019`);
    if (d === "ceaf_med_uf") return r(B.medicamentos.filter((m) => ((m.uf || {})[u] || {})["2025"]).length, "medicamentos com usuários em 2025");
    if (d === "ceaf_medicamento") return r(B.medicamentos.filter((m) => ((m.uf || {})[u] || {})["2025"]).length, "medicamentos com usuários em 2025");
    if (d.startsWith("cesaf:") && B.cesaf_det) {
      const x = (B.cesaf_det.uf[u] || {})[d.slice(6)]; return x ? r(x[0], "jul–set/2026", (v) => n(v, 0)) : {tipo: "uf", v: "0", ref: "jul–set/2026"};
    }
    if (/^(aq:|decit:|dgits:|cond:)/.test(d)) return {tipo: "br"};
    return {tipo: i.situacao === "com_dados" ? "br" : "sem"};
  }
  function blocoEstado(u) {
    const U = B.uf[u], nome = esc(U.nome), pU = pop(u), popBR = UFS.reduce((s2, x) => s2 + pop(x), 0);
    // PCDTs
    const pc = PCDT.map((x) => ({x, q: ((x.uf[u] || {})["2025"]) || 0, br: (x.br["2025"] || [0])[0]})).filter((o) => o.q > 0).sort((a, b) => b.q - a.q);
    const rel = (o) => (o.q / pU) / (o.br / popBR); const grandes = pc.filter((o) => o.br >= 5000); const [acima] = grandes.slice().sort((a, b) => rel(b) - rel(a)), [abaixo] = grandes.slice().sort((a, b) => rel(a) - rel(b));
    // medicamentos
    const md = B.medicamentos.map((m) => ({m, q: ((m.uf || {})[u] || {})["2025"] || 0})).filter((o) => o.q > 0).sort((a, b) => b.q - a.q);
    // CESAF
    const cz = (B.cesaf_det && B.cesaf_det.uf[u]) || {}; const cesT = Object.values(cz).reduce((s2, v) => s2 + v[0], 0); const cesBR = Object.values(B.cesaf).reduce((s2, v) => s2 + v.tratamentos, 0);
    // indicadores
    const vals = B.indicadores.map((i) => ({i, r: valorIndUF(i, u)})); const nUF = vals.filter((o) => o.r.tipo === "uf").length, nBR = vals.filter((o) => o.r.tipo === "br").length;
    const it = [];
    if (pc.length) it.push({f: "dbdmbnafar", ref: "2025", q: `PCDT com mais usuários ${noUF(u)}`, a: `<b>${esc(pc[0].x.t)}</b>: ${n(pc[0].q)} usuários em 2025.`, e: `${pc.length} protocolos com usuários no estado.`});
    if (acima && abaixo) {
      const nAcima = grandes.filter((o) => rel(o) >= 1).length;
      it.push({f: "dbdmbnafar", ref: "2025", q: "Acesso aos PCDTs comparado ao Brasil", a: nAcima ? `<b>${nAcima} de ${grandes.length}</b> protocolos ficam acima da taxa nacional; o mais alto é <b>${esc(acima.x.t)}</b> (${n(rel(acima), 1)} vezes).` : `<b>Todos abaixo</b> da taxa nacional. O mais próximo é <b>${esc(acima.x.t)}</b>, com ${n(rel(acima) * 100, 0)}% da taxa nacional.`,
        e: `Mais distante: ${esc(abaixo.x.t)}, com ${rel(abaixo) < 0.01 ? "quase nenhum usuário" : `${n(rel(abaixo) * 100, 0)}% da taxa nacional`}. Considera PCDTs com 5 mil+ usuários no país, por habitante.`});
    }
    if (cesT) it.push({f: "cesaf", ref: "jul–set/2026", q: "CESAF no estado", a: `<b>${n(cesT, 0)}</b> tratamentos equivalentes de julho a setembro de 2026: ${n(cesT / cesBR * 100, 1)}% do país.`, e: `O estado tem ${n(pU / popBR * 100, 1)}% da população. Maior programa: ${esc(titulo(Object.entries(cz).sort((a, b) => b[1][0] - a[1][0])[0][0]))}.`});
    it.push({f: null, q: "Indicadores com valor para o estado", a: `<b>${nUF} de ${B.indicadores.length}</b>.`, e: `${nBR} existem só para o Brasil (compras centralizadas, Conitec, metas do DECIT, condições do Farmácia Popular) e ${B.indicadores.length - nUF - nBR} ainda não têm dados.`});
    const tagTipo = {uf: '<span class="badge b-ok">Valor do estado</span>', br: '<span class="badge b-p">Só Brasil</span>', sem: '<span class="badge b-no">Sem dados</span>'};
    return `<div class="sec-kicker" style="margin-top:22px">NESTE ESTADO - CEAF, CESAF E INDICADORES</div>${leitura(it)}
      <section class="grid2">
        ${pc.length ? cardWrap(`<div class="kind"><span>PCDTs COM MAIS USUÁRIOS - 2025</span><span class="d">${fonteTxt("pcdt")}</span></div>${AVISO_PCDT}<div class="bh-largo">${barrasH(pc.slice(0, 10).map((o) => [o.x.t, o.q, `${n(rel(o) * 100, 0)}% da taxa do Brasil`, `#/pcdt/${o.x.id}`]))}</div>`) : ""}
        ${md.length ? cardWrap(`<div class="kind"><span>MEDICAMENTOS DO CEAF COM MAIS USUÁRIOS - 2025</span><span class="d">${fonteTxt("dbdmbnafar")}</span></div><div class="bh-largo">${barrasH(md.slice(0, 10).map((o) => [titulo(o.m.nome), o.q, esc(o.m.grupo), `#/medicamento/${o.m.codigo}`]))}</div>`) : ""}
        ${cesT ? cardWrap(`<div class="kind"><span>CESAF - TRATAMENTOS EQUIVALENTES - JUL–SET/2026</span><span class="d">${fonteTxt("cesaf")}</span></div>${barrasH(Object.entries(cz).sort((a, b) => b[1][0] - a[1][0]).map(([p2, v]) => [titulo(p2), v[0], `${n(v[0] / B.cesaf[p2].tratamentos * 100, 1)}% do país - ${n(v[1])} unidades`, `#/cesaf/${encodeURIComponent(p2)}`]), (v) => n(v, 0))}`, "span2") : ""}
        ${cardWrap(`<div class="kind"><span>INDICADORES NESTE ESTADO</span><span class="d">${nUF} com valor do estado</span></div>
          <div class="filtro-mun"><select id="f-ind-uf" aria-label="Filtrar"><option value="">Todos (${B.indicadores.length})</option><option value="uf">Valor do estado (${nUF})</option><option value="br">Só Brasil (${nBR})</option><option value="sem">Sem dados (${B.indicadores.length - nUF - nBR})</option></select></div>
          <div id="tab-ind-uf" data-uf="${u}"></div>`, "span2")}
      </section>`;
  }
  function desenhaIndUF() {
    const el = document.getElementById("tab-ind-uf"); if (!el) return; const u = el.dataset.uf; const f = document.getElementById("f-ind-uf").value;
    const tagTipo = {uf: '<span class="badge b-ok">Valor do estado</span>', br: '<span class="badge b-p">Só Brasil</span>', sem: '<span class="badge b-no">Sem dados</span>'};
    const l = B.indicadores.map((i) => ({i, r: valorIndUF(i, u)})).filter((o) => !f || o.r.tipo === f).sort((a, b) => "ubs".indexOf(a.r.tipo[0]) - "ubs".indexOf(b.r.tipo[0]));
    el.innerHTML = tabela(["ID", "Indicador", "Neste estado", "Valor", "Referência"], l.map(({i, r}) => [`<a href="#/indicador/${i.id}">${i.id}</a>`, esc(i.nome), tagTipo[r.tipo], r.v ? `<b>${r.v}</b>` : "—", r.ref ? `<small>${esc(r.ref)}</small>` : ""]), [3]);
  }
  document.addEventListener("change", (ev) => {
    if (ev.target.id === "f-ind-uf") desenhaIndUF();
  });
  // ---------- Previsões: estimativas estatísticas, nunca dado oficial ----------
  // Resolve o sistema linear A x = b (eliminação de Gauss com pivô parcial).
  function resolveLin(A, b) {
    const k = b.length; const M = A.map((l, i) => [...l, b[i]]);
    for (let c = 0; c < k; c++) {
      let pv = c;
      for (let r = c + 1; r < k; r++) {
        if (Math.abs(M[r][c]) > Math.abs(M[pv][c])) pv = r;
      }
      [M[c], M[pv]] = [M[pv], M[c]];
      for (let r = 0; r < k; r++) {
        if (r === c) continue;
        const f = M[r][c] / M[c][c];
        for (let j = c; j <= k; j++) M[r][j] -= f * M[c][j];
      }
    }
    return M.map((l, i) => l[k] / l[i]);
  }
  // Holt-Winters aditivo com tendência amortecida (sazonalidade de 12 meses).
  function holtWinters(y, h, [a, b, g, phi]) {
    const m = 12; const media = (l) => l.reduce((s2, v) => s2 + v, 0) / l.length;
    let nv = media(y.slice(0, m)), tend = (media(y.slice(m, 2 * m)) - nv) / m, sse = 0; const sz = y.slice(0, m).map((v) => v - nv);
    for (let i = m; i < y.length; i++) {
      const prev = nv + phi * tend + sz[i % m]; sse += (y[i] - prev) ** 2;
      const nv0 = nv; nv = a * (y[i] - sz[i % m]) + (1 - a) * (nv + phi * tend); tend = b * (nv - nv0) + (1 - b) * phi * tend; sz[i % m] = g * (y[i] - nv) + (1 - g) * sz[i % m];
    }
    const prev = []; let d = 0;
    for (let k = 1; k <= h; k++) {
      d += phi ** k; prev.push(nv + d * tend + sz[(y.length + k - 1) % m]);
    }
    return {sse, prev};
  }
  function prevHW(y, h) {
    const G = [0.1, 0.3, 0.5, 0.7, 0.9]; let melhor = null;
    G.forEach((a) => G.forEach((b) => G.forEach((g) => [0.8, 0.9, 0.98].forEach((phi) => {
      const r = holtWinters(y, h, [a, b, g, phi]); if (!melhor || r.sse < melhor.sse) melhor = r;
    }))));
    return melhor.prev;
  }
  // Aprendizado de máquina: regressão ridge com tendência, mês do ano e os valores de 1 e 12 meses antes.
  function prevRidge(y, h, mes0) {
    const E = 1e6; const z = y.map((v) => v / E); const L = 0.5;
    const feat = (i, sr) => {
      const x = [1, i / 48, sr[i - 1], sr[i - 12]]; const mi = (mes0 + i) % 12;
      for (let k = 1; k < 12; k++) x.push(mi === k ? 1 : 0);
      return x;
    };
    const X = [], Y = [];
    for (let i = 12; i < z.length; i++) {
      X.push(feat(i, z)); Y.push(z[i]);
    }
    const p2 = X[0].length; const A = Array.from({length: p2}, (_, r) => Array.from({length: p2}, (__, c) => X.reduce((s2, x) => s2 + x[r] * x[c], 0) + (r === c && r ? L : 0)));
    const w = resolveLin(A, Array.from({length: p2}, (_, r) => X.reduce((s2, x, i) => s2 + x[r] * Y[i], 0)));
    const sr = z.slice();
    for (let k = 0; k < h; k++) {
      const x = feat(sr.length, sr); sr.push(x.reduce((s2, v, j) => s2 + v * w[j], 0));
    }
    return sr.slice(z.length).map((v) => v * E);
  }
  // Base de comparação: mesmo mês do ano anterior, corrigido pelo crescimento dos últimos 3 meses.
  function prevIngenuo(y, h) {
    const k = y.length; const soma = (l) => l.reduce((s2, v) => s2 + v, 0); const g = soma(y.slice(k - 3)) / soma(y.slice(k - 15, k - 12));
    return Array.from({length: h}, (_, j) => y[k - 12 + (j % 12)] * g);
  }
  const MODELOS = {
    hw: {nome: "Holt-Winters (estatística)", txt: "Separa nível, tendência e o padrão de cada mês do ano, dando mais peso aos meses recentes.", f: (y, h) => prevHW(y, h)},
    ml: {nome: "Regressão ridge (aprendizado de máquina)", txt: "Aprende com o histórico a relação entre cada mês, o mês anterior, o mesmo mês do ano anterior e a tendência.", f: (y, h, m0) => prevRidge(y, h, m0)},
    sn: {nome: "Mesmo mês do ano anterior (referência)", txt: "Repete o mesmo mês do ano anterior, corrigido pelo crescimento recente. Serve de régua: um modelo só vale se errar menos que ele.", f: (y, h) => prevIngenuo(y, h)}
  };
  let PREV_CACHE = null;
  function calculaPrevisao() {
    if (PREV_CACHE) return PREV_CACHE;
    const pm = B.pfpb_mensal; const y = pm.map((x) => x[1]), rot = pm.map((x) => x[0]); const H = 6, k = y.length; const mes0 = +rot[0].slice(5) - 1;
    // teste com o passado: prevê os últimos 12 meses como se ainda não existissem e mede o erro
    const err = {}; Object.keys(MODELOS).forEach((m) => (err[m] = Array.from({length: H}, () => [])));
    for (let o = k - 12; o < k; o++) {
      const hh = Math.min(H, k - o);
      Object.entries(MODELOS).forEach(([m, M]) => M.f(y.slice(0, o), hh, mes0).forEach((v, j) => err[m][j].push((y[o + j] - v) / y[o + j])));
    }
    const mape = Object.fromEntries(Object.keys(MODELOS).map((m) => {
      const t = err[m].flat(); return [m, t.reduce((s2, e) => s2 + Math.abs(e), 0) / t.length * 100];
    }));
    // um modelo só é usado se errar menos que a referência; se nenhum errar, a previsão usa a própria referência
    const [cand] = Object.keys(MODELOS).filter((m) => m !== "sn").sort((a, b) => mape[a] - mape[b]);
    const ganho = mape[cand] < mape.sn; const melhor = ganho ? cand : "sn";
    const prev = MODELOS[melhor].f(y, H, mes0);
    let dp = 0; const faixa = prev.map((v, j) => {
      const e = err[melhor][j]; dp = Math.max(dp, Math.sqrt(e.reduce((s2, x) => s2 + x * x, 0) / e.length));
      return {v, b80: [v * (1 - 1.28 * dp), v * (1 + 1.28 * dp)], b95: [v * (1 - 1.96 * dp), v * (1 + 1.96 * dp)]};
    });
    const [ua, um] = rot[k - 1].split("-").map(Number); const rotF = prev.map((_, j) => {
      const t = um - 1 + j + 1; return `${ua + Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, "0")}`;
    });
    const bt = []; for (let o = k - 12; o < k; o++) bt.push(MODELOS[melhor].f(y.slice(0, o), 1, mes0)[0]);
    const mapeH = err[melhor].map((e) => e.reduce((s2, x) => s2 + Math.abs(x), 0) / e.length * 100);
    const anosSaz = [...new Set(rot.map((r) => r.slice(0, 4)))].filter((a) => rot.filter((r) => r.startsWith(a)).length === 12);
    const sazonal = Array.from({length: 12}, (_, mm) => anosSaz.reduce((s2, a) => {
      const l = rot.map((r, i) => [r, y[i]]).filter(([r]) => r.startsWith(a)); const md = l.reduce((t, x) => t + x[1], 0) / 12; return s2 + (l[mm][1] / md - 1) * 100;
    }, 0) / anosSaz.length);
    PREV_CACHE = {y, rot, prev: faixa, rotF, mape, melhor, ganho, bt, mapeH, anosSaz, sazonal, todas: Object.fromEntries(Object.keys(MODELOS).map((m) => [m, MODELOS[m].f(y, H, mes0)]))};
    return PREV_CACHE;
  }
  const GLOSSARIO = [
    ["Análise preditiva", "Uso do histórico de dados para estimar valores futuros. Mostra o que é provável, não o que vai acontecer com certeza."],
    ["Previsão mês a mês", "Estimativa das pessoas atendidas pelo Farmácia Popular em cada um dos próximos 6 meses."],
    ["Sazonalidade", "Padrão que se repete todo ano, como fevereiro mais fraco e outubro mais forte. Os modelos mensais levam isso em conta."],
    ["Holt-Winters", "Método estatístico que separa a série em nível, tendência e padrão de cada mês do ano, dando mais peso aos meses recentes."],
    ["Regressão ridge", "Método de aprendizado de máquina que aprende com o histórico a relação entre cada mês, o mês anterior, o mesmo mês do ano anterior e a tendência."],
    ["Mesmo mês do ano anterior", "Previsão mais simples possível, usada como régua. Um modelo só é usado se errar menos que ela."],
    ["Teste com o passado", "Os modelos preveem meses que já aconteceram, usando só os dados anteriores a eles, e a previsão é comparada com o valor registrado."],
    ["Erro médio", "Diferença média, em percentual, entre o previsto e o registrado no teste com o passado. Quanto menor, melhor."],
    ["Faixa de 80% e de 95%", "Intervalo em que o valor real deve cair em 8 de cada 10 vezes (80%) ou em 19 de cada 20 (95%). A de 95% é mais larga porque é mais segura."],
    ["Tendência anual", "Linha reta traçada sobre os anos completos de um indicador e prolongada até 2027."],
    ["Confiança baixa ou média", "Média quando há 4 anos ou mais e a faixa é estreita. Baixa nos demais casos. Com poucos anos, use o número como ordem de grandeza."],
    ["Ano parcial", "Ano ainda em andamento, como 2026. Aparece nos gráficos, mas não entra no cálculo da tendência para não puxar a linha para baixo."],
    ["Projeção do DECIT", "Conta simples: o realizado de janeiro a outubro dividido por 10 e multiplicado por 12, como se o ritmo continuasse igual."]
  ];
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest && ev.target.closest("[data-ir]"); if (!b) return;
    const alvo = document.getElementById(b.dataset.ir); if (alvo) alvo.scrollIntoView({behavior: "smooth", block: "start"});
  });
  // Dica ao passar o mouse ou tocar: cada posição do eixo X guarda o título e as linhas de valor.
  const dicaAttrs = (W, x0, x1, nn, modo, dicas) => `class="graf-dica" data-w="${W}" data-x0="${x0}" data-x1="${x1}" data-n="${nn}" data-modo="${modo}" data-dica="${esc(JSON.stringify(dicas))}"`;
  function mostraDica(ev) {
    const g = ev.target.closest && ev.target.closest(".graf-dica"); if (!g) return;
    const svg = g.querySelector("svg"), r = svg.getBoundingClientRect(), k = r.width / +g.dataset.w; const x0 = +g.dataset.x0, x1 = +g.dataset.x1, nn = +g.dataset.n, col = g.dataset.modo === "col";
    const xs = (ev.clientX - r.left) / k; const i = Math.max(0, Math.min(nn - 1, col ? Math.floor((xs - x0) / (x1 - x0) * nn) : Math.round((xs - x0) / (x1 - x0) * Math.max(nn - 1, 1))));
    const px = col ? x0 + (i + 0.5) * (x1 - x0) / nn : x0 + i * (x1 - x0) / Math.max(nn - 1, 1); const L = JSON.parse(g.dataset.dica)[i]; if (!L) return;
    const gu = svg.querySelector(".dica-guia"); gu.setAttribute("x1", px); gu.setAttribute("x2", px); gu.setAttribute("visibility", "visible");
    const d = g.querySelector(".dica-box"); d.innerHTML = `<b>${esc(L.t)}</b>${L.l.map(([nm, v, cor]) => `<span><i style="background:${cor}"></i>${esc(nm)}: <strong>${esc(v)}</strong></span>`).join("")}`; d.hidden = false;
    const xp = px * k; if (xp > r.width * 0.55) {
      d.style.left = ""; d.style.right = `${r.width - xp + 12}px`;
    } else {
      d.style.right = ""; d.style.left = `${xp + 12}px`;
    }
  }
  ["pointermove", "pointerdown"].forEach((t) => document.addEventListener(t, mostraDica));
  document.addEventListener("pointerleave", (ev) => {
    const g = ev.target.closest && ev.target.closest(".graf-dica"); if (g && ev.pointerType === "mouse") {
      g.querySelector(".dica-box").hidden = true; g.querySelector(".dica-guia").setAttribute("visibility", "hidden");
    }
  }, true);
  // Gráfico principal: histórico registrado, linha prevista e faixas de 80% e 95%.
  function graficoPrevisao(P) {
    const W = 860, H = 320, pl = 56, pr = 16, pt = 46, pb = 34; const hist = P.y, rh = P.rot; const tot = hist.length + P.prev.length; const it = hist.length - P.bt.length;
    const lo0 = Math.min(...hist, ...P.bt, ...P.prev.map((x) => x.b95[0])), hi0 = Math.max(...hist, ...P.bt, ...P.prev.map((x) => x.b95[1]));
    const [, passo] = escala(hi0 - lo0, 4); const lo = Math.floor(lo0 / passo) * passo, top = Math.ceil(hi0 / passo) * passo;
    const X = (i) => pl + i * (W - pl - pr) / (tot - 1), Y = (v) => pt + (H - pt - pb) * (1 - (v - lo) / (top - lo)); const i0 = hist.length - 1;
    let g = "";
    for (let v = lo; v <= top + passo / 2; v += passo) g += `<line x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e6e6e6"/><text x="${pl - 6}" y="${Y(v) + 4}" class="eixo-y">${compacto(v)}</text>`;
    const rots = [...rh, ...P.rotF]; const xs = rots.map((r, i) => (i % (tot > 40 ? 6 : 3) === 0 ? `<text x="${X(i)}" y="${H - 14}" class="eixo">${mesTxt(r).replace("/20", "/")}</text>` : "")).join("");
    const faixa = (q) => `M${X(i0)},${Y(hist[i0])} ${P.prev.map((x, j) => `L${X(i0 + 1 + j)},${Y(x[q][1])}`).join(" ")} ${P.prev.map((x, j) => `L${X(i0 + P.prev.length - j)},${Y(P.prev[P.prev.length - 1 - j][q][0])}`).join(" ")} Z`;
    const linH = hist.map((v, i) => `${i ? "L" : "M"}${X(i)},${Y(v)}`).join(" "); const linP = `M${X(i0)},${Y(hist[i0])} ${P.prev.map((x, j) => `L${X(i0 + 1 + j)},${Y(x.v)}`).join(" ")}`;
    const ult = P.prev[P.prev.length - 1]; const linT = P.bt.map((v, j) => `${j ? "L" : "M"}${X(it + j)},${Y(v)}`).join(" ");
    const btDe = (i) => (i >= it ? P.bt[i - it] : null);
    return `<table class="sr-only"><caption>Histórico e previsão</caption><tr><th scope="col">Mês</th><th scope="col">Valor</th><th scope="col">Tipo</th></tr>${rh.map((r, i) => `<tr><th scope="row">${mesTxt(r)}</th><td>${n(hist[i])}</td><td>registrado</td></tr>`).join("")}${P.rotF.map((r, j) => `<tr><th scope="row">${mesTxt(r)}</th><td>${n(P.prev[j].v)}</td><td>previsão</td></tr>`).join("")}</table>
      <div aria-hidden="true" ${dicaAttrs(W, pl, W - pr, tot, "lin", [...rh.map((r, i) => ({t: mesTxt(r), l: [["Registrado", n(hist[i]), "#071d41"], ...(btDe(i) == null ? [] : [["Previsto 1 mês antes", n(btDe(i), 0), "#5c5c5c"], ["Diferença", `${btDe(i) - hist[i] > 0 ? "+" : ""}${n(btDe(i) - hist[i], 0)} (${n(Math.abs(btDe(i) - hist[i]) / hist[i] * 100, 1)}%)`, "#5c5c5c"]])]})), ...P.rotF.map((r, j) => ({t: `${mesTxt(r)} (previsão)`, l: [["Previsto", n(P.prev[j].v), "#c2850c"], ["Faixa 80%", `${n(P.prev[j].b80[0])} a ${n(P.prev[j].b80[1])}`, "#e0b860"], ["Faixa 95%", `${n(P.prev[j].b95[0])} a ${n(P.prev[j].b95[1])}`, "#f0d9a6"]]}))])}><svg viewBox="0 0 ${W} ${H}" class="linha">${g}${xs}
        <rect x="${X(i0)}" y="${pt}" width="${X(tot - 1) - X(i0)}" height="${H - pt - pb}" fill="#fff5c2" opacity=".5"/>
        <path d="${faixa("b95")}" fill="#c2850c" opacity=".14"/><path d="${faixa("b80")}" fill="#c2850c" opacity=".26"/>
        <path d="${linH}" fill="none" stroke="#071d41" stroke-width="2.5" stroke-linejoin="round"/><path d="${linT}" fill="none" stroke="#5c5c5c" stroke-width="1.8" stroke-dasharray="2 3"/>${P.bt.map((v, j) => `<circle cx="${X(it + j)}" cy="${Y(v)}" r="2.5" fill="#5c5c5c"/>`).join("")}<path d="${linP}" fill="none" stroke="#c2850c" stroke-width="2.5" stroke-dasharray="6 4"/>
        ${P.prev.map((x, j) => `<circle cx="${X(i0 + 1 + j)}" cy="${Y(x.v)}" r="3.5" fill="#fff" stroke="#c2850c" stroke-width="2"/>`).join("")}
        <circle cx="${X(i0)}" cy="${Y(hist[i0])}" r="5" fill="#071d41" stroke="#fff" stroke-width="2"/>
        <text x="${X(i0) - 8}" y="32" class="rotulo" text-anchor="end">${mesTxt(P.rot[P.rot.length - 1])}: ${mi(hist[i0], 2)}</text>
        <text x="${X(tot - 1)}" y="14" class="rotulo" text-anchor="end" style="fill:#7a5600">${mesTxt(P.rotF[P.rotF.length - 1])}: ${mi(ult.v, 2)}</text>
        <line x1="${X(i0)}" x2="${X(i0)}" y1="${pt}" y2="${H - pb}" stroke="#555" stroke-dasharray="3 3"/><text x="${X(i0) + 6}" y="${H - pb - 6}" class="eixo" style="text-anchor:start;font-weight:700;fill:#7a5600">PREVISÃO</text><line class="dica-guia" x1="0" x2="0" y1="${pt}" y2="${H - pb}" visibility="hidden"/>
      </svg><div class="dica-box" hidden></div>${legendaLinhas([{nome: "Registrado", cor: "#071d41"}, {nome: "Teste: previsto 1 mês antes", cor: "#5c5c5c", traco: "2 3"}, {nome: "Previsão", cor: "#c2850c", traco: "6 4"}])}<p class="legenda-faixa"><i></i>Faixa provável: a mais escura acerta 8 em cada 10 vezes; a mais clara, 19 em cada 20.</p></div>`;
  }
  const legendaLinhas = (series) => `<p class="leg-linhas">${series.map((s) => `<span><svg width="28" height="10" aria-hidden="true"><line x1="1" x2="27" y1="5" y2="5" stroke="${s.cor}" stroke-width="3" stroke-dasharray="${s.traco || ""}"/></svg>${esc(s.nome)}</span>`).join("")}</p>`;
  // Linhas com eixo que não começa no zero, para ver a diferença entre séries próximas.
  function linhasZoom(rot, series, opts = {}) {
    const W = 560, H = opts.h || 250, pl = 50, pr = 14, pt = 14, pb = 30; const fr = opts.rotX || ((r) => r);
    const todos = series.flatMap((s) => s.vals.filter((v) => !nulo(v))); const lo0 = Math.min(...todos), hi0 = Math.max(...todos);
    const [, passo] = escala((hi0 - lo0) || hi0, 4); const lo = Math.floor(lo0 / passo) * passo, hi = Math.ceil(hi0 / passo) * passo || 1;
    const X = (i) => pl + i * (W - pl - pr) / Math.max(rot.length - 1, 1), Y = (v) => pt + (H - pt - pb) * (1 - (v - lo) / ((hi - lo) || 1));
    let g = ""; for (let v = lo; v <= hi + passo / 2; v += passo) g += `<line x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e6e6e6"/><text x="${pl - 6}" y="${Y(v) + 4}" class="eixo-y">${(opts.eixo || compacto)(v)}</text>`;
    const cada = Math.ceil(rot.length / 7); const xs = rot.map((r, i) => ((rot.length - 1 - i) % cada === 0 ? `<text x="${X(i)}" y="${H - 10}" class="eixo">${esc(fr(r))}</text>` : "")).join("");
    const lin = series.map((s) => {
      let d = "", ab = false; s.vals.forEach((v, i) => {
        if (nulo(v)) {
          ab = false; return;
        } d += `${ab ? "L" : "M"}${X(i)},${Y(v)} `; ab = true;
      });
      return `<path d="${d}" fill="none" stroke="${s.cor}" stroke-width="2.5" stroke-dasharray="${s.traco || ""}" stroke-linejoin="round"/>${s.pontos ? s.vals.map((v, i) => (nulo(v) ? "" : `<circle cx="${X(i)}" cy="${Y(v)}" r="3" fill="#fff" stroke="${s.cor}" stroke-width="2"/>`)).join("") : ""}`;
    }).join("");
    const tab = `<table class="sr-only"><caption>Valores do gráfico</caption><tr><th scope="col">Período</th>${series.map((s) => `<th scope="col">${esc(s.nome)}</th>`).join("")}</tr>${rot.map((r, i) => `<tr><th scope="row">${esc(fr(r))}</th>${series.map((s) => `<td>${nulo(s.vals[i]) ? "—" : n(s.vals[i])}</td>`).join("")}</tr>`).join("")}</table>`;
    const dicas = rot.map((r, i) => ({t: fr(r), l: series.filter((s) => !nulo(s.vals[i])).map((s) => [s.nome, n(s.vals[i]), s.cor])}));
    return `${tab}<div aria-hidden="true" ${dicaAttrs(W, pl, W - pr, rot.length, "lin", dicas)}><svg viewBox="0 0 ${W} ${H}" class="linha">${g}${xs}${opts.marca ? `<line x1="${X(opts.marca)}" x2="${X(opts.marca)}" y1="${pt}" y2="${H - pb}" stroke="#555" stroke-dasharray="3 3"/>` : ""}${lin}<line class="dica-guia" x1="0" x2="0" y1="${pt}" y2="${H - pb}" visibility="hidden"/></svg><div class="dica-box" hidden></div>${legendaLinhas(series)}</div>`;
  }
  // Quanto cada mês do ano fica acima ou abaixo da média do próprio ano.
  function desvioMeses(vals) {
    const W = 860, H = 230, pl = 46, pr = 10, pt = 22, pb = 30; const mx = Math.max(...vals.map(Math.abs)) * 1.25 || 1;
    const bw = (W - pl - pr) / 12, Y = (v) => pt + (H - pt - pb) / 2 * (1 - v / mx), y0 = Y(0);
    const cols = vals.map((v, i) => {
      const x = pl + i * bw + bw * 0.18, w = bw * 0.64, y = Math.min(Y(v), y0), h = Math.abs(Y(v) - y0);
      return `<rect x="${x}" y="${y}" width="${w}" height="${Math.max(h, 1)}" rx="2" fill="${v >= 0 ? "#1351b4" : "#9aa8bd"}"/><text x="${x + w / 2}" y="${v >= 0 ? y - 5 : y + h + 13}" class="eixo" style="font-weight:700;fill:#333">${sinal(v, 1)}</text><text x="${x + w / 2}" y="${H - 8}" class="eixo">${MES[i]}</text>`;
    }).join("");
    return `<table class="sr-only"><caption>Diferença de cada mês para a média do ano</caption>${vals.map((v, i) => `<tr><th scope="row">${MES[i]}</th><td>${sinal(v, 1)}</td></tr>`).join("")}</table>
      <div aria-hidden="true" ${dicaAttrs(W, pl, W - pr, 12, "col", vals.map((v, i) => ({t: MES_LONGO[i], l: [["Diferença para a média do ano", sinal(v, 1), v >= 0 ? "#1351b4" : "#9aa8bd"]]})))}><svg viewBox="0 0 ${W} ${H}" class="linha"><line x1="${pl}" x2="${W - pr}" y1="${y0}" y2="${y0}" stroke="#888"/><text x="${pl - 6}" y="${y0 + 4}" class="eixo-y">média</text>${cols}<line class="dica-guia" x1="0" x2="0" y1="${pt}" y2="${H - pb}" visibility="hidden"/></svg><div class="dica-box" hidden></div></div>`;
  }
  // Tendência em linha reta sobre os anos completos. Com 3 ou 4 pontos a faixa fica larga: é o retrato honesto da incerteza.
  const T80 = [0, 3.078, 1.886, 1.638, 1.533, 1.476];
  function tendencia(anos, vals, parcial) {
    const pts = anos.map((a, i) => [+a, vals[i]]).filter((p, i) => i !== parcial && !nulo(p[1])); const nn = pts.length;
    const mx = pts.reduce((s2, p) => s2 + p[0], 0) / nn, my = pts.reduce((s2, p) => s2 + p[1], 0) / nn, sxx = pts.reduce((s2, p) => s2 + (p[0] - mx) ** 2, 0);
    const b = pts.reduce((s2, p) => s2 + (p[0] - mx) * (p[1] - my), 0) / sxx, a = my - b * mx;
    const dp = Math.sqrt(pts.reduce((s2, p) => s2 + (p[1] - (a + b * p[0])) ** 2, 0) / Math.max(nn - 2, 1));
    return {b, nn, prev: (x) => {
      const v = a + b * x, m = T80[Math.min(Math.max(nn - 2, 1), 5)] * dp * Math.sqrt(1 + 1 / nn + (x - mx) ** 2 / sxx); return {v, lo: Math.max(0, v - m), hi: v + m};
    }};
  }
  function barrasTend(anos, vals, parcial, fmt = compacto) {
    const T = tendencia(anos, vals, parcial); const ate = 2027; const lista = anos.map((a, i) => ({a: +a, v: vals[i], tipo: i === parcial ? "par" : "reg"}));
    for (let a = +anos[anos.length - 1] + 1; a <= ate; a++) lista.push({a, v: null, tipo: "prev"});
    lista.forEach((x) => {
      if (x.tipo !== "reg") x.p = T.prev(x.a);
    });
    const W = 520, H = 230, pl = 50, pr = 8, pt = 22, pb = 36; const [top, passo] = escala(Math.max(...lista.map((x) => Math.max(x.v || 0, x.p ? x.p.hi : 0))), 4);
    const bw = (W - pl - pr) / lista.length, Y = (v) => pt + (H - pt - pb) * (1 - v / top);
    let g = ""; for (let v = 0; v <= top + 1e-9; v += passo) g += `<line x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}" stroke="${v ? "#e6e6e6" : "#888"}"/><text x="${pl - 6}" y="${Y(v) + 4}" class="eixo-y">${compacto(v)}</text>`;
    const cols = lista.map((x, i) => {
      const cx = pl + i * bw + bw / 2, w = Math.min(bw * 0.6, 54), x0 = cx - w / 2; let s2 = "";
      if (x.p) {
        s2 += `<rect x="${x0}" y="${Y(x.p.v)}" width="${w}" height="${Y(0) - Y(x.p.v)}" fill="#fff5c2" stroke="#c2850c" stroke-width="1.5" stroke-dasharray="4 3"/>
          <line x1="${cx}" x2="${cx}" y1="${Y(x.p.hi)}" y2="${Y(x.p.lo)}" stroke="#7a5600" stroke-width="1.5"/><line x1="${cx - 6}" x2="${cx + 6}" y1="${Y(x.p.hi)}" y2="${Y(x.p.hi)}" stroke="#7a5600" stroke-width="1.5"/><line x1="${cx - 6}" x2="${cx + 6}" y1="${Y(x.p.lo)}" y2="${Y(x.p.lo)}" stroke="#7a5600" stroke-width="1.5"/>`;
      }
      if (!nulo(x.v)) s2 += `<rect x="${x0 + (x.p ? w * 0.2 : 0)}" y="${Y(x.v)}" width="${x.p ? w * 0.6 : w}" height="${Y(0) - Y(x.v)}" fill="${x.tipo === "par" ? "#7fa3dd" : "#1351b4"}"/>`;
      const rot = x.p ? fmt(x.p.v) : fmt(x.v); const yr = x.p ? Y(x.p.hi) - 5 : Y(x.v) - 5;
      return `${s2}<text x="${cx}" y="${yr}" class="eixo" style="font-weight:700;fill:${x.p ? "#7a5600" : "#071d41"}">${rot}</text><text x="${cx}" y="${H - 20}" class="eixo">${x.a}</text><text x="${cx}" y="${H - 7}" class="eixo" style="font-size:9.5px">${x.tipo === "par" ? "parcial" : x.tipo === "prev" ? "previsão" : ""}</text>`;
    }).join("");
    const tab = `<table class="sr-only"><caption>Valores registrados e previstos</caption>${lista.map((x) => `<tr><th scope="row">${x.a}</th><td>${nulo(x.v) ? "" : `registrado${x.tipo === "par" ? " (parcial)" : ""}: ${fmt(x.v)}`}${x.p ? `${nulo(x.v) ? "" : "; "}previsão: ${fmt(x.p.v)}, faixa de ${fmt(x.p.lo)} a ${fmt(x.p.hi)}` : ""}</td></tr>`).join("")}</table>`;
    const dicas = lista.map((x) => ({t: `${x.a}${x.tipo === "par" ? " (parcial)" : x.tipo === "prev" ? " (previsão)" : ""}`, l: [...(nulo(x.v) ? [] : [[x.tipo === "par" ? "Registrado até agora" : "Registrado", fmt(x.v), x.tipo === "par" ? "#7fa3dd" : "#1351b4"]]), ...(x.p ? [["Previsão do ano", fmt(x.p.v), "#c2850c"], ["Faixa 80%", `${fmt(x.p.lo)} a ${fmt(x.p.hi)}`, "#e0b860"]] : [])]}));
    return {T, html: `${tab}<div aria-hidden="true" ${dicaAttrs(W, pl, W - pr, lista.length, "col", dicas)}><svg viewBox="0 0 ${W} ${H}" class="linha">${g}${cols}<line class="dica-guia" x1="0" x2="0" y1="${pt}" y2="${H - pb}" visibility="hidden"/></svg><div class="dica-box" hidden></div></div>`};
  }
  // CEAF por estado: tendência sobre 2023 a 2025 e previsão para 2027.
  let PREV_UF = null;
  function prevUF() {
    if (PREV_UF) return PREV_UF; PREV_UF = {};
    UFS.forEach((u) => {
      const c = B.uf[u].ceaf; const anos = ["2023", "2024", "2025"]; const vals = anos.map((a) => (c && c[a] ? c[a].total : null)); if (vals.some(nulo)) return;
      const p = tendencia(anos, vals, -1).prev(2027); PREV_UF[u] = {v25: vals[2], p, cres: (p.v / vals[2] - 1) * 100, taxa: p.v / B.uf[u].pop * 1e5, taxa25: vals[2] / B.uf[u].pop * 1e5, conf: anos.filter((a) => c[a].conflito)};
    });
    return PREV_UF;
  }
  function blocoMapaPrev(k = "taxa") {
    const Q = prevUF(); const vals = Object.fromEntries(Object.entries(Q).map(([u, x]) => [u, x[k]]));
    const fmt = k === "taxa" ? (v) => `${n(v, 0)} por 100 mil hab.` : (v) => sinal(v, 1);
    const det = (u) => (Q[u] ? `2025: ${n(Q[u].v25)} usuários; previsão 2027: ${n(Q[u].p.v, 0)} (faixa de ${n(Q[u].p.lo, 0)} a ${n(Q[u].p.hi, 0)})${Q[u].conf.length ? ` - A conferir: ${Q[u].conf.join(" e ")} com valores conflitantes na origem` : ""}` : "");
    return `<div class="seg" data-seg="mapaprev"><button type="button" class="${k === "taxa" ? "on" : ""}" data-k="taxa">Usuários por 100 mil hab. em 2027</button><button type="button" class="${k === "cres" ? "on" : ""}" data-k="cres">Crescimento previsto de 2025 a 2027</button></div>
      ${mapa(vals, fmt, null, k === "taxa" ? "CEAF: usuários previstos em 2027 por 100 mil habitantes" : "CEAF: crescimento previsto de 2025 a 2027", det)}<p class="e">Previsão, não dado oficial. Cor mais escura = valor maior. Toque no estado para abrir a página dele.</p>`;
  }
  function pgPrevisoes(secao) {
    filtros(null, "");
    const P = calculaPrevisao(); const M = MODELOS[P.melhor]; const ult = P.rot[P.rot.length - 1]; const fim = P.rotF[P.rotF.length - 1]; const pf = P.prev[P.prev.length - 1];
    const d = B.decit; const proj = ["4.02", "4.03"].map((kk) => {
      const x = d[kk]["2026"]; const pj = x.realizado / 10 * 12; return {kk, nome: DECNOME[kk] || d[kk].indicador, meta: x.previsto, real: x.realizado, pj};
    });
    const em1 = (() => { const k = P.y.length - 1; const e = P.bt.map((v, j) => Math.abs(v - P.y[k - P.bt.length + 1 + j]) / P.y[k - P.bt.length + 1 + j] * 100); return e.reduce((a, b) => a + b, 0) / e.length; })();
    const kpH = (o) => `<div class="kpi kpi-h kpi-p"><div class="kh-top">${o.ic}<span class="kh-prog">${o.prog}</span><button type="button" class="kh-info" aria-label="Sobre este número: ${esc(o.info)}" data-dica="${esc(o.info)}">${ICO_INFO}</button></div><div class="v">${o.v}</div><div class="kh-per">${o.per}</div></div>`;
    const kp = (k, v, s, f, ref) => `<div class="kpi"><div class="k">${k}</div><div class="v">${v}</div><div class="s">${s}</div>${rodape(f, ref)}</div>`;
    const banner = `<section class="aviso-prev" role="note" aria-labelledby="t-aviso"><h2 id="t-aviso">Estimativas, não são dados oficiais</h2>
      <p>Os números desta página foram calculados por modelos estatísticos e de aprendizado de máquina a partir do histórico. Servem para planejamento.</p>
      <ul><li>Não são resultados registrados nem metas.</li><li>Mudam a cada nova carga de dados.</li><li>Não preveem mudanças de política, de regras ou de orçamento.</li></ul></section>`;
    // teste com o passado e comparação dos modelos
    const rotT = P.rot.slice(-12);
    const comp = [...P.rot.slice(-12), ...P.rotF]; const nh = 12; const ligado = (vals) => [...Array(nh - 1).fill(null), P.y[P.y.length - 1], ...vals];
    const CORES = {hw: ["#c2850c", "6 4"], ml: ["#168821", "2 3"], sn: ["#8a8a8a", "8 3 2 3"]};
    // tendências anuais de todos os indicadores com pelo menos 3 anos completos
    const TEND = [];
    // quando a série do Painel não mede exatamente o indicador oficial, a projeção usa o nome do que é medido
    const SERIE_REAL = {"SCTIE-118": ["Participação de itens marcados como PDP (todas as fases) nas compras do MS", "A série soma todos os itens marcados como PDP. O indicador oficial pede só produtos em fase III; essa projeção fica suspensa até o DECIS validar a lista de produtos em fase III."]};
    const nomeT = (i) => (SERIE_REAL[i.id] ? SERIE_REAL[i.id][0] : i.nome);
    B.indicadores.forEach((i) => {
      let r = null;
      try {
        r = serieInd(i);
      } catch (e) {
        r = null;
      }
      if (!r || !r.serie) return;
      const pts = r.serie.filter((x) => !nulo(x[1]) && typeof x[1] === "number" && /^\d{4}\*?$/.test(String(x[0])));
      const comp = pts.filter((x) => !String(x[0]).includes("*"));
      if (comp.length < 3 || +comp[comp.length - 1][0] < 2024 || comp.every((x) => x[1] === comp[0][1])) return;
      const pc = r.unid === "%"; const fmt = pc ? (v) => `${n(v, 1)}%` : (v) => (v >= 1e6 ? `${n(v / 1e6, 2)} mi` : v >= 1e4 ? compacto(v) : n(v, 0));
      const g = barrasTend(pts.map((x) => String(x[0]).replace("*", "")), pts.map((x) => x[1]), pts.findIndex((x) => String(x[0]).includes("*")), fmt);
      const p27 = g.T.prev(2027); const ultC = comp[comp.length - 1]; const larg = p27.v ? (p27.hi - p27.lo) / p27.v : 9;
      const conf = g.T.nn >= 4 && larg < 0.3 ? "média" : "baixa";
      const dir = Math.abs(g.T.b) < Math.abs(ultC[1]) * 0.02 ? "estável" : g.T.b > 0 ? "sobe" : "cai";
      TEND.push({i, r, g, p27, ultC, conf, dir, fmt, par: pts.some((x) => String(x[0]).includes("*")), anosU: `${comp.length} (${comp[0][0]} a ${ultC[0]})`});
    });
    const deps = [...new Set(TEND.map((x) => x.i.dep))];
    const seloConf = (c) => `<span class="badge ${c === "média" ? "b-p" : "b-no"}">confiança ${c}</span>`;
    const cardT = (x) => cardWrap(`<div class="kind"><span>${esc(x.i.id)} - ${esc(x.r.fonte ? fonteCurta(x.r.fonte) : x.i.dep)}</span>${seloConf(x.conf)}</div>
        <h3 class="tit-ind"><a href="#/indicador/${esc(x.i.id)}">${esc(nomeT(x.i))}</a></h3>${SERIE_REAL[x.i.id] ? `<p class="e aviso-serie"><b>Atenção:</b> ${esc(SERIE_REAL[x.i.id][1])}</p>` : ""}${x.g.html}
        <p class="e">Previsão para 2027: <b>${x.fmt(x.p27.v)}</b> (faixa de ${x.fmt(x.p27.lo)} a ${x.fmt(x.p27.hi)}). Calculada com ${x.g.T.nn} anos completos${x.par ? "; o ano parcial não entra na conta" : ""}.</p>${x.r.fonte ? rodape(x.r.fonte) : ""}`);
    const resumoT = tabela(["Indicador", "Anos completos usados", "Último ano completo", "Previsão 2027", "Faixa provável 80%", "Tendência", "Confiança"], TEND.map((x) => [`<a href="#/indicador/${esc(x.i.id)}">${esc(x.i.id)}</a> ${esc(nomeT(x.i))}`, x.anosU, `${x.fmt(x.ultC[1])} <small>(${esc(String(x.ultC[0]))})</small>`, `<b>${x.fmt(x.p27.v)}</b>`, `${x.fmt(x.p27.lo)} a ${x.fmt(x.p27.hi)}`, x.dir, seloConf(x.conf)]), [2, 3, 4]);
    const decitCard = (o) => {
      const sr = ["2024", "2025", "2026", "2027"];
      return cardWrap(`<div class="kind"><span>DECIT ${o.kk} - META E REALIZADO</span><span class="d">${fonteTxt("siplam")}</span></div><p class="e" style="margin-top:0">${esc(o.nome)}</p>
        ${barrasAgrup(sr.map((a) => (a === "2026" ? "2026*" : a)), [{nome: "Meta", cor: "#9aa8bd", vals: sr.map((a) => d[o.kk][a].previsto)}, {nome: "Realizado", cor: "#1351b4", vals: sr.map((a) => d[o.kk][a].realizado)}, {nome: "Projeção para dez/2026", cor: "#c2850c", vals: sr.map((a) => (a === "2026" && o.real < o.meta ? o.pj : null))}], {h: 150})}
        <p class="e">${o.real >= o.meta ? `Meta de 2026 já cumprida em outubro: ${n(o.real)} de ${n(o.meta)}.` : `No ritmo de janeiro a outubro, chegaria a <b>${n(o.pj, 0)}</b> em dezembro, ${o.pj >= o.meta ? "acima" : "abaixo"} da meta de ${n(o.meta)}.`} 2026 até outubro; 2027 só tem a meta.</p>`);
    };
    const p0 = P.prev[0];
    const comoLer = `<section class="como-ler" aria-labelledby="t-como-ler"><h2 class="leitura-tit" id="t-como-ler">Como ler esta página</h2><div class="como-ler-grade">
      <div class="passo"><span class="passo-n">1</span><h3>O que é</h3><p>A análise preditiva usa o histórico dos indicadores para estimar o que deve acontecer nos próximos meses e anos, se nada mudar no programa. É parecido com olhar as últimas contas de luz para ter uma ideia da próxima.</p></div>
      <div class="passo"><span class="passo-n">2</span><h3>De onde vêm os números</h3><p>Do próprio Painel: ${P.y.length} meses de pessoas atendidas pelo Farmácia Popular (${mesTxt(P.rot[0])} a ${mesTxt(ult)}) e a série anual de ${TEND.length} indicadores. As projeções são estimativas e não substituem os dados oficiais.</p></div>
      <div class="passo"><span class="passo-n">3</span><h3>Como ler a faixa</h3><p>Toda previsão vem com uma faixa. Exemplo: em ${mesTxt(P.rotF[0])}, o valor mais provável é ${mi(p0.v, 2)} de pessoas, e em 8 de cada 10 vezes o resultado fica entre ${mi(p0.b80[0], 2)} e ${mi(p0.b80[1], 2)}. Quanto mais larga a faixa, menor a certeza.</p></div>
      <div class="passo"><span class="passo-n">4</span><h3>Para que usar</h3><p>Para planejar compras, orçamento e metas, e para perceber cedo quando um indicador sai do esperado: se o valor registrado cair fora da faixa, vale investigar o motivo. Não use como resultado nem como meta.</p></div>
    </div></section>`;
    const SECOES = [["p-mensal", "Farmácia Popular mês a mês"], ["p-modelos", "Qualidade dos modelos"], ["p-mapa", "Mapa por estado"], ["p-tend", `Tendência de ${TEND.length} indicadores`], ["p-decit", "Metas do DECIT"], ["p-metodo", "Método e glossário"]];
    const sumario = `<nav class="sumario-prev" aria-label="Seções desta página"><span>Ir para:</span>${SECOES.map(([id, t]) => `<button type="button" class="b2" data-ir="${id}">${esc(t)}</button>`).join("")}</nav>`;
    const ABAS = [["farmacia-popular", "Farmácia Popular"], ["qualidade", "Qualidade dos modelos"], ["ceaf-uf", "CEAF por UF"], ["tendencias", "Tendências anuais"], ["metas-decit", "Metas do DECIT"], ["metodo", "Método e glossário"]];
    const aba = ABAS.some(([k]) => k === secao) ? secao : "farmacia-popular";
    const SEG = {
      "farmacia-popular": `<section class="kpis kpis-4 kpis-prev">
        ${kpH({ic: ico("users"), prog: `Registrado - ${mesTxt(ult)}`, v: n(P.y[P.y.length - 1]), per: "Pessoas atendidas no mês", f: "oracle", info: "Valor registrado na base no último mês com dados."})}
        ${kpH({ic: ico("chart-line"), prog: `Previsão - ${mesTxt(P.rotF[0])}`, v: n(P.prev[0].v), per: `Pessoas estimadas para o mês, faixa de 80%: ${compacto(P.prev[0].b80[0])} a ${compacto(P.prev[0].b80[1])}`, f: "oracle", info: "Estimativa do modelo para o próximo mês. A faixa de 80% mostra onde o valor real deve cair em 8 de cada 10 vezes."})}
        ${kpH({ic: ico("calendar-alt"), prog: "Histórico mensal", v: `${P.y.length} meses`, per: `${cap(mesLongo(P.rot[0]).toLowerCase())} a ${mesLongo(ult).toLowerCase()}`, f: "oracle", info: "Quantidade de meses da série usada para treinar e testar os modelos."})}
        ${kpH({ic: ico("clipboard-check"), prog: "Erro a um mês", v: `${n(em1, 1)}%`, per: "Média de 12 testes com o passado, prevendo o mês seguinte", f: "oracle", info: "Para cada um dos últimos 12 meses, o modelo previu o mês usando só os meses anteriores. O número é a média da diferença percentual. Não é a chance de acerto."})}
      </section>
      <h2 class="leitura-tit" id="p-mensal" style="margin-top:26px">Farmácia Popular: previsão mês a mês</h2>
      <section class="grid2">
        ${cardWrap(`<div class="kind"><span>FARMÁCIA POPULAR - PESSOAS ATENDIDAS POR MÊS - REGISTRADO E PREVISTO</span><span class="d">${fonteTxt("oracle")}</span></div>${graficoPrevisao(P)}
          <details class="ver-tabela"><summary>Ver previsões em tabela</summary>${tabela(["Mês", "Previsto", "Faixa provável 80%", "Faixa ampla 95%", "Mesmo mês do ano anterior (registrado)"], P.rotF.map((r, j) => {
    const ant = P.rot.indexOf(`${+r.slice(0, 4) - 1}${r.slice(4)}`); return [`${mesTxt(r)} <span class="badge b-p">previsão</span>`, `<b>${n(P.prev[j].v)}</b>`, `${n(P.prev[j].b80[0])} a ${n(P.prev[j].b80[1])}`, `${n(P.prev[j].b95[0])} a ${n(P.prev[j].b95[1])}`, ant >= 0 ? n(P.y[ant]) : "—"];
  }), [1, 4])}<p class="e">A faixa de 80% quer dizer: em 8 de cada 10 vezes, o valor real deve cair dentro dela. Quanto mais distante o mês, maior a faixa.</p></details>
          <p class="e">Série de ${mesTxt(P.rot[0])} a ${mesTxt(ult)} (${P.y.length} meses). A linha cinza é o teste com o passado: o que o modelo previu 1 mês antes, nos últimos 12 meses. Previsão até ${mesTxt(fim)} com o modelo ${esc(M.nome)}.</p>`, "span2")}
        ${cardWrap(`<div class="kind"><span>FARMÁCIA POPULAR - MESES MAIS FORTES E MAIS FRACOS DO ANO</span><span class="d">${fonteTxt("oracle")}</span></div>${desvioMeses(P.sazonal)}
          <p class="e">Diferença de cada mês para a média do próprio ano, em ${P.anosSaz.join(", ")}. É esse padrão que os modelos repetem nos próximos meses.</p>`, "span2")}
      </section>

      <section class="grid2">
        ${cardWrap(`<div class="kind"><span>COMO A PREVISÃO FOI FEITA</span></div><p>O modelo ${esc(M.nome)} considera o nível da série, a tendência e os padrões que se repetem a cada ano. Nos testes, usa apenas os meses anteriores ao mês previsto.</p><p><a href="#/analise-preditiva/metodo">Ver método e limites</a></p>`)}
        ${cardWrap(`<div class="kind"><span>ERRO MÉDIO DOS MODELOS</span></div>${barrasH(Object.keys(MODELOS).sort((a, b) => P.mape[a] - P.mape[b]).map((m) => [MODELOS[m].nome, P.mape[m], m === P.melhor ? (P.ganho ? "escolhido" : "usada") : m === "sn" ? "referência" : ""]), (v) => `${n(v, 1)}%`)}<p class="e">Previsões de 1 a 6 meses à frente nos últimos 12 meses. Quanto menor, melhor. <a href="#/analise-preditiva/qualidade">Ver a qualidade dos modelos</a></p>`)}
      </section>`,
      qualidade: `      <h2 class="leitura-tit" id="p-modelos" style="margin-top:26px">Qualidade dos modelos</h2>
      <p class="sub" style="margin-top:-6px">Antes de confiar numa previsão, vale ver se o modelo acertou no passado. Os gráficos e a tabela abaixo mostram isso.</p>
      <section class="grid2">
        ${cardWrap(`<div class="kind"><span>DOIS ERROS MÉDIOS, DUAS PERGUNTAS</span></div>${(() => { const k = P.y.length - 1, e = P.bt[P.bt.length - 1], d = e - P.y[k]; const em = P.bt.map((v, j) => Math.abs(v - P.y[k - P.bt.length + 1 + j]) / P.y[k - P.bt.length + 1 + j] * 100);
    return `<div class="prev-teste"><div><span>Registrado em ${mesTxt(P.rot[k])}</span><b>${n(P.y[k])}</b></div><div><span>Estimado 1 mês antes</span><b>${n(e, 0)}</b></div><div><span>Diferença</span><b>${d > 0 ? "+" : ""}${n(d, 0)} (${n(Math.abs(d) / P.y[k] * 100, 1)}%)</b></div><div><span>Erro médio nos 12 testes</span><b>${n(em.reduce((a, b) => a + b, 0) / em.length, 1)}%</b></div></div>`; })()}<p class="e">O <b>erro a um mês</b> (${n(em1, 1)}%) mede quanto o modelo escolhido errou ao prever só o mês seguinte, nos últimos 12 meses. O <b>erro médio do modelo</b> (${n(P.mape[P.melhor], 1)}%) junta previsões de 1 a 6 meses à frente no mesmo período e serve para comparar os modelos. São horizontes diferentes, por isso os números não são iguais. Erro médio não é a chance de acerto.</p>`, "span2")}
        ${cardWrap(`<div class="kind"><span>OS TRÊS MODELOS LADO A LADO - PRÓXIMOS 6 MESES</span></div>${linhasZoom(comp, [{nome: "Registrado", cor: "#071d41", vals: [...P.y.slice(-12), ...Array(P.rotF.length).fill(null)]}, ...Object.keys(MODELOS).map((m) => ({nome: MODELOS[m].nome.replace(/ \(.*/, ""), cor: CORES[m][0], traco: CORES[m][1], vals: ligado(P.todas[m])}))], {rotX: (r) => mesTxt(r).replace("/20", "/"), marca: nh - 1})}
          <p class="e">Quando as linhas ficam próximas, a previsão é mais segura. Quando se afastam, o futuro é mais incerto.</p>`)}
        ${cardWrap(`<div class="kind"><span>TESTE COM O PASSADO - PREVISÃO FEITA 1 MÊS ANTES</span></div>${linhasZoom(rotT, [{nome: "Registrado", cor: "#071d41", vals: P.y.slice(-12), pontos: true}, {nome: "O que o modelo previu", cor: "#c2850c", traco: "6 4", vals: P.bt, pontos: true}], {rotX: (r) => mesTxt(r).replace("/20", "/")})}
          <p class="e">Para cada um dos últimos 12 meses, o modelo previu o valor usando só os meses anteriores. Quanto mais perto uma linha fica da outra, melhor ele acerta. A tabela mês a mês está logo abaixo.</p>`)}
        ${cardWrap(`<div class="kind"><span>ERRO MÉDIO DE CADA MODELO - QUANTO MENOR, MELHOR</span></div>${barrasH(Object.keys(MODELOS).sort((a, b) => P.mape[a] - P.mape[b]).map((m) => [MODELOS[m].nome, P.mape[m], m === P.melhor ? (P.ganho ? "escolhido" : "usada") : m === "sn" ? "referência" : ""]), (v) => `${n(v, 1)}%`)}
          <p class="e">Erro médio em relação ao valor registrado, prevendo de 1 a 6 meses à frente nos últimos 12 meses. Um modelo só é usado se errar menos que a referência.${P.ganho ? "" : " Neste histórico nenhum modelo errou menos que ela, por isso a previsão usa a própria referência."}</p>`)}
        ${cardWrap(`<div class="kind"><span>ERRO CONFORME A DISTÂNCIA DA PREVISÃO</span></div>${barras(P.mapeH.map((v, j) => [`${j + 1} ${j ? "meses" : "mês"}`, v]), {h: 150, fmt: (v) => `${n(v, 1)}%`, eixo: (v) => `${n(v, 1)}%`})}
          <p class="e">Erro médio do modelo escolhido ao prever de 1 a 6 meses à frente. ${P.mapeH[P.mapeH.length - 1] > P.mapeH[0] * 1.2 ? "O erro cresce quando a previsão vai mais longe." : `Neste histórico o erro ficou parecido em todas as distâncias, entre ${n(Math.min(...P.mapeH), 1)}% e ${n(Math.max(...P.mapeH), 1)}%. Mesmo assim, as faixas da previsão crescem com a distância por segurança.`}</p>`)}
        ${(() => {
    const yT = P.y.slice(-12); const linhas = rotT.map((r, j) => { const dif = P.bt[j] - yT[j]; return [mesTxt(r), n(P.bt[j], 0), n(yT[j]), `${dif > 0 ? "+" : ""}${n(dif, 0)}`, `${n(Math.abs(dif) / yT[j] * 100, 1)}%`]; });
    const em = rotT.map((_, j) => Math.abs(P.bt[j] - yT[j]) / yT[j] * 100); const media = em.reduce((a, b) => a + b, 0) / em.length; const pior = em.indexOf(Math.max(...em));
    return cardWrap(`<div class="kind"><span>TESTE COM O PASSADO, MÊS A MÊS</span></div>${tabela(["Mês", "Previsto 1 mês antes", "Registrado", "Diferença", "Erro"], linhas, [1, 2, 3, 4])}
          <p class="e">Erro médio de ${n(media, 1)}% prevendo 1 mês à frente. O maior erro foi em ${mesTxt(rotT[pior])} (${n(em[pior], 1)}%). Diferença positiva: o modelo previu mais do que foi registrado.</p>`, "span2");
  })()}
      </section>
`,
      "ceaf-uf": `      <h2 class="leitura-tit" id="p-mapa" style="margin-top:26px">Previsão por estado: CEAF em 2027</h2>
      <p class="sub" style="margin-top:-6px">Para cada estado, uma linha reta sobre os usuários do CEAF de 2023 a 2025 projeta 2027. Com 3 anos completos, a confiança é baixa: compare os estados entre si, não leia o número exato.</p>
      <section class="grid2">${cardWrap(`<div class="kind"><span>MAPA - CEAF - PREVISÃO PARA 2027</span><span class="badge b-no">confiança baixa</span></div><div class="seg-box">${blocoMapaPrev()}</div>${rodape("dbdmbnafar", "2023 a 2025 (anos completos), previsão para 2027")}`)}
        ${(() => {
    const Q = prevUF(); const l = Object.keys(Q).sort((a, b) => Q[b].cres - Q[a].cres);
    return cardWrap(`<div class="kind"><span>ESTADOS POR CRESCIMENTO PREVISTO - CEAF</span><span class="badge b-p">estimativa</span></div>${tabela(["Estado", "Usuários 2025", "Previsão 2027", "Faixa provável 80%", "Crescimento"], l.map((u) => [`<a href="#/uf/${u}">${esc(B.uf[u].nome)}</a>${Q[u].conf.length ? ` <span class="badge b-p" title="${esc(Q[u].conf.join(" e "))} com valores conflitantes na origem">A conferir</span>` : ""}`, n(Q[u].v25), `<b>${n(Q[u].p.v, 0)}</b>`, `${n(Q[u].p.lo, 0)} a ${n(Q[u].p.hi, 0)}`, sinal(Q[u].cres, 1)]), [1, 2, 3, 4])}
      <p class="e">Ordenado do maior para o menor crescimento previsto entre 2025 e 2027. O ano de 2026 (janeiro a setembro) não entra na conta. "A conferir" marca estados com algum ano de 2023 a 2025 em que a origem trouxe mais de um registro: a previsão deles depende de um valor ainda não validado.</p>`);
  })()}</section>
`,
      tendencias: `      <h2 class="leitura-tit" id="p-tend" style="margin-top:26px">Tendência anual de todos os indicadores com série</h2>
      <p class="sub" style="margin-top:-6px">${TEND.length} indicadores têm pelo menos 3 anos completos de histórico no Painel. Para cada um, uma linha reta sobre os anos completos projeta 2026 (quando o ano ainda está aberto) e 2027, com a faixa de 80%. Com tão poucos anos, use como ordem de grandeza.</p>
      <section class="grid2">${cardWrap(`<div class="kind"><span>RESUMO DAS ${TEND.length} PROJEÇÕES</span><span class="badge b-p">estimativa</span></div><div class="cat-filtros"><div class="cat-campo cat-q"><label for="tend-q">Buscar indicador</label><input id="tend-q" type="search" placeholder="Código ou parte do nome" autocomplete="off"></div><span id="tend-conta" class="cat-conta" role="status" aria-live="polite">${pl(TEND.length, "indicador", "indicadores")}</span></div><div class="tend-tab">${resumoT}</div><p class="e">Confiança média: 4 anos ou mais e faixa estreita. Nos demais casos, baixa. Indicadores sem série anual (só tabela ou só o ano atual) não entram.</p>`, "span2")}</section>
      ${deps.map((dp) => `<details class="tend-dep"><summary>Ver os gráficos do ${esc(dp)} (${TEND.filter((x) => x.i.dep === dp).length} indicadores)</summary><section class="grid2">${TEND.filter((x) => x.i.dep === dp).map(cardT).join("")}</section></details>`).join("")}
`,
      "metas-decit": `      <h2 class="leitura-tit" id="p-decit" style="margin-top:26px">Metas do DECIT</h2>
      <section class="grid2">${proj.map(decitCard).join("")}</section>
`,
      metodo: `      <h2 class="leitura-tit" id="p-metodo" style="margin-top:26px">Tabela mês a mês, método e glossário</h2>
      ${comoLer}
      <section class="grid2">
        ${cardWrap(`<div class="kind"><span>COMO FOI CALCULADO</span></div>${tabela(["Modelo", "Como funciona", "Erro médio no teste"], Object.entries(MODELOS).map(([m, x]) => [`${esc(x.nome)}${m === P.melhor ? ' <span class="badge b-ok">escolhido</span>' : ""}`, `<small>${esc(x.txt)}</small>`, `${n(P.mape[m], 1)}%`]), [2])}
          <p class="e">Histórico mensal: ${mesTxt(P.rot[0])} a ${mesTxt(ult)} (${P.y.length} meses). Tendências anuais: regressão linear sobre os anos completos, com intervalo de previsão de 80% (distribuição t). Previsão mostra probabilidade, não certeza.</p>`, "span2")}
        ${cardWrap(`<div class="kind"><span>GLOSSÁRIO - TERMOS USADOS NESTA PÁGINA</span></div><dl class="glossario">${GLOSSARIO.map(([t, d2]) => `<dt>${esc(t)}</dt><dd>${esc(d2)}</dd>`).join("")}</dl>`, "span2")}
      </section>`};
    main.innerHTML = `<div class="trilha"><a href="#/">Início</a> › <a href="#/analise-preditiva">Análise preditiva</a></div><div class="cab-pag"><h1 class="titulo-pagina">Análise preditiva</h1><p class="cab-versao">${ico("calendar-alt")}Histórico até ${mesLongo(ult).toLowerCase()}</p></div>
      <p class="aviso-curto" role="note">${ico("info-circle")}<span><b>Estimativas para planejamento.</b> Os resultados podem mudar com novas cargas. Não são dados oficiais nem metas e não preveem mudanças de política, regras ou orçamento.</span></p>
      <nav class="abas-pag" aria-label="Seções da análise preditiva">${ABAS.map(([k, t]) => `<a href="#/analise-preditiva/${k}"${k === aba ? ' aria-current="page" class="on"' : ""}>${esc(t)}</a>`).join("")}</nav>
      <div class="aba-corpo" id="aba-corpo" tabindex="-1">${SEG[aba]}</div>`;
    if (window.__abaFoco) { window.__abaFoco = false; setTimeout(() => { const a = main.querySelector(".abas-pag a.on"); if (a) a.focus({preventScroll: true}); }, 60); }
    main.querySelectorAll(".abas-pag a").forEach((a) => a.addEventListener("click", () => { window.__abaFoco = true; }));
    const tq = document.getElementById("tend-q"); if (tq) tq.oninput = () => { const t = norm(tq.value); let k = 0; main.querySelectorAll(".tend-tab tbody tr").forEach((tr) => { const ok = !t || norm(tr.cells[0].textContent).includes(t); tr.hidden = !ok; if (ok) k++; }); document.getElementById("tend-conta").textContent = t ? `${pl(k, "indicador encontrado", "indicadores encontrados")} de ${TEND.length}` : pl(TEND.length, "indicador", "indicadores"); };

  }
  // ---------- Brasil: a mesma leitura da página do estado, para o país inteiro ----------
  const NOME_CURTO = {pfpb: "Farmácia Popular", ceaf: "CEAF", farm: "Farmácias", mun: "Municípios", abs: "Absorventes"};
  const fmtMet = (k, v) => (k === "mun" ? `${n(v, 0)}%` : n(v, METRICAS[k].d));
  const unidCurta = (k) => (k === "mun" ? "% dos municípios" : METRICAS[k].unid.split(" - ")[0]);
  const semPct = (k, u) => (k === "mun" ? String(u).replace(/^% /, "") : u);
  function blocoMapaBR(k = "pfpb") {
    return `<div class="seg" data-seg="mapabr">${Object.keys(NOME_CURTO).map((x) => `<button type="button" class="${x === k ? "on" : ""}" data-k="${x}">${NOME_CURTO[x]}</button>`).join("")}</div>
      <div class="mbr-par"><div class="mbr-mapa">${mapa(valores(k), (v) => `${fmtMet(k, v)} ${semPct(k, unidCurta(k))}`, null, METRICAS[k].nome, DET[k], brDe(k))}</div>${resumoRecorte(k)}</div><p class="e">${esc(METRICAS[k].nome)}: ${esc(METRICAS[k].unid)}. Toque no estado para abrir a página dele.</p>`;
  }
  // resumo do recorte escolhido no mapa do Brasil: muda junto com o mapa
  function resumoRecorte(k) {
    const vs = valores(k); const ord = Object.keys(vs).filter((u) => !nulo(vs[u])).sort((a, b) => vs[b] - vs[a]); const hi = ord[0], lo = ord[ord.length - 1];
    const lin = (u) => `<li><a href="#/uf/${u}">${esc(B.uf[u].nome)}</a><b>${fmtMet(k, vs[u])}</b></li>`;
    return `<aside class="mbr-res" aria-live="polite"><p class="mbr-k">${esc(METRICAS[k].nome)}</p><p class="mbr-v">${fmtMet(k, mediaBR[k]())}<small>${k === "mun" ? "dos municípios do país" : esc(semPct(k, unidCurta(k)))}</small></p><p class="mbr-ref">Taxa nacional - ${esc(cap(METRICAS[k].unid))}</p>
      <p class="mbr-t">Maiores</p><ol class="mbr-l">${ord.slice(0, 3).map(lin).join("")}</ol><p class="mbr-t">Menores</p><ol class="mbr-l">${ord.slice(-3).reverse().map(lin).join("")}</ol>
      ${hi && lo && vs[lo] ? `<p class="mbr-ref">${esc(B.uf[hi].nome)} tem ${n(vs[hi] / vs[lo], 1)} vezes o valor de ${esc(B.uf[lo].nome)}.</p>` : ""}<p class="card-meta"><b>Fonte:</b> ${fonteTxt(METRICAS[k].fonte)} - população ${fonteTxt("ibge")}</p></aside>`;
  }
  // municípios por número de farmácias participantes (nenhuma, uma, duas ou mais), no Brasil ou num estado
  const FX_FARM = [["0", "Nenhuma farmácia"], ["1", "Uma farmácia"], ["2", "Duas ou mais"]];
  const fxDe = (x) => (!x.farm ? "0" : x.farm === 1 ? "1" : "2");
  function blocoFaixasFarm(uf = "", fx = "0") {
    const base = MUN.filter((x) => !uf || x.uf === uf); const onde = uf ? noUF(uf) : "no Brasil";
    const gr = FX_FARM.map(([k, t]) => { const l = base.filter((x) => fxDe(x) === k); return {k, t, l, pop: l.reduce((a, x) => a + (x.pop || 0), 0)}; });
    const sel = gr.find((g) => g.k === fx) || gr[0]; const lista = sel.l.slice().sort((a, b) => (b.pop || 0) - (a.pop || 0));
    const moradores = (v) => (v >= 1e6 ? `${n(v / 1e6, 1)} mi` : n(v));
    return `<div class="filtro-mun" style="margin-bottom:6px"><label>Local<select id="fx-uf"><option value="">Brasil</option>${UFS.slice().sort((a, b) => B.uf[a].nome.localeCompare(B.uf[b].nome)).map((u) => `<option value="${u}"${u === uf ? " selected" : ""}>${esc(B.uf[u].nome)}</option>`).join("")}</select></label></div>
      ${barrasH(gr.map((g) => [g.t, g.l.length, `${n(g.l.length / base.length * 100, 1)}% dos municípios - ${moradores(g.pop)} moradores`]))}
      <p class="e">${n(base.length)} municípios ${onde}. Escolha a faixa para ver a lista, da cidade mais populosa para a menos populosa.</p>
      <div class="seg" data-seg="fxfarm">${gr.map((g) => `<button type="button" class="${g.k === sel.k ? "on" : ""}" data-k="${g.k}">${esc(g.t)} (${n(g.l.length)})</button>`).join("")}</div>
      ${lista.length ? `${tabela(["Município", "UF", "Moradores", "Farmácias participantes"], lista.map((x) => [`<a href="#/municipio/${x.ibge}">${esc(x.nome)}</a>`, x.uf, x.pop ? n(x.pop) : "—", x.farm ? n(x.farm) : '<span class="badge b-no">Nenhuma</span>']), [2, 3])}
      <p class="e">${n(lista.length)} ${lista.length === 1 ? "município" : "municípios"} nesta faixa.</p>` : '<p class="e">Nenhum município nesta faixa.</p>'}`;
  }
  const fxEstado = () => ({uf: (document.getElementById("fx-uf") || {}).value || "", fx: (document.querySelector('[data-seg="fxfarm"] button.on') || {dataset: {k: "0"}}).dataset.k});
  document.addEventListener("change", (ev) => { if (ev.target.id !== "fx-uf") return; const bx = document.getElementById("fx-box"); if (bx) { const e = fxEstado(); bx.innerHTML = blocoFaixasFarm(e.uf, e.fx); } });
  function pgBrasil() {
    filtros(null, "");
    const somaUF = (f) => UFS.reduce((s2, u) => s2 + f(B.uf[u]), 0);
    const popBR = somaUF((U) => U.pop), munT = somaUF((U) => U.mun_total), munF = somaUF((U) => U.mun_com_farmacia), farmBR = somaUF((U) => U.farmacias);
    const ks = Object.keys(NOME_CURTO);
    const ext = (k) => {
      const vs = valores(k); const ord = Object.keys(vs).sort((a, b) => vs[b] - vs[a]); return {hi: ord[0], lo: ord[ord.length - 1], vs};
    };
    const resumo = ks.map((k) => {
      const {hi, lo, vs} = ext(k);
      return `<div class="kpi"><div class="k">${esc(METRICAS[k].nome)}</div><div class="v">${fmtMet(k, mediaBR[k]())}</div><div class="s">${k === "mun" ? "Dos municípios do país" : esc(METRICAS[k].unid)}</div><div class="s">Maior: <a href="#/uf/${hi}">${hi}</a> (${fmtMet(k, vs[hi])}) - menor: <a href="#/uf/${lo}">${lo}</a> (${fmtMet(k, vs[lo])})</div>${k === "mun" ? `<div class="s">DF contado por Região Administrativa: ${rasDFcom()} de ${RAS_DF_N} (${fmtMet(k, vs.DF)}).</div>` : ""}${rodape(METRICAS[k].fonte)}</div>`;
    }).join("");
    const itens = []; // as diferenças entre estados ficam no resumo ao lado do mapa, que muda com o recorte escolhido
    const sem = B.municipios_sem_farmacia.slice().sort((a, b) => b.pop - a.pop);
    if (sem.length) itens.push({f: "lista", q: "Cidades grandes sem farmácia participante", a: `<b>${sem.length}</b> das maiores cidades do país não têm farmácia participante.`, e: `A maior é ${esc(sem[0].municipio)} (${sem[0].uf}), com ${n(sem[0].pop)} habitantes.`});
    const reg = {}; UFS.forEach((u) => {
      const U = B.uf[u]; const r = reg[U.regiao] = reg[U.regiao] || {farm: 0, pop: 0, pf: 0, mun: 0, munF: 0}; r.farm += U.farmacias; r.pop += U.pop; r.pf += U.pfpb_2025; r.mun += U.mun_total; r.munF += U.mun_com_farmacia;
    });
    const br = B.boletim, cb = B.ceaf_brasil, anosCeaf = Object.keys(cb).sort();
    const pc = PCDT.map((x) => ({x, q: (x.br["2025"] || [0])[0]})).filter((o) => o.q > 0).sort((a, b) => b.q - a.q);
    const md = B.medicamentos.filter((m) => m.serie["2025"]).sort((a, b) => b.serie["2025"] - a.serie["2025"]);
    const cz = Object.entries(B.cesaf).sort((a, b) => b[1].tratamentos - a[1].tratamentos); const czT = cz.reduce((s2, [, v]) => s2 + v.tratamentos, 0);
    main.innerHTML = `<div class="trilha"><a href="#/">Início</a> › Lugar</div><div class="sec-kicker">PAÍS - 27 UNIDADES DA FEDERAÇÃO</div><h1 class="titulo-pagina">Brasil</h1>
      <p class="sub">${n(popBR)} habitantes (IBGE 2026) - ${n(munT)} municípios. Cada indicador mostra a taxa nacional e as UFs com o maior e o menor resultado; toque no estado para abrir a página dele.</p>
      <section class="kpis">${resumo}</section>
      <nav class="atalhos nao-imprime" aria-label="Ir para"><span>Ir para:</span><button type="button" data-ir="br-mapa">Mapa por estado</button><button type="button" data-ir="br-regiao">Regiões</button><button type="button" data-ir="br-ufs">Todos os estados</button><button type="button" data-ir="br-mun">Municípios</button></nav>
      <section class="grid2" style="margin-top:16px">${cardWrap(`<div class="kind" id="br-mapa"><span>MAPA POR ESTADO</span></div><div class="seg-box">${blocoMapaBR()}</div>`, "span2")}</section>
      ${leitura(itens)}
      <section class="grid2">
        ${cardWrap(`<div class="kind"><span>FARMÁCIA POPULAR - PESSOAS ATENDIDAS</span><span class="d">${fonteTxt("boletim")}</span></div><div class="big">${n(br.pessoas[3])}</div><p class="e">em 2025 - ${sinal(pct(br.pessoas[3], br.pessoas[0]))} desde 2022 - 2026 até ${PER_BOL.split("–").pop()}</p>${barras(br.anos.map((a, i) => [a, br.pessoas[i]]), {h: 90})}`)}
        ${cardWrap(`<div class="kind"><span>CEAF - USUÁRIOS</span><span class="d">${fonteTxt("dbdmbnafar")}</span></div><div class="big">${n(cb["2025"].total)}</div><p class="e">em 2025 - Grupo 1A: ${n(cb["2025"]["1A"])} - 1B: ${n(cb["2025"]["1B"])} - 2: ${n(cb["2025"]["2"])} - 2026 parcial</p>${barras(anosCeaf.map((a) => [a === "2026" ? "2026*" : a, cb[a].total]), {h: 90, cor: "#1351b4"})}`)}
        ${cardWrap(`<div class="kind"><span>REDE DE FARMÁCIAS</span><span class="d">${fonteTxt("lista")}</span></div><div class="big">${n(farmBR)}</div><p class="e">farmácias participantes - ${n(munF)} de ${n(munT)} municípios com farmácia</p>
          <div class="sec-kicker" style="margin-top:12px">ESTADOS COM MAIS FARMÁCIAS</div>${barrasH(UFS.slice().sort((a, b) => B.uf[b].farmacias - B.uf[a].farmacias).slice(0, 8).map((u) => [B.uf[u].nome, B.uf[u].farmacias, `${n(B.uf[u].farmacias / farmBR * 100, 1)}% do país`, `#/uf/${u}`]))}`)}
        ${cardWrap(`<div class="kind"><span>MUNICÍPIOS POR NÚMERO DE FARMÁCIAS PARTICIPANTES</span><span class="d">${fonteTxt("lista")}</span></div><div class="seg-box" id="fx-box">${blocoFaixasFarm()}</div>`)}
        ${cardWrap(`<div class="kind"><span>POR REGIÃO</span><span class="d">${fonteTxt("lista")} - ${fonteTxt("boletim")}</span></div>${tabela(["Região", "Farmácias por 100 mil hab.", "Municípios com farmácia", "Pessoas no Farmácia Popular por 100 hab. (2025)"], Object.keys(reg).sort((a, b) => reg[b].farm / reg[b].pop - reg[a].farm / reg[a].pop).map((r) => [esc(r), n(reg[r].farm / reg[r].pop * 1e5, 1), `${n(reg[r].munF / reg[r].mun * 100, 0)}%`, n(reg[r].pf / reg[r].pop * 100, 1)]), [1, 2, 3])}<p class="e">Soma dos estados de cada região, com a população do IBGE 2026.</p>`, "span2")}
        ${cardWrap(`<div class="kind"><span>TODOS OS ESTADOS</span><span class="d">mesmos indicadores da página de cada estado</span></div>${tabela(["Estado", "Região", ...ks.map((k) => `${NOME_CURTO[k]} <small>(${esc(unidCurta(k))})</small>`)], UFS.slice().sort((a, b) => B.uf[a].nome.localeCompare(B.uf[b].nome)).map((u) => [`<a href="#/uf/${u}">${esc(B.uf[u].nome)}</a>`, esc(B.uf[u].regiao), ...ks.map((k) => (nulo(valores(k)[u]) ? "Sem dado" : fmtMet(k, valores(k)[u])))]), ks.map((_, i) => i + 2))}<p class="e">${ks.map((k) => `${NOME_CURTO[k]}: ${esc(unidCurta(k))}`).join(" - ")}.</p>`, "span2")}
        ${pc.length ? cardWrap(`<div class="kind"><span>PCDTs COM MAIS USUÁRIOS - 2025</span><span class="d">${fonteTxt("pcdt")}</span></div>${AVISO_PCDT}<div class="bh-largo">${barrasH(pc.slice(0, 10).map((o) => [o.x.t, o.q, "", `#/pcdt/${o.x.id}`]))}</div>`) : ""}
        ${md.length ? cardWrap(`<div class="kind"><span>MEDICAMENTOS DO CEAF COM MAIS USUÁRIOS - 2025</span><span class="d">${fonteTxt("dbdmbnafar")}</span></div><div class="bh-largo">${barrasH(md.slice(0, 10).map((m) => [titulo(m.nome), m.serie["2025"], esc(m.grupo), `#/medicamento/${m.codigo}`]))}</div>`) : ""}
        ${czT ? cardWrap(`<div class="kind"><span>CESAF - TRATAMENTOS EQUIVALENTES - JUL–SET/2026</span><span class="d">${fonteTxt("cesaf")}</span></div>${barrasH(cz.slice(0, 10).map(([p2, v]) => [titulo(p2), v.tratamentos, `${n(v.tratamentos / czT * 100, 1)}% do total - ${n(v.unidades)} unidades`, `#/cesaf/${encodeURIComponent(p2)}`]), (v) => n(v, 0))}`) : ""}
        ${sem.length ? cardWrap(`<div class="kind"><span>MAIORES CIDADES SEM FARMÁCIA PARTICIPANTE</span><span class="d">${fonteTxt("lista")}</span></div>${tabela(["Município", "UF", "População"], sem.map((m) => [`<a href="#/municipio/${m.ibge}">${esc(m.municipio)}</a>`, `<a href="#/uf/${m.uf}">${m.uf}</a>`, n(m.pop)]), [2])}`) : ""}
      </section>`;
    const marca = (re, id) => { const k2 = [...main.querySelectorAll(".kind > span:first-child")].find((x) => re.test(x.textContent)); if (k2) (k2.closest(".card") || k2).id = id; };
    marca(/^POR REGIÃO/i, "br-regiao"); marca(/^TODOS OS ESTADOS/i, "br-ufs"); marca(/^MUNICÍPIOS POR NÚMERO/i, "br-mun");
  }
  function pgUF(u) {
    if (u === "DF" && !(window.FARM && window.FARM.DF) && !pgUF.tentouDF) {
      pgUF.tentouDF = 1; const v = document.querySelector('script[src*="app.js"]').src.split("v=")[1] || ""; const sc = document.createElement("script");
      sc.src = `data/farm/DF.js?v=${v}`; sc.onload = sc.onerror = () => location.hash.toUpperCase().includes("/UF/DF") && pgUF("DF"); document.head.appendChild(sc);
      main.innerHTML = '<p class="e">Carregando…</p>'; return;
    }
    if (u === "BR") return pgBrasil();
    const U = B.uf[u]; if (!U) return pgNaoEncontrado(); filtros(null, "");
    const ks = ["pfpb", "ceaf", "farm", "mun", "abs"];
    const resumo = ks.map((k) => {
      const v = METRICAS[k].val(u); const p = posicao(k, u); const ruim = p.p > p.de - 5, bom = p.p <= 5;
      return `<div class="kpi"><div class="k">${esc(METRICAS[k].nome)}</div><div class="v">${k === "mun" ? `${n(v, 0)}%` : n(v, METRICAS[k].d)}</div><div class="s">${k === "mun" ? "Dos municípios do estado" : esc(METRICAS[k].unid)}</div><div class="s">${nulo(v) ? "sem dado" : `<span class="rank ${ruim ? "bad" : bom ? "good" : ""}">${p.p}º de ${p.de}</span> - Brasil: ${k === "mun" ? `${n(mediaBR[k](), 0)}%` : n(mediaBR[k](), METRICAS[k].d)}`}</div>${rodape(METRICAS[k].fonte)}</div>`;
    }).join("");
    // leitura gerencial do lugar
    const itens = []; const nome = esc(U.nome);
    ks.forEach((k) => {
      const v = METRICAS[k].val(u); if (nulo(v)) return; const p = posicao(k, u); const m = mediaBR[k]();
      if (p.p === 1) itens.push({f: METRICAS[k].fonte, q: METRICAS[k].nome, a: `${nome} tem o <b>maior</b> resultado do país.`, e: `${k === "mun" ? `${n(v, 0)}%` : n(v, METRICAS[k].d)} ${esc(semPct(k, METRICAS[k].unid))}, contra ${k === "mun" ? `${n(m, 0)}%` : n(m, METRICAS[k].d)} na taxa nacional.`});
      else if (p.p === p.de) itens.push({f: METRICAS[k].fonte, q: METRICAS[k].nome, a: `${nome} tem o <b>menor</b> resultado do país.`, e: `${k === "mun" ? `${n(v, 0)}%` : n(v, METRICAS[k].d)} ${esc(semPct(k, METRICAS[k].unid))}, contra ${k === "mun" ? `${n(m, 0)}%` : n(m, METRICAS[k].d)} na taxa nacional.`});
      else if (v < m / 2) itens.push({f: METRICAS[k].fonte, q: METRICAS[k].nome, a: `Menos da <b>metade</b> da taxa nacional.`, e: `${nome}: ${n(v, METRICAS[k].d)}; Brasil: ${n(m, METRICAS[k].d)} ${esc(METRICAS[k].unid)}. ${p.p}º de ${p.de}.`});
      else if (v > m * 1.4) itens.push({f: METRICAS[k].fonte, q: METRICAS[k].nome, a: `Bem <b>acima</b> da taxa nacional.`, e: `${nome}: ${n(v, METRICAS[k].d)}; Brasil: ${n(m, METRICAS[k].d)} ${esc(METRICAS[k].unid)}. ${p.p}º de ${p.de}.`});
    });
    const linkMun = (nm) => {
      const x = MUN.find((y) => y.uf === u && norm(y.nome) === norm(nm)); return x ? `<a href="#/municipio/${x.ibge}">${esc(nm)}</a>` : esc(nm);
    };
    const sem = B.municipios_sem_farmacia.filter((m) => m.uf === u), menor = B.municipios_menor_taxa.filter((m) => m.uf === u);
    if (sem.length) itens.push({f: "lista", q: "Cidades grandes sem farmácia", a: `Sim: <b>${sem.length}</b> das ${B.municipios_sem_farmacia.length} maiores cidades sem farmácia do país ficam aqui.`, e: `A maior é ${esc(sem[0].municipio)}, com ${n(sem[0].pop)} habitantes.`});
    if (menor.length) {
      const [m0] = menor.slice().sort((a, b) => a.taxa - b.taxa); itens.push({f: "lista", q: "Município grande com menos farmácias participantes por 100 mil habitantes", a: `Em <b>${esc(m0.municipio)}</b>: ${n(m0.taxa, 2)} farmácia por 100 mil habitantes.`, e: `${n(m0.pop)} habitantes. Taxa nacional: ${n(mediaBR.farm(), 1)}.`});
    }
    const cs = U.ceaf || {}; if (cs["2023"] && cs["2025"]) {
      const v = pct(cs["2025"].total, cs["2023"].total); itens.push({f: "dbdmbnafar", ref: "2023 a 2025", q: "Evolução do CEAF no estado", a: `${v >= 0 ? "Sim" : "Não"}: <b>${sinal(v)}</b> de usuários entre 2023 e 2025.`, e: `Brasil no mesmo período: ${sinal(pct(B.ceaf_brasil["2025"].total, B.ceaf_brasil["2023"].total))}.`, w: (cs["2023"].conflito || cs["2025"].conflito) ? "Há linhas divergentes na origem para este estado; o Painel usa a maior. Com a soma das linhas, a variação e a posição entre os estados não mudam. Conferir com o DAF." : ""});
    }
    // o estado e o Brasil lado a lado, com a base, a posição e a data de cada medida
    const fmtM = (k, v) => (nulo(v) ? "Sem dado" : k === "mun" ? `${n(v, 0)}%` : n(v, METRICAS[k].d));
    const evoC = itens.find((x) => x.q === "Evolução do CEAF no estado");
    const tabUFBR = cardWrap(`<div class="kind"><span>${esc(U.nome)} comparado ao Brasil</span></div>${tabela(["Medida", esc(U.nome), "Brasil", "Posição", "Base e período"], [...ks.map((k) => {
      const v = METRICAS[k].val(u); const p2 = posicao(k, u); const ruim = p2.p > p2.de - 5, bom = p2.p <= 5;
      return [`<b>${esc(METRICAS[k].nome)}</b>`, `<b>${fmtM(k, v)}</b>`, fmtM(k, mediaBR[k]()), nulo(v) ? "—" : `<span class="rank ${ruim ? "bad" : bom ? "good" : ""}">${p2.p}º de ${p2.de}</span>`, `<small>${esc(cap(METRICAS[k].unid))}</small>`];
    }), ...(evoC ? [["<b>Variação de usuários do CEAF</b>", `<b>${sinal(pct(cs["2025"].total, cs["2023"].total), 0)}</b>`, sinal(pct(B.ceaf_brasil["2025"].total, B.ceaf_brasil["2023"].total), 0), "—", "<small>2023 a 2025, anos completos</small>"]] : [])], [1, 2])}
      <p class="e">Posição entre as 27 UFs: 1º é o maior valor. Pessoas por 100 habitantes e farmácias por 100 mil habitantes são escalas diferentes e não se comparam entre si.</p>${evoC && evoC.w ? `<p class="w">${evoC.w}</p>` : ""}`, "span2 uf-br");
    const conflito = Object.values(cs).some((c) => c.conflito);
    const anosConf = Object.entries(cs).filter(([, c]) => c.conflito).map(([a]) => a);
    const ceafSerie = ["2023", "2024", "2025", "2026"].map((a) => [`${a === "2026" ? "2026*" : a}${anosConf.includes(a) ? "¹" : ""}`, cs[a] ? cs[a].total : null]);
    const dfBloco = u === "DF" ? cardWrap(`<div class="kind"><span>DF - FARMÁCIAS EM FUNCIONAMENTO POR REGIÃO ADMINISTRATIVA</span><span class="d">${fonteTxt("cadastro")}</span></div>${tabelaRAs()}<p class="e">Ponte Alta e 26 de Setembro: nenhum endereço identificado; limites a conferir.</p>`) : "";
    main.innerHTML = `<div class="trilha"><a href="#/">Início</a> › Lugar</div><div class="sec-kicker">UNIDADE DA FEDERAÇÃO - ${esc(U.regiao.toUpperCase())}</div><h1 class="titulo-pagina">${nome}</h1>
      <p class="sub">${n(U.pop)} habitantes (IBGE 2026) - ${U.mun_total} municípios. Taxas com numerador de 2025 usam esta população de 2026 como referência; a UF registrada pode representar local de atendimento, a confirmar com o DAF.</p>
      <div class="acts" style="margin-bottom:14px">${btnRel("uf", u, `Lugar - ${U.nome}`)}<a class="b2" href="#/relatorio?uf=${u}">Relatório deste estado</a></div>
      ${tabUFBR}
      ${leitura(itens.filter((x) => /^Cidades grandes|^Município grande/.test(x.q)))}
      <nav class="atalhos nao-imprime" aria-label="Ir para"><span>Ir para:</span><button type="button" data-ir="uf-pfpb">Farmácia Popular e CEAF</button><button type="button" data-ir="uf-rede">Rede de farmácias e municípios</button><button type="button" data-ir="uf-mais">CEAF, CESAF e indicadores</button></nav>
      <section class="grid2">
        ${cardWrap(`<div class="kind"><span>FARMÁCIA POPULAR - PESSOAS ATENDIDAS</span><span class="d">${fonteTxt("boletim")}</span></div><div class="big">${n(U.pfpb_2025)}</div><p class="e">em 2025 - ${sinal(pct(U.pfpb_2025, U.pfpb_2022))} desde 2022</p>${barras([["2022", U.pfpb_2022], ["2025", U.pfpb_2025]], {h: 90})}`)}
        ${cardWrap(`<div class="kind"><span>CEAF - USUÁRIOS</span><span class="d">${fonteTxt("dbdmbnafar")}</span></div><div class="big">${cs["2025"] ? n(cs["2025"].total) : "—"}</div><p class="e">em 2025${anosConf.includes("2025") ? ` ${divergencia}` : ""} - 2026 de janeiro a setembro (setembro ainda incompleto)</p>${barras(ceafSerie, {h: 90, cor: "#1351b4"})}${conflito ? `<p class="w">${divergencia} ${anosConf.map((a) => `Há ${cs[a].linhas_origem.length} registros para ${esc(U.nome)} em ${a} (${cs[a].linhas_origem.map((z) => n(z)).join(" e ")}).`).join(" ")} Usamos o maior até a confirmação da área técnica (DAF). Ano marcado com ¹ no gráfico.</p>` : ""}`)}
        ${cardWrap(`<div class="kind"><span>REDE DE FARMÁCIAS</span><span class="d">${fonteTxt("lista")}</span></div><div class="big">${n(U.farmacias)}</div><p class="e">farmácias participantes - ${u === "DF" ? textoRasDF() : `${U.mun_com_farmacia} de ${U.mun_total} municípios com farmácia`}</p>
          ${u === "DF" ? blocoRasDF() : ""}${u !== "DF" ? `<div class="sec-kicker" style="margin-top:12px">MUNICÍPIOS COM MAIS FARMÁCIAS</div>${barrasH(MUN.filter((x) => x.uf === u).sort((a, b) => b.farm - a.farm).slice(0, 8).map((x) => [x.nome, x.farm, `${n(x.farm / U.farmacias * 100, 1)}% do estado`]))}` : ""}
          ${sem.length ? `<div class="sec-kicker" style="margin-top:10px">CIDADES SEM FARMÁCIA (MAIORES DO PAÍS)</div>${tabela(["Município", "População"], sem.map((m) => [linkMun(m.municipio), n(m.pop)]), [1])}` : ""}
          ${menor.length ? `<div class="sec-kicker" style="margin-top:10px">CIDADES COM 100 MIL+ HAB. E MENOS FARMÁCIAS</div>${tabela(["Município", "Por 100 mil hab."], menor.map((m) => [linkMun(m.municipio), n(m.taxa, 2)]), [1])}` : ""}`)}
        ${u === "DF" ? cardWrap(`<div class="kind"><span>DF - FARMÁCIAS EM FUNCIONAMENTO POR REGIÃO ADMINISTRATIVA (CADASTRO DE 13/11/2026)</span><span class="d">${fonteTxt("cadastro")}</span></div><div id="mapa-df"></div>`) :
    cardWrap(`<div class="kind"><span>MUNICÍPIOS - FARMÁCIAS PARTICIPANTES</span><span class="d">${fonteTxt("lista")}</span></div><div id="mapa-mun"></div>`)}
        ${dfBloco}
      </section><section class="grid2">
        ${cardWrap(`<div class="kind"><span>TODOS OS MUNICÍPIOS - FARMÁCIAS PARTICIPANTES</span><span class="d">${fonteTxt("lista")}</span></div>
          <div class="filtro-mun"><input type="search" id="filtro-mun" placeholder="Filtrar município" aria-label="Filtrar município de ${nome}"><label>Exibir<select id="lm-mostra"><option value="todos">Todos os municípios</option><option value="sem">Municípios sem farmácia participante (${MUN.filter((x) => x.uf === u && !x.farm).length})</option><option value="com">Municípios com farmácia participante</option></select></label><label>Porte populacional<select id="lm-faixa"><option value="todas">Todos os portes</option><option value="ate20">Até 20 mil habitantes</option><option value="20a100">De 20 mil a 100 mil habitantes</option><option value="mais100">Acima de 100 mil habitantes</option></select></label>${btnCSV("csv-mun")}</div>
          <div id="lista-mun"></div>`, "span2")}
      </section>${blocoEstado(u)}`;
    const marca = (re, id) => { const k = [...main.querySelectorAll(".kind > span:first-child, .sec-kicker")].find((x) => re.test(x.textContent)); if (k) (k.closest(".card") || k).id = id; };
    marca(/^FARMÁCIA POPULAR - PESSOAS ATENDIDAS/i, "uf-pfpb"); marca(/^REDE DE FARMÁCIAS/i, "uf-rede"); marca(/^NESTE ESTADO/i, "uf-mais");
    const munUF = MUN.filter((x) => x.uf === u).sort((a, b) => b.farm - a.farm || a.nome.localeCompare(b.nome));
    const naFaixa = (pp, fx) => fx === "todas" || (fx === "ate20" ? pp <= 20000 : fx === "20a100" ? pp > 20000 && pp <= 100000 : pp > 100000);
    const desenha = () => {
      const f = norm(document.getElementById("filtro-mun").value), mo = document.getElementById("lm-mostra").value, fx = document.getElementById("lm-faixa").value;
      const l = munUF.filter((x) => (!f || norm(x.nome).includes(f)) && (mo === "todos" || (mo === "sem" ? !x.farm : x.farm)) && naFaixa(+x.pop || 0, fx));
      ligaCSV("csv-mun", munUF, l, `municipios_${u}.csv`, (x) => [x.ibge, x.nome, x.uf, x.pop || "", x.farm, x.farm && x.pop ? (x.farm / x.pop * 1e5).toFixed(2).replace(".", ",") : ""], ["Código IBGE", "Município", "UF", "População", "Farmácias participantes", "Por 100 mil hab."]);
      document.getElementById("lista-mun").innerHTML = `${tabela(["Município", "População", "Farmácias participantes", "Por 100 mil hab."], l.map((x) => [`<a href="#/municipio/${x.ibge}">${esc(x.nome)}</a>`, x.pop ? n(x.pop) : "—", x.farm ? n(x.farm) : '<span class="badge b-no">Nenhuma</span>', x.farm && x.pop ? n(x.farm / x.pop * 1e5, 1) : "—"]), [1, 2, 3])}<p class="e">${l.length} de ${munUF.length} municípios.</p>`;
    };
    if (document.getElementById("mapa-mun")) mapaMun(document.getElementById("mapa-mun"), u);
    desenhaIndUF();
    if (document.getElementById("mapa-df")) mapaDF(document.getElementById("mapa-df"));
    // os filtros da lista e do mapa andam juntos: mudar um muda o outro
    const mm = document.getElementById("mapa-mun");
    ["mostra", "faixa"].forEach((k) => document.getElementById(`lm-${k}`).addEventListener("change", (e) => {
      desenha(); if (!mm) return; mm.dataset[k] = e.target.value;
      const sm = mm.querySelector(`.mm-filtros select[data-f="${k}"]`); if (sm && sm.value !== e.target.value) { sm.value = e.target.value; sm.dispatchEvent(new Event("change")); }
    }));
    if (mm) mm.addEventListener("change", (e) => { const k = e.target.dataset && e.target.dataset.f; const sl = k && document.getElementById(`lm-${k}`); if (sl && sl.value !== e.target.value) { sl.value = e.target.value; desenha(); } });
    document.getElementById("filtro-mun").oninput = desenha; desenha();
  }

  function serieInd(i) {
    const d = i.dado || ""; const br = B.boletim; const {anos} = br;
    if (d === "pfpb_pessoas") return {valor: br.pessoas[3], ref: "2025", fonte: "boletim", serie: anos.map((a, k) => [a, br.pessoas[k]]), mapa: ["pfpb", (v) => n(v, 1)], extra: cardWrap(`<div id="trecho-mensal" class="trecho-alvo"></div><div class="kind"><span>POR MÊS</span><span class="d">${fonteTxt("oracle")}</span></div>${serieMensal(B.pfpb_mensal, {largo: true})}`, "span2")};
    if (d === "absorventes") return {valor: br.absorventes.pessoas[2], ref: `2026, ${PER_BOL.replace("/2026", "")}`, fonte: "boletim", serie: br.absorventes.anos.map((a, k) => [a, br.absorventes.pessoas[k]]), mapa: ["abs", (v) => n(v, 2)], nota: (B.boletim.referencia || {}).nota_absorventes ? `A conferir: ${B.boletim.referencia.nota_absorventes}` : ""};
    if (d.startsWith("cond:")) {
      const c = d.slice(5); const s = br.condicoes[c]; return {valor: s[3], ref: "2025", fonte: "boletim", serie: anos.map((a, k) => [a, s[k]])};
    }
    if (d === "municipios") return {valor: B.lista.municipios, ref: "30/11/2026", fonte: "lista", serie: anos.map((a, k) => [a, br.municipios[k]]), mapa: ["mun", (v) => `${n(v, 0)}%`]};
    if (d === "municipios_regiao") return {valor: br.municipios[4], ref: "2026*", fonte: "boletim", tabela: tabela(["Região", ...anos], Object.entries(br.municipios_regiao).map(([r, s]) => [esc(r), ...s.map((v) => n(v))]), [1, 2, 3, 4, 5])};
    if (d === "municipios_uf") return {valor: B.lista.municipios, ref: "30/11/2026", fonte: "lista", mapa: ["mun", (v) => `${n(v, 0)}%`], tabela: tabela(["UF", "Com farmácia", "Municípios", "%"], UFS.map((u) => (u === "DF" ? ["DF (por RA)", n(rasDFcom()), n(RAS_DF_N), `${n(coberturaMun(u), 0)}%`] : [u, n(B.uf[u].mun_com_farmacia), n(B.uf[u].mun_total), `${n(coberturaMun(u), 0)}%`])), [1, 2, 3])};
    if (d === "farmacias") return {valor: B.lista.farmacias, ref: "30/11/2026", fonte: "lista", serie: anos.map((a, k) => [a, br.farmacias_participantes[k]]), mapa: ["farm", (v) => n(v, 1)], nota: `Farmácias em funcionamento: ${n(B.cad_func.farmacias)} (DBDMPOPFARMA, extração ${B.cad_func.data}). A lista de participantes inclui farmácias sem funcionamento no momento.`};
    if (d === "farmacias_municipio") return {tabela: `${tabela(["Município", "UF", "População", "Farmácias por 100 mil hab."], B.municipios_menor_taxa.slice().sort((a, b) => a.taxa - b.taxa).map((m) => [esc(m.municipio), m.uf, n(m.pop), n(m.taxa, 2)]), [2, 3])}<div class="sec-kicker" style="margin-top:14px">MAIORES CIDADES SEM FARMÁCIA</div>${tabela(["Município", "UF", "População"], B.municipios_sem_farmacia.slice().sort((a, b) => b.pop - a.pop).map((m) => [esc(m.municipio), m.uf, n(m.pop)]), [2])}`, fonte: "lista"};
    if (d.startsWith("ceaf:")) {
      const g = d.slice(5); const v = (a) => B.ceaf_brasil[a][g]; return {valor: v("2025"), ref: "2025", fonte: "dbdmbnafar", serie: ["2023", "2024", "2025", "2026"].map((a) => [a === "2026" ? "2026*" : a, v(a)]), mapa: g === "total" ? ["ceaf", (x) => n(x, 2)] : null, nota: "2026: janeiro a agosto completos e setembro parcial. Uma pessoa pode estar em mais de um grupo."};
    }
    if (d === "ceaf_pcdt" || d === "ceaf_pcdt_uf") {
      const top = PCDT.slice().sort((a, b) => ((b.br["2025"] || [0])[0]) - ((a.br["2025"] || [0])[0])).slice(0, 20); return {fonte: "pcdt", tabela: `${tabela(["PCDT", "2023", "2025", "2026*"], top.map((x) => [`<a href="#/pcdt/${x.id}">${esc(x.t)}</a>`, n((x.br["2023"] || [0])[0]), n((x.br["2025"] || [0])[0]), n((x.br["2026"] || [0])[0])]), [1, 2, 3])}<div class="acts"><a class="b1" href="#/pcdt">Ver os ${PCDT.length} PCDTs</a></div>`, nota: d === "ceaf_pcdt_uf" ? `${PCDT.length} PCDTs com usuários por UF, 2023–2026. Cada um tem mapa e tabela na sua página.` : `${PCDT.length} PCDTs com usuários por ano, 2020–2026.`};
    }
    if (d === "ceaf_pcdt_med") {
      const l = []; PCDT.forEach((x) => Object.entries(x.med || {}).forEach(([c, sr]) => l.push([x, c, sr]))); l.sort((a, b) => (b[2]["2025"] || 0) - (a[2]["2025"] || 0));
      return {fonte: "dbdmbnafar", tabela: `${tabela(["PCDT", "Medicamento", "Usuários 2025"], l.slice(0, 25).map(([x, c, sr]) => {
        const md = B.medicamentos.find((y) => y.codigo === c); return [`<a href="#/pcdt/${x.id}">${esc(x.t)}</a>`, `<a href="#/medicamento/${c}">${esc(md ? md.nome : c)}</a>`, n(sr["2025"])];
      }), [2])}<p class="e">${l.length} combinações de PCDT e medicamento. Veja todas na página de cada PCDT.</p>`, nota: "Brasil, 2023–2026. Por UF ainda não incluído."};
    }
    if (d.startsWith("aq:") && B.aquisicoes) {
      const Q = B.aquisicoes; const k = d.slice(3); const lb = (a) => (a === "2026" ? "2026*" : a);
      if (k === "pdp") return {valor: Q.ano["2025"].pdp / Q.ano["2025"].valor * 100, unid: "%", ref: "2025", fonte: "aquis", serie: Q.anos.map((a) => [lb(a), Math.round(Q.ano[a].pdp / Q.ano[a].valor * 1000) / 10]), nota: "Percentual do valor contratado em itens marcados como PDP. A ficha pede produtos PDP em fase III: conferir com o DECIS."};
      return {valor: Q.itens_sctie[k]["2025"], ref: "2025", fonte: "aquis", serie: Q.anos.map((a) => [lb(a), Q.itens_sctie[k][a] || 0]), nota: `Itens distintos (código CATMAT) com contrato assinado pela ${k} no ano. Valor contratado em 2025: R$ ${n(((Q.unidade[`SCTIE|${k}`] || {})["2025"] || 0) / 1e9, 2)} bi.`};
    }
    if (d === "pfpb_bf" && B.pfpb_bf) {
      const F = B.pfpb_bf, T = (B.pfpb_mulheres || {}).total; const cp = `${MES[+F.comp.slice(4) - 1]}/${F.comp.slice(0, 4)}`;
      return {valor: F.ano, ref: `jan–${cp}`, fonte: "popfarma", nota: "Pessoas distintas (CPF) com marcação de Bolsa Família no atendimento; o acumulado conta cada pessoa uma vez.",
        tabela: `${tabela(["Período", "Beneficiários do Bolsa Família", "Total de pessoas atendidas", "% do total"], [[cp, n(F.mes), T ? n(T.mes) : "—", T ? `${n(F.mes / T.mes * 100, 1)}%` : "—"], [`jan–${cp}`, n(F.ano), T ? n(T.ano) : "—", T ? `${n(F.ano / T.ano * 100, 1)}%` : "—"], [`07/06/2023–${cp}`, n(F.acum), "—", "—"]], [1, 2, 3])}<p class="e">O acumulado começa em 07/06/2023 (início da marcação); o total de pessoas acumulado começa em jan/2023, por isso não há percentual nessa linha.</p>`};
    }
    if (d === "pfpb_hd" && B.pfpb_hd) {
      const H = B.pfpb_hd; const as = Object.keys(H).sort();
      return {valor: H["2025"], ref: "2025", fonte: "oracle_daf", serie: as.map((a) => [a === "2026" ? "2026*" : a, H[a]]), nota: "Pessoas que retiraram medicamentos para hipertensão e também para diabetes no ano. 2026* = janeiro a outubro."};
    }
    if (d === "pdm_mun" && B.pdm_mun) {
      const P = B.pdm_mun; const ms = Object.keys(P).sort(); const ul = ms[ms.length - 1], [an] = ms; const lb = (m) => `${MES[+m.slice(5) - 1]}/${m.slice(0, 4)}`;
      const pc = (m, u) => (nulo(P[m][u]) ? null : P[m][u] / B.uf[u].mun_total * 100); const vs = {}; UFS.forEach((u) => {
        const v = pc(ul, u); if (!nulo(v)) vs[u] = v;
      });
      const tot = UFS.reduce((s2, u) => s2 + B.uf[u].mun_total, 0), sm = (m) => UFS.reduce((s2, u) => s2 + (P[m][u] || 0), 0), completo = UFS.every((u) => !nulo(P[ul][u]));
      return {valor: completo ? sm(ul) / tot * 100 : null, unid: "%", ref: `${lb(ul)} - Brasil`, fonte: "oracle_daf", nota: completo ? `${n(sm(ul))} de ${n(tot)} municípios com beneficiárias em ${lb(ul)} (${lb(an)}: ${n(sm(an))}).` : `Há UFs sem registro em ${lb(ul)}: a taxa Brasil fica pendente de completude. A tabela mostra os recortes disponíveis.`,
        tabela: tabela(["UF", `% ${lb(an)}`, `% ${lb(ul)}`, `Municípios ${lb(ul)}`], UFS.slice().sort((a, b) => (vs[b] ?? -1) - (vs[a] ?? -1)).map((u) => [esc(B.uf[u].nome), nulo(pc(an, u)) ? "—" : `${n(pc(an, u), 1)}%`, nulo(pc(ul, u)) ? "—" : `${n(pc(ul, u), 1)}%`, nulo(P[ul][u]) ? "—" : `${n(P[ul][u])} de ${n(B.uf[u].mun_total)}`]), [1, 2, 3]),
        extra: cardWrap(`<div class="kind"><span>% DE MUNICÍPIOS COM BENEFICIÁRIAS - ${lb(ul).toUpperCase()}</span><span class="d">${fonteTxt("oracle_daf")}</span></div>${mapa(vs, (v) => `${n(v, 0)}%`, null, "Percentual de municípios com beneficiárias de absorventes")}`)};
    }
    if (d.startsWith("conitec:") && B.conitec) {
      const C = B.conitec[d.slice(8)]; if (!C) return null;
      if (!nulo(C.posicao)) return {valor: C.posicao, ref: "posição em 29/10/2026", fonte: "conitec", nota: C.como};
      const as = Object.keys(C.serie).sort(); return {valor: C.serie["2025"], ref: "2025", fonte: "conitec", serie: as.map((a) => [a === "2026" ? "2026*" : a, C.serie[a]]), nota: `${C.como} 2026* = até 29/10/2026.`};
    }
    if (d === "qualifar" && B.qualifar) {
      const Q = B.qualifar; const anos = Object.keys(Q.ano).sort(); let ac = 0; const pc = {}; UFS.forEach((u) => {
        pc[u] = (Q.uf[u] || 0) / B.uf[u].mun_total * 100;
      });
      return {valor: Q.total, ref: `acumulado até ${Q.ultima.split("-").reverse().join("/")}`, fonte: "qualifar", serie: anos.map((a) => [a, Q.ano[a]]), nota: "Barras: municípios habilitados em cada ano (não acumulado). Só municípios: estados e DF não constam no arquivo.",
        tabela: tabela(["Ano", "Habilitados no ano", "Acumulado"], anos.map((a) => {
          ac += Q.ano[a]; return [a, n(Q.ano[a]), n(ac)];
        }), [1, 2]),
        extra: cardWrap(`<div class="kind"><span>% DOS MUNICÍPIOS HABILITADOS POR UF</span><span class="d">${fonteTxt("qualifar")}</span></div>${mapa(pc, (v) => `${n(v, 0)}%`, null, "Percentual de municípios habilitados no Qualifar-SUS")}<p class="e">Municípios habilitados ÷ total de municípios da UF.</p>`)};
    }
    if (d === "ceaf_med_uf") {
      const l = B.medicamentos.filter((m) => m.serie["2025"]).sort((a, b) => b.serie["2025"] - a.serie["2025"]);
      return {fonte: "dbdmbnafar", tabela: `${tabela(["Medicamento", "UFs com usuários em 2025", "Usuários 2025 (Brasil)"], l.slice(0, 20).map((m) => [`<a href="#/medicamento/${m.codigo}">${esc(m.nome)}</a>`, n(Object.values(m.uf || {}).filter((z) => z["2025"]).length), n(m.serie["2025"])]), [1, 2])}<p class="e">${pl(B.medicamentos.length, "medicamento", "medicamentos")} com série por UF de 2023 a 2026. O detalhe por UF (mapa e tabela) está na página de cada medicamento. <a href="#/medicamentos">Ver todos</a>.</p>`, nota: "Pessoas distintas por medicamento, UF e ano; a mesma pessoa pode aparecer em mais de uma UF ou medicamento."};
    }
    if (d === "ceaf_medicamento") return {fonte: "dbdmbnafar", tabela: tabela(["Medicamento", "Grupo", "Usuários 2025"], B.medicamentos.slice(0, 20).map((m) => [`<a href="#/medicamento/${m.codigo}">${esc(m.nome)}</a>`, esc(m.grupo), n(m.serie["2025"])]), [2])};
    if (d.startsWith("cesaf:")) {
      const c = B.cesaf[d.slice(6)]; return {valor: c.tratamentos, ref: "jul–set/2026", fonte: "cesaf", nota: `${n(c.unidades)} unidades enviadas - ${pl(c.medicamentos, "medicamento diferente", "medicamentos diferentes")}.`, tabela: tabela(["Programa", "Tratamentos", "Unidades"], Object.entries(B.cesaf).sort((a, b) => b[1].tratamentos - a[1].tratamentos).map(([p, x]) => [esc(p), n(x.tratamentos), n(x.unidades)]), [1, 2])};
    }
    if (d.startsWith("decit:")) {
      const m = B.decit[d.slice(6)]; const as = ["2024", "2025", "2026", "2027"]; const dd = d.endsWith("4.01") ? 2 : 0; return {valor: m["2026"].realizado, ref: `2026, ${PER_DECIT}`, fonte: "siplam", unid: d.endsWith("4.01") ? "%" : "", meta: d.slice(6), tabela: tabela(["Ano", "Meta", "Realizado", "% da meta"], as.map((a) => [a, n(m[a].previsto, dd), nulo(m[a].realizado) ? "—" : n(m[a].realizado, dd), nulo(m[a].realizado) ? "—" : `${n(m[a].realizado / m[a].previsto * 100, 1)}%`]), [1, 2, 3])};
    }
    if (d.startsWith("dgits:")) {
      const s = B.dgits[d.slice(6)]; return {valor: s["2025"], ref: "2025", fonte: "dgits", serie: Object.entries(s).sort(), nota: "Série anual recebida do DGITS."};
    }
    return null;
  }

  function leituraDoPainel(i) {
    const P = () => leituraPfpb(), C = () => leituraCeaf(), E = () => leituraCesaf(), D = (d) => leituraDep(d);
    const pega = (f, ks) => {
      const l = f(); return ks.map((k) => l[k]).filter(Boolean);
    };
    const M = {"SCTIE-102": () => pega(P, [0, 1, 2, 5]), "SCTIE-114": () => pega(P, [3, 4, 6, 7]), "SCTIE-115": () => pega(P, [6, 7]), "SCTIE-111": () => pega(P, [4]), "SCTIE-113": () => pega(P, [4]), "SCTIE-112": () => pega(P, [3]),
      "SCTIE-033": () => pega(C, [0, 2, 3]), "SCTIE-034": () => pega(C, [1]), "SCTIE-035": () => pega(C, [1]), "SCTIE-036": () => pega(C, [1]),
      "SCTIE-014": () => pega(() => D("DECIT"), [0]), "SCTIE-018": () => pega(() => D("DECIT"), [1]), "SCTIE-013": () => pega(() => D("DECIT"), [2]),
      "SCTIE-002": () => pega(() => D("DGITS"), [0]), "SCTIE-003": () => pega(() => D("DGITS"), [0]), "SCTIE-004": () => pega(() => D("DGITS"), [1]), "SCTIE-005": () => pega(() => D("DGITS"), [1]), "SCTIE-006": () => pega(() => D("DGITS"), [2])};
    if ((i.dado || "").startsWith("cesaf:")) return leituraCesaf();
    if (i.dep === "DECIS") return leituraDep("DECIS");
    return M[i.id] ? M[i.id]() : [];
  }
  function leituraInd(i, x) {
    const it = [];
    if (x && x.serie && x.serie.length > 1 && i.dado !== "qualifar") {
      const ult = x.serie.filter((p) => !String(p[0]).includes("*")).pop(), [pri] = x.serie;
      if (ult && pri && ult[1] && pri[1] && ult !== pri) {
        const v = pct(ult[1], pri[1]); it.push({q: "Evolução", a: `${v >= 0 ? "Sim" : "Não"}: <b>${sinal(v)}</b> entre ${esc(pri[0])} e ${esc(ult[0])}.`, e: `De ${n(pri[1])} para ${n(ult[1])}.`});
      }
    }
    if (x && x.mapa) {
      const [k] = x.mapa; const vs = valores(k); const o = Object.keys(vs).sort((a, b) => vs[b] - vs[a]); it.push({q: "Maiores e menores valores", a: `Maior em <b>${esc(B.uf[o[0]].nome)}</b>, menor em <b>${esc(B.uf[o[o.length - 1]].nome)}</b>.`, e: `${x.mapa[1](vs[o[0]])} contra ${x.mapa[1](vs[o[o.length - 1]])} ${esc(METRICAS[k].unid)}.`});
    }
    if (i.dado && i.dado.startsWith("decit:")) {
      const m = B.decit[i.dado.slice(6)]["2026"]; const ok = m.realizado >= m.previsto; const dd = i.dado.endsWith("4.01") ? 2 : 0; it.push({q: "Meta de 2026", a: ok ? "<b>Meta cumprida.</b>" : `Faltam <b>${n(m.previsto - m.realizado, dd)}</b> para a meta.`, e: `Realizado ${n(m.realizado, dd)} de ${n(m.previsto, dd)} previstos, acumulado ${PER_DECIT} de 2026.`});
    }
    if (i.dado === "qualifar" && B.qualifar) {
      const Q = B.qualifar, tot = UFS.reduce((s2, u) => s2 + B.uf[u].mun_total, 0); const pc = (u) => (Q.uf[u] || 0) / B.uf[u].mun_total; const o = UFS.filter((u) => u !== "DF").sort((a, b) => pc(b) - pc(a));
      it.push({q: "Municípios habilitados", a: `<b>${n(Q.total)}</b> de ${n(tot)} municípios (${n(Q.total / tot * 100, 0)}%).`, e: `Maior proporção: ${esc(B.uf[o[0]].nome)} (${n(pc(o[0]) * 100, 0)}%). Menor: ${esc(B.uf[o[o.length - 1]].nome)} (${n(pc(o[o.length - 1]) * 100, 0)}%). O DF não consta como habilitado. Habilitações de 2012 a 2019.`});
    }
    // o que falta já aparece na linha de disponibilidade, no topo da página do indicador
    return it;
  }

  function unidPeloNome(nome) {
    const t = String(nome || "");
    const u = /^(Número|Nº|N°|Quantidade|Total)\b/i.test(t) ? "número absoluto" : /^(Percentual|Porcentagem)\b/i.test(t) ? "percentual (%)" : /^Proporção\b/i.test(t) ? "proporção" : /^Taxa\b/i.test(t) ? "taxa" : /^(Valor|Montante)\b/i.test(t) ? "valor em reais (R$)" : "";
    return u ? `${u} <small>(pelo título do indicador; a confirmar com a área)</small>` : '<span class="pend">a definir com a área responsável</span>';
  }
  function citacao(i, per, fonteNome) {
    const d = new Date(); const dd = (x) => String(x).padStart(2, "0");
    return `<details class="citar"><summary>Como citar este indicador</summary><p>BRASIL. Ministério da Saúde. ${ORG}. Painel de Indicadores da SCTIE. ${esc(i.id)} - ${esc(i.nome)}. ${per ? `${esc(per)}. ` : ""}${fonteNome ? `Fonte: ${esc(fonteNome)}. ` : ""}Versão do painel de ${esc(B.gerado_em)}. Acesso em ${dd(d.getDate())}/${dd(d.getMonth() + 1)}/${d.getFullYear()}.</p></details>`;
  }
  function pgIndicador(id, trecho) {
    const i = B.indicadores.find((x) => x.id === id); if (!i) return pgNaoEncontrado(); filtros(null, "");
    const x = serieInd(i);
    const topo = `<div class="trilha"><a href="#/">Início</a> › <a href="#/catalogo?dep=${i.dep}">Catálogo</a> › Indicador</div><div class="sec-kicker">${esc(i.id)} - ${esc(i.dep)}</div><h1 class="titulo-pagina">${esc(i.nome)}</h1>
      <div class="acts" style="margin-bottom:8px">${statusInd(i)}${btnRel("ind", i.id, i.nome)}</div>${dispLinha(i)}`;
    if (!x) {
      const lp = leitura([...leituraDoPainel(i), ...leituraInd(i, null)].slice(0, 6), {f: null});
      main.innerHTML = topo.replace(dispLinha(i), "") + cardWrap(`<div class="aguarda">${icoSit("sem_dados")}<div><h2>Aguardando dados da área responsável</h2><p>Este indicador faz parte do catálogo da SCTIE, mas o dado ainda não chegou ao painel. Isso não significa resultado zero.${(i.meta.comav || {}).definicao && FICHA_LIGADA ? " A definição e a metodologia estão na ficha técnica abaixo." : ""} Os resultados serão publicados depois do recebimento e da validação.</p>${i.meta.falta || i.obs ? `<p class="e"><b>Situação:</b> ${esc(i.meta.falta || i.obs)}</p>` : ""}
        <p class="aguarda-acts"><a class="b2" href="#/catalogo?sit=sem_dados&dep=${i.dep}">Outros indicadores do ${esc(i.dep)} aguardando dados</a><a class="b2" href="#/dep/${i.dep}">Ir para o ${esc(i.dep)}</a><a href="#/catalogo">Voltar ao catálogo</a></p></div></div>`) + lp + fichaTecnica(i, null); return;
    }
    main.innerHTML = `${topo + (x.meta ? "" : leitura([...leituraDoPainel(i), ...leituraInd(i, x).filter((q) => !(leituraDoPainel(i).length && /^(Evolução|Evolução do uso|Meta de 2026)$/.test(q.q)))].slice(0, 6), {f: x.fonte || null, ref: x.ref}))}<section class="grid2">
      ${x.meta ? cardMeta(x.meta) : ""}${!nulo(x.valor) && !x.meta ? cardWrap(`<div id="trecho-anual" class="trecho-alvo"></div>${(() => {
        // ano em curso parcial: ele fica em destaque (é o que a página inicial mostra) e o último ano completo vem logo abaixo
        const dd = x.unid === "%" ? 2 : 0; const par = (x.serie || []).find((p2) => String(p2[0]).includes("*") && !nulo(p2[1]));
        if (!par) return `<div class="kind"><span>VALOR MAIS RECENTE</span></div><div class="big">${n(x.valor, dd)}${x.unid || ""}</div><p class="e"><b>Referência:</b> ${esc(x.ref)} - <b>Fonte:</b> ${fonteTxt(x.fonte)}</p>`;
        const ano = String(par[0]).replace("*", "");
        const mesPar = x.fonte === "dbdmbnafar" ? cap(PER_CEAF.split(/\s+/).pop()) : "";
        return `<div class="kind"><span>${ano}, PERÍODO EM ANDAMENTO</span></div><div class="big">${n(par[1], dd)}${x.unid || ""}</div>${mesPar ? `<div class="kh-extra"><span class="tag-aviso">${ico("clock", "p")}${mesPar} parcial</span></div>` : ""}<p class="e">${mesPar ? `O ano ainda não terminou e ${mesPar.toLowerCase()} está incompleto na base: o número pode mudar até o fechamento.` : "O ano ainda não terminou: o número pode mudar até o fechamento. Isso não quer dizer que o dado seja parcial."}</p><p class="e ult-completo"><b>Último ano completo</b> (${esc(String(x.ref).replace(/\D*$/, ""))}): <b>${n(x.valor, dd)}${x.unid || ""}</b> - <b>Fonte:</b> ${fonteTxt(x.fonte)}</p>`;
      })()}${x.nota ? `<p class="e">${esc(x.nota)}</p>` : ""}${x.serie ? barras(x.serie) : ""}`) : ""}
      ${x.mapa ? cardWrap(`<div id="trecho-uf" class="trecho-alvo"></div><div class="kind"><span>POR UF - ${esc(METRICAS[x.mapa[0]].unid.toUpperCase())}</span><span class="d">${fonteTxt(METRICAS[x.mapa[0]].fonte)} - ${fonteTxt("ibge")}</span></div>${mapa(valores(x.mapa[0]), x.mapa[1], null, i.nome, DET[x.mapa[0]], brDe(x.mapa[0]))}${x.mapa[0] === "ceaf" ? (() => { const cf = UFS.filter((u) => Object.values(B.uf[u].ceaf || {}).some((y) => y.conflito)); return cf.length ? `<p class="aviso-uf"><span class="tag-aviso">${ico("clock", "p")}Em validação</span> ${listaPt(cf)} têm anos com registros conflitantes na origem. A posição desses estados é provisória; o total nacional não é a soma das UFs.</p>` : ""; })() : ""}`) : ""}
      ${x.tabela ? cardWrap(`<div class="kind"><span>DETALHAMENTO</span><span class="d">${fonteTxt(x.fonte)}</span></div>${x.tabela}`, "span2") : ""}
      ${x.extra || ""}</section>${fichaTecnica(i, x)}`;
    // recortes da mesma ficha (anual, mensal, por UF): abas com endereço próprio e o recorte escolhido em primeiro plano
    const REC = [["anual", "Anual"], ["mensal", "Mensal"], ["uf", "Por UF"]].filter(([k]) => document.getElementById(`trecho-${k}`));
    if (REC.length > 1) {
      const ativo = REC.some(([k]) => k === trecho) ? trecho : "anual";
      const grade = main.querySelector("section.grid2"); const card = document.getElementById(`trecho-${ativo}`).closest(".card");
      // as abas ficam logo depois do cabeçalho; o recorte escolhido vem antes do resumo e das análises complementares
      const ancora = main.querySelector(".disp-linha") || main.querySelector(".acts");
      ancora.insertAdjacentHTML("afterend", `<div id="rec-topo"></div>`); const topoRec = document.getElementById("rec-topo");
      if (grade && card && ativo !== "anual") { topoRec.after(card); card.classList.add("rec-ativo"); }
      topoRec.insertAdjacentHTML("afterend", `<nav class="abas-pag abas-ind" aria-label="Recortes deste indicador">${REC.map(([k, t]) => `<a href="#/indicador/${i.id}/${k}"${k === ativo ? ' aria-current="page" class="on"' : ""}>${t}</a>`).join("")}</nav>`); topoRec.remove();
      if (window.__abaFoco) { window.__abaFoco = false; setTimeout(() => { const a = main.querySelector(".abas-ind a.on"); if (a) a.focus({preventScroll: true}); }, 60); }
      main.querySelectorAll(".abas-ind a").forEach((a) => a.addEventListener("click", () => { window.__abaFoco = true; }));
    }
  }
  // modelo comum de metas: realizado, meta do ano, execução com marca de 100% e o que falta, sem sinal negativo no ano em andamento
  function cardMeta(kk) {
    const m = B.decit[kk]; const r = m["2026"].realizado, pv = m["2026"].previsto; const pc = kk === "4.01"; const dd = pc ? 1 : 0;
    const ex = r / pv * 100; const mx = Math.max(110, ex); const fz = pv - r;
    const un = {"4.01": ["ponto percentual", "pontos percentuais"], "4.02": ["sequência", "sequências"], "4.03": ["estudo", "estudos"]}[kk] || ["", ""];
    const fmt = (v) => `${n(v, dd)}${pc ? "%" : ""}`;
    return cardWrap(`<div class="kind"><span>META DE 2026 E REALIZADO ${esc(cap(PER_DECIT)).toUpperCase()}</span><span class="d">${fonteTxt("siplam")}</span></div>
      <div class="meta-nums"><div><span>Realizado</span><b>${fmt(r)}</b><small>Acumulado ${esc(PER_DECIT)} de 2026</small></div><div><span>Meta do ano</span><b>${fmt(pv)}</b><small>Apuração ${esc(DECPER[kk] || "periódica")}</small></div><div><span>Execução</span><b>${n(ex, 0)}%</b><small>Realizado dividido pela meta</small></div><div><span>${fz > 0 ? "Falta" : "Acima da meta"}</span><b>${n(Math.abs(fz), dd)}</b><small>${Math.abs(fz) === 1 ? un[0] : un[1]}</small></div></div>
      <div class="meta-barra" aria-hidden="true"><i class="${ex >= 100 ? "ok" : "atencao"}" style="width:${Math.min(ex, mx) / mx * 100}%"></i><b style="left:${100 / mx * 100}%"></b><span style="left:${100 / mx * 100}%">100%</span></div>
      <p class="e">${ex >= 100 ? "A meta do ano já foi atingida; o excedente aparece além da marca de 100%." : `O ano ainda está em andamento: a diferença mostra o que falta até dezembro, não um resultado negativo.`}${pc ? " Para este indicador, a diferença é em pontos percentuais." : ""} 2027 tem só a meta; o realizado fica indisponível até lá.</p>`, "span2");
  }
  // ficha técnica: metadados da planilha da COMAV + fonte e período usados no Painel
  const FICHA_LIGADA = false; // ficha técnica desligada a pedido; para voltar, trocar para true
  function fichaTecnica(i, x) {
    if (!FICHA_LIGADA) return "";
    const m = i.meta, c = m.comav || {}, f = x ? fonte(x.fonte) : null; const ni = (v) => (v ? esc(v) : '<span class="pend">não informado</span>');
    const lk = (u, t) => (u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t || u)}</a>` : "");
    const lim = [m.falta, x && x.nota, c.obs_comav].filter(Boolean).map(esc);
    const lin = [
      ["Definição", m.comav ? ni(c.definicao) : '<span class="pend">Pendência: indicador sem registro na planilha de metodologia da COMAV.</span>'],
      ["Unidade", m.unidade ? esc(m.unidade) : unidPeloNome(i.nome)], ["Período de referência no Painel", m.periodo ? esc(m.periodo) : '<span class="pend">a definir quando os dados chegarem</span>'], ["Cobertura territorial", m.cobertura ? esc(m.cobertura) : '<span class="pend">a definir com a área responsável</span>'],
      ["Fonte usada no Painel", f ? `${esc(f.nome)}${f.link ? ` - ${lk(f.link, `Consultar ${f.nome}`)}` : ""}<br><small>Período da fonte: ${ni(f.periodo)} - Extração: ${ni(f.extracao || f.data)} - Acesso: ${ni(f.acesso)}</small>` : '<span class="pend">sem dados no Painel</span>'],
      ["Fonte indicada na ficha (COMAV)", m.comav ? `${ni(c.origem || c.onde)}${c.link ? ` - ${lk(c.link, "Consultar a fonte indicada na ficha")}` : c.link_txt ? ` <small>(${esc(c.link_txt)})</small>` : ""}` : '<span class="pend">não informado</span>'],
      ["Regra de cálculo", m.comav ? `${ni(c.formula)}${c.formula_comav ? `<br><small>Sugestão da COMAV: ${esc(c.formula_comav)}</small>` : ""}` : '<span class="pend">não informado</span>'],
      ["Limitações", lim.length ? lim.join("<br>") : "Nenhuma registrada."],
      ["Disponibilidade no Painel", dispTxt(i)],
      ["Área responsável", m.comav ? ni(c.coord) : '<span class="pend">não informado</span>'],
      ["Faz parte da FQI?", m.comav ? ni(c.fqi) : '<span class="pend">não informado</span>']];
    return `<details class="ficha card"><summary>Ficha técnica e metodologia</summary><dl>${lin.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>${citacao(i, m.periodo, f ? f.nome : "")}</details>`;
  }

  function pgMedicamento(c) {
    const m = B.medicamentos.find((x) => x.codigo === c); if (!m) return pgNaoEncontrado(); filtros(null, "");
    const anos = ["2023", "2024", "2025", "2026"]; const s = anos.map((a) => [a === "2026" ? "2026*" : a, m.serie[a] ?? null]);
    const pos = B.medicamentos.filter((x) => x.serie["2025"]).sort((a, b) => b.serie["2025"] - a.serie["2025"]).findIndex((x) => x.codigo === c) + 1;
    const it = [];
    if (m.serie["2025"]) it.push({q: "Posição entre os medicamentos do CEAF", a: `É o <b>${pos}º</b> medicamento com mais usuários em 2025, entre ${B.medicamentos.filter((x) => x.serie["2025"]).length}.`, e: `${n(m.serie["2025"])} usuários em 2025.`});
    if (m.serie["2023"] && m.serie["2025"]) {
      const v = pct(m.serie["2025"], m.serie["2023"]); it.push({q: "Evolução do uso", a: `${v >= 0 ? "Sim" : "Não"}: <b>${sinal(v)}</b> entre 2023 e 2025.`, e: `De ${n(m.serie["2023"])} para ${n(m.serie["2025"])} usuários.`});
    } else if (!m.serie["2023"] && m.serie["2025"]) it.push({q: "Entrada no CEAF", a: "<b>Sem registro em 2023</b> na extração.", e: "Pode ser inclusão recente ou mudança de código. Conferir com o DAF."});
    const tx = {}; UFS.forEach((u) => {
      const q = ((m.uf || {})[u] || {})["2025"]; if (!nulo(q)) tx[u] = q / pop(u) * 1e5;
    });
    const ox = Object.keys(tx).sort((a, b) => tx[b] - tx[a]);
    if (ox.length > 1) it.push({q: "Usuários por 100 mil habitantes: maior e menor UF", a: `Mais em <b>${esc(B.uf[ox[0]].nome)}</b>, menos em <b>${esc(B.uf[ox[ox.length - 1]].nome)}</b>.`, e: `${n(tx[ox[0]], 1)} contra ${n(tx[ox[ox.length - 1]], 1)} usuários por 100 mil habitantes em 2025.${ox.length < 27 ? ` ${pl(27 - ox.length, "UF sem registro", "UFs sem registro")}.` : ""}`});
    const pcs = Object.entries(m.pcdt || {}).map(([nm, sr]) => ({x: PCDT.find((y) => y.nome === nm), v: sr["2025"] || 0, sr})).filter((o) => o.x).sort((a, b) => b.v - a.v);
    if (pcs.length && pcs[0].v) {
      const t = pcs.reduce((a, o) => a + o.v, 0); it.push({q: "Protocolos em que é usado", a: pcs.length === 1 ? `Só em <b>${esc(pcs[0].x.t)}</b>.` : `Em <b>${pcs.length}</b> PCDTs; o principal é <b>${esc(pcs[0].x.t)}</b> (${n(pcs[0].v / t * 100, 0)}%).`, e: "Usuários em 2025 por protocolo."});
    }
    const fx = m.faixa || {}; const fks = Object.keys(fx).sort(); const ftot = fks.reduce((a, k) => a + fx[k], 0);
    if (ftot) {
      const [top] = fks.slice().sort((a, b) => fx[b] - fx[a]); const id60 = fks.filter((k) => +k.split("-")[0] >= 61).reduce((a, k) => a + fx[k], 0); const crian = fks.filter((k) => +k.split("-")[1] <= 17).reduce((a, k) => a + fx[k], 0);
      it.push({q: "Perfil de quem usa", a: `A faixa com mais usuários é <b>${top} anos</b>.`, e: `61 anos ou mais: ${n(id60 / ftot * 100, 0)}% - até 17 anos: ${n(crian / ftot * 100, 0)}% (2025).`});
    }
    const cp = m.compra;
    if (cp) {
      const tv = Object.values(cp.v).reduce((a, b) => a + b, 0); const u25 = m.serie["2025"]; const v25 = cp.v["2025"];
      const soJud = (cp.un || []).length && cp.un.every((u) => u === "CGJUD");
      it.push({q: "Valor comprado pelo Ministério", a: soJud ? `Só <b>${reais(tv)}</b>, em compras para cumprir <b>decisões judiciais</b> (CGJUD).` : `<b>${reais(tv)}</b> em contratos de ${Object.keys(cp.v).sort()[0]} a ${Object.keys(cp.v).sort().slice(-1)[0]}${cp.tipo === "principio" ? " (mesmo princípio ativo, todas as apresentações)" : ""}.`, e: soJud ? (m.grupo === "Grupo 2" ? "No Grupo 2 a compra regular é feita pelos estados." : "Não há compra regular centralizada no painel.") : `Unidade compradora: ${(cp.un || []).join(", ")}. ${v25 && u25 && cp.tipo === "exata" && v25 / u25 >= 1 ? `Em 2025: ${reais(v25)} para ${n(u25)} usuários (cerca de R$ ${n(v25 / u25, 0)} por usuário no ano). ` : ""}${cp.lab ? "Há compra de laboratório oficial. " : ""}${cp.pdp ? "Item com PDP." : ""}`, w: cp.tipo === "principio" ? "Ligação só pelo princípio ativo: a dose da compra pode ser diferente desta apresentação." : "Ano de assinatura do contrato, não de entrega ao paciente."});
    } else it.push({q: "Compra centralizada", a: m.grupo === "Grupo 2" ? "Não: no <b>Grupo 2</b> a compra é dos <b>estados</b>." : m.grupo === "Grupo 1B" ? "Não diretamente: no <b>Grupo 1B</b> o Ministério repassa o recurso e o <b>estado compra</b>." : "Não foi encontrada compra centralizada no painel de aquisições.", e: "Fonte: painel de Aquisições centralizadas (2022–2026)."});
    const parecidos = B.medicamentos.filter((x) => x.codigo !== c && norm(x.nome).split(" ")[0] === norm(m.nome).split(" ")[0]).slice(0, 8);
    // nome em duas linhas: substância e concentração no título; forma e apresentação abaixo (o nome completo da origem fica na identificação)
    const pn = m.nome.match(/^(.*?\d[\d.,]*\s*(?:MG|MCG|G|UI|U|ML|%)(?:\s*\/\s*(?:ML|G|DOSE|H|DIA))?(?:\s*\+\s*[\d.,]+\s*(?:MG|MCG|UI|G)(?:\s*\/\s*(?:ML|G|DOSE))?)*)(?:\s+(.+))?$/i);
    const nomeT = pn ? titulo(pn[1]) : titulo(m.nome), nomeS = pn && pn[2] ? titulo(pn[2]) : "";
    const v23 = m.serie["2023"], v25 = m.serie["2025"];
    const fichaCompra = it.find((x) => /Valor comprado|Compra centralizada/.test(x.q));
    const ufTxt = it.find((x) => /maior e menor UF/.test(x.q)), perfTxt = it.find((x) => /Perfil de quem usa/.test(x.q));
    const usoTab = `<section class="grid2">${cardWrap(`<div class="kind"><span>USUÁRIOS ATENDIDOS POR ANO</span><span class="d">${fonteTxt("dbdmbnafar")}</span></div>${barras(s, {cor: "#1351b4"})}<p class="e">2026 é parcial (${esc(PER_CEAF)}).</p>`)}
      ${cardWrap(`<div class="kind"><span>IDENTIFICAÇÃO DA APRESENTAÇÃO</span></div>${tabela(["Campo", "Valor"], [["Nome na origem", `<small>${esc(m.nome)}</small>`], [`Código ${infoTip("Número interno do banco do CEAF (DBDMBNAFAR), criado pelo próprio sistema para cada apresentação de medicamento. Serve só para ligar as tabelas do banco entre si e não é um código oficial.")}`, esc(m.codigo)], [`CATMAT ${infoTip("Código do Catálogo de Materiais do governo federal. É o código oficial do medicamento nas compras públicas.")}`, esc(m.catmat)], ["Grupo de financiamento", esc(m.grupo)]])}`)}
      ${pcs.length ? cardWrap(`<div class="kind"><span>PCDTs EM QUE É USADO</span><span class="d">${fonteTxt("dbdmbnafar")}</span></div>${tabela(["PCDT", "2023", "2024", "2025", "2026*"], pcs.map((o) => [`<a href="#/pcdt/${o.x.id}">${esc(o.x.t)}</a>`, n(o.sr["2023"]), n(o.sr["2024"]), n(o.sr["2025"]), n(o.sr["2026"])]), [1, 2, 3, 4])}<p class="e">Usuários por protocolo: a mesma pessoa pode estar em mais de um.</p>`, "span2") : ""}</section>`;
    const outrasTab = parecidos.length ? `<section class="grid2">${cardWrap(`<div class="kind"><span>OUTRAS APRESENTAÇÕES COM O MESMO NOME INICIAL</span></div>${tabela(["Medicamento", "Grupo", "Usuários 2025"], parecidos.map((p2) => [`<a href="#/medicamento/${p2.codigo}">${esc(titulo(p2.nome))}</a>`, esc(p2.grupo), n(p2.serie["2025"])]), [2])}<p class="e">Cada apresentação é um item próprio do CEAF: nomes parecidos não são somados.</p>`, "span2")}</section>` : "";
    const perfilTab = ftot ? `<section class="grid2">${cardWrap(`<div class="kind"><span>USUÁRIOS POR FAIXA ETÁRIA - 2025</span><span class="d">${fonteTxt("pcdt")}</span></div>${perfTxt ? `<p class="meta-res">${perfTxt.a} ${perfTxt.e}</p>` : ""}${barrasH(fks.map((k) => [`${k} anos`, fx[k], `${n(fx[k] / ftot * 100, 1)}%`]))}<p class="e">Faixas de idade em ordem crescente; percentual sobre o total do medicamento em 2025.</p>`, "span2")}</section>` : "";
    const ufTab = ox.length ? `<section class="grid2">${cardWrap(`<div class="kind"><span>POR UF - USUÁRIOS 2025 POR 100 MIL HAB. IBGE 2026</span><span class="d">${fonteTxt("dbdmbnafar")} - ${fonteTxt("ibge")}</span></div>${ufTxt ? `<p class="meta-res">${ufTxt.a} ${ufTxt.e}</p>` : ""}${mapa(tx, (t) => n(t, 1), null, "Usuários por 100 mil habitantes")}`)}
      ${m.uf ? cardWrap(`<div class="kind"><span>TODAS AS UFs</span><span class="d">${fonteTxt("dbdmbnafar")}</span></div>${tabela(["UF", "2023", "2024", "2025", "2026*", "Por 100 mil (2025 / IBGE 2026)"], UFS.slice().sort((a, b) => (((m.uf[b] || {})["2025"]) || 0) - (((m.uf[a] || {})["2025"]) || 0)).map((u) => {
    const q = m.uf[u] || {}; return [`<a href="#/uf/${u}">${esc(B.uf[u].nome)}</a>`, n(q["2023"]), n(q["2024"]), n(q["2025"]), n(q["2026"]), !nulo(tx[u]) ? n(tx[u], 1) : "—"];
  }), [1, 2, 3, 4, 5])}`) : ""}</section>` : "";
    const compraTab = cp ? `<section class="grid2">${cardWrap(`<div class="kind"><span>COMPRA CENTRALIZADA PELO MINISTÉRIO - VALOR CONTRATADO</span><span class="d">${fonteTxt("aquis")}</span></div>${fichaCompra ? `<p class="meta-res">${fichaCompra.a} ${fichaCompra.e}</p>` : ""}${barras(B.aquisicoes.anos.map((a) => [a === "2026" ? "2026*" : a, cp.v[a] || 0]), {fmt: reais, eixo: (v) => (v ? reais(v) : "0")})}<p class="e">${cp.tipo === "exata" ? "Mesmo princípio ativo e dose" : "Mesmo princípio ativo (todas as apresentações)"}: <small>${cp.itens.map(esc).join(" - ")}</small>. Compra não é dispensação.</p>${fichaCompra && fichaCompra.w ? `<p class="w">${fichaCompra.w}</p>` : ""}`, "span2")}</section>`
      : `<div class="aviso-curto aviso-info" role="note">${ico("info-circle")}<div>${fichaCompra ? `${fichaCompra.a} ` : ""}A busca liga o CEAF às compras pelo nome do princípio ativo e da dose; não achar correspondência não quer dizer que não houve compra.</div></div>`;
    main.innerHTML = `<div class="trilha"><a href="#/">Início</a> › Medicamento</div><div class="sec-kicker">MEDICAMENTO - CEAF - ${esc(m.grupo.toUpperCase())}</div><h1 class="titulo-pagina med-tit">${esc(nomeT)}</h1>${nomeS ? `<p class="med-apres">${esc(nomeS)}</p>` : ""}
      <div class="acts" style="margin-bottom:14px">${btnRel("med", c, m.nome)}</div>
      <section class="kpis kpis-3 kpis-res">
        ${kpiRes({ic: ico("users"), prog: "Usuários em 2025", v: v25 ? n(v25) : "Sem dado", per: v25 && pos ? `${pos}º entre ${n(B.medicamentos.filter((x) => x.serie["2025"]).length)} medicamentos do CEAF` : "Pessoas atendidas no ano", f: "dbdmbnafar", info: "Pessoas distintas atendidas com esta apresentação em 2025."})}
        ${kpiRes({ic: ico("chart-line"), prog: "Evolução", v: v23 && v25 ? sinal(pct(v25, v23), 0) : "—", per: v23 && v25 ? `De ${n(v23)} em 2023 para ${n(v25)} em 2025` : v25 ? "Sem registro em 2023: pode ser inclusão recente ou mudança de código" : "Sem dados suficientes", f: "dbdmbnafar", info: "Variação entre dois anos completos. 2026 fica de fora porque é parcial."})}
        ${kpiRes({ic: ico("book-open"), prog: pcs.length > 1 ? "Protocolo principal" : "Protocolo associado", v: pcs.length ? `<span class="v-txt">${esc(pcs[0].x.t)}</span>` : "—", per: pcs.length > 1 ? `E mais ${pl(pcs.length - 1, "protocolo", "protocolos")}` : pcs.length ? "Único PCDT com usuários deste item" : "Sem protocolo associado na base", f: "dbdmbnafar"})}
      </section>
      ${secoesPag("sec-med", "Seções do medicamento", [["uso", "Uso e identificação", usoTab], ["outras", "Outras apresentações", outrasTab], ["perfil", "Perfil etário", perfilTab], ["uf", "Distribuição por UF", ufTab], ["aquisicoes", "Aquisições", compraTab]])}`;
  }


  function pgMunicipio(c) {
    const m = MUN.find((x) => x.ibge === c); if (!m) return pgNaoEncontrado(); filtros(null, "");
    // rotas por estrada e lista de farmácias do estado: carregadas uma vez por UF
    const faltam = [["ROTAS", "rotas"], ["FARM", "farm"]].filter(([g, d]) => !(window[g] && window[g][m.uf]) && !pgMunicipio[`tentou${d}${m.uf}`]);
    if (faltam.length) {
      let resta = faltam.length; const v = document.querySelector('script[src*="app.js"]').src.split("v=")[1] || "";
      faltam.forEach(([, d]) => {
        pgMunicipio[`tentou${d}${m.uf}`] = 1; const sc = document.createElement("script"); sc.src = `data/${d}/${m.uf}.js?v=${v}`; sc.onload = sc.onerror = () => {
          resta -= 1; if (!resta && location.hash.includes(c)) pgMunicipio(c);
        }; document.head.appendChild(sc);
      });
      main.innerHTML = '<p class="e">Carregando…</p>'; return;
    }
    const RT = ((window.ROTAS || {})[m.uf] || {})[c] || null; const SEM_CALCULO = "sem cálculo"; const rota = (x) => (RT && x.ibge in RT ? RT[x.ibge] : SEM_CALCULO);
    const U = B.uf[m.uf]; const doUF = MUN.filter((x) => x.uf === m.uf).sort((a, b) => b.farm - a.farm);
    const pos = doUF.findIndex((x) => x.ibge === c) + 1; const semUF = doUF.filter((x) => !x.farm).length;
    const temLL = !nulo(m.lat);
    const perto = temLL ? MUN.filter((x) => x.ibge !== c && !nulo(x.lat)).map((x) => ({...x, d: km(m, x)})).sort((a, b) => a.d - b.d) : [];
    if (RT) perto.forEach((x) => {
      const r = rota(x); x.rk = r === SEM_CALCULO ? NaN : r ? r[0] : Infinity; x.rh = r ? r[1] : null;
    });
    const comRota = RT ? perto.filter((x) => !Number.isNaN(x.rk)) : [];
    const pertoFarm = RT ? comRota.filter((x) => x.farm && x.rk < Infinity).sort((a, b) => a.rk - b.rk)[0] || null : perto.find((x) => x.farm);
    // para quem já tem farmácia: a cidade sem farmácia participante mais próxima (linha reta; estrada quando houver rota calculada)
    const pertoSem = m.farm ? perto.find((x) => !x.farm) || null : null;
    const semEstrada = RT && comRota.length && comRota.every((x) => x.rk === Infinity);
    const hTxt = (h) => (nulo(h) ? "" : h < 1 ? `${Math.round(h * 60)} min` : `${n(Math.floor(h), 0)} h ${String(Math.round((h % 1) * 60)).padStart(2, "0")}`);
    const viz = (RT ? comRota.slice(0, 13).sort((a, b) => a.rk - b.rk).slice(0, 8) : perto.slice(0, 8)); const vizFarm = viz.filter((x) => x.farm).length;
    // números do topo
    const kpi = (k, v, sub, cls = "", f = "lista", ref = "") => `<div class="kpi ${cls}"><div class="k">${k}</div><div class="v">${v}</div><div class="s">${sub}</div>${rodape(f, ref)}</div>`;
    const topo = `<section class="kpis kpis-4">
      ${kpi("Farmácias participantes", n(m.farm), m.farm ? `${n(m.farm / U.farmacias * 100, 1)}% das farmácias de ${esc(U.nome)}` : "nenhuma participante", m.farm ? "" : "kpi-alerta")}
      ${kpi("População", m.pop ? n(m.pop) : "—", m.pop ? (m.farm ? `${n(m.farm / m.pop * 1e5, 1)} farmácias por 100 mil hab.` : "habitantes sem farmácia participante") : "ainda não está na base", "", "ibge", "estimativa 2026")}
      ${kpi("No estado", m.farm ? `${pos}º` : `${semUF} de ${doUF.length}`, m.farm ? `de ${doUF.length} municípios em nº de farmácias` : `municípios ${({no: "do", na: "da", em: "de"})[PREP[m.uf]] || "de"} ${esc(U.nome)} sem farmácia participante do programa`)}
      ${m.farm ? kpi("Município mais próximo sem farmácia participante", pertoSem ? `<a href="#/municipio/${pertoSem.ibge}">${esc(pertoSem.nome)}</a>` : "—", pertoSem ? `${pertoSem.uf} - ${!nulo(pertoSem.rk) && pertoSem.rk < Infinity ? `${n(pertoSem.rk, 0)} km por estrada entre as sedes, ${hTxt(pertoSem.rh)} de carro` : `cerca de ${n(pertoSem.d, 0)} km em linha reta entre as sedes (rota por estrada não calculada)`} - ${n(pertoSem.pop)} hab.` : "todos os municípios com localização têm farmácia participante", "kpi-nome", "lista", `lista de ${B.lista.data}`) :
    kpi("Farmácia mais próxima por estrada", semEstrada ? "Sem rota" : pertoFarm && !nulo(pertoFarm.rk) ? `${n(pertoFarm.rk, 0)} km` : pertoFarm ? esc(pertoFarm.nome) : "—", semEstrada ? "sem ligação por estrada aos municípios do entorno (acesso fluvial ou aéreo)" : pertoFarm && !nulo(pertoFarm.rk) ? `${esc(pertoFarm.nome)} (${pertoFarm.uf}) - ${hTxt(pertoFarm.rh)} de carro, da sede de ${esc(m.nome)} à sede de ${esc(pertoFarm.nome)}` : "rota por estrada ainda não calculada para este município", semEstrada ? "kpi-alerta" : "", "rotas")}</section>`;
    // leitura gerencial
    const it = [];
    it.push(m.farm ? {q: "Farmácia Popular no município", a: `Sim: <b>${n(m.farm)}</b> farmácia${m.farm > 1 ? "s" : ""} participante${m.farm > 1 ? "s" : ""}.`, e: `É o ${pos}º município de ${esc(U.nome)} em número de farmácias.`} :
      {q: "Farmácia Popular no município", a: "<b>Não</b> há farmácia participante na lista.", e: `${esc(U.nome)} tem ${semUF} de ${doUF.length} municípios nessa situação.`});
    if (semEstrada && !m.farm) it.push({q: "Farmácia mais próxima", a: "<b>Não há rota por estrada</b> até os municípios do entorno.", e: "O acesso deve ser fluvial ou aéreo. A distância real depende do barco ou do voo.", w: "Município prioritário para estratégias de acesso fora da rede de farmácias."});
    else if (pertoFarm) it.push({q: m.farm ? "E nos municípios do entorno?" : "Onde há farmácia por perto?", a: m.farm ? `<b>${vizFarm} dos ${viz.length}</b> municípios do entorno têm farmácia participante.` : !nulo(pertoFarm.rk) && pertoFarm.rk < Infinity ? `Em <b>${esc(pertoFarm.nome)}</b> (${pertoFarm.uf}), a <b>${n(pertoFarm.rk, 0)} km</b> de carro (cerca de ${hTxt(pertoFarm.rh)}).` : `O município do entorno mais próximo com farmácia é <b>${esc(pertoFarm.nome)}</b> (${pertoFarm.uf}).`, e: m.farm ? "Entorno: os 8 municípios com sede mais próxima." : `${esc(pertoFarm.nome)} tem ${n(pertoFarm.farm)} farmácia${pertoFarm.farm > 1 ? "s" : ""} participante${pertoFarm.farm > 1 ? "s" : ""}. ${vizFarm} dos ${viz.length} municípios do entorno têm farmácia.`, w: !m.farm && ["AM", "PA", "AP", "RR", "AC"].includes(m.uf) ? "A proximidade no mapa não garante deslocamento fácil, sobretudo onde o acesso é fluvial." : ""});
    if (m.pop && m.farm) it.push({q: "Farmácias por habitante", a: `<b>${n(m.farm / m.pop * 1e5, 2)}</b> farmácias por 100 mil habitantes.`, e: `Taxa nacional: ${n(mediaBR.farm(), 1)}.`});
    else if (m.pop && !m.farm) it.push({q: "População afetada", a: `<b>${n(m.pop)}</b> habitantes sem farmácia participante no município.`, e: B.municipios_sem_farmacia.some((x) => x.municipio === m.nome && x.uf === m.uf) ? "Está entre os 15 maiores municípios do país nessa situação." : ""});
    else it.push({q: "Situação do estado", a: `<b>${n(U.mun_com_farmacia / U.mun_total * 100, 0)}%</b> dos municípios de ${esc(U.nome)} têm farmácia.`, e: `Brasil: ${n(mediaBR.mun(), 0)}%.`});
    it.forEach((x) => {
      if (!x.w) delete x.w;
    });
    const tabPerto = viz.map((x) => [`<a href="#/municipio/${x.ibge}">${esc(x.nome)}</a>${x.uf !== m.uf ? ` <small>(${x.uf})</small>` : ""}`, RT ? (x.rk === Infinity ? '<span class="badge b-no">sem rota</span>' : !nulo(x.rk) ? `${n(x.rk, 0)} km<br><small>${hTxt(x.rh)}</small>` : "—") : (x.pop ? n(x.pop) : "—"), x.farm ? n(x.farm) : '<span class="badge b-no">Nenhuma</span>']);
    main.innerHTML = `<div class="trilha"><a href="#/">Início</a> › <a href="#/uf/${m.uf}">${esc(U.nome)}</a> › Município</div>
      <div class="cab-pagina"><div><div class="sec-kicker">MUNICÍPIO - ${esc(U.nome.toUpperCase())} - IBGE ${esc(m.ibge)}</div><h1 class="titulo-pagina">${esc(m.nome)}</h1></div>
      <div class="acts">${btnRel("mun", c, `${m.nome} (${m.uf})`)}<a class="b2" href="#/uf/${m.uf}">Ver ${esc(U.nome)}</a></div></div>
      ${topo}${leitura(it, {f: "lista"})}
      <section class="grid-mapa">
        ${cardWrap(m.uf === "DF" ? `<div class="kind"><span>DF - FARMÁCIAS EM FUNCIONAMENTO POR REGIÃO ADMINISTRATIVA (CADASTRO DE 13/11/2026)</span><span class="d">${fonteTxt("cadastro")}</span></div><div id="mapa-df"></div><details class="tab-acess"><summary>Ver dados em tabela</summary>${tabelaRAs()}</details>` : `<div class="kind"><span>${esc(m.nome.toUpperCase())} NO MAPA DE ${esc(U.nome.toUpperCase())} - CONTORNO ESCURO</span><span class="d">${fonteTxt("lista")}</span></div><div id="mapa-mun"></div>`)}
        ${cardWrap(`<div class="kind"><span>MUNICÍPIOS DO ENTORNO</span><span class="d">${RT ? "distância por estrada - OpenStreetMap" : "sedes mais próximas"}</span></div>${tabela(["Município", RT ? "De carro" : "População", "Farmácias"], tabPerto, [1, 2])}<p class="e">${RT ? "Distância e tempo de carro entre as sedes, pela malha viária do OpenStreetMap (OpenRouteService). " : "Em ordem de proximidade das sedes. "}${semUF ? `<a class="lk" href="#/uf/${m.uf}">Ver os ${semUF} municípios sem farmácia de ${esc(U.nome)}</a>` : ""}</p>`)}
      </section>`;
    const FL = ((window.FARM || {})[m.uf] || {})[c] || [];
    // sem farmácia na cidade: mostra as da cidade mais próxima que tem
    const alvo = !FL.length && !nulo(m.lat) ? pertoFarm || perto.find((x) => x.farm) : null;
    if (alvo && !((window.FARM || {})[alvo.uf]) && !pgMunicipio[`tentoufarm${alvo.uf}`]) {
      pgMunicipio[`tentoufarm${alvo.uf}`] = 1; const sc = document.createElement("script");
      sc.src = `data/farm/${alvo.uf}.js?v=${document.querySelector('script[src*="app.js"]').src.split("v=")[1] || ""}`;
      sc.onload = sc.onerror = () => location.hash.includes(c) && pgMunicipio(c); document.head.appendChild(sc);
    }
    const FA = alvo ? ((window.FARM || {})[alvo.uf] || {})[alvo.ibge] || [] : [];
    if ((FL.length && !nulo(m.lat)) || (alvo && FA.length && !nulo(alvo.lat))) {
      const a = FL.length ? m : alvo; const LF = FL.length ? FL : FA;
      const dist = !FL.length ? (!nulo(alvo.rk) && alvo.rk < Infinity ? (alvo.rh && alvo.rk / alvo.rh < 25 ? `cerca de ${n(alvo.rk, 0)} km pela rota calculada (estimativa: cerca de ${hTxt(alvo.rh)}; pode haver trecho lento ou de balsa)` : `cerca de ${n(alvo.rk, 0)} km de carro (estimativa: cerca de ${hTxt(alvo.rh)})`) : `${n(alvo.d, 0)} km em linha reta (sem rota calculada)`) + " entre as sedes dos dois municípios" : "";
      const tit = FL.length ? `FARMÁCIAS PARTICIPANTES EM ${esc(m.nome.toUpperCase())} - MAPA DA CIDADE` : `NENHUMA FARMÁCIA DE ${esc(m.nome.toUpperCase())} (${m.uf}) NA LISTA DO FARMÁCIA POPULAR DE ${esc(B.lista.data)} - PARTICIPANTE MAIS PRÓXIMA EM ${esc(alvo.nome.toUpperCase())} (${alvo.uf})`;
      const cc = cardWrap(`<div class="kind"><span>${tit}</span><span class="d">${fonteTxt("lista")}</span></div>
        ${FL.length ? "" : `<p class="aviso-sem-farm">Nenhuma farmácia de <b>${esc(m.nome)} (${m.uf})</b> consta na lista de participantes do Farmácia Popular de ${esc(B.lista.data)}. Isso não indica ausência de outras farmácias no município. A unidade participante mais próxima indicada pelo painel fica em <a href="#/municipio/${esc(alvo.ibge)}"><b>${esc(alvo.nome)}</b> (${alvo.uf})</a>, a ${dist}. O ponto cinza no mapa é a sede de ${esc(m.nome)}.</p>${semEstrada ? '<p class="w">Não há ligação por estrada aos municípios do entorno; o acesso pode ser fluvial ou aéreo.</p>' : ""}`}
        <div class="cidade-wrap"><div class="mapa-cidade" id="mapa-cidade" role="region" aria-label="Mapa das ruas de ${esc(a.nome)}"></div>
        <div class="lista-farm"><div class="lista-farm-topo"><b>${n(LF.length)} farmácia${LF.length > 1 ? "s" : ""}${FL.length ? "" : ` em ${esc(a.nome)}`}</b><button type="button" class="b1" id="farm-todas"${semPos(LF) <= LIMITE_RA ? "" : " hidden"}>Mostrar todas no mapa</button></div>
          ${a.uf === "DF" ? `<p class="e" style="margin:4px 0">Lista: farmácias participantes de ${esc(B.lista.data)}. O mapa das RAs conta as farmácias em funcionamento no cadastro de 13/11/2026.</p><label class="farm-ra-sel">Região Administrativa <select id="farm-ra"><option value="">Todas (${n(LF.length)})</option>${contaRasDF().map(([r, v]) => `<option value="${esc(r)}">${esc(nomeRA(r))} (${v})</option>`).join("")}</select></label>` : ""}
          ${LF.length > 8 ? `<input type="search" id="farm-filtro" class="farm-filtro" placeholder="Filtrar por nome, rua ou bairro" aria-label="Filtrar farmácias">` : ""}
          <p class="e farm-status" id="farm-status" aria-live="polite"></p>
          ${LF.some((f) => f[6] === "end") && LF.some((f) => f[6] !== "end") ? `<label class="farm-exato"><input type="checkbox" id="farm-exato"> Só farmácias com posição pelo endereço exato (${n(LF.filter((f) => f[6] === "end").length)})</label>` : ""}
          <p class="farm-leg"><span><svg viewBox="0 0 24 34" width="12" height="17" aria-hidden="true"><path d="${PINO_D}" fill="#1351b4"/></svg>endereço exato</span><span><svg viewBox="0 0 24 34" width="12" height="17" aria-hidden="true"><path d="${PINO_D}" fill="#fff" stroke="#1351b4" stroke-width="2.5"/></svg>posição aproximada</span></p>
          <ol id="farm-lista">${LF.map((f, i) => `<li data-t="${esc(norm(f.join(" ")))}" data-ra="${esc(f[3] || (a.uf === "DF" ? "Sem RA identificada" : ""))}" data-exato="${f[6] === "end" ? 1 : 0}"><b>${esc(f[0])}</b><span>${esc(f[1])}${f[2] ? ` - ${esc(f[2])}` : ""}</span>${f[3] ? `<span class="farm-ra">RA ${esc(nomeRA(f[3]))}</span>` : ""}<span class="farm-prec${f[6] === "end" ? " ok" : ""}">${PREC_TXT[f[6]] || "Posição buscada pelo endereço ao abrir no mapa"}</span><span class="farm-acts"><button type="button" class="b2 ver-farm" data-i="${i}">Ver no mapa</button><a href="https://www.openstreetmap.org/search?query=${encodeURIComponent(`${f[1]}, ${a.nome}, ${a.uf}`)}" target="_blank" rel="noopener">Abrir no OpenStreetMap</a></span></li>`).join("")}</ol></div></div>
        <p class="e">Posição pelo endereço do IBGE (CNEFE, Censo 2022) ou, sem ele, pelo OpenStreetMap. Ponto aproximado aparece escrito.${FL.length ? "" : " A distância usa a mesma rota da tabela do entorno."} Mapa: © colaboradores do OpenStreetMap.</p>`);
      // mapa da cidade ao lado do mapa do estado; a tabela do entorno desce e ocupa a largura toda
      const gm = main.querySelector(".grid-mapa"); const ent = gm && gm.children[1];
      if (ent) { gm.classList.add("lado");
        // no DF o mapa das RAs é largo: a tabela das RAs já abre e ocupa o espaço que sobra no card
        if (a.uf === "DF") { gm.classList.add("lado-df"); const dt = gm.querySelector(".card details.tab-acess"); if (dt) dt.open = true; } ent.classList.add("span2"); ent.insertAdjacentHTML("beforebegin", cc); }
      else main.insertAdjacentHTML("beforeend", `<section class="grid2" style="margin-top:16px">${cc.replace('class="card ', 'class="card span2 ')}</section>`);
      mapaCidade(a, LF, FL.length ? null : m);
    }
    if (document.getElementById("mapa-mun")) mapaMun(document.getElementById("mapa-mun"), m.uf, c);
    if (document.getElementById("mapa-df")) { RA_DEST = decodeURIComponent(location.hash.split("/ra/")[1] || ""); mapaDF(document.getElementById("mapa-df")); }
  }
  // ---------- mapa da cidade com as farmácias (Leaflet + OpenStreetMap) ----------
  const LIMITE_PINOS = 30;
  const LIMITE_RA = 70;
  // DF tem um município só (Brasília); a comparação útil é por Região Administrativa
  const RAS_DF_TOTAL = 37;
  const nomeRA = (r) => (r === "SCIA" || r.startsWith("Sem ") ? r : titulo(r).replace(/\/(\S)/g, (_, l) => `/${l.toUpperCase()}`));
  function contaRasDF() {
    const c = {}; (((window.FARM || {}).DF || {})["5300108"] || []).forEach((f) => {
      const r = f[3] || "Sem RA identificada"; c[r] = (c[r] || 0) + 1;
    });
    return Object.entries(c).sort((a, b) => b[1] - a[1]);
  }
  function textoRasDF() {
    const e = contaRasDF().filter((x) => x[0] !== "Sem RA identificada");
    return e.length ? `1 município (Brasília) - ${e.length} de ${RAS_DF_TOTAL} Regiões Administrativas com farmácia` : "1 município (Brasília)";
  }
  function blocoRasDF() {
    const e = contaRasDF(); if (!e.length) return ""; const t = e.reduce((s2, x) => s2 + x[1], 0);
    return `<div class="sec-kicker" style="margin-top:12px">FARMÁCIAS PARTICIPANTES POR REGIÃO ADMINISTRATIVA</div>${barrasH(e.map(([r, v]) => [nomeRA(r), v, `${n(v / t * 100, 1)}% do DF`]))}
      <p class="e">A lista oficial traz só o bairro. A RA foi deduzida do bairro (ex.: Asa Sul e Asa Norte entram no Plano Piloto); conferir casos de limite com o Geoportal do DF.</p>`;
  }
  function carregaLeaflet() {
    if (window.L) return Promise.resolve();
    if (carregaLeaflet.p) return carregaLeaflet.p;
    const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css"; document.head.appendChild(css);
    carregaLeaflet.p = new Promise((ok, erro) => {
      const sc = document.createElement("script"); sc.src = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"; sc.onload = ok; sc.onerror = erro; document.head.appendChild(sc);
    });
    return carregaLeaflet.p;
  }
  // Mapa de fundo próprio (arquivo PMTiles do Brasil na VPS): não depende do servidor do OpenStreetMap.
  // Se não responder em 5 segundos, o mapa usa o OpenStreetMap e, se preciso, a CARTO.
  const MAPA_PROPRIO = "https://mapa.tusklabs.com.br/brasil.pmtiles";
  function usaMapaProprio() {
    if (usaMapaProprio.p) return usaMapaProprio.p;
    const lib = window.protomapsL ? Promise.resolve() : new Promise((ok, erro) => {
      const sc = document.createElement("script"); sc.src = "https://cdn.jsdelivr.net/npm/protomaps-leaflet@5.0.1/dist/protomaps-leaflet.js"; sc.onload = ok; sc.onerror = erro; document.head.appendChild(sc);
    });
    const ctl = new AbortController(); const prazo = setTimeout(() => ctl.abort(), 5000);
    const teste = fetch(MAPA_PROPRIO, {headers: {Range: "bytes=0-126"}, signal: ctl.signal}).then((r) => r.ok);
    usaMapaProprio.p = Promise.all([lib, teste]).then(([, ok]) => ok && Boolean(window.protomapsL)).catch(() => false).finally(() => clearTimeout(prazo));
    return usaMapaProprio.p;
  }
  // Abreviações da lista do site, por extenso, para a busca de endereço achar a rua.
  const ABREV = {AVE: "Avenida", AV: "Avenida", PRA: "Praça", PCA: "Praça", ROD: "Rodovia", TRV: "Travessa", TV: "Travessa", AL: "Alameda", EST: "Estrada", R: "Rua", ESTR: "Estrada", LGO: "Largo", QD: "Quadra"};
  function ruaPorExtenso(end) {
    const [rua, num] = String(end).split(/,\s*/); const p0 = rua.split(" "); const ab = ABREV[p0[0].replace(".", "").toUpperCase()];
    const r = (ab ? [ab, ...p0.slice(1)] : p0).join(" "); return /^\d+$/.test((num || "").trim()) ? `${num.trim()} ${r}` : r;
  }
  function lerCache(k) {
    try {
      return JSON.parse(localStorage.getItem(k) || "null");
    } catch (e) {
      return null;
    }
  }
  function gravaCache(k, v) {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch (e) {
      // sem armazenamento local: só não guarda
    }
  }
  let ultimaBusca = 0;
  async function buscaNominatim(params) {
    const espera = ultimaBusca + 1100 - Date.now(); if (espera > 0) await new Promise((ok) => setTimeout(ok, espera));
    ultimaBusca = Date.now();
    const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=br&${new URLSearchParams(params)}`, {headers: {"Accept-Language": "pt-BR"}});
    if (!r.ok) throw new Error("busca indisponível"); const j = await r.json(); return j[0] ? [+j[0].lat, +j[0].lon] : null;
  }
  // Endereço -> coordenada: rua, depois bairro, depois centro da cidade. Guarda o resultado no navegador.
  // posição já calculada pelo CNEFE do IBGE (CEP e número); sem ela, busca no OpenStreetMap
  const temPos = (f) => f.length > 6 && !nulo(f[4]);
  const PINO_D = "M12 0C5.4 0 0 5.3 0 11.9 0 20.8 12 34 12 34s12-13.2 12-22.1C24 5.3 18.6 0 12 0z";
  const PREC_TXT = {end: "Endereço exato", rua: "Aproximado: meio da rua", cep: "Aproximado: centro do CEP", bairro: "Aproximado: bairro"};
  const semPos = (L2) => L2.filter((f) => !temPos(f)).length;
  // contorno das RAs do DF, carregado uma vez
  const carregaRaLL = () => new Promise((ok) => {
    if (window.RA_LL) return ok(window.RA_LL); const v = document.querySelector('script[src*="app.js"]').src.split("v=")[1] || "";
    const sc = document.createElement("script"); sc.src = `data/mun/DF_RA_LL.js?v=${v}`; sc.onload = sc.onerror = () => ok(window.RA_LL || null); document.head.appendChild(sc);
  });
  // contorno oficial do município (IBGE), um arquivo por município, carregado quando o mapa da cidade abre
  const carregaLim = (cod) => new Promise((ok) => {
    window.LIM = window.LIM || {}; if (window.LIM[cod]) return ok(window.LIM[cod]);
    const sc = document.createElement("script"); sc.src = `data/lim/${cod}.js`; sc.onload = sc.onerror = () => ok(window.LIM[cod] || null); document.head.appendChild(sc);
  });
  const dentroAnel = ([y, x], anel) => {
    let d = false;
    for (let i = 0, j = anel.length - 1; i < anel.length; j = i++) {
      const [yi, xi] = anel[i]; const [yj, xj] = anel[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) d = !d;
    }
    return d;
  };
  // no DF, nomes como "Quadra 2" existem em várias RAs: o ponto achado só vale se cair dentro da RA da farmácia
  const aneisRA = (LL, ra) => {
    const ch = LL && Object.keys(LL).find((x) => norm(x) === norm(ra)); return ch ? LL[ch] : null;
  };
  // distância em km entre dois pontos [lat, lon]
  const distKm = ([a, b], [c, d]) => { const r = Math.PI / 180; const x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
  async function localiza(f, m, FL = []) {
    if (temPos(f)) return {ll: [f[4], f[5]], prec: {end: "rua", rua: "logr"}[f[6]] || f[6]};
    const k = `geo4|${m.ibge}|${f[1]}|${f[2]}|${f[3] || ""}`; const c0 = lerCache(k); if (c0) return c0;
    const UFN = B.uf[m.uf].nome; let res = null;
    const aneis = f[3] ? aneisRA(await carregaRaLL(), f[3]) : await carregaLim(m.ibge);
    // a busca às vezes acha um lugar com o mesmo nome em outra cidade: só vale dentro do contorno da RA ou do município
    // e, fora do DF, perto da sede (até 10 km) ou a até 5 km de outra farmácia já posicionada no mesmo município
    const perto = (pt) => distKm(pt, [m.lat, m.lon]) <= 10 || FL.some((g) => temPos(g) && distKm(pt, [g[4], g[5]]) <= 5);
    const vale = (pt) => pt && (!aneis || aneis.some((a) => dentroAnel(pt, a))) && (Boolean(f[3]) || perto(pt));
    const pt = await buscaNominatim({street: ruaPorExtenso(f[1]), city: f[3] ? nomeRA(f[3]) : m.nome, state: UFN});
    if (vale(pt)) res = {ll: pt, prec: "rua"};
    if (!res && f[2]) {
      const pb = await buscaNominatim({q: `${f[2].replace(/\s*\(.*$/, "")}, ${f[3] ? nomeRA(f[3]) : m.nome}, ${UFN}`}); if (vale(pb)) res = {ll: pb, prec: "bairro"};
    }
    if (!res && aneis && f[3]) {
      const a = aneis.reduce((x, y) => (y.length > x.length ? y : x)); const c = [a.reduce((t, q) => t + q[0], 0) / a.length, a.reduce((t, q) => t + q[1], 0) / a.length];
      res = {ll: dentroAnel(c, a) ? c : a[0], prec: "ra"};
    }
    if (!res && f[3]) {
      const pr = await buscaNominatim({q: `${nomeRA(f[3])}, ${UFN}`}); if (pr) res = {ll: pr, prec: "ra"};
    }
    if (!res) res = {ll: [m.lat, m.lon], prec: "cidade"};
    gravaCache(k, res); return res;
  }
  async function mapaCidade(m, FL, orig = null) {
    const el = document.getElementById("mapa-cidade"); const st = document.getElementById("farm-status");
    try {
      await carregaLeaflet();
    } catch (e) {
      el.innerHTML = `<div class="mapa-falha" role="status">${ico("info-circle")}<p>Não foi possível carregar o mapa agora. A lista abaixo continua disponível.</p></div>`; el.classList.add("sem-mapa"); return;
    }
    if (!document.body.contains(el)) return;
    const mp = window.L.map(el, {scrollWheelZoom: false}).setView([m.lat, m.lon], 14);
    mp.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noopener">Leaflet</a>');
    // fundo do OpenStreetMap; se a rede bloquear, troca sozinho para o da CARTO (mesmos dados do OpenStreetMap)
    const FUNDOS = [
      ["https://tile.openstreetmap.org/{z}/{x}/{y}.png", {maxZoom: 19, attribution: "© colaboradores do OpenStreetMap"}],
      ["https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png", {maxZoom: 19, subdomains: "abcd", attribution: "© colaboradores do OpenStreetMap, © CARTO"}]
    ];
    let avisoFundo = null;
    const poeFundo = (k) => {
      const fundo = window.L.tileLayer(...FUNDOS[k]).addTo(mp); let ok = 0; let erro = 0;
      fundo.on("tileload", () => {
        ok += 1; if (avisoFundo) { mp.removeControl(avisoFundo); avisoFundo = null; }
      });
      fundo.on("tileerror", () => {
        erro += 1; if (ok || erro < 4 || fundo.trocado) return; fundo.trocado = true;
        if (k + 1 < FUNDOS.length) { mp.removeLayer(fundo); poeFundo(k + 1); return; }
        avisoFundo = window.L.control({position: "topright"}); avisoFundo.onAdd = () => {
          const d = window.L.DomUtil.create("div", "aviso-fundo"); d.textContent = "O fundo do mapa não carregou agora. Os alfinetes e a lista abaixo continuam disponíveis."; return d;
        }; avisoFundo.addTo(mp);
      });
    };
    usaMapaProprio().then((ok) => {
      if (!document.body.contains(el)) return;
      if (ok) window.protomapsL.leafletLayer({url: MAPA_PROPRIO, flavor: "light", lang: "pt", maxDataZoom: 14, attribution: "© colaboradores do OpenStreetMap"}).addTo(mp);
      else poeFundo(0);
    });
    // o mapa pode nascer antes de o card ter tamanho final; recalcula quando o tamanho muda
    if (window.ResizeObserver) {
      const ro = new ResizeObserver(() => (document.body.contains(el) ? mp.invalidateSize() : ro.disconnect())); ro.observe(el);
    }
    const pino = window.L.divIcon({className: "pino-farm", html: `<svg viewBox="0 0 24 34" width="24" height="34" aria-hidden="true"><path d="${PINO_D}" fill="#1351b4"/><circle cx="12" cy="12" r="4.6" fill="#fff"/></svg>`, iconSize: [24, 34], iconAnchor: [12, 34], popupAnchor: [0, -30]});
    // posição aproximada (meio da rua, CEP, bairro): pino vazado
    const pinoAprox = window.L.divIcon({className: "pino-farm", html: `<svg viewBox="-1.5 -1.5 27 37" width="24" height="34" aria-hidden="true"><path d="${PINO_D}" fill="#fff" stroke="#1351b4" stroke-width="2.5"/><circle cx="12" cy="12" r="4" fill="#1351b4"/></svg>`, iconSize: [24, 34], iconAnchor: [12, 34], popupAnchor: [0, -30]});
    const PREC = {rua: "", cep: " (posição aproximada: centro do CEP)", logr: " (posição aproximada: meio da rua)", bairro: " (posição aproximada: bairro)", ra: " (posição aproximada: centro da RA)", cidade: " (posição aproximada: centro da cidade)"};
    const marcas = {};
    // contorno do município (no DF, o contorno mostrado é o da RA escolhida)
    if (m.uf !== "DF") {
      carregaLim(m.ibge).then((aneis) => {
        if (aneis && document.body.contains(el)) window.L.polygon(aneis, {color: "#1351b4", weight: 2, fill: false, interactive: false}).addTo(mp);
      });
    }
    // cidade sem farmácia: ponto cinza na sede e enquadramento das duas cidades
    if (orig && !nulo(orig.lat)) {
      window.L.circleMarker([orig.lat, orig.lon], {radius: 9, color: "#333", weight: 2, fillColor: "#888", fillOpacity: 0.85}).addTo(mp).bindTooltip(`Sede de ${esc(orig.nome)} (sem farmácia)`, {permanent: true, direction: "top", offset: [0, -8]});
      window.L.polyline([[orig.lat, orig.lon], [m.lat, m.lon]], {color: "#555", weight: 2, dashArray: "6 6"}).addTo(mp);
      mp.fitBounds([[orig.lat, orig.lon], [m.lat, m.lon]], {padding: [40, 40], maxZoom: 14});
    }
    const marca = async (i, abrir) => {
      const f = FL[i]; if (marcas[i]) {
        if (abrir) {
          mp.setView(marcas[i].getLatLng(), 16); marcas[i].openPopup();
        } return;
      }
      const r = await localiza(f, m, FL); if (!document.body.contains(el)) return;
      marcas[i] = window.L.marker(r.ll, {icon: r.prec === "rua" ? pino : pinoAprox, title: f[0]}).addTo(mp).bindPopup(`<b>${esc(f[0])}</b><br>${esc(f[1])}${f[2] ? `, ${esc(f[2])}` : ""}<br><small>${esc(m.nome)} (${m.uf})${PREC[r.prec]}</small>`);
      if (abrir) {
        mp.setView(r.ll, r.prec === "rua" ? 16 : 14); marcas[i].openPopup();
      }
      return r;
    };
    el.closest(".card").addEventListener("click", async (ev) => {
      const b = ev.target.closest(".ver-farm");
      if (b) {
        b.disabled = true; st.textContent = "Localizando o endereço…";
        try {
          const r = await marca(+b.dataset.i, true); st.textContent = r && r.prec !== "rua" ? `Endereço não encontrado no mapa; o alfinete ficou no ${{bairro: "bairro", ra: "centro da RA"}[r.prec] || "centro da cidade"}.` : "";
        } catch (e) {
          st.textContent = "A busca de endereço não respondeu. Tente de novo em instantes ou use o link do OpenStreetMap.";
        }
        b.disabled = false; return;
      }
      if (ev.target.id === "farm-todas") {
        ev.target.disabled = true; await mostraPinos(visiveis(), true); ev.target.disabled = false;
      }
    });
    // coloca os alfinetes das farmácias visíveis; uma nova escolha de RA interrompe a anterior
    let rodada = 0;
    const visiveis = () => [...document.querySelectorAll("#farm-lista li:not([hidden]) .ver-farm")].map((x) => +x.dataset.i);
    async function mostraPinos(idx, enquadra) {
      const eu = ++rodada; let k = 0;
      idx = [...idx.filter((i) => temPos(FL[i])), ...idx.filter((i) => !temPos(FL[i]))];
      try {
        for (let j = 0; j < idx.length; j++) {
          if (eu !== rodada) return;
          if (!temPos(FL[idx[j]])) st.textContent = `Buscando endereços: ${j + 1} de ${idx.length}… (cerca de 1 segundo cada)`; const r = await marca(idx[j], false); if (r && r.prec === "rua") k += 1;
          const mk = marcas[idx[j]]; const raAg = fr ? fr.value : "";
          if (eu !== rodada && mk && raAg && FL[idx[j]][3] !== raAg) mp.removeLayer(mk);
        }
        if (eu !== rodada) return;
        const g = window.L.featureGroup(idx.map((i) => marcas[i]).filter(Boolean)); if (enquadra && idx.length) mp.fitBounds(g.getBounds().pad(0.15), {maxZoom: 16});
        st.textContent = idx.length ? `${idx.length} no mapa: ${k} no endereço exato e ${idx.length - k} em posição aproximada (meio da rua, CEP ou bairro).` : "";
      } catch (e) {
        if (eu === rodada) st.textContent = "A busca de endereço parou de responder. As já localizadas continuam no mapa.";
      }
    }
    // DF: ao escolher a RA, o mapa vai para ela, mostra o contorno e os alfinetes só dela
    let contorno = null;
    async function focaRA(ra) {
      destacaRA(ra); rodada += 1; if (contorno) mp.removeLayer(contorno); contorno = null;
      Object.entries(marcas).forEach(([i, mk]) => (!ra || FL[i][3] === ra ? mk.addTo(mp) : mp.removeLayer(mk)));
      if (!ra) {
        mp.setView([m.lat, m.lon], 12); return;
      }
      const LL = await carregaRaLL(); const chave = LL && Object.keys(LL).find((x) => norm(x) === norm(ra));
      if (chave) {
        contorno = window.L.polygon(LL[chave], {color: "#1351b4", weight: 2, fillColor: "#1351b4", fillOpacity: 0.06, interactive: false}).addTo(mp);
        mp.fitBounds(contorno.getBounds(), {padding: [16, 16]});
      }
      const idx = visiveis(); if (idx.length && semPos(idx.map((i) => FL[i])) <= LIMITE_RA) mostraPinos(idx, !chave);
    }
    const fi = document.getElementById("farm-filtro"); const fr = document.getElementById("farm-ra"); const fx = document.getElementById("farm-exato");
    const filtra = () => {
      const q = fi ? norm(fi.value) : ""; const ra = fr ? fr.value : ""; const ex = fx && fx.checked; let k = 0;
      document.querySelectorAll("#farm-lista li").forEach((li) => {
        li.hidden = (q && !li.dataset.t.includes(q)) || (ra && li.dataset.ra !== ra) || (ex && li.dataset.exato !== "1"); if (!li.hidden) k += 1;
      });
      st.textContent = q || ra || ex ? (k ? `${k} farmácia${k === 1 ? "" : "s"} na lista.` : "Nenhuma farmácia participante nesta seleção.") : "";
      // no mapa, só ficam os alfinetes do que está na lista
      Object.entries(marcas).forEach(([i, mk]) => { const li = document.querySelector(`#farm-lista .ver-farm[data-i="${i}"]`); const vis = li && !li.closest("li").hidden; if (vis) mk.addTo(mp); else mp.removeLayer(mk); });
    };
    if (fi) fi.addEventListener("input", filtra); if (fx) fx.addEventListener("change", filtra);
    if (fr) fr.addEventListener("change", () => {
      filtra(); focaRA(fr.value);
    });
    // vindo do mapa das RAs: já abre filtrado na RA escolhida
    const raH = decodeURIComponent(location.hash.split("/ra/")[1] || "");
    if (fr && raH) {
      if (![...fr.options].some((o) => o.value === raH)) fr.insertAdjacentHTML("beforeend", `<option value="${esc(raH)}">${esc(nomeRA(raH))} (0)</option>`);
      fr.value = raH; filtra(); focaRA(raH); el.closest(".card").scrollIntoView({block: "start"});
    } else if (FL.length <= 300 && semPos(FL) <= LIMITE_RA) {
      // o mapa já abre com as farmácias marcadas (cidades muito grandes continuam pelo botão "Mostrar todas")
      mostraPinos(visiveis(), !orig);
    }
  }


  const ANOS_P = ["2020", "2021", "2022", "2023", "2024", "2025", "2026"];
  function pgPcdt(id) {
    const x = PCDT.find((y) => y.id === id); if (!x) return pgNaoEncontrado(); filtros(null, "");
    const v = (a) => (x.br[a] ? x.br[a][0] : null); const ord = PCDT.slice().sort((a, b) => ((b.br["2025"] || [0])[0]) - ((a.br["2025"] || [0])[0]));
    const pos = ord.indexOf(x) + 1; const totP = PCDT.reduce((s2, y) => s2 + ((y.br["2025"] || [0])[0]), 0); const homonimos = PCDT.filter((y) => slug(y.nome) === slug(x.nome));
    const taxa = {}; UFS.forEach((u) => {
      const q = (x.uf[u] || {})["2025"]; if (!nulo(q)) taxa[u] = q / pop(u) * 1e5;
    });
    const ou = Object.keys(taxa).sort((a, b) => taxa[b] - taxa[a]);
    const it = [];
    if (v("2025")) it.push({q: "Tamanho do protocolo", a: `É o <b>${pos}º</b> PCDT com mais usuários do CEAF em 2025, entre ${PCDT.length}.`, e: `${n(v("2025"))} usuários: ${v("2025") / totP * 100 < 0.05 ? "menos de 0,1%" : `${n(v("2025") / totP * 100, 1)}%`} da soma dos registros por PCDT. Pessoas podem constar em mais de um protocolo.`});
    const a0 = ANOS_P.find((a) => v(a)); if (a0 && a0 !== "2025" && v("2025")) {
      const c = pct(v("2025"), v(a0)); it.push({q: "Evolução", a: `${c >= 0 ? "Sim" : "Não"}: <b>${sinal(c)}</b> entre ${a0} e 2025.`, e: `De ${n(v(a0))} para ${n(v("2025"))} usuários.`});
    }
    if (ou.length > 1) it.push({q: "Usuários por 100 mil habitantes: maior e menor UF", a: `Maior em <b>${esc(B.uf[ou[0]].nome)}</b>, menor em <b>${esc(B.uf[ou[ou.length - 1]].nome)}</b>.`, e: `${n(taxa[ou[0]], 1)} contra ${n(taxa[ou[ou.length - 1]], 1)} usuários por 100 mil habitantes em 2025.${ou.length < 27 ? ` ${pl(27 - ou.length, "UF sem registro", "UFs sem registro")}.` : ""}`});
    if (x.med) {
      const ms = Object.entries(x.med).sort((a, b) => (b[1]["2025"] || 0) - (a[1]["2025"] || 0)); const md = B.medicamentos.find((y) => y.codigo === ms[0][0]); if (md && ms[0][1]["2025"]) it.push({q: "Medicamentos do protocolo", a: `<b>${pl(ms.length, "medicamento", "medicamentos")}</b>; o mais usado é <b>${esc(md.nome)}</b>.`, e: `${n(ms[0][1]["2025"])} usuários em 2025.`});
    }
    const g = x.br["2025"] || [0, 0, 0, 0];
    const evo = it.find((y) => y.q === "Evolução"), ufTxt = it.find((y) => /maior e menor UF/.test(y.q)), medTxt = it.find((y) => y.q === "Medicamentos do protocolo");
    const nMed = x.med ? Object.keys(x.med).length : 0;
    const histTab = `<section class="grid2">${cardWrap(`<div class="kind"><span>USUÁRIOS POR ANO</span><span class="d">${fonteTxt("pcdt")}</span></div>${barras(ANOS_P.map((a) => [a === "2026" ? "2026*" : a, v(a)]), {cor: "#1351b4"})}
        <p class="e">2026* é parcial e o último mês incluído ainda não foi identificado (arquivo recebido em 22/09/2026). Grupos em 2025: 1A ${n(g[1])} - 1B ${n(g[2])} - 2 ${n(g[3])}. Brasil = soma das UFs (quem foi atendido em mais de uma UF conta mais de uma vez; diferença abaixo de 0,2%).</p>`, "span2")}</section>`;
    const medTab = x.med ? `<section class="grid2">${cardWrap(`<div class="kind"><span>MEDICAMENTOS DO PROTOCOLO - USUÁRIOS</span><span class="d">${fonteTxt("dbdmbnafar")}</span></div>${medTxt ? `<p class="meta-res">${medTxt.a}</p>` : ""}${tabela(["Medicamento", "2023", "2024", "2025", "2026*"], Object.entries(x.med).sort((a, b) => (b[1]["2025"] || 0) - (a[1]["2025"] || 0)).map(([c, sr]) => {
    const md = B.medicamentos.find((y) => y.codigo === c); return [`<a href="#/medicamento/${c}">${esc(md ? titulo(md.nome) : c)}</a>`, n(sr["2023"]), n(sr["2024"]), n(sr["2025"]), n(sr["2026"])];
  }), [1, 2, 3, 4])}<p class="e">Uma pessoa pode usar mais de um medicamento do protocolo: as linhas não se somam.</p>`, "span2")}</section>` : "";
    const ufTab = `<section class="grid2">${cardWrap(`<div class="kind"><span>POR UF - USUÁRIOS 2025 POR 100 MIL HAB. IBGE 2026</span><span class="d">${fonteTxt("pcdt")} - ${fonteTxt("ibge")}</span></div>${ufTxt ? `<p class="meta-res">${ufTxt.a} ${ufTxt.e}</p>` : ""}${ou.length ? mapa(taxa, (t) => n(t, 1), null, "Usuários por 100 mil habitantes") : '<p class="e">Sem usuários por UF em 2025.</p>'}`)}
      ${cardWrap(`<div class="kind"><span>TODAS AS UFs</span><span class="d">${fonteTxt("pcdt")}</span></div>${tabela(["UF", "2023", "2024", "2025", "2026*", "Por 100 mil hab. (2025 / IBGE 2026)"], UFS.slice().sort((a, b) => ((x.uf[b] || {})["2025"] || 0) - ((x.uf[a] || {})["2025"] || 0)).map((u) => {
    const q = x.uf[u] || {}; return [`<a href="#/uf/${u}">${esc(B.uf[u].nome)}</a>`, n(q["2023"]), n(q["2024"]), n(q["2025"]), n(q["2026"]), !nulo(taxa[u]) ? n(taxa[u], 1) : "—"];
  }), [1, 2, 3, 4, 5])}`)}</section>`;
    main.innerHTML = `<div class="trilha"><a href="#/dep/DAF/ceaf/atendimento">DAF › CEAF</a> › <a href="#/dep/DAF/ceaf/pcdts">PCDTs</a> › Protocolo</div><div class="sec-kicker">PCDT - CEAF - USUÁRIOS ATENDIDOS</div><h1 class="titulo-pagina">${esc(x.t)}</h1>${homonimos.length > 1 ? `<p class="w">A origem contém ${homonimos.length} entradas com este nome ou variação de acento. Esta é a entrada ${homonimos.indexOf(x) + 1}; mantidas separadas até conciliação do código com o DAF.</p>` : ""}
      <div class="acts" style="margin-bottom:14px">${btnRel("pcdt", x.id, `PCDT - ${x.t}`)}<a class="b2" href="#/indicador/SCTIE-037">Ver indicador SCTIE-037</a></div>
      <section class="kpis kpis-3 kpis-res">
        ${kpiRes({ic: ico("users"), prog: "Usuários em 2025", v: v("2025") ? n(v("2025")) : "Sem dado", per: v("2025") ? `${pos}º entre ${PCDT.length} entradas de PCDT` : "Sem registro em 2025", f: "pcdt", info: "Contagem de usuários por protocolo: a mesma pessoa pode constar em mais de um PCDT."})}
        ${kpiRes({ic: ico("chart-line"), prog: "Evolução", v: evo ? sinal(pct(v("2025"), v(a0)), 0) : "—", per: evo ? evo.e.replace(/\.$/, "") + ` (${a0} a 2025)` : "Sem anos suficientes para comparar", f: "pcdt", info: "Variação entre anos completos. 2026 é parcial e fica de fora."})}
        ${kpiRes({ic: ico("pills"), prog: "Medicamentos", v: nMed ? n(nMed) : "—", per: nMed ? "medicamentos do CEAF ligados a este protocolo" : "Sem medicamentos ligados na base", f: "dbdmbnafar"})}
      </section>
      ${secoesPag("sec-pcdt", "Seções do protocolo", [["historico", "Histórico", histTab], ["medicamentos", "Medicamentos", medTab], ["uf", "Distribuição por UF", ufTab]])}`;
  }
  function listaPcdt(el) {
    const ord = PCDT.slice().sort((a, b) => ((b.br["2025"] || [0])[0]) - ((a.br["2025"] || [0])[0])); const v = (x, a) => (x.br[a] ? x.br[a][0] : null);
    el.innerHTML = `<div class="filtro-mun"><input type="search" id="filtro-pcdt" placeholder="Filtrar PCDT (ex.: artrite, asma, Parkinson)" aria-label="Filtrar PCDT">${btnCSV("csv-pcdt")}</div><div id="lista-pcdt"></div>`;
    const desenha = () => {
      const f = norm(document.getElementById("filtro-pcdt").value); const l = ord.filter((x) => !f || norm(x.nome).includes(f));
      ligaCSV("csv-pcdt", ord, l, "pcdts_ceaf.csv", (x) => [x.t, ...ANOS_P.map((a) => v(x, a))], ["PCDT", ...ANOS_P.map((a) => (a === "2026" ? "Usuários 2026 (parcial)" : `Usuários ${a}`))]);
      document.getElementById("lista-pcdt").innerHTML = `${tabela(["PCDT", "2023", "2024", "2025", "2026*", "Variação 2023–2025"], l.map((x) => [`<a href="#/pcdt/${x.id}">${esc(x.t)}</a>`, n(v(x, "2023")), n(v(x, "2024")), n(v(x, "2025")), n(v(x, "2026")), v(x, "2023") ? sinal(pct(v(x, "2025"), v(x, "2023"))) : "—"]), [1, 2, 3, 4, 5])}<p class="e">${l.length} de ${PCDT.length} entradas de PCDT - 2026 parcial - fonte: ${fonteTxt("pcdt")}. Nomes semelhantes da origem permanecem separados até conferência do código com o DAF; “—” indica ausência de registro.</p>`;
    };
    document.getElementById("filtro-pcdt").oninput = desenha; desenha();
  }
  function pgListaPcdt() {
    filtros(null, ""); const ord = PCDT.slice().sort((a, b) => ((b.br["2025"] || [0])[0]) - ((a.br["2025"] || [0])[0]));
    const v = (x, a) => (x.br[a] ? x.br[a][0] : null); const cres = ord.filter((x) => v(x, "2023") >= 1000 && v(x, "2025")).sort((a, b) => v(b, "2025") / v(b, "2023") - v(a, "2025") / v(a, "2023"));
    const tot = ord.reduce((s2, x) => s2 + v(x, "2025"), 0);
    main.innerHTML = `<div class="sec-kicker">CEAF - PROTOCOLOS CLÍNICOS E DIRETRIZES TERAPÊUTICAS</div><h1 class="titulo-pagina">${PCDT.length} entradas de PCDT com dados</h1>
      ${leitura([{f: "pcdt", ...top5Pcdt(ord, v, tot)},
    {q: "Protocolo que mais cresceu entre 2023 e 2025", a: `<b>${esc(cres[0].t)}</b>: ${sinal(pct(v(cres[0], "2025"), v(cres[0], "2023")))} entre 2023 e 2025.`, e: `Entre protocolos com pelo menos mil usuários em 2023. Depois: ${cres.slice(1, 3).map((x) => `${esc(x.t)} ${sinal(pct(v(x, "2025"), v(x, "2023")))}`).join("; ")}.`},
    {q: "Protocolos do CEAF com queda de usuários, 2023 a 2025", a: (() => {
      const q2 = ord.filter((x) => v(x, "2023") >= 1000 && v(x, "2025") < v(x, "2023")); return q2.length ? `<b>${pl(q2.length, "protocolo", "protocolos")}</b> com queda entre 2023 e 2025.` : "<b>Nenhum</b> dos protocolos com mil ou mais usuários caiu.";
    })(), e: `${ord.filter((x) => v(x, "2023") >= 1000 && v(x, "2025") < v(x, "2023")).map((x) => `${esc(x.t)} ${sinal(pct(v(x, "2025"), v(x, "2023")))}`).join("; ")}. Mudança de protocolo ou de código pode explicar quedas; conferir com o DAF.`}])}
      ${cardWrap(`<div id="lista-pcdt-box"></div>`)}`;
    listaPcdt(document.getElementById("lista-pcdt-box"));
  }

  function pgCondicao(c) {
    const s = B.boletim.condicoes[c]; if (!s) return pgNaoEncontrado(); filtros(null, ""); const a = B.boletim.anos;
    const v = pct(s[3], s[0]); const ord = Object.entries(B.boletim.condicoes).sort((x, y) => y[1][3] - x[1][3]).map((x) => x[0]);
    const it = [{q: "Evolução", a: `${v >= 0 ? "Sim" : "Não"}: <b>${sinal(v)}</b> de pessoas entre 2022 e 2025.`, e: `De ${n(s[0])} para ${n(s[3])}.`}, {q: "Posição entre as condições", a: `É a <b>${ord.indexOf(c) + 1}ª</b> condição com mais pessoas atendidas em 2025.`, e: `Entre ${ord.length} condições de saúde da DBDMPOPFARMA.`}];
    if (["Diabetes com doença cardiovascular", "Fraldas geriátricas"].includes(c)) it.push({q: "Motivo do crescimento", a: "Pela <b>gratuidade</b> instituída em fevereiro de 2025.", e: "Portaria GM/MS nº 6.613, de 13/02/2025."});
    const ind = B.indicadores.find((i) => i.dado === `cond:${c}`);
    const pos = ord.indexOf(c) + 1; const outra = ord[pos === 1 ? 1 : pos - 2];
    const motivo = it.find((x) => x.q === "Motivo do crescimento");
    main.innerHTML = `<div class="trilha"><a href="#/dep/DAF/pfpb/atendimento">Farmácia Popular</a> › <a href="#/dep/DAF/pfpb/condicoes">Condições de saúde</a> › Condição</div><div class="sec-kicker">FARMÁCIA POPULAR - CONDIÇÃO DE SAÚDE</div><h1 class="titulo-pagina">${esc(c)}</h1>
      <div class="acts" style="margin-bottom:14px">${ind ? `<a class="b2" href="#/indicador/${ind.id}">Ver indicador ${ind.id}</a>` : ""}${btnRel("cond", c, `Farmácia Popular - ${c}`)}</div>
      <section class="kpis kpis-3 kpis-res">
        ${kpiRes({ic: ico("users"), prog: "Pessoas atendidas em 2025", v: n(s[3]), per: "Último ano completo", f: "boletim", info: "Pessoas distintas atendidas no ano para esta condição."})}
        ${kpiRes({ic: ico("chart-bar"), prog: "Posição em 2025", v: `${pos}ª`, per: `entre ${ord.length} condições de saúde`, f: "boletim"})}
        ${kpiRes({ic: ico("chart-line"), prog: "Variação 2022 a 2025", v: sinal(v, 0), per: `De ${n(s[0])} para ${n(s[3])}, anos completos`, f: "boletim", info: "Só anos completos. O acumulado de 2026 é parcial e não entra na variação.", extra: motivo ? `<span>${motivo.a} ${motivo.e}</span>` : ""})}
      </section>
      <section class="grid2">${cardWrap(`<div class="kind"><span>PESSOAS ATENDIDAS POR ANO</span><span class="d">${fonteTxt("boletim")}</span></div>${barras(a.map((x, k) => [x, s[k]]))}<p class="e">A última barra é o acumulado parcial de 2026 (${esc(PER_BOL_LONGO)}), não o ano inteiro.</p>`)}
      ${cardWrap(`<div class="kind"><span>COMPARAR COM OUTRA CONDIÇÃO</span><span class="d">${fonteTxt("boletim")}</span></div><div id="cc-box">${blocoCmpCond(c, outra)}</div>`)}</section>`;
  }

  function pgCesaf(p) {
    const c = B.cesaf[p]; if (!c) return pgNaoEncontrado(); filtros(null, "");
    const tot = Object.values(B.cesaf).reduce((s, x) => s + x.tratamentos, 0); const ind = B.indicadores.find((i) => i.dado === `cesaf:${p}`);
    const it = [{q: "Participação do programa nos envios do CESAF", a: `<b>${n(c.tratamentos / tot * 100, 0)}%</b> dos tratamentos equivalentes enviados no trimestre.`, e: `${n(c.tratamentos)} de ${n(tot)} tratamentos equivalentes, julho a setembro de 2026.`},
      {q: "Medicamentos diferentes enviados ao programa", a: `Usa <b>${pl(c.medicamentos, "medicamento diferente", "medicamentos diferentes")}</b>.`, e: `${n(c.unidades)} unidades enviadas.`, w: c.tratamentos % 1 ? "Tratamentos com casas decimais na origem: conferir a conversão com a área." : ""}];
    main.innerHTML = `<div class="trilha"><a href="#/">Início</a> › Programa</div><div class="sec-kicker">CESAF - JULHO A SETEMBRO DE 2026</div><h1 class="titulo-pagina">${esc(p[0] + p.slice(1).toLowerCase())}</h1>
      <div class="acts" style="margin-bottom:14px">${ind ? `<a class="b2" href="#/indicador/${ind.id}">Ver indicador ${ind.id}</a>` : ""}${btnRel("cesaf", p, `CESAF - ${p}`)}</div>
      <section class="kpis kpis-3 kpis-res">
        ${kpiRes({ic: ico("clipboard-check"), prog: "Tratamentos equivalentes", v: n(c.tratamentos, c.tratamentos % 1 ? 1 : 0), per: `${n(c.tratamentos / tot * 100, 0)}% do total do CESAF no trimestre`, f: "cesaf", info: "Quantidade enviada dividida pela dose de um tratamento completo. Não é número de pacientes.", extra: c.tratamentos % 1 ? '<span class="tag-aviso">Casas decimais na origem: conferir a conversão</span>' : ""})}
        ${kpiRes({ic: ico("boxes"), prog: "Unidades enviadas", v: n(c.unidades), per: "Unidades da origem (comprimidos, frascos, ampolas)", f: "cesaf", info: "Cada unidade física enviada, na unidade informada pela origem para este programa."})}
        ${kpiRes({ic: ico("pills"), prog: "Medicamentos", v: n(c.medicamentos), per: pl(c.medicamentos, "medicamento diferente enviado", "medicamentos diferentes enviados"), f: "cesaf"})}
      </section>
      ${cesafDetalhe(p)}
      <section class="grid2">${cardWrap(`<div class="kind"><span>COMPARAR COM OS OUTROS PROGRAMAS</span><span class="d">${fonteTxt("cesaf")}</span></div>${tabela(["Programa", "Tratamentos", "Unidades", "Medicamentos"], Object.entries(B.cesaf).sort((a, b) => b[1].tratamentos - a[1].tratamentos).map(([k, x]) => [k === p ? `<b>${esc(titulo(k))}</b> <span class="badge b-ok">Este programa</span>` : `<a href="#/cesaf/${encodeURIComponent(k)}">${esc(titulo(k))}</a>`, n(x.tratamentos), n(x.unidades), x.medicamentos]), [1, 2, 3])}<p class="e">Cada programa usa a unidade da sua origem; a conversão em tratamentos de um programa não vale para os outros.</p>`, "span2")}</section>`;
    const lin = [...main.querySelectorAll(".card .tbl tbody tr")].find((r) => r.querySelector(".badge.b-ok")); if (lin) lin.classList.add("linha-atual");
  }
  function cesafDetalhe(p) {
    const CD = B.cesaf_det || {meses: [], mes: {}, uf: {}, med: []}; if (!CD.meses.length) return "";
    const mes = CD.mes[p] || []; const ufs = UFS.map((u) => [u, (CD.uf[u] || {})[p]]).filter((x) => x[1]).sort((a, b) => b[1][0] - a[1][0]); const meds = CD.med.filter((x) => x[0] === p).sort((a, b) => b[3] - a[3]);
    return `<section class="grid2">${mes.length ? cardWrap(`<div class="kind"><span>UNIDADES ENVIADAS POR MÊS (UNIDADES, NÃO TRATAMENTOS)</span><span class="d">${fonteTxt("cesaf")}</span></div>${barras(CD.meses.map((m, k) => [m, mes[k] || 0]), {fmt: compacto})}<p class="e">Unidades farmacêuticas (comprimidos, frascos, ampolas) enviadas em cada mês do trimestre.</p>`) : ""}
      ${meds.length ? cardWrap(`<div class="kind"><span>MEDICAMENTOS ENVIADOS NO TRIMESTRE</span><span class="d">${fonteTxt("cesaf")}</span></div>${tabela(["Medicamento", "Tratamentos equivalentes", "Unidades"], meds.map((x) => [esc(titulo(x[1])), n(x[2], x[2] % 1 ? 1 : 0), n(x[3])]), [1, 2])}`) : ""}
      ${ufs.length ? cardWrap(`<div class="kind"><span>ENVIOS POR UF NO TRIMESTRE (TRATAMENTOS E UNIDADES)</span><span class="d">${fonteTxt("cesaf")} - ${fonteTxt("ibge")}</span></div>${tabela(["UF", "Tratamentos equivalentes", "Unidades", "Tratamentos por 100 mil hab."], ufs.map(([u, v]) => [`<a href="#/uf/${u}">${esc(B.uf[u].nome)}</a>`, n(v[0], v[0] % 1 ? 1 : 0), n(v[1]), n(v[0] / pop(u) * 1e5, 2)]), [1, 2, 3])}<p class="e">Julho a setembro de 2026. Tratamentos equivalentes convertem as unidades enviadas em tratamentos completos; os dois números aparecem lado a lado. ${UFS.length - ufs.length ? `${UFS.length - ufs.length} UFs sem envio registrado para este programa no trimestre.` : ""}</p>`, "span2") : ""}</section>`;
  }

  // fonte dos dados de cada indicador: a base usada no Painel; sem dados, a fonte indicada na ficha da COMAV
  function fonteInd(i, html = true) {
    let x = null;
    try {
      x = serieInd(i);
    } catch (e) {
      x = null;
    }
    const c = (i.meta && i.meta.comav) || {};
    if (x && x.fonte) {
      const f = fonte(x.fonte); const t = `${f.nome}${f.extracao || f.data ? ` - extração ${f.extracao || f.data}` : ""}`; return html ? esc(t) : t;
    }
    const prev = c.origem || c.onde; const t = prev ? `Fonte indicada na ficha: ${prev}` : "Fonte não informada";
    return html ? `<span class="fonte-prev">${esc(t)}</span>` : t;
  }
  // acesso à fonte: pública (qualquer pessoa consulta) ou interna (base do Ministério); usa o campo "acesso" de cada fonte
  function acessoInd(i) {
    let x = null;
    try {
      x = serieInd(i);
    } catch (e) {
      x = null;
    }
    if (!x || !x.fonte) {
      return "";
    }
    const a = (fonte(x.fonte).acesso || "").toLowerCase();
    if (a.includes("públic") && a.includes("intern")) {
      return "Interna e pública";
    }
    return a.includes("públic") || x.fonte === "ibge" ? "Pública" : "Interna";
  }
  const seloAcesso = (t) => (t ? `<span class="badge ${t === "Pública" ? "b-pub" : t === "Interna" ? "b-int" : "b-mix"}">${t}</span>` : "—");
  function pgCatalogo(q) {
    filtros(null, ""); const sit = q.get("sit") || "", dep = q.get("dep") || "";
    const naSit = (i, s2) => !s2 || (s2 === "com" ? i.situacao === "com_dados" : i.situacao === s2);
    const lista = B.indicadores.filter((i) => naSit(i, sit) && (!dep || i.dep === dep));
    const deps = ["DAF", "DECIS", "DECIT", "DGITS"]; const cnt = (d, s2) => B.indicadores.filter((i) => (!d || i.dep === d) && naSit(i, s2)).length;
    const link = (s2, d) => `#/catalogo?sit=${s2}&dep=${d}`;
    const NSIT = {com: "Dados completos", parcial: "Dados parciais", sem_dados: "Aguardando dados"};
    let guardado = {}; try { guardado = JSON.parse(sessionStorage.getItem("cat-estado") || "{}"); } catch (e) { guardado = {}; }
    const qIni = guardado.sit === sit && guardado.dep === dep ? guardado.q || "" : "";
    // detalhe da linha: fonte, acesso, período, o que falta e observações, aberto pelo botão Detalhes
    const det = (i) => {
      const per = i.meta.periodo || ""; const falta = i.meta.falta || ""; const obs = i.obs && i.obs !== falta && i.obs !== per ? i.obs : "";
      return `<div class="cat-det" id="det-${i.id}" hidden><dl><div><dt>Fonte</dt><dd>${fonteInd(i)}</dd></div><div><dt>Acesso</dt><dd>${acessoInd(i) ? esc(acessoInd(i)) : "Não informado"}</dd></div>${per ? `<div><dt>Período</dt><dd>${esc(per)}</dd></div>` : ""}${i.situacao !== "com_dados" && falta ? `<div class="cd-largo"><dt>O que falta</dt><dd>${esc(falta)}</dd></div>` : ""}${obs ? `<div class="cd-largo"><dt>Observações</dt><dd>${esc(obs)}</dd></div>` : ""}</dl><p><a href="#/indicador/${i.id}">Abrir a página do indicador</a></p></div>`;
    };
    const linhas = lista.map((i) => [`<a href="#/indicador/${i.id}" class="cat-id">${i.id}</a>`, i.dep, `<a href="#/indicador/${i.id}" class="cat-nome">${esc(i.nome)}</a>${(sit === "parcial" || sit === "sem_dados") && i.meta.falta ? `<p class="cat-falta"><b>Falta:</b> ${esc((i.meta.falta.match(/^.+?[.;:](\s|$)/) || [i.meta.falta])[0].trim())} <span class="e">(texto completo em Detalhes)</span></p>` : ""}${det(i)}`, stDisp(i), `<button type="button" class="cat-abre" aria-expanded="false" aria-controls="det-${i.id}"><span>Detalhes</span><span class="sr-only"> de ${i.id}</span>${SETA_PG}</button>`]);
    const filtroAtivo = sit || dep;
    main.innerHTML = `<div class="cab-pag"><h1 class="titulo-pagina">Catálogo de indicadores</h1><p class="cab-versao">${ico("calendar-alt")}Uso interno - versão de ${esc(B.gerado_em)}</p></div>
      ${cartoesDisp(dep, sit)}
      ${cardWrap(`<div class="cat-cab"><h2 class="cat-tit">${ico("clipboard-list")}Consultar indicadores</h2><span id="cat-conta" class="cat-conta" role="status" aria-live="polite"></span></div>
        <div class="cat-filtros"><div class="cat-campo cat-q"><label for="cat-q">Buscar por código ou nome</label><input id="cat-q" type="search" placeholder="Por exemplo: 102 ou PCDT" autocomplete="off" value="${esc(qIni)}"></div>
          <div class="cat-campo"><label for="cat-dep">Departamento</label><select id="cat-dep">${["", ...deps].map((d) => `<option value="${d}"${d === dep ? " selected" : ""}>${d ? `${d} (${cnt(d, sit)})` : `Todos os departamentos (${cnt("", sit)})`}</option>`).join("")}</select></div>
          <a class="cat-limpa" id="cat-limpa" href="#/catalogo"${filtroAtivo || qIni ? "" : " hidden"}>Limpar filtros ${ICO_X}</a></div>
        ${filtroAtivo ? `<p class="cat-ativos">Filtros ativos: ${sit ? `<span class="chip">${NSIT[sit]}</span>` : ""}${dep ? `<span class="chip">${dep}</span>` : ""}</p>` : ""}
        ${lista.length ? `<div class="tab-cat">${tabela(["Código", "Área", "Indicador oficial", "Situação", `<span class="sr-only sem-ordem">Detalhes</span>`], linhas)}</div>
        <p class="vazio-cat" id="cat-vazio" role="status" hidden><b>Nenhum indicador encontrado.</b> Confira a grafia ou <a href="#/catalogo">limpe os filtros</a>.</p>
        <div class="acts cat-acts"><button type="button" class="b2" id="baixar-catalogo">${icoGer("baixar", "p")}<span>Baixar CSV</span></button></div>` : `<div class="vazio-cat" role="status"><p><b>Nenhum indicador encontrado</b></p><p class="e">${dep ? `O ${dep} não possui indicadores ${{com: "com dados completos", parcial: "com dados parciais", sem_dados: "aguardando dados"}[sit] || "nessa situação"}.` : "Nenhum indicador nessa situação."} Altere a seleção ou limpe os filtros.</p><p><a class="b1" href="#/catalogo">Limpar filtros</a></p></div>`}`)}
      <details class="cat-deps"><summary>${ico("chart-bar", "p")}Consultar distribuição por departamento</summary>${tabela(["Departamento", "Total", "Dados completos", "Dados parciais", "Aguardando dados"], deps.map((d) => [`<a href="${link("", d)}">${d}</a>`, n(cnt(d, "")), `<a href="${link("com", d)}">${n(cnt(d, "com"))}</a>`, `<a href="${link("parcial", d)}">${n(cnt(d, "parcial"))}</a>`, `<a href="${link("sem_dados", d)}">${n(cnt(d, "sem_dados"))}</a>`]).concat([["<b>SCTIE</b>", `<b>${n(cnt("", ""))}</b>`, `<b>${n(cnt("", "com"))}</b>`, `<b>${n(cnt("", "parcial"))}</b>`, `<b>${n(cnt("", "sem_dados"))}</b>`]]), [1, 2, 3, 4])}<p class="e">“Com dados” reúne completos e parciais. Aguardando dados significa que o dado ainda não chegou ao painel; não é resultado zero nem avaliação de desempenho dos departamentos.</p></details>
      <p class="fonte-pag"><span><b>Fonte:</b> Catálogo de indicadores da SCTIE</span><a href="#/fontes">Fontes e metodologia</a></p>`;
    if (!dep && !sit) main.insertAdjacentHTML("beforeend", cardWrap(`<div class="kind"><span>SITUAÇÃO DAS FRENTES E PRÓXIMOS DADOS</span></div>${tabela(["Frente", "O que já pode ser acompanhado", "Próxima informação necessária"], FRENTES.map((f) => f.map(esc)))}`));
    const cd = document.getElementById("cat-dep"); if (cd) cd.onchange = () => { location.hash = link(sit, cd.value); };
    const cq = document.getElementById("cat-q"); const conta = document.getElementById("cat-conta");
    const bate = (id, nome, t) => !t || norm(`${id} ${id.replace("SCTIE-", "")} ${nome}`).includes(t);
    const visiveis = () => { const t = norm(cq ? cq.value : ""); return lista.filter((i) => bate(i.id, i.nome, t)); };
    const aplica = () => {
      const t = norm(cq ? cq.value : ""); let k = 0;
      main.querySelectorAll(".tab-cat tbody tr").forEach((tr) => { const ok = bate(tr.querySelector(".cat-id").textContent, tr.querySelector(".cat-nome").textContent, t); tr.hidden = !ok; if (ok) k++; });
      const tot = t ? k : lista.length;
      if (conta) conta.textContent = t || filtroAtivo ? `${pl(tot, "indicador", "indicadores")} de ${n(B.indicadores.length)}` : pl(tot, "indicador", "indicadores");
      const v = document.getElementById("cat-vazio"); if (v) v.hidden = !(t && !k);
      const lp = document.getElementById("cat-limpa"); if (lp) lp.hidden = !(t || filtroAtivo);
      const bc = document.getElementById("baixar-catalogo"); if (bc) { bc.querySelector("span").textContent = `Baixar CSV (${n(tot)})`; bc.disabled = !tot; }
      try { sessionStorage.setItem("cat-estado", JSON.stringify({sit, dep, q: cq ? cq.value : ""})); } catch (e) { /* sem armazenamento */ }
    };
    if (cq) cq.oninput = aplica; aplica();
    const lp = document.getElementById("cat-limpa"); if (lp) lp.onclick = () => { try { sessionStorage.removeItem("cat-estado"); } catch (e) { /* sem armazenamento */ } if (cq) cq.value = ""; };
    main.querySelectorAll(".cat-abre").forEach((b) => (b.onclick = () => {
      const d2 = document.getElementById(b.getAttribute("aria-controls")); const ab = b.getAttribute("aria-expanded") !== "true";
      d2.hidden = !ab; b.setAttribute("aria-expanded", String(ab)); b.querySelector("span").textContent = ab ? "Recolher" : "Detalhes"; b.closest("tr").classList.toggle("aberta", ab);
    }));
    const bc = document.getElementById("baixar-catalogo"); if (bc) bc.onclick = () => baixarCSV("catalogo_sctie.csv", [["ID", "Departamento", "Indicador", "Disponibilidade", "Fonte dos dados (Painel)", "Acesso à fonte", "Período de referência", "O que falta", "Unidade", "Cobertura", "Fonte indicada (COMAV)", "Área responsável"],
      ...visiveis().map((i) => {
        const c = i.meta.comav || {}; return [i.id, i.dep, i.nome, dispTxt(i), fonteInd(i, false), acessoInd(i) || "—", i.meta.periodo, i.meta.falta, i.meta.unidade, i.meta.cobertura, c.origem || c.onde || "", c.coord || ""];
      })]);
  }

  // itens do relatório que contam pessoas (a nota de pessoas distintas só vale para eles)
  function contaPessoas(k) {
    const [t, id] = k.split("|");
    if (["uf", "med", "pcdt", "cond"].includes(t)) return true;
    if (t === "ind") { const i = B.indicadores.find((x) => x.id === id); return !!i && /pessoa|usuári|beneficiári/i.test(`${i.meta.unidade || ""} ${i.nome}`); }
    return false;
  }
  function linhaRelatorio(k) {
    const [t, id] = k.split("|");
    if (t === "uf") {
      const U = B.uf[id]; return Object.keys(METRICAS).map((m) => {
        const v = METRICAS[m].val(id); return [`${esc(U.nome)} - ${esc(METRICAS[m].nome)} (${esc(METRICAS[m].unid)})`, m === "mun" ? `${n(v, 0)}%` : n(v, METRICAS[m].d), m === "mun" ? `${n(mediaBR[m](), 0)}%` : n(mediaBR[m](), METRICAS[m].d), fonteTxt(METRICAS[m].fonte)];
      });
    }
    if (t === "ind") {
      const i = B.indicadores.find((x) => x.id === id); const x = serieInd(i); return [[`${esc(i.nome)}`, x && !nulo(x.valor) ? n(x.valor, x.unid === "%" ? 2 : 0) + (x.unid || "") + (x.ref ? ` (${esc(x.ref)})` : "") : "sem dados", "—", x ? fonteTxt(x.fonte) : esc(i.obs), dispTxt(i), i.meta.falta || i.meta.periodo || ""]];
    }
    if (t === "med") {
      const m = B.medicamentos.find((x) => x.codigo === id); return [[`${esc(m.nome)} - usuários CEAF`, `${n(m.serie["2025"])} (2025)`, "—", fonteTxt("dbdmbnafar")]];
    }
    if (t === "pcdt") {
      const x = PCDT.find((y) => y.id === id); return x ? [[`PCDT - ${esc(x.t)} - usuários do CEAF`, `${n((x.br["2025"] || [0])[0])} (2025)`, "—", fonteTxt("pcdt")]] : [];
    }
    if (t === "mun") {
      const m = MUN.find((x) => x.ibge === id); return [[`${esc(m.nome)} (${m.uf}) - farmácias participantes`, n(m.farm), "—", fonteTxt("lista")]];
    }
    if (t === "cond") {
      const s = B.boletim.condicoes[id]; return [[`Farmácia Popular - ${esc(id)}`, `${n(s[3])} (2025)`, "—", fonteTxt("boletim")]];
    }
    if (t === "cesaf") {
      const c = B.cesaf[id]; return [[`CESAF - ${esc(id)} - tratamentos`, `${n(c.tratamentos)} (jul–set/2026)`, "—", fonteTxt("cesaf")]];
    }
    return [];
  }
  // ---------- relatório: um bloco por item, com número, gráfico, mapa e leitura ----------
  function blocoRel(k) {
    const [t, id] = k.split("|"); const val = (v, ref, fonte) => `<div class="rel-num"><div class="big">${v}</div><div class="rel-meta">${ref ? `<span>${ref}</span>` : ""}${fonte ? `<span>Fonte: ${fonte}</span>` : ""}</div></div>`;
    const lst = (it) => (it.length ? `<ul class="leit-doc">${it.slice(0, 3).map((q) => `<li><b>${esc(String(q.q).replace(/:\s*$/, ""))}:</b> ${semSimNao(q.a)}${q.e ? ` <span class="rel-e">${q.e}</span>` : ""}</li>`).join("")}</ul>` : "");
    // bloco longo (com tabela ou mapa): título e primeira parte ficam juntos na página; o resto pode continuar na seguinte
    const icR = t === "ind" ? icoInd(id) : t === "uf" || t === "vz" ? icoGer("territorio") : t === "med" ? ico("fas fa-pills") : t === "pcdt" ? ico("fas fa-file-medical") : t === "cond" ? ico("fas fa-users") : "";
    const bloco = (kick, tit, esq, dir, it) => /<table|<figure/.test(esq + (dir || ""))
      ? `<section class="rel-bloco rel-longo"><div class="rel-topo"><div class="sec-kicker">${kick}</div><h2 class="rel-tit">${icR}<span>${tit}</span></h2>${esq}</div>${dir ? `<div class="rel-dir">${dir}</div>` : ""}${lst(it || [])}</section>`
      : `<section class="rel-bloco rel-curto"><div class="sec-kicker">${kick}</div><h2 class="rel-tit">${icR}<span>${tit}</span></h2><div class="rel-dupla"><div>${esq}</div><div>${dir || ""}</div></div>${lst(it || [])}</section>`;
    if (t === "ind") {
      const i = B.indicadores.find((x) => x.id === id); if (!i) return ""; const x = serieInd(i);
      if (!x) return bloco(i.dep, esc(i.nome), `<p class="e">${statusInd(i)}</p><p class="e">${esc(i.meta.falta || i.obs || "Sem dados no Painel.")}</p>`, "", []);
      const it = [...leituraDoPainel(i), ...leituraInd(i, x)];
      return bloco(esc(i.dep), esc(i.nome), `<p class="e">${i.situacao === "com_dados" ? "" : `${statusInd(i)} `}${esc(i.meta.periodo || "")}</p>${!nulo(x.valor) ? val(n(x.valor, x.unid === "%" ? 2 : 0) + (x.unid || ""), esc(x.ref || ""), fonteTxt(x.fonte)) : `<div class="rel-fonte">Fonte: ${fonteTxt(x.fonte)}</div>`}${x.serie ? barras(x.serie, {h: 120}) : ""}`,
        x.mapa ? `<div class="kind"><span>POR UF - ${esc(METRICAS[x.mapa[0]].unid.toUpperCase())}</span></div>${mapa(valores(x.mapa[0]), x.mapa[1], null, i.nome, DET[x.mapa[0]], brDe(x.mapa[0]))}` : (x.tabela || ""), it);
    }
    if (t === "uf") {
      const U = B.uf[id]; if (!U) return ""; const ks = ["pfpb", "ceaf", "farm", "mun", "abs"];
      const tab = tabela(["Indicador", "Estado", "Brasil", "Posição"], ks.map((k2) => {
        const v = METRICAS[k2].val(id); const p2 = posicao(k2, id); const f = (z) => (k2 === "mun" ? `${n(z, 0)}%` : n(z, METRICAS[k2].d));
        return [`${esc(METRICAS[k2].nome)} <small>(${esc(METRICAS[k2].unid)})</small>`, nulo(v) ? "—" : `<b>${f(v)}</b>`, f(mediaBR[k2]()), nulo(v) ? "—" : `${p2.p}º de ${p2.de}`];
      }), [1, 2, 3]);
      const cs = U.ceaf || {}; const it = []; ks.forEach((k2) => {
        const v = METRICAS[k2].val(id); if (nulo(v)) return; const p2 = posicao(k2, id); if (p2.p <= 3 || p2.p > p2.de - 3 || v < mediaBR[k2]() / 2) it.push({q: `${METRICAS[k2].nome}:`, a: `${p2.p}º de ${p2.de} estados.`, e: `${noUF(id)}: ${k2 === "mun" ? `${n(v, 0)}%` : n(v, METRICAS[k2].d)}; Brasil: ${k2 === "mun" ? `${n(mediaBR[k2](), 0)}%` : n(mediaBR[k2](), METRICAS[k2].d)}.`});
      });
      return bloco(`UNIDADE DA FEDERAÇÃO - ${esc(U.regiao.toUpperCase())}`, esc(U.nome), `<p class="e">${n(U.pop)} habitantes - ${U.mun_total} municípios - ${n(U.farmacias)} farmácias participantes</p>${tab}<div class="kind" style="margin-top:12px"><span>CEAF - USUÁRIOS POR ANO</span></div>${barras(["2023", "2024", "2025", "2026"].map((a) => [a === "2026" ? "2026*" : a, cs[a] ? cs[a].total : 0]), {h: 90})}`,
        `<div class="kind"><span>FARMÁCIA POPULAR - PESSOAS POR 100 HAB.</span></div>${mapa(valores("pfpb"), (v) => `${n(v, 1)} por 100 habitantes`, id, "Pessoas atendidas por 100 habitantes", DET.pfpb, brDe("pfpb"))}`, it);
    }
    if (t === "med") {
      const m = B.medicamentos.find((x) => x.codigo === id); if (!m) return ""; const tx = {}; UFS.forEach((u) => {
        const q = ((m.uf || {})[u] || {})["2025"]; if (!nulo(q)) tx[u] = q / pop(u) * 1e5;
      });
      return bloco(`MEDICAMENTO - CEAF - ${esc(m.grupo.toUpperCase())}`, esc(m.nome), val(n(m.serie["2025"]), "usuários em 2025", fonteTxt("dbdmbnafar")) + barras(["2023", "2024", "2025", "2026"].map((a) => [a === "2026" ? "2026*" : a, m.serie[a] ?? null]), {h: 110}) + (m.compra ? `<p class="e">Compra centralizada pelo Ministério: <b>${reais(Object.values(m.compra.v).reduce((a, b) => a + b, 0))}</b> (${Object.keys(m.compra.v).sort()[0]}–${Object.keys(m.compra.v).sort().slice(-1)[0]}).</p>` : ""),
        Object.keys(tx).length ? `<div class="kind"><span>USUÁRIOS POR 100 MIL HAB. - 2025</span></div>${mapa(tx, (v) => n(v, 1), null, "Usuários por 100 mil habitantes")}` : "", []);
    }
    if (t === "pcdt") {
      const x = PCDT.find((y) => y.id === id); if (!x) return ""; const tx = {}; UFS.forEach((u) => {
        const q = (x.uf[u] || {})["2025"]; if (!nulo(q)) tx[u] = q / pop(u) * 1e5;
      });
      return bloco("PCDT - CEAF", esc(x.t), val(n((x.br["2025"] || [0])[0]), "usuários em 2025", fonteTxt("pcdt")) + barras(ANOS_P.map((a) => [a === "2026" ? "2026*" : a, (x.br[a] || [0])[0]]), {h: 110}),
        `<div class="kind"><span>USUÁRIOS POR 100 MIL HAB. - 2025</span></div>${mapa(tx, (v) => n(v, 1), null, "Usuários por 100 mil habitantes")}`, []);
    }
    if (t === "cond") {
      const c = B.boletim.condicoes[id]; if (!c) return "";
      return bloco("FARMÁCIA POPULAR - CONDIÇÃO DE SAÚDE", esc(id), val(n(c[3]), "pessoas atendidas em 2025", fonteTxt("boletim")), barras(B.boletim.anos.map((a, k2) => [a, c[k2]]), {h: 120}), [{q: "Variação:", a: `${sinal(pct(c[3], c[0]), 0)} entre 2022 e 2025.`}]);
    }
    if (t === "cesaf") {
      const c = B.cesaf[id]; if (!c) return ""; const ms = (B.cesaf_det && B.cesaf_det.mes[id]) || null;
      return bloco("CESAF - JULHO A SETEMBRO DE 2026", esc(titulo(id)), val(n(c.tratamentos, 0), `tratamentos - ${n(c.unidades)} unidades - ${pl(c.medicamentos, "medicamento", "medicamentos")}`, fonteTxt("cesaf")), ms ? `<div class="kind"><span>UNIDADES POR MÊS</span></div>${barras(B.cesaf_det.meses.map((m2, k2) => [m2, ms[k2] || 0]), {h: 110, fmt: compacto})}` : "", []);
    }
    if (t === "card") {
      let o = null; try { o = JSON.parse(localStorage.getItem(`busca-sctie-rel:${k}`) || "null"); } catch (e) { o = null; }
      if (!o) return bloco("PAINEL", esc(k.split("#").pop()), '<p class="e">O conteúdo deste cartão não foi encontrado neste navegador. Abra a página do cartão e adicione de novo.</p>', "", []);
      const tit = o.tit.charAt(0) + o.tit.slice(1).toLowerCase();
      return bloco(esc(o.pag.toUpperCase()), esc(tit).replace(/\b(sctie|ceaf|cesaf|pfpb|ufs?|pcdts?|daf|decit|decis|dgits|sus|pdps?|ibge|catmat|ivs|df|ras?|cgceaf|ms|ifa)\b/gi, (m) => m.toUpperCase()), `<div class="rel-cartao">${o.html}</div><p class="e rel-e">${o.filt && o.filt.length ? `Filtros: ${esc(o.filt.join(" - "))}. ` : ""}Conteúdo como estava no painel em ${o.em}${o.base ? `, base de ${esc(o.base)}` : ""}.${o.base && o.base !== B.gerado_em ? ` <b>Os dados do painel foram atualizados em ${esc(B.gerado_em)}: abra a página do cartão para ver os números novos.</b>` : ""}</p>`, "", []);
    }
    if (t === "vz") {
      // vazios assistenciais: o mesmo painel da aba Distribuição territorial, sem filtros e com a tabela inteira
      const h = blocoPrioritarios(); if (!window.PRIO) return bloco("DAF - FARMÁCIA POPULAR", "Vazios assistenciais", '<p class="e">Carregando os municípios prioritários…</p>', "", []);
      const d = document.createElement("div"); d.innerHTML = h;
      d.querySelectorAll(".acts, .vz-filtros, #prio-conta, .vz-tit, .mapa-dica").forEach((x) => (x.closest("p") && x.id === "prio-conta" ? x.closest("p") : x).remove());
      const w = d.querySelector(".tabela-wrap"); if (w) w.removeAttribute("style");
      const es = [...d.querySelectorAll(".card > p.e")]; const intro = es[0] ? es[0].outerHTML : "", nota = es.length > 1 ? es[es.length - 1].outerHTML : "";
      const k = d.querySelector(".kpis"), g = d.querySelector(".card .grid2"), f = d.querySelector("figure");
      return bloco("DAF - FARMÁCIA POPULAR - DISTRIBUIÇÃO TERRITORIAL", "Vazios assistenciais: municípios prioritários sem farmácia participante",
        `${intro}${k ? k.outerHTML : ""}${g ? g.outerHTML : ""}${f ? `<p class="rel-tabela-tit">Onde estão os municípios</p>${f.outerHTML}` : ""}${w ? `<div class="rel-tabela"><p class="rel-tabela-tit">Municípios, do mais distante ao mais perto da farmácia</p>${w.outerHTML}</div>` : ""}${nota}`, "", []);
    }
    if (t === "mun") {
      const m = MUN.find((x) => x.ibge === id); if (!m) return "";
      return bloco(`MUNICÍPIO - ${esc(B.uf[m.uf].nome.toUpperCase())}`, esc(m.nome), val(n(m.farm), `farmácias participantes - ${m.pop ? `${n(m.pop)} habitantes` : ""}${m.farm && m.pop ? ` - ${n(m.farm / m.pop * 1e5, 1)} por 100 mil hab.` : ""}`, fonteTxt("lista")), "", []);
    }
    return "";
  }
  // ao imprimir o relatório, o arquivo sai com o nome e a data do dia (o navegador usa o título da página)
  let tituloAntes = "";
  window.addEventListener("beforeprint", () => {
    if (!location.hash.startsWith("#/relatorio")) return; const d = new Date(); const dd = (x) => String(x).padStart(2, "0");
    tituloAntes = document.title; document.title = `Relatório Painel SCTIE - ${dd(d.getDate())}-${dd(d.getMonth() + 1)}-${d.getFullYear()}`;
  });
  window.addEventListener("afterprint", () => { if (tituloAntes) { document.title = tituloAntes; tituloAntes = ""; } });
  function pgRelatorio(q) {
    filtros(null, ""); const uf = q.get("uf"); let itens = cesta();
    if (uf && B.uf[uf] && !itens.some((c) => c.k === `uf|${uf}`)) itens = [{k: `uf|${uf}`, rot: `Lugar - ${B.uf[uf].nome}`}, ...itens];
    const linhas = itens.flatMap((c) => linhaRelatorio(c.k).map((r) => (r.length > 4 ? r : [...r, "", ""]))); const leit = "";
    const titulo = uf && B.uf[uf] ? `${B.uf[uf].nome} - assistência farmacêutica` : "Relatório Painel SCTIE";
    if (!itens.length) {
      // sem itens: uma ação clara, sem mostrar um documento oficial vazio
      main.innerHTML = `<div class="trilha nao-imprime"><a href="#/">Início</a> › Relatório</div><h1 class="titulo-pagina">Relatório do painel</h1>
        <section class="rel-vazio-pag">${ico("file-alt")}<h2>Nenhum item no relatório</h2><p>Escolha indicadores no catálogo ou use o botão “Adicionar ao relatório” em qualquer página. O documento para imprimir ou salvar em PDF aparece aqui quando houver itens.</p>
        <p class="rel-vazio-acoes"><a class="b1" href="#/catalogo">Escolher indicadores</a><a class="b2" href="#/">Voltar à visão estratégica</a></p></section>`;
      return;
    }
    main.innerHTML = `<div class="trilha nao-imprime"><a href="#/">Início</a> › Relatório</div><div class="rel-grid">
      <aside class="card nao-imprime"><div class="kind"><span>ITENS DO RELATÓRIO</span></div>${itens.length ? `<ul class="itens">${itens.map((c) => `<li>${esc(c.rot)} <button type="button" class="link" data-rem="${esc(c.k)}">remover</button></li>`).join("")}</ul>` : `<p class="e">Selecione indicadores para montar o relatório: use o botão “+ Relatório” nas páginas.</p><p><a class="b2" href="#/catalogo">Abrir o catálogo</a></p>`}
        <div class="acts"><button class="b1" type="button" data-acao="imprimir">Imprimir ou salvar em PDF</button><button type="button" class="b2" id="rel-csv">Baixar dados em CSV</button>${itens.length ? '<button type="button" class="b2" id="rel-limpar">Limpar</button>' : ""}</div></aside>
      <article class="doc"><header><span class="doc-marca"><img src="assets/logo-sus.png" alt="SUS"><span class="ms ms-doc">MINISTÉRIO DA<br>SAÚDE</span><b>SCTIE</b></span><span class="doc-cab-dir"><b>Relatório emitido em ${new Date().toLocaleDateString("pt-BR")}</b><span>Versão do painel: ${esc(B.gerado_em)}</span></span></header>
        <div class="doc-capa"><p class="doc-org">${ORG}</p><h1 class="doc-tit">${esc(titulo)}</h1>${itens.length ? `<p class="doc-sub">${itens.length} ${itens.length === 1 ? "item selecionado" : "itens selecionados"}. Cada seção traz o período e a fonte do dado.</p>` : ""}</div>
        ${itens.length ? '<section class="doc-resumo"><h2 class="doc-h">Resumo</h2><div class="doc-resumo-tab"></div></section>' : ""}
        ${itens.length ? itens.map((c) => blocoRel(c.k)).join("") : '<div class="rel-vazio"><p><b>Nenhum indicador selecionado.</b></p><p class="e">Em cada página, o botão “Adicionar ao relatório” adiciona o item aqui.</p><p><a class="b1" href="#/catalogo">Escolher indicadores</a></p></div>'}
        ${itens.length ? `<div class="rodape-doc"><b>Fontes utilizadas</b><ul class="rel-fontes">${[...new Set(linhas.map((r) => r[3]).filter(Boolean))].map((f) => `<li>${f}</li>`).join("")}</ul>${itens.some((c) => contaPessoas(c.k)) ? "<p>Nos indicadores de pessoas, cada total conta pessoas distintas no seu período e recorte; a mesma pessoa pode aparecer em mais de um mês, grupo ou UF.</p>" : ""}</div>` : ""}</article></div>`;
    // no relatório, a tabela que na tela fica escondida embaixo do mapa vira uma tabela comum, inteira e sem rolagem
    main.querySelectorAll(".doc details").forEach((d) => {
      const w = d.querySelector(".tabela-wrap"); if (!w) { d.open = true; return; }
      const sm = (d.querySelector("summary") || {}).textContent || ""; const box = document.createElement("div"); box.className = "rel-tabela";
      box.innerHTML = `<p class="rel-tabela-tit">${/ver dados em tabela/i.test(sm) ? "Dados por UF" : esc(sm)}</p>`; box.appendChild(w);
      const fig = d.previousElementSibling; if (fig && fig.tagName === "FIGURE") { const g = document.createElement("div"); g.className = "rel-mapa-dados"; const tit = fig.previousElementSibling && fig.previousElementSibling.classList.contains("kind") ? fig.previousElementSibling : null; fig.replaceWith(g); if (tit) g.append(tit); g.append(fig, box); d.remove(); } else d.replaceWith(box);
    });
    // relatório como documento: seções numeradas, resumo na abertura e tabelas compactas
    const doc = main.querySelector(".doc .doc-resumo") && main.querySelector(".doc");
    if (doc) {
      const res = [...doc.querySelectorAll(".rel-bloco")].map((sec, k) => {
        const h = sec.querySelector(".rel-tit"); const tit = h ? h.textContent.trim() : ""; const kk = sec.querySelector(".sec-kicker"); const kick = kk ? kk.textContent : "";
        // o rótulo do departamento entra no próprio título, para nunca ficar sozinho no fim da página
        if (h) { h.innerHTML = `<span class="rel-n">${k + 1}</span><span class="rel-tt">${kick ? `<span class="rel-k">${esc(kick)}</span>` : ""}${h.innerHTML}</span>`; if (kk) kk.remove(); } const big = sec.querySelector(".rel-num .big"); const ref = sec.querySelector(".rel-meta span");
        return [`${k + 1}`, `<span class="rs-k">${esc(kick)}</span>${esc(tit)}`, big ? `<b>${esc(big.textContent.trim())}</b>` : "—", ref ? esc(ref.textContent.trim()) : ""];
      });
      doc.querySelector(".doc-resumo-tab").innerHTML = tabela(["Nº", "Item", "Resultado", "Referência"], res, [2]);
      // unidade repetida em todas as células (ex.: "19,7 por 100 habitantes") passa para o cabeçalho
      doc.querySelectorAll(".rel-bloco table").forEach((t) => {
        if (!t.tHead || !t.tBodies[0]) return; const rows = [...t.tBodies[0].rows];
        [...t.tHead.rows[0].cells].forEach((th, c) => {
          if (!c) return; const cel = rows.map((r) => r.cells[c]).filter((td) => td && !/^(sem dado|—|-)$/i.test(td.textContent.trim()));
          let suf = null; if (cel.length < 3 || !cel.every((td) => {
            const m = td.textContent.trim().match(/^-?[\d.,]+%?\s+(\D.*)$/); if (!m) return false; if (suf === null) suf = m[1]; return m[1] === suf;
          }) || !suf) return;
          cel.forEach((td) => (td.innerHTML = td.innerHTML.replace(` ${esc(suf)}`, "")));
          if (!th.textContent.toLowerCase().includes(suf.toLowerCase())) th.insertAdjacentHTML("beforeend", ` <small>(${esc(suf)})</small>`);
        });
      });
      // listas longas e estreitas ficam em duas colunas, lado a lado
      doc.querySelectorAll(".rel-bloco .tabela-wrap").forEach((w) => {
        const t = w.querySelector("table"); if (!t || !t.tHead || !t.tBodies[0]) return; const rows = [...t.tBodies[0].rows];
        if (rows.length < 12 || t.tHead.rows[0].cells.length > 4) return;
        // mesma largura de colunas nas duas metades, para as linhas ficarem alinhadas
        const nc = t.tHead.rows[0].cells.length; const peso = Array.from({length: nc}, (_, c) => Math.max(4, ...[...t.tHead.rows[0].cells[c].textContent.split(/\s+/)].map((w2) => w2.length), ...rows.map((r) => (r.cells[c] ? r.cells[c].textContent.trim().length : 0))));
        const tot = peso.reduce((x, y) => x + y, 0); t.insertAdjacentHTML("afterbegin", `<colgroup>${peso.map((w2) => `<col style="width:${(w2 / tot * 100).toFixed(1)}%">`).join("")}</colgroup>`);
        const t2 = t.cloneNode(false); t2.appendChild(t.querySelector("colgroup").cloneNode(true)); t2.appendChild(t.tHead.cloneNode(true)); const tb = document.createElement("tbody"); rows.slice(Math.ceil(rows.length / 2)).forEach((r) => tb.appendChild(r)); t2.appendChild(tb);
        const box = document.createElement("div"); box.className = `tab-cols${rows.length > 44 ? " longa" : ""}`; const w2 = w.cloneNode(false); w2.appendChild(t2); w.replaceWith(box); box.append(w, w2);
      });
    }
    main.querySelectorAll("[data-rem]").forEach((b) => (b.onclick = () => {
      salvarCesta(cesta().filter((c) => c.k !== b.dataset.rem)); rota();
    }));
    const l = document.getElementById("rel-limpar"); if (l) l.onclick = () => {
      salvarCesta([]); rota();
    };
    document.getElementById("rel-csv").onclick = () => baixarCSV("relatorio_painel_sctie.csv", [["Indicador", "Valor", "Brasil", "Fonte", "Disponibilidade", "Período ou o que falta"], ...linhas.map((r) => r.map((c) => String(c).replace(/<[^>]+>/g, "").replace(/&amp;/g, "&")))]);
  }

  const FONTE_EXTRA = {
    boletim: {freq: "mensal (boletim do DAF)"},
    lista: {pub: "publicada no gov.br (lista de 30/11/2026)", freq: "mensal", linkTxt: "a lista oficial de farmácias participantes"},
    cadastro: {freq: "a cada nova extração"}, oracle: {freq: "mensal"}, popfarma: {freq: "mensal"}, "oracle_daf": {freq: "mensal"},
    dbdmbnafar: {freq: "a cada nova extração"},
    pcdt: {periodo: "2020 a 2025 (anos completos); 2026 parcial, último mês incluído ainda não identificado", pub: "arquivo recebido em 22/09/2026", freq: "a cada novo arquivo do DAF"},
    aquis: {freq: "a cada nova consulta"},
    cesaf: {pub: "planilha recebida sem data", freq: "trimestral"},
    dgits: {pub: "arquivo recebido sem data", freq: "anual"},
    qualifar: {freq: "sem novas habilitações desde 2019"},
    conitec: {pub: "páginas públicas consultadas em 29/10/2026", freq: "a cada nova consulta às páginas", linkTxt: "as páginas públicas da Conitec"},
    siplam: {pub: "consolidação recebida do DECIT", freq: "bimestral (SIPLAM)"},
    ibge: {pub: "estimativa publicada pelo IBGE", freq: "anual", linkTxt: "as estimativas de população do IBGE"},
    geoportal: {pub: "Geoportal do DF", freq: "quando os limites mudarem", linkTxt: "o Geoportal do DF"},
    malha: {pub: "malha municipal do IBGE", freq: "quando a malha mudar", linkTxt: "o repositório geodata-br"},
    rotas: {pub: "cálculo próprio com OpenRouteService", freq: "quando a rede de farmácias mudar", linkTxt: "o OpenRouteService"}};
  function situacaoDeps() {
    const deps = ["DAF", "DECIT", "DECIS", "DGITS"]; const c = (d, st) => B.indicadores.filter((i) => (!d || i.dep === d) && (!st || i.meta.disp === st)).length;
    const lk = (v, st, d) => `<a href="#/catalogo?sit=${{completo: "com", parcial: "parcial", sem_dados: "sem_dados"}[st] || ""}&dep=${d}">${n(v)}</a>`;
    const lin = deps.map((d) => [`<a href="#/dep/${d === "DAF" ? "DAF/pfpb/atendimento" : d}">${d}</a>`, lk(c(d), "", d), lk(c(d, "completo"), "completo", d), lk(c(d, "parcial"), "parcial", d), lk(c(d, "sem_dados"), "sem_dados", d)]);
    lin.push(["<b>Total</b>", lk(c(""), "", ""), lk(c("", "completo"), "completo", ""), lk(c("", "parcial"), "parcial", ""), lk(c("", "sem_dados"), "sem_dados", "")]);
    return `<section class="grid2 sit-deps">${cardWrap(`<div class="kind"><span>SITUAÇÃO DOS ${B.indicadores.length} INDICADORES POR DEPARTAMENTO</span><span class="d">Catálogo oficial da SCTIE</span></div>${tabela(["Departamento", "Total", "Dados completos", "Dados parciais", "Aguardando dados"], lin, [1, 2, 3, 4])}<p class="e">A disponibilidade indica quais resultados foram recebidos e incorporados ao Painel. Ela não representa uma avaliação do desempenho dos departamentos.</p>`, "span2")}</section>`;
  }
  function pgSobre(trecho) {
    const L = (u, t) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`;
    main.innerHTML = `<div class="trilha"><a href="#/">Início</a> › Sobre o painel</div><div class="sec-kicker">INSTITUCIONAL</div><h1 class="titulo-pagina">Sobre o Painel SCTIE</h1>
      <p class="sub">Painel interno para acompanhar os indicadores da SCTIE, em desenvolvimento. Versão do painel: ${esc(B.gerado_em)}.</p>
      <nav class="sobre-indice" aria-label="Seções desta página"><span>Nesta página:</span>${[["objetivo", "Objetivo"], ["atualizacao", "Atualização"], ["inconsistencia", "Inconsistências"], ["atendimento", "Atendimento"], ["citar", "Como citar"], ["privacidade", "Privacidade"], ["acessibilidade", "Acessibilidade"], ["historico", "Histórico"]].map(([k, t]) => `<a href="#/sobre/${k}"${k === trecho ? ' aria-current="true"' : ""}>${t}</a>`).join("")}</nav>
      <section class="grid2">
      ${cardWrap(`<div id="sobre-objetivo" class="trecho-alvo"></div><div class="kind"><span>OBJETIVO E RESPONSÁVEL</span></div><p>Reunir em um só lugar os indicadores oficiais da ${ORG} (SCTIE), do Ministério da Saúde, e outras informações que ajudam a acompanhá-los, como mapas e análises, com período, fonte e metodologia de cada número.</p><p class="e">Unidade responsável: ${ORG}. Público: gestores e equipes técnicas da SCTIE e dos departamentos DAF, DECIT, DECIS e DGITS.</p>`)}
      ${cardWrap(`<div id="sobre-atualizacao" class="trecho-alvo"></div><div class="kind"><span>ATUALIZAÇÃO DOS DADOS</span></div><p>Cada base tem a sua data de extração e o seu período. A data da versão do painel não indica que todos os dados vão até ela.</p><p class="e">Período, extração e frequência de cada base: <a href="#/fontes">Fontes e metodologia</a>.</p>`)}
      ${cardWrap(`<div id="sobre-inconsistencia" class="trecho-alvo"></div><div class="kind"><span>COMO COMUNICAR UMA INCONSISTÊNCIA</span></div><p>Anote o código do indicador (por exemplo, SCTIE-102), a tela e o valor que parece errado, e envie à equipe do Painel na SCTIE.</p><p class="w">Canal técnico oficial do Painel: a definir pela SCTIE.</p>`)}
      ${cardWrap(`<div id="sobre-atendimento" class="trecho-alvo"></div><div class="kind"><span>ATENDIMENTO AO CIDADÃO</span></div><ul class="cuidados"><li>Ouvidoria: ${L("https://falabr.cgu.gov.br/", "Fala.BR")}</li><li>Pedidos de acesso à informação: ${L("https://www.gov.br/saude/pt-br/acesso-a-informacao/sic", "Serviço de Informação ao Cidadão do Ministério da Saúde")}</li><li>${L("https://www.gov.br/saude/pt-br/composicao/secretaria-de-ciencia-tecnologia-e-inovacao-em-saude-sctie/", "Página da SCTIE no gov.br")}</li><li>${L("https://dadosabertos.saude.gov.br/", "Portal de Dados Abertos do SUS")}</li></ul>`)}
      ${cardWrap(`<div id="sobre-citar" class="trecho-alvo"></div><div class="kind"><span>COMO CITAR</span></div><p class="e">Modelo de referência. Troque os trechos entre colchetes pelos dados da ficha consultada.</p>
        <blockquote class="citacao" id="cit-txt">BRASIL. Ministério da Saúde. ${ORG}. Painel de Indicadores da SCTIE. <mark>[Nome do indicador]</mark>. <mark>[Período de referência]</mark>. <mark>[Fonte dos dados]</mark>. Acesso em: <mark>[data em que você consultou]</mark>.</blockquote>
        <p class="cit-acoes"><button type="button" class="b2" id="cit-copiar"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/></svg>Copiar modelo</button><span id="cit-msg" role="status"></span></p>
        <p class="e">A data de acesso é o dia da consulta, não a data dos dados. Cada ficha de indicador tem o seu próprio “Como citar”, já preenchido.</p>`)}
      ${cardWrap(`<div id="sobre-privacidade" class="trecho-alvo"></div><div class="kind"><span>PRIVACIDADE</span></div>
        <h3 class="sub-tit">Dados exibidos</h3><p>O Painel mostra apenas números agregados. Não exibe nome, CPF ou outro dado que identifique pessoas. Da lista de farmácias, só entram campos públicos (nome e endereço).</p>
        <h3 class="sub-tit">Sessão e cookies</h3><p>O site usa apenas o cookie de sessão necessário para o login. Não usa cookies de publicidade ou de rastreamento.</p>
        <h3 class="sub-tit">Em definição</h3><p class="e">Regras de proteção para recortes com poucos usuários ainda serão definidas com a área de proteção de dados.</p>`)}
      ${cardWrap(`<div id="sobre-acessibilidade" class="trecho-alvo"></div><div class="kind"><span>ACESSIBILIDADE</span></div>
        <h3 class="sub-tit">Recursos disponíveis</h3><ul class="cuidados"><li>Atalho para ir direto ao conteúdo.</li><li>Navegação por teclado, com foco visível.</li><li>Tabelas com os dados de cada gráfico e mapa.</li><li>Contraste das cores conferido no tema claro.</li><li>Tema escuro, para quem prefere menos brilho.</li></ul>
        <h3 class="sub-tit">Ainda não implantados</h3><ul class="cuidados"><li>VLibras.</li><li>Modo de alto contraste. O tema escuro não substitui o alto contraste.</li></ul>
        <p class="e">Esta lista descreve os recursos existentes. Ela não é uma certificação de acessibilidade.</p>`)}
      ${cardWrap(`<div id="sobre-historico" class="trecho-alvo"></div><div class="kind"><span>HISTÓRICO DE ATUALIZAÇÕES</span></div>
        <h3 class="grupo-tit">Atualizações das bases de dados</h3><ul class="cuidados"><li><b>14/12/2026:</b> lista de farmácias participantes de 30/11/2026 (27.445 farmácias).</li><li><b>11/12/2026:</b> Distrito Federal passa a ser contado pelas Regiões Administrativas na contagem de municípios com farmácia.</li><li><b>01/12/2026:</b> nova versão da base do Painel.</li></ul>
        <h3 class="grupo-tit">Alterações no painel (telas e textos)</h3><ul class="cuidados"><li><b>16/12/2026:</b> tema escuro, aba Brasil, filtros nos mapas dos estados e dos vazios assistenciais, comparação de condições de saúde e melhorias sugeridas por auditoria externa.</li><li><b>15/12/2026:</b> revisão de conteúdo, acessibilidade, ícones e relatório em formato de documento, a partir de auditoria externa.</li></ul>
        <p class="e">As alterações de tela não mudam os números. Quando uma base muda, ela aparece no primeiro bloco.</p>`)}
      </section>`;
    const cb = document.getElementById("cit-copiar");
    if (cb) cb.onclick = async () => {
      const msg = document.getElementById("cit-msg"); const txt = document.getElementById("cit-txt").textContent.replace(/\s+/g, " ").trim();
      try { await navigator.clipboard.writeText(txt); msg.textContent = "Modelo copiado."; } catch (e) {
        const r = document.createRange(); r.selectNodeContents(document.getElementById("cit-txt")); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
        msg.textContent = "Não foi possível copiar automaticamente. O texto ficou selecionado: use Ctrl+C.";
      }
    };
    const alvo = trecho && document.getElementById(`sobre-${trecho}`);
    if (alvo) {
      const card = alvo.closest(".card") || alvo; card.classList.add("trecho-foco");
      requestAnimationFrame(() => card.scrollIntoView({block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"}));
    }
  }
  function pgFontes() {
    filtros(null, "");
    const ceafDiv = Object.entries(B.uf).filter(([, U]) => Object.values(U.ceaf || {}).some((c) => c.conflito)).map(([u]) => u);
    const porFonte = {}; B.indicadores.forEach((i) => {
      let x = null; try { x = serieInd(i); } catch (e) { x = null; }
      if (x && x.fonte) (porFonte[x.fonte] = porFonte[x.fonte] || []).push(i.id);
    });
    const USO = {ibge: "Taxas por habitante e mapas", geoportal: "Mapa das regiões administrativas do DF", malha: "Mapas dos estados e municípios", rotas: "Distâncias por estrada entre municípios"};
    const usaInd = (id) => { const l = porFonte[id] || []; return l.length ? l.map((k) => `<a href="#/indicador/${k}">${k.replace("SCTIE-", "")}</a>`).join(", ") : `<small>${esc(USO[id] || "Apoio a mapas e análises")}</small>`; };
    main.innerHTML = `<div class="sec-kicker">TRANSPARÊNCIA</div><h1 class="titulo-pagina">Fontes e metodologia</h1>
      <section class="datas-3" aria-label="As três datas do painel">
        <div class="data-def"><b>Versão do painel</b><span>${esc(B.gerado_em)}</span><p>Quando os arquivos foram reunidos. Não é a data dos dados.</p></div>
        <div class="data-def"><b>Extração ou posição</b><span>uma por base</span><p>Dia em que a base foi retirada do sistema de origem.</p></div>
        <div class="data-def"><b>Período de referência</b><span>uma por base e indicador</span><p>Intervalo a que os números se referem. Cada ficha mostra o seu no topo.</p></div>
      </section>
      ${cardWrap(`<div class="kind"><span>BASES DE DADOS</span></div><p class="meta-res">Procure pelo nome da base ou pelo código do indicador (ex.: SCTIE-102). Abra “Detalhes” para ver indicadores, publicação e atualização.</p>${tabela(["Fonte", "Período coberto", "Extração ou posição", "Acesso", "Detalhes"], B.fontes.map((f) => {
    const x = FONTE_EXTRA[f.id] || {}; const pend = /não informada|data do arquivo/i.test(f.extracao || ""); const pub = /^pública/i.test(f.acesso || "") || /^IBGE/.test(f.acesso || "");
    const l = porFonte[f.id] || [];
    const det = `<details class="fonte-det"><summary>${l.length ? pl(l.length, "indicador", "indicadores") : "Uso no painel"}</summary><dl>
      <dt>Indicadores</dt><dd>${usaInd(f.id)}${l.length ? `<span class="sr-only"> ${l.join(" ")}</span>` : ""}</dd>
      <dt>Arquivo ou publicação</dt><dd>${esc(x.pub || "base interna, sem publicação")}</dd>
      <dt>Atualização no painel</dt><dd>${esc(x.freq || "a cada nova extração")}</dd>
      ${f.link ? `<dt>Link público</dt><dd><a href="${esc(f.link)}" target="_blank" rel="noopener">Consultar ${esc(x.linkTxt || f.nome)}</a></dd>` : ""}</dl></details>`;
    return [`<b>${esc(f.nome)}</b>`, esc(x.periodo || f.periodo || "não informado"), pend ? '<span class="pend">pendente: não informada pela origem</span>' : esc(String(f.extracao || f.data).replace(/\s*\(data da consulta\)/, " (consulta)")),
      `<span class="acesso ${pub ? "ac-pub" : "ac-int"}">${pub ? "Público" : "Interno"}</span><small>${esc(f.acesso || "")}</small>`, det];
  }))}<p class="e">Quando a origem não informa a data da extração, o Painel mostra a pendência e não atribui a data do arquivo ao dado. Bases de acesso interno não têm link aberto. Responsável pela validação de cada base: a área técnica de origem (DAF, DECIT, DECIS ou DGITS).</p>`)}
      ${cardWrap(`<div class="kind"><span>CUIDADOS DE LEITURA</span></div><ul class="cuidados">
        <li>Pessoas distintas por período: a mesma pessoa pode aparecer em mais de um mês, ano, grupo ou estado. Por isso o total de um intervalo pode ser menor que a soma das partes.</li>
        <li>CEAF por UF: ${ceafDiv.join(", ")} têm mais de uma linha para o mesmo ano na origem. Regra provisória: o Painel usa a maior linha e marca o ano como “Dado em validação”. Quem valida: DAF. Nem a maior linha nem a soma batem com o total Brasil; com qualquer das duas regras, a posição dos estados e as variações 2023–2025 não mudam. Pendente de confirmação do DAF.</li>
        <li>2026 é parcial nas séries anuais. Farmácia Popular: ${PER_BOL_LONGO} (boletim); CEAF: janeiro a setembro (extração de 30/11/2026). Por isso o Painel não compara 2026 com anos completos.</li>
        <li>Farmácias participantes (lista oficial do gov.br de ${B.lista.data}: ${n(B.lista.farmacias)}) e farmácias em funcionamento (DBDMPOPFARMA, ${B.cad_func.data}: ${n(B.cad_func.farmacias)}) são conceitos diferentes: participante não significa em funcionamento.</li>
        <li>Desde a Portaria GM/MS nº 12.091, de 11/08/2026, o termo oficial é <b>farmácia participante</b> (antes “credenciada”): a farmácia só conta depois que a participação é publicada no DOU. A participação é renovada a cada 2 anos e pode ser cancelada após 6 meses seguidos sem dispensação. As fichas técnicas da COMAV ainda usam “credenciada”.</li>
        <li>Presença de farmácia não equivale a acesso ou disponibilidade de medicamento.</li>
        <li>Taxas por habitante usam a estimativa populacional do IBGE para 2026.</li></ul>`)}
      ${(B.ajustesManuais || []).length ? cardWrap(`<div class="kind"><span>AJUSTES MANUAIS EM USO</span></div><p class="sub">Números corrigidos à mão pela equipe do Painel, por cima da base. Cada ajuste tem motivo, autor e data.</p>${tabela(["Campo", "Valor da base", "Valor em uso", "Motivo", "Por", "Data"], B.ajustesManuais.map((a) => [esc(a.campo), nulo(a.original) ? "vazio" : n(a.original, Number.isInteger(a.original) ? 0 : 2), nulo(a.valor) ? "vazio" : `<b>${n(a.valor, Number.isInteger(a.valor) ? 0 : 2)}</b>`, esc(a.motivo), esc(a.autor), esc(new Date(a.quando).toLocaleDateString("pt-BR"))]))}`) : ""}
      <p class="sub">Mapa dos estados: ${esc(B.mapa_uf.fonte)}.</p>`;
  }
  function pgNaoEncontrado() {
    main.innerHTML = '<h1 class="titulo-pagina">Não encontramos esta página</h1><p class="sub">Volte ao <a href="#/">início</a> ou consulte o <a href="#/catalogo">catálogo de indicadores</a>.</p>';
  }
  function baixarCSV(nome, linhas) {
    const csv = `﻿${linhas.map((l) => l.map((c) => `"${String(nulo(c) ? "" : c).replace(/"/g, '""')}"`).join(";")).join("\r\n")}`;
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], {type: "text/csv;charset=utf-8"})); a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // ---------- roteador ----------
  let navegacoes = 0;
  document.addEventListener("click", (ev) => {
    if (!ev.target.closest(".voltar")) return; if (navegacoes > 1) history.back(); else location.hash = "#/";
  });
  // ---------- ícones nas telas: aplicados depois de cada desenho, sem mexer em textos, números ou CSV ----------
  const ICO_TEMA = [
    [/REPASSE|CUSTO POR PESSOA/, "fas fa-hand-holding-usd"], [/FORNECEDOR|CONTRATAD|LABORAT/, "fas fa-file-contract"],
    [/PESSOAS ATENDIDAS|MULHERES|ABSORVENTE|CONDIÇ|FAIXA ETÁRIA|SEXO/, "fas fa-users"], [/FARMÁCIA/, "fas fa-clinic-medical"],
    [/USUÁRIO/, "fas fa-user-check"], [/PCDT|PROTOCOLO/, "fas fa-file-medical"], [/CONITEC|DGITS|TECNOLOGIA/, "fas fa-clipboard-check"],
    [/DECIT|PESQUISA|SEQUÊNCIA/, "fas fa-microscope"], [/PDP|DECIS/, "fas fa-industry"], [/ENVIAD|CESAF|PROGRAMA/, "fas fa-boxes"],
    [/COMPRA|AQUISI|CONTRATO/, "fas fa-shopping-cart"], [/MEDICAMENTO|FÁRMACO/, "fas fa-pills"], [/MUNICÍPIO|CIDADE/, "fas fa-map-marker-alt"],
    [/POR UF|UFS|REGIÃO|REGIÕES|ESTADO|TERRIT|MAPA/, "fas fa-map-marked-alt"], [/POR MÊS|POR ANO|SÉRIE|EVOLU|TEND|PREVIS|PROJE|HIST/, "fas fa-chart-line"]];
  const temaDe = (txt) => { const u = String(txt).toUpperCase(); const r = ICO_TEMA.find(([re]) => re.test(u)); return r ? r[1] : ""; };
  const idDe = (txt) => { const m = String(txt || "").match(/SCTIE-\d{3}/); return m ? m[0] : ""; };
  const poe = (el, html, cls) => { if (!el || !html || el.dataset.ic) return; el.dataset.ic = "1"; if (cls) el.classList.add(cls); el.insertAdjacentHTML("afterbegin", html); };
  function decoraIcones(raiz) {
    const r = raiz || main; const partes = (location.hash.slice(1).split("?")[0] || "/").split("/").filter(Boolean);
    const naFicha = partes[0] === "indicador";
    // título da página
    const h1 = r.querySelector("h1.titulo-pagina");
    if (h1 && !h1.dataset.ic) {
      const p0 = partes[0] || ""; const dep = (partes[1] || "").toUpperCase();
      const c = p0 === "indicador" ? obterIconeIndicador(partes[1]) : p0 === "dep" ? IC.porDepartamento[dep] : p0 === "catalogo" ? IC.gerais.catalogo
        : p0 === "fontes" ? IC.gerais.fontes : p0 === "relatorio" ? IC.gerais.relatorio : p0 === "sobre" ? IC.gerais.sobre
          : p0 === "analise-preditiva" || p0 === "previsoes" ? IC.gerais.previsao : p0 === "uf" ? IC.gerais.territorio : p0 === "municipio" ? IC.gerais.municipio
            : ["medicamento", "medicamentos", "compra"].includes(p0) ? "fas fa-pills" : p0 === "pcdt" ? "fas fa-file-medical" : p0 === "condicao" ? "fas fa-users" : p0 === "cesaf" ? "fas fa-boxes" : "";
      if (c) { poe(h1, ico(c, "tit"), "com-ico"); }
    }
    // cabeçalho dos cartões: ID no título > mapa no cartão > tema do título > genérico
    r.querySelectorAll(".kind > span:first-child").forEach((sp) => {
      if (sp.dataset.ic || sp.closest(".rel-bloco")) return; const card = sp.closest(".card");
      const id = idDe(sp.textContent); const temMapa = card && card.querySelector("figure.mapa, .leaflet-container");
      let c = id ? obterIconeIndicador(id) : temMapa ? IC.gerais.territorio : temaDe(sp.textContent) || ICO_GEN;
      if (naFicha && !id && ![IC.gerais.territorio, IC.gerais.municipio, IC.gerais.evolucao].includes(c)) c = IC.gerais.evolucao;
      poe(sp, ico(c), "com-ico");
    });
    // cartões numéricos (Visão estratégica e departamentos)
    r.querySelectorAll(".kpi .k").forEach((k) => {
      const a = k.closest(".kpi"); const href = (a && a.getAttribute("href")) || ""; const id = idDe(href);
      const dep = (k.textContent.trim().match(/^(DAF|DECIT|DECIS|DGITS)\b/) || [])[1];
      const c = id ? obterIconeIndicador(id) : dep ? IC.porDepartamento[dep] : /^\s*Município/.test(k.textContent) ? IC.gerais.municipio : /pfpb\/rede|farm/i.test(href) ? "fas fa-clinic-medical" : temaDe(k.textContent);
      if (c) { poe(k, ico(c), "com-ico"); }
    });
    // destaques e cartões de indicador
    r.querySelectorAll(".dep-card .dep-k, .ind-card .dep-k").forEach((k) => {
      const a = k.closest("a"); const id = idDe(k.textContent) || idDe(a && a.getAttribute("href"));
      const dep = (k.textContent.match(/\b(DAF|DECIT|DECIS|DGITS)\b/) || [])[1];
      const c = id ? obterIconeIndicador(id) : dep ? IC.porDepartamento[dep] : temaDe(k.textContent) || ICO_GEN;
      poe(k, ico(c), "com-ico");
    });
    // nome do indicador em tabelas (Catálogo e listas): ícone antes do nome, dentro do link
    r.querySelectorAll('td a[href^="#/indicador/SCTIE-"], .tit-ind a[href^="#/indicador/SCTIE-"]').forEach((a) => {
      if (/^\s*SCTIE-\d{3}\s*$/.test(a.textContent)) return; poe(a, ico(obterIconeIndicador(idDe(a.getAttribute("href"))), "p"), "com-ico-p");
    });
    // resultados de busca
    r.querySelectorAll('a.res[href^="#/indicador/"] .res-t').forEach((t) => { poe(t, ico(obterIconeIndicador(idDe(t.closest("a").getAttribute("href"))), "p"), "com-ico-p"); });
    // ações
    r.querySelectorAll('button[data-acao="imprimir"]').forEach((b) => { poe(b, icoGer("imprimir", "p"), "com-ico-p"); });
    r.querySelectorAll("button, a.b1, a.b2").forEach((b) => { if (/^\s*Baixar\b/.test(b.textContent)) { poe(b, icoGer("baixar", "p"), "com-ico-p"); } });
  }
  // navegação fixa (abas, menu e links do topo): uma vez só
  (function decoraNavegacao() {
    document.querySelectorAll('#abas a[data-aba^="dep/"]').forEach((a) => { poe(a, icoDep(a.dataset.aba.split("/")[1], "p"), "com-ico-p"); });
    poe(document.querySelector('#abas a[data-aba="brasil"]'), icoGer("territorio", "p"), "com-ico-p");
    const mapaNav = {"#/uf/BR": icoGer("territorio", "p"), "#/dep/DECIT": icoDep("DECIT", "p"), "#/dep/DECIS": icoDep("DECIS", "p"), "#/dep/DGITS": icoDep("DGITS", "p"), "#/catalogo": icoGer("catalogo", "p"),
      "#/analise-preditiva": icoGer("previsao", "p"), "#/relatorio": icoGer("relatorio", "p"), "#/fontes": icoGer("fontes", "p"), "#/sobre": icoGer("sobre", "p")};
    document.querySelectorAll(".menu-painel a, .header-links a").forEach((a) => { const h = mapaNav[a.getAttribute("href")]; if (h) { poe(a, h, "com-ico-p"); } });
    document.querySelectorAll(".menu-grupo").forEach((g) => { const dep = (g.textContent.match(/^(DAF|DECIT|DECIS|DGITS)/) || [])[1]; if (dep) { poe(g, icoDep(dep, "p"), "com-ico-p"); } });
  })();
  // lugar aberto no mapa (estado ou município): fica por cima dos vizinhos, com contorno branco sobre borda azul escura (estado Ativo do DS gov.br)
  function realcaDestaque(raiz) {
    (raiz || main).querySelectorAll("figure.mapa svg path.uf-destaque:not([data-real])").forEach((p) => {
      const svg = p.ownerSVGElement; const r = svg && svg.getBoundingClientRect(); if (!r || !r.width) return;
      p.dataset.real = "1";
      const halo = p.cloneNode(false); halo.removeAttribute("class"); halo.removeAttribute("data-real"); ["data-t", "data-v", "data-href"].forEach((a) => halo.removeAttribute(a));
      halo.setAttribute("class", "destaque-halo"); halo.setAttribute("aria-hidden", "true"); halo.style.pointerEvents = "none";
      svg.append(halo, p);
    });
  }
  function marcaSeg() { main.querySelectorAll(".seg button").forEach((b) => b.setAttribute("aria-pressed", b.classList.contains("on") ? "true" : "false")); }
  new MutationObserver(() => { marcaSeg(); decoraIcones(); realcaDestaque(); decoraRel(); if (document.title === "Painel SCTIE" && location.hash.length > 2) { const h1 = main.querySelector("h1"); if (h1) document.title = `${h1.textContent.replace(/\s+/g, " ").trim()} | Painel SCTIE`; } }).observe(main, {subtree: true, attributes: true, attributeFilter: ["class"], childList: true});
  function rota() {
    LM = [];
    const h = location.hash.slice(1) || "/"; const [p, qs] = h.split("?"); const q = new URLSearchParams(qs || ""); const parts = p.split("/").filter(Boolean).map(decodeURIComponent);
    if (parts[0] !== "busca") campo.value = "";
    // estados e municípios ficam sob a aba Brasil
    const chave = ["uf", "municipio"].includes(parts[0]) ? "brasil" : parts[0] === "dep" ? `dep/${(parts[1] || "").toUpperCase()}` : ["pcdt", "medicamento", "medicamentos", "condicao", "cesaf", "compra"].includes(parts[0]) ? "dep/DAF" : parts[0] === "previsoes" ? "analise-preditiva" : parts[0] || "";
    document.querySelectorAll("#abas a").forEach((a) => a.classList.toggle("on", a.dataset.aba === chave));
    if (!parts.length) pgInicio();
    else if (parts[0] === "busca") pgBusca(q.get("q") || "", q.get("tipo") || "Tudo");
    else if (parts[0] === "uf") pgUF((parts[1] || "").toUpperCase());
    else if (parts[0] === "indicador") pgIndicador(parts[1], parts[2]);
    else if (parts[0] === "medicamento") {
      if (parts[1]) pgMedicamento(parts[1]); else pgListaMeds();
    } else if (parts[0] === "medicamentos") pgListaMeds();
    else if (parts[0] === "municipio") pgMunicipio(parts[1]);
    else if (parts[0] === "compra") pgCompra(parts[1]);
    else if (parts[0] === "analise-preditiva" || parts[0] === "previsoes") pgPrevisoes(parts[1]);
    else if (parts[0] === "dep") {
      if ((parts[1] || "").toUpperCase() === "DAF") pgDAF(parts[2], parts[3]); else pgDep((parts[1] || "").toUpperCase());
    } else if (parts[0] === "pcdt") {
      if (parts[1]) pgPcdt(parts[1]); else pgListaPcdt();
    } else if (parts[0] === "condicao") pgCondicao(parts[1]);
    else if (parts[0] === "cesaf") pgCesaf(parts[1]);
    else if (parts[0] === "catalogo") pgCatalogo(q);
    else if (parts[0] === "relatorio") pgRelatorio(q);
    else if (parts[0] === "fontes") pgFontes();
    else if (parts[0] === "sobre") pgSobre(parts[1]);
    else if (parts[0] === "admin" && window.PainelAdmin) window.PainelAdmin.pagina(main, parts[1]);
    else if (parts[0] === "conta" && window.PainelAdmin) window.PainelAdmin.conta(main);
    else pgNaoEncontrado();
    if (parts[0] !== "busca") campo.value = "";
    if (parts.length) {
      const t = main.querySelector(".trilha"); const bt = `<button class="voltar" type="button" aria-label="Voltar para a página anterior"><svg viewBox="0 0 320 512" width="10" height="14" fill="currentColor" aria-hidden="true"><path d="M34.52 239.03L228.87 44.69c9.37-9.37 24.57-9.37 33.94 0l22.67 22.67c9.36 9.36 9.37 24.52.04 33.9L131.49 256l154.02 154.75c9.34 9.38 9.32 24.54-.04 33.9l-22.67 22.67c-9.37 9.37-24.57 9.37-33.94 0L34.52 272.97c-9.37-9.37-9.37-24.57 0-33.94z"/></svg>Voltar</button>`;
      if (t) {
        t.classList.add("trilha-com-voltar"); t.innerHTML = `${bt}<span class="trilha-txt">${t.innerHTML}</span>`;
      } else main.insertAdjacentHTML("afterbegin", `<div class="trilha trilha-com-voltar">${bt}</div>`);
    }
    navegacoes++;
    { const h1 = main.querySelector("h1"); const tt = h1 ? h1.textContent.replace(/\s+/g, " ").trim() : "";
      document.title = parts[0] === "indicador" && parts[1] ? `${parts[1]} | ${tt} | Painel SCTIE` : tt && parts.length ? `${tt} | Painel SCTIE` : "Painel SCTIE"; }
    marcaSeg(); decoraIcones(); realcaDestaque(); decoraRel();
    ajustaGraficos(main); equilibra(); ajustaLinhas();
    window.scrollTo(0, 0); main.focus({preventScroll: true});
  }
  // Cartões lado a lado esticam até a altura do vizinho. Quando um fica bem mais baixo, sobra branco dentro dele.
  // Primeiro tenta encurtar a tabela com rolagem do cartão mais alto; se não der, os dois passam a ocupar a largura toda.
  // Usa só style e data-* (não mexe em classes) para não disparar o observador que decora a página.
  const SOBRA_MAX = 80, TAB_MIN = 280;
  function equilibra(raiz = main) {
    if (/^#\/relatorio/.test(location.hash)) return;
    raiz.querySelectorAll(".grid2, .grid-mapa").forEach((g) => {
      g.querySelectorAll(":scope > [data-eq]").forEach((c) => { c.style.gridColumn = ""; c.removeAttribute("data-eq"); });
      g.querySelectorAll("[data-eq-mh]").forEach((w) => { w.style.maxHeight = w.dataset.eqMh; w.removeAttribute("data-eq-mh"); });
      if (getComputedStyle(g).gridTemplateColumns.split(" ").length < 2) return;
      const cards = [...g.children].filter((c) => c.classList.contains("card") && c.offsetParent !== null);
      cards.forEach((c) => (c.style.alignSelf = "start"));
      const alt = new Map(cards.map((c) => [c, c.getBoundingClientRect()]));
      cards.forEach((c) => (c.style.alignSelf = ""));
      const linhas = {}; cards.forEach((c) => { const k = Math.round(alt.get(c).top); (linhas[k] = linhas[k] || []).push(c); });
      Object.values(linhas).forEach((l) => {
        if (l.length !== 2) return;
        let [a, b] = l; if (alt.get(a).height > alt.get(b).height) [a, b] = [b, a];
        const dif = alt.get(b).height - alt.get(a).height; if (dif <= SOBRA_MAX) return;
        // mapas ficam sempre lado a lado, para comparar os dois ao mesmo tempo
        if ([a, b].some((c) => c.classList.contains("par-fixo") || c.querySelector("figure.mapa, [id^='mapa-'], .leaflet-container"))) return;
        const w = [...b.querySelectorAll(".tabela-wrap")].find((x) => x.scrollHeight > x.clientHeight + 4 && getComputedStyle(x).overflowY !== "visible");
        if (w) {
          const novo = w.getBoundingClientRect().height - dif;
          if (novo >= TAB_MIN) { w.dataset.eqMh = w.style.maxHeight || ""; w.style.maxHeight = `${Math.floor(novo)}px`; return; }
        }
        [a, b].forEach((c) => { c.style.gridColumn = "1 / -1"; c.dataset.eq = "pilha"; });
      });
    });
  }
  let eqPendente = 0;
  const eqDepois = () => { cancelAnimationFrame(eqPendente); eqPendente = requestAnimationFrame(() => { paginaTabelas(); equilibra(); ajustaLinhas(); }); };
  new MutationObserver(eqDepois).observe(main, {childList: true, subtree: true});
  window.addEventListener("resize", eqDepois);
  document.addEventListener("toggle", eqDepois, true);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(eqDepois);
  // ---------- sugestões enquanto digita ----------
  const sug = document.getElementById("sugestoes"); let sugItens = [], sugSel = -1;
  const marca = (t, q) => {
    const nt = norm(t); const m = new Array(t.length).fill(false);
    norm(q).split(/\s+/).filter(Boolean).forEach((tt) => {
      let k = nt.indexOf(tt); while (k >= 0) {
        for (let j = k; j < k + tt.length && j < t.length; j++) m[j] = true; k = nt.indexOf(tt, k + tt.length);
      }
    });
    let out = "", aberto = false; for (let i = 0; i < t.length; i++) {
      if (m[i] && !aberto) {
        out += "<mark>"; aberto = true;
      } if (!m[i] && aberto) {
        out += "</mark>"; aberto = false;
      } out += esc(t[i]);
    }
    return out + (aberto ? "</mark>" : "");
  };
  function fechaSug() {
    sug.hidden = true; sugSel = -1; campo.setAttribute("aria-expanded", "false");
  }
  function mostraSug() {
    const q = campo.value.trim(); if (q.length < 2) return fechaSug();
    sugItens = buscar(q).slice(0, 8); if (!sugItens.length) {
      sug.innerHTML = `<li class="sug-vazio">Nenhuma sugestão para “${esc(q)}”</li>`; sug.hidden = false; return;
    }
    sug.innerHTML = `${sugItens.map((r, i) => `<li role="option" id="sug-${i}" class="${i === sugSel ? "on" : ""}" data-i="${i}"><span class="sug-t">${marca(r.t, q)}</span><span class="sug-sub">${esc(r.sub)}</span><span class="res-tipo t-${norm(r.tipo)}">${esc(r.tipo)}</span></li>`).join("")}<li class="sug-todos" data-todos="1">Ver todos os resultados para “${esc(q)}”</li>`;
    sug.hidden = false; campo.setAttribute("aria-expanded", "true");
  }
  campo.addEventListener("input", () => {
    sugSel = -1; mostraSug();
  });
  campo.addEventListener("focus", () => {
    if (campo.value.trim().length >= 2) mostraSug();
  });
  campo.addEventListener("keydown", (e) => {
    if (sug.hidden) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault(); sugSel = (sugSel + (e.key === "ArrowDown" ? 1 : -1) + sugItens.length + 1) % (sugItens.length + 1); if (sugSel === sugItens.length) sugSel = -1; mostraSug(); if (sugSel >= 0) campo.setAttribute("aria-activedescendant", `sug-${sugSel}`);
    } else if (e.key === "Enter" && sugSel >= 0) {
      e.preventDefault(); const r = sugItens[sugSel]; fechaSug(); location.hash = r.href;
    } else if (e.key === "Escape") fechaSug();
  });
  sug.addEventListener("mousedown", (e) => {
    const li = e.target.closest("li"); if (!li) return; e.preventDefault(); const q = campo.value.trim(); fechaSug();
    if (li.dataset.todos) location.hash = `#/busca?q=${encodeURIComponent(q)}`; else if (!nulo(li.dataset.i)) location.hash = sugItens[+li.dataset.i].href;
  });
  document.addEventListener("click", (e) => {
    if (!e.target.closest("#form-busca")) fechaSug();
  });
  window.addEventListener("hashchange", fechaSug);
  document.getElementById("form-busca").addEventListener("submit", (e) => {
    e.preventDefault(); fechaSug(); location.hash = `#/busca?q=${encodeURIComponent(campo.value.trim())}`;
  });
  document.getElementById("faixa-base").textContent = `${B.exemplo ? "Dados fictícios de exemplo - " : ""}${ORG}`;
  document.getElementById("rodape-base").textContent = `Versão do painel: ${B.gerado_em} - período e extração de cada dado em Fontes`;
  { const ro = document.getElementById("rodape-org"); if (ro) ro.textContent = ORG; }
  // seletor de tema no cabeçalho; "Sistema" acompanha a configuração do computador ou do celular
  aplicaTema(false);
  const temaBtn = document.getElementById("tema-btn"), temaLista = document.getElementById("tema-lista");
  const fechaTema = (foco) => { if (!temaLista || temaLista.hidden) return; temaLista.hidden = true; temaBtn.setAttribute("aria-expanded", "false"); if (foco) temaBtn.focus(); };
  if (temaBtn && temaLista) {
    temaBtn.addEventListener("click", (ev) => {
      ev.stopPropagation(); const abrir = temaLista.hidden; temaLista.hidden = !abrir; temaBtn.setAttribute("aria-expanded", abrir ? "true" : "false");
      if (abrir) (temaLista.querySelector('[aria-checked="true"]') || temaLista.querySelector("button")).focus();
    });
    temaLista.addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-tema]"); if (!b) return; const v = b.dataset.tema;
      try { localStorage.setItem("busca-sctie-tema", v); aplicaTema(true); } catch (e) { /* sem armazenamento: vale só nesta visita */ document.documentElement.setAttribute("data-theme", v === "escuro" ? "dark" : "light"); rota(); }
      fechaTema(true);
    });
    temaLista.addEventListener("keydown", (ev) => {
      const itens = [...temaLista.querySelectorAll("button")], k = itens.indexOf(document.activeElement);
      if (ev.key === "Escape") fechaTema(true);
      else if (ev.key === "ArrowDown" || ev.key === "ArrowUp") { ev.preventDefault(); itens[(k + (ev.key === "ArrowDown" ? 1 : itens.length - 1)) % itens.length].focus(); }
    });
    document.addEventListener("click", (ev) => { if (!ev.target.closest(".tema-menu")) fechaTema(false); });
  }
  // impressão e PDF sempre no tema claro
  let temaAntesImpressao = null;
  window.addEventListener("beforeprint", () => { if (escuro()) { temaAntesImpressao = "dark"; document.documentElement.setAttribute("data-theme", "light"); rota(); } });
  window.addEventListener("afterprint", () => { if (temaAntesImpressao) { temaAntesImpressao = null; document.documentElement.setAttribute("data-theme", "dark"); rota(); } });
  window.addEventListener("hashchange", rota); atualizarContador(); rota();
})();
