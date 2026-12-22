/**
 * The Goose's sounds (goose.ts), made here from nothing: no files, no samples. One for each of the God King's cues (champion-voices.ts
 * `ChampionCue`), as long as his and as loud (PEAK below), so each fits the moment it plays in.
 *
 * He quacks for everything (Eric, Dec 21: "just quacks, no words"). A `quack` is a reed's buzz whose pitch jumps up and sinks, through
 * three nasal resonances that open on the "wa" and shut on the "ck". Round it: his wings (`flap`), his goggles snapping down (`snap`)
 * and a soft body landing (`thump`).
 */
import { GOD_KING_WARN } from "@chessroyale/core";
import type { ChampionCue, ChampionSounds } from "./champion-voices.ts";
import { echo, falling, highpass, steep } from "./god-king-made.ts";
import { bandpass, MOVE_PEAK, noise, render, rng, type Voice } from "./synth.ts";

// ---- Building blocks. Each takes the time `t`, once per sample, in order, and works only while it sounds. ----

const TAU = 2 * Math.PI;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
interface Quack {
  at: number;
  len: number;
  /** His pitch at its top, in Hz. */
  hz: number;
  /** How far it sinks by the end, as a share of `hz` (0.7 unless given). */
  sink?: number;
  /** How rough it is, 0 to 1. */
  rasp?: number;
  /** How wide his beak opens, 0.6 (muttered) to 1.2 (at the top of his voice). */
  wide?: number;
}
function quack(rate: number, seed: number, { at, len, hz, sink = 0.7, rasp = 0.35, wide = 1 }: Quack): Voice {
  const r = rng(seed);
  const n = noise(seed + 1);
  let [phase, rough, src] = [r(), 1, 0];
  // The mouth: shut, open by a fifth of the way in, half shut again at the end.
  const open = (t: number) => {
    const k = (t - at) / len;
    return wide * (k < 0.2 ? clamp(k / 0.2) : 1 - 0.55 * clamp((k - 0.55) / 0.45) ** 1.5);
  };
  const buzz: Voice = (t) => {
    const k = (t - at) / len;
    const f = hz * (k < 0.16 ? 0.74 + 0.26 * clamp(k / 0.16) : 1 + (sink - 1) * clamp((k - 0.16) / 0.84) ** 1.3);
    phase += f / rate;
    if (phase >= 1) {
      phase -= 1;
      rough = 1 - rasp * r();
    }
    // (A reed: every harmonic nearly as strong as the first, a little more in every other cycle's.)
    let s = 0;
    for (let h = 1; h * f < 8000 && h < 34; h++) s += Math.sin(TAU * h * phase) / h ** 0.7;
    return (src = rough * s + 0.35 * rasp * n(0));
  };
  const bands = [bandpass(rate, (t) => 480 + 620 * open(t), 5, buzz), bandpass(rate, (t) => 1150 + 950 * open(t), 7, () => src), bandpass(rate, (t) => 2700 + 500 * open(t), 8, () => src)];
  return (t) => {
    const k = (t - at) / len;
    if (k < 0 || k > 1) return 0;
    const v = bands[0]!(t) + 0.8 * bands[1]!(t) + 0.35 * bands[2]!(t);
    // In fast, held, and cut off by the "ck".
    const level = Math.min(1, k / 0.1) * (k < 0.7 ? 1 - 0.25 * k : 0.825 * clamp((1 - k) / 0.3) ** 1.4);
    return Math.tanh(0.5 * v) * level;
  };
}
/** One beat of his wings at `at`: a soft push of air, its feathers rustling on top. */
function flap(rate: number, at: number, len: number, seed: number): Voice {
  const n = noise(seed);
  let raw = 0;
  const push = bandpass(rate, (t) => 700 - 420 * clamp((t - at) / len), 1.2, () => (raw = n(0)));
  const rustle = highpass(rate, 2600, () => raw);
  return (t) => {
    const k = (t - at) / len;
    if (k <= 0 || k >= 1) return 0;
    const a = push(t);
    const b = rustle(t);
    return Math.sin(Math.PI * k ** 0.6) ** 2 * (a + 0.16 * b * (0.6 + 0.4 * Math.sin(TAU * 60 * t)));
  };
}
/** His goggles' strap let go at `at`: a click, and the elastic's short twang sliding down. */
function snap(rate: number, at: number, seed: number): Voice {
  const n = noise(seed);
  const click = highpass(rate, 3000, () => n(0));
  return (t) => {
    const a = t - at;
    if (a < 0 || a > 0.12) return 0;
    const c = click(t);
    const twang = Math.sin(TAU * (620 * a + 8 * (1 - Math.exp(-a / 0.012)))) * Math.exp(-a / 0.022);
    return Math.min(1, a / 0.0005) * (1.1 * c * Math.exp(-a / 0.003) + 0.8 * twang + 0.4 * Math.sin(TAU * 1870 * a) * Math.exp(-a / 0.008));
  };
}
/** Something soft and heavy landing at `at`. */
const thump = (at: number, hz: number, tau: number): Voice => (t) => {
  const a = t - at;
  return a < 0 ? 0 : Math.min(1, a / 0.002) * Math.exp(-a / tau) * Math.sin(TAU * hz * (a + 0.02 * (1 - Math.exp(-a / 0.02))));
};
/** A puff of feathers and dust at `at`: soft noise whose top falls from `top` Hz. */
function puff(rate: number, at: number, len: number, top: number, seed: number): Voice {
  const n = noise(seed);
  const v = falling(rate, (t) => 250 + top * Math.exp(-Math.max(0, t - at) / (len * 0.28)), () => n(0), 2);
  return (t) => {
    const a = t - at;
    if (a < 0 || a > len * 2.5) return 0;
    return v(t) * Math.min(1, a / 0.006) * Math.exp(-a / (len * 0.35));
  };
}
const mix = (...vs: readonly Voice[]): Voice => (t) => {
  let s = 0;
  for (const v of vs) s += v(t);
  return s;
};
const by = (gain: number, v: Voice): Voice => (t) => gain * v(t);
/** The top of every sound: no harsher than the God King's. */
const finish = (rate: number, len: number, v: Voice) => render(rate, len, highpass(rate, 60, steep(rate, 11000, v, 2)));

// ---- The sounds ----

/** `drive`: how hard its sharpest peaks are rounded off, so a short sound is as loud as his with no higher a peak. */
type Made = { drive?: number; length: number; make: (rate: number, length: number) => Float32Array };
const MADE: Record<ChampionCue, Made> = {
  // No charges left: a deflated "quack… quuh", muttered, the second lower and sinking.
  cant: { length: 0.26, make: (rate, len) => finish(rate, len, steep(rate, 2400, mix(quack(rate, 1, { at: 0, len: 0.1, hz: 235, wide: 0.6, rasp: 0.2 }), by(0.9, quack(rate, 3, { at: 0.115, len: 0.145, hz: 185, sink: 0.55, wide: 0.55, rasp: 0.2 }))), 1)) },
  // The Last Stand's warning: four alarmed quacks, each higher.
  warn: { length: 0.43, make: (rate, len) => finish(rate, len, mix(...[0, 0.105, 0.21, 0.315].map((at, i) => by(0.8 + 0.07 * i, quack(rate, 11 + i * 2, { at, len: 0.095 + (i === 3 ? 0.02 : 0), hz: 330 + 32 * i, sink: 0.85, wide: 1.1 }))))) },
  // He's called: his goggles snap down, his wings beat faster and faster, and he winds up to one long quack.
  summon: {
    length: 1.668,
    make: (rate, len) => {
      const parts: Voice[] = [by(0.8, snap(rate, 0.03, 21)), by(0.45, quack(rate, 22, { at: 0.12, len: 0.13, hz: 250 })), by(0.55, quack(rate, 24, { at: 0.4, len: 0.13, hz: 275 }))];
      let [at, gap, i] = [0.1, 0.2, 0];
      while (at < 1.45) {
        parts.push(by(1.1 + 1.1 * (at / len), flap(rate, at, gap * 1.1, 30 + i)));
        at += gap;
        gap = Math.max(0.085, gap * 0.9);
        i++;
      }
      parts.push(by(0.65, quack(rate, 60, { at: 0.64, len: 0.12, hz: 300 })), by(0.75, quack(rate, 62, { at: 0.83, len: 0.11, hz: 325 })), by(0.85, quack(rate, 64, { at: 0.99, len: 0.1, hz: 350 })), quack(rate, 66, { at: 1.13, len: 0.5, hz: 395, sink: 0.82, wide: 1.2, rasp: 0.5 }));
      return finish(rate, len, mix(...parts));
    },
  },
  // He's there: two beats of his wings, his feet slapping down, and a pleased "quack!".
  appear: { drive: 1.6, length: 0.516, make: (rate, len) => finish(rate, len, mix(by(2, flap(rate, 0, 0.14, 41)), by(1.8, flap(rate, 0.13, 0.13, 42)), by(0.6, thump(0.2, 130, 0.04)), by(0.5, thump(0.25, 150, 0.035)), by(1.4, puff(rate, 0.2, 0.2, 3000, 43)), by(0.8, quack(rate, 44, { at: 0.3, len: 0.19, hz: 315 })))) },
  // "Quack-quack-QUACK!"
  shout: { length: 0.32, make: (rate, len) => finish(rate, len, mix(by(0.7, quack(rate, 51, { at: 0, len: 0.082, hz: 300, sink: 0.85 })), by(0.78, quack(rate, 53, { at: 0.088, len: 0.082, hz: 325, sink: 0.85 })), quack(rate, 55, { at: 0.176, len: 0.142, hz: 400, sink: 0.72, wide: 1.2, rasp: 0.5 }))) },
  // The bolt leaves: one great honk thrown out with it, the air cracking.
  bolt: { drive: 4, length: 0.325, make: (rate, len) => finish(rate, len, mix(by(1.6, puff(rate, 0.002, 0.14, 7000, 61)), by(0.6, thump(0.004, 120, 0.05)), quack(rate, 62, { at: 0, len: 0.31, hz: 420, sink: 0.6, wide: 1.2, rasp: 0.6 }))) },
  // The boss is hurt: a peck.
  hit: { drive: 6, length: 0.114, make: (rate, len) => finish(rate, len, mix(by(0.9, snap(rate, 0, 71)), by(0.9, thump(0, 190, 0.028)), by(2.4, puff(rate, 0, 0.09, 6000, 72)))) },
  // One strike's flurry: a jab, a slap of his wing and a jab, quacking all the while.
  slash: {
    drive: 4,
    length: 0.408,
    make: (rate, len) =>
      finish(rate, len, mix(by(0.9, quack(rate, 81, { at: 0, len: 0.1, hz: 360, rasp: 0.6 })), by(1.6, flap(rate, 0.02, 0.1, 83)), by(0.7, thump(0.1, 170, 0.03)), by(2, flap(rate, 0.1, 0.12, 84)), by(0.9, quack(rate, 85, { at: 0.13, len: 0.09, hz: 335, rasp: 0.6 })), by(0.5, thump(0.23, 160, 0.03)), quack(rate, 87, { at: 0.24, len: 0.16, hz: 385, sink: 0.65, rasp: 0.6, wide: 1.15 }))),
  },
  // His banner: his goggles snap down, and a proud "quaaack!".
  cutIn: { drive: 3, length: 0.47, make: (rate, len) => finish(rate, len, mix(by(1.2, flap(rate, 0, 0.13, 91)), by(1.1, snap(rate, 0.1, 92)), quack(rate, 93, { at: 0.17, len: 0.29, hz: 345, sink: 0.8, wide: 1.15 }))) },
  // He's gone: his wings beating away, a last quack over his shoulder.
  leave: { drive: 1.8, length: 0.912, make: (rate, len) => finish(rate, len, mix(by(1.6, puff(rate, 0, 0.3, 3200, 101)), ...[0, 0.13, 0.26, 0.4, 0.55, 0.71].map((at, i) => by(2.2 - 0.32 * i, flap(rate, at, 0.14, 102 + i))), by(0.7, quack(rate, 110, { at: 0.1, len: 0.14, hz: 300 })), by(0.36, quack(rate, 112, { at: 0.48, len: 0.13, hz: 285 })))) },
  // The Last Stand's leap: his feet slap the ground, his wings catch the air, and he goes up quacking.
  lastLeap: { drive: 1.8, length: 0.75, make: (rate, len) => finish(rate, len, mix(by(0.5, thump(0.02, 140, 0.04)), by(0.6, thump(0.1, 150, 0.04)), ...[0.1, 0.22, 0.34, 0.46, 0.58].map((at, i) => by(1.9 - 0.1 * i, flap(rate, at, 0.13, 113 + i))), ...[0.16, 0.3, 0.44].map((at, i) => by(0.6 + 0.12 * i, quack(rate, 121 + 2 * i, { at, len: i === 2 ? 0.27 : 0.11, hz: 300 + 48 * i, sink: 0.9, wide: 1.1 }))))) },
  // He lands on the square, flat: a heavy flop, feathers everywhere, and the "quack!" it knocks out of him.
  lastCrash: { drive: 6, length: 0.565, make: (rate, len) => finish(rate, len, mix(thump(0, 78, 0.14), by(3, puff(rate, 0, 0.16, 7000, 131)), by(0.55, quack(rate, 132, { at: 0.035, len: 0.17, hz: 430, sink: 0.55, rasp: 0.6 })), by(1.4, puff(rate, 0.12, 0.5, 2000, 134)))) },
  // The 25 blows, one every 80 ms, on feathers, and he quacks back at every other one.
  lastSlashes: {
    drive: 3,
    length: 2.079,
    make: (rate, len) => {
      const r = rng(141);
      const parts: Voice[] = [];
      for (let k = 0; k < 25; k++) {
        const at = k * 0.08 + 0.004;
        parts.push(by(k % 3 ? 0.6 : 0.85, thump(at, 135 + 60 * r(), 0.022)), by(k % 3 ? 1.5 : 2.1, puff(rate, at, 0.07, 5200, 142 + k)));
        if (k % 2 === 0) parts.push(by(0.75 + 0.2 * r(), quack(rate, 180 + 2 * k, { at: at + 0.012, len: 0.095 + 0.04 * r(), hz: 290 + 130 * r(), sink: 0.75, rasp: 0.55, wide: 1.1 })));
      }
      return finish(rate, len, mix(...parts));
    },
  },
  // Hurt under the blows: a short, squashed quack.
  lastGrunt1: { length: 0.241, make: (rate, len) => finish(rate, len, quack(rate, 171, { at: 0, len: 0.23, hz: 345, sink: 0.55, rasp: 0.75, wide: 0.8 })) },
  // Hurt worse: a long one that cracks and sinks.
  lastGrunt2: { length: 0.538, make: (rate, len) => finish(rate, len, mix(quack(rate, 181, { at: 0, len: 0.13, hz: 400, sink: 0.8, rasp: 0.6 }), by(0.95, quack(rate, 183, { at: 0.115, len: 0.41, hz: 335, sink: 0.42, rasp: 0.8, wide: 0.95 })))) },
  // He falls: a last long quack letting all its air out, a flop, feathers, and one tiny quack from the ground.
  lastGroan: {
    length: 1.766,
    make: (rate, len) => echo(rate, finish(rate, len, mix(quack(rate, 191, { at: 0, len: 0.86, hz: 330, sink: 0.33, rasp: 0.6, wide: 0.95 }), by(0.55, thump(0.8, 95, 0.09)), by(1.6, puff(rate, 0.8, 0.4, 3000, 193)), by(0.3, quack(rate, 194, { at: 1.22, len: 0.16, hz: 215, sink: 0.6, wide: 0.6, rasp: 0.3 })))), [[0.13, 0.22], [0.27, 0.1]]),
  },
};

/**
 * Each one's peak as a share of a move's (synth.ts MOVE_PEAK), set by measuring: its loudest 30 ms as the ear weighs it (A-weighting)
 * matches the God King's sound for the same cue, at the level the game plays his.
 */
const PEAK: Record<ChampionCue, number> = {
  cant: 0.12, warn: 0.219, summon: 0.419, appear: 0.252, shout: 0.479, bolt: 0.529, hit: 0.782, slash: 0.558, cutIn: 0.586, leave: 0.423,
  lastLeap: 0.521, lastCrash: 0.973, lastSlashes: 0.693, lastGrunt1: 0.534, lastGrunt2: 0.491, lastGroan: 0.706,
};

function leveled(cue: ChampionCue, rate: number): Float32Array {
  const { length, make, drive } = MADE[cue];
  let raw = make(rate, length);
  const topOf = () => raw.reduce((top, v) => Math.max(top, Math.abs(v)), 0);
  if (drive) {
    const k = drive / (topOf() || 1);
    const round = raw.map((v) => Math.tanh(k * v));
    raw = render(rate, round.length / rate, steep(rate, 11000, (t) => round[Math.min(round.length - 1, Math.round(t * rate))]!, 2));
  }
  const top = topOf();
  const gain = top > 0 ? (PEAK[cue] * MOVE_PEAK * (cue === "warn" ? GOD_KING_WARN.level : 1)) / top : 0;
  return raw.map((v) => v * gain);
}

export const GOOSE_SOUNDS = Object.fromEntries((Object.keys(MADE) as ChampionCue[]).map((cue) => [cue, (rate: number) => leveled(cue, rate)])) as ChampionSounds;
