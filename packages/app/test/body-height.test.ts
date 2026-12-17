import { describe, expect, it } from "vitest";
import { BOSS_KITS } from "../src/characters/kits.ts";
import { bodyHeight } from "../src/characters/body.ts";

// Every boss has a body height, head to feet (Eric, Dec 5: your pawn beside him is drawn at 3/4 of it), worked out from his idle's pixels.
describe("bodyHeight", () => {
  for (const [name, kit] of Object.entries(BOSS_KITS))
    it(`${name}: a body height from his idle, within his frame`, () => {
      const h = bodyHeight(kit.ch, kit.anims.idle ?? "idle");
      expect(h).toBeGreaterThan(30);
      expect(h).toBeLessThanOrEqual(kit.ch.foot[1] + 1);
    });
  it("a rifle slung behind him isn't his head: Chandy's body is shorter than his drawing", () => {
    const kit = BOSS_KITS["Chandy"]!;
    expect(bodyHeight(kit.ch)).toBeLessThan(84);
  });
});
