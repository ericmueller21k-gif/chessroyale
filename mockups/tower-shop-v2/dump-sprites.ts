// Writes the God King's and a boss's idle frame as small PNGs for the mockups (art/), from the game's own sprite code.
// Run: npx tsx mockups/tower-shop-v2/dump-sprites.ts
import { writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { CHARACTERS } from "../../packages/app/src/characters/index.ts";
import { GOD_KING } from "../../packages/app/src/characters/god-king.ts";
import { renderFrame, type Character } from "../../packages/app/src/characters/sprite.ts";

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (b: Buffer) => {
  let c = 0xffffffff;
  for (const x of b) c = crcTable[(c ^ x) & 255]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
function png(w: number, h: number, data: Uint8ClampedArray): Buffer {
  const chunk = (t: string, d: Buffer) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(d.length);
    const td = Buffer.concat([Buffer.from(t), d]);
    const c = Buffer.alloc(4);
    c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) Buffer.from(data.buffer, y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}
const dump = (ch: Character, file: string) => {
  const f = renderFrame(ch, ch.anims.idle!.frames[0]!);
  writeFileSync(new URL(`art/${file}`, import.meta.url), png(f.w, f.h, f.data));
  console.log(file, f.w, f.h, ch.foot);
};
dump(GOD_KING, "god-king.png");
console.log(CHARACTERS.map((c) => c.id).join(" "));
const boss = CHARACTERS.find((c) => c.id === (process.argv[2] ?? "ginger")) ?? CHARACTERS[0]!;
dump(boss, "boss.png");
