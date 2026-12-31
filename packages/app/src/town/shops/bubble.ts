import { bubbleSize } from "./challenge.ts";
import type { Pen } from "../../world/pen.ts";

/**
 * A line in the town's speech bubble on a room's canvas (white, rounded, its tail pointing down at the speaker's head `ax`, `ay`), sized
 * for a figure drawn `px` tall (challenge.ts bubbleSize), kept inside a view `W` wide. The look of a boss's challenge line
 * (ShopRoom.tsx drawBubble, which draws its own the same way), for a scene that says a line of its own: the Battle Tower floor's, the
 * Stranger's entrance (tower-floor-scene.ts). Its lines are wrapped once for its words and size.
 */
const wrapped = new Map<string, { lines: string[]; w: number }>();
/** Each bubble made once as a picture (the engine's layer, world/pen.ts: its soft shadow isn't a thing the GPU's layer draws): by its words, size and tail. */
const made = new Map<string, { cv: HTMLCanvasElement; pad: number }>();
/** The bubbles' pictures let go of, as a room closes (Dec 22: up to 61, about 0.2 MB each, stayed through every battle after). Made again as drawn. */
export const dropBubbles = (): void => made.clear();
/** The bubble's box, tail, shadow and words on a 2D canvas, its box's corner at (bx, by), its tail's tip under `tx`. */
function paint(g: CanvasRenderingContext2D, b: { lines: string[]; w: number }, s: number, font: number, bx: number, by: number, tx: number): void {
  const lh = 14 * s;
  const h = b.lines.length * lh + 8 * s;
  g.font = `500 ${font}px Archivo, system-ui, sans-serif`;
  g.save();
  g.shadowColor = "rgba(0,0,0,.25)";
  g.shadowBlur = 8 * s;
  g.shadowOffsetY = 2 * s;
  g.fillStyle = "#fff";
  g.beginPath();
  g.roundRect(bx, by, b.w, h, 12 * s);
  g.fill();
  g.beginPath();
  g.moveTo(tx - 6 * s, by + h - 1);
  g.lineTo(tx + 6 * s, by + h - 1);
  g.lineTo(tx, by + h + 7 * s);
  g.closePath();
  g.fill();
  g.restore();
  g.fillStyle = "#1d1b19";
  g.textAlign = "center";
  g.textBaseline = "middle";
  for (let i = 0; i < b.lines.length; i++) g.fillText(b.lines[i]!, bx + b.w / 2, by + 5 * s + lh / 2 + i * lh);
}
export function paintBubble(g: Pen, W: number, text: string, ax: number, ay: number, px: number, dpr = Math.min(2, window.devicePixelRatio || 1)): void {
  const z = bubbleSize(px);
  const s = z.s;
  g.font = `500 ${z.font}px Archivo, system-ui, sans-serif`;
  const key = `${z.font}|${text}`;
  let b = wrapped.get(key);
  if (!b) {
    const lines: string[] = [];
    let line = "";
    for (const w of text.split(" ")) {
      const tt = line ? `${line} ${w}` : w;
      if (g.measureText(tt).width > z.wrap && line) {
        lines.push(line);
        line = w;
      } else line = tt;
    }
    if (line) lines.push(line);
    b = { lines, w: Math.max(...lines.map((l) => g.measureText(l).width)) + 16 * s };
    if (wrapped.size > 40) wrapped.clear();
    wrapped.set(key, b);
  }
  const lh = 14 * s;
  const h = b.lines.length * lh + 8 * s;
  const bx = Math.max(6, Math.min(W - b.w - 6, ax - b.w / 2));
  const by = Math.max(6, ay - z.gap - h - 7 * s);
  const tx = Math.max(bx + 14 * s, Math.min(bx + b.w - 14 * s, ax));
  // (A 2D canvas, a room with no engine, such as the Battle Tower tutorial's lobby: drawn straight on it.)
  if ("shadowBlur" in g) return paint(g as CanvasRenderingContext2D, b, s, z.font, bx, by, tx);
  // (The engine's layer: the same drawing made once as a picture on the screen's own pixels, at its own place to an eighth of a pixel:
  // each line of its words then lands on the same pixels as a 2D canvas writes it there.)
  const pad = Math.ceil(12 * s) + 2;
  const X = (bx - pad) * dpr;
  const Y = (by - pad) * dpr;
  let ox = Math.floor(X);
  let oy = Math.floor(Y);
  let qx = Math.round((X - ox) * 8) / 8;
  let qy = Math.round((Y - oy) * 8) / 8;
  if (qx >= 1) ((qx = 0), ox++);
  if (qy >= 1) ((qy = 0), oy++);
  const off = Math.round((tx - bx) * dpr * 8) / 8 / dpr;
  const mk = `${key}|${off}|${dpr}|${qx}|${qy}`;
  let m = made.get(mk);
  if (!m) {
    const cv = document.createElement("canvas");
    cv.width = Math.ceil((b.w + 2 * pad) * dpr) + 1;
    cv.height = Math.ceil((h + 7 * s + 2 * pad) * dpr) + 1;
    const c = cv.getContext("2d")!;
    c.setTransform(dpr, 0, 0, dpr, qx, qy);
    paint(c, b, s, z.font, pad, pad, pad + off);
    m = { cv, pad };
    if (made.size > 60) made.clear();
    made.set(mk, m);
  }
  const was = g.imageSmoothingEnabled;
  g.imageSmoothingEnabled = false;
  g.drawImage(m.cv, ox / dpr, oy / dpr, m.cv.width / dpr, m.cv.height / dpr);
  g.imageSmoothingEnabled = was;
}
