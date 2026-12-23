/**
 * The narrator's mumble (Eric, Dec 23: "just mumbling style text on the screen", in the spirit of small creatures that babble): short made-up
 * syllables, our own, made here in code, while his words type out. Pure: `syllables` makes a small bank once, `mumbleLine` says when each is
 * heard for a line, always the same for the same words; mumble-sound.ts plays them. Eric picked this one of three on Dec 23, its mouth half closed,
 * and then, of four more, the one "a little lower" than way higher, with the first version's time between sounds.
 */

/** A vowel's two resonances (Hz) and how open it is. */
const VOWELS = { u: [340, 820], o: [460, 940], a: [720, 1240], e: [480, 1850], i: [310, 2250], m: [260, 1000] } as const;
type Vowel = keyof typeof VOWELS;

const v = {
  /** The pitch it sits at (Hz), and how far a syllable moves from it (semitones). */
  hz: 440,
  spread: 3,
  /** A syllable's length (s) and its glide over that length (semitones). */
  len: 0.15,
  glide: [1.5, -2, 2.5, -1],
  /** Vowels it moves between, and how high its resonances sit (a smaller head: higher). */
  vowels: [["m", "o"], ["m", "a"], ["o", "u"], ["u", "e"], ["m", "u"], ["a", "o"]] as [Vowel, Vowel][],
  head: 1.6,
  harmonics: 16,
  /** A flutter (Hz, depth in semitones) and a soft knock at the start (0 to 1). */
  flutter: [6, 0.15],
  knock: 0.05,
  /** A syllable about every this many letters. */
  every: 3.4,
  level: 0.31,
} as const;

/** One syllable: a voiced tone whose harmonics are weighed by a mouth moving from one vowel to another. */
function syllable([from, to]: readonly [Vowel, Vowel], glide: number, rate: number): Float32Array {
  const n = Math.round(v.len * rate);
  const out = new Float32Array(n);
  let phase = 0;
  const amp = new Float32Array(v.harmonics + 1);
  const next = new Float32Array(v.harmonics + 1);
  const weigh = (x: number, hz: number, into: Float32Array) => {
    const [a1, a2] = VOWELS[from];
    const [b1, b2] = VOWELS[to];
    const f1 = (a1 + (b1 - a1) * x) * v.head;
    const f2 = (a2 + (b2 - a2) * x) * v.head;
    for (let h = 1; h <= v.harmonics; h++) {
      const f = h * hz;
      const peak = (c: number, w: number) => 1 / (1 + ((f - c) / w) ** 2);
      into[h] = f > 5200 ? 0 : (0.9 * peak(f1, 130) + 0.45 * peak(f2, 190) + 0.05) / h ** 0.55;
    }
  };
  const STEP = 128;
  const pitch = (t: number) => v.hz * 2 ** ((glide * (t / v.len - 0.4) + v.flutter[1] * Math.sin(2 * Math.PI * v.flutter[0] * t)) / 12);
  weigh(0, v.hz, next);
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    if (i % STEP === 0) {
      amp.set(next);
      weigh(Math.min(1, ((i + STEP) / n) * 1.3), pitch((i + STEP) / rate), next);
    }
    phase += pitch(t) / rate;
    const k = (i % STEP) / STEP;
    let s = 0;
    for (let h = 1; h <= v.harmonics; h++) s += (amp[h]! + (next[h]! - amp[h]!) * k) * Math.sin(2 * Math.PI * h * phase);
    const env = Math.min(1, t / 0.014) * Math.min(1, (v.len - t) / (v.len * 0.45)) ** 1.4;
    const knock = v.knock * Math.exp(-t * 130) * Math.sin(2 * Math.PI * v.hz * 2.7 * t);
    out[i] = s * 0.55 * env + knock * Math.min(1, t / 0.002);
  }
  return out;
}

/** The voice's bank: every vowel pair with every glide (24 short sounds, made once). */
export function syllables(rate: number): Float32Array[] {
  return v.vowels.flatMap((p) => v.glide.map((g) => syllable(p, g, rate)));
}

export interface Mumbled {
  /** When it's heard (ms from the line's first letter), which of the bank, how much faster it plays (its pitch) and how loud. */
  at: number;
  n: number;
  rate: number;
  level: number;
}

/** The syllables of a line typed at `typeMs` a letter: a few to each word, none in a space or a pause, the last word of a question rising. */
export function mumbleLine(text: string, typeMs: number): Mumbled[] {
  const out: Mumbled[] = [];
  let seed = 2166136261;
  const rand = (c: string) => {
    for (let i = 0; i < c.length; i++) seed = Math.imul(seed ^ c.charCodeAt(i), 16777619) >>> 0;
    return ((seed ^ (seed >>> 13)) >>> 0) / 4294967296;
  };
  const words = [...text.matchAll(/[\p{L}\p{N}][\p{L}\p{N}'’]*/gu)];
  words.forEach((w, wi) => {
    const count = Math.max(1, Math.round(w[0].length / v.every));
    const after = text.slice(w.index + w[0].length).match(/^[^\p{L}\p{N}]*/u)?.[0] ?? "";
    const ends = /[.!?…]/.test(after) || wi === words.length - 1;
    for (let i = 0; i < count; i++) {
      const r = rand(w[0] + i);
      const last = ends && i === count - 1;
      const lift = last ? (after.includes("?") ? 4 : after.includes("!") ? 2 : -3) : (r - 0.5) * 2 * v.spread;
      out.push({ at: (w.index + (i * w[0].length) / count) * typeMs, n: Math.floor(rand(`${i}`) * v.vowels.length * v.glide.length), rate: 2 ** (lift / 12), level: v.level * (i === 0 ? 1 : 0.8) });
    }
  });
  return out;
}
