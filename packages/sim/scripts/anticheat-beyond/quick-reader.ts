/**
 * The quick moves as a Reading (the shape in notes/briefs/anticheat-surge.md and the full file's `Reader`): whether the moves somebody makes
 * within 3 seconds fit a much weaker player better than one of their own level. Pure. Every field but `low` is a stored 1 v 1 move's
 * (DuelMove). `low`, Maia's chance of the played move at a level 800 under theirs, has to be asked for, for these moves only.
 * The live level is read generously (2320 for a 2200). That leans honest people a little toward the weaker player: of 60 real 2200s read so,
 * still none reached 20 to 1 (TAG=live LOW=1520 HIGH=2320 in picks.ts).
 *
 * Run directly, it tries itself on picks.ts's real people (`people <level> <n> quick`): how often do honest 2200s reach each odds?
 *
 *   npx tsx packages/sim/scripts/anticheat-beyond/quick-reader.ts
 */
import { readFileSync, readdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { DIR } from "./examiner.ts";

export interface QuickMove { thinkMs: number; clockMs: number; legal: number; humanPlayed: number; low: number }
export interface QuickGame { at: number; moves: readonly QuickMove[] }
export interface Reading { name: string; evidence: number; games: number; moves: number; from: number; to: number; said: string }

const PACE_MS = 3000;
const LEFT_MS = 60_000;
/** At least this many quick moves to say anything. */
const LEAST = 12;
/** How much honest people of one level differ in this, beyond luck, and how much one move varies (picks.ts, 2200s). */
const PEOPLE = 0.062;
const MOVE = 0.52;

/** One move's evidence: how much better it fits the weaker player. */
export const quickWeight = (m: Pick<QuickMove, "legal" | "low" | "humanPlayed">): number =>
  Math.log((0.95 * m.low + 0.05 / m.legal) / (0.95 * m.humanPlayed + 0.05 / m.legal));

/** The moves' evidence together, less what honest people's own differences could explain: it levels off however many moves there are. */
export const quickEvidence = (w: readonly number[]): number => w.reduce((a, b) => a + b, 0) / (1 + (w.length * PEOPLE ** 2) / MOVE ** 2);

export function quickReading(games: readonly QuickGame[]): Reading | null {
  const used = games
    .map((g) => ({ at: g.at, w: g.moves.filter((m) => m.legal > 1 && m.thinkMs > 0 && m.thinkMs <= PACE_MS && m.clockMs > LEFT_MS).map(quickWeight) }))
    .filter((g) => g.w.length);
  const w = used.flatMap((g) => g.w);
  if (used.length < 2 || w.length < LEAST) return null;
  const evidence = Math.round(100 * quickEvidence(w)) / 100;
  const fit = evidence > 1 ? "fit a much weaker player better than one of their level" : evidence < -1 ? "fit a player of their level" : "don't say either way";
  return { name: "1 v 1, quick moves", evidence, games: used.length, moves: w.length, from: Math.min(...used.map((g) => g.at)), to: Math.max(...used.map((g) => g.at)), said: `The ${w.length} moves they made within 3 seconds, in ${used.length} games, ${fit}.` };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const load = (l: number) => readdirSync(DIR).filter((x) => x.startsWith(`quick-${l}-`)).flatMap((x) => JSON.parse(readFileSync(DIR + x, "utf8")) as { v: number[] }[]);
  for (const n of [12, 24])
    for (const l of [2200, 1400]) {
      const e = load(l).map((x) => quickEvidence(x.v.slice(0, n))).sort((a, b) => b - a);
      console.log(`${n} quick moves, ${e.length} real ${l}s: 20 to 1 ${e.filter((x) => x > 3).length}, 100 to 1 ${e.filter((x) => x > 4.6).length}, 1,000 to 1 ${e.filter((x) => x > 6.9).length}; middle ${e[e.length >> 1]!.toFixed(1)}, highest ${e[0]!.toFixed(1)}`);
    }
}
