# 09 · Informações para o chamado de hospedagem

**Sistema:** Painel SCTIE.
**Área demandante:** Secretaria de Ciência, Tecnologia e Inovação e do Complexo Econômico-Industrial da Saúde (SCTIE/MS).
**Solicitação:** avaliação de hospedagem para uso interno.
**Responsáveis técnicos e de negócio:** a SCTIE indicará no chamado.

| Tema do parecer | Informação para abertura da demanda |
| --- | --- |
| Finalidade | Consulta, busca, visualização e exportação de indicadores agregados da SCTIE. A aplicação também oferece gestão de contas, ajustes em campos autorizados e registro de acessos. |
| Desenvolvimento | Interface web em HTML, CSS e JavaScript. O servidor Node fornece autenticação, autorização, APIs HTTP e acesso às edições publicadas. O GitHub Actions executa verificações com dados sintéticos. |
| Infraestrutura | Ambiente homologado para servidor Node e proxy HTTPS. Armazenamento privado de objetos e configuração por ambiente. O adaptador deve ser validado com o endpoint e as permissões fornecidos pelo DATASUS. |
| Banco de dados | A aplicação trabalha com objetos versionados e não consulta o Oracle durante o uso. A SCTIE prepara as extrações, valida os agregados e publica as edições. |
| Segurança | Login individual, três perfis, vencimento e revogação de sessão. Os indicadores agregados, o cadastro de contas e os registros de auditoria têm naturezas e necessidades de acesso distintas. |

Anexar os documentos de [visão](01-documento-de-visao.md), [arquitetura](02-documento-de-arquitetura.md), [dados](03-modelo-de-dados.md), [segurança](04-seguranca.md), [infraestrutura](05-infraestrutura.md) e [implantação](07-plano-de-implantacao.md). A lista de [decisões pendentes](10-pontos-a-confirmar.md) registra o que falta para homologar o ambiente.
