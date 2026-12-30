/**
 * Renders the rides' sounds made in code (scripts/ride-synths.ts) to WAV, for listening: each ride's own file as the game would load it
 * (`source/<id>.wav`: a loop's 1.2 s, or a steps ride's one-shots back to back), a few seconds of riding on it (`<id>.wav`: a loop played
 * 3 s; a steps ride walked 6 squares, a rest, 6, a rest, 10, at its ride's pace), and every ride's 3 s in a row (`all-rides.wav`, 0.5 s
 * between). With `--game`, also each one RIDE_SOUND lists into the game's files (packages/app/public/sounds/rides/<id>.wav): the rides
 * Eric hasn't OK'd yet stay out. With `--variants`, also every take of each ride that has more than one, as the game would load it
 * (`variants/<id>-A.wav`, `-B.wav`), for Eric to pick.
 *   npx tsx scripts/ride-sounds.ts <out dir> [--game] [--variants]
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { RIDE_SOUND, RIDES } from "../packages/core/src/settings.ts";
import { RIDE_TAKES, SYNTH_RIDES, rideSynth, walk } from "./ride-synths.ts";

/** Your step on foot (TOWN_FEEL.youStepMs, 90 ms), in seconds; a ride's is this over its speed (RIDES.speed). */
const FOOT_STEP_S = 0.09;
const stepOf = (id: string) => FOOT_STEP_S / (RIDES.speed[id] ?? 1);
const GAME = "packages/app/public/sounds/rides";

const RATE = 24000;
const dir =
  process.argv.slice(2).find((a) => !a.startsWith("--")) ?? "out/ride-sounds";
const game = process.argv.includes("--game");
mkdirSync(join(dir, "source"), { recursive: true });

function wav(x: ArrayLike<number>, rate = RATE): Buffer {
  const b = Buffer.alloc(44 + x.length * 2);
  b.write("RIFF", 0);
  b.writeUInt32LE(36 + x.length * 2, 4);
  b.write("WAVEfmt ", 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write("data", 36);
  b.writeUInt32LE(x.length * 2, 40);
  for (let i = 0; i < x.length; i++)
    b.writeInt16LE(
      Math.round(Math.max(-1, Math.min(1, x[i]!)) * 32767),
      44 + i * 2,
    );
  return b;
}

/** A loop played `secs` from its loop start, 30 ms in and out (ride-sound.ts DECLICK_S), at the file's own level. */
function played(x: Float32Array, secs: number): Float64Array {
  const loop = x.subarray(Math.round(0.1 * RATE), Math.round(1.1 * RATE));
  const out = new Float64Array(Math.round(secs * RATE));
  const d = 0.03 * RATE;
  for (let i = 0; i < out.length; i++)
    out[i] =
      loop[i % loop.length]! * Math.min(1, i / d, (out.length - 1 - i) / d);
  return out;
}

/** A steps ride walked at its pace: 6 squares, a 0.5 s rest, 6, a rest, 10. */
function walked(
  x: Float32Array,
  lengthS: number,
  count: number,
  stepS: number,
): Float64Array {
  const parts = [6, 6, 10].map((c) => walk(x, RATE, lengthS, c, stepS, count));
  const rest = Math.round(0.5 * RATE);
  const out = new Float64Array(parts.reduce((s, p) => s + p.length + rest, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length + rest;
  }
  return out;
}

const all: number[] = [];
const gap = new Array(Math.round(0.5 * RATE)).fill(0);
for (const id of SYNTH_RIDES) {
  const s = rideSynth(id, RATE, stepOf(id))!;
  writeFileSync(join(dir, "source", `${id}.wav`), wav(s.samples));
  if (game && RIDE_SOUND.rides[id])
    writeFileSync(join(GAME, `${id}.wav`), wav(s.samples));
  const heard =
    s.kind === "loop"
      ? played(s.samples, 3)
      : walked(s.samples, s.lengthS, s.offsets.length, stepOf(id));
  writeFileSync(join(dir, `${id}.wav`), wav(heard));
  const three = heard.subarray(0, Math.round(3 * RATE));
  all.push(...three, ...gap);
  console.log(
    id,
    s.kind,
    s.kind === "steps"
      ? `boings ${JSON.stringify(s.offsets)} lengthS ${s.lengthS}`
      : "",
  );
}
writeFileSync(join(dir, "all-rides.wav"), wav(all));
if (process.argv.includes("--variants")) {
  mkdirSync(join(dir, "variants"), { recursive: true });
  for (const [id, takes] of RIDE_TAKES)
    for (const take of takes)
      writeFileSync(
        join(dir, "variants", `${id}-${take}.wav`),
        wav(rideSynth(id, RATE, stepOf(id), take)!.samples),
      );
}
