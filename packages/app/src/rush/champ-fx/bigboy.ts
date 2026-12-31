/** Big Boy's looks in Rush: his candy wall, one block of it or all eight files. */
import { canvas, toGrid } from "../../characters/paint.ts";
import { ART, barrier, put, rowsCell, SIDE } from "./stamps.ts";
import type { Look } from "./types.ts";

/** His lollipop's rainbow (characters/bigboy.ts), pink wafer, icing, and the cane at its foot striped in the side's color. */
const PALETTE = { k: "#2a1712", "1": "#ff3349", "2": "#ff8a1a", "3": "#ffe23b", "4": "#35c94b", "5": "#2e86ff", "6": "#a24cf5", F: "#ffffff", a: "#a8316c", b: "#e0549a", c: "#ff86bb", d: "#ffb9d8", W: "#fff9fb", w: "#f3d3e0" };
const colors = (side: 0 | 1) => ({ ...PALETTE, ...SIDE[side] });
/** Low enough that the piece it stops still shows over it. */
const H = 31;

/** One file of the wall. `worn` 0 whole, 1 cracked, 2 broken into. */
function block(worn: number, left: boolean, right: boolean): string[] {
  const cv = canvas(ART, H);
  for (let x = 0; x < ART; x++) {
    const top = 4 - Math.round(3 * Math.sqrt(1 - (((x % 10) - 4.5) / 5) ** 2));
    const drip = 7 + [0, 2, 4, 4, 3, 1, 0, 0, 1, 2, 2, 1, 0, 0, 0, 1, 3, 5, 6, 6, 5, 3, 1, 0, 0, 1, 2, 3, 3, 2, 1, 0, 0, 0, 1, 1, 2, 1, 0, 0][x]!;
    for (let y = top; y < H; y++)
      cv[y]![x] = y >= 24 ? ((x + y) % 10 < 5 ? (y > 28 ? "s" : "S") : y > 28 ? "w" : "W") : y === 23 ? "a" : y <= drip ? (y >= drip - 1 ? "w" : "W") : x === 0 ? "a" : x === 1 || y === drip + 1 ? "d" : x > 37 ? "b" : "c";
    cv[top]![x] = "k";
    cv[H - 1]![x] = "k";
  }
  for (let y = 5; y < H; y++) {
    if (left) cv[y]![0] = "k";
    if (right) cv[y]![ART - 1] = "k";
  }
  if (worn) {
    let x = 6;
    for (let y = 6; y < 26; y++) (cv[y]![(x += [1, 0, -1, 1, 1, 0][y % 6]!)] = "k"), y > 13 && (cv[y]![44 - x] = "k");
  }
  if (worn > 1)
    for (const [cx, cy, r] of [[33, 2, 8], [5, 3, 5], [38, 19, 4]] as const)
      for (let y = 0; y < H; y++) for (let i = 0; i < ART; i++) {
        const d = Math.hypot(i - cx, y - cy) + ((i * 3 + y * 5) % 4) * 0.4;
        if (d < r) cv[y]![i] = "."; else if (d < r + 1.3 && cv[y]![i] !== ".") cv[y]![i] = "k";
      }
  return toGrid(cv) as string[];
}
/** The lollipop's swirl, turned `turn` sixths. `bite`: a piece out of it. */
function swirl(turn: number, bite: boolean): string[] {
  const cv = canvas(21, 21);
  for (let y = 0; y < 21; y++)
    for (let x = 0; x < 21; x++) {
      const [dx, dy] = [x - 10, y - 10];
      const r = Math.hypot(dx, dy);
      if (r > 9.8 || (bite && Math.hypot(x - 18, y - 4) < 5)) continue;
      const v = Math.atan2(dy, dx) / (2 * Math.PI) + r / 11 + turn / 6;
      cv[y]![x] = r > 8.9 ? "F" : "123456"[((Math.floor(v * 6) % 6) + 6) % 6]!;
    }
  for (const [x, y] of [[5, 6], [6, 5], [6, 6], [7, 4]] as const) cv[y]![x] = "F";
  return toGrid(cv) as string[];
}
const blockCell = (side: 0 | 1, worn: number, left: boolean, right: boolean) => rowsCell(`candy|${side}|${worn}|${+left}${+right}`, () => block(worn, left, right), colors(side), [ART / 2, H], false);
const swirlCell = (turn: number, bite: boolean) => rowsCell(`swirl|${turn}|${bite}`, () => swirl(turn, bite), PALETTE, [10, 10]);
const crumb = (color: string) => rowsCell(`crumb|${color}`, () => ["..##.", ".####", "#####", "###.."].map((r) => r.replaceAll("#", color)), PALETTE, [2, 2]);

const candy = barrier({
  cell: blockCell,
  over: (fx, x, mid, i, worn, squash) => put(fx, swirlCell(Math.floor(i % 2 ? fx.ms / 260 + i * 2 : 1e6 - fx.ms / 260) % 6, worn > 1), x, mid, { sy: 1 - squash }),
  half: 14.5 / ART,
  bits: [...["1", "3", "5", "c"].map((c) => () => crumb(c)), () => swirlCell(0, true), ...["W", "4", "2"].map((c) => () => crumb(c))],
});

/** His own drawing's animations for each. */
export const CAST = { passive: "toss", ult: "swing" };
export const LOOKS: Record<string, Look> = { candy };
