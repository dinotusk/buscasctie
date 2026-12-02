# 08 · Notas de versão

## Revisão para avaliação do DATASUS

- **Acesso individual.** A sessão é confirmada no cadastro em cada operação protegida. Senhas temporárias restringem o acesso até a troca. Sair revoga a sessão, e o bloqueio ou a redefinição retira o acesso anterior.
- **Publicação da base.** As edições ficam fora do Git e são publicadas em armazenamento privado. A leitura de uma edição indisponível apresenta aviso. O publicador valida a origem, confirma a gravação e permite reativar uma edição anterior.
- **Ajustes.** Correções têm vínculo com a edição de origem, além de autor, motivo e data. A troca de edição sinaliza ajustes anteriores para revisão.
- **Consulta.** A busca e o catálogo passaram por revisão de desempenho e navegação. A interface trata estados de indisponibilidade e contextualiza as rotas entre sedes municipais.
- **Preparação dos dados.** O gerador de rotas preserva lotes válidos para retomar a execução e distingue falha do serviço de ausência de rota. O gerador da base usa metadados da competência configurada para as fontes parametrizadas.
- **Armazenamento em pasta local.** O servidor Node grava, por padrão, numa pasta do próprio servidor, sem banco de dados e sem biblioteca adicional. O S3 continua disponível como opção. A conferência de acesso guarda o cadastro por até 5 segundos; recusas são sempre confirmadas com a leitura atual.
- **Capacidade inicial.** Proposta de 2 vCPU, 2 GB de memória e 10 GB de disco, com compressão no Apache.
- **Operação.** A revisão inclui testes com dados sintéticos e documentação de configuração, publicação, reversão e aceite para a homologação.

O aceite no DATASUS, a validação da infraestrutura fornecida e a revisão institucional das metodologias seguem como [pontos a confirmar](10-pontos-a-confirmar.md).
