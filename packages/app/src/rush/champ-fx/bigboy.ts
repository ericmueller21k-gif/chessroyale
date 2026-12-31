/** Big Boy's looks in Rush: his candy wall, one block of it or all eight files. */
import { canvas, toGrid } from "../../characters/paint.ts";
import { ART, dice, easeOut, part, put, rowsCell, SIDE } from "./stamps.ts";
import type { Fx, Look } from "./types.ts";

/** His lollipop's rainbow (characters/bigboy.ts), pink wafer, icing, and the cane at its foot striped in the side's color. */
const PALETTE = { k: "#2a1712", "1": "#ff3349", "2": "#ff8a1a", "3": "#ffe23b", "4": "#35c94b", "5": "#2e86ff", "6": "#a24cf5", F: "#ffffff", a: "#a8316c", b: "#e0549a", c: "#ff86bb", d: "#ffb9d8", W: "#fff9fb", w: "#f3d3e0" };
const colors = (side: 0 | 1) => ({ ...PALETTE, ...SIDE[side] });
/** Low enough that the piece it stops still shows over it. */
const H = 31;
/** It stands on its owner's side of its line: its foot is this far under the line, for the side walking up the screen and the one walking down. */
const FOOT = { "1": 0.42, "-1": 0.06 } as const;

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
const CRUMBS = ["1", "3", "5", "c", "W", "4"];

/** One file: it drops in with a squash, a beat after the one before it. */
function file(fx: Fx, x: number, y: number, ms: number, i: number, n: number, worn: number): void {
  const fall = part(ms, 0, 130);
  if (ms < 0) return;
  const squash = Math.sin(part(ms, 130, 300) * Math.PI) * 0.16;
  const up = (1 - fall * fall) * 1.6 * fx.sq;
  const foot = y + FOOT[fx.up] * fx.sq - up;
  put(fx, blockCell(fx.side, worn, i === 0, i === n - 1), x, foot, { sx: 1 + (n === 1 ? squash : 0), sy: 1 - squash });
  const sway = Math.floor(fx.ms / 260 + i * 2) % 6;
  put(fx, swirlCell(i % 2 ? sway : 5 - sway, worn > 1), x, foot - (14.5 / ART) * fx.sq * (1 - squash), { sy: 1 - squash });
}

const candy: Look = {
  wall(fx, at, width, life) {
    const n = Math.max(1, Math.round(width / fx.sq));
    const worn = life > 0.66 ? 0 : life > 0.33 ? 1 : 2;
    for (let i = 0; i < n; i++) file(fx, at.x + (i + 0.5) * fx.sq, at.y, fx.ms - i * 45, i, n, worn);
  },
  end: {
    ms: 480,
    draw(fx, at, why) {
      const { sq, ms } = fx;
      const t = ms / 480;
      // Its time is up: it sinks into the board. Broken: it bursts into candy.
      if (why === "time") return ms < 260 ? put(fx, blockCell(fx.side, 0, true, true), at.x, at.y + FOOT[fx.up] * sq, { sy: 1 - part(ms, 0, 260) }) : undefined;
      const y0 = at.y + (FOOT[fx.up] - 0.3) * sq;
      for (let i = 0; i < 16; i++) {
        const [from, a, far] = [(i % 8) / 8 - 0.44, dice(fx.seed + i, 1) * Math.PI * 2, 0.25 + dice(i, fx.seed + 2) * 0.5];
        const x = at.x + (from + Math.cos(a) * far * easeOut(t)) * sq;
        const y = y0 + (Math.sin(a) * far * 0.5 * easeOut(t) - Math.sin(t * Math.PI) * 0.5 + t * t * 0.35) * sq;
        put(fx, crumb(CRUMBS[i % CRUMBS.length]!), x, y, { size: 2 - t * 0.6, alpha: 2.6 - 2.6 * t });
      }
      if (t < 0.8) put(fx, swirlCell(0, true), at.x, y0 - Math.sin(t * Math.PI) * 0.7 * sq, { turn: t * 4 });
    },
  },
};

export const LOOKS: Record<string, Look> = { candy };
