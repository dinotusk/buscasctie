"""Gera tema-escuro.css a partir de styles.css.

Para cada regra de styles.css que usa uma cor fixa, cria a mesma regra com a cor do
tema escuro, valendo só quando <html data-theme="dark"> e só na tela (o PDF continua claro).
Rodar de novo sempre que styles.css mudar:  python3 scripts/gerar_tema_escuro.py
"""
import re, pathlib

RAIZ = pathlib.Path(__file__).resolve().parent.parent
css = (RAIZ / "styles.css").read_text(encoding="utf8")
css = re.sub(r"/\*.*?\*/", "", css, flags=re.S)

# cores de fundo (superfícies) no escuro: blue-warm-vivid 90/80 do DS gov.br
FUNDO = {
    "#fff": "#0c326f", "#ffffff": "#0c326f", "#f8f8f8": "#071d41", "#f0f0f0": "#071d41", "#e6e6e6": "#071d41",
    "#edf5ff": "#071d41", "#d4e5ff": "#155bcb", "#c5d4eb": "#155bcb", "#cfdbe2": "#155bcb", "#adcdff": "#155bcb",
    "#fff5c2": "#4a3c00", "#fdeae3": "#4d1d10", "#fde0db": "#4d1d10", "#e3f5e1": "#12401f", "#e3f4ef": "#0e3d36", "#ddf4ee": "#0e3d36",
    "#cccccc": "#1351b4", "#ccc": "#1351b4", "#071d41": "#071d41",
    # azul de ação: no escuro fica claro, com texto escuro por cima (como o botão primário do tema escuro do DS)
    "#1351b4": "#c5d4eb", "#155bcb": "#dbe8fb", "#2670e8": "#81aefc",
}
CLAROS = {"#c5d4eb", "#dbe8fb", "#81aefc"}
# cores de texto
TEXTO = {
    "#333": "#ffffff", "#333333": "#ffffff", "#555": "#e6e6e6", "#555555": "#e6e6e6", "#636363": "#e6e6e6", "#757575": "#cccccc",
    "#888": "#cccccc", "#071d41": "#ffffff", "#0c326f": "#dbe8fb", "#1351b4": "#c5d4eb", "#155bcb": "#c5d4eb", "#2670e8": "#c5d4eb",
    "#b4542c": "#ffb59a", "#168821": "#7fdc93", "#154c21": "#7fdc93", "#8b0a03": "#ff9b8f", "#7a5600": "#ffd166", "#c2850c": "#ffcd07",
    "#e52207": "#ff8a78",
}
# bordas e linhas
BORDA = {
    "#e6e6e6": "#1351b4", "#cccccc": "#1351b4", "#ccc": "#1351b4", "#f0f0f0": "#1351b4", "#888": "#5992ed", "#adcdff": "#5992ed",
    "#1351b4": "#c5d4eb", "#071d41": "#c5d4eb", "#0c326f": "#c5d4eb", "#333": "#e6e6e6", "#333333": "#e6e6e6", "#555": "#cccccc", "#555555": "#cccccc",
    "#fff": "#0c326f", "#ffffff": "#0c326f",
}
# SVG (mapas e gráficos)
SVG_FILL = {"#fff": "#0c326f", "#ffffff": "#0c326f", "#f0f0f0": "#071d41", "#dbe8fb": "#155bcb", "#e6e6e6": "#071d41",
            "#333": "#ffffff", "#333333": "#ffffff", "#555": "#e6e6e6", "#636363": "#e6e6e6", "#071d41": "#ffffff", "#7a5600": "#ffd166"}
SVG_STROKE = {"#fff": "#0c326f", "#ffffff": "#0c326f", "#e6e6e6": "#1351b4", "#cccccc": "#1351b4", "#555": "#cccccc", "#333": "#e6e6e6",
              "#071d41": "#ffffff", "#0c326f": "#ffffff"}

def tabela(prop):
    p = prop.strip().lower()
    if p in ("color",): return TEXTO
    if p.startswith("background"): return FUNDO
    if p.startswith("border") or p.startswith("outline") or p in ("box-shadow", "text-decoration-color", "column-rule"): return BORDA
    if p == "fill": return SVG_FILL
    if p == "stroke": return SVG_STROKE
    return None

COR = re.compile(r"#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b")

def troca(prop, valor):
    t = tabela(prop)
    if t is None or "gradient" in valor: return None
    novo = COR.sub(lambda m: t.get(m.group(0).lower(), m.group(0)), valor)
    return novo if novo != valor else None

def prefixa(sel):
    out = []
    for s in sel.split(","):
        s = s.strip()
        if not s: continue
        if s.startswith(":root"): out.append(':root[data-theme="dark"]' + s[5:])
        elif s.startswith("html"): out.append('html[data-theme="dark"]' + s[4:])
        else: out.append(':root[data-theme="dark"] ' + s)
    return ",".join(out)

def regras(bloco):
    """Percorre o CSS e devolve (prefixo_media, seletor, declarações)."""
    i, n, res = 0, len(bloco), []
    while i < n:
        a = bloco.find("{", i)
        if a < 0: break
        cab = bloco[i:a].strip()
        prof, j = 1, a + 1
        while j < n and prof:
            if bloco[j] == "{": prof += 1
            elif bloco[j] == "}": prof -= 1
            j += 1
        corpo = bloco[a + 1:j - 1]
        if cab.startswith("@media"):
            if "print" not in cab:
                for _, s, d in regras(corpo): res.append((cab, s, d))
        elif cab.startswith("@"): pass  # @page, @font-face etc.
        else: res.append(("", cab.split(";")[-1].strip(), corpo))
        i = j
    return res

saida = []
for media, sel, decl in regras(css):
    novas = []; fundo_claro = False; texto_branco = False
    for d in decl.split(";"):
        if ":" not in d: continue
        prop, val = d.split(":", 1)
        nv = troca(prop, val)
        if nv: novas.append(f"{prop.strip()}:{nv.strip()}")
        if prop.strip().startswith("background") and nv and any(c in nv.lower() for c in CLAROS): fundo_claro = True
        if prop.strip() == "color" and val.strip().lower().split("!")[0].strip() in ("#fff", "#ffffff"): texto_branco = True
    if fundo_claro and not any(x.startswith("color:") for x in novas): novas.append("color:#071d41")  # texto escuro sobre o azul claro
    if novas:
        r = f"{prefixa(sel)}{{{';'.join(novas)}}}"
        saida.append(f"{media}{{{r}}}" if media else r)

extra = (RAIZ / "scripts" / "tema_escuro_extra.css").read_text(encoding="utf8")
(RAIZ / "tema-escuro.css").write_text(
    "/* gerado por scripts/gerar_tema_escuro.py a partir de styles.css; não editar à mão */\n@media screen{\n"
    + "\n".join(saida) + "\n" + extra + "\n}\n", encoding="utf8")
print(len(saida), "regras")
