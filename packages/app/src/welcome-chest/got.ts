import { mulberry32, rollChest, type LockerCopy } from "@chessroyale/core";
import { account, openWelcomeChest } from "../account.ts";

/** The chest's items as the opening showed them, for the walk after it (tutorial/chest). */
let got: LockerCopy[] | null = null;
export const keepGot = (items: LockerCopy[]): void => void (got = items);

/** Sample items for whoever has no opened chest to walk through (an admin's `?tutorial=chest`, the scenes): the same ones every time, never saved. */
export const sampleItems = (): LockerCopy[] => rollChest(mulberry32(12)).map((r, i) => ({ ...r, id: `sample-${i}`, noTrade: true as const }));

/**
 * The walk's items: the opening's, else the account's from its opened chest (asked again, which never opens one), else the sample. `real`:
 * yours, so what you put on is saved. `again`: the walk played another time, so nothing is new.
 */
export async function walkItems(): Promise<{ items: LockerCopy[]; real: boolean; again: boolean }> {
  const fresh = got;
  got = null;
  if (fresh) return { items: fresh, real: true, again: false };
  const items = account().profile ? (await openWelcomeChest({ seen: true }).catch(() => null))?.items ?? [] : [];
  return items.length ? { items, real: true, again: true } : { items: sampleItems(), real: false, again: false };
}
