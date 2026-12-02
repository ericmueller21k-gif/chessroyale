/**
 * The menu sounds, ours, made here from nothing (Eric, Dec 2: "it's still too obnoxious and sharp and loud. Now we just need to make
 * our own sound"): `select` (an item tapped or equipped in the locker, the shop and the crates page, a God King command chosen), and
 * the soft pair `open` and `close` (a page or his menu opening and closing; close a little lower). They replace three cuts from a CC0
 * 8-bit pack (square-wave beeps around 4 kHz). No files and no licenses: synthesized like the bosses' sounds (characters/synth.ts),
 * each a pure function of the sample rate, so a test can measure it.
 *
 * Three candidates for select, picked by one setting (settings.ts `MENU_SOUND.select`):
 * - A, a soft wooden tap: a small block struck with a felt mallet (three damped notes of the wood, a puff of contact).
 * - B, a muted felt click: one low note that drops in pitch as it dies, like a soft "tock".
 * - C, a gentle two-note chime: two warm notes a fourth apart, the second a touch softer.
 *
 * Their body sits between 400 and 1200 Hz (a phone's speaker plays little below that) with next to nothing above 3 kHz, and each is
 * well under a move's knock: its peak under a third of the move's, its loudest 30 ms 4.5 to 6 dB under the move's (about 6 to 8 dB as
 * the ear weighs it; the pack's select was 4.6 dB over a move's). docs/decisions/2026-12-02-own-menu-sounds.md.
 */
import { MENU_SOUND } from "@chessroyale/core";
import { MOVE_PEAK, lowpass, noise, render, soundCache, type Voice } from "./characters/synth.ts";

/** The three select candidates, the pair, and `select`: the candidate the setting picks. */
export type MenuSound = "select" | "selectA" | "selectB" | "selectC" | "open" | "close";

/** A struck note: silent before `at`, up in `attack` seconds (a raised cosine, so it never clicks), then dying away over `decay`. */
const hit = (t: number, at: number, attack: number, decay: number) => {
  const age = t - at;
  if (age < 0) return 0;
  return (age < attack ? 0.5 - 0.5 * Math.cos((Math.PI * age) / attack) : 1) * Math.exp(-age / decay);
};
const tone = (t: number, at: number, hz: number) => Math.sin(2 * Math.PI * hz * (t - at));

/** A sine gliding from `from` to `to` Hz over `glide` seconds (most of the way early, as a struck skin or a bubble does), from `at`. */
function glide(rate: number, at: number, from: number, to: number, glideS: number): Voice {
  let phase = 0;
  return (t) => {
    if (t < at) return 0;
    phase += (to + (from - to) * Math.exp(-(t - at) / glideS)) / rate;
    return Math.sin(2 * Math.PI * phase);
  };
}

/** Each sound before leveling: its length in seconds and its voice. */
const SOUNDS: Record<Exclude<MenuSound, "select">, (rate: number) => readonly [number, Voice]> = {
  // A soft wooden tap: the block's three notes (the low one rings longest) and the mallet's felt landing.
  selectA: (rate) => {
    const felt = lowpass(rate, 1800, noise(701));
    return [
      0.12,
      (t) => hit(t, 0, 0.002, 0.026) * tone(t, 0, 540) + 0.34 * hit(t, 0, 0.0015, 0.013) * tone(t, 0, 1215) + 0.1 * hit(t, 0, 0.001, 0.006) * tone(t, 0, 2260) + 0.5 * hit(t, 0, 0.001, 0.004) * felt(t),
    ];
  },
  // A muted felt click: one note falling from 760 to 430 Hz as it dies, its octave faintly under it (and, briefly, over it:
  // what a phone's speaker plays), a puff of felt at the start.
  selectB: (rate) => {
    const body = glide(rate, 0, 760, 430, 0.022);
    const under = glide(rate, 0, 380, 215, 0.022);
    const over = glide(rate, 0, 1520, 860, 0.022);
    const felt = lowpass(rate, 1200, noise(702));
    return [0.11, (t) => hit(t, 0, 0.003, 0.03) * (body(t) + 0.3 * under(t)) + 0.14 * hit(t, 0, 0.003, 0.014) * over(t) + 0.45 * hit(t, 0, 0.0015, 0.005) * felt(t)];
  },
  // A gentle two-note chime: G5 then C6, each a soft note with a little of its octave, the second 80 ms on and a touch softer.
  selectC: () => {
    const chime = (t: number, at: number, hz: number) => hit(t, at, 0.005, 0.07) * (tone(t, at, hz) + 0.14 * Math.exp(-Math.max(0, t - at) / 0.03) * tone(t, at, hz * 2));
    return [0.36, (t) => chime(t, 0, 783.99) + 0.85 * chime(t, 0.08, 1046.5)];
  },
  // The pair: a soft note sliding up as a page opens, and down, a little lower, as it closes. A slower start than select's taps.
  open: (rate) => {
    const body = glide(rate, 0, 470, 700, 0.03);
    const under = glide(rate, 0, 235, 350, 0.03);
    const over = glide(rate, 0, 940, 1400, 0.03);
    return [0.13, (t) => hit(t, 0, 0.012, 0.03) * (body(t) + 0.25 * under(t)) + 0.16 * hit(t, 0, 0.012, 0.018) * over(t)];
  },
  close: (rate) => {
    const body = glide(rate, 0, 620, 410, 0.03);
    const under = glide(rate, 0, 310, 205, 0.03);
    const over = glide(rate, 0, 1240, 820, 0.03);
    return [0.13, (t) => hit(t, 0, 0.012, 0.03) * (body(t) + 0.25 * under(t)) + 0.16 * hit(t, 0, 0.012, 0.018) * over(t)];
  },
};

/**
 * Each sound's peak before the setting's level, as a share of a move's peak (synth.ts MOVE_PEAK): select's taps about a quarter of it,
 * the chime's two notes and the open and close pair softer still (boss-sounds-own.test.ts measures each against a move).
 */
const PEAK: Record<Exclude<MenuSound, "select">, number> = { selectA: 0.24, selectB: 0.21, selectC: 0.16, open: 0.18, close: 0.18 };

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
