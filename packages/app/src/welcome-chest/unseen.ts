import { account } from "../account.ts";

/**
 * A chest opened on this device whose cards haven't shown yet: you left during "Opening…", or the answer was lost. Until they show, the
 * chest still waits here, and opening it again gives the same items (the server's op is in once). As a crate left during its spin is kept.
 */
const key = () => `hunchess-chest-unseen.${account().profile?.user.id}`;

export function setChestUnseen(on: boolean | "reload"): void {
  try {
    if (on) localStorage.setItem(key(), on === true ? "1" : on);
    else localStorage.removeItem(key());
  } catch {
    // (No storage: the items are in the locker all the same.)
  }
}

/** Whether your chest waits: the server's word, or its cards never shown. Every screen that offers the chest asks this. */
export function chestWaits(): boolean {
  if (account().profile?.locker?.chest === "ready") return true;
  try {
    return localStorage.getItem(key()) !== null;
  } catch {
    return false;
  }
}

/** Whether you've opened it, by the server's word. */
export const chestOpened = (): boolean => !chestWaits() && account().profile?.locker?.chest === "opened";

/** The server's word that you have no chest to open, so none was opened on the way: not a lost answer, a busy server or a limit. */
export const chestRefused = (e: unknown): boolean => [400, 404].includes((e as { status?: number } | null)?.status ?? 0);

/** Whether its cards wait for the page to be loaded again, holding an item newer than the page that opened it: they then show by themselves. */
export function chestReloads(): boolean {
  try {
    return localStorage.getItem(key()) === "reload";
  } catch {
    return false;
  }
}
