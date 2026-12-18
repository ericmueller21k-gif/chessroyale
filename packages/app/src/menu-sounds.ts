/**
 * The menu sounds, ours, made here from nothing (Eric, Dec 2: "it's still too obnoxious and sharp and loud. Now we just need to make
 * our own sound"): `select` (an item tapped or equipped in the locker, the shop and the crates page, a God King command chosen), and
 * the pair `open` and `close` (a page or his menu opening and closing). They replace three cuts from a CC0 8-bit pack. No files and no licenses: synthesized like the bosses' sounds (characters/synth.ts), each a pure function of the sample
 * rate, so a test can measure it.
 *
 * The style (Eric, Dec 2, of a first round of wooden taps and soft chimes: "those sounds are terrible. They should sound more synthy,
 * like more of the Final Fantasy style menu selection, just become our own"): a classic console role-playing game's menu cursor, a
 * short clean synth blip. Ours alone: written here note by note, no game's sound measured or copied.
 *
 * Select is D (Eric, Dec 2: "I think D is good for the select", of three candidates D, E and F; settings.ts `MENU_SOUND.select`), a
 * two-note cursor blip under 80 ms: a soft square wave stepping up a fifth (G5 to D6).
 *
 * Three open/close pairs, picked by `MENU_SOUND.openClose`, each closer to the pack's pair (Eric, Dec 2: "different variations I can
 * try that are closer to the original one"). The pack's open was three square notes stepping up (about 800, 940 and 1,470 Hz, 15 ms
 * each, at full level, cut off hard at 50 ms); its close two notes an octave apart, low then high (about 420 and 835 Hz), dying by
 * 45 ms. Ours keep that shape with our own notes, softer, with no hard edge:
 * - G, the pack's shape in a soft square wave: open three notes up (G5, B5, E6), close two an octave apart (A4, A5).
 * - H, thinner and quicker: a pulse wave, open four notes up (A5, C#6, E6, A6), close two notes stepping down (E5, A4).
 * - I, slurred: the steps become one gliding square note, open from G5 up to E6, close from A5 down to A4.
 *
 * What made the pack's select grate is kept out: the wave is built from its harmonics and none above 6 kHz is made (no fizz), each
 * note fades in over 3 ms (no click), and it is leveled a little under a move's knock as the ear weighs it (the pack's select was
 * 4.6 dB over). docs/decisions/2026-12-02-own-menu-sounds.md.
 */
import { MENU_SOUND } from "@chessroyale/core";
import { MOVE_PEAK, render, soundCache, type Voice } from "./characters/synth.ts";

/** The select candidate (D), the three open/close pairs, and `select`, `open` and `close`: the ones the settings pick. */
export type MenuSound = "select" | "selectD" | "open" | "close" | `${"open" | "close"}${"G" | "H" | "I"}`;
/** A menu sound as made: no setting to resolve. */
type Made = Exclude<MenuSound, "select" | "open" | "close">;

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
/** A pitch gliding from `from` to `to` over `over` seconds, then held: eased at both ends (a raised cosine). */
const glide = (from: number, to: number, over: number) => (t: number) => from + (to - from) * fadeIn(t, over);
/** Notes one after another, each `each` seconds long (the last one held): a pitch for `wave`. */
const steps = (each: number, hz: readonly number[]) => (t: number) => hz[Math.min(hz.length - 1, Math.max(0, Math.floor(t / each)))]!;
/** A note's end: down to nothing over its last `release` seconds of `length` (a raised cosine, so it never clicks). */
const fadeOut = (t: number, length: number, release: number) => fadeIn(length - t, release);
/**
 * An open or close: a wave held near level (losing a little, `drop` of it over the sound) and faded out over its last 8 ms. The pack's
 * held at full level and stopped dead; this keeps the held shape without the hard stop.
 */
function held(rate: number, length: number, freq: (t: number) => number, amp: (n: number) => number, drop: number): readonly [number, Voice] {
  const note = wave(rate, freq, amp);
  return [length, (t) => fadeIn(t, 0.003) * (1 - (drop * t) / length) * fadeOut(t, length, 0.008) * note(t)];
}

/** Each sound before leveling: its length in seconds and its voice. */
const SOUNDS: Record<Made, (rate: number) => readonly [number, Voice]> = {
  // A two-note cursor blip: G5 for 25 ms, then D6 dying away. One wave stepping up (its phase unbroken, so the step doesn't click).
  selectD: (rate) => {
    const step = 0.025;
    const note = wave(rate, (t) => (t < step ? 783.99 : 1174.66), SQUARE);
    return [0.08, (t) => fadeIn(t, 0.003) * (t < step ? 0.8 + 0.2 * fadeIn(t - step + 0.002, 0.002) : Math.exp(-(t - step) / 0.013)) * note(t)];
  },
  // G: G5, B5, E6 at 16 ms each; A4 then A5 at 20 ms, losing half its level as it goes (the pack's close died away).
  openG: (rate) => held(rate, 0.056, steps(0.016, [783.99, 987.77, 1318.51]), SQUARE, 0.2),
  closeG: (rate) => held(rate, 0.05, steps(0.02, [440, 880]), SQUARE, 0.5),
  // H: A5, C#6, E6, A6 at 11 ms each; E5 then A4 at 18 ms.
  openH: (rate) => held(rate, 0.05, steps(0.011, [880, 1108.73, 1318.51, 1760]), PULSE, 0.2),
  closeH: (rate) => held(rate, 0.045, steps(0.018, [659.26, 440]), PULSE, 0.5),
  // I: one note gliding (on a raised cosine) from G5 to E6 over 40 ms; from A5 to A4 over 35 ms.
  openI: (rate) => held(rate, 0.055, glide(783.99, 1318.51, 0.04), SQUARE, 0.2),
  closeI: (rate) => held(rate, 0.05, glide(880, 440, 0.035), SQUARE, 0.5),
};

/**
 * Each sound's peak before the setting's level, as a share of a move's peak (synth.ts MOVE_PEAK). Set by measuring: as the ear weighs
 * it (A-weighting, the loudest 30 ms), select comes out about 2 dB under a move's knock and each open and close about 3.5 dB under
 * (boss-sounds-own.test.ts keeps each under a move).
 */
const PEAK: Record<Made, number> = { selectD: 0.172, openG: 0.111, closeG: 0.119, openH: 0.197, closeH: 0.225, openI: 0.113, closeI: 0.122 };

/** The candidate the setting picks for `select`, and the pair it picks for `open` and `close`. */
export const MENU_SELECT = `select${MENU_SOUND.select}` as const;
export const MENU_OPEN = `open${MENU_SOUND.openClose}` as const;
export const MENU_CLOSE = `close${MENU_SOUND.openClose}` as const;
const PICKED = { select: MENU_SELECT, open: MENU_OPEN, close: MENU_CLOSE } as const;

const cache = soundCache("menu");
/** The samples for the menu sound at a sample rate (made once, then reused). */
export function menuSound(name: MenuSound, rate: number): Float32Array {
  const id: Made = name === "select" || name === "open" || name === "close" ? PICKED[name] : name;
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
  if (id !== name) cache.set(`${name}@${rate}`, s);
  return s;
}

export const MENU_SOUNDS = Object.keys(SOUNDS) as Made[];
