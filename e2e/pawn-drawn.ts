/**
 * Your pawn looks as if drawn from its shapes at the size it shows (Eric, Dec 22; docs/rules/eric.md, town/you-figure.ts `yourPx`). The pawn on the screen is
 * compared, pixel by pixel along its outlines, with the same frame drawn here straight from its shapes at that size. A picture made at any
 * other size and stretched, nearest or filtered, misses a fifth of those pixels or more, and each size's check shows it does.
 */
import { expect, type Page } from "@playwright/test";
import { TOWN_FEEL } from "../packages/app/src/town/feel.ts";
import { townHeld, townLetGo } from "./helpers.ts";

/** The most of the outline's pixels that may be off (a color channel by more than 40 of 255). */
const OFF = 0.1;
/**
 * ... and where your pictures' ceiling (feel.ts `youPxMost`) has you drawn bigger than they are: a tablet's closest view (1.09 times, 0.1 off), a
 * room's Close view in a window about 2000 px wide at a pixel ratio of 2 (1.35 times, 0.18). The old way has 0.5 to 0.6 off there.
 */
const OFF_PAST_MOST = 0.2;

interface Read {
  w: number;
  h: number;
  /** The share of the outline's pixels off on the screen, and with the figure's old picture (160 px a pawn) stretched to this size: nearest, filtered. */
  off: number;
  nearest: number;
  filtered: number;
  /** Read in the middle of a step (the street). */
  moving: boolean;
  /** The canvas's own pixels against the screen's (1: one for one). */
  canvas: number;
  ratio: number;
  /** How much bigger you're drawn than your picture. */
  grown: number;
  /** The size your picture was made at, a pawn's box (feel.ts `youPxMost` at most). */
  made: number;
  /** The old picture's size against this one's. */
  old: number;
}

/** Your pawn as drawn now, on the street or in a room, against its shapes. */
const read = (page: Page, room: boolean) =>
  page.evaluate(async (room) => {
    const W = window as any;
    const cv = document.querySelector(room ? "canvas.town-shop-canvas" : "canvas.town-canvas") as HTMLCanvasElement;
    const k = cv.width / cv.getBoundingClientRect().width;
    let img: HTMLCanvasElement;
    let at: { x: number; y: number; w: number; h: number };
    let got: (x: number, y: number, w: number, h: number) => Uint8ClampedArray;
    if (room) {
      got = (x, y, w, h) => W.__shopPixels(x, y, w, h);
      // (A frame drawn first, so the picture read is the one in the pixels: `__shopPixels` draws the same moment again.)
      got(0, 0, 1, 1);
      img = W.__shopYouPic();
      const [x, y, w, h] = W.__shopRide().box as number[];
      at = { x: x! * k, y: y! * k, w: w! * k, h: h! * k };
    } else {
      const y = W.__townYouPic();
      if (!y) throw new Error("your pawn isn't on the screen");
      img = y.img;
      at = { x: y.x, y: y.y, w: img.width * y.px, h: img.height * y.px };
      got = (x, yy, w, h) => (cv.getContext("2d") as CanvasRenderingContext2D).getImageData(x, yy, w, h).data;
    }
    const w = Math.round(at.w);
    const h = Math.round(at.h);
    // (His drawings as the picture lays them out, drawn at the size on the screen.)
    const layers = W.__townYouShapes(img, img.width) as string[] | null;
    if (!layers) throw new Error("no shapes for this picture");
    const imgs = await Promise.all(
      layers.map(async (t) => {
        const i = new Image();
        i.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(t.replace("<svg ", '<svg preserveAspectRatio="none" '))}`;
        await i.decode();
        return i;
      }),
    );
    const M = 2;
    const X = Math.floor(at.x) - M;
    const Y = Math.floor(at.y) - M;
    const cw = w + 2 * M + 1;
    const ch = h + 2 * M + 1;
    const canvas = (cw: number, ch: number, draw: (g: CanvasRenderingContext2D) => void) => {
      const c = document.createElement("canvas");
      c.width = cw;
      c.height = ch;
      const g = c.getContext("2d", { willReadFrequently: true })!;
      draw(g);
      return { c, d: g.getImageData(0, 0, cw, ch).data };
    };
    /** Your pawn where it is on the screen, drawn by `put` in a box of its size: from its shapes, or from a picture of them. */
    const placed = (flip: boolean, put: (g: CanvasRenderingContext2D) => void) =>
      canvas(cw, ch, (g) => {
        g.translate(at.x - X + (flip ? at.w : 0), at.y - Y);
        if (flip) g.scale(-1, 1);
        put(g);
      }).d;
    const shapes = (g: CanvasRenderingContext2D, w: number, h: number) => imgs.forEach((i) => g.drawImage(i, 0, 0, w, h));
    const screen = got(X, Y, cw, ch);
    // (The outlines: pixels of solid color beside one that's another.)
    const far = (a: Uint8ClampedArray, i: number, b: Uint8ClampedArray, j: number) => Math.max(Math.abs(a[i]! - b[j]!), Math.abs(a[i + 1]! - b[j + 1]!), Math.abs(a[i + 2]! - b[j + 2]!)) > 40;
    const compare = (ref: Uint8ClampedArray, other: Uint8ClampedArray, margin: number) => {
      const edges: number[] = [];
      for (let y = M; y < ch - M - 1; y++)
        for (let x = M; x < cw - M - 1; x++) {
          const o = (y * cw + x) * 4;
          if (ref[o + 3]! === 255 && ref[o + 7]! === 255 && ref[o + 4 * cw + 3]! === 255 && (far(ref, o, ref, o + 4) || far(ref, o, ref, o + 4 * cw))) edges.push(x, y);
        }
      let best = 1;
      for (let dy = -margin; dy <= margin; dy++)
        for (let dx = -margin; dx <= margin; dx++) {
          let off = 0;
          let n = 0;
          for (let e = 0; e < edges.length; e += 2) {
            const [x, y] = [edges[e]!, edges[e + 1]!];
            const [sx, sy] = [x + dx, y + dy];
            // (Off the screen, at a Close view's edge.)
            if (margin && (X + sx < 0 || Y + sy < 0 || X + sx >= cv.width || Y + sy >= cv.height)) continue;
            n++;
            if (far(ref, (y * cw + x) * 4, other, (sy * cw + sx) * 4)) off++;
          }
          if (n > 200) best = Math.min(best, off / n);
        }
      return best;
    };
    // (Drawn N times as big and each pixel the true average: at a figure of 40 px the browser's own drawing at that size mixes overlapping
    // edges a little wrong, up to a tenth of the outline by where on a pixel it stands, while the town's pawn is exact.)
    const N = Math.max(2, Math.min(8, Math.floor(2400 / Math.max(cw, ch))));
    const drawn = (flip: boolean) => {
      const big = canvas(cw * N, ch * N, (g) => {
        g.scale(N, N);
        g.translate(at.x - X + (flip ? at.w : 0), at.y - Y);
        if (flip) g.scale(-1, 1);
        shapes(g, at.w, at.h);
      }).d;
      const out = new Uint8ClampedArray(cw * ch * 4);
      for (let y = 0; y < ch; y++)
        for (let x = 0; x < cw; x++) {
          let [R, G, B, A] = [0, 0, 0, 0];
          for (let j = 0; j < N; j++)
            for (let i = 0; i < N; i++) {
              const o = ((y * N + j) * cw * N + x * N + i) * 4;
              const a = big[o + 3]!;
              R += big[o]! * a;
              G += big[o + 1]! * a;
              B += big[o + 2]! * a;
              A += a;
            }
          if (A) out.set([R / A, G / A, B / A, A / (N * N)], (y * cw + x) * 4);
        }
      return out;
    };
    const refs = [drawn(false), drawn(true)];
    // (As the town drew you until Dec 22: a picture made once at 160 px a pawn's box, stretched.)
    const RW = Math.round((160 / (W.__townYouSize().px as number)) * img.width);
    const old = canvas(RW, Math.round((img.height * RW) / img.width), (g) => shapes(g, g.canvas.width, g.canvas.height)).c;
    const stretched = (smooth: boolean) =>
      compare(
        refs[0]!,
        placed(false, (g) => {
          g.imageSmoothingEnabled = smooth;
          g.imageSmoothingQuality = "high";
          g.drawImage(old, 0, 0, at.w, at.h);
        }),
        0,
      );
    return { w, h, off: Math.min(...refs.map((r) => compare(r, screen, 1))), nearest: stretched(false), filtered: stretched(true), moving: room ? false : !!W.__townYou?.()?.moving, canvas: k / devicePixelRatio, ratio: devicePixelRatio, old: RW / at.w, grown: at.w / img.width, made: W.__townYouSize().shown as number };
  }, room) as Promise<Read>;

/** The pawn is its shapes' at this size, `where`; and the check tells: a picture stretched to it isn't. */
export async function expectDrawn(page: Page, room: boolean, where: string, log: string[] = []) {
  let r!: Read;
  // (The new size's pictures are made a frame at a time, what's on the screen first: slow without a GPU, as here.)
  await expect(async () => {
    r = room ? await read(page, true) : await townHeld(page, () => read(page, false));
    asShapes(r, where);
  }).toPass({ timeout: 60_000 });
  told(r, where, log);
}

/**
 * ... and the same in the middle of a run between `ends`, the camera trailing you so you're drawn at another size than standing. The
 * town is held in the page, on the very frame that shows it, and compared after: a run lasts a second or two however slow the frames
 * are, and held from the test it was over by then on a slow machine (#1655, twice on CI). He runs until a frame shows it, all of him on
 * the canvas. `ends`: a street with nothing standing in it for 15 squares behind him too, as the camera falls far back when frames are slow.
 */
export async function expectDrawnRunning(page: Page, ends: [number, number][], where: string, log: string[] = []) {
  try {
    await page.evaluate(
      (ends) =>
        new Promise<void>((held, never) => {
          const W = window as any;
          const cv = document.querySelector("canvas.town-canvas") as HTMLCanvasElement;
          const size = (y: any) => y.px * y.img.height;
          const whole = (y: any) => y.x >= 0 && y.y >= 0 && y.x + y.px * y.img.width <= cv.width && y.y + size(y) <= cv.height;
          const standing = size(W.__townYouPic());
          let n = 0;
          let since: unknown = null;
          const until = performance.now() + 60_000;
          const look = () => {
            const pic = W.__townYouPic();
            const moving = W.__townYou().moving;
            // (`since`: the frame drawn as he set off, which shows him standing. Each frame drawn is a new `__townYouPic`.)
            if (n && moving && pic && pic !== since && whole(pic) && Math.abs(size(pic) / standing - 1) > 0.05) return W.__townHold(true), held();
            if (performance.now() > until) return never(new Error(`no frame showed him running at another size (${n} runs)`));
            if (!moving) (W.__townWalk(ends[n++ % ends.length]), (since = pic));
            requestAnimationFrame(look);
          };
          look();
        }),
      ends,
    );
    const r = await read(page, false);
    expect(r.moving, `${where}: read in the middle of a run`).toBe(true);
    asShapes(r, where);
    told(r, where, log);
  } finally {
    await townLetGo(page);
  }
}

const asShapes = (r: Read, where: string) =>
  expect(r.off, `${where}: the share of your pawn's outline (${r.w} x ${r.h}) that isn't as drawn from its shapes`).toBeLessThanOrEqual(r.made >= TOWN_FEEL.youPxMost && r.grown > 1.05 ? OFF_PAST_MOST : OFF);
function told(r: Read, where: string, log: string[]) {
  log.push(`${where}, ${r.w} x ${r.h}: ${r.off.toFixed(3)} off; stretched ${r.nearest.toFixed(3)} nearest, ${r.filtered.toFixed(3)} filtered`);
  // (Until Dec 22 it was copied nearest from a picture of one size: ragged at any size but its own.)
  if (Math.abs(r.old - 1) > 0.02) expect(r.nearest, `${where}: a stretched picture copied nearest is caught`).toBeGreaterThan(OFF);
  // (Filtered it's soft wherever it's drawn bigger.)
  if (r.old < 0.75) expect(r.filtered, `${where}: a picture smoothed up is caught`).toBeGreaterThan(OFF);
  // (Above 2 the town draws at 2 and the browser enlarges all of it: Town.tsx `ratio`.)
  if (r.ratio <= 2) expect(r.canvas, `${where}: the canvas's pixels are the screen's`).toBeCloseTo(1, 4);
}
