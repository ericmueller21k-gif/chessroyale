/**
 * What a player's record decides (HunChess AntiCheat, Dec 2; FAIRPLAY.anticheat; reports/anticheat-pool.md): one record per player across
 * modes, each mode read by its own measured bars, the strongest outcome taken. Outcomes: none, watch, the silent pool (matched only with
 * other pooled players or residents, never told, their games deep-checked first), then either the lock (pooled until a person removes
 * them; a person reviews them for a ban) or an automatic release after clean pool games. A pooling within `againDays` of a release goes to
 * a person instead of releasing on its own. Pure: the server keeps the pool's rows (server fairplay.ts), the simulation reads the same rules.
 */
import { FAIRPLAY } from "@chessroyale/core";
import { duelLevel, duelSkip, type DuelGameInput, type DuelLevel, type DuelSettings, type DuelVerdict } from "./duel-fairplay.ts";
import type { FairLevel } from "./fairplay.ts";
import type { AcMode } from "./record.ts";

export type AntiCheatSettings = typeof FAIRPLAY.anticheat;

/** A player's outcome from one mode, or across them: nothing, a watch, a person's review (the crowd's review level), the pool. */
export type AcOutcome = "none" | "watch" | "review" | "pool";
const RANK: Record<AcOutcome, number> = { none: 0, watch: 1, review: 2, pool: 3 };

/**
 * What one mode's level asks for. Ranked 1 v 1's review level pools (the pool sim's design: "a review verdict pools them"); the crowd's
 * (50 v 50, raids, Squads) ban level pools, as it has since Nov 10, and its review level goes to a person, as today.
 */
export function modeOutcome(mode: AcMode, level: DuelLevel | FairLevel): AcOutcome {
  if (level === "none" || level === "watch") return level;
  if (mode === "1v1") return "pool";
  return level === "ban" ? "pool" : "review";
}

/** The strongest of several modes' outcomes (one record per player). */
export const strongest = (outcomes: readonly AcOutcome[]): AcOutcome => outcomes.reduce<AcOutcome>((a, b) => (RANK[b] > RANK[a] ? b : a), "none");

/** Whether a pooling now is a second one (within `againDays` of their last release: anyone's), which a person decides instead. */
export const pooledAgain = (lastRelease: number | null, now: number, s: AntiCheatSettings = FAIRPLAY.anticheat): boolean =>
  lastRelease !== null && now - lastRelease <= s.againDays * 86_400_000;

/**
 * 1 v 1's settings with the review bars at `times` (the lock: FAIRPLAY.anticheat.lockTimes): the fast path's one game and two, the games'
 * review, and past Maia's range the review's and the deep check's starting bars (their steps as they are). The watch bars stay.
 */
export function duelLockSettings(times: number = FAIRPLAY.anticheat.lockTimes, d: DuelSettings = FAIRPLAY.duel): DuelSettings {
  return {
    ...d,
    fast: { ...d.fast, one: d.fast.one * times, two: d.fast.two * times },
    levels: { ...d.levels, review: d.levels.review * times },
    above: { ...d.above, review: { ...d.above.review, start: d.above.review.start * times }, deep: { ...d.above.deep, start: d.above.deep.start * times } },
  } as DuelSettings;
}

/** A pooled player's place in the pool. */
export interface PoolState {
  /** Pooled within `againDays` of a release: a person decides, never an automatic release. */
  again: boolean;
  /** Locked: pooled until a person removes them; their own moves are no longer scored. */
  locked: boolean;
}

/** What a pooled player's pool games say: the lock, a release, or nothing yet; with the reads behind it (the case page shows them). */
export interface PoolRead {
  action: "none" | "lock" | "release";
  why: string;
  /** The lock's read: their pool games at `lockTimes` times the review bars. */
  lock: DuelVerdict | null;
  /** The release's read: the newest `release.games` pool games, when each is solid (enough counted moves, the deep check's read). */
  clean: DuelVerdict | null;
  /** Pool games read, those solid enough for the release, and those still waiting for the deep check. */
  games: number;
  solid: number;
  waitingDeep: number;
}

const counted = (g: Pick<DuelGameInput, "moves">) => g.moves.filter((m) => duelSkip(m) === null).length;

/**
 * A pooled player's ranked 1 v 1 pool games read again (after each pool game is checked; the same rules the pool sim ran). `games`: their
 * games since they were pooled (any order); `rating`: their 1 v 1 rating when pooled (the pool sim: the live one made no difference, and
 * the one a release restores is the simpler to keep); `pricing`: their pool games still waiting for Maia's prices (the release waits).
 *   - Locked already: nothing (a person decides).
 *   - **The lock:** the games at `lockTimes` times the review bars reach review.
 *   - **The release** (not a second pooling): the newest `release.games` each have `release.minCounted` counted moves and the deep check's
 *     read, nothing waits for prices, and together they're below watch at today's bars.
 */
export function poolRead(games: readonly DuelGameInput[], rating: number | null, now: number, pool: PoolState, pricing = 0, s: AntiCheatSettings = FAIRPLAY.anticheat, d: DuelSettings = FAIRPLAY.duel): PoolRead {
  const newest = [...games].sort((a, b) => b.at - a.at);
  const base = { lock: null, clean: null, games: newest.length, solid: 0, waitingDeep: 0 };
  if (pool.locked) return { ...base, action: "none", why: "locked: a person decides" };
  const lock = duelLevel(newest, rating, now, duelLockSettings(s.lockTimes, d));
  if (lock.level === "review") return { ...base, lock, action: "lock", why: `locked in the pool (${s.lockTimes} times the review bars): ${lock.reasons.join("; ")}` };
  const window = newest.slice(0, s.release.games);
  const solid = window.filter((g) => counted(g) >= s.release.minCounted && !!g.deep?.length).length;
  const waitingDeep = window.filter((g) => counted(g) >= s.release.minCounted && !g.deep?.length).length;
  const out = { ...base, lock, solid, waitingDeep };
  if (pool.again) return { ...out, action: "none", why: "pooled again within " + s.againDays + " days of a release: a person decides" };
  if (window.length < s.release.games || solid < s.release.games) return { ...out, action: "none", why: `${solid} of ${s.release.games} solid pool games` };
  if (pricing) return { ...out, action: "none", why: "pool games waiting for prices" };
  const clean = duelLevel(window, rating, now, d);
  if (clean.level !== "none") return { ...out, clean, action: "none", why: `pool games at ${clean.level}` };
  return { ...out, clean, action: "release", why: `released: ${s.release.games} clean pool games` };
}
