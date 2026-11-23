// Dados do Painel servidos pelo armazenamento: base publicada + ajustes manuais.
//   dados/estado.json   → qual versão da base está em uso e o histórico de versões (etapa de cargas)
//   dados/ajustes.json  → correções feitas à mão, com motivo, autor e data (podem ser desfeitas)
// Sem versão publicada no armazenamento, usa a base que vem com o código (data/base.js).
import fs from "node:fs/promises";
import path from "node:path";
import {gravar, ler} from "./armazem.js";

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

const RAIZ = process.cwd();
let baseCodigo = null;
async function baseDoCodigo() {
  if (!baseCodigo) {
    const texto = await fs.readFile(path.join(RAIZ, "data", "base.js"), "utf8");
    baseCodigo = texto.slice(texto.indexOf("{"), texto.lastIndexOf("}") + 1);
  }
  return JSON.parse(baseCodigo);
}

export async function lerEstado() {
  const {dados, etag} = await ler(ARQ_ESTADO);
  return {estado: dados || {versaoAtual: null, versoes: []}, etag};
}

export async function lerAjustes() {
  const {dados, etag} = await ler(ARQ_AJUSTES);
  return {ajustes: dados && Array.isArray(dados.ajustes) ? dados.ajustes : [], etag};
}

export const gravarAjustes = (ajustes, etag) => gravar(ARQ_AJUSTES, {ajustes, atualizadoEm: new Date().toISOString()}, etag);

// Lê um valor pelo caminho (lista de chaves); devolve undefined se não existe
export const pega = (obj, caminho) => caminho.reduce((o, k) => (o && typeof o === "object" ? o[k] : null), obj);

function poe(obj, caminho, valor) {
  const pai = pega(obj, caminho.slice(0, -1));
  const chave = caminho[caminho.length - 1];
  if (pai && typeof pai === "object" && chave in pai) {
    pai[chave] = valor;
    return true;
  }
  return false;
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

// Base pronta para o site: versão publicada (ou a do código) + ajustes ativos
export async function montaBase() {
  const [{estado}, {ajustes}] = await Promise.all([lerEstado(), lerAjustes()]);
  let base;
  if (estado.versaoAtual) {
    const {dados} = await ler(`dados/versoes/${estado.versaoAtual}.json`);
    base = dados || await baseDoCodigo();
  } else {
    base = await baseDoCodigo();
  }
  const aplicados = [];
  ajustes.filter((a) => a.ativo).forEach((a) => {
    if (BLOCOS[a.bloco] && poe(base, [a.bloco, ...a.caminho], a.valor)) {
      aplicados.push({autor: a.autor, campo: a.rotulo, motivo: a.motivo, original: a.original, quando: a.quando, valor: a.valor});
    }
  });
  base.ajustesManuais = aplicados;
  base.versaoDados = estado.versaoAtual || "código";
  return base;
}
