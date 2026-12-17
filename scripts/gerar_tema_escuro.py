"""Gera tema-escuro.css a partir de styles.css.

Para cada regra de styles.css que usa uma cor fixa, cria a mesma regra com a cor do
tema escuro, valendo só quando <html data-theme="dark"> e só na tela (o PDF continua claro).
Rodar de novo sempre que styles.css mudar:  python3 scripts/gerar_tema_escuro.py
"""
import re, pathlib

RAIZ = pathlib.Path(__file__).resolve().parent.parent
css = (RAIZ / "styles.css").read_text(encoding="utf8")
css = re.sub(r"/\*.*?\*/", "", css, flags=re.S)

# Cores do tema escuro oficial do DS gov.br (pacote @govbr-ds/tokens, dist/css/theme/dark/tokens.css):
#   fundo principal gray-cool-80 #2d2e2f e secundário gray-cool-90 #1c1d1f; texto gray-1 #fcfcfc e gray-20 #cccccc;
#   bordas gray-70 #4a4a4a e gray-50 #757575; interativo blue-warm-vivid-30 #81aefc com texto preto;
#   ativo #5992ed, selecionado #adcdff, foco orange-vivid-30 #ff8c00, alerta gold #ffcd07 / #fff5c2 com texto preto.
FUNDO = {
    "#fff": "#2d2e2f", "#ffffff": "#2d2e2f", "#f8f8f8": "#1c1d1f", "#f0f0f0": "#1c1d1f", "#e6e6e6": "#1c1d1f",
    "#edf5ff": "#1c1d1f", "#d4e5ff": "#1c1d1f", "#c5d4eb": "#1c1d1f", "#cfdbe2": "#1c1d1f", "#adcdff": "#adcdff",
    "#fff5c2": "#fff5c2", "#fdeae3": "#1c1d1f", "#fde0db": "#1c1d1f", "#e3f5e1": "#1c1d1f", "#e3f4ef": "#1c1d1f", "#ddf4ee": "#1c1d1f",
    "#cccccc": "#4a4a4a", "#ccc": "#4a4a4a", "#071d41": "#1c1d1f",
    # azul de ação: interativo do tema escuro, com texto preto por cima
    "#1351b4": "#81aefc", "#155bcb": "#5992ed", "#2670e8": "#81aefc",
}
CLAROS = {"#81aefc", "#5992ed", "#adcdff", "#fff5c2"}
TEXTO = {
    "#333": "#fcfcfc", "#333333": "#fcfcfc", "#444444": "#fcfcfc", "#555": "#cccccc", "#555555": "#cccccc", "#636363": "#cccccc", "#757575": "#cccccc",
    "#888": "#cccccc", "#071d41": "#fcfcfc", "#0c326f": "#fcfcfc", "#1351b4": "#81aefc", "#155bcb": "#81aefc", "#2670e8": "#81aefc",
    "#b4542c": "#ffb59a", "#168821": "#70e17b", "#154c21": "#70e17b", "#8b0a03": "#ff9b8f", "#7a5600": "#ffcd07", "#c2850c": "#ffcd07",
    "#e52207": "#ff8a78", "#5b6b78": "#cccccc",
}
BORDA = {
    "#c2850c": "#ff8c00",  # foco: orange-vivid-30 no tema escuro
    "#e6e6e6": "#4a4a4a", "#cccccc": "#4a4a4a", "#ccc": "#4a4a4a", "#cfdbe2": "#4a4a4a", "#d3e5eb": "#4a4a4a", "#f0f0f0": "#4a4a4a",
    "#888": "#757575", "#adcdff": "#adcdff", "#1351b4": "#81aefc", "#155bcb": "#81aefc", "#2670e8": "#81aefc", "#071d41": "#81aefc", "#0c326f": "#81aefc",
    "#333": "#cccccc", "#333333": "#cccccc", "#555": "#cccccc", "#555555": "#cccccc", "#fff": "#2d2e2f", "#ffffff": "#2d2e2f",
}
SVG_FILL = {"#fff": "#2d2e2f", "#ffffff": "#2d2e2f", "#f0f0f0": "#1c1d1f", "#dbe8fb": "#4a4a4a", "#e6e6e6": "#1c1d1f",
            "#333": "#fcfcfc", "#333333": "#fcfcfc", "#555": "#cccccc", "#636363": "#cccccc", "#071d41": "#fcfcfc", "#7a5600": "#ffcd07"}
SVG_STROKE = {"#fff": "#2d2e2f", "#ffffff": "#2d2e2f", "#e6e6e6": "#4a4a4a", "#cccccc": "#4a4a4a", "#555": "#cccccc", "#333": "#cccccc",
              "#071d41": "#fcfcfc", "#0c326f": "#fcfcfc"}

def tabela(prop):
    p = prop.strip().lower()
    if p in ("color",): return TEXTO
    if p.startswith("background"): return FUNDO
    if p.startswith("border") or p.startswith("outline") or p in ("box-shadow", "text-decoration-color", "column-rule"): return BORDA
    if p == "fill": return SVG_FILL
    if p == "stroke": return SVG_STROKE
    return None

COR = re.compile(r"#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b")

def lum(h):
    h = h.lstrip("#"); h = "".join(c * 2 for c in h) if len(h) == 3 else h
    r, g, b = (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b

def reserva(t, cor):
    """Cor que não está nas tabelas: decide pelo brilho (quase branco vira superfície escura, cinza escuro vira texto claro)."""
    L = lum(cor)
    if t is FUNDO and L > 0.88: return "#2d2e2f"
    if t is BORDA and L > 0.75: return "#4a4a4a"
    if t is TEXTO and L < 0.35: return "#cccccc"
    return cor

def troca(prop, valor):
    t = tabela(prop)
    if t is None or "gradient" in valor: return None
    novo = COR.sub(lambda m: t.get(m.group(0).lower(), reserva(t, m.group(0).lower())), valor)
    return novo if novo != valor else None

def topo(sel):
    # separa só nas vírgulas de fora dos parênteses (ex.: :is(a,b) fica inteiro)
    partes, nivel, atual = [], 0, ""
    for ch in sel:
        if ch == "(": nivel += 1
        elif ch == ")": nivel -= 1
        if ch == "," and nivel == 0: partes.append(atual); atual = ""
        else: atual += ch
    partes.append(atual)
    return partes

def prefixa(sel):
    out = []
    for s in topo(sel):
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
        elif tabela(prop) is not None: novas.append(f"{prop.strip()}:{val.strip()}")  # mantém a ordem das regras (ex.: border:0 depois de uma borda)
        if prop.strip().startswith("background") and (any(c in (nv or val).lower() for c in CLAROS) or re.search(r"var\(--gov-azul\)", val)): fundo_claro = True
        if prop.strip() == "color" and val.strip().lower().split("!")[0].strip() in ("#fff", "#ffffff"): texto_branco = True
    if fundo_claro:  # texto escuro sobre o azul claro
        novas = [x for x in novas if not (x.startswith("color:") and x.split(":", 1)[1].split("!")[0].strip().lower() in ("#fff", "#ffffff"))]
        novas = [x for x in novas if not x.startswith("color:")]; novas.append("color:#000000")  # texto preto sobre interativo, ativo, selecionado e alerta (tokens do DS)
    if fundo_claro or any(COR.search(x) for x in novas) or any(x.split(":")[0] in ("border", "background") or x.startswith(("border-", "background-")) for x in novas):
        r = f"{prefixa(sel)}{{{';'.join(novas)}}}"
        saida.append(f"{media}{{{r}}}" if media else r)

extra = (RAIZ / "scripts" / "tema_escuro_extra.css").read_text(encoding="utf8")
(RAIZ / "tema-escuro.css").write_text(
    "/* gerado por scripts/gerar_tema_escuro.py a partir de styles.css; não editar à mão */\n@media screen{\n"
    + "\n".join(saida) + "\n" + extra + "\n}\n", encoding="utf8")
print(len(saida), "regras")
