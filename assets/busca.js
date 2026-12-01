function relevancia(item) {
  if (item.tipo === "Lugar") return 4;
  if (item.sit === "com_dados") return 1;
  if (item.m) return Math.min(2, (item.m.serie["2025"] || 0) / 100000);
  if (item.pc) return 1 + Math.min(2, (item.pc.br["2025"]?.[0] || 0) / 100000);
  return 0;
}

export function criarBusca(itens, normalizar) {
  const indice = itens.map(item => ({
    item,
    titulo: normalizar(item.t),
    municipio: item.mun ? normalizar(item.mun.nome) : null,
    peso: relevancia(item)
  }));

  return function buscar(texto, limite = Infinity) {
    const consulta = normalizar(texto);
    if (!consulta || limite <= 0) return [];
    const termos = consulta.split(/\s+/);
    const resultados = [];
    for (const {item, titulo, municipio, peso} of indice) {
      if (!termos.every(termo => item.k.includes(termo))) continue;
      let pontos = peso + (municipio === consulta ? 6 : 0);
      for (const termo of termos) {
        if (titulo.startsWith(termo)) pontos += 3;
        if (titulo.includes(termo)) pontos += 2;
      }
      if (limite === Infinity) {
        resultados.push({item, pontos});
        continue;
      }
      // Durante a digitação, mantenha apenas as sugestões visíveis, na ordem de relevância.
      if (resultados.length === limite && resultados.at(-1).pontos >= pontos) continue;
      const posicao = resultados.findIndex(resultado => resultado.pontos < pontos);
      if (posicao < 0) resultados.push({item, pontos});
      else resultados.splice(posicao, 0, {item, pontos});
      if (resultados.length > limite) resultados.pop();
    }
    if (limite === Infinity) resultados.sort((a, b) => b.pontos - a.pontos);
    return resultados.map(resultado => resultado.item);
  };
}
