/**
 * The close-up on a statue in the world engine (Dec 7; Eric, on the 3D preview: "walking up to the statue no longer zooms in on it
 * like it should"). The old renderer's (render.ts `lens`, `drawStatueAt`, `drawQuote`), on the engine's lens: the same trigger and
 * timing (Town.tsx `stepClose` sets `close`, shared with the old renderer), the same framing (the statue and its pedestal magnified to
 * fill the box from `closeTop` to `closeBottom`, round the buttons), the figures nearer than the statue faded, and its quote written on
 * the pedestal's panel once the camera has arrived, line by line. The finer close-up drawing
 * crossfades in over the world's statue as the old one's did (`fine`; made on the loading screen by the old renderer's picture service).
 */
import { CAP, LEADING, lineWidth } from "./sign-font.ts";
import { setView, type View } from "./camera.ts";
import { TOWN_FEEL } from "./feel.ts";
import { QUOTE_INK, STATUE_W, quoteFace, statueH } from "./houses/statues.ts";
import { quoteArt, wrapQuote, type QuoteArt } from "./render.ts";
import { PROPS, STATUES } from "./world.ts";
import type { Engine, LabelDraw } from "../world/engine.ts";

/** What Town.tsx's `stepClose` says of the close-up (render.ts `close`, the same object): the statue (-1: none), how far the glide has
 * come (eased, 0 to 1), the quote's ms since it began (-1: not showing) and how much of it is left as you leave. */
export interface CloseState {
  i: number;
  e: number;
  quoteMs: number;
  quoteLeft: number;
}
/** A box on the screen (CSS px), and whether it was drawn this frame. */
export interface StatueBox {
  on: boolean;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
interface QuoteLay {
  key: string;
  lines: string[];
  w: number;
  h: number;
  e: number;
  s: number;
  lead: number;
}

const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);

export class Close3D {
  /** Shared with the old renderer (Town.tsx sets them to `r.close` and `r.keepClear`): what `stepClose` says, and the buttons' box. */
  close: CloseState = { i: -1, e: 0, quoteMs: -1, quoteLeft: 1 };
  keepClear = { x: 0, y: 0, w: 0, h: 0 };
  /** (Tests, `__townCam`) The lens's magnification this frame (1: none), and the quote's capital letters' height (CSS px; 0: none). */
  lensMag = 1;
  quoteCap = 0;
  /** Each statue's box on the screen as the last frame drew it (CSS px). */
  readonly statueBox: StatueBox[] = STATUES.map(() => ({ on: false, x0: 0, y0: 0, x1: 0, y1: 0 }));
  /** How far along the view the statue up close stands (squares): a figure nearer fades (`nearFade`). Infinity: no close-up. */
  private statueDepth = Infinity;
  private readonly pt = { x: 0, y: 0, depth: 0, k: 0 };
  private readonly lays = new Map<string, QuoteLay>();
  private readonly arts = new Map<string, QuoteArt>();
  private readonly field = new Map<string, HTMLCanvasElement>();

  constructor(
    private readonly engine: Engine,
    private readonly view: View,
    private readonly lab: LabelDraw,
  ) {}

  /** Statue `i`'s place on the plaza (its prop). */
  private spot(i: number): { x: number; y: number } | null {
    const sp = PROPS.find((q) => q.kind === "statue" && q.v === i);
    return sp ? { x: sp.x, y: sp.y } : null;
  }
  /** Statue `i`'s box on the screen with the lens as it is now, into `b`. False: not in front of the camera. */
  private boxOf(i: number, b: StatueBox): boolean {
    const sp = this.spot(i);
    b.on = false;
    if (!sp || !this.engine.project(sp.x, sp.y, 0, this.pt)) return false;
    const id = STATUES[i]!.id;
    const px = this.pt.k / TOWN_FEEL.housePxPerSquare;
    b.x0 = this.pt.x - (STATUE_W / 2) * px;
    b.x1 = b.x0 + STATUE_W * px;
    b.y1 = this.pt.y;
    b.y0 = this.pt.y - statueH(id) * px;
    b.on = true;
    return true;
  }

  /**
   * The lens for the close-up (render.ts `lens`), set on the engine after the plain camera: the statue's box as the plain camera shows
   * it, magnified to fill the box from `closeTop` to `closeBottom` in its middle (or above or beside the buttons, whichever lets it be
   * bigger), M to the power e so the zoom's pace is even, its middle gliding to its place. `apply` sets the engine's lens from the view.
   */
  lens(W: number, H: number, zoom: number, setsKey: number, sets: Parameters<typeof setView>[7], apply: () => void): void {
    const f = TOWN_FEEL;
    const c = this.close;
    const v = this.view;
    this.lensMag = 1;
    this.quoteCap = 0;
    this.statueDepth = Infinity;
    for (const b of this.statueBox) b.on = false;
    if (c.i < 0 || c.e <= 0) {
      for (let i = 0; i < STATUES.length; i++) this.boxOf(i, this.statueBox[i]!);
      return;
    }
    const b = this.statueBox[c.i]!;
    if (!this.boxOf(c.i, b)) return;
    const depth = this.pt.depth;
    const x0 = b.x0;
    const y0 = b.y0;
    const w = b.x1 - b.x0;
    const h = b.y1 - b.y0;
    const T = H * f.closeTop;
    let B = H * f.closeBottom;
    let M = Math.min((B - T) / h, (W * f.closeMaxWidth) / w);
    let X = W / 2;
    const kc = this.keepClear;
    if (kc.w > 0 && X + (M * w) / 2 > kc.x - f.closeBesideButtons && X - (M * w) / 2 < kc.x + kc.w && B > kc.y - f.closeAboveButtons) {
      const above = Math.min((kc.y - f.closeAboveButtons - T) / h, (W * f.closeMaxWidth) / w);
      const beside = Math.min((B - T) / h, (kc.x - f.closeBesideButtons - f.closeSide) / w);
      if (beside > above) {
        M = beside;
        X = Math.min(X, kc.x - f.closeBesideButtons - (M * w) / 2);
      } else ((M = above), (B = kc.y - f.closeAboveButtons));
    }
    M = Math.max(1, M);
    const mag = Math.pow(M, c.e);
    const c1 = y0 + h / 2;
    const cE = c1 + ((T + B) / 2 - c1) * c.e;
    const x1 = x0 + w / 2;
    const xE = x1 + (X - x1) * c.e;
    // (The plain view's center, before the close-up's: the offsets are measured from it, as render.ts's.)
    const cy = v.cy + v.oy;
    setView(v, W, H, 0, mag, cE - cy - mag * (c1 - cy), xE - W / 2 - mag * (x1 - W / 2), sets, setsKey);
    apply();
    this.lensMag = mag;
    this.statueDepth = depth - 0.25;
    for (let i = 0; i < STATUES.length; i++) this.boxOf(i, this.statueBox[i]!);
  }

  /** How much of a figure standing at (x, y) shows up close (render.ts: `closeNearFade`): one nearer than the statue fades out. */
  nearFade(x: number, y: number): number {
    if (this.statueDepth === Infinity || !this.engine.project(x, y, 0, this.pt)) return 1;
    return this.pt.depth < this.statueDepth ? 1 - TOWN_FEEL.closeNearFade * this.close.e : 1;
  }

  /** The statue a tap at (x, y) lands on (its index), or -1: its box this frame, in front of anything at `buildingDepth` or farther. */
  statueAt(x: number, y: number, buildingDepth: number): number {
    for (let i = 0; i < STATUES.length; i++) {
      const b = this.statueBox[i]!;
      if (!b.on || x < b.x0 || x > b.x1 || y < b.y0 || y > b.y1) continue;
      const sp = this.spot(i);
      if (sp && this.engine.project(sp.x, sp.y, 0, this.pt) && this.pt.depth < buildingDepth + 0.5) return i;
    }
    return -1;
  }

  /** When statue i's finer drawing was first there to show (NaN: not yet): it fades in from then (`closeReadyFadeMs`). */
  private readonly readyAt: number[] = STATUES.map(() => NaN);
  /**
   * The finer close-up drawing over the statue as the camera comes in (render.ts `drawStatueAt`): crossfading in over `closeSwap` of the
   * glide, and from when it's first there over `closeReadyFadeMs`, at the statue's box. It covers the world's own statue, which stays
   * under it. Drawn over the world, as the labels are (the figures nearer than the statue have faded).
   */
  fine(now: number, drawing: (i: number) => HTMLCanvasElement | null): void {
    const c = this.close;
    const f = TOWN_FEEL;
    // (Out of the close-up: what it put on the GPU let go, made again if you come back. Dec 8, neon's second audit, #3.)
    if (c.i < 0 || c.e <= 0) return void (this.shown && (c.i < 0 || c.quoteMs < 0) && this.clear());
    const b = this.statueBox[c.i]!;
    const sp = this.spot(c.i);
    const cv = drawing(c.i);
    if (!b.on || !sp || !cv || !this.engine.project(sp.x, sp.y, 0, this.pt)) return;
    if (Number.isNaN(this.readyAt[c.i]!)) this.readyAt[c.i] = now;
    const [a0, a1] = f.closeSwap;
    const t = clamp((c.e - a0) / (a1 - a0), 0, 1);
    const swap = t * t * (3 - 2 * t) * clamp((now - this.readyAt[c.i]!) / f.closeReadyFadeMs, 0, 1);
    const a = Math.min(1, 2 * swap);
    if (a <= 0) return;
    this.shown = true;
    if (this.fineCv !== cv) (this.fineCv && this.engine.forget(this.fineCv), (this.fineCv = cv));
    const l = this.lab;
    l.img = cv;
    l.crisp = false;
    l.x = sp.x;
    l.y = sp.y;
    l.z = 0;
    l.u0 = l.v0 = 0;
    l.u1 = l.v1 = 1;
    l.w = b.x1 - b.x0;
    l.h = b.y1 - b.y0;
    l.ax = 0;
    l.ay = 0;
    l.dx = b.x0 - this.pt.x;
    l.dy = b.y0 - this.pt.y;
    l.alpha = a;
    this.engine.label(l);
  }

  /**
   * The quote on the pedestal's panel (render.ts `drawQuote`), once the camera has arrived: the panel's field, then the lettering as
   * big as fits in whole device pixels, each line fading in after the one before; all fading as you leave. Drawn over the world, as the
   * labels are. `DPR`: the canvas's device pixels a CSS pixel.
   */
  quote(DPR: number): void {
    const c = this.close;
    const f = TOWN_FEEL;
    if (c.i < 0 || c.quoteMs < 0 || c.quoteLeft <= 0) return;
    const b = this.statueBox[c.i]!;
    const sp = this.spot(c.i);
    if (!b.on || !sp || !this.engine.project(sp.x, sp.y, 0, this.pt)) return;
    const id = STATUES[c.i]!.id;
    const px = (b.x1 - b.x0) / STATUE_W;
    const face = quoteFace(id);
    const fx = b.x0 + face.x * px;
    const fy = b.y0 + face.y * px;
    const fw = face.w * px;
    const fh = face.h * px;
    const m = f.quoteInset * px;
    const lay = this.layout(c.i, (fw - 2 * m) * DPR, (fh - 2 * m) * DPR);
    if (!lay) return;
    this.quoteCap = (lay.s / DPR) * CAP;
    const a0 = clamp(c.quoteMs / f.quoteFadeMs, 0, 1) * c.quoteLeft;
    if (a0 <= 0) return;
    // (Each piece placed by its top left on the screen, from the statue's foot: the lens is the frame's.)
    const put = (img: HTMLCanvasElement, x: number, y: number, w: number, h: number, v0: number, v1: number, alpha: number, crisp = false) => {
      const l = this.lab;
      l.img = img;
      l.crisp = crisp;
      l.x = sp.x;
      l.y = sp.y;
      l.z = 0;
      l.u0 = 0;
      l.u1 = 1;
      l.v0 = v0;
      l.v1 = v1;
      l.w = w;
      l.h = h;
      l.ax = 0;
      l.ay = 0;
      l.dx = x - this.pt.x;
      l.dy = y - this.pt.y;
      l.alpha = alpha;
      this.engine.label(l);
    };
    this.shown = true;
    const e = 0.25 * px; // (inside the field: its rim stays as drawn)
    // (A one-texel picture stretched over the field: read as it is, crisp, so its edges take nothing from beside it on its page.)
    put(this.fieldOf(QUOTE_INK[id].field), fx + e, fy + e, fw - 2 * e, fh - 2 * e, 0, 1, a0, true);
    const q = this.artOf(c.i, lay);
    const w = q.cv.width / DPR;
    const h = q.cv.height / DPR;
    const ox = Math.round((fx + (fw - w) / 2) * DPR) / DPR;
    const oy = Math.round((fy + (fh - h) / 2) * DPR) / DPR;
    for (let k = 0; k < q.n; k++) {
      const a = clamp((c.quoteMs - k * f.quoteLineMs) / f.quoteFadeMs, 0, 1) * c.quoteLeft;
      if (a <= 0) continue;
      const y = k * q.pitch;
      put(q.cv, ox, oy + y / DPR, w, q.lineH / DPR, y / q.cv.height, (y + q.lineH) / q.cv.height, a);
    }
    // (The label's sub-picture back to the whole, for the name tags drawn with it.)
    this.lab.v0 = 0;
    this.lab.v1 = 1;
    this.lab.crisp = false;
  }

  /** Whether anything of the close-up was handed to the engine since the last `clear`; the finer drawing it showed. */
  private shown = false;
  private fineCv: HTMLCanvasElement | null = null;
  /**
   * Lets go of everything the close-up put on the GPU (the finer drawing, the quote's lines, the panel's field): on leaving a statue,
   * and at a new pixel ratio (the quote's lines are made for the screen's pixels). Each is made again when next shown.
   */
  clear(): void {
    if (this.fineCv) this.engine.forget(this.fineCv);
    this.fineCv = null;
    for (const a of this.arts.values()) this.engine.forget(a.cv);
    for (const cv of this.field.values()) this.engine.forget(cv);
    this.arts.clear();
    this.field.clear();
    this.last = null;
    this.shown = false;
  }

  /** The last panel size asked and its answer (null too), so a size whose biggest pieces don't fit isn't wrapped again each frame. */
  private last: { i: number; fw: number; fh: number; lay: QuoteLay | null } | null = null;

  /** The quote laid out for a panel fw x fh device pixels (render.ts `quoteFor`): the biggest whole size whose wrapped lines fit. */
  private layout(i: number, fw: number, fh: number): QuoteLay | null {
    const m = this.last;
    if (m && m.i === i && m.fw === fw && m.fh === fh) return m.lay;
    const lay = this.fit(i, fw, fh);
    this.last = { i, fw, fh, lay };
    return lay;
  }
  private fit(i: number, fw: number, fh: number): QuoteLay | null {
    const st = STATUES[i]!;
    for (let s = Math.floor(fh / CAP); s >= 1; s--) {
      const e = Math.max(1, Math.round(s / 3));
      for (const lead of [LEADING, LEADING - 1]) {
        const key = `quote|${i}|${s}|${lead}`;
        let lay = this.lays.get(key);
        if (!lay) {
          const lines = wrapQuote(st.quote, (fw - e) / s);
          const h = lines ? (lines.length * CAP + (lines.length - 1) * lead) * s + e : 0;
          if (!lines || h > fh) continue;
          this.lays.set(key, (lay = { key, lines, w: Math.max(...lines.map(lineWidth)) * s + e, h, e, s, lead }));
        }
        if (lay.w <= fw && lay.h <= fh) return lay;
      }
    }
    return null;
  }
  private artOf(i: number, lay: QuoteLay): QuoteArt {
    let a = this.arts.get(lay.key);
    if (!a) this.arts.set(lay.key, (a = quoteArt(STATUES[i]!.id, lay.lines, lay.s, lay.e, lay.lead)));
    return a;
  }
  private fieldOf(color: string): HTMLCanvasElement {
    let cv = this.field.get(color);
    if (!cv) {
      cv = document.createElement("canvas");
      cv.width = cv.height = 1;
      const g = cv.getContext("2d")!;
      g.fillStyle = color;
      g.fillRect(0, 0, 1, 1);
      this.field.set(color, cv);
    }
    return cv;
  }
}
