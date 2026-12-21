import type { ChampionCopy } from "./champions.ts";
import { WELCOME_TEXT } from "./welcome.ts";

/**
 * The Welcome Champion Capsule (Eric, Dec 21: "a random champion capsule that is a non-tradable"; docs/areas/shop.md): one free random
 * champion in a random color per account, ever, beside the first Welcome Crate. Given on the first visit, it opens at
 * WELCOME_GIFT.openLevel with the shop's own roll (champions.ts `rollChampion`). The server gives and opens it (server's
 * champion-capsule.ts); the champion it gives can never be traded. While SHOP.champions.roll is empty, nobody gets or sees one.
 */

/** What the app hears about a capsule still to show. `got`: opened, and its opening not watched to the end yet (the champion it gave). */
export interface CapsuleState {
  got?: ChampionCopy;
}

/** Player-visible text. */
export const CAPSULE_TEXT = {
  name: "Welcome Champion Capsule",
  free: "Free, one per account",
  inside: "It holds one random champion in a random color, with the same odds as the ones you buy.",
  never: "The champion is yours to use, but you can never trade it.",
  locked: WELCOME_TEXT.locked,
  tooLow: WELCOME_TEXT.tooLow.replace("Welcome Crate", "Welcome Champion Capsule"),
  none: "You have no Welcome Champion Capsule to open.",
  /** The first Welcome Crate's notice, when a capsule came with it. */
  waiting: "A Welcome Crate and a Champion Capsule are waiting for you",
} as const;
