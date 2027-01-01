/**
 * 1 v 1's quick moves as a reading (Jan 1, 2027; docs/decisions/2027-01-01-quick-move-prices.md): do the moves somebody makes within a few
 * seconds fit a much weaker player better than one of their own level? Somebody who copies an engine by hand has no time to on those.
 * Logged only, for the full file: no level, case or result reads it. Pure: no database, no clock.
 */
import { FAIRPLAY } from "@chessroyale/core";
import type { DuelGameInput, DuelMove, DuelSettings } from "./duel-fairplay.ts";

/** What the quick moves say (the full file's `Reading`). */
export interface QuickReading {
  name: string;
  /** The natural log of how much likelier these moves are from the much weaker player than from one of their level (below 0 speaks for them). */
  evidence: number;
  games: number;
  moves: number;
  from: number;
  to: number;
  said: string;
}

/** Whether a move is a quick one: made within `maxMs` with more than `leftMs` on the clock, and a choice. */
export const isQuick = (m: Pick<DuelMove, "thinkMs" | "clockMs" | "legal">, d: DuelSettings = FAIRPLAY.duel): boolean =>
  m.legal > 1 && m.thinkMs > 0 && m.thinkMs <= d.quick.maxMs && (m.clockMs ?? 0) > d.quick.leftMs;

/** The lower level a side's quick moves are priced at (null: below Maia's range, so none are). */
export const quickLow = (level: number, d: DuelSettings = FAIRPLAY.duel): number | null => (level - d.quick.below >= d.human.levelMin ? level - d.quick.below : null);

/**
 * Whether the level a game is read at says who they are: at most `over` above their rating going in. A new account is read at the top of a
 * wide range (1500 ± 350 as 2200), so an honest beginner's moves would "fit a much weaker player" than that.
 */
export const quickKnown = (level: number | null | undefined, rating: number | null | undefined, d: DuelSettings = FAIRPLAY.duel): boolean =>
  typeof level === "number" && typeof rating === "number" && level - rating <= d.quick.over;

/** One quick move: the log of how much better it fits the weaker player (one move in 20 anybody's, as it was measured). */
const weight = (m: DuelMove): number => Math.log((0.95 * m.humanLow! + 0.05 / m.legal) / (0.95 * m.humanPlayed! + 0.05 / m.legal));

/**
 * The reading over some games (null: too few quick moves priced). Its evidence is shrunk by how much honest people of one level differ
 * (`people`), so it levels off however many moves there are. It sees big gaps alone, and nothing in a program that plays by itself. Bullet and
 * an account whose level isn't known yet (quickKnown) aren't read: it was measured on settled blitz and rapid players.
 */
export function duelQuick(games: readonly DuelGameInput[], d: DuelSettings = FAIRPLAY.duel): QuickReading | null {
  const read = games
    .filter((g) => g.low !== undefined && g.speed !== "bullet" && quickKnown(g.level, g.rating, d))
    .map((g) => ({ at: g.at, w: g.moves.filter((m) => isQuick(m, d) && m.humanLow !== undefined && m.humanPlayed !== undefined).map(weight) }))
    .filter((g) => g.w.length);
  const w = read.flatMap((g) => g.w);
  if (read.length < d.quick.games || w.length < d.quick.least) return null;
  const evidence = Math.round((100 * w.reduce((a, b) => a + b, 0)) / (1 + w.length * (d.quick.people / d.quick.move) ** 2)) / 100;
  const fit = evidence > 1 ? "fit a much weaker player better than one of their level" : evidence < -1 ? "fit a player of their level" : "don't say either way";
  const ats = read.map((g) => g.at);
  return {
    name: "1 v 1, quick moves",
    evidence,
    games: read.length,
    moves: w.length,
    from: Math.min(...ats),
    to: Math.max(...ats),
    said: `The ${w.length} moves they made within ${d.quick.maxMs / 1000} seconds, in ${read.length} games, ${fit}.`,
  };
}
