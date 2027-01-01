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
import { duelLevel, duelSaid, duelSkip, type DuelGameInput, type DuelMove, type DuelSettings } from "./duel-fairplay.ts";

export type AntiCheatSettings = typeof FAIRPLAY.anticheat;

/** Whether a pooling now is a second one (within `againDays` of their last release: anyone's), which a person decides instead. */
export const pooledAgain = (lastRelease: number | null, now: number, s: AntiCheatSettings = FAIRPLAY.anticheat): boolean =>
  lastRelease !== null && now - lastRelease <= s.againDays * 86_400_000;

/**
 * What some games' counted, priced moves (the deep check's where it read a game) say about who played them, each a log-likelihood ratio,
 * read as a review reads them (duelSaid). `person`: the person over the likeliest of three engine users, on `release.engine.share` of the moves, on
 * every move of `release.engine.some` of the games, or its 2nd or 3rd choice on that share. `engine`: an engine on `lock.share` of the
 * moves over the person. `after`: each game without its first so many counted moves. `games`: those with a move read.
 */
export interface PoolSays {
  games: number;
  moves: number;
  person: number;
  engine: number;
}
export function poolSays(games: readonly DuelGameInput[], after = 0, s: AntiCheatSettings = FAIRPLAY.anticheat, d: DuelSettings = FAIRPLAY.duel): PoolSays {
  const e = s.release.engine;
  const sum = { games: 0, moves: 0, share: 0, some: 0, other: 0, engine: 0 };
  for (const g of games) {
    const moves = duelSaid(g.deep?.length ? { ...g, moves: g.deep } : g, after, d);
    if (moves.length) sum.games++;
    sum.moves += moves.length;
    let every = 0;
    for (const m of moves) {
      sum.share -= Math.log(1 - e.share + e.share * m.first);
      sum.other -= Math.log(1 - e.share + e.share * m.other);
      sum.engine += Math.log(1 - s.lock.share + s.lock.share * m.first);
      every += Math.log(m.first);
    }
    if (moves.length) sum.some -= Math.log(1 - e.some + e.some * Math.exp(Math.min(every, 300)));
  }
  return { games: sum.games, moves: sum.moves, person: round2(Math.min(sum.share, sum.some, sum.other)), engine: round2(sum.engine) };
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
  /** The lock's read (the last `windowDays`), and its later moves' alone. */
  lock: { all: PoolSays; later: PoolSays } | null;
  /** The release's read: whole games, and their later moves alone. */
  release: { all: PoolSays; later: PoolSays } | null;
}

const round2 = (x: number) => Math.round(x * 100) / 100;

/**
 * A pooled player's ranked 1 v 1 pool games read again (after each pool game is checked; the same rules the pool sim runs). `games`: their
 * games since they were pooled (any order, however old: a player who plays rarely still gets out); `rating`: their 1 v 1 rating when pooled;
 * `pricing`: their pool games still waiting for Maia's prices (the release waits).
 *   - Locked already: nothing (a person decides).
 *   - **The lock** (any mode's pooling; `s.lock`): an engine on nearly every move, over their games of 1 v 1's last `windowDays`.
 *   - **The release** (1 v 1's pooling, not a second one; `s.release`): a person's moves and not an engine's, below watch together.
 */
export function poolRead(games: readonly DuelGameInput[], rating: number | null, now: number, pool: PoolState, pricing = 0, s: AntiCheatSettings = FAIRPLAY.anticheat, d: DuelSettings = FAIRPLAY.duel): PoolRead {
  const newest = [...games].sort((a, b) => b.at - a.at);
  const none = { action: "none" as const, games: newest.length, readable: 0, waitingDeep: 0, lock: null, release: null };
  if (pool.locked) return { ...none, why: "locked: a person decides" };
  const L = s.lock;
  const R = s.release;
  const recent = newest.filter((g) => g.at > now - d.windowDays * 86_400_000);
  const lock = { all: poolSays(recent, 0, s, d), later: poolSays(recent, L.after, s, d) };
  const release = { all: poolSays(newest, 0, s, d), later: poolSays(newest, R.after, s, d) };
  const waitingDeep = newest.filter((g) => !g.deep?.length && g.deepWait).length;
  const out = { ...none, readable: release.all.games, waitingDeep, lock, release };
  if (lock.all.games >= L.games && lock.all.engine >= L.evidence && lock.later.engine >= L.later)
    return { ...out, action: "lock", why: `locked in the pool: an engine on nearly every move, evidence ${lock.all.engine} over ${lock.all.moves} moves of ${lock.all.games} pool games, ${lock.later.engine} of it after each game's first ${L.after} (the bars ${L.evidence} and ${L.later})` };
  if (pool.mode !== "1v1") return { ...out, why: pool.mode === "crowd" ? "pooled by the crowd: its own release" : "a person decides" };
  if (pool.again) return { ...out, why: `pooled again within ${s.againDays} days of a release: a person decides` };
  if (out.readable < R.games || release.all.moves < R.moves) return { ...out, why: `${out.readable} of ${R.games} pool games and ${release.all.moves} of ${R.moves} moves read` };
  if (waitingDeep) return { ...out, why: "pool games waiting for the deep check" };
  if (pricing) return { ...out, why: "pool games waiting for prices" };
  const clean = (gs: readonly DuelGameInput[]) => duelLevel(gs, rating, now, { ...d, windowGames: gs.length, windowDays: Infinity } as DuelSettings).level === "none";
  const all = release.all.person >= R.evidence && clean(newest);
  const later = !all && release.later.moves >= R.moves && release.later.person >= R.later && clean(newest.map((g) => without(g, R.after)));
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
