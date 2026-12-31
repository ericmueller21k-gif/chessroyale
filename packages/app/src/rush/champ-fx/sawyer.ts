/** Sawyer's looks in Rush: saw blades running along a cut across the board, and his hand saw on a piece. */
import { canvas, toGrid } from "../../characters/paint.ts";
import { ART, dice, easeOut, part, put, RIM, rowsCell, SIDE } from "./stamps.ts";
import type { At, Fx, Look } from "./types.ts";

const PALETTE = {
  k: "#1c1210", d: "#120b08", D: "#38241a", W: "#c9965a", w: "#f6deb0", // the cut and its fresh lip (characters/effects/sawyer.ts)
  a: "#50535b", b: "#7a7e87", c: "#a5a9b1", e: "#cfd2d8", f: "#ffffff", // steel
  h: "#7a4420", H: "#b06a34", i: "#d99a58", // the handle
  g: "#ecd09a", G: "#b88a52", // sawdust
};
const colors = (side: 0 | 1) => ({ ...PALETTE, ...SIDE[side] });

/** Half a square of the cut, open `deep` pixels. */
const cut = (deep: number) => rowsCell(`cut|${deep}`, () => {
  const cv = canvas(20, 13);
  for (let x = 0; x < 20; x++) {
    const rag = [0, 1, 0, 0, 1, 1, 0, 0, 0, 1, 0, 1, 1, 0, 0, 1, 0, 0, 1, 0][x]!;
    for (let y = 6 - deep - 1 - rag; y <= 6 + deep + 1; y++) cv[y]![x] = y < 6 - deep ? "W" : y > 6 + deep ? "w" : y === 6 - deep ? "D" : "d";
  }
  return toGrid(cv) as string[];
}, PALETTE, [0, 6], false);

/** The top of a big round blade, standing in the cut. `turn`: 0 to 2, its teeth moved on. */
const blade = (side: 0 | 1, turn: number) => rowsCell(`blade|${side}|${turn}`, () => {
  const cv = canvas(37, 19);
  for (let y = 0; y < 19; y++) for (let x = 0; x < 37; x++) {
    const [dx, dy] = [x - 18, y - 18];
    const r = Math.hypot(dx, dy);
    const a = (Math.atan2(dy, dx) / (Math.PI * 2)) * 16 + turn / 3;
    const tooth = a - Math.floor(a);
    if (r > 14 + tooth * 4) continue;
    cv[y]![x] = r > 13.4 ? (tooth > 0.6 ? "f" : "e") : r < 5.5 ? (r < 2 ? "k" : "S") : r < 6.5 ? "s" : r > 10 && Math.abs(tooth - 0.5) < 0.12 && Math.floor(a) % 2 ? "a" : dx * -0.7 - dy > 9 ? "e" : dx + dy * 0.3 > 4 ? "b" : "c";
  }
  return toGrid(cv) as string[];
}, colors(side), [18, 18], true, RIM[side]);
const handSaw = (side: 0 | 1) => rowsCell(`handsaw|${side}`, () => {
  const cv = canvas(46, 17);
  for (let x = 0; x < 34; x++) {
    const top = 6 - Math.round(x * 0.14);
    for (let y = top; y < 12; y++) cv[y]![x] = y === top ? "f" : y < top + 3 ? "e" : y > 9 ? "b" : "c";
    if (x % 3 < 2) cv[12]![x] = "e";
    if (x % 3 === 0) cv[13]![x] = "f";
  }
  for (let y = 0; y < 17; y++) for (let x = 32; x < 46; x++) {
    const d = Math.hypot((x - 38.5) / 7, (y - 8) / 8);
    if (d <= 1 && d > 0.45) cv[y]![x] = d > 0.86 ? "S" : x + y < 44 ? "i" : "H";
  }
  return toGrid(cv) as string[];
}, colors(side), [20, 12], true, RIM[side]);
const dust = (n: number) => rowsCell(`sawdust|${n}`, () => [["gg", "gG"], [".wg", "wgG", "gG."], ["wwg", "GgG"]][n]!, PALETTE, [1, 1]);

function burst(fx: Fx, p: At, t: number, many: number): void {
  if (t <= 0 || t >= 1) return;
  for (let i = 0; i < many; i++) {
    const a = -Math.PI * (0.08 + 0.84 * dice(i, fx.seed));
    const far = 0.3 + 0.45 * dice(i + 9, fx.seed);
    put(fx, dust(i % 3), p.x + Math.cos(a) * far * easeOut(t) * fx.sq, p.y + (Math.sin(a) * far * easeOut(t) + t * t * 0.55) * fx.sq, { alpha: 2 - 2 * t });
  }
}

const saw: Look = {
  // His hand saw, three strokes over the piece.
  touch: {
    ms: 460,
    draw(fx, _, to) {
      const { ms, sq, side } = fx;
      for (const p of to) {
        const stroke = Math.sin((ms / 110) * Math.PI) * 0.26;
        put(fx, handSaw(side), p.x + (stroke + 0.1) * sq, p.y + (0.02 + ms / 2600) * sq, { turn: -0.28, alpha: Math.min(part(ms, 0, 50) + 0.3, 2 - 2 * part(ms, 330, 460)) });
        for (const at of [60, 170, 280]) burst(fx, p, part(ms, at, at + 200), 6);
      }
    },
  },
  // The cut opens from one side to the other behind the first blade, then blades keep running along it.
  field: {
    under: true,
    draw(fx, at, half, left) {
      const { ms, sq, side } = fx;
      const [x0, wide] = [at.x - half.w, half.w * 2];
      const run = part(ms, 0, 420) * wide;
      const deep = left < 0.03 ? 1 : left < 0.06 ? 2 : 3;
      for (let x = 0; x < run - 1; x += sq / 2) put(fx, cut(deep), x0 + x, at.y);
      if (left < 0.05) return;
      const gap = 2 * sq;
      const go = (ms / 1000) * 5 * sq;
      for (let n = 0; n * gap < wide; n++) {
        const x = (go + n * gap) % wide;
        if (x > run || ms < 420 && x < run - gap) continue;
        const out = Math.min(1, x / (0.5 * sq), (wide - x) / (0.5 * sq));
        put(fx, blade(side, Math.floor(ms / 35) % 3), x0 + x, at.y + 1, { sy: out });
        for (let i = 0; i < 3; i++) put(fx, dust(i), x0 + x - (0.45 + 0.16 * i) * sq, at.y - (0.12 + 0.16 * Math.abs(Math.sin(ms / 60 + i * 2 + n))) * sq);
      }
    },
  },
  // Sawdust off a piece that's in it.
  end: { ms: 300, draw: (fx, at, why) => why === "hit" && burst(fx, at, fx.ms / 300, 9) },
};

/** His own drawing's animations for each. */
export const CAST = { passive: "sawDown", ult: "boardSaw" };
export const LOOKS: Record<string, Look> = { saw };
