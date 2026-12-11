// From an OWNER listing on stdin: how much is in the listed pieces vs the remainder (GC and (program) shared out by weight).
import { readFileSync } from "node:fs";
const txt = readFileSync(0, "utf8");
const rows = [...txt.matchAll(/^\s+([\d.]+) (.+)$/gm)].map((m) => [m[2].replace(/ \(top-level\)$/, ""), Number(m[1])]);
const pieces = process.argv.slice(2);
const isPiece = (f) => pieces.some((p) => (p.endsWith("/") ? f.startsWith(p) : f === p));
let piece = 0, rest = 0, shared = 0; const per = {};
for (const [f, v] of rows) { if (f === "(garbage collector)" || f === "(program)") shared += v; else if (isPiece(f)) { piece += v; per[f] = (per[f] ?? 0) + v; } else rest += v; }
const k = 1 + shared / (piece + rest);
console.log(`pieces ${(piece * k).toFixed(0)} ms, remainder ${(rest * k).toFixed(0)} ms (shared ${shared.toFixed(0)} spread by weight)`);
console.log("largest pieces:", Object.entries(per).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([f, v]) => `${f} ${(v * k).toFixed(0)}`).join(", "));
const restRows = rows.filter(([f]) => !isPiece(f) && f !== "(garbage collector)" && f !== "(program)").sort((a,b)=>b[1]-a[1]).slice(0, 12);
console.log("remainder top:", restRows.map(([f, v]) => `${f} ${v.toFixed(0)}`).join(", "));
