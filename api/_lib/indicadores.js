const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

function competencia(valor) {
  const partes = /^(\d{4})-?(0[1-9]|1[0-2])$/.exec(String(valor ?? ""));
  if (!partes) return null;
  const [, ano, mes] = partes;
  return {ano, rotulo: `${MESES[Number(mes) - 1]}/${ano}`};
}

export function normalizaIndicadores(base) {
  const bolsa = competencia(base.pfpb_bf?.comp);
  const periodosDignidade = Object.keys(base.pdm_mun ?? {}).sort().map(competencia).filter(Boolean);
  const fonteLista = (base.fontes ?? []).find((fonte) => fonte.id === "lista");
  const dataLista = fonteLista?.dataLista ?? /lista oficial de (\d{2}\/\d{2}\/\d{4})/i.exec(fonteLista?.extracao ?? fonteLista?.data ?? "")?.[1];
  for (const indicador of base.indicadores ?? []) {
    if (!indicador.meta) continue;
    const meta = indicador.meta;
    let periodo;
    if (indicador.dado === "pfpb_bf" && bolsa) {
      periodo = `Competência ${bolsa.rotulo}; ${bolsa.ano} de jan a ${bolsa.rotulo}; acumulado desde 07/06/2023.`;
    } else if (indicador.dado === "pdm_mun" && periodosDignidade.length) {
      const rotulos = periodosDignidade.map(({rotulo}) => rotulo);
      periodo = rotulos.length === 1 ? `Competência ${rotulos[0]}.` : `Competências ${rotulos.slice(0, -1).join(", ")} e ${rotulos.at(-1)}.`;
      meta.cobertura = "UF e Brasil, quando todas as UFs têm dados";
    } else if (indicador.dado === "ceaf_pcdt" || indicador.dado === "ceaf_pcdt_uf") {
      meta.unidade = indicador.dado === "ceaf_pcdt" ? "soma das contagens de usuários por UF" : "pessoas distintas por UF, somadas para o Brasil";
    } else if (dataLista && ["municipios", "municipios_uf", "farmacias", "farmacias_municipio"].includes(indicador.dado)) {
      periodo = `Lista oficial de ${dataLista}.`;
      if (indicador.dado === "municipios" || indicador.dado === "farmacias") {
        periodo += " A série anual usa o boletim do Farmácia Popular.";
      }
    }
    if (periodo) {
      meta.periodo = periodo;
      if (!meta.falta) indicador.obs = periodo;
    }
  }
  return base;
}
