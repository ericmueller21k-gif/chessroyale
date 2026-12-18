import { describe, expect, it } from "vitest";
import { CRATES, ITEM_COLORS, TOWN_ITEM_FRAMES, itemDef, mulberry32, rollCrate } from "../src/index.ts";

/** Spring Crate #1's magician and garden items (Eric, Dec 17; docs/decisions/2026-12-17-spring-crate-magic.md). */
describe("Spring Crate #1: the magician and the garden", () => {
  it("the named items: the staff and the hose Mythic weapons in two colors, Rabbit in a Hat a Legendary hat", () => {
    expect(itemDef("magician-staff")).toMatchObject({ name: "Magician's Staff", tier: "mythic", slot: "weapon", colors: 2 });
    expect(itemDef("puddles-hose")).toMatchObject({ name: "Puddles' Watering Hose", tier: "mythic", slot: "weapon", colors: 2 });
    expect(itemDef("rabbit-top-hat")).toMatchObject({ name: "Rabbit in a Hat", tier: "legendary", slot: "head" });
    expect(itemDef("rabbit-top-hat")!.colors).toBeUndefined();
  });

  it("the simple ones: a Common bow tie (worn under a hat), an Uncommon sun hat and a Rare card fan in one color; two Epic skins in two", () => {
    expect(["bow-tie", "sun-hat", "card-fan"].map((id) => itemDef(id)!.tier)).toEqual(["common", "uncommon", "rare"]);
    for (const id of ["bow-tie", "sun-hat", "card-fan"]) expect(itemDef(id)!.colors).toBeUndefined();
    for (const id of ["magician-cape", "garden-overalls"]) expect(itemDef(id)).toMatchObject({ tier: "epic", slot: "skin", colors: 2 });
    expect(itemDef("bow-tie")).toMatchObject({ slot: "face", faceLayer: "below" });
  });

  it("the staff plays the Candy Cane's strand in the town: the same parts and timing", () => {
    expect(TOWN_ITEM_FRAMES.items["magician-staff"]).toEqual(TOWN_ITEM_FRAMES.items["candy-cane"]);
  });

  it("the hat's and the hose's town frames sit inside their loops, at rest most of the time", () => {
    for (const id of ["rabbit-top-hat", "puddles-hose"]) {
      const f = TOWN_ITEM_FRAMES.items[id]!;
      expect(f.toMs).toBeLessThanOrEqual(f.loopMs);
      expect((f.toMs - f.fromMs) / f.loopMs).toBeLessThan(0.3);
    }
  });

  it("all eight are in Spring Crate #1 and in no other crate", () => {
    const mine = ["bow-tie", "sun-hat", "card-fan", "magician-cape", "garden-overalls", "rabbit-top-hat", "magician-staff", "puddles-hose"];
    for (const id of mine) expect(CRATES.filter((c) => c.items.includes(id)).map((c) => c.id)).toEqual(["spring-1"]);
  });

  it("a rolled staff or hose has both colors, each one of the usual colors", () => {
    const spring = CRATES.find((c) => c.items.includes("magician-staff"))!;
    const ids = new Set(ITEM_COLORS.map((c) => c.id));
    const seen = new Set<string>();
    const rng = mulberry32(17);
    for (let i = 0; i < 4000 && seen.size < 2; i++) {
      const it = rollCrate(rng, spring, { fischer: true });
      if (it.def !== "magician-staff" && it.def !== "puddles-hose") continue;
      seen.add(it.def);
      expect(ids.has(it.color)).toBe(true);
      expect(ids.has(it.color2!)).toBe(true);
    }
    expect([...seen].sort()).toEqual(["magician-staff", "puddles-hose"]);
  });
});
