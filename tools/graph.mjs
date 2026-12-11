import { readFileSync } from "node:fs";
const g = JSON.parse(readFileSync("/tmp/claude-0/s/752003554248/scratchpad/chunkmap-main-graph.json", "utf8"));
const cm = JSON.parse(readFileSync("/tmp/claude-0/s/752003554248/scratchpad/chunkmap-main.json", "utf8"));
// modules in the main entry chunk
const entry = Object.values(cm).find((c) => c.isEntry && Object.keys(c.modules).some((m) => m.includes("src/main.tsx")));
const inMain = new Set(Object.keys(entry.modules));
const sizeOf = {}; for (const c of Object.values(cm)) for (const [m, n] of Object.entries(c.modules)) sizeOf[m] = n;
const chunkOf = {}; for (const [k, c] of Object.entries(cm)) for (const m of Object.keys(c.modules)) chunkOf[m] = k.replace(/^assets\//, "").replace(/-[\w-]{8}\.js$/, "");
const P = "packages/app/src/";
const closure = (m, seen = new Set()) => { if (seen.has(m) || inMain.has(m)) return seen; seen.add(m); for (const d of g[m]?.imports ?? []) closure(d, seen); return seen; };
for (const m of process.argv.slice(2)) {
  const id = P + m; const c = closure(id);
  const kb = [...c].reduce((s, x) => s + (sizeOf[x] ?? 0), 0) / 1024;
  console.log(`${m}: closure ${c.size} modules, ${kb.toFixed(0)} kB rendered (outside main): ${[...c].filter((x) => x !== id).map((x) => x.replace(P, "")).join(" ")}`.slice(0, 600));
}
