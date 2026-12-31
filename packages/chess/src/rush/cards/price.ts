/**
 * What a card costs. The rule of thumb: **a card costs what it's worth in pawns that cross on their own** (a pawn wound just enough to get
 * across is 1), so playing a card or sending pieces is always a fair choice. Nobody writes a price: it's worked out here from what the card
 * does, so a changed number changes its price too.
 *   - Reach: 1 for your file, 1.6 for 3 files, 2.6 for the whole board (there's more to catch, never in one place).
 *   - An effect on both sides costs 0.6 of one on theirs alone.
 *   - A hero is 3 pawns, and what he does as he lands is 0.6 of its price.
 *   - Rounded to a quarter of a pawn, between half a pawn and 4.5 pawns, so a full bar always pays for any card.
 */
import type { CardDef, CardEffect, StatusId, UnitKind } from "../types.ts";

/** What a pawn that gets across alone takes from the bar (thousandths): the one number that ties the prices to the rules' own. */
export const PAWN_WORTH = 200;
/** A plain pawn's life, which a card's damage is measured against. */
export const PAWN_HP = 100;

const REACH = { file: 1, wide: 1.6, board: 2.6 } as const;
/** A second of each, on one file. The ones with a `power` are priced at 50% and scale with it. */
const STATUS: Record<StatusId, number> = { frozen: 0.32, stuck: 0.26, slowed: 0.17, hasted: 0.17, shielded: 0.25, hidden: 0.12, strong: 0.2, burning: 0.3 };
const SENT: Partial<Record<UnitKind, number>> = { tiny: 0.35, pawn: 0.8, passer: 0.8, knight: 1.6, bishop: 1.6, rook: 2.6, queen: 3.6, king: 2.2, jester: 1.2, clock: 1.2, hand: 0.6, fork: 1.2, broker: 1.4 };

const who = (e: { who: string }) => (e.who === "all" ? 0.6 : 1);

/** One effect's worth, in pawns. */
export function worthOf(e: CardEffect): number {
  switch (e.do) {
    case "status": return STATUS[e.status] * (e.steps / 20) * ((e.power ?? 50) / 50) * REACH[e.where] * who(e);
    case "damage": return 1.1 * (e.amount / PAWN_HP) * REACH[e.where] * who(e);
    case "turn": return 1.5 * REACH[e.where] * who(e);
    case "shove": return 0.5 * e.squares * REACH[e.where] * who(e);
    case "pull": return 3;
    case "wind": return 0.3 * e.notches * REACH[e.where];
    case "unwind": return 0.35 * e.notches * REACH[e.where];
    case "send": return e.count * (SENT[e.kind] ?? 1) * Math.min(1, 0.4 + 0.12 * e.notches);
    case "swap": return 3 * who(e);
    case "wall": return e.ranks * 0.6 + (e.steps / 20) * 0.08 + (e.hp / PAWN_HP) * 0.15;
    case "zapSame": return 1.3 * (e.amount / PAWN_HP) * REACH[e.where];
    case "bar": return 0.5 * (e.amount / PAWN_WORTH);
    case "draw": return 0.5 * e.count;
    case "upgrade": return (Math.abs(e.percent) / 100) * 4 * (e.kinds === "all" ? 2.5 : 0.7 + 0.3 * e.kinds.length);
    case "hero": return 3;
  }
}

/** A card's cost from the bar. */
export function costOf(card: Pick<CardDef, "type" | "effects">): number {
  const pawns = card.effects.reduce((n, e) => n + worthOf(e) * (card.type === "hero" && e.do !== "hero" ? 0.6 : 1), 0);
  return Math.min(4.5, Math.max(0.5, Math.round(pawns * 4) / 4)) * PAWN_WORTH;
}
