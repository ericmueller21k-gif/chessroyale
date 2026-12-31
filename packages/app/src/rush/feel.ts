import { isTurned, type Battle, type CardDef, type PieceId, type Unit, type UnitKind } from "@chessroyale/chess/rush";
import { unitDef } from "./rules.ts";

/**
 * How Rush feels under a hand and on the board, as numbers and small pure functions: each piece's own gait, the squash of a blow, the leap
 * out of the strip, the first touch of two pieces, and the squares a card reaches. draw.ts draws with it and Battle.tsx sounds it.
 */

/** Pieces of a line stand this far to its left and right by turns, in squares, or the tall ones hide each other. */
export const STAGGER = 0.15;
/** A piece is drawn this much of its size on the board, so one right behind another still shows. */
export const PIECE_SIZE = 0.92;

/** A piece leaps from its arrow onto the board in this long. */
export const LEAP_MS = 170;
/** A piece is drawn this far behind the rules, ms, so a change of speed or a nudge apart is a glide. */
export const EASE_MS = 32;
/** Wind this low (steps) and it's tired: there's still time to send a hand. */
export const TIRED_STEPS = 50;

export interface Gait {
  /** Squares it covers in one round of its walk (two steps). */
  stride: number;
  /** How high it bounces at each step, how much it gives as it lands, and how far it rocks to a side, in squares. */
  bob: number;
  give: number;
  rock: number;
}
/** The pawn trots, the rook grinds, the knight canters and lands with its weight, the jester skips, the clock tips from side to side. */
export const GAITS: Record<PieceId | "tiny", Gait> = {
  pawn: { stride: 0.46, bob: 0.06, give: 0.07, rock: 0 },
  passer: { stride: 0.8, bob: 0.08, give: 0.05, rock: 0 },
  knight: { stride: 0.9, bob: 0.17, give: 0.15, rock: 0 },
  bishop: { stride: 0.6, bob: 0.02, give: 0.02, rock: 0.05 },
  rook: { stride: 0.34, bob: 0.012, give: 0.05, rock: 0.025 },
  queen: { stride: 0.42, bob: 0.015, give: 0.025, rock: 0.02 },
  king: { stride: 0.5, bob: 0.05, give: 0.09, rock: 0 },
  jester: { stride: 0.56, bob: 0.14, give: 0.1, rock: 0.04 },
  clock: { stride: 0.44, bob: 0.02, give: 0.03, rock: 0.055 },
  hand: { stride: 0.42, bob: 0.04, give: 0.03, rock: 0.02 },
  fork: { stride: 0.5, bob: 0.11, give: 0.1, rock: 0 },
  broker: { stride: 0.36, bob: 0.02, give: 0.04, rock: 0.03 },
  tiny: { stride: 0.34, bob: 0.07, give: 0.06, rock: 0 },
};

/** How a piece stands at this point of its way: up and to a side in squares, and how tall (1: as it's drawn). */
export interface Stance { up: number; side: number; tall: number }
/** `went`: squares walked so far. */
export function stanceOf(kind: PieceId | "tiny", went: number): Stance {
  const g = GAITS[kind];
  const p = (went / g.stride) * 2;
  const f = p - Math.floor(p);
  const air = 4 * f * (1 - f);
  return { up: g.bob * air, side: g.rock * Math.sin(p * Math.PI), tall: 1 + g.give * (0.4 * air - (1 - air) ** 3) };
}

/** Struck `ms` ago by a blow of 0 to 1: how tall it is, squashed at once and springing back. */
export const squash = (ms: number, blow: number): number => (ms < 0 || ms > 320 ? 1 : 1 - 0.3 * blow * Math.exp(-ms / 85) * Math.cos(ms / 42));
/** And how far it's knocked back, in squares. */
export const recoil = (ms: number, blow: number): number => (ms < 0 || ms > 240 ? 0 : 0.17 * blow * Math.sin((ms / 240) ** 0.5 * Math.PI));

/** A turned piece turns forward again by itself, and winds itself up for it over the last this many steps (a second). */
export const COIL_STEPS = 20;
/** The steps until a turned piece turns forward by itself: 0 if it isn't about to, or has no wind to. (`back` is every piece's in the rules' next round; a queen keeps hers in `next` until then.) */
const backIn = (u: Unit): number => (!isTurned(u) || u.wind <= 0 ? 0 : ((u as Unit & { back?: number }).back ?? (u.kind === "queen" ? u.next : 0) ?? 0));
/** How far it is wound up for its turn, 0 to 1 (`part`: how far into the next step). */
export const coilOf = (u: Unit, part = 0): number => {
  const left = backIn(u);
  return left && left <= COIL_STEPS ? Math.min(1, (COIL_STEPS - left + part) / COIL_STEPS) : 0;
};
/** It starts at the next step. */
export const coilsNext = (u: Unit): boolean => backIn(u) === COIL_STEPS + 1;

/** Two pieces of the two sides that have just come together, and with how much weight (0 to 1). */
export interface Met { a: number; b: number; x: number; y: number; weight: number }
/** Pieces that part for a moment while they push are still at it: only after this many steps apart is it a new meeting. */
const APART_STEPS = 10;
const HEAVY = 80;

/** Finds the first touches after each step. (The rules tell of a push every half second, so a meeting would be heard up to that late.) */
export class Meetings {
  private last = new Map<number, number>();
  after(b: Battle): Met[] {
    const met: Met[] = [];
    for (const u of b.units) {
      if (u.against === undefined) continue;
      const o = b.units.find((v) => v.id === u.against);
      const fresh = (id: number) => b.tick - (this.last.get(id) ?? -99) > APART_STEPS;
      if (o && u.side === 0 && (fresh(u.id) || fresh(o.id))) {
        const push = unitDef(b, u.side, u.kind).push + unitDef(b, o.side, o.kind).push;
        met.push({ a: u.id, b: o.id, x: (u.x + o.x) >> 1, y: (u.y + o.y) >> 1, weight: Math.min(1, push / HEAVY) });
      }
    }
    for (const u of b.units) if (u.against !== undefined) this.last.set(u.id, b.tick);
    if (this.last.size > 80) for (const id of this.last.keys()) if (!b.units.some((u) => u.id === id)) this.last.delete(id);
    return met;
  }
}

/** The files a card reaches from an arrow's file (null: nothing on the board), what it puts there, and the rank its wall stands on. */
export function reachesOf(card: CardDef, aim: number): { from: number; to: number; drops?: UnitKind; wall?: number } | null {
  let from = 8;
  let wall: number | undefined;
  let to = -1;
  let drops: UnitKind | undefined;
  for (const e of card.effects) {
    if (e.do === "wall") wall = 1 + e.ranks;
    if (e.do === "hero") drops = `hero:${e.hero}`;
    else if (e.do === "send") drops ??= e.kind;
    const where = e.do === "hero" ? "file" : e.do === "wall" || e.do === "pull" ? "board" : "where" in e ? e.where : null;
    if (!where) continue;
    const [f, t] = where === "file" ? [aim, aim] : where === "wide" ? [Math.max(0, aim - 1), Math.min(7, aim + 1)] : [0, 7];
    [from, to] = [Math.min(from, f), Math.max(to, t)];
  }
  return to < 0 ? null : { from, to, drops, wall };
}

/** Frames this long (ms, the middle one of so many) are slow, and the battle is then drawn at the next of these: canvas pixels for one of the page's. */
const SLOW_MS = 20;
const SLOW_OVER = 60;
const SHARPNESS = [2, 1.5];
/** How sharp a battle is drawn, at most: as sharp as the screen (up to 3) until its frames stay slow, then less. */
export class Sharpness {
  most = 3;
  private times: number[] = [];
  private first = 0;
  private settled = false;
  /** After each frame of a battle under way, drawn at `drawn`: true when it's to be drawn at another sharpness from now on. */
  frame(ms: number, drawn: number): boolean {
    if (this.settled || this.times.push(ms) < SLOW_OVER) return false;
    const middle = this.times.sort((a, b) => a - b)[SLOW_OVER / 2]!;
    this.times = [];
    const next = SHARPNESS.find((s) => s < drawn - 0.01);
    if (next && middle > SLOW_MS) {
      this.first ||= middle;
      this.most = next;
      return true;
    }
    if (next) return false;
    // (The least sharp, and no faster for it: the phone itself holds the page to 30 a second, as a low battery does. It's sharp again, for good.)
    this.settled = true;
    if (!this.first || middle < this.first * 0.9) return false;
    this.most = 3;
    return true;
  }
}

/** How far a point is outside a box, px (0 inside). */
export const outside = (r: { left: number; right: number; top: number; bottom: number }, x: number, y: number): number => Math.max(0, r.left - x, x - r.right, r.top - y, y - r.bottom);
