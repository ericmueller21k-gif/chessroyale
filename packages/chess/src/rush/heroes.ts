import { RUSH } from "@chessroyale/core";
import type { CardEffect, UnitDef, UnitKind } from "./types.ts";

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

/** Four builds, so a sumo and a bird don't walk alike. */
const QUICK: Partial<Hero> = { speed: 40, push: 36, hp: 210 };
const HEAVY: Partial<Hero> = { speed: 21, push: 75, hp: 380 };
const FIERCE: Partial<Hero> = { hit: 5, hp: 260 };

/** Each hero's build, by the boss's or the champion's id. One that isn't here is a plain hero. */
export const HEROES: Readonly<Record<string, Partial<Hero>>> = {
  bunny: QUICK, birdie: QUICK, dash: QUICK, hopper: QUICK, ninja: QUICK, zebra: QUICK, goose: QUICK,
  sumo: HEAVY, bigboy: HEAVY, turtle: HEAVY, moo: HEAVY, santa: HEAVY, "god-king": { ...HEAVY, hit: 5 },
  "t-rex": FIERCE, tiger: FIERCE, grex: FIERCE, sawyer: FIERCE, bramble: FIERCE, reina: FIERCE,
};

const KEPT = new Map<UnitKind, Hero>();
export function heroOf(kind: UnitKind): Hero {
  let hero = KEPT.get(kind);
  if (!hero) {
    const { every, damage, plain } = RUSH.hero;
    const trick: readonly CardEffect[] = [{ do: "damage", who: "theirs", where: "file", amount: damage }];
    KEPT.set(kind, (hero = { ...plain, every, trick, ...HEROES[kind.slice("hero:".length)] }));
  }
  return hero;
}

/** Whatever its speed, a hero's eight notches take it about three quarters of the way: it needs a hand or a push to finish. */
export function heroDef(kind: UnitKind): UnitDef {
  const { points, speed, push, hp, hit } = heroOf(kind);
  return { kind, points, walk: "straight", speed, push, hp, hit, radius: RUSH.hero.radius, windPerNotch: Math.ceil(RUSH.hero.perNotch / speed), notches: 9, notchCost: 0 };
}
