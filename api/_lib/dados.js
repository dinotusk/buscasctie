import {gravar, ler} from "./armazem.js";
import {normalizaIndicadores} from "./indicadores.js";

export const ARQ_AJUSTES = "dados/ajustes.json";
export const ARQ_ESTADO = "dados/estado.json";

// Partes da base que podem ser corrigidas à mão (números de séries curtas, metas e totais)
export const BLOCOS = {
  "cad_func": {nome: "Farmácia Popular · farmácias em funcionamento (cadastro)"},
  "ceaf_brasil": {nome: "CEAF · usuários no Brasil por ano e grupo"},
  cesaf: {nome: "CESAF · envios por programa"},
  conitec: {nome: "Conitec · indicadores do DGITS"},
  decit: {nome: "DECIT · metas (previsto e realizado)"},
  dgits: {
    nome: "DGITS · séries anuais",
    rotulos: {DGITS_CONTRIB: "Contribuições", DGITS_CP: "Consultas públicas", DGITS_PAC: "Chamadas c/ pacientes", DGITS_REC: "Recomendações", DGITS_REL: "Relatórios", DGITS_TEC: "Tecnologias avaliadas"}
  },
  "pfpb_bf": {nome: "Farmácia Popular · beneficiários do Bolsa Família"},
  "pfpb_hd": {nome: "Farmácia Popular · hipertensão e diabetes por ano"},
  "pfpb_mulheres": {nome: "Farmácia Popular · mulheres atendidas"},
  qualifar: {nome: "Qualifar-SUS · municípios habilitados"}
};

function objeto(valor) {
  return valor !== null && typeof valor === "object" && !Array.isArray(valor);
}

function texto(valor) {
  return typeof valor === "string" && valor.trim().length > 0;
}

export function validarBase(base) {
  if (!objeto(base) || base.exemplo) {
    throw new Error("É necessária uma base institucional.");
  }
  const objetos = ["uf", "boletim", "regioes", "ceaf_brasil", "cad_func", "conitec", "decit", "dgits", "cesaf", "df_ras", "mapa_uf"];
  const listas = ["fontes", "indicadores", "medicamentos", "municipios", "pcdts", "pfpb_mensal", "municipios_menor_taxa", "municipios_sem_farmacia"];
  for (const chave of objetos) {
    if (!objeto(base[chave])) throw new Error(`Bloco da base inválido: ${chave}`);
  }
  for (const chave of listas) {
    if (!Array.isArray(base[chave])) throw new Error(`Lista da base inválida: ${chave}`);
  }
  const territorios = Object.entries(base.uf);
  if (!territorios.length || territorios.some(([sigla, uf]) =>
    !objeto(uf) || !texto(uf.nome) || !texto(uf.regiao) || !(uf.pop > 0) || !(uf.mun_total > 0) ||
    !Number.isFinite(uf.farmacias) || !Number.isFinite(uf.mun_com_farmacia) || !texto(base.mapa_uf.uf?.[sigla])
  ) || !texto(base.mapa_uf.viewBox)) {
    throw new Error("Base incompleta: confira os dados e contornos das UFs.");
  }
  if (Object.keys(base.mapa_uf.uf).some((sigla) => !Object.hasOwn(base.uf, sigla))) {
    throw new Error("Base incompatível: o mapa inclui UFs ausentes na base.");
  }
  if (!base.fontes.length || base.fontes.some((fonte) => !texto(fonte?.id) || !texto(fonte.nome)) ||
      !base.indicadores.length || base.indicadores.some((i) => !texto(i?.id) || !texto(i.nome) || !objeto(i.meta) ||
        !["completo", "parcial", "sem_dados"].includes(i.meta.disp))) {
    throw new Error("Base incompleta: confira as fontes e as fichas dos indicadores.");
  }
  if (base.municipios.some((m) => !Array.isArray(m) || !texto(m[0]) || !texto(m[1]) || !Object.hasOwn(base.uf, m[2])) ||
      base.medicamentos.some((m) => !texto(m?.nome) || !texto(m.grupo) || !objeto(m.serie)) ||
      base.pcdts.some((p) => !texto(p?.nome) || !objeto(p.br) || !objeto(p.uf))) {
    throw new Error("Base incompatível: confira municípios, medicamentos e protocolos.");
  }
  const boletim = base.boletim;
  const seriesBoletim = ["anos", "pessoas", "repasse", "custo_pessoa_mes", "farmacias_participantes", "municipios"];
  if (!objeto(boletim.condicoes) || seriesBoletim.some((nome) => !Array.isArray(boletim[nome]) || boletim[nome].length < 5) ||
      !base.pfpb_mensal.length || base.pfpb_mensal.some((p) => !Array.isArray(p) || !/^\d{4}-(0[1-9]|1[0-2])$/.test(p[0]) || !Number.isFinite(p[1]))) {
    throw new Error("Base incompleta: confira o boletim e as competências do Farmácia Popular.");
  }
  if (["2023", "2025", "2026"].some((ano) => !objeto(base.ceaf_brasil[ano])) ||
      !territorios.some(([, uf]) => objeto(uf.ceaf?.["2025"])) ||
      ["4.01", "4.02", "4.03"].some((meta) => !objeto(base.decit[meta]?.["2026"])) ||
      !objeto(base.dgits.DGITS_TEC) || !objeto(base.dgits.DGITS_PAC) ||
      Object.values(base.cesaf).length < 3 || Object.values(base.cesaf).some((programa) => !objeto(programa)) ||
      !base.municipios_sem_farmacia.length || !base.municipios_menor_taxa.length ||
      [base.municipios_sem_farmacia, base.municipios_menor_taxa].some((lista) =>
        lista.some((municipio) => !texto(municipio?.municipio) || !Object.hasOwn(base.uf, municipio.uf)))) {
    throw new Error("Base incompleta: confira CEAF, DECIT, DGITS, CESAF e os alertas municipais.");
  }
}

export async function lerEstado() {
  const {dados, etag} = await ler(ARQ_ESTADO);
  return {estado: dados || {versaoAtual: null, versoes: []}, etag};
}

export async function lerAjustes() {
  const {dados, etag} = await ler(ARQ_AJUSTES);
  if (dados !== null && !Array.isArray(dados.ajustes)) throw new Error("Arquivo de ajustes inválido.");
  return {ajustes: dados?.ajustes || [], etag};
}

export const gravarAjustes = (ajustes, etag) => gravar(ARQ_AJUSTES, {ajustes, atualizadoEm: new Date().toISOString()}, etag);

export function pega(objetoBase, caminho) {
  return caminho.reduce((atual, chave) => objeto(atual) && Object.hasOwn(atual, chave) ? atual[chave] : undefined, objetoBase);
}

// Nome legível de um campo: "DECIT · 4.01 · 2026 · realizado"
export function rotulo(bloco, caminho, base) {
  const def = BLOCOS[bloco] || {};
  const partes = caminho.map((k, i) => {
    if (i === 0 && def.rotulos && def.rotulos[k]) {
      return def.rotulos[k];
    }
    if (i === 0 && bloco === "decit" && base && base.decit[k]) {
      return `${k} ${base.decit[k].indicador}`;
    }
    if (i === 0 && bloco === "conitec" && base && base.conitec[k]) {
      return base.conitec[k].nome;
    }
    return k === "None" ? "posição atual" : k;
  });
  return partes.join(" · ");
}

// Todos os números (e vazios) editáveis de um bloco, com o caminho de cada um
export function camposDoBloco(base, bloco) {
  const saida = [];
  const anda = (valor, caminho) => {
    if (typeof valor === "number" || valor === null) {
      saida.push({caminho, valor});
    } else if (valor && typeof valor === "object" && !Array.isArray(valor) && caminho.length < 4) {
      Object.keys(valor).forEach((k) => anda(valor[k], [...caminho, k]));
    }
  };
  anda(base[bloco], []);
  return saida;
}

export async function carregarVersao() {
  const {estado} = await lerEstado();
  const versao = estado.versaoAtual;
  if (typeof versao !== "string" || !/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}$/.test(versao)) {
    throw new Error("Nenhuma versão válida da base está publicada.");
  }
  const {dados} = await ler(`dados/versoes/${versao}.json`);
  validarBase(dados);
  normalizaIndicadores(dados);
  dados.versaoDados = versao;
  return dados;
}

export function ajusteAplicavel(base, ajuste) {
  if (!ajuste.ativo || ajuste.versao !== base.versaoDados || !Object.hasOwn(BLOCOS, ajuste.bloco) ||
      !Array.isArray(ajuste.caminho) || !ajuste.caminho.length) return false;
  const origem = pega(base[ajuste.bloco], ajuste.caminho);
  return (origem === null || typeof origem === "number") && origem === ajuste.original;
}

export function aplicarAjustes(base, ajustes) {
  base.ajustesManuais = [];
  for (const a of ajustes) {
    if (!ajusteAplicavel(base, a)) continue;
    const pai = pega(base[a.bloco], a.caminho.slice(0, -1));
    pai[a.caminho.at(-1)] = a.valor;
    base.ajustesManuais.push({autor: a.autor, campo: a.rotulo, motivo: a.motivo, original: a.original, quando: a.quando, valor: a.valor});
  }
  return base;
}

export async function montaBase() {
  const [base, {ajustes}] = await Promise.all([carregarVersao(), lerAjustes()]);
  return aplicarAjustes(base, ajustes);
}
