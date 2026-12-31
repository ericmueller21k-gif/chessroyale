/**
 * Drawing a Rush piece: `drawFigure(g, { kind, side, state, t, px, x, y, up })`, one call a piece a frame. Its shapes come painted
 * (shapes.txt, from shape-art.ts); each is colored once, at the drawing's own size, onto a shared sheet; after that a piece is two copies
 * (its body and its key). `figureSteps` makes them ahead, in small
 * steps for behind the loading screen. Nothing here keeps time or knows the rules.
 */
import type { Side, UnitKind } from "../../../../chess/src/rush/types.ts";
import { LOOKS, paletteOf } from "./palette.ts";
import { ART, DRAWN, type Drawn } from "./pieces.ts";
import { lastsOf, posesOf, TIMES, type PoseName } from "./pose.ts";
import { ASIDES, asidesOf, bodyId, keyId, KEY_FRAMES, paintShape, readShapes, RIM_KEY, viewOf, type Shape } from "./shape-art.ts";
import SHAPES from "./shapes.txt?raw";

export type FigureState = PoseName;
export type FigureLook = keyof typeof LOOKS;

export interface FigureDraw {
  kind: Drawn;
  side: Side;
  /** walk, push, hurt, stopped, going (it falls over and fades: `GOING_MS`), act (its own move: a hop, a stomp, a swing: `ACT_MS`),
   * tired (nearly out of wind), woken (a hand winds it again: `WOKEN_MS`), cry (its war pose as it's sent: `CRY_MS`), rest (a king between two
   * walks) or crank (a hand winding a friend, drawn where `crankAt` says, for `WOKEN_MS`). Stopped is gray by itself, and so is the start of woken.
   */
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
  /** Squashed (under 1) or stretched, as wide as that makes it; its feet stay. */
  tall?: number;
}

/** How long going takes: it falls, lies and fades. */
export const GOING_MS = 700;
export const ACT_MS = lastsOf("act");
/** One round of a walk's frames. */
export const WALK_MS = lastsOf("walk");
/** A hand winds a friend: the friend is woken and the hand cranks, both this long. */
export const WOKEN_MS = lastsOf("woken");
export const CRY_MS = lastsOf("cry");
/** Woken, it's gray this long. */
const GRAY_MS = 200;

export interface Cell { page: HTMLCanvasElement; x: number; y: number; w: number; h: number; /** Its top left from the feet. */ left: number; top: number }

let painted: Map<string, () => Shape> | null = null;
const shapes = new Map<string, Shape>();
function shapeOf(id: string): Shape {
  let s = shapes.get(id);
  if (!s) shapes.set(id, (s = (painted ??= readShapes(SHAPES)).get(id)?.() ?? paintShape(id)));
  return s;
}

/** Sheets of pictures, filled left to right in rows. */
const PAGE = 512;
let page: { g: CanvasRenderingContext2D; x: number; y: number; row: number } | null = null;
const cells = new Map<string, Cell>();
/** A shape's picture in a side's colors and a look, made once. */
export function cellOf(shape: string, side: Side, look?: FigureLook): Cell {
  const id = `${shape}|${side}|${look ?? ""}`;
  return cells.get(id) ?? keep(id, shapeOf(shape), () => inkOf(side, look));
}
/** Each key's color as a pixel, by the key's own char code. */
const inks = new Map<string, Uint32Array>();
function inkOf(side: Side, look?: FigureLook): Uint32Array {
  const id = `${side}|${look ?? ""}`;
  let ink = inks.get(id);
  if (!ink) {
    inks.set(id, (ink = new Uint32Array(128)));
    const bytes = new DataView(ink.buffer);
    const all = { ...paletteOf(side), ...(look && LOOKS[look](side)), [RIM_KEY]: (look && RIM[look]) ?? CLEAR };
    for (const [k, c] of Object.entries(all)) bytes.setUint32(k.charCodeAt(0) * 4, parseInt(c.slice(1).padEnd(8, "f"), 16));
  }
  return ink;
}
/** A shape's rows in these inks, pixel by pixel. */
function colored(w: number, h: number, rows: string, ink: Uint32Array): ImageData {
  const pic = new ImageData(w, h);
  const to = new Uint32Array(pic.data.buffer);
  for (let i = 0, at = 0, line = 0; i < rows.length; i++) {
    const c = rows.charCodeAt(i);
    if (c === 10) at = line += w;
    else to[at++] = ink[c]!;
  }
  return pic;
}
/** Puts a shape's picture on a sheet, once per `id`. */
export function keep(id: string, { w, h, left, top, rows }: Shape, ink: () => Uint32Array): Cell {
  const had = cells.get(id);
  if (had) return had;
  if (page && page.x + w > PAGE) page = { ...page, x: 0, y: page.y + page.row + 1, row: 0 };
  if (!page || page.y + h > PAGE) {
    const c = document.createElement("canvas");
    c.width = c.height = PAGE;
    page = { g: c.getContext("2d")!, x: 0, y: 0, row: 0 };
  }
  page.g.putImageData(colored(w, h, rows, ink()), page.x, page.y);
  const cell: Cell = { page: page.g.canvas, x: page.x, y: page.y, w, h, left, top };
  page.x += w + 1;
  page.row = Math.max(page.row, h);
  cells.set(id, cell);
  return cell;
}
/** Lets go of the pictures whose `id` starts so; a sheet goes with its last one. */
export function forget(start: string): void {
  for (const id of cells.keys()) if (id.startsWith(start)) cells.delete(id);
}
/** Copies a picture with its feet at (x, y), each of its pixels `s` of the canvas's (`up`: that much upward), its edges on whole ones. */
export function copy(g: CanvasRenderingContext2D, c: Cell, x: number, y: number, s: number, up = s): void {
  const [l, t] = [Math.round(x + c.left * s), Math.round(y + c.top * up)];
  g.drawImage(c.page, c.x, c.y, c.w, c.h, l, t, Math.round(c.w * s), Math.round(c.h * up));
}

/** One pixel of the board's own color round every piece, so the one in front stands clear of the one behind it. */
const CLEAR = "#e8d3aedd";
/** An upgraded piece has a thin rim there instead, so it shows on either side's colors at any size. */
const RIM: Partial<Record<FigureLook, string>> = { steel: "#dfe9f7", gold: "#ffd23e" };

/** The frame of a state at `t`. */
export function frameAt(name: PoseName, t: number): number {
  const { frames, ms, loop, order } = TIMES[name];
  const n = order?.length ?? frames;
  const i = Math.floor(Math.max(0, t) / ms);
  const at = loop ? i % n : Math.min(n - 1, i);
  return order?.[at] ?? at;
}
/** The key's frame with `wind` ms left: it turns fast when freshly wound, slower as it runs down, and stands still at none. */
export function keyAt(wind: number): number {
  const s = Math.max(0, wind) / 1000;
  return Math.floor((0.15 * s + 0.055 * s * s) * 2 * KEY_FRAMES) % KEY_FRAMES;
}

/** While it's wound, the key turns with the hand's twists: round fast, and a beat of rest between. */
const crankKey = (t: number): number => Math.floor(t / 25) % KEY_FRAMES;
/** What it wears in a state: out of wind it's gray, whatever its upgrades, until a hand has half wound it. */
export function lookOf<L extends FigureLook>(state: string, t: number, look?: L): L | "spent" | undefined {
  if (look === "frozen" || look === "flash" || look === "burning") return look;
  return state === "stopped" || (state === "woken" && t < GRAY_MS) ? "spent" : look;
}

/** How long the hand takes to reach the key, and to let go of it again. */
const REACH_MS = 90;
/**
 * Where a hand that winds a friend is drawn, `t` ms into it (`crank`, to `WOKEN_MS`): it reaches from where it stands to the friend's key, and
 * back. `friend`: as the friend is drawn. All in the canvas's own pixels.
 */
export function crankAt(hand: { x: number; y: number }, friend: { kind: UnitKind; x: number; y: number; up: boolean; px: number }, t: number): { x: number; y: number } {
  const far = Math.max(0, Math.min(1, t / REACH_MS, (WOKEN_MS - t) / REACH_MS));
  const { kind, up, px } = friend;
  const key = (isDrawn(kind) && shapeOf(bodyId(kind, "woken", frameAt("woken", t), viewOf(up, 0))).key) || [0, -0.6 * ART];
  const to = [friend.x + (key[0] * px) / ART, friend.y + (key[1] * px) / ART] as const;
  return { x: hand.x + (to[0] - hand.x) * far, y: hand.y + (to[1] - hand.y) * far };
}

export const isDrawn = (kind: UnitKind): kind is Drawn => (DRAWN as string[]).includes(kind);

export function drawFigure(g: CanvasRenderingContext2D, f: FigureDraw): void {
  const tall = f.tall ?? 1;
  const [s, up] = [(f.px / ART) * (1 + (1 - tall) * 0.6), (f.px / ART) * tall];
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
  const body = bodyId(f.kind, f.state, i, view);
  const look = lookOf(f.state, f.t, f.look);
  const at = shapeOf(body).key;
  const key = at && f.state !== "going" ? cellOf(keyId(f.kind === "tiny", f.state === "woken" ? crankKey(f.t) : f.state === "stopped" ? 0 : keyAt(f.wind ?? 0), view), f.side, look) : null;
  const drawKey = () => key && copy(g, key, Math.round(f.x + at![0] * s), Math.round(f.y + at![1] * up), s, up);
  if (!f.up) drawKey();
  const pic = cellOf(body, f.side, look);
  // (A cranking hand leans out to a side: on the board's outer files it's held inside the canvas.)
  const x = f.state === "crank" ? Math.max(-pic.left * s, Math.min(g.canvas.width - (pic.left + pic.w) * s, f.x)) : f.x;
  copy(g, pic, x, f.y, s, up);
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
        for (const small of [false, true]) for (let i = 0; i < KEY_FRAMES; i++) steps.push(() => void cellOf(keyId(small, i, viewOf(up, 0)), side, look));
        for (const kind of kinds)
          for (const name of posesOf(kind))
            for (const dx of asidesOf(kind, name))
              for (let i = 0; i < TIMES[name].frames; i++) {
                // (Nobody cries out turned round, and what has stopped is gray.)
                if (name === "cry" && !ahead) continue;
                const worn = name === "stopped" && !look ? "spent" : look;
                steps.push(() => void cellOf(bodyId(kind, name, i, viewOf(up, dx)), side, worn));
                if (name === "woken" && !look) steps.push(() => void cellOf(bodyId(kind, name, i, viewOf(up, dx)), side, "spent"));
              }
      }
    }
  return steps;
}
