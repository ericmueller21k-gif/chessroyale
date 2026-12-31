/**
 * What Rush's sounds are built of: struck wood, iron, stone, tin and gear teeth, a spring let go, a throat, a horn. Each is a pure function of
 * the sample rate (characters/synth.ts). Nothing rings: anything struck above 1.2 kHz is gone in a few hundredths of a second.
 */
import { bandpass, lowpass, noise, type Voice } from "../characters/synth.ts";

/** What a struck thing is made of. `modes`: [times its pitch, fade in s, level]. `click`: [fade in s, level] of the blow itself. `drop`: how far its pitch falls. */
interface Stuff { modes: readonly (readonly [number, number, number])[]; click: readonly [number, number]; drop?: number }
export const WOOD: Stuff = { modes: [[1, 0.032, 1], [2.3, 0.016, 0.5], [3.9, 0.008, 0.25]], click: [0.004, 0.25] };
export const IRON: Stuff = { modes: [[1, 0.055, 1], [1.47, 0.04, 0.7], [2.09, 0.028, 0.45], [2.9, 0.012, 0.3]], click: [0.003, 0.35] };
export const TOOTH: Stuff = { modes: [[1, 0.012, 1], [1.83, 0.008, 0.7], [3.1, 0.004, 0.4]], click: [0.002, 0.6] };
export const STONE: Stuff = { modes: [[1, 0.03, 1], [1.6, 0.022, 0.8], [2.2, 0.014, 0.6]], click: [0.014, 0.5] };
export const TIN: Stuff = { modes: [[1, 0.035, 1], [1.34, 0.028, 0.8], [1.93, 0.018, 0.6]], click: [0.003, 0.3] };
export const DRUM: Stuff = { modes: [[1, 0.11, 1], [1.6, 0.06, 0.5], [2.6, 0.035, 0.35], [4.1, 0.02, 0.2]], click: [0.007, 0.25], drop: 0.8 };

export interface Blow { at: number; hz: number; level: number; of: Stuff }
export const blow = (of: Stuff, at: number, hz: number, level = 1): Blow => ({ at, hz, level, of });
/** Things struck, each at its moment. */
export function blows(rate: number, list: readonly Blow[], seed = 1): Voice {
  const grit = lowpass(rate, 3800, noise(seed));
  return (t) => {
    const g = grit(t);
    let s = 0;
    for (const { at, hz, level, of } of list) {
      const d = t - at;
      if (d < 0 || d > of.modes[0]![1] * 7) continue;
      const turns = 2 * Math.PI * hz * (d + (of.drop ? (of.drop * (1 - Math.exp(-d * 28))) / 28 : 0));
      let v = of.click[1] * 2 * g * Math.exp(-d / of.click[0]);
      for (const [times, fade, l] of of.modes) v += l * Math.exp(-d / fade) * Math.sin(turns * times);
      s += level * Math.min(1, d / 0.0007) * v;
    }
    return s;
  };
}
/** Teeth of a ratchet passing one after another, `gap(i)` s apart, `hz(i)` each: a strong one and a weaker one by turns. */
export function teeth(count: number, from: number, gap: (i: number) => number, hz: (i: number) => number, level: (i: number) => number = () => 1): Blow[] {
  let at = from;
  return Array.from({ length: count }, (_, i) => {
    const b = blow(TOOTH, at, hz(i), level(i) * (i % 2 ? 0.75 : 1));
    at += gap(i);
    return b;
  });
}

/** A value going through points in time, straight from one to the next. */
export function line(t: number, points: readonly (readonly [number, number])[]): number {
  let [was, from] = points[0]!;
  for (const [at, to] of points) {
    if (t <= at) return at === was ? to : from + ((to - from) * (t - was)) / (at - was);
    [was, from] = [at, to];
  }
  return from;
}
export const mix = (...voices: readonly Voice[]): Voice => (t) => {
  let s = 0;
  for (const v of voices) s += v(t);
  return s;
};
export const times = (level: number, v: Voice): Voice => (t) => level * v(t);
/** Heard only as `open` lets it. */
export const shaped = (open: (t: number) => number, v: Voice): Voice => (t) => open(t) * v(t);

/** A flat spring let go at `at`: it slaps back and wobbles out. */
export function spring(rate: number, at: number, hz: number, fade: number): Voice {
  let p = 0;
  return (t) => {
    const d = t - at;
    if (d < 0) return 0;
    p += (hz * (1 + 0.7 * Math.exp(-d * 16)) * (1 + 0.1 * Math.sin(2 * Math.PI * 21 * d))) / rate;
    const a = 2 * Math.PI * p;
    return Math.min(1, d / 0.001) * Math.exp(-d / fade) * (0.68 + 0.32 * Math.cos(2 * Math.PI * 27 * d)) * (Math.sin(a) + 0.6 * Math.sin(2 * a) + 0.45 * Math.sin(3 * a) * Math.exp(-d * 9));
  };
}

/** Where a mouth's two loudest bands are, Hz. */
export const MOUTH = { uh: [600, 1080], ah: [720, 1120], oh: [470, 830], oo: [330, 700], eh: [540, 1350], mm: [240, 600] } as const;
type Mouth = readonly [number, number];
export const between = (a: Mouth, b: Mouth, part: number): Mouth => {
  const p = Math.max(0, Math.min(1, part));
  return [a[0] + (b[0] - a[0]) * p, a[1] + (b[1] - a[1]) * p];
};
export interface Throat {
  hz: (t: number) => number;
  open: (t: number) => number;
  mouth: (t: number) => Mouth;
  /** 0 (clean) to 1 (a growl). */
  rough?: number;
  breath?: number;
  /** Gears in the throat: [times a second, how deep]. */
  rattle?: readonly [number, number];
  seed?: number;
}
/** A voice of a toy: a rough buzz through a mouth. */
export function throat(rate: number, { hz, open, mouth, rough = 0.2, breath = 0.15, rattle, seed = 7 }: Throat): Voice {
  const shake = lowpass(rate, 40, noise(seed));
  const air = noise(seed + 90);
  let p = 0;
  let at: Mouth = mouth(0);
  const buzz: Voice = (t) => {
    p += (hz(t) * (1 + rough * 2.2 * shake(t))) / rate;
    const f = p % 1;
    // (Every other beat weaker: that's what a growl is.)
    const beat = Math.floor(p) % 2 ? 1 - 0.65 * rough : 1;
    return beat * (1 - 2 * f) + breath * air(t);
  };
  let now = 0;
  const same: Voice = () => now;
  const low = bandpass(rate, () => at[0], 4.5, same);
  const high = bandpass(rate, () => at[1], 6, same);
  const top = bandpass(rate, () => 2500, 4, same);
  const chest = lowpass(rate, 420, same);
  return (t) => {
    now = buzz(t);
    at = mouth(t);
    const gears = rattle ? 1 - rattle[1] * (0.5 + 0.5 * Math.tanh(4 * Math.sin(2 * Math.PI * rattle[0] * t))) : 1;
    return open(t) * gears * (0.3 * low(t) + 0.13 * high(t) + 0.02 * top(t) + 0.5 * chest(t));
  };
}

/** A war horn: the harder it's blown, the more of its upper notes speak (none past 1.15 kHz). */
export function horn(rate: number, hz: (t: number) => number, blown: (t: number) => number, seed = 5): Voice {
  const shake = lowpass(rate, 30, noise(seed));
  let p = 0;
  let n = 0;
  let loud: number[] = [];
  return (t) => {
    const f = hz(t) * (1 + 0.5 * shake(t));
    p += f / rate;
    // (How much of each note speaks is worked out a thousand times a second: that's plenty, and it's most of the work.)
    if (n++ % 24 === 0) {
      const b = Math.max(0, blown(t));
      loud = [];
      for (let k = 1; k * f < 1150; k++) loud.push(b ** (0.6 + 0.28 * k) / k ** 0.45);
    }
    // Each note's sine from the two before it.
    const x = 2 * Math.PI * (p % 1);
    const twice = 2 * Math.cos(x);
    let [was, is, s] = [0, Math.sin(x), 0];
    for (const l of loud) {
      s += l * is;
      [was, is] = [is, twice * is - was];
    }
    return s * (1 + 2 * shake(t));
  };
}

/** Grinding: grains of noise in a band, `grains` a second. */
export function grind(rate: number, hz: (t: number) => number, grains: number, seed: number): Voice {
  const pick = noise(seed);
  let g = 0;
  const n = bandpass(rate, hz, 1.4, noise(seed + 50));
  return (t) => {
    if (pick(t) > 1 - (2 * grains) / rate) g = 0.5 + 0.5 * Math.abs(pick(t));
    g *= 1 - 55 / rate;
    return g * n(t);
  };
}

/** A current jumping a gap: a low, spitting buzz that keeps catching and letting go. */
export function arc(rate: number, hz: number, seed: number): Voice {
  const spit = noise(seed);
  let on = 1;
  let now = 0;
  const same: Voice = () => now;
  const [body, edge] = [bandpass(rate, () => 520, 1.1, same), bandpass(rate, () => 1250, 1.3, same)];
  return (t) => {
    const n = spit(t);
    if (n > 1 - 110 / rate) on = on < 1 ? 1 : 0.12;
    // (Each spark is a crack and a burst of noise behind it.)
    const f = (t * hz) % 1;
    now = on * ((f < 0.1 ? 1.6 : -0.18) + 1.1 * n * Math.exp(-f * 7));
    return 0.55 * body(t) + 0.35 * edge(t);
  };
}
