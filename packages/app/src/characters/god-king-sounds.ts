/**
 * The God King's synthesized sounds (no files, no licenses; his others are files in public/sounds/god-king/). Each is a pure function
 * of the sample rate, so a test can measure it, and is made ahead in the sound worker (warmSounds), as the bosses' are.
 * - `cant`, tapping him with no charges left (Eric, Oct 15: "a short, soft 'can't' sound"): two quick, muffled low notes falling,
 *   like a soft "uh-uh", well under a move's loudness.
 * - `warn`, his Last Stand's warning as the blundered move lands (the red "??"): see WARN below.
 * - His other moments and the boss battle's START! (`summon` … `lastGroan`, `start`): see MADE below.
 */
import { GOD_KING_WARN } from "@chessroyale/core";
import { lowpass, MOVE_PEAK, noise, osc, render, sine, soft, soundCache, type Voice } from "./synth.ts";
import { MADE_SOUNDS, made, type MadeSound } from "./god-king-made.ts";

export type GodKingSound = "cant" | "warn" | MadeSound;

const SOUNDS: Record<"cant", (rate: number) => Float32Array> = {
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
const LEVEL: Record<"cant", number> = { cant: 0.13 };

const cache = soundCache("godKing");
/** The samples for one of his sounds at a sample rate (made once, then reused). */
export function godKingSound(name: GodKingSound, rate: number): Float32Array {
  const key = `${name}@${rate}`;
  let s = cache.get(key);
  if (!s) {
    s = name === "warn" ? warn(rate) : name === "cant" ? SOUNDS[name](rate).map((v) => soft(v * LEVEL[name])) : made(name, rate);
    cache.set(key, s);
  }
  return s;
}

export const GOD_KING_SOUNDS: readonly GodKingSound[] = ["cant", "warn", ...MADE_SOUNDS];

/**
 * His Last Stand's warning, ours, made here from nothing (Eric, Dec 2: "his like warning sound, I don't know if that's ours or not ...
 * turn it to about half of the volume it is now. It's just a little freaky, like a little obnoxiously loud"; of a first round that
 * sounded nothing like it: "They should just be trying to match what we already have"; then "W4 is good"). It replaced warn.mp3, a
 * CC0 8-bit alarm, and copies its shape, measured from that file: four beeps 60 ms long, starting 0, 117, 236 and 354 ms in, each a
 * narrow pulse wave (on an eighth of each cycle) warbling 1,000 Hz, 880, then 1,000 again for 20 ms each; the first lands on an
 * impact, a short burst of noise and a low thud falling from about 400 Hz to 250.
 *
 * What made it harsh is kept out: no harmonic is made above 6 kHz (the old one had strong ones up to 13), every beep fades in and out
 * (no click), and it is leveled to about half the old one's loudness as the ear weighs it (6 dB down: settings.ts GOD_KING_WARN).
 * docs/decisions/2026-12-02-own-god-king-warning.md.
 */
const WARN = {
  /** The beeps' starts (s), each one's length (s) and its fade in (s). */
  beeps: [0, 0.117, 0.236, 0.354],
  beepS: 0.06,
  edgeS: 0.0015,
  /** The warble: `hi` for 20 ms, `lo` for 20, `hi` again. */
  hi: 1000,
  lo: 880,
  /** The pulse wave's share of each cycle, and the top (Hz) its harmonics fade out toward. */
  duty: 1 / 8,
  topHz: 6000,
  /** The impact's low thud, its pitch falling from and to (Hz). */
  body: [400, 250],
  lengthS: 0.43,
  /**
   * Its peak, as a share of a move's peak (synth.ts MOVE_PEAK), at GOD_KING_WARN.level 1. Set by measuring: 6 dB under the old
   * warn.mp3 as the game played it (at 0.85) by its loudest 30 ms as the ear weighs it (A-weighting: -23.4 dB against -17.4; a move's
   * knock is -20.8), and 6.6 dB under by LUFS.
   */
  peak: 0.349,
} as const;

/** A note's start: up from nothing in `attack` seconds (a raised cosine, so it never clicks); 0 before it. */
const rise = (t: number, attack: number) => (t <= 0 ? 0 : t < attack ? 0.5 - 0.5 * Math.cos((Math.PI * t) / attack) : 1);
/** A decay from 1 with time constant `tau` (1 before it starts). */
const decay = (t: number, tau: number) => (t <= 0 ? 1 : Math.exp(-t / tau));

/**
 * A pulse wave built from its harmonics, on `duty` of each cycle, its pitch following `freq(t)`. Only the harmonics under `top` Hz,
 * each fading out toward it, so a warbling note never has one switch on or off. Call once per sample, in order.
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

/** The warning (WARN), leveled by GOD_KING_WARN.level. */
function warn(rate: number): Float32Array {
  const { beeps, beepS, edgeS, hi, lo, duty, topHz, body: [from, to], lengthS, peak } = WARN;
  // The warble's pitch at `t` into a beep, gliding 3 ms between its pitches.
  const warble = (t: number) => hi + (lo - hi) * (rise(t - 0.0185, 0.003) - rise(t - 0.0385, 0.003));
  const beep = beeps.map((at) => {
    const p = pulse(rate, warble, duty, topHz);
    return (t: number) => (t < at || t > at + beepS + 0.03 ? 0 : rise(t - at, edgeS) * decay(t - at - beepS + edgeS, 0.005) * p(t - at));
  });
  const hiss = noise(7);
  const crack = lowpass(rate, 2500, lowpass(rate, 2500, () => hiss(0)));
  const thud = osc(rate, (t) => to + (from - to) * Math.exp(-t / 0.05), sine);
  const impact = (t: number) => rise(t, 0.001) * (0.5 * decay(t, 0.012) * crack(t) + 0.45 * decay(t, 0.05) * thud(t));
  const raw = render(rate, lengthS, (t) => 0.5 * beep.reduce((s, b) => s + b(t), 0) + impact(t));
  let top = 0;
  for (const v of raw) top = Math.max(top, Math.abs(v));
  const gain = top > 0 ? (peak * MOVE_PEAK * GOD_KING_WARN.level) / top : 0;
  return raw.map((v) => v * gain);
}
