# 05 · Infraestrutura e dimensionamento

## Carga de referência

Medição local dos arquivos da edição gerencial de competência outubro de 2026, extraída em 30/11/2026. A amostra usa a revisão de referência `e8d821f`. MB e KB abaixo são decimais. A coluna gzip soma a compressão de cada arquivo individual com o nível padrão da biblioteca zlib. Ela estima conteúdo transferível e exclui cabeçalhos, TLS, ativos visuais, código da aplicação e efeitos de cache.

| Dados agregados e auxiliares | Quantidade | Bytes brutos | Bytes com gzip |
|---|---:|---:|---:|
| Base consolidada de referência | 1 | 1.212.786 | 330.325 |
| Contornos de municípios e regiões administrativas do DF | 28 | 3.202.981 | 1.130.955 |
| Distâncias por UF | 27 | 1.047.820 | 276.884 |
| **Total** | **56** | **5.463.587** | **1.738.164** |

A estimativa anterior de cerca de 6 MB de dados publicados é coerente com esta edição. O navegador recebe a base consolidada ao abrir o painel. Contornos e rotas são requisitados conforme a navegação. A resposta real da API também reflete a edição ativa e eventuais ajustes. Para reproduzir a medição, use uma cópia autorizada da edição e some os tamanhos em bytes da base e das duas pastas. Para medir transferência efetiva, registre na homologação os bytes de resposta, a codificação HTTP e as respostas 200 e 304.

## Cálculo inicial da capacidade

- **Histórico das edições.** Doze cargas mensais com a mesma dimensão da base atual ocupariam cerca de 14,6 MB para as bases consolidadas. Doze cópias integrais, cada uma com a base e os 55 auxiliares atuais, ocupariam cerca de 65,6 MB. As duas projeções excluem brutos, cópias de segurança, versões adicionais, eventos e crescimento.
- **Custo de leitura.** Cem aberturas a frio, cada uma com uma nova transferência comprimida da base de referência, somariam cerca de 33 MB só da base. Medir em separado a primeira visita, a revalidação por ETag e o carregamento de mapas. O número de aberturas acumuladas não determina a simultaneidade.
- **Gravação e auditoria.** O serviço atualiza objetos compartilhados de contas e ajustes e registra eventos por dia. Medir a taxa de acesso, o tamanho desses objetos e os conflitos de gravação. Cadastros e eventos podem crescer independentemente da quantidade de indicadores.
- **Reserva de armazenamento.** Levantar o tamanho real de cada extração, as cargas por mês, o tempo de guarda, o número de cópias e o crescimento de mapas e registros. A proposta histórica de menos de 1 GB para entradas e histórico carece dessas medições. Somar também as cópias de restauração e o espaço temporário do gerador.

Esta medição sustenta a manutenção da busca no navegador com carregamento geográfico por demanda. Reavaliar a divisão da base se a primeira consulta apresentar atraso nos dispositivos usados pela SCTIE. O volume de dados agregados permite ensaiar armazenamento de objetos sem contratar um SGBD dedicado apenas para servir o catálogo.

## Recursos e homologação

Capacidade inicial proposta: **2 vCPU, 2 GB de memória e 10 GB de disco**, com Node.js 24 LTS e Apache HTTP Server 2.4. Em medição local, o serviço ocupou 53 MB de memória em repouso e até 272 MB com 50 acessos simultâneos; com Apache e sistema operacional, o pico fica perto de 1 GB. No disco, aplicação e bibliotecas ocupam cerca de 100 MB, e cada edição publicada, cerca de 6 MB. A compressão no Apache (`mod_deflate`) reduz a transferência da base em cerca de 70%. O login usa derivação de senha (PBKDF2) de propósito custosa; por isso, 2 vCPU fixos em vez de 1.

A implantação institucional requer um runtime Node.js, entrada HTTPS com proxy reverso, uma pasta local de dados incluída no backup (ou armazenamento de objetos privado com operações condicionais) e ambiente para executar as cargas Python. O serviço demanda conectividade privada com o armazenamento e acesso do navegador às rotas da aplicação. A SCTIE prepara as extrações separadamente. A autenticação local, os registros e a política de uso de credenciais devem ser pactuados com o DATASUS.

Para confirmar ou ajustar a capacidade inicial e definir banda, réplicas e disponibilidade, levantar o número de usuários ativos, os picos de acessos simultâneos e o tempo de resposta esperado. Registrar também a retenção, a frequência de atualização e os objetivos de recuperação. O ensaio deve contemplar:

1. Login e sessão de consulta, abertura inicial e navegação até mapa e relatório, com cache frio e quente, em desktop e conexão móvel representativa.
2. Carga concorrente com a mistura observada de consultas, leituras geográficas e logins. Medir latência mediana e p95, erros, CPU, memória de pico e consumo de rede. Identificar em que ponto o objetivo acordado deixa de ser atendido.
3. Edições concorrentes, publicação e reversão. Medir conflitos de escrita e verificar a edição lida após cada transição.
4. Indisponibilidade e recuperação do armazenamento. Verificar bloqueio de acesso a dados restritos, mensagem apresentada e restauração de uma cópia dentro dos objetivos acordados.

O dimensionamento definitivo depende desses resultados e da redundância solicitada. Os documentos da proposta de hospedagem não fornecem metas de simultaneidade, recuperação ou disponibilidade. As decisões em aberto estão nos [pontos a confirmar com o DATASUS](10-pontos-a-confirmar.md).

## Ensaio local da interface

Em Chromium local, usando a mesma base de referência e respostas HTTP controladas sem latência de rede, foram realizadas sete aberturas da página e 448 entradas de busca por revisão. A mediana até a primeira renderização passou de 507 ms na referência para 424 ms na revisão. O p95 da resposta ao evento de digitação passou de 3,3 ms para 2,7 ms. O cache de formatadores numéricos e a ordenação limitada das sugestões contribuíram para a melhoria.

Essas medições cobrem a interface na máquina de teste. O tempo de login, as leituras do armazenamento, a rede institucional, o hardware móvel e a concorrência exigem ensaio no ambiente de homologação. O conjunto inicial de recursos ficou em aproximadamente 0,92 MB com compressão estimada por arquivo, incluindo imagens e fontes.
