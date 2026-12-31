/**
 * The T-Rex's sounds (t-rex.ts), made here from nothing: no files, no samples. One for each of the God King's cues (champion-voices.ts
 * `ChampionCue`), as long as his and as loud (PEAK below), so each fits the moment it plays in.
 *
 * They're his own: his roar, with a chest behind it and a break in it, so it's big and not frightening (`roar`), his feet on the ground
 * (`step`), his airplane's little propeller (`buzz`), his claws through the air (`swish`), his teeth (`clack`), and the toy bumping down (`toy`).
 */
import { GOD_KING_WARN } from "@chessroyale/core";
import type { ChampionCue, ChampionSounds } from "./champion-voices.ts";
import { env, falling, glide, highpass, steep } from "./god-king-made.ts";
import { bandpass, MOVE_PEAK, noise, render, rng, type Voice } from "./synth.ts";

// ---- Building blocks. Each takes the time `t` and is called once per sample, in order. ----

const TAU = 2 * Math.PI;
const mix = (...vs: readonly Voice[]): Voice => (t) => {
  let s = 0;
  for (const v of vs) s += v(t);
  return s;
};
const at = (gain: number, v: Voice): Voice => (t) => gain * v(t);
type Points = Parameters<typeof glide>[0];
/** Something struck at `on`: its tones, each [Hz, how loud, how long it rings in seconds]. */
function struck(on: number, tones: readonly (readonly [hz: number, gain: number, ring: number])[], attack = 0.0008): Voice {
  return (t) => {
    const a = t - on;
    if (a < 0 || a > 0.5) return 0;
    let s = 0;
    for (const [hz, gain, ring] of tones) s += gain * Math.sin(TAU * hz * a) * Math.exp(-a / ring);
    return s * Math.min(1, a / attack);
  };
}
/** One foot coming down at `on`: a low thump that drops, a knock a phone's speaker can play, and dirt after. `size`: 1, or bigger. */
function step(rate: number, on: number, seed: number, size = 1): Voice {
  const n = noise(seed);
  const dirt = falling(rate, (t) => 260 + 2100 * Math.exp(-Math.max(0, t - on) / (0.03 * size)), () => n(0), 2);
  const knock = struck(on, [[233 / size ** 0.5, 0.9, 0.05 * size], [391 / size ** 0.5, 0.6, 0.03], [702, 0.3, 0.014]], 0.002);
  return (t) => {
    const g = dirt(t);
    const a = t - on;
    if (a < 0) return 0;
    // (Its pitch falls from 130 Hz to 62: the phase is that glide summed up.)
    const thump = Math.sin(TAU * (62 * a + 68 * 0.035 * (1 - Math.exp(-a / 0.035)))) * Math.exp(-a / (0.085 * size));
    return Math.min(1, a / 0.002) * (1.1 * thump + 1.5 * g * Math.exp(-a / (0.055 * size))) + knock(t);
  };
}
/** The propeller from `on` for `len`: a small rubber-band motor, its turns a second by `turns`, soft at both ends. */
function buzz(rate: number, on: number, len: number, turns: Points, seed: number): Voice {
  const hz = glide(turns);
  const n = noise(seed);
  let [phase, raw] = [0, 0];
  const body = bandpass(rate, (t) => 5.5 * hz(t), 1.6, () => raw);
  return (t) => {
    const k = (t - on) / len;
    phase = (phase + hz(t) / rate) % 1;
    // Each blade slaps the air once a turn.
    raw = Math.exp(-phase * 7) - 0.14 + 0.6 * Math.exp(-(((phase - 0.5) / 0.06) ** 2)) + 0.12 * n(0);
    const v = body(t);
    return k <= 0 || k >= 1 ? 0 : (0.5 * raw + 1.5 * v) * Math.min(1, k / 0.12) * Math.min(1, (1 - k) / 0.2);
  };
}
/** Claws through the air from `on` for `len`: thin and quick, from one pitch to another. */
function swish(rate: number, on: number, len: number, from: number, to: number, seed: number): Voice {
  const n = noise(seed);
  const k = (t: number) => Math.max(0, Math.min(1, (t - on) / len));
  const band = bandpass(rate, (t) => from * (to / from) ** k(t), 2.6, () => n(0));
  return (t) => {
    const v = band(t);
    const x = k(t);
    return x <= 0 || x >= 1 ? 0 : 1.6 * v * Math.sin(Math.PI * x ** 0.6) ** 1.5;
  };
}
/** His teeth shutting: two dry clicks, a hair apart. */
const clack = (on: number, hz = 1500): Voice => mix(struck(on, [[hz, 0.8, 0.008], [hz * 1.62, 0.5, 0.005], [hz * 0.41, 0.5, 0.014]]), at(0.6, struck(on + 0.011, [[hz * 1.18, 0.8, 0.007], [hz * 0.5, 0.4, 0.012]])));
/** His airplane bumping down: light and hollow, painted tin over wood. */
const toy = (on: number, hz = 540): Voice => struck(on, [[hz, 0.9, 0.03], [hz * 1.52, 0.6, 0.02], [hz * 2.9, 0.35, 0.03], [hz * 4.3, 0.2, 0.018]]);
/**
 * His voice at `f0(t)`: a big chest under a slightly silly throat. `rough` (0 to 1) is how much of a roar it is: every other pulse weaker
 * and the breath let in. His mouth opens by `open(t)`, 0 (a hum) to 1.
 */
function roar(rate: number, f0: (t: number) => number, level: (t: number) => number, open: (t: number) => number, rough: number, seed: number): Voice {
  const [n, r] = [noise(seed), rng(seed + 1)];
  let [phase, turn, src, jitter] = [0, 0, 0, 0];
  const throat: Voice = (t) => {
    phase += (f0(t) * (1 + jitter)) / rate;
    if (phase >= 1) {
      phase -= 1;
      turn ^= 1;
      jitter = 0.07 * rough * (r() - 0.5);
    }
    const pulse = Math.exp(-(((phase - 0.3) / 0.12) ** 2)) - 0.21 - 0.4 * Math.exp(-(((phase - 0.66) / 0.14) ** 2));
    return (src = 2.1 * pulse * (turn ? 1 - 0.55 * rough : 1) + (0.05 + 0.5 * rough * Math.exp(-phase * 3)) * n(0));
  };
  const mouth = [bandpass(rate, (t) => 330 + 370 * open(t), 3.2, throat), bandpass(rate, (t) => 880 + 440 * open(t), 5, () => src), bandpass(rate, () => 2300, 6, () => src)];
  return (t) => level(t) * Math.tanh(1.1 * (mouth[0]!(t) + 0.8 * mouth[1]!(t) + 0.35 * mouth[2]!(t) + 0.25 * src));
}
const finish = (rate: number, len: number, v: Voice) => render(rate, len, highpass(rate, 35, steep(rate, 14000, v, 2)));
/** Something he says or roars: its pitch, its loudness and his mouth by breakpoints. */
const says = (rate: number, seed: number, hz: Points, db: Points, open: Points, rough = 0.2) => roar(rate, glide(hz), env(db), glide(open), rough, seed);

// ---- The sounds ----

/** `drive`: how hard its sharpest peaks are rounded off, so a short knock is as loud as the King's sound with no higher a peak. */
type Made = { drive?: number; length: number; make: (rate: number, length: number) => Float32Array };
const MADE: Record<ChampionCue, Made> = {
  // No charges left: he strains for his airplane on the ground, and can't reach it.
  cant: { drive: 1.5, length: 0.26, make: (rate, len) => finish(rate, len, mix(says(rate, 11, [[0, 210], [0.06, 260], [0.14, 235], [0.26, 150]], [[0, -24], [0.02, -4], [0.07, 0], [0.12, -9], [0.16, -4], [0.26, -40]], [[0, 0.1], [0.08, 0.35], [0.26, 0]], 0.1), at(0.35, toy(0.012, 700)))) },
  // The Last Stand's warning: four quick clacks of his teeth, a stamp under each.
  warn: { drive: 2, length: 0.43, make: (rate, len) => finish(rate, len, mix(...[0, 0.117, 0.236, 0.354].flatMap((b, i) => [clack(b, 1300 + 90 * i), at(0.45, step(rate, b, 21 + i, 0.6))]))) },
  // He's called: his steps, nearer and nearer, his propeller buzzing up over them.
  summon: {
    drive: 1.8,
    length: 1.668,
    make: (rate, len) => finish(rate, len, mix(...[0.02, 0.34, 0.65, 0.94, 1.21].map((b, i) => at(0.4 + 0.15 * i, step(rate, b, 31 + 3 * i, 1.2))), at(0.32, buzz(rate, 0.55, 1.1, [[0.55, 60], [1.2, 150], [1.5, 175], [1.66, 120]], 47)))),
  },
  // He's there: both feet down, and one good roar.
  appear: { drive: 1.6, length: 0.516, make: (rate, len) => finish(rate, len, mix(step(rate, 0.003, 61, 1.3), at(1.1, says(rate, 64, [[0.08, 150], [0.17, 245], [0.3, 220], [0.5, 120]], [[0.07, -34], [0.12, -4], [0.19, 0], [0.34, -3], [0.44, -14], [0.51, -40]], [[0.08, 0.2], [0.18, 1], [0.35, 0.8], [0.5, 0.2]], 0.7)))) },
  // His battle cry: a roar that breaks up high at the end, as he's so excited.
  shout: { length: 0.32, make: (rate, len) => finish(rate, len, says(rate, 71, [[0, 170], [0.06, 275], [0.15, 265], [0.19, 390], [0.32, 250]], [[0, -24], [0.02, -3], [0.07, 0], [0.2, -1], [0.27, -9], [0.32, -38]], [[0, 0.3], [0.07, 1], [0.32, 0.4]], 0.6)) },
  // Play move: the airplane away, its propeller up to speed, and the bump as it lands on the square (t-rex-fx.tsx).
  bolt: { drive: 4, length: 0.325, make: (rate, len) => finish(rate, len, mix(at(0.5, swish(rate, 0, 0.05, 700, 1600, 81)), at(0.95, buzz(rate, 0, 0.225, [[0, 130], [0.1, 230], [0.21, 185]], 82)), at(1.5, toy(0.21, 430)), at(0.7, step(rate, 0.21, 84, 0.6)), at(0.7, toy(0.285, 560)))) },
  // The boss is hit: a big foot.
  hit: { drive: 6, length: 0.114, make: (rate, len) => finish(rate, len, mix(step(rate, 0, 91, 0.7), at(0.7, clack(0.001, 900)))) },
  // One swipe of his strike: two claws through the air, and his foot after them.
  slash: { drive: 4.5, length: 0.408, make: (rate, len) => finish(rate, len, mix(at(1.3, swish(rate, 0, 0.075, 1500, 4200, 101)), at(1.1, swish(rate, 0.035, 0.08, 1300, 3500, 102)), at(1.2, step(rate, 0.06, 103, 1.4)), ...[0.15, 0.2, 0.27].map((b, i) => at(0.24 - 0.06 * i, step(rate, b, 105 + 2 * i, 0.5))))) },
  // His banner: one stamp, and a short proud growl.
  cutIn: { drive: 5, length: 0.47, make: (rate, len) => finish(rate, len, mix(step(rate, 0, 111, 1.1), at(1.2, says(rate, 113, [[0.1, 130], [0.2, 185], [0.3, 200], [0.46, 125]], [[0.09, -34], [0.15, -4], [0.24, 0], [0.34, -4], [0.46, -38]], [[0.1, 0.2], [0.24, 0.9], [0.46, 0.2]], 0.75)))) },
  // He's gone: his steps away, each softer, the propeller running down.
  leave: { drive: 3, length: 0.912, make: (rate, len) => finish(rate, len, mix(...[0, 0.23, 0.46, 0.69].map((b, i) => at(0.66 ** i, step(rate, b, 121 + 2 * i, 1.1))), at(0.22, buzz(rate, 0.05, 0.8, [[0.05, 165], [0.85, 60]], 129)))) },
  // The Last Stand's leap: off the ground with a rising roar, his airplane at full speed.
  lastLeap: { drive: 2, length: 0.75, make: (rate, len) => finish(rate, len, mix(at(0.8, step(rate, 0.01, 151)), at(0.95, says(rate, 153, [[0.05, 150], [0.3, 230], [0.5, 330], [0.74, 300]], [[0.04, -30], [0.12, -5], [0.4, 0], [0.58, -4], [0.75, -38]], [[0.05, 0.2], [0.35, 0.9], [0.74, 0.8]], 0.5)), at(0.3, buzz(rate, 0.08, 0.66, [[0.08, 110], [0.5, 240], [0.74, 210]], 157)))) },
  // He lands: one foot, then the other, and the ground goes on shaking.
  lastCrash: { drive: 8, length: 0.565, make: (rate, len) => finish(rate, len, mix(step(rate, 0, 161, 1.6), at(1.1, step(rate, 0.12, 163, 1.4)), ...[0, 0.12].map((b) => at(1.6, struck(b, [[472, 0.8, 0.045], [813, 0.7, 0.032], [1290, 0.5, 0.018]], 0.002))), ...[0.27, 0.35, 0.44].map((b, i) => at(0.4 - 0.1 * i, step(rate, b, 165 + i, 0.6))))) },
  // The 25 blows, one every 80 ms, on his thick hide: each a slap with some weight, no two the same.
  lastSlashes: {
    drive: 9,
    length: 2.079,
    make: (rate, len) => {
      const r = rng(171);
      const n = noise(173);
      const blows = Array.from({ length: 25 }, (_, k) => ({ gain: k % 3 ? 0.62 + 0.22 * r() : 1, low: 130 + 60 * r(), mid: 330 + 260 * r(), tail: 0.016 + 0.01 * r() }));
      const age = (t: number) => (t < 0.004 ? 9 : (t - 0.004) % 0.08);
      const slap = falling(rate, (t) => 350 + 3300 * Math.exp(-age(t) / 0.011), () => n(0), 2);
      const level = env([[0, 0], [1.93, 0], [len, -36]]);
      return finish(rate, len, (t) => {
        const g = slap(t);
        const k = Math.min(24, Math.floor((t - 0.004) / 0.08));
        if (k < 0) return 0;
        const { gain, low, mid, tail } = blows[k]!;
        const a = t - 0.004 - k * 0.08;
        const tone = (hz: number, ring: number) => Math.min(1, a / 0.0012) * Math.sin(TAU * hz * a) * Math.exp(-a / ring);
        return level(t) * gain * (0.8 * tone(low, 0.03) + 1.1 * tone(2 * mid, 0.017) + 2.6 * g * Math.min(1, a / 0.001) * Math.exp(-a / tail));
      });
    },
  },
  // Hurt under the blows: a short "oof!".
  lastGrunt1: { length: 0.241, make: (rate, len) => finish(rate, len, falling(rate, () => 1700, says(rate, 181, [[0, 230], [0.05, 215], [0.24, 120]], [[0, -24], [0.015, -3], [0.05, 0], [0.12, -6], [0.18, -16], [0.241, -40]], [[0, 0.8], [0.24, 0.1]], 0.35), 2)) },
  // Hurt worse: a grumbling "ow-ow".
  lastGrunt2: { length: 0.538, make: (rate, len) => finish(rate, len, falling(rate, () => 1800, says(rate, 191, [[0, 215], [0.08, 250], [0.17, 180], [0.23, 235], [0.54, 105]], [[0, -24], [0.03, -3], [0.09, 0], [0.17, -14], [0.22, -2], [0.3, -4], [0.42, -14], [0.538, -42]], [[0, 0.5], [0.1, 1], [0.17, 0.1], [0.25, 0.9], [0.54, 0]], 0.35), 2)) },
  // He falls: a long roar that sinks into a sigh, a very big thud, and his airplane down on his nose.
  lastGroan: {
    drive: 2.5,
    length: 1.766,
    make: (rate, len) => finish(rate, len, mix(
      says(rate, 201, [[0, 170], [0.18, 255], [0.42, 215], [0.8, 95]], [[0, -22], [0.08, -4], [0.22, 0], [0.5, -4], [0.7, -10], [0.82, -36]], [[0, 0.2], [0.22, 1], [0.8, 0.15]], 0.5),
      at(1.3, step(rate, 0.8, 205, 1.9)), at(0.35, step(rate, 0.96, 207, 0.8)),
      at(0.2, buzz(rate, 0.86, 0.56, [[0.86, 190], [1.4, 75]], 209)), ...[1.4, 1.52, 1.6].map((b, i) => at(0.6 - 0.17 * i, toy(b, 480 + 40 * i))),
    )),
  },
};

/**
 * Each one's peak as a share of a move's (synth.ts MOVE_PEAK), set by measuring: its loudest 30 ms as the ear weighs it (A-weighting)
 * matches the God King's sound for the same cue, at the level the game plays his.
 */
const PEAK: Record<ChampionCue, number> = {
  cant: 0.095, warn: 0.324, summon: 0.695, appear: 0.447, shout: 0.443, bolt: 0.844, hit: 0.962, slash: 0.619, cutIn: 0.741, leave: 0.907,
  lastLeap: 0.481, lastCrash: 0.884, lastSlashes: 0.755, lastGrunt1: 0.678, lastGrunt2: 0.649, lastGroan: 0.906,
};

function leveled(cue: ChampionCue, rate: number): Float32Array {
  const { length, make, drive } = MADE[cue];
  let raw = make(rate, length);
  const topOf = () => raw.reduce((top, v) => Math.max(top, Math.abs(v)), 0);
  if (drive) {
    const k = drive / (topOf() || 1);
    const rounded = raw.map((v) => Math.tanh(k * v));
    raw = render(rate, rounded.length / rate, steep(rate, 14000, (t) => rounded[Math.min(rounded.length - 1, Math.round(t * rate))]!, 2));
  }
  const top = topOf();
  const gain = top > 0 ? (PEAK[cue] * MOVE_PEAK * (cue === "warn" ? GOD_KING_WARN.level : 1)) / top : 0;
  return raw.map((v) => v * gain);
}

export const T_REX_SOUNDS = Object.fromEntries((Object.keys(MADE) as ChampionCue[]).map((cue) => [cue, (rate: number) => leveled(cue, rate)])) as ChampionSounds;
