import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TOWN_ITEM_FRAMES, itemDef } from "@chessroyale/core";

/**
 * An item plays in Chess Town as it does in the locker (Eric, Nov 27; the crown, the parrot and the Tommy Gun since Dec 21): its line in
 * TOWN_ITEM_FRAMES must keep the times of its own CSS animations (styles.css), or the town's loop jumps where the locker's doesn't.
 */
const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
/** How long a part's animation takes (ms), from its rule in styles.css. */
const durationOf = (cls: string) => Number(new RegExp(`\\.${cls} \\{\\s*animation: ia-[a-z-]+ ([\\d.]+)s`).exec(css)?.[1]) * 1000;

describe("the items that play in Chess Town", () => {
  for (const [id, f] of Object.entries(TOWN_ITEM_FRAMES.items))
    it(`${id}: a real item, its frames inside its loop, each part's animation a whole number of times in it`, () => {
      expect(itemDef(id)).toBeDefined();
      expect(f.fromMs).toBeGreaterThanOrEqual(0);
      expect(f.toMs).toBeGreaterThan(f.fromMs);
      expect(f.toMs).toBeLessThanOrEqual(f.loopMs);
      for (const cls of f.play) {
        const d = durationOf(cls);
        expect(d, `${cls}'s time in styles.css`).toBeGreaterThan(0);
        // (The tube's stripes show the same after half their cell: gift-tube.test.ts.)
        expect((f.loopMs * (cls === "ia-twist" ? 2 : 1)) % d, `${cls}: ${d} ms in a loop of ${f.loopMs}`).toBe(0);
      }
    });
});
