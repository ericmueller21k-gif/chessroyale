/**
 * The Hidden Boss's fight from his room being played on this device, by its lobby's code (Dec 30): a page loaded again during it joins it
 * as his room's again, with its screens and its way back to his door. Before, a reload took it for any lobby: place numbers came back in
 * the players box, the frame changed and the result's "Back to town" was "Home"; and one during the summoning lost you the fight. As the
 * maze keeps its match (kept-result.ts). It's its account's: another account on this device never sees it and never drops it.
 */
import { account } from "../account.ts";

export const HIDDEN_FIGHT_KEY = "hunchess.hiddenFight.v1";

export interface KeptHiddenFight {
  /** Whose fight it is (the account's id). */
  uid: string;
  lobby: string;
  pass: string;
  seat: number;
}

/** Kept as the summoning starts. */
export function keepHiddenFight(k: KeptHiddenFight): void {
  try {
    localStorage.setItem(HIDDEN_FIGHT_KEY, JSON.stringify({ ...k, lobby: k.lobby.toUpperCase() }));
  } catch {
    // (No storage: a reload takes it for any lobby's match.)
  }
}

/** The one kept (for this lobby's code, if given), or null. Another account's is null; before the account is read, it may still be one. */
export function keptHiddenFight(code?: string): KeptHiddenFight | null {
  try {
    const k = JSON.parse(localStorage.getItem(HIDDEN_FIGHT_KEY) ?? "null") as Partial<KeptHiddenFight> | null;
    if (!k || typeof k.lobby !== "string" || (code && k.lobby !== code.toUpperCase()) || typeof k.pass !== "string" || typeof k.seat !== "number") return null;
    const me = account().profile?.user.id;
    if (typeof k.uid !== "string" || (me !== undefined && k.uid !== me)) return null;
    return { uid: k.uid, lobby: k.lobby, pass: k.pass, seat: k.seat };
  } catch {
    return null;
  }
}

/** Done with this lobby (over, left, put out, refused: net.ts forgetSeat): its fight isn't one to go back to. */
export function forgetHiddenFight(code: string): void {
  if (!keptHiddenFight(code)) return;
  try {
    localStorage.removeItem(HIDDEN_FIGHT_KEY);
  } catch {
    // No storage.
  }
}
