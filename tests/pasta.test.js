import assert from "node:assert/strict";
import {mkdtemp, readdir, rm, stat} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import test from "node:test";
import {criarArmazenamentoPasta} from "../api/_lib/armazem-pasta.js";

test("pasta local lê, grava com versão e recusa conflitos", async () => {
  const raiz = await mkdtemp(join(tmpdir(), "painel-"));
  try {
    const pasta = criarArmazenamentoPasta(raiz, "homologacao");
    assert.deepEqual(await pasta.ler("dados/estado.json"), {dados: null, etag: null});
    await pasta.gravar("dados/estado.json", {versao: 1}, null);
    const lida = await pasta.ler("dados/estado.json");
    assert.deepEqual(lida.dados, {versao: 1});
    await assert.rejects(pasta.gravar("dados/estado.json", {versao: 9}, null), /alterado/);
    await pasta.gravar("dados/estado.json", {versao: 2}, lida.etag);
    await assert.rejects(pasta.gravar("dados/estado.json", {versao: 3}, lida.etag), /alterado/);
    assert.deepEqual((await pasta.ler("dados/estado.json")).dados, {versao: 2});
    assert.equal((await stat(join(raiz, "homologacao/dados/estado.json"))).mode & 0o777, 0o600);
    assert.deepEqual((await readdir(join(raiz, "homologacao/dados"))).filter((f) => f.endsWith(".tmp")), []);
  } finally {
    await rm(raiz, {force: true, recursive: true});
  }
});

test("pasta local aceita uma só de duas gravações simultâneas sobre a mesma versão", async () => {
  const raiz = await mkdtemp(join(tmpdir(), "painel-"));
  try {
    const pasta = criarArmazenamentoPasta(raiz, "producao");
    await pasta.gravar("controle/usuarios.json", {usuarios: []}, null);
    const {etag} = await pasta.ler("controle/usuarios.json");
    const r = await Promise.allSettled([pasta.gravar("controle/usuarios.json", {usuarios: [1]}, etag), pasta.gravar("controle/usuarios.json", {usuarios: [2]}, etag)]);
    assert.equal(r.filter((x) => x.status === "fulfilled").length, 1);
  } finally {
    await rm(raiz, {force: true, recursive: true});
  }
});

test("pasta local recusa caminhos fora da pasta e configuração incompleta", async () => {
  const pasta = criarArmazenamentoPasta("/srv/painel-teste", "homologacao");
  await assert.rejects(pasta.ler("../controle.json"), /inválido/);
  await assert.rejects(pasta.ler("dados//x.json"), /inválido/);
  assert.throws(() => criarArmazenamentoPasta("relativa", "homologacao"), /absoluto/);
  assert.throws(() => criarArmazenamentoPasta("/srv/x", "teste"), /PAINEL_AMBIENTE/);
});
