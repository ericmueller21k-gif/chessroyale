/**
 * Santa's sounds, synthesized (no files, no licenses, no voice; Dec 21, for his Boss Battle: his victory and defeat were silent). Cold and
 * unhurried, as his voice is (docs/areas/dungeon-santa.md, "His voice"): never a laugh and never a merry jingle.
 * - `bells`: a few low sleigh bells shaken slowly over a dark hum (his step onto the select's stage).
 * - `toll`: one deep bell struck once, its ring left to fade, and a few faint sleigh bells under it (he wins).
 * - `slump`: a heavy thump as he sits down hard, and the bells on his suit falling still, one after another, lower each time (he's beaten).
 * Each is a pure function of the sample rate (its noise seeded), made the way every boss's pack is (characters/synth.ts), and each stays
 * quieter than a piece's move sound (peak and loudness: test/dungeon-santa.test.ts).
 */
import { bandpass, lowpass, noise, osc, render, rng, sine, soft, soundCache } from "../../characters/synth.ts";

export type SantaSound = "bells" | "toll" | "slump";

/** A small metal strike at `f` Hz, `age` seconds after it was struck: bright, inharmonic partials dying fast (a sleigh bell's). */
const strike = (f: number, age: number, decay: number) =>
  Math.exp(-age / decay) * (Math.sin(2 * Math.PI * f * age) + 0.55 * Math.sin(2 * Math.PI * f * 1.51 * age) + 0.3 * Math.sin(2 * Math.PI * f * 2.37 * age));

const SOUNDS: Record<SantaSound, (rate: number) => Float32Array> = {
  // Low sleigh bells shaken slowly, three slow shakes of a few strikes each, over a dark hum a fifth apart that swells and fades.
  bells: (rate) => {
    const r = rng(41);
    const strikes = [0, 0.26, 0.52].flatMap((at) => Array.from({ length: 4 }, () => ({ t: at + r() * 0.06, f: 1150 + r() * 350, a: 0.5 + r() * 0.5 })));
    const hum = osc(rate, () => 73.4, sine);
    const fifth = osc(rate, () => 110, sine);
    const air = bandpass(rate, () => 5200, 2, noise(43));
    return render(rate, 1.1, (t) => {
      let v = 0;
      for (const s of strikes) if (t >= s.t) v += s.a * strike(s.f, t - s.t, 0.07);
      const swell = Math.sin(Math.PI * Math.min(1, t / 1.1));
      const shake = t < 0.8 ? 1 : Math.max(0, 1 - (t - 0.8) / 0.3);
      return 0.08 * v + 0.22 * swell * (hum(t) + 0.6 * fifth(t)) + 0.05 * shake * air(t);
    });
  },
  // One deep bell, struck once: a bell's own partials (the hum, the prime, the minor third, the fifth, the nominal) ringing out at their
  // own rates, the strike's clang first; then three faint sleigh bells under it.
  toll: (rate) => {
    const f0 = 98;
    const partials = [
      { m: 0.5, a: 0.7, d: 1.0 },
      { m: 1, a: 1, d: 0.7 },
      { m: 1.2, a: 0.55, d: 0.45 },
      { m: 1.5, a: 0.4, d: 0.4 },
      { m: 2, a: 0.45, d: 0.3 },
      { m: 2.74, a: 0.25, d: 0.18 },
    ];
    const clang = bandpass(rate, () => 1800, 1.4, noise(47));
    const r = rng(53);
    const bells = Array.from({ length: 3 }, (_, i) => ({ t: 0.45 + i * 0.22 + r() * 0.04, f: 1300 + r() * 250 }));
    return render(rate, 1.5, (t) => {
      let v = 0;
      for (const p of partials) v += p.a * Math.exp(-t / p.d) * Math.sin(2 * Math.PI * f0 * p.m * t);
      let b = 0;
      for (const s of bells) if (t >= s.t) b += strike(s.f, t - s.t, 0.06);
      const tail = t > 1.3 ? Math.max(0, 1 - (t - 1.3) / 0.2) : 1;
      return tail * (0.3 * Math.min(1, t / 0.004) * v + 0.25 * Math.exp(-t / 0.03) * clang(t) + 0.04 * b);
    });
  },
  // He sits down hard: a low thump that drops in pitch under a soft burst of snow; then the bells on him settle, four strikes slowing and
  // falling lower, quieter each time.
  slump: (rate) => {
    const thump = osc(rate, (t) => 95 * Math.exp(-t / 0.12) + 42, sine);
    const snow = lowpass(rate, 900, noise(59));
    const falls = [0.22, 0.42, 0.68, 0.98].map((t, i) => ({ t, f: 1400 * Math.pow(0.86, i), a: Math.pow(0.65, i) }));
    return render(rate, 1.25, (t) => {
      let b = 0;
      for (const s of falls) if (t >= s.t) b += s.a * strike(s.f, t - s.t, 0.08);
      const tail = t > 1.1 ? Math.max(0, 1 - (t - 1.1) / 0.15) : 1;
      return tail * (0.6 * Math.min(1, t / 0.005) * Math.exp(-t / 0.16) * thump(t) + 0.35 * Math.exp(-t / 0.08) * snow(t) + 0.07 * b);
    });
  },
};

/** Trims each to sit a little under a move's loudness (test/dungeon-santa.test.ts holds them there). */
const LEVEL: Record<SantaSound, number> = { bells: 0.4, toll: 0.4, slump: 0.56 };

const cache = soundCache("santa");
/** The samples for one of his sounds at a sample rate (made once, then reused). */
export function santaSound(name: SantaSound, rate: number): Float32Array {
  const key = `${name}@${rate}`;
  let s = cache.get(key);
  if (!s) {
    s = SOUNDS[name](rate).map((v) => soft(v * LEVEL[name]));
    cache.set(key, s);
  }
  return s;
}

export const SANTA_SOUNDS = Object.keys(SOUNDS) as SantaSound[];
