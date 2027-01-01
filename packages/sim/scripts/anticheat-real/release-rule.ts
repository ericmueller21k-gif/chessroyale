/**
 * How sure a pool stay is that a player's moves are their own (a prototype for the pool's release; no live rule uses it). Their counted
 * moves over every game, short ones too, against each other account of them: an engine on a share of the moves, an engine on every move of
 * some games, and an engine's 2nd or 3rd choice on a share. The least sure of them is the answer, so a release must beat each one.
 */
import { duelGameLevel, duelLevel, type DuelGameInput, type DuelMove, type DuelSettings } from "@chessroyale/anticheat";
import { FAIRPLAY } from "@chessroyale/core";
import { counted, valued } from "./adding-read.ts";

const D = FAIRPLAY.duel;
const SHARE = 0.3;
const SOME = 1 / 3;
const NEARLY = 0.9;

/** A game's part in each account: Σ log(person / that account). */
export interface Toward {
  counted: number;
  share: number;
  some: number;
  other: number;
  /** The other way round: Σ log(an engine on `NEARLY` of the moves / the person), for a lock on somebody who uses it on nearly every move. */
  nearly: number;
}
export function toward(g: DuelGameInput): Toward {
  const level = duelGameLevel(g);
  const vs = counted([...(g.deep?.length ? g.deep : g.moves)]).map((m) => valued(m, level));
  let share = 0;
  let every = 0;
  let other = 0;
  let nearly = 0;
  for (const v of vs) {
    const p = v.person[v.outcome];
    share += Math.log(p / ((1 - SHARE) * p + SHARE * v.first));
    other += Math.log(p / ((1 - SHARE) * p + SHARE * v.other));
    every += Math.log(v.first / p);
    nearly += Math.log(1 - NEARLY + (NEARLY * v.first) / p);
  }
  return { counted: vs.length, share, other, nearly, some: vs.length ? -Math.log(1 - SOME + SOME * Math.exp(Math.min(every, 300))) : 0 };
}
export interface Read {
  input: DuelGameInput;
  toward: Toward;
}
export interface StayGame extends Read {
  /** The same game without its first 4 or 8 counted moves (a prepared opening's). */
  after: Record<4 | 8, Read>;
}
export const without = (ms: readonly DuelMove[], n: number): DuelMove[] => {
  const skip = new Set(counted([...ms]).slice(0, n));
  return ms.filter((m) => !skip.has(m));
};
export function stayGame(input: DuelGameInput): StayGame {
  const read = (g: DuelGameInput): Read => ({ input: g, toward: toward(g) });
  const later = (n: number) => read({ ...input, moves: without(input.moves, n), ...(input.deep ? { deep: without(input.deep, n) } : {}) });
  return { ...read(input), after: { 4: later(4), 8: later(8) } };
}
/** Clean together, below watch, as today's release reads them (every game given, however old). */
export const cleanStay = (gs: readonly Read[], rating: number | null): boolean =>
  duelLevel(gs.map((g) => g.input), rating, Math.max(...gs.map((g) => g.input.at)) + 1, { ...D, windowGames: gs.length, windowDays: Infinity } as DuelSettings).level === "none";

export type StayRule = (newestFirst: readonly StayGame[], rating: number | null) => boolean;
type ReadRule = (newestFirst: readonly Read[], rating: number | null) => boolean;
const sum = (gs: readonly Read[], f: (t: Toward) => number) => gs.reduce((t, g) => t + f(g.toward), 0);
const today: ReadRule = (gs, r) => {
  const solid = gs.filter((g) => g.toward.counted >= FAIRPLAY.anticheat.release.minCounted).slice(0, FAIRPLAY.anticheat.release.games);
  return solid.length >= FAIRPLAY.anticheat.release.games && cleanStay(solid, r);
};
const moves = (m: number, games: number): ReadRule => (gs, r) => gs.length >= games && sum(gs, (t) => t.counted) >= m && cleanStay(gs, r);
/** `all`: every account has to be beaten by `bar`, else only the engine on a share of the moves. */
const sure = (bar: number, m: number, games: number, all: boolean): ReadRule => (gs, r) =>
  gs.length >= games &&
  sum(gs, (t) => t.counted) >= m &&
  (all ? Math.min(sum(gs, (t) => t.share), sum(gs, (t) => t.some), sum(gs, (t) => t.other)) : sum(gs, (t) => t.share)) >= bar &&
  cleanStay(gs, r);
/** `rule` over the whole games, or over them without their first 4 (or 8) counted moves. */
const orAfter = (rule: ReadRule, firsts: (4 | 8)[]): StayRule => (gs, r) => rule(gs, r) || firsts.some((n) => rule(gs.map((g) => g.after[n]), r));
export const STAY_RULES: Record<string, StayRule> = {
  "today: 10 solid games": today,
  "120 moves, 12 games": moves(120, 12),
  "share 6, 60 moves, 8 games": sure(6, 60, 8, false),
  "each 1.5, 60 moves, 5 games": sure(1.5, 60, 5, true),
  "each 2, 60 moves, 5 games": sure(2, 60, 5, true),
  "each 2, 60 moves, 8 games": sure(2, 60, 8, true),
  "each 2, 60 moves, 10 games": sure(2, 60, 10, true),
  "each 2, 60 moves, 15 games": sure(2, 60, 15, true),
  "each 2, 60 moves, 8 games, or after 4": orAfter(sure(2, 60, 8, true), [4]),
  "each 2, 60 moves, 10 games, or after 4": orAfter(sure(2, 60, 10, true), [4]),
  "each 2, 60 moves, 10 games, or after 4 or 8": orAfter(sure(2, 60, 10, true), [4, 8]),
  "each 2, 20 moves, 3 games, or after 4": orAfter(sure(2, 20, 3, true), [4]),
  "each 2, 30 moves, 4 games, or after 4": orAfter(sure(2, 30, 4, true), [4]),
  "each 2, 30 moves, 4 games, or after 4 or 8": orAfter(sure(2, 30, 4, true), [4, 8]),
  "each 2, 40 moves, 6 games, or after 4": orAfter(sure(2, 40, 6, true), [4]),
  "each 3, 60 moves, 8 games": sure(3, 60, 8, true),
  "each 3, 60 moves, 10 games": sure(3, 60, 10, true),
};

/**
 * Locks for somebody whose engine plays nearly every move of a stay (a prototype): `bar` over all their moves, `later` of it from the moves
 * after each game's first `after`, over at least `games`. A prepared opening alone can't close it.
 */
export type LockRule = (games: readonly StayGame[]) => boolean;
const nearly = (bar: number, games: number, after: 0 | 4 | 8, later: number): LockRule => (gs) =>
  gs.length >= games && sum(gs, (t) => t.nearly) >= bar && (!after || sum(gs.map((g) => g.after[after]), (t) => t.nearly) >= later);
export const LOCK_RULES: Record<string, LockRule> = {
  "nearly 12, 3+ games": nearly(12, 3, 0, 0),
  "nearly 12, 3+ games, 4 after 4": nearly(12, 3, 4, 4),
  "nearly 12, 3+ games, 2 after 8": nearly(12, 3, 8, 2),
  "nearly 12, 3+ games, 4 after 8": nearly(12, 3, 8, 4),
  "nearly 12, 3+ games, 6 after 8": nearly(12, 3, 8, 6),
  "nearly 16, 3+ games, 4 after 8": nearly(16, 3, 8, 4),
};
