import { readFileSync, readdirSync } from "node:fs";
const g = JSON.parse(readFileSync("/tmp/claude-0/s/752003554248/scratchpad/chunkmap-main-graph.json", "utf8"));
const cm = JSON.parse(readFileSync("/tmp/claude-0/s/752003554248/scratchpad/chunkmap-main.json", "utf8"));
const entry = Object.values(cm).find((c) => c.isEntry && Object.keys(c.modules).some((m) => m.includes("src/main.tsx")));
const inMain = new Set(Object.keys(entry.modules));
const P = "packages/app/src/";
const closure = (m, seen = new Set()) => { if (seen.has(m) || inMain.has(m)) return seen; seen.add(m); for (const d of g[m]?.imports ?? []) closure(d, seen); return seen; };
const match = closure(P + "screens/game-screens.ts");
// every characters file: in main / in match graph / elsewhere
const dirs = ["characters", "characters/effects", "characters/sidekicks"];
for (const d of dirs) {
  const files = readdirSync("/home/user/chessroyale/" + P + d).filter((f) => /\.tsx?$/.test(f));
  const where = { main: [], match: [], other: [] };
  for (const f of files) { const id = P + d + "/" + f; (inMain.has(id) ? where.main : match.has(id) ? where.match : where.other).push(f); }
  console.log(`\n${d}: main ${where.main.length}: ${where.main.join(" ")}\n  match ${where.match.length}\n  other ${where.other.length}: ${where.other.join(" ")}`);
}
// cycles among match modules (SCCs)
const nodes = [...match]; let idx = 0; const index = {}, low = {}, on = new Set(), st = []; const sccs = [];
const strong = (v) => { index[v] = low[v] = idx++; st.push(v); on.add(v);
  for (const w of g[v]?.imports ?? []) { if (!match.has(w)) continue; if (index[w] === undefined) { strong(w); low[v] = Math.min(low[v], low[w]); } else if (on.has(w)) low[v] = Math.min(low[v], index[w]); }
  if (low[v] === index[v]) { const c = []; let w; do { w = st.pop(); on.delete(w); c.push(w); } while (w !== v); if (c.length > 1) sccs.push(c); } };
for (const v of nodes) if (index[v] === undefined) strong(v);
console.log(`\ncycles (SCCs) in the match graph: ${sccs.length}`);
for (const c of sccs) console.log(`  ${c.length}: ${c.map((x) => x.replace(P, "")).join(" ")}`.slice(0, 900));
