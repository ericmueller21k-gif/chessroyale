/**
 * Paints Rush's fixed pictures once (packages/app/src/rush/figures/shape-art.ts: every piece's frames, its key, the effects and the walls)
 * into `packages/app/src/rush/figures/shapes.txt`, and each hero's (hero-art.ts: a boss's or a champion's own drawing) into `heroes/<id>.txt`
 * beside it, so a phone only colors them. Generated; don't edit them by hand. `packages/app/test/rush-figures.test.ts` paints them all again
 * and checks the files, so they can't go stale.
 *
 * Run after changing any of the art, a boss's or a champion's included: `npx tsx scripts/bake-rush.ts`.
 */
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { HERO_IDS, paintHero } from "../packages/app/src/rush/figures/hero-art.ts";
import { paintShape, SHAPE_IDS, shapeText } from "../packages/app/src/rush/figures/shape-art.ts";

const DIR = "packages/app/src/rush/figures";
const kb = (text: string) => `${(gzipSync(text).length / 1024).toFixed(0)} KB`;

const text = SHAPE_IDS.map((id) => shapeText(id, paintShape(id))).join("");
writeFileSync(`${DIR}/shapes.txt`, text);
console.log(`${SHAPE_IDS.length} shapes: ${kb(text)} over the wire`);

mkdirSync(`${DIR}/heroes`, { recursive: true });
for (const f of readdirSync(`${DIR}/heroes`)) if (!HERO_IDS.includes(f.replace(".txt", ""))) rmSync(`${DIR}/heroes/${f}`);
const sizes: string[] = [];
for (const id of HERO_IDS) {
  const hero = await paintHero(id);
  writeFileSync(`${DIR}/heroes/${id}.txt`, hero);
  sizes.push(`${id} ${kb(hero)}`);
}
console.log(`${HERO_IDS.length} heroes: ${sizes.join(", ")}`);
