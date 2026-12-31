import { TUTORIAL, itemDef, type LockerCopy, type TutorialPartId } from "@chessroyale/core";
import { account } from "../account.ts";
import { testSwitchesAllowed } from "../test-switches.ts";
import { finishedTutorials } from "./progress.ts";

/**
 * The free crate each finished part gives (Dec 27; server tutorial-crate.ts): which ones wait. The server says which have been opened. One
 * opened on this device whose item hasn't shown yet (you left during "Opening…", or the answer was lost) still waits here, and opening it
 * again shows the same item, as a Welcome Chest's cards (welcome-chest/unseen.ts).
 */
const key = () => `hunchess-tutorial-crates-unseen.${account().profile?.user.id}`;
/** (What storage wouldn't take, full or off, lasts until a reload.) */
const here = new Map<string, string>();
function unseen(): string[] {
  try {
    return (here.get(key()) ?? localStorage.getItem(key()) ?? "").split(" ").filter(Boolean);
  } catch {
    return [];
  }
}
export function setCrateUnseen(part: TutorialPartId, on: boolean): void {
  const parts = [...unseen().filter((p) => p !== part), ...(on ? [part] : [])].join(" ");
  try {
    if (parts) localStorage.setItem(key(), parts);
    else localStorage.removeItem(key());
    here.delete(key());
  } catch {
    here.set(key(), parts);
  }
}

/** The ones opened, by the server's word. Null: this account has none (the switch is off, or the server is older than they are). */
const opened = () => (TUTORIAL.crates ? (account().profile?.locker?.tutorialCrates ?? (testSwitchesAllowed() ? [] : null)) : null);

/** Whether this part's crate waits: the server has the part finished, and it's unopened, or its item was never shown. */
export function crateWaits(part: TutorialPartId): boolean {
  const list = opened();
  return !!list && !!account().profile?.locker && !!account().profile?.tutorials?.includes(part) && (unseen().includes(part) || !list.some((c) => c.part === part));
}
export const anyCrateWaits = (): boolean => TUTORIAL.parts.some(crateWaits);

/** Whether this crate is the account's first one shown here, so the walk through the locker comes after it. */
export const firstCrate = (part: TutorialPartId): boolean => !(opened() ?? []).some((c) => c.part !== part && !unseen().includes(c.part));

/** Whether playing this part to its end still gives its free crate. */
export const crateToEarn = (part: string): boolean => TUTORIAL.parts.some((p) => p === part) && !!opened() && !!account().profile?.locker && !finishedTutorials().some((p) => p === part);

/** Whether a part finished here has its free crate on its way: the server hasn't got the finish yet (no connection, say). */
export const crateComing = (part: TutorialPartId): boolean => !!opened() && !!account().profile?.locker && !account().profile?.tutorials?.includes(part);

/** The crates' items the walk can be played again with: shown, and still in your locker, the first opened first (one newer than this page is left out). */
export function crateItems(): LockerCopy[] {
  const mine = account().profile?.locker?.items ?? [];
  return (opened() ?? []).filter((c) => !unseen().includes(c.part)).flatMap((c) => mine.find((i) => i.id === c.item && !!itemDef(i.def)) ?? []);
}
