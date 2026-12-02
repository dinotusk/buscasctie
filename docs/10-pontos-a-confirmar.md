# 10 · Pontos a confirmar com o DATASUS

| Tema | Confirmação necessária |
| --- | --- |
| Responsáveis e suporte | Identificar responsáveis técnicos e de negócio, mantenedores, canal de suporte e fluxo de escalonamento. Definir quem opera publicação e reversão. |
| Ambiente | Confirmar domínio, rede de acesso, proxy HTTPS com compressão, Node.js 24 LTS, monitoramento e procedimento operacional. Capacidade inicial proposta: 2 vCPU, 2 GB de memória e 10 GB de disco, a confirmar na homologação. |
| Armazenamento | Padrão: pasta local do servidor, incluída no backup. Se o DATASUS preferir S3, validar no serviço fornecido a conectividade, autenticação, operações condicionais, controle de acesso, backup, restauração e retenção. Confirmar a segregação de homologação e produção. |
| Identidade e segurança | Confirmar se a conta local é aceitável ou se a integração institucional é necessária. Pactuar rotação de segredos, registro de eventos, regras de retenção e acesso administrativo. |
| Classificação dos dados | Classificar edições, fontes, registros de auditoria e exportações. Avaliar a exposição da base anteriormente versionada e definir a resposta institucional. |
| Metodologia de indicadores | Validar totais, períodos, recortes, duplicidades do CEAF e a interpretação de totais nacionais obtidos de contagens por UF. Tratar divergências nas fichas antes de aprovar uso oficial. |
| Acessibilidade e aceite | Testar o ambiente homologado com teclado, leitor de tela e diferentes larguras. Definir critérios de aceite para acesso, exportação, carga, reversão e indisponibilidade. |

O [plano de implantação](07-plano-de-implantacao.md) orienta a preparação e a coleta de evidências.
