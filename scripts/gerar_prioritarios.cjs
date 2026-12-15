// Gera data/prioritarios.js: municípios prioritários (Mais Médicos com IVS alto ou muito alto) sem farmácia participante,
// com a farmácia mais próxima por estrada (data/rotas) e a contagem de médicos do programa.
// Uso: node scripts/gerar_prioritarios.cjs <mais_medicos_prioritarios_AAAAMMDD.json da pasta de fontes>
// Refazer sempre que mudar a lista de farmácias (data/base.js) ou o arquivo do Mais Médicos.
const fs = require("fs"), path = require("path");
const R = path.join(__dirname, "..");
const ler = (arq, nome) => { const w = {}; new Function("window", fs.readFileSync(arq, "utf8"))(w); return w[nome]; };
const B = ler(path.join(R, "data/base.js"), "BASE");
const ROTAS = {}; for (const f of fs.readdirSync(path.join(R, "data/rotas"))) Object.assign(ROTAS, ler(path.join(R, "data/rotas", f), "ROTAS"));
const PMM = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const M = Object.fromEntries(B.municipios.map((m) => [m[0], m]));
const comFarm = B.municipios.filter((m) => m[3] > 0);
const km = (a, b) => { const r = Math.PI / 180, x = (b[5] - a[5]) * r, y = (b[6] - a[6]) * r; return 12742 * Math.asin(Math.sqrt(Math.sin(x / 2) ** 2 + Math.cos(a[5] * r) * Math.cos(b[5] * r) * Math.sin(y / 2) ** 2)); };
const REG = {1: "Norte", 2: "Nordeste", 3: "Sudeste", 4: "Sul", 5: "Centro-Oeste"};
const regiao = {}, ivs = {}, sem = [];
for (const [c, iv, md] of PMM.municipios) {
  const m = M[c]; if (!m) throw new Error("município fora da base: " + c);
  const r = REG[c[0]]; const s = !m[3];
  (regiao[r] = regiao[r] || [0, 0])[0]++; (ivs[iv] = ivs[iv] || [0, 0])[0]++;
  if (!s) continue;
  regiao[r][1]++; ivs[iv][1]++;
  // vizinho com farmácia: o mais perto por estrada entre os calculados; sem estrada, o mais perto em linha reta
  const viz = Object.entries((ROTAS[m[2]] || {})[c] || {}).filter(([v]) => M[v] && M[v][3] > 0);
  const est = viz.filter(([, x]) => x).sort((a, b) => a[1][0] - b[1][0])[0];
  const perto = comFarm.reduce((a, x) => (km(m, x) < km(m, a) ? x : a));
  const alvo = est ? M[est[0]] : perto;
  sem.push([c, iv, md, alvo[0], est ? Math.round(est[1][0]) : null, est ? est[1][1] : null, Math.round(km(m, alvo))]);
}
const txt = `/* Gerado por scripts/gerar_prioritarios.cjs. */\nwindow.PRIO = ${JSON.stringify({fonte: PMM.fonte, lista: (B.lista || {}).data, total: PMM.municipios.length, regiao, ivs, sem, dsei: PMM.dsei})};\n`;
fs.writeFileSync(path.join(R, "data/prioritarios.js"), txt);
console.log("prioritários:", PMM.municipios.length, "sem farmácia:", sem.length, "sem estrada:", sem.filter((x) => x[4] == null).length);
