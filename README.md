# Painel SCTIE

Aplicação de consulta interna da Secretaria de Ciência, Tecnologia e Inovação e do Complexo Econômico-Industrial da Saúde. Permite pesquisar indicadores, UFs, municípios, medicamentos e protocolos clínicos, consultar as fontes e exportar seleções para impressão ou CSV.

## Arquitetura

O navegador recebe HTML, CSS e JavaScript e carrega a edição publicada via `GET /api/base`. A busca roda no dispositivo. Os contornos municipais e as distâncias entre sedes são carregados por UF quando necessários. A aplicação usa funções HTTP da Vercel para autenticação, usuários, ajustes e auditoria. O armazenamento persistente é um Vercel Blob privado.

| Componente | Responsabilidade |
|---|---|
| `app.js`, `assets/busca.js`, `admin.js` | Consultas, gráficos, relatórios e administração |
| `middleware.js`, `api/` | Controle de acesso, sessão e contratos HTTP |
| `scripts/gerar_base.py` | Consolidação das extrações institucionais |
| `scripts/publicar_base.js` | Validação e ativação de uma edição no armazenamento privado |
| `data/mun/`, `data/rotas/` | Camadas geográficas auxiliares |

## Verificar o código

Com Node.js 24 e Python 3.12, a partir da raiz do repositório:

```sh
npm ci --ignore-scripts
npm test
python -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
python -m unittest discover -s tests -p 'test_*.py'
```

Os testes de API usam dados e armazenamento em memória. Para verificar a aplicação no navegador com login, use uma implantação de prévia da Vercel com as variáveis e uma edição carregada conforme as instruções abaixo. Abrir o HTML diretamente ou usar um servidor estático simples deixa as rotas da API indisponíveis.

## Configuração e primeiro acesso

Configure as variáveis no ambiente da implantação. Use credenciais distintas em prévia e produção.

| Variável | Uso |
|---|---|
| `BLOB_READ_WRITE_TOKEN` | Token do armazenamento **privado** do ambiente |
| `SESSAO_SEGREDO` | Segredo aleatório de pelo menos 32 caracteres para assinatura da sessão |
| `ADMIN_INICIAL` | Identificador do primeiro administrador de um cadastro vazio |
| `SITE_SENHA` | Senha temporária de implantação desse administrador |

O primeiro administrador entra com essas credenciais e cadastra a senha pessoal. A sessão dura até 12 horas. Contas com senha temporária precisam concluir a troca para consultar a base. A redefinição da senha invalida as sessões anteriores do usuário. A atualização a partir da versão anterior exige novo login.

## Carga, publicação e reversão

Guarde as extrações e os arquivos consolidados em um diretório restrito fora do repositório. Para reproduzir uma carga, preserve também a matriz de indicadores, o boletim do Farmácia Popular, os arquivos CEAF, metas DECIT/SIPLAM, os cadastros territoriais e as demais entradas usadas pelo gerador. O catálogo de entradas depende do período e da origem. Para o conjunto histórico de outubro de 2026, o gerador traz os valores de referência. Para atualizar a extração do Farmácia Popular, confira os parâmetros de competência, publicação, cadastro e lista de participantes em `manifesto.json` na pasta de fontes. As demais séries têm calendários próprios.

```sh
python scripts/gerar_base.py /diretorio-restrito/fontes /diretorio-restrito/base.js
node scripts/publicar_base.js /diretorio-restrito/base.js --verificar
```

Também é possível validar uma base já consolidada. A opção `--verificar` funciona offline. Para publicar em prévia, disponibilize o token do Blob privado desse ambiente ao processo e execute:

```sh
VERCEL_ENV=preview node scripts/publicar_base.js /diretorio-restrito/base.js --publicar --destino vercel:preview
```

O publicador identifica o conteúdo com SHA-256, grava o objeto, verifica a leitura e atualiza o ponteiro da edição ativa com controle de concorrência. A prévia usa o prefixo `previa/`. Para implantar esta revisão em produção, prepare primeiro a edição no armazenamento correspondente, com `VERCEL_ENV=production`. Uma base ausente ou indisponível gera resposta 503. Para voltar a uma edição anterior, republique o arquivo preservado dessa edição. Considere o cache de até 15 segundos da função de leitura e confira versão, competência e fontes após a publicação.

Os ajustes manuais têm autor, motivo e versão de origem. Na mudança de edição, revise os ajustes pendentes. Isso também se aplica aos registros antigos sem identificador de versão.

## Leitura dos indicadores

- Disponibilidade descreve o conteúdo da carga. A área responsável valida metodologia, competência e condições de divulgação.
- Contagens de pessoas distintas dependem do período e do universo. Somar meses, grupos ou UFs pode contar a mesma pessoa mais de uma vez. O total nacional por protocolo construído a partir das UFs conserva essa limitação.
- No CEAF por UF, o painel identifica divergências quando a origem fornece mais de uma contagem para o mesmo ano. A regra histórica seleciona a maior contagem. Confirme com a área responsável antes de usar o indicador para comparação oficial.
- Compare períodos parciais com o mesmo recorte e consulte a ficha para conhecer a data de extração.

## Distâncias e mapas

O cálculo rodoviário usa a variável `OPENROUTESERVICE_API_KEY` apenas no processo que prepara as distâncias. Calcule as rotas em diretório restrito. Use uma execução por arquivo de saída e inicie um novo arquivo se as coordenadas mudarem. Ao migrar uma carga antiga, revise os pares sem rota com:

```sh
python scripts/calcular_distancias.py --recalcular-sem-rota /diretorio-restrito/base.js /diretorio-restrito/distancias_estrada.json
```

Nas execuções seguintes, omita a opção para continuar do último lote. A distância liga sedes municipais entre os destinos avaliados. A rede de farmácias usa uma lista de participantes com data de referência própria.

Os contornos estaduais são de Victor Cazanave, sob CC BY 4.0. Os contornos municipais são derivados de dados do IBGE distribuídos pelo projeto geodata-br, sob CC0. O cadastro municipal usado pelo gerador é distribuído sob licença MIT. [SVG Maps Brasil](https://github.com/VictorCazanave/svg-maps) · [geodata-br](https://github.com/tbrugz/geodata-br) · [Municípios brasileiros](https://github.com/kelvins/municipios-brasileiros)

## Hospedagem interna

O ponto de entrada `npm start` executa o serviço HTTP em Node.js 24 LTS. Configure `PAINEL_ORIGEM` com a origem HTTPS pública, `SESSAO_SEGREDO` (32 caracteres ou mais) e `PAINEL_AMBIENTE=homologacao` ou `producao`. O armazenamento padrão é a pasta local (`PAINEL_ARMAZENAMENTO=pasta`, com `PAINEL_PASTA`, padrão `/srv/painel-sctie/armazem`), que deve estar no backup e acessível só ao usuário do serviço. Para usar S3, configure `PAINEL_ARMAZENAMENTO=s3`, `S3_ENDPOINT` HTTPS, `S3_REGION` e `S3_BUCKET`; o SDK usa a cadeia padrão de credenciais AWS e precisa ler e gravar somente o prefixo do ambiente, inclusive com operações condicionais.

O serviço escuta em `127.0.0.1:3000` por padrão. `HOST` e `PORT` configuram o endereço interno. O proxy reverso termina HTTPS, encaminha as rotas e substitui os cabeçalhos de IP do cliente. Configure compressão e limites de requisição nesse proxy. Preserve o cookie Secure ao testar login em homologação.

Para carregar o armazenamento interno, com o ambiente e as credenciais configurados:

```sh
node scripts/publicar_base.js /diretorio-restrito/base.js --publicar --destino pasta:homologacao
npm start
```

A instalação no endpoint real, a identidade de serviço, o balanceamento e o ensaio de carga dependem do ambiente acordado com o DATASUS. A documentação técnica e os pontos de homologação estão em [docs/README.md](docs/README.md).
