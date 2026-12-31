/**
 * Renders Bramble's synthesized sounds to WAV files for Eric to listen to (16-bit mono, 44.1 kHz):
 * one per sound, plus `all-in-order.wav` (every one after the other, in the pack's order, half a second apart).
 * `npx tsx scripts/bramble-sounds-wav.ts <out dir>`.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { BRAMBLE_SOUNDS, brambleSound } from "../packages/app/src/characters/bramble-sounds.ts";

const RATE = 44100;
const out = process.argv[2] ?? "bramble-sounds";

function wav(samples: Float32Array): Buffer {
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((v, i) => data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), i * 2));
  const head = Buffer.alloc(44);
  head.write("RIFF", 0);
  head.writeUInt32LE(36 + data.length, 4);
  head.write("WAVE", 8);
  head.write("fmt ", 12);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20); // PCM
  head.writeUInt16LE(1, 22); // mono
  head.writeUInt32LE(RATE, 24);
  head.writeUInt32LE(RATE * 2, 28);
  head.writeUInt16LE(2, 32);
  head.writeUInt16LE(16, 34);
  head.write("data", 36);
  head.writeUInt32LE(data.length, 40);
  return Buffer.concat([head, data]);
}

mkdirSync(out, { recursive: true });
for (const name of BRAMBLE_SOUNDS) writeFileSync(join(out, `${name}.wav`), wav(brambleSound(name, RATE)));
const gap = new Float32Array(RATE / 2);
const all = BRAMBLE_SOUNDS.flatMap((name) => [brambleSound(name, RATE), gap]);
const joined = new Float32Array(all.reduce((n, a) => n + a.length, 0));
let at = 0;
for (const a of all) {
  joined.set(a, at);
  at += a.length;
}
writeFileSync(join(out, "all-in-order.wav"), wav(joined));
console.log(`${BRAMBLE_SOUNDS.length + 1} files in ${out}`);
