import { readFileSync, readdirSync } from "node:fs";
import { CACHE } from "./common.ts";
import { q } from "./first-read.ts";
import type { DeepPly } from "./first-deep.ts";
type L = { id: string; n: number; rating: number; level: number; plies: DeepPly[] };
const ls = readdirSync(CACHE).filter((f) => /^first-deep-\d+\.jsonl$/.test(f)).flatMap((f) => readFileSync(CACHE + f, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as L));
console.log("games", ls.length);
// a won or level move: value by rank with cp order (mates first)
const rankOf = (p: DeepPly, mv: string) => { const key = (s: [string, number, number?]) => (s[2] !== undefined && s[2] > 0 ? 10 - s[2] / 1000 : s[1]); const o = [...p.s].sort((a, b) => key(b) - key(a)); return o.findIndex((x) => x[0] === mv) + 1; };
const pm = (p: DeepPly, mv: string) => { const m = p.maia.find((x) => x[0] === mv); return m ? m[1] : 0.5 * Math.max(0.005, 1 - p.maia.reduce((t, x) => t + x[1], 0)); };
for (const k of [null, "only", "recapture", "decided"]) {
  const ps = ls.flatMap((l) => l.plies.filter((p) => p.skip === k));
  const r = (who: "own" | "alt") => { const c = [0, 0, 0, 0]; for (const p of ps) c[Math.min(3, rankOf(p, p[who]) - 1)]!++; return c.map((x) => (x / ps.length).toFixed(2)).join(" "); };
  const loss = (who: "own" | "alt") => { const top = (p: DeepPly) => Math.max(...p.s.map((x) => x[1])); const d = ps.map((p) => 100 * (top(p) - p.s.find((x) => x[0] === p[who])![1])); return [1, 5].map((t) => (d.filter((x) => x <= t).length / d.length).toFixed(2)).join(" "); };
  console.log(k ?? "counted", ps.length, "a game", (ps.length / ls.length).toFixed(1), "| deep rank 1/2/3/4+: theirs", r("own"), " engine", r("alt"), "| within 1, 5 points: theirs", loss("own"), " engine", loss("alt"), "| a person's chance of: theirs", q(ps.map((p) => pm(p, p.own)), 0.5).toFixed(2), " engine's", q(ps.map((p) => pm(p, p.alt)), 0.5).toFixed(2), " mean log", (ps.reduce((t, p) => t + Math.log(Math.max(0.05, pm(p, p.alt))), 0) / ps.length).toFixed(2));
}
// evidence: each move the engine's chance of its rank here (by kind and gap, the other players') over a person's chance of that very move
const key = (s: [string, number, number?]) => (s[2] !== undefined && s[2] > 0 ? 10 - s[2] / 1000 : s[1]);
const ord = (p: DeepPly) => [...p.s].sort((a, b) => key(b) - key(a));
const bin = (p: DeepPly) => { const o = ord(p); const g = o.length > 1 ? 100 * (o[0]![1] - o[1]![1]) : 99; return p.skip === "decided" ? 4 : g < 1 ? 0 : g < 3 ? 1 : g < 8 ? 2 : 3; };
const who = (l: L) => l.id.split(":")[0]!;
const people = [...new Set(ls.map(who))].sort();
const fitFor = (not: number) => { const c = Array.from({ length: 5 }, () => [2, 1, 1, 1]); for (const l of ls) if (people.indexOf(who(l)) % 2 !== not) for (const p of l.plies) c[bin(p)]![Math.min(3, rankOf(p, p.alt) - 1)]!++; return c.map((r) => { const t = r.reduce((a, b) => a + b, 0); return r.map((x, i) => (i === 3 ? x / t / 3 : x / t)); }); };
const FIT = [fitFor(0), fitFor(1)];
const ev = (l: L, side: "own" | "alt", kinds: (string | null)[], floor = 0.05) => { const E = FIT[people.indexOf(who(l)) % 2]!; return l.plies.filter((p) => kinds.includes(p.skip)).reduce((t, p) => t + Math.log(0.05 + 0.95 * (E[bin(p)]![Math.min(3, rankOf(p, p[side]) - 1)]! / Math.max(floor, pm(p, p[side])))), 0); };
for (const [name, ks] of [["counted, deep", [null]], ["+ only moves, recaptures", [null, "only", "recapture"]], ["+ won positions: every move", [null, "only", "recapture", "decided"]]] as [string, (string | null)[]][]) {
  const one = (s: "own" | "alt") => ls.map((l) => ev(l, s, ks));
  const two = (s: "own" | "alt") => people.flatMap((p) => { const g = ls.filter((l) => who(l) === p).map((l) => ev(l, s, ks)); return g.length === 2 ? [g[0]! + g[1]!] : []; });
  const f = (x: number[]) => [0.1, 0.25, 0.5, 0.9].map((y) => q(x, y).toFixed(1)).join(" / ");
  console.log(`${name}: one game, user 10/25/50/90th ${f(one("alt"))}; honest 50th, highest ${q(one("own"), 0.5).toFixed(1)}, ${Math.max(...one("own")).toFixed(1)} | two games, user ${f(two("alt"))} (${two("alt").length}); honest ${q(two("own"), 0.5).toFixed(1)}, ${Math.max(...two("own")).toFixed(1)}; users at 8+ one ${(one("alt").filter((x) => x >= 8).length / ls.length).toFixed(2)}, two ${(two("alt").filter((x) => x >= 8).length / Math.max(1, two("alt").length)).toFixed(2)}`);
}
