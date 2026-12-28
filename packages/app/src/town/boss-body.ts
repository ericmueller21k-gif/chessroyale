/**
 * A boss out front that hides you is drawn see-through (Dec 24, the director's yes; the rooms' doors do the same, SHOP_FEEL.seeThrough):
 * only while his body, drawn nearer the camera, really covers your own pawn. What counts is his body, not his picture's box, which has a
 * tail, a plank or empty corners at its edges.
 */
import { SHOP_FEEL, TOWN_FEEL } from "./feel.ts";
import type { HomeId, NoFigureId } from "./world.ts";

/**
 * Each boss's body in his picture's pixels, [left, top, right, bottom]: the columns and rows that are mostly him as he stands. Measured
 * from the art; test/boss-body.test.ts measures it again and says the new numbers when a boss is redrawn.
 */
export const BOSS_BODY: Readonly<Record<Exclude<HomeId, NoFigureId>, readonly [number, number, number, number]>> = {
  tiger: [9, 31, 49, 100],
  gingerbread: [19, 31, 58, 88],
  grex: [30, 38, 63, 118],
  hollow: [33, 27, 69, 97],
  moo: [16, 36, 54, 101],
  clown: [22, 29, 49, 77],
  bigboy: [27, 24, 66, 85],
  sawyer: [23, 7, 75, 70],
  pig: [11, 6, 65, 74],
  smudgy: [15, 14, 67, 80],
  hopper: [18, 15, 67, 80],
  gardener: [33, 31, 78, 96],
  alfil: [7, 15, 68, 84],
  folio: [25, 15, 82, 70],
  timber: [17, 5, 66, 84],
  dash: [22, 12, 50, 98],
  chandy: [28, 46, 73, 121],
  birdie: [16, 31, 63, 73],
  bramble: [40, 26, 104, 112],
  zebra: [29, 29, 45, 101],
};

/** His drawing on the screen: his foot, his picture's foot and size (its own pixels), the screen's pixels to one of them, mirrored or not. */
export interface BossOnScreen {
  x: number;
  y: number;
  foot: readonly [number, number];
  s: number;
  flip: boolean;
}

/** How much of your pawn (0 to 1; feet at (x, y), `k` screen pixels a square) his body is over. */
export function covered(body: readonly [number, number, number, number], b: BossOnScreen, x: number, y: number, k: number): number {
  const half = 0.28 * TOWN_FEEL.youSquares * k;
  const tall = 0.95 * TOWN_FEEL.youSquares * k;
  const l = (body[0] - b.foot[0]) * b.s;
  const r = (body[2] + 1 - b.foot[0]) * b.s;
  const x0 = b.x + (b.flip ? -r : l);
  const x1 = b.x + (b.flip ? -l : r);
  const y0 = b.y + (body[1] - b.foot[1]) * b.s;
  const y1 = b.y + (body[3] + 1 - b.foot[1]) * b.s;
  const w = Math.min(x1, x + half) - Math.max(x0, x - half);
  const h = Math.min(y1, y) - Math.max(y0, y - tall);
  return w <= 0 || h <= 0 ? 0 : (w * h) / (2 * half * tall);
}

/**
 * His opacity `dt` ms on from `a`: toward see-through while he covers you, toward whole while he doesn't, over `bossSeeMs`. Once he's
 * going see-through a smaller cover keeps him so (`bossSeeOff`), so he never flickers as you stand at his edge.
 */
export function seeStep(a: number, cover: number, dt: number): number {
  const f = TOWN_FEEL;
  const low = SHOP_FEEL.seeThrough;
  const hides = cover > (a < 1 ? f.bossSeeOff : f.bossSeeOn);
  const step = ((1 - low) * dt) / f.bossSeeMs;
  return hides ? Math.max(low, a - step) : Math.min(1, a + step);
}
