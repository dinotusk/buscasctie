# Painel SCTIE · Documentação para avaliação do DATASUS

Pacote de documentação do **Painel SCTIE** para abertura da demanda de **hospedagem** no ambiente do DATASUS.
A ordem dos documentos segue o *Modelo de Parecer Técnico de Internalização ou Hospedagem* (pareceres de Infraestrutura, Banco de Dados e Segurança) e o *Parecer Técnico de Desenvolvimento* (CGAM).

| Item | Resumo |
|---|---|
| Sistema | Painel SCTIE |
| Área demandante | Secretaria de Ciência, Tecnologia e Inovação e do Complexo Econômico-Industrial da Saúde (SCTIE/MS) |
| Tipo de pedido | **Hospedagem** (a SCTIE continua responsável pela manutenção e atualização) |
| Uso | **Interno da SCTIE**, com login individual e lista de usuários autorizados |
| Natureza dos dados | Somente **números agregados** (Brasil, UF, município, ano); nenhum dado pessoal |
| Origem dos dados | Extrações dos schemas Oracle do Ministério (DBDMPOPFARMA, DBDMBNAFAR e outros) |

## Documentos

| Nº | Documento | Parecer que atende |
|---|---|---|
| 01 | [Documento de Visão](01-documento-de-visao.md) | Desenvolvimento |
| 02 | [Documento de Arquitetura de Software](02-documento-de-arquitetura.md) | Desenvolvimento, Infraestrutura |
| 03 | [Modelo de Dados e Banco de Dados](03-modelo-de-dados.md) | **Banco de Dados** |
| 04 | [Segurança e controle de acesso](04-seguranca.md) | **Ilha de Segurança** |
| 05 | [Requisitos de Infraestrutura](05-infraestrutura.md) | **Infraestrutura** |
| 06 | [Manual do Usuário](06-manual-do-usuario.md) | Desenvolvimento |
| 07 | [Plano de Implantação e Atualização dos Dados](07-plano-de-implantacao.md) | Infraestrutura, Banco de Dados |
| 08 | [Notas de Versão](08-notas-de-versao.md) | Desenvolvimento |
| 09 | [Respostas para o chamado e para os pareceres](09-respostas-chamado.md) | Todos |
| 10 | [Pontos a confirmar com o DATASUS](10-pontos-a-confirmar.md) | Todos |

O código-fonte está na raiz deste repositório (`index.html`, `app.js`, `styles.css`, `assets/`, `scripts/`).
