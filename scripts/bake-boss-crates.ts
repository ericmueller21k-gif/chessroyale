/**
 * Bakes each boss's own crate, as its shop room draws it on the counter (`SHOP_<BOSS>_PIECES.crate`, its first idle frame: the same
 * frame the shop's card shows, ShopRoom.tsx CratePic), into one small picture: `packages/app/src/town/shops/boss-crates/<boss>.png`
 * (generated; don't edit by hand).
 *
 * Why (docs/decisions/2026-12-06-boss-crate-looks.md): the Crates tab, a boss crate's page, the level's boss crate choice and a bonus
 * crate's card show a boss's crate, and loading every room's art chunk for it (5 to 16 KB gzipped each, and every piece of the room built
 * as it loads) would cost the Crates tab about 150 KB for 14 pictures of about 1 KB. `packages/app/test/shop-room.test.ts` checks each
 * picture against its room's crate pixel for pixel, so one can't go stale.
 *
 * Run after changing a room's crate, or adding a boss crate: `npx tsx scripts/bake-boss-crates.ts`.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { renderFrame, type Character } from "../packages/app/src/characters/sprite.ts";
import { SHOP_ALFIL_PIECES } from "../packages/app/src/town/shops/alfil-art.ts";
import { SHOP_BABUR_PIECES } from "../packages/app/src/town/shops/babur-art.ts";
import { SHOP_BIGBOY_PIECES } from "../packages/app/src/town/shops/bigboy-art.ts";
import { SHOP_BIRDIE_ROOM_PIECES } from "../packages/app/src/town/shops/birdie-art.ts";
import { SHOP_BLITZ_PIECES } from "../packages/app/src/town/shops/blitz-art.ts";
import { SHOP_BOINGO_PIECES } from "../packages/app/src/town/shops/boingo-art.ts";
import { SHOP_BRAMBLE_PIECES } from "../packages/app/src/town/shops/bramble-art.ts";
import { SHOP_FOLIO_PIECES } from "../packages/app/src/town/shops/folio-art.ts";
import { SHOP_GINGER_PIECES } from "../packages/app/src/town/shops/ginger-art.ts";
import { SHOP_GREX_PIECES } from "../packages/app/src/town/shops/grex-art.ts";
import { SHOP_HOLLOW_PIECES } from "../packages/app/src/town/shops/hollow-art.ts";
import { SHOP_PIG_PIECES } from "../packages/app/src/town/shops/pig-art.ts";
import { SHOP_PUDDLES_PIECES } from "../packages/app/src/town/shops/puddles-art.ts";
import { SHOP_SMUDGY_PIECES } from "../packages/app/src/town/shops/smudgy-art.ts";
import { SHOP_TIMBER_PIECES } from "../packages/app/src/town/shops/timber-art.ts";
import { png } from "./png.ts";

export const BOSS_CRATE_PNGS = fileURLToPath(new URL("../packages/app/src/town/shops/boss-crates", import.meta.url));

/** Each boss crate's room crate, by its boss's id (core BOSS_CRATES' `boss`, its home's id). */
export const BOSS_CRATE_ART: Readonly<Record<string, Character>> = {
  tiger: SHOP_BABUR_PIECES.crate!,
  gardener: SHOP_PUDDLES_PIECES.crate!,
  alfil: SHOP_ALFIL_PIECES.crate!,
  bigboy: SHOP_BIGBOY_PIECES.crate!,
  timber: SHOP_TIMBER_PIECES.crate!,
  dash: SHOP_BLITZ_PIECES.crate!,
  hollow: SHOP_HOLLOW_PIECES.crate!,
  pig: SHOP_PIG_PIECES.crate!,
  grex: SHOP_GREX_PIECES.crate!,
  gingerbread: SHOP_GINGER_PIECES.crate!,
  folio: SHOP_FOLIO_PIECES.crate!,
  smudgy: SHOP_SMUDGY_PIECES.crate!,
  clown: SHOP_BOINGO_PIECES.crate!,
  birdie: SHOP_BIRDIE_ROOM_PIECES.crate!,
  bramble: SHOP_BRAMBLE_PIECES.crate!,
};

/** A room crate's first idle frame's pixels (what the shop's card shows). */
export const crateFrame = (ch: Character) => renderFrame(ch, ch.anims.idle!.frames[0]!);

function main() {
  mkdirSync(BOSS_CRATE_PNGS, { recursive: true });
  for (const [boss, ch] of Object.entries(BOSS_CRATE_ART)) {
    if (!ch) throw new Error(`${boss}'s room has no crate`);
    const { w, h, data } = crateFrame(ch);
    const pic = png(w, h, data);
    writeFileSync(`${BOSS_CRATE_PNGS}/${boss}.png`, pic);
    console.log(`${boss}: ${w} x ${h}, ${(pic.length / 1024).toFixed(1)} KB`);
  }
}

if (process.argv[1]?.endsWith("bake-boss-crates.ts")) main();
