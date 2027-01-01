/**
 * The silent pool's rules as they were from Dec 2, 2026 until Jan 2027, for the simulations that compare the live ones with them: the lock at
 * 2 times 1 v 1's review bars, the release after ten solid pool games clean together, and no guard on a game's first moves.
 */
import { FAIRPLAY } from "@chessroyale/core";
import { duelLevel, duelSkip, type DuelGameInput, type DuelSettings, type DuelVerdict, type PoolState } from "@chessroyale/anticheat";

export const BEFORE = { lockTimes: 2, release: { games: 10, minCounted: 12 }, againDays: FAIRPLAY.anticheat.againDays };
export type BeforeSettings = typeof BEFORE;
/** 1 v 1's settings without the guard (a game's first moves can make a review by themselves). */
export const NO_GUARD = { ...FAIRPLAY.duel, guard: { after: 0, evidence: 0 } } as unknown as DuelSettings;

/** 1 v 1's settings with the review bars at `times`. */
export function duelLockSettings(times: number = BEFORE.lockTimes, d: DuelSettings = NO_GUARD): DuelSettings {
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

export interface BeforeRead {
  action: "none" | "lock" | "release";
  why: string;
  lock: DuelVerdict | null;
  clean: DuelVerdict | null;
  games: number;
  solid: number;
  short: number;
  waitingDeep: number;
}

const counted = (g: Pick<DuelGameInput, "moves">) => g.moves.filter((m) => duelSkip(m) === null).length;

/** What a stay in the pool said then: the lock at `lockTimes` times the review bars, or the newest ten solid games clean together. */
export function poolReadBefore(games: readonly DuelGameInput[], rating: number | null, now: number, pool: PoolState, pricing = 0, s: BeforeSettings = BEFORE, d: DuelSettings = NO_GUARD): BeforeRead {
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
