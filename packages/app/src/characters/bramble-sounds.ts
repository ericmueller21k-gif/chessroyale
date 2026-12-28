/**
 * Bramble's, the honey bear's, sounds, synthesized (no files, no licenses), as the other bosses' are (Dec 27, 2026; played through
 * his kit and components/Bramble.tsx). Two things make them his: a real bear's voice (`bear`: a slow, uneven buzz deep in the throat, a second one an octave under it,
 * through a long muzzle's formants, with a lot of breath) and wet honey (`goo`: small bubbles of sound opening in something thick, and
 * `strand`: its sticky stretch). His ultimate has its own: the honeycomb's crackle as it sets, the net's rush, the sniff, his change, the
 * charge, the roar, the crunch and a happy lick.
 * Each is a pure function of the sample rate (its noise is seeded), so a test can measure it: every one stays under a piece's move.
 *
 * Which cue plays which: BRAMBLE_CUES (his figure's) and BRAMBLE_FX_CUES (his board art's, by sprite).
 */
import { bandpass, lowpass, noise, osc, render, rng, saw, sine, soft, soundCache, type Voice } from "./synth.ts";

export type BrambleSound =
  | "growl" | "sniff" | "huff" | "hurt" | "hum" | "step" | "thud" | "slosh" | "swing" | "splat" | "spill"
  | "dip" | "stretch" | "inhale" | "blow" | "release" | "wobble" | "drip" | "pop" | "landing" | "run"
  | "sweep" | "comb" | "net" | "wild" | "gallop" | "roar" | "crunch" | "lick" | "dry";

const lerp = (a: number, b: number, u: number) => a + (b - a) * Math.max(0, Math.min(1, u));
/** Noise with its highs rolled off twice: breath and fur, never a hiss. */
const murk = (rate: number, cut: number, seed: number): Voice => lowpass(rate, cut, lowpass(rate, cut, noise(seed)));
/** Up over `a` seconds, down over the last `r` of `dur`. */
const swell = (t: number, dur: number, a: number, r: number) => Math.min(1, t / a) * Math.max(0, Math.min(1, (dur - t) / r));

/** Sounds laid over each other: [starts at (s), samples, how loud]. */
function mix(rate: number, dur: number, parts: readonly (readonly [number, Float32Array, number?])[]): Float32Array {
  const out = new Float32Array(Math.ceil(dur * rate));
  for (const [at, s, k = 1] of parts) {
    const o = Math.round(at * rate);
    for (let i = 0; i < s.length && o + i < out.length; i++) out[o + i]! += s[i]! * k;
  }
  return out;
}

interface BearCall {
  dur: number;
  /** His throat's pitch over time (Hz): a big bear's is 45 to 110. */
  pitch: (t: number) => number;
  /** How far his mouth is open (0 closed: a hum through the nose; 1 a roar). */
  open: (t: number) => number;
  /** How rough: the uneven flutter of the throat (0 to 1). */
  rough: number;
  breath: number;
  loud: (t: number) => number;
  seed: number;
}
/** His voice: an uneven buzz with another an octave under it, driven hard as the mouth opens, through a long muzzle. */
function bear(rate: number, c: BearCall): Float32Array {
  const jitter = lowpass(rate, 18, noise(c.seed));
  const p = (t: number) => c.pitch(t) * (1 + 1.6 * c.rough * jitter(t));
  const throat = osc(rate, p, saw);
  const under = osc(rate, (t) => c.pitch(t) / 2, saw);
  const air = murk(rate, 3800, c.seed + 2);
  const flutter = lowpass(rate, 34, noise(c.seed + 4));
  const n = Math.ceil(c.dur * rate);
  const src = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    const beat = 1 - c.rough * 0.7 + c.rough * 5 * Math.abs(flutter(t));
    src[i] = Math.tanh((0.8 * throat(t) + 0.55 * under(t)) * beat * (1 + 2 * c.open(t))) + c.breath * 1.6 * air(t) * beat;
  }
  const read: Voice = (t) => src[Math.min(n - 1, Math.round(t * rate))]!;
  const f1 = bandpass(rate, (t) => lerp(210, 560, c.open(t)), 2.6, read);
  const f2 = bandpass(rate, (t) => lerp(620, 1150, c.open(t)), 3.2, read);
  const f3 = bandpass(rate, (t) => lerp(1500, 2350, c.open(t)), 3, read);
  const chest = lowpass(rate, 170, read);
  return render(rate, c.dur, (t) => {
    const o = c.open(t);
    return c.loud(t) * (1.3 * f1(t) + (0.25 + 0.75 * o) * f2(t) + 0.55 * o * f3(t) + 0.7 * chest(t));
  });
}

/** Air through his nose or mouth, its color sliding from `from` to `to`. */
function air(rate: number, dur: number, from: number, to: number, seed: number, env: (t: number) => number, q = 1): Float32Array {
  const v = bandpass(rate, (t) => lerp(from, to, t / dur), q, murk(rate, 5200, seed));
  return render(rate, dur, (t) => env(t) * 2 * v(t));
}

/** Thick honey moving: `n` small bubbles of sound over `dur`, each a round note rising as it opens, lower and slower than water's. */
function goo(rate: number, dur: number, n: number, low: number, high: number, seed: number): Float32Array {
  const r = rng(seed);
  const parts = Array.from({ length: n }, (_, i): readonly [number, Float32Array, number] => {
    const f = low + (high - low) * r();
    const d = 0.05 + 0.05 * r();
    const tone = osc(rate, (t) => f * (1 + 1.1 * (t / d) ** 2), sine);
    return [((i + 0.6 * r()) / n) * (dur - d), render(rate, d, (t) => Math.sin(Math.PI * Math.min(1, t / d)) ** 1.4 * tone(t)), 0.5 + 0.5 * r()];
  });
  const film = bandpass(rate, () => (low + high) * 0.9, 1.4, murk(rate, 1800, seed + 1));
  return mix(rate, dur, [[0, render(rate, dur, (t) => 0.5 * swell(t, dur, dur * 0.2, dur * 0.5) * film(t))], ...parts]);
}

/** Honey stretching: sticky little catches and lets-go, closer together as it thins, its note climbing. */
function strand(rate: number, dur: number, from: number, to: number, seed: number): Float32Array {
  const r = rng(seed);
  const parts: [number, Float32Array, number][] = [];
  for (let t = 0.01; t < dur - 0.03; t += lerp(0.055, 0.02, t / dur) * (0.7 + 0.6 * r())) {
    const f = lerp(from, to, t / dur) * (0.9 + 0.2 * r());
    const tone = osc(rate, (u) => f * (1 + 6 * u), sine);
    const tack = bandpass(rate, () => f * 2.4, 2, noise(seed + Math.round(t * 1000)));
    parts.push([t, render(rate, 0.03, (u) => Math.exp(-u / 0.008) * (0.8 * tone(u) + 0.8 * tack(u))), 0.5 + 0.5 * r()]);
  }
  return mix(rate, dur, parts);
}

/** A heavy weight coming down: `f` its body's lowest note, `soft` how much fur and dust is in it. */
function thud(rate: number, dur: number, f: number, dust: number, seed: number): Float32Array {
  const body = osc(rate, (t) => f + f * 1.5 * Math.exp(-t / 0.025), sine);
  const fur = murk(rate, 480, seed);
  return render(rate, dur, (t) => Math.min(1, t / 0.003) * Math.exp(-t / (dur * 0.27)) * (1.2 * body(t) + dust * 1.6 * fur(t)));
}

/** Something wet slapped down: a flat smack, then the goo under it. */
function slap(rate: number, dur: number, bright: number, seed: number): Float32Array {
  const smack = bandpass(rate, (t) => lerp(bright, bright * 0.4, t / 0.06), 1, noise(seed));
  const low = osc(rate, (t) => 95 + 130 * Math.exp(-t / 0.018), sine);
  return mix(rate, dur, [[0, render(rate, Math.min(dur, 0.16), (t) => Math.min(1, t / 0.002) * (1.3 * Math.exp(-t / 0.022) * smack(t) + 0.9 * Math.exp(-t / 0.045) * low(t)))], [0.05, goo(rate, dur - 0.05, Math.round(dur * 16), 190, 420, seed + 7), 0.45]]);
}

/** Something hard bitten through: `n` cracks over `dur`. */
function cracks(rate: number, dur: number, n: number, seed: number): Float32Array {
  const r = rng(seed);
  return mix(rate, dur, Array.from({ length: n }, (_, i): readonly [number, Float32Array, number] => {
    const c = bandpass(rate, () => 700 + 1500 * r(), 1.6, noise(seed + 11 * i));
    return [(i / n) * (dur - 0.05) + 0.02 * r(), render(rate, 0.05, (t) => Math.min(1, t / 0.001) * Math.exp(-t / 0.009) * 2 * c(t)), 0.5 + 0.5 * r()];
  }));
}

const sniffs = (rate: number, n: number, seed: number): Float32Array =>
  mix(rate, 0.17 * n + 0.06, Array.from({ length: n }, (_, i): readonly [number, Float32Array, number] => [i * 0.17, air(rate, 0.12, 900, 2100, seed + i, (t) => Math.sin(Math.PI * Math.min(1, t / 0.12)) ** 1.5, 1.6), 0.7 + (0.3 * i) / n]));

const SOUNDS: Record<BrambleSound, (rate: number) => Float32Array> = {
  // His voice.
  growl: (rate) => bear(rate, { dur: 0.8, pitch: (t) => lerp(66, 52, t / 0.8), open: (t) => 0.35 * Math.sin(Math.PI * Math.min(1, t / 0.8)), rough: 0.75, breath: 0.25, loud: (t) => swell(t, 0.8, 0.08, 0.35), seed: 4001 }),
  sniff: (rate) => sniffs(rate, 2, 4011),
  huff: (rate) => mix(rate, 0.42, [[0, air(rate, 0.4, 950, 420, 4021, (t) => Math.min(1, t / 0.03) * Math.exp(-t / 0.13), 0.7)], [0.01, bear(rate, { dur: 0.3, pitch: () => 58, open: () => 0.1, rough: 0.5, breath: 0.6, loud: (t) => swell(t, 0.3, 0.03, 0.22), seed: 4023 }), 0.35]]),
  hurt: (rate) => bear(rate, { dur: 0.4, pitch: (t) => lerp(128, 74, t / 0.4), open: (t) => lerp(0.75, 0.1, t / 0.4), rough: 0.5, breath: 0.3, loud: (t) => swell(t, 0.4, 0.015, 0.28), seed: 4031 }),
  hum: (rate) => bear(rate, { dur: 0.7, pitch: (t) => 84 + 12 * Math.sin(Math.PI * Math.min(1, t / 0.3)) + (t > 0.32 ? 16 * Math.sin(Math.PI * Math.min(1, (t - 0.32) / 0.38)) : 0), open: () => 0.08, rough: 0.22, breath: 0.15, loud: (t) => swell(t, 0.7, 0.06, 0.22) * (Math.abs(t - 0.31) < 0.04 ? 0.35 : 1), seed: 4041 }),
  // His weight, and his jar.
  step: (rate) => thud(rate, 0.26, 44, 0.8, 4051),
  thud: (rate) => mix(rate, 0.6, [[0, thud(rate, 0.5, 36, 1, 4061)], [0.03, goo(rate, 0.4, 5, 200, 380, 4063), 0.3]]),
  slosh: (rate) => mix(rate, 0.5, [[0, goo(rate, 0.5, 8, 170, 360, 4071)], [0.02, air(rate, 0.3, 700, 380, 4073, (t) => Math.sin(Math.PI * Math.min(1, t / 0.3)), 1), 0.4]]),
  swing: (rate) => air(rate, 0.3, 380, 1250, 4081, (t) => Math.sin(Math.PI * Math.min(1, t / 0.3)) ** 2, 1.1),
  splat: (rate) => slap(rate, 0.22, 1500, 4091),
  spill: (rate) => mix(rate, 0.95, [0, 0.2, 0.42, 0.68].map((at, i): readonly [number, Float32Array, number] => [at, goo(rate, 0.24, 3, 130 + 20 * i, 240 + 30 * i, 4101 + i), 1 - 0.15 * i])),
  // The wand and the bubble.
  dip: (rate) => mix(rate, 0.4, [[0, goo(rate, 0.34, 5, 140, 290, 4111)], [0, render(rate, 0.16, ((tone) => (t: number) => Math.sin(Math.PI * Math.min(1, t / 0.16)) * tone(t))(osc(rate, (t) => 190 - 80 * Math.min(1, t / 0.12), sine))), 1]]),
  stretch: (rate) => strand(rate, 0.7, 240, 720, 4121),
  inhale: (rate) => air(rate, 0.55, 480, 1350, 4131, (t) => swell(t, 0.55, 0.3, 0.12) ** 1.3, 0.9),
  blow: (rate) => {
    const dur = 1.1;
    const ring = osc(rate, (t) => lerp(330, 150, t / dur) * (1 + 0.03 * Math.sin(2 * Math.PI * 9 * t)), sine);
    return mix(rate, dur, [[0, air(rate, dur, 1150, 620, 4141, (t) => swell(t, dur, 0.12, 0.35) * (0.85 + 0.15 * Math.sin(2 * Math.PI * 11 * t)), 1.3)], [0, render(rate, dur, (t) => swell(t, dur, 0.3, 0.3) * ring(t)), 0.35]]);
  },
  release: (rate) => mix(rate, 0.22, [[0, render(rate, 0.16, ((tone) => (t: number) => Math.min(1, t / 0.006) * Math.exp(-t / 0.05) * tone(t))(osc(rate, (t) => 210 + 420 * Math.min(1, t / 0.1), sine)))], [0.02, strand(rate, 0.12, 500, 800, 4151), 0.4]]),
  // The honey pieces.
  wobble: (rate) => render(rate, 0.5, ((tone) => (t: number) => swell(t, 0.5, 0.04, 0.35) * tone(t))(osc(rate, (t) => 185 * (1 + 0.16 * Math.sin(2 * Math.PI * 5.5 * t) * Math.exp(-t / 0.3)) + 60 * t, sine))),
  drip: (rate) => render(rate, 0.09, ((tone) => (t: number) => Math.min(1, t / 0.003) * Math.exp(-t / 0.022) * tone(t))(osc(rate, (t) => 380 + 2600 * t, sine))),
  pop: (rate) => mix(rate, 0.34, [[0, render(rate, 0.1, ((lip, low) => (t: number) => Math.min(1, t / 0.0015) * (1.1 * Math.exp(-t / 0.012) * lip(t) + 1.2 * Math.exp(-t / 0.03) * low(t)))(bandpass(rate, () => 980, 1, noise(4161)), osc(rate, (t) => 300 + 900 * Math.min(1, t / 0.05), sine)))], [0.06, goo(rate, 0.26, 5, 300, 620, 4163), 0.5]]),
  landing: (rate) => mix(rate, 0.5, [[0, slap(rate, 0.46, 820, 4171)], [0, thud(rate, 0.2, 60, 0.3, 4173), 0.6]]),
  run: (rate) => goo(rate, 0.6, 7, 220, 460, 4181),
  // The ultimate: the sweep, the honeycomb, the net.
  sweep: (rate) => mix(rate, 0.95, [[0, air(rate, 0.75, 320, 1500, 4191, (t) => Math.sin(Math.PI * Math.min(1, t / 0.75)) ** 1.6, 1)], [0.12, strand(rate, 0.6, 300, 640, 4193), 0.45], [0.35, goo(rate, 0.6, 9, 180, 400, 4195), 0.7]]),
  comb: (rate) => mix(rate, 1.2, [[0, goo(rate, 0.8, 12, 160, 420, 4201), 0.7], [0.25, cracks(rate, 0.85, 18, 4203), 0.28]]),
  net: (rate) => mix(rate, 0.8, [[0, air(rate, 0.45, 380, 2100, 4211, (t) => Math.min(1, t / 0.4) ** 2 * Math.max(0, Math.min(1, (0.45 - t) / 0.04)), 1.1)], [0, strand(rate, 0.44, 380, 1150, 4213), 0.6], [0.42, slap(rate, 0.38, 1100, 4215), 1.1]]),
  dry: (rate) => cracks(rate, 0.5, 9, 4221),
  // The wild bear: the change (a breath pulled in under a growl that climbs), the charge, the roar, the bite, and himself again.
  wild: (rate) => mix(rate, 0.75, [[0, bear(rate, { dur: 0.75, pitch: (t) => lerp(46, 104, (t / 0.75) ** 2), open: (t) => lerp(0, 0.8, t / 0.75), rough: 1, breath: 0.5, loud: (t) => lerp(0.35, 1, t / 0.6) * swell(t, 0.75, 0.05, 0.08), seed: 4231 })], [0, air(rate, 0.6, 400, 1700, 4233, (t) => swell(t, 0.6, 0.5, 0.05), 0.9), 0.4]]),
  gallop: (rate) => mix(rate, 0.34, [[0, thud(rate, 0.2, 48, 1, 4241)], [0.09, thud(rate, 0.24, 40, 1, 4243)]]),
  roar: (rate) => bear(rate, { dur: 1.15, pitch: (t) => (t < 0.25 ? lerp(74, 112, t / 0.25) : lerp(112, 58, (t - 0.25) / 0.9)), open: (t) => swell(t, 1.15, 0.12, 0.5), rough: 1, breath: 0.7, loud: (t) => swell(t, 1.15, 0.05, 0.5), seed: 4251 }),
  crunch: (rate) => mix(rate, 0.5, [[0, cracks(rate, 0.16, 7, 4261)], [0, thud(rate, 0.16, 70, 0.5, 4263), 0.8], [0.2, cracks(rate, 0.14, 5, 4265), 0.7], [0.08, goo(rate, 0.4, 7, 190, 400, 4267), 0.7]]),
  lick: (rate) => mix(rate, 0.75, [[0, air(rate, 0.16, 600, 1500, 4271, (t) => Math.sin(Math.PI * Math.min(1, t / 0.16)), 2)], [0.02, goo(rate, 0.18, 3, 320, 560, 4273), 0.6], [0.24, bear(rate, { dur: 0.48, pitch: (t) => 88 + 20 * Math.sin(Math.PI * Math.min(1, t / 0.48)), open: () => 0.06, rough: 0.2, breath: 0.15, loud: (t) => swell(t, 0.48, 0.06, 0.2), seed: 4275 }), 0.8]]),
};

/** Trims each to sit under a move's loudness; a soft ceiling keeps the peaks under half of its. What he plays most often is the quietest. */
const LEVEL: Record<BrambleSound, number> = {
  growl: 0.14,
  sniff: 0.19,
  huff: 0.24,
  hurt: 0.11,
  hum: 0.069,
  step: 0.097,
  thud: 0.18,
  slosh: 0.058,
  swing: 0.18,
  splat: 0.13,
  spill: 0.1,
  dip: 0.054,
  stretch: 0.19,
  inhale: 0.12,
  blow: 0.085,
  release: 0.1,
  wobble: 0.032,
  drip: 0.046,
  pop: 0.13,
  landing: 0.18,
  run: 0.053,
  sweep: 0.14,
  comb: 0.14,
  net: 0.21,
  dry: 0.25,
  wild: 0.17,
  gallop: 0.14,
  roar: 0.14,
  crunch: 0.16,
  lick: 0.083,
};

const cache = soundCache("bramble");
/** The samples for one of his sounds at a sample rate (made once, then reused). */
export function brambleSound(name: BrambleSound, rate: number): Float32Array {
  const key = `${name}@${rate}`;
  let s = cache.get(key);
  if (!s) {
    s = SOUNDS[name](rate).map((v) => soft(v * LEVEL[name]));
    cache.set(key, s);
  }
  return s;
}

export const BRAMBLE_SOUNDS = Object.keys(SOUNDS) as BrambleSound[];

/** His figure's cues (bramble.ts), each with its sound. */
export const BRAMBLE_CUES: Readonly<Record<string, BrambleSound>> = {
  drop: "swing", land: "thud", shake: "slosh", huff: "huff", step: "step", swing: "swing", splat: "splat", hurt: "hurt", roar: "growl", sit: "thud",
  spill: "spill", happy: "hum", dip: "dip", stretch: "stretch", breath: "inhale", blow: "blow", release: "release", sweep: "sweep", sniff: "sniff",
};
/** His cues gone wild, and his things' (bramble-wild.ts). */
export const BRAMBLE_WILD_CUES: Readonly<Record<string, BrambleSound>> = {
  wild: "wild", slam: "thud", roar: "roar", gallop: "gallop", crunch: "crunch", thrash: "growl", calm: "huff", sit: "step", lick: "lick", take: "slosh", put: "slosh",
};
/** His board art's cues (effects/bramble.ts), each with its sound. */
export const BRAMBLE_FX_CUES: Readonly<Record<string, BrambleSound>> = { born: "wobble", drip: "drip", pop: "pop", land: "landing", run: "run", hit: "splat" };
/** The trap's cues (effects/bramble-trap.ts). `spread` and `dry` come from every cell: whoever lays the comb plays them once for all of it. */
export const BRAMBLE_TRAP_CUES: Readonly<Record<string, BrambleSound>> = { spread: "comb", dry: "dry", wipe: "run", net: "net", seal: "splat", torn: "splat" };
