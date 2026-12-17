/**
 * The shop's sidewalk sign (Dec 17, Eric: "like if you were to fold a paper and then set it down, it kind of looks like a triangle, and then
 * on it, it says like big sale"): an A-frame sandwich board standing on the sidewalk in front of the town's shop (world.ts `SALE_SIGN_PROP`),
 * seen a little from its side as the town's things are: the front board in the shop's emerald and gold, a cream panel reading "BIG" over
 * "SALE" in the signs' pixel capitals (sign-font.ts), red, the back board's edge showing past its right side, a brass hinge and handle on
 * top. Drawn in the houses' pixel style at their scale (37 px a square), lit from the top left; its foot the middle of its square.
 */
import type { Character, Frame, Part } from "../../characters/sprite.ts";
import { glyphRows } from "../sign-font.ts";
import { groundShadow, paint, type Pt } from "./kit.ts";

const PALETTE: Record<string, string> = {
  k: "#1c1712", // outline
  z: "#2b7a5d", // the boards' frame: the shop's emerald, lit and in shade
  Z: "#1d5a45",
  x: "#123a2c", // the back board, in its own shade
  y: "#f2c75a", // gold trim, brass
  Y: "#b98a2e",
  c: "#fbf3e2", // the panel: cream, its shaded foot
  C: "#e7d6b4",
  r: "#d23a32", // the letters: red, and the darker under-stroke
  R: "#8f2420",
  "-": "#0d0e1280", // the ground shadow: core, rim (see-through)
  "+": "#0d0e1244",
};

const W = 34;
const H = 36;
const FOOT: Pt = [16, 33];
/** The front board: its top and foot rows (its legs' feet), the panel's last row, and half its width at top and foot (it leans back, so
 *  its top looks narrower). */
const TOP = 6;
const BASE = 32;
const PANEL = 28;
const HALF_TOP = 9;
const HALF_BASE = 12;
const CX = 15;
/** The back board's foot: how far right of the front board's it stands (they meet at the hinge: the fold). */
const BACK = 6;

/** Half the front board's width at row `y`. */
const halfAt = (y: number) => HALF_TOP + ((HALF_BASE - HALF_TOP) * (y - TOP)) / (BASE - TOP);

/** The words on the panel, painted over it in red, a darker pixel under each lit one. */
function words(lines: readonly string[], y0: number): { part: Part; at: Pt } {
  const lit = new Set<string>();
  lines.forEach((text, li) => {
    const rows = [...text].map((ch) => glyphRows(ch)!);
    const width = rows.reduce((w, g) => w + g[0]!.length + 1, -1);
    let x = Math.round(CX + 0.5 - width / 2);
    const y = y0 + li * 7;
    for (const g of rows) {
      g.forEach((row, j) => [...row].forEach((p, i) => p === "#" && lit.add(`${x + i},${y + j}`)));
      x += g[0]!.length + 1;
    }
  });
  return paint(CX - 10, y0, 21, 14, (x, y) => (lit.has(`${x},${y}`) ? "r" : lit.has(`${x},${y - 1}`) && y > y0 + 4 ? "R" : null), false);
}

export const SALE_SIGN: Character = (() => {
  // The back board, behind the front one's right side: its edge in shade, splaying out from the hinge to its own leg.
  const back = paint(CX + HALF_TOP - 2, TOP + 1, HALF_BASE - HALF_TOP + BACK + 3, BASE - TOP, (x, y) => {
    const right = CX + halfAt(y) + BACK * ((y - TOP) / (BASE - TOP));
    if (x > right + 0.5 || x <= CX + halfAt(y) - 1) return null;
    if (y > PANEL) return x > right - 2.5 ? "x" : null;
    return x > right - 1 ? "Z" : "x";
  });
  // The front board: an emerald frame (lit on its left) whose sides run on down as its two legs, a gold line inside it, the cream panel.
  const front = paint(CX - HALF_BASE, TOP, 2 * HALF_BASE + 1, BASE - TOP + 1, (x, y) => {
    const h = halfAt(y);
    const d = x + 0.5 - CX;
    if (Math.abs(d) > h + 0.5) return null;
    const side = h + 0.5 - Math.abs(d);
    if (y > PANEL) return side <= 2 ? (d < 0 ? "z" : "Z") : null;
    const edge = Math.min(side, y - TOP + 1, PANEL - y + 1);
    if (edge <= 2) return d < -h + 2 || y < TOP + 2 ? "z" : "Z";
    if (edge <= 3) return "y";
    return y > PANEL - 4 ? "C" : "c";
  });
  // The hinge across the top, and its handle.
  const hinge = paint(CX - 6, TOP - 2, 13, 2, (x) => (x < CX ? "y" : "Y"));
  const handle = paint(CX - 2, TOP - 5, 5, 3, (x, y) => (y === TOP - 5 || x === CX - 2 || x === CX + 2 ? "Y" : null), false);
  const shadow = groundShadow(CX + 2, FOOT[1] - 1, 15, 3);
  const layers = [shadow, back, front, words(["BIG", "SALE"], TOP + 5), hinge, handle];
  const parts: Record<string, Part> = {};
  layers.forEach((l, i) => (parts[`p${i}`] = l.part));
  const frame: Frame = { ms: 1000, layers: layers.map((l, i) => ({ part: `p${i}`, x: l.at[0], y: l.at[1] })) };
  return { id: "sale-sign", name: "The shop's sale sign", w: W, h: H, foot: FOOT, palette: PALETTE, parts, anims: { idle: { loop: true, frames: [frame] } } };
})();
