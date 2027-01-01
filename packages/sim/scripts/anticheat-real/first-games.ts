/**
 * An engine on every move, from its first game: each game's move values once (`part`), to the cache, for first-read.ts's tables. Real
 * players' own games, and the same games with every counted move the engine's first choice (another engine's where choice.ts read it; else
 * the judge's 1st, 2nd or 3rd as often as another engine's best is, analyze.ts). Positions stay the person's own.
 *   ANTICHEAT_MONTH=2026-07 npx tsx packages/sim/scripts/anticheat-real/first-games.ts <i> <n>
 */
import { writeFileSync } from "node:fs";
import { mulberry32 } from "@chessroyale/core";
import { duelHumanClasses, duelLevel, duelMoveRatio, duelOutcome, duelSecondRatio, duelSkip, type DuelGameInput, type DuelMove } from "@chessroyale/anticheat";
import { CACHE, fnv1a } from "./common.ts";
import { allMoves, gameInput, ranked, replaced } from "./analyze.ts";
import { load, type Person } from "./choice-read.ts";
import { plant, PLANTS, PREPS } from "./adding-read.ts";

/** One counted move: [ply, ratio, critical, 2nd/3rd ratio, near-best chance, good chance, outcome, rank, the best's gap, moves near the best, the played move's chance]. */
export type M = [number, number, 0 | 1, number, number, number, 0 | 1 | 2, number, number, number, number];
export interface G {
  rating: number;
  rd: number;
  level: number;
  above: boolean;
  /** Their plies past the book and theory, and why the rest of them don't count. */
  judged: number;
  skip: Record<string, number>;
  ms: M[];
  /** The only moves and recaptures, which don't count today, priced the same way. */
  more: M[];
}
export interface P {
  set: string;
  split: 0 | 1;
  rating: number;
  title: string;
  speed: string;
  /** The engine moves are another engine's own. */
  alt: boolean;
  kinds: Record<string, { games: G[]; /** The live rules' level after each game of a fresh start at each fifth game: [start, levels]. */ live: [number, string[]][] }>;
}
const r3 = (x: number) => Number(x.toPrecision(4));
function moves(p: Person, kind: string, seed: number): DuelMove[][] {
  const rnd = mulberry32(seed);
  return p.games.map((g) =>
    allMoves(g.side, g.judged).map((m) => {
      const skip = duelSkip(m);
      if (kind === "own" || !m.human || (skip !== null && skip !== "only" && skip !== "recapture")) return m;
      const x = g.plies.find((y) => y.m.ply === m.ply);
      const j = x?.j ?? g.judged.find((y) => y.ply === m.ply)!;
      const r = rnd();
      const mv = x?.alt ? x.alt[0]! : ranked(j)[Math.min(r < 0.76 ? 0 : r < 0.91 ? 1 : 2, ranked(j).length - 1)]!.move;
      return replaced(g.side, j, mv) ?? m;
    }),
  );
}
function game(p: Person, i: number, ms: DuelMove[]): G {
  const s = p.games[i]!.side;
  const skip: Record<string, number> = {};
  const out: M[] = [];
  const more: M[] = [];
  for (const m of ms) {
    const why = duelSkip(m);
    if (why || !m.human) {
      skip[why ?? "unpriced"] = (skip[why ?? "unpriced"] ?? 0) + 1;
      if (!m.human || (why !== "only" && why !== "recapture")) continue;
    }
    const r = duelMoveRatio(m, s.level);
    const h = duelHumanClasses(m, s.level);
    (why ? more : out).push([m.ply, r3(r.ratio), r.crit ? 1 : 0, r3(duelSecondRatio(m, s.level) ?? r.ratio), r3(h[0]), r3(h[1]), duelOutcome(m), m.rank, m.gap ?? -1, m.near, r3(m.humanPlayed ?? -1)]);
  }
  return { rating: s.rating, rd: s.rd ?? 60, level: s.level, above: s.above, judged: ms.length, skip, ms: out, more };
}
function live(inputs: DuelGameInput[]): [number, string[]][] {
  const out: [number, string[]][] = [];
  for (let from = 0; from < inputs.length; from += 5) {
    const gs = inputs.slice(from, from + 5);
    out.push([from, gs.map((g, k) => duelLevel(gs.slice(0, k + 1), g.rating, g.at + 1000).level)]);
  }
  return out;
}
if (process.argv[1]?.endsWith("first-games.ts")) {
  const [i, n] = process.argv.slice(2).map(Number) as [number, number];
  const out: P[] = [];
  for (const p of load().filter((x) => x.group === "clean" && (fnv1a(x.key + "#first") >>> 16) % n === i)) {
    const kinds: P["kinds"] = {};
    const alt = p.games.every((g) => g.plies.every((x) => x.alt));
    const more = alt ? [...PREPS, ...PLANTS.filter((k) => k.name !== "every move")] : [];
    for (const [j, kind] of ["own", "every move", ...more.map((k) => k.name)].entries()) {
      const k = more.find((x) => x.name === kind);
      const ms = k ? plant(p, k, (fnv1a(p.key) % 1e6) + 7919 * j) : moves(p, kind, fnv1a(p.key) % 1e6);
      kinds[kind] = { games: ms.map((x, k) => game(p, k, x)), live: live(p.games.map((g, k) => gameInput(g.side, ms[k]!))) };
    }
    out.push({ set: p.set, split: p.split, rating: p.rating, title: p.title, speed: p.games[0]!.side.tc, alt, kinds });
  }
  writeFileSync(CACHE + `first-${i}of${n}.json`, JSON.stringify(out));
  console.log(`part ${i}: ${out.length} players`);
}
