import {leSessao, sessaoConfigurada} from "./sessao.js";
import {carregaUsuarios, carregaUsuariosRecentes, sessaoAtiva} from "./usuarios.js";

const indisponivel = {status: 503, codigo: "indisponivel", erro: "Não foi possível verificar o acesso. Tente novamente em instantes."};
const expirada = {status: 401, codigo: "sessao_expirada", erro: "Sessão expirada."};
const troca = {status: 403, codigo: "troca_senha", erro: "Crie sua senha pessoal na página Minha conta para continuar."};
const proibido = {status: 403, codigo: "perfil", erro: "Seu perfil não tem acesso a este recurso."};

function decide(lista, sessao, perfis, permiteTemporaria) {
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
  return {sessao, usuario};
}

export async function autoriza(request, {perfis, permiteTemporaria = false, incluiLista = false} = {}) {
  if (!sessaoConfigurada()) {
    return indisponivel;
  }
  const sessao = await leSessao(request);
  if (!sessao) {
    return expirada;
  }
  try {
    // A administração lê a lista sem cache. A conferência comum usa a leitura recente só para liberar:
    // qualquer recusa é refeita com a leitura atual, para valer logo um login ou uma troca de senha feitos em outro processo.
    if (!incluiLista) {
      const rapida = decide((await carregaUsuariosRecentes()).lista, sessao, perfis, permiteTemporaria);
      if (rapida.usuario) return rapida;
    }
    const {lista} = await carregaUsuarios();
    const resultado = decide(lista, sessao, perfis, permiteTemporaria);
    return resultado.usuario && incluiLista ? {...resultado, lista} : resultado;
  } catch {
    return indisponivel;
  }
}

export function mesmaOrigem(request) {
  const origem = request.headers.get("origin");
  return origem === null || origem === new URL(request.url).origin;
}
