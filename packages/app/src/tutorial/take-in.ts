import { TUTORIAL, type TutorialPartId } from "@chessroyale/core";
import { useEffect, useLayoutEffect, useState } from "preact/hooks";
import { onAccountChange } from "../account.ts";
import { friendsLoad, onFriendsChange } from "../friends.ts";
import { holdTutorials, tutorialOpen, watchTutorials } from "./open.ts";
import { takeIn, tutorialWaits } from "./progress.ts";

/**
 * Takes a new account into `part` from the screen that calls it, once `here` is true and nothing holds it (open.ts `tutorialsHeld`). It first
 * hears whether a friend's invite is waiting, for `inviteWaitMs` at most. Answers whether the part is still to come, for what waits for it.
 */
export function useTakeIn(part: TutorialPartId, here: boolean): boolean {
  // (Not while another tutorial is open: it starts as that one ends.)
  const free = () => tutorialWaits(part) && !tutorialOpen();
  const [, draw] = useState("");
  const [heard, setHeard] = useState(() => friendsLoad() !== "waiting");
  useEffect(() => {
    const look = () => draw(`${tutorialWaits(part)} ${free()}`);
    const listen = () => friendsLoad() !== "waiting" && setHeard(true);
    const off = [watchTutorials(look), onAccountChange(look), onFriendsChange(listen)];
    look();
    listen();
    return () => off.forEach((f) => f());
  }, [part]);
  const waits = tutorialWaits(part);
  const go = free() && here;
  useEffect(() => {
    if (!go) return;
    if (heard) return takeIn(part);
    const t = setTimeout(() => setHeard(true), TUTORIAL.inviteWaitMs);
    return () => clearTimeout(t);
  }, [go, heard]);
  return waits;
}

/** Holds the tutorials' automatic start while `on`: something the player has open that one mustn't cover. */
export function useHoldTutorials(on = true): void {
  useLayoutEffect(() => (on ? holdTutorials() : undefined), [on]);
}
