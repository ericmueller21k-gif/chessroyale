import { buildDeck, CARDS, copiesAllowed, DECK, type CardDef, type CardId } from "@chessroyale/chess/rush";

/** The cards for Rush's own pages (packs, deck, faces), by id, and the deck's filling-in. The cards themselves: packages/chess/src/rush/cards/. */
const BY_ID = new Map(CARDS.map((c) => [c.id, c]));
export const cardOf = (id: CardId): CardDef | undefined => BY_ID.get(id);
export const copiesOf = (list: readonly CardId[], id: CardId): number => list.reduce((n, x) => n + (x === id ? 1 : 0), 0);

/** Whether one more of a card may go in the deck: there's room, you have another copy, and it's under that card's most. */
export function mayAdd(cards: readonly CardId[], deck: readonly CardId[], id: CardId): boolean {
  const c = cardOf(id);
  const inDeck = copiesOf(deck, id);
  return !!c && deck.length < DECK.size && inDeck < Math.min(copiesOf(cards, id), copiesAllowed(c));
}

/** Your deck with its empty places filled from your own cards: as a deck built for you would first, then with whatever fits. */
export function fillDeck(seed: number, cards: readonly CardId[], chosen: readonly CardId[]): CardId[] {
  const deck = [...chosen];
  for (const id of [...buildDeck(seed, cards), ...cards]) if (mayAdd(cards, deck, id)) deck.push(id);
  return deck;
}
