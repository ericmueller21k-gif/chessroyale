/**
 * The Storm Wizard's sounds (storm-wizard.ts), made here from nothing: no files, no samples. One for each of the God King's cues
 * (champion-voices.ts `ChampionCue`), as long as his and as loud (PEAK below), so each fits the moment it plays in.
 *
 * They're built from his storm: thunder (`clap`: a tearing crack; `rumble`: the roll after it), electricity (`crackle`: a hum that spits),
 * wind (`gale`: air that whistles as it rises), and his voice, a deep old man's grunts with no words in them (`grunt`: ninja-sounds.ts's `cry`).
 */
import { at, finish, leveled, type Made, mix } from "./champion-made.ts";
import type { ChampionCue, ChampionSounds } from "./champion-voices.ts";
import { echo, env, falling, highpass } from "./god-king-made.ts";
import { cry, drum, puff, swish } from "./ninja-sounds.ts";
import { bandpass, noise, rng, type Voice } from "./synth.ts";

// ---- Building blocks. Each takes the time `t` and is called once per sample, in order. ----

const TAU = 2 * Math.PI;
/** Lightning close by, at `t0`: the air tearing, a handful of cracks within `len`, each duller than the one before. */
function clap(rate: number, t0: number, len: number, seed: number): Voice {
  const r = rng(seed);
  const tears = Array.from({ length: 7 }, (_, i) => ({ t: t0 + (i ? len * (0.08 + 0.9 * r()) * (i / 7) : 0), g: i ? 0.35 + 0.5 * r() : 1 }));
  const n = noise(seed + 1);
  const v = falling(rate, (t) => 900 + 9000 * Math.exp(-Math.max(0, t - t0) / (len * 0.45)), () => n(0), 1);
  return (t) => {
    const x = v(t);
    let g = 0;
    for (const c of tears) if (t >= c.t) g += c.g * Math.min(1, (t - c.t) / 0.0008) * Math.exp(-(t - c.t) / (0.012 + len * 0.06));
    return x * g;
  };
}
/** Thunder rolling away from `t0`: low noise that swells and sinks as it goes, its top falling from `top` Hz. */
function rumble(rate: number, t0: number, len: number, top: number, seed: number): Voice {
  const n = noise(seed);
  const r = rng(seed + 3);
  const rolls = Array.from({ length: 5 }, (_, i) => ({ at: (i + 0.6 * r()) / 5, g: 0.5 + 0.5 * r() }));
  const low = falling(rate, (t) => 60 + top * Math.exp(-Math.max(0, t - t0) / (len * 0.4)), () => n(0), 2);
  return (t) => {
    const v = low(t);
    const x = (t - t0) / len;
    if (x < 0 || x > 1) return 0;
    let g = 0.35;
    for (const k of rolls) g += k.g * Math.exp(-(((x - k.at) / 0.09) ** 2));
    return v * g * Math.min(1, x / 0.02) * (1 - x) ** 1.4;
  };
}
/** Electricity from `t0` for `len`: a hum at `hz` with a hard edge, spitting `rush` times a second. */
function crackle(rate: number, t0: number, len: number, hz: (x: number) => number, rush: number, seed: number): Voice {
  const r = rng(seed);
  const n = noise(seed + 1);
  const spit = highpass(rate, 1800, () => n(0));
  let [phase, pop] = [0, 0];
  return (t) => {
    const s = spit(t);
    const x = (t - t0) / len;
    if (x < 0 || x > 1) return 0;
    phase += hz(x) / rate;
    if (r() < rush / rate) pop = 0.5 + 0.5 * r();
    pop *= Math.exp(-1 / (0.0035 * rate));
    const w = phase % 1;
    // (A narrow pulse each turn, softened: the buzz of a wire.)
    const buzz = Math.exp(-w * 14) - 0.07 + 0.35 * Math.sin(TAU * 2 * phase);
    return (0.55 * buzz * (0.6 + 0.4 * pop) + 1.1 * s * pop) * Math.min(1, x / 0.03) * Math.min(1, (1 - x) / 0.12);
  };
}
/** Wind from `t0` for `len`, its whistle going through `hz`: `peak`, how far in it's loudest. */
function gale(rate: number, t0: number, len: number, hz: readonly number[], seed: number, peak = 0.5): Voice {
  const n = noise(seed);
  const x = (t: number) => Math.max(0, Math.min(1, (t - t0) / len));
  const pitch = (t: number) => {
    const p = x(t) * (hz.length - 1);
    const i = Math.min(hz.length - 2, Math.floor(p));
    return hz[i]! * (hz[i + 1]! / hz[i]!) ** (p - i) * (1 + 0.06 * Math.sin(TAU * 5.3 * t + seed));
  };
  const src: Voice = () => n(0);
  const [body, whistle] = [bandpass(rate, pitch, 1.3, src), bandpass(rate, (t) => 2.02 * pitch(t), 9, () => n(0))];
  return (t) => {
    const v = 0.8 * body(t) + 0.4 * whistle(t);
    const k = x(t);
    if (k <= 0 || k >= 1) return 0;
    const g = k < peak ? k / peak : (1 - k) / (1 - peak);
    return v * g * g * (3 - 2 * g);
  };
}
/** Where an old man's mouth puts a voice's three resonances, in Hz. */
const MOUTH = { hm: [270, 760, 2050], oh: [440, 820, 2150], ah: [640, 1060, 2250], eh: [500, 1480, 2250] } as const;
type Mouth = keyof typeof MOUTH;
/** His voice from `t0` for `len`, its pitch through `hz`, his mouth from one shape to another. */
function grunt(rate: number, t0: number, len: number, hz: readonly number[], from: Mouth, to: Mouth, seed: number, { rasp = 0.55, air = 0.14, tail = 0.45 } = {}): Voice {
  const x = (t: number) => Math.max(0, Math.min(1, (t - t0) / len));
  const f0 = (t: number) => {
    const p = x(t) * (hz.length - 1);
    const i = Math.min(hz.length - 2, Math.floor(p));
    // (A little shake in it: he's old.)
    return hz[i]! * (hz[i + 1]! / hz[i]!) ** (p - i) * (1 + 0.018 * Math.sin(TAU * 6.4 * t));
  };
  const move = (n: 0 | 1 | 2) => (t: number) => MOUTH[from][n] + (MOUTH[to][n] - MOUTH[from][n]) * Math.min(1, x(t) * 1.7);
  const voice = cry(rate, f0, [move(0), move(1), move(2)], () => air, rasp, seed);
  return (t) => {
    if (t < t0 || t > t0 + len) return 0;
    const g = Math.min(1, (t - t0) / Math.min(0.025, len * 0.2)) * Math.min(1, (t0 + len - t) / (len * tail));
    return voice(t) * g * g * (3 - 2 * g);
  };
}
/** The staff's foot on stone: wood over a thud. */
const thump = (t0: number, hz = 82): Voice => mix(drum(t0, hz, 0.06), at(0.45, drum(t0, 340, 0.018)), at(0.2, drum(t0, 910, 0.008)));

// ---- The sounds ----

const MADE: Record<ChampionCue, Made> = {
  // No charges left: the crystal sputters twice and goes out, the second time lower.
  cant: {
    length: 0.26,
    make: (rate, len) => finish(rate, len, mix(crackle(rate, 0, 0.09, (x) => 150 - 40 * x, 90, 1), at(0.8, crackle(rate, 0.13, 0.12, (x) => 112 - 50 * x, 60, 2)), at(0.25, drum(0, 150, 0.03)), at(0.25, drum(0.13, 110, 0.04)))),
  },
  // The Last Stand's warning: four sparks, each closer and higher, over far thunder.
  warn: {
    length: 0.43,
    make: (rate, len) => finish(rate, len, mix(...[0, 0.12, 0.225, 0.315].map((t0, i) => at(0.75 + 0.1 * i, crackle(rate, t0, i === 3 ? 0.11 : 0.065, () => 420 + 130 * i, 500, 10 + i))), at(1.6, rumble(rate, 0, 0.43, 500, 15)))),
  },
  // He's called: the storm gathers, wind climbing and the crystal's hum with it, thunder walking closer.
  summon: {
    length: 1.668,
    make: (rate, len) =>
      finish(rate, len, mix(gale(rate, 0, len * 1.02, [260, 340, 520, 900, 1900], 20, 0.93), at(0.75, crackle(rate, 0.25, len - 0.27, (x) => 60 + 210 * x * x, 260, 21)), at(1.8, rumble(rate, 0.02, 0.6, 420, 23)), at(2.2, rumble(rate, 0.62, 0.55, 700, 24)), at(0.5, clap(rate, 1.2, 0.16, 25)))),
  },
  // He's there: the bolt that brings him, and the staff set down on the ground.
  appear: { drive: 2.5, length: 0.516, make: (rate, len) => finish(rate, len, mix(at(1.5, clap(rate, 0, 0.2, 30)), at(0.6, drum(0.002, 62, 0.08)), at(2.4, rumble(rate, 0.03, 0.48, 900, 32)), at(0.8, thump(0.24)))) },
  // "Hrah!": deep, off his chest.
  shout: { drive: 1.4, length: 0.32, make: (rate, len) => finish(rate, len, mix(grunt(rate, 0, 0.31, [128, 176, 158, 104], "oh", "ah", 41, { rasp: 0.5, tail: 0.4 }), at(0.12, crackle(rate, 0.05, 0.25, () => 120, 160, 42)))) },
  // The bolt leaves: a crack at his ear and the air closing behind it.
  bolt: { drive: 3.5, length: 0.325, make: (rate, len) => finish(rate, len, mix(at(1.7, clap(rate, 0.002, 0.16, 50)), at(0.7, drum(0.003, 78, 0.07)), at(0.35, crackle(rate, 0.02, 0.28, (x) => 340 - 220 * x, 420, 52)), at(2.2, rumble(rate, 0.04, 0.28, 1300, 54)))) },
  // The boss is hurt: a short, flat crack of thunder.
  hit: { drive: 8, length: 0.114, make: (rate, len) => finish(rate, len, mix(at(1.6, clap(rate, 0, 0.05, 60)), at(0.9, drum(0, 104, 0.034)), at(1.5, puff(rate, 0, 0.1, 5000, 62)))) },
  // One strike's lash: the staff through the air, the bolt it drags cracking at its end, and back.
  slash: {
    drive: 3,
    length: 0.408,
    make: (rate, len) => finish(rate, len, mix(at(1, swish(rate, 0, 0.12, 900, 3800, 70, 0.75)), at(1.5, clap(rate, 0.05, 0.13, 71)), at(0.55, drum(0.05, 86, 0.05)), at(0.5, crackle(rate, 0.06, 0.32, (x) => 210 - 90 * x, 380, 73)), at(0.8, swish(rate, 0.15, 0.17, 3400, 900, 75, 0.35)), at(0.9, clap(rate, 0.2, 0.1, 76)))),
  },
  // His banner: the wind rising into it, and thunder on the beat.
  cutIn: { drive: 2.5, length: 0.47, make: (rate, len) => finish(rate, len, mix(at(1.1, gale(rate, 0, 0.24, [500, 1100, 2600], 80, 0.85)), at(1.6, clap(rate, 0.2, 0.16, 81)), at(0.8, drum(0.2, 66, 0.09)), at(2.4, rumble(rate, 0.22, 0.25, 900, 83)))) },
  // He's gone: a gust that carries him off, thunder far away under it.
  leave: { drive: 1.5, length: 0.912, make: (rate, len) => finish(rate, len, mix(at(1.2, gale(rate, 0, 0.88, [1500, 1050, 620, 300], 90, 0.16)), at(0.35, crackle(rate, 0, 0.2, () => 180, 300, 92)), at(1.8, rumble(rate, 0.25, 0.66, 320, 94)))) },
  // The Last Stand's leap: the whirlwind takes him up, whistling round three times as it climbs.
  lastLeap: {
    drive: 2,
    length: 0.75,
    make: (rate, len) => finish(rate, len, mix(at(0.7, thump(0.05)), gale(rate, 0.06, 0.68, [420, 800, 1500, 2300], 100, 0.7), ...[0.2, 0.34, 0.47].map((t0, i) => at(0.8, swish(rate, t0, 0.17, 800 + 350 * i, 1700 + 500 * i, 101 + i, 0.5))), at(0.4, grunt(rate, 0.06, 0.16, [120, 160, 140], "hm", "oh", 106)))),
  },
  // He comes down on the square: lightning, the staff driven into the ground, and thunder rolling out from it.
  lastCrash: { drive: 11, length: 0.565, make: (rate, len) => finish(rate, len, mix(at(1.8, clap(rate, 0, 0.2, 110)), drum(0, 54, 0.16), at(0.7, thump(0.004, 74)), at(3.2, rumble(rate, 0.03, 0.53, 1000, 112)))) },
  // The 25 blows, one every 80 ms, on the wall of wind round him: each a thud and a spit of lightning at its own pitch.
  lastSlashes: {
    drive: 16,
    length: 2.079,
    make: (rate, len) => {
      const r = rng(120);
      const blows = Array.from({ length: 25 }, (_, k) => ({ g: k % 3 ? 0.6 + 0.2 * r() : 1, hz: 84 + 40 * r(), wire: 260 + 340 * r() }));
      const n = noise(121);
      const spit = highpass(rate, 1600, () => n(0));
      const blow = (t: number) => {
        const s = spit(t);
        const last = Math.min(24, Math.floor((t - 0.004) / 0.08));
        let out = 0;
        // (Only the last two can still be heard.)
        for (let k = Math.max(0, last - 1); k <= last; k++) {
          const a = t - 0.004 - k * 0.08;
          const { g, hz, wire } = blows[k]!;
          out += g * Math.min(1, a / 0.0008) * (Math.sin(TAU * hz * (a + 0.02 * (1 - Math.exp(-a / 0.02)))) * Math.exp(-a / 0.03) + s * (1.6 * Math.exp(-a / 0.006) + 0.6 * Math.exp(-a / 0.03)) + 0.7 * Math.sin(TAU * 3.1 * hz * a) * Math.exp(-a / 0.02) + 0.6 * (Math.exp(-((wire * a) % 1) * 10) - 0.1) * Math.exp(-a / 0.022));
        }
        return out;
      };
      const wall = gale(rate, -0.4, len + 0.8, [620, 900, 700, 1050, 760, 560], 122, 0.5);
      const level = env([[0, 0], [1.95, 0], [len, -36]]);
      return finish(rate, len, (t) => level(t) * (blow(t) + 0.5 * wall(t)));
    },
  },
  // Hurt under the blows: "hmph", his mouth shut on it.
  lastGrunt1: { length: 0.241, make: (rate, len) => finish(rate, len, grunt(rate, 0, 0.235, [132, 168, 140, 96], "hm", "eh", 130, { rasp: 0.6, tail: 0.6 })) },
  // Hurt worse: a groan that starts high and sinks.
  lastGrunt2: { length: 0.538, make: (rate, len) => finish(rate, len, grunt(rate, 0, 0.53, [150, 190, 158, 122, 86], "eh", "oh", 140, { rasp: 0.65, air: 0.2, tail: 0.6 })) },
  // He falls: one long breath out going down, the staff dropped beside him, and the last thunder far off.
  lastGroan: {
    length: 1.766,
    make: (rate, len) =>
      echo(rate, finish(rate, len, mix(grunt(rate, 0, 0.95, [158, 162, 126, 96, 72], "ah", "hm", 150, { rasp: 0.6, air: 0.26, tail: 0.65 }), at(0.4, thump(0.74, 90)), at(0.22, thump(0.86, 120)), at(0.12, thump(0.93, 130)), at(1.1, rumble(rate, 0.95, 0.8, 260, 152)))), [[0.13, 0.22], [0.27, 0.12]]),
  },
};

/** Each one's peak as a share of a move's, set by measuring as the Ninja's are (ninja-sounds.ts PEAK): as loud to the ear as his. */
const PEAK: Record<ChampionCue, number> = {
  cant: 0.372, warn: 0.464, summon: 0.403, appear: 0.319, shout: 0.425, bolt: 0.799, hit: 0.787, slash: 0.718, cutIn: 0.854, leave: 0.399,
  lastLeap: 0.522, lastCrash: 0.857, lastSlashes: 0.674, lastGrunt1: 0.651, lastGrunt2: 0.503, lastGroan: 0.838,
};

export const STORM_WIZARD_SOUNDS = Object.fromEntries((Object.keys(MADE) as ChampionCue[]).map((cue) => [cue, (rate: number) => leveled(cue, MADE[cue], PEAK[cue], rate)])) as ChampionSounds;
