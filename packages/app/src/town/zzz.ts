/**
 * The "zzz" over an away player's pawn (Eric, Nov 7: "put zzz with no text box or something like that"): three pixel-art Zs, no
 * bubble, no words, drifting up and to the right from over the head, each growing a little and fading as it goes, one after
 * another. The Z is drawn once (a 5 × 5 pixel Z in a dark rim, made twice as big); a frame only places
 * three copies of it, so it costs nothing per frame but three image draws for each away pawn on screen (none when nobody's away).
 */
import { art2d } from "./paint.ts";
import { upName } from "./frame-report.ts";


/** The Z's pixels (its dark rim is the pixels round them). */
const Z = ["ooooo", "...o.", "..o..", ".o...", "ooooo"];
const SIDE = Z.length + 2;
const PX = 2;
const FILL = "#eef3ff";
const RIM = "#2b2f3d";
/** One Z's trip, from over the head to gone (ms). */
const TRIP_MS = 2400;
const ZS = 3;

let art: HTMLCanvasElement | null = null;
/** The Z's picture, made once. (The town asks its picture service for it, so it's on the GPU before a frame draws it: render.ts.) */
export function zzzGlyph(): HTMLCanvasElement {
  if (art) return art;
  const c = upName(document.createElement("canvas"), "zzz");
  c.width = c.height = SIDE * PX;
  const g = art2d(c);
  const on = (x: number, y: number) => Z[y - 1]?.[x - 1] === "o";
  for (let y = 0; y < SIDE; y++)
    for (let x = 0; x < SIDE; x++) {
      let rim = false;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) rim ||= on(x + dx, y + dy);
      if (!on(x, y) && !rim) continue;
      g.fillStyle = on(x, y) ? FILL : RIM;
      g.fillRect(x * PX, y * PX, PX, PX);
    }
  return (art = c);
}

/** What a "zzz" is drawn with: a Canvas 2D context or the town's drawing layer (paint.ts). */
interface Drawer {
  globalAlpha: number;
  imageSmoothingEnabled: boolean;
  drawImage(img: CanvasImageSource, dx: number, dy: number, dw: number, dh: number): void;
}

/** One Z of a "zzz" at a moment: its middle's foot (`x`, `y`: px from where the first Z starts), its size (px) and how strongly it shows. */
export interface ZAt {
  x: number;
  y: number;
  size: number;
  a: number;
}
/** How many Zs a "zzz" has. */
export const ZZZ_ZS = ZS;
/**
 * Z `i` of a "zzz" at `now` (ms), `s` its scale (1: a Z from 8 to 13 px tall), into `out` (nothing made): each drifts up and to the
 * right from over the head, growing a little and fading as it goes, one after another. Both renderers place their Zs with it.
 */
export function zAt(i: number, now: number, s: number, out: ZAt): ZAt {
  const t = (((now / TRIP_MS + i / ZS) % 1) + 1) % 1;
  out.a = t < 0.2 ? t / 0.2 : t > 0.7 ? (1 - t) / 0.3 : 1;
  out.size = (8 + 5 * t) * s;
  out.x = (14 * t + 1.5 * Math.sin(t * Math.PI * 2)) * s;
  out.y = -22 * t * s;
  return out;
}
const Z_AT: ZAt = { x: 0, y: 0, size: 0, a: 0 };

/**
 * Draws a "zzz" whose first Z starts at (x, y) (just over a head, a little right of it), `s` its scale (1: a Z from 8 to 13 px tall),
 * at `alpha`, as it is at `now` (ms); `img`: the Z's picture (the town's, from its picture service). Leaves globalAlpha at 1.
 */
export function drawZzz(g: Drawer, x: number, y: number, s: number, now: number, alpha = 1, img: CanvasImageSource = zzzGlyph()): void {
  // (Pixel art, drawn without smoothing: crisp, and the cheapest draw there is for a software renderer.)
  const smooth = g.imageSmoothingEnabled;
  g.imageSmoothingEnabled = false;
  for (let i = 0; i < ZS; i++) {
    const z = zAt(i, now, s, Z_AT);
    g.globalAlpha = alpha * z.a;
    g.drawImage(img, Math.round(x + z.x - z.size / 2), Math.round(y + z.y - z.size), Math.round(z.size), Math.round(z.size));
  }
  g.globalAlpha = 1;
  g.imageSmoothingEnabled = smooth;
}
