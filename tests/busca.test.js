import assert from "node:assert/strict";
import test from "node:test";
import {criarBusca} from "../assets/busca.js";

const normalizar = s => s.normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase();

test("sugestões preservam ordem, acentos, empates e termos da pesquisa completa", () => {
  const itens = ["Água Azul", "Água", "Água Clara", "Lago de Água", "Água Branca"].map(t => ({
    t, tipo: "Município", mun: {nome: t}, k: normalizar(t + " SP")
  }));
  const buscar = criarBusca(itens, normalizar);
  assert.deepEqual(buscar("AGUA", 3).map(r => r.t), ["Água", "Água Azul", "Água Clara"]);
  assert.deepEqual(buscar("agua sp", 2), buscar("agua sp").slice(0, 2));
  assert.deepEqual(buscar("clara sp"), [itens[2]]);
  assert.deepEqual(buscar("  "), []);
});
