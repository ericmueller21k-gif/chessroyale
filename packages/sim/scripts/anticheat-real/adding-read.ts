/**
 * How a player's games add up: the shipped 1 v 1 level's own bars beside one number over every run of games (choice-model.ts, "How games
 * add up"), on the shipped move values, each part on its own. Every read's bar, today's paths' too, is set the same way: at the same share of
 * honest players (the fit half's), then counted on the held-out half. Prints rates only.
 *
 *   ANTICHEAT_MONTH=2026-07 npx tsx packages/sim/scripts/anticheat-real/adding-read.ts part <i> <n>     # each part its own process
 *   ANTICHEAT_MONTH=2026-07 npx tsx packages/sim/scripts/anticheat-real/adding-read.ts tables <n>
 */
import { readFileSync, writeFileSync } from "node:fs";
import { FAIRPLAY, mulberry32 } from "@chessroyale/core";
import { duelCheat, duelHumanClasses, duelOutcome, duelSecondChances, duelSkip, type DuelMove } from "@chessroyale/anticheat";
import { NO_GUARD } from "./before.ts";
import { CACHE, fnv1a } from "./common.ts";
import { allMoves, gameInput, ranked, replaced, replay } from "./analyze.ts";
import { load, type Person } from "./choice-read.ts";
import { addedEvidence, gameSum, type Adding, type Valued } from "./choice-model.ts";

/** What these readings are set beside: 1 v 1's rules before the guard (before.ts). */
const D = NO_GUARD;
export const READS: Record<string, Adding> = {
  "one number": { sigma: 0, other: false, some: false, prepared: false },
  "+ 2nd/3rd": { sigma: 0, other: true, some: false, prepared: false },
  "+ some games": { sigma: 0, other: true, some: true, prepared: false },
  "+ strength": { sigma: 200, other: true, some: true, prepared: false },
  "+ prepared": { sigma: 200, other: true, some: true, prepared: true },
};
type Moves = DuelMove[][];
export const counted = (ms: DuelMove[]) => ms.filter((m) => m.human && duelSkip(m) === null);
export function valued(m: DuelMove, level: number): Valued {
  const person = duelHumanClasses(m, level);
  const outcome = duelOutcome(m);
  const c = duelCheat(m);
  const q0 = Math.max(c[0], person[0]);
  const e = [q0, (c[1] * (1 - q0)) / (c[1] + c[2]), (c[2] * (1 - q0)) / (c[1] + c[2])];
  return { person, outcome, first: e[outcome]!, other: (duelSecondChances(m, person) ?? e)[outcome]! };
}
export const own = (p: Person): Moves => p.games.map((g) => allMoves(g.side, g.judged));

interface Plant {
  name: string;
  /** Whether the engine is on for this game, and for the nth counted move of it (counted moves throughout, unless the name says otherwise). */
  game?: number;
  on: (n: number, m: DuelMove, r: number) => boolean;
  pick?: (r: number) => number;
  /** Only a game's first so many counted moves, drawn game by game. */
  first?: (r: number) => number;
}
const FIRST = () => 0;
export const PLANTS: Plant[] = [
  { name: "every move", on: () => true },
  { name: "40% of moves", on: (_n, _m, r) => r < 0.4 },
  { name: "30% of moves", on: (_n, _m, r) => r < 0.3 },
  { name: "20% of moves", on: (_n, _m, r) => r < 0.2 },
  { name: "critical moments", on: (_n, m) => 1 - m.human![0] - m.human![1] >= 0.5 },
  { name: "every move, 1 game in 3", game: 1 / 3, on: () => true },
  { name: "half the moves, 1 game in 2", game: 1 / 2, on: (_n, _m, r) => r < 0.5 },
  { name: "2nd or 3rd choice", on: () => true, pick: (r) => 1 + Math.floor(r * 2) },
  { name: "top 3 at random", on: () => true, pick: (r) => Math.floor(r * 3) },
  { name: "top 3, half the moves", on: (_n, _m, r) => r < 0.5, pick: (r) => Math.floor(r * 3) },
];
export const PREPS: Plant[] = [
  ...[4, 8, 12].map((k) => ({ name: `honest, first ${k} moves prepared`, on: (n: number) => n < k })),
  // (Their own moves past the book, counted or not: the cost helper's worst case.)
  { name: "honest, first 12 own moves past the book prepared", on: (_n, m) => m.ply < FAIRPLAY.signals.bookPlies + 24 },
  // (Agreed with the cost helper: in preparation in 3 games of 10, 1 to 8 moves of it.)
  { name: "honest, prepared in 3 games of 10", game: 0.3, on: () => true, first: (r) => 1 + Math.floor(r * 8) },
];

/** The moves `plant` put there itself, the engine's pick being their own move or not. */
export const PLANTED = new WeakSet<DuelMove>();
/** The engine's moves in place of a player's own: the other engine's where it read the position, else the judge's own top moves. */
export function plant(p: Person, k: Plant, seed: number): Moves {
  const rnd = mulberry32(seed);
  return p.games.map((g) => {
    const on = rnd() < (k.game ?? 1);
    const first = k.first ? k.first(rnd()) : Infinity;
    let n = 0;
    return allMoves(g.side, g.judged).map((m) => {
      if (!m.human || duelSkip(m) !== null) return m;
      const a = rnd();
      const b = rnd();
      if (!k.on(n++, m, a) || !on || n > first) return m;
      const x = g.plies.find((y) => y.m.ply === m.ply);
      const j = x?.j ?? g.judged.find((y) => y.ply === m.ply)!;
      const from = x?.alt ?? ranked(j).map((y) => y.move);
      const put = replaced(g.side, j, from[Math.min((k.pick ?? FIRST)(b), from.length - 1)]!) ?? m;
      PLANTED.add(put);
      return put;
    });
  });
}

interface Out {
  /** The first game the shipped level reviews at its own bars (null: never). */
  shipped: number | null;
  /** After each game: the shipped level's evidence over its bars (the furthest of its paths; 1: at a bar), and each new number. */
  ev: Record<string, number[]>;
}
const TODAY = "today's paths, bars moved";
function readAll(p: Person, moves: Moves): Out {
  const vs = p.games.map((g, i) => counted(moves[i]!).map((m) => valued(m, g.side.level)));
  const r = replay(p.games.map((g, i) => gameInput(g.side, moves[i]!)), NO_GUARD);
  return {
    shipped: r.review,
    ev: {
      [TODAY]: r.steps.map((x) => Math.max(0, x.fast / D.fast.one, x.run / D.levels.review, x.above === null ? 0 : 1 + x.above / D.above.review.start)),
      ...Object.fromEntries(Object.entries(READS).map(([name, a]) => [name, addedEvidence(vs.map((v) => gameSum(v, a)), a)])),
    },
  };
}

/** The bar an honest share `rate` passes: an exponential tail past the 90th percentile of players' highest (null: too few to say). */
export function barAt(highest: number[], rate: number): number | null {
  if (highest.length < 30) return null;
  const s = [...highest].sort((a, b) => a - b);
  const q = s[Math.floor(0.9 * s.length) - 1]!;
  const over = s.filter((x) => x > q).map((x) => x - q);
  return q + (over.reduce((a, b) => a + b, 0) / over.length) * Math.log(over.length / s.length / rate);
}

type Row = { inRange: boolean; set: string; clean: boolean; split: 0 | 1; kinds: Record<string, Out> };

/** `part <i> <n>`: every n-th player's reads, their own games and (the held-out half's at random) each planted kind. */
function part(i: number, n: number): void {
  const mine = load().filter((p) => (fnv1a(p.key + "#part") >>> 16) % n === i);
  const rows = mine.map((p): Row => {
    const clean = p.group === "clean";
    const inRange = p.rating < 2380;
    const kinds: Record<string, Out> = { own: readAll(p, own(p)) };
    // (Past the range both halves, since they're few: their tables say so.)
    if (clean && p.set === "R" && (p.split === 1 || !inRange)) [...PREPS, ...PLANTS].forEach((k, j) => (kinds[k.name] = readAll(p, plant(p, k, (fnv1a(p.key) % 1e6) + 7919 * j))));
    return { inRange, set: p.set, clean, split: p.split, kinds };
  });
  writeFileSync(CACHE + `adding-${i}of${n}.json`, JSON.stringify(rows));
  console.log(`part ${i}: ${rows.length} players`);
}

/** `tables <n>`: the parts' rows at READ_RATE honest players reviewed (default 0.6 per 1,000, the shipped bars' own rate at scale). */
function tables(n: number): void {
  const rows = Array.from({ length: n }, (_, i) => JSON.parse(readFileSync(CACHE + `adding-${i}of${n}.json`, "utf8")) as Row[]).flat();
  const RATE = Number(process.env.READ_RATE ?? 0.0006);
  const names = [TODAY, ...Object.keys(READS)];
  for (const inRange of [true, false]) {
    const here = rows.filter((r) => r.inRange === inRange);
    const honest = here.filter((r) => r.clean && r.set === "R");
    const half = honest.filter((r) => r.split === 0).length >= 60 && honest.filter((r) => r.split === 1).length >= 60;
    const fit = honest.filter((r) => !half || r.split === 0);
    const held = honest.filter((r) => !half || r.split === 1);
    const bars = Object.fromEntries(names.map((x) => [x, barAt(fit.map((r) => Math.max(...r.kinds.own!.ev[x]!)), RATE)]));
    console.log(`\n${inRange ? "Within" : "Past"} Maia's range: ${fit.length} set the bars, ${held.length} ${half ? "held out" : "(the same players: too few for halves)"}; bars at ${RATE * 1000} per 1,000: ${names.map((x) => `${x} ${bars[x]?.toFixed(2) ?? "too few"}`).join(", ")}`);
    if (names.some((x) => bars[x] === null)) continue;
    console.log(`| who | players | shipped bars | ${names.join(" | ")} |\n|---|---|---|${names.map(() => "---|").join("")}`);
    const line = (name: string, outs: Out[], count: boolean) => {
      if (!outs.length) return;
      const cell = (f: (o: Out) => number | null) => {
        const by = (k: number) => outs.filter((o) => { const i = f(o); return i !== null && i < k; }).length;
        return count ? String(by(Infinity)) : [3, 10, 20].map((k) => `${Math.round((100 * by(k)) / outs.length)}%`).join(" / ");
      };
      const first = (x: string) => (o: Out) => { const i = o.ev[x]!.findIndex((e) => e >= bars[x]!); return i < 0 ? null : i; };
      console.log(`| ${name} | ${outs.length} | ${cell((o) => o.shipped)} | ${names.map((x) => cell(first(x))).join(" | ")} |`);
    };
    const owns = (rs: Row[]) => rs.map((r) => r.kinds.own!);
    line("honest at random (count)", owns(held), true);
    for (const [name, set] of [["improvers", "I"], ["new accounts", "N"], ["rated 200 under their strength", "U"]] as const) line(`${name} (count)`, owns(here.filter((r) => r.clean && r.set === set)), true);
    for (const k of [...PREPS, ...PLANTS]) line(k.name, held.flatMap((r) => (r.kinds[k.name] ? [r.kinds[k.name]!] : [])), false);
    line("marked by Lichess (count)", owns(here.filter((r) => !r.clean)), true);
  }
}
if (process.argv[1]?.endsWith("adding-read.ts")) {
  if (process.argv[2] === "part") part(Number(process.argv[3]), Number(process.argv[4]));
  else tables(Number(process.argv[3] ?? 4));
}
