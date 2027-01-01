/**
 * Fair play ideas: simulated players who take every move from an engine's list but never aim for the top, beside real players of the rating
 * they sit at (Eric, Jan 1). They're placed on real players' positions (data.ts's games, IDEAS_SET), each position once a career, and
 * everybody is read by the same four signals after 10, 25 and 50 games. The players' list is the second engine's (`menu`, its best 15; the
 * judge's 8 where there's none). The reading knows only what the game would: the judge's best 8, Maia's likeliest 20 and the move played
 * (which the judge scores too; here the second engine's number stands in, never under the judge's 8th).
 *
 *   `set loss`: any move within SET points of the best, at random (`matched`: the SET that gives away as much as these real players);
 *   `low choice`: a 4th to 10th choice that gives away under 10 points
 *   `copied loss`: what each move gives away drawn from real players';  `copied, natural`: the same, the likeliest human move near it
 *   `human-like`: Maia's own draw at the level (nothing of an engine's in the moves)
 *
 * The signals, each a career's evidence (higher: less like a person), every one fitted on one half of the real players:
 *   - `natural`: the moves under "an engine's decent move, whatever a person would see" against a person's choice (Maia's chance and the
 *     loss, each to a power), both at the career's own best fit;
 *   - `difficulty`: mistakes at one steady rate against mistakes that grow with how hard the position is for a person;
 *   - `obvious`: moves nearly everybody at the level plays, missed more often than people miss them;
 *   - `even`: games more alike in what they give away than people's are.
 * Bars: each signal's 99th percentile over real players of the OTHER half at that many games.
 *
 *   ANTICHEAT_MONTH=2026-08 IDEAS_SET=2200 npx tsx packages/sim/scripts/anticheat-ideas/steady.ts [draws=2]
 */
import { readFileSync, readdirSync } from "node:fs";
import { FAIRPLAY, mulberry32 } from "@chessroyale/core";
import { duelLevel, duelSkip, type DuelMove } from "@chessroyale/anticheat";
import { fnv1a } from "../anticheat-real/common.ts";
import { duelMove, gameInput } from "../anticheat-real/analyze.ts";
import { maiaChance, type Judged, type Side } from "../anticheat-real/judge.ts";
import { mean, quantile, sd } from "../anticheat-real/stats.ts";
import { DIR } from "./data.ts";

type J = Judged & { other?: string[]; menu?: [string, number][] };
const DRAWS = Number(process.argv[2] ?? 2);
const LENGTHS = (process.env.LENGTHS ?? "10,25,50").split(",").map(Number);
const SETS = [10, 20];

/** One counted position: every move worth naming with what it gives away (points) and a person's chance of it. */
interface Pos {
  s: Side;
  m: DuelMove;
  moves: string[];
  loss: number[];
  maia: number[];
  /** How many of `moves` the game would know (the rest are only on the player's list). */
  known: number;
  /** The player's list, best first: places in `moves`, and what the list says each gives away. */
  menu: number[];
  menuLoss: number[];
  played: number;
}
interface Person { key: string; half: 0 | 1; games: Pos[][] }

function posOf(s: Side, j: J): Pos | null {
  const m = duelMove(s, j);
  if (!m || duelSkip(m) !== null || !j.scores?.length) return null;
  const top = (v: [string, number][]) => Math.max(...v.map((x) => x[1]));
  const loss = new Map<string, number>();
  const best = top(j.scores);
  for (const [mv, e] of j.scores) loss.set(mv, Math.max(0, (best - e) * 100));
  const worst = Math.max(...j.scores.slice(0, 8).map(([, e]) => Math.max(0, (best - e) * 100)));
  const menu = [...(j.menu ?? j.scores.slice(0, 8))].sort((a, b) => b[1] - a[1]);
  const menuLoss = menu.map((x) => Math.max(0, (menu[0]![1] - x[1]) * 100));
  const said = new Map(menu.map((x, i) => [x[0], Math.max(worst, menuLoss[i]!)]));
  const maia = (j.maia ?? []).map(([move, p]) => ({ move, p }));
  for (const x of maia) if (!loss.has(x.move)) loss.set(x.move, said.get(x.move) ?? worst + 3);
  if (!loss.has(m.move)) loss.set(m.move, m.loss);
  const known = loss.size;
  for (const [mv, l] of said) if (!loss.has(mv)) loss.set(mv, l);
  const moves = [...loss.keys()];
  return { s, m, moves, loss: [...loss.values()], maia: moves.map((x) => maiaChance(maia, x, m.legal)), known, menu: menu.map((x) => moves.indexOf(x[0])), menuLoss, played: moves.indexOf(m.move) };
}

const judged = new Map<string, J[]>();
for (const f of readdirSync(DIR).filter((x) => /^judged-\d+\.jsonl$/.test(x)))
  for (const l of readFileSync(DIR + f, "utf8").split("\n"))
    try {
      if (l) (({ key, g, plies }) => judged.set(key + ":" + g, plies))(JSON.parse(l) as { key: string; g: string; plies: J[] });
    } catch {
      // (A line still being written.)
    }
const labels = JSON.parse(readFileSync(DIR + "labels.json", "utf8")) as Record<string, { tos: boolean; closed?: boolean }>;
const by = new Map<string, Side[]>();
for (const l of readFileSync(DIR + "sides.jsonl", "utf8").split("\n").filter(Boolean)) {
  const s = JSON.parse(l) as Side;
  by.set(s.key, [...(by.get(s.key) ?? []), s]);
}
const people: Person[] = [];
for (const [key, sides] of by) {
  if (!labels[key] || labels[key]!.tos || labels[key]!.closed) continue;
  const games: Pos[][] = [];
  for (const s of sides.sort((a, b) => a.n - b.n)) {
    const js = judged.get(key + ":" + s.g);
    if (!js) break;
    games.push(js.map((j) => posOf(s, j)).filter((x) => x !== null));
  }
  if (games.length >= 5) people.push({ key, half: sides[0]!.split, games });
}

// ---------------- The signals ----------------

/** A career as played: each game's positions and the place of the move played. */
type Career = { p: Pos; at: number }[][];
const own = (g: Pos[]) => g.map((p) => ({ p, at: p.played }));
const isMistake = (p: Pos, at: number) => p.loss[at]! > FAIRPLAY.duel.goodLoss;
const BETA = [0.5, 0.7, 0.9, 1.1, 1.4];
const KAPPA = [0, 0.03, 0.06, 0.1, 0.16, 0.25];
/** The moves the game would know of, had this one been played. */
const universe = (p: Pos, at: number) => [...Array(p.known).keys(), ...(at >= p.known ? [at] : [])];
const logChance = (p: Pos, at: number, beta: number, kappa: number): number => {
  const u = universe(p, at);
  const l = u.map((i) => beta * Math.log(p.maia[i]!) - kappa * p.loss[i]!);
  const top = Math.max(...l);
  return l[u.indexOf(at)]! - top - Math.log(l.reduce((t, x) => t + Math.exp(x - top), 0));
};
const chances = new Map<Pos, Map<number, { person: number[]; engine: number[] }>>();
const CUTS = [3, 6, 10, 15];
/** A move's log chance for every person fit, and for an engine's list read four ways (any move within a cut, the rest sharing 2%). */
function table(p: Pos, at: number): { person: number[]; engine: number[] } {
  let t = chances.get(p);
  if (!t) chances.set(p, (t = new Map()));
  let x = t.get(at);
  if (!x) {
    const person = BETA.flatMap((b) => KAPPA.map((k) => logChance(p, at, b, k)));
    const engine = CUTS.map((cut) => {
      const u = universe(p, at);
      const inside = u.filter((i) => p.loss[i]! <= cut).length;
      const out = u.length - inside;
      return p.loss[at]! <= cut ? Math.log((out ? 0.98 : 1) / inside) : Math.log(0.02 / out);
    });
    t.set(at, (x = { person, engine }));
  }
  return x;
}
interface Fit { a: number; b: number; miss: number; spread: number }
const SIGNALS = ["natural", "difficulty", "obvious", "even"] as const;
const lgt = (p: number) => Math.log(p / (1 - p));
const sig = (x: number) => 1 / (1 + Math.exp(-x));
const clip = (p: number) => Math.min(0.97, Math.max(0.03, p));
const hard = (p: Pos) => lgt(clip(1 - p.m.human![0] - p.m.human![1]));
/** Maia gives one move 70% or more, and it's a good one. */
const plain = (p: Pos): number => {
  const i = p.maia.indexOf(Math.max(...p.maia));
  return p.maia[i]! >= 0.7 && p.loss[i]! <= FAIRPLAY.duel.goodLoss ? i : -1;
};
function fitOn(from: Person[]): Fit {
  const all = from.flatMap((x) => x.games.flatMap(own));
  // Mistakes against how hard the position is: log odds a + b × Maia's (Newton).
  let [a, b] = [0, 1];
  for (let it = 0; it < 20; it++) {
    let [g0, g1, h00, h01, h11] = [0, 0, 1e-6, 0, 1e-6];
    for (const { p, at } of all) {
      const x = hard(p);
      const q = sig(a + b * x);
      const e = (isMistake(p, at) ? 1 : 0) - q;
      g0 += e; g1 += e * x; h00 += q * (1 - q); h01 += q * (1 - q) * x; h11 += q * (1 - q) * x * x;
    }
    const d = h00 * h11 - h01 * h01;
    a += (h11 * g0 - h01 * g1) / d;
    b += (h00 * g1 - h01 * g0) / d;
  }
  const o = all.filter(({ p }) => plain(p) >= 0);
  const miss = o.filter(({ p, at }) => at !== plain(p)).length / Math.max(1, o.length);
  return { a, b, miss, spread: mean(from.map((x) => evenness(x.games.map(own)))) };
}
/** How much a career's games differ in what a move gives away, against what the moves alone would make them differ. */
function evenness(c: Career): number {
  const g = c.filter((x) => x.length >= 6).map((x) => x.map(({ p, at }) => Math.min(20, p.loss[at]!)));
  const all = g.flat();
  const v = sd(all) ** 2 || 1;
  const m = mean(all);
  return mean(g.map((x) => ((mean(x) - m) ** 2 * x.length) / v));
}
function signals(c: Career, f: Fit): number[] {
  const all = c.flat();
  const person = new Array<number>(BETA.length * KAPPA.length).fill(0);
  const engine = new Array<number>(CUTS.length).fill(0);
  for (const { p, at } of all) {
    const t = table(p, at);
    t.person.forEach((x, i) => (person[i]! += x));
    t.engine.forEach((x, i) => (engine[i]! += x));
  }
  const rate = clip(all.filter(({ p, at }) => isMistake(p, at)).length / all.length);
  let steady = 0;
  // (The person's own strength: one shift, so a steadier or wilder one isn't read as an engine.)
  let d = 0;
  for (let it = 0; it < 8; it++) {
    let [g, h] = [0, 1e-6];
    for (const { p, at } of all) {
      const q = sig(f.a + d + f.b * hard(p));
      g += (isMistake(p, at) ? 1 : 0) - q;
      h += q * (1 - q);
    }
    d += g / h;
  }
  let missed = 0;
  for (const { p, at } of all) {
    const q = sig(f.a + d + f.b * hard(p));
    steady += isMistake(p, at) ? Math.log(rate / q) : Math.log((1 - rate) / (1 - q));
    const i = plain(p);
    // (Missing it three times as often as people do, against as often.)
    if (i >= 0) { const more = Math.min(0.9, 3 * f.miss); missed += at !== i ? Math.log(more / f.miss) : Math.log((1 - more) / (1 - f.miss)); }
  }
  return [Math.max(...engine) - Math.max(...person), steady, missed, f.spread - evenness(c)];
}

// ---------------- The simulated players ----------------

const nearest = (v: number[], x: number) => v.reduce((b, l, i) => (Math.abs(l - x) < Math.abs(v[b]! - x) ? i : b), 0);
type Pick = (p: Pos, rnd: () => number, real: number[]) => number;
const any = (v: number[], rnd: () => number) => v[Math.floor(rnd() * v.length)]!;
const within = (set: number): Pick => (p, rnd) => any(p.menu.filter((_, i) => p.menuLoss[i]! <= set), rnd);
let matched = SETS[0]!;
const KINDS: { name: string; pick: Pick }[] = [
  ...SETS.map((set) => ({ name: `set loss ${set}`, pick: within(set) })),
  { name: "set loss, matched", pick: (p, rnd) => within(matched)(p, rnd, []) },
  { name: "low choice", pick: (p, rnd) => { const v = p.menu.filter((_, i) => i >= 3 && i < 10 && p.menuLoss[i]! < 10); return v.length ? any(v, rnd) : p.menu[0]!; } },
  { name: "copied loss", pick: (p, rnd, real) => p.menu[nearest(p.menuLoss, any(real, rnd))]! },
  { name: "copied, natural", pick: (p, rnd, real) => {
    const want = any(real, rnd);
    const v = p.menu.filter((_, i) => Math.abs(p.menuLoss[i]! - want) <= 3);
    return v.length ? v.reduce((b, i) => (p.maia[i]! > p.maia[b]! ? i : b)) : p.menu[nearest(p.menuLoss, want)]!;
  } },
  { name: "human-like", pick: (p, rnd) => { let x = rnd() * p.maia.reduce((a, b) => a + b, 0); for (const [i, q] of p.maia.entries()) if ((x -= q) <= 0) return i; return p.played; } },
];

const real = ([0, 1] as const).map((h) => people.filter((x) => x.half === h).flatMap((x) => x.games.flatMap((g) => g.map((p) => Math.min(40, p.loss[p.played]!)))));
const target = mean(real.flat());
for (let set = 2, off = Infinity; set <= 60; set += 2) {
  const give = mean(people.flatMap((x) => x.games.flatMap((g) => g.map((p) => { const v = p.menu.filter((_, i) => p.menuLoss[i]! <= set); return mean(v.map((i) => Math.min(40, p.loss[i]!))); }))));
  if (Math.abs(give - target) < off) (off = Math.abs(give - target)), (matched = set);
}
console.log(`real players give away ${target.toFixed(1)} points a counted move; any move within ${matched} points, at random, comes nearest`);
const fits = ([0, 1] as const).map((h) => fitOn(people.filter((x) => x.half !== h)));
console.log(`${people.length} real players rated ${quantile(people.map((x) => x.games[0]![0]?.s.rating ?? 0), 0.1)} to ${quantile(people.map((x) => x.games[0]![0]?.s.rating ?? 0), 0.9)}, ${people.reduce((t, x) => t + x.games.length, 0)} games, ${people.reduce((t, x) => t + x.games.flat().length, 0)} counted moves; people miss a plain move ${(100 * fits[0]!.miss).toFixed(1)}% of the time; mistakes against difficulty: slope ${fits.map((f) => f.b.toFixed(2)).join(" and ")}`);
const asMove = (p: Pos, at: number): DuelMove => ({ ...p.m, move: p.moves[at]!, loss: p.loss[at]!, rank: 1 + p.loss.filter((l) => l < p.loss[at]! - 1e-9).length, humanPlayed: p.maia[at]! });
const today = (c: Career): string => {
  const inputs = c.filter((g) => g.length).map((g) => gameInput(g[0]!.p.s, g.map(({ p, at }) => asMove(p, at))));
  return duelLevel(inputs, inputs.at(-1)!.rating ?? null, inputs.at(-1)!.at + 1000).level;
};
console.log(`\n| Games | Who | Careers | Gives away a move | ${SIGNALS.map((s) => `${s}: median, over the bar`).join(" | ")} | any of the four | today's check: watch or review |\n|${" --- |".repeat(6 + SIGNALS.length)}`);
for (const n of LENGTHS) {
  // (Everyone with that many games; a simulated career sits on one real player's own run of positions.)
  const long = people.filter((x) => x.games.length >= n);
  if (long.length < 8) {
    console.log(`| ${n} | (only ${long.length} players with that many games yet) |`);
    continue;
  }
  const clean = long.map((x) => ({ half: x.half, c: x.games.slice(0, n).map(own) }));
  const read = (v: { half: 0 | 1; c: Career }[]) => v.map((x) => ({ half: x.half, s: signals(x.c, fits[x.half]!), c: x.c }));
  const honest = read(clean);
  const bars = ([0, 1] as const).map((h) => SIGNALS.map((_, i) => quantile(honest.filter((x) => x.half !== h).map((x) => x.s[i]!), 0.99)));
  const row = (name: string, v: ReturnType<typeof read>) => {
    const over = (i: number) => v.filter((x) => x.s[i]! > bars[x.half]![i]!).length;
    const anyOf = v.filter((x) => x.s.some((y, i) => y > bars[x.half]![i]!)).length;
    const give = mean(v.flatMap((x) => x.c.flat().map(({ p, at }) => Math.min(40, p.loss[at]!))));
    console.log(`| ${n} | ${name} | ${v.length} | ${give.toFixed(1)} | ${SIGNALS.map((_, i) => `${quantile(v.map((x) => x.s[i]!), 0.5).toFixed(1)}, ${over(i)}`).join(" | ")} | ${anyOf} | ${v.filter((x) => today(x.c) !== "none").length} |`);
  };
  row("real players", honest);
  for (const k of KINDS)
    row(k.name, read(long.flatMap((x) => Array.from({ length: DRAWS }, (_, d) => {
      const rnd = mulberry32(fnv1a(`${x.key}|${k.name}|${d}`));
      return { half: x.half, c: x.games.slice(0, n).map((g) => g.map((p) => ({ p, at: k.pick(p, rnd, real[x.half === 0 ? 1 : 0]!) }))) };
    }))));
}
