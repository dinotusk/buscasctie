// Atualiza em data/base.js os números que vêm da lista de participantes, a partir de data/farm/*.js.
// Uso: node scripts/atualizar_lista_base.cjs <raiz do repositório> <farmácias da lista achadas no cadastro> <data da lista dd/mm/aaaa>
const fs = require("fs"), path = require("path");
const R = process.argv[2], arq = path.join(R, "data/base.js");
const txt = fs.readFileSync(arq, "utf8");
const i = txt.indexOf("window.BASE = "), j = txt.lastIndexOf("}");
const B = JSON.parse(txt.slice(i + 14, j + 1));
const cont = {};
for (const f of fs.readdirSync(path.join(R, "data/farm"))) {
  const s = fs.readFileSync(path.join(R, "data/farm", f), "utf8"); const d = JSON.parse(s.slice(s.indexOf("=", s.indexOf("FARM.")) + 1).trim().replace(/;$/, ""));
  for (const [ib, L] of Object.entries(d)) cont[ib] = L.length;
}
const antes = [B.municipios.reduce((a, m) => a + m[3], 0), B.municipios.filter((m) => m[3]).length];
for (const m of B.municipios) m[3] = cont[m[0]] || 0;
const sem = Object.keys(cont).filter((k) => !B.municipios.some((m) => m[0] === k)); if (sem.length) throw new Error("municípios fora da base: " + sem);
for (const u of Object.keys(B.uf)) { const l = B.municipios.filter((m) => m[2] === u); B.uf[u].farmacias = l.reduce((a, m) => a + m[3], 0); B.uf[u].mun_com_farmacia = l.filter((m) => m[3]).length; }
const tot = B.municipios.reduce((a, m) => a + m[3], 0), nmun = B.municipios.filter((m) => m[3]).length;
B.lista = {data: process.argv[4], farmacias: tot, municipios: nmun};
B.cad_func.gov_no_cadastro = Number(process.argv[3]);
const L = B.fontes.find((f) => f.id === "lista");
Object.assign(L, {nome: "Lista oficial de farmácias participantes do gov.br", extracao: process.argv[4], atualizado: new Date().toLocaleDateString("pt-BR"), periodo: "Farmácias da lista oficial de " + process.argv[4], acesso: "Pública", data: process.argv[4]});
const out = txt.slice(0, i) + "window.BASE = " + JSON.stringify(B) + txt.slice(j + 1);
fs.writeFileSync(arq, out);
console.log("antes", antes, "depois", [tot, nmun]);
