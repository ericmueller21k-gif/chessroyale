import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { HERO_IDS, paintHero } from "../src/rush/figures/hero-art.ts";
import { readHero, type HeroPlay } from "../src/rush/figures/heroes.ts";
import { CAST_LANDS, CAST_MS, HERO_GOING_MS, HERO_HURT_MS, ULT_LANDS, ULT_MS } from "../src/rush/figures/pose.ts";

const DIR = join(import.meta.dirname, "../src/rush/figures/heroes");
const fileOf = (id: string) => readFileSync(join(DIR, `${id}.txt`), "utf8");

describe("Rush's heroes, made ahead", () => {
  it("there's a file for each hero a card drops, and no other", () => {
    expect(readdirSync(DIR).sort()).toEqual(HERO_IDS.map((id) => `${id}.txt`));
  });

  it("each file is what his drawing renders (if not, run: npx tsx scripts/bake-rush.ts)", async () => {
    const old: string[] = [];
    for (const id of HERO_IDS) if ((await paintHero(id)) !== fileOf(id)) old.push(id);
    expect(old).toEqual([]);
  }, 180_000);

  it("every animation has a picture for each of its frames", () => {
    for (const id of HERO_IDS) {
      const { anims, pics, tall } = readHero(fileOf(id));
      expect(tall, id).toBeGreaterThan(20);
      for (const [name, a] of Object.entries(anims)) {
        expect(a.pics.length, `${id} ${name}`).toBe(a.ms.length);
        for (const n of a.pics) expect(pics[n]?.rows, `${id} ${name}`).toBeTruthy();
      }
    }
  });

  /** The 22 bosses who are Rush's champions. */
  const BOSSES = ["alfil", "bigboy", "birdie", "bramble", "chandy", "clown", "dash", "folio", "gardener", "gingerbread", "grex", "hollow", "hopper", "moo", "pig", "santa", "sawyer", "smudgy", "stranger", "tiger", "timber", "zebra"];
  const starts = (a: HeroPlay) => a.ms.map((_, i) => a.ms.slice(0, i).reduce((s, m) => s + m, 0));
  const long = (a: HeroPlay) => a.ms.reduce((s, m) => s + m, 0);

  it("each of the 22 bosses is hurt, casts, does his ult and goes down in the time the battle gives it, and never vanishes", () => {
    for (const id of BOSSES) {
      const { anims, pics, tall } = readHero(fileOf(id));
      expect([long(anims.hurt!), long(anims.cast!), long(anims.ult!), long(anims.going!)], id).toEqual([HERO_HURT_MS, CAST_MS, ULT_MS, HERO_GOING_MS - 350]);
      for (const name of ["walk", "hurt", "cast", "ult"] as const) for (const n of anims[name]!.pics) expect(pics[n]!.h, `${id} ${name}`).toBeGreaterThan(tall / 2);
      // (Where it lands a new picture starts, so an effect drawn there is on the beat.)
      // Zebra's shot is his cast's first picture.
      expect([anims.cast!.strike, anims.ult!.strike], id).toEqual([id === "zebra" ? 0 : CAST_LANDS, ULT_LANDS]);
      expect(starts(anims.ult!), id).toContain(ULT_LANDS);
    }
    expect(CAST_LANDS).toBeLessThan(CAST_MS);
    expect(ULT_LANDS).toBeLessThan(ULT_MS);
  });

  it("those who look to a side say which, and Big Boy, whose shirt has his name on it, is never turned", () => {
    const faces = Object.fromEntries(BOSSES.map((id) => [id, readHero(fileOf(id)).faces]));
    expect(faces).toMatchObject({ bigboy: "front", dash: "left", folio: "left", grex: "right", zebra: "right" });
  });

  it("a champion's file stays small: only his own is fetched, and only when he's in a deck", () => {
    for (const id of BOSSES) expect(gzipSync(fileOf(id)).length / 1024, id).toBeLessThan(25);
  });
});
