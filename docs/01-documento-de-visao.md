# 01 · Visão do Painel SCTIE

## Finalidade e público

O painel reúne informações gerenciais para gestores, coordenações e equipes técnicas de DAF, DECIT, DECIS e DGITS. O usuário pode consultar o atendimento de um programa em determinada UF, localizar municípios sem farmácia participante e acompanhar a utilização de medicamentos do CEAF. A leitura de cada indicador deve identificar fonte, período, data de extração e limitações.

O DataHub/Superset e os bancos de origem apoiam a exploração e a extração dos dados. O painel apresenta recortes consolidados e relatórios destinados à gestão. As áreas técnicas selecionam as fontes, validam as regras e determinam o ciclo de publicação.

## Funções e perfis

| Fluxo | Resultado esperado |
|---|---|
| Busca e navegação | Localizar indicador, estado, município, medicamento, PCDT ou programa e abrir seu detalhamento |
| Leitura gerencial | Consultar séries, filtros, mapas e tabelas com as respectivas referências |
| Fontes e catálogo | Distinguir valor zero, dado ausente, período parcial e cobertura da edição consultada |
| Relatórios | Reunir seleções, consultar a metodologia e gerar impressão/PDF pelo navegador ou CSV |
| Atualização | Registrar correção autorizada de um campo, seu motivo, o autor e a edição correspondente |
| Administração | Gerenciar contas e perfis, redefinir credenciais e consultar o registro de eventos |

O perfil de consulta acessa os dados e relatórios. O atualizador também realiza ajustes de valores. O administrador gerencia acessos e pode atuar nos ajustes. A publicação de uma edição consolidada é uma operação técnica com credenciais próprias do ambiente. Consulte o [manual do usuário](06-manual-do-usuario.md).

## Critérios para a entrega

- Uso interno com autenticação individual e autorização por perfil.
- Indicadores agregados por período e território. A operação do serviço também trata identificadores de usuários, sessões e registros de acesso. O [modelo de dados](03-modelo-de-dados.md) descreve os conjuntos.
- Design System gov.br e acessibilidade eMAG/WCAG 2.1 AA como requisitos para homologação. A navegação por teclado, o leitor de tela, os mapas com alternativa textual e as mensagens de indisponibilidade devem ser verificados no ambiente de destino.
- Na hospedagem institucional proposta, a consulta deve funcionar com os serviços aprovados pelo DATASUS. As chamadas feitas na preparação de uma carga e as dependências do ambiente Vercel estão identificadas na [arquitetura](02-documento-de-arquitetura.md).

A SCTIE deve indicar o responsável pelo produto, os responsáveis pelas cargas e um contato de suporte. O DATASUS deve confirmar o contato operacional para hospedagem e incidentes antes da entrada em produção.
