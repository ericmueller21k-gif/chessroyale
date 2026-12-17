/** Draws given characters' frames to PNGs: `node scripts/dungeon-stills/render.ts <outDir>` (design drafts for Eric's stills). */
import { mkdirSync, writeFileSync } from "node:fs";
import { renderFrame, type Character } from "../../packages/app/src/characters/sprite.ts";
import { png } from "../png.ts";

const out = process.argv[2] ?? "stills-out/dungeon";
mkdirSync(out, { recursive: true });
const files = process.argv.slice(3);
for (const file of files) {
  const mod = (await import(file)) as Record<string, unknown>;
  const ch = Object.values(mod).find((v): v is Character => !!v && typeof v === "object" && "anims" in v && "palette" in v)!;
  for (const [name, anim] of Object.entries(ch.anims))
    anim.frames.forEach((fr, i) => {
      const { w, h, data } = renderFrame(ch, fr);
      writeFileSync(`${out}/${ch.id}-${name}-${i}.png`, png(w, h, new Uint8Array(data.buffer, data.byteOffset, data.byteLength)));
    });
  console.log(ch.id, ch.w, ch.h, Object.keys(ch.anims).join(","));
}
