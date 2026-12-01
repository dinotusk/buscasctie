# 07 · Implantação e atualização dos dados

O ambiente de referência do código usa Vercel e Blob privado. O repositório também prevê execução do servidor Node atrás de proxy HTTPS e armazenamento em S3 privado. A implantação institucional depende da homologação dessa configuração no DATASUS, inclusive da conectividade e das permissões no endpoint de armazenamento fornecido. Os comandos e variáveis estão no [README do projeto](../README.md).

## Preparar a homologação

1. Definir o domínio, a rede dos usuários, o ambiente de execução Node e o serviço privado de objetos. Separar homologação e produção, com credenciais próprias.
2. Configurar proxy HTTPS, segredos de sessão, armazenamento e credenciais do primeiro administrador. Concluir a troca da senha temporária e verificar o procedimento de recuperação de acesso.
3. Validar o código com os testes do repositório e publicar em homologação uma edição autorizada. Conferir acesso pelos três perfis, expiração e encerramento da sessão, bloqueio de conta, registro de acessos, consulta, exportação e ajuste de dados.
4. Testar indisponibilidade do cadastro e da edição ativa, restauração de uma edição anterior, acesso por teclado e tecnologias assistivas e comportamento em dispositivos e redes representativos. Registrar evidências e resultados para o DATASUS.

## Gerar e publicar uma edição

1. A área de dados preserva as extrações e o manifesto da carga em diretório restrito. Identifica fonte, competência e data de extração.
2. Rodar `scripts/gerar_base.py` fora da árvore versionada. Conferir totais, cobertura, duplicidades, divergências e comparabilidade dos indicadores com as áreas responsáveis.
3. Validar o artefato com `scripts/publicar_base.js --verificar`, conforme o [README](../README.md). Registrar a versão retornada pelo publicador.
4. Publicar no armazenamento privado do ambiente e conferir a versão ativa, os metadados exibidos e uma amostra dos indicadores. A publicação grava e valida a edição antes de alterar o ponteiro. Ajustes ligados a uma edição anterior exigem revisão.

O cálculo de distâncias é uma tarefa separada de preparação. Quando precisar atualizar esse material, use `scripts/calcular_distancias.py`. A consulta ao OpenRouteService acontece nessa etapa, com a chave fornecida ao processo. As páginas usam os arquivos de rota já preparados.

## Voltar a uma edição anterior

Preservar em armazenamento restrito os arquivos das edições aprovadas. Se a validação posterior à publicação falhar, republicar o arquivo aprovado anterior e conferir a versão, a competência e os ajustes em uso. A reversão do código depende do procedimento do ambiente de execução e deve ser testada separadamente. Antes de abrir o acesso aos usuários, registrar o responsável, o canal de suporte e o procedimento de escalonamento.
