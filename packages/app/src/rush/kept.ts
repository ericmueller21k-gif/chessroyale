import type { CardId } from "@chessroyale/chess/rush";
import { cardDef, DECK_SIZE, mostOf } from "./cards-source.ts";

/** What Rush keeps, on this device only: the cards from your packs, your deck and the computer's level. */
export const SKILLS = ["easy", "normal", "hard"] as const;
export type Skill = (typeof SKILLS)[number];
export interface Kept {
  /** Every card from the packs you opened, one entry a copy. Empty: no packs yet. */
  cards: CardId[];
  deck: CardId[];
  skill: Skill;
}

export const RUSH_KEY = "hunchess.rush";
const NOTHING: Kept = { cards: [], deck: [], skill: "normal" };

export const copiesOf = (list: readonly CardId[], id: CardId): number => list.reduce((n, x) => n + (x === id ? 1 : 0), 0);

/** Whether one more of a card may go in the deck: there's room, you have another copy, and it's under that card's most. */
export function mayAdd(cards: readonly CardId[], deck: readonly CardId[], id: CardId): boolean {
  const c = cardDef(id);
  const inDeck = copiesOf(deck, id);
  return !!c && deck.length < DECK_SIZE && inDeck < Math.min(copiesOf(cards, id), mostOf(c));
}

/** What was kept, made whole: a card that's gone since, or a deck its cards can't fill, is dropped, and anything unreadable is nothing. */
export function readKept(text: string | null): Kept {
  try {
    const k = JSON.parse(text ?? "null") as Partial<Kept> | null;
    if (!k || typeof k !== "object") return NOTHING;
    const ids = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is CardId => typeof x === "string" && !!cardDef(x)) : []);
    const cards = ids(k.cards);
    const deck: CardId[] = [];
    for (const id of ids(k.deck)) if (mayAdd(cards, deck, id)) deck.push(id);
    return { cards, deck, skill: SKILLS.includes(k.skill as Skill) ? (k.skill as Skill) : NOTHING.skill };
  } catch {
    return NOTHING;
  }
}

export function loadKept(): Kept {
  try {
    return readKept(localStorage.getItem(RUSH_KEY));
  } catch {
    return NOTHING;
  }
}

export function keep(k: Kept): void {
  try {
    localStorage.setItem(RUSH_KEY, JSON.stringify(k));
  } catch {
    /* No storage: kept for this visit only. */
  }
}
