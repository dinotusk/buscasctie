# 03 · Modelo de Dados e Banco de Dados

## 1. Resumo para o parecer de Banco de Dados

| Pergunta | Resposta |
|---|---|
| O sistema precisa de banco de dados próprio? | **Não.** Usa armazenamento de arquivos (bucket S3 do DATASUS) |
| Acessa bancos do Ministério diretamente? | **Não em tempo real.** Usa extrações feitas pela área técnica da SCTIE com o acesso que ela já possui |
| Grava dados digitados pelo usuário? | **Não.** O Painel é somente leitura |
| Guarda dados pessoais? | **Não.** Somente números agregados por Brasil, UF, município, ano ou medicamento |
| Volume | Cerca de 6 MB de dados publicados; extrações e histórico abaixo de 1 GB |
| Frequência de atualização | Mensal ou conforme nova extração |

## 2. Bancos de origem (Oracle do Ministério)

| Schema | Dados usados no Painel |
|---|---|
| **DBDMPOPFARMA** | Programa Farmácia Popular: pessoas atendidas (anual e mensal), mulheres atendidas, beneficiários do Bolsa Família, patologias, dignidade menstrual (absorventes), cadastro de farmácias e municípios atendidos |
| **DBDMBNAFAR** | Componente Especializado (CEAF): usuários por UF, por medicamento e por PCDT |
| **DBDMGERAL** | Tabelas de apoio (municípios, UF) |
| Base do DATASUS (Qualifar-SUS) | Municípios habilitados no Qualifar-SUS |

Outras fontes, fora do Oracle:

| Fonte | Uso |
|---|---|
| DataHub/Superset (SQL Lab) | Aquisições centralizadas (ComprasGov) e população IBGE |
| SIPLAM | Metas e realizado do DECIT |
| Planilha GAIA (DAF) | Envios do CESAF |
| Arquivos do DGITS e páginas públicas da Conitec | Indicadores do DGITS |
| Lista oficial do gov.br | Farmácias participantes do Farmácia Popular (usada como validação) |
| IBGE, Geoportal DF, geodata-br | Lista de municípios e contornos para os mapas |
| OpenRouteService (cálculo único, já gravado) | Distância por estrada até a farmácia mais próxima |

> **Ponto de atenção:** as consultas SQL usadas nas extrações devem ser anexadas na pasta `sql/` deste repositório (pendência da área demandante).

## 3. Fluxo dos dados

```
Oracle (schemas de origem)
   │ 1. extração pela área técnica da SCTIE (CSV/XLSX)
   ▼
bucket: entrada/AAAAMMDD/          ← extrações brutas, acesso restrito
   │ 2. gerador (scripts/gerar_base.py): confere totais, agrega e calcula indicadores
   ▼
bucket: publicado/                 ← dados agregados lidos pelo Painel
   │ 3. cópia da carga anterior
   ▼
bucket: historico/AAAAMMDD/        ← cada carga publicada, para auditoria
```

O gerador interrompe a carga se um total de conferência não bate (por exemplo, total de municípios ou de farmácias). Assim, uma extração incompleta não é publicada.

## 4. Organização do bucket

| Pasta | Conteúdo | Quem acessa |
|---|---|---|
| `entrada/` | Extrações brutas do Oracle, por data | Somente administrador do Painel |
| `publicado/` | Dados agregados em uso (`base.js`, `mun/`, `rotas/`) | Servidor do Painel (leitura) |
| `historico/` | Cópia de cada carga publicada | Administrador (leitura) |
| `controle/` | Lista de usuários autorizados e registro de acessos | Servidor do Painel |

> As extrações brutas de cadastro podem conter dados de contato de **estabelecimentos** (e-mail e telefone de farmácias), que não são publicados no Painel. Por isso, `entrada/` tem acesso restrito.

## 5. Estrutura dos dados publicados

Arquivo principal `publicado/base.js` (aprox. 1,2 MB). Principais conjuntos:

| Conjunto | Conteúdo | Registros |
|---|---|---|
| `fontes` | Fonte, data de extração, período e tipo de acesso | 18 |
| `indicadores` | Catálogo dos indicadores com ficha técnica e série | 100 |
| `uf` | Indicadores por UF | 27 |
| `regioes` | Totais por região | 5 |
| `municipios` | Indicadores por município (código IBGE) | 5.571 |
| `medicamentos` | CEAF por medicamento (Brasil e UF, por ano) | 322 |
| `pcdts` | CEAF por Protocolo Clínico (PCDT) | 107 |
| `pfpb_mensal` | Farmácia Popular, pessoas atendidas por mês | 46 meses |
| `boletim`, `cad_func`, `pfpb_mulheres`, `pfpb_bf`, `pfpb_hd`, `pdm_mun` | Farmácia Popular: série anual, farmácias, mulheres, Bolsa Família, patologias, dignidade menstrual | agregados |
| `ceaf_brasil` | CEAF, totais nacionais | agregados |
| `cesaf`, `cesaf_det` | CESAF, envios por UF e medicamento | agregados |
| `aquisicoes` | Aquisições centralizadas por ano e item | agregados |
| `decit` | Metas e realizado do DECIT | agregados |
| `dgits`, `conitec` | Indicadores do DGITS/Conitec | agregados |
| `qualifar` | Municípios habilitados no Qualifar-SUS | agregados |
| `mapa_uf`, `df_ras` | Desenho do mapa do Brasil e Regiões Administrativas do DF | geometria |

Arquivos de apoio carregados sob demanda:
- `mun/XX.js`: contorno dos municípios de cada UF (27 arquivos);
- `rotas/XX.js`: distância por estrada (27 arquivos).

## 6. Chaves e padrões

| Dado | Padrão |
|---|---|
| UF | Sigla (`PA`) e código IBGE de 2 dígitos |
| Município | Código IBGE de 7 dígitos |
| Medicamento CEAF | Código do medicamento na origem |
| Indicador | Código `SCTIE-NNN` do catálogo da SCTIE |
| Datas | `DD/MM/AAAA` (exibição); anos inteiros nas séries |

## 7. Regras de leitura (para evitar erro de interpretação)

- Pessoas distintas por período: não se somam meses, anos ou UFs.
- O ano corrente é parcial e aparece indicado como tal.
- Cada número exibe a fonte e a data da extração.
