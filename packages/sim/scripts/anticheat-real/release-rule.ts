/**
 * How sure a pool stay is that a player's moves are their own (a prototype for the pool's release; no live rule uses it). Their counted
 * moves over every game, short ones too, against each other account of them: an engine on a share of the moves, an engine on every move of
 * some games, and an engine's 2nd or 3rd choice on a share. The least sure of them is the answer, so a release must beat each one.
 */
import { duelGameLevel, duelLevel, type DuelGameInput, type DuelSettings } from "@chessroyale/anticheat";
import { FAIRPLAY } from "@chessroyale/core";
import { counted, valued } from "./adding-read.ts";

const D = FAIRPLAY.duel;
const SHARE = 0.3;
const SOME = 1 / 3;

/** A game's part in each account: Σ log(person / that account). */
export interface Toward {
  counted: number;
  share: number;
  some: number;
  other: number;
}
export function toward(g: DuelGameInput): Toward {
  const level = duelGameLevel(g);
  const vs = counted([...(g.deep?.length ? g.deep : g.moves)]).map((m) => valued(m, level));
  let share = 0;
  let every = 0;
  let other = 0;
  for (const v of vs) {
    const p = v.person[v.outcome];
    share += Math.log(p / ((1 - SHARE) * p + SHARE * v.first));
    other += Math.log(p / ((1 - SHARE) * p + SHARE * v.other));
    every += Math.log(v.first / p);
  }
  return { counted: vs.length, share, other, some: vs.length ? -Math.log(1 - SOME + SOME * Math.exp(Math.min(every, 300))) : 0 };
}
export interface StayGame {
  input: DuelGameInput;
  toward: Toward;
}
/** Clean together, below watch, as today's release reads them (every game given, however old). */
export const cleanStay = (gs: readonly StayGame[], rating: number | null): boolean =>
  duelLevel(gs.map((g) => g.input), rating, Math.max(...gs.map((g) => g.input.at)) + 1, { ...D, windowGames: gs.length, windowDays: Infinity } as DuelSettings).level === "none";

export type StayRule = (newestFirst: readonly StayGame[], rating: number | null) => boolean;
const sum = (gs: readonly StayGame[], f: (t: Toward) => number) => gs.reduce((t, g) => t + f(g.toward), 0);
const today: StayRule = (gs, r) => {
  const solid = gs.filter((g) => g.toward.counted >= FAIRPLAY.anticheat.release.minCounted).slice(0, FAIRPLAY.anticheat.release.games);
  return solid.length >= FAIRPLAY.anticheat.release.games && cleanStay(solid, r);
};
const moves = (m: number, games: number): StayRule => (gs, r) => gs.length >= games && sum(gs, (t) => t.counted) >= m && cleanStay(gs, r);
/** `all`: every account has to be beaten by `bar`, else only the engine on a share of the moves. */
const sure = (bar: number, m: number, games: number, all: boolean): StayRule => (gs, r) =>
  gs.length >= games &&
  sum(gs, (t) => t.counted) >= m &&
  (all ? Math.min(sum(gs, (t) => t.share), sum(gs, (t) => t.some), sum(gs, (t) => t.other)) : sum(gs, (t) => t.share)) >= bar &&
  cleanStay(gs, r);
export const STAY_RULES: Record<string, StayRule> = {
  "today: 10 solid games": today,
  "120 moves, 12 games": moves(120, 12),
  "160 moves, 12 games": moves(160, 12),
  "share 4.5, 60 moves, 5 games": sure(4.5, 60, 5, false),
  "share 6, 60 moves, 5 games": sure(6, 60, 5, false),
  "share 6, 60 moves, 8 games": sure(6, 60, 8, false),
  "each 1.5, 60 moves, 5 games": sure(1.5, 60, 5, true),
  "each 2, 60 moves, 5 games": sure(2, 60, 5, true),
  "each 2, 60 moves, 8 games": sure(2, 60, 8, true),
  "each 2, 60 moves, 10 games": sure(2, 60, 10, true),
  "each 2, 60 moves, 15 games": sure(2, 60, 15, true),
  "each 3, 60 moves, 8 games": sure(3, 60, 8, true),
  "each 3, 60 moves, 10 games": sure(3, 60, 10, true),
};
