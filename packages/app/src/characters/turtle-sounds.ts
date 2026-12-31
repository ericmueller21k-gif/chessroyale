/**
 * The Turtle's sounds (turtle.ts), made here from nothing: no files, no samples. One for each of the God King's cues (champion-voices.ts
 * `ChampionCue`), as long as his and as loud (PEAK below), so each fits the moment it plays in.
 *
 * They're his castle's: a block of stone set down (`block`) or dragged (`grind`), his wooden spoon knocking (`knock`), his gate rattling
 * down its chain (`chain`) and shutting (`slam`), a stone flying (`flight`), a tiny tin horn on the wall (`horn`), and his own voice, small,
 * reedy and proud (`voice`).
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
/** The wooden spoon knocking: hollow and dry. `hz`: how high. */
const knock = (on: number, hz = 860): Voice => struck(on, [[hz, 1, 0.022], [hz * 1.83, 0.55, 0.012], [hz * 2.71, 0.3, 0.007], [hz * 0.5, 0.35, 0.02]]);
/** A block of stone set down at `on`: a dull clack with weight under it and grit after. `size`: 1, or bigger (lower and longer). */
function block(rate: number, on: number, seed: number, size = 1): Voice {
  const n = noise(seed);
  const grit = falling(rate, (t) => 500 + 3600 * Math.exp(-Math.max(0, t - on) / (0.018 * size)), () => n(0), 2);
  const tones = struck(on, [[124 / size, 0.8, 0.06 * size], [287 / size, 0.7, 0.032 * size], [640 / size ** 0.5, 0.75, 0.024], [1240, 0.5, 0.014]]);
  return (t) => {
    const g = grit(t);
    const a = t - on;
    return a < 0 ? 0 : tones(t) + 1.5 * g * Math.min(1, a / 0.001) * Math.exp(-a / (0.035 * size));
  };
}
/** Stone dragged over stone from `on` for `len`: low, in little sticks and slips. */
function grind(rate: number, on: number, len: number, seed: number, hz = 420): Voice {
  const n = noise(seed);
  const r = rng(seed + 1);
  let [slip, left, now] = [0, 0, 0];
  const low = bandpass(rate, (t) => hz * (1 + 0.25 * Math.sin(TAU * 3 * t)), 1.3, () => {
    if (left-- <= 0) {
      left = Math.round(rate * (0.004 + 0.012 * r()));
      slip = 0.25 + r() ** 1.6;
    }
    now += (slip - now) * 0.02;
    return n(0) * now;
  });
  return (t) => {
    const v = low(t);
    const k = (t - on) / len;
    return k <= 0 || k >= 1 ? 0 : 2.4 * v * Math.min(1, k / 0.1) * Math.min(1, (1 - k) / 0.2);
  };
}
/** The gate's chain running out from `on` for `len`: iron links clicking, quicker toward the end. */
function chain(on: number, len: number, seed: number): Voice {
  const r = rng(seed);
  const links: { on: number; hz: number }[] = [];
  for (let k = 0; k < 1; k += 0.03 + 0.05 * (1 - k)) links.push({ on: on + len * k, hz: 2100 + 900 * r() });
  const clicks = links.map(({ on: o, hz }, i) => struck(o, [[hz, i % 2 ? 0.5 : 0.8, 0.007], [hz * 1.47, 0.4, 0.005]], 0.0004));
  return mix(...clicks);
}
/** The gate shutting at `on`: heavy planks on a stone sill, the iron on them ringing a moment. */
const slam = (rate: number, on: number, seed: number): Voice =>
  mix(block(rate, on, seed, 1.35), struck(on, [[78, 0.8, 0.09], [204, 0.7, 0.05], [372, 0.8, 0.04], [745, 0.6, 0.024]]), at(0.35, struck(on + 0.004, [[1240, 0.6, 0.05], [1873, 0.4, 0.035]])));
/** A stone through the air from `on` for `len`: it tumbles, so the air comes in soft beats. */
function flight(rate: number, on: number, len: number, from: number, to: number, seed: number): Voice {
  const n = noise(seed);
  const k = (t: number) => Math.max(0, Math.min(1, (t - on) / len));
  const band = bandpass(rate, (t) => from * (to / from) ** k(t), 1.6, () => n(0));
  return (t) => {
    const v = band(t);
    const x = k(t);
    return x <= 0 || x >= 1 ? 0 : v * Math.sin(Math.PI * x ** 0.7) * (0.62 + 0.38 * Math.cos(TAU * 26 * (t - on)));
  };
}
/** The tiny tin horn on his wall: notes as [start, length, Hz]. */
function horn(rate: number, notes: readonly (readonly [number, number, number])[]): Voice {
  let phase = 0;
  const level = (t: number) => {
    const n = notes.find(([o, l]) => t >= o && t < o + l);
    return n ? Math.min(1, (t - n[0]) / 0.012) * Math.min(1, (n[0] + n[1] - t) / 0.03) : 0;
  };
  const pitch = (t: number) => {
    const n = notes.filter(([o]) => t >= o).at(-1) ?? notes[0]!;
    // (Each note scoops up into place, as a small horn blown hard does.)
    return n[2] * (1 - 0.06 * Math.exp(-(t - n[0]) / 0.014)) * (1 + 0.008 * Math.sin(TAU * 7 * t));
  };
  let buzz = 0;
  const tin = bandpass(rate, () => 1650, 1.4, () => buzz);
  return (t) => {
    const f = pitch(t);
    phase += f / rate;
    let s = 0;
    for (let h = 1; h * f < 7000 && h < 14; h++) s += Math.sin(TAU * h * phase) / h ** 0.75;
    buzz = s;
    return level(t) * Math.tanh(0.5 * (0.35 * s + 0.9 * tin(t)));
  };
}
/** His voice at `f0(t)`: a small, reedy throat that wavers a little, his mouth opening by `open(t)`, 0 (a hum) to 1. */
function voice(rate: number, f0: (t: number) => number, level: (t: number) => number, open: (t: number) => number, seed: number): Voice {
  const n = noise(seed);
  let [phase, src] = [0, 0];
  const throat: Voice = (t) => {
    const f = f0(t) * (1 + 0.014 * Math.sin(TAU * 11 * t));
    phase = (phase + f / rate) % 1;
    // A narrow pulse: a reed rather than a chest.
    const reed = Math.exp(-(((phase - 0.3) / 0.09) ** 2)) - 0.16 - 0.45 * Math.exp(-(((phase - 0.62) / 0.13) ** 2));
    return (src = 2.2 * reed + 0.05 * n(0));
  };
  const mouth = [bandpass(rate, (t) => 390 + 380 * open(t), 5, throat), bandpass(rate, (t) => 1150 + 500 * open(t), 7, () => src), bandpass(rate, () => 2650, 8, () => src)];
  return (t) => level(t) * Math.tanh(0.9 * (mouth[0]!(t) + 0.85 * mouth[1]!(t) + 0.45 * mouth[2]!(t)));
}
const finish = (rate: number, len: number, v: Voice) => render(rate, len, highpass(rate, 35, steep(rate, 14000, v, 2)));
type Points = Parameters<typeof glide>[0];
/** A word of his: his pitch and his loudness by breakpoints, his mouth too. */
const says = (rate: number, seed: number, hz: Points, db: Points, open: number | Points = 0.6) => voice(rate, glide(hz), env(db), typeof open === "number" ? () => open : glide(open), seed);

// ---- The sounds ----

/** `drive`: how hard its sharpest peaks are rounded off, so a short knock is as loud as the King's sound with no higher a peak. */
type Made = { drive?: number; length: number; make: (rate: number, length: number) => Float32Array };
const MADE: Record<ChampionCue, Made> = {
  // No charges left, his spoon turned over: two hollow knocks on it, the second lower.
  cant: { drive: 1.5, length: 0.26, make: (rate, len) => finish(rate, len, mix(knock(0.004, 640), knock(0.034, 660), at(1.1, knock(0.13, 430)))) },
  // The Last Stand's warning: his spoon on the wall, four fast raps, a clack of stone under each.
  warn: {
    drive: 2,
    length: 0.43,
    make: (rate, len) => finish(rate, len, mix(...[0, 0.117, 0.236, 0.354].flatMap((b, i) => [knock(b, 900 + 60 * i), at(0.6, knock(b + 0.028, 1180 + 60 * i)), at(0.35, block(rate, b, 3 + i, 0.8))]))),
  },
  // He's called: his castle is dragged nearer and nearer, step by heavy step, the horn on its wall at the end.
  summon: {
    drive: 1.8,
    length: 1.668,
    make: (rate, len) => {
      const parts: Voice[] = [];
      [0, 0.32, 0.6, 0.84, 1.05].forEach((b, i) => {
        const near = 0.45 + 0.13 * i;
        parts.push(at(near, block(rate, b + 0.12, 10 + 3 * i, 1.2)), at(0.9 * near, grind(rate, b, 0.17, 40 + 3 * i, 380 + 30 * i)));
      });
      return finish(rate, len, mix(...parts, at(0.55, horn(rate, [[1.22, 0.09, 523], [1.33, 0.09, 659], [1.44, 0.21, 784]]))));
    },
  },
  // He's there: his castle comes down on the ground, a pebble rolls off it, and he says "ha!".
  appear: {
    drive: 2,
    length: 0.516,
    make: (rate, len) => finish(rate, len, mix(slam(rate, 0.004, 61), at(0.3, knock(0.16, 1500)), at(0.22, knock(0.21, 1620)), at(0.6, says(rate, 64, [[0.27, 290], [0.33, 400], [0.5, 300]], [[0.26, -36], [0.29, -3], [0.36, 0], [0.42, -8], [0.5, -36]], [[0.27, 0.4], [0.34, 1], [0.5, 0.4]])))),
  },
  // His battle cry: a small voice doing its very best.
  shout: { length: 0.32, make: (rate, len) => finish(rate, len, says(rate, 71, [[0, 330], [0.05, 520], [0.16, 560], [0.32, 380]], [[0, -24], [0.02, -3], [0.07, 0], [0.2, -1], [0.26, -9], [0.32, -36]], [[0, 0.3], [0.06, 1], [0.32, 0.5]])) },
  // Play move: the spoon lets go, the stone tumbles through the air, and it lands on the square (turtle-fx.tsx).
  bolt: { drive: 5, length: 0.325, make: (rate, len) => finish(rate, len, mix(at(0.9, knock(0, 720)), at(1.6, flight(rate, 0.01, 0.19, 1500, 620, 81)), at(1.2, block(rate, 0.2, 83)))) },
  // The boss is hit: a stone on the head.
  hit: { drive: 6, length: 0.114, make: (rate, len) => finish(rate, len, mix(block(rate, 0, 91), at(0.7, knock(0.001, 1020)))) },
  // One throw of his strike: the spoon, a short rush, and a stone breaking.
  slash: {
    drive: 4.5,
    length: 0.408,
    make: (rate, len) => finish(rate, len, mix(at(0.7, knock(0, 780)), at(1.5, flight(rate, 0, 0.075, 900, 2000, 101)), at(1.3, block(rate, 0.06, 103, 1.3)), ...[0.11, 0.15, 0.2, 0.27].map((b, i) => at(0.4 - 0.07 * i, block(rate, b, 105 + 2 * i, 0.55))))),
  },
  // His banner: two raps of the spoon, and the tiny horn.
  cutIn: { drive: 3, length: 0.47, make: (rate, len) => finish(rate, len, mix(knock(0, 700), knock(0.09, 700), at(0.75, horn(rate, [[0.19, 0.07, 659], [0.28, 0.17, 988]])))) },
  // He's gone: his castle dragged away, a step at a time, each softer.
  leave: {
    drive: 3,
    length: 0.912,
    make: (rate, len) => finish(rate, len, mix(...[0, 0.23, 0.46, 0.69].flatMap((b, i) => [at(0.62 ** i, block(rate, b, 121 + 2 * i, 1.1)), at(1.1 * 0.62 ** i, grind(rate, b + 0.05, 0.15, 141 + 3 * i, 460 - 40 * i))]))),
  },
  // The Last Stand's leap: "wa-hey!" as he goes up, dishes rattling in the castle.
  lastLeap: {
    drive: 2,
    length: 0.75,
    make: (rate, len) => finish(rate, len, mix(at(0.8, block(rate, 0.02, 151)), at(0.9, says(rate, 153, [[0.06, 300], [0.18, 380], [0.24, 360], [0.4, 610], [0.74, 520]], [[0.05, -30], [0.1, -4], [0.2, -7], [0.32, 0], [0.55, -4], [0.75, -36]], [[0.06, 0.2], [0.2, 0.7], [0.4, 1], [0.74, 0.7]])), ...[0.22, 0.31, 0.38, 0.47, 0.53, 0.62].map((b, i) => at(0.22, knock(b, 1500 + 210 * ((i * 3) % 4))))),
    ),
  },
  // He lands, the chain runs out, and the gate slams.
  lastCrash: { drive: 8, length: 0.565, make: (rate, len) => finish(rate, len, mix(slam(rate, 0, 161), at(0.35, chain(0.1, 0.19, 163)), at(1.1, slam(rate, 0.3, 165)))) },
  // The 25 blows, one every 80 ms, on his wall: each a clack of stone, no two the same, chips after it.
  lastSlashes: {
    drive: 9,
    length: 2.079,
    make: (rate, len) => {
      const r = rng(171);
      const n = noise(173);
      const blows = Array.from({ length: 25 }, (_, k) => ({ gain: k % 3 ? 0.62 + 0.22 * r() : 1, low: 150 + 80 * r(), mid: 540 + 420 * r(), chip: 0.014 + 0.024 * r(), high: 1500 + 1100 * r() }));
      const age = (t: number) => (t < 0.004 ? 9 : (t - 0.004) % 0.08);
      const grit = falling(rate, (t) => 400 + 4200 * Math.exp(-age(t) / 0.012), () => n(0), 2);
      const level = env([[0, 0], [1.93, 0], [len, -36]]);
      return finish(rate, len, (t) => {
        const g = grit(t);
        const k = Math.min(24, Math.floor((t - 0.004) / 0.08));
        if (k < 0) return 0;
        const { gain, low, mid, chip, high } = blows[k]!;
        const a = t - 0.004 - k * 0.08;
        const tone = (b: number, hz: number, ring: number) => (b < 0 ? 0 : Math.min(1, b / 0.0008) * Math.sin(TAU * hz * b) * Math.exp(-b / ring));
        return level(t) * gain * (1.1 * tone(a, low, 0.026) + 0.8 * tone(a, mid, 0.013) + 0.35 * tone(a - chip, high, 0.006) + 1.3 * g * Math.min(1, a / 0.001) * Math.exp(-a / 0.017));
      });
    },
  },
  // Hurt under the blows: a short "oh!" from inside, through the wall.
  lastGrunt1: { length: 0.241, make: (rate, len) => finish(rate, len, falling(rate, () => 1500, says(rate, 181, [[0, 470], [0.05, 430], [0.24, 270]], [[0, -24], [0.015, -3], [0.05, 0], [0.12, -6], [0.18, -16], [0.241, -40]], [[0, 0.9], [0.24, 0.2]]), 2)) },
  // Hurt worse: "oh, dear", falling away.
  lastGrunt2: { length: 0.538, make: (rate, len) => finish(rate, len, falling(rate, () => 1700, says(rate, 191, [[0, 440], [0.08, 480], [0.16, 410], [0.22, 460], [0.54, 230]], [[0, -24], [0.03, -3], [0.09, 0], [0.16, -14], [0.21, -2], [0.3, -4], [0.42, -14], [0.538, -42]], [[0, 0.6], [0.1, 0.9], [0.17, 0.1], [0.24, 0.8], [0.54, 0.1]]), 2)) },
  // He falls: a long "whoa", his castle tipping over, and the spoon bouncing to rest.
  lastGroan: {
    drive: 3,
    length: 1.766,
    make: (rate, len) => finish(rate, len, mix(
      says(rate, 201, [[0, 330], [0.2, 450], [0.4, 400], [0.76, 210]], [[0, -22], [0.08, -4], [0.22, 0], [0.5, -4], [0.68, -10], [0.79, -36]], [[0, 0.1], [0.25, 0.9], [0.76, 0.3]]),
      at(0.7, grind(rate, 0.3, 0.46, 203, 340)), at(1.2, slam(rate, 0.78, 205)), at(0.5, block(rate, 0.9, 207, 0.7)), at(0.35, block(rate, 1.0, 209, 0.6)),
      ...[1.12, 1.27, 1.38, 1.46, 1.515, 1.55].map((b, i) => at(0.42 - 0.055 * i, knock(b, 880 + 25 * i))),
    )),
  },
};

/**
 * Each one's peak as a share of a move's (synth.ts MOVE_PEAK), set by measuring: its loudest 30 ms as the ear weighs it (A-weighting)
 * matches the God King's sound for the same cue, at the level the game plays his.
 */
const PEAK: Record<ChampionCue, number> = {
  cant: 0.140, warn: 0.242, summon: 0.588, appear: 0.445, shout: 0.350, bolt: 0.875, hit: 0.736, slash: 0.885, cutIn: 0.724, leave: 0.688,
  lastLeap: 0.487, lastCrash: 0.988, lastSlashes: 0.99, lastGrunt1: 0.543, lastGrunt2: 0.490, lastGroan: 0.688,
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

export const TURTLE_SOUNDS = Object.fromEntries((Object.keys(MADE) as ChampionCue[]).map((cue) => [cue, (rate: number) => leveled(cue, rate)])) as ChampionSounds;
