/**
 * Drawing a Rush piece: `drawFigure(g, { kind, side, state, t, px, x, y, up })`, one call a piece a frame. Each picture is made once, at the
 * drawing's own size, onto a shared sheet; after that a piece is two copies (its body and its key). `figureSteps` makes them ahead, in small
 * steps for behind the loading screen. Nothing here keeps time or knows the rules.
 */
import type { Side, UnitKind } from "../../../../chess/src/rush/types.ts";
import { renderFrame, type Character } from "../../characters/sprite.ts";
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

/** A picture's frame, in the drawing's pixels, and where the feet are in it. */
const W = 80;
const H = 84;
const FOOT = [40, 66] as const;
/** The picture for a sideways step is turned this far from straight. */
const ASIDE = 32;
const KEY_FRAMES = 8;
/** How long going takes: it falls, lies and fades. */
export const GOING_MS = 700;
export const ACT_MS = TIMES.act.frames * TIMES.act.ms;

interface Cell { page: HTMLCanvasElement; x: number; y: number; w: number; h: number; /** Its top left from the feet. */ left: number; top: number }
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
  const had = cells.get(id);
  if (had) return had;
  const grid = rows();
  const [w, h] = [Math.max(...grid.map((r) => r.length)), grid.length];
  const ch: Character = { id: "rush", name: "", w, h, foot, palette, halo, parts: { it: { grid, outline } }, anims: {} };
  const pic = renderFrame(ch, { ms: 0, layers: [{ part: "it", x: 0, y: 0 }] });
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
  const cell: Cell = { page: page.g.canvas, x: page.x, y: page.y, w: cw, h: chigh, left: x0 - foot[0], top: y0 - foot[1] };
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

/** An upgraded piece has a thin rim round it, so it shows on either side's colors at any size. */
const RIM: Partial<Record<FigureLook, string>> = { steel: "#dfe9f7", gold: "#ffd23e" };

const viewOf = (up: boolean, dx: number) => (up ? 180 + dx * ASIDE : (360 - dx * ASIDE) % 360);
const colors = (side: Side, look?: FigureLook) => (look ? { ...paletteOf(side), ...LOOKS[look](side) } : paletteOf(side));
const body = (kind: Drawn, side: Side, name: PoseName, i: number, view: number, look?: FigureLook) =>
  cellOf(`${kind}|${name}|${i}|${view}|${side}|${look ?? ""}`, () => shapeOf(kind, name, i, view).rows, colors(side, look), FOOT, true, look && RIM[look]);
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
  const view = viewOf(f.up, f.dx ?? 0);
  const gone = f.state === "going" ? Math.max(0, Math.min(1, (GOING_MS - f.t) / 350)) : 1;
  const alpha = (f.alpha ?? 1) * gone;
  if (alpha <= 0) return;
  const was = g.globalAlpha;
  const smooth = g.imageSmoothingEnabled;
  g.imageSmoothingEnabled = false;
  // The ground under it.
  if (f.state !== "going") {
    const wide = WIDE[f.kind] * s;
    g.globalAlpha = was * alpha * 0.28;
    g.fillStyle = "#000";
    g.beginPath();
    g.ellipse(f.x, f.y, wide, wide * 0.5, 0, 0, Math.PI * 2);
    g.fill();
  }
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
/** Half of each one's shadow, in the drawing's pixels. */
const WIDE: Record<Drawn, number> = { pawn: 11, tiny: 7, passer: 9, knight: 12, bishop: 12, rook: 17, queen: 14, king: 15, jester: 11, clock: 18, hand: 10, fork: 10, broker: 13 };

/** Makes the pictures of these pieces ahead, one a step: run them behind the loading screen, a few at a time. */
export function figureSteps(kinds: readonly Drawn[] = DRAWN, looks: readonly (FigureLook | undefined)[] = [undefined]): (() => void)[] {
  const steps: (() => void)[] = [];
  for (const side of [0, 1] as const)
    for (const up of [side === 0, side !== 0])
      for (const look of looks) {
        for (const small of [false, true]) for (let i = 0; i < KEY_FRAMES; i++) steps.push(() => void keyCell(small, side, i, viewOf(up, 0), look));
        for (const kind of kinds)
          for (const dx of kind === "bishop" || kind === "jester" ? [0, -1, 1] : [0])
            for (const name of Object.keys(TIMES) as PoseName[])
              for (let i = 0; i < TIMES[name].frames; i++) steps.push(() => void body(kind, side, name, i, viewOf(up, dx), look));
      }
  return steps;
}
