# 07 · Implantação e atualização dos dados

O protótipo roda na Vercel com Blob privado. No DATASUS, o Painel roda como servidor Node.js atrás do Apache HTTP Server com HTTPS, gravando numa pasta local do servidor (padrão) ou, se o DATASUS preferir, num bucket S3 privado. Os comandos e variáveis estão no [README do projeto](../README.md).

## Preparar a homologação

1. Definir o domínio, a rede dos usuários e o servidor: 2 vCPU, 2 GB de memória e 10 GB de disco, com Node.js 24 LTS e Apache HTTP Server 2.4. Separar homologação e produção.
2. No Apache, ativar HTTPS, o repasse para `http://127.0.0.1:3000` e a compressão das respostas (`mod_deflate`), que reduz a base de cerca de 1,2 MB para perto de 0,3 MB na rede.
3. Instalar o código com `npm ci --omit=dev` e criar a pasta de dados do serviço (padrão `/srv/painel-sctie/armazem`), acessível só ao usuário do serviço. Configurar `PAINEL_ARMAZENAMENTO=pasta`, `PAINEL_PASTA`, `PAINEL_AMBIENTE`, `PAINEL_ORIGEM` e `SESSAO_SEGREDO`.
4. Configurar as credenciais do primeiro administrador (`ADMIN_INICIAL` e `SITE_SENHA`). Concluir a troca da senha temporária e verificar o procedimento de recuperação de acesso.
5. Validar o código com os testes do repositório e publicar em homologação uma edição autorizada. Conferir acesso pelos três perfis, expiração e encerramento da sessão, bloqueio de conta, registro de acessos, consulta, exportação e ajuste de dados.
6. Testar indisponibilidade do cadastro e da edição ativa, restauração de uma edição anterior, acesso por teclado e tecnologias assistivas e comportamento em dispositivos e redes representativos. Registrar evidências e resultados para o DATASUS.

## Gerar e publicar uma edição

1. A área de dados preserva as extrações e o manifesto da carga em diretório restrito. Identifica fonte, competência e data de extração.
2. Rodar `scripts/gerar_base.py` fora da árvore versionada. Conferir totais, cobertura, duplicidades, divergências e comparabilidade dos indicadores com as áreas responsáveis.
3. Validar o artefato com `scripts/publicar_base.js --verificar`, conforme o [README](../README.md). Registrar a versão retornada pelo publicador.
4. Publicar no armazenamento privado do ambiente e conferir a versão ativa, os metadados exibidos e uma amostra dos indicadores. A publicação grava e valida a edição antes de alterar o ponteiro. Ajustes ligados a uma edição anterior exigem revisão.

O cálculo de distâncias é uma tarefa separada de preparação. Quando precisar atualizar esse material, use `scripts/calcular_distancias.py`. A consulta ao OpenRouteService acontece nessa etapa, com a chave fornecida ao processo. As páginas usam os arquivos de rota já preparados.

## Voltar a uma edição anterior

Incluir a pasta de dados do serviço na rotina de backup do servidor. Preservar em armazenamento restrito os arquivos das edições aprovadas. Se a validação posterior à publicação falhar, republicar o arquivo aprovado anterior e conferir a versão, a competência e os ajustes em uso. A reversão do código depende do procedimento do ambiente de execução e deve ser testada separadamente. Antes de abrir o acesso aos usuários, registrar o responsável, o canal de suporte e o procedimento de escalonamento.
