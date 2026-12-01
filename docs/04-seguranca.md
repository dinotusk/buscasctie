# 04 · Segurança e controle de acesso

## Perfis

| Perfil | Acesso |
| --- | --- |
| Consulta | Indicadores, mapas, fontes e relatórios |
| Atualizador | Consulta e correções nos campos autorizados, com motivo e histórico |
| Administrador | Atualizador, gestão de contas e registro de acessos |

A publicação de uma edição requer acesso operacional ao armazenamento e é executada pelo publicador. O perfil Administrador do Painel, por si só, não concede essa credencial.

## Controles da aplicação

O login é individual. A senha é armazenada como hash PBKDF2-HMAC-SHA256, com sal aleatório por senha. O primeiro acesso com senha temporária permite a tela Minha conta para concluir a troca. A consulta da base e as operações de gestão exigem senha pessoal cadastrada. O login limita falhas sucessivas por conta.

O cookie de sessão tem validade de até 12 horas e usa `Secure`, `HttpOnly` e `SameSite=Lax`. Cada solicitação protegida confirma se a sessão ainda está ativa e se o perfil atual autoriza o acesso. O bloqueio da conta e a redefinição de senha impedem o uso das sessões anteriores. O botão Sair revoga a sessão corrente. Se o cadastro de acesso estiver indisponível, as rotas protegidas recusam o acesso.

A edição dos indicadores fica em armazenamento privado. O navegador recebe a edição ativa após a autorização e pode exportar dados em CSV ou PDF. A classificação do conteúdo e as regras de distribuição devem cobrir essas cópias, além da base no servidor. O código em [`api/_lib/autorizacao.js`](../api/_lib/autorizacao.js) e [`api/_lib/sessao.js`](../api/_lib/sessao.js) contém as verificações de acesso e sessão.

## Dados operacionais e auditoria

O Painel exibe indicadores agregados. O cadastro de acesso e os logs são dados operacionais separados. Podem conter identificador de usuário, IP, data e ação realizada. Apenas administradores consultam o registro de acessos pela aplicação. A janela disponível na tela é de até 31 dias e não determina o prazo de armazenamento. A gravação dos eventos é feita em objetos diários. Falhas de gravação são registradas no servidor e precisam de alerta e tratamento operacional.

Antes da homologação, a equipe responsável deve classificar a edição a publicar e as extrações, avaliar as cópias historicamente acessíveis no Git e definir quem pode armazenar e exportar esses arquivos. A base atual é servida pelo armazenamento privado. A retirada de arquivos da revisão atual não restringe cópias em commits anteriores.

## Validação no DATASUS

Confirmar HTTPS, regras de rede, origem dos cabeçalhos do proxy, gestão e rotação das credenciais, política de identidade institucional e retenção dos registros e das cargas. Validar os perfis em homologação com base fictícia ou outra carga autorizada para o ambiente. O [plano de implantação](07-plano-de-implantacao.md) traz as verificações de aceite.
