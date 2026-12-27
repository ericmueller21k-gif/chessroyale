import { describe, expect, it } from "vitest";
import { BOSS_KITS } from "../src/characters/kits.ts";
import { bodyHeight, soleRows } from "../src/characters/body.ts";
import { restsIn } from "../src/components/BossCharacter.tsx";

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

describe("soleRows (Eric, Dec 26: a boss and your pawn stand on the same line)", () => {
  it("every boss's soles are near his frame's foot row, at rest and beaten", () => {
    for (const [name, kit] of Object.entries(BOSS_KITS))
      for (const a of [kit.anims.idle ?? "idle", kit.anims.defeat ?? "defeat"]) {
        const n = soleRows(kit.ch, a);
        expect(n, `${name} ${a}`).toBeGreaterThanOrEqual(-2);
        expect(n, `${name} ${a}`).toBeLessThanOrEqual(6);
      }
  });
  it("follows the frame he rests on: the Stranger beaten stands a row lower than at rest", () => {
    const { ch } = Object.values(BOSS_KITS).find((k) => k.ch.id === "stranger")!;
    expect([soleRows(ch, "idle"), soleRows(ch, "defeatLoop")]).toEqual([1, 2]);
  });
  it("reads the figure he's left in: after a draw's smug look Moo stands idle again, a row lower", () => {
    const moo = BOSS_KITS.Moo!;
    expect(restsIn(moo, "draw")).toBe("idle");
    expect([soleRows(moo.ch, "smug"), soleRows(moo.ch, "idle")]).toEqual([2, 3]);
  });
});
