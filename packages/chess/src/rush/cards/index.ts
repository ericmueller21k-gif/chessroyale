/** Rush's cards: `CARDS` (every one, with its price), `cardDef(id)`, the packs and the decks. */
import type { CardDef, CardId } from "../types.ts";
import { CARD_ROWS } from "./cards.ts";
import { packTools } from "./packs.ts";
import { costOf } from "./price.ts";

export const CARDS: readonly CardDef[] = CARD_ROWS.map((row) => ({ ...row, cost: costOf(row) }));

const BY_ID: ReadonlyMap<CardId, CardDef> = new Map(CARDS.map((c) => [c.id, c]));
export const cardDef = (id: CardId): CardDef | undefined => BY_ID.get(id);

export const { openPacks, deckProblem, buildDeck, deckFor } = packTools(CARDS);
export { DECK, PACK, copiesAllowed } from "./packs.ts";
export { PAWN_WORTH, PAWN_HP, costOf } from "./price.ts";
