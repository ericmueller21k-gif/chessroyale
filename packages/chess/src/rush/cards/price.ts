/**
 * What a card costs, 1 to 9 of the bar's 10. The rule of thumb: **1 is a pawn that crosses the board on its own, and a card costs about
 * what it would take in pieces to do the same.** Nobody writes a price: it's worked out here from what the card does, so a changed number
 * changes its price too.
 *   - Reach: 1 for your file, 2 for 3 files, 3.2 for the whole board (there's more to catch, and it's never all in one place).
 *   - An effect on both sides costs 0.7 of one on theirs alone.
 *   - Pieces a card sends cost 0.8 of what winding them would.
 *   - A hero is 5.5 (a rook's price), and what he does as he lands is half its own.
 */
import { RUSH } from "@chessroyale/core";
import type { CardDef, CardEffect, StatusId } from "../types.ts";

/** What 1 on a card's face takes from the bar. */
export const UNIT = 1000;
/** A plain pawn's life: a blow that beats a pawn is worth 1.6, one that beats a rook more. */
const PAWN_HP = RUSH.pieces.pawn.hp;

const REACH = { file: 1, wide: 2, board: 3.2 } as const;
/** A second of each, on one file. The ones with a `power` are priced at 50% and scale with it. */
const STATUS: Partial<Record<StatusId, number>> = { frozen: 0.55, stuck: 0.45, slowed: 0.28, hasted: 0.28, shielded: 0.36, hidden: 0.75, strong: 0.28, burning: 0.5 };

const who = (e: { who: string }) => (e.who === "all" ? 0.7 : 1);

/** One effect's worth, in pawns that cross. */
export function worthOf(e: CardEffect): number {
  switch (e.do) {
    case "status": return (STATUS[e.status] ?? 0.5) * (e.steps / 20) * ((e.power ?? 50) / 50) * REACH[e.where] * who(e);
    case "damage": return 1.7 * Math.sqrt(e.amount / PAWN_HP) * REACH[e.where] * who(e);
    case "turn": return 2.5 * REACH[e.where] * who(e);
    case "shove": return 0.9 * e.squares * REACH[e.where] * who(e);
    case "pull": return 1.5 + e.steps / 20;
    case "wind": case "unwind": return 0.5 * e.notches * REACH[e.where];
    case "send": return (0.8 * e.count * Math.max(100, e.kind.startsWith("hero:") ? 700 : RUSH.pieces[e.kind as keyof typeof RUSH.pieces].notchCost) * e.notches) / UNIT;
    case "swap": return 2.8;
    case "wall": return e.ranks * 0.8 + (e.steps / 20) * 0.15 + (e.hp * e.ranks) / 150;
    case "zapSame": return 2.4 * Math.sqrt(e.amount / PAWN_HP) * (e.where === "file" ? 1 : 1.6);
    case "bar": return (0.35 * e.amount) / UNIT;
    case "draw": return 0.6 * e.count;
    case "upgrade": return 1.6 + (Math.abs(e.percent) / 100) * 4 * (e.kinds === "all" ? 2.6 : 0.7 + 0.3 * e.kinds.length);
    case "hero": return 5.5;
  }
}

/** A card's cost from the bar, in thousandths. */
export function costOf(card: Pick<CardDef, "type" | "effects">): number {
  const pawns = card.effects.reduce((n, e) => n + worthOf(e) * (card.type === "hero" && e.do !== "hero" ? 0.5 : 1), 0);
  return Math.min(9, Math.max(1, Math.round(pawns))) * UNIT;
}
