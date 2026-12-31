/**
 * The Sumo Wrestler's sounds (sumo.ts), made here from nothing: no files, no samples. One for each of the God King's cues
 * (champion-voices.ts `ChampionCue`), as long as his and as loud (PEAK below), so each fits the moment it plays in.
 *
 * They're his ring's: his foot coming down (`stomp`), an open palm landing (`slap`), two wooden blocks struck together (`clapper`), the air
 * his push moves (`rush`), his feet dragged over sand (`skid`), and his own voice, deep and short (`grunt`).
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
/** Something struck at `on`: its tones, each [Hz, how loud, how long it rings in seconds]; `drop`: how far above it each starts. */
function struck(on: number, tones: readonly (readonly [hz: number, gain: number, ring: number])[], drop = 0): Voice {
  return (t) => {
    const a = t - on;
    if (a < 0 || a > 0.6) return 0;
    let s = 0;
    // (A pitch that falls as it settles: the turns are the area under it.)
    const turns = a + drop * 0.02 * (1 - Math.exp(-a / 0.02));
    for (const [hz, gain, ring] of tones) s += gain * Math.sin(TAU * hz * turns) * Math.exp(-a / ring);
    return s * Math.min(1, a / 0.0008);
  };
}
/** Noise let out at `on`, its top falling from `bright` Hz, gone in about `ring` seconds. */
function burst(rate: number, on: number, bright: number, ring: number, seed: number): Voice {
  const n = noise(seed);
  const v = falling(rate, (t) => 240 + bright * Math.exp(-Math.max(0, t - on) / ring), () => n(0), 2);
  return (t) => {
    const x = v(t);
    const a = t - on;
    return a < 0 ? 0 : x * Math.min(1, a / 0.0008) * Math.exp(-a / ring);
  };
}
/** His foot coming down at `on`, all of him behind it: the ground's boom, and the sand jumping. `size`: 1, or smaller. */
const stomp = (rate: number, on: number, seed: number, size = 1): Voice =>
  mix(struck(on, [[62 / size ** 0.4, 1, 0.13 * size], [124 / size ** 0.4, 0.8, 0.085 * size], [232, 0.7, 0.05], [395, 0.4, 0.026]], 1.3), at(1.3, burst(rate, on, 1500, 0.035 * size, seed)), at(0.35, burst(rate, on + 0.03, 2600, 0.06 * size, seed + 1)));
/** An open palm landing at `on`: a flat crack with a body under it. `hz`: how high. */
const slap = (rate: number, on: number, seed: number, hz = 1): Voice =>
  mix(at(2.2, burst(rate, on, 4200 * hz, 0.016, seed)), at(1.3, burst(rate, on + 0.006, 2600 * hz, 0.02, seed + 1)), struck(on, [[196 * hz, 0.8, 0.034], [410 * hz, 0.6, 0.018]], 0.8));
/** Two hardwood blocks struck together at `on`: a high, dry crack that rings a moment. */
const clapper = (rate: number, on: number, seed: number, hz = 1080): Voice => mix(struck(on, [[hz, 1, 0.04], [hz * 2.32, 0.6, 0.02], [hz * 3.9, 0.3, 0.009], [hz * 0.52, 0.3, 0.02]]), at(0.7, burst(rate, on, 5200, 0.006, seed)));
/** The air his push moves, from `on` for `len`, from one pitch to another. */
function rush(rate: number, on: number, len: number, from: number, to: number, seed: number): Voice {
  const n = noise(seed);
  const k = (t: number) => Math.max(0, Math.min(1, (t - on) / len));
  const band = bandpass(rate, (t) => from * (to / from) ** k(t), 1.1, () => n(0));
  return (t) => {
    const v = band(t);
    const x = k(t);
    return x <= 0 || x >= 1 ? 0 : v * Math.sin(Math.PI * x ** 0.6);
  };
}
/** His feet dragged over the sand, from `on` for `len`: grains, in little catches. */
function skid(rate: number, on: number, len: number, seed: number): Voice {
  const n = noise(seed);
  const r = rng(seed + 1);
  let [grain, left, now] = [0, 0, 0];
  const sand = bandpass(rate, () => 1300, 0.7, () => {
    if (left-- <= 0) {
      left = Math.round(rate * (0.002 + 0.007 * r()));
      grain = 0.2 + r() ** 2;
    }
    now += (grain - now) * 0.03;
    return n(0) * now;
  });
  return (t) => {
    const v = sand(t);
    const k = (t - on) / len;
    return k <= 0 || k >= 1 ? 0 : 1.8 * v * Math.min(1, k / 0.12) * Math.min(1, (1 - k) / 0.35);
  };
}
type Points = Parameters<typeof glide>[0];
/** His voice: a deep chest, by breakpoints of pitch and loudness, his mouth open by `open`, 0 (a hum) to 1. */
function grunt(rate: number, seed: number, hz: Points, db: Points, open: Points): Voice {
  const n = noise(seed);
  const [f0, level, mouth] = [glide(hz), env(db), glide(open)];
  let [phase, src] = [0, 0];
  const chest: Voice = (t) => {
    phase = (phase + (f0(t) * (1 + 0.02 * n(0))) / rate) % 1;
    // A broad pulse with a sharp close: a big chest, a little rough.
    const pulse = phase < 0.62 ? Math.sin((Math.PI * phase) / 0.62) ** 2 * (0.4 + phase) : -0.42 * Math.exp(-(phase - 0.62) / 0.09);
    return (src = 1.5 * (pulse - 0.24) + 0.1 * n(0));
  };
  const throat = [bandpass(rate, (t) => 300 + 380 * mouth(t), 3.5, chest), bandpass(rate, (t) => 820 + 380 * mouth(t), 5, () => src), bandpass(rate, () => 2300, 6, () => src)];
  return (t) => {
    const v = 1.1 * throat[0]!(t) + 0.8 * throat[1]!(t) + 0.3 * throat[2]!(t) + 0.25 * src;
    return level(t) * Math.tanh(1.1 * v);
  };
}
const finish = (rate: number, len: number, v: Voice) => render(rate, len, highpass(rate, 38, steep(rate, 14000, v, 2)));

// ---- The sounds ----

/** `drive`: how hard its sharpest peaks are rounded off, so a short crack is as loud as the King's sound with no higher a peak. */
type Made = { drive?: number; length: number; make: (rate: number, length: number) => Float32Array };
const MADE: Record<ChampionCue, Made> = {
  // No charges left, his arms crossed: a short "mm-mm", the second lower.
  cant: {
    length: 0.26,
    make: (rate, len) => finish(rate, len, grunt(rate, 11, [[0, 150], [0.1, 138], [0.13, 122], [0.26, 104]], [[0, -20], [0.015, 0], [0.08, -3], [0.11, -22], [0.135, -2], [0.2, -5], [0.26, -34]], [[0, 0.05], [0.26, 0.1]])),
  },
  // The Last Stand's warning: the wooden clapper, four quick cracks.
  warn: { drive: 2, length: 0.43, make: (rate, len) => finish(rate, len, mix(...[0, 0.117, 0.236, 0.354].map((b, i) => clapper(rate, b, 21 + i, 1040 + 50 * i)))) },
  // He's called: slow stomps coming nearer, then the clapper, quicker and quicker.
  summon: {
    drive: 2.2,
    length: 1.668,
    make: (rate, len) =>
      finish(rate, len, mix(...[0, 0.36, 0.7].map((b, i) => at(0.5 + 0.22 * i, stomp(rate, b, 31 + 2 * i, 0.9 + 0.1 * i))), ...[0.98, 1.14, 1.27, 1.37, 1.45, 1.51, 1.56].map((b, i) => at(0.3 + 0.07 * i, clapper(rate, b, 41 + i, 980 + 24 * i))))),
  },
  // He's there: he lands on both feet, claps his palms together, and says "hup".
  appear: {
    drive: 2,
    length: 0.516,
    make: (rate, len) => finish(rate, len, mix(stomp(rate, 0.004, 51, 1.1), at(0.55, slap(rate, 0.2, 53, 1.15)), at(0.7, grunt(rate, 55, [[0.27, 120], [0.33, 165], [0.48, 110]], [[0.26, -34], [0.29, -2], [0.36, 0], [0.43, -10], [0.5, -36]], [[0.27, 0.3], [0.34, 0.9], [0.48, 0.1]])))),
  },
  // His battle cry: one deep "hah!".
  shout: { length: 0.32, make: (rate, len) => finish(rate, len, grunt(rate, 61, [[0, 150], [0.05, 212], [0.16, 200], [0.32, 128]], [[0, -22], [0.02, -3], [0.06, 0], [0.18, -1], [0.25, -10], [0.32, -36]], [[0, 0.4], [0.06, 1], [0.32, 0.6]])) },
  // Play move: his foot, the air off his palm, and it bursts on the square (sumo-fx.tsx).
  bolt: { drive: 4, length: 0.325, make: (rate, len) => finish(rate, len, mix(at(0.7, stomp(rate, 0, 71, 0.55)), at(2.2, rush(rate, 0.01, 0.2, 420, 1500, 73)), at(1.1, slap(rate, 0.19, 75, 0.8)))) },
  // The boss is hit: a palm.
  hit: { drive: 6, length: 0.114, make: (rate, len) => finish(rate, len, slap(rate, 0, 81)) },
  // One blow of his strike: a short rush, and a palm landing with all of him behind it.
  slash: { drive: 4.5, length: 0.408, make: (rate, len) => finish(rate, len, mix(at(1.8, rush(rate, 0, 0.075, 500, 1900, 91)), at(1.3, slap(rate, 0.06, 93, 0.9)), at(0.8, stomp(rate, 0.064, 95, 0.9)), at(0.25, skid(rate, 0.14, 0.24, 97)))) },
  // His banner: the clapper twice, and a stomp.
  cutIn: { drive: 3, length: 0.47, make: (rate, len) => finish(rate, len, mix(clapper(rate, 0, 101, 1080), clapper(rate, 0.12, 103, 1180), at(1.1, stomp(rate, 0.24, 105)))) },
  // He's gone: his steps going away, each softer.
  leave: { drive: 4.5, length: 0.912, make: (rate, len) => finish(rate, len, mix(...[0, 0.24, 0.48, 0.72].map((b, i) => at(0.62 ** i, stomp(rate, b, 111 + 2 * i, 0.75))))) },
  // The Last Stand's leap: he pushes off the ground with a rising "hoh!".
  lastLeap: {
    drive: 3.5,
    length: 0.75,
    make: (rate, len) => finish(rate, len, mix(at(0.9, stomp(rate, 0.02, 121, 0.8)), at(0.8, rush(rate, 0.08, 0.5, 300, 1100, 123)), at(0.95, grunt(rate, 125, [[0.06, 112], [0.2, 150], [0.4, 225], [0.74, 190]], [[0.05, -30], [0.1, -5], [0.32, 0], [0.55, -4], [0.75, -36]], [[0.06, 0.1], [0.3, 0.8], [0.74, 0.5]])))),
  },
  // He lands in his ring, and the second foot comes down after the first.
  lastCrash: { drive: 24, length: 0.565, make: (rate, len) => finish(rate, len, mix(stomp(rate, 0, 131, 0.8), at(0.8, slap(rate, 0.002, 137, 0.6)), at(1.1, stomp(rate, 0.29, 133, 0.8)), at(0.9, slap(rate, 0.292, 139, 0.6)), at(0.35, skid(rate, 0.05, 0.2, 135)))) },
  // The 25 blows, one every 80 ms, on his palms: each a slap, no two the same, his feet sliding under him.
  lastSlashes: {
    drive: 20,
    length: 2.079,
    make: (rate, len) => {
      const r = rng(141);
      const n = noise(143);
      const blows = Array.from({ length: 25 }, (_, k) => ({ gain: k % 3 ? 0.6 + 0.22 * r() : 1, low: 150 + 70 * r(), mid: 380 + 160 * r(), bright: 2400 + 2200 * r() }));
      const place = (t: number) => {
        const k = Math.max(0, Math.min(24, Math.floor((t - 0.004) / 0.08)));
        return [blows[k]!, t - 0.004 - k * 0.08] as const;
      };
      const crack = falling(rate, (t) => {
        const [b, a] = place(t);
        return 300 + b.bright * Math.exp(-Math.max(0, a) / 0.014);
      }, () => n(0), 2);
      const slide = skid(rate, 0.1, 1.85, 145);
      const level = env([[0, 0], [1.93, 0], [len, -36]]);
      return finish(rate, len, (t) => {
        const [c, s] = [crack(t), slide(t)];
        const [{ gain, low, mid }, a] = place(t);
        if (a < 0) return 0;
        const tone = (hz: number, ring: number) => Math.min(1, a / 0.0008) * Math.sin(TAU * hz * a) * Math.exp(-a / ring);
        return level(t) * (gain * (0.9 * tone(low, 0.03) + 0.6 * tone(mid, 0.016) + 2.2 * c * Math.min(1, a / 0.0008) * Math.exp(-a / 0.016)) + 0.16 * s);
      });
    },
  },
  // Hurt under the blows: a short grunt through his teeth.
  lastGrunt1: { length: 0.241, make: (rate, len) => finish(rate, len, grunt(rate, 151, [[0, 172], [0.05, 160], [0.24, 104]], [[0, -22], [0.015, -3], [0.05, 0], [0.12, -5], [0.18, -14], [0.241, -40]], [[0, 0.4], [0.24, 0.1]])) },
  // Hurt worse: a longer one, falling away.
  lastGrunt2: { length: 0.538, make: (rate, len) => finish(rate, len, grunt(rate, 161, [[0, 160], [0.1, 188], [0.26, 160], [0.54, 88]], [[0, -22], [0.03, -4], [0.1, 0], [0.26, -3], [0.4, -12], [0.538, -42]], [[0, 0.3], [0.12, 0.9], [0.3, 0.6], [0.54, 0.05]])) },
  // He falls: a long, low "ohh", he sits down hard, and the clapper ends the match.
  lastGroan: {
    drive: 5,
    length: 1.766,
    make: (rate, len) => finish(rate, len, mix(
      at(0.95, grunt(rate, 171, [[0, 130], [0.2, 176], [0.45, 150], [0.76, 84]], [[0, -22], [0.08, -4], [0.22, 0], [0.5, -4], [0.68, -10], [0.79, -36]], [[0, 0.2], [0.25, 0.9], [0.76, 0.2]])),
      at(1.1, stomp(rate, 0.78, 173, 1.25)), at(0.3, skid(rate, 0.84, 0.3, 175)), at(0.4, clapper(rate, 1.3, 177, 1000)), at(0.3, clapper(rate, 1.48, 179, 980)),
    )),
  },
};

/**
 * Each one's peak as a share of a move's (synth.ts MOVE_PEAK), set by measuring: its loudest 30 ms as the ear weighs it (A-weighting)
 * matches the God King's sound for the same cue, at the level the game plays his (his landing, all low, is 1 dB under).
 */
const PEAK: Record<ChampionCue, number> = {
  cant: 0.193, warn: 0.182, summon: 0.400, appear: 0.614, shout: 0.635, bolt: 0.650, hit: 0.980, slash: 0.936, cutIn: 0.643, leave: 0.742,
  lastLeap: 0.796, lastCrash: 0.990, lastSlashes: 0.990, lastGrunt1: 0.846, lastGrunt2: 0.727, lastGroan: 0.634,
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

export const SUMO_SOUNDS = Object.fromEntries((Object.keys(MADE) as ChampionCue[]).map((cue) => [cue, (rate: number) => leveled(cue, rate)])) as ChampionSounds;
