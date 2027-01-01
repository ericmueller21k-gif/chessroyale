/**
 * The quick-move reading (anticheat duelQuick, logged only) on picks.ts's real people (`people <level> <n> quick`): how often do honest 2200s
 * reach each odds, and how often real 1400s read as 2200s?
 *
 *   npx tsx packages/sim/scripts/anticheat-beyond/quick-reader.ts
 */
import { readFileSync, readdirSync } from "node:fs";
import { FAIRPLAY } from "@chessroyale/core";
import { duelQuick, type DuelGameInput, type DuelMove } from "@chessroyale/anticheat";
import { DIR } from "./examiner.ts";

const q = FAIRPLAY.duel.quick;
/** A person's moves (each the log of Maia's two chances, 5% anybody's mixed in) as two games the reading takes: chances that give that log. */
const games = (v: readonly number[]): DuelGameInput[] =>
  [0, 1].map((k) => ({
    at: k,
    low: 1400,
    level: 2200,
    rating: 2200,
    moves: v
      .filter((_, i) => i % 2 === k)
      .map((w) => {
        const [a, b] = w > 0 ? [0.5, 0.5 * Math.exp(-w)] : [0.5 * Math.exp(w), 0.5];
        // (legal: so many that its 5% counts for nothing.)
        return { legal: 1e9, thinkMs: q.maxMs, clockMs: q.leftMs + 1, humanLow: a, humanPlayed: b } as unknown as DuelMove;
      }),
  })) as unknown as DuelGameInput[];
const load = (l: number) => readdirSync(DIR).filter((x) => x.startsWith(`quick-${l}-`)).flatMap((x) => JSON.parse(readFileSync(DIR + x, "utf8")) as { v: number[] }[]);
for (const n of [12, 24])
  for (const l of [2200, 1400]) {
    const e = load(l).map((x) => duelQuick(games(x.v.slice(0, n)))!.evidence).sort((a, b) => b - a);
    console.log(`${n} quick moves, ${e.length} real ${l}s: 20 to 1 ${e.filter((x) => x > 3).length}, 100 to 1 ${e.filter((x) => x > 4.6).length}, 1,000 to 1 ${e.filter((x) => x > 6.9).length}; middle ${e[e.length >> 1]!.toFixed(1)}, highest ${e[0]!.toFixed(1)}`);
  }
