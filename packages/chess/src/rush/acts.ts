import { RUSH } from "@chessroyale/core";
import { heroOf } from "./heroes.ts";
import { FILES, RANKS, SQUARE, type Battle, type RushEvent, type Side, type StatusId, type Unit, type UnitKind } from "./types.ts";
import { forward, has, isHero, isTurned, unitDef, untouchable } from "./units.ts";

/** What pieces and cards do to each other: the few verbs everything is made of. */

export const WIDTH = FILES * SQUARE;
export const LENGTH = RANKS * SQUARE;
export const fileX = (file: number): number => file * SQUARE + SQUARE / 2;
export const fileOf = (x: number): number => Math.max(0, Math.min(FILES - 1, Math.floor(x / SQUARE)));

/** The battle's own dice: a whole number from 0 to n - 1. */
export function roll(b: Battle, n: number): number {
  b.rng = (b.rng + 0x6d2b79f5) >>> 0;
  let t = b.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) % n;
}
export const between = (b: Battle, [from, to]: readonly [number, number]): number => from + roll(b, to - from + 1);

export const countUnits = (b: Battle, side: Side): number => b.units.reduce((n, u) => n + (u.side === side ? 1 : 0), 0);

/** Puts a piece on the board, with all its wind. */
export function spawn(b: Battle, ev: RushEvent[], side: Side, kind: UnitKind, x: number, y: number): Unit {
  const def = unitDef(b, side, kind);
  const u: Unit = { id: b.nextId++, side, kind, x, y, dir: forward(side), dx: 0, hp: def.hp, maxHp: def.hp, wind: def.wind, maxWind: def.wind, idle: 0, on: [] };
  if (def.walk === "diagonal") u.dx = x < WIDTH / 2 ? 1 : -1;
  if (kind === "knight") u.hops = RUSH.knight.hops;
  if (kind === "passer") u.next = between(b, RUSH.passer.every);
  if (kind === "jester") u.next = between(b, RUSH.jester.every);
  if (kind === "king") u.next = RUSH.king.walk;
  if (kind === "broker") u.next = RUSH.broker.every;
  if (kind === "hand") u.wound = [];
  if (isHero(kind)) u.next = heroOf(kind).every;
  b.units.push(u);
  ev.push({ e: "sent", unit: u.id, side, kind });
  return u;
}

/** The friend a piece standing here would be on top of, if any. A hand and its friends walk through each other. */
export function friendAt(b: Battle, side: Side, kind: UnitKind, x: number, y: number): Unit | undefined {
  const { radius } = unitDef(b, side, kind);
  return b.units.find((u) => {
    const both = radius + unitDef(b, side, u.kind).radius;
    return u.side === side && !untouchable(u) && kind !== "hand" && u.kind !== "hand" && Math.abs(u.y - y) < both && Math.abs(u.x - x) < Math.round((both * RUSH.lane) / 100);
  });
}

/** Where a piece a card or a hero sends lands: `y`, or in front of the friends standing there. With one of theirs in the way, or no room short of the last 2 ranks, it's `y` all the same, and they're eased apart. */
export function landing(b: Battle, side: Side, kind: UnitKind, x: number, y: number): number {
  const way = forward(side);
  let at = y;
  for (let u = friendAt(b, side, kind, x, at); u; u = friendAt(b, side, kind, x, at)) at = u.y + way * (unitDef(b, side, kind).radius + unitDef(b, side, u.kind).radius);
  const past = (at - homeY(1 - side as Side)) * way > -2 * SQUARE || (at !== y && b.units.some((u) => u.side !== side && Math.abs(u.x - x) < SQUARE / 2 && (u.y - y) * way > 0 && (at - u.y) * way > -SQUARE));
  return past ? y : at;
}

export const homeY = (side: Side): number => (side === 0 ? RUSH.startY : LENGTH - RUSH.startY);

/** A rook, a fork, a hero, a shielded and a frozen piece can't be turned, a queen only once, and one already going home stays that way. */
export const canTurn = (u: Unit): boolean =>
  !(isTurned(u) || u.kind === "rook" || u.kind === "fork" || isHero(u.kind) || has(u, "shielded") || has(u, "frozen") || (u.kind === "queen" && u.next !== undefined));

/** Turns a piece around to walk home, if it can be. A clock goes off instead, where it stands. */
export function turnHome(ev: RushEvent[], u: Unit): boolean {
  if (!canTurn(u)) return false;
  if (u.kind === "queen") u.next = RUSH.queen.back;
  // (Out of wind, it bursts at the step's end.)
  if (u.kind === "clock") {
    u.wind = 0;
    return true;
  }
  u.dir = -u.dir as 1 | -1;
  ev.push({ e: "turned", unit: u.id });
  return true;
}

/** Turns a piece of yours that was turned back to face the other side. */
export function turnBack(ev: RushEvent[], u: Unit): void {
  if (!isTurned(u)) return;
  u.dir = forward(u.side);
  ev.push({ e: "turned", unit: u.id });
}

/** It joins the other side and walks its way, rid of everything that was on it. */
export function repaint(ev: RushEvent[], u: Unit, side: Side): void {
  u.side = side;
  u.dir = forward(side);
  u.on = [];
  if (u.wound) u.wound = [];
  ev.push({ e: "turned", unit: u.id }, { e: "repainted", unit: u.id, side });
}

/** What's left of a damage once it lands: none on a shield, twice as much on a mark. */
export const lands = (u: Pick<Unit, "on">, amount: number): number => (has(u, "shielded") ? 0 : has(u, "marked") ? 2 * amount : amount);

/** A single blow (a burst, a zap, a card). Wear from standing pressed together is the step's own. */
export function strike(ev: RushEvent[], u: Unit, full: number): void {
  const amount = lands(u, full);
  if (amount <= 0) return;
  u.hp -= amount;
  ev.push({ e: "hurt", unit: u.id, amount });
}

/** Adds a share of a full wind, in percent (below zero, takes it). `by`: the hand that wound it; 0 for a card. */
export function rewind(ev: RushEvent[], u: Unit, percent: number, by = 0): void {
  const before = u.wind;
  u.wind = Math.max(0, Math.min(u.maxWind, u.wind + Math.round((u.maxWind * percent) / 100)));
  if (u.wind > before) {
    u.idle = 0;
    ev.push({ e: "wound", unit: u.id, by });
  }
}

/** One of each at most: the longer one stays. */
export function putStatus(u: Pick<Unit, "on">, effect: StatusId, left: number, power?: number, by?: string): void {
  const old = u.on.findIndex((s) => s.effect === effect);
  if (old >= 0 && u.on[old]!.left > left) return;
  const status = { effect, left, ...(power !== undefined && { power }), ...(by !== undefined && { by }) };
  if (old >= 0) u.on[old] = status;
  else u.on.push(status);
}

/** One zap that jumps from piece to piece, always to the nearest left within `link` of one already zapped. Tells the whole chain at once. */
export function zap(ev: RushEvent[], side: Side, by: number | null, first: Unit, others: readonly Unit[], amount: number, link: number): void {
  const units = [{ id: first.id, x: first.x, y: first.y, from: null as number | null }];
  const hit = [first];
  const rest = others.filter((u) => u !== first);
  while (rest.length) {
    let best: { at: number; from: Unit; far: number } | null = null;
    for (const from of hit)
      rest.forEach((u, at) => {
        const far = (u.x - from.x) ** 2 + (u.y - from.y) ** 2;
        if (far <= link * link && (!best || far < best.far)) best = { at, from, far };
      });
    if (!best) break;
    const { at, from } = best as { at: number; from: Unit };
    const [u] = rest.splice(at, 1);
    hit.push(u!);
    units.push({ id: u!.id, x: u!.x, y: u!.y, from: from.id });
  }
  ev.push({ e: "zapped", side, by, units });
  for (const u of hit) strike(ev, u, amount);
}
