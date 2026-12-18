/**
 * The Battle Tower's rooms loaded ahead (Eric, Dec 9: "when a tower battle ends, quietly load the Battle Tower floor room AND the tower's
 * main lobby room ... in the background while the result screen shows"; docs/decisions/2026-12-09-back-to-tower-card.md). As a floor's
 * result shows, its floor room and the lobby are loaded (the town's code, the rooms' code and scenes, every piece's frames painted), a
 * slice a frame (`SHOP_FEEL.loadSliceMs`, as a room's load slices while the town zooms on its door: load-slice.ts), so the result
 * screen's frames keep their time (Eric, Dec 8: the coins and their animation never lag). "Back to the Battle Tower" then opens the
 * room with no loading card (Town.tsx `direct`); not done yet, the card shows for what's left, the rest painted at once. Only rooms
 * whose art module has run on this page (load-slice.ts `artLoaded`): a module's first run is one long task. The street is
 * never loaded here: it loads, under its own card, as you walk out of the tower's door.
 */
import { testSwitchesAllowed } from "../test-switches.ts";
import { chunk } from "../stale.ts";
import { SHOP_FEEL } from "./feel.ts";
import { artLoaded, nextFrame, roomLoadSlice } from "./shops/load-slice.ts";

let ahead: { floor: number; done: boolean } | null = null;

/** Floor `floor`'s room and the lobby, loaded quietly from now (once a floor; a call for the same floor does nothing). */
export function loadTowerAhead(floor: number): void {
  if (ahead?.floor === floor) return;
  // (Only with both rooms' art in already (the tower walked into on this page): a room's art module builds its pictures as it runs, one
  // task too long for the result screen's frames (about 0.14 s on a phone, measured 0.5 s at 4x). Otherwise the tower opens under its
  // card, the art built there.)
  if (!artLoaded("tower") || !artLoaded("tower-top")) return;
  const a = { floor, done: false };
  ahead = a;
  roomLoadSlice(SHOP_FEEL.loadSliceMs);
  void (async () => {
    try {
      // (A module a frame: each one's code is run as it lands, one task.)
      await nextFrame();
      await chunk(import("./Town.tsx"));
      await nextFrame();
      const m = await chunk(import("./shops/ShopRoom.tsx"));
      await nextFrame();
      await chunk(import("./shops/tower-floor-scene.ts"));
      await nextFrame();
      await chunk(import("./shops/tower-scene.ts"));
      await nextFrame();
      // (The rooms' own cards: the clerk's desk, the seal's shop, the elevator's buttons.)
      await chunk(import("./tower-cards.tsx"));
      await nextFrame();
      await m.loadTowerFloor(floor);
      await nextFrame();
      await m.loadRoom("tower");
      a.done = ahead === a;
    } catch {
      // (It loads again as the tower opens, under its card.)
    } finally {
      if (ahead === a) roomLoadSlice(0);
    }
  })();
}

/** The rooms of floor `floor` (its own and the lobby) are loaded: the tower opens with no card. */
export const towerAheadReady = (floor: number): boolean => !!ahead && ahead.floor === floor && ahead.done;

/** The tower is opening: whatever's left is painted at once (under the card). */
export const hurryTowerAhead = (): void => roomLoadSlice(0);

// (Tests) `__towerAhead()`: the floor loaded ahead and whether it's done.
if (typeof window !== "undefined")
  Object.defineProperty(window, "__towerAhead", { configurable: true, value: () => (testSwitchesAllowed() && ahead ? { ...ahead } : null) });
