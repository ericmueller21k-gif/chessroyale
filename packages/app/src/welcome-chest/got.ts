import { TUTORIAL, itemDef, mulberry32, rollChest, type LockerCopy, type TutorialPartId } from "@chessroyale/core";
import { account, openWelcomeChest } from "../account.ts";
import { testParams } from "../test-switches.ts";
import { crateItems } from "../tutorial/crates.ts";
import { openTutorial } from "../tutorial/open.ts";

/** The items as the opening showed them, for the walk after it (tutorial/chest): a tutorial's free crate's, or the chest's. */
let got: LockerCopy[] | null = null;
/** Starts the walk through the locker with the items an opening just showed; `after`: the part whose end card comes after it. False: a match is on, so it didn't start. */
export function walkWith(items: LockerCopy[], after?: TutorialPartId): boolean {
  const started = openTutorial("chest", null, after);
  got = started ? items : null;
  return started;
}

/** Sample items for whoever has none to walk through (an admin's `?tutorial=chest`, the scenes): the same ones every time, never saved. */
export const sampleItems = (): LockerCopy[] => rollChest(mulberry32(12)).map((r, i) => ({ ...r, id: `sample-${i}`, noTrade: true as const }));

/** The sample for the walk after a free crate: one item, or the one a test asks for (`&item=<id>`). */
function sampleItem(): LockerCopy[] {
  const def = testParams().get("item");
  return def && itemDef(def) ? [{ id: "sample-0", def, color: "red", color2: "emerald", blemish: 12, seed: 1, noTrade: true }] : sampleItems().slice(0, 1);
}

/**
 * The walk's items: the opening's, else what the tutorials gave the account that it still has (the free crates' items; with them switched off,
 * the chest's, asked for again, which never opens one), else the sample. `real`: yours, so what you put on is saved. `again`: the walk played
 * another time, so nothing is new.
 */
export async function walkItems(): Promise<{ items: LockerCopy[]; real: boolean; again: boolean }> {
  const fresh = got;
  got = null;
  if (fresh) return { items: fresh, real: true, again: false };
  const items = TUTORIAL.crates ? crateItems() : account().profile ? (await openWelcomeChest({ seen: true }).catch(() => null))?.items ?? [] : [];
  return items.length ? { items, real: true, again: true } : { items: TUTORIAL.crates ? sampleItem() : sampleItems(), real: false, again: false };
}
