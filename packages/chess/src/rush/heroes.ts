import type { CardEffect, UnitDef, UnitKind } from "./types.ts";
import { baseDef } from "./units.ts";

/** What a hero is on the board, and what it does by itself every `every` steps, on the file it's on. */
export interface Hero {
  points: number;
  speed: number;
  push: number;
  hp: number;
  hit: number;
  every: number;
  trick: readonly CardEffect[];
}

/** A hero nobody has given a trick of its own: big and slow, and a blow to what's in front of it now and then. */
const PLAIN: Hero = { points: 5, speed: 26, push: 50, hp: 300, hit: 3, every: 80, trick: [{ do: "damage", who: "theirs", where: "file", amount: 20 }] };

/** Each hero's own, by the boss's or the champion's id. Only what differs from a plain hero. */
export const HEROES: Readonly<Record<string, Partial<Hero>>> = {};

const KEPT = new Map<UnitKind, Hero>();
export function heroOf(kind: UnitKind): Hero {
  let hero = KEPT.get(kind);
  if (!hero) KEPT.set(kind, (hero = { ...PLAIN, ...HEROES[kind.slice("hero:".length)] }));
  return hero;
}

export function heroDef(kind: UnitKind): UnitDef {
  const { points, speed, push, hp, hit } = heroOf(kind);
  return { ...baseDef("rook"), kind, points, speed, push, hp, hit, radius: 440, windPerNotch: 40, notches: 9, notchCost: 0 };
}
