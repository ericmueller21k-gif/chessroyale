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

/** Seconds in steps. */
const s = (seconds: number): number => seconds * 20;
const does = (...trick: CardEffect[]): Partial<Hero> => ({ trick });

/**
 * Each hero's build and trick, by the boss's or the champion's id. One that isn't here is a plain hero, and one without a trick strikes as the
 * God King does. Each trick is worth about what that strike is: at the normal computer's play each hero won 44 to 57% against the same hero
 * with the strike (Dec 31, 500 battles or more each), and a hero with no trick at all won 47%.
 * His card's text says it, and rush-cards.test.ts holds the two together.
 */
export const HEROES: Readonly<Record<string, Partial<Hero>>> = {
  // The champions.
  ninja: { ...QUICK, every: s(2), ...does({ do: "damage", who: "theirs", where: "file", amount: 10 }) },
  reina: { ...FIERCE, ...does({ do: "wind", who: "yours", where: "file", notches: 1 }) },
  goose: { ...QUICK, ...does({ do: "turn", who: "theirs", where: "file", count: 1 }) },
  bunny: { ...QUICK, ...does({ do: "send", kind: "passer", count: 1, where: "file", notches: 4 }) },
  baboon: does({ do: "status", who: "theirs", where: "file", status: "stuck", steps: s(2) }),
  turtle: { ...HEAVY, ...does({ do: "status", who: "yours", where: "file", status: "shielded", steps: s(2) }) },
  sumo: { ...HEAVY, ...does({ do: "shove", who: "theirs", where: "file", squares: 2 }) },
  "t-rex": { ...FIERCE, ...does({ do: "damage", who: "theirs", where: "wide", amount: 10 }) },
  octopus: does({ do: "status", who: "yours", where: "wide", status: "hidden", steps: s(3) }),
  stargazer: does({ do: "status", who: "yours", where: "file", status: "strong", steps: s(3), power: 40 }),
  "storm-wizard": does({ do: "zapSame", where: "file", amount: 15 }),
  "god-queen": does({ do: "bar", amount: 1000 }),
  // The bosses.
  gingerbread: does({ do: "status", who: "theirs", where: "file", status: "frozen", steps: s(2) }),
  grex: { ...FIERCE, ...does({ do: "status", who: "theirs", where: "file", status: "burning", steps: s(4) }) },
  bigboy: { ...HEAVY, ...does({ do: "wall", ranks: 1, steps: s(3), hp: 40 }) },
  sawyer: { ...FIERCE, ...does({ do: "send", kind: "tiny", count: 1, where: "file", notches: 4 }) },
  timber: does({ do: "unwind", who: "theirs", where: "file", notches: 2 }),
  dash: { ...QUICK, ...does({ do: "status", who: "yours", where: "file", status: "hasted", steps: s(2), power: 40 }) },
  clown: does({ do: "status", who: "theirs", where: "wide", status: "stuck", steps: s(1) }),
  hollow: does({ do: "unwind", who: "theirs", where: "wide", notches: 1 }),
  pig: does({ do: "shove", who: "theirs", where: "wide", squares: 1 }),
  alfil: does({ do: "status", who: "theirs", where: "board", status: "slowed", steps: s(1), power: 50 }),
  hopper: { ...QUICK, ...does({ do: "wind", who: "yours", where: "wide", notches: 1 }) },
  smudgy: does({ do: "status", who: "yours", where: "file", status: "hidden", steps: s(3) }),
  moo: { ...HEAVY, ...does({ do: "status", who: "yours", where: "board", status: "strong", steps: s(2), power: 40 }) },
  // (Slower than the rest: a real piece behind a hero pushes him across.)
  gardener: { every: s(7), ...does({ do: "send", kind: "pawn", count: 1, where: "file", notches: 3 }) },
  tiger: { ...FIERCE, ...does({ do: "unwind", who: "theirs", where: "file", notches: 1 }, { do: "damage", who: "theirs", where: "file", amount: 10 }) },
  folio: does({ do: "draw", count: 1 }),
  zebra: { ...QUICK, ...does({ do: "status", who: "yours", where: "wide", status: "shielded", steps: s(2) }) },
  chandy: { every: s(1), ...does({ do: "damage", who: "theirs", where: "file", amount: 5 }) },
  birdie: { ...QUICK, ...does({ do: "shove", who: "theirs", where: "file", squares: 2 }, { do: "damage", who: "theirs", where: "file", amount: 20 }) },
  bramble: { ...FIERCE, ...does({ do: "status", who: "theirs", where: "wide", status: "slowed", steps: s(2), power: 60 }) },
  stranger: does({ do: "damage", who: "theirs", where: "board", amount: 5 }),
  santa: { ...HEAVY, ...does({ do: "send", kind: "tiny", count: 3, where: "wide", notches: 2 }) },
  // The God King strikes.
  "god-king": { ...HEAVY, hit: 5 },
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
