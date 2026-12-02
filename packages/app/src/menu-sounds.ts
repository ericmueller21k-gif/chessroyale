/**
 * The menu sounds, ours, made here from nothing (Eric, Dec 2: "it's still too obnoxious and sharp and loud. Now we just need to make
 * our own sound"): `select` (an item tapped or equipped in the locker, the shop and the crates page, a God King command chosen), and
 * the pair `open` and `close` (a page or his menu opening and closing; close a little lower). They replace three cuts from a CC0
 * 8-bit pack. No files and no licenses: synthesized like the bosses' sounds (characters/synth.ts), each a pure function of the sample
 * rate, so a test can measure it.
 *
 * The style (Eric, Dec 2, of a first round of wooden taps and soft chimes: "those sounds are terrible. They should sound more synthy,
 * like more of the Final Fantasy style menu selection, just become our own"): a classic console role-playing game's menu cursor, a
 * short clean synth blip. Ours alone: written here note by note, no game's sound measured or copied.
 *
 * Three candidates for select, picked by one setting (settings.ts `MENU_SOUND.select`), each under 80 ms:
 * - D, a two-note cursor blip: a soft square wave stepping up a fifth (G5 to D6).
 * - E, a pulse "ding": one note of a thin pulse wave that rises a semitone as it starts (to E6).
 * - F, a short bell: one C6 whose shimmer (a second oscillator bending the first, as an FM synth does) dies in its first moments.
 *
 * What made the pack's select grate is kept out: every wave is built from its harmonics and none above 6 kHz is made (no fizz), each
 * note fades in over 3 ms (no click), and each is leveled a little under a move's knock as the ear weighs it (the pack's select was
 * 4.6 dB over). docs/decisions/2026-12-02-own-menu-sounds.md.
 */
import { MENU_SOUND } from "@chessroyale/core";
import { MOVE_PEAK, render, soundCache, type Voice } from "./characters/synth.ts";

/** The three select candidates, the pair, and `select`: the candidate the setting picks. */
export type MenuSound = "select" | "selectD" | "selectE" | "selectF" | "open" | "close";

/** A note's start: up from nothing in `attack` seconds (a raised cosine, so it never clicks). */
const fadeIn = (t: number, attack: number) => (t <= 0 ? 0 : t < attack ? 0.5 - 0.5 * Math.cos((Math.PI * t) / attack) : 1);

/** No harmonic is made above this (Hz): each fades out toward it, so a gliding note never has one switch on or off. */
const TOP_HZ = 6000;
/**
 * A wave built from its harmonics (`amp(n)`: the nth one's level), its pitch following `freq(t)`. Only the harmonics under TOP_HZ:
 * the wave of an old console's sound chip without the fizz its hard edges make. Call once per sample, in order.
 */
function wave(rate: number, freq: (t: number) => number, amp: (n: number) => number): Voice {
  let phase = 0;
  return (t) => {
    const f = freq(t);
    phase += f / rate;
    let s = 0;
    for (let n = 1; n * f < TOP_HZ; n++) {
      const a = amp(n);
      if (a) s += a * (1 - ((n * f) / TOP_HZ) ** 2) * Math.sin(2 * Math.PI * n * phase);
    }
    return s;
  };
}
/** A square wave's harmonics (the odd ones, each 1/n), and a thin pulse wave's (a quarter on, three quarters off). */
const SQUARE = (n: number) => (n % 2 ? 1 / n : 0);
const PULSE = (n: number) => Math.sin(Math.PI * n * 0.25) / n;

/** Each sound before leveling: its length in seconds and its voice. */
const SOUNDS: Record<Exclude<MenuSound, "select">, (rate: number) => readonly [number, Voice]> = {
  // A two-note cursor blip: G5 for 25 ms, then D6 dying away. One wave stepping up (its phase unbroken, so the step doesn't click).
  selectD: (rate) => {
    const step = 0.025;
    const note = wave(rate, (t) => (t < step ? 783.99 : 1174.66), SQUARE);
    return [0.08, (t) => fadeIn(t, 0.003) * (t < step ? 0.8 + 0.2 * fadeIn(t - step + 0.002, 0.002) : Math.exp(-(t - step) / 0.013)) * note(t)];
  },
  // A pulse "ding": one note that starts a semitone under E6 and is there within 10 ms, dying away quickly.
  selectE: (rate) => {
    const note = wave(rate, (t) => 1318.51 - 73.99 * Math.exp(-t / 0.004), PULSE);
    return [0.08, (t) => fadeIn(t, 0.003) * Math.exp(-t / 0.02) * note(t)];
  },
  // A short bell: C6, bent by a second oscillator three times as fast (FM). The bend dies in 10 ms (the strike), the note in 20.
  selectF: () => [
    0.085,
    (t) => {
      const hz = 1046.5;
      return fadeIn(t, 0.003) * Math.exp(-t / 0.02) * Math.sin(2 * Math.PI * hz * t + 1.1 * Math.exp(-t / 0.01) * Math.sin(2 * Math.PI * hz * 3 * t));
    },
  ],
  // The pair: a soft square note sliding up an octave as a page opens (E5 to E6), and down one, a little lower, as it closes (D6 to D5).
  open: (rate) => {
    const note = wave(rate, (t) => 1318.51 - 659.26 * Math.exp(-t / 0.022), SQUARE);
    return [0.1, (t) => fadeIn(t, 0.005) * Math.exp(-t / 0.026) * note(t)];
  },
  close: (rate) => {
    const note = wave(rate, (t) => 587.33 + 587.33 * Math.exp(-t / 0.022), SQUARE);
    return [0.1, (t) => fadeIn(t, 0.005) * Math.exp(-t / 0.026) * note(t)];
  },
};

/**
 * Each sound's peak before the setting's level, as a share of a move's peak (synth.ts MOVE_PEAK). Set by measuring: as the ear weighs
 * it (A-weighting, the loudest 30 ms), each select comes out about 2 dB under a move's knock and the pair about 3.5 dB under
 * (boss-sounds-own.test.ts keeps each under a move).
 */
const PEAK: Record<Exclude<MenuSound, "select">, number> = { selectD: 0.172, selectE: 0.29, selectF: 0.255, open: 0.17, close: 0.17 };

/** The candidate the setting picks for `select`. */
export const MENU_SELECT = `select${MENU_SOUND.select}` as const;

const cache = soundCache("menu");
/** The samples for one of the menu sounds at a sample rate (made once, then reused). */
export function menuSound(name: MenuSound, rate: number): Float32Array {
  const id = name === "select" ? MENU_SELECT : name;
  const key = `${id}@${rate}`;
  let s = cache.get(key);
  if (!s) {
    const [length, voice] = SOUNDS[id](rate);
    const raw = render(rate, length, voice);
    let peak = 0;
    for (const v of raw) peak = Math.max(peak, Math.abs(v));
    const gain = peak > 0 ? (PEAK[id] * MOVE_PEAK * MENU_SOUND.level) / peak : 0;
    s = raw.map((v) => v * gain);
    cache.set(key, s);
  }
  if (name === "select") cache.set(`select@${rate}`, s);
  return s;
}

export const MENU_SOUNDS = Object.keys(SOUNDS) as Exclude<MenuSound, "select">[];
