import type { BotSkill, CardId } from "@chessroyale/chess/rush";
import { cardOf, mayAdd } from "./cards.ts";

/** What Rush keeps, on this device only: the cards from your packs, your deck and the computer's level. */
export const SKILLS = ["easy", "normal", "hard"] as const satisfies readonly BotSkill[];
export type Skill = BotSkill;
export interface Kept {
  /** Every card from the packs you opened, one entry a copy. Empty: no packs yet. */
  cards: CardId[];
  deck: CardId[];
  skill: Skill;
}

export const RUSH_KEY = "hunchess.rush";
const NOTHING: Kept = { cards: [], deck: [], skill: "normal" };

/** What was kept, made whole: a card that's gone since, or a deck its cards can't fill, is dropped, and anything unreadable is nothing. */
export function readKept(text: string | null): Kept {
  try {
    const k = JSON.parse(text ?? "null") as Partial<Kept> | null;
    if (!k || typeof k !== "object") return NOTHING;
    const ids = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is CardId => typeof x === "string" && !!cardOf(x)) : []);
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
