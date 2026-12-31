/** The battle ChampScene.tsx shows: one champion at his power, with pieces of both sides around him. The real rules, on made-up places. */
import { RUSH } from "@chessroyale/core";
import { championDef, newBattle, step, type Battle, type PieceId, type RushEvent, type Side, type TimedPart } from "@chessroyale/chess/rush";

export type Power = "passive" | "ult" | "life";
const LENGTH = 8000;
const far = (side: Side, y: number): number => (side === 0 ? y : LENGTH - y);

function put(b: Battle, side: Side, piece: PieceId, file: number, y: number): void {
  b.sides[side].bar = RUSH.bar.max;
  b.sides[side].aim = file;
  const id = b.nextId;
  step(b, [{ side, do: "send", piece }]);
  const u = b.units.find((o) => o.id >= id && o.side === side);
  if (u) [u.y, u.wind] = [far(side, y), Math.round(u.maxWind * 0.7)];
}
/** He drops in on this file. */
export function drop(b: Battle, side: Side, who: string, file: number): RushEvent[] {
  const s = b.sides[side];
  s.champs.cards[0] = who;
  s.bar = RUSH.bar.max;
  s.champs.bar = RUSH.champs.bar.max;
  s.aim = file;
  return step(b, [{ side, do: "champ", slot: 0, champ: who }]);
}

/** Steps before his power goes off, so the pieces are seen walking first. */
export const LEAD = 8;
/** `side`'s champion about to do it. `life`: he comes in, walks, is attacked and beaten. */
export function setUp(who: string, power: Power, side: Side, seed = 1): Battle {
  const b = newBattle(seed, [[], []], [[who], [who]]);
  const them = (1 - side) as Side;
  if (power === "life") return b;
  // (What closes a rank off needs pieces still to come to it.)
  const back = power === "ult" && championDef(who).ult.parts.some((p) => p.do === "wall") ? -2600 : 0;
  for (const [file, piece, y] of [[0, "pawn", 4600], [1, "king", 5200], [2, "pawn", 4300], [3, "queen", 5600], [4, "pawn", 3500], [5, "pawn", 5000], [6, "bishop", 4700], [7, "pawn", 5600]] as const) put(b, them, piece, file, y + back);
  for (const [file, piece] of [[1, "pawn"], [5, "rook"], [7, "knight"]] as const) put(b, side, piece, file, 1200);
  drop(b, side, who, 3);
  const c = b.champs[0]!;
  const def = championDef(who);
  Object.assign(c, { on: [], x: 3500, y: far(side, RUSH.champs.walksTo), pause: 40, next: power === "passive" ? LEAD : 9999, ult: power === "ult" ? def.ult.fills - LEAD : -99999 });
  b.units = b.units.filter((u) => Math.hypot(u.x - c.x, u.y - c.y) > 700);
  return b;
}
/** Up to four at once, the first two yours and the rest theirs, in a crowd of 40, all their ults about to go off: for how it reads and how fast it draws. */
export function crowd(whos: readonly string[], seed = 1): Battle {
  const b = newBattle(seed, [[], []], [[...whos], [...whos]]);
  const kinds: readonly PieceId[] = ["pawn", "king", "rook", "pawn", "queen", "bishop", "knight", "fork"];
  for (let i = 0; i < 40; i++) put(b, (i % 2) as Side, kinds[(i * 3 + (i >> 3)) % 8]!, (i * 5) % 8, 900 + ((i * 1370) % 6200));
  whos.forEach((who, i) => {
    const side: Side = i < 2 ? 0 : 1;
    b.champs = b.champs.filter((c) => c.champ !== who || c.side !== side);
    drop(b, side, who, i % 2 ? 5 : 2);
    const c = b.champs.at(-1)!;
    Object.assign(c, { on: [], y: far(side, RUSH.champs.walksTo), next: 20 + i * 5, ult: championDef(who).ult.fills - LEAD - i * 6 });
  });
  for (const u of b.units) u.wind = u.maxWind;
  // (Nobody wins here: it goes on as long as it's looked at.)
  for (const s of b.sides) s.points = -9999;
  return b;
}
/** A step of the crowd: the four stay up, their ults come round every few seconds, and new pieces come for those that go. */
export function crowded(b: Battle): RushEvent[] {
  for (const c of b.champs) (c.hp = Math.max(c.hp, Math.round(c.maxHp * 0.3))), (c.ult += c.ult > 0 ? 4 : 0);
  const sent = ([0, 1] as const).flatMap((side) => {
    if (b.units.filter((u) => u.side === side).length >= 20) return [];
    b.sides[side].bar = RUSH.bar.max;
    return [{ side, do: "aim", file: (b.tick * 3 + side) % 8 }, { side, do: "send", piece: (["pawn", "king", "rook", "fork", "knight", "bishop"] as const)[b.tick % 6]! }] as const;
  });
  return step(b, sent);
}
/** What happens to him in `life`, by the step. */
export function live(b: Battle, who: string, side: Side): RushEvent[] {
  const them = (1 - side) as Side;
  if (b.tick === 6) return drop(b, side, who, 3);
  if (b.tick === 110) for (const [file, piece] of [[2, "pawn"], [3, "king"], [4, "pawn"]] as const) put(b, them, piece, file, 5000);
  const c = b.champs[0];
  if (c && b.tick > 110) c.hp = b.tick < 215 ? Math.max(c.hp, Math.round(c.maxHp * 0.25)) : 1;
  // (He only takes it, and they fight on till he goes down.)
  if (c) (c.next = Math.max(c.next, 20)), (c.ult = Math.min(c.ult, 100));
  if (c) for (const u of b.units) (u.hp = u.maxHp), (u.wind = u.maxWind);
  return step(b, []);
}
/** How long it's shown before it starts again, in steps. */
export function lasts(who: string, power: Power): number {
  if (power === "life") return 260;
  const { passive, ult } = championDef(who);
  const parts: readonly TimedPart[] = power === "ult" ? ult.parts : passive.parts;
  const long = Math.max(...parts.flatMap((p) => (p.do === "oneOf" ? [0] : [("steps" in p ? p.steps : 0) + ("times" in p ? (p.times ?? 1) * (p.again ?? 0) : 0)])));
  return Math.min(180, LEAD + (power === "ult" ? RUSH.champs.windup : 0) + long + 40);
}
