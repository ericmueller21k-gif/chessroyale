/**
 * The Abominable Snowman's sounds as a champion (snowman.ts), made here from nothing: no files, no samples. One for each of the God King's
 * cues (champion-voices.ts `ChampionCue`), as long as his and as loud (PEAK below), so each fits the moment it plays in.
 *
 * They're built from six things: his voice (`growl`: a deep, furry throat, never frightening), his weight (`stomp`), snow packed under a
 * foot or a hand (`crunch`), a snowball through the air (`whoosh`) and bursting (`burst`), and his wall of ice cracking (`crack`).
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

/**
 * His voice at `f0(t)`: a buzzing throat, every other beat of it weaker (what makes a growl), through a mouth that opens by `open(t)`,
 * 0 (a hum) to 1 (a roar). `breath`: how much air is in it.
 */
function growl(rate: number, f0: (t: number) => number, level: (t: number) => number, open: (t: number) => number, seed: number, breath = 0.3): Voice {
  const n = noise(seed);
  const r = rng(seed + 1);
  let [phase, beat, rough, src] = [0, 0, 1, 0];
  const throat: Voice = (t) => {
    const f = f0(t);
    phase += f / rate;
    if (phase >= 1) {
      phase -= 1;
      beat++;
      rough = (beat % 2 ? 0.62 : 1) * (1 - 0.3 * r());
    }
    let s = 0;
    for (let h = 1; h * f < 4200 && h < 28; h++) s += Math.sin(TAU * h * phase) / h ** 0.85;
    return (src = rough * s + breath * n(0));
  };
  const mouth = [bandpass(rate, (t) => 330 + 420 * open(t), 4, throat), bandpass(rate, (t) => 820 + 480 * open(t), 5, () => src), bandpass(rate, (t) => 2300 + 300 * open(t), 6, () => src)];
  return (t) => {
    const v = mouth[0]!(t) + (0.35 + 0.5 * open(t)) * mouth[1]!(t) + 0.22 * open(t) * mouth[2]!(t);
    return level(t) * Math.tanh(0.45 * v);
  };
}
/** All his weight on one foot at `on`: a deep thump whose pitch drops to `hz`. */
function stomp(on: number, hz: number, ring = 0.07): Voice {
  return (t) => {
    const a = t - on;
    if (a < 0 || a > 0.6) return 0;
    return Math.min(1, a / 0.003) * Math.sin(TAU * hz * (a + 0.03 * (1 - Math.exp(-a / 0.02)))) * Math.exp(-a / ring);
  };
}
/** Snow squeezed from `on` for `len`: a rush of tiny dry grains, thick at first. */
function crunch(rate: number, on: number, len: number, seed: number, hz = 1500): Voice {
  const n = noise(seed);
  const r = rng(seed + 1);
  let [grain, left] = [0, 0];
  const band = bandpass(rate, (t) => hz * (1.25 - 0.5 * Math.max(0, Math.min(1, (t - on) / len))), 1.1, () => {
    if (left-- <= 0) {
      // (Each grain is its own loudness for 2 to 6 ms, so it creaks where noise alone would hiss.)
      left = Math.round(rate * (0.002 + 0.004 * r()));
      grain = r() ** 2.2;
    }
    return n(0) * grain;
  });
  return (t) => {
    const v = band(t);
    const k = (t - on) / len;
    return k <= 0 || k >= 1 ? 0 : 1.9 * v * Math.min(1, k / 0.12) * (1 - k) ** 0.8;
  };
}
/** Air from `on` for `len`, swelling to its loudest `peak` of the way in, its pitch going `from` to `to` Hz. */
function whoosh(rate: number, on: number, len: number, from: number, to: number, seed: number, peak = 0.5): Voice {
  const n = noise(seed);
  const k = (t: number) => Math.max(0, Math.min(1, (t - on) / len));
  const band = bandpass(rate, (t) => from * (to / from) ** k(t), 1.2, () => n(0));
  return (t) => {
    const v = band(t);
    const x = k(t);
    return x <= 0 || x >= 1 ? 0 : v * Math.sin((Math.PI / 2) * (x < peak ? x / peak : (1 - x) / (1 - peak))) ** 2;
  };
}
/** A snowball bursting at `on`: a soft, heavy pat whose top closes fast, and its crumbs. `size`: 1, or bigger. */
function burst(rate: number, on: number, len: number, seed: number, size = 1): Voice {
  const n = noise(seed);
  const puff = falling(rate, (t) => 240 + 4200 * Math.exp(-Math.max(0, t - on) / (0.022 * size)), () => n(0), 2);
  const crumbs = crunch(rate, on + 0.02, Math.max(0.05, len - 0.02), seed + 2, 2100);
  const thump = stomp(on, 125 / size, 0.035 * size);
  return (t) => {
    const v = puff(t);
    const c = crumbs(t);
    const a = t - on;
    return a < 0 ? 0 : 1.7 * v * Math.min(1, a / 0.002) * Math.exp(-a / (len * 0.22)) + 0.5 * c + 0.8 * thump(t);
  };
}
/** Ice cracking at `on`: `n` glassy clicks over `len`, each ringing a little. */
function crack(on: number, seed: number, n = 6, len = 0.05): Voice {
  const r = rng(seed);
  const clicks = Array.from({ length: n }, (_, i) => ({ at: on + (i ? len * r() ** 1.3 : 0), hz: 1700 + 2900 * r(), ring: 0.006 + 0.012 * r(), gain: i ? 0.3 + 0.5 * r() : 1 }));
  return (t) => {
    let s = 0;
    for (const c of clicks) {
      const a = t - c.at;
      if (a >= 0 && a < 0.09) s += c.gain * Math.min(1, a / 0.0005) * (Math.sin(TAU * c.hz * a) + 0.4 * Math.sin(TAU * 1.51 * c.hz * a)) * Math.exp(-a / c.ring);
    }
    return s;
  };
}
const finish = (rate: number, len: number, v: Voice) => render(rate, len, highpass(rate, 35, steep(rate, 14000, v, 2)));
/** One note of his: his pitch and his loudness by breakpoints, his mouth `open` all through it unless it's breakpoints too. */
const says = (rate: number, seed: number, hz: Parameters<typeof glide>[0], db: Parameters<typeof env>[0], open: number | Parameters<typeof glide>[0] = 0.5, breath?: number) =>
  growl(rate, glide(hz), env(db), typeof open === "number" ? () => open : glide(open), seed, breath);

// ---- The sounds ----

/** `drive`: how hard its sharpest peaks are rounded off, so a short crack is as loud as the King's sound with no higher a peak. */
type Made = { drive?: number; length: number; make: (rate: number, length: number) => Float32Array };
const MADE: Record<ChampionCue, Made> = {
  // No charges left, his hands over his earmuffs: a small grumpy "mm-mm", the second note lower.
  cant: {
    length: 0.26,
    make: (rate, len) => finish(rate, len, says(rate, 1, [[0, 176], [0.1, 168], [0.12, 140], [0.26, 118]], [[0, -26], [0.02, -2], [0.07, 0], [0.105, -18], [0.13, -2], [0.18, -3], [0.26, -34]], 0.05, 0.05)),
  },
  // The Last Stand's warning: four stomps, a short alarmed grunt on each.
  warn: {
    length: 0.43,
    make: (rate, len) => {
      const beats = [0, 0.117, 0.236, 0.354];
      const since = (t: number) => t - Math.max(...beats.filter((b) => t >= b));
      const hup = growl(rate, (t) => 250 + 26 * Math.floor(t / 0.118) - 300 * since(t), (t) => (since(t) > 0.07 ? 0 : Math.sin((Math.PI * since(t)) / 0.07) ** 0.7), () => 0.9, 2);
      return finish(rate, len, mix(hup, ...beats.map((b) => at(0.6, stomp(b, 80, 0.04)))));
    },
  },
  // He's called: heavy steps through the snow, each nearer and quicker, a growl rising under them.
  summon: {
    drive: 1.6,
    length: 1.668,
    make: (rate, len) => {
      const parts: Voice[] = [];
      let [t0, gap, i] = [0, 0.36, 0];
      while (t0 < 1.45) {
        const near = 0.4 + 0.6 * (t0 / 1.45);
        parts.push(at(0.8 * near, stomp(t0, 62 + 4 * i)), at(0.75 * near, crunch(rate, t0 + 0.01, 0.17, 10 + i, 1300 + 60 * i)));
        t0 += gap;
        gap = Math.max(0.17, gap * 0.84);
        i++;
      }
      return finish(rate, len, mix(...parts, says(rate, 21, [[0.7, 82], [1.3, 120], [1.66, 185]], [[0.7, -40], [1.1, -14], [1.5, -5], [1.6, -8], [1.668, -36]], [[0.7, 0.05], [1.3, 0.2], [1.6, 0.9]])));
    },
  },
  // He's there: he lands in the snow with a thud and huffs hello.
  appear: {
    drive: 2,
    length: 0.516,
    make: (rate, len) => finish(rate, len, mix(stomp(0.004, 58, 0.09), at(0.8, crunch(rate, 0.006, 0.24, 41, 1300)), at(0.7, says(rate, 42, [[0.19, 120], [0.28, 175], [0.36, 165], [0.5, 110]], [[0.18, -36], [0.23, -5], [0.3, 0], [0.4, -8], [0.5, -36]], [[0.19, 0.2], [0.3, 0.8], [0.5, 0.2]])))),
  },
  // His battle cry: one short roar.
  shout: {
    length: 0.32,
    make: (rate, len) => finish(rate, len, says(rate, 51, [[0, 135], [0.06, 225], [0.14, 240], [0.32, 130]], [[0, -26], [0.03, -4], [0.08, 0], [0.18, -1], [0.25, -9], [0.32, -36]], [[0, 0.2], [0.07, 1], [0.2, 0.9], [0.32, 0.3]], 0.6)),
  },
  // Play move: his grunt as it leaves his hand, the air behind it, and it bursts on the square (snowman-fx.tsx).
  bolt: {
    drive: 2.5,
    length: 0.325,
    make: (rate, len) => finish(rate, len, mix(at(0.45, says(rate, 61, [[0, 190], [0.09, 130]], [[0, -14], [0.015, 0], [0.06, -6], [0.1, -36]], 0.7)), at(1.7, whoosh(rate, 0, 0.21, 500, 2200, 62, 0.4)), at(1.1, burst(rate, 0.2, 0.12, 63)))),
  },
  // The boss is hit: a snowball in the face.
  hit: { drive: 12, length: 0.114, make: (rate, len) => finish(rate, len, burst(rate, 0, 0.11, 71)) },
  // One hurl of his strike: a short rush and a big, soft burst.
  slash: {
    drive: 3.5,
    length: 0.408,
    make: (rate, len) => finish(rate, len, mix(at(1.4, whoosh(rate, 0, 0.09, 700, 2600, 81, 0.6)), at(1.2, burst(rate, 0.06, 0.34, 82, 1.35)), at(0.3, crack(0.065, 84, 4, 0.08)))),
  },
  // His banner: snow packed between two hands, twice, and a pleased huff.
  cutIn: {
    drive: 4,
    length: 0.47,
    make: (rate, len) => finish(rate, len, mix(crunch(rate, 0, 0.13, 91, 1500), at(1.1, crunch(rate, 0.14, 0.14, 93, 1900)), at(0.5, stomp(0.145, 110, 0.03)), at(0.8, says(rate, 95, [[0.26, 150], [0.34, 205], [0.46, 170]], [[0.25, -36], [0.29, -4], [0.35, 0], [0.4, -8], [0.465, -36]], [[0.26, 0.2], [0.35, 0.7], [0.46, 0.3]])))),
  },
  // He's gone: four steps through the snow, each softer and farther away.
  leave: {
    drive: 2,
    length: 0.912,
    make: (rate, len) => finish(rate, len, mix(...[0, 0.23, 0.46, 0.69].flatMap((t0, i) => [at(0.9 * 0.62 ** i, stomp(t0, 70 - 3 * i)), at(1.1 * 0.62 ** i, crunch(rate, t0 + 0.008, 0.2, 101 + 3 * i, 1500 - 120 * i))]))),
  },
  // The Last Stand's leap: snow kicked away, and a roar that climbs with him.
  lastLeap: {
    drive: 2,
    length: 0.75,
    make: (rate, len) => finish(rate, len, mix(at(0.7, stomp(0.06, 75)), at(0.9, crunch(rate, 0, 0.2, 111)), says(rate, 113, [[0.08, 120], [0.3, 215], [0.5, 262], [0.74, 200]], [[0.08, -30], [0.16, -5], [0.32, 0], [0.55, -3], [0.75, -36]], [[0.08, 0.1], [0.3, 1], [0.74, 0.6]], 0.6), at(1.1, whoosh(rate, 0.12, 0.62, 400, 1900, 115, 0.6)))),
  },
  // He lands, and his wall of ice comes up out of the ground.
  lastCrash: {
    drive: 9,
    length: 0.565,
    make: (rate, len) => finish(rate, len, mix(at(1.1, stomp(0, 58, 0.1)), at(1.1, burst(rate, 0.002, 0.3, 121, 1.6)), at(0.5, crack(0.03, 123, 14, 0.36)), at(0.6, whoosh(rate, 0.05, 0.4, 500, 2600, 125, 0.5)))),
  },
  // The 25 blows, one every 80 ms, on his wall: each cracks the ice, with a dull knock under it.
  lastSlashes: {
    drive: 4,
    length: 2.079,
    make: (rate, len) => {
      const r = rng(131);
      const blows = Array.from({ length: 25 }, (_, k) => ({ gain: k % 3 ? 0.65 + 0.2 * r() : 1, hz: 1500 + 1700 * r(), low: 150 + 90 * r(), next: 0.008 + 0.014 * r() }));
      const n = noise(133);
      const age = (t: number) => (t < 0.004 ? 9 : (t - 0.004) % 0.08);
      const chips = falling(rate, (t) => 300 + 4600 * Math.exp(-age(t) / 0.014), () => n(0), 2);
      const level = env([[0, 0], [1.93, 0], [len, -36]]);
      return finish(rate, len, (t) => {
        const w = chips(t);
        const k = Math.floor((t - 0.004) / 0.08);
        if (k < 0) return 0;
        const { gain, hz, low, next } = blows[Math.min(24, k)]!;
        const a = t - 0.004 - Math.min(24, k) * 0.08;
        const ring = (b: number, f: number) => (b < 0 || b > 0.06 ? 0 : Math.min(1, b / 0.0005) * (Math.sin(TAU * f * b) + 0.4 * Math.sin(TAU * 1.51 * f * b)) * Math.exp(-b / 0.011));
        const knock = Math.min(1, a / 0.002) * Math.sin(TAU * low * a) * Math.exp(-a / 0.024);
        return level(t) * gain * (0.7 * ring(a, hz) + 0.4 * ring(a - next, hz * 1.37) + 1.2 * w * Math.min(1, a / 0.002) * Math.exp(-a / 0.02) + knock);
      });
    },
  },
  // Hurt under the blows: a short "oof".
  lastGrunt1: {
    length: 0.241,
    make: (rate, len) => finish(rate, len, says(rate, 141, [[0, 230], [0.05, 205], [0.24, 115]], [[0, -24], [0.02, -3], [0.06, 0], [0.12, -6], [0.18, -16], [0.241, -40]], [[0, 0.8], [0.1, 0.4], [0.24, 0.1]], 0.7)),
  },
  // Hurt worse: a longer one, sinking and shaking.
  lastGrunt2: {
    length: 0.538,
    make: (rate, len) => finish(rate, len, growl(rate, (t) => glide([[0, 215], [0.08, 240], [0.25, 180], [0.54, 100]])(t) * (1 + 0.05 * Math.sin(TAU * 10 * t)), env([[0, -24], [0.04, -4], [0.1, 0], [0.24, -4], [0.36, -12], [0.46, -22], [0.538, -44]]), glide([[0, 0.5], [0.12, 0.9], [0.54, 0.1]]), 151, 0.6)),
  },
  // He falls: a long tired groan, all of him coming down in the snow, and one last huff into it.
  lastGroan: {
    drive: 2.5,
    length: 1.766,
    make: (rate, len) => finish(rate, len, mix(
      says(rate, 161, [[0, 175], [0.14, 190], [0.5, 130], [0.8, 84]], [[0, -22], [0.08, -2], [0.2, 0], [0.45, -5], [0.68, -14], [0.82, -36]], [[0, 0.3], [0.2, 0.8], [0.8, 0.05]], 0.5),
      at(0.7, stomp(0.78, 56, 0.1)), at(0.9, crunch(rate, 0.785, 0.42, 163, 1200)),
      at(0.35, says(rate, 165, [[1.3, 100], [1.42, 118], [1.7, 74]], [[1.28, -36], [1.38, -4], [1.46, 0], [1.6, -10], [1.74, -38]], 0.15, 1)),
    )),
  },
};

/**
 * Each one's peak as a share of a move's (synth.ts MOVE_PEAK), set by measuring: its loudest 30 ms as the ear weighs it (A-weighting)
 * matches the God King's sound for the same cue, at the level the game plays his.
 */
const PEAK: Record<ChampionCue, number> = {
  cant: 0.192, warn: 0.359, summon: 0.505, appear: 0.358, shout: 0.623, bolt: 0.848, hit: 0.99, slash: 0.823, cutIn: 0.786, leave: 0.798,
  lastLeap: 0.547, lastCrash: 0.791, lastSlashes: 0.939, lastGrunt1: 0.745, lastGrunt2: 0.628, lastGroan: 0.592,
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

export const SNOWMAN_SOUNDS = Object.fromEntries((Object.keys(MADE) as ChampionCue[]).map((cue) => [cue, (rate: number) => leveled(cue, rate)])) as ChampionSounds;
