# 03 · Modelo de dados e persistência

## Conjuntos tratados

Os indicadores publicados contêm valores agregados. A aplicação também mantém registros operacionais identificáveis. O parecer de banco de dados e segurança precisa considerar os dois conjuntos.

| Conjunto | Conteúdo e acesso |
|---|---|
| Entradas da carga | Extrações CSV/XLSX e tabelas de referência mantidas pela área técnica. Cadastros brutos podem incluir contatos de estabelecimentos. Conservar em diretório ou bucket restrito fora do repositório |
| Edição gerencial | Agregados de programas, séries, totais territoriais e fichas. O usuário autorizado consulta a representação montada pela API |
| Contas e sessões | Identificador, nome, área, perfil, hash da senha e controle de sessões. A administração gere a conta e o servidor valida o acesso |
| Ajustes | Campo, valor original e ajustado, edição, motivo, autor e data. O serviço aplica correções que correspondem à edição e ao valor de origem |
| Auditoria | Usuário, ação, instante e, conforme o evento, IP, alvo e detalhe. O perfil administrador consulta os registros |

O painel usa armazenamento de objetos. A navegação e a busca trabalham sobre uma edição consolidada. A eventual adoção de um banco transacional para contas, ajustes ou eventos depende do volume de escritas concorrentes, da retenção e das necessidades de consulta e auditoria. O tamanho da base gerencial, por si só, é insuficiente para justificar essa mudança.

## Origens e periodicidade

| Fonte | Uso documentado |
|---|---|
| DBDMPOPFARMA | Atendimento no Farmácia Popular, grupos de beneficiários, cadastro de farmácias e cobertura territorial |
| DBDMBNAFAR | Usuários do CEAF por UF, medicamento e PCDT |
| DBDMGERAL e bases do DATASUS | Referências territoriais e habilitações do Qualifar-SUS |
| DataHub/Superset | Informações de aquisições e extração da população municipal |
| SIPLAM, GAIA, DGITS e Conitec | Metas DECIT, envios CESAF e indicadores de avaliação de tecnologias |
| Lista gov.br, IBGE, Geoportal DF e geodata-br | Participação no Farmácia Popular, cadastro territorial e contornos |
| OpenRouteService | Distâncias e tempos entre sedes municipais calculados no preparo da carga |

A SCTIE recebe extrações com calendários próprios. A periodicidade mensal proposta deve ser confirmada por fonte. O repositório contém a [consulta de população municipal](../scripts/consulta_populacao_municipios.sql). Para reproduzir integralmente uma edição, a área demandante precisa identificar, versionar em local apropriado e disponibilizar às pessoas autorizadas as demais consultas, entradas, parâmetros e datas de corte.

## Organização lógica

| Objeto | Finalidade |
|---|---|
| `dados/versoes/<versao>.json` | Edição consolidada. Novas publicações usam o SHA-256 do conteúdo serializado como identificador |
| `dados/estado.json` | Edição ativa e histórico de publicações |
| `dados/ajustes.json` | Histórico de intervenções manuais, incluindo registros substituídos e desfeitos |
| `controle/usuarios.json` | Cadastro, perfis, credenciais derivadas e controle de sessões |
| `registro/AAAA-MM-DD.json` | Eventos do dia |
| `data/mun/`, `data/rotas/` | Arquivos geográficos da aplicação, acessados conforme a consulta |

Os nomes acima correspondem ao contrato do código. O desenho inicial do DATASUS prevê áreas de entrada, publicação, histórico e controle. O armazenamento de brutos, cópias de segurança e suas regras de retenção devem ser definidos pelo operador. Os consumidores da aplicação usam a API e as rotas geográficas autorizadas. O bucket permanece privado. O [plano de implantação](07-plano-de-implantacao.md) descreve publicação e reversão.

## Referência de volume e chaves

A carga de referência da competência de outubro de 2026 abrange 100 indicadores, 18 fontes, 27 UFs, 5.571 municípios, 323 medicamentos e 107 protocolos clínicos. Inclui ainda 46 competências da série mensal do Farmácia Popular. Os blocos de outros programas podem ter períodos diferentes. As quantidades devem ser recalculadas a cada publicação. A [memória de dimensionamento](05-infraestrutura.md) discrimina o volume dos arquivos.

| Entidade | Identificação |
|---|---|
| Indicador | Código de catálogo `SCTIE-NNN` |
| Município | Código IBGE de sete dígitos |
| UF | Sigla da UF |
| Medicamento CEAF | Código do medicamento na origem |
| Série | Fonte, período, unidade, granularidade e identificação do indicador |
| Edição | Identificador da publicação e data da ativação |

Pessoas distintas por período exigem uma regra de deduplicação compatível com a abrangência publicada. O agregado nacional por PCDT obtido por soma das UFs pode repetir pessoas atendidas em mais de uma UF. A ficha e a exportação devem informar o método. Os recortes do ano corrente podem ser parciais. A ausência de registro deve conservar o significado atribuído pela fonte.
