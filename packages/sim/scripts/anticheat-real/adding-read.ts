/**
 * How a player's games add up: the shipped 1 v 1 level's own bars beside one number over every run of games (choice-model.ts, "How games
 * add up"), on the shipped move values, each part on its own. Every read's bar is set the same way: at the same share of honest players
 * (the fit half's), then counted on the held-out half. Prints rates only.
 *
 *   ANTICHEAT_MONTH=2026-07 npx tsx packages/sim/scripts/anticheat-real/adding-read.ts [games=20]
 */
import { mulberry32 } from "@chessroyale/core";
import { duelCheat, duelHumanClasses, duelOutcome, duelSecondChances, duelSkip, type DuelMove } from "@chessroyale/anticheat";
import { fnv1a } from "./common.ts";
import { allMoves, gameInput, ranked, replaced, replay } from "./analyze.ts";
import { load, type Person } from "./choice-read.ts";
import { addedEvidence, gameSum, type Adding, type Valued } from "./choice-model.ts";

const READS: Record<string, Adding> = {
  "one number": { sigma: 0, other: false, some: false, prepared: false },
  "+ 2nd/3rd": { sigma: 0, other: true, some: false, prepared: false },
  "+ some games": { sigma: 0, other: true, some: true, prepared: false },
  "+ strength": { sigma: 200, other: true, some: true, prepared: false },
  "+ prepared": { sigma: 200, other: true, some: true, prepared: true },
};
type Moves = DuelMove[][];
const counted = (ms: DuelMove[]) => ms.filter((m) => m.human && duelSkip(m) === null);
function valued(m: DuelMove, level: number): Valued {
  const person = duelHumanClasses(m, level);
  const outcome = duelOutcome(m);
  const c = duelCheat(m);
  const q0 = Math.max(c[0], person[0]);
  const e = [q0, (c[1] * (1 - q0)) / (c[1] + c[2]), (c[2] * (1 - q0)) / (c[1] + c[2])];
  return { person, outcome, first: e[outcome]!, other: (duelSecondChances(m, person) ?? e)[outcome]! };
}
const own = (p: Person): Moves => p.games.map((g) => allMoves(g.side, g.judged));

interface Plant {
  name: string;
  /** Whether the engine is on for this game, and for the nth counted move of it. */
  game?: number;
  on: (n: number, m: DuelMove, r: number) => boolean;
  pick?: (r: number) => number;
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
const PREPS: Plant[] = [4, 8].map((k) => ({ name: `honest, first ${k} moves prepared`, on: (n: number) => n < k }));

/** The engine's moves in place of a player's own: the other engine's where it read the position, else the judge's own top moves. */
function plant(p: Person, k: Plant, seed: number): Moves {
  const rnd = mulberry32(seed);
  return p.games.map((g) => {
    const on = rnd() < (k.game ?? 1);
    let n = 0;
    return allMoves(g.side, g.judged).map((m) => {
      if (!m.human || duelSkip(m) !== null) return m;
      const a = rnd();
      const b = rnd();
      if (!k.on(n++, m, a) || !on) return m;
      const x = g.plies.find((y) => y.m.ply === m.ply);
      const j = x?.j ?? g.judged.find((y) => y.ply === m.ply)!;
      const from = x?.alt ?? ranked(j).map((y) => y.move);
      return replaced(g.side, j, from[Math.min((k.pick ?? FIRST)(b), from.length - 1)]!) ?? m;
    });
  });
}

interface Out {
  today: number | null;
  ev: Record<string, number[]>;
}
function readAll(p: Person, moves: Moves): Out {
  const vs = p.games.map((g, i) => counted(moves[i]!).map((m) => valued(m, g.side.level)));
  return {
    today: replay(p.games.map((g, i) => gameInput(g.side, moves[i]!))).review,
    ev: Object.fromEntries(Object.entries(READS).map(([name, a]) => [name, addedEvidence(vs.map((v) => gameSum(v, a)), a)])),
  };
}

/** The bar an honest share `rate` passes: an exponential tail past the 90th percentile of players' highest, as the real-games report fits. */
export function barAt(highest: number[], rate: number): number {
  const s = [...highest].sort((a, b) => a - b);
  const q = s[Math.floor(0.9 * s.length)]!;
  const over = s.filter((x) => x > q).map((x) => x - q);
  const mean = over.reduce((a, b) => a + b, 0) / Math.max(1, over.length);
  return q + mean * Math.log(over.length / s.length / rate);
}

function main(): void {
  const all = load().filter((p) => p.group === "clean" || p.group === "marked" || p.group === "gone");
  const RATE = Number(process.env.READ_RATE ?? 0.002);
  const random = all.filter((p) => p.group === "clean" && p.set === "R");
  const seed = (p: Person, i: number) => (fnv1a(p.key) % 1e6) + 7919 * i;
  for (const [range, inRange] of [["within Maia's range", true], ["past Maia's range", false]] as const) {
    const at = (p: Person) => p.rating < 2380 === inRange;
    const honest = random.filter(at);
    if (honest.length < 10) continue;
    const reads = honest.map((p) => ({ p, r: readAll(p, own(p)) }));
    const names = Object.keys(READS);
    // (The strong end is few: every clean player sets its bar there, so its numbers have no held-out half until there are 60 a half.)
    const half = honest.filter((p) => p.split === 0).length >= 60;
    const fit = reads.filter((x) => !half || x.p.split === 0);
    const held = reads.filter((x) => !half || x.p.split === 1);
    const bars = Object.fromEntries(names.map((n) => [n, barAt(fit.map((x) => Math.max(...x.r.ev[n]!)), RATE)]));
    console.log(`\n${range}: ${fit.length} to set the bars, ${held.length} ${half ? "held out" : "(the same players)"}; bars at ${RATE * 1000} per 1,000: ${names.map((n) => `${n} ${bars[n]!.toFixed(1)}`).join(", ")}`);
    console.log(`| who | players | today | ${names.join(" | ")} |\n|---|---|---|${names.map(() => "---|").join("")}`);
    const first = (r: Out, n: string) => {
      const i = r.ev[n]!.findIndex((x) => x >= bars[n]!);
      return i < 0 ? null : i;
    };
    const row = (name: string, rs: Out[], count: boolean) => {
      const cell = (f: (r: Out) => number | null) => {
        const by = (k: number) => rs.filter((r) => { const i = f(r); return i !== null && i < k; }).length;
        return count ? String(by(99)) : [3, 10, 20].map((k) => `${Math.round((100 * by(k)) / rs.length)}%`).join(" / ");
      };
      console.log(`| ${name} | ${rs.length} | ${cell((r) => r.today)} | ${names.map((n) => cell((r) => first(r, n))).join(" | ")} |`);
    };
    row("honest, held out (count)", held.map((x) => x.r), true);
    for (const [name, set] of [["improvers", "I"], ["new accounts", "N"], ["rated 200 under their strength", "U"]] as const) {
      const ps = all.filter((p) => p.group === "clean" && p.set === set && at(p));
      if (ps.length) row(`${name} (count)`, ps.map((p) => readAll(p, own(p))), true);
    }
    const ps = held.map((x) => x.p);
    PREPS.forEach((k, i) => row(k.name, ps.map((p) => readAll(p, plant(p, k, seed(p, 50 + i)))), false));
    PLANTS.forEach((k, i) => row(k.name, ps.map((p) => readAll(p, plant(p, k, seed(p, i)))), false));
    const marked = all.filter((p) => p.group !== "clean" && at(p));
    if (marked.length) row("marked by Lichess (count)", marked.map((p) => readAll(p, own(p))), true);
  }
}
if (process.argv[1]?.endsWith("adding-read.ts")) main();
