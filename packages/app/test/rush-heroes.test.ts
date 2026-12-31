import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { HERO_IDS, paintHero } from "../src/rush/figures/hero-art.ts";
import { readHero } from "../src/rush/figures/heroes.ts";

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
});
