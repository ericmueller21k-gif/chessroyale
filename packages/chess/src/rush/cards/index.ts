/** Rush's cards: `CARDS` (every one, with its price), the packs and the decks. Loading this gives the rules the cards (registry.ts). */
import type { CardDef } from "../types.ts";
import { registerCards } from "../registry.ts";
import { CARD_ROWS } from "./cards.ts";
import { packTools } from "./packs.ts";
import { costOf } from "./price.ts";

export const CARDS: readonly CardDef[] = CARD_ROWS.map((row) => ({ ...row, cost: costOf(row) }));
registerCards(CARDS);

export const { openPacks, deckProblem, buildDeck, deckFor } = packTools(CARDS);
export { DECK, PACK, copiesAllowed } from "./packs.ts";
export { costOf, UNIT } from "./price.ts";
