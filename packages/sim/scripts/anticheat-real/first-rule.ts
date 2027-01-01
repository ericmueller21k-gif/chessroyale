import { BANDS, mix, later, pct, q, read } from "./first-read.ts";
import type { M, P } from "./first-games.ts";
import { barAt } from "./adding-read.ts";
const E = [[0.55, 0.25, 0.11, 0.04, 0.01], [0.65, 0.21, 0.07, 0.03, 0.01], [0.73, 0.17, 0.05, 0.02, 0.01], [0.85, 0.09, 0.04, 0.01, 0.005]];
const gapBin = (g: number) => (g < 1 ? 0 : g < 3 ? 1 : g < 8 ? 2 : 3);
const ps = read();
type V = (m: M) => number;
const mvr = (m: M, fl: number) => E[gapBin(m[8])]![Math.min(4, m[7] - 1)]! / Math.max(fl, m[10]);
const VALUES: Record<string, V> = {
  "class": (m) => Math.log(0.05 + 0.95 * m[1]),
  "half class, half move": (m) => Math.log(0.05 + 0.95 * (0.5 * m[1] + 0.5 * mvr(m, 0.05))),
  "move, floor .05": (m) => Math.log(0.05 + 0.95 * mvr(m, 0.05)),
};
const GUARD = Number(process.env.GUARD ?? 4), AFTER = 4;
const inR = ps.filter((p) => p.rating < 2380);
const H = inR; const A = H.filter((p) => !p.split), B = H.filter((p) => p.split);
const past = ps.filter((p) => p.rating >= 2380);
const rate = (mx: number[], bar: number) => { const s = [...mx].sort((a, b) => a - b); const q9 = s[Math.floor(0.9 * s.length) - 1]!; const o = s.filter((x) => x > q9).map((x) => x - q9); const m = o.reduce((a, b) => a + b, 0) / o.length; return (1000 * o.length / s.length) * Math.exp(-(bar - q9) / m); };
{ const one = (x: P[]) => x.map((p) => Math.max(...p.kinds.own!.games.map((g) => (g.ms.length >= 12 ? mix(g.ms) : 0)))); const two = (x: P[]) => x.map((p) => Math.max(0, ...p.kinds.own!.games.slice(1).map((g, i) => mix([...p.kinds.own!.games[i]!.ms, ...g.ms])))); console.log("today, honest people over a bar, by a fitted tail, per 1,000 over their games: one game at 8:", rate(one(inR), 8).toFixed(2), " two at 11:", rate(two(inR), 11).toFixed(3), "; games a person", (inR.reduce((t, p) => t + p.kinds.own!.games.length, 0) / inR.length).toFixed(1)); }
{ const us = B.filter((p) => p.alt); console.log("live rules, prepared, ever at review in 5-game spells, of", us.length, Object.keys(us[0]!.kinds).filter((k) => k.startsWith("honest")).map((k) => `${k} ${us.filter((p) => p.kinds[k]!.live.some(([, l]) => l.includes("review"))).length}`).join(", ")); }
for (const [name, v] of Object.entries(VALUES)) for (const withMore of [false, true]) {
  const sums = (p: P, k: string) => p.kinds[k]!.games.map((g) => { const ms = withMore ? [...g.ms, ...g.more].sort((a, b) => a[0] - b[0]) : g.ms; const x = ms.map(v); const t = (y: number[]) => y.reduce((a, b) => a + b, 0); return { s: t(x), l: t(x.slice(AFTER)), n: x.length }; });
  const pairs = (p: P, k: string) => { const s = sums(p, k); return s.slice(1).map((g, i) => ({ s: g.s + s[i]!.s, l: g.l + s[i]!.l })); };
  const mx = (x: P[], f: (p: P) => { s: number; l: number }[], k = "own") => x.map((p) => Math.max(0, ...f(p).filter((y) => y.l >= GUARD).map((y) => y.s)));
  const S1 = (p: P) => sums(p, "own"), S2 = (p: P) => pairs(p, "own");
  const noG = (x: P[], f: (p: P) => { s: number }[]) => x.map((p) => Math.max(0, ...f(p).map((y) => y.s)));
  for (const r of [0.0005, 0.0002]) {
    const b1 = barAt(noG(A, S1), r)!, b2 = barAt(noG(A, S2), r)!;
    const act = (p: P, k: string) => { const s = sums(p, k); return s.map((g, i) => (g.s >= b1 && g.l >= GUARD) || (i > 0 && g.s + s[i - 1]!.s >= b2 && g.l + s[i - 1]!.l >= GUARD)); };
    const ever = (x: P[], k: string) => x.filter((p) => p.kinds[k] && act(p, k).some(Boolean)).length;
    const user = (x: P[], k: string, n: number) => { let c = 0, t = 0; for (const p of x) { const g = sums(p, k); const from = p.set === "N" ? [0] : g.map((_, i) => i); for (const i of from) { if (i + n > g.length) continue; t++; for (let j = i; j < i + n; j++) if ((g[j]!.s >= b1 && g[j]!.l >= GUARD) || (j > i && g[j]!.s + g[j - 1]!.s >= b2 && g[j]!.l + g[j - 1]!.l >= GUARD)) { c++; break; } } } return pct(c, t); };
    const us = B.filter((p) => p.alt);
    console.log(`${name}${withMore ? " + only moves, recaptures" : ""} | ${r * 1000} per 1,000: bars ${b1.toFixed(1)}, ${b2.toFixed(1)} | honest ever: A ${ever(A, "own")}/${A.length}, B ${ever(B, "own")}/${B.length} | every move by game 1 / 2 / 3 / 4: ${[1, 2, 3, 4].map((n) => user(us, "every move", n)).join(" / ")} | by 2, bands ${BANDS.slice(0, 5).map(([, a, b]) => user(us.filter((p) => p.rating >= a && p.rating < b), "every move", 2)).join(" / ")} | new accounts by 1 / 2 / 3: ${[1, 2, 3].map((n) => user(ps.filter((p) => p.set === "N"), "every move", n)).join(" / ")} | prepared ever, of ${us.length}: ${Object.keys(us[0]!.kinds).filter((k) => k.startsWith("honest")).map((k) => ever(us, k)).join(", ")} | past the range honest ${ever(past, "own")}/${past.length}`);
  }
}
