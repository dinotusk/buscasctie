# 02 – Arquitetura do Painel SCTIE

## Aplicação disponível nesta revisão

| Camada | Implementação | Responsabilidade |
|---|---|---|
| Navegador | HTML, CSS, JavaScript, SVG e fontes locais | Busca, fichas, navegação por fragmentos, mapas e relatórios |
| Requisições HTTP | Servidor Node.js ou middleware e funções Vercel em JavaScript | Login, sessão, autorização, consulta da edição, ajustes, gestão das contas e auditoria |
| Persistência | Pasta local do servidor (padrão no DATASUS), S3 privado (opcional) ou Vercel Blob privado (protótipo) | Edições da base, ponteiro de publicação, usuários, sessões, ajustes e eventos |
| Preparação | Gerador Python e publicador Node.js | Agregar as extrações institucionais, validar a estrutura e ativar a edição |

O navegador solicita os dados agregados em `GET /api/base`. Com a sessão validada, a função lê a edição ativa, aplica os ajustes válidos para ela e responde com a representação que o painel consome. A resposta identifica o conteúdo por ETag. O serviço pode reutilizar por até 15 segundos a representação montada. A interface informa indisponibilidade quando a base falha.

A busca roda no navegador. A consulta a outra UF pode carregar contornos municipais ou distâncias adicionais. Login, dados da conta, ajustes e operações administrativas continuam a depender da API. O Oracle fornece extrações à SCTIE fora do caminho de uma consulta interativa.

## Escrita, autenticação e recuperação

A sessão usa cookie assinado e registro de sessão associado à conta. Os controladores verificam a autorização do usuário no servidor. O serviço persiste contas, perfis, sessões, eventos e correções, além das edições gerenciais. A publicação verifica o conteúdo gravado e atualiza a referência da edição ativa com controle de concorrência. Os campos, origens e limites de uso estão no [modelo de dados](03-modelo-de-dados.md).

## Hospedagem proposta no DATASUS

A proposta prevê rede institucional, HTTPS no Apache HTTP Server e um servidor Node.js em 127.0.0.1. O servidor web encaminha todas as rotas para o Node, que controla o acesso a páginas, APIs e arquivos de dados. O servidor HTTP está em `servidor/` e grava, por padrão, numa pasta local do servidor (`api/_lib/armazem-pasta.js`), sem banco de dados e sem bibliotecas adicionais. Se o DATASUS preferir armazenamento de objetos, o adaptador S3 (`api/_lib/armazem-s3.js`) usa a biblioteca oficial da AWS, carregada só nesse caso. A equipe deve configurar e homologar o runtime e o endpoint institucional. Servir a pasta de arquivos estáticos isoladamente deixa login, publicação, consulta da base e gestão indisponíveis.

A pasta local atende um processo Node por pasta: as gravações passam por uma fila, conferem a versão lida e trocam o arquivo de uma vez, com permissão restrita ao usuário do serviço. Para mais de um servidor atrás de balanceador, usar o S3. O adaptador S3 usa objetos privados, credenciais restritas ao servidor, leitura do ETag, criação condicional e atualização condicionada à versão lida. A compatibilidade dessas operações requer confirmação no serviço institucional. A SCTIE e o DATASUS devem testar escrita concorrente, indisponibilidade do cadastro, expiração e revogação de sessões, publicação e reversão da edição. O [plano de implantação](07-plano-de-implantacao.md) e os [requisitos de infraestrutura](05-infraestrutura.md) orientam a validação.

## Código e verificação

| Local | Conteúdo |
|---|---|
| `index.html`, `app.js`, `assets/busca.js`, `admin.js`, `styles.css` | Interface, busca, navegação e gestão |
| `middleware.js`, `api/` | Rotas HTTP, controle de acesso e persistência |
| `data/mun/`, `data/rotas/` | Camadas geográficas auxiliares |
| `scripts/` | Geradores Python, consulta de população e publicador da base privada |
| `tests/`, `.github/workflows/` | Verificações automatizadas e execução no GitHub |

O [README do aplicativo](../README.md) descreve como executar as verificações. Para o parecer de homologação, registre a versão testada, o ambiente e as evidências de acessibilidade, desempenho e recuperação. Os resultados de verificações efetuadas em versões anteriores têm validade limitada àquelas versões.
