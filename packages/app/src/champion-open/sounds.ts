/**
 * The big pawn's sounds (timeline.ts `openCues`), made in code like the crate opening's and leveled with them (crate-open/sounds.ts
 * `crateSound`): it knocks on its base as it stirs, a low hum under it, and the pop and ring of a lid coming off a dish.
 */
import { bandpass, noise, render, type Voice } from "../characters/synth.ts";

const TAU = 2 * Math.PI;
/** Hollow stone knocking on stone at `at`. */
function knock(rate: number, at: number, gain: number, seed: number): Voice {
  const n = noise(seed);
  const click = bandpass(rate, () => 1900, 1.2, () => n(0));
  const hz = 205 + (seed % 5) * 9;
  return (t) => {
    const c = click(t);
    const a = t - at;
    if (a < 0 || a > 0.3) return 0;
    const tone = (k: number, g: number, tau: number) => g * Math.sin(TAU * hz * k * a) * Math.exp(-a / tau);
    return gain * Math.min(1, a / 0.001) * (tone(1, 0.7, 0.05) + tone(2.7, 0.35, 0.028) + tone(5.1, 0.14, 0.014) + 0.5 * c * Math.exp(-a / 0.006));
  };
}
const all = (voices: Voice[]): Voice => (t) => voices.reduce((s, v) => s + v(t), 0);

const MAKE: Readonly<Record<string, (rate: number) => Float32Array>> = {
  "pawn-stir1": (rate) => render(rate, 0.5, all([0, 0.085, 0.16].map((at, i) => knock(rate, at, [0.34, 0.24, 0.16][i]!, 11 + i)))),
  "pawn-stir2": (rate) => render(rate, 0.75, all([0, 0.075, 0.145, 0.21, 0.275, 0.335].map((at, i) => knock(rate, at, 0.26 + 0.045 * i, 21 + i)))),
  // (Low and quiet, swelling for a second: a stir under the knocks, never a charge.)
  "pawn-hum": (rate) => {
    const n = noise(31);
    const air = bandpass(rate, (t) => 160 + 120 * t, 1.4, () => n(0));
    return render(rate, 1.15, (t) => {
      const swell = Math.min(1, t / 0.95) ** 1.6 * Math.min(1, (1.15 - t) / 0.15);
      return swell * (0.2 * Math.sin(TAU * 73.4 * t) + 0.13 * Math.sin(TAU * 110.1 * t) * (0.7 + 0.3 * Math.sin(TAU * 7 * t)) + 0.16 * air(t));
    });
  },
  "pawn-lift": (rate) => {
    const n = noise(41);
    const rush = bandpass(rate, (t) => 380 + 2600 * Math.min(1, t / 0.5), 1.3, () => n(0));
    return render(rate, 1.3, (t) => {
      const pop = Math.sin(TAU * (150 * t + 420 * t * t)) * Math.exp(-t / 0.045) * Math.min(1, t / 0.002);
      const ring = [1, 2.32, 4.25].reduce((s, k, i) => s + [0.12, 0.07, 0.03][i]! * Math.sin(TAU * 1046 * k * t) * Math.exp(-t / (0.42 / (1 + i))), 0) * Math.min(1, t / 0.004);
      const air = rush(t);
      return 0.6 * pop + ring + (t < 0.55 ? 0.5 * air * Math.sin((Math.PI * t) / 0.55) ** 1.5 : 0);
    });
  },
};
export const PAWN_SOUNDS: readonly string[] = Object.keys(MAKE);
export const pawnSound = (name: string, rate: number): Float32Array | null => (Object.hasOwn(MAKE, name) ? MAKE[name]!(rate) : null);
