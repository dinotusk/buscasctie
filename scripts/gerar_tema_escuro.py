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
    "#fff": "#0f2a55", "#ffffff": "#0f2a55", "#f8f8f8": "#071d41", "#f0f0f0": "#16386b", "#e6e6e6": "#16386b",
    "#edf5ff": "#143a73", "#d4e5ff": "#1b4687", "#c5d4eb": "#1b4687", "#cfdbe2": "#1b4687", "#adcdff": "#2a5aa6",
    "#fff5c2": "#4a3c00", "#fdeae3": "#4d1d10", "#fde0db": "#4d1d10", "#e3f5e1": "#12401f", "#e3f4ef": "#0e3d36", "#ddf4ee": "#0e3d36",
    "#cccccc": "#2b4a7a", "#ccc": "#2b4a7a", "#071d41": "#04122b",
    # azul de ação: no escuro fica claro, com texto escuro por cima (como o botão primário do tema escuro do DS)
    "#1351b4": "#a8c8ff", "#155bcb": "#c2d8ff", "#2670e8": "#7fb0ff",
}
CLAROS = {"#a8c8ff", "#c2d8ff", "#7fb0ff"}
# cores de texto
TEXTO = {
    "#333": "#e8edf5", "#333333": "#e8edf5", "#555": "#c9d3e3", "#555555": "#c9d3e3", "#636363": "#c9d3e3", "#757575": "#aebbd0",
    "#888": "#aebbd0", "#071d41": "#ffffff", "#0c326f": "#dbe7fb", "#1351b4": "#a8c8ff", "#155bcb": "#a8c8ff", "#2670e8": "#a8c8ff",
    "#b4542c": "#ffb59a", "#168821": "#7fdc93", "#154c21": "#7fdc93", "#8b0a03": "#ff9b8f", "#7a5600": "#ffd166", "#c2850c": "#ffcd07",
    "#e52207": "#ff8a78",
}
# bordas e linhas
BORDA = {
    "#e6e6e6": "#2b4a7a", "#cccccc": "#3a5a8c", "#ccc": "#3a5a8c", "#f0f0f0": "#2b4a7a", "#888": "#7d92b3", "#adcdff": "#4d79bf",
    "#1351b4": "#a8c8ff", "#071d41": "#a8c8ff", "#0c326f": "#a8c8ff", "#333": "#c9d3e3", "#333333": "#c9d3e3", "#555": "#aebbd0", "#555555": "#aebbd0",
    "#fff": "#0f2a55", "#ffffff": "#0f2a55",
}
# SVG (mapas e gráficos)
SVG_FILL = {"#fff": "#0f2a55", "#ffffff": "#0f2a55", "#f0f0f0": "#16386b", "#dbe8fb": "#1d4378", "#e6e6e6": "#16386b",
            "#333": "#e8edf5", "#333333": "#e8edf5", "#555": "#c9d3e3", "#636363": "#c9d3e3", "#071d41": "#ffffff", "#7a5600": "#ffd166"}
SVG_STROKE = {"#fff": "#0f2a55", "#ffffff": "#0f2a55", "#e6e6e6": "#2b4a7a", "#cccccc": "#3a5a8c", "#555": "#aebbd0", "#333": "#c9d3e3",
              "#071d41": "#e8edf5", "#0c326f": "#ffffff"}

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
