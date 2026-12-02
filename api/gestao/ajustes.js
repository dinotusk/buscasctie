// /api/gestao/ajustes · correções manuais dos dados (perfis Atualizador e Administrador)
// GET  ?bloco=decit → blocos disponíveis, campos do bloco (valor da base e valor em uso) e histórico de ajustes
// POST {acao: "ajustar", bloco, caminho, valor, motivo} | {acao: "desfazer", id}
import {BLOCOS, ajusteAplicavel, aplicarAjustes, camposDoBloco, carregarVersao, gravarAjustes, lerAjustes, lerEstado, pega, rotulo} from "../_lib/dados.js";
import {autoriza, mesmaOrigem} from "../_lib/autorizacao.js";
import {ipDe, registra} from "../_lib/usuarios.js";

const json = (dados, status = 200) => Response.json(dados, {headers: {"cache-control": "no-store"}, status});
const espera = (ms) => new Promise((ok) => {
  setTimeout(ok, ms);
});

// Aplica a mudança na lista de ajustes, com novas tentativas se outra gravação chegou antes
async function alteraAjustes(versao, muda) {
  for (let tentativa = 1; tentativa <= 4; tentativa++) {
    const {ajustes, etag} = await lerAjustes();
    if ((await lerEstado()).estado.versaoAtual !== versao) {
      return {erro: "A versão da base mudou. Atualize os campos e confira os valores.", status: 409};
    }
    const r = muda(ajustes);
    if (r.erro) {
      return r;
    }
    try {
      await gravarAjustes(ajustes, etag);
      return r;
    } catch (erro) {
      console.error(`ajustes.json: gravação recusada na tentativa ${tentativa}:`, erro.message);
      await espera(400 * tentativa);
    }
  }
  return {erro: "Não foi possível gravar agora. Tente de novo em alguns segundos.", status: 503};
}

async function ajustar(c, eu, base) {
  if (!Object.hasOwn(BLOCOS, c.bloco) || !Array.isArray(c.caminho) || !c.caminho.length) {
    return {erro: "Campo inválido."};
  }
  const valor = c.valor === "" || c.valor === null ? null : Number(c.valor);
  if (valor !== null && !Number.isFinite(valor)) {
    return {erro: "Informe um número (use ponto para decimais) ou deixe vazio."};
  }
  const motivo = String(c.motivo || "").replace(/[<>]/g, "").trim().slice(0, 300);
  if (motivo.length < 5) {
    return {erro: "Escreva o motivo do ajuste (ex.: \"valor corrigido conforme ofício nº ...\")."};
  }
  const campos = camposDoBloco(base, c.bloco);
  const chave = JSON.stringify(c.caminho);
  if (!campos.some((f) => JSON.stringify(f.caminho) === chave)) {
    return {erro: "Esse campo não pode ser ajustado."};
  }
  const nome = rotulo(c.bloco, c.caminho, base);
  return alteraAjustes(base.versaoDados, (ajustes) => {
    const anterior = ajustes.find((a) => a.ativo && a.versao === base.versaoDados && a.bloco === c.bloco && JSON.stringify(a.caminho) === chave);
    const original = pega(base, [c.bloco, ...c.caminho]);
    if (anterior) {
      anterior.ativo = false;
      anterior.substituidoEm = new Date().toISOString();
      anterior.substituidoPor = eu.usuario;
    }
    ajustes.push({
      ativo: true,
      autor: eu.usuario,
      bloco: c.bloco,
      caminho: c.caminho,
      id: crypto.randomUUID(),
      versao: base.versaoDados,
      motivo,
      original,
      quando: new Date().toISOString(),
      rotulo: nome,
      valor
    });
    return {detalhe: `${nome}: ${original ?? "vazio"} → ${valor ?? "vazio"}`, ok: true};
  });
}

function desfazer(c, eu, base) {
  return alteraAjustes(base.versaoDados, (ajustes) => {
    const a = ajustes.find((x) => x.id === c.id && x.ativo);
    if (!a) {
      return {erro: "Ajuste não encontrado ou já desfeito."};
    }
    a.ativo = false;
    a.desfeitoEm = new Date().toISOString();
    a.desfeitoPor = eu.usuario;
    return {detalhe: `${a.rotulo}: ajuste desfeito`, ok: true};
  });
}

async function atender(request) {
  const acesso = await autoriza(request, {perfis: ["atualizador", "administrador"]});
  if (!acesso.usuario) return json({erro: acesso.erro, codigo: acesso.codigo}, acesso.status);
  const eu = acesso.usuario;
  if (request.method === "GET") {
    const bloco = new URL(request.url).searchParams.get("bloco");
    const [base, {ajustes}] = await Promise.all([carregarVersao(), lerAjustes()]);
    const ativos = ajustes.filter((a) => ajusteAplicavel(base, a));
    const aplicados = new Set(ativos.map((a) => a.id));
    aplicarAjustes(base, ativos);
    const campos = Object.hasOwn(BLOCOS, bloco) ? camposDoBloco(base, bloco).map((f) => {
      const aj = ativos.find((a) => a.bloco === bloco && JSON.stringify(a.caminho) === JSON.stringify(f.caminho));
      return {...f, ajuste: aj ? {autor: aj.autor, id: aj.id, motivo: aj.motivo, original: aj.original, quando: aj.quando} : null, rotulo: rotulo(bloco, f.caminho, base)};
    }) : [];
    return json({
      versao: base.versaoDados,
      ajustes: [...ajustes].reverse().map((a) => ({...a, pendente: a.ativo && !aplicados.has(a.id)})),
      blocos: Object.entries(BLOCOS).map(([id, b]) => ({id, nome: b.nome})),
      campos
    });
  }
  if (request.method !== "POST") {
    return json({erro: "método não permitido"}, 405);
  }
  if (!mesmaOrigem(request)) return json({erro: "Origem inválida."}, 403);
  const c = await request.json().catch(() => ({}));
  if (!c || typeof c !== "object") return json({erro: "Pedido inválido."}, 400);
  const base = await carregarVersao();
  if (c.versao !== base.versaoDados) {
    return json({erro: "A versão da base mudou. Atualize os campos e confira os valores."}, 409);
  }
  let r = {erro: "Ação inválida."};
  if (c.acao === "ajustar") {
    r = await ajustar(c, eu, base);
  } else if (c.acao === "desfazer") {
    r = await desfazer(c, eu, base);
  }
  if (r.erro) {
    return json({erro: r.erro}, r.status || 400);
  }
  await registra({acao: c.acao === "ajustar" ? "ajusteManual" : "ajusteDesfeito", detalhe: r.detalhe, ip: ipDe(request), usuario: eu.usuario});
  return json({ok: true});
}

export default {
  async fetch(request) {
    try {
      return await atender(request);
    } catch (erro) {
      console.error("Falha ao acessar ajustes:", erro.message);
      return json({erro: "Serviço de ajustes indisponível."}, 503);
    }
  }
};
