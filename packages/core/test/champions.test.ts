import { describe, expect, it } from "vitest";
import { CHROMAS, SHOP, championAsset, championTradeable, championOdds, championOfAsset, championPool, championPrice, chanceOfColor, mulberry32, ownsChampion, rollChampion, type ChampionCopy } from "../src/index.ts";

/** A random champion in a random color (Dec 21; champions.ts). */
const ROLL = ["ninja", "storm-wizard", "knight"];
const every = (roll = ROLL): ChampionCopy[] => roll.flatMap((champion) => CHROMAS.map((c) => ({ champion, chroma: c.id })));

describe("a random champion", () => {
  it("the champion evenly and the color by CHROMAS' weights, over many rolls", () => {
    const rng = mulberry32(21);
    const n = 60_000;
    const champions = new Map<string, number>();
    const chromas = new Map<string, number>();
    for (let i = 0; i < n; i++) {
      const got = rollChampion(rng, [], ROLL)!;
      champions.set(got.champion, (champions.get(got.champion) ?? 0) + 1);
      chromas.set(got.chroma, (chromas.get(got.chroma) ?? 0) + 1);
    }
    // (Within 4.5 standard deviations of what each should be.)
    const near = (count: number, p: number) => expect(Math.abs(count - n * p)).toBeLessThan(4.5 * Math.sqrt(n * p * (1 - p)));
    for (const id of ROLL) near(champions.get(id) ?? 0, 1 / 3);
    for (const c of CHROMAS) near(chromas.get(c.id) ?? 0, c.weight / 100);
  });

  it("is a champion evenly from those with a color left, then his color, rolled again while you have it", () => {
    const owned = every().filter((c) => c.champion === "ninja" || c.chroma === "red" || c.chroma === "cobalt");
    const again = (rng: () => number) => {
      const left = ROLL.filter((champion) => CHROMAS.some((c) => !ownsChampion(owned, champion, c.id)));
      const champion = left[Math.floor(rng() * left.length)]!;
      for (;;) {
        let at = rng() * 100;
        const chroma = (CHROMAS.find((c) => (at -= c.weight) < 0) ?? CHROMAS.at(-1)!).id;
        if (!ownsChampion(owned, champion, chroma)) return championAsset({ champion, chroma });
      }
    };
    const n = 40_000;
    const [a, b] = [mulberry32(1), mulberry32(2)];
    const [ours, theirs] = [new Map<string, number>(), new Map<string, number>()];
    const add = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + 1);
    for (let i = 0; i < n; i++) (add(ours, championAsset(rollChampion(a, owned, ROLL)!)), add(theirs, again(b)));
    for (const p of championPool(owned, ROLL)) {
      const [x, y] = [ours.get(championAsset(p)) ?? 0, theirs.get(championAsset(p)) ?? 0];
      expect(Math.abs(x - y), championAsset(p)).toBeLessThan(4.5 * Math.sqrt(x + y + 1));
    }
  });

  it("never gives one you have, all the way to the last one left, and then nothing", () => {
    const rng = mulberry32(7);
    const owned: ChampionCopy[] = [];
    for (let i = 0; i < every().length; i++) {
      const got = rollChampion(rng, owned, ROLL)!;
      expect(ownsChampion(owned, got.champion, got.chroma)).toBe(false);
      owned.push(got);
    }
    expect(owned.map(championAsset).sort()).toEqual(every().map(championAsset).sort());
    expect(rollChampion(rng, owned, ROLL)).toBeNull();
    // The last one left, whatever the draw.
    const last = every().filter((c) => championAsset(c) !== "ninja:pearl");
    for (const x of [0, 0.5, 0.999999]) expect(rollChampion(() => x, last, ROLL)).toEqual({ champion: "ninja", chroma: "pearl" });
  });

  it("the odds shown are the roll's own, and move as you collect", () => {
    const fresh = championOdds([], ROLL);
    for (const c of fresh.champions) expect(c.chance).toBeCloseTo(1 / 3, 10);
    for (const c of fresh.chromas) expect(c.chance).toBeCloseTo(CHROMAS.find((x) => x.id === c.id)!.weight / 100, 10);
    const some = championOdds(every().filter((c) => c.champion === "ninja" || c.chroma === "red"), ROLL);
    for (const [i, p] of [0, 0.5, 0.5].entries()) expect(some.champions[i]!.chance).toBeCloseTo(p, 10);
    expect(some.chromas.find((c) => c.id === "red")!.chance).toBe(0);
    expect(some.chromas.reduce((s, c) => s + c.chance, 0)).toBeCloseTo(1, 10);
    const all = championOdds(every(), ROLL);
    expect([...all.champions, ...all.chromas].every((c) => c.chance === 0)).toBe(true);
  });

  it("every champion is as likely as the next, however many of his colors you have (Eric, Dec 28)", () => {
    // (His own collection that day, over the eight on sale: they ran from 8% to 19.5% before.)
    const his = "god-queen:yellow baboon:red storm-wizard:yellow goose:royal reina:red ninja:sage bunny:red ninja:opal storm-wizard:red goose:red goose:cobalt baboon:royal reina:yellow baboon:yellow".split(" ").map((x) => championOfAsset(x)!);
    const roll = SHOP.champions.roll;
    const odds = championOdds(his, roll);
    for (const c of odds.champions) expect(c.chance, c.id).toBeCloseTo(1 / roll.length, 10);
    expect(odds.chromas.reduce((s, c) => s + c.chance, 0)).toBeCloseTo(1, 10);
    // The server's roll gives what the window says.
    const rng = mulberry32(28);
    const n = 60_000;
    const got = Array.from({ length: n }, () => rollChampion(rng, his, roll)!);
    const near = (count: number, p: number, what: string) => expect(Math.abs(count - n * p), what).toBeLessThan(4.5 * Math.sqrt(n * p * (1 - p)));
    for (const c of odds.champions) near(got.filter((g) => g.champion === c.id).length, c.chance, c.id);
    for (const c of odds.chromas) near(got.filter((g) => g.chroma === c.id).length, c.chance, c.id);
  });

  it("the opening's chance is the window's from just before, whether the new one is in your list yet or not, and however many you got since", () => {
    const owned: ChampionCopy[] = [{ champion: "ninja", chroma: "red" }, { champion: "knight", chroma: "yellow" }];
    const got: ChampionCopy = { champion: "ninja", chroma: "inferno" };
    const before = championOdds(owned, ROLL).chromas.find((c) => c.id === "inferno")!.chance;
    expect(chanceOfColor(got, owned, ROLL)).toBe(before);
    expect(chanceOfColor(got, [...owned, got], ROLL)).toBe(before);
    expect(before).toBeGreaterThan(0.01);
    // (A capsule's opening left before its end and watched again after more buys: Dec 28's review.)
    expect(chanceOfColor(got, [...owned, got, { champion: "storm-wizard", chroma: "red" }, { champion: "ninja", chroma: "yellow" }], ROLL)).toBe(before);
  });

  it("costs SHOP.champions.price whatever SHOP_FREE says; its stored id reads back; the God King is never in the roll", () => {
    expect(championPrice()).toBe(SHOP.champions.price);
    expect(championOfAsset("storm-wizard:opal")).toEqual({ champion: "storm-wizard", chroma: "opal" });
    for (const bad of ["ninja", "ninja:gold", ":opal", "ninja:opal:x", ""]) expect(championOfAsset(bad)).toBeNull();
    expect(SHOP.champions.roll).not.toContain("god-king");
    expect(new Set(SHOP.champions.roll).size).toBe(SHOP.champions.roll.length);
  });
});

it("no champion trades for now, bought or free", () => {
  expect([{ champion: "ninja", chroma: "red" as const }, { champion: "ninja", chroma: "red" as const, noTrade: true as const }].map(championTradeable)).toEqual([false, false]);
});
