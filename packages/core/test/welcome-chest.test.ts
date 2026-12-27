import { describe, expect, it } from "vitest";
import { CHEST_SLOTS, CRATES, ITEM_DEFS, MYTHIC_CRATE_ITEMS, WELCOME_CHEST, WELCOME_CHEST_ID, capsuleRoll, chestChampions, chestChance, chestSlots, chestSure, copyTradeableAt, forgeable, itemChance, itemDef, mulberry32, neverTrades, rollChest, tradeable } from "../src/index.ts";

const great = (def: string) => ["legendary", "mythic"].includes(itemDef(def)!.tier);

describe("the Welcome Chest", () => {
  it("gives one item a slot, never a ride, each in its own slot, however it's rolled", () => {
    expect(CHEST_SLOTS.map((s) => s.slot)).toEqual(["head", "face", "skin", "weapon"]);
    const rng = mulberry32(7);
    for (let i = 0; i < 2000; i++) expect(rollChest(rng).map((r) => itemDef(r.def)!.slot)).toEqual(CHEST_SLOTS.map((s) => s.slot));
  });

  it("shows odds that add up to 100% a slot and are what's rolled, over 30,000 chests", { timeout: 30_000 }, () => {
    const rng = mulberry32(11);
    const n = 30_000;
    const seen = new Map<string, number>();
    let without = 0;
    for (let i = 0; i < n; i++) {
      const got = rollChest(rng);
      if (!got.some((r) => great(r.def))) without++;
      for (const r of got) seen.set(r.def, (seen.get(r.def) ?? 0) + 1);
    }
    expect(without, "chests with no Legendary or Mythic").toBe(0);
    for (const s of CHEST_SLOTS) {
      expect(s.items.reduce((sum, d) => sum + chestChance(s, d), 0), s.slot).toBeCloseTo(1, 9);
      for (const d of s.items) {
        const p = chestChance(s, d);
        // (Within 4 standard deviations, 1 point at most. The rarest item comes 3% of the time, so one that never comes fails too.)
        expect(Math.abs((seen.get(d) ?? 0) / n - p), d).toBeLessThan(4 * Math.sqrt((p * (1 - p)) / n));
      }
    }
  });

  it("rolls the sure item's tier by the crates' own odds, then each item of that tier as likely, whatever its slot", () => {
    const sure = chestSure()!;
    const [legendary, mythic] = ["legendary", "mythic"].map((t) => sure.items.filter((d) => itemDef(d)!.tier === t));
    const { fischer } = CRATES.find((c) => c.id === "beta-001")!;
    const share = (t: string) => fischer.find((f) => f.tier === t)!.weight / fischer.reduce((sum, f) => sum + f.weight, 0);
    for (const [tier, items] of [["legendary", legendary!], ["mythic", mythic!]] as const) {
      expect(items.length, tier).toBeGreaterThan(0);
      for (const d of items) expect(itemChance(sure, d), d).toBeCloseTo(share(tier) / items.length, 9);
    }
    expect(sure.items.filter((d) => !great(d) && itemChance(sure, d) > 0)).toEqual([]);
  });

  it("switched off, each slot is its usual roll alone, and the champion is gone", () => {
    const rng = mulberry32(5);
    const chests = Array.from({ length: 500 }, () => rollChest(rng, null));
    expect(chests.some((c) => !c.some((r) => great(r.def)))).toBe(true);
    for (const s of CHEST_SLOTS) for (const d of s.items) expect(chestChance(s, d, null)).toBe(itemChance(s, d));
    const set = WELCOME_CHEST as { sureItem: boolean; champion: boolean };
    expect(chestChampions()).toEqual(capsuleRoll());
    try {
      set.sureItem = set.champion = false;
      expect([chestSure(), chestChampions()]).toEqual([null, []]);
    } finally {
      set.sureItem = set.champion = true;
    }
  });

  it("keeps the tiers' usual odds between them in a slot's own roll", () => {
    const head = CHEST_SLOTS.find((s) => s.slot === "head")!;
    const tier = (t: string) => head.items.filter((d) => itemDef(d)!.tier === t).reduce((sum, d) => sum + itemChance(head, d), 0);
    expect(["common", "uncommon", "rare", "epic", "legendary", "mythic"].map((t) => Math.round(tier(t) * 1000) / 10)).toEqual([40, 26, 18, 14, 1.6, 0.4]);
  });

  it("leaves out the setting's items, and nothing else changes for the slot's others", () => {
    const all = CRATES.filter((c) => !c.only).flatMap((c) => c.items);
    const inside = CHEST_SLOTS.flatMap((s) => s.items);
    expect(WELCOME_CHEST.leaveOut.filter((d) => !all.includes(d)), "a left-out item no crate holds").toEqual([]);
    expect(inside.filter((d) => WELCOME_CHEST.leaveOut.includes(d))).toEqual([]);
    const slots = CHEST_SLOTS.map((s) => s.slot);
    expect(new Set([...inside, ...WELCOME_CHEST.leaveOut])).toEqual(new Set(all.filter((d) => slots.includes(itemDef(d)!.slot as (typeof slots)[number]))));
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
