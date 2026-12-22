import type { ChampionCopy } from "./champions.ts";
import { WELCOME_GIFT } from "./settings.ts";
import { WELCOME_TEXT } from "./welcome.ts";

/**
 * The Welcome Champion Capsule (Eric, Dec 21: "a random champion capsule that is a non-tradable"; docs/areas/shop.md): one free random
 * champion in a random color per account, ever, beside the first Welcome Crate. Given on the first visit, it opens at
 * WELCOME_GIFT.openLevel with the shop's own way of rolling (champions.ts `rollChampion`) over its own list, WELCOME_GIFT.championCapsule.
 * The server gives and opens it (server's champion-capsule.ts); the champion it gives can never be traded. While the list is empty, nobody
 * gets or sees one.
 */

/** The champions a capsule can give (none: it's off). */
export const capsuleRoll = (): readonly string[] => WELCOME_GIFT.championCapsule;

/** What the app hears about a capsule still to show. `got`: opened, and its opening not watched to the end yet (the champion it gave). */
export interface CapsuleState {
  got?: ChampionCopy;
}

/** Player-visible text. */
export const CAPSULE_TEXT = {
  name: "Welcome Champion Capsule",
  free: "Free, one per account",
  inside: "It holds one random champion in a random color.",
  never: "The champion is yours to use, but you can never trade it.",
  locked: WELCOME_TEXT.locked,
  tooLow: WELCOME_TEXT.tooLow.replace("Welcome Crate", "Welcome Champion Capsule"),
  /** The opening's file didn't come, so nothing was opened. */
  noOpening: "Check your connection, reload the page and try again. Your capsule is still closed.",
  /** Its answer never came: another tap asks about the same capsule. */
  lost: "We couldn't reach the server. Tap Open to try again.",
  busy: "Something went wrong. Please try again.",
  /** Opened, and the champion it gave is newer than what the server knows. */
  reload: "Your champion is in your locker. Reload the page to see it.",
  none: "You have no Welcome Champion Capsule to open.",
  /** The first Welcome Crate's notice, when a capsule came with it: its title, and its line below the level they open at and from it. */
  waiting: "A Welcome Crate and a Champion Capsule are waiting for you",
  whereLocked: `The crate is under Crates and the capsule is under Champions. Both open at level\u00a0${WELCOME_GIFT.openLevel}, and neither can be traded.`,
  where: "The crate is under Crates and the capsule is under Champions. Neither can be traded.",
} as const;
