/**
 * Who each resident is: a fixed rating, home time zone, keenness, behavior, pace, favorite time control and look, all drawn from its own
 * seed (the server's roster, residents.ts residentRoster: made at random once, kept in the database), so the same resident is the same
 * person on every run and every machine (RESIDENTS in packages/core/src/settings.ts).
 * Pure: no network, no clock. Tested in packages/server/test/residents-program.test.ts.
 */
import { RESIDENTS, botRatingOf, hashString, mulberry32, residentRegion, residentSeed, type DuelZone, type PawnColor, type Rng } from "@chessroyale/core";

export type ResidentSettings = typeof RESIDENTS;
export type Behavior = keyof ResidentSettings["behaviors"];

export interface Profile {
  /** Its place on the roster (the first `accounts` of it play). */
  index: number;
  name: string;
  /** Its seed as a number (core residentSeed): every draw about it starts here. */
  seed: number;
  /** The rating it plays at (BOT_LOBBY's bell curve, or the top spread: ratingOf; steps of 100). */
  rating: number;
  region: string;
  /** Its home time zone: hours from UTC. */
  utcOffset: number;
  /** Its chance of playing on a given day. */
  keenness: number;
  behavior: Behavior;
  /** Its favorite 1 v 1 time control (the vote's zone). */
  zone: DuelZone;
  /** Its own pace (play.ts gamePlan varies it a little by game). */
  pace: Pace;
  /** Its look, set once when the account is made. */
  pawn: PawnColor;
  icon: string;
}

/** How fast someone plays (RESIDENTS.duel.pace), for thinkMs. */
export interface Pace {
  /** Times the moves the clock is spread over: over 1 plays quicker. */
  spread: number;
  /** With no increment, a slow resident plays at everyone's pace under this (ms). */
  hurryMs: number;
  /** Its quickest answers (ms): each about this, never sooner than `pace.floorMs`. */
  quickMs: number;
}

/** A resident as the roster names it. */
export interface RosterEntry {
  name: string;
  seed: string;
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

export function profileOf(who: RosterEntry, index: number, s: ResidentSettings = RESIDENTS): Profile {
  const seed = residentSeed(who.seed);
  const rng = mulberry32(seed);
  // (Its region is the server's draw too: its flag's country is one of the region's (core's residentCountry).)
  const { name: region, offsets } = residentRegion(rng, s.regions);
  const utcOffset = offsets[Math.floor(rng() * offsets.length)]!;
  const keenness = Math.round(between(rng, s.keenness.min, s.keenness.max) * 100) / 100;
  const behavior = drawShare(rng, s.behaviors);
  // (A slow resident thinks near its clock: it likes the long games.)
  const zone: DuelZone = behavior === "slow" ? "rapid" : drawShare(rng, s.duel.zones);
  const pawn: PawnColor = rng() < 0.5 ? "white" : "black";
  const icon = s.icons[Math.floor(rng() * s.icons.length)]!;
  const rating = ratingOf(who.seed, s);
  const p = s.duel.pace;
  const pace: Pace = { spread: between(rng, ...p.spread), hurryMs: Math.round(between(rng, ...p.hurryMs)), quickMs: Math.round(between(rng, ...p.quickMs)) };
  return { index, name: who.name, seed, rating, region, utcOffset, keenness, behavior, zone, pace, pawn, icon };
}

/**
 * A resident's rating, from its seed alone: the bots' bell curve (`ratings`), or, for the `top.share` of residents,
 * an even spread over `top.min`-`top.max` (in `step`s) so pooled players far above the bell meet residents as fast as honest ones meet
 * anyone (docs/decisions/2026-12-02-residents-spread.md). Its own draw, apart from the rest of the profile.
 */
export function ratingOf(seed: string, s: ResidentSettings = RESIDENTS): number {
  const { top, step } = s.ratings;
  const rng = mulberry32(hashString(`resident-top:${seed}`));
  if (rng() < top.share) return top.min + Math.floor(rng() * ((top.max - top.min) / step + 1)) * step;
  return botRatingOf(`resident:${seed}`, { ratings: s.ratings });
}

/** The first `count` residents of the roster. */
export function profilesFor(roster: readonly RosterEntry[], count: number, s: ResidentSettings = RESIDENTS): Profile[] {
  if (count > roster.length) throw new Error(`only ${roster.length} on the roster for ${count} accounts`);
  return roster.slice(0, count).map((r, i) => profileOf(r, i, s));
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
