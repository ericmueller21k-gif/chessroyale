import { RATING_CURVE } from "./rating-curve.ts";
import { EST_RATING } from "./settings.ts";

/**
 * An engine-based rating estimate from a player's move losses. It isn't a real
 * Elo (games aren't played out): it asks which Stockfish UCI_Elo setting loses
 * the same points per move on positions like these (see RATING_CURVE), so it
 * sits on Stockfish's CCRL-anchored scale. With few moves it's pulled toward
 * PRIOR_RATING and firms up as moves come in.
 */

export const PRIOR_RATING = 1500;
/** How many "average" moves the estimate starts with. */
const PRIOR_MOVES = 8;
const MIN_RATING = 400;
const MAX_RATING = 3400;

/** Moves needed before a rating is shown. */
export const RATING_MIN_MOVES = 3;

type Curve = typeof RATING_CURVE;
/*
 * A curve's points sorted by rating, and the prior's loss, worked out once per curve: standings estimate every
 * player's rating, the screens ask for standings on every redraw, and a Crowd lobby has 100 players (re-sorting the
 * curve 51 times per player made a Crowd match drop frames from its fourth move: .claude/LESSONS.md, "Lag that grows
 * with the match").
 */
const sortedCurves = new WeakMap<Curve, { elo: number; y: number }[]>();
const priors = new WeakMap<Curve, number>();

/** The rating whose expected loss per move is `meanLoss` (interpolated on log loss, extrapolated past the ends). */
export function ratingForLoss(meanLoss: number, curve = RATING_CURVE): number {
  let pts = sortedCurves.get(curve);
  if (!pts) sortedCurves.set(curve, (pts = [...curve].sort((a, b) => a.elo - b.elo).map((c) => ({ elo: c.elo, y: Math.log(Math.max(c.meanLoss, 0.05)) }))));
  const y = Math.log(Math.max(meanLoss, 0.05));
  // Loss falls as rating rises; find the segment around y (or the nearest end segment).
  let k = pts.findIndex((p, i) => i > 0 && y >= p.y);
  if (k < 0) k = pts.length - 1;
  if (k === 0) k = 1;
  const a = pts[k - 1]!;
  const b = pts[k]!;
  const elo = a.y === b.y ? a.elo : a.elo + ((y - a.y) * (b.elo - a.elo)) / (b.y - a.y);
  return Math.round(Math.min(MAX_RATING, Math.max(MIN_RATING, elo)));
}

/** Expected loss per move at a rating (the inverse of ratingForLoss). */
export function lossForRating(rating: number, curve = RATING_CURVE): number {
  let lo = 0.05;
  let hi = 200;
  for (let i = 0; i < 50; i++) {
    const mid = Math.sqrt(lo * hi);
    if (ratingForLoss(mid, curve) > rating) lo = mid;
    else hi = mid;
  }
  return Math.sqrt(lo * hi);
}

/** Rating estimate from a player's move losses (missed moves aren't included), or null with too few moves. */
export function estimateRating(losses: readonly number[], curve = RATING_CURVE): number | null {
  if (losses.length < RATING_MIN_MOVES) return null;
  let prior = priors.get(curve);
  if (prior === undefined) priors.set(curve, (prior = lossForRating(PRIOR_RATING, curve)));
  const mean = (losses.reduce((s, x) => s + x, 0) + PRIOR_MOVES * prior) / (losses.length + PRIOR_MOVES);
  return ratingForLoss(mean, curve);
}

/** The game was already decided for the player to move, `best` being the best move's expected score for them (EST_RATING). */
export const positionDecided = (best: number): boolean => best < EST_RATING.openFrom || best > EST_RATING.openTo;

/**
 * A boss battle's "Est. rating": your judged moves made while the game was open (null: fewer than RATING_MIN_MOVES of them). With a judged
 * move that doesn't say whether it was (`decided` missing: a match kept or sent by an older version), `all`, the estimate from every move.
 */
export function openRating(moves: readonly { loss: number | null; decided?: boolean }[], all: number | null): number | null {
  const judged = moves.filter((m) => m.loss !== null);
  if (judged.some((m) => m.decided === undefined)) return all;
  return estimateRating(judged.filter((m) => !m.decided).map((m) => m.loss!));
}
