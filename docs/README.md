# Painel SCTIE – documentação para avaliação do DATASUS

A Secretaria de Ciência, Tecnologia e Inovação e do Complexo Econômico-Industrial da Saúde (SCTIE/MS) propõe a hospedagem de seu painel interno no ambiente do DATASUS. A proposta atribui à SCTIE a manutenção do aplicativo e a atualização dos indicadores. A divisão de responsabilidades operacionais e a infraestrutura de destino dependem de pactuação.

| Documento | Uso na avaliação |
|---|---|
| [01 – Visão](01-documento-de-visao.md) | Público, produto e critérios funcionais |
| [02 – Arquitetura](02-documento-de-arquitetura.md) | Implementação disponível e adaptação ao ambiente institucional |
| [03 – Modelo de dados](03-modelo-de-dados.md) | Origens, versões, armazenamento e dados de operação |
| [04 – Segurança e controle de acesso](04-seguranca.md) | Perfis, sessões e proteção dos registros |
| [05 – Infraestrutura](05-infraestrutura.md) | Medidas de volume, premissas e ensaio de capacidade |
| [06 – Manual do usuário](06-manual-do-usuario.md) | Consulta, administração e relatórios |
| [07 – Plano de implantação](07-plano-de-implantacao.md) | Configuração, carga e reversão |
| [08 – Notas de versão](08-notas-de-versao.md) | Mudanças e impactos para usuários e operadores |
| [09 – Respostas para o chamado](09-respostas-chamado.md) | Subsídios aos pareceres técnicos |
| [10 – Pontos a confirmar](10-pontos-a-confirmar.md) | Decisões da SCTIE e do DATASUS |

A aplicação atual usa funções Vercel e armazenamento privado Vercel Blob. O pedido de hospedagem prevê servidor web e armazenamento de objetos fornecidos pelo DATASUS. O código e os testes desta revisão contemplam o ambiente atual. A validação da portabilidade, da segurança e da capacidade no ambiente de destino faz parte da homologação.

Os comandos para preparar o ambiente, executar testes e publicar uma edição estão no [README do aplicativo](../README.md).
