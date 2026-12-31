/**
 * Reina's sounds (reina.ts), made here from nothing: no files, no samples and no voice. One for each of the God King's cues
 * (champion-voices.ts `ChampionCue`), as long as his and as loud (PEAK below), so each fits the moment it plays in.
 *
 * They're built from four things: a chime (`bell`: a struck bar of silver, its high tones dying first), a run of them (`run`), light in
 * the air (`shimmer`: many tiny chimes, thick or thin as its level goes) and a rush of air (`rush`). Everything is in one bright key
 * (C, with its sixth and ninth), so any two that play together agree; what hurts her bends out of it.
 */
import { GOD_KING_WARN } from "@chessroyale/core";
import type { ChampionCue, ChampionSounds } from "./champion-voices.ts";
import { echo, env, falling, highpass, steep } from "./god-king-made.ts";
import { bandpass, MOVE_PEAK, noise, render, rng, type Voice } from "./synth.ts";

// ---- Building blocks. Each takes the time `t`; the ones with a filter or noise in them are called once per sample, in order. ----

const TAU = 2 * Math.PI;
/** A note's pitch, in half steps from middle C. */
const note = (n: number) => 261.63 * 2 ** (n / 12);
/** The key's steps, low to high: C D E G A. */
const step = (n: number) => note([0, 2, 4, 7, 9][((n % 5) + 5) % 5]! + 12 * Math.floor(n / 5));
/** A chime struck at `at`, ringing for about `tau` seconds; `bend`: how far its pitch sinks as it rings, in half steps. */
const bell = (at: number, hz: number, tau: number, gain = 1, bend = 0): Voice => (t) => {
  const a = t - at;
  if (a < 0 || a > tau * 7) return 0;
  const phase = TAU * hz * (a - (bend * 0.058 * a * a) / (2 * tau));
  return gain * Math.min(1, a / 0.0015) * (Math.sin(phase) * Math.exp(-a / tau) + 0.42 * Math.sin(2.76 * phase) * Math.exp(-a / (tau * 0.42)) + 0.2 * Math.sin(5.4 * phase) * Math.exp(-a / (tau * 0.18)));
};
const mix = (...vs: readonly Voice[]): Voice => (t) => {
  let s = 0;
  for (const v of vs) s += v(t);
  return s;
};
/** Chimes one after another: each [when, the key's step], ringing for `tau`, the last ones the loudest. */
const run = (notes: readonly (readonly [number, number])[], tau: number, gain = 1): Voice => mix(...notes.map(([at, n], i) => bell(at, step(n), tau, gain * (0.6 + (0.4 * (i + 1)) / notes.length))));
/** Light in the air from `from` to `to`: tiny high chimes, about `every` seconds apart, climbing from the key's step `low` to `high`. */
function shimmer(from: number, to: number, every: number, low: number, high: number, seed: number): Voice {
  const r = rng(seed);
  const parts: Voice[] = [];
  for (let t = from; t < to; t += every * (0.6 + 0.8 * r())) {
    const k = (t - from) / (to - from);
    parts.push(bell(t, step(Math.round(low + (high - low) * k + (r() - 0.5) * 4)), 0.045 + 0.04 * r(), 0.35 + 0.4 * r()));
  }
  return mix(...parts);
}
/** Air moving from `at` for `len`, swelling to its loudest `peak` of the way in, its pitch going `from` to `to` Hz. */
function rush(rate: number, at: number, len: number, from: number, to: number, seed: number, peak = 0.4): Voice {
  const n = noise(seed);
  const k = (t: number) => Math.max(0, Math.min(1, (t - at) / len));
  const band = bandpass(rate, (t) => from * (to / from) ** k(t), 1.4, () => n(0));
  return (t) => {
    const v = band(t);
    const x = k(t);
    if (x <= 0 || x >= 1) return 0;
    const swell = x < peak ? x / peak : (1 - x) / (1 - peak);
    return v * swell * swell * (3 - 2 * swell);
  };
}
/** A soft thump at `at`: what a blow or a landing weighs. */
const thump = (at: number, hz: number, tau: number): Voice => (t) => {
  const a = t - at;
  return a < 0 ? 0 : Math.min(1, a / 0.002) * Math.exp(-a / tau) * Math.sin(TAU * hz * (a + 0.02 * (1 - Math.exp(-a / 0.02))));
};
/** A burst of bright air at `at`, its top falling. */
function burst(rate: number, at: number, len: number, seed: number): Voice {
  const n = noise(seed);
  const v = falling(rate, (t) => 400 + 8000 * Math.exp(-Math.max(0, t - at) / (len * 0.3)), () => n(0), 2);
  return (t) => {
    const x = v(t);
    const a = t - at;
    return a < 0 ? 0 : x * Math.min(1, a / 0.003) * Math.exp(-a / (len * 0.3));
  };
}
const at = (gain: number, v: Voice): Voice => (t) => gain * v(t);
/** The top of every sound: no harsher than the God King's. */
const finish = (rate: number, len: number, v: Voice) => render(rate, len, highpass(rate, 45, steep(rate, 14000, v, 2)));

// ---- The sounds ----

/** `drive`: how hard its sharpest peaks are rounded off, so a short ring is as loud as his with no higher a peak. */
type Made = { drive?: number; length: number; make: (rate: number, length: number) => Float32Array };
const MADE: Record<ChampionCue, Made> = {
  // No charges left: two soft chimes, the second lower.
  cant: { length: 0.26, make: (rate, len) => finish(rate, len, mix(bell(0, step(6), 0.05), bell(0.12, step(4), 0.05, 0.9))) },
  // The Last Stand's warning: three quick high rings, climbing.
  warn: { length: 0.43, make: (rate, len) => finish(rate, len, mix(run([[0, 8], [0.11, 10], [0.22, 13]], 0.09), at(0.5, thump(0, 120, 0.06)))) },
  // She's called: a sparkle that climbs three octaves, thicker as it goes, over rising air: a pawn about to promote.
  summon: {
    length: 1.668,
    make: (rate, len) => {
      const level = env([[0, -16], [0.6, -8], [1.3, 0], [1.6, 0], [len, -8]]);
      const climb = run(Array.from({ length: 16 }, (_, i) => [1.6 * (1 - (1 - i / 16) ** 1.5), i + 1] as const), 0.16, 0.8);
      return finish(rate, len, mix((t) => level(t) * climb(t), at(0.55, shimmer(0.5, 1.6, 0.05, 10, 20, 11)), at(0.9, rush(rate, 0.1, 1.55, 300, 5200, 12, 0.92))));
    },
  },
  // She's there: the chord a pawn becomes a queen on.
  appear: { drive: 1.6, length: 0.516, make: (rate, len) => finish(rate, len, mix(run([[0, 5], [0.04, 7], [0.08, 8], [0.12, 10], [0.17, 12]], 0.16), at(0.5, burst(rate, 0, 0.25, 21)), at(0.5, thump(0, 130, 0.06)), at(0.4, shimmer(0.17, 0.42, 0.035, 15, 19, 22)))) },
  // Her call, in place of a shout: two rings together, up a fifth.
  shout: { drive: 1.8, length: 0.32, make: (rate, len) => finish(rate, len, mix(bell(0, step(7), 0.07, 0.7), bell(0.07, step(10), 0.1), bell(0.07, step(12), 0.09, 0.6))) },
  // The bolt leaves the crown: a bright strike with the air torn after it.
  bolt: { drive: 3, length: 0.325, make: (rate, len) => finish(rate, len, mix(bell(0.002, step(13), 0.07), bell(0.002, step(10), 0.1, 0.8), at(1.6, burst(rate, 0, 0.22, 31)), at(0.6, thump(0, 110, 0.05)), at(0.9, rush(rate, 0.03, 0.28, 5200, 900, 32, 0.15)))) },
  // The boss is hurt: one clean ring over a thump.
  hit: { drive: 3.5, length: 0.114, make: (rate, len) => finish(rate, len, mix(bell(0, step(11), 0.045), at(0.7, thump(0, 140, 0.03)), at(1.1, burst(rate, 0, 0.07, 41)))) },
  // One strike's three sweeps: a file, a rank and a diagonal, each a rush of air and its own ring.
  slash: {
    drive: 2.5,
    length: 0.408,
    make: (rate, len) => finish(rate, len, mix(at(1.5, rush(rate, 0, 0.12, 5200, 1700, 51, 0.2)), bell(0.01, step(9), 0.06, 0.7), at(1.4, rush(rate, 0.05, 0.13, 1900, 5600, 52, 0.4)), bell(0.09, step(11), 0.06, 0.75), at(1.2, rush(rate, 0.13, 0.2, 6000, 1300, 53, 0.25)), bell(0.17, step(14), 0.08, 0.8))),
  },
  // Her banner: air rising into it, then the wand's crown rung.
  cutIn: { drive: 1.8, length: 0.47, make: (rate, len) => finish(rate, len, mix(at(1.5, rush(rate, 0, 0.22, 900, 6000, 61, 0.85)), bell(0.2, step(10), 0.12), bell(0.2, step(12), 0.11, 0.7), bell(0.2, step(14), 0.09, 0.5), at(0.6, burst(rate, 0.2, 0.12, 62)))) },
  // She's gone: her entrance's chord let go, falling away as sparks.
  leave: { length: 0.912, make: (rate, len) => finish(rate, len, mix(run([[0, 12], [0.09, 10], [0.18, 8], [0.29, 7], [0.42, 5]], 0.15), at(0.35, shimmer(0.1, 0.8, 0.07, 19, 12, 71)), at(0.6, rush(rate, 0, 0.7, 3600, 500, 72, 0.15)))) },
  // The Last Stand's leap: a run straight up as she springs, and the air thinning over her.
  lastLeap: { drive: 1.8, length: 0.75, make: (rate, len) => finish(rate, len, mix(run([[0.06, 3], [0.11, 5], [0.16, 7], [0.21, 9], [0.26, 11], [0.31, 13]], 0.1), at(1.2, rush(rate, 0.05, 0.4, 400, 4600, 81, 0.6)), at(0.5, rush(rate, 0.4, 0.34, 4200, 1500, 82, 0.2)), at(0.35, shimmer(0.36, 0.62, 0.05, 17, 13, 83)))) },
  // She lands on the square: a deep strike, and a low chord ringing out along eight lines.
  lastCrash: { drive: 5, length: 0.565, make: (rate, len) => finish(rate, len, mix(thump(0, 74, 0.15), at(2.2, burst(rate, 0, 0.3, 91)), bell(0.004, step(0), 0.2, 0.6), bell(0.004, step(3), 0.18, 0.5), bell(0.004, step(7), 0.15, 0.5))) },
  // The 25 blows, one every 80 ms, each ringing off her shield at its own pitch, the shield humming under them.
  lastSlashes: {
    drive: 2,
    length: 2.079,
    make: (rate, len) => {
      const r = rng(101);
      const blows = Array.from({ length: 25 }, (_, k) => ({ gain: k % 3 ? 0.6 + 0.2 * r() : 1, hz: step(8 + Math.floor(r() * 7)) }));
      const n = noise(102);
      const air = highpass(rate, 1800, () => n(0));
      const hum = (t: number) => 0.09 * (Math.sin(TAU * note(0) * t) + 0.6 * Math.sin(TAU * note(7) * t)) * (0.7 + 0.3 * Math.sin(TAU * 12.5 * t));
      const level = env([[0, 0], [1.93, 0], [len, -36]]);
      return finish(rate, len, (t) => {
        const hiss = air(t);
        let s = hum(t);
        // (Only the last four can still be heard, so only they're worked out.)
        for (let k = Math.max(0, Math.floor(t / 0.08) - 3); k < 25 && k * 0.08 + 0.004 <= t; k++) {
          const a = t - k * 0.08 - 0.004;
          const { gain, hz } = blows[k]!;
          s += gain * (bell(0, hz, 0.055)(a) + 0.55 * hiss * Math.exp(-a / 0.008) + 0.45 * thump(0, 125, 0.028)(a));
        }
        return level(t) * s;
      });
    },
  },
  // Hurt under the blows: a ring struck wrong, bent down and choked.
  lastGrunt1: { drive: 2.5, length: 0.241, make: (rate, len) => finish(rate, len, mix(bell(0.01, note(16), 0.06, 1, 9), bell(0.01, note(17), 0.05, 0.7, 9), at(0.4, thump(0.005, 160, 0.04)))) },
  // Hurt worse: two of them, sinking further.
  lastGrunt2: { drive: 2.5, length: 0.538, make: (rate, len) => finish(rate, len, mix(bell(0.01, note(15), 0.12, 1, 8), bell(0.01, note(16), 0.1, 0.7, 8), bell(0.16, note(9), 0.13, 0.7, 8), at(0.45, thump(0.005, 130, 0.07)))) },
  // She falls: her entrance's climb undone, slower and slower, and her crown ringing on the board as it rolls to rest.
  lastGroan: {
    drive: 2,
    length: 1.766,
    make: (rate, len) => {
      const down = mix(bell(0, note(21), 0.2, 1), bell(0.13, note(19), 0.2, 0.9), bell(0.28, note(15), 0.24, 0.85), bell(0.46, note(12), 0.28, 0.8, 2), bell(0.7, note(7), 0.3, 0.7, 4));
      const roll = mix(...([[0.86, 1], [1, 0.7], [1.1, 0.5], [1.17, 0.36], [1.22, 0.26], [1.26, 0.18]] as const).map(([t, g], i) => bell(t, note(31 + (i % 2)), 0.05, 0.4 * g)));
      return echo(rate, finish(rate, len, mix(down, roll)), [[0.14, 0.28], [0.29, 0.15]]);
    },
  },
};

/**
 * Each one's peak as a share of a move's (synth.ts MOVE_PEAK), set by measuring: its loudest 30 ms as the ear weighs it (A-weighting)
 * matches the God King's sound for the same cue, at the level the game plays his.
 */
const PEAK: Record<ChampionCue, number> = {
  cant: 0.161, warn: 0.216, summon: 0.364, appear: 0.287, shout: 0.385, bolt: 0.701, hit: 0.698, slash: 0.73, cutIn: 0.909, leave: 0.553,
  lastLeap: 0.567, lastCrash: 0.982, lastSlashes: 0.741, lastGrunt1: 0.578, lastGrunt2: 0.432, lastGroan: 0.553,
};

function leveled(cue: ChampionCue, rate: number): Float32Array {
  const { length, make, drive } = MADE[cue];
  let raw = make(rate, length);
  const topOf = () => raw.reduce((top, v) => Math.max(top, Math.abs(v)), 0);
  if (drive) {
    const k = drive / (topOf() || 1);
    const round = raw.map((v) => Math.tanh(k * v));
    raw = render(rate, round.length / rate, steep(rate, 14000, (t) => round[Math.min(round.length - 1, Math.round(t * rate))]!, 2));
  }
  const top = topOf();
  const gain = top > 0 ? (PEAK[cue] * MOVE_PEAK * (cue === "warn" ? GOD_KING_WARN.level : 1)) / top : 0;
  return raw.map((v) => v * gain);
}

export const REINA_SOUNDS = Object.fromEntries((Object.keys(MADE) as ChampionCue[]).map((cue) => [cue, (rate: number) => leveled(cue, rate)])) as ChampionSounds;
