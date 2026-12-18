/**
 * The silent pool's rules (HunChess AntiCheat, Dec 2; FAIRPLAY.anticheat; reports/anticheat-pool.md). Each mode's detection keeps its own
 * measured bars: ranked 1 v 1's review level pools (server fairplay-duel.ts), the crowd's (50 v 50, raids, Squads) ban level pools and its
 * review goes to a person (server fairplay.ts). A pooled player is matched only with other pooled players or residents, never told, their
 * games deep-checked first; then either the lock (any mode's pooling: pooled until a person removes them; a person reviews them for a ban)
 * or an automatic release by the rule of the mode that pooled them (1 v 1's here, the crowd's "Looks human now" in fairplay.ts). A pooling
 * within `againDays` of a release goes to a person instead of releasing on its own. Pure: the server keeps the pool's rows (server
 * fairplay-pool.ts), the simulation reads the same rules.
 */
import { FAIRPLAY } from "@chessroyale/core";
import { duelLevel, duelSkip, type DuelGameInput, type DuelSettings, type DuelVerdict } from "./duel-fairplay.ts";

export type AntiCheatSettings = typeof FAIRPLAY.anticheat;

/** Whether a pooling now is a second one (within `againDays` of their last release: anyone's), which a person decides instead. */
export const pooledAgain = (lastRelease: number | null, now: number, s: AntiCheatSettings = FAIRPLAY.anticheat): boolean =>
  lastRelease !== null && now - lastRelease <= s.againDays * 86_400_000;

/**
 * 1 v 1's settings with the review bars at `times` (the lock: FAIRPLAY.anticheat.lockTimes): the fast path's one game and two, the games'
 * review, the 2nd/3rd check's review (the #1155 review's M1: without it a player it pooled at its review bar was locked as soon as their
 * pool games read that bar again), and past Maia's range the review's and the deep check's starting bars. Their steps per game stay as they
 * are, so past Maia's range the lock over k games is 2 × start + step × (k − 1): 1.43 times the review bar at 10 games, not 2 (the #1139
 * review's m3). That is the rule the pool sim measured (reports/anticheat-pool.md: 48% of engine users past Maia's range locked, 0 honest
 * players). The watch bars stay, and hard finds and timing never flag. The slow total isn't read (reports/anticheat-pool.md).
 */
export function duelLockSettings(times: number = FAIRPLAY.anticheat.lockTimes, d: DuelSettings = FAIRPLAY.duel): DuelSettings {
  return {
    ...d,
    fast: { ...d.fast, one: d.fast.one * times, two: d.fast.two * times },
    levels: { ...d.levels, review: d.levels.review * times },
    second: { ...d.second, review: d.second.review * times },
    above: { ...d.above, review: { ...d.above.review, start: d.above.review.start * times }, deep: { ...d.above.deep, start: d.above.deep.start * times } },
    // (The lock reads the window only, as before the slow total: the pool sim with the lock on the longer run locked 306 of 525
    // engine-prepared players, from 118, for 3 points more of those who carry on the same there. The slow total pools; it doesn't lock. Dec 3.)
    slow: { ...d.slow, games: d.windowGames },
  } as DuelSettings;
}

/** A pooled player's place in the pool. */
export interface PoolState {
  /** Pooled within `againDays` of a release: a person decides, never an automatic release. */
  again: boolean;
  /** Locked: pooled until a person removes them; their own moves are no longer scored. */
  locked: boolean;
  /** The detection that pooled them: only 1 v 1's pooling is released by its pool games (null: a person decides; "crowd": the crowd's rule). */
  mode: "1v1" | "crowd" | null;
}

/** What a pooled player's pool games say: the lock, a release, or nothing yet; with the reads behind it (the case page shows them). */
export interface PoolRead {
  action: "none" | "lock" | "release";
  why: string;
  /** The lock's read: their pool games at `lockTimes` times the review bars. */
  lock: DuelVerdict | null;
  /** The release's read: the newest `release.games` solid pool games (enough counted moves, the deep check's read). */
  clean: DuelVerdict | null;
  /** Pool games read, those solid enough for the release, those passed over (short, or the deep check gave up), and those the deep check still means to read. */
  games: number;
  solid: number;
  short: number;
  waitingDeep: number;
}

const counted = (g: Pick<DuelGameInput, "moves">) => g.moves.filter((m) => duelSkip(m) === null).length;

/**
 * A pooled player's ranked 1 v 1 pool games read again (after each pool game is checked; the same rules the pool sim ran). `games`: their
 * games since they were pooled (any order; the lock reads the newest `duel.windowGames`, the release as many as it needs); `rating`: their 1 v
 * 1 rating when pooled (the pool sim: the live one made no difference, and the one a release restores is the simpler to keep); `pricing`:
 * their pool games still waiting for Maia's prices (the release waits). The lock reads 1 v 1's last `windowDays`; the release reads every
 * pool game given, however old (the delta review's D1: at 68% short sides, ten solid games take about 31 pool games).
 *   - Locked already: nothing (a person decides).
 *   - **The lock** (any mode's pooling): the games at `lockTimes` times the review bars reach review.
 *   - **The release** (1 v 1's pooling, not a second one): the newest `release.games` solid games (each with `release.minCounted` counted
 *     moves and the deep check's read) are below watch together at today's bars, and nothing waits for prices or the deep check. Short
 *     games (fewer counted moves: a resignation, a quick loss, a game the deep check gave up on) are passed over, never counted and never
 *     in the way (the #1139 review's M2: one short game among the newest 10 used to start the count again). A resigning gamer still never
 *     gets there, and the lock still reads every game.
 */
export function poolRead(games: readonly DuelGameInput[], rating: number | null, now: number, pool: PoolState, pricing = 0, s: AntiCheatSettings = FAIRPLAY.anticheat, d: DuelSettings = FAIRPLAY.duel): PoolRead {
  const newest = [...games].sort((a, b) => b.at - a.at);
  const base = { lock: null, clean: null, games: newest.length, solid: 0, short: 0, waitingDeep: 0 };
  if (pool.locked) return { ...base, action: "none", why: "locked: a person decides" };
  const lock = duelLevel(newest, rating, now, duelLockSettings(s.lockTimes, d));
  if (lock.level === "review") return { ...base, lock, action: "lock", why: `locked in the pool (${s.lockTimes} times the review bars): ${lock.reasons.join("; ")}` };
  const long = (g: DuelGameInput) => counted(g) >= s.release.minCounted;
  const window = newest.filter((g) => long(g) && !!g.deep?.length).slice(0, s.release.games);
  const waitingDeep = newest.filter((g) => long(g) && !g.deep?.length && g.deepWait).length;
  const out = { ...base, lock, solid: window.length, short: newest.filter((g) => !long(g) || (!g.deep?.length && !g.deepWait)).length, waitingDeep };
  if (pool.mode !== "1v1") return { ...out, action: "none", why: pool.mode === "crowd" ? "pooled by the crowd: its own release" : "a person decides" };
  if (pool.again) return { ...out, action: "none", why: "pooled again within " + s.againDays + " days of a release: a person decides" };
  if (window.length < s.release.games) return { ...out, action: "none", why: `${window.length} of ${s.release.games} solid pool games` };
  if (waitingDeep) return { ...out, action: "none", why: "pool games waiting for the deep check" };
  if (pricing) return { ...out, action: "none", why: "pool games waiting for prices" };
  // (Every solid pool game since the pooling, however old: a pooled player who plays less than about a ranked game a day must still get
  // out (the delta review's D1). The lock above keeps 1 v 1's `windowDays`.)
  const clean = duelLevel(window, rating, now, { ...d, windowGames: s.release.games, windowDays: Infinity } as DuelSettings);
  if (clean.level !== "none") return { ...out, clean, action: "none", why: `pool games at ${clean.level}` };
  return { ...out, clean, action: "release", why: `released: ${s.release.games} clean pool games` };
}
