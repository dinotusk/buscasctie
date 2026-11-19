# 02 · Documento de Arquitetura de Software

## 1. Visão geral

O Painel tem três camadas simples:

```
Usuário da SCTIE (navegador, rede do Ministério)
        │  HTTPS
        ▼
┌──────────────────────────────────────────────┐
│ Servidor do Painel (ambiente DATASUS)        │
│  • Servidor web (Nginx ou Apache)            │
│  • Módulo de autenticação: login, sessão,    │
│    lista de usuários autorizados, registro   │
│  • Entrega as páginas e os dados somente     │
│    para usuários autenticados                │
└──────────────────────────────────────────────┘
        │  leitura (credencial guardada no servidor)
        ▼
┌──────────────────────────────────────────────┐
│ Armazenamento de dados do Painel             │
│  (bucket de objetos S3 do DATASUS, a pedir)  │
│  entrada/ · publicado/ · historico/ · controle/ │
└──────────────────────────────────────────────┘
        ▲
        │  envio das extrações (administrador do Painel)
┌──────────────────────────────────────────────┐
│ Bancos de origem: Oracle do Ministério       │
│  DBDMPOPFARMA · DBDMBNAFAR · DBDMGERAL · …   │
└──────────────────────────────────────────────┘
```

## 2. Componentes

| Componente | Tecnologia | Função |
|---|---|---|
| Interface (front-end) | HTML5, CSS3 e JavaScript puro (ES2020), **sem framework** | Telas, busca, gráficos (SVG próprio), mapas e relatórios. Roda no navegador |
| Padrão visual | Design System gov.br (cores, tipografia Rawline, componentes) | Fonte e logos servidos pelo próprio Painel, sem CDN externo |
| Servidor web | Nginx ou Apache (padrão do DATASUS) | Entrega os arquivos estáticos, HTTPS e cabeçalhos de segurança |
| Autenticação | Módulo do servidor (detalhes no [documento de Segurança](04-seguranca.md)) | Login individual, sessão e lista de autorizados |
| Gerador de dados | Python 3 (`scripts/gerar_base.py`) | Lê as extrações do Oracle (CSV/XLSX) e gera os arquivos de dados agregados do site |
| Armazenamento | Bucket de objetos (S3) fornecido pelo DATASUS | Guarda extrações, dados publicados, histórico de cargas e controle de acesso |

## 3. Decisões de arquitetura

1. **Sem banco transacional próprio.** O Painel só lê números agregados e já calculados. Não há cadastro nem gravação feita pelo usuário. Por isso, um armazenamento de arquivos (bucket) é suficiente e mais simples de manter que um SGBD.
2. **Sem consulta em tempo real ao Oracle.** As extrações são feitas pela área técnica, conferidas e então publicadas. Isso não gera carga nos bancos de produção e garante que todos vejam o mesmo número.
3. **Front-end sem framework e sem bibliotecas de terceiros.** Gráficos e mapas são desenhados em SVG pelo próprio código. Não há licença nem dependência a atualizar.
4. **Sem sessão guardada no servidor.** O login usa cookie assinado com expiração. Funciona com vários servidores atrás do balanceador de carga.
5. **Sem dependências externas em tempo de uso.** Fontes, logos e mapas estão no próprio Painel. Nenhuma chamada a Google, CDN ou API externa.

## 4. Fluxo de uma consulta

1. O usuário abre o endereço do Painel.
2. Sem sessão válida, o servidor mostra a tela de login.
3. Após o login, o servidor entrega a página e os arquivos de dados publicados.
4. O navegador monta busca, gráficos e mapas localmente. As páginas seguintes são navegação interna (rotas `#/uf/PA`, `#/indicador/SCTIE-040` etc.), sem novas idas ao servidor, salvo os mapas municipais, carregados sob demanda.

## 5. Estrutura do código-fonte

```
index.html            página única do Painel
app.js                busca, rotas, páginas, gráficos e mapas
styles.css            estilos (Design System gov.br)
base-fallback.js      carrega dados de exemplo se a base real não existir
assets/               logos, fonte Rawline, tela de login
data/base.js          dados agregados publicados (gerado)
data/mun/XX.js        contorno dos municípios por UF (carregado sob demanda)
data/rotas/XX.js      distância por estrada até a farmácia mais próxima, por UF
scripts/              gerador de dados e scripts de apoio (Python)
docs/                 esta documentação
```

## 6. Qualidade

| Verificação | Resultado |
|---|---|
| Acessibilidade (axe-core, WCAG 2.1 AA) | 0 violações nas páginas testadas |
| Padrão de código (ESLint com as regras do Design System gov.br) | Aplicado |
| Validação de HTML (html-validate) | Aplicada; só ajustes de estilo de doctype pendentes |
| Testes de navegação | 122 páginas abertas sem erro de JavaScript |

## 7. Situação atual e transição

Hoje o Painel funciona como protótipo hospedado fora do DATASUS, com uma senha única. Na hospedagem no DATASUS:
- o servidor passa a ser o do DATASUS;
- a senha única é substituída por login individual;
- os dados passam a ser lidos do bucket.

O front-end não muda.
