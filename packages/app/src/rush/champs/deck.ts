import { champ } from "./roster.ts";

/**
 * The ten champions you play with, kept on this device only. A place is a champion or empty, and it stays where it is: taking one out leaves
 * a gap, and the next one put in takes the first gap, so nothing on the page moves.
 */
export const DECK_SIZE = 10;
export type Places = readonly (string | null)[];

/** The ready-made deck: what you start with, and what an empty place is filled from. A few of each price, and no champion twice. */
export const READY: readonly string[] = ["dash", "gingerbread", "grex", "timber", "pig", "bigboy", "hopper", "smudgy", "alfil", "stranger"];

export const EMPTY: Places = Array<null>(DECK_SIZE).fill(null);
export const inDeck = (deck: Places, id: string): number => deck.filter((x) => x === id).length;
export const filled = (deck: Places): number => deck.filter((x) => x !== null).length;

/** The same champion as often as you like, while there's a gap. */
export function putIn(deck: Places, id: string): Places {
  const at = deck.indexOf(null);
  return at < 0 || !champ(id) ? deck : deck.map((x, i) => (i === at ? id : x));
}
export const takeOut = (deck: Places, at: number): Places => deck.map((x, i) => (i === at ? null : x));

/** The gaps filled from the ready-made deck, first with the champions you haven't chosen. What you chose stays in its place. */
export function fillUp(deck: Places): string[] {
  const more = [...READY.filter((id) => !deck.includes(id)), ...READY];
  return deck.map((x) => x ?? more.shift()!);
}

export const CHAMPS_KEY = "hunchess.rush.champs";

/** What was kept, made whole: a champion who's gone since leaves a gap, and nothing kept, or nothing readable, is the ready-made deck. */
export function readDeck(text: string | null): Places {
  try {
    const k: unknown = JSON.parse(text ?? "null");
    if (!Array.isArray(k)) return READY;
    return EMPTY.map((_, i) => (typeof k[i] === "string" && champ(k[i]) ? k[i] : null));
  } catch {
    return READY;
  }
}
export function loadDeck(): Places {
  try {
    return readDeck(localStorage.getItem(CHAMPS_KEY));
  } catch {
    return READY;
  }
}
export function keepDeck(deck: Places): void {
  try {
    localStorage.setItem(CHAMPS_KEY, JSON.stringify(deck));
  } catch {
    /* No storage: kept for this visit only. */
  }
}
