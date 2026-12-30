import { describe, expect, it } from "vitest";
import { makeBossSound } from "../src/characters/boss-sounds.ts";
import { animLength, cueAt } from "../src/characters/sprite.ts";
import { MOVE_MEAN_DB, MOVE_PEAK } from "../src/characters/synth.ts";
import { SIDEKICK_WALRUS } from "../src/characters/walrus.ts";
import { WALRUS_SOUNDS, walrusSound } from "../src/characters/walrus-sounds.ts";

// The blacksmith walrus at work (Dec 30): his hammer's sounds and his three strikes on your item (scoresheets/Forge.tsx plays them).

const RATE = 44100;
/** A sound's peak and its loudest 30 ms (dBFS). */
const level = (s: Float32Array) => {
  let peak = 0;
  let loud = 0;
  const win = Math.round(RATE * 0.03);
  for (let i = 0; i < s.length; i += win) loud = Math.max(loud, s.slice(i, i + win).reduce((a, v) => a + v * v, 0) / win);
  for (const v of s) peak = Math.max(peak, Math.abs(v));
  return { peak, db: 10 * Math.log10(loud) };
};

describe("the blacksmith walrus's hammer (Dec 30)", () => {
  it("each sound is finite, audible, quieter than a piece's move, and made by the sound worker's table; the tap he works with all the time is the softest", () => {
    for (const name of WALRUS_SOUNDS) {
      const s = walrusSound(name, RATE);
      expect(s.every((v) => Number.isFinite(v)), name).toBe(true);
      const m = level(s);
      expect(m.peak, `${name} audible`).toBeGreaterThan(0.03);
      expect(m.peak, `${name} under a move's peak`).toBeLessThan(MOVE_PEAK);
      expect(m.db, `${name} under a move's loudness`).toBeLessThan(MOVE_MEAN_DB);
      expect(makeBossSound(["walrus", name], RATE)).toEqual(s);
    }
    expect(level(walrusSound("tap", RATE)).db).toBeLessThan(level(walrusSound("strike", RATE)).db - 6);
  });

  it("he strikes your item three times, the last a cue of its own, and is done in about 3 seconds", () => {
    const etch = SIDEKICK_WALRUS.anims.etch!;
    expect(etch.frames.flatMap((f) => f.cue ?? [])).toEqual(["clang", "clang", "last"]);
    expect(cueAt(etch, "last")!).toBeGreaterThan(cueAt(etch, "clang")! + 1000);
    expect(animLength(etch)).toBeLessThanOrEqual(3100);
  });
});
