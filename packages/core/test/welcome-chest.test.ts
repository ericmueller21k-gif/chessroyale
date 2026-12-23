import { describe, expect, it } from "vitest";
import { CHEST_SLOTS, CRATES, ITEM_DEFS, MYTHIC_CRATE_ITEMS, WELCOME_CHEST_ID, chestSlots, copyTradeableAt, forgeable, itemChance, itemDef, mulberry32, neverTrades, rollChest, tradeable } from "../src/index.ts";

describe("the Welcome Chest", () => {
  it("gives one item a slot, never a ride, each in its own slot, however it's rolled", () => {
    expect(CHEST_SLOTS.map((s) => s.slot)).toEqual(["head", "face", "skin", "weapon"]);
    const rng = mulberry32(7);
    for (let i = 0; i < 2000; i++) expect(rollChest(rng).map((r) => itemDef(r.def)!.slot)).toEqual(CHEST_SLOTS.map((s) => s.slot));
  });

  it("shows odds that add up to 100% a slot and are what's rolled", () => {
    const rng = mulberry32(11);
    const n = 20_000;
    const seen = new Map<string, number>();
    for (let i = 0; i < n; i++) for (const r of rollChest(rng)) seen.set(r.def, (seen.get(r.def) ?? 0) + 1);
    for (const s of CHEST_SLOTS) {
      expect(s.items.reduce((sum, d) => sum + itemChance(s, d), 0), s.slot).toBeCloseTo(1, 9);
      for (const d of s.items) expect(Math.abs((seen.get(d) ?? 0) / n - itemChance(s, d)), d).toBeLessThan(0.015);
    }
  });

  it("keeps the tiers' usual odds between them", () => {
    const head = CHEST_SLOTS.find((s) => s.slot === "head")!;
    const tier = (t: string) => head.items.filter((d) => itemDef(d)!.tier === t).reduce((sum, d) => sum + itemChance(head, d), 0);
    expect(["common", "uncommon", "rare", "epic", "legendary", "mythic"].map((t) => Math.round(tier(t) * 1000) / 10)).toEqual([40, 26, 18, 14, 1.6, 0.4]);
  });

  it("holds nothing that comes from one crate only", () => {
    const only = [...CRATES.filter((c) => c.only).flatMap((c) => c.items), ...MYTHIC_CRATE_ITEMS, ...ITEM_DEFS.filter((d) => d.only).map((d) => d.id)];
    expect(CHEST_SLOTS.flatMap((s) => s.items).filter((d) => only.includes(d))).toEqual([]);
  });

  it("takes a slot in once it has enough items to be random, and never the rides", () => {
    // (Hats stand in for the outfits a series crate may hold one day: what counts is how many a slot has.)
    const few = CRATES.filter((c) => c.id === "beta-001").map((c) => ({ ...c, items: ["party-hat", "wizard-hat", "eyepatch", "ninja-mask", "smiley-face", "skateboard", "rocket", "magic-carpet"] }));
    expect(chestSlots(few).map((s) => s.slot)).toEqual(["face"]);
    expect(chestSlots(few.map((c) => ({ ...c, items: [...c.items, "top-hat"] }))).map((s) => s.slot)).toEqual(["head", "face"]);
  });

  it("gives items that never trade and can't be forged", () => {
    expect(tradeable(WELCOME_CHEST_ID)).toBe(false);
    expect(neverTrades(WELCOME_CHEST_ID, "christmas-board")).toBe(true);
    for (const s of CHEST_SLOTS)
      for (const def of s.items) {
        expect(copyTradeableAt({ id: "a", def, crate: WELCOME_CHEST_ID, createdAt: 0, gotAt: null }, []), def).toBeNull();
        expect(forgeable(def, { id: "a", crate: WELCOME_CHEST_ID, fischer: true }), def).toBe(false);
      }
  });
});
