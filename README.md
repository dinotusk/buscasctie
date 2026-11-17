# Painel SCTIE

Site de consulta para uso interno da Secretaria de Ciência, Tecnologia e Inovação e do Complexo Econômico-Industrial da Saúde (SCTIE/MS). Busca por estado, indicador, medicamento do CEAF, programa ou município, e cada página traz a **leitura gerencial** (perguntas e respostas calculadas a partir dos dados), mapa do Brasil por UF, fontes e botão para montar relatório (imprimir/PDF ou CSV).

Não usa Superset nem servidor: são arquivos estáticos (`index.html`, `app.js`, `styles.css`) que leem `data/base.js`.

## Dados

- `data/base.js`: base **real** (uso interno). Só pode ficar no Git enquanto o repositório for **privado**.
- `data/base.exemplo.js`: base com **números fictícios**, usada só quando `base.js` não existe. O site mostra o aviso “DADOS FICTÍCIOS DE EXEMPLO”.

### Atualizar a base

1. Coloque os arquivos de fonte numa pasta (fora do repositório): consulta da leitura gerencial, dados da DBMFAR (`boletim_pfpb.json`), CEAF por UF e por medicamento, cadastro de medicamentos, metas DECIT/SIPLAM, cruzamento dos 100 indicadores, `boletim_pfpb.json`, `dados_uf.py`, RAs do DF, o mapa `brasil_uf_svg.json`, a lista de farmácias participantes do gov.br (`participantes_02102026.xlsx`) e a lista de municípios do IBGE (`municipios_ibge.csv` e `estados_ibge.csv`).
2. Rode:

   ```bash
   python3 scripts/gerar_base.py /caminho/da/pasta_fontes data/base.js
   ```

3. Abra `index.html` no navegador. Datas, números e textos da leitura gerencial se atualizam sozinhos.

## Logo

Coloque o logo do SUS em `assets/logo-sus.png`. Sem o arquivo, o site funciona normalmente e mostra só a assinatura “Ministério da Saúde”.

## Cuidados de leitura

- Pessoas distintas por período: não somar meses, anos, grupos ou UFs.
- CEAF por UF: alguns estados têm mais de uma linha para o mesmo ano na origem; o site usa a maior e marca “Divergência na origem” (posições e variações testadas com a soma: não mudam).
- Status: disponibilidade (completo, parcial, sem dados) separada da validação (em conferência; “validado” só com registro da área).
- 2026 é parcial.

## Créditos

Mapa dos estados: [SVG Maps · @svg-maps/brazil](https://github.com/VictorCazanave/svg-maps) (Victor Cazanave), licença CC BY 4.0.
Contorno dos municípios (mapas por estado em `data/mun/`, gerados com `scripts/gerar_mapas_mun.py`): [tbrugz/geodata-br](https://github.com/tbrugz/geodata-br), dados IBGE, licença CC0.
Lista de municípios com código IBGE: [kelvins/municipios-brasileiros](https://github.com/kelvins/municipios-brasileiros), licença MIT.

## Acesso por senha

O site inteiro (páginas e `data/`) exige senha, verificada no servidor da Vercel por `middleware.js`, com tela de login própria.
A senha fica na variável de ambiente `SITE_SENHA` do projeto na Vercel; para trocar, altere a variável e reimplante (as sessões abertas deixam de valer).
A sessão dura 12 horas; “Sair” no rodapé encerra.
