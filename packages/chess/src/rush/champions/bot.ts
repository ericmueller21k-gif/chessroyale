import { fileOf, LENGTH } from "../acts.ts";
import { FILES, type Battle, type PieceId, type Side } from "../types.ts";
import { unitDef } from "../units.ts";
import { whyNot } from "./hand.ts";
import { championDef } from "./index.ts";
import type { ChampionId } from "./types.ts";

/** The computer's champions: which card it sets its mind on, where it drops him, and what it sends at the other side's. */

type Dice = (n: number) => number;
export interface Wanted { slot: number; champ: ChampionId }

/** The card it goes for next: any it sees, a bigger one more often, since those take longer to save for. Null with two out or nothing to pick. */
export function wants(b: Battle, side: Side, pick: Dice): Wanted | null {
  const open = b.sides[side].champs.cards.flatMap((champ, slot) => {
    const why = champ && whyNot(b, side, champ);
    return champ && why !== "same" && why !== "out" ? [{ slot, champ }] : [];
  });
  open.sort((p, q) => championDef(p.champ).cost - championDef(q.champ).cost || p.slot - q.slot);
  let at = pick(Math.max(1, open.reduce((n, o) => n + weight(o), 0)));
  return open.find((o) => (at -= weight(o)) < 0) ?? null;
}

const weight = (w: Wanted): number => 4 + championDef(w.champ).cost ** 2;

/** Still there to be played: his card hasn't gone and he isn't out. */
export const stillWants = (b: Battle, side: Side, w: Wanted): boolean => {
  const why = b.sides[side].champs.cards[w.slot] === w.champ ? whyNot(b, side, w.champ) : "same";
  return why !== "same" && why !== "out";
};

/** His own bar has him, or will in a moment, and the meter doesn't yet: it saves. */
export const savesFor = (b: Battle, side: Side, w: Wanted): boolean => {
  const cost = championDef(w.champ).cost * 1000;
  return b.sides[side].champs.bar >= cost - 300 && b.sides[side].bar < cost;
};

/** Where he'd be in the way of the most, away from the one who's out already; near the middle on an empty board. */
export function dropFile(b: Battle, side: Side, pick: Dice): number {
  const friend = b.champs.find((c) => c.side === side);
  const worth = (file: number): number => {
    let n = 200 - Math.abs(file - 3.5) * 40 + pick(150);
    if (friend) n -= Math.max(0, 3 - Math.abs(fileOf(friend.homeX) - file)) * 250;
    for (const u of b.units) if (u.side !== side && u.wind > 0 && (side === 0 ? u.y : LENGTH - u.y) > 1500) n += Math.max(0, 2 - Math.abs(fileOf(u.x) - file)) * 60 * unitDef(b, u.side, u.kind).points;
    return n;
  };
  const files = Array.from({ length: FILES }, (_, file) => ({ file, n: worth(file) }));
  return files.sort((p, q) => q.n - p.n)[0]!.file;
}

/** How long it waits between two pieces it sends at theirs: less for a bigger one. */
export function huntEvery(b: Battle, side: Side, steps: number): number {
  const cost = Math.max(...b.champs.filter((c) => c.side !== side).map((c) => championDef(c.champ).cost));
  return Math.round((steps * 4) / (3 + cost));
}

/** What wears a champion down for its cost, the best first. */
const HUNTERS: readonly PieceId[] = ["broker", "fork", "pawn", "clock", "queen"];

/** Something to send at one of theirs, the one nearest to being beaten first. */
export function hunt(b: Battle, side: Side, pick: Dice): { piece: PieceId; file: number }[] {
  const them = b.champs.filter((c) => c.side !== side).sort((p, q) => p.hp - q.hp || p.id - q.id)[0];
  if (!them) return [];
  const can = HUNTERS.filter((p) => unitDef(b, side, p).cost <= b.sides[side].bar);
  if (!can.length) return [];
  const piece = can[pick(Math.min(3, can.length))]!;
  const send = { piece, file: fileOf(them.homeX) };
  return piece === "pawn" ? [send, send] : [send];
}

/** Whether one of theirs stands around on this file, for a piece that wants to get across. */
export const guarded = (b: Battle, side: Side, file: number): boolean => b.champs.some((c) => c.side !== side && Math.abs(fileOf(c.homeX) - file) <= 1);
