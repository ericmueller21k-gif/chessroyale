/**
 * The God Queen's sounds (god-queen.ts), made here from nothing: her voice, wherever the God King's is heard (the shout as she raises
 * her sword, the "can't", her Last Stand's grunts and her fall). Each is as long as his and as loud (`peak`, set by measuring: her
 * loudest 30 ms as the ear weighs it, A-weighting, matches his). The sword, the thunder, the banner and the rest are his own (null).
 */
import type { ChampionCue, ChampionSounds } from "./champion-voices.ts";
import { echo, env, glide, highpass, steep } from "./god-king-made.ts";
import { cry } from "./ninja-sounds.ts";
import { MOVE_PEAK, osc, render, sine, type Voice } from "./synth.ts";

type Voiced = "shout" | "cant" | "lastGrunt1" | "lastGrunt2" | "lastGroan";
const finish = (rate: number, len: number, v: Voice) => render(rate, len, highpass(rate, 120, steep(rate, 15000, v, 2)));

/** Each voiced sound's length (s), its peak as a share of a move's (synth.ts MOVE_PEAK) and how it's made. */
const MADE: Record<Voiced, { length: number; peak: number; make: (rate: number, length: number) => Float32Array }> = {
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

function leveled(cue: Voiced, rate: number): Float32Array {
  const { length, make, peak } = MADE[cue];
  const raw = make(rate, length);
  const top = raw.reduce((m, v) => Math.max(m, Math.abs(v)), 0) || 1;
  return raw.map((v) => (v * peak * MOVE_PEAK) / top);
}

const HIS: Record<Exclude<ChampionCue, Voiced>, null> = { warn: null, summon: null, appear: null, bolt: null, hit: null, slash: null, cutIn: null, leave: null, lastLeap: null, lastCrash: null, lastSlashes: null };
export const GOD_QUEEN_SOUNDS: ChampionSounds = {
  ...HIS,
  shout: (rate) => leveled("shout", rate),
  cant: (rate) => leveled("cant", rate),
  lastGrunt1: (rate) => leveled("lastGrunt1", rate),
  lastGrunt2: (rate) => leveled("lastGrunt2", rate),
  lastGroan: (rate) => leveled("lastGroan", rate),
};
