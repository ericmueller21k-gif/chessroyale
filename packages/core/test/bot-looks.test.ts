import { describe, expect, it } from "vitest";
import { BOT_LOOKS, CHROMAS, ITEM_DEFS, SHOP, botChampion, botLook, isShiny, itemDef, purityLook, type BotLook } from "../src/index.ts";

/** How many things a look puts on: each crate item. */
const things = (l: BotLook) => Object.keys(l.look).length;

describe("bots' outfits", () => {
  const seeds = Array.from({ length: 3000 }, (_, i) => `Bot ${i}`);
  const looks = seeds.map(botLook);

  it("seeded: the same bot always looks the same", () => {
    for (const s of seeds.slice(0, 200)) expect(botLook(s)).toEqual(botLook(s));
    // And bots don't all look alike.
    expect(new Set(looks.map((l) => JSON.stringify(l))).size).toBeGreaterThan(1000);
  });

  it("mostly simple: plenty plain, mostly one thing, rarely two, never more", () => {
    const share = (n: number) => looks.filter((l) => things(l) === n).length / looks.length;
    expect(Math.max(...looks.map(things))).toBe(2);
    expect(share(0)).toBeGreaterThan(0.35);
    expect(share(1)).toBeGreaterThan(0.45);
    expect(share(2)).toBeLessThan(0.1);
    // The odds as set (out of 100).
    const o = BOT_LOOKS.odds;
    const total = Object.values(o).reduce((a, b) => a + b, 0);
    expect(share(0)).toBeCloseTo(o.plain / total, 1);
    expect(share(2)).toBeCloseTo(o.two / total, 1);
    // Weapons now and then.
    const weapons = looks.filter((l) => l.look.weapon).length / looks.length;
    expect(weapons).toBeGreaterThan(0.03);
    expect(weapons).toBeLessThan(0.1);
  });

  it("only items that exist, in their own slots: crate head, face and weapon pieces (the old shop hats among them); no skins, no Mythic, never shiny", () => {
    const used = new Set<string>();
    for (const l of looks) {
      expect(Object.keys(l)).toEqual(["look"]);
      expect(l.look.skin).toBeUndefined();
      for (const [slot, it] of Object.entries(l.look)) {
        const def = itemDef(it!.def)!;
        expect(def.slot).toBe(slot);
        expect(def.tier).not.toBe("mythic");
        expect(isShiny(it!.blemish)).toBe(false);
        // (A bot's item is always drawn clean: never a sparkle or a blemish, Dec 5.)
        expect(purityLook(it!.blemish).finish).toBe("clean");
        expect(it!.color2 !== undefined).toBe(def.colors === 2);
        used.add(def.id);
      }
    }
    // Every listed item turns up somewhere.
    for (const id of [...BOT_LOOKS.head, ...BOT_LOOKS.face, ...BOT_LOOKS.weapon]) expect(used.has(id)).toBe(true);
    expect(ITEM_DEFS.filter((d) => used.has(d.id)).every((d) => d.slot !== "skin")).toBe(true);
  });
});

describe("a practice player's champion in a 1 v 1 (Dec 28)", () => {
  const worn = Array.from({ length: 4000 }, (_, i) => botChampion(`id-${i}`));
  it("the same every time; about half the God King, the rest spread evenly over the champions on sale, in the common colors", () => {
    expect(botChampion("id-7")).toEqual(botChampion("id-7"));
    const him = worn.filter((w) => w !== null);
    expect(him.length / worn.length).toBeCloseTo(0.5, 1);
    for (const id of SHOP.champions.roll) expect(him.filter((w) => w.champion === id).length / him.length, id).toBeCloseTo(1 / SHOP.champions.roll.length, 1);
    expect(new Set(him.map((w) => w.champion))).toEqual(new Set(SHOP.champions.roll));
    // (The common colors: the three likeliest a champion rolls.)
    const common = [...CHROMAS].sort((a, b) => b.weight - a.weight).slice(0, 3);
    expect(new Set(him.map((w) => w.chroma))).toEqual(new Set(common.map((c) => c.id)));
  });
});
