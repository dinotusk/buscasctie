import {leSessao, sessaoConfigurada} from "./sessao.js";
import {carregaUsuarios, sessaoAtiva} from "./usuarios.js";

const indisponivel = {status: 503, codigo: "indisponivel", erro: "Não foi possível verificar o acesso. Tente novamente em instantes."};
const expirada = {status: 401, codigo: "sessao_expirada", erro: "Sessão expirada."};
const troca = {status: 403, codigo: "troca_senha", erro: "Crie sua senha pessoal na página Minha conta para continuar."};
const proibido = {status: 403, codigo: "perfil", erro: "Seu perfil não tem acesso a este recurso."};

export async function autoriza(request, {perfis, permiteTemporaria = false, incluiLista = false} = {}) {
  if (!sessaoConfigurada()) {
    return indisponivel;
  }
  const sessao = await leSessao(request);
  if (!sessao) {
    return expirada;
  }
  try {
    const {lista} = await carregaUsuarios();
    const usuario = lista?.find((item) => item.usuario === sessao.u);
    if (!usuario || !sessaoAtiva(usuario, sessao)) {
      return expirada;
    }
    if (usuario.trocarSenha && !permiteTemporaria) {
      return troca;
    }
    if (perfis && !perfis.includes(usuario.perfil)) {
      return proibido;
    }
    return incluiLista ? {usuario, sessao, lista} : {usuario, sessao};
  } catch {
    return indisponivel;
  }
}

export function mesmaOrigem(request) {
  const origem = request.headers.get("origin");
  return origem === null || origem === new URL(request.url).origin;
}
