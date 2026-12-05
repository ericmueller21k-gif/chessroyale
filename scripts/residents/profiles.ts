/**
 * Who each resident is: a fixed rating, home time zone, keenness, behavior, favorite time control and look, all drawn from its name
 * alone, so the same resident is the same person on every run and every machine (RESIDENTS in packages/core/src/settings.ts).
 * Pure: no network, no clock. Tested in packages/server/test/residents-program.test.ts.
 */
import { RESIDENTS, botRatingOf, mulberry32, type DuelZone, type PawnColor, type Rng } from "@chessroyale/core";

export type ResidentSettings = typeof RESIDENTS;
export type Behavior = keyof ResidentSettings["behaviors"];

export interface Profile {
  /** Its place in names.json (the first `accounts` names are used). */
  index: number;
  name: string;
  /** Its seed: every draw about it starts here. */
  seed: number;
  /** The rating it plays at (BOT_LOBBY's bell curve, or the top spread: ratingOf; steps of 100). */
  rating: number;
  /** The bots' bell curve's rating for its name: what it played at before the top spread (Dec 2). */
  bellRating: number;
  region: string;
  /** Its home time zone: hours from UTC. */
  utcOffset: number;
  /** Its chance of playing on a given day. */
  keenness: number;
  behavior: Behavior;
  /** Its favorite 1 v 1 time control (the vote's zone). */
  zone: DuelZone;
  /** Its look, set once when the account is made. */
  pawn: PawnColor;
  icon: string;
}

/** FNV-1a over a string: a 32-bit seed. */
export function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** A seed from several parts (a resident's seed, a day, a minute…). */
export function seedOf(...parts: (string | number)[]): number {
  return hashString(parts.join("|"));
}

/** One key of `shares` (weights, any scale), drawn with `rng`. */
export function drawShare<K extends string>(rng: Rng, shares: Readonly<Record<K, number>>): K {
  const keys = Object.keys(shares) as K[];
  const total = keys.reduce((a, k) => a + shares[k], 0);
  let x = rng() * total;
  for (const k of keys) if ((x -= shares[k]) < 0) return k;
  return keys[keys.length - 1]!;
}

/** A number between `min` and `max`, drawn with `rng`. */
export const between = (rng: Rng, min: number, max: number) => min + rng() * (max - min);

export function profileOf(name: string, index: number, s: ResidentSettings = RESIDENTS): Profile {
  const seed = hashString(`resident:${name}`);
  const rng = mulberry32(seed);
  const region = drawShare(rng, Object.fromEntries(s.regions.map((r) => [r.name, r.share])) as Record<string, number>);
  const offsets = s.regions.find((r) => r.name === region)!.offsets;
  const utcOffset = offsets[Math.floor(rng() * offsets.length)]!;
  const keenness = Math.round(between(rng, s.keenness.min, s.keenness.max) * 100) / 100;
  const behavior = drawShare(rng, s.behaviors);
  // (A slow resident thinks near its clock: it likes the long games.)
  const zone: DuelZone = behavior === "slow" ? "rapid" : drawShare(rng, s.duel.zones);
  const pawn: PawnColor = rng() < 0.5 ? "white" : "black";
  const icon = s.icons[Math.floor(rng() * s.icons.length)]!;
  // (The bots' curve, keyed by this resident's own name: a different draw from any bot's of the same name.)
  const rating = ratingOf(name, s);
  const bellRating = botRatingOf(`resident:${name}`, { ratings: s.ratings });
  return { index, name, seed, rating, bellRating, region, utcOffset, keenness, behavior, zone, pawn, icon };
}

/**
 * A resident's rating, from its name alone: the bots' bell curve (`ratings`), keyed by its own name, or, for the `top.share` of names,
 * an even spread over `top.min`-`top.max` (in `step`s) so pooled players far above the bell meet residents as fast as honest ones meet
 * anyone (docs/decisions/2026-12-02-residents-spread.md). Its own seed, so the rest of the profile is the same as before.
 */
export function ratingOf(name: string, s: ResidentSettings = RESIDENTS): number {
  const { top, step } = s.ratings;
  const rng = mulberry32(hashString(`resident-top:${name}`));
  if (rng() < top.share) return top.min + Math.floor(rng() * ((top.max - top.min) / step + 1)) * step;
  return botRatingOf(`resident:${name}`, { ratings: s.ratings });
}

/** The first `count` residents of `names`. */
export function profilesFor(names: readonly string[], count: number, s: ResidentSettings = RESIDENTS): Profile[] {
  if (count > names.length) throw new Error(`only ${names.length} names for ${count} accounts (scripts/residents/names.json)`);
  return names.slice(0, count).map((n, i) => profileOf(n, i, s));
}

/** Which of the gate's rating bands (RESIDENTS.duel.queue.bands: each number starts the next band) a rating is in: 0 is the lowest. */
export function lineBandOf(rating: number, bands: readonly number[] = RESIDENTS.duel.queue.bands): number {
  return bands.filter((b) => rating >= b).length;
}

/** Which waiter the gate lets in next (its index in `waiting`, by their bands): one of a band nobody `inLine` holds, else any; at random. */
export function nextInLine(waiting: readonly number[], inLine: readonly number[], rng: Rng): number {
  const open = waiting.map((b, i) => (inLine.includes(b) ? -1 : i)).filter((i) => i >= 0);
  const from = open.length ? open : waiting.map((_, i) => i);
  return from[Math.floor(rng() * from.length)]!;
}

/** The share of a resident's moves that are Stockfish's (RESIDENTS.strength): none up to Maia's top, then evenly up to `maxShare`. */
export function stockfishShare(rating: number, s: ResidentSettings = RESIDENTS): number {
  const { maiaTop, fullAt, maxShare } = s.strength;
  return rating <= maiaTop ? 0 : maxShare * Math.min(1, (rating - maiaTop) / (fullAt - maiaTop));
}
