/**
 * The Octopus's sounds (octopus.ts), made here from nothing: no files, no samples. One for each of the God King's cues (champion-voices.ts
 * `ChampionCue`), as long as his and as loud (PEAK below), so each fits the moment it plays in.
 *
 * They're his own: his drill, a short rattle that's padded so it's never harsh (`hammer`), bubbles (`bubble`), a wet arm patted down (`pat`),
 * a small ship's bell (`bell`), rock giving way (`crackle`), and his voice, which has water in it (`blub`).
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
    if (a < 0 || a > 1) return 0;
    let s = 0;
    for (const [hz, gain, ring] of tones) s += gain * Math.sin(TAU * hz * a) * Math.exp(-a / ring);
    return s * Math.min(1, a / attack);
  };
}
/** The drill from `on` for `len`: a soft low knock `beats` times a second, a padded clack on each and a little motor under it. */
function hammer(rate: number, on: number, len: number, beats: Points, seed: number): Voice {
  const hz = glide(beats);
  const n = noise(seed);
  let [phase, age, turn] = [1, 0, 0];
  const grit = falling(rate, () => 380 + 1500 * Math.exp(-age / 0.008), () => n(0), 2);
  return (t) => {
    const k = (t - on) / len;
    const g = grit(t);
    if (k <= 0 || k >= 1) return 0;
    phase += hz(t) / rate;
    age += 1 / rate;
    if (phase >= 1) {
      phase -= 1;
      age = 0;
      turn ^= 1;
    }
    const soft = Math.min(1, age / 0.0025);
    // (Every other knock a little lower: it rocks.)
    const low = Math.sin(TAU * ((turn ? 88 : 100) * age + 46 * 0.012 * (1 - Math.exp(-age / 0.012)))) * Math.exp(-age / 0.024);
    const clack = 0.95 * Math.sin(TAU * (turn ? 560 : 630) * age) * Math.exp(-age / 0.011) + 0.5 * Math.sin(TAU * 1240 * age) * Math.exp(-age / 0.006);
    return soft * (0.75 * low + clack + 0.9 * g * Math.exp(-age / 0.012)) * Math.min(1, k * len / 0.012) * Math.min(1, ((1 - k) * len) / 0.03);
  };
}
/** One bubble at `on`: a small round note that slides up as it rises, and pops. */
function bubble(on: number, hz: number, len = 0.07): Voice {
  return (t) => {
    const k = (t - on) / len;
    if (k <= 0 || k >= 1) return 0;
    // (Its pitch goes from `hz` to twice that: the phase is that glide summed up.)
    return Math.sin(TAU * hz * len * (k + 0.5 * k * k)) * Math.sin(Math.PI * k ** 0.6) ** 1.5;
  };
}
/** A wet arm patted down at `on`: a soft slap, a low bump under it and a drop of water after. `size`: 1, or bigger. */
function pat(rate: number, on: number, seed: number, size = 1): Voice {
  const n = noise(seed);
  const wet = falling(rate, (t) => 420 + 2600 * Math.exp(-Math.max(0, t - on) / (0.018 * size)), () => n(0), 2);
  const drop = bubble(on + 0.028 * size, 340 / size ** 0.5, 0.05 * size);
  return (t) => {
    const w = wet(t);
    const a = t - on;
    if (a < 0) return 0;
    const bump = Math.sin(TAU * (78 * a + 90 * 0.02 * (1 - Math.exp(-a / 0.02)))) * Math.exp(-a / (0.05 * size));
    return Math.min(1, a / 0.002) * (0.9 * bump + 1.8 * w * Math.exp(-a / (0.03 * size))) + 0.45 * drop(t);
  };
}
/** A small ship's bell at `on`, struck softly. */
const bell = (on: number, hz = 1180, ring = 0.2): Voice => struck(on, [[hz, 0.8, ring], [hz * 1.003, 0.35, ring * 1.1], [hz * 2.01, 0.4, ring * 0.55], [hz * 2.74, 0.22, ring * 0.3], [hz * 0.5, 0.3, ring * 0.8]], 0.0015);
/** Rock giving way from `on`: a few dry crumbs, `n` of them, over `len`. */
function crackle(rate: number, on: number, len: number, n: number, seed: number): Voice {
  const r = rng(seed);
  const crumbs = Array.from({ length: n }, (_, i) => struck(on + (len * (i + 0.6 * r())) / n, [[520 + 700 * r(), 0.6 - (0.35 * i) / n, 0.009], [230 + 160 * r(), 0.7 - (0.4 * i) / n, 0.014]], 0.001));
  const nz = noise(seed + 1);
  const dirt = falling(rate, () => 1500, () => nz(0), 2);
  return (t) => {
    const d = dirt(t);
    const a = t - on;
    let s = a < 0 ? 0 : 1.1 * d * Math.min(1, a / 0.002) * Math.exp(-a / (len * 0.4));
    for (const c of crumbs) s += c(t);
    return s;
  };
}
/** His voice at `f0(t)`: round and hollow, with a wobble of water in it. His mouth opens by `open(t)`, 0 (a hum) to 1. */
function blub(rate: number, f0: (t: number) => number, level: (t: number) => number, open: (t: number) => number, wobble: number, seed: number): Voice {
  const n = noise(seed);
  let [phase, src] = [0, 0];
  const throat: Voice = (t) => {
    phase = (phase + (f0(t) * (1 + 0.035 * wobble * Math.sin(TAU * 17 * t))) / rate) % 1;
    return (src = Math.sin(TAU * phase) + 0.5 * Math.sin(2 * TAU * phase + 0.4) + 0.3 * Math.sin(3 * TAU * phase) + 0.16 * Math.sin(5 * TAU * phase) + 0.05 * n(0));
  };
  const mouth = [bandpass(rate, (t) => 320 + 380 * open(t), 2.6, throat), bandpass(rate, (t) => 760 + 560 * open(t), 5, () => src)];
  return (t) => level(t) * (1 - 0.4 * wobble * (0.5 + 0.5 * Math.sin(TAU * 17 * t))) * Math.tanh(1.2 * (mouth[0]!(t) + 0.8 * mouth[1]!(t) + 0.25 * src));
}
const finish = (rate: number, len: number, v: Voice) => render(rate, len, highpass(rate, 35, steep(rate, 9000, v, 2)));
/** Something he says: its pitch, its loudness and his mouth by breakpoints. */
const says = (rate: number, seed: number, hz: Points, db: Points, open: Points, wobble = 0.5) => blub(rate, glide(hz), env(db), glide(open), wobble, seed);

// ---- The sounds ----

/** `drive`: how hard its sharpest peaks are rounded off, so a short knock is as loud as the King's sound with no higher a peak. */
type Made = { drive?: number; length: number; make: (rate: number, length: number) => Float32Array };
const MADE: Record<ChampionCue, Made> = {
  // No charges left: the drill coughs twice and stops, and one bubble.
  cant: { drive: 1.5, length: 0.26, make: (rate, len) => finish(rate, len, mix(hammer(rate, 0, 0.075, [[0, 34], [0.075, 24]], 11), at(0.7, hammer(rate, 0.105, 0.05, [[0.1, 26], [0.16, 18]], 13)), at(0.9, bubble(0.18, 300, 0.065)))) },
  // The Last Stand's warning: four quick rings of his bell, an arm patted down under each.
  warn: { drive: 1.6, length: 0.43, make: (rate, len) => finish(rate, len, mix(...[0, 0.117, 0.236, 0.354].flatMap((b, i) => [bell(b, i % 2 ? 1180 : 1320, 0.05), at(0.5, pat(rate, b, 21 + i, 0.6))]))) },
  // He's called: his drill in short bursts, nearer and nearer, bubbles between them, and the bell as he comes alongside.
  summon: {
    drive: 1.8,
    length: 1.668,
    make: (rate, len) => finish(rate, len, mix(
      ...([[0.02, 0.2], [0.38, 0.22], [0.76, 0.26], [1.14, 0.24]] as const).map(([b, l], i) => at(0.4 + 0.15 * i, hammer(rate, b, l, [[b, 24], [b + l, 28 + i]], 31 + i))),
      ...[0.26, 0.31, 0.65, 0.7, 1.06].map((b, i) => at(0.45, bubble(b, 280 + 50 * (i % 3), 0.06))), at(0.42, bell(1.4, 1180, 0.09)),
    )),
  },
  // He's there: his arms down one after another, and one ring of the bell.
  appear: { drive: 1.6, length: 0.516, make: (rate, len) => finish(rate, len, mix(pat(rate, 0.003, 61, 1.3), at(0.6, pat(rate, 0.07, 62)), at(0.45, pat(rate, 0.125, 63, 0.8)), at(0.9, bell(0.17, 1180, 0.1)))) },
  // His battle cry: "a-hoy!", up at the end.
  shout: { length: 0.32, make: (rate, len) => finish(rate, len, says(rate, 71, [[0, 230], [0.08, 250], [0.12, 330], [0.22, 390], [0.32, 300]], [[0, -24], [0.02, -4], [0.07, -2], [0.1, -10], [0.13, 0], [0.24, -1], [0.29, -12], [0.32, -38]], [[0, 0.8], [0.09, 0.3], [0.15, 1], [0.32, 0.3]], 0.35)) },
  // Play move: the drill, faster and faster, and the ground gives way as the crack reaches the square (octopus-fx.tsx).
  bolt: { drive: 6, length: 0.325, make: (rate, len) => finish(rate, len, mix(at(0.9, hammer(rate, 0, 0.205, [[0, 26], [0.2, 36]], 81)), at(1.2, crackle(rate, 0.21, 0.1, 5, 83)), at(0.9, pat(rate, 0.21, 85, 0.7)))) },
  // The boss is hit: one good knock.
  hit: { drive: 5, length: 0.114, make: (rate, len) => finish(rate, len, mix(pat(rate, 0, 91, 0.7), at(0.8, struck(0.001, [[430, 0.8, 0.02], [890, 0.4, 0.01]], 0.0015)))) },
  // One burst of his strike: the drill into the square, and the crack it leaves.
  slash: { drive: 4.5, length: 0.408, make: (rate, len) => finish(rate, len, mix(hammer(rate, 0, 0.18, [[0, 32], [0.18, 30]], 101), at(0.7, crackle(rate, 0.03, 0.3, 9, 103)))) },
  // His banner: two rings of the bell, and the drill revved once.
  cutIn: { drive: 2.5, length: 0.47, make: (rate, len) => finish(rate, len, mix(bell(0, 1180, 0.07), bell(0.13, 1320, 0.09), at(1.1, hammer(rate, 0.23, 0.2, [[0.23, 24], [0.43, 34]], 113)))) },
  // He's gone: wet steps away, each softer, bubbles after him.
  leave: { drive: 2.5, length: 0.912, make: (rate, len) => finish(rate, len, mix(...[0, 0.12, 0.25, 0.37, 0.5, 0.62].map((b, i) => at(0.78 ** i, pat(rate, b, 121 + 2 * i))), ...[0.68, 0.74, 0.81].map((b, i) => at(0.4 - 0.08 * i, bubble(b, 300 + 60 * i, 0.065))))) },
  // The Last Stand's leap: a rising "whoa", the drill winding up under him.
  lastLeap: { drive: 2, length: 0.75, make: (rate, len) => finish(rate, len, mix(at(0.8, pat(rate, 0.01, 151)), at(0.45, hammer(rate, 0.05, 0.5, [[0.05, 22], [0.55, 40]], 152)), says(rate, 153, [[0.05, 200], [0.3, 290], [0.52, 420], [0.74, 380]], [[0.04, -30], [0.12, -5], [0.4, 0], [0.58, -4], [0.75, -38]], [[0.05, 0.2], [0.4, 1], [0.74, 0.4]]))) },
  // He lands: every arm at once, and his ink puffs up round him.
  lastCrash: { drive: 6, length: 0.565, make: (rate, len) => {
    const n = noise(165);
    const puff = falling(rate, (t) => 300 + 900 * Math.exp(-t / 0.16), () => n(0), 2);
    return finish(rate, len, mix(pat(rate, 0, 161, 1.6), at(0.9, pat(rate, 0.1, 163, 1.3)), (t) => 1.6 * puff(t) * Math.min(1, t / 0.05) * Math.exp(-t / 0.16), ...[0.27, 0.34, 0.42].map((b, i) => at(0.5, bubble(b, 240 + 50 * i, 0.07)))));
  } },
  // The 25 blows, one every 80 ms, on a soft wet head: each a slap, no two the same.
  lastSlashes: {
    drive: 7,
    length: 2.079,
    make: (rate, len) => {
      const r = rng(171);
      const n = noise(173);
      const blows = Array.from({ length: 25 }, (_, k) => ({ gain: k % 3 ? 0.62 + 0.22 * r() : 1, low: 150 + 60 * r(), mid: 260 + 190 * r(), tail: 0.014 + 0.008 * r() }));
      const age = (t: number) => (t < 0.004 ? 9 : (t - 0.004) % 0.08);
      const slap = falling(rate, (t) => 420 + 2300 * Math.exp(-age(t) / 0.012), () => n(0), 2);
      const level = env([[0, 0], [1.93, 0], [len, -36]]);
      return finish(rate, len, (t) => {
        const g = slap(t);
        const k = Math.min(24, Math.floor((t - 0.004) / 0.08));
        if (k < 0) return 0;
        const { gain, low, mid, tail } = blows[k]!;
        const a = t - 0.004 - k * 0.08;
        const drop = a < 0.05 ? Math.sin(TAU * mid * a * (1 + 9 * a)) * Math.sin((Math.PI * a) / 0.05) : 0;
        return level(t) * gain * (Math.min(1, a / 0.0015) * (0.9 * Math.sin(TAU * low * a) * Math.exp(-a / 0.03) + 2.4 * g * Math.exp(-a / tail)) + 0.6 * drop);
      });
    },
  },
  // Hurt under the blows: a short "blub!".
  lastGrunt1: { length: 0.241, make: (rate, len) => finish(rate, len, says(rate, 181, [[0, 290], [0.05, 260], [0.24, 150]], [[0, -24], [0.015, -3], [0.05, 0], [0.12, -6], [0.18, -16], [0.241, -40]], [[0, 0.8], [0.24, 0.1]], 0.7)) },
  // Hurt worse: "blub-blub", and a bubble.
  lastGrunt2: { length: 0.538, make: (rate, len) => finish(rate, len, mix(says(rate, 191, [[0, 270], [0.08, 300], [0.17, 210], [0.23, 280], [0.4, 140]], [[0, -24], [0.03, -3], [0.09, 0], [0.17, -14], [0.22, -2], [0.3, -4], [0.38, -16], [0.44, -40]], [[0, 0.5], [0.1, 0.9], [0.17, 0.2], [0.24, 0.8], [0.44, 0]], 0.7), at(0.5, bubble(0.44, 260, 0.075)))) },
  // He falls: the drill runs off with him, "whoa-oh-oh", a wet thump, and the bell once, far too late.
  lastGroan: {
    drive: 2.5,
    length: 1.766,
    make: (rate, len) => finish(rate, len, mix(
      at(0.6, hammer(rate, 0, 0.72, [[0, 22], [0.3, 38], [0.5, 26], [0.72, 40]], 200)),
      says(rate, 201, [[0, 240], [0.18, 380], [0.34, 290], [0.5, 370], [0.8, 150]], [[0, -22], [0.08, -4], [0.22, 0], [0.5, -4], [0.7, -10], [0.82, -36]], [[0, 0.2], [0.22, 1], [0.8, 0.15]], 0.8),
      at(1.3, pat(rate, 0.8, 205, 1.8)), at(0.5, pat(rate, 0.95, 207, 1)), at(0.3, pat(rate, 1.06, 208, 0.8)),
      ...[1.2, 1.27, 1.36].map((b, i) => at(0.4 - 0.08 * i, bubble(b, 230 + 60 * i, 0.075))), at(0.35, bell(1.48, 1180, 0.07)),
    )),
  },
};

/**
 * Each one's peak as a share of a move's (synth.ts MOVE_PEAK), set by measuring: its loudest 30 ms as the ear weighs it (A-weighting)
 * matches the God King's sound for the same cue, at the level the game plays his.
 */
const PEAK: Record<ChampionCue, number> = {
  cant: 0.132, warn: 0.224, summon: 0.303, appear: 0.182, shout: 0.478, bolt: 0.91, hit: 0.719, slash: 0.778, cutIn: 0.457, leave: 0.822,
  lastLeap: 0.454, lastCrash: 0.858, lastSlashes: 0.739, lastGrunt1: 0.565, lastGrunt2: 0.482, lastGroan: 0.567,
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

export const OCTOPUS_SOUNDS = Object.fromEntries((Object.keys(MADE) as ChampionCue[]).map((cue) => [cue, (rate: number) => leveled(cue, rate)])) as ChampionSounds;
