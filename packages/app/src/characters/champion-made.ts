/** What the champions' sounds share (ninja-sounds.ts and the rest): voices put together, and each sound set to its peak. */
import { GOD_KING_WARN } from "@chessroyale/core";
import type { ChampionCue } from "./champion-voices.ts";
import { highpass, steep } from "./god-king-made.ts";
import { MOVE_PEAK, render, type Voice } from "./synth.ts";

export const mix = (...vs: readonly Voice[]): Voice => (t) => {
  let s = 0;
  for (const v of vs) s += v(t);
  return s;
};
export const at = (gain: number, v: Voice): Voice => (t) => gain * v(t);
/** Something struck at `on`: its tones, each [Hz, how loud, how long it rings in seconds]. */
export function struck(on: number, tones: readonly (readonly [hz: number, gain: number, ring: number])[], attack = 0.0008): Voice {
  return (t) => {
    const a = t - on;
    if (a < 0 || a > 0.5) return 0;
    let s = 0;
    for (const [hz, gain, ring] of tones) s += gain * Math.sin(2 * Math.PI * hz * a) * Math.exp(-a / ring);
    return s * Math.min(1, a / attack);
  };
}
/** The top of every sound: no harsher than the God King's. */
export const finish = (rate: number, len: number, v: Voice) => render(rate, len, highpass(rate, 35, steep(rate, 14000, v, 2)));

/** `drive`: how hard its sharpest peaks are rounded off, so a short knock is as loud as his with no higher a peak. */
export type Made = { drive?: number; length: number; make: (rate: number, length: number) => Float32Array };

/** One of a champion's sounds, made and set to its peak. */
export function leveled(cue: ChampionCue, { length, make, drive }: Made, peak: number, rate: number): Float32Array {
  let raw = make(rate, length);
  const topOf = () => raw.reduce((top, v) => Math.max(top, Math.abs(v)), 0);
  if (drive) {
    const k = drive / (topOf() || 1);
    const round = raw.map((v) => Math.tanh(k * v));
    raw = render(rate, round.length / rate, steep(rate, 14000, (t) => round[Math.min(round.length - 1, Math.round(t * rate))]!, 2));
  }
  const top = topOf();
  const gain = top > 0 ? (peak * MOVE_PEAK * (cue === "warn" ? GOD_KING_WARN.level : 1)) / top : 0;
  return raw.map((v) => v * gain);
}
