import { RUSH, type RushPieceSettings } from "@chessroyale/core";
import { heroDef } from "./heroes.ts";
import { cardDef } from "./registry.ts";
import type { Battle, PieceId, Side, SideState, StatusId, Unit, UnitDef, UnitKind } from "./types.ts";

/** The tray's pieces, in its order. */
export const PIECES: readonly PieceId[] = ["pawn", "passer", "knight", "bishop", "rook", "queen", "king", "jester", "clock", "hand", "fork", "broker"];

const BASE = new Map<UnitKind, UnitDef>(
  (Object.entries(RUSH.pieces) as [PieceId | "tiny", RushPieceSettings][]).map(([kind, p]) => [kind, { kind, ...p }]),
);

/** A kind's own numbers, before any upgrade. */
export function baseDef(kind: UnitKind): UnitDef {
  let def = BASE.get(kind);
  if (!def) BASE.set(kind, (def = heroDef(kind)));
  return def;
}

/** A side's numbers are worked out once for as long as its upgrades stay the same. */
const UPGRADED = new WeakMap<SideState, { count: number; defs: Map<UnitKind, UnitDef> }>();

/** A kind's numbers for a side, with its passive cards counted in. Upgrades add up (two of 20% are 40%). */
export function unitDef(b: Battle, side: Side, kind: UnitKind): UnitDef {
  const s = b.sides[side];
  if (!s.passives.length) return baseDef(kind);
  let kept = UPGRADED.get(s);
  if (!kept || kept.count !== s.passives.length) UPGRADED.set(s, (kept = { count: s.passives.length, defs: new Map() }));
  const known = kept.defs.get(kind);
  if (known) return known;
  const more = { hp: 0, push: 0, speed: 0, hit: 0, wind: 0, points: 0, cost: 0 };
  for (const id of s.passives)
    for (const e of cardDef(id)?.effects ?? [])
      if (e.do === "upgrade" && (e.kinds === "all" || (e.kinds as readonly UnitKind[]).includes(kind === "tiny" ? "pawn" : kind))) more[e.stat] += e.percent;
  const base = baseDef(kind);
  const by = (n: number, percent: number): number => Math.max(n > 0 ? 1 : 0, Math.round((n * (100 + percent)) / 100));
  const def: UnitDef = {
    ...base,
    hp: by(base.hp, more.hp),
    push: by(base.push, more.push),
    speed: by(base.speed, more.speed),
    hit: by(base.hit, more.hit),
    windPerNotch: by(base.windPerNotch, more.wind),
    points: by(base.points, more.points),
    notchCost: by(base.notchCost, more.cost),
  };
  kept.defs.set(kind, def);
  return def;
}

/** The way a side's pieces walk when nothing has turned them. */
export const forward = (side: Side): 1 | -1 => (side === 0 ? 1 : -1);
export const isTurned = (u: Unit): boolean => u.dir !== forward(u.side);
export const isHero = (kind: UnitKind): boolean => kind.startsWith("hero:");
export const has = (u: Unit, effect: StatusId): boolean => u.on.some((s) => s.effect === effect);
export const statusOf = (u: Unit, effect: StatusId) => u.on.find((s) => s.effect === effect);
/** In the air or hidden: nothing touches it and it touches nothing. */
export const untouchable = (u: Unit): boolean => u.on.some((s) => s.effect === "hopping" || s.effect === "hidden");
