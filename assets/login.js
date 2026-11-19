// Tela de login do Painel SCTIE: guarda a página pedida e mostra/oculta a senha
(function () {
  const volta = document.getElementById("volta");
  const parametros = new URLSearchParams(location.search);
  parametros.delete("erro");
  parametros.delete("saiu");
  const busca = parametros.toString();
  if (location.pathname.indexOf("/api/") !== 0) {
    volta.value = location.pathname + (busca ? `?${busca}` : "") + location.hash;
  }
  const botao = document.getElementById("ver");
  botao.addEventListener("click", () => {
    const campo = document.getElementById("senha");
    const mostrar = campo.type === "password";
    campo.type = mostrar ? "text" : "password";
    botao.textContent = mostrar ? "Ocultar" : "Mostrar";
    botao.setAttribute("aria-label", mostrar ? "Ocultar senha" : "Mostrar senha");
  });
})();
