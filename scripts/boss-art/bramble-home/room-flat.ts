/**
 * A room drawn flat for a look: every piece of its layout at its foot (no camera), as scripts/boss-art/smudgy-stills.ts does.
 *   npx tsx scripts/boss-art/bramble-home/room-flat.ts <out.png> <module.ts> <LAYOUT> <PIECES> <n> [CRATE_AT]
 */
import { resolve } from "node:path";
import { blank, draw, save } from "./sheet.ts";
const [out, mod, L, P, n, C] = process.argv.slice(2);
const m: any = await import(resolve(mod!));
const T = 37;
const N = Number(n);
const oy = 140;
const im = blank(N * T, N * T + oy + 20, "#1a1520");
const layout = m[L!];
for (const p of layout) {
  const ch = m[P!][p.name];
  const w = p.w ?? 1;
  if (p.name === "crate" && C) {
    const cp = layout.find((q: any) => q.name === "counter");
    const cc = m[P!].counter;
    draw(im, ch, cp.col * T + ((cp.w ?? 1) * T) / 2 - cc.foot[0] + m[C][0], oy + cp.row * T + 18 - cc.foot[1] + m[C][1], 1);
  } else draw(im, ch, p.col * T + (w * T) / 2, oy + p.row * T + 18, 1, "idle", 0, !!p.flip);
}
save(im, out!);
