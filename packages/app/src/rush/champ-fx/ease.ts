/** Whose something is, by one color: yours, theirs. And how things move. */
export const EDGE = ["#7db4ff", "#ff5a5a"] as const;

/** 0 to 1, always the same for the same two numbers: for what should look random and still be the same next frame. */
export const chance = (seed: number, n: number): number => {
  const s = Math.sin(seed * 127.1 + n * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
export const clamp = (v: number): number => Math.max(0, Math.min(1, v));
/** How far along from `a` to `b` ms, 0 to 1. */
export const along = (ms: number, a: number, b: number): number => clamp((ms - a) / (b - a));
export const easeOut = (t: number): number => 1 - (1 - t) ** 3;
export const easeIn = (t: number): number => t * t * t;
/** Fast past its end and back to it. */
export const spring = (t: number): number => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
