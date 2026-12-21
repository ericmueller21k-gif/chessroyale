/**
 * The token maze's balance sim: the parts the maze's rules leave to a real player (docs/areas/dungeon-tokens.md; the brief:
 * director-notes `notes/briefs/maze-balance.md`). A fight's result and a match's challenges come from chess, so they're modeled here from
 * the player's rating and the minion's Maia rating; everything else is the game's own code (state.ts, rules.ts, challenges.ts).
 */
import { DUNGEON_TOKENS, MATCH_CHALLENGES, pickChallenges, type ChallengeId, type ChallengePiece } from "@chessroyale/core";
import { groupOf, type Place } from "../../../app/src/dungeon-tokens/rules.ts";
import type { Token } from "../../../app/src/dungeon-tokens/state.ts";
import { mainOrder } from "./bestline.ts";

/** The Elo expected score of `a` against `b`. */
export const eloScore = (a: number, b: number): number => 1 / (1 + 10 ** ((b - a) / 400));

/**
 * Draws, by the share of games between players of about this strength (lichess blitz at 800 to 1600: about 4 to 6%). A draw in the maze is
 * a loss (state.ts `settle`), so it comes off the win's share: a win is the expected score less half the draws.
 */
export const DRAWS = 0.05;
/** The chance a player of `rating` beats a minion at `maia` (a draw counts as a loss in the maze). */
export function winChance(rating: number, maia: number, draws = DRAWS): number {
  const e = eloScore(rating, maia);
  // (Draws can't be more than twice the smaller side's share.)
  const d = Math.min(draws, 2 * Math.min(e, 1 - e));
  return Math.max(0, e - d / 2);
}

/**
 * Each challenge's chance of being done in a match the player wins, at an even match (`even`), and how much easier it gets per 400 points
 * the player is above the minion (`slope`, on the log-odds). There's no game data yet (the kit landed Dec 18 and no match has been played
 * with it), so these are estimates from the kind of challenge, for a player who knows the three and tries for them:
 * - Done in nearly every game by trying: moving one piece twice in a row (0.98), three times (0.85), losing a piece (0.95), castling (0.92).
 * - Common in a win: three checks (0.80), two pawn captures (0.75), their queen taken (0.60).
 * - Need the game to go long or one-sided: six pawns, both rooks, both bishops, both knights (0.40 to 0.50), a promotion (0.30), a win
 *   in 30 moves (0.45).
 * - Need luck or a big edge: en passant (0.10: the chance has to come up), winning without moving your queen (0.15), losing your queen
 *   and still winning (0.25).
 * The slope is steeper for the ones a weaker opponent gives away (captures, a quick win, the queen ones).
 */
export const CHALLENGE_ODDS: Readonly<Record<ChallengeId, { even: number; slope: number }>> = {
  "lose-piece": { even: 0.95, slope: 0 },
  castle: { even: 0.92, slope: 0.3 },
  "same-piece-2": { even: 0.98, slope: 0 },
  checks: { even: 0.8, slope: 0.5 },
  "pawn-captures": { even: 0.75, slope: 0.4 },
  "capture-pawns": { even: 0.45, slope: 0.8 },
  "capture-rooks": { even: 0.4, slope: 0.8 },
  "capture-bishops": { even: 0.5, slope: 0.8 },
  "capture-knights": { even: 0.5, slope: 0.8 },
  "capture-queen": { even: 0.6, slope: 0.8 },
  "same-piece-3": { even: 0.85, slope: 0.3 },
  promote: { even: 0.3, slope: 0.6 },
  "en-passant": { even: 0.1, slope: 0.2 },
  "queen-stays": { even: 0.15, slope: 1 },
  "quick-win": { even: 0.45, slope: 0.8 },
  "lose-queen": { even: 0.25, slope: 1 },
};
const logit = (p: number) => Math.log(p / (1 - p));
const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));
/** A challenge's chance in a won match, `gap` the player's rating less the minion's; `scale` moves every chance's odds (1: as estimated). */
export function challengeChance(id: ChallengeId, gap: number, scale = 1): number {
  const o = CHALLENGE_ODDS[id];
  return sigmoid(logit(o.even) + o.slope * (gap / 400) + Math.log(scale));
}

const TOKEN_OF: Record<ChallengePiece, Token> = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen" };

/**
 * A won match's rewards: its three challenges as the real kit deals them (`pickChallenges`), each done by `challengeChance`, paid by the
 * real reward table (`MATCH_CHALLENGES`) and its rules (a match is cleared only with the mandatory one done, when `clearNeedsMandatory`;
 * pieces are paid only when cleared, when `payOnlyWhenCleared`). `mult` multiplies every reward (the sweeps; 1 is the table).
 */
export function matchRewards(seed: number, gap: number, rng: () => number, o: { scale?: number; mult?: number } = {}): { tokens: Partial<Record<Token, number>>; cleared: boolean; done: number } {
  const list = pickChallenges(seed);
  const done = list.map((c) => rng() < challengeChance(c.id, gap, o.scale ?? 1));
  const cleared = !MATCH_CHALLENGES.clearNeedsMandatory || list.every((c, i) => !c.mandatory || done[i]);
  const tokens: Partial<Record<Token, number>> = {};
  if (cleared || !MATCH_CHALLENGES.payOnlyWhenCleared)
    list.forEach((c, i) => {
      if (!done[i]) return;
      const t = TOKEN_OF[c.reward.piece];
      tokens[t] = (tokens[t] ?? 0) + c.reward.count * (o.mult ?? 1);
    });
  return { tokens, cleared, done: done.filter(Boolean).length };
}

/** A present's expected tokens (its real odds): what it gives, less what a lost token takes (when you have one to lose). */
export function presentValue(presents = DUNGEON_TOKENS.presents): { gain: number; lose: number; trap: number; coal: number } {
  const total = presents.reduce((s, e) => s + e.weight, 0);
  let gain = 0;
  let lose = 0;
  let trap = 0;
  let coal = 0;
  for (const e of presents) {
    if (e.kind === "tokens") gain += (e.weight / total) * e.n;
    else if (e.kind === "lose") lose += e.weight / total;
    else if (e.kind === "trap") trap += e.weight / total;
    else coal += e.weight / total;
  }
  return { gain, lose, trap, coal };
}

/**
 * The settings a sweep varies, put on the real objects for its runs (the rules read `DUNGEON_TOKENS` and `MATCH_CHALLENGES` directly)
 * and put back after.
 */
export interface Knobs {
  start?: Record<Token, number | null>;
  presents?: (typeof DUNGEON_TOKENS)["presents"];
  roll?: Record<"knight" | "bishop" | "rook" | "queen" | "king", number>;
  lives?: number;
  stuck?: "any" | "held";
  outOfTokens?: "play" | "over";
}
export function withKnobs<T>(k: Knobs, fn: () => T): T {
  const s = DUNGEON_TOKENS as unknown as Record<string, unknown>;
  const keys = Object.keys(k) as (keyof Knobs)[];
  const old = keys.map((key) => s[key]);
  try {
    for (const key of keys) if (k[key] !== undefined) s[key] = k[key];
    return fn();
  } finally {
    keys.forEach((key, i) => (s[key] = old[i]));
  }
}

/**
 * The fights alone, worked out exactly: the chance a player who never runs out of tokens reaches the maze's boss, and beats him. Each main
 * fight (a pair's two boards as one: both must be won) is played until it's won, and a run ends at its `lives + 1`-th loss (state.ts
 * `settle`). Each board won at `winChance`.
 */
export function fightCap(p: Place, rating: number, lives: number = DUNGEON_TOKENS.lives): { reach: number; beat: number } {
  const chance = (id: string) => groupOf(p, p.minions.find((m) => m.id === id)!).reduce((x, m) => x * winChance(rating, m.maia), 1);
  const order = mainOrder(p);
  const boss = p.minions.find((m) => m.boss);
  const fights = order.filter((id) => id !== boss?.id).map(chance);
  // (dist[k]: the chance of having lost k fights so far and still going.)
  let dist = [1, ...Array<number>(lives).fill(0)];
  for (const q of fights) {
    const next = Array<number>(lives + 1).fill(0);
    for (let k = 0; k <= lives; k++) for (let j = 0; k + j <= lives; j++) next[k + j]! += dist[k]! * (1 - q) ** j * q;
    dist = next;
  }
  const qb = boss ? chance(boss.id) : 1;
  return { reach: dist.reduce((a, b) => a + b, 0), beat: dist.reduce((a, d, k) => a + d * (1 - (1 - qb) ** (lives - k + 1)), 0) };
}
