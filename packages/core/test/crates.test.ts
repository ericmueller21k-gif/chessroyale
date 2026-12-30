import { describe, expect, it } from "vitest";
import {
  BOSS_CRATE_RIDERS,
  BOSS_CRATE_STRIP,
  CRATE_RIDES,
  CRATES,
  EXCLUSIVE_COLORS,
  RIDER,
  landedOn,
  ITEM_SLOTS,
  SLOT_NAMES,
  aboveHat,
  FISCHER,
  ITEM_COLORS,
  ITEM_DEFS,
  PURITY_BANDS,
  purityOddsText,
  TIERS,
  cleanLook,
  crateDef,
  fischerOdds,
  isPrize,
  isShiny,
  isSparkle,
  purityLook,
  PURITY_LOOK,
  itemChance,
  itemDef,
  liveStrip,
  mulberry32,
  presentChance,
  presentItems,
  purity,
  rollBlemish,
  secondColor,
  smileyExpression,
  itemName,
  SMILEY_EXPRESSIONS,
  rollCrate,
  stackItems,
  shownLook,
  mountOf,
  hiddenByOutfit,
  ownsOutfit,
  BOSS_CRATES,
  BOSS_CRATE_POOL,
  CLAUS_CRATE,
  CLAUS_CRATE_ITEMS,
  CLAUS_CRATE_ODDS,
  NEVER_CRATES,
  TRADES,
  bonusPool,
  copyTradeableAt,
  neverTrades,
  cupChestRides,
  bossOfRide,
  chestSlots,
  forgeCrateItems,
  rollBundle,
  shopBossCrates,
  bundleCrates,
  MYTHIC_CRATE_ITEMS,
  MYTHIC_CRATE,
  MYTHIC_CRATE_ODDS,
  OUTFIT,
  BOSS_ADMIN_FIRST,
  HUNCHESS_RIDES,
  WELCOME_CRATE,
  hunchessBase,
  rollWelcome,
  CARROT_COLORS,
  itemColorName,
  SPRING_CRATE,
  adminCopy,
  itemColor,
  ownColors,
  tierItems,
  type CrateDef,
  type ItemLook,
  crateBoardOf,
  BOARD_SKINS,
  ownColorsLine,
  forgeBlock,
  boardVars,
  CHRISTMAS_LIGHTS,
  boardNeverTrades,
  neverTradeable,
  crateTradeLine,
  CHRISTMAS_BOARD,
  CHRISTMAS_PALETTES,
  WINTER_BOARDS,
  SHOP,
  boardItemId,
  boardPrice,
  canBuyBoard,
  reachLine,
  shopItem,
} from "../src/index.ts";

/** Items in no crate yet (Oct 31: the rides; admins have them, and their crate comes later). One by one, never a whole slot. */
// (Every ride, Nov 1: admins only until their crate comes.)
const NO_CRATE_YET = ["riding-chirp", "moon-ride", "hollow-bulb", "smudgy-brush", "alfil-howdah", "balloon-pup", "bigboy-buggy", "boingo-pogo", "folio-crane", "ginger-sled", "jefferson-giraffe", "puddles-mower", "sawyer-dozer", "rodeo-bull", "cheetah-shoes", "log-roller", "pen-pony", "birdie-train", "honey-wand", "unicycle"];

const crate = crateDef("winter-1")!;
const beta = crateDef("beta-001")!;

describe("crates", () => {
  it("the odds add up in every crate, and every item is in exactly one crate (but the rides with no crate yet: theirs comes later)", () => {
    expect(ITEM_COLORS.reduce((s, x) => s + x.weight, 0)).toBeCloseTo(100);
    for (const c of CRATES) {
      expect(c.strip.reduce((s, x) => s + x.weight, 0)).toBe(100);
      expect(c.fischer.reduce((s, x) => s + x.weight, 0)).toBe(100);
      expect(fischerOdds(c).reduce((s, x) => s + x.weight, 0)).toBeCloseTo(100);
      expect(ITEM_DEFS.reduce((s, d) => s + itemChance(c, d.id), 0)).toBeCloseTo(1);
      expect(new Set(c.items).size).toBe(c.items.length);
    }
    // (A HunChess colorway, Nov 6: in none of these, only the Welcome Crate: welcome.test.ts.)
    // (The crate riders, Dec 5: in no series crate, only every boss crate's rider tile: "boss crates" below.)
    // (A one-crate item, Dec 17: Santa's Sleigh, only the Claus Crate's: "the Claus Crate" below.)
    for (const d of ITEM_DEFS) expect(CRATES.filter((c) => c.items.includes(d.id)).map((c) => c.id), d.id).toHaveLength(NO_CRATE_YET.includes(d.id) || CRATE_RIDES.includes(d.id) || d.hunchess || d.only || d.slot === "outfit" ? 0 : 1);
    for (const c of CRATES) expect(c.riders, c.id).toBeUndefined();
    expect(CRATES.map((c) => c.id)).toEqual(["beta-001", "winter-1", "spring-1"]);
  });

  it("Winter: a present's chance, shared evenly by its items", () => {
    // Common 40% over three, Uncommon 26% over two (the Scarf joined the Antlers, Oct 11), Rare 18% over two.
    expect(itemChance(crate, "beanie")).toBeCloseTo(0.4 / 3);
    expect(itemChance(crate, "antlers")).toBeCloseTo(0.13);
    expect(itemChance(crate, "scarf")).toBeCloseTo(0.13);
    expect(itemChance(crate, "ski-goggles")).toBeCloseTo(0.09);
    // Fischer Random: Legendary 80 (the tube and the cane, 40 each), Mythic 20 (the crown), as before.
    expect(fischerOdds(crate)).toEqual([
      { item: "gift-tube", weight: 40 },
      { item: "candy-cane", weight: 40 },
      { item: "fire-ice-crown", weight: 20 },
    ]);
    expect(itemChance(crate, "fire-ice-crown")).toBeCloseTo(0.004);
    expect(itemChance(crate, "party-hat")).toBe(0);
  });

  it("Beta: the same odds as Winter; its supply boxes open evenly, and Fischer Random splits Legendary 80, Mythic 20", () => {
    expect(beta.strip).toEqual(crate.strip);
    expect(beta.fischer).toEqual(crate.fischer);
    expect(itemChance(beta, "party-hat")).toBeCloseTo(0.4 / presentItems(beta, "common").length);
    expect(itemChance(beta, "eyepatch")).toBeCloseTo(0.26 / presentItems(beta, "uncommon").length);
    expect(itemChance(beta, "dark-shades")).toBeCloseTo(0.18 / presentItems(beta, "rare").length);
    expect(itemChance(beta, "suit-and-tie")).toBeCloseTo(0.14 / presentItems(beta, "epic").length);
    const legendary = beta.items.filter((id) => itemDef(id)?.tier === "legendary").length;
    const mythic = beta.items.filter((id) => itemDef(id)?.tier === "mythic").length;
    expect(itemChance(beta, "smiley-face")).toBeCloseTo((0.02 * 0.8) / legendary);
    expect(itemChance(beta, "tommy-gun")).toBeCloseTo((0.02 * 0.2) / mythic);
    // The old shop hats are here now (Eric, Oct 11), and none of Winter's items.
    for (const id of ["party-hat", "wizard-hat", "top-hat", "viking-helm", "little-crown"]) expect(beta.items).toContain(id);
    expect(itemChance(beta, "antlers")).toBe(0);
  });

  it("Beta, complete (28 items): each box's items and every item's chance, each tier's items rarer than the one below's", () => {
    const boxes = Object.fromEntries((["common", "uncommon", "rare", "epic", "legendary", "mythic"] as const).map((t) => [t, beta.items.filter((id) => itemDef(id)?.tier === t)]));
    expect(boxes).toEqual({
      common: ["party-hat", "wizard-hat", "top-hat", "fake-mustache", "fedora", "bandana", "ninja-headband", "shuriken"],
      uncommon: ["viking-helm", "little-crown", "briefcase", "eyepatch", "hook", "ninja-mask", "nunchucks"],
      rare: ["dark-shades", "wire-earpiece", "cutlass", "spyglass", "katana"],
      epic: ["suit-and-tie", "captains-coat", "ninja-hood", "ninja-gi"],
      legendary: ["pirate-hat", "smiley-face"],
      mythic: ["tommy-gun", "parrot"],
    });
    expect(beta.items).toHaveLength(28);
    // Boxes 40/26/18/14 shared evenly (5, 3.71, 3.6 and 3.5% each); Fischer Random 2%: Legendary 80 (0.8% each),
    // Mythic 20 (0.2% each; the five crate riders were here from Nov 27 to Dec 5, and left for the boss crates' rider tile).
    const chance: Record<string, number> = { common: 0.05, uncommon: 0.26 / 7, rare: 0.036, epic: 0.035, legendary: 0.008, mythic: 0.002 };
    for (const [tier, ids] of Object.entries(boxes)) for (const id of ids) expect(itemChance(beta, id), id).toBeCloseTo(chance[tier]!, 6);
    // The ladder holds item by item: any one item is rarer than any one item of the tier below.
    const each = TIERS.map((t) => chance[t.id]!);
    for (let i = 1; i < each.length; i++) expect(each[i]!).toBeLessThan(each[i - 1]!);
    expect(fischerOdds(beta)).toEqual([
      { item: "pirate-hat", weight: 40 },
      { item: "smiley-face", weight: 40 },
      { item: "tommy-gun", weight: 10 },
      { item: "parrot", weight: 10 },
    ]);
  });

  it("the strip: a box per tier, each rarer than the one below, then Fischer Random at 2%; every tier holds something", () => {
    for (const c of CRATES) {
      const tiers = c.strip.map((x) => x.tier);
      expect(tiers).toEqual(["common", "uncommon", "rare", "epic", FISCHER]);
      for (let i = 1; i < c.strip.length; i++) expect(c.strip[i]!.weight).toBeLessThan(c.strip[i - 1]!.weight);
      expect(presentChance(c, FISCHER)).toBeCloseTo(0.02);
      // A live crate is whole: every box holds something, and so does each tier behind Fischer Random.
      expect(liveStrip(c)).toEqual(c.strip);
      for (const t of tiers.filter((t) => t !== FISCHER)) expect(presentItems(c, t).length, `${c.id} ${t}`).toBeGreaterThan(0);
      for (const f of c.fischer) expect(c.items.some((id) => itemDef(id)?.tier === f.tier), `${c.id} ${f.tier}`).toBe(true);
    }
    expect(TIERS.length).toBe(6);
  });

  it("a tier is one field: an item moves between a box and Fischer Random by its tier alone; an empty tier is left out", () => {
    // A crate being filled: no Epic items and no Mythic one yet.
    const partial: CrateDef = { ...beta, id: "test", items: ["party-hat", "eyepatch", "dark-shades", "smiley-face"] };
    expect(liveStrip(partial).map((x) => x.tier)).toEqual(["common", "uncommon", "rare", FISCHER]);
    expect(fischerOdds(partial)).toEqual([{ item: "smiley-face", weight: 100 }]);
    expect(ITEM_DEFS.reduce((s, d) => s + itemChance(partial, d.id), 0)).toBeCloseTo(1);
    const rng = mulberry32(5);
    for (let i = 0; i < 3000; i++) expect(partial.items).toContain(rollCrate(rng, partial).def);
    // Nothing behind Fischer Random: the test switch can't land there either.
    const noFischer: CrateDef = { ...partial, items: ["party-hat"] };
    expect(liveStrip(noFischer).map((x) => x.tier)).toEqual(["common"]);
    expect(rollCrate(mulberry32(1), noFischer, { fischer: true })).toMatchObject({ fischer: false, def: "party-hat" });
  });

  it("the tiers: Common to Mythic, commonest first, each in its color", () => {
    // The order sorts the locker (rarest first). The Puzzle Pirates names are player ranks now (Oct 6, 2026).
    expect(TIERS.map((t) => `${t.name} ${t.color}`)).toEqual([
      "Common #9ca3af",
      "Uncommon #4ade80",
      "Rare #60a5fa",
      "Epic #c084fc",
      "Legendary #fbbf24",
      "Mythic #f43f5e",
    ]);
    for (const t of TIERS) expect(t.id).toBe(t.name.toLowerCase());
  });

  it("rolls land in the right proportions (100,000 opens)", () => {
    const rng = mulberry32(42);
    const n = 100_000;
    const count: Record<string, number> = {};
    let shiny = 0;
    let fischer = 0;
    let pearl = 0;
    let middle = 0;
    let dark = 0;
    for (let i = 0; i < n; i++) {
      const r = rollCrate(rng, crate);
      count[r.def] = (count[r.def] ?? 0) + 1;
      if (isShiny(r.blemish)) shiny++;
      if (r.fischer) fischer++;
      if (r.color === "pearl") pearl++;
      if (purity(r.blemish) >= 30 && purity(r.blemish) < 70) middle++;
      if (purity(r.blemish) < 5) dark++;
      expect(r.blemish).toBeGreaterThanOrEqual(0);
      expect(r.blemish).toBeLessThanOrEqual(100);
    }
    // The Common present (three items, evenly) about 40% in all, a third each; Rare (two items) 18%, 9% each.
    const common = ["santa-beard", "beanie", "tree-tee"];
    const commonShare = common.reduce((s, d) => s + (count[d] ?? 0), 0) / n;
    expect(commonShare).toBeGreaterThan(0.39);
    expect(commonShare).toBeLessThan(0.41);
    for (const d of common) {
      expect(count[d]! / n).toBeGreaterThan(0.128);
      expect(count[d]! / n).toBeLessThan(0.139);
    }
    for (const d of ["santa-hat", "ski-goggles"]) {
      expect(count[d]! / n).toBeGreaterThan(0.085);
      expect(count[d]! / n).toBeLessThan(0.095);
    }
    // Uncommon (the Antlers and the Scarf) 26%, 13% each.
    for (const d of ["antlers", "scarf"]) {
      expect(count[d]! / n).toBeGreaterThan(0.125);
      expect(count[d]! / n).toBeLessThan(0.135);
    }
    // Epic (four items) about 14% in all, 3.5% each.
    const epic = ["snowman", "present", "gingerbread", "chimney"].reduce((s, d) => s + (count[d] ?? 0), 0) / n;
    expect(epic).toBeGreaterThan(0.13);
    expect(epic).toBeLessThan(0.15);
    expect(fischer / n).toBeGreaterThan(0.015);
    expect(fischer / n).toBeLessThan(0.025);
    // Shiny (90%+) about 1 in 250; most between 30% and 70% (80%); under 5% about 1 in 100. Pearl about 0.5%.
    expect(shiny / n).toBeGreaterThan(0.003);
    expect(shiny / n).toBeLessThan(0.005);
    expect(middle / n).toBeGreaterThan(0.79);
    expect(middle / n).toBeLessThan(0.81);
    expect(dark / n).toBeGreaterThan(0.0085);
    expect(dark / n).toBeLessThan(0.0115);
    expect(pearl / n).toBeGreaterThan(0.003);
    expect(pearl / n).toBeLessThan(0.007);
  });

  it("Beta's rolls land in the right proportions (60,000 opens)", () => {
    const rng = mulberry32(43);
    const n = 60_000;
    const tiers: Record<string, number> = {};
    for (let i = 0; i < n; i++) {
      const r = rollCrate(rng, beta);
      expect(beta.items).toContain(r.def);
      const t = itemDef(r.def)!.tier;
      tiers[t] = (tiers[t] ?? 0) + 1;
    }
    expect(tiers["common"]! / n).toBeCloseTo(0.4, 1);
    expect(tiers["uncommon"]! / n).toBeCloseTo(0.26, 1);
    expect(tiers["rare"]! / n).toBeCloseTo(0.18, 1);
    expect(tiers["epic"]! / n).toBeCloseTo(0.14, 1);
    expect(((tiers["legendary"] ?? 0) + (tiers["mythic"] ?? 0)) / n).toBeGreaterThan(0.015);
    expect(((tiers["legendary"] ?? 0) + (tiers["mythic"] ?? 0)) / n).toBeLessThan(0.025);
  });

  it("the test switches force Fischer Random and a shiny", () => {
    const rng = mulberry32(7);
    for (const [c, list] of [
      [crate, ["gift-tube", "candy-cane", "fire-ice-crown"]],
      [beta, beta.items.filter((id) => ["legendary", "mythic"].includes(itemDef(id)!.tier))],
    ] as const) {
      const seen = new Set<string>();
      for (let i = 0; i < 200; i++) {
        const r = rollCrate(rng, c, { fischer: true, shiny: true });
        expect(r.fischer).toBe(true);
        expect(list).toContain(r.def);
        expect(isShiny(r.blemish)).toBe(true);
        seen.add(r.def);
      }
      expect(seen.size).toBe(list.length);
    }
  });

  it("two-color items (a present, goggles) roll a second color; one-color items don't", () => {
    const rng = mulberry32(3);
    const twos: Record<string, number> = {};
    for (let i = 0; i < 5000; i++) {
      const r = rollCrate(rng, crate);
      if (itemDef(r.def)?.colors === 2) {
        twos[r.def] = (twos[r.def] ?? 0) + 1;
        expect(ITEM_COLORS.map((c) => c.id)).toContain(r.color2);
      } else expect(r.color2).toBeUndefined();
    }
    expect(twos["present"]).toBeGreaterThan(100);
    expect(twos["ski-goggles"]).toBeGreaterThan(300);
    // Beta's: the suit (and its tie), the Tommy Gun (metal and wood) and the Parrot (body, wings and tail).
    for (let i = 0; i < 400; i++) {
      const r = rollCrate(rng, beta, { fischer: i % 2 === 0 });
      expect(r.color2 !== undefined, r.def).toBe(itemDef(r.def)?.colors === 2);
    }
    expect(itemDef("suit-and-tie")?.colors).toBe(2);
    expect(itemDef("tommy-gun")?.colors).toBe(2);
    expect(itemDef("parrot")?.colors).toBe(2);
    expect(ITEM_DEFS.filter((d) => crateDef("beta-001")!.items.includes(d.id) && d.colors === 2).map((d) => d.id)).toEqual(["suit-and-tie", "tommy-gun", "parrot"]);
    expect(cleanLook({ head: { def: "present", color: "red", color2: "cobalt", blemish: 3, seed: 1 } }).head?.color2).toBe("cobalt");
    expect(cleanLook({ head: { def: "santa-hat", color: "red", color2: "cobalt", blemish: 3, seed: 1 } }).head?.color2).toBeUndefined();
  });

  it("purity is shown to one decimal; shiny from 90%", () => {
    expect(purity(8.5)).toBe(91.5);
    expect(isShiny(8.5)).toBe(true);
    expect(isShiny(10)).toBe(true);
    expect(isShiny(10.1)).toBe(false);
    expect(purity(100)).toBe(0);
  });

  it("the purity bands run from 100% to 0% with no gaps, and the roll follows them", () => {
    expect(PURITY_BANDS.reduce((s, b) => s + b.weight, 0)).toBeCloseTo(100);
    expect(PURITY_BANDS[0]!.high).toBe(100);
    expect(PURITY_BANDS[PURITY_BANDS.length - 1]!.low).toBe(0);
    PURITY_BANDS.slice(1).forEach((b, i) => expect(Math.round((PURITY_BANDS[i]!.low - b.high) * 10)).toBe(1));
    const chance = (pred: (low: number) => boolean) => PURITY_BANDS.filter((b) => pred(b.low)).reduce((s, b) => s + b.weight, 0);
    expect(chance((low) => low >= 90)).toBeCloseTo(0.4); // shiny: 1 in 250
    expect(chance((low) => low < 5)).toBeCloseTo(1); // under 5%: 1 in 100
    // Exactly 100% and exactly 0%: bands of their own, 1 in 5,000 each (Eric, Nov 27); shiny still 1 in 250 in all.
    const top = PURITY_BANDS.find((b) => b.low === 100 && b.high === 100)!;
    const zero = PURITY_BANDS.find((b) => b.low === 0 && b.high === 0)!;
    expect(Math.round(100 / top.weight)).toBe(5000);
    expect(Math.round(100 / zero.weight)).toBe(5000);
    // The roll's first draw gives 100% (blemish 0), its last 0% (blemish 100); just inside them, 99.9% and 0.1%.
    const total = PURITY_BANDS.reduce((s, b) => s + b.weight, 0);
    expect(rollBlemish(() => top.weight / 2 / total)).toBe(0);
    expect(rollBlemish(() => (top.weight * 1.0001) / total)).toBe(0.1);
    expect(rollBlemish(() => (total - zero.weight / 2) / total)).toBe(100);
    expect(rollBlemish(() => (total - zero.weight * 1.5) / total)).toBe(99.9);
    // (Unchanged per tenth: 99.0-99.9 each 0.004/11 %, 0.1-4.9 each 0.02%.)
    const b99 = PURITY_BANDS.find((b) => b.low === 99)!;
    expect(b99.weight / 10).toBeCloseTo(0.004 / 11, 12);
    const b0 = PURITY_BANDS.find((b) => b.low === 0.1)!;
    expect(b0.weight / 49).toBeCloseTo(0.02, 12);
    // (Shown exactly, never a long float: the review of #1007.)
    expect(PURITY_BANDS.map((b) => purityOddsText(b.weight))).toEqual(["1 in 5,000", "1 in 27,500", "0.376%", "9.6%", "80%", "9%", "0.98%", "1 in 5,000"]);
    expect(chance((low) => low >= 30 && low < 70)).toBe(80);
    // The lowest draw is perfect, the highest 0%, and every value is in tenths within 0-100.
    expect(rollBlemish(() => 0)).toBe(0);
    expect(rollBlemish(() => 0.9999999)).toBe(100);
    const rng = mulberry32(11);
    for (let i = 0; i < 20_000; i++) {
      const b = rollBlemish(rng);
      expect(b).toBeGreaterThanOrEqual(0);
      expect(b).toBeLessThanOrEqual(100);
      expect(Math.round(b * 10) / 10).toBe(b);
    }
    // A purer draw is never less pure.
    let last = -1;
    for (let u = 0; u < 1; u += 0.00001) {
      const b = rollBlemish(() => u);
      expect(b).toBeGreaterThanOrEqual(last);
      last = b;
    }
  });

  it("the locker stacks copies of an item in the same color (both colors, for two-color ones), the purest on top", () => {
    const it = (id: string, def: string, color: string, blemish: number, color2?: string) => ({ id, def, color, blemish, seed: 1, ...(color2 ? { color2 } : {}) });
    const stacks = stackItems([
      it("a", "santa-beard", "red", 40),
      it("b", "santa-beard", "red", 12),
      it("c", "santa-beard", "cobalt", 5),
      it("d", "present", "red", 30, "emerald"),
      it("e", "present", "red", 20, "cobalt"),
      it("f", "santa-beard", "red", 70),
      it("g", "present", "red", 50, "emerald"),
    ]);
    expect(stacks.map((s) => s.items.map((i) => i.id))).toEqual([["b", "a", "f"], ["c"], ["d", "g"], ["e"]]);
  });

  it("the gift tube's second stripe color comes from its seed: stable, never its first color, by the color odds", () => {
    const tube = (color: string, seed: number) => ({ def: "gift-tube", color, seed });
    const counts = new Map<string, number>();
    for (let seed = 0; seed < 20000; seed++) {
      const c2 = secondColor(tube("red", seed * 104729 + 7))!;
      expect(c2).toBe(secondColor(tube("red", seed * 104729 + 7)));
      expect(c2).not.toBe("red");
      counts.set(c2, (counts.get(c2) ?? 0) + 1);
    }
    // Every other color turns up, by its odds among the colors that aren't the first (yellow 30 of 70).
    expect([...counts.keys()].sort()).toEqual(ITEM_COLORS.map((c) => c.id).filter((c) => c !== "red").sort());
    expect(counts.get("yellow")! / 20000).toBeCloseTo(30 / 70, 1);
    // A different first color can give a different second; a stored second color (two-color items) is kept; other
    // one-color items have none.
    for (const c of ITEM_COLORS) expect(secondColor(tube(c.id, 123))).not.toBe(c.id);
    expect(secondColor({ def: "present", color: "red", color2: "emerald", seed: 5 })).toBe("emerald");
    expect(secondColor({ def: "santa-beard", color: "red", seed: 5 })).toBeUndefined();
    // So the locker stacks tubes by both colors.
    const a = tube("red", 1);
    const b = [2, 3, 4, 5, 6, 7, 8].map((s) => tube("red", s)).find((t) => secondColor(t) !== secondColor(a))!;
    const items = [a, b, { ...a, seed: a.seed }].map((t, i) => ({ ...t, id: String(i), blemish: i }));
    expect(stackItems(items).map((s) => s.items.map((i) => i.id))).toEqual([["0", "2"], ["1"]]);
  });

  it("a Smiley Face's expression comes from its seed: stable, even odds across the six, named on its card; nothing stored", () => {
    const smiley = (seed: number) => ({ def: "smiley-face", color: "yellow", seed });
    const counts = new Map<string, number>();
    for (let seed = 0; seed < 24000; seed++) {
      const s = smiley(seed * 104729 + 7);
      const face = smileyExpression(s)!;
      expect(smileyExpression(s)).toBe(face);
      // (The color and purity don't change it: only the seed.)
      expect(smileyExpression({ ...s, color: "pearl" } as typeof s)).toBe(face);
      counts.set(face.id, (counts.get(face.id) ?? 0) + 1);
    }
    expect([...counts.keys()].sort()).toEqual(SMILEY_EXPRESSIONS.map((e) => e.id).sort());
    for (const n of counts.values()) expect(n / 24000).toBeCloseTo(1 / 6, 1);
    // Other items have none; the name says it ("Smiley Face · Wink"), others keep theirs.
    expect(smileyExpression({ def: "pirate-hat", seed: 5 })).toBeUndefined();
    const wink = [...Array(50).keys()].map(smiley).find((s) => smileyExpression(s)!.id === "wink")!;
    expect(itemName(wink)).toBe("Smiley Face · Wink");
    expect(itemName({ def: "pirate-hat", seed: 5 })).toBe("Pirate Hat");
    // The locker doesn't stack two expressions together; the same one stacks.
    const other = [...Array(50).keys()].map(smiley).find((s) => smileyExpression(s)!.id !== "wink")!;
    const items = [wink, other, { ...wink }].map((t, i) => ({ ...t, id: String(i), blemish: i }));
    expect(stackItems(items).map((s) => s.items.map((i) => i.id))).toEqual([["0", "2"], ["1"]]);
  });

  it("a look from elsewhere keeps only valid slots", () => {
    expect(cleanLook({ head: { def: "santa-hat", color: "emerald", blemish: 8.5, seed: 3 }, face: { def: "santa-hat" }, skin: "x" })).toEqual({
      head: { def: "santa-hat", color: "emerald", blemish: 8.5, seed: 3 },
    });
    // Any purity from 100% to 0% passes, including items rolled under the old 0-49 blemish; beyond is capped.
    expect(cleanLook({ face: { def: "santa-beard", color: "red", blemish: 49, seed: 1 } }).face?.blemish).toBe(49);
    expect(cleanLook({ face: { def: "santa-beard", color: "red", blemish: 100, seed: 1 } }).face?.blemish).toBe(100);
    expect(cleanLook({ face: { def: "santa-beard", color: "red", blemish: 140, seed: 1 } }).face?.blemish).toBe(100);
  });
});

describe("face items over or under a hat", () => {
  it("every face item says which (faceLayer), no other item does, and only goggles and shades go above (Eric, Oct 30)", () => {
    for (const d of ITEM_DEFS) {
      if (d.slot === "face") expect(["above", "below"], d.id).toContain(d.faceLayer);
      else expect(d.faceLayer, d.id).toBeUndefined();
    }
    expect(ITEM_DEFS.filter((d) => d.faceLayer === "above").map((d) => d.id).sort()).toEqual(["dark-shades", "ski-goggles"]);
    expect(aboveHat("ski-goggles")).toBe(true);
    expect(aboveHat("smiley-face")).toBe(false);
  });
});

describe("boss crates", () => {
  it("every one the same template (Nov 23, Birdie's too): its strip, its 80/20 Fischer Random, the Beta pool and its boss's own rides, the only Mythics, 2% together; the crate riders on its rider tile", () => {
    for (const c of BOSS_CRATES) {
      expect([c.id, c.look, c.strip, c.fischer], c.id).toEqual([`boss-${c.boss}`, "beta", BOSS_CRATE_STRIP, [{ tier: "legendary", weight: 80 }, { tier: "mythic", weight: 20 }]]);
      expect(c.items, c.id).toEqual([...BOSS_CRATE_POOL, ...c.rides]);
      expect(c.riders, c.id).toEqual(CRATE_RIDES);
      expect(c.items.filter((id) => itemDef(id)!.tier === "mythic"), c.id).toEqual(c.rides);
      expect(c.rides[0], c.id).toBe(c.ride);
      expect(c.rides.reduce((t, r) => t + itemChance(c, r), 0), c.id).toBeCloseTo(0.02, 12);
      expect(ITEM_DEFS.reduce((t, d) => t + itemChance(c, d.id), 0), c.id).toBeCloseTo(1);
    }
    // (No Legendary in the pool: a boss's only ride is the only item behind Fischer Random, so it is all of its 2%; shop.md, "The crates".
    // Bramble's crate alone has two, Dec 30.)
    expect(BOSS_CRATES.filter((c) => c.rides.length > 1).map((c) => c.boss)).toEqual(["bramble"]);
    expect(fischerOdds(BOSS_CRATES[0]!)).toEqual([{ item: BOSS_CRATES[0]!.ride, weight: 100 }]);
    expect(BOSS_CRATES.find((c) => c.boss === "birdie")).toMatchObject({ name: "Birdie's Boss Crate", ride: "birdie-train", blurb: "Birdie's Train, and the Beta Crate's hats, shades and gear" });
  });

  it("Bramble's second ride (Dec 30): the Honey Wand 2% → 1.6%, the Circus Unicycle 0.4%, and every other chance in every crate exactly as before", () => {
    const bramble = BOSS_CRATES.find((c) => c.boss === "bramble")!;
    expect(bramble).toMatchObject({ ride: "honey-wand", rides: ["honey-wand", "unicycle"], blurb: "Honey Wand, Circus Unicycle, and the Beta Crate's hats, shades and gear" });
    expect(fischerOdds(bramble)).toEqual([{ item: "honey-wand", weight: 80 }, { item: "unicycle", weight: 20 }]);
    // (The old odds: each crate as it was, with no unicycle in it.)
    const every = [...CRATES, MYTHIC_CRATE, CLAUS_CRATE, ...BOSS_CRATES, WELCOME_CRATE];
    const changed = every.flatMap((c) => {
      const old: CrateDef = { ...c, items: c.items.filter((id) => id !== "unicycle"), prizes: c.prizes?.filter((p) => p.item !== "unicycle") };
      return ITEM_DEFS.filter((d) => itemChance(c, d.id) !== itemChance(old, d.id)).map((d) => [c.id, d.id, itemChance(old, d.id), itemChance(c, d.id)]);
    });
    expect(changed).toEqual([
      ["boss-bramble", "honey-wand", 0.02, 0.016],
      ["boss-bramble", "unicycle", 0, 0.004],
    ]);
    // (And the old odds as numbers: what one of its boxes' items, a crate rider and the wand were before, from main on Dec 30.)
    for (const c of BOSS_CRATES) {
      const each = (tier: string) => new Set(BOSS_CRATE_POOL.filter((id) => itemDef(id)!.tier === tier).map((id) => itemChance(c, id).toFixed(9)));
      expect(["common", "uncommon", "rare", "epic"].map((tier) => [...each(tier)]), c.id).toEqual([["0.047500000"], ["0.037142857"], ["0.036000000"], ["0.035000000"]]);
      if (c !== bramble) expect(itemChance(c, c.ride), c.id).toBeCloseTo(0.02, 12);
    }
    // Never in another pool: no HunChess colorway (so not the Welcome Crate's), and not the Weekly Cup's, the Welcome Chest's or the Forge Crate's.
    expect(itemDef("unicycle")!.only).toBe(bramble.id);
    expect(itemDef("unicycle-hunchess")).toBeUndefined();
    expect([...cupChestRides(), ...WELCOME_CRATE.items, ...forgeCrateItems(), ...chestSlots().flatMap((s) => s.items)]).not.toContain("unicycle");
    expect(bossOfRide("unicycle")).toBe("bramble");
  });

  it("at least one ride of each boss has no share of its own (rideShares): with every one listed, fischerOdds would split the spin evenly", () => {
    for (const c of BOSS_CRATES) expect(c.rides.filter((r) => BOSS_CRATE_RIDERS.rideShares[r] === undefined).length, c.id).toBeGreaterThan(0);
  });

  it("Bramble's crate rolled 100,000 times: the wand 1.6%, the unicycle 0.4%, each only in the five exclusive colors, which the looks keep", () => {
    const c = BOSS_CRATES.find((x) => x.boss === "bramble")!;
    const rng = mulberry32(20261230);
    const got: Record<string, number> = {};
    const colors: Record<string, Set<string>> = { "honey-wand": new Set(), unicycle: new Set() };
    for (let i = 0; i < 100_000; i++) {
      const r = rollCrate(rng, c);
      if (!c.rides.includes(r.def)) continue;
      got[r.def] = (got[r.def] ?? 0) + 1;
      colors[r.def]!.add(r.color);
      expect(landedOn(c, r)).toBe(FISCHER);
      expect(cleanLook({ ride: { def: r.def, color: r.color, blemish: r.blemish, seed: r.seed } }).ride?.color).toBe(r.color);
    }
    // (1,600 and 400 expected: standard deviations about 40 and 20.)
    expect(Math.abs(got["honey-wand"]! - 1600)).toBeLessThan(200);
    expect(Math.abs(got["unicycle"]! - 400)).toBeLessThan(100);
    for (const set of Object.values(colors)) expect([...set].sort()).toEqual([...BOSS_CRATE_RIDERS.exclusiveColors].sort());
  });

  it("the rider tile (Eric, Dec 5: \"I'd rather it be 2%\"): Common 40 → 38, every other tier as before, 100 in all; each of the five riders 0.4%", () => {
    const c = BOSS_CRATES[0]!;
    expect(BOSS_CRATE_RIDERS.tile).toBe(2);
    expect(BOSS_CRATE_STRIP).toEqual([
      { tier: "common", weight: 38 },
      { tier: "uncommon", weight: 26 },
      { tier: "rare", weight: 18 },
      { tier: "epic", weight: 14 },
      { tier: FISCHER, weight: 2 },
      { tier: RIDER, weight: 2 },
    ]);
    expect(BOSS_CRATE_STRIP.reduce((t, x) => t + x.weight, 0)).toBe(100);
    expect(liveStrip(c).map((x) => x.tier)).toEqual(["common", "uncommon", "rare", "epic", FISCHER, RIDER]);
    // Every tier's total: its box's chance, all its items' chances together.
    const total = (tier: string) => ITEM_DEFS.filter((d) => d.tier === tier && !CRATE_RIDES.includes(d.id)).reduce((t, d) => t + itemChance(c, d.id), 0);
    expect([total("common"), total("uncommon"), total("rare"), total("epic"), total("legendary"), total("mythic")].map((x) => Math.round(x * 1e9) / 1e9)).toEqual([0.38, 0.26, 0.18, 0.14, 0, 0.02]);
    expect(presentChance(c, RIDER)).toBeCloseTo(0.02, 12);
    expect(CRATE_RIDES).toHaveLength(5);
    for (const r of CRATE_RIDES) expect(itemChance(c, r), r).toBeCloseTo(0.004, 12);
    // (Nowhere else: no series crate, the Mythic Crate or the Welcome Crate gives a crate rider.)
    for (const other of [...CRATES, MYTHIC_CRATE, WELCOME_CRATE]) for (const r of CRATE_RIDES) expect(itemChance(other, r), `${other.id} ${r}`).toBe(0);
  });

  it("rolls (100,000 boss-crate opens): the rider tile 2% (each rider 0.4%) in the ordinary colors; the boss's ride 2%, always one of the five exclusive colors, evenly", () => {
    const c = BOSS_CRATES.find((x) => x.boss === "tiger")!;
    const rng = mulberry32(20261205);
    const N = 100_000;
    const riders = new Map<string, number>();
    const rideColors = new Map<string, number>();
    let rides = 0;
    let riderRolls = 0;
    for (let i = 0; i < N; i++) {
      const r = rollCrate(rng, c);
      if (CRATE_RIDES.includes(r.def)) {
        riderRolls++;
        riders.set(r.def, (riders.get(r.def) ?? 0) + 1);
        expect(r.fischer).toBe(false);
        expect(landedOn(c, r)).toBe(RIDER);
        // (A rider's color is an ordinary roll: never an exclusive one.)
        expect(ITEM_COLORS.some((x) => x.id === r.color), r.color).toBe(true);
        if (r.color2) expect(ITEM_COLORS.some((x) => x.id === r.color2), r.color2).toBe(true);
      } else if (r.def === c.ride) {
        rides++;
        expect(r.fischer).toBe(true);
        expect(landedOn(c, r)).toBe(FISCHER);
        rideColors.set(r.color, (rideColors.get(r.color) ?? 0) + 1);
      } else {
        expect(landedOn(c, r)).toBe(itemDef(r.def)!.tier);
        expect(ITEM_COLORS.some((x) => x.id === r.color), r.color).toBe(true);
      }
    }
    // (2% of 100,000 is 2,000: a standard deviation about 44.)
    expect(Math.abs(riderRolls - 2000)).toBeLessThan(250);
    expect(Math.abs(rides - 2000)).toBeLessThan(250);
    expect([...riders.keys()].sort()).toEqual([...CRATE_RIDES].sort());
    for (const n of riders.values()) expect(Math.abs(n - 400)).toBeLessThan(110);
    expect([...rideColors.keys()].sort()).toEqual(["aurora", "galaxy", "gold-leaf", "pearl", "rainbow"]);
    for (const n of rideColors.values()) expect(Math.abs(n - rides / 5)).toBeLessThan(100);
  });

  it("the exclusive colors (Dec 5): Rainbow, Gold Leaf, Aurora and Galaxy, out of ITEM_COLORS, named; no other crate's roll ever gives one, a boss ride's elsewhere neither", () => {
    expect(EXCLUSIVE_COLORS.map((x) => x.id)).toEqual(["rainbow", "gold-leaf", "aurora", "galaxy"]);
    expect(BOSS_CRATE_RIDERS.exclusiveColors).toEqual(["pearl", "rainbow", "gold-leaf", "aurora", "galaxy"]);
    for (const x of EXCLUSIVE_COLORS) expect(ITEM_COLORS.some((y) => y.id === x.id), x.id).toBe(false);
    // (Every exclusive color but Pearl is one of EXCLUSIVE_COLORS; Pearl is an ordinary color too.)
    for (const id of BOSS_CRATE_RIDERS.exclusiveColors) expect([...ITEM_COLORS, ...EXCLUSIVE_COLORS].some((y) => y.id === id), id).toBe(true);
    const exclusive = new Set(EXCLUSIVE_COLORS.map((x) => x.id));
    const rng = mulberry32(5);
    // Every series crate, the Mythic Crate (Transcendent forced: its Legendary and Mythic items) and a boss crate's every other item.
    for (const c of [...CRATES, MYTHIC_CRATE])
      for (let i = 0; i < 4000; i++) {
        const r = rollCrate(rng, c, { fischer: i % 2 === 0 });
        expect(exclusive.has(r.color) || exclusive.has(r.color2 ?? ""), `${c.id} ${r.def} ${r.color}`).toBe(false);
      }
    // (Another boss's ride in this boss's crate can't happen, but a crate built with another's ride as an ordinary item rolls ordinary colors.)
    const tiger = BOSS_CRATES.find((x) => x.boss === "tiger")!;
    const mixed: CrateDef = { ...tiger, items: [...tiger.items.filter((x) => x !== tiger.ride), "puddles-mower"], riders: undefined };
    for (let i = 0; i < 2000; i++) {
      const r = rollCrate(rng, mixed, { fischer: true });
      expect(r.def).toBe("puddles-mower");
      expect(exclusive.has(r.color), r.color).toBe(false);
    }
    // A look in an exclusive color is kept (the locker, the profile and the lobby read it back by name).
    expect(cleanLook({ ride: { def: "balloon-pup", color: "rainbow", blemish: 30, seed: 1 } }).ride?.color).toBe("rainbow");
    expect(cleanLook({ ride: { def: "balloon-pup", color: "galaxy", blemish: 30, seed: 1 } }).ride?.color).toBe("galaxy");
    expect(cleanLook({ ride: { def: "balloon-pup", color: "aurora", blemish: 30, seed: 1 } }).ride?.color).toBe("aurora");
    expect(cleanLook({ ride: { def: "balloon-pup", color: "plaid", blemish: 30, seed: 1 } }).ride?.color).toBe("red");
    // (A boss ride takes no carrot color: the review, Dec 17.)
    for (const c of CARROT_COLORS) expect(cleanLook({ ride: { def: "balloon-pup", color: c.id, blemish: 30, seed: 1 } }).ride?.color, c.id).toBe("red");
    expect(["sage", "rainbow", "carrot-orange", "carrot-purple", "plaid"].map(itemColorName)).toEqual(["Sage", "Rainbow", "Orange", "Purple", "plaid"]);
    // (Only a boss ride's first color: a hat in Rainbow is red, and Hollow's Smog keeps Galaxy with an ordinary second color. The review, Dec 5.)
    expect(cleanLook({ head: { def: "party-hat", color: "rainbow", blemish: 30, seed: 1 } }).head?.color).toBe("red");
    expect(cleanLook({ ride: { def: "hollow-bulb", color: "galaxy", color2: "rainbow", blemish: 30, seed: 1 } }).ride).toMatchObject({ color: "galaxy", color2: "red" });
  });

  it("no Welcome Crate ride belongs to an admins-first boss (Nov 23): every other ride's HunChess colorway is in, and a holder's left-out ride leaves out nothing", () => {
    const bossOf = (def: string) => bossOfRide(hunchessBase(def));
    const out = HUNCHESS_RIDES.filter((d) => BOSS_ADMIN_FIRST.includes(bossOf(d.id) ?? "")).map((d) => d.id);
    // (Timber's, Dash's and Birdie's while they're admins first; each comes back by itself when its boss leaves BOSS_ADMIN_FIRST.)
    for (const boss of ["timber", "dash", "birdie"].filter((b) => BOSS_ADMIN_FIRST.includes(b))) expect(out).toContain(`${BOSS_CRATES.find((c) => c.boss === boss)!.ride}-hunchess`);
    expect(WELCOME_CRATE.items).toEqual(HUNCHESS_RIDES.map((d) => d.id).filter((id) => !out.includes(id)));
    // (A holder's left-out ride as `won`: a roll at each listed ride's middle reaches every listed ride, so it drops none.)
    const n = WELCOME_CRATE.items.length;
    const rolled = WELCOME_CRATE.items.map((_, i) => rollWelcome(() => (i + 0.5) / n, out.slice(0, 1)).def);
    expect(new Set(rolled)).toEqual(new Set(WELCOME_CRATE.items));
  });
});

describe("rides (Oct 31)", () => {
  it("a slot of their own, one ride at a time, Mythic; a boss's in no series crate (its boss crate), the crate riders on every boss crate's rider tile", () => {
    expect(ITEM_SLOTS).toEqual(["head", "face", "skin", "weapon", "ride", "outfit"]);
    expect(SLOT_NAMES.ride).toBe("Ride");
    // (Nov 6: each ride's HunChess colorway is a ride too, made from it: welcome.test.ts. These are the rides themselves.)
    const rides = ITEM_DEFS.filter((d) => d.slot === "ride" && !d.hunchess);
    // (Nov 1, every boss's: the drawings' names.)
    expect(rides.map((d) => [d.id, d.name, d.tier])).toEqual([
      ["riding-chirp", "Riding Chirp", "mythic"],
      ["moon-ride", "Moon's Ride", "mythic"],
      ["hollow-bulb", "Hollow's Smog", "mythic"],
      ["smudgy-brush", "Brush Ride", "mythic"],
      ["alfil-howdah", "Alfil's Howdah", "mythic"],
      ["balloon-pup", "Balloon Pup", "mythic"],
      ["bigboy-buggy", "Big Boy's Buggy", "mythic"],
      ["boingo-pogo", "Boingo's Pogo", "mythic"],
      ["folio-crane", "Paper Crane", "mythic"],
      ["ginger-sled", "Candy Cane Sled", "mythic"],
      ["jefferson-giraffe", "Giraffe Gallop", "mythic"],
      ["puddles-mower", "Puddles' Mower", "mythic"],
      ["sawyer-dozer", "Sawyer's Dozer", "mythic"],
      ["rodeo-bull", "Rodeo Bull", "mythic"],
      ["cheetah-shoes", "Cheetah Shoes", "mythic"],
      ["log-roller", "The Log Roller", "mythic"],
      ["pen-pony", "Pen Pony", "mythic"],
      ["birdie-train", "Birdie's Train", "mythic"],
      ["honey-wand", "Honey Wand", "mythic"],
      // (Dec 30: Bramble's second, only from his crate.)
      ["unicycle", "Circus Unicycle", "mythic"],
      // (Nov 27: the crate riders, no boss's: docs/decisions/2026-11-27-crate-riders.md.)
      ["shopping-cart", "Shopping Cart", "mythic"],
      ["robot-vacuum", "Robo Vac", "mythic"],
      ["magic-carpet", "Magic Carpet", "mythic"],
      ["skateboard", "Skateboard", "mythic"],
      ["rocket", "Rocket", "mythic"],
      // (Dec 17: the Claus Crate's secret prize, the Candy Cane Sled's rig: "the Claus Crate" below.)
      ["santas-sleigh", "Santa's Sleigh", "mythic"],
    ]);
    for (const d of rides) {
      // (A crate rider: every boss crate's rider tile, in no crate's items, never a HunChess colorway (Dec 5); a boss's ride: in no
      // series crate.)
      const crate = CRATE_RIDES.includes(d.id);
      expect(CRATES.filter((c) => c.items.includes(d.id)).map((c) => c.id), d.id).toEqual([]);
      for (const c of CRATES) expect(itemChance(c, d.id)).toBe(0);
      if (crate) expect(BOSS_CRATES.some((c) => c.items.includes(d.id)) || HUNCHESS_RIDES.some((h) => h.hunchess === d.id), d.id).toBe(false);
      if (crate) for (const c of BOSS_CRATES) expect(c.riders, c.id).toContain(d.id);
      // (One color, but Hollow's Smog: its glow is the second, as drawn; and the carpet's border and the rocket's fins and nose.)
      expect(d.colors).toBe(["hollow-bulb", "magic-carpet", "rocket"].includes(d.id) ? 2 : undefined);
      expect(d.faceLayer).toBeUndefined();
    }
  });

  it("a look keeps its ride (color, purity, seed) and drops one in another slot or that isn't a ride", () => {
    const ride = { def: "moon-ride", color: "cobalt", blemish: 37.5, seed: 9 };
    expect(cleanLook({ ride, head: { def: "beanie", color: "red", blemish: 1, seed: 2 } })).toEqual({ ride, head: { def: "beanie", color: "red", blemish: 1, seed: 2 } });
    expect(cleanLook({ ride: { def: "beanie", color: "red", blemish: 1, seed: 2 } })).toEqual({});
    expect(cleanLook({ head: ride })).toEqual({});
    expect(cleanLook({ ride: { def: "riding-chirp", color: "nope", blemish: 500, seed: -3 } }).ride).toEqual({ def: "riding-chirp", color: "red", blemish: 100, seed: 3 });
  });
});

describe("outfits (Eric, Nov 10)", () => {
  const it_ = (def: string) => ({ def, color: "red", blemish: 10, seed: 3 });
  const look: ItemLook = { head: it_("top-hat"), face: it_("ski-goggles"), skin: it_("snowman"), weapon: it_("katana"), ride: it_("moon-ride"), outfit: it_("banana-suit") };

  it("a secret slot of its own; the Banana Suit is Mythic, the Mythic Crate's secret item, in no other crate", () => {
    expect(SLOT_NAMES.outfit).toBe("Outfit");
    expect(ITEM_DEFS.filter((d) => d.slot === "outfit").map((d) => [d.id, d.name, d.tier])).toEqual([["banana-suit", "Banana Suit", "mythic"]]);
    expect(MYTHIC_CRATE_ITEMS).toEqual(["banana-suit"]);
    for (const c of [...CRATES, ...BOSS_CRATES]) expect(c.items, c.id).not.toContain("banana-suit");
    expect(ownsOutfit([{ def: "top-hat" }])).toBe(false);
    expect(ownsOutfit([{ def: "top-hat" }, { def: "banana-suit" }])).toBe(true);
    expect(cleanLook({ outfit: it_("banana-suit") }).outfit?.def).toBe("banana-suit");
    expect(cleanLook({ outfit: it_("top-hat") }).outfit).toBeUndefined();
  });

  it("an outfit hides every other worn item but eyewear (goggles, shades), which still shows", () => {
    expect(OUTFIT.eyewear).toBe(true);
    expect(ITEM_DEFS.filter((d) => d.eyewear).map((d) => d.id).sort()).toEqual(["dark-shades", "ski-goggles"]);
    expect(shownLook(look)).toEqual({ outfit: look.outfit, face: look.face });
    expect(shownLook({ ...look, face: it_("santa-beard") })).toEqual({ outfit: look.outfit });
    expect(mountOf(shownLook(look))?.def).toBe("banana-suit");
    for (const d of ["top-hat", "snowman", "katana", "moon-ride", "santa-beard"]) expect(hiddenByOutfit(look, d), d).toBe(true);
    for (const d of ["ski-goggles", "dark-shades", "banana-suit"]) expect(hiddenByOutfit(look, d), d).toBe(false);
  });

  it("taking it off brings everything back: nothing else is unequipped (the look keeps every slot)", () => {
    const { outfit: _, ...rest } = look;
    expect(shownLook(rest)).toBe(rest);
    expect(mountOf(rest)?.def).toBe("moon-ride");
    expect(hiddenByOutfit(rest, "top-hat")).toBe(false);
    expect(shownLook(undefined)).toBeUndefined();
  });
});

/**
 * Spring Crate #1 (Eric, Dec 17; docs/decisions/2026-12-17-spring-crate.md): Winter's strip and Transcendent odds and its count per
 * tier with three Legendary and three Mythic items; the only place its items come from; the Carrot sword's own color roll.
 */
describe("Spring Crate #1 (Eric, Dec 17)", () => {
  const spring = crateDef("spring-1")!;
  const tiers = (c: CrateDef) => TIERS.map((t) => tierItems(c, t.id).length);

  /** A Carrot sword rolled on the Transcendent spin (the second of three Legendary items: a draw of 0.4), its color draw `x`. */
  const pickCarrot = (x: number) => {
    const draws = [0.4, x, 0.5, 0.5, 0.5];
    const roll = rollCrate(() => draws.shift()!, spring, { fischer: true });
    expect(roll.def).toBe("carrot-sword");
    return roll.color;
  };

  it("Winter's odds shape and count per tier, with three Legendary and three Mythic items", () => {
    expect(spring).toMatchObject({ name: "Spring Crate · #1", look: "spring", only: true });
    expect(spring.strip).toEqual(crate.strip);
    expect(spring.fischer).toEqual(crate.fischer);
    expect(tiers(crate)).toEqual([3, 2, 2, 4, 2, 1]);
    expect(tiers(spring)).toEqual([3, 2, 2, 4, 3, 3]);
    expect(tierItems(spring, "legendary")).toEqual(expect.arrayContaining(["easter-basket", "carrot-sword"]));
    expect(tierItems(spring, "mythic")).toEqual(expect.arrayContaining(["easter-bunny-hood"]));
    // Each box opens evenly: Common 40% over three, Uncommon 26% and Rare 18% over two, Epic 14% over four.
    expect(itemChance(spring, "bunny-ears")).toBeCloseTo(0.4 / 3);
    expect(itemChance(spring, "tulip")).toBeCloseTo(0.13);
    expect(itemChance(spring, "flower-crown")).toBeCloseTo(0.09);
    expect(itemChance(spring, "eggshell")).toBeCloseTo(0.035);
    // The Transcendent spin (2%): the three Legendary items share 80, the three Mythic share 20.
    const odds = fischerOdds(spring);
    expect(odds).toHaveLength(6);
    for (const o of odds) expect(o.weight, o.item).toBeCloseTo(itemDef(o.item)!.tier === "legendary" ? 80 / 3 : 20 / 3);
    expect(itemChance(spring, "carrot-sword")).toBeCloseTo((0.02 * 0.8) / 3);
    expect(itemChance(spring, "easter-bunny-hood")).toBeCloseTo((0.02 * 0.2) / 3);
    expect(liveStrip(spring)).toEqual(spring.strip);
  });

  it("its items come from no other crate: not the Mythic Crate, the Forge Crate, a boss crate or the Welcome Crate", () => {
    for (const id of spring.items) {
      for (const c of [...CRATES.filter((x) => x !== spring), MYTHIC_CRATE, ...BOSS_CRATES, WELCOME_CRATE]) {
        expect(c.items, `${c.id} ${id}`).not.toContain(id);
        expect(itemChance(c, id), `${c.id} ${id}`).toBe(0);
      }
      expect(forgeCrateItems(), id).not.toContain(id);
    }
    // (The Mythic Crate's own list and odds are what they were before the Spring Crate: the older crates' items and the suit.)
    expect(MYTHIC_CRATE.items).toHaveLength(8);
  });

  it("the Carrot sword rolls its own colors, 80% orange, 10% yellow and 10% purple, and nothing else rolls them", () => {
    expect(SPRING_CRATE.carrot).toEqual({ orange: 80, yellow: 10, purple: 10 });
    expect(CARROT_COLORS.map((c) => [c.id, c.name, c.weight])).toEqual([
      ["carrot-orange", "Orange", 80],
      ["carrot-yellow", "Yellow", 10],
      ["carrot-purple", "Purple", 10],
    ]);
    expect(ownColors("carrot-sword")).toBe(CARROT_COLORS);
    // (And the Christmas Board's one color, Dec 19: "the Christmas Board" below.)
    for (const d of ITEM_DEFS) if (d.id !== "carrot-sword" && d.id !== "christmas-board") expect(ownColors(d.id), d.id).toBeUndefined();
    expect(ownColors("toString")).toBeUndefined();
    for (const c of CARROT_COLORS) {
      expect(ITEM_COLORS.some((x) => x.id === c.id), c.id).toBe(false);
      expect(itemColor(c.id)).toMatchObject({ id: c.id, hex: c.hex });
      expect(c.name).not.toMatch(/shiny/i);
    }
    // Forced onto the Transcendent spin, over many seeds: each carrot's color by those odds; no other item in one of them.
    const count = new Map<string, number>();
    let carrots = 0;
    for (let seed = 1; seed <= 60_000; seed++) {
      const roll = rollCrate(mulberry32(seed * 7919 + 3), spring, { fischer: true });
      if (roll.def !== "carrot-sword") {
        expect(ITEM_COLORS.some((c) => c.id === roll.color), `${roll.def} ${roll.color}`).toBe(true);
        continue;
      }
      carrots++;
      count.set(roll.color, (count.get(roll.color) ?? 0) + 1);
    }
    expect([...count.keys()].sort()).toEqual(["carrot-orange", "carrot-purple", "carrot-yellow"]);
    // About 16,000 carrots: 10%'s standard error is about 0.24 points.
    expect(Math.abs(count.get("carrot-orange")! / carrots - 0.8)).toBeLessThan(0.015);
    expect(Math.abs(count.get("carrot-yellow")! / carrots - 0.1)).toBeLessThan(0.012);
    expect(Math.abs(count.get("carrot-purple")! / carrots - 0.1)).toBeLessThan(0.012);
    // The color draw is one draw, as every item's: under 0.8 orange, then yellow, then purple.
    expect(pickCarrot(0)).toBe("carrot-orange");
    expect(pickCarrot(0.7999)).toBe("carrot-orange");
    expect(pickCarrot(0.8)).toBe("carrot-yellow");
    expect(pickCarrot(0.9)).toBe("carrot-purple");
    expect(pickCarrot(0.9999)).toBe("carrot-purple");
  });

  it("a worn Carrot sword keeps only its own colors, and no other item can wear one", () => {
    const worn = (def: string, slot: string, color: string) => cleanLook({ [slot]: { def, color, blemish: 10, seed: 5 } });
    expect(worn("carrot-sword", "weapon", "carrot-purple").weapon?.color).toBe("carrot-purple");
    expect(worn("carrot-sword", "weapon", "pearl").weapon?.color).toBe("carrot-orange");
    expect(worn("carrot-sword", "weapon", "rainbow").weapon?.color).toBe("carrot-orange");
    expect(worn("cutlass", "weapon", "carrot-purple").weapon?.color).toBe("red");
    expect(worn("easter-bunny-hood", "head", "carrot-orange").head?.color).toBe("red");
    // (An admin's copy of it is orange, its usual color, where every other copy is the fitting sheet's red.)
    expect(adminCopy(itemDef("carrot-sword")!).color).toBe("carrot-orange");
    expect(adminCopy(itemDef("tulip")!).color).toBe("red");
  });
});

describe("the Mythic Crate and its secret prize, the Banana Suit (Eric, Nov 10; Nov 27)", () => {
  const pullOf = (c: CrateDef) => c.items.filter((id) => ["legendary", "mythic"].includes(itemDef(id)!.tier));

  it("every opening is a Transcendent spin over the series crates' Legendary and Mythic items, and the suit", () => {
    expect(crateDef("mythic")).toBe(MYTHIC_CRATE);
    expect(CRATES.map((c) => c.id)).not.toContain("mythic");
    expect(liveStrip(MYTHIC_CRATE)).toEqual([{ tier: FISCHER, weight: 100 }]);
    expect(presentChance(MYTHIC_CRATE, FISCHER)).toBe(1);
    // (Not a crate whose items are its own, Dec 17: Spring Crate #1's stay out, "Spring Crate #1" below.)
    expect([...MYTHIC_CRATE.items].sort()).toEqual([...new Set([...CRATES.filter((c) => !c.only).flatMap(pullOf), "banana-suit"])].sort());
    expect(MYTHIC_CRATE.prizes).toEqual([{ item: "banana-suit", weight: MYTHIC_CRATE_ODDS.bananaSuit }]);
  });

  it("the suit's odds are the setting's; Legendary keeps its 80; the other Mythic items share the rest of the 20", () => {
    expect(MYTHIC_CRATE_ODDS.bananaSuit).toBe(2);
    const odds = new Map(fischerOdds(MYTHIC_CRATE).map((x) => [x.item, x.weight]));
    expect(odds.get("banana-suit")).toBeCloseTo(2, 9);
    const legendary = pullOf(MYTHIC_CRATE).filter((id) => itemDef(id)!.tier === "legendary");
    const mythic = pullOf(MYTHIC_CRATE).filter((id) => itemDef(id)!.tier === "mythic" && id !== "banana-suit");
    for (const id of legendary) expect(odds.get(id), id).toBeCloseTo(80 / legendary.length, 9);
    for (const id of mythic) expect(odds.get(id), id).toBeCloseTo(18 / mythic.length, 9);
    expect([...odds.values()].reduce((a, b) => a + b, 0)).toBeCloseTo(100, 9);
    // The crate page's odds (itemChance) say the same, and add up to every opening.
    expect(itemChance(MYTHIC_CRATE, "banana-suit")).toBeCloseTo(0.02, 9);
    expect(MYTHIC_CRATE.items.reduce((a, id) => a + itemChance(MYTHIC_CRATE, id), 0)).toBeCloseTo(1, 9);
  });

  it("no other crate's odds change: each Transcendent tier still shared evenly, no prize anywhere else but Bramble's second ride", () => {
    // (Bramble's crate, Dec 30: its two rides' shares and every other chance unchanged are "Bramble's second ride" above.)
    expect(BOSS_CRATES.filter((c) => c.prizes).map((c) => [c.boss, c.prizes])).toEqual([["bramble", [{ item: "unicycle", weight: 20 }]]]);
    for (const c of [...CRATES, ...BOSS_CRATES.filter((x) => x.boss !== "bramble")]) {
      expect(c.prizes, c.id).toBeUndefined();
      const live = c.fischer.filter((f) => pullOf(c).some((id) => itemDef(id)!.tier === f.tier));
      const total = live.reduce((a, f) => a + f.weight, 0);
      const was = live.flatMap((f) => {
        const list = pullOf(c).filter((id) => itemDef(id)!.tier === f.tier);
        return list.map((item) => ({ item, weight: (100 * f.weight) / total / list.length }));
      });
      expect(fischerOdds(c), c.id).toEqual(was);
    }
  });

  it("rolls by its odds over many seeds (the suit about 2%, Legendary about 80%), each a whole item with a color and purity", () => {
    const n = 40000;
    const counts = new Map<string, number>();
    for (let seed = 0; seed < n; seed++) {
      const roll = rollCrate(mulberry32(seed * 7919 + 1), MYTHIC_CRATE);
      expect(roll.fischer).toBe(true);
      counts.set(roll.def, (counts.get(roll.def) ?? 0) + 1);
      if (roll.def === "banana-suit") expect(ITEM_COLORS.map((c) => c.id)).toContain(roll.color);
    }
    expect([...counts.keys()].sort()).toEqual([...MYTHIC_CRATE.items].sort());
    expect(Math.abs(counts.get("banana-suit")! / n - 0.02)).toBeLessThan(0.004);
    const legendary = MYTHIC_CRATE.items.filter((id) => itemDef(id)!.tier === "legendary").reduce((a, id) => a + (counts.get(id) ?? 0), 0);
    expect(Math.abs(legendary / n - 0.8)).toBeLessThan(0.01);
  });

  it("the suit never rolls from any other crate (Transcendent forced, many seeds)", () => {
    for (const c of [...CRATES, ...BOSS_CRATES, WELCOME_CRATE]) {
      expect(c.items, c.id).not.toContain("banana-suit");
      for (let seed = 0; seed < 2000; seed++) {
        expect(rollCrate(mulberry32(seed), c).def, c.id).not.toBe("banana-suit");
        expect(rollCrate(mulberry32(seed), c, { fischer: true }).def, c.id).not.toBe("banana-suit");
      }
    }
  });
});

describe("purity looks (Eric, Dec 5)", () => {
  // Purity as shown -> what it draws, at every band edge; blemish = 100 - purity.
  const look = (p: number, blemishes: boolean) => purityLook(Math.round((100 - p) * 10) / 10, blemishes);
  it("draws each band with blemishes on", () => {
    const want: [number, string, number][] = [
      [0, "dark", 100],
      [0.1, "blemish", 19.92],
      [1, "blemish", 19.2],
      [12, "blemish", 10.4],
      [24.9, "blemish", 0.08],
      [25, "clean", 0],
      [79.9, "clean", 0],
      [80, "sparkle", 0],
      [89.9, "sparkle", 0],
      [90, "shine", 0],
      [100, "shine", 0],
    ];
    for (const [p, finish, cover] of want) expect(look(p, true), `${p}%`).toEqual({ finish, cover });
  });
  it("draws clean under 25% and polka dots at 0% with blemishes off", () => {
    const want: [number, string][] = [
      [0, "dots"],
      [0.1, "clean"],
      [1, "clean"],
      [24.9, "clean"],
      [25, "clean"],
      [79.9, "clean"],
      [80, "sparkle"],
      [89.9, "sparkle"],
      [90, "shine"],
      [100, "shine"],
    ];
    for (const [p, finish] of want) expect(look(p, false), `${p}%`).toEqual({ finish, cover: 0 });
  });
  it("never covers more than the cap above 0%, and grows as purity falls", () => {
    let last = -1;
    for (let t = 249; t >= 1; t--) {
      const { cover } = look(t / 10, true);
      expect(cover).toBeLessThanOrEqual(PURITY_LOOK.maxCover);
      expect(cover).toBeGreaterThan(last);
      last = cover;
    }
  });
  it("agrees with isShiny and isSparkle, and follows the setting by default", () => {
    for (let b = 0; b <= 1000; b++) {
      const blemish = b / 10;
      expect(purityLook(blemish).finish === "shine").toBe(isShiny(blemish));
      expect(purityLook(blemish).finish === "sparkle").toBe(isSparkle(blemish));
      expect(purityLook(blemish)).toEqual(purityLook(blemish, PURITY_LOOK.blemishes));
    }
  });
});

describe("the Claus Crate, Santa's prize (Eric, Dec 17)", () => {
  const pct = (c: CrateDef, id: string) => itemChance(c, id) * 100;

  it("every opening is a Transcendent spin: Santa's Sleigh 10, Santa's Board 5 (Dec 19), a Mythic 20, a Legendary 65; nothing below Legendary", () => {
    expect(CLAUS_CRATE_ODDS).toEqual({ sleigh: 10, board: 5, mythic: 20, legendary: 65 });
    expect(crateDef("claus-1")).toBe(CLAUS_CRATE);
    expect(CLAUS_CRATE.name).toBe("Claus Crate");
    expect(liveStrip(CLAUS_CRATE)).toEqual([{ tier: FISCHER, weight: 100 }]);
    expect(CLAUS_CRATE.items.every((id) => ["legendary", "mythic"].includes(itemDef(id)!.tier))).toBe(true);
    expect(pct(CLAUS_CRATE, "santas-sleigh")).toBeCloseTo(10, 9);
    expect(pct(CLAUS_CRATE, "christmas-board")).toBeCloseTo(5, 9);
    const tierPct = (tier: string) => CLAUS_CRATE.items.filter((id) => !isPrize(CLAUS_CRATE, id) && itemDef(id)!.tier === tier).reduce((a, id) => a + pct(CLAUS_CRATE, id), 0);
    expect(tierPct("mythic")).toBeCloseTo(20, 9);
    expect(tierPct("legendary")).toBeCloseTo(65, 9);
    expect(CLAUS_CRATE.items.reduce((a, id) => a + itemChance(CLAUS_CRATE, id), 0)).toBeCloseTo(1, 9);
  });

  it("its pools: the Winter Crate's Legendary and Mythic items, the Candy Cane Sled, the sleigh and the Christmas Board, each tier's shared evenly", () => {
    const winter = crate.items.filter((id) => ["legendary", "mythic"].includes(itemDef(id)!.tier));
    expect(winter).toEqual(["gift-tube", "candy-cane", "fire-ice-crown"]);
    expect(CLAUS_CRATE.items).toEqual(CLAUS_CRATE_ITEMS);
    expect([...CLAUS_CRATE_ITEMS]).toEqual([...winter, "ginger-sled", "santas-sleigh", "christmas-board"]);
    const odds = new Map(fischerOdds(CLAUS_CRATE).map((x) => [x.item, x.weight]));
    expect(Object.fromEntries(odds)).toEqual({ "gift-tube": 32.5, "candy-cane": 32.5, "fire-ice-crown": 10, "ginger-sled": 10, "santas-sleigh": 10, "christmas-board": 5 });
  });

  it("rolls by its odds (40,000 opens): the sleigh about 10%, the board about 5%, Legendary about 65%; each a whole item, the Candy Cane Sled in an ordinary color", () => {
    const n = 40000;
    const counts = new Map<string, number>();
    for (let seed = 0; seed < n; seed++) {
      const roll = rollCrate(mulberry32(seed * 7919 + 3), CLAUS_CRATE);
      expect(roll.fischer).toBe(true);
      counts.set(roll.def, (counts.get(roll.def) ?? 0) + 1);
      if (roll.def === "ginger-sled" || roll.def === "santas-sleigh") expect(ITEM_COLORS.map((c) => c.id)).toContain(roll.color);
    }
    expect([...counts.keys()].sort()).toEqual([...CLAUS_CRATE.items].sort());
    expect(Math.abs(counts.get("santas-sleigh")! / n - 0.1)).toBeLessThan(0.008);
    expect(Math.abs(counts.get("christmas-board")! / n - 0.05)).toBeLessThan(0.006);
    const legendary = CLAUS_CRATE.items.filter((id) => itemDef(id)!.tier === "legendary").reduce((a, id) => a + (counts.get(id) ?? 0), 0);
    expect(Math.abs(legendary / n - 0.65)).toBeLessThan(0.012);
  });

  it("Santa's Sleigh is the Claus Crate's alone (`only`): no other crate, bonus, Shop offer, colorway, cup chest, Mythic or Forge Crate", () => {
    const sleigh = itemDef("santas-sleigh")!;
    expect(sleigh).toMatchObject({ name: "Santa's Sleigh", tier: "mythic", slot: "ride", only: "claus-1" });
    expect(sleigh.colors).toBeUndefined();
    // (The `only` items, each in its crate: the sleigh, the Christmas Board since Dec 19, and Bramble's second ride since Dec 30.)
    expect(ITEM_DEFS.filter((d) => d.only).map((d) => [d.id, d.only])).toEqual([
      ["unicycle", "boss-bramble"],
      ["santas-sleigh", "claus-1"],
      ["christmas-board", "claus-1"],
    ]);
    for (const c of [...CRATES, MYTHIC_CRATE, ...BOSS_CRATES, WELCOME_CRATE]) {
      expect(c.items, c.id).not.toContain("santas-sleigh");
      expect(c.riders ?? [], c.id).not.toContain("santas-sleigh");
      for (let seed = 0; seed < 500; seed++) expect(rollCrate(mulberry32(seed), c, { fischer: true }).def, c.id).not.toBe("santas-sleigh");
    }
    expect(HUNCHESS_RIDES.map((d) => d.id)).not.toContain("santas-sleigh-hunchess");
    expect(itemDef("santas-sleigh-hunchess")).toBeUndefined();
    expect(cupChestRides()).not.toContain("santas-sleigh");
    expect(forgeCrateItems()).not.toContain("santas-sleigh");
    expect(CRATE_RIDES).not.toContain("santas-sleigh");
  });

  it("never sold, never a reward or bonus, never listed with the crates: not in CRATES, the bonus pool, the Shop's cards, bundle or boss card", () => {
    expect(CRATES.map((c) => c.id)).not.toContain("claus-1");
    expect(BOSS_CRATES.map((c) => c.id)).not.toContain("claus-1");
    for (const admin of [false, true]) {
      expect(bonusPool(admin).map((c) => c.id), String(admin)).not.toContain("claus-1");
      expect(shopBossCrates(admin).map((c) => c.id)).not.toContain("claus-1");
    }
    expect(bundleCrates()).not.toContain("claus-1");
    for (let seed = 0; seed < 300; seed++) expect(rollBundle(mulberry32(seed))).not.toContain("claus-1");
  });

  it("opens with no crate key (`keyless`, the only crate so); every other crate's key rule is as before", () => {
    expect(CLAUS_CRATE.keyless).toBe(true);
    for (const c of [...CRATES, MYTHIC_CRATE]) expect(c.keyless, c.id).toBeUndefined();
  });

  it("its items never trade (TRADES.lockedCrates), wherever else the same item came from, but the Christmas Board (Dec 19)", () => {
    expect(TRADES.lockedCrates).toContain("claus-1");
    expect(NEVER_CRATES).not.toContain("claus-1");
    expect(TRADES.lockedCratesExcept).toEqual(["christmas-board"]);
    const copy = (crate: string, def: string) => ({ id: "abc123", def, crate, gotAt: null, createdAt: 0 });
    for (const def of CLAUS_CRATE.items.filter((d) => d !== "christmas-board")) expect(copyTradeableAt(copy("claus-1", def), []), def).toBeNull();
    // (The board trades as any crate item: free at once, or after the usual waits, e.g. a coin purchase's.)
    expect(copyTradeableAt(copy("claus-1", "christmas-board"), [])).toBe(0);
    expect(copyTradeableAt(copy("claus-1", "christmas-board"), [-1])).toBe(-1 + TRADES.boughtDays * 86_400_000);
    expect(neverTrades("claus-1", "christmas-board")).toBe(false);
    expect(neverTrades("claus-1", "santas-sleigh")).toBe(true);
    expect(copyTradeableAt(copy("winter-1", "candy-cane"), [])).toBe(0);
    // (neverTrades, which the app's row, page and reveal ask for "Not tradeable" (Dec 18, #1500's review S1): the locked crates and
    // NEVER_CRATES, and no other.)
    expect(neverTrades("claus-1")).toBe(true);
    for (const id of NEVER_CRATES) expect(neverTrades(id), id).toBe(true);
    for (const c of [...CRATES, MYTHIC_CRATE, ...BOSS_CRATES]) expect(neverTrades(c.id), c.id).toBe(false);
  });
});

describe("Santa's Board, a crate board (Eric, Dec 19; the Christmas Board until he named it)", () => {
  it("a Mythic board, the Claus Crate's alone, in its one color; never worn (no worn slot), never hidden by an outfit, never forged", () => {
    const d = itemDef("christmas-board")!;
    expect(d).toMatchObject({ name: "Santa's Board", tier: "mythic", slot: "board", only: "claus-1" });
    expect(SLOT_NAMES.board).toBe("Board");
    expect(ITEM_SLOTS).not.toContain("board");
    expect(crateBoardOf("christmas-board")).toMatchObject({ id: "christmas", name: "Santa's Board" });
    expect(BOARD_SKINS.map((b) => b.id)).not.toContain("christmas");
    // (One color: every copy says "Red & Green"; one color is no roll, so the crate's odds line has nothing to say about it.)
    for (let seed = 0; seed < 200; seed++) {
      const roll = rollCrate(mulberry32(seed), CLAUS_CRATE, { fischer: true });
      if (roll.def === "christmas-board") expect(itemColor(roll.color).name).toBe("Red & Green");
    }
    expect(ownColorsLine(CLAUS_CRATE)).toBeNull();
    for (const c of [...CRATES, MYTHIC_CRATE, ...BOSS_CRATES, WELCOME_CRATE]) expect(c.items, c.id).not.toContain("christmas-board");
    expect(forgeCrateItems()).not.toContain("christmas-board");
    expect(forgeBlock("christmas-board", { id: "x", crate: "claus-1", fischer: true })).toBe("board");
    expect(hiddenByOutfit({ outfit: { def: "banana-suit", color: "red", blemish: 0, seed: 1 } }, "christmas-board")).toBe(false);
  });

  it("its colors and its frame of lights reach the stylesheet: the frame its own picture, cut and repeated round; a keeper's board keeps its blend", () => {
    const xmas = boardVars(crateBoardOf("christmas-board")!);
    expect(xmas["--sq-edge"]).toMatch(/^url\("data:image\/svg\+xml,/);
    expect([xmas["--sq-edge-slice"], xmas["--sq-edge-repeat"], xmas["--sq-edge-scale"]]).toEqual(["20", "round", "1.4"]);
    const svg = decodeURIComponent(xmas["--sq-edge"]!.slice('url("data:image/svg+xml,'.length, -2));
    for (const c of CHRISTMAS_LIGHTS.bulbs) expect(svg).toContain(c);
    // (Its twinkle, Dec 19: two pictures with the frame's cut, shown while CHRISTMAS_BOARD.twinkle is on; none on any other board.)
    expect(xmas["--sq-twinkle"]).toBe(CHRISTMAS_BOARD.twinkle ? "block" : "none");
    for (const k of ["--sq-twinkle-a", "--sq-twinkle-b"]) expect(xmas[k]).toMatch(/^url\("data:image\/svg\+xml,/);
    // (The four boards in lights, Dec 19: each 1.8:1 or more between its light and dark squares; Santa's Board wears the first pair, "A".)
    const lum = (hex: string) => {
      const n = parseInt(hex.slice(1), 16);
      const ch = (v: number) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
      return 0.2126 * ch((n >> 16) & 255) + 0.7152 * ch((n >> 8) & 255) + 0.0722 * ch(n & 255);
    };
    for (const [k, p] of Object.entries(CHRISTMAS_PALETTES)) expect((lum(p.light) + 0.05) / (lum(p.dark) + 0.05), k).toBeGreaterThanOrEqual(1.8);
    expect(crateBoardOf("christmas-board")).toMatchObject({ light: "#e0483f", dark: "#1f5f36" });
    const walnut = boardVars(BOARD_SKINS.find((b) => b.id === "walnut")!);
    expect([walnut["--sq-twinkle"], walnut["--sq-twinkle-a"]]).toEqual(["none", "none"]);
    expect([walnut["--sq-edge"]!.startsWith("conic-gradient("), walnut["--sq-edge-slice"], walnut["--sq-edge-repeat"], walnut["--sq-edge-scale"]]).toEqual([true, "1", "stretch", "1"]);
  });

  it("on the Boards tab: the free three and the keeper's never trade; a crate board trades as its copy does", () => {
    expect(boardNeverTrades({})).toBe(true);
    expect(boardNeverTrades({ copy: {} })).toBe(false);
    expect(boardNeverTrades({ copy: { noTrade: true } })).toBe(true);
    expect(neverTradeable({ def: "christmas-board", crate: "claus-1" })).toBe(false);
    expect(neverTradeable({ def: "christmas-board", crate: "claus-1", noTrade: true })).toBe(true);
    // (The Claus Crate's row and page say which of its items trade; a locked crate with none, "Not tradeable".)
    expect(crateTradeLine(CLAUS_CRATE)).toBe("Only Santa's Board can be traded");
    expect(crateTradeLine(WELCOME_CRATE)).toBe("Not tradeable");
  });
});

describe("the board keeper's winter boards (Eric, Dec 19: \"after you beat Santa, those 3 boards become available\")", () => {
  it("Peppermint, Snow and Cranberry: last in his list, in the colors and lights Eric saw (B, C and D), at a basic board's price", () => {
    expect(WINTER_BOARDS.map((b) => [b.id, b.name])).toEqual([
      ["peppermint", "Peppermint"],
      ["snow", "Snow"],
      ["cranberry", "Cranberry"],
    ]);
    expect(BOARD_SKINS.slice(-3)).toEqual(WINTER_BOARDS);
    expect(BOARD_SKINS.slice(0, 12).every((b) => !b.unlock && !b.edge)).toBe(true);
    const seen = { peppermint: "#f2988e", snow: "#f7f2e6", cranberry: "#c3d1b0" } as const;
    for (const b of WINTER_BOARDS) {
      expect(b, b.id).toMatchObject({ rank: null, unlock: "santa", light: seen[b.id as keyof typeof seen], dark: CHRISTMAS_PALETTES[b.id as keyof typeof seen].dark });
      expect(boardPrice(b)).toBe(SHOP.boards.basic);
      expect(shopItem(boardItemId(b.id))).toMatchObject({ slot: "board", name: b.name, price: SHOP.boards.basic });
      // (Its frame the lights, cut and repeated round, twinkling as Santa's Board's; its band its own.)
      const v = boardVars(b);
      expect([v["--sq-edge-slice"], v["--sq-edge-repeat"], v["--sq-edge-scale"], v["--sq-twinkle"]]).toEqual(["20", "round", "1.4", CHRISTMAS_BOARD.twinkle ? "block" : "none"]);
      expect(decodeURIComponent(v["--sq-edge"]!)).toContain(CHRISTMAS_PALETTES[b.id as keyof typeof seen].band);
      // (None is Santa's Board: it stays apart by its colors.)
      expect([b.light, b.dark]).not.toEqual([crateBoardOf("christmas-board")!.light, crateBoardOf("christmas-board")!.dark]);
    }
    // (Like every keeper's board, they never trade: the Boards tab's answer for a board with no copy.)
    expect(boardNeverTrades({})).toBe(true);
  });

  it("sold only once the account has beaten Santa, whatever its rank; until then the line says how to unlock them", () => {
    for (const b of WINTER_BOARDS) {
      expect(canBuyBoard(b, { peak: null, santa: false }), b.id).toBe(false);
      expect(canBuyBoard(b, { peak: "Transcendent", santa: false }), b.id).toBe(false);
      expect(canBuyBoard(b, { peak: null, santa: true }), b.id).toBe(true);
      expect(reachLine(b)).toBe("Complete the Holiday Dungeon to unlock");
    }
    // (The others are as before: a basic board always, a rank board by the rank alone.)
    const walnut = BOARD_SKINS.find((b) => b.id === "walnut")!;
    const gold = BOARD_SKINS.find((b) => b.id === "gold-board")!;
    expect(canBuyBoard(walnut, { peak: null, santa: false })).toBe(true);
    expect([canBuyBoard(gold, { peak: null, santa: true }), canBuyBoard(gold, { peak: "Gold", santa: false })]).toEqual([false, true]);
    expect(reachLine(gold)).toBe("Reach Gold to buy");
  });
});
