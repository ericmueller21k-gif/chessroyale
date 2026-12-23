import { account } from "../account.ts";

/**
 * A chest opened on this device whose cards haven't shown yet: you left during "Opening…", or the answer was lost. Until they show, the
 * chest still waits here, and opening it again gives the same items (the server's op is in once). As a crate left during its spin is kept.
 */
const key = () => `hunchess-chest-unseen.${account().profile?.user.id}`;

export function setChestUnseen(on: boolean): void {
  try {
    if (on) localStorage.setItem(key(), "1");
    else localStorage.removeItem(key());
  } catch {
    // (No storage: the items are in the locker all the same.)
  }
}

/** Whether your chest waits: the server's word, or its cards never shown. */
export function chestWaits(): boolean {
  if (account().profile?.locker?.chest === "ready") return true;
  try {
    return localStorage.getItem(key()) !== null;
  } catch {
    return false;
  }
}
