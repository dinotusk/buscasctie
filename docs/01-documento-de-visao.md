# 01 · Documento de Visão

## 1. Objetivo

O Painel SCTIE reúne, num só lugar e em linguagem gerencial, os principais números dos programas e departamentos da SCTIE. Ele responde perguntas como:

- "Quantas pessoas o Farmácia Popular atendeu no Pará?"
- "Quais municípios não têm farmácia credenciada?"
- "Qual medicamento do CEAF tem mais usuários?"

Cada resposta traz **fonte, período e data de extração**.

## 2. Problema que resolve

Os dados da SCTIE estão espalhados em bases do Oracle, consultas do DataHub/Superset, planilhas e páginas públicas. Para responder uma pergunta da gestão, o servidor precisa saber onde está cada dado e montar a resposta à mão. O Painel organiza esses números já conferidos, com a fonte de cada um, e permite montar relatórios prontos.

## 3. Público

**Uso interno da SCTIE:** gestores, coordenações e equipes técnicas dos departamentos DAF, DECIT, DECIS e DGITS. O acesso é restrito a usuários autorizados.

## 4. Funcionalidades

| Funcionalidade | Descrição |
|---|---|
| Busca | Caixa de busca por estado, município, indicador, medicamento do CEAF, PCDT ou programa |
| Visão estratégica | Resumo dos principais indicadores da SCTIE |
| Páginas por departamento | DAF (Farmácia Popular, CEAF, CESAF, Aquisições), DECIT, DECIS e DGITS |
| Leitura gerencial | Perguntas e respostas calculadas a partir dos dados de cada página |
| Páginas por UF e por município | Indicadores, mapa e ranking de cada local |
| Mapas | Mapa do Brasil por UF e mapas por município, com tabela equivalente para acessibilidade |
| Catálogo de indicadores | Os 100 indicadores, com ficha técnica, fonte dos dados e tipo de acesso (público ou interno) |
| Fontes | Lista das fontes, com data de extração e período coberto |
| Relatório | Monta relatório por UF ou tema para imprimir/PDF ou baixar em CSV |

## 5. Relação com sistemas existentes

O Painel **não substitui** o DataHub/Superset nem os sistemas de origem. Parte dos dados vem de consultas feitas no Superset.

A diferença está na forma de uso:
- **O Superset** é a ferramenta de exploração e consulta de dados.
- **O Painel** é a camada de **leitura gerencial da SCTIE**: perguntas e respostas prontas, fonte de cada número, relatórios e navegação por departamento.

## 6. Restrições

- Somente números agregados: nenhum CPF, nome, endereço ou dado de paciente.
- Padrão visual do Design System gov.br e acessibilidade eMAG/WCAG 2.1 AA.
- Sem dependência de serviços externos ao governo durante o uso.

## 7. Responsáveis

| Papel | Nome |
|---|---|
| Área demandante | SCTIE/MS |
| Responsável pelo sistema | *(preencher)* |
| Contato | *(preencher)* |
