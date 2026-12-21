/**
 * The God King's moments and the boss battle's START!, made here from nothing (Eric, Dec 3: "be honest and say that there are no AI
 * sounds or music"; every sound ours). Each replaced a cut from a CC0 pack (an 8-bit effects collection and a set of male yells) and
 * copies that file's shape as measured: its timing, its pitch path, its sound across the whole range (its highs included, up to
 * 18 kHz: Eric, Dec 3, of a first round cut at 6 kHz, "it's like there's a muffle ... on top of everything") and how loud the game
 * played it. (The game's own gentle 6 kHz softening, sound.ts, then treats them as it treated the files.)
 * docs/decisions/2026-12-03-own-god-king-sounds.md.
 *
 * The 8-bit ones are built the way such a console made them: pulse waves for the tones and its noise channel (a random level held
 * for a moment, so a slower clock is a lower rumble) for the bursts. The voices (the grunts and the groan) are a buzz at the voice's
 * pitch with a little breath, shaped by three formants (the resonances that make a vowel) and a touch of grit.
 */
import { bandpass, MOVE_PEAK, noise, osc, render, rng, sine, type Voice } from "./synth.ts";

export const MADE_SOUNDS = ["summon", "appear", "bolt", "hit", "cutIn", "lastLeap", "lastCrash", "lastSlashes", "lastGrunt1", "lastGrunt2", "lastGroan", "start"] as const;
export type MadeSound = (typeof MADE_SOUNDS)[number];

// ---- Building blocks ----

/** The top every sound runs up to (Hz), as the old files' did: above it, only what a naive 8-bit wave would fold back. */
const TOP = 18000;

/** Two-pole low-passes (Butterworth), `n` in a row: a steep top (TOP), or a darker tone for one part (a low buzz). */
export function steep(rate: number, cutoff: number, v: Voice, n = 4): Voice {
  const w = (2 * Math.PI * Math.min(cutoff, 0.45 * rate)) / rate; // (under half the sample rate, or it rings without end)
  const alpha = Math.sin(w) / (2 * Math.SQRT1_2);
  const a0 = 1 + alpha;
  const b0 = (1 - Math.cos(w)) / 2 / a0;
  const b1 = (1 - Math.cos(w)) / a0;
  const a1 = (-2 * Math.cos(w)) / a0;
  const a2 = (1 - alpha) / a0;
  const st = Array.from({ length: n }, () => [0, 0, 0, 0]);
  return (t) => {
    let x = v(t);
    for (const z of st) {
      const y = b0 * x + b1 * z[0]! + b0 * z[1]! - a1 * z[2]! - a2 * z[3]!;
      z[1] = z[0]!;
      z[0] = x;
      z[3] = z[2]!;
      z[2] = y;
      x = y;
    }
    return x;
  };
}

/** A one-pole high-pass, to take out a rumble no phone plays (and any offset). */
export function highpass(rate: number, cutoff: number, v: Voice): Voice {
  const a = Math.exp((-2 * Math.PI * cutoff) / rate);
  let [x1, y] = [0, 0];
  return (t) => {
    const x = v(t);
    y = a * (y + x - x1);
    x1 = x;
    return y;
  };
}

/** Smooth noise (or any voice) through `n` one-pole low-passes whose cutoff follows `cutoff(t)` (Hz): a burst whose top falls, no steps. */
export function falling(rate: number, cutoff: (t: number) => number, v: Voice, n = 2): Voice {
  const y = new Array<number>(n).fill(0);
  return (t) => {
    const a = 1 - Math.exp((-2 * Math.PI * cutoff(t)) / rate);
    let x = v(t);
    for (let k = 0; k < n; k++) x = y[k]! += a * (x - y[k]!);
    return x;
  };
}

/** A console's noise channel: a random level held for 1 / clock(t) seconds, so a lower clock is a lower, grittier rumble. */
function held(rate: number, clock: (t: number) => number, seed: number): Voice {
  const n = noise(seed);
  let [phase, v] = [1, 0];
  return (t) => {
    phase += clock(t) / rate;
    if (phase >= 1) {
      phase %= 1;
      v = n(0);
    }
    return v;
  };
}

/** A pulse wave, high for `duty` of each cycle (a console's tone channel; the steep low-pass then trims its top). */
const pulse = (duty: number) => (p: number) => (p < duty ? 1 : -1);

/** A level from breakpoints [seconds, dB], straight lines in dB between them; silent before the first and after the last. */
export function env(points: readonly (readonly [number, number])[]): (t: number) => number {
  return (t) => {
    if (t < points[0]![0] || t > points[points.length - 1]![0]) return 0;
    let i = 1;
    while (points[i]![0] < t) i++;
    const [[t0, d0], [t1, d1]] = [points[i - 1]!, points[i]!];
    const db = t1 === t0 ? d1 : d0 + ((d1 - d0) * (t - t0)) / (t1 - t0);
    return 10 ** (db / 20);
  };
}

/** A pitch from breakpoints [seconds, Hz], gliding on a log scale between them, held before the first and after the last. */
export function glide(points: readonly (readonly [number, number])[]): (t: number) => number {
  return (t) => {
    if (t <= points[0]![0]) return points[0]![1];
    let i = 1;
    while (i < points.length && points[i]![0] < t) i++;
    if (i === points.length) return points[i - 1]![1];
    const [[t0, f0], [t1, f1]] = [points[i - 1]!, points[i]!];
    return f0 * (f1 / f0) ** ((t - t0) / (t1 - t0));
  };
}

/** Notes, each [start (s), Hz], held to the next start: a console's stepped arpeggio. */
const steps = (notes: readonly (readonly [number, number])[]) => (t: number) => {
  let f = notes[0]![1];
  for (const [at, hz] of notes) if (t >= at) f = hz;
  return f;
};

/** A rising rush of air: noise through a band-pass whose center climbs from `from` to `to` Hz. */
function whoosh(rate: number, from: number, to: number, len: number, seed: number): Voice {
  const n = noise(seed);
  return bandpass(rate, (t) => from * (to / from) ** Math.min(1, t / len), 1.2, () => n(0));
}

/**
 * A voice: a buzz at `f0(t)` (its harmonics falling about 8 dB an octave, as a throat's do out of a mouth, with a little wobble in its pitch) and a breath
 * of noise, through formants (Hz) at the given levels, with rasp (each cycle a little louder or softer than the last, up to `rasp`)
 * and a touch of grit (a soft clip).
 */
function voice(rate: number, f0: (t: number) => number, formants: readonly (readonly [number, number])[], breath: number, seed: number, rasp = 0.4): Voice {
  const wob = rng(seed);
  let [phase, jitter, next, shimmer] = [0, 0, 0, 1];
  const n = noise(seed + 1);
  const src: Voice = (t) => {
    if (t >= next) {
      jitter = (wob() - 0.5) * 0.05;
      next = t + 0.008;
    }
    const f = f0(t) * (1 + jitter);
    const was = phase;
    phase = (phase + f / rate) % 1;
    if (phase < was) shimmer = 1 - rasp * wob();
    let s = 0;
    for (let k = 1; k * f < 12000; k++) s += Math.sin(2 * Math.PI * k * phase) / k ** 1.4;
    return shimmer * s + breath * n(0);
  };
  let last = 0;
  const shared: Voice = (t) => (last = src(t));
  const bands = formants.map(([hz], i) => bandpass(rate, () => hz, 5 + i * 3, i === 0 ? shared : () => last));
  return (t) => {
    let y = 0;
    bands.forEach((b, i) => (y += formants[i]![1] * b(t)));
    return Math.tanh(2.5 * y) / 2.5;
  };
}

/** Echoes of a rendered sound: [delay (s), gain]. */
export function echo(rate: number, x: Float32Array, taps: readonly (readonly [number, number])[]): Float32Array {
  const out = Float32Array.from(x);
  for (const [d, g] of taps) {
    const k = Math.round(d * rate);
    for (let i = k; i < out.length; i++) out[i]! += g * x[i - k]!;
  }
  return out;
}

// ---- The sounds ----

/** Each sound's length (s), as the file it replaced, and how it's made (before leveling). */
const MADE: Record<MadeSound, { length: number; make: (rate: number, length: number) => Float32Array; drive?: number }> = {
  // The lightning gathering (it was an 8-bit portal): a low 40 Hz buzz that stutters on and off with a tick, and from halfway a tone
  // and a band of noise climbing faster and faster, from 260 Hz to 9 kHz, over a steady 356 Hz pulse in its last half second.
  summon: {
    length: 1.668,
    make: (rate, len) => {
      const r = rng(11);
      const gates: number[] = [];
      for (let t = 0; t < len; t += 0.028 + 0.02 * r()) gates.push(t);
      const gate = (t: number) => {
        let g = 0;
        for (const at of gates) if (t >= at && t < at + 0.022) g = 1 - (t - at) / 0.04;
        return g;
      };
      const buzz = osc(rate, () => 40, pulse(0.2));
      const rumble = held(rate, () => 300, 12);
      const low = steep(rate, 500, (t) => gate(t) * (0.6 * buzz(t) + 0.4 * rumble(t)), 2);
      // Each stutter starts with a tick, a few milliseconds of bright noise (the old one's hard-edged gates).
      const tn = noise(13);
      const tick = (t: number) => {
        for (const at of gates) if (t >= at && t < at + 0.004) return 1 - (t - at) / 0.004;
        return 0;
      };
      const climb = (t: number) => Math.min(9000, 260 * 2 ** (Math.max(0, t - 0.55) * 4.4));
      const tone = osc(rate, climb, pulse(0.5));
      const sn = noise(14);
      const band = bandpass(rate, climb, 4, () => sn(0));
      const sweep = (t: number) => (climb(t) < 1500 ? tone(t) : 0.5 * tone(t)) + 0.5 * band(t);
      const steady = osc(rate, () => 356, pulse(0.25));
      const buzzLevel = env([[0, 6], [0.9, 6], [1.2, 0], [1.4, -6], [1.62, -14]]);
      const sweepLevel = env([[0.5, -40], [0.75, -14], [1.0, -10], [1.3, -5], [1.45, -2], [1.62, -2], [1.668, -14]]);
      const steadyLevel = env([[0.98, -40], [1.05, -16], [1.5, -16], [1.62, -24]]);
      const v = steep(rate, TOP, (t) => buzzLevel(t) * (low(t) + 0.25 * tick(t) * tn(0)) + sweepLevel(t) * sweep(t) + steadyLevel(t) * steady(t));
      return render(rate, len, highpass(rate, 30, v));
    },
  },
  // He appears (it was an 8-bit fanfare): a pulse-wave arpeggio climbing in 40 ms steps from 165 to 523 Hz, then a fast trill between
  // C and E an octave apart, over a low C.
  appear: {
    length: 0.516,
    make: (rate, len) => {
      const lead = osc(rate, steps([[0, 165], [0.04, 220], [0.08, 262], [0.12, 294], [0.16, 349], [0.2, 392], [0.24, 440], [0.28, 494], [0.32, 523]]), pulse(0.25));
      const trill = (t: number) => (t < 0.33 ? 0 : Math.floor((t - 0.33) / 0.03) % 2 ? 659.3 : 523.3);
      const hi = osc(rate, (t) => 2 * (trill(t) || 523.3), pulse(0.5));
      const mid = osc(rate, (t) => trill(t) || 523.3, pulse(0.25));
      const bass = osc(rate, () => 130.8, pulse(0.5));
      const v = steep(rate, TOP, (t) =>
        t < 0.33 ? 0.55 * lead(t) + 0.25 * bass(t) : 0.35 * mid(t) + 0.35 * hi(t) + 0.25 * bass(t),
      );
      const level = env([[0, -1], [0.33, 0], [0.5, 0], [len, -30]]);
      return render(rate, len, highpass(rate, 40, (t) => level(t) * v(t)));
    },
  },
  // His bolt (it was a short 8-bit explosion): the noise channel's rumble, its clock falling from 2 kHz to 900 Hz, fading over 0.3 s.
  bolt: {
    drive: 6,
    length: 0.325,
    make: (rate, len) => {
      const n = held(rate, (t) => 2000 * (900 / 2000) ** (t / len), 21);
      const level = env([[0, -6], [0.08, -8], [0.1, -9], [0.2, -11.5], [0.26, -13], [0.29, -15], [0.31, -19], [len, -26]]);
      return render(rate, len, highpass(rate, 35, steep(rate, TOP, (t) => level(t) * n(t))));
    },
  },
  // The boss is hurt (it was an 8-bit damage hit): a noise burst whose clock drops from 14 kHz to 70 Hz in a tenth of a second.
  hit: {
    drive: 6,
    length: 0.114,
    make: (rate, len) => {
      const n = held(rate, (t) => Math.max(70, 14000 * 2 ** (-t / 0.011)), 31);
      const level = env([[0, -9], [0.04, -10], [0.07, -11], [0.09, -12], [0.1, -13], [len, -18]]);
      return render(rate, len, highpass(rate, 35, steep(rate, TOP, (t) => level(t) * n(t))));
    },
  },
  // His cut-in banner (it was a synthesized whoosh into an 8-bit sword): air rising for a fifth of a second, then the blade: bright
  // hiss with two ringing tones sweeping past each other, 5.5 kHz down to 2 and 2 up to 5.5.
  cutIn: {
    length: 0.47,
    make: (rate, len) => {
      const air = whoosh(rate, 1500, 7000, 0.2, 41);
      const body = whoosh(rate, 400, 900, 0.2, 44);
      const n = held(rate, () => 22000, 42);
      const down = bandpass(rate, (t) => 5500 * (2000 / 5500) ** Math.min(1, Math.max(0, t - 0.2) / 0.14), 7, () => n(0));
      const n2 = noise(43);
      const up = bandpass(rate, (t) => 2000 * (5500 / 2000) ** Math.min(1, Math.max(0, t - 0.2) / 0.14), 7, () => n2(0));
      const airLevel = env([[0, -32], [0.06, -19], [0.12, -14], [0.18, -8], [0.2, -6], [0.24, -20], [0.3, -50]]);
      const blade = env([[0.19, -40], [0.21, -8], [0.25, -6], [0.3, -12], [0.34, -20], [0.37, -45], [len, -70]]);
      return render(rate, len, steep(rate, TOP, (t) => airLevel(t) * (air(t) + 0.5 * body(t)) + blade(t) * (0.6 * down(t) + 0.6 * up(t) + 0.45 * n(t))));
    },
  },
  // His Last Stand's leap (it was an 8-bit jump and a falling whistle): a square wave sweeping up from 50 Hz to about 500 in a third
  // of a second, then a quieter whistle falling from 750 Hz to 280, wavering.
  lastLeap: {
    drive: 8,
    length: 0.75,
    make: (rate, len) => {
      const jump = osc(rate, (t) => 50 * 2 ** (Math.max(0, t - 0.05) / 0.093), pulse(0.5));
      const jumpLow = steep(rate, 4000, jump, 1);
      const fall = osc(rate, (t) => (750 * (280 / 750) ** Math.max(0, (t - 0.33) / 0.42)) * (1 + 0.06 * Math.sin(2 * Math.PI * 14 * t)), pulse(0.25));
      const jl = env([[0, -5], [0.2, -5], [0.24, -7], [0.3, -10], [0.33, -12], [0.36, -18], [0.39, -40]]);
      const fl = env([[0.33, -40], [0.37, -23], [0.5, -25], [0.66, -29], [0.72, -35], [len, -45]]);
      const v = (t: number) => jl(t) * jumpLow(t) + fl(t) * fall(t);
      return render(rate, len, highpass(rate, 35, steep(rate, TOP, v)));
    },
  },
  // He crashes onto the board (it was an 8-bit explosion and impact, pitched down): a burst whose noise clock falls from 9 kHz to a
  // low rumble in a tenth of a second, under a thud falling from 120 Hz to 45, the rumble dying away over half a second.
  lastCrash: {
    drive: 8,
    length: 0.565,
    make: (rate, len) => {
      const r = rng(51);
      const n = held(rate, (t) => Math.max(150 + 80 * r(), 9000 * 2 ** (-t / 0.026)), 52);
      const thud = osc(rate, (t) => 45 + 75 * Math.exp(-t / 0.06), sine);
      const level = env([[0, -10], [0.03, -8.7], [0.06, -9], [0.09, -10], [0.12, -9], [0.15, -10], [0.24, -12], [0.3, -11], [0.36, -14], [0.42, -13], [0.45, -21], [0.51, -23], [len, -34]]);
      const thudLevel = env([[0, -12], [0.15, -14], [0.4, -30], [len, -50]]);
      return render(rate, len, highpass(rate, 30, steep(rate, TOP, (t) => level(t) * n(t) + thudLevel(t) * thud(t))));
    },
  },
  // The 25 slashes he takes for the piece (it was 8-bit sword swishes landing with hits): one every 80 ms, each a swish of bright noise
  // sweeping down, landing 25 ms later with a low hit, each a little higher or lower than the last; fading out at the end.
  lastSlashes: {
    drive: 6,
    length: 2.079,
    make: (rate, len) => {
      const r = rng(61);
      const hits = Array.from({ length: 25 }, (_, k) => ({ at: k * 0.08, pitch: 2 ** ((r() * 4.5 - 2.5) / 12), loud: k % 3 ? 0.55 : 0.8 }));
      // Three voices take turns (a swish rings for 0.24 s, so each starts while the last two die away), each its slash's own sweep and hit.
      const slash = (turn: number) => {
        const n = noise(62 + turn);
        const latest = (t: number) => {
          const k = Math.floor(t / 0.08);
          const mine = k - ((k - turn + 3) % 3);
          return mine >= 0 && mine < 25 ? mine : -1;
        };
        const swish = bandpass(rate, (t) => {
          const k = latest(t);
          return k < 0 ? 6000 : hits[k]!.pitch * 7000 * 2 ** -Math.min(1.8, (t - hits[k]!.at) / 0.04);
        }, 2.5, () => n(0));
        const thump = held(rate, (t) => {
          const k = latest(t);
          const age = k < 0 ? 1 : t - hits[k]!.at - 0.025;
          return hits[Math.max(0, k)]!.pitch * 3500 * 2 ** (-Math.max(0, age) / 0.02) + 250;
        }, 65 + turn);
        return (t: number) => {
          const k = latest(t);
          if (k < 0) return 0;
          const a = t - hits[k]!.at;
          const sw = a < 0.24 ? Math.min(1, a / 0.006) * Math.exp(-a / 0.07) * Math.min(1, (0.24 - a) / 0.04) : 0;
          const ah = a - 0.025;
          const hit = ah >= 0 && ah < 0.2 ? hits[k]!.loud * Math.min(1, ah / 0.002) * Math.exp(-ah / 0.05) * Math.min(1, (0.2 - ah) / 0.03) : 0;
          return 0.8 * sw * swish(t) + 0.9 * hit * thump(t);
        };
      };
      const turns = [slash(0), slash(1), slash(2)];
      const fade = env([[0, 0], [1.95, 0], [len, -40]]);
      return render(rate, len, highpass(rate, 60, steep(rate, TOP, (t) => fade(t) * (turns[0]!(t) + turns[1]!(t) + turns[2]!(t)))));
    },
  },
  // A grunt of agony under the blows (it was a man's grunt, pitched down): a strained "hnh!" held at 455 Hz for a tenth of a second,
  // then breaking and falling to 140 Hz as it dies.
  lastGrunt1: {
    length: 0.241,
    make: (rate, len) => {
      const f0 = (t: number) => (t < 0.09 ? 440 + 330 * t : 280 * 2 ** (-(t - 0.095) / 0.085));
      const v = voice(rate, f0, [[620, 1], [1440, 0.8], [2410, 0.35]], 0.12, 71, 0.5);
      const level = env([[0, -50], [0.01, -37], [0.03, -24], [0.05, -15], [0.07, -14], [0.09, -15], [0.11, -18], [0.13, -17], [0.15, -23], [0.17, -29], [0.19, -34], [0.21, -39], [0.23, -47], [len, -55]]);
      return render(rate, len, steep(rate, TOP, highpass(rate, 80, (t) => level(t) * v(t))));
    },
  },
  // Another, longer (it was a man's short yell, pitched down): an "oh" starting at 345 Hz and sliding down to 190 as it fades.
  lastGrunt2: {
    length: 0.538,
    make: (rate, len) => {
      const f0 = glide([[0, 334], [0.08, 342], [0.14, 315], [0.24, 296], [0.32, 249], [0.42, 217], [0.5, 192]]);
      const v = voice(rate, f0, [[600, 1], [970, 0.4], [2400, 0.08]], 0.1, 81, 0.5);
      const level = env([[0, -20], [0.02, -15], [0.08, -12.6], [0.12, -15], [0.16, -18], [0.2, -22], [0.26, -26], [0.3, -30], [0.36, -33.7], [0.42, -36], [0.46, -39], [0.5, -45], [len, -60]]);
      return render(rate, len, steep(rate, TOP, highpass(rate, 80, (t) => level(t) * v(t))));
    },
  },
  // His death groan as he collapses (it was a man's yell, deeper and slower, with an echo): an "aw" held at 240 Hz, sinking to 145
  // as it dies away over a second, its echoes 120 and 260 ms behind it, then silence to the file's length.
  lastGroan: {
    length: 1.766,
    make: (rate, len) => {
      const f0 = glide([[0, 236], [0.2, 241], [0.45, 182], [0.68, 176], [0.8, 150], [1.1, 140]]);
      const v = voice(rate, f0, [[560, 1], [850, 0.7], [2300, 0.15], [2900, 0.08]], 0.15, 91, 0.6);
      const level = env([[0, -22], [0.04, -12], [0.2, -12.5], [0.36, -14.5], [0.44, -17], [0.52, -21], [0.6, -21.5], [0.72, -24.5], [0.8, -30], [0.88, -34], [0.95, -42], [1.0, -60]]);
      const dry = render(rate, 1.05, steep(rate, TOP, highpass(rate, 80, (t) => level(t) * v(t))));
      const out = new Float32Array(Math.ceil(rate * len));
      out.set(dry);
      return echo(rate, out, [[0.12, 0.35], [0.26, 0.2]]);
    },
  },
  // The boss battle's START! banner (it was a synthesized whoosh into a punch and an explosion): air rising for 0.28 s and kept under the
  // hit, then the hit (Eric, Dec 3, of tries with an 8-bit burst: "it sounds like an asteroid explosion from an old-school video game,
  // more than a thump"): a thick body of low noise (everything under about 800 Hz, its top falling to 300) that swells in 5 ms and dies by
  // 0.6 s, a smooth hiss over it whose top falls from 9 kHz to 5 as it fades, and a short click diving from 840 Hz to 100 on top.
  start: {
    drive: 6,
    length: 1.009,
    make: (rate, len) => {
      const air = whoosh(rate, 1800, 5000, 0.28, 101);
      const n1 = noise(102);
      const n2 = noise(104);
      const body = falling(rate, (t) => 300 + 500 * Math.exp(-Math.max(0, t - 0.285) / 0.25), () => n1(0), 3);
      const hiss = falling(rate, (t) => 5000 + 4000 * Math.exp(-Math.max(0, t - 0.285) / 0.12), () => n2(0), 2);
      const dive = glide([[0.285, 840], [0.3, 350], [0.315, 160], [0.33, 100]]);
      const click = osc(rate, dive, (p) => 1 - 4 * Math.abs(p - 0.5));
      const airLevel = env([[0, -41], [0.04, -32], [0.08, -28], [0.12, -25], [0.16, -22.5], [0.2, -21], [0.24, -19.5], [0.28, -18.5], [0.29, -40]]);
      const bodyLevel = env([[0.283, -40], [0.29, 0], [0.33, -0.5], [0.38, -2], [0.45, -5], [0.5, -8], [0.55, -12], [0.6, -18], [0.65, -28], [0.7, -40], [0.75, -55]]);
      const hissLevel = env([[0.283, -40], [0.288, -12], [0.32, -14], [0.4, -17], [0.5, -23], [0.6, -31], [0.7, -38], [0.8, -44], [0.9, -50], [0.96, -58], [len, -68]]);
      const clickLevel = env([[0.283, -40], [0.287, -14], [0.31, -18], [0.335, -32], [0.34, -60]]);
      return render(rate, len, highpass(rate, 30, steep(rate, TOP, (t) => airLevel(t) * air(t) + bodyLevel(t) * body(t) + hissLevel(t) * hiss(t) + clickLevel(t) * click(t))));
    },
  },
};

/**
 * Each one's peak as a share of a move's peak (synth.ts MOVE_PEAK), set by measuring: its loudest 30 ms as the ear weighs it
 * (A-weighting), across the whole range, matches the file it replaced at the level the game played it.
 */
const PEAK: Record<MadeSound, number> = {
  summon: 0.599,
  appear: 0.329,
  bolt: 0.779,
  hit: 0.731,
  cutIn: 1.207,
  lastLeap: 0.741,
  lastCrash: 1.079,
  lastSlashes: 1.054,
  lastGrunt1: 0.429,
  lastGrunt2: 0.374,
  lastGroan: 0.678,
  start: 1.002,
};

/**
 * Rounds a sound's sharpest peaks off (a soft clip, `drive` dB into it), as the old 8-bit files' flat-topped waves were: the same
 * loudness with lower peaks. The steep top (TOP) again after it.
 */
function squeeze(rate: number, x: Float32Array, drive: number): Float32Array {
  let top = 0;
  for (const v of x) top = Math.max(top, Math.abs(v));
  const k = 10 ** (drive / 20) / (top || 1);
  const clipped = x.map((v) => Math.tanh(k * v));
  return render(rate, x.length / rate, steep(rate, TOP, (t) => clipped[Math.min(clipped.length - 1, Math.round(t * rate))]!, 2));
}

/** One of these sounds at a sample rate, leveled (PEAK). */
export function made(name: MadeSound, rate: number): Float32Array {
  const { length, make, drive = 0 } = MADE[name];
  let raw = make(rate, length);
  if (drive > 0) raw = squeeze(rate, raw, drive);
  let top = 0;
  for (const v of raw) top = Math.max(top, Math.abs(v));
  const gain = top > 0 ? (PEAK[name] * MOVE_PEAK) / top : 0;
  return raw.map((v) => v * gain);
}
