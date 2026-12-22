/**
 * The Bunny's sounds (bunny.ts), made here from nothing: no files, no samples. One for each of the God King's cues (champion-voices.ts
 * `ChampionCue`), as long as his and as loud (PEAK below), so each fits the moment it plays in.
 *
 * They're built from five things: a soft hop (`hop`: a padded thump with a small spring in it), an egg through the air (`whoosh`), its
 * shell breaking (`crack`: a handful of tiny clicks), what's inside landing (`splat`: wet noise closing down, a few bubbles after it) and
 * his voice (`squeak`: a small round tone that slides, never shrill).
 */
import { GOD_KING_WARN } from "@chessroyale/core";
import type { ChampionCue, ChampionSounds } from "./champion-voices.ts";
import { env, falling, glide, highpass, steep } from "./god-king-made.ts";
import { bandpass, lowpass, MOVE_PEAK, noise, render, rng, type Voice } from "./synth.ts";

// ---- Building blocks. Each takes the time `t` and is called once per sample, in order. ----

const TAU = 2 * Math.PI;
const mix = (...vs: readonly Voice[]): Voice => (t) => {
  let s = 0;
  for (const v of vs) s += v(t);
  return s;
};
const at = (gain: number, v: Voice): Voice => (t) => gain * v(t);

/** A soft hop at `on`: a padded thump falling to `hz`, and a little spring rising out of it (`spring`, 0 for none). */
function hop(on: number, hz: number, spring = 0.5): Voice {
  return (t) => {
    const a = t - on;
    if (a < 0 || a > 0.4) return 0;
    const thump = Math.sin(TAU * hz * (a + 0.016 * (1 - Math.exp(-a / 0.016)))) * Math.exp(-a / 0.05);
    // (The spring's pitch climbs an octave in a tenth of a second: its phase, worked out whole.)
    const up = Math.sin(TAU * hz * 2.2 * ((0.1 / Math.LN2) * (2 ** (a / 0.1) - 1))) * Math.min(1, a / 0.012) * Math.exp(-a / 0.045);
    return Math.min(1, a / 0.003) * (thump + spring * up);
  };
}
/** Air from `on` for `len`, swelling to its loudest `peak` of the way in, its pitch going `from` to `to` Hz. */
function whoosh(rate: number, on: number, len: number, from: number, to: number, seed: number, peak = 0.5): Voice {
  const n = noise(seed);
  const k = (t: number) => Math.max(0, Math.min(1, (t - on) / len));
  const band = bandpass(rate, (t) => from * (to / from) ** k(t), 1.3, () => n(0));
  return (t) => {
    const v = band(t);
    const x = k(t);
    return x <= 0 || x >= 1 ? 0 : v * Math.sin((Math.PI / 2) * (x < peak ? x / peak : (1 - x) / (1 - peak))) ** 2;
  };
}
/** An eggshell breaking at `on`: `n` tiny clicks tumbling out over `len`, each a brief ring of its own. */
function crack(on: number, seed: number, n = 7, len = 0.045): Voice {
  const r = rng(seed);
  const clicks = Array.from({ length: n }, (_, i) => ({ at: on + (i ? len * r() ** 1.4 : 0), hz: 1900 + 3200 * r(), gain: i ? 0.35 + 0.5 * r() : 1 }));
  return (t) => {
    let s = 0;
    for (const c of clicks) {
      const a = t - c.at;
      if (a >= 0 && a < 0.03) s += c.gain * Math.min(1, a / 0.0004) * Math.sin(TAU * c.hz * a) * Math.exp(-a / 0.004);
    }
    return s;
  };
}
/** What's in it landing at `on`: wet noise whose top closes down, then a few bubbles, `len` in all. */
function splat(rate: number, on: number, len: number, seed: number, top = 5200): Voice {
  const n = noise(seed);
  const wet = falling(rate, (t) => 260 + top * Math.exp(-Math.max(0, t - on) / (len * 0.16)), () => n(0), 2);
  const r = rng(seed + 1);
  const bubbles = Array.from({ length: 4 }, (_, i) => ({ at: on + len * (0.14 + 0.17 * i + 0.06 * r()), hz: 330 + 420 * r(), gain: 0.24 - 0.04 * i }));
  return (t) => {
    const v = wet(t);
    const a = t - on;
    if (a < 0) return 0;
    let s = 1.6 * v * Math.min(1, a / 0.003) * Math.exp(-a / (len * 0.24));
    for (const b of bubbles) {
      const d = t - b.at;
      // (A bubble: a short tone sliding up as it closes.)
      if (d >= 0 && d < 0.05) s += b.gain * Math.sin((Math.PI * d) / 0.05) * Math.sin(TAU * (b.hz * d + 9 * b.hz * d * d));
    }
    return s;
  };
}
/** His voice: a small round tone at `f0(t)` with a little of its second and third harmonics, a flutter and a breath of air. */
function squeak(rate: number, f0: (t: number) => number, level: (t: number) => number, seed: number, breath = 0.12): Voice {
  const n = noise(seed);
  const air = bandpass(rate, (t) => 2.2 * f0(t), 2, () => n(0));
  let phase = 0;
  return (t) => {
    phase += (f0(t) * (1 + 0.012 * Math.sin(TAU * 27 * t))) / rate;
    const v = Math.sin(TAU * phase) + 0.38 * Math.sin(TAU * 2 * phase) + 0.14 * Math.sin(TAU * 3 * phase);
    return level(t) * (v + breath * air(t));
  };
}
const finish = (rate: number, len: number, v: Voice) => render(rate, len, highpass(rate, 35, steep(rate, 14000, v, 2)));

// ---- The sounds ----

/** `drive`: how hard its sharpest peaks are rounded off, so a short crack is as loud as the King's sound with no higher a peak. */
type Made = { drive?: number; length: number; make: (rate: number, length: number) => Float32Array };
const MADE: Record<ChampionCue, Made> = {
  // No charges left, his basket is empty: a small sad squeak, the second note lower.
  cant: {
    length: 0.26,
    make: (rate, len) => {
      const v = squeak(rate, glide([[0, 640], [0.09, 600], [0.1, 500], [0.26, 410]]), env([[0, -24], [0.02, -2], [0.06, 0], [0.09, -16], [0.105, -14], [0.13, -1], [0.18, -5], [0.26, -32]]), 1, 0.05);
      return render(rate, len, lowpass(rate, 2400, v));
    },
  },
  // The Last Stand's warning: his hind foot thumping the ground, as a rabbit does, with a high alarmed squeak on each.
  warn: {
    length: 0.43,
    make: (rate, len) => {
      const beats = [0, 0.117, 0.236, 0.354];
      const pip = squeak(rate, (t) => 1020 + 90 * Math.floor(t / 0.118), (t) => {
        const a = t - Math.max(...beats.filter((b) => t >= b));
        return a > 0.062 ? 0 : Math.sin((Math.PI * a) / 0.062) ** 0.7;
      }, 2);
      return finish(rate, len, mix(at(0.5, pip), ...beats.map((b) => at(0.65, hop(b, 95, 0)))));
    },
  },
  // He's called: hop, hop, hop, each nearer, quicker and higher, his eggs knocking softly in the basket, then an egg winding up.
  summon: {
    drive: 1.5,
    length: 1.668,
    make: (rate, len) => {
      const parts: Voice[] = [];
      let [t0, gap, i] = [0, 0.3, 0];
      while (t0 < 1.2) {
        parts.push(at(0.45 + 0.45 * (t0 / 1.2), hop(t0, 120 + 14 * i, 0.7)), at(0.12, crack(t0 + 0.09, 10 + i, 2, 0.03)));
        t0 += gap;
        gap = Math.max(0.14, gap * 0.85);
        i++;
      }
      return finish(rate, len, mix(...parts, at(0.5, whoosh(rate, 0.85, 0.8, 500, 3600, 31, 0.85))));
    },
  },
  // He's there: he lands, his eggs bouncing in the basket, and says hello.
  appear: {
    drive: 2,
    length: 0.516,
    make: (rate, len) => finish(rate, len, mix(hop(0.004, 110, 0.5), at(0.25, crack(0.1, 41, 3, 0.1)), at(0.35, squeak(rate, glide([[0.17, 760], [0.24, 900], [0.3, 1150], [0.44, 1250]]), env([[0.17, -30], [0.2, -4], [0.25, -8], [0.28, -2], [0.34, 0], [0.4, -8], [0.5, -36]]), 42)))),
  },
  // His battle cry, as fierce as he gets: a quick squeak that jumps up.
  shout: {
    length: 0.32,
    make: (rate, len) => finish(rate, len, squeak(rate, glide([[0, 700], [0.05, 820], [0.1, 1320], [0.18, 1400], [0.32, 1000]]), env([[0, -26], [0.03, -7], [0.07, -5], [0.1, 0], [0.18, -1], [0.24, -9], [0.32, -36]]), 51, 0.25)),
  },
  // The throw: the egg leaves his paw with a pop, the air rushes after it, and it bursts on the square (bunny-fx.tsx).
  bolt: { drive: 2.5, length: 0.325, make: (rate, len) => finish(rate, len, mix(at(0.8, hop(0.002, 210, 0.9)), at(1.7, whoosh(rate, 0, 0.21, 900, 3800, 61, 0.35)), at(0.7, crack(0.195, 62, 6, 0.03)), at(1.2, splat(rate, 0.2, 0.12, 63)))) },
  // The boss is hit: shell, then splat.
  hit: { drive: 7, length: 0.114, make: (rate, len) => finish(rate, len, mix(at(0.8, crack(0, 71, 6, 0.03)), at(1.2, splat(rate, 0.004, 0.11, 72, 7000)), at(0.6, hop(0, 150, 0)))) },
  // One throw of his strike: a whoosh, a crack and a splat.
  slash: {
    drive: 2.5,
    length: 0.408,
    make: (rate, len) => finish(rate, len, mix(at(1.3, whoosh(rate, 0, 0.09, 1400, 4600, 81, 0.6)), at(0.75, crack(0.06, 82, 8)), at(1.3, splat(rate, 0.065, 0.32, 83)), at(0.45, hop(0.06, 130, 0)))),
  },
  // His banner: an egg spinning up into the air, and caught again with a soft pat and a bright little squeak.
  cutIn: {
    drive: 1.5,
    length: 0.47,
    make: (rate, len) => finish(rate, len, mix(at(1.2, whoosh(rate, 0, 0.23, 700, 5000, 91, 0.8)), at(0.9, hop(0.205, 170, 0.6)), at(0.4, crack(0.21, 92, 3, 0.02)), at(0.5, squeak(rate, glide([[0.22, 1050], [0.3, 1400], [0.44, 1580]]), env([[0.22, -30], [0.25, -4], [0.32, 0], [0.38, -9], [0.46, -36]]), 93)))),
  },
  // He's gone: four hops, each softer and farther away.
  leave: {
    drive: 4,
    length: 0.912,
    make: (rate, len) => finish(rate, len, mix(...[0, 0.2, 0.42, 0.65].map((t0, i) => at(0.9 * 0.62 ** i, hop(t0, 230 - 14 * i, 1))), at(0.9, whoosh(rate, 0, 0.8, 2400, 700, 101, 0.12)))),
  },
  // The Last Stand's leap: one great spring off the ground, his ears beating the air as he climbs.
  lastLeap: {
    drive: 4,
    length: 0.75,
    make: (rate, len) => {
      const spring = (t: number) => {
        const a = t - 0.09;
        if (a < 0) return 0;
        // (A tone climbing two octaves with a wobble, like a spring let go.)
        const phase = 260 * ((0.17 / Math.LN2) * (2 ** (Math.min(a, 0.34) / 0.17) - 1) + Math.max(0, a - 0.34) * 4);
        return Math.min(1, a / 0.01) * Math.exp(-a / 0.16) * Math.sin(TAU * phase + 1.1 * Math.sin(TAU * 21 * a));
      };
      return finish(rate, len, mix(at(0.5, hop(0.08, 140, 0)), at(0.9, spring), ...[0.26, 0.36, 0.46, 0.56, 0.65].map((t0, i) => at(1 - 0.12 * i, whoosh(rate, t0, 0.085, 1000 + 200 * i, 1700 + 300 * i, 112 + i)))));
    },
  },
  // He lands and the whole basket goes up: a big soft thump, shells cracking and the first eggs coming down.
  lastCrash: {
    drive: 7,
    length: 0.565,
    make: (rate, len) => finish(rate, len, mix(at(1.3, hop(0, 66, 0)), at(0.5, hop(0.004, 105, 0.3)), at(0.8, crack(0.002, 121, 12, 0.1)), at(1.1, splat(rate, 0.01, 0.4, 122, 6500)), at(0.5, splat(rate, 0.2, 0.2, 124)), at(0.4, splat(rate, 0.33, 0.2, 126)))),
  },
  // The 25 blows, one every 80 ms, on the basket: each cracks an egg, with a wet note of its own under it.
  lastSlashes: {
    drive: 4,
    length: 2.079,
    make: (rate, len) => {
      const r = rng(131);
      const blows = Array.from({ length: 25 }, (_, k) => ({ gain: k % 3 ? 0.65 + 0.2 * r() : 1, hz: 2000 + 1900 * r(), low: 190 + 130 * r(), next: 0.008 + 0.014 * r() }));
      const n = noise(133);
      const age = (t: number) => (t < 0.004 ? 9 : (t - 0.004) % 0.08);
      const wet = falling(rate, (t) => 300 + 5200 * Math.exp(-age(t) / 0.016), () => n(0), 2);
      const level = env([[0, 0], [1.93, 0], [len, -36]]);
      return finish(rate, len, (t) => {
        const w = wet(t);
        const k = Math.floor((t - 0.004) / 0.08);
        if (k < 0) return 0;
        const { gain, hz, low, next } = blows[Math.min(24, k)]!;
        const a = t - 0.004 - Math.min(24, k) * 0.08;
        const click = (b: number, f: number) => (b < 0 || b > 0.03 ? 0 : Math.min(1, b / 0.0004) * Math.sin(TAU * f * b) * Math.exp(-b / 0.004));
        const thud = Math.min(1, a / 0.002) * Math.sin(TAU * low * a) * Math.exp(-a / 0.02);
        return level(t) * gain * (click(a, hz) + 0.6 * click(a - next, hz * 1.37) + 1.5 * w * Math.min(1, a / 0.002) * Math.exp(-a / 0.022) + 0.7 * thud);
      });
    },
  },
  // Hurt under the blows: a short "eep".
  lastGrunt1: {
    length: 0.241,
    make: (rate, len) => finish(rate, len, squeak(rate, glide([[0, 900], [0.05, 1180], [0.11, 1060], [0.24, 640]]), env([[0, -28], [0.03, -5], [0.06, 0], [0.11, -3], [0.16, -13], [0.241, -40]]), 141, 0.3)),
  },
  // Hurt worse: a longer one, sinking and trembling.
  lastGrunt2: {
    length: 0.538,
    make: (rate, len) => finish(rate, len, squeak(rate, (t) => glide([[0, 860], [0.07, 1080], [0.2, 900], [0.54, 480]])(t) * (1 + 0.05 * Math.sin(TAU * 11 * t)), env([[0, -24], [0.04, -4], [0.09, 0], [0.22, -5], [0.34, -13], [0.45, -24], [0.538, -44]]), 151, 0.3)),
  },
  // He falls: a tired little sigh, the basket tipping over, and one egg rolling away from it until it stops.
  lastGroan: {
    length: 1.766,
    make: (rate, len) => {
      const sigh = squeak(rate, glide([[0, 760], [0.12, 820], [0.5, 520], [0.85, 380]]), env([[0, -22], [0.07, -2], [0.18, 0], [0.4, -6], [0.65, -15], [0.85, -34], [0.9, -60]]), 161, 0.35);
      const knocks = [0.98, 1.08, 1.19, 1.32, 1.48, 1.67].map((t0, i) => at(0.2 - 0.028 * i, crack(t0, 170 + i, 1)));
      return finish(rate, len, mix((t) => (t < 0.9 ? sigh(t) : 0), at(0.6, hop(0.72, 100, 0)), at(0.25, crack(0.73, 162, 5, 0.09)), ...knocks));
    },
  },
};

/**
 * Each one's peak as a share of a move's (synth.ts MOVE_PEAK), set by measuring: its loudest 30 ms as the ear weighs it (A-weighting)
 * matches the God King's sound for the same cue, at the level the game plays his.
 */
const PEAK: Record<ChampionCue, number> = {
  cant: 0.103, warn: 0.269, summon: 0.519, appear: 0.27, shout: 0.36, bolt: 0.683, hit: 0.906, slash: 0.757, cutIn: 0.821, leave: 0.376,
  lastLeap: 0.482, lastCrash: 0.986, lastSlashes: 0.959, lastGrunt1: 0.442, lastGrunt2: 0.403, lastGroan: 0.596,
};

function leveled(cue: ChampionCue, rate: number): Float32Array {
  const { length, make, drive } = MADE[cue];
  let raw = make(rate, length);
  const topOf = () => raw.reduce((top, v) => Math.max(top, Math.abs(v)), 0);
  if (drive) {
    const k = drive / (topOf() || 1);
    const round = raw.map((v) => Math.tanh(k * v));
    raw = render(rate, round.length / rate, steep(rate, 14000, (t) => round[Math.min(round.length - 1, Math.round(t * rate))]!, 2));
  }
  const top = topOf();
  const gain = top > 0 ? (PEAK[cue] * MOVE_PEAK * (cue === "warn" ? GOD_KING_WARN.level : 1)) / top : 0;
  return raw.map((v) => v * gain);
}

export const BUNNY_SOUNDS = Object.fromEntries((Object.keys(MADE) as ChampionCue[]).map((cue) => [cue, (rate: number) => leveled(cue, rate)])) as ChampionSounds;
