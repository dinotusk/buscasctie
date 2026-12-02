import assert from "node:assert/strict";
import test from "node:test";
import {Readable} from "node:stream";
import {criarArmazenamentoS3} from "../api/_lib/armazem-s3.js";

test("S3 conserva o prefixo, as condições de gravação e o ETag", async () => {
  const chamadas = [];
  const cliente = {async send(comando) {
    chamadas.push(comando.input);
    if (comando.constructor.name === "GetObjectCommand") {
      return {Body: Object.assign(Readable.from([]), {async transformToString() {return '{"versao":1}';}}), ETag: '"v1"'};
    }
    return {};
  }};
  const s3 = criarArmazenamentoS3(cliente, "painel-privado", "homologacao");
  assert.deepEqual(await s3.ler("dados/estado.json"), {dados: {versao:1}, etag:'"v1"'});
  assert.equal(chamadas[0].Key, "sctie/homologacao/dados/estado.json");
  await s3.gravar("dados/estado.json", {versao:2}, '"v1"');
  assert.equal(chamadas[1].IfMatch, '"v1"');
  assert.equal(chamadas[1].IfNoneMatch, undefined);
  await s3.gravar("dados/nova.json", {versao:1}, null);
  assert.equal(chamadas[2].IfNoneMatch, "*");
  await assert.rejects(s3.ler("../controle.json"), /inválido/);
});

test("S3 distingue objeto ausente, falha de acesso e conflito de escrita", async () => {
  let erro = Object.assign(new Error("ausente"), {name:"NoSuchKey", $metadata:{httpStatusCode:404}});
  const s3 = criarArmazenamentoS3({async send() {throw erro;}}, "painel-privado", "producao");
  assert.deepEqual(await s3.ler("dados/estado.json"), {dados:null,etag:null});
  erro = Object.assign(new Error("acesso"), {name:"AccessDenied", $metadata:{httpStatusCode:403}});
  await assert.rejects(s3.ler("dados/estado.json"), /acesso/);
  erro = Object.assign(new Error("conflito"), {name:"PreconditionFailed", $metadata:{httpStatusCode:412}});
  await assert.rejects(s3.gravar("dados/estado.json", {}, '"v1"'), /conflito/);
});
