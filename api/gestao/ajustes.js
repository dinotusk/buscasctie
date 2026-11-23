// /api/gestao/ajustes · correções manuais dos dados (perfis Atualizador e Administrador)
// GET  ?bloco=decit → blocos disponíveis, campos do bloco (valor da base e valor em uso) e histórico de ajustes
// POST {acao: "ajustar", bloco, caminho, valor, motivo} | {acao: "desfazer", id}
import {BLOCOS, camposDoBloco, gravarAjustes, lerAjustes, montaBase, pega, rotulo} from "../_lib/dados.js";
import {leSessao} from "../_lib/sessao.js";
import {carregaUsuarios, ipDe, registra} from "../_lib/usuarios.js";

const json = (dados, status = 200) => Response.json(dados, {headers: {"cache-control": "no-store"}, status});
const espera = (ms) => new Promise((ok) => {
  setTimeout(ok, ms);
});

async function quemPode(request) {
  const sessao = await leSessao(request);
  const {lista} = await carregaUsuarios();
  const eu = (lista || []).find((x) => x.usuario === sessao?.u);
  return eu && eu.ativo !== false && ["atualizador", "administrador"].includes(eu.perfil) ? eu : null;
}

// Aplica a mudança na lista de ajustes, com novas tentativas se outra gravação chegou antes
async function alteraAjustes(muda) {
  for (let tentativa = 1; tentativa <= 4; tentativa++) {
    const {ajustes, etag} = await lerAjustes();
    const r = await muda(ajustes);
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
  return {erro: "Não foi possível gravar agora. Tente de novo em alguns segundos."};
}

async function ajustar(c, eu) {
  if (!BLOCOS[c.bloco] || !Array.isArray(c.caminho) || !c.caminho.length) {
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
  const base = await montaBase();
  const campos = camposDoBloco(base, c.bloco);
  const chave = JSON.stringify(c.caminho);
  if (!campos.some((f) => JSON.stringify(f.caminho) === chave)) {
    return {erro: "Esse campo não pode ser ajustado."};
  }
  const nome = rotulo(c.bloco, c.caminho, base);
  return alteraAjustes((ajustes) => {
    const anterior = ajustes.find((a) => a.ativo && a.bloco === c.bloco && JSON.stringify(a.caminho) === chave);
    const original = anterior ? anterior.original : pega(base, [c.bloco, ...c.caminho]);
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
      id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
      motivo,
      original,
      quando: new Date().toISOString(),
      rotulo: nome,
      valor
    });
    return {detalhe: `${nome}: ${original ?? "vazio"} → ${valor ?? "vazio"}`, ok: true};
  });
}

function desfazer(c, eu) {
  return alteraAjustes((ajustes) => {
    const a = ajustes.find((x) => x.id === c.id && x.ativo);
    if (!a) {
      return {erro: "Ajuste não encontrado ou já desfeito."};
    }
    a.ativo = false;
    a.desfeitoEm = new Date().toISOString();
    a.desfeitoPor = eu.usuario;
    return {detalhe: `${a.rotulo}: volta a ${a.original ?? "vazio"}`, ok: true};
  });
}

export default {
  async fetch(request) {
    const eu = await quemPode(request);
    if (!eu) {
      return json({erro: "Acesso restrito aos perfis Atualizador e Administrador."}, 403);
    }
    if (request.method === "GET") {
      const bloco = new URL(request.url).searchParams.get("bloco");
      const [base, {ajustes}] = await Promise.all([montaBase(), lerAjustes()]);
      const ativos = ajustes.filter((a) => a.ativo);
      const campos = BLOCOS[bloco] ? camposDoBloco(base, bloco).map((f) => {
        const aj = ativos.find((a) => a.bloco === bloco && JSON.stringify(a.caminho) === JSON.stringify(f.caminho));
        return {...f, ajuste: aj ? {autor: aj.autor, id: aj.id, motivo: aj.motivo, original: aj.original, quando: aj.quando} : null, rotulo: rotulo(bloco, f.caminho, base)};
      }) : [];
      return json({
        ajustes: [...ajustes].reverse(),
        blocos: Object.entries(BLOCOS).map(([id, b]) => ({id, nome: b.nome})),
        campos
      });
    }
    if (request.method !== "POST") {
      return json({erro: "método não permitido"}, 405);
    }
    const c = await request.json().catch(() => ({}));
    let r = {erro: "Ação inválida."};
    if (c.acao === "ajustar") {
      r = await ajustar(c, eu);
    } else if (c.acao === "desfazer") {
      r = await desfazer(c, eu);
    }
    if (r.erro) {
      return json({erro: r.erro}, 400);
    }
    await registra({acao: c.acao === "ajustar" ? "ajusteManual" : "ajusteDesfeito", detalhe: r.detalhe, ip: ipDe(request), usuario: eu.usuario});
    return json({ok: true});
  }
};
