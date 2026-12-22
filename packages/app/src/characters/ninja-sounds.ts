/**
 * The Ninja's sounds (ninja.ts), made here from nothing: no files, no samples. One for each of the God King's cues (champion-voices.ts
 * `ChampionCue`), as long as his and as loud (PEAK below), so each fits the moment it plays in.
 *
 * They're built from five things: the nunchucks' sticks knocking (`clack`: a hard block's few ringing tones, each dying in a few
 * hundredths of a second), the air as they swing (`swish`), steel ringing (`steel`), a deep drum (`drum`), and his voice (`cry`: a throat's buzz and breath
 * through three resonances that move as a mouth does, so "hyah" is a breath, an "ee" and an open "ah").
 */
import { GOD_KING_WARN } from "@chessroyale/core";
import type { ChampionCue, ChampionSounds } from "./champion-voices.ts";
import { echo, env, falling, glide, highpass, steep } from "./god-king-made.ts";
import { bandpass, MOVE_PEAK, noise, render, rng, type Voice } from "./synth.ts";

// ---- Building blocks. Each takes the time `t`; the ones with a filter or noise in them are called once per sample, in order. ----

const TAU = 2 * Math.PI;
/** Two hard sticks knocking at `at`: tones at `hz` and above it, a click in front. */
function clack(rate: number, at: number, hz: number, seed: number, ring = 1): Voice {
  const n = noise(seed);
  const click = highpass(rate, 2500, () => n(0));
  return (t) => {
    const a = t - at;
    const c = click(t);
    if (a < 0 || a > 0.25 * ring) return 0;
    const on = Math.min(1, a / 0.0006);
    const tone = (k: number, g: number, tau: number) => g * Math.sin(TAU * hz * k * a) * Math.exp(-a / (tau * ring));
    return on * (tone(1, 1, 0.02) + tone(2.41, 0.55, 0.011) + tone(4.12, 0.3, 0.006) + 0.7 * c * Math.exp(-a / 0.0025));
  };
}
/** Steel ringing at `at`: a blade's three high tones, none in tune with the others, dying over `tau` seconds. */
const steel = (at: number, hz: number, tau: number): Voice => (t) => {
  const a = t - at;
  if (a < 0) return 0;
  const tone = (k: number, g: number, d: number) => g * Math.sin(TAU * hz * k * a) * Math.exp(-a / (tau * d));
  return Math.min(1, a / 0.001) * (tone(1, 1, 1) + tone(1.53, 0.6, 0.7) + tone(2.18, 0.35, 0.4));
};
/** Air cut by a stick or a blade from `at` for `len`: a rush swelling to its loudest `peak` of the way in, its pitch going `from` to `to` Hz. */
export function swish(rate: number, at: number, len: number, from: number, to: number, seed: number, peak = 0.4): Voice {
  const n = noise(seed);
  const k = (t: number) => Math.max(0, Math.min(1, (t - at) / len));
  const band = bandpass(rate, (t) => from * (to / from) ** k(t), 1.6, () => n(0));
  return (t) => {
    const v = band(t);
    const x = k(t);
    if (x <= 0 || x >= 1) return 0;
    const swell = x < peak ? x / peak : (1 - x) / (1 - peak);
    return v * swell * swell * (3 - 2 * swell);
  };
}
/** A deep drum at `at`, its skin falling to `hz`. */
export const drum = (at: number, hz: number, tau: number): Voice => (t) => {
  const a = t - at;
  if (a < 0) return 0;
  // (The pitch falls from about twice `hz`: its phase, worked out whole.)
  const phase = hz * (a + 1.1 * 0.022 * (1 - Math.exp(-a / 0.022)));
  return Math.min(1, a / 0.002) * Math.exp(-a / tau) * (Math.sin(TAU * phase) + 0.25 * Math.sin(TAU * 1.59 * phase) * Math.exp(-a / 0.03));
};
/** A puff of smoke at `at`: soft noise whose top falls from `top` Hz. */
export function puff(rate: number, at: number, len: number, top: number, seed: number): Voice {
  const n = noise(seed);
  const v = falling(rate, (t) => 250 + top * Math.exp(-Math.max(0, t - at) / (len * 0.28)), () => n(0), 2);
  return (t) => {
    const x = v(t);
    const a = t - at;
    return a < 0 ? 0 : x * Math.min(1, a / 0.008) * Math.exp(-a / (len * 0.35));
  };
}
/**
 * His voice: a buzz at `f0(t)` with a throat's roughness (`rasp`) and breath (`air(t)`, 0 to 1), through three resonances whose
 * places `mouth` gives in Hz at `t`: an "ee" is about 300, 2300 and 3000, an "ah" 800, 1250 and 2600.
 */
export function cry(rate: number, f0: (t: number) => number, mouth: readonly [(t: number) => number, (t: number) => number, (t: number) => number], air: (t: number) => number, rasp: number, seed: number): Voice {
  const r = rng(seed);
  const n = noise(seed + 1);
  let [phase, rough, bend] = [0, 1, 0];
  let src = 0;
  const buzz: Voice = (t) => {
    const f = f0(t) * (1 + bend);
    phase += f / rate;
    if (phase >= 1) {
      phase -= 1;
      rough = 1 - rasp * r();
      bend = (r() - 0.5) * 0.04;
    }
    let s = 0;
    for (let k = 1; k * f < 9000 && k < 40; k++) s += Math.sin(TAU * k * phase) / k ** 1.25;
    const a = air(t);
    return (src = (1 - a) * rough * s + a * 1.3 * n(0));
  };
  const bands = [bandpass(rate, mouth[0], 5, buzz), bandpass(rate, mouth[1], 8, () => src), bandpass(rate, mouth[2], 10, () => src)];
  return (t) => Math.tanh(1.6 * (bands[0]!(t) + 0.75 * bands[1]!(t) + 0.4 * bands[2]!(t))) / 1.6;
}
export const mix = (...vs: readonly Voice[]): Voice => (t) => {
  let s = 0;
  for (const v of vs) s += v(t);
  return s;
};
export const at = (gain: number, v: Voice): Voice => (t) => gain * v(t);
/** The top of every sound: no harsher than the God King's. */
export const finish = (rate: number, len: number, v: Voice) => render(rate, len, highpass(rate, 35, steep(rate, 14000, v, 2)));

// ---- The sounds ----

/** `drive`: how hard its sharpest peaks are rounded off, so a short knock is as loud as his with no higher a peak. */
export type Made = { drive?: number; length: number; make: (rate: number, length: number) => Float32Array };
const MADE: Record<ChampionCue, Made> = {
  // No charges left: two soft knocks on a hollow block, the second lower.
  cant: {
    length: 0.26,
    make: (rate, len) => {
      const knock = (t: number, on: number, hz: number) => {
        const a = t - on;
        return a < 0 ? 0 : Math.min(1, a / 0.004) * (Math.sin(TAU * hz * a) + 0.18 * Math.sin(TAU * hz * 2.8 * a) * Math.exp(-a / 0.012)) * Math.exp(-a / 0.035);
      };
      return render(rate, len, (t) => knock(t, 0, 415) + 0.9 * knock(t, 0.12, 311));
    },
  },
  // The Last Stand's warning: four quick strikes of the wooden clappers, each closer and higher, over a drum.
  warn: {
    length: 0.43,
    make: (rate, len) => finish(rate, len, mix(at(0.55, clack(rate, 0, 1050, 1)), at(0.6, clack(rate, 0.125, 1050, 2)), at(0.75, clack(rate, 0.23, 1180, 3)), clack(rate, 0.32, 1320, 4, 1.4), at(0.7, drum(0, 95, 0.09)))),
  },
  // He's called: the nunchucks start to turn, faster and higher, over a drum that quickens with them, to one last whirl.
  summon: {
    length: 1.668,
    make: (rate, len) => {
      const parts: Voice[] = [];
      let [t0, gap, i] = [0, 0.27, 0];
      while (t0 + gap * 1.1 < len) {
        const k = t0 / len;
        parts.push(at(0.3 + 0.7 * k, swish(rate, t0, gap * 1.25, 500 + 1500 * k, 1100 + 4200 * k, 20 + i, 0.55)));
        if (i % 2 === 0) parts.push(at(0.55 - 0.25 * k, drum(t0, 82 + 30 * k, 0.1)));
        t0 += gap;
        gap = Math.max(0.07, gap * 0.86);
        i++;
      }
      const hum = (t: number) => 0.1 * (t / len) ** 2 * (Math.sin(TAU * (110 * t + (90 * t * t) / len)) + 0.5 * Math.sin(TAU * (220 * t + (180 * t * t) / len)));
      return finish(rate, len, mix(...parts, hum));
    },
  },
  // He's there: a puff of smoke, and the sticks knocked together twice as he lands in it.
  appear: { drive: 2, length: 0.516, make: (rate, len) => finish(rate, len, mix(at(2.4, puff(rate, 0, 0.42, 4600, 41)), at(0.5, drum(0.005, 88, 0.07)), at(0.5, clack(rate, 0.15, 980, 42)), at(0.62, clack(rate, 0.25, 1240, 43)))) },
  // "Hyah!": a breath, a quick "ee" opening to a hard "ah", cut off short.
  shout: {
    length: 0.32,
    make: (rate, len) => {
      const open = (from: number, to: number) => (t: number) => from + (to - from) * Math.max(0, Math.min(1, (t - 0.045) / 0.055));
      const v = cry(rate, glide([[0, 250], [0.05, 290], [0.11, 390], [0.2, 360], [0.32, 230]]), [open(310, 860), open(2350, 1320), open(3000, 2650)], (t) => (t < 0.035 ? 1 : t < 0.06 ? 1 - ((t - 0.035) / 0.025) * 0.88 : t > 0.24 ? 0.12 + (t - 0.24) * 5 : 0.12), 0.3, 51);
      const level = env([[0, -26], [0.03, -15], [0.06, -8], [0.1, 0], [0.18, -1], [0.23, -6], [0.27, -16], [0.32, -36]]);
      return finish(rate, len, (t) => level(t) * v(t));
    },
  },
  // His three throwing stars (ninja-fx.tsx, each 45 ms after the last): a thin whistle as each flies, a knock and a ring of steel as it sticks.
  bolt: { drive: 2.5, length: 0.325, make: (rate, len) => finish(rate, len, mix(...[0, 0.045, 0.09].flatMap((t0, i) => [at(1.5, swish(rate, t0, 0.13, 2600 + 300 * i, 5200 + 500 * i, 61 + i, 0.6)), at(0.8, clack(rate, t0 + 0.12, 560 + 90 * i, 64 + i)), at(0.3, steel(t0 + 0.12, 3300 + 420 * i, 0.04))]))) },
  // The boss is hurt: a stick landing, wood over a thump.
  hit: { drive: 5, length: 0.114, make: (rate, len) => finish(rate, len, mix(clack(rate, 0, 640, 71, 1.5), at(0.6, drum(0, 130, 0.03)), at(3, puff(rate, 0, 0.09, 7000, 72)))) },
  // One cut: the blade's keen rush across, falling, and its steel ringing on behind it.
  slash: {
    drive: 2.5,
    length: 0.408,
    make: (rate, len) => finish(rate, len, mix(at(1.6, swish(rate, 0, 0.14, 6200, 1700, 81, 0.25)), at(0.9, swish(rate, 0.02, 0.22, 2600, 700, 83, 0.2)), at(0.34, steel(0.035, 2650, 0.1)), at(0.35, drum(0.03, 120, 0.04)))),
  },
  // His banner: a whirl rising into it, then the sticks caught with a double knock, the chain ringing.
  cutIn: {
    drive: 2,
    length: 0.47,
    make: (rate, len) => {
      const chain = (t: number) => {
        const a = t - 0.21;
        return a < 0 ? 0 : 0.16 * Math.exp(-a / 0.07) * (Math.sin(TAU * 3170 * a) + 0.7 * Math.sin(TAU * 4390 * a) + 0.5 * Math.sin(TAU * 5230 * a)) * (0.6 + 0.4 * Math.sin(TAU * 31 * a));
      };
      return finish(rate, len, mix(at(0.6, swish(rate, 0, 0.12, 900, 2600, 91, 0.6)), at(0.9, swish(rate, 0.08, 0.15, 1300, 5200, 92, 0.75)), clack(rate, 0.205, 900, 93), at(0.7, clack(rate, 0.275, 1180, 94)), chain));
    },
  },
  // He's gone: a puff of smoke, and a whirl of air dying away behind it.
  leave: {
    drive: 3,
    length: 0.912,
    make: (rate, len) => finish(rate, len, mix(at(3, puff(rate, 0, 0.6, 4200, 101)), at(0.3, drum(0, 90, 0.07)), ...[0.12, 0.24, 0.38, 0.55].map((t0, i) => at(0.5 - 0.1 * i, swish(rate, t0, 0.2 + 0.03 * i, 2600 - 450 * i, 900 - 130 * i, 102 + i, 0.4))))),
  },
  // The Last Stand's leap: a spring off the ground, then his somersault, his clothes beating the air at each turn, higher as he goes.
  lastLeap: {
    drive: 2.5,
    length: 0.75,
    make: (rate, len) => finish(rate, len, mix(at(0.6, drum(0.09, 105, 0.08)), swish(rate, 0.08, 0.26, 500, 2800, 111, 0.35), ...[0.24, 0.33, 0.42, 0.51].map((t0, i) => at(0.95 - 0.12 * i, swish(rate, t0, 0.12, 900 + 260 * i, 1900 + 420 * i, 112 + i, 0.4))), at(0.35, swish(rate, 0.58, 0.16, 3400, 1400, 117, 0.2)))),
  },
  // He lands on the square: one great drum, a hand slapped on the board, dust.
  lastCrash: { drive: 7, length: 0.565, make: (rate, len) => finish(rate, len, mix(drum(0, 72, 0.17), at(4, puff(rate, 0, 0.14, 8000, 121)), at(0.7, clack(rate, 0.002, 420, 122, 1.8)), at(2, puff(rate, 0.05, 0.6, 2200, 123)))) },
  // The 25 blows, one every 80 ms, each turned aside by the whirling sticks: a knock at its own pitch, the wheel's air under them all.
  lastSlashes: {
    drive: 2,
    length: 2.079,
    make: (rate, len) => {
      const r = rng(131);
      // (Only the last three can still be heard, so only they're worked out.)
      const blows = Array.from({ length: 25 }, (_, k) => ({ gain: k % 3 ? 0.62 + 0.2 * r() : 1, hz: 700 + 620 * r() }));
      const click = highpass(rate, 2500, noise(133));
      const blow = (t: number) => {
        const c = click(t);
        let s = 0;
        for (let k = Math.max(0, Math.floor(t / 0.08) - 2); k < 25 && k * 0.08 + 0.004 <= t; k++) {
          const a = t - k * 0.08 - 0.004;
          const { gain, hz } = blows[k]!;
          const tone = (m: number, g: number, tau: number) => g * Math.sin(TAU * hz * m * a) * Math.exp(-a / tau);
          s += gain * Math.min(1, a / 0.0006) * (tone(1, 1, 0.016) + tone(2.41, 0.55, 0.009) + tone(4.12, 0.3, 0.005) + 0.7 * c * Math.exp(-a / 0.0025) + 0.3 * Math.sin(TAU * 130 * a) * Math.exp(-a / 0.025));
        }
        return s;
      };
      const n = noise(160);
      const air = bandpass(rate, (t) => 1500 + 900 * Math.sin(TAU * 12.5 * t), 1.4, () => n(0));
      const wheel = (t: number) => 0.35 * air(t) * (0.55 + 0.45 * Math.sin(TAU * 12.5 * t));
      const level = env([[0, 0], [1.93, 0], [len, -36]]);
      return finish(rate, len, (t) => level(t) * (blow(t) + wheel(t)));
    },
  },
  // Hurt under the blows: "hngh", through his teeth.
  lastGrunt1: {
    length: 0.241,
    make: (rate, len) => {
      const v = cry(rate, glide([[0, 260], [0.05, 330], [0.12, 290], [0.24, 170]]), [() => 480, () => 1650, () => 2500], (t) => (t < 0.03 ? 0.8 : 0.22), 0.55, 171);
      const level = env([[0, -30], [0.03, -8], [0.06, 0], [0.11, -2], [0.16, -12], [0.241, -40]]);
      return finish(rate, len, (t) => level(t) * v(t));
    },
  },
  // Hurt worse: an "aagh" that sinks.
  lastGrunt2: {
    length: 0.538,
    make: (rate, len) => {
      const v = cry(rate, glide([[0, 300], [0.07, 350], [0.2, 300], [0.4, 215], [0.54, 165]]), [glide([[0, 640], [0.08, 820], [0.45, 600]]), glide([[0, 1500], [0.1, 1280], [0.45, 1080]]), () => 2600], (t) => 0.16 + 0.3 * Math.min(1, t / 0.5), 0.5, 181);
      const level = env([[0, -24], [0.04, -4], [0.09, 0], [0.2, -5], [0.34, -14], [0.45, -24], [0.538, -44]]);
      return finish(rate, len, (t) => level(t) * v(t));
    },
  },
  // He falls: a long breath out, sinking, its echo behind it, and the nunchucks dropping to the board and rolling still.
  lastGroan: {
    length: 1.766,
    make: (rate, len) => {
      const v = cry(rate, glide([[0, 235], [0.15, 250], [0.5, 185], [0.9, 130]]), [glide([[0, 700], [0.3, 760], [0.9, 480]]), glide([[0, 1250], [0.9, 950]]), () => 2450], (t) => 0.2 + 0.6 * Math.min(1, t / 0.9), 0.5, 191);
      const level = env([[0, -22], [0.06, -2], [0.18, 0], [0.4, -6], [0.65, -14], [0.9, -30], [1, -60]]);
      const drop = mix(...([[0.72, 820, 0.5], [0.83, 1010, 0.34], [0.9, 760, 0.24], [0.945, 1080, 0.16], [0.975, 900, 0.1]] as const).map(([t0, hz, g], i) => at(g, clack(rate, t0, hz, 192 + i))));
      return echo(rate, finish(rate, len, (t) => (t < 1 ? level(t) * v(t) : 0) + drop(t)), [[0.13, 0.3], [0.27, 0.16]]);
    },
  },
};

/**
 * Each one's peak as a share of a move's (synth.ts MOVE_PEAK), set by measuring: its loudest 30 ms as the ear weighs it (A-weighting)
 * matches the God King's sound for the same cue, at the level the game plays his.
 */
const PEAK: Record<ChampionCue, number> = {
  cant: 0.186, warn: 0.319, summon: 0.474, appear: 0.31, shout: 0.354, bolt: 0.858, hit: 0.759, slash: 0.71, cutIn: 0.83, leave: 0.372,
  lastLeap: 0.503, lastCrash: 0.918, lastSlashes: 0.924, lastGrunt1: 0.529, lastGrunt2: 0.403, lastGroan: 0.632,
};

/** One of a champion's sounds, made and set to its peak. */
export function leveled(cue: ChampionCue, { length, make, drive }: Made, peak: number, rate: number): Float32Array {
  let raw = make(rate, length);
  const topOf = () => raw.reduce((top, v) => Math.max(top, Math.abs(v)), 0);
  if (drive) {
    const k = drive / (topOf() || 1);
    const round = raw.map((v) => Math.tanh(k * v));
    raw = render(rate, round.length / rate, steep(rate, 14000, (t) => round[Math.min(round.length - 1, Math.round(t * rate))]!, 2));
  }
  const top = topOf();
  const gain = top > 0 ? (peak * MOVE_PEAK * (cue === "warn" ? GOD_KING_WARN.level : 1)) / top : 0;
  return raw.map((v) => v * gain);
}

export const NINJA_SOUNDS = Object.fromEntries((Object.keys(MADE) as ChampionCue[]).map((cue) => [cue, (rate: number) => leveled(cue, MADE[cue], PEAK[cue], rate)])) as ChampionSounds;
