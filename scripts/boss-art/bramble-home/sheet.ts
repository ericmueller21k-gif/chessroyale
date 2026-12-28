/**
 * Contact sheets for Bramble's home (pictures only): characters drawn side by side on one ground line.
 *   npx tsx scripts/boss-art/bramble-home/sheet.ts <out.png> <scale> <ground> <module.ts#EXPORT[.key][@anim:frame]>...
 */
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderFrame, type Character } from "../../../packages/app/src/characters/sprite.ts";
import { png } from "../../png.ts";

export interface Img { w: number; h: number; data: Uint8Array }
export const hex = (s: string): [number, number, number] => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
export const blank = (w: number, h: number, bg: string): Img => {
  const data = new Uint8Array(w * h * 4);
  const [r, g, b] = hex(bg);
  for (let i = 0; i < w * h; i++) data.set([r, g, b, 255], i * 4);
  return { w, h, data };
};
/** Draws `ch` with its foot at (fx, fy), `k` times its size, never smoothed. */
export function draw(im: Img, ch: Character, fx: number, fy: number, k = 1, anim = "idle", f = 0, flip = false): void {
  const a = ch.anims[anim]!;
  const { w, h, data } = renderFrame(ch, a.frames[f % a.frames.length]!);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const o = (j * w + i) * 4;
      const al = data[o + 3]! / 255;
      if (!al) continue;
      const dx = flip ? ch.foot[0] - i : i - ch.foot[0];
      for (let v = 0; v < k; v++)
        for (let u = 0; u < k; u++) {
          const X = Math.round(fx) + dx * k + u;
          const Y = Math.round(fy) + (j - ch.foot[1]) * k + v;
          if (X < 0 || Y < 0 || X >= im.w || Y >= im.h) continue;
          const q = (Y * im.w + X) * 4;
          for (let c = 0; c < 3; c++) im.data[q + c] = Math.round(im.data[q + c]! * (1 - al) + data[o + c]! * al);
        }
    }
}
export const save = (im: Img, file: string) => writeFileSync(file, png(im.w, im.h, im.data as never));

if (process.argv[1]?.endsWith("sheet.ts")) {
  const [out, scale, ground, ...items] = process.argv.slice(2);
  const k = Number(scale);
  const chs: { ch: Character; anim: string; f: number }[] = [];
  for (const it of items) {
    const [ref, at] = it.split("@");
    const [mod, path] = ref!.split("#");
    let v: any = await import(resolve(mod!));
    for (const p of path!.split(".")) v = v[p];
    const [anim, f] = (at ?? "idle:0").split(":");
    chs.push({ ch: v, anim: anim!, f: Number(f ?? 0) });
  }
  const up = Math.max(...chs.map((c) => c.ch.foot[1])) + 4;
  const down = Math.max(...chs.map((c) => c.ch.h - c.ch.foot[1])) + 4;
  const im = blank(chs.reduce((s, c) => s + c.ch.w + 6, 6) * k, (up + down) * k, ground!);
  let x = 6;
  for (const c of chs) {
    draw(im, c.ch, (x + c.ch.foot[0]) * k, up * k, k, c.anim, c.f);
    x += c.ch.w + 6;
  }
  save(im, out!);
  console.log(out, im.w, im.h);
}
