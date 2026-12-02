// Usuários, perfis, senhas e registro de acessos do Painel SCTIE (funções Node)
import {gravar, ler} from "./armazem.js";

export const ARQ_USUARIOS = "controle/usuarios.json";
export const PERFIS = ["consulta", "atualizador", "administrador"];
const ITERACOES = 310000;
const TENTATIVAS = 5;
const BLOQUEIO_MIN = 15;
const enc = new TextEncoder();
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const deHex = (h) => Uint8Array.from(h.match(/../g).map((x) => parseInt(x, 16)));

async function derivar(senha, sal, iteracoes) {
  const base = await crypto.subtle.importKey("raw", enc.encode(senha), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({hash: "SHA-256", iterations: iteracoes, name: "PBKDF2", salt: sal}, base, 256));
}

// Senha guardada como "pbkdf2$iterações$sal$hash"; a senha em si nunca é gravada
export async function embaralha(senha) {
  const sal = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${ITERACOES}$${hex(sal)}$${await derivar(senha, sal, ITERACOES)}`;
}

export async function confere(senha, guardada) {
  const [tipo, it, sal, hash] = String(guardada || "").split("$");
  if (tipo !== "pbkdf2" || !sal || !hash) {
    return false;
  }
  const calculado = await derivar(senha, deHex(sal), Number(it));
  let dif = calculado.length ^ hash.length;
  for (let i = 0; i < calculado.length; i++) {
    dif |= calculado.charCodeAt(i) ^ hash.charCodeAt(i % hash.length);
  }
  return dif === 0;
}

export const usuarioValido = (u) => /^[a-z0-9][a-z0-9._-]{2,39}$/.test(u || "");

// Regra de senha: no mínimo 10 caracteres, com letras e números
export function senhaFraca(senha) {
  if (String(senha || "").length < 10) {
    return "A senha precisa ter pelo menos 10 caracteres.";
  }
  if (!/[a-zA-Z]/.test(senha) || !/\d/.test(senha)) {
    return "A senha precisa ter letras e números.";
  }
  return "";
}

export function senhaTemporaria() {
  const letras = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ";
  const sorteio = crypto.getRandomValues(new Uint8Array(12));
  const base = [...sorteio].map((n) => letras[n % letras.length]).join("");
  return `${base.slice(0, 6)}-${String(1000 + (sorteio[0] * 37 + sorteio[1]) % 9000)}-${base.slice(6)}`;
}

export async function carregaUsuarios() {
  const {dados, etag} = await ler(ARQ_USUARIOS);
  if (dados === null) {
    return {etag, lista: null};
  }
  if (!Array.isArray(dados.usuarios) || !etag) {
    throw new Error("Cadastro de usuários inválido");
  }
  return {etag, lista: dados.usuarios};
}

// Leitura para autorizar acessos: guardada por poucos segundos neste processo.
// Bloqueios, revogações e trocas de senha feitos aqui valem na hora; em outros processos, em até RECENTE_MS.
const RECENTE_MS = 5000;
let recente = null;

export async function carregaUsuariosRecentes() {
  if (recente && recente.ate > Date.now()) {
    return recente.resultado;
  }
  const resultado = await carregaUsuarios();
  recente = {ate: Date.now() + RECENTE_MS, resultado};
  return resultado;
}

export async function salvaUsuarios(lista, etag) {
  recente = null;
  const resposta = await gravar(ARQ_USUARIOS, {atualizadoEm: new Date().toISOString(), usuarios: lista}, etag);
  recente = null;
  return resposta;
}

export function sessaoAtiva(usuario, sessao) {
  return usuario.ativo !== false && Array.isArray(usuario.sessoes) && usuario.sessoes.some(({id, exp}) => id === sessao.id && exp === sessao.exp && exp > Date.now());
}

export function registraSessao(usuario, sessao) {
  usuario.sessoes = [...(usuario.sessoes || []).filter(({exp}) => exp > Date.now()), sessao];
}

const espera = (ms) => new Promise((ok) => {
  setTimeout(ok, ms);
});

// Lê a lista, aplica a mudança e grava. Se outra gravação chegou antes (ou a leitura veio atrasada),
// lê de novo e reaplica a mudança, até 4 vezes. "muda" recebe a lista e devolve {erro} ou o resultado.
export async function alteraUsuarios(muda) {
  for (let tentativa = 1; tentativa <= 4; tentativa++) {
    const {lista, etag} = await carregaUsuarios();
    const usuarios = lista || [];
    const resultado = await muda(usuarios);
    if (!resultado || resultado.erro) {
      return resultado;
    }
    try {
      await salvaUsuarios(usuarios, etag);
      return resultado;
    } catch (erro) {
      console.error(`usuarios.json: gravação recusada na tentativa ${tentativa}:`, erro.message);
      await espera(400 * tentativa);
    }
  }
  return {erro: "Não foi possível gravar agora. Tente de novo em alguns segundos.", status: 503};
}

// Dados que podem sair do servidor (nunca o hash da senha)
export const publico = (u) => ({
  area: u.area || "",
  ativo: u.ativo !== false,
  criadoEm: u.criadoEm || "",
  nome: u.nome || u.usuario,
  perfil: u.perfil,
  trocarSenha: Boolean(u.trocarSenha),
  ultimoAcesso: u.ultimoAcesso || "",
  usuario: u.usuario
});

export const bloqueioAte = (u) => (u.bloqueadoAte && Date.parse(u.bloqueadoAte) > Date.now() ? u.bloqueadoAte : "");

export function registraFalha(u) {
  u.falhas = (u.falhas || 0) + 1;
  if (u.falhas >= TENTATIVAS) {
    u.bloqueadoAte = new Date(Date.now() + BLOQUEIO_MIN * 60e3).toISOString();
    u.falhas = 0;
  }
}

// Registro de acessos: um arquivo por dia, com nova tentativa se dois registros chegarem juntos
export async function registra(evento) {
  const agora = new Date();
  const caminho = `registro/${agora.toISOString().slice(0, 10)}.json`;
  for (let tentativa = 0; tentativa < 4; tentativa++) {
    try {
      const {dados, etag} = await ler(caminho);
      const lista = Array.isArray(dados) ? dados : [];
      lista.push({quando: agora.toISOString(), ...evento});
      await gravar(caminho, lista, etag);
      return;
    } catch (erro) {
      if (tentativa === 3) {
        console.error("registro de acesso não gravado", erro.message);
      }
    }
  }
}

export const ipDe = (request) => (request.headers.get("x-forwarded-for") || "").split(",")[0].trim();
