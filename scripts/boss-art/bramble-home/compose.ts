/**
 * Bramble's three pictures for Eric, from the town stills (town-stills.mjs) and the drawings.
 *   npx tsx scripts/boss-art/bramble-home/compose.ts <town stills dir> <out dir>
 */
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import type { Character } from "../../../packages/app/src/characters/sprite.ts";
import { BRAMBLE } from "../../../packages/app/src/characters/bramble.ts";
import { SIDEKICK_BIRDIE_BARTENDER } from "../../../packages/app/src/characters/sidekicks/birdiebartender.ts";
import { TOKEN_ART } from "../../../packages/app/src/components/tokens/index.ts";
import { SHOP_BABUR_PIECES } from "../../../packages/app/src/town/shops/babur-art.ts";
import { SHOP_TIMBER_PIECES } from "../../../packages/app/src/town/shops/timber-art.ts";
import { blank, draw, type Img } from "./sheet.ts";
import { SHOP_BRAMBLE_CRATE_AT, SHOP_BRAMBLE_LAYOUT, SHOP_BRAMBLE_MARKS, SHOP_BRAMBLE_N, SHOP_BRAMBLE_PIECES } from "./room.ts";
import { BRAMBLE_CRATE, BRAMBLE_TOKEN, CLERK_BADGER, CLERK_BEE } from "./things.ts";
const sharp = createRequire(import.meta.url)("sharp");
const [st, out] = process.argv.slice(2) as [string, string];
mkdirSync(out, { recursive: true });
const raw = (im: Img) => sharp(Buffer.from(im.data), { raw: { width: im.w, height: im.h, channels: 4 } });
const words = (w: number, h: number, at: [number, number, string, number?][], ink: string) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${at.map(([x, y, s, z = 34]) => `<text x="${x}" y="${y}" font-family="DejaVu Sans, sans-serif" font-weight="700" font-size="${z}" text-anchor="middle" fill="${ink}">${s}</text>`).join("")}</svg>`);

// 1. The three looks on the lot, day over night (each still cropped to the town: its blank header off, and most of the street).
const [W, TOP, H] = [780, 200, 830];
const cells = await Promise.all(["day", "night"].flatMap((sky, r) => ["a", "b", "c"].map(async (l, c) => ({ input: await sharp(`${st}/${l}-${sky}.png`).extract({ left: 0, top: TOP, width: W, height: H }).toBuffer(), left: c * (W + 12), top: 70 + r * (H + 12) }))));
const w1 = 3 * W + 24;
const h1 = 70 + 2 * H + 12;
await sharp({ create: { width: w1, height: h1, channels: 3, background: "#1a1520" } }).composite([...cells, { input: words(w1, h1, [[W / 2, 50, "A", 48], [W * 1.5 + 12, 50, "B", 48], [W * 2.5 + 24, 50, "C", 48]], "#ffffff"), left: 0, top: 0 }]).png().toFile(`${out}/1-outside.png`);

// 2. The inside of C, with him at the table and the first clerk behind the counter (for size), twice the size.
const T = 37;
const N = SHOP_BRAMBLE_N;
const oy = 124;
const room = blank(N * T, N * T + oy + 4, "#1a1520");
const at = (ch: Character, c: number, r: number, k = 1) => draw(room, ch, (c + 0.5) * T, oy + r * T + 18, k);
let clerk = false;
for (const p of SHOP_BRAMBLE_LAYOUT) {
  const ch = SHOP_BRAMBLE_PIECES[p.name]!;
  const w = p.w ?? 1;
  if (p.name === "counter" && !clerk) { at(CLERK_BEE, SHOP_BRAMBLE_MARKS.keeper[0], SHOP_BRAMBLE_MARKS.keeper[1]); clerk = true; }
  if (p.name === "crate") {
    const q = SHOP_BRAMBLE_LAYOUT.find((o) => o.name === "counter")!;
    const cc = SHOP_BRAMBLE_PIECES.counter!;
    draw(room, ch, q.col * T + ((q.w ?? 1) * T) / 2 - cc.foot[0] + SHOP_BRAMBLE_CRATE_AT[0], oy + q.row * T + 18 - cc.foot[1] + SHOP_BRAMBLE_CRATE_AT[1]);
  } else draw(room, ch, p.col * T + (w * T) / 2, oy + p.row * T + 18);
}
draw(room, BRAMBLE, (SHOP_BRAMBLE_MARKS.boss[0] + 0.5) * T - 26, oy + SHOP_BRAMBLE_MARKS.boss[1] * T + 18, 1, "idle", 0, true);
await raw(room).resize(room.w * 2, room.h * 2, { kernel: "nearest" }).png().toFile(`${out}/2-inside.png`);

// 3. The clerks beside Birdie's bartender; his crate and token between two other bosses', five times the size.
const K = 5;
const im = blank(1500, 860, "#dfe6d6");
const line = (chs: Character[], xs: number[], y: number) => chs.forEach((c, i) => draw(im, c, xs[i]!, y, K));
line([CLERK_BEE, CLERK_BADGER, SIDEKICK_BIRDIE_BARTENDER], [270, 710, 1180], 400);
line([SHOP_TIMBER_PIECES.crate!, BRAMBLE_CRATE, SHOP_BABUR_PIECES.crate!], [140, 350, 560], 760);
line([TOKEN_ART.timber!, BRAMBLE_TOKEN, TOKEN_ART.birdie!], [860, 1100, 1340], 765);
await raw(im).composite([{ input: words(1500, 860, [[270, 455, "Clerk 1"], [710, 455, "Clerk 2"], [1180, 455, "Birdie's bartender", 26], [140, 825, "Timber's", 26], [350, 825, "Bramble's crate", 26], [560, 825, "Babur's", 26], [860, 825, "Timber's", 26], [1100, 825, "Bramble's token", 26], [1340, 825, "Birdie's", 26]], "#2a1d18"), left: 0, top: 0 }]).png().toFile(`${out}/3-clerks-crate-token.png`);
console.log("bramble", BRAMBLE.w, BRAMBLE.h, BRAMBLE.foot);
