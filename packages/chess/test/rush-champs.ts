import { RUSH } from "@chessroyale/core";
import { newBattle, step, type Battle, type Champ, type PieceId, type RushEvent, type Side } from "../src/rush/index.ts";

/** What the champions' tests share: a battle, a champion standing in it, and pieces put down around him. */

export const HOW = RUSH.champs;
export const LENGTH = 8000;
export const up = (side: Side, y: number): number => (side === 0 ? y : LENGTH - y);

/** A battle with both bars full and this champion (or these) in every card. */
export const ready = (mine: string[], theirs: string[] = [], seed = 1): Battle => {
  const b = newBattle(seed, [[], []], [mine, theirs]);
  for (const s of b.sides) (s.bar = RUSH.bar.max), (s.champs.bar = HOW.bar.max);
  return b;
};
export const play = (b: Battle, side: Side, file = 3, slot = 0): RushEvent[] => {
  b.sides[side].aim = file;
  return step(b, [{ side, do: "champ", slot, champ: b.sides[side].champs.cards[slot]! }]);
};
export const later = (b: Battle, steps: number): RushEvent[] => Array.from({ length: steps }, () => step(b, [])).flat();
/** A piece of a side's, put down where the test wants it (`y` from its own edge). */
export const put = (b: Battle, side: Side, piece: PieceId, file: number, y: number) => {
  b.sides[side].bar = RUSH.bar.max;
  b.sides[side].aim = file;
  const id = b.nextId;
  step(b, [{ side, do: "send", piece }]);
  const u = b.units.find((v) => v.id >= id && v.side === side)!;
  u.y = up(side, y);
  return u;
};
/** One who's already standing where he walks to, about to do nothing for a long time. */
export const standing = (b: Battle, side: Side, champ: string, file = 3): Champ => {
  b.sides[side].champs.cards[0] = champ;
  b.sides[side].bar = RUSH.bar.max;
  b.sides[side].champs.bar = HOW.bar.max;
  play(b, side, file);
  const c = b.champs.at(-1)!;
  // (Hard to beat, or a cheap one falls before the test is through with him.)
  Object.assign(c, { hp: 9999, maxHp: 9999, on: [], y: up(side, HOW.walksTo), pause: 9999, next: 99999, ult: -99999 });
  return c;
};

/** Pieces of both sides all over the board, one of theirs right at him. */
export const crowd = (b: Battle, side: Side): void => {
  const them = (1 - side) as Side;
  for (const [file, piece, y] of [[0, "pawn", 4600], [1, "king", 5200], [2, "pawn", 4500], [3, "queen", 5400], [4, "pawn", 1500], [5, "pawn", 5000], [6, "bishop", 4700], [7, "pawn", 5600]] as const) put(b, them, piece, file, y);
  for (const [file, piece] of [[0, "pawn"], [4, "rook"], [7, "knight"]] as const) put(b, side, piece, file, 5000);
  for (const u of b.units) u.wind = Math.round(u.maxWind * 0.6);
};
export const shape = (b: Battle): string => JSON.stringify([b.units.map((u) => [u.id, u.side, u.hp, u.dir, u.on.map((s) => s.effect)]), b.walls.length, b.fields.length, b.shots.length]);
