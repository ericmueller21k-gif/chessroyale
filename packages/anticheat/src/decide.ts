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
import { duelGameAbove, duelLevel, duelSaid, duelSkip, type DuelGameInput, type DuelMove, type DuelSettings, type DuelVerdict } from "./duel-fairplay.ts";
import { duelGameMoveOdds, duelGameUnread } from "./duel-odds.ts";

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
    // (The odds over games in a row never lock, at any bar: a player whose rating is too low for them stays too low in the pool, so the
    // same mistake would lock them. The review of Jan 1, 2027. An engine user stays in the pool either way.)
    odds: { ...d.odds, bars: [], mix: { ...d.odds.mix, bars: [] } },
  } as DuelSettings;
}

/**
 * What some games' counted, priced moves (the deep check's where it read a game) say about who played them, each a log-likelihood ratio,
 * read as a review reads them (duelSaid). `person`: the person over the likeliest of three engine users, on `release.engine.share` of the moves, on
 * every move of `release.engine.some` of the games, or its 2nd or 3rd choice on that share. `after`: each game without its first so many
 * counted moves. `games`: those with a move read.
 */
export interface PoolSays {
  games: number;
  moves: number;
  person: number;
}
export function poolSays(games: readonly DuelGameInput[], after = 0, s: AntiCheatSettings = FAIRPLAY.anticheat, d: DuelSettings = FAIRPLAY.duel): PoolSays {
  const e = s.release.engine;
  const sum = { games: 0, moves: 0, share: 0, some: 0, other: 0 };
  for (const g of games) {
    const moves = duelSaid(g.deep?.length ? { ...g, moves: g.deep } : g, after, d);
    if (moves.length) sum.games++;
    sum.moves += moves.length;
    let every = 0;
    for (const m of moves) {
      sum.share -= Math.log(1 - e.share + e.share * m.first);
      sum.other -= Math.log(1 - e.share + e.share * m.other);
      every += Math.log(m.first);
    }
    if (moves.length) sum.some -= Math.log(1 - e.some + e.some * Math.exp(Math.min(every, 300)));
  }
  return { games: sum.games, moves: sum.moves, person: round2(Math.min(sum.share, sum.some, sum.other)) };
}

/**
 * What some games say as the two-game rule reads them (duel-odds.ts; `release.odds`), by both its fits, the worse one counting. `person`: the
 * person over the likeliest of three engine users: on every move, on `release.engine.share` of them, and on every move of
 * `release.engine.some` of the games. `most`: the game nearest an engine's. `games`: those it reads; `counted`: their counted, priced moves.
 * `unread`: games with a move whose number is missing, which could hide an engine's game, so one holds this release (not the other).
 */
export interface PoolOdds {
  games: number;
  counted: number;
  person: number;
  most: number;
  unread: number;
}
export function poolOdds(games: readonly DuelGameInput[], s: AntiCheatSettings = FAIRPLAY.anticheat, d: DuelSettings = FAIRPLAY.duel): PoolOdds {
  const { share, some } = s.release.engine;
  const sum = (v: readonly number[]) => v.reduce((t, x) => t + x, 0);
  const out: PoolOdds = { games: 0, counted: 0, person: Infinity, most: -Infinity, unread: games.filter((g) => duelGameUnread(g, d) > 0).length };
  for (const g of games) if (!duelGameAbove(g, d)) out.counted += g.moves.filter((m) => m.human && duelSkip(m) === null).length;
  for (const fit of [d.odds.fit, d.odds.mix.fit]) {
    const read = games.flatMap((g) => { const v = duelGameMoveOdds(g, { ...d, odds: { ...d.odds, fit } } as DuelSettings); return v ? [v] : []; });
    const every = read.map(sum);
    out.games = read.length;
    out.most = Math.max(out.most, ...every);
    out.person = Math.min(out.person, -sum(every), -sum(read.flat().map((x) => Math.log(1 - share + share * Math.exp(x)))), -sum(every.map((x) => Math.log(1 - some + some * Math.exp(Math.min(x, 300))))));
  }
  return out;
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

/** What a pooled player's pool games say: the lock, a release, or nothing yet; with the numbers behind it (the case page shows them). */
export interface PoolRead {
  action: "none" | "lock" | "release";
  why: string;
  /** Pool games read, and those with a counted move read. */
  games: number;
  readable: number;
  /** Games the deep check still means to read (the release waits). */
  waitingDeep: number;
  /** The level at the lock's bars, and the games it's over. */
  lock: DuelVerdict | null;
  /** The release's read: whole games, and their later moves alone. */
  release: { all: PoolSays; later: PoolSays } | null;
}

const round2 = (x: number) => Math.round(x * 100) / 100;

/**
 * A pooled player's ranked 1 v 1 pool games read again (after each pool game is checked; the same rules the pool sim runs). `games`: their
 * games since they were pooled (any order, however old: a player who plays rarely still gets out); `rating`: their 1 v 1 rating when pooled;
 * `pricing`: their pool games still waiting for Maia's prices (the release waits).
 *   - Locked already: nothing (a person decides).
 *   - **The lock** (any mode's pooling): past 1 v 1's review bars at `lockTimes` over their newest games: locked.
 *   - **The release** (1 v 1's pooling, not a second one; `s.release`): a person's moves and not an engine's, below watch together; or
 *     their newest `release.long.games` long games below watch together; or, with `release.odds.on`, the two-game rule's reading of them
 *     (poolOdds) says a person's, below watch together.
 */
export function poolRead(games: readonly DuelGameInput[], rating: number | null, now: number, pool: PoolState, pricing = 0, s: AntiCheatSettings = FAIRPLAY.anticheat, d: DuelSettings = FAIRPLAY.duel): PoolRead {
  const newest = [...games].sort((a, b) => b.at - a.at);
  const none = { action: "none" as const, games: newest.length, readable: 0, waitingDeep: 0, lock: null, release: null };
  if (pool.locked) return { ...none, why: "locked: a person decides" };
  const R = s.release;
  const lock = duelLevel(newest, rating, now, duelLockSettings(s.lockTimes, d));
  const release = { all: poolSays(newest, 0, s, d), later: poolSays(newest, R.after, s, d) };
  const waitingDeep = newest.filter((g) => !g.deep?.length && g.deepWait).length;
  const out = { ...none, readable: release.all.games, waitingDeep, lock, release };
  if (lock.level === "review") return { ...out, action: "lock", why: `locked in the pool (${s.lockTimes} times the review bars): ${lock.reasons.join("; ")}` };
  if (pool.mode !== "1v1") return { ...out, why: pool.mode === "crowd" ? "pooled by the crowd: its own release" : "a person decides" };
  if (pool.again) return { ...out, why: `pooled again within ${s.againDays} days of a release: a person decides` };
  const few = out.readable < R.games || release.all.moves < R.moves;
  const odds = R.odds.on ? poolOdds(newest, s, d) : null;
  const persons = odds !== null && !odds.unread && odds.games >= R.odds.games && odds.counted >= R.odds.counted && odds.person >= R.odds.evidence && odds.most <= R.odds.most;
  if (few && !persons) return { ...out, why: `${out.readable} of ${R.games} pool games and ${release.all.moves} of ${R.moves} moves read` };
  if (waitingDeep) return { ...out, why: "pool games waiting for the deep check" };
  if (pricing) return { ...out, why: "pool games waiting for prices" };
  const clean = (gs: readonly DuelGameInput[]) => duelLevel(gs, rating, now, { ...d, windowGames: gs.length, windowDays: Infinity } as DuelSettings).level === "none";
  const all = !few && release.all.person >= R.evidence && clean(newest);
  const later = !few && !all && release.later.moves >= R.moves && release.later.person >= R.later && clean(newest.map((g) => without(g, R.after)));
  const long = newest.filter((g) => (g.deep ?? []).filter((m) => duelSkip(m) === null).length >= R.long.minCounted).slice(0, R.long.games);
  if (!few && !all && !later && long.length >= R.long.games && clean(long)) return { ...out, action: "release", why: `released: the newest ${long.length} long pool games clean together` };
  if (!all && !later && persons && clean(newest)) return { ...out, action: "release", why: `released: ${odds!.games} pool games, a person's moves by the games-in-a-row reading (evidence ${round2(odds!.person)}, no game past ${round2(odds!.most)})` };
  if (!all && !later) return { ...out, why: `${out.readable} pool games: not clearly a person's yet` };
  const by = all ? release.all : release.later;
  return { ...out, action: "release", why: `released: ${by.games} clean pool games, a person's moves (evidence ${by.person} over ${by.moves} moves${all ? "" : ` after each game's first ${R.after}`})` };
}

/** A game without its first `n` counted moves (the devices' and the deep check's each). */
function without(g: DuelGameInput, n: number): DuelGameInput {
  const cut = (ms: readonly DuelMove[]) => {
    const skip = new Set(ms.filter((m) => duelSkip(m) === null).slice(0, n));
    return ms.filter((m) => !skip.has(m));
  };
  return { ...g, moves: cut(g.moves), ...(g.deep ? { deep: cut(g.deep) } : {}) };
}
