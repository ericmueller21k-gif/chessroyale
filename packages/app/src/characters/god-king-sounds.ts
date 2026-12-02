/**
 * The God King's synthesized sounds (no files, no licenses; his others are files in public/sounds/god-king/). One so far:
 * `cant`, tapping him with no charges left (Eric, Oct 15: "a short, soft 'can't' sound"): two quick, muffled low notes
 * falling, like a soft "uh-uh", well under a move's loudness. A pure function of the sample rate, so a test can measure
 * it. Made ahead in the sound worker (warmSounds), as the bosses' are.
 */
import { lowpass, MOVE_PEAK, noise, osc, render, sine, soft, soundCache, type Voice } from "./synth.ts";

export type GodKingSound = "cant";

const SOUNDS: Record<GodKingSound, (rate: number) => Float32Array> = {
  // "Uh-uh": two short, round low notes, the second lower, each a soft swell that dies away (a little of its octave so
  // a phone's speaker carries it), muffled.
  cant: (rate) => {
    const note = (f: number) => {
      const o1 = osc(rate, () => f, sine);
      const o2 = osc(rate, () => 2 * f, sine);
      return (t: number) => o1(t) + 0.3 * o2(t);
    };
    const hi = note(233);
    const lo = note(175);
    const swell = (age: number, len: number) => (age < 0 || age > len ? 0 : Math.max(0, Math.sin((Math.PI * age) / len)) ** 0.8);
    return render(rate, 0.26, lowpass(rate, 1800, (t) => swell(t, 0.09) * hi(t) + swell(t - 0.11, 0.13) * lo(t)));
  },
};

/** Trims each to sit well under a move's loudness; a soft ceiling keeps the peaks under its. */
const LEVEL: Record<GodKingSound, number> = { cant: 0.13 };

const cache = soundCache("godKing");
/** The samples for one of his sounds at a sample rate (made once, then reused). */
export function godKingSound(name: GodKingSound, rate: number): Float32Array {
  const key = `${name}@${rate}`;
  let s = cache.get(key);
  if (!s) {
    s = SOUNDS[name](rate).map((v) => soft(v * LEVEL[name]));
    cache.set(key, s);
  }
  return s;
}

export const GOD_KING_SOUNDS = Object.keys(SOUNDS) as GodKingSound[];

/**
 * His Last Stand's warning (the blundered move lands, the red "??"), ours, made here from nothing (Eric, Dec 2: "his like warning
 * sound, I don't know if that's ours or not ... turn it to about half of the volume it is now. It's just a little freaky, like a
 * little obnoxiously loud"; then, of a first round that sounded nothing like it: "They should just be trying to match what we already
 * have"). It replaces warn.mp3, a CC0 8-bit alarm, and copies its shape, measured: four beeps 60 ms long, starting 0, 117, 236 and
 * 354 ms in, each a narrow pulse wave (on an eighth of the time) warbling 1,000 Hz, 880, then 1,000 again for 20 ms each; the first
 * lands on an impact, a short burst of noise and a low body falling from about 400 Hz to 250 over 110 ms. Three candidates:
 * - W4, faithful: that shape and that wave.
 * - W5, a touch rounder: a wider pulse (on a quarter of the time: fewer high harmonics), nothing over 4.5 kHz, softer beep edges.
 * - W6, a touch lower: W4 three half steps down (840 and 740 Hz), its impact lower too.
 * What made it harsh is kept out: no harmonic is made above 6 kHz (the old one had plenty up to 13), every beep fades in and out (no
 * click), and each is leveled to about half the old warning's loudness as the ear weighs it (about 6 dB down).
 */
export type GodKingWarn = "W4" | "W5" | "W6";

/** A note's start: up from nothing in `attack` seconds (a raised cosine, so it never clicks); 0 before it. */
const rise = (t: number, attack: number) => (t <= 0 ? 0 : t < attack ? 0.5 - 0.5 * Math.cos((Math.PI * t) / attack) : 1);
/** A decay from 1 with time constant `tau` (1 before it starts). */
const decay = (t: number, tau: number) => (t <= 0 ? 1 : Math.exp(-t / tau));

/**
 * A pulse wave built from its harmonics, on `duty` of each cycle (the old warning's: an eighth), its pitch following `freq(t)`. Only
 * the harmonics under `top` Hz, each fading out toward it, so a warbling note never has one switch on or off. Call once per sample.
 */
function pulse(rate: number, freq: (t: number) => number, duty: number, top: number): Voice {
  let phase = 0;
  return (t) => {
    const f = freq(t);
    phase += f / rate;
    let s = 0;
    for (let n = 1; n * f < top; n++) s += (Math.sin(Math.PI * n * duty) / n) * (1 - ((n * f) / top) ** 2) * Math.sin(2 * Math.PI * n * phase);
    return s;
  };
}

/** The old warning's beeps: their starts (seconds), each one's length, and its warble (the high pitch, the low, the high again). */
const BEEPS = [0, 0.117, 0.236, 0.354] as const;
const BEEP_S = 0.06;
/** The warble's pitch at `t` into a beep: `hi` for 20 ms, `lo` for 20, `hi` again, gliding 3 ms between them. */
const warble = (hi: number, lo: number) => (t: number) => hi + (lo - hi) * (rise(t - 0.0185, 0.003) - rise(t - 0.0385, 0.003));

type Alarm = { readonly hi: number; readonly lo: number; readonly duty: number; readonly top: number; readonly edge: number; readonly body: readonly [number, number] };
/** Four warbling beeps over an impact (see GodKingWarn). `edge`: each beep's fade in and out (s); `body`: the impact's low pitch, from and to. */
function alarm(rate: number, a: Alarm): readonly [number, Voice] {
  const beeps = BEEPS.map((at) => {
    const p = pulse(rate, warble(a.hi, a.lo), a.duty, a.top);
    return (t: number) => (t < at || t > at + BEEP_S + 0.03 ? 0 : rise(t - at, a.edge) * decay(t - at - BEEP_S + a.edge, 0.005) * p(t - at));
  });
  const hiss = noise(7);
  const crack = lowpass(rate, 2500, lowpass(rate, 2500, () => hiss(0)));
  const [from, to] = a.body;
  const body = osc(rate, (t) => to + (from - to) * Math.exp(-t / 0.05), sine);
  const impact = (t: number) => rise(t, 0.001) * (0.5 * decay(t, 0.012) * crack(t) + 0.45 * decay(t, 0.05) * body(t));
  return [0.43, (t) => beeps.reduce((s, b) => s + b(t), 0) * 0.5 + impact(t)];
}

const WARNS: Record<GodKingWarn, (rate: number) => readonly [number, Voice]> = {
  W4: (rate) => alarm(rate, { hi: 1000, lo: 880, duty: 1 / 8, top: 6000, edge: 0.0015, body: [400, 250] }),
  W5: (rate) => alarm(rate, { hi: 1000, lo: 880, duty: 1 / 4, top: 4500, edge: 0.004, body: [400, 250] }),
  W6: (rate) => alarm(rate, { hi: 840, lo: 740, duty: 1 / 8, top: 6000, edge: 0.0015, body: [340, 210] }),
};

/**
 * Each warning's peak, as a share of a move's peak (synth.ts MOVE_PEAK). Set by measuring: each comes out about 6 dB under the old
 * warning (warn.mp3 at 0.85) by its loudest 30 ms as the ear weighs it (A-weighting).
 */
const WARN_PEAK: Record<GodKingWarn, number> = { W4: 0.349, W5: 0.31, W6: 0.353 };

/** The samples for a warning at a sample rate (made once, then reused), peaking at WARN_PEAK times a move's peak. */
export function godKingWarn(name: GodKingWarn, rate: number): Float32Array {
  const key = `warn${name}@${rate}`;
  let s = cache.get(key);
  if (!s) {
    const [length, voice] = WARNS[name](rate);
    const raw = render(rate, length, voice);
    let peak = 0;
    for (const v of raw) peak = Math.max(peak, Math.abs(v));
    const gain = peak > 0 ? (WARN_PEAK[name] * MOVE_PEAK) / peak : 0;
    s = raw.map((v) => v * gain);
    cache.set(key, s);
  }
  return s;
}
export const GOD_KING_WARNS = Object.keys(WARNS) as GodKingWarn[];
