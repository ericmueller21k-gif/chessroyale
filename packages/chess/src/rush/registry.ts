import type { CardDef, CardId } from "./types.ts";

/** The cards the rules know, by id. The card data adds itself here (cards/index.ts), so the rules never import the cards. */
const CARDS = new Map<CardId, CardDef>();

export function registerCards(cards: readonly CardDef[]): void {
  for (const c of cards) CARDS.set(c.id, c);
}

export const cardDef = (id: CardId): CardDef | undefined => CARDS.get(id);
