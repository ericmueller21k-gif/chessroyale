/**
 * The God Queen's sounds (god-queen.ts), made here from nothing: her voice, wherever the God King's is heard (the shout as she raises
 * her sword, the "can't", her Last Stand's grunts and her fall), her sword's light on the board (god-queen-fx.tsx): `bolt`, `hit`
 * and `slash`, and `lastCrash`, her sword driven into the square. Each is as long as his and as loud (`peak`, set by measuring: her loudest 30 ms as the ear weighs it, A-weighting,
 * matches his). Her arrival, the banner, the leap and the blows are his own (null).
 */
import type { ChampionCue, ChampionSounds } from "./champion-voices.ts";
import { echo, env, glide, highpass, steep } from "./god-king-made.ts";
import { cry } from "./ninja-sounds.ts";
import { MOVE_PEAK, bandpass, noise, osc, render, sine, type Voice } from "./synth.ts";

type Hers = "shout" | "cant" | "bolt" | "hit" | "slash" | "lastCrash" | "lastGrunt1" | "lastGrunt2" | "lastGroan";
const finish = (rate: number, len: number, v: Voice) => render(rate, len, highpass(rate, 120, steep(rate, 15000, v, 2)));

const TAU = 2 * Math.PI;
/** Her blade ringing from `at`: a few clear, slightly sour tones over `hz`, dying in about `tau` seconds. */
const ring = (at: number, hz: number, tau: number): Voice => (t) => {
  const a = t - at;
  if (a < 0) return 0;
  const tone = (k: number, gain: number, dies: number) => gain * Math.sin(TAU * hz * k * a) * Math.exp(-a / (tau * dies));
  return Math.min(1, a / 0.002) * (tone(1, 1, 1) + tone(1.506, 0.6, 0.8) + tone(2.02, 0.4, 0.55) + tone(2.74, 0.22, 0.35));
};
/** The air her blade parts from `at` for `len`, its pitch going `from` to `to` Hz, loudest `peak` of the way in. */
function sweep(rate: number, at: number, len: number, from: number, to: number, seed: number, peak: number): Voice {
  const n = noise(seed);
  const k = (t: number) => Math.max(0, Math.min(1, (t - at) / len));
  const band = bandpass(rate, (t) => from * (to / from) ** k(t), 1.3, () => n(0));
  return (t) => {
    const [v, x] = [band(t), k(t)];
    const swell = x < peak ? x / peak : (1 - x) / (1 - peak);
    return v * swell * swell * (3 - 2 * swell);
  };
}
/** The weight under a blow. */
const thud = (at: number, hz: number, tau: number): Voice => (t) => {
  const a = t - at;
  return a < 0 ? 0 : Math.min(1, a / 0.002) * Math.exp(-a / tau) * Math.sin(TAU * hz * (a + 0.02 * (1 - Math.exp(-a / 0.02))));
};

/** Each one's length (s), its peak as a share of a move's (synth.ts MOVE_PEAK), how hard its sharpest peaks are rounded off (`drive`, for a blow as loud as his), and how it's made. */
const MADE: Record<Hers, { length: number; peak: number; drive?: number; make: (rate: number, length: number) => Float32Array }> = {
  // "Haah!": a breath, then a clear open "ah" that leaps up and holds, a commander's shout.
  shout: {
    length: 0.32,
    peak: 0.341,
    make: (rate, len) => {
      const open = (from: number, to: number) => (t: number) => from + (to - from) * Math.max(0, Math.min(1, (t - 0.03) / 0.05));
      const v = cry(rate, glide([[0, 400], [0.05, 470], [0.1, 610], [0.2, 585], [0.32, 400]]), [open(560, 960), open(1900, 1500), open(3100, 2950)], (t) => (t < 0.025 ? 0.9 : t < 0.05 ? 0.9 - (t - 0.025) * 32 : t > 0.24 ? 0.1 + (t - 0.24) * 5 : 0.1), 0.16, 211);
      const level = env([[0, -26], [0.03, -14], [0.055, -5], [0.09, 0], [0.2, -1], [0.25, -8], [0.29, -20], [0.32, -38]]);
      return finish(rate, len, (t) => level(t) * v(t));
    },
  },
  // "Uh-uh": his two soft notes, falling as his do, a sixth higher.
  cant: {
    length: 0.26,
    peak: 0.133,
    make: (rate, len) => {
      const note = (hz: number) => {
        const [o1, o2] = [osc(rate, () => hz, sine), osc(rate, () => 2 * hz, sine)];
        return (t: number) => o1(t) + 0.22 * o2(t);
      };
      const [hi, lo] = [note(392), note(294)];
      const swell = (age: number, len: number) => (age < 0 || age > len ? 0 : Math.max(0, Math.sin((Math.PI * age) / len)) ** 0.8);
      return render(rate, len, steep(rate, 2200, (t) => swell(t, 0.09) * hi(t) + swell(t - 0.11, 0.13) * lo(t), 1));
    },
  },
  // Play move: her blade rings as it sweeps, and the light leaves it with a rush.
  bolt: {
    length: 0.325,
    peak: 0.595,
    drive: 3,
    make: (rate, len) => {
      const [air, steel, low] = [sweep(rate, 0, 0.3, 1100, 4200, 301, 0.3), ring(0.012, 1175, 0.075), thud(0, 120, 0.05)];
      return finish(rate, len, (t) => Math.min(1, (len - t) / 0.03) * (2.2 * air(t) + 0.5 * steel(t) + 0.7 * low(t)));
    },
  },
  // The boss is hurt: the edge bites, a short ring over a thud.
  hit: {
    length: 0.114,
    peak: 0.846,
    drive: 5,
    make: (rate, len) => {
      const [air, steel, low] = [sweep(rate, 0, 0.06, 5200, 1800, 311, 0.12), ring(0, 880, 0.03), thud(0, 135, 0.032)];
      return finish(rate, len, (t) => Math.min(1, (len - t) / 0.02) * (2 * air(t) + 0.55 * steel(t) + 0.9 * low(t)));
    },
  },
  // One strike's cut: down, back, and the long one across, the blade singing after it.
  slash: {
    length: 0.408,
    peak: 0.719,
    drive: 3,
    make: (rate, len) => {
      const airs = [sweep(rate, 0, 0.12, 4800, 1700, 321, 0.25), sweep(rate, 0.085, 0.12, 1800, 4600, 322, 0.4), sweep(rate, 0.17, 0.22, 5200, 1100, 323, 0.25)];
      const [first, last] = [ring(0.02, 1319, 0.05), ring(0.2, 988, 0.08)];
      return finish(rate, len, (t) => Math.min(1, (len - t) / 0.04) * (2.2 * airs.reduce((sum, v) => sum + v(t), 0) + 0.3 * first(t) + 0.45 * last(t)));
    },
  },
  // Her Last Stand: she lands and drives her sword into the square. The ground shakes, the blade sings, her "hah!" on top.
  lastCrash: {
    length: 0.565,
    peak: 0.809,
    drive: 5,
    make: (rate, len) => {
      const [deep, low, air, steel] = [thud(0, 62, 0.17), thud(0.004, 118, 0.07), sweep(rate, 0, 0.34, 3600, 300, 331, 0.06), ring(0.012, 784, 0.12)];
      const v = cry(rate, glide([[0, 470], [0.05, 560], [0.16, 410]]), [() => 900, () => 1450, () => 2900], () => 0.22, 0.3, 332);
      const level = env([[0, -30], [0.02, -8], [0.05, 0], [0.11, -5], [0.17, -24], [0.2, -60]]);
      return finish(rate, len, (t) => Math.min(1, (len - t) / 0.06) * (1.1 * deep(t) + 0.7 * low(t) + 2.6 * air(t) + 0.4 * steel(t) + (t < 0.2 ? 0.8 * level(t) * v(t) : 0)));
    },
  },
  // Hurt under the blows: a short "hnh!" through her teeth.
  lastGrunt1: {
    length: 0.241,
    peak: 0.445,
    make: (rate, len) => {
      const v = cry(rate, glide([[0, 520], [0.06, 600], [0.1, 560], [0.24, 290]]), [() => 680, () => 1750, () => 2850], (t) => (t < 0.03 ? 0.6 : 0.16), 0.35, 221);
      const level = env([[0, -36], [0.03, -12], [0.06, 0], [0.1, -2], [0.15, -11], [0.2, -24], [0.241, -42]]);
      return finish(rate, len, (t) => level(t) * v(t));
    },
  },
  // Hurt worse: an "aah" that slides down as it fades.
  lastGrunt2: {
    length: 0.538,
    peak: 0.371,
    make: (rate, len) => {
      const v = cry(rate, glide([[0, 500], [0.08, 540], [0.2, 465], [0.4, 345], [0.54, 290]]), [glide([[0, 820], [0.08, 930], [0.5, 700]]), glide([[0, 1600], [0.5, 1250]]), () => 2900], (t) => 0.12 + 0.35 * Math.min(1, t / 0.5), 0.3, 231);
      const level = env([[0, -20], [0.04, -4], [0.09, 0], [0.2, -7], [0.34, -17], [0.45, -26], [0.538, -46]]);
      return finish(rate, len, (t) => level(t) * v(t));
    },
  },
  // Her fall: a long "ah" sinking to a breath, its echoes behind it, as his groan's are.
  lastGroan: {
    length: 1.766,
    peak: 0.524,
    make: (rate, len) => {
      const v = cry(rate, glide([[0, 400], [0.16, 425], [0.45, 330], [0.7, 295], [1, 235]]), [glide([[0, 800], [0.25, 860], [0.95, 560]]), glide([[0, 1400], [0.95, 1080]]), () => 2800], (t) => 0.15 + 0.55 * Math.min(1, t / 0.95), 0.3, 241);
      const level = env([[0, -22], [0.05, -3], [0.16, 0], [0.38, -4], [0.6, -10], [0.8, -19], [0.95, -32], [1.03, -60]]);
      return echo(rate, finish(rate, len, (t) => (t < 1.03 ? level(t) * v(t) : 0)), [[0.12, 0.35], [0.26, 0.2]]);
    },
  },
};

function leveled(cue: Hers, rate: number): Float32Array {
  const { length, make, peak, drive } = MADE[cue];
  const topOf = (v: Float32Array) => v.reduce((m, x) => Math.max(m, Math.abs(x)), 0) || 1;
  let raw = make(rate, length);
  if (drive) {
    const k = drive / topOf(raw);
    const round = raw.map((v) => Math.tanh(k * v));
    raw = render(rate, length, steep(rate, 14000, (t) => round[Math.min(round.length - 1, Math.round(t * rate))]!, 2));
  }
  const top = topOf(raw);
  return raw.map((v) => (v * peak * MOVE_PEAK) / top);
}

const HIS: Record<Exclude<ChampionCue, Hers>, null> = { warn: null, summon: null, appear: null, cutIn: null, leave: null, lastLeap: null, lastSlashes: null };
export const GOD_QUEEN_SOUNDS: ChampionSounds = {
  ...HIS,
  shout: (rate) => leveled("shout", rate),
  cant: (rate) => leveled("cant", rate),
  bolt: (rate) => leveled("bolt", rate),
  hit: (rate) => leveled("hit", rate),
  slash: (rate) => leveled("slash", rate),
  lastCrash: (rate) => leveled("lastCrash", rate),
  lastGrunt1: (rate) => leveled("lastGrunt1", rate),
  lastGrunt2: (rate) => leveled("lastGrunt2", rate),
  lastGroan: (rate) => leveled("lastGroan", rate),
};
