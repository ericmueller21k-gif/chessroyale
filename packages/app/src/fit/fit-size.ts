import KEY_SIZES from "../sizes/key-sizes.json" with { type: "json" };

/**
 * Which real size a window shows, and how much it's scaled (Eric, Dec 29: "if they're like, weird ratios, then they're automatically fitted
 * to one of those other ratios"). Pure: a window in, a real size and its scale out. A proof, behind `?fit=1` (fit/page.ts).
 *
 * The score of a size is the share of the window it fills, times how close it stays to its own size (1 as drawn, a half at half or
 * double). The share alone blows the small window up 1.46 times in a 1366 × 1024 window, and can't tell the laptop from the desktop (the
 * same shape). Never cut off: the scale is the one at which the whole size fits.
 */
export interface Size {
  name: string;
  width: number;
  height: number;
}
export interface Fit extends Size {
  scale: number;
}

const named = (...names: string[]): Size[] => KEY_SIZES.filter((s) => names.includes(s.name));
/** A computer's window: its three, and the upright ones for a window too narrow for them (today's narrow windows are phones too). */
const COMPUTER = named("small window", "laptop", "desktop", "small phone", "phone", "big phone", "tablet");
/** A tablet on its side is the laptop's screen (tablet-across.ts), so "tablet across" is never a size of its own here. */
const ACROSS = named("laptop", "desktop");
const UPRIGHT = named("tablet");

/** Another size has to score this much better before a window that already shows one switches: a pixel's drag never flips it back and forth. */
const SWITCH_AT = 1.08;

/** A laid-out size at the largest scale that fits it whole. */
const at = (s: Size, w: number, h: number): Fit => ({ name: s.name, width: s.width, height: s.height, scale: Math.min(w / s.width, h / s.height) });

const score = (f: Fit, w: number, h: number): number => ((f.width * f.height * f.scale * f.scale) / (w * h)) * Math.min(f.scale, 1 / f.scale);

/** The size for a `w` × `h` window. `was`: the name of the one it shows now (none as the page opens). */
export function fitSize(w: number, h: number, touch: boolean, was: string | null = null): Fit {
  const sizes = !touch ? COMPUTER : w > h ? ACROSS : UPRIGHT;
  const fits = sizes.map((s) => at(s, w, h));
  // A real size is itself, whatever was shown before.
  const real = fits.find((f) => f.width === w && f.height === h);
  if (real) return real;
  const best = fits.reduce((a, b) => (score(b, w, h) > score(a, w, h) ? b : a));
  const now = fits.find((f) => f.name === was);
  return now && score(best, w, h) < score(now, w, h) * SWITCH_AT ? now : best;
}
