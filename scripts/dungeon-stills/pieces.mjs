/**
 * Draws the game's own chess pieces to PNGs at given sizes, for the drawn stills:
 * `node scripts/dungeon-stills/pieces.mjs <outDir> <px> [<px> …]` writes `<outDir>/<piece>-<px>.png` (wp, bk, …).
 */
import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, "../../packages/app/src/board/pieces/hunchess");
const out = process.argv[2];
const sizes = process.argv.slice(3).map(Number);
mkdirSync(out, { recursive: true });
for (const file of readdirSync(src).filter((f) => f.endsWith(".svg")))
  for (const px of sizes)
    await sharp(readFileSync(join(src, file)), { density: (72 * px) / 45 })
      .resize(px, px)
      .png()
      .toFile(join(out, `${file.slice(0, -4)}-${px}.png`));
