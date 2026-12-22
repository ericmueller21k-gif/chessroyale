/**
 * Whether a crate opening's layer is up (`OpenLayer`), for what's drawn under it (Dec 2, Eric: the boss crate's opening "seemed like a
 * bit cheaply built"; docs/decisions/2026-12-02-boss-crate-open.md). A series crate opens from the Crates tab, a page the town already
 * stops drawing under (TownPage's `covered`); a boss crate also opens from its shop's "Open now" and Boingo's claw machine, over a room
 * whose frames went on under the opening and took the phone's main thread from it. So every opening now does the same: while it's up,
 * the town and the shop rooms draw no frames (Town.tsx `squeeze`, ShopRoom.tsx's loop), and they go on as it closes. A page over the
 * town holds it too (TownPage.tsx, Dec 22). A room finishes what's under way first (`atRest`).
 */
let up = 0;
const subs = new Set<(on: boolean) => void>();

/** An opening is on the screen now. */
export const openingUp = (): boolean => up > 0;

/** Tells `fn` each time an opening comes up (true) or the last one closes (false). Answers its unsubscribe. */
export function onOpeningUp(fn: (on: boolean) => void): () => void {
  subs.add(fn);
  return () => void subs.delete(fn);
}

/** An opening's layer is up until the answered release is called (once). */
export function holdOpening(): () => void {
  if (up++ === 0) for (const fn of [...subs]) fn(true);
  let held = true;
  return () => {
    if (!held) return;
    held = false;
    if (--up === 0) for (const fn of [...subs]) fn(false);
  };
}
