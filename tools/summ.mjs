import { readFileSync } from "node:fs";
const m = JSON.parse(readFileSync(process.argv[2], "utf8"));
const find = (p) => Object.keys(m).find((k) => k.includes(p));
const want = process.argv.slice(3);
for (const w of want) {
  const k = find(w); const c = m[k];
  console.log(`\n== ${k} size=${c.size} entry=${c.isEntry} dyn=${c.isDynamicEntry}`);
  console.log("imports:", c.imports.join(" "));
  const mods = Object.entries(c.modules).sort((a, b) => b[1] - a[1]);
  // group by directory
  const byDir = {};
  for (const [id, n] of mods) { const d = id.replace(/\/[^/]+$/, ""); byDir[d] = (byDir[d] ?? 0) + n; }
  console.log("by dir:", Object.entries(byDir).sort((a,b)=>b[1]-a[1]).slice(0,12).map(([d,n])=>`${d}:${(n/1024).toFixed(0)}k`).join("  "));
  for (const [id, n] of mods.slice(0, Number(process.env.TOP ?? 25))) console.log(String(n).padStart(8), id);
}
