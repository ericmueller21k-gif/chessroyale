/**
 * What a card costs, 1 to 9 of the bar's 10. The rule of thumb: **1 is a pawn that crosses the board on its own, and a card costs about
 * what it would take in pieces to do the same.** Nobody writes a price: it's worked out here from what the card does, so a changed number
 * changes its price too.
 *   - Reach: 1 for your file, 2 for 3 files, 3.2 for the whole board (there's more to catch, and it's never all in one place).
 *   - An effect on both sides costs under half of one on theirs alone.
 *   - Pieces a card sends cost about what sending them would.
 *   - An action takes a third off: it has to beat a tap on a piece, which is always there.
 *   - A stronger card of a family always costs at least 1 more than the one below it, and a legendary at least 6.
 *   - A hero is 7, and what he does as he lands is half its own.
 * The numbers are set by whole decks of each kind against each other: `rush-balance.ts decks` and `effects` (reports/rush-balance.md).
 */
import { RUSH } from "@chessroyale/core";
import type { CardDef, CardEffect, Level, StatusId } from "../types.ts";

/** What 1 on a card's face takes from the bar. */
export const UNIT = 1000;
/** A plain pawn's life: a blow that beats a pawn is worth 1.6, one that beats a rook more. */
const PAWN_HP = RUSH.pieces.pawn.hp;

const REACH = { file: 1, wide: 2, board: 3.2 } as const;
/** A second of each, on one file. The ones with a `power` are priced at 50% and scale with it. */
const STATUS: Partial<Record<StatusId, number>> = { frozen: 0.3, stuck: 0.45, slowed: 0.28, hasted: 0.28, shielded: 0.17, hidden: 0.1, strong: 0.2, burning: 0.5 };

/** What 1% of each upgrade is worth beside 1% more life. */
const UPGRADE = { hp: 1, push: 1, speed: 1, hit: 0.7, wind: 3.5, points: 0.6, cost: 1.4 } as const;

const who = (e: { who: string }) => (e.who === "all" ? 0.45 : 1);

/** One effect's worth, in pawns that cross. */
export function worthOf(e: CardEffect): number {
  switch (e.do) {
    case "status": return (STATUS[e.status] ?? 0.5) * (e.steps / 20) * ((e.power ?? 50) / 50) * REACH[e.where] * who(e);
    case "damage": return 1.7 * Math.sqrt(e.amount / PAWN_HP) * REACH[e.where] * who(e);
    case "turn": return 4 * REACH[e.where] * who(e);
    case "shove": return 0.55 * e.squares * REACH[e.where] * who(e);
    case "pull": return 1.5 + e.steps / 20;
    case "wind": case "unwind": return 0.9 + 0.032 * e.percent * REACH[e.where];
    case "send": return (1.1 * e.count * Math.max(500, e.kind.startsWith("hero:") ? 6000 : RUSH.pieces[e.kind as keyof typeof RUSH.pieces].cost)) / UNIT;
    case "swap": return 3.5 + 2 * e.count + { file: 0, wide: 1, board: 1.5 }[e.where];
    case "wall": return e.ranks * 0.6 + (e.steps / 20) * 0.1 + (e.hp * e.ranks) / 200;
    case "zapSame": return 1.5 * Math.sqrt(e.amount / PAWN_HP) * (e.where === "file" ? 1 : 1.6);
    case "bar": return (0.4 * e.amount) / UNIT;
    case "draw": return 0.6 * e.count;
    case "upgrade": return 1 + (Math.abs(e.percent) / 100) * 1.6 * UPGRADE[e.stat] * (e.kinds === "all" ? 2.6 : 0.7 + 0.3 * e.kinds.length);
    case "hero": return 7;
  }
}

/** What's taken off at each level: a card has to beat simply sending pieces, and the higher levels come late, when few turns are left. */
export const LEVEL_PRICE: Record<Level, number> = { 1: 1, 2: 0.87, 3: 0.7 };

/** What's left of an action's price: it has to beat a tap on a piece, which is always there. */
const ACTION_PRICE = 0.7;

/** A card's cost from the bar by what it does, in thousandths. */
function costOf(card: Pick<CardDef, "type" | "effects" | "tier" | "rarity">): number {
  const pawns = card.effects.reduce((n, e) => n + worthOf(e) * (card.type === "hero" && e.do !== "hero" ? 0.5 : 1), 0);
  // (A level 1 hero gets level 2's price, so an early hero is a real choice beside a late one.)
  const off = (card.type === "action" ? ACTION_PRICE : 1) * LEVEL_PRICE[card.type === "hero" && card.tier === 1 ? 2 : card.tier];
  return Math.min(9, Math.max(card.rarity === "legendary" ? 6 : 1, Math.round(pawns * off))) * UNIT;
}

/** Every card with its cost: each strength of a family is at least 1 above the one before it. */
export function priced(rows: readonly Omit<CardDef, "cost">[]): CardDef[] {
  const cost = new Map(rows.map((r) => [r, costOf(r)]));
  for (const r of [...rows].sort((a, b) => a.tier - b.tier)) {
    const below = rows.filter((x) => x.family === r.family && x.tier < r.tier).map((x) => cost.get(x)!);
    if (below.length) cost.set(r, Math.max(cost.get(r)!, Math.max(...below) + UNIT));
  }
  return rows.map((r) => ({ ...r, cost: cost.get(r)! }));
}
