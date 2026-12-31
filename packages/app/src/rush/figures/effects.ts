/**
 * Rush's effects, drawn once like the pieces (figure.ts) and copied: `drawEffect(g, { id, t, px, x, y })`, with `t` from its start. The short
 * ones end by themselves (`EFFECTS[id].ms`); the ones that loop (a shield, flames, goo) play for as long as they're drawn.
 */
import type { Side } from "../../../../chess/src/rush/types.ts";
import { DRAWINGS, hash, type EffectId } from "./effect-art.ts";
import { cellOf, copy } from "./figure.ts";
import { ART } from "./pieces.ts";

export type { EffectId };
const UNDER: ReadonlySet<string> = new Set<EffectId>(["stomp", "goo", "dust"]);

/** How long each lasts, ms (the ones that loop go on), and whether it lies on the ground: drawn before the pieces, under their feet. */
export const EFFECTS = Object.fromEntries(Object.entries(DRAWINGS).map(([id, d]) => [id, { ms: d.frames * d.each, loop: !!d.loop, under: UNDER.has(id) }])) as Record<EffectId, { ms: number; loop: boolean; under: boolean }>;

/** (Only a shield is in its side's color.) */
const cell = (id: EffectId, i: number, side: Side) => cellOf(`fx|${id}|${i}`, id === "shield" ? side : 0);

const crisp = (g: CanvasRenderingContext2D, draw: () => void, alpha = 1) => {
  const [was, smooth] = [g.globalAlpha, g.imageSmoothingEnabled];
  g.globalAlpha = was * alpha;
  g.imageSmoothingEnabled = false;
  draw();
  g.globalAlpha = was;
  g.imageSmoothingEnabled = smooth;
};

/** Draws an effect at `t` ms, on a piece standing at (x, y); false once it's over. `big` makes it larger (a hero's landing, a Mega card's burst). */
export function drawEffect(g: CanvasRenderingContext2D, e: { id: EffectId; t: number; px: number; x: number; y: number; side?: Side; big?: number }): boolean {
  const d = DRAWINGS[e.id];
  const i = Math.floor(e.t / d.each);
  if (e.t < 0 || (i >= d.frames && !d.loop)) return e.t < 0;
  crisp(g, () => copy(g, cell(e.id, i % d.frames, e.side ?? 0), e.x, e.y, (e.px / ART) * (e.big ?? 1)));
  return true;
}

/** Lightning from one piece to another of its kind (the Fork's): a new shape every few frames, for `BOLT_MS`. */
export const BOLT_MS = 260;
export function drawBolt(g: CanvasRenderingContext2D, b: { x0: number; y0: number; x1: number; y1: number; t: number; px: number }): boolean {
  if (b.t < 0 || b.t >= BOLT_MS) return b.t < 0;
  const s = b.px / ART;
  const step = Math.floor(b.t / 45);
  const n = Math.max(3, Math.round(Math.hypot(b.x1 - b.x0, b.y1 - b.y0) / (9 * s)));
  const pts = Array.from({ length: n + 1 }, (_, i) => {
    const off = i === 0 || i === n ? 0 : (hash(i, step) - 0.5) * 12 * s;
    return [Math.round(b.x0 + ((b.x1 - b.x0) * i) / n + off), Math.round(b.y0 - 14 * s + ((b.y1 - b.y0) * i) / n + off * (i % 2 ? 1 : -1))] as const;
  });
  g.save();
  g.lineJoin = "miter";
  for (const [wide, color] of [[5, "#1a1214"], [3, "#4fd8ff"], [1.2, "#ffffff"]] as const) {
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.lineWidth = wide * s;
    g.strokeStyle = color;
    g.stroke();
  }
  g.restore();
  return true;
}

export const POINTS_MS = 900;
/** "+3" popping at the edge a piece crossed, in its side's metal: (x, y) is where it starts, and `down` sends it down the screen. `big`: a queen's nine is larger than a pawn's one. */
export function drawPoints(g: CanvasRenderingContext2D, p: { points: number; side: Side; t: number; px: number; x: number; y: number; down?: boolean; big?: number }): boolean {
  if (p.t < 0 || p.t >= POINTS_MS) return p.t < 0;
  const text = `${p.points < 0 ? "-" : "+"}${Math.abs(p.points)}`;
  const c = cellOf(`points|${text}`, p.side);
  const u = p.t / POINTS_MS;
  const pop = u < 0.12 ? 0.6 + (u / 0.12) * 0.9 : u < 0.22 ? 1.5 - ((u - 0.12) / 0.1) * 0.5 : 1;
  const rise = (1 - (1 - u) ** 3) * 0.7 * p.px * (p.down ? 1 : -1);
  crisp(g, () => copy(g, c, p.x, p.y + rise, (p.px / ART) * 2 * pop * (p.big ?? 1)), Math.min(1, (1 - u) * 3));
  return true;
}

/** One square of a card's wall, `worn` 0 (new) to 1 (about to fall), its foot in the middle at (x, y). */
export function drawWall(g: CanvasRenderingContext2D, w: { side: Side; px: number; x: number; y: number; worn?: number }): void {
  const worn = Math.max(0, Math.min(2, Math.floor((w.worn ?? 0) * 3)));
  crisp(g, () => copy(g, cellOf(`wall|${worn}`, w.side), w.x, w.y, w.px / ART));
}

/** Makes every effect's pictures ahead, one a step. */
export const effectSteps = (): (() => void)[] =>
  (Object.keys(DRAWINGS) as EffectId[]).flatMap((id) => Array.from({ length: DRAWINGS[id].frames }, (_, i) => () => { cell(id, i, 0); if (id === "shield") cell(id, i, 1); }));
