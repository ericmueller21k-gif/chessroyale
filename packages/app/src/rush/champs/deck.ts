import { CHAMPIONS, championDeck, type ChampionId } from "@chessroyale/chess/rush";
import { RUSH } from "@chessroyale/core";

/**
 * The ten champions you play with, kept on this device only. A place is a champion or empty, and it stays where it is: taking one out leaves
 * a gap, and the next one put in takes the first gap, so nothing on the page moves.
 */
export const DECK_SIZE = RUSH.champs.deck;
export type Places = readonly (ChampionId | null)[];
const KNOWN: ReadonlySet<string> = new Set(CHAMPIONS.map((c) => c.id));

/** The ready-made deck: what you start with, and what an empty place is filled from. */
export const READY: readonly ChampionId[] = championDeck(0);

export const EMPTY: Places = Array<null>(DECK_SIZE).fill(null);
export const inDeck = (deck: Places, id: ChampionId): number => deck.filter((x) => x === id).length;
export const filled = (deck: Places): number => deck.filter((x) => x !== null).length;

/** The same champion as often as you like, while there's a gap. */
export function putIn(deck: Places, id: ChampionId): Places {
  const at = deck.indexOf(null);
  return at < 0 || !KNOWN.has(id) ? deck : deck.map((x, i) => (i === at ? id : x));
}
export const takeOut = (deck: Places, at: number): Places => deck.map((x, i) => (i === at ? null : x));

/** The gaps filled from the ready-made deck, first with the champions you haven't chosen. What you chose stays in its place. */
export function fillUp(deck: Places): ChampionId[] {
  const more = [...READY.filter((id) => !deck.includes(id)), ...READY];
  return deck.map((x) => x ?? more.shift()!);
}

export const CHAMPS_KEY = "hunchess.rush.champs";

/** What was kept, made whole: a champion who's gone since leaves a gap, and nothing kept, or nothing readable, is the ready-made deck. */
export function readDeck(text: string | null): Places {
  try {
    const k: unknown = JSON.parse(text ?? "null");
    if (!Array.isArray(k)) return READY;
    return EMPTY.map((_, i) => (typeof k[i] === "string" && KNOWN.has(k[i]) ? k[i] : null));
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
