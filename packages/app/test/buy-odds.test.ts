import { beforeAll, describe, expect, it } from "vitest";
import { CHROMAS, CRATE_BONUS, ETCH_TIERS, MYTHIC_CRATE, PAYMENTS, SHOP, TRACKERS, bonusOddsLine, bundleCrates, centsForCoins, crateDef, cratesFor, itemChance, keyOdds, mulberry32, offerOdds, offerPrice, rollBundle, rollCrate, rollShopBoss, shopBossCrates, tierChance, type ChampionCopy, type CrateOffer } from "@chessroyale/core";
import { chance, championFacts, crateFacts, forgeRows, inDollars } from "../src/components/buy-odds.ts";
import { handbookSections } from "../src/handbook/content.ts";
import { loadAllWords, t } from "../src/i18n/index.ts";
import { cratesLine } from "../src/payments.ts";

// (The screens' words, as their chunks load them: lazy.tsx.)
beforeAll(loadAllWords);

/** The buy pop-ups' odds and full cost (Dec 23): core's own numbers, the same as the Handbook's. */
const crates = handbookSections().find((s) => s.id === "crates")!.body;
/** The Handbook's table of boxes: each tier's percents, by the crate's column. */
const table = crates.split("\n").filter((l) => l.startsWith("|")).map((l) => l.split("|").slice(1, -1).map((c) => c.trim()));
const head = table[0]!;
const book = (tier: string, column: string) => table.find((r) => r[0] === tier)![head.indexOf(column)];
const row = (rows: readonly { name: string; value: string }[], name: string) => rows.find((r) => r.name === name)?.value;

describe("the buy pop-ups' odds", () => {
  it("a chance shows one place from 1% up and two under it", () => {
    expect([0.4, 0.2825, 0.2693, 0.1001, 0.0111, 0.01, 0.0056, 0.00399, 0.00005, 0.00004, 1e-9, 0].map(chance)).toEqual(["40%", "28.3%", "26.9%", "10%", "1.1%", "1%", "0.56%", "0.4%", "0.01%", "under 0.01%", "under 0.01%", "0%"]);
  });
  it("a series crate's and the Boss Crate's gems are the Handbook's table", () => {
    for (const [offer, column] of [["gift", crateDef("winter-1")!.name], ["beta", crateDef("beta-001")!.name], ["spring", crateDef("spring-1")!.name], ["boss", "Boss crates"]] as const) {
      const { gems } = crateFacts(offer, offerPrice);
      expect(gems.length).toBeGreaterThan(4);
      for (const g of gems) expect(chance(g.chance), `${offer} ${g.name}`).toBe(book(g.name, column));
      expect(gems.reduce((s, g) => s + g.chance, 0)).toBeCloseTo(1, 9);
    }
  });
  it("a champion's colors stay in their places as you collect them, one you have all of at 0%", () => {
    const names = (owned: ChampionCopy[]) => championFacts(owned, ["ninja"], 500).gems.map((g) => g.name);
    const owned = [{ champion: "ninja", chroma: CHROMAS[0]!.id }];
    expect(names(owned)).toEqual(names([]));
    expect(championFacts(owned, ["ninja"], 500).gems.find((g) => g.name === CHROMAS[0]!.name)!.chance).toBe(0);
  });
  it("a random champion's colors are the Handbook's, and his rarest pair is a champion's share of the rarest color", () => {
    const { gems, rows } = championFacts([], SHOP.champions.roll, SHOP.champions.price);
    expect(gems).toHaveLength(CHROMAS.length);
    // (The Handbook has it exact, "28.25%"; the pop-up rounds that to one place.)
    for (const g of gems) expect(chance(parseFloat(crates.split(`${g.name} (`)[1]!) / 100), g.name).toBe(chance(g.chance));
    const n = SHOP.champions.roll.length;
    expect(row(rows, "Each champion")).toBe(chance(1 / n));
    expect(row(rows, "Rarest champion and color")).toBe(chance(gems.at(-1)!.chance / n));
  });
  it("the rarest champion and color leaves out the ones you own", () => {
    const roll = ["ninja", "god-queen"];
    const least = [...CHROMAS].sort((a, b) => a.weight - b.weight);
    const rarest = least.filter((c) => c.weight === least[0]!.weight);
    const owned = rarest.flatMap((c) => roll.map((champion): ChampionCopy => ({ champion, chroma: c.id })));
    const next = least[rarest.length]!;
    // (Each champion is one in two, and his colors left share his half by their weights.)
    const half = (weight: number, left: number) => weight / left / 2;
    const left = CHROMAS.reduce((s, c) => s + c.weight, 0) - rarest.reduce((s, c) => s + c.weight, 0);
    const { rows, gems } = championFacts(owned, roll, 500);
    expect(row(rows, "Rarest champion and color")).toBe(chance(half(next.weight, left)));
    expect(chance(half(next.weight, left))).not.toBe(chance(half(least[0]!.weight, left)));
    for (const c of rarest) expect(gems.find((g) => g.name === c.name)!.chance).toBe(0);
  });
  it("the bundle and the key say whose odds they show, and a Mythic Crate is always Transcendent", () => {
    expect(crateFacts("bundle", offerPrice).label).toBe("Odds for each crate");
    const { label, rows } = crateFacts("key", offerPrice);
    expect(label).toBe("Odds in a Winter, Beta or Spring Crate");
    expect(bundleCrates()).toHaveLength(3);
    expect(row(rows, "In a Mythic Crate")).toBe("Always Transcendent");
    expect(MYTHIC_CRATE.strip.every((x) => x.tier === "fischer")).toBe(true);
    expect(crateFacts("gift", offerPrice).label).toBeUndefined();
  });
  it("every crate and the key say the bonus item's chance, as the crate pages do; a champion and the Forge have none", () => {
    for (const o of ["gift", "beta", "spring", "boss", "bundle", "key"] as const) expect(row(crateFacts(o, offerPrice).rows, "Bonus item"), o).toBe(chance(CRATE_BONUS.chance));
    expect(bonusOddsLine()).toContain(`a bonus item ${chance(CRATE_BONUS.chance)} of the time`);
    for (const rows of [championFacts([], SHOP.champions.roll, 500).rows, forgeRows()]) expect(row(rows, "Bonus item")).toBeUndefined();
  });
  it("the odds are what the rolls give: the Boss Crate and the bundle, whose crate is random too", () => {
    const rng = mulberry32(7);
    const N = 15_000;
    const seen = { boss: new Map<string, number>(), bundle: new Map<string, number>() };
    const add = (m: Map<string, number>, tier: string) => m.set(tier, (m.get(tier) ?? 0) + 1);
    const boss = new Map(shopBossCrates().map((c) => [c.id, c]));
    const landed = (c: (typeof MYTHIC_CRATE), r: { fischer: boolean; def: string }) => (r.fischer ? "fischer" : c.riders?.includes(r.def) ? "rider" : "box");
    for (let i = 0; i < N; i++) {
      const b = boss.get(rollShopBoss(rng))!;
      add(seen.boss, landed(b, rollCrate(rng, b)));
      const id = rollBundle(rng)[0]!;
      const c = id === MYTHIC_CRATE.id ? MYTHIC_CRATE : crateDef(id)!;
      add(seen.bundle, landed(c, rollCrate(rng, c)));
    }
    for (const offer of ["boss", "bundle"] as const)
      for (const tier of ["fischer", "rider"]) {
        const says = offerOdds(offer).tiers.find((t) => t.tier === tier)?.chance ?? 0;
        expect(Math.abs((seen[offer].get(tier) ?? 0) / N - says), `${offer} ${tier}`).toBeLessThan(0.006);
      }
  });
  it("the rarest item: a crate's own least likely, and over every crate it may be", () => {
    const least = (id: string) => Math.min(...crateDef(id)!.items.map((i) => itemChance(crateDef(id)!, i)));
    for (const [offer, id] of Object.entries(SHOP.cardCrates) as [CrateOffer, string][]) expect(offerOdds(offer).rarest.chance).toBeCloseTo(least(id), 12);
    // (A boss's ride comes only from that boss's crate, one of the pool. Bramble's gold unicycle, his crate's second ride, is the rarest.)
    const pool = shopBossCrates();
    const rides = pool.flatMap((c) => c.rides.map((id) => itemChance(c, id) / pool.length));
    const least1 = Math.min(...rides);
    expect(offerOdds("boss").rarest).toEqual({ chance: expect.closeTo(least1, 9), items: rides.filter((x) => Math.abs(x - least1) < 1e-12).length });
    expect(offerOdds("boss").rarest.items).toBe(1);
  });
  it("the Crate Key shows one row of gems for every crate it opens, so they must all have the same odds", () => {
    const all = keyOdds();
    expect(all).toHaveLength(bundleCrates().length);
    for (const o of all) expect(o.tiers).toEqual(all[0]!.tiers);
    const rare = all.map((o) => o.rarest.chance);
    expect(row(crateFacts("key", offerPrice).rows, "Rarest items")).toBe(`${chance(Math.min(...rare))} to ${chance(Math.max(...rare))}`);
  });
  it("the Forge's rarest etching, under its own tiers", () => {
    expect(row(forgeRows(), "Rarest etchings")).toMatch(/^[\d.]+% each$/);
    expect(parseFloat(row(forgeRows(), "Rarest etchings")!) / 100).toBeLessThan(Math.min(...ETCH_TIERS.map(tierChance)));
  });
});

describe("the full cost", () => {
  it("a series crate and the key say the crate with its key, at the prices the page shows; the others only the dollars", () => {
    const both = offerPrice("gift") + offerPrice("key");
    expect(row(crateFacts("gift", offerPrice, false).rows, "Crate and its key")).toBe(String(both));
    expect(row(crateFacts("gift", (o) => offerPrice(o) + 10, false).rows, "Crate and its key")).toBe(String(both + 20));
    expect(row(crateFacts("key", offerPrice, false).rows, "Crate and its key")).toBe(String(both));
    for (const [o, rarest] of [["boss", "Rarest item"], ["bundle", "Rarest items"]] as const) expect(crateFacts(o, offerPrice, true).rows.map((r) => r.name)).toEqual([rarest, "Bonus item", "To buy these coins"]);
  });
  it("dollars show only while coins are sold (PAYMENTS.live)", () => {
    const rows = (sold?: boolean) => JSON.stringify([crateFacts("gift", offerPrice, sold).rows, crateFacts("boss", offerPrice, sold).rows, championFacts([], SHOP.champions.roll, 500, sold).rows, forgeRows(500, sold)]);
    expect(rows(false)).not.toContain("$");
    expect(rows(true).split("$").length - 1).toBe(4);
    expect(rows()).toBe(rows(PAYMENTS.live));
  });
  it("the dollars are what the coins cost to buy: the cheapest pack or packs that cover them", () => {
    const packs = [{ coins: 200, cents: 199 }, { coins: 520, cents: 499 }];
    // (Two small packs are cheaper than the bigger one for 400; three aren't for 500, and are again for 521.)
    expect([0, 1, 175, 200, 201, 400, 401, 500, 520, 521].map((n) => centsForCoins(n, packs))).toEqual([0, 199, 199, 199, 398, 398, 499, 499, 499, 597]);
    for (const p of PAYMENTS.packs) expect(centsForCoins(p.coins)).toBeLessThanOrEqual(p.cents);
    expect(inDollars(200)).toBe("$1.99");
  });
  it("each coin pack says how many crates it opens with their keys", () => {
    const both = offerPrice("gift") + offerPrice("key");
    for (const { coins } of PAYMENTS.packs) {
      const n = cratesFor(coins);
      expect(n * both).toBeLessThanOrEqual(coins);
      expect((n + 1) * both).toBeGreaterThan(coins);
      expect(cratesLine(coins)).toBe(n === 1 ? "opens 1 crate with its key" : `opens ${n} crates with keys`);
    }
    expect(t("coins.license")).toContain("license");
  });
});
