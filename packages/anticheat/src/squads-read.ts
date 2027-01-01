/**
 * Squads' own reading (pure: no database, no clock; logged only, nothing acts on it): a person's picks over their Squads matches against an
 * honest person of any strength, and against somebody who takes an engine's move in a share of them. Squads has no crowd to measure a pick
 * against, and its picks are deleted after a few days (FAIRPLAY.evidenceDaysUnflagged), so each match keeps one small tally, which is all
 * the reading needs: how often each kind of position got each kind of pick. The chances are 1 v 1's own (FAIRPLAY.duel `honest`, `cheat`),
 * which read the same two things of a position: how far behind the second-best move is, and whether two moves are about as good.
 */
import { FAIRPLAY } from "@chessroyale/core";
import { duelCheat, duelExpected, duelHonest, duelOutcome } from "./duel-fairplay.ts";
import { skipReason, type FairMove } from "./fairplay.ts";

/**
 * One match's counted picks: 9 counts for the moves before `SQUADS_READ.later` and 9 from it on. Within each: by position (one best move; two
 * about as good; a hard one, the next best `duel.hardGap` points or more behind), then by pick (near the best, good, a mistake).
 */
export type SquadsTally = number[];

export const SQUADS_READ = {
  /** Plies played before the later picks: move 15 on, the crowd's cut for prepared openings. */
  later: 28,
  /** The levels an honest person may have (1 v 1's rating scale): each as likely as the next. */
  levels: Array.from({ length: 18 }, (_, i) => 800 + 100 * i),
  /** The shares of moves an engine user may take from it: each as likely as the next. */
  shares: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1],
  /** Too little to say anything under this many matches or counted picks. */
  minMatches: 2,
  minPicks: 20,
} as const;

/** The three kinds of position, as 1 v 1's chances read them. */
const SHAPES = [
  { gap: 2, near: 1 },
  { gap: 0, near: 2 },
  { gap: FAIRPLAY.duel.hardGap, near: 1 },
] as const;
const shapeOf = (gap: number) => (gap >= FAIRPLAY.duel.hardGap ? 2 : gap <= FAIRPLAY.deep.nearBestLoss ? 1 : 0);

/** A match's picks, tallied (skipReason's rules: the book, a teammate's pick, a token's lines and the rest don't count). */
export function squadsTally(moves: readonly FairMove[]): SquadsTally {
  const t = new Array<number>(18).fill(0);
  for (const m of moves) {
    if (m.gap === null || skipReason(m) !== null) continue;
    t[(m.ply >= SQUADS_READ.later ? 9 : 0) + 3 * shapeOf(m.gap) + duelOutcome({ rank: m.loss === 0 ? 1 : 2, loss: m.loss })]!++;
  }
  return t;
}

/** An honest person's and an engine user's chances of each pick in each kind of position, at every level. */
const CHANCES = SQUADS_READ.levels.map((level) =>
  SHAPES.flatMap((s) => {
    const h = duelHonest(s, duelExpected(level));
    const c = duelCheat(s);
    // (An engine user is near the best at least as often as the person; their other chances keep their shape.)
    const q = Math.max(c[0], h[0]);
    const e = [q, (c[1] * (1 - q)) / (c[1] + c[2]), (c[2] * (1 - q)) / (c[1] + c[2])];
    return h.map((p, i) => ({ h: p, e: e[i]! }));
  }),
);

/**
 * The evidence of 9 counts (the log of how much likelier an engine user is than an honest person): the average over the engine shares and
 * levels, against the honest level that explains the picks best, `top` at most (their rating's top, when it's known). Held against the best
 * honest story, an honest person of any level reads 20 to 1 or more at most once in 20, if the chances are right.
 */
export function squadsEvidence(counts: readonly number[], top = Infinity): number {
  const at = CHANCES.filter((_, i) => i === 0 || SQUADS_READ.levels[i]! <= top);
  const fit = (p: number) => at.map((c) => counts.reduce((t, n, i) => t + (n ? n * Math.log((1 - p) * c[i]!.h + p * c[i]!.e) : 0), 0));
  const honest = Math.max(...fit(0));
  const logs = SQUADS_READ.shares.flatMap(fit);
  const most = Math.max(...logs);
  return most + Math.log(logs.reduce((t, x) => t + Math.exp(x - most), 0) / logs.length) - honest;
}

/** One stored Squads match: its tally, when it ended. */
export interface SquadsMatchTally {
  at: number;
  tally: SquadsTally;
}

/** The surge's one shape for a reading (notes/briefs/anticheat-surge.md): the full file's `Reading`. */
export interface SquadsReading {
  name: string;
  evidence: number;
  games: number;
  moves: number;
  from: number;
  to: number;
  said: string;
}

/**
 * What a player's Squads matches say together, or null with too little. The smaller of two readings stands: every counted pick, and the
 * picks from move 15 on alone, so somebody who only prepared their openings is never read as an engine user for it.
 */
export function squadsReading(matches: readonly SquadsMatchTally[], top?: number): SquadsReading | null {
  const xs = matches.filter((m) => m.tally.some((n) => n > 0));
  const sum = (from: number) => Array.from({ length: 9 }, (_, i) => xs.reduce((t, m) => t + (m.tally[from + i] ?? 0), 0));
  const [early, later] = [sum(0), sum(9)];
  const all = early.map((n, i) => n + later[i]!);
  const moves = all.reduce((a, b) => a + b, 0);
  if (xs.length < SQUADS_READ.minMatches || moves < SQUADS_READ.minPicks) return null;
  const evidence = Math.round(Math.min(squadsEvidence(all, top), squadsEvidence(later, top)) * 100) / 100;
  const near = all.filter((_, i) => i % 3 === 0).reduce((a, b) => a + b, 0);
  const times = Math.exp(Math.abs(evidence));
  const many = times >= 1000 ? "more than 1,000" : `about ${times < 10 ? Math.round(times) : Math.round(times / 5) * 5}`;
  const than = evidence > 0 ? "likelier from an engine user than from an honest player" : "likelier from an honest player than from an engine user";
  return {
    name: "Squads, every pick",
    evidence,
    games: xs.length,
    moves,
    from: Math.min(...xs.map((m) => m.at)),
    to: Math.max(...xs.map((m) => m.at)),
    said: `In ${xs.length} Squads matches, ${near} of ${moves} picks were the engine's best or as good: ${times < 2 ? "that fits an honest player as well as an engine user" : `${many} times ${than}`}.`,
  };
}
