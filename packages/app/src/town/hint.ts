/**
 * The first-time hint (Dec 4, the town audit's S7; Eric: "the white's the way to go"): one sentence in a white bubble over your pawn,
 * shown until you first walk and never again on this device. No DOM here: Town.tsx shows it and tells this when you've walked.
 */
export const HINT = {
  phone: "Tap where you want to go.",
  computer: "Click where you want to go.",
  /** The bubble's tail ends this many pixels above your pawn's head: over your name tag. */
  above: 33,
} as const;

const MOVED_KEY = "brc.townMoved";

/** Whether you've walked in the town on this device before. (No storage: not yet, so the hint shows.) */
export function hasMoved(): boolean {
  try {
    return localStorage.getItem(MOVED_KEY) === "1";
  } catch {
    return false;
  }
}
export function noteMoved(): void {
  try {
    localStorage.setItem(MOVED_KEY, "1");
  } catch {
    // (No storage: the hint shows again next visit.)
  }
}
