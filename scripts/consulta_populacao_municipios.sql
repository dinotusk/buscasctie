-- Painel SCTIE · população por município (IBGE 2026). Sem dados pessoais.
-- Rodar no SQL Lab, banco DataHub. Depois: botão "Download to CSV" e enviar o arquivo.
SELECT codigo_ibge, municipio, sigla_uf, populacao
FROM submissoes_superset.sctie_pfpb_territorio_ibge_2026
WHERE nivel = 'Município'
ORDER BY sigla_uf, municipio;
