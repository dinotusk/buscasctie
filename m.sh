#!/bin/bash
# Mapa próprio do Painel SCTIE: baixa o Brasil (zoom 14, PMTiles) e serve em https://mapa.tusklabs.com.br/brasil.pmtiles
set -e
PASTA=/srv/mapa
DOMINIO=mapa.tusklabs.com.br
mkdir -p "$PASTA" && cd "$PASTA"

echo "1/3 Ferramenta pmtiles"
if [ ! -x pmtiles ]; then
  curl -sSL -o pm.tar.gz https://github.com/protomaps/go-pmtiles/releases/download/v1.28.0/go-pmtiles_1.28.0_Linux_x86_64.tar.gz
  tar xzf pm.tar.gz pmtiles && rm -f pm.tar.gz
fi

echo "2/3 Mapa do Brasil (cerca de 3,1 GB)"
if ./pmtiles show brasil.pmtiles >/dev/null 2>&1; then
  echo "   ja existe, mantido"
else
  # versao de ontem ou anterior (a de hoje pode estar sendo publicada)
  for i in $(seq 1 10); do
    D=$(date -u -d "-$i day" +%Y%m%d)
    if curl -sf -r 0-0 -o /dev/null "https://build.protomaps.com/$D.pmtiles"; then break; fi
  done
  echo "   versao $D"
  # a conexao pode cair no meio; tenta ate 3 vezes
  for t in 1 2 3; do
    if ./pmtiles extract "https://build.protomaps.com/$D.pmtiles" brasil.tmp.pmtiles --bbox=-74.0,-33.8,-34.7,5.3 --maxzoom=14; then break; fi
    if [ "$t" = 3 ]; then echo "   ERRO: o download falhou 3 vezes; rode o comando de novo mais tarde"; exit 1; fi
    echo "   conexao caiu, tentando de novo ($t de 3)"; sleep 10
  done
  mv brasil.tmp.pmtiles brasil.pmtiles
fi
ls -lh brasil.pmtiles

echo "3/3 Caddy ($DOMINIO)"
CF=/etc/caddy/Caddyfile
if grep -q "^$DOMINIO" "$CF"; then
  echo "   bloco ja existe, mantido"
else
  cp "$CF" "$CF.antes-do-mapa"
  cat >> "$CF" <<BLOCO

$DOMINIO {
	header {
		Access-Control-Allow-Origin "*"
		Access-Control-Allow-Methods "GET, HEAD, OPTIONS"
		Access-Control-Allow-Headers "Range, If-Match"
		Access-Control-Expose-Headers "Content-Length, Content-Range, ETag"
	}
	@opcoes method OPTIONS
	handle @opcoes {
		respond 204
	}
	handle /brasil.pmtiles {
		root * $PASTA
		file_server
	}
	handle {
		respond 404
	}
}
BLOCO
  if ! caddy validate --config "$CF" --adapter caddyfile >/dev/null 2>&1; then
    cp "$CF.antes-do-mapa" "$CF"; echo "   ERRO na configuracao do Caddy; arquivo original restaurado"; exit 1
  fi
fi
systemctl reload caddy
echo "PRONTO. Teste: https://$DOMINIO/brasil.pmtiles"
