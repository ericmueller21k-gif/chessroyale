/**
 * Does an odd opening followed by strong play say more than the strong play alone? (read.ts OPEN=1 STORED=1 SEAT=flat MOVES_OUT's file.)
 *
 * Written before any result:
 *   - Odd, three ways: `left5`, the player's own move left the game's opening theory within their first 5 moves; `left2`, within their
 *     first 2; `lost`, their first 5 moves gave away LOST points or more above the middle of their own other games.
 *   - Strength after it: counted moves against a person's chances at the level (refitted on the other half of the people), a player's odd
 *     games against the same player's other games, so a strong player isn't read as a strong opening.
 *   - Engine moves are planted in counted moves on 100, 50, 30 and 20% of them, in the odd games only (people with 3 or more).
 *   - A reading may only use the opening to choose or weigh GAMES: no move is counted twice. `odd games only`: today's sum over the odd
 *     games. `weighed`: each game honest or helped, a helped one odd ODD_HELPED of the time and an honest one as often as people's are;
 *     `unweighed` is the same with the opening left out, so the gap between the two is what the opening adds.
 *   - Which odd, and which reading, is chosen on half 0 (the most found over the file, 50 to 20%), then counted once on half 1. Each joins
 *     the file as the higher of the two, each scaled by half 0's honest people, at 3 honest in 340.
 *   - Added after half 0's first table, before half 1 was read: an honest player who knows a pet offbeat line deeply (the second engine's best
 *     on the first 2, 4, 6 counted moves of every odd game), and `odd, later moves`, the odd games past their first 4 counted moves.
 *     A reading that puts more such people over than the file does, at 2 or 4 moves, can't be chosen. `games, later moves` is the control:
 *     some games helped and some not, past the same 4 moves, the opening never looked at.
 *   - An odd opening alone never counts: with no strength after it, every reading here is 0 or less.
 */
import { readFileSync } from "node:fs";
import { mulberry32 } from "@chessroyale/core";
import { fnv1a } from "../anticheat-real/common.ts";
import { spearman } from "../anticheat-real/stats.ts";
import { peaks, two, type R } from "./adding.ts";
import type { Opening } from "./openings.ts";

const LOST = Number(process.env.LOST ?? 10);
const ODD_HELPED = 0.9;
type Side3 = [o: 0 | 1 | 2, which: number, today: number];
interface Mv { a: number; b: number; c: 0 | 1; own: Side3; eng: Side3 }
interface P { half: 0 | 1; set: string; honest?: true; level: number; opens: (Opening | null)[]; games: Mv[][] }
const people = readFileSync(process.argv[2]!, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as P);
const sig = (x: number) => 1 / (1 + Math.exp(-x));
const mean = (x: number[]) => x.reduce((a, b) => a + b, 0) / Math.max(1, x.length);
const median = (x: number[]) => [...x].sort((a, b) => a - b)[Math.floor(x.length / 2)] ?? 0;
const pc = (x: number, d = 1) => (100 * x).toFixed(d);

const KINDS = ["left5", "left2", "lost"] as const;
type Kind = (typeof KINDS)[number];
/** Each game: odd or not (null: not known, or under 5 moves), by kind. */
const oddOf = (p: P, k: Kind): (boolean | null)[] =>
  p.opens.map((o, i) => {
    if (!o) return null;
    if (k === "left5") return o.left > 0;
    if (k === "left2") return o.left > 0 && o.left <= 2;
    const rest = p.opens.filter((x, j) => j !== i && x?.lost != null).map((x) => x!.lost!);
    return o.lost === null || rest.length < 4 ? null : o.lost >= median(rest) + LOST;
  });
const ODD = new Map(people.map((p) => [p, Object.fromEntries(KINDS.map((k) => [k, oddOf(p, k)])) as Record<Kind, (boolean | null)[]>]));
/** A game's strength over the level: near-best moves and sound moves over what a person's expected to find, averaged. */
const over = (g: Mv[]) => mean(g.map((m) => (m.own[0] === 0 ? 1 : 0) - sig(m.a)));
const fewer = (g: Mv[]) => mean(g.map((m) => (m.own[0] === 2 ? 1 : 0) - (1 - sig(m.b))));
const boot = (rows: { d: number; w: number }[]): [number, number] => {
  const rnd = mulberry32(7);
  const out = Array.from({ length: 2000 }, () => {
    let [t, w] = [0, 0];
    for (let i = 0; i < rows.length; i++) ((r) => ((t += r.d * r.w), (w += r.w)))(rows[Math.floor(rnd() * rows.length)]!);
    return t / w;
  }).sort((a, b) => a - b);
  return [out[50]!, out[1949]!];
};

console.log(`${people.length} honest people, ${people.reduce((t, p) => t + p.games.length, 0)} games (half 0: ${people.filter((p) => p.half === 0).length} people)`);
const lostAll = people.flatMap((p) => p.opens.filter((o) => o?.lost != null).map((o) => o!.lost!)).sort((a, b) => a - b);
console.log(`points the first five moves gave away: middle ${median(lostAll).toFixed(1)}, 75% ${lostAll[Math.floor(lostAll.length * 0.75)]!.toFixed(1)}, 90% ${lostAll[Math.floor(lostAll.length * 0.9)]!.toFixed(1)}`);

console.log("\n1. HONEST PEOPLE\nodd | games | under 1500, 1500-1999, 2000+ | people with any, 3 or more, half their games or more | counted moves a game, odd, others | near-best over expected (points), odd less their own others (95%) | mistakes over expected, the same | spearman, share of odd games and strength");
for (const k of KINDS) {
  const rows = people.map((p) => {
    const o = ODD.get(p)![k];
    const use = p.games.map((g, i) => ({ g, o: o[i] })).filter((x) => x.o !== null && x.g.length >= 5);
    const [A, B] = [use.filter((x) => x.o).map((x) => x.g), use.filter((x) => !x.o).map((x) => x.g)];
    return { p, n: o.filter((x) => x !== null).length, odd: o.filter((x) => x).length, A, B };
  });
  const rate = (f: (p: P) => boolean) => pc(rows.filter((r) => f(r.p)).reduce((t, r) => t + r.odd, 0) / rows.filter((r) => f(r.p)).reduce((t, r) => t + r.n, 0), 0);
  const both = rows.filter((r) => r.A.length && r.B.length);
  const w = (r: (typeof rows)[number]) => 1 / (1 / r.A.length + 1 / r.B.length);
  const line = (f: (g: Mv[]) => number) => {
    const d = both.map((r) => ({ d: mean(r.A.map(f)) - mean(r.B.map(f)), w: w(r) }));
    const [lo, hi] = boot(d);
    return `${pc(d.reduce((t, x) => t + x.d * x.w, 0) / d.reduce((t, x) => t + x.w, 0))} (${pc(lo)} to ${pc(hi)})`;
  };
  const n = rows.filter((r) => r.n >= 5);
  console.log([k, rate(() => true) + "%", `${rate((p) => p.level < 1500)}, ${rate((p) => p.level >= 1500 && p.level < 2000)}, ${rate((p) => p.level >= 2000)}%`,
    `${rows.filter((r) => r.odd).length}, ${rows.filter((r) => r.odd >= 3).length}, ${n.filter((r) => r.odd >= r.n / 2).length} of ${people.length}`,
    `${mean(rows.flatMap((r) => r.A.map((g) => g.length))).toFixed(1)}, ${mean(rows.flatMap((r) => r.B.map((g) => g.length))).toFixed(1)}`,
    `${line(over)} (${both.length} people)`, line(fewer), spearman(n.map((r) => r.odd / r.n), n.map((r) => mean(r.p.games.filter((g) => g.length >= 5).map(over)))).toFixed(2)].join(" | "));
}

// ---------------- Engine moves after an odd opening ----------------
const plant = (p: P, share: number, where: (i: number) => boolean, draw: number): R[][] => {
  const rnd = mulberry32(fnv1a(`${people.indexOf(p)}|${share}|${draw}|opening`));
  return p.games.map((g, i) => g.map((m) => ({ r: (where(i) && rnd() < share ? m.eng : m.own)[2], crit: m.c === 1 })));
};
const honest = (p: P): R[][] => p.games.map((g) => g.map((m) => ({ r: m.own[2], crit: m.c === 1 })));
const SHARES = [1, 0.5, 0.3, 0.2];
console.log("\n2. ENGINE MOVES, ONE GAME (today's evidence over the live one-game bar of 8, %): in odd games, in the same people's others");
for (const k of KINDS)
  console.log(k + ": " + SHARES.map((q) => {
    const c = [[0, 0], [0, 0]];
    for (const p of people.filter((x) => !x.honest)) for (const draw of [0, 1]) plant(p, q, () => true, draw).forEach((g, i) => {
      const o = ODD.get(p)![k][i];
      if (o !== null && o !== undefined && g.length >= 8) (c[o ? 0 : 1]![1]!++, (c[o ? 0 : 1]![0]! += two(g) > 8 ? 1 : 0));
    });
    return `${q * 100}%: ${c.map((x) => `${pc(x[0]! / x[1]!)} of ${x[1]}`).join(" / ")}`;
  }).join("; "));

// ---------------- The readings ----------------
const fileOf = (g: R[][]) => (({ one, run }) => Math.max(0, ...one.map((v) => v / 8), ...run.map((v) => v / 14)))(peaks(g, "run"));
const rateOf = (k: Kind, half: number) => ((v) => v.filter(Boolean).length / v.length)(people.filter((p) => p.half === half).flatMap((p) => ODD.get(p)![k].filter((x) => x !== null)));
function gamesMix(g: R[][], odd: (boolean | null)[], rate: number | null): number {
  let best = 0;
  for (const q of [0.2, 0.35, 0.5, 0.75, 1]) {
    const l = g.map((x, i) => {
      const f = rate === null || odd[i] === null || odd[i] === undefined ? 0 : Math.log(odd[i] ? ODD_HELPED / rate : (1 - ODD_HELPED) / (1 - rate));
      const e = x.reduce((t, m) => t + Math.log(1 - q + q * m.r), 0);
      // (The opening only makes a strong game count more or less: a game with no strength after it stays at 0 or less.)
      return e <= 0 ? e : Math.max(0, e + f);
    });
    for (const s of [0.1, 0.2, 0.35, 0.5, 0.75, 1]) best = Math.max(best, l.reduce((t, x) => t + Math.log(1 - s + s * Math.exp(Math.min(x, 50))), 0));
  }
  return best;
}
const READINGS = ["odd games only", "odd, later moves", "weighed", "unweighed", "games, later moves"] as const;
const SKIP = 4;
const read = (name: (typeof READINGS)[number], g: R[][], odd: (boolean | null)[], rate: number) =>
  name === "odd games only" ? two(g.filter((_, i) => odd[i]).flat()) : name === "odd, later moves" ? two(g.filter((_, i) => odd[i]).flatMap((x) => x.slice(SKIP))) : gamesMix(name === "games, later moves" ? g.map((x) => x.slice(SKIP)) : g, odd, name === "weighed" ? rate : null);
const third = (x: number[], k: number) => ((v) => (v[k - 1]! + v[k]!) / 2)([...x].sort((a, b) => b - a));
type Who = { p: P; g: R[][]; odd: (boolean | null)[] };
const SCENES: { name: string; who: (k: Kind, half: number, q: number) => Who[] }[] = [
  { name: "helped in the odd games only", who: (k, half, q) => people.filter((p) => p.half === half && !p.honest && ODD.get(p)![k].filter((x) => x).length >= 3).flatMap((p) => [0, 1].map((d) => ({ p, g: plant(p, q, (i) => !!ODD.get(p)![k][i], d), odd: ODD.get(p)![k] }))) },
  { name: "odd in every game, helped in every game (openings set by hand)", who: (_k, half, q) => people.filter((p) => p.half === half && !p.honest).flatMap((p) => [0, 1].map((d) => ({ p, g: plant(p, q, () => true, d), odd: p.games.map(() => true) }))) },
  { name: "helped in every third game, whatever its opening", who: (k, half, q) => people.filter((p) => p.half === half && !p.honest).flatMap((p) => [0, 1].map((d) => ({ p, g: plant(p, q, (i) => i % 3 === 1, d), odd: ODD.get(p)![k] }))) },
];
function table(half: number, k: Kind, names: readonly (typeof READINGS)[number][]): Map<string, number> {
  const base = people.filter((p) => p.half === 0);
  const K = (n: number) => Math.max(1, Math.round((3 / 340) * n));
  const rate = rateOf(k, 0);
  const score = (name: string, x: Who, sF: number, sR: number) => Math.max(fileOf(x.g) / sF, name === "file" ? 0 : read(name as "weighed", x.g, x.odd, rate) / sR);
  const H = (h: number): Who[] => people.filter((p) => p.half === h).map((p) => ({ p, g: honest(p), odd: ODD.get(p)![k] }));
  const sF = third(H(0).map((x) => fileOf(x.g)), K(base.length));
  const found = new Map<string, number>();
  const fair = new Map<string, boolean>();
  let filePets: number[] = [];
  const who = H(half);
  for (const name of ["file", ...names]) {
    const sR = name === "file" ? 1 : Math.max(0.5, third(H(0).map((x) => read(name as "weighed", x.g, x.odd, rate)), K(base.length)));
    const v = who.map((x) => score(name, x, sF, sR));
    const bar = third(v, K(who.length));
    const fixed = third(H(0).map((x) => score(name, x, sF, sR)), K(base.length));
    const cells = SCENES.map((s) => SHARES.map((q) => {
      const w = s.who(k, half, q).map((x) => score(name, x, sF, sR));
      if (s === SCENES[0] && q < 1) found.set(name, (found.get(name) ?? 0) + w.filter((x) => x > bar).length / w.length / 3);
      return `${pc(w.filter((x) => x > bar).length / w.length, 0)}`;
    }).join("/"));
    const pets: number[] = [];
    const pet = [2, 4, 6].map((n) => {
      const w = who.filter((x) => !x.p.honest && x.odd.filter((o) => o).length >= 3);
      const over = (only: boolean) => w.filter((x) => {
        const y = { ...x, g: x.p.games.map((g, i) => g.map((m, j) => ({ r: (x.odd[i] && j < n ? m.eng : m.own)[2], crit: m.c === 1 }))) };
        return (only ? read(name as "weighed", y.g, y.odd, rate) / sR : score(name, y, sF, sR)) > bar;
      }).length;
      pets.push(over(false));
      return name === "file" ? `${over(false)}` : `${over(false)} (${over(true)} by itself)`;
    });
    if (name === "file") filePets = pets;
    fair.set(name, pets[0]! <= filePets[0]! && pets[1]! <= filePets[1]!);
    console.log(`  ${name.padEnd(18)} | a pet odd line known 2, 4, 6 moves deep: ${pet.join(", ")} of ${who.filter((x) => !x.p.honest && x.odd.filter((o) => o).length >= 3).length} over | honest over half 0's bar: ${v.filter((x) => x > fixed).length} of ${v.length} | found at ${K(who.length)} of ${who.length}, %: ${cells.join(" | ")}`);
  }
  for (const [n, ok] of fair) if (!ok) found.set(n, -1);
  return found;
}
console.log(`\n3. OVER TODAY'S FILE (100/50/30/20% of moves). Scenes: ${SCENES.map((s) => s.name).join(" | ")}`);
let best = { k: KINDS[0] as Kind, name: READINGS[0] as (typeof READINGS)[number], gain: -1 };
for (const k of KINDS) {
  console.log(`half 0, ${k} (${pc(rateOf(k, 0), 0)}% of honest games; ${SCENES[0]!.who(k, 0, 1).length / 2} people with 3 or more)`);
  const f = table(0, k, READINGS);
  for (const n of ["odd games only", "odd, later moves", "weighed"] as const) if (f.get(n)! - f.get("file")! > best.gain) best = { k, name: n, gain: f.get(n)! - f.get("file")! };
}
console.log(`chosen on half 0: ${best.k}, ${best.name}, ${pc(best.gain)} points over the file on 50 to 20%`);
if (process.env.COUNT) {
  console.log(`half 1, once: ${best.k} (${SCENES[0]!.who(best.k, 1, 1).length / 2} people with 3 or more)`);
  table(1, best.k, [best.name, "games, later moves"]);
}

// (A pattern over games: a player's odd games against their own others, so it needs 3 of each. Past each game's first SKIP counted moves, as the
// reading above, for the same honest reason. Bars from half 0's honest people, 1 in 100 of them over; each half counted by itself, with the
// file read on the same people at the same number over. The gain's range: half 1's people drawn again 1,000 times, both bars set again each time.)
console.log("\n4. OVER MANY GAMES (people with 3 odd games or more and 3 others): how much stronger in the odd ones than in their own others, past the first 4 counted moves");
const contrast = (p: P, k: Kind, q: number, pet = 0, draw = 0) => {
  const o = ODD.get(p)![k];
  const rnd = mulberry32(fnv1a(`${people.indexOf(p)}|${q}|${draw}|contrast`));
  const v = (m: Mv, h: boolean) => ((h ? m.eng : m.own)[0] === 0 ? 1 : 0) - sig(m.a);
  const A = p.games.flatMap((g, i) => (o[i] ? g.map((m, j) => v(m, j < pet || (q > 0 && rnd() < q))).slice(SKIP) : []));
  const B = p.games.flatMap((g, i) => (o[i] === false ? g.map((m) => v(m, false)).slice(SKIP) : []));
  // (Each move's spread is the level's own, not the sample's: a handful of moves with one outcome has none.)
  const spread = (gs: (boolean | null)[], want: boolean) => p.games.flatMap((g, i) => (gs[i] === want ? g.slice(SKIP).map((m) => sig(m.a) * (1 - sig(m.a))) : []));
  const s = (x: number[]) => x.reduce((a, b) => a + b, 0) / x.length ** 2;
  return (mean(A) - mean(B)) / Math.sqrt(s(spread(o, true)) + s(spread(o, false)));
};
for (const k of KINDS) {
  const ok = (p: P) => !p.honest && [true, false].every((w) => ODD.get(p)![k].filter((x, i) => x === w && p.games[i]!.length >= 8).length >= 3);
  const W = [0, 1].map((h) => people.filter((p) => p.half === h && ok(p)));
  const K = Math.max(1, Math.round(W[0]!.length / 100));
  const bar = third(W[0]!.map((p) => contrast(p, k, 0)), K);
  for (const h of process.env.COUNT ? [0, 1] : [0]) {
    const who = W[h]!;
    const z = who.map((p) => contrast(p, k, 0));
    const f = who.map((p) => fileOf(honest(p)));
    const own = third(z, K);
    const fb = third(f, K);
    const Z = SHARES.map((q) => who.map((p) => contrast(p, k, q)));
    const F = SHARES.map((q) => who.map((p) => fileOf(plant(p, q, (i) => !!ODD.get(p)![k][i], 0))));
    const at = (v: number[][], b: number) => v.map((x) => pc(x.filter((y) => y > b).length / x.length, 0)).join("/");
    const rnd = mulberry32(11);
    const gains = Array.from({ length: 1000 }, () => {
      const d = who.map(() => Math.floor(rnd() * who.length));
      const [zb, fbb] = [third(d.map((i) => z[i]!), K), third(d.map((i) => f[i]!), K)];
      return [1, 2, 3].map((s) => (d.filter((i) => Z[s]![i]! > zb).length - d.filter((i) => F[s]![i]! > fbb).length) / d.length);
    });
    const range = [0, 1, 2].map((s) => ((v) => `${pc(v[25]!, 0)} to ${pc(v[974]!, 0)}`)(gains.map((x) => x[s]!).sort((a, b) => a - b))).join("; ");
    console.log(`half ${h}, ${k}: ${who.length} people; honest over half 0's bar ${z.filter((x) => x > bar).length}, middle ${median(z).toFixed(2)}, highest ${Math.max(...z).toFixed(1)}; a pet odd line 2, 4, 6, 8 deep: ${[2, 4, 6, 8].map((n) => who.filter((p) => contrast(p, k, 0, n) > own).length).join(", ")} over; found at ${K} over: ${at(Z, own)}, the file on the same people ${at(F, fb)}; gain on 50, 30, 20%, 95%: ${range}`);
  }
}
if (process.env.COUNT) {
  // (The chosen reading's gain on half 1, its range made the same way.)
  const k = best.k;
  const rate = rateOf(k, 0);
  const H = (h: number) => people.filter((p) => p.half === h).map((p) => ({ p, g: honest(p), odd: ODD.get(p)![k] }));
  const sF = third(H(0).map((x) => fileOf(x.g)), 1);
  const sR = Math.max(0.5, third(H(0).map((x) => read(best.name, x.g, x.odd, rate)), 1));
  const who = H(1);
  const val = (x: Who) => [fileOf(x.g) / sF, Math.max(fileOf(x.g) / sF, read(best.name, x.g, x.odd, rate) / sR)] as const;
  const hv = who.map(val);
  for (const sc of [SCENES[0]!, SCENES[2]!]) {
    const byQ = [0.5, 0.3, 0.2].map((q) => ((m: Map<P, (readonly [number, number])[]>) => (sc.who(k, 1, q).forEach((x) => m.set(x.p, [...(m.get(x.p) ?? []), val(x)])), m))(new Map()));
    const rnd = mulberry32(13);
    const g = Array.from({ length: 1000 }, () => {
      const d = who.map(() => Math.floor(rnd() * who.length));
      const b = [0, 1].map((j) => third(d.map((i) => hv[i]![j as 0 | 1]), 2));
      return byQ.map((m) => ((v) => mean(v.map((x) => (x[1] > b[1]! ? 1 : 0) - (x[0] > b[0]! ? 1 : 0))))(d.flatMap((i) => m.get(who[i]!.p) ?? [])));
    });
    console.log(`half 1, ${best.name}, ${sc.name}: gain over the file on 50, 30, 20%, 95%: ${[0, 1, 2].map((s) => ((v) => `${pc(v[25]!, 0)} to ${pc(v[974]!, 0)}`)(g.map((x) => x[s]!).sort((a, b) => a - b))).join("; ")}`);
  }
}
