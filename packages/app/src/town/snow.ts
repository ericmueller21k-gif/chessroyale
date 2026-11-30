/**
 * Snow in the town (Eric, Nov 30: "draw snow around the town, and then have a light snowfall, and then snow on the ground, and like
 * snow on the roofs"). Whether it's on (`snowOn`: settings.ts `SNOW`'s dates in Central time, or `?snow=1|0`), and the snowfall: a few
 * dozen soft flakes drifting down over the street town, laid on the world as solid squares in the frame's one stream (no pictures, no
 * draw of their own). The cover (the ground's colors, the roofs and the tops of things) is render.ts's and the shader's (paint-gl.ts).
 */
import { SNOW } from "@chessroyale/core";
import type { Ctx } from "./paint.ts";
import { TOWN_FEEL } from "./feel.ts";

const DAY = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit" });
/** The date in Central time, "YYYY-MM-DD". */
export const centralDay = (now: Date): string => DAY.format(now);

/**
 * Snow on now: `asked` (`?snow=`) "1" forces it on and "0" off; otherwise on from `w.from` to `w.until`, both days included, by the
 * date in Central time; either date empty: off.
 */
export function snowOn(asked: string | null, now: Date, w: { readonly from: string; readonly until: string } = SNOW): boolean {
  if (asked === "1") return true;
  if (asked === "0") return false;
  if (!w.from || !w.until) return false;
  const d = centralDay(now);
  return d >= w.from && d <= w.until;
}

/**
 * The snowfall: flakes in the box's CSS pixels, each with a depth (nearer: bigger, faster, brighter), falling and swaying, back in at
 * the top once past the bottom. Moved by the frame's own seconds (so it stops with the frame loop: a hidden page, a held frame), and
 * slid across as the camera turns, as the clouds are.
 */
export class Snowfall {
  private n = 0;
  // (Each flake's place as a share of the box, 0 to 1, for all `flakesMax` of them, made once: a resize changes only how many are
  // drawn and how big the box is, never where a flake is, so a window resized and back draws the same flakes. Nov 30: a held frame's
  // tag read before and after a pixel-ratio round trip differed by the flakes scattered again.)
  private x: Float32Array;
  private y: Float32Array;
  private d: Float32Array;
  private ph: Float32Array;
  private W = 0;
  private H = 0;
  private t = 0;
  private seed = 0x2f6b1d;
  private lastHeading: number | null = null;
  /** Flakes drawn in the last frame (the tests' hook). */
  drawn = 0;

  constructor() {
    const max = TOWN_FEEL.snow.flakesMax;
    this.x = new Float32Array(max);
    this.y = new Float32Array(max);
    this.d = new Float32Array(max);
    this.ph = new Float32Array(max);
    for (let i = 0; i < max; i++) {
      this.x[i] = this.rnd();
      this.y[i] = this.rnd();
      this.d[i] = 0.35 + 0.65 * this.rnd();
      this.ph[i] = this.rnd() * Math.PI * 2;
    }
  }

  private rnd(): number {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  /** Sized to the box (CSS pixels): as many flakes as its area calls for, at most `TOWN_FEEL.snow.flakesMax`. */
  resize(W: number, H: number): void {
    const f = TOWN_FEEL.snow;
    this.n = Math.max(0, Math.min(f.flakesMax, Math.round((W * H) / f.flakeArea)));
    this.W = W;
    this.H = H;
  }

  /** One frame: moves each flake by `dt` seconds (and the camera's turn to `heading`), then draws it. */
  draw(ctx: Ctx, dt: number, heading: number): void {
    const { W, H, n } = this;
    if (W <= 0 || H <= 0) return;
    const f = TOWN_FEEL.snow;
    const s = Math.min(0.1, Math.max(0, dt));
    this.t += s;
    // (The turn since the last frame, the short way round: the flakes slide as the clouds do, the nearer ones further.)
    let turn = this.lastHeading === null ? 0 : heading - this.lastHeading;
    turn = ((((turn + 180) % 360) + 360) % 360) - 180;
    this.lastHeading = heading;
    const slide = (turn / 90) * W * f.turnSlide;
    ctx.fillStyle = "#ffffff";
    const pad = 4;
    for (let i = 0; i < n; i++) {
      const d = this.d[i]!;
      let x = this.x[i]! * W + (f.wind + Math.sin(this.t * f.swayHz * Math.PI * 2 + this.ph[i]!) * f.sway) * d * s - slide * d;
      let y = this.y[i]! * H + (f.fallMin + (f.fallMax - f.fallMin) * d) * s;
      if (y > H + pad) {
        y = -pad;
        x = this.rnd() * W;
      }
      if (x > W + pad) x -= W + 2 * pad;
      else if (x < -pad) x += W + 2 * pad;
      this.x[i] = x / W;
      this.y[i] = y / H;
      const sz = f.sizeMin + (f.sizeMax - f.sizeMin) * d;
      const a = f.alphaMin + (f.alphaMax - f.alphaMin) * d;
      // (Soft: a faint plus a pixel wider each way, the flake's core over it.)
      ctx.globalAlpha = a * 0.35;
      ctx.fillRect(x - sz / 2 - 1, y - sz / 2, sz + 2, sz);
      ctx.fillRect(x - sz / 2, y - sz / 2 - 1, sz, sz + 2);
      ctx.globalAlpha = a;
      ctx.fillRect(x - sz / 2, y - sz / 2, sz, sz);
    }
    ctx.globalAlpha = 1;
    this.drawn = n;
  }
}
