/** Folio's looks in Rush: a screen of folded paper standing across the board, and his ink on a piece. */
import { INK_MARK } from "../../characters/effects/folio.ts";
import { canvas, toGrid } from "../../characters/paint.ts";
import { ART, dice, easeOut, frameCell, part, put, RIM, rowsCell, SIDE } from "./stamps.ts";
import type { At, Fx, Look } from "./types.ts";

/** His paper, ink and seal (characters/effects/folio.ts). */
const PALETTE = { k: "#2b2330", A: "#fff7e6", B: "#f3e7cc", C: "#d3bd95", D: "#a58e69", v: "#d8432a", w: "#a3301e", I: "#232a47", J: "#36416b", L: "#575c78", U: "#7486c0" };
const colors = (side: 0 | 1) => ({ ...PALETTE, ...SIDE[side] });
const H = 34;
const FOOT = { "1": 0.42, "-1": 0.06 } as const;

/** One file of the screen: two panels, one toward us and one away, zigzag at the top and the foot. */
const panel = (side: 0 | 1, left: boolean, right: boolean, seal: boolean) => rowsCell(`fold|${side}|${+left}${+right}${+seal}`, () => {
  const cv = canvas(ART, H);
  for (let x = 0; x < ART; x++) {
    const lit = x < 20;
    const off = Math.round((lit ? 19 - x : x - 20) * 0.32);
    const [top, foot] = [1 + 6 - off, H - 1 - off];
    for (let y = top; y <= foot; y++) {
      const d = y - top;
      cv[y]![x] = d === 0 || y === foot ? "k" : x === 0 || x === 20 ? "D" : d < 5 ? (lit ? (d === 1 ? "t" : "S") : d === 1 ? "S" : "s") : foot - y < 3 ? (lit ? "S" : "s") : x === 1 ? "C" : lit ? (d === 5 ? "B" : "A") : d === 5 ? "D" : "C";
    }
  }
  // Lines of his writing on the lit panel, or his seal.
  const art = seal ? [".vvvvvv.", "vvvAAvvv", "vvAvvAvv", "vvvAAvvv", "vvAvvAvv", "vvvvvvvw", ".vvvvww."] : ["IIII.III.I", "", "II.IIIII.", "", "IIIII.II", "", "III.II"];
  art.forEach((row, y) => [...row].forEach((c, x) => c !== "." && (cv[13 + y - Math.round(x * -0.32) - 2]![6 + x] = c)));
  for (let y = 0; y < H; y++) {
    if (left && cv[y]![0] !== ".") cv[y]![0] = "k";
    if (right && cv[y]![ART - 1] !== ".") cv[y]![ART - 1] = "k";
  }
  return toGrid(cv) as string[];
}, colors(side), [ART / 2, H - 3], false);

/** It opens from the middle of the board outward, each panel springing up as it's reached. */
function screen(fx: Fx, at: At, width: number): void {
  const { sq, ms, side } = fx;
  const n = Math.max(1, Math.round(width / sq));
  for (let i = 0; i < n; i++) {
    const t = part(ms, Math.abs(i - (n - 1) / 2) * 45, Math.abs(i - (n - 1) / 2) * 45 + 170);
    if (t <= 0) continue;
    const up = easeOut(t) + Math.sin(t * Math.PI) * 0.18;
    put(fx, panel(side, i === 0, i === n - 1, i % 3 === 1), at.x + (i + 0.5) * sq, at.y + FOOT[fx.up] * sq, { sy: up });
  }
}
/** It folds flat again. */
function shut(fx: Fx, at: At): void {
  const t = part(fx.ms, 0, 220);
  if (t < 1) put(fx, panel(fx.side, true, true, false), at.x, at.y + FOOT[fx.up] * fx.sq, { sy: 1 - t, sx: 1 - t * 0.4 });
}

const drop = (r: number) => rowsCell(`inkdrop|${r}`, () => {
  const cv = canvas(2 * r + 1, 2 * r + 1);
  for (let y = 0; y <= 2 * r; y++) for (let x = 0; x <= 2 * r; x++) if (Math.hypot(x - r, y - r) <= r + 0.3) cv[y]![x] = x + y < r * 1.4 ? "U" : x + y < r * 2.4 ? "J" : "I";
  return toGrid(cv) as string[];
}, PALETTE, [r, r]);
/** The mark while it lasts: a target drawn in ink round the piece's feet. */
const ring = (side: 0 | 1) => rowsCell(`inkring|${side}`, () => {
  const cv = canvas(43, 25);
  for (let y = 0; y < 25; y++) for (let x = 0; x < 43; x++) {
    const d = Math.hypot((x - 21) / 1.75, y - 12) + (dice(x, y) - 0.5) * 0.5;
    if (d < 11.6 && d > 9.4) cv[y]![x] = d > 11 ? "J" : "I";
    else if (d <= 9.4 && d > 8.4) cv[y]![x] = "S";
    else if (d < 6.2) cv[y]![x] = d < 4.8 ? "I" : "J";
    if ((Math.abs(x - 21) < 2 && d > 7) || (Math.abs(y - 12) < 1 && d > 7)) if (d < 12) cv[y]![x] = "I";
  }
  return toGrid(cv) as string[];
}, colors(side), [21, 12], true, RIM[side]);

/** A flick of ink from his pen: drops fly over and splash on the piece. */
function ink(fx: Fx, from: At, to: readonly At[]): void {
  const { sq, ms } = fx;
  for (const p of to) {
    for (let i = 0; i < 5; i++) {
      const t = part(ms, i * 22, 170 + i * 22);
      if (t > 0 && t < 1) put(fx, drop([6, 5, 4, 3, 2][i]!), from.x + (p.x - from.x) * t, from.y - 0.4 * sq * (1 - t) + (p.y - from.y) * t - Math.sin(t * Math.PI) * 0.5 * sq);
    }
    if (ms < 165) continue;
    const t = part(ms, 165, 480);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + dice(i, fx.seed);
      put(fx, drop(2 + (i % 3)), p.x + Math.cos(a) * (0.15 + 0.5 * easeOut(t)) * sq, p.y + (Math.sin(a) * 0.4 * easeOut(t) + t * t * 0.25) * sq, { alpha: 2 - 2 * t });
    }
  }
}

/** His own drawing's animations for each. */
export const CAST = { passive: "move", ult: "capture" };
export const LOOKS: Record<string, Look> = {
  crease: { wall: screen, end: { ms: 220, draw: shut } },
  ink: { touch: { ms: 480, draw: ink } },
  "on:marked": {
    worn: {
      under: true,
      draw(fx, at, left) {
        // (It spreads as the drops land.)
        const beat = 1 + Math.max(0, Math.sin(fx.ms / 160)) * 0.06;
        put(fx, frameCell(INK_MARK, "mark", 0, null, [16, 24]), at.x, at.y + 0.3 * fx.sq, { alpha: fx.ms < 120 ? 0 : 0.75 }, 26);
        put(fx, ring(fx.side), at.x, at.y + 0.3 * fx.sq, { size: beat * (0.5 + 0.5 * easeOut(part(fx.ms, 120, 260))), alpha: fx.ms < 120 ? 0 : left < 0.12 ? left / 0.12 : 1 });
      },
    },
  },
};
