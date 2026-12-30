import { FIT_WINDOWS } from "../../../core/src/settings.ts";
import KEY_SIZES from "../sizes/key-sizes.json" with { type: "json" };

/**
 * Which real size a computer window shows, and how much it's scaled (Eric, Dec 29: "if they're like, weird ratios, then they're
 * automatically fitted to one of those other ratios"). Pure: a window in, a real size and its scale out (fit/page.ts draws it).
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

/** A computer's three, and the upright ones for a window too narrow for them (a narrow window has always had the phone's layout). */
const SIZES: Size[] = KEY_SIZES.filter((s) => s.name !== "tablet across");

/** This window is drawn as it is, no frame: a real size itself, or close enough to one (FIT_WINDOWS.asIs). */
export const opensAsIs = (w: number, h: number): boolean =>
  SIZES.some((s) => s.width === w && s.height === h) ||
  FIT_WINDOWS.asIs.some(({ width, height, shape }) => w >= width[0] && w <= width[1] && h >= height[0] && h <= height[1] && w / h >= shape[0] && w / h <= shape[1]);

/** A size at the largest scale that fits it whole. */
const at = (s: Size, w: number, h: number): Fit => ({ name: s.name, width: s.width, height: s.height, scale: Math.min(w / s.width, h / s.height) });

const score = (f: Fit, w: number, h: number): number => ((f.width * f.height * f.scale * f.scale) / (w * h)) * Math.min(f.scale, 1 / f.scale);

/** The size for a `w` × `h` window. `was`: the name of the one it shows now (none as the page opens). */
export function fitSize(w: number, h: number, was: string | null = null): Fit {
  const fits = SIZES.map((s) => at(s, w, h));
  // A real size is itself, whatever was shown before.
  const real = fits.find((f) => f.width === w && f.height === h);
  if (real) return real;
  const best = fits.reduce((a, b) => (score(b, w, h) > score(a, w, h) ? b : a));
  const now = fits.find((f) => f.name === was);
  return now && score(best, w, h) < score(now, w, h) * FIT_WINDOWS.switchAt ? now : best;
}

/** A window as the page measures it: its inside (CSS px), its outside's width and its pixel ratio. */
export interface Measured {
  w: number;
  h: number;
  outer: number;
  dpr: number;
}

/**
 * How much the browser's own zoom (Ctrl +) changed between two looks at a window: 1 for a resize or another monitor. A zoom changes both
 * sides alike while the window itself stays: its outside (Chrome, Safari), or its inside in the screen's own pixels (Firefox counts the
 * outside in zoomed px).
 */
export function zoomedBy(was: Measured, now: Measured): number {
  const by = was.w / now.w;
  const alike = Math.abs(was.h / now.h / by - 1) < 0.02;
  const stayed = now.outer === was.outer || Math.abs(now.w * now.dpr - was.w * was.dpr) <= 2 * now.dpr;
  if (!alike || !stayed || Math.abs(by - 1) < 0.02) return 1;
  // (Safari's pixel ratio doesn't say; where it does, it's exact.)
  return now.dpr === was.dpr ? by : now.dpr / was.dpr;
}
