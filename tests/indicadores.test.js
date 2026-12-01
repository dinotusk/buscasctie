import assert from "node:assert/strict";
import {test} from "node:test";
import {normalizaIndicadores} from "../api/_lib/indicadores.js";

const indicador = (dado, falta = "") => ({
  dado,
  meta: {falta, periodo: "Período anterior", unidade: "Unidade anterior"},
  obs: falta || "Observação anterior"
});

test("corrige as competências dos indicadores a partir do conteúdo da versão publicada", () => {
  const bolsa = indicador("pfpb_bf");
  const dignidade = indicador("pdm_mun", "Método em confirmação.");
  const outro = indicador("decit");
  const base = {
    indicadores: [bolsa, dignidade, outro],
    pfpb_bf: {comp: "202811"},
    pdm_mun: {"2028-11": {SP: 7}, "2027-11": {SP: 6}}
  };

  assert.equal(normalizaIndicadores(base), base);
  assert.equal(bolsa.meta.periodo, "Competência nov/2028; 2028 de jan a nov/2028; acumulado desde 07/06/2023.");
  assert.equal(bolsa.obs, bolsa.meta.periodo);
  assert.equal(dignidade.meta.periodo, "Competências nov/2027 e nov/2028.");
  assert.equal(dignidade.obs, "Método em confirmação.");
  assert.deepEqual(outro, indicador("decit"));
});

test("mantém competência única e não inventa períodos ausentes ou inválidos", () => {
  const bolsa = indicador("pfpb_bf");
  const dignidade = indicador("pdm_mun");
  normalizaIndicadores({indicadores: [bolsa, dignidade], pfpb_bf: {comp: "202814"}, pdm_mun: {"2028-04": {SP: 0}}});
  assert.deepEqual(bolsa, indicador("pfpb_bf"));
  assert.equal(dignidade.meta.periodo, "Competência abr/2028.");
});

test("distingue o período da lista oficial e a unidade territorial dos protocolos", () => {
  const farmacias = indicador("farmacias");
  const municipios = indicador("municipios_uf");
  const pcdt = indicador("ceaf_pcdt");
  const pcdtUf = indicador("ceaf_pcdt_uf");
  normalizaIndicadores({
    fontes: [{id: "lista", extracao: "04/12/2028 (cadastro); lista oficial de 15/11/2028"}],
    indicadores: [farmacias, municipios, pcdt, pcdtUf]
  });
  assert.equal(farmacias.meta.periodo, "Lista oficial de 15/11/2028. A série anual usa o boletim do Farmácia Popular.");
  assert.equal(municipios.meta.periodo, "Lista oficial de 15/11/2028.");
  assert.equal(pcdt.meta.unidade, "soma das contagens de usuários por UF");
  assert.equal(pcdtUf.meta.unidade, "pessoas distintas por UF, somadas para o Brasil");
});
