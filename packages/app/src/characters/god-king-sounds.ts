/**
 * The God King's synthesized sounds (no files, no licenses; his others are files in public/sounds/god-king/). One so far:
 * `cant`, tapping him with no charges left (Eric, Oct 15: "a short, soft 'can't' sound"): two quick, muffled low notes
 * falling, like a soft "uh-uh", well under a move's loudness. A pure function of the sample rate, so a test can measure
 * it. Made ahead in the sound worker (warmSounds), as the bosses' are.
 */
import { lowpass, MOVE_PEAK, osc, render, sine, soft, soundCache, type Voice } from "./synth.ts";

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
 * little obnoxiously loud"). It replaces warn.mp3, a CC0 8-bit alarm loop (square beeps warbling between 880 and 1,000 Hz) over an
 * impact. Three candidates for Eric to pick from, each still saying "something went wrong" by falling, none an alarm:
 * - W1, "uh-oh": two round, horn-like notes falling a tritone (D5 to G#4), the second sagging with a slow wobble, over a soft low thump.
 * - W2, "beep, beep, boop": the old one's rhythm, softened: two short triangle-wave beeps on F5, then a longer one a fourth lower that
 *   sags.
 * - W3, a dark sting: a soft mallet striking a tritone (B4 and F5) over a low thump, then struck again a half step lower, ringing out.
 * Nothing harsh: every partial fades out toward 6 kHz (none made above it), every note fades in (no click), and each is leveled to
 * about half the old warning's loudness as the ear weighs it (about 6 dB down).
 */
export type GodKingWarn = "W1" | "W2" | "W3";

/** No partial is made above this (Hz); each fades out toward it, so a sagging note never has one switch on or off. */
const TOP_HZ = 6000;
/** A note's start: up from nothing in `attack` seconds (a raised cosine, so it never clicks); 0 before it. */
const rise = (t: number, attack: number) => (t <= 0 ? 0 : t < attack ? 0.5 - 0.5 * Math.cos((Math.PI * t) / attack) : 1);
/** A note's end: down to nothing over its last `release` seconds of `length`. */
const fall = (t: number, length: number, release: number) => rise(length - t, release);
/** A decay from 1 with time constant `tau` (1 before it starts). */
const decay = (t: number, tau: number) => (t <= 0 ? 1 : Math.exp(-t / tau));

/**
 * A tone from its partials (`[ratio, level, tau?]`: a multiple of the pitch, its level, and, for a struck note, how fast it dies),
 * its pitch following `freq(t)`. Call once per sample, in order.
 */
function tone(rate: number, freq: (t: number) => number, partials: readonly (readonly [number, number, number?])[]): (t: number) => number {
  const phase = partials.map(() => 0);
  return (t) => {
    const f = freq(t);
    let s = 0;
    partials.forEach(([ratio, level, tau], i) => {
      const hz = ratio * f;
      phase[i]! += hz / rate;
      if (hz >= TOP_HZ) return;
      s += level * (1 - (hz / TOP_HZ) ** 2) * (tau ? decay(t, tau) : 1) * Math.sin(2 * Math.PI * phase[i]!);
    });
    return s;
  };
}
/** A soft low thump (a sine falling from `from` to `to` Hz), the old warning's impact without its crunch. */
function thump(rate: number, from: number, to: number, tau: number): (t: number) => number {
  const o = osc(rate, (t) => to + (from - to) * Math.exp(-t / 0.04), sine);
  return (t) => rise(t, 0.003) * decay(t, tau) * o(t);
}

/** A horn-like note, round: its first five harmonics, falling off fast. */
const HORN = [[1, 1], [2, 0.4], [3, 0.18], [4, 0.08], [5, 0.04]] as const;
/** A triangle wave's harmonics (the odd ones, each 1/n²): soft and hollow, an 8-bit beep without the buzz. */
const TRIANGLE = [[1, 1], [3, 1 / 9], [5, 1 / 25], [7, 1 / 49]] as const;
/** A soft mallet on a bar: the higher partials (not whole multiples) die first. */
const MALLET = [[1, 1, 0.3], [2, 0.25, 0.16], [2.76, 0.2, 0.09], [5.4, 0.06, 0.04]] as const;

const WARNS: Record<GodKingWarn, (rate: number) => readonly [number, Voice]> = {
  // "Uh-oh": D5 for 140 ms, then G#4 (a tritone down) dying away over 300 ms, sagging 3% with a 6 Hz wobble; a low thump under the first.
  W1: (rate) => {
    const a = tone(rate, () => 587.33, HORN);
    const b = tone(rate, (t) => 415.3 * (1 - 0.03 * rise(t - 0.15, 0.25)) * (1 + 0.005 * rise(t - 0.2, 0.08) * Math.sin(2 * Math.PI * 6 * (t - 0.2))), HORN);
    const low = thump(rate, 110, 60, 0.06);
    return [0.46, (t) => rise(t, 0.008) * fall(t, 0.15, 0.03) * 0.95 * a(t) + rise(t - 0.13, 0.015) * decay(t - 0.16, 0.13) * b(t) + 0.5 * low(t)];
  },
  // Beep (F5, 70 ms), beep (at 110 ms), boop (C5 from 220 ms, sagging 4%, dying away), each over a little of its octave below.
  W2: (rate) => {
    const hi = tone(rate, () => 698.46, TRIANGLE);
    const hiBody = tone(rate, () => 349.23, [[1, 1]]);
    const lo = tone(rate, (t) => 523.25 * (1 - 0.04 * rise(t - 0.24, 0.2)), TRIANGLE);
    const loBody = tone(rate, (t) => 261.63 * (1 - 0.04 * rise(t - 0.24, 0.2)), [[1, 1]]);
    const beep = (t: number) => rise(t, 0.005) * fall(t, 0.07, 0.015);
    return [0.46, (t) => (beep(t) + beep(t - 0.11)) * (hi(t) + 0.3 * hiBody(t)) + rise(t - 0.22, 0.006) * decay(t - 0.25, 0.08) * (lo(t) + 0.3 * loBody(t))];
  },
  // A tritone (B4 and F5) struck softly over a low thump, then again 160 ms later a half step lower (A#4 and E5), ringing out.
  W3: (rate) => {
    const strike = (hz: number, at: number) => {
      const n = tone(rate, (t) => hz * (1 - 0.02 * rise(t, 0.3)), MALLET);
      return (t: number) => (t < at ? 0 : rise(t - at, 0.004) * n(t - at));
    };
    const [b4, f5, as4, e5] = [strike(493.88, 0), strike(698.46, 0), strike(466.16, 0.16), strike(659.25, 0.16)];
    const low = thump(rate, 120, 55, 0.08);
    return [0.56, (t) => b4(t) + 0.8 * f5(t) + 0.9 * (as4(t) + 0.8 * e5(t)) + 0.6 * low(t)];
  },
};

/**
 * Each warning's peak, as a share of a move's peak (synth.ts MOVE_PEAK). Set by measuring: each comes out about 6 dB under the old
 * warning (warn.mp3 at 0.85) by its loudest 30 ms as the ear weighs it (A-weighting).
 */
const WARN_PEAK: Record<GodKingWarn, number> = { W1: 0.26, W2: 0.195, W3: 0.313 };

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
