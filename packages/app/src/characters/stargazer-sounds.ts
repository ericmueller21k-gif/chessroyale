/**
 * The Stargazer's sounds (stargazer.ts), made here from nothing: no files, no samples and no voice. One for each of the God King's cues
 * (champion-voices.ts `ChampionCue`), as long as his and as loud (PEAK below), so each fits the moment it plays in.
 *
 * They're built from three things: a soft glass note (`glass`: two tones a hair apart, so it wavers as it rings), light rising or falling
 * (`shimmer`: a quick climb of tiny ones, always in step) and her planet's hum (`hum`: low, slow and wide, with a turn in it). Every note is
 * from one open scale on D, with the raised fourth that makes it float; what hurts her slides off it.
 */
import { GOD_KING_WARN } from "@chessroyale/core";
import type { ChampionCue, ChampionSounds } from "./champion-voices.ts";
import { echo, env, falling, highpass, steep } from "./god-king-made.ts";
import { MOVE_PEAK, noise, render, rng, type Voice } from "./synth.ts";

// ---- Building blocks. Each takes the time `t`; the ones with a filter or noise in them are called once per sample, in order. ----

const TAU = 2 * Math.PI;
/** The scale's steps, low to high, from the D above middle C: D E G# A C#. */
const step = (n: number) => 293.66 * 2 ** (([0, 2, 6, 7, 11][((n % 5) + 5) % 5]! + 12 * Math.floor(n / 5)) / 12);
const mix = (...vs: readonly Voice[]): Voice => (t) => {
  let s = 0;
  for (const v of vs) s += v(t);
  return s;
};
const at = (gain: number, v: Voice): Voice => (t) => gain * v(t);
/** A glass note at `on`, ringing for about `ring` seconds; `slide`: half steps it sinks by as it rings; `soft`: how slowly it starts (s). */
const glass = (on: number, hz: number, ring: number, gain = 1, slide = 0, soft = 0.004): Voice => (t) => {
  const a = t - on;
  if (a < 0 || a > ring * 7) return 0;
  const turns = TAU * hz * (a - (slide * 0.029 * a * a) / ring);
  return gain * Math.min(1, a / soft) * (0.55 * (Math.sin(turns) + Math.sin(1.006 * turns)) * Math.exp(-a / ring) + 0.25 * Math.sin(2.003 * turns) * Math.exp(-a / (ring * 0.6)) + 0.14 * Math.sin(4.07 * turns) * Math.exp(-a / (ring * 0.2)));
};
/** Glass notes one after another: each [when, the scale's step]. */
const run = (notes: readonly (readonly [number, number])[], ring: number, gain = 1): Voice => mix(...notes.map(([on, n]) => glass(on, step(n), ring, gain)));
/** Light from `from` to `to`: `count` tiny notes in even time, going from the scale's step `low` to `high`. */
const shimmer = (from: number, to: number, count: number, low: number, high: number, gain = 0.6): Voice =>
  mix(...Array.from({ length: count }, (_, i) => glass(from + ((to - from) * i) / count, step(Math.round(low + ((high - low) * i) / (count - 1)) + (i % 3 === 1 ? 2 : 0)), 0.045, gain * (0.7 + 0.3 * (i % 2)), 0, 0.002)));
/** Her planet from `on` for `len`, swelling to its loudest `peak` of the way in, its pitch going `from` to `to` Hz, turning `spin` times a second. */
function hum(rate: number, on: number, len: number, from: number, to: number, spin = 7, peak = 0.3): Voice {
  let phase = 0;
  return (t) => {
    const k = (t - on) / len;
    if (k <= 0 || k >= 1) return 0;
    phase += (from * (to / from) ** k) / rate;
    const swell = k < peak ? k / peak : (1 - k) / (1 - peak);
    const p = TAU * phase;
    const turn = 0.75 + 0.25 * Math.sin(TAU * spin * (t - on));
    return swell * swell * (3 - 2 * swell) * turn * (Math.sin(p) + 0.6 * Math.sin(2 * p) + 0.35 * turn * Math.sin(3 * p) + 0.2 * Math.sin(5.01 * p));
  };
}
/** A soft push of low air at `on`: what a landing weighs. */
const thud = (on: number, hz: number, ring: number): Voice => (t) => {
  const a = t - on;
  return a < 0 ? 0 : Math.min(1, a / 0.002) * Math.exp(-a / ring) * Math.sin(TAU * hz * (a + 0.025 * (1 - Math.exp(-a / 0.025))));
};
/** Stardust thrown at `on`: a breath of bright air, its top falling. */
function dust(rate: number, on: number, ring: number, seed: number): Voice {
  const n = noise(seed);
  const v = falling(rate, (t) => 500 + 6500 * Math.exp(-Math.max(0, t - on) / ring), () => n(0), 2);
  return (t) => {
    const x = v(t);
    const a = t - on;
    return a < 0 ? 0 : x * Math.min(1, a / 0.004) * Math.exp(-a / ring);
  };
}
/** The top of every sound: no harsher than the God King's. */
const finish = (rate: number, len: number, v: Voice) => render(rate, len, highpass(rate, 45, steep(rate, 14000, v, 2)));

// ---- The sounds ----

/** `drive`: how hard its sharpest peaks are rounded off, so a short note is as loud as the King's sound with no higher a peak. */
type Made = { drive?: number; length: number; make: (rate: number, length: number) => Float32Array };
const MADE: Record<ChampionCue, Made> = {
  // No charges left: two small notes, the second lower and dimmer.
  cant: { length: 0.26, make: (rate, len) => finish(rate, len, mix(glass(0, step(5), 0.05), glass(0.12, step(3), 0.05, 0.85, 2))) },
  // The Last Stand's warning: one high note, struck four times.
  warn: { length: 0.43, make: (rate, len) => finish(rate, len, mix(...[0, 0.11, 0.22, 0.33].map((b, i) => glass(b, step(i % 2 ? 12 : 10), 0.06, 0.7 + 0.1 * i)))) },
  // She's called: her planet spins up from far away, and the stars come out over it one after another.
  summon: {
    length: 1.668,
    make: (rate, len) => {
      const level = env([[0, -12], [1.2, -2], [1.6, 0], [len, -6]]);
      const stars = mix(run([[0.1, 2], [0.42, 5], [0.7, 7], [0.94, 9]], 0.3, 0.7), shimmer(1.05, 1.62, 12, 8, 18));
      return finish(rate, len, mix((t) => level(t) * stars(t), at(0.55, hum(rate, 0, 1.66, 74, 147, 5, 0.85))));
    },
  },
  // She's there: her chord all at once, wide and low to high.
  appear: { drive: 1.6, length: 0.516, make: (rate, len) => finish(rate, len, mix(glass(0, step(0), 0.2, 0.6), glass(0.02, step(3), 0.2, 0.6), glass(0.05, step(7), 0.18, 0.7), glass(0.09, step(9), 0.16, 0.7), at(0.7, hum(rate, 0, 0.5, 147, 110, 9, 0.12)), at(0.5, dust(rate, 0, 0.07, 21)))) },
  // Her call, in place of a shout: one note that opens into three.
  shout: { drive: 1.8, length: 0.32, make: (rate, len) => finish(rate, len, mix(glass(0, step(5), 0.1), glass(0.06, step(8), 0.1, 0.8), glass(0.12, step(12), 0.08, 0.8))) },
  // Play move: the star leaves her planet, falls down the sky and bursts on the square (stargazer-fx.tsx).
  bolt: { drive: 2.6, length: 0.325, make: (rate, len) => finish(rate, len, mix(at(0.8, shimmer(0, 0.18, 9, 17, 8)), at(0.5, hum(rate, 0, 0.2, 220, 110, 0, 0.2)), glass(0.19, step(10), 0.07), glass(0.19, step(13), 0.05, 0.7), at(1.1, dust(rate, 0.19, 0.045, 31)), at(0.7, thud(0.19, 120, 0.045)))) },
  // The boss is hit: a short bright note over a push.
  hit: { drive: 3.5, length: 0.114, make: (rate, len) => finish(rate, len, mix(glass(0, step(9), 0.045, 1, 0, 0.001), at(0.9, thud(0, 135, 0.035)), at(0.9, dust(rate, 0, 0.02, 41)))) },
  // One sign of her strike: its stars come out in a quick climb, its lines join them, and the planet's light lands on it.
  slash: { drive: 2.6, length: 0.408, make: (rate, len) => finish(rate, len, mix(at(0.8, shimmer(0, 0.06, 5, 8, 14)), glass(0.06, step(5), 0.13, 0.8, 0, 0.001), glass(0.06, step(9), 0.11, 0.7, 0, 0.001), at(0.9, thud(0.06, 98, 0.07)), at(1, dust(rate, 0.06, 0.06, 51)), at(0.8, hum(rate, 0.05, 0.34, 196, 82, 14, 0.1)))) },
  // Her banner: a rise into one wide chord.
  cutIn: { drive: 3.4, length: 0.47, make: (rate, len) => finish(rate, len, mix(shimmer(0, 0.2, 8, 3, 12), glass(0.2, step(5), 0.14, 0.8), glass(0.2, step(8), 0.13, 0.7), glass(0.2, step(12), 0.1, 0.6), at(0.8, hum(rate, 0.16, 0.3, 98, 147, 9, 0.2)))) },
  // She's gone: the stars go in, and the planet rolls off after them.
  leave: { length: 0.912, make: (rate, len) => finish(rate, len, mix(run([[0, 12], [0.12, 9], [0.26, 7], [0.42, 5]], 0.16, 0.8), at(0.4, shimmer(0.05, 0.5, 9, 17, 9)), at(0.6, hum(rate, 0.1, 0.8, 147, 65, 6, 0.2)))) },
  // The Last Stand's leap: the planet pulls her up, and light runs up after it.
  lastLeap: { drive: 2.6, length: 0.75, make: (rate, len) => finish(rate, len, mix(at(0.95, hum(rate, 0.02, 0.66, 82, 247, 11, 0.6)), at(0.9, shimmer(0.08, 0.6, 14, 4, 17)), at(0.7, dust(rate, 0.04, 0.09, 61)))) },
  // She lands and the shell of sky closes over them: a deep push and a low chord that hangs.
  lastCrash: { drive: 9, length: 0.565, make: (rate, len) => finish(rate, len, mix(thud(0, 70, 0.16), at(1.9, dust(rate, 0, 0.09, 71)), glass(0.004, step(-5), 0.22, 0.6), glass(0.004, step(0), 0.2, 0.5), glass(0.03, step(8), 0.16, 0.5), at(0.6, hum(rate, 0.02, 0.5, 98, 98, 12, 0.15)))) },
  // The 25 blows, one every 80 ms, each lighting a star on the shell, the planet humming under them.
  lastSlashes: {
    drive: 2.2,
    length: 2.079,
    make: (rate, len) => {
      const r = rng(81);
      const blows = Array.from({ length: 25 }, (_, k) => ({ gain: k % 3 ? 0.6 + 0.2 * r() : 1, ring: glass(0, step(5 + Math.floor(r() * 8)), 0.05, 1, 0, 0.001) }));
      const push = thud(0, 118, 0.03);
      const n = noise(82);
      const air = highpass(rate, 1500, () => n(0));
      const planet = hum(rate, 0, 2.3, 92, 104, 12.5, 0.15);
      const level = env([[0, 0], [1.93, 0], [len, -36]]);
      return finish(rate, len, (t) => {
        const hiss = air(t);
        let s = 0.28 * planet(t);
        // (Only the last four can still be heard, so only they're worked out.)
        for (let k = Math.max(0, Math.floor(t / 0.08) - 3); k < 25 && k * 0.08 + 0.004 <= t; k++) {
          const a = t - k * 0.08 - 0.004;
          const { gain, ring } = blows[k]!;
          s += gain * (ring(a) + 0.4 * hiss * Math.exp(-a / 0.01) + 0.6 * push(a));
        }
        return level(t) * s;
      });
    },
  },
  // Hurt under the blows: a note knocked off its pitch.
  lastGrunt1: { drive: 2.5, length: 0.241, make: (rate, len) => finish(rate, len, mix(glass(0.005, step(6), 0.07, 1, 7, 0.002), glass(0.005, step(6) * 1.06, 0.06, 0.7, 7, 0.002), at(0.6, thud(0.005, 150, 0.04)))) },
  // Hurt worse: two of them sliding down, and the planet wavering.
  lastGrunt2: { drive: 2.5, length: 0.538, make: (rate, len) => finish(rate, len, mix(glass(0.005, step(5), 0.13, 1, 8, 0.002), glass(0.005, step(5) * 1.06, 0.11, 0.7, 8, 0.002), glass(0.17, step(2), 0.13, 0.7, 8), at(0.7, hum(rate, 0.02, 0.5, 165, 78, 16, 0.12)))) },
  // She falls: the stars go out one by one, the planet runs down and rolls to a stop beside her, and one small light is left.
  lastGroan: {
    drive: 2,
    length: 1.766,
    make: (rate, len) => {
      const stars = mix(...([[0, 10, 1], [0.15, 8, 0.9], [0.32, 5, 0.85], [0.52, 3, 0.8], [0.76, 0, 0.7]] as const).map(([b, n, g]) => glass(b, step(n), 0.22, g, 1.5)));
      const taps = mix(...([[0.84, 1], [0.99, 0.65], [1.1, 0.4], [1.18, 0.25]] as const).map(([b, g]) => at(g, thud(b, 105, 0.05))));
      return echo(rate, finish(rate, len, mix(stars, at(0.8, hum(rate, 0, 1.2, 147, 49, 8, 0.1)), taps, glass(1.32, step(12), 0.12, 0.35))), [[0.15, 0.26], [0.31, 0.14]]);
    },
  },
};

/**
 * Each one's peak as a share of a move's (synth.ts MOVE_PEAK), set by measuring: its loudest 30 ms as the ear weighs it (A-weighting)
 * matches the God King's sound for the same cue, at the level the game plays his.
 */
const PEAK: Record<ChampionCue, number> = {
  cant: 0.131, warn: 0.223, summon: 0.555, appear: 0.340, shout: 0.375, bolt: 0.723, hit: 0.737, slash: 0.835, cutIn: 0.753, leave: 0.633,
  lastLeap: 0.811, lastCrash: 0.995, lastSlashes: 0.691, lastGrunt1: 0.538, lastGrunt2: 0.410, lastGroan: 0.598,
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

export const STARGAZER_SOUNDS = Object.fromEntries((Object.keys(MADE) as ChampionCue[]).map((cue) => [cue, (rate: number) => leveled(cue, rate)])) as ChampionSounds;
