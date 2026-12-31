/**
 * Drawing a Rush piece: `drawFigure(g, { kind, side, state, t, px, x, y, up })`, one call a piece a frame. Each picture is made once, at the
 * drawing's own size, onto a shared sheet; after that a piece is two copies (its body and its key). `figureSteps` makes them ahead, in small
 * steps for behind the loading screen. Nothing here keeps time or knows the rules.
 */
import type { Side, UnitKind } from "../../../../chess/src/rush/types.ts";
import { renderFrame } from "../../characters/sprite.ts";
import { LOOKS, paletteOf } from "./palette.ts";
import { ART, build, buildKey, DRAWN, type Drawn } from "./pieces.ts";
import { poseOf, TIMES, type PoseName } from "./pose.ts";

export type FigureState = PoseName;
export type FigureLook = keyof typeof LOOKS;

export interface FigureDraw {
  kind: Drawn;
  side: Side;
  /** walk, push, hurt, stopped, going (it falls over and fades: `GOING_MS`) or act (its own move: a hop, a stomp, a swing: `ACT_MS`). */
  state: FigureState;
  /** ms since it went into this state. */
  t: number;
  /** A square of the board, in the canvas's own pixels. */
  px: number;
  /** Where it stands (between its feet), in the canvas's own pixels. */
  x: number;
  y: number;
  /** Going up the screen: we see its back, and its key. */
  up: boolean;
  /** Sideways: it turns a little that way. */
  dx?: -1 | 0 | 1;
  /** ms of wind left: how fast its key turns (none: still). */
  wind?: number;
  /** What it wears: an upgrade's steel or gold, or frozen, burning or (for a moment, when it's hit) flash. */
  look?: FigureLook;
  /** 0 to 1. */
  alpha?: number;
}

/** A picture's frame, in the drawing's pixels, and where the feet are in it: room for the king falling over (test/rush-figures.test.ts). */
export const W = 86;
export const H = 80;
export const FOOT = [43, 57] as const;
/** The picture for a sideways step is turned this far from straight. */
const ASIDE = 32;
const ASIDES: ReadonlySet<PoseName> = new Set<PoseName>(["walk", "act"]);
const KEY_FRAMES = 8;
/** How long going takes: it falls, lies and fades. */
export const GOING_MS = 700;
export const ACT_MS = TIMES.act.frames * TIMES.act.ms;

export interface Cell { page: HTMLCanvasElement; x: number; y: number; w: number; h: number; /** Its top left from the feet. */ left: number; top: number }
interface Shape { rows: string[]; key: readonly [number, number] | null }

const shapes = new Map<string, Shape>();
/** A pose's picture as palette keys: the same for both sides and every look. */
function shapeOf(kind: Drawn, name: PoseName, i: number, view: number): Shape {
  const id = `${kind}|${name}|${i}|${view}`;
  let s = shapes.get(id);
  if (!s) shapes.set(id, (s = build(kind, poseOf(name, i)).draw(W, H, FOOT[0], FOOT[1], view)));
  return s;
}
function keyShape(small: boolean, i: number, view: number): Shape {
  const id = `key|${small}|${i}|${view}`;
  let s = shapes.get(id);
  if (!s) shapes.set(id, (s = buildKey((i / KEY_FRAMES) * 180, small).draw(W, H, FOOT[0], FOOT[1], view)));
  return s;
}

/** Sheets of pictures, filled left to right in rows. */
const PAGE = 512;
let page: { g: CanvasRenderingContext2D; x: number; y: number; row: number } | null = null;
const cells = new Map<string, Cell>();
export function cellOf(id: string, rows: () => readonly string[], palette: Record<string, string>, foot: readonly [number, number] = FOOT, outline = true, halo?: string): Cell {
  return cells.get(id) ?? keep(id, foot, () => {
    // Only the part of it that's drawn, with room for its outline and rim: most of a frame is empty.
    const all = rows();
    if (!all.some((r) => /[^.]/.test(r))) return { w: 1, h: 1, data: new Uint8ClampedArray(4) };
    const drawn = all.flatMap((r, y) => (/[^.]/.test(r) ? [y] : []));
    const left = Math.min(...drawn.map((y) => all[y]!.search(/[^.]/)));
    const right = Math.max(...drawn.map((y) => all[y]!.replace(/\.+$/, "").length));
    const grid = all.slice(drawn[0], drawn[drawn.length - 1]! + 1).map((r) => r.slice(left, right));
    const [w, h] = [right - left + 4, grid.length + 4];
    const pic = renderFrame({ id: "rush", name: "", w, h, foot, palette, halo, parts: { it: { grid, outline } }, anims: {} }, { ms: 0, layers: [{ part: "it", x: 2, y: 2 }] });
    return { ...pic, foot: [foot[0] - left + 2, foot[1] - drawn[0]! + 2] };
  });
}
/** Puts a picture on a sheet, trimmed to what it draws, once per `id`. */
export function keep(id: string, foot: readonly [number, number], make: () => { w: number; h: number; data: Uint8ClampedArray; foot?: readonly [number, number] }): Cell {
  const had = cells.get(id);
  if (had) return had;
  const pic = make();
  const { w, h } = pic;
  const at = pic.foot ?? foot;
  let [x0, y0, x1, y1] = [w, h, 0, 0];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (pic.data[(y * w + x) * 4 + 3]) {
        x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1);
      }
  const [cw, chigh] = [Math.max(1, x1 - x0), Math.max(1, y1 - y0)];
  if (page && page.x + cw > PAGE) page = { ...page, x: 0, y: page.y + page.row + 1, row: 0 };
  if (!page || page.y + chigh > PAGE) {
    const c = document.createElement("canvas");
    c.width = c.height = PAGE;
    page = { g: c.getContext("2d")!, x: 0, y: 0, row: 0 };
  }
  page.g.putImageData(new ImageData(new Uint8ClampedArray(pic.data), w, h), page.x - x0, page.y - y0, x0, y0, cw, chigh);
  const cell: Cell = { page: page.g.canvas, x: page.x, y: page.y, w: cw, h: chigh, left: x0 - at[0], top: y0 - at[1] };
  page.x += cw + 1;
  page.row = Math.max(page.row, chigh);
  cells.set(id, cell);
  return cell;
}
/** Copies a picture with its feet at (x, y), each of its pixels `s` of the canvas's, its edges on whole ones. */
export function copy(g: CanvasRenderingContext2D, c: Cell, x: number, y: number, s: number): void {
  const [l, t] = [Math.round(x + c.left * s), Math.round(y + c.top * s)];
  g.drawImage(c.page, c.x, c.y, c.w, c.h, l, t, Math.round(c.w * s), Math.round(c.h * s));
}

/** One pixel of the board's own color round every piece, so the one in front stands clear of the one behind it. */
const CLEAR = "#e8d3aedd";
/** An upgraded piece has a thin rim there instead, so it shows on either side's colors at any size. */
const RIM: Partial<Record<FigureLook, string>> = { steel: "#dfe9f7", gold: "#ffd23e" };

const viewOf = (up: boolean, dx: number) => (up ? 180 + dx * ASIDE : (360 - dx * ASIDE) % 360);
export const colors = (side: Side, look?: FigureLook) => (look ? { ...paletteOf(side), ...LOOKS[look](side) } : paletteOf(side));
const body = (kind: Drawn, side: Side, name: PoseName, i: number, view: number, look?: FigureLook) =>
  cellOf(`${kind}|${name}|${i}|${view}|${side}|${look ?? ""}`, () => shapeOf(kind, name, i, view).rows, colors(side, look), FOOT, true, (look && RIM[look]) ?? CLEAR);
const keyCell = (small: boolean, side: Side, i: number, view: number, look?: FigureLook) =>
  cellOf(`key|${small}|${i}|${view}|${side}|${look ?? ""}`, () => keyShape(small, i, view).rows, colors(side, look));

/** The frame of a state at `t`. */
export function frameAt(name: PoseName, t: number): number {
  const { frames, ms, loop } = TIMES[name];
  const i = Math.floor(Math.max(0, t) / ms);
  return loop ? i % frames : Math.min(frames - 1, i);
}
/** The key's frame with `wind` ms left: it turns fast when freshly wound, slower as it runs down, and stands still at none. */
export function keyAt(wind: number): number {
  const s = Math.max(0, wind) / 1000;
  return Math.floor((0.35 * s + 0.045 * s * s) * 2 * KEY_FRAMES) % KEY_FRAMES;
}

export const isDrawn = (kind: UnitKind): kind is Drawn => (DRAWN as string[]).includes(kind);

export function drawFigure(g: CanvasRenderingContext2D, f: FigureDraw): void {
  const s = f.px / ART;
  const i = frameAt(f.state, f.t);
  const view = viewOf(f.up, ASIDES.has(f.state) ? (f.dx ?? 0) : 0);
  const gone = f.state === "going" ? Math.max(0, Math.min(1, (GOING_MS - f.t) / 350)) : 1;
  const alpha = (f.alpha ?? 1) * gone;
  if (alpha <= 0) return;
  const was = g.globalAlpha;
  const smooth = g.imageSmoothingEnabled;
  g.imageSmoothingEnabled = false;
  // (No shadow under it: Eric has had them taken out from under every figure. Its outline lifts it off the squares.)
  g.globalAlpha = was * alpha;
  const at = shapeOf(f.kind, f.state, i, view).key;
  const key = at && f.state !== "going" ? keyCell(f.kind === "tiny", f.side, keyAt(f.wind ?? 0), view, f.look) : null;
  const drawKey = () => key && copy(g, key, Math.round(f.x + (at![0] - FOOT[0]) * s), Math.round(f.y + (at![1] - FOOT[1]) * s), s);
  if (!f.up) drawKey();
  copy(g, body(f.kind, f.side, f.state, i, view, f.look), f.x, f.y, s);
  if (f.up) drawKey();
  g.globalAlpha = was;
  g.imageSmoothingEnabled = smooth;
}
/** Makes the pictures of these pieces ahead, one a step: run them behind the loading screen, a few at a time. */
export function figureSteps(kinds: readonly Drawn[] = DRAWN, looks: readonly (FigureLook | undefined)[] = [undefined]): (() => void)[] {
  const steps: (() => void)[] = [];
  // Each side as it sets out first, then turned round.
  for (const ahead of [true, false])
    for (const side of [0, 1] as const) {
      const up = (side === 0) === ahead;
      for (const look of looks) {
        for (const small of [false, true]) for (let i = 0; i < KEY_FRAMES; i++) steps.push(() => void keyCell(small, side, i, viewOf(up, 0), look));
        for (const kind of kinds)
          for (const name of Object.keys(TIMES) as PoseName[])
            for (const dx of (kind === "bishop" || kind === "jester") && ASIDES.has(name) ? [0, -1, 1] : [0])
              for (let i = 0; i < TIMES[name].frames; i++) steps.push(() => void body(kind, side, name, i, viewOf(up, dx), look));
      }
    }
  return steps;
}
