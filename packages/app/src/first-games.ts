import { FIRST_HOUR } from "@chessroyale/core";
import { account } from "./account.ts";

/**
 * A new player's first games (Dec 3, the first-hour review; docs/decisions/2026-12-03-first-hour-fixes.md).
 *
 * How many games a player has finished: the server's count for an account (its Welcome Crates' meter, `locker.welcome.games`) or, for
 * anyone, the games that reached their result on this device (`noteGameFinished`, kept in storage), whichever is more. e2e starts every
 * context with this device's count past the first games (helpers.ts); a test of a new player sets `test.use({ newPlayer: true })`.
 *
 * - Home's pop-ups that open by themselves (the Welcome Crate's notice, Daily Quests, the Weekly Cup): none before the first finished
 *   game, and after it at most one per home visit. One that's due and doesn't get the visit stays due (each keeps its own "seen" rule),
 *   so it opens on a later visit. A tap that opens one (the Quests button, the Events card) is never held back.
 * - The bots' votes in a player's first FIRST_HOUR.steadyBotGames games: `steadyBots`.
 */
export const GAMES_KEY = "hunchess.gamesFinished";

export type HomePopup = "welcome" | "quests" | "cup" | "forger" | "cut";

let here = 0;

function stored(): number {
  try {
    return Math.max(0, Number(localStorage.getItem(GAMES_KEY)) || 0);
  } catch {
    return 0;
  }
}

/** A game reached its result on this device (once per game). */
export function noteGameFinished(): void {
  here = Math.max(here, stored()) + 1;
  try {
    localStorage.setItem(GAMES_KEY, String(here));
  } catch {
    /* no storage: this page load remembers it */
  }
}

/** The games this player has finished: this device's count, or the server's for the account, whichever is more. */
export function gamesFinished(): number {
  return Math.max(here, stored(), account().profile?.locker?.welcome?.games ?? 0);
}

/** Whether this player has finished a game. */
export const hasFinishedGame = (): boolean => gamesFinished() > 0;

/** Whether the bots of a game with no other people vote Strong, Normal and Rapid (votes.ts steadyVoteOption): the player's first games. */
export const steadyBots = (): boolean => gamesFinished() < FIRST_HOUR.steadyBotGames;

let visit = 0;
let owner: { visit: number; id: HomePopup } | null = null;

/** Home mounted: a new visit, whose one pop-up is still to be had. */
export function startHomeVisit(): void {
  visit++;
}

/** Whether `id` may open by itself now: after a first finished game, and only if no other pop-up opened by itself this visit. */
export function popupFree(id: HomePopup): boolean {
  return hasFinishedGame() && popupVisitFree(id);
}

/** Whether no other pop-up opened by itself this visit (a match's reward, itself a finished game's, asks this alone: cut-reward.ts). */
export const popupVisitFree = (id: HomePopup): boolean => owner?.visit !== visit || owner.id === id;

/** `id` opened by itself: it has this visit. */
export function takePopup(id: HomePopup): void {
  owner = { visit, id };
}
