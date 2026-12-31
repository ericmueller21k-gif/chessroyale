/**
 * The town square's camera: pure projection math, no DOM (ported from the prototype Eric tested,
 * docs/mockups/town-square/prototype.html; its README has the numbers, now in feel.ts).
 *
 * A pitched pinhole camera over a ground that drops away from the focus point (a small round world), cut at a rim that
 * forms the horizon. The box's width-to-height ratio blends the phone's and the computer's camera, so the world never
 * assumes a screen size. Squares are in world units; the square (c, r) covers [c - 0.5, c + 0.5] x [r - 0.5, r + 0.5],
 * and r grows away from the camera. The world is N x N squares and wraps both ways.
 *
 * Nothing here allocates once a view is made: projections write into a point the caller owns.
 */
import { TOWN_FEEL, type CamSet } from "./feel.ts";
import { PLAN_D, PLAN_W } from "./plan.ts";

/**
 * The world is TOWN_W squares west to east and TOWN_D south to north, its plan's (the street town, the north edge round, Nov 5: 54 x 54, grown 8
 * rows south for Meadow Street and so 8 columns east too; the test plan, phase 4's job D: twice as wide, plan.ts). It wraps east-west
 * only (round 4: `WRAP`). (The old town, everyone's but admins' until Nov 13: 46, both ways.)
 */
export const TOWN_W: number = PLAN_W;
export const TOWN_D: number = PLAN_D;
/** Today's town's side (its plan is a square): the tests'. The town's own code reads `TOWN_W` and `TOWN_D`. */
export const N: number = TOWN_W;
/**
 * The most squares a view spans across the way the world wraps (half of it each side of the camera): a square is seen once. Today's
 * town (54) is narrower than the camera's reach across (58 to 66 squares), so this is what ends its view at the sides; a wider town's
 * view ends at the rim.
 */
const SPAN = TOWN_W;

/**
 * Which ways the world wraps. The street town (Nov 5, round 4; Eric: "the Colosseum sits at the top centre, at the north edge ... nothing
 * is behind it"): east-west only, as its plan's `wrap` switch says (world.ts sets it as the town loads).
 * North of row TOWN_D - 1 and south of row 0 is off the world: nothing stands or walks there.
 */
export const WRAP = { ew: true, ns: true };

/** Into [0, TOWN_W): a column the way round (a row too, while the world is no deeper than it's wide: a row in the world is itself). */
export const wrapI = (v: number): number => ((v % TOWN_W) + TOWN_W) % TOWN_W;
/** Into [-TOWN_W/2, TOWN_W/2): the shortest way round east-west (a north-south offset inside the world is itself). */
export const wrapF = (v: number): number => ((((v + TOWN_W / 2) % TOWN_W) + TOWN_W) % TOWN_W) - TOWN_W / 2;
/** An east-west offset the shortest way round (when the world wraps that way), and a north-south one. */
export const wrapFX = (v: number): number => (WRAP.ew ? wrapF(v) : v);
export const wrapFY = (v: number): number => (WRAP.ns ? ((((v + TOWN_D / 2) % TOWN_D) + TOWN_D) % TOWN_D) - TOWN_D / 2 : v);
/** A column into [0, TOWN_W) (wrapping east-west; -1 off the world when it doesn't), and a row into [0, TOWN_D) (-1 off the world: north or south of it). */
export const colI = (c: number): number => (WRAP.ew ? wrapI(c) : c >= 0 && c < TOWN_W ? c : -1);
export const rowI = (r: number): number => (WRAP.ns ? ((r % TOWN_D) + TOWN_D) % TOWN_D : r >= 0 && r < TOWN_D ? r : -1);
export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);

/**
 * A projected point: screen x, y (CSS pixels in the box), k = pixels per square there, and its depth.
 * (A class, not an object literal (Dec 6, the town's stutter on Eric's laptop on battery): V8 gives every object literal with the same
 * keys in the same order one shape, and the app's JSX writes strings into `x` and `y` (`<rect x="4" y="2" …/>` is such a literal).
 * That made `x` and `y` hold any value in every `{ x, y, … }` literal, so each fraction stored into one was a new heap number: four
 * a projection, thousands a frame, about 0.4 MB of garbage a frame walking. A class's objects have a shape of their own. Scratch
 * points the frame writes into are made with `newPt` / `newXY`, never as literals: `docs/decisions/2026-12-06-town-stutter.md`.)
 */
export class Pt {
  x = 0;
  y = 0;
  k = 0;
  depth = 0;
}
export const newPt = (): Pt => new Pt();
/** A scratch (x, y) the frame writes into: a class for the same reason as `Pt`. */
export class XY {
  x = 0;
  y = 0;
}
export const newXY = (): XY => new XY();

/** How many points make the rim's line (the horizon). */
const RIM_STEPS = 64;

/**
 * A camera's two tuned sets, the phone's and the computer's, in place of the town's (`TOWN_FEEL.camTall` and `camWide`): inside a
 * shop (shops/ShopRoom.tsx), the Close camera blended toward the town's. Worked out afresh every call.
 */
export interface CamPair {
  tall: CamSet;
  wide: CamSet;
}

/** The camera for a frame. Make one with newView and refresh it with setView. */
export interface View {
  W: number;
  H: number;
  zoom: number;
  /**
   * The lens (the close-up on a statue): everything magnified `mag` times about the lens's middle (the box's middle
   * column, `cy`), then shifted `ox` pixels right and `oy` down. 1, 0 and 0: the plain camera. A longer lens, not a
   * moved camera: the world keeps its shape, only the view narrows.
   */
  mag: number;
  ox: number;
  oy: number;
  /** The blended camera set for this box. */
  P: CamSet;
  /** The sets it was last worked out from, if not the town's (setView's `sets`), and what they were made from (`setsKey`). */
  sets: CamPair | null;
  setsKey: number;
  h: number;
  back: number;
  cs: number;
  sn: number;
  F: number;
  cy: number;
  /** The curve: the ground drops c (kx dx² + dz²) below the focus' height. */
  c: number;
  kx: number;
  /** The rim's reach ahead, in squares, and its sideways stretch. */
  rim: number;
  rimX: number;
  /** The horizon's y straight ahead. */
  hy: number;
  /** Pixels per square at the focus point, and the focus point's y. */
  kf: number;
  fy: number;
  /** The rim as a screen polyline: rimN points, (rimPx[i], rimPy[i]). */
  rimN: number;
  rimPx: Float64Array;
  rimPy: Float64Array;
  /**
   * Which way it faces (the street town's turning camera, Nov 5, round 3): degrees from north, clockwise (90: east), and its cosine
   * and sine. World offsets (east, north) turn into the camera's (dx across, dz ahead) through `toCam`; 0 everywhere in today's town.
   */
  heading: number;
  hc: number;
  hs: number;
}

export function newView(): View {
  return {
    W: 0,
    H: 0,
    zoom: -1,
    mag: 1,
    ox: 0,
    oy: 0,
    P: { ...TOWN_FEEL.camTall },
    sets: null,
    setsKey: NaN,
    h: 1,
    back: 1,
    cs: 1,
    sn: 0,
    F: 1,
    cy: 0,
    c: 0,
    kx: 1,
    rim: 1,
    rimX: 1,
    hy: 0,
    kf: 1,
    fy: 0,
    rimN: 0,
    rimPx: new Float64Array(RIM_STEPS + 1),
    rimPy: new Float64Array(RIM_STEPS + 1),
    heading: 0,
    hc: 1,
    hs: 0,
  };
}

/** Faces the camera `deg` degrees from north, clockwise (the street town's turn). Nothing else of the view changes. */
export function setHeading(v: View, deg: number): void {
  if (v.heading === deg) return;
  v.heading = deg;
  const a = (deg * Math.PI) / 180;
  v.hc = Math.cos(a);
  v.hs = Math.sin(a);
  // (Exact at the quarters, so a camera facing east lays the squares as exactly as one facing north.)
  if (deg % 90 === 0) ((v.hc = Math.round(v.hc)), (v.hs = Math.round(v.hs)));
}

/** A world offset (ex east, ey north, in squares) in the camera's frame: `out.dx` across (right), `out.dz` ahead. */
export function toCam(v: View, ex: number, ey: number, out: { dx: number; dz: number }): void {
  out.dx = ex * v.hc - ey * v.hs;
  out.dz = ex * v.hs + ey * v.hc;
}
/** Where the world point (x, y) is from the camera's focus (camX, camY), the shortest way round the wrap, in the camera's frame. */
export function rel(v: View, camX: number, camY: number, x: number, y: number, out: { dx: number; dz: number }): void {
  toCam(v, wrapFX(x - camX), wrapFY(y - camY), out);
}
/** A camera-frame offset (dx across, dz ahead) back in the world's (east, north): `out.dx` east, `out.dz` north. */
export function fromCam(v: View, dx: number, dz: number, out: { dx: number; dz: number }): void {
  const ex = dx * v.hc + dz * v.hs;
  out.dz = -dx * v.hs + dz * v.hc;
  out.dx = ex;
}

const KEYS = ["h", "th", "back", "R", "kx", "fW", "cy", "rim", "rimX"] as const;
const tmp = newPt();

/**
 * Works the camera out for a box of W x H CSS pixels at a zoom (0 = normal, 1 = zoomed out), through a lens of `mag`
 * shifted `oy` down and `ox` right (the close-up; 1, 0, 0: none). Cheap when nothing changed.
 */
/** The camera numbers at zoom step `s` (fractional between two steps: their numbers blended), into `out`. */
export function stepCams(steps: readonly CamPair[], s: number, out: CamPair): CamPair {
  const i = clamp(Math.floor(s), 0, steps.length - 2);
  const t = clamp(s - i, 0, 1);
  const a = steps[i]!;
  const b = steps[i + 1]!;
  for (const k of KEYS) {
    out.tall[k] = a.tall[k] + (b.tall[k] - a.tall[k]) * t;
    out.wide[k] = a.wide[k] + (b.wide[k] - a.wide[k]) * t;
  }
  return out;
}

export function setView(v: View, W: number, H: number, zoom: number, mag = 1, oy = 0, ox = 0, sets?: CamPair, setsKey = NaN): void {
  // (Dec 6, the render pass: `setsKey` says what `sets` were made from, the street town's zoom step, so the same sets again are seen as
  // the same; until then the street town, which always passes them, worked the view out again every frame: 173 points projected.)
  if ((sets ? v.sets === sets && v.setsKey === setsKey : !v.sets) && v.W === W && v.H === H && v.zoom === zoom && v.mag === mag && v.oy === oy && v.ox === ox) return;
  v.sets = sets ?? null;
  v.setsKey = setsKey;
  v.W = W;
  v.H = H;
  v.zoom = zoom;
  v.mag = mag;
  v.ox = ox;
  v.oy = oy;
  const f = TOWN_FEEL;
  const t = clamp((W / H - f.aspectTall) / (f.aspectWide - f.aspectTall), 0, 1);
  const P = v.P;
  const tall = sets?.tall ?? f.camTall;
  const wide = sets?.wide ?? f.camWide;
  for (const k of KEYS) P[k] = tall[k] + (wide[k] - tall[k]) * t;
  v.h = P.h * (1 + f.zoomOutHeight * zoom);
  v.back = P.back * (1 + f.zoomOutBack * zoom);
  const th = ((P.th + f.zoomOutPitch * zoom) * Math.PI) / 180;
  v.cs = Math.cos(th);
  v.sn = Math.sin(th);
  v.F = P.fW * W * mag;
  v.cy = P.cy * H;
  // The curve comes from the unzoomed height, so zooming keeps the world's shape.
  v.c = P.h / (P.R * P.R);
  v.kx = P.kx;
  // Where the ground passes over the curve, straight ahead: the world's rim is there or nearer.
  let best = Infinity;
  let bz = 0;
  for (let dz = 0; dz < Math.min(TOWN_W, TOWN_D) / 2; dz += 0.25) if (proj(v, 0, dz, 0, tmp) && tmp.y < best) ((best = tmp.y), (bz = dz));
  v.rim = Math.min(bz, P.rim * (1 + f.zoomOutRim * zoom));
  v.rimX = P.rimX;
  v.hy = proj(v, 0, v.rim, 0, tmp) ? tmp.y : H * 0.2;
  // The rim as a half circle of radius rim around the focus point, on screen.
  v.rimN = 0;
  for (let i = 0; i <= RIM_STEPS; i++) {
    const a = -Math.PI / 2 + (Math.PI * i) / RIM_STEPS;
    if (proj(v, v.rim * v.rimX * Math.sin(a), v.rim * Math.cos(a), 0, tmp)) {
      v.rimPx[v.rimN] = tmp.x;
      v.rimPy[v.rimN] = tmp.y;
      v.rimN++;
    }
  }
  if (proj(v, 0, 0, 0, tmp)) ((v.kf = tmp.k), (v.fy = tmp.y));
  else ((v.kf = 50), (v.fy = H * 0.7));
}

/**
 * A world point dx squares sideways and dz ahead of the focus point, `lift` squares above the ground, into `out`.
 * False when it's behind the camera. The ground drops with distance from the focus: Y = -h - c (kx dx² + dz²).
 */
export function proj(v: View, dx: number, dz: number, lift: number, out: Pt): boolean {
  const Y = -v.h - v.c * (v.kx * dx * dx + dz * dz) + lift;
  const Z = dz + v.back;
  const depth = Z * v.cs - Y * v.sn;
  if (depth < 0.5) return false;
  const up = Y * v.cs + Z * v.sn;
  out.x = v.W / 2 + v.ox + (v.F * dx) / depth;
  out.y = v.cy + v.oy - (v.F * up) / depth;
  out.k = v.F / depth;
  out.depth = depth;
  return true;
}

const seen = newPt();
/** How much of the screen's edge your pawn keeps clear of in `keepSeen`: CSS px under its foot, and half its width in squares. */
const SEEN = { foot: 8, half: 0.4 };
/**
 * Where a room's fixed camera looks so that you, standing at (x, y), are on screen: at its own place (cx, cy) while you are, else only as
 * far toward you as brings you in (the front row, a phone's side columns). A room's rows run toward the camera. Written into `out`.
 */
export function keepSeen(v: View, cx: number, cy: number, x: number, y: number, out: { x: number; y: number }): { x: number; y: number } {
  out.x = cx;
  out.y = cy;
  if (!v.W) return out; // (before the room's first frame)
  // (Down, then across: each step lands nearly there, the ground's curve being slight. Four leave less than a pixel.)
  for (let i = 0; i < 4; i++) {
    if (!proj(v, x - out.x, out.y - y, 0, seen)) {
      out.y += 1;
      continue;
    }
    const low = seen.y - (v.H - SEEN.foot);
    if (low > 0) {
      const at = seen.y;
      proj(v, x - out.x, out.y + 0.1 - y, 0, seen);
      out.y += (0.1 * low) / Math.max(1, at - seen.y);
    }
    if (!proj(v, x - out.x, out.y - y, 0, seen)) continue;
    const half = SEEN.half * seen.k;
    if (seen.x < half) out.x -= (half - seen.x) / seen.k;
    else if (seen.x > v.W - half) out.x += (seen.x - v.W + half) / seen.k;
  }
  return out;
}

const ta = newPt();
const tb = newPt();

/** A table's top (`tableLift`): where it's worked out (`dz`), its height and its slab's in the camera's lift, how much bigger it's drawn there than at its foot. */
export interface TableLift {
  dz: number;
  top: number;
  thick: number;
  grow: number;
}
/**
 * A chess table's top over its foot at (dx, dz): `topPx` and `thickPx` pixels of its picture (drawn `housePxPerSquare` a
 * square) as heights in the camera's lift, through the lift's pixels a unit there. Lifted that high in the camera's true
 * perspective, a board is drawn `grow` times as big as at the foot: 1.04 to 1.17 over the screen's usual rows, but near
 * the camera (low on the phone's screen) lifting brings a point toward the camera more than up the screen, so the lift
 * that reaches the picture's top, and the board with it, grow without bound (Oct 28, Eric's warped boards: twice the
 * table and more, skewed). The table's picture is a cut-out, the same shape anywhere. So where `grow` would pass
 * `tableBoardGrow`, the top is worked out at the nearest place farther off (an eighth of a square at a time) where it
 * doesn't (or where lifting reaches it at all); the renderer draws it from there at the picture's own place and scale.
 * False: off the view.
 */
export function tableLift(v: View, dx: number, dz: number, topPx: number, thickPx: number, out: TableLift): boolean {
  for (let k = 0; k <= 64; k++) {
    const z = dz + k / 8;
    if (!proj(v, dx, z, 0, ta)) return false;
    if (!proj(v, dx, z, 1, tb)) continue;
    const perLift = ta.y - tb.y;
    const spx = ta.k / TOWN_FEEL.housePxPerSquare;
    out.dz = z;
    out.top = (topPx * spx) / perLift;
    out.thick = (thickPx * spx) / perLift;
    if (!(perLift > 0) || !proj(v, dx, z, out.top, tb)) continue;
    out.grow = tb.k / ta.k;
    if (out.grow <= TOWN_FEEL.tableBoardGrow) return true;
  }
  return false;
}
/** Is a ground point past the curve (hidden behind the bulge)? There the ground faces away: farther projects lower. */
export function pastCurve(v: View, dx: number, dz: number): boolean {
  return !proj(v, dx, dz, 0, ta) || !proj(v, dx, dz + 0.25, 0, tb) || tb.y >= ta.y;
}

/** Distance from the focus point in rim units (the rim's sideways stretch taken out). */
// (Math.sqrt, not Math.hypot: called for every thing every frame, and hypot's result is boxed, Nov 27.)
export const radial = (v: View, dx: number, dz: number): number => Math.sqrt((dx / v.rimX) ** 2 + dz * dz);
/** How far toward the horizon a point is: 0 at the focus, 1 at the rim. */
export const farOf = (v: View, dz: number): number => clamp(dz / Math.max(1, v.rim), 0, 1);
/** Things fade in over their first squares inside the rim, so nothing pops. */
export const enterOf = (v: View, dx: number, dz: number): number => clamp((v.rim - radial(v, dx, dz)) / TOWN_FEEL.enterSquares, 0, 1);
/** 0 before the far band, rising smoothly to 1 at the rim (and past it). */
export function bandOf(v: View, dx: number, dz: number): number {
  const b = TOWN_FEEL.bandStart;
  const t = clamp((radial(v, dx, dz) / v.rim - b) / (1 - b), 0, 1);
  return t * t * (3 - 2 * t);
}
/** The mix toward the sky's color: a light haze with distance (more with dawn's `mist`), then the band's dissolve. */
export function hazeMix(v: View, dx: number, dz: number, mist = 0): number {
  const base = (TOWN_FEEL.hazeNear + mist) * Math.pow(farOf(v, dz), 1.5);
  return base + (TOWN_FEEL.bandMix - base) * bandOf(v, dx, dz);
}

/**
 * Can a thing standing at (dx, dz) be drawn? Inside the rim, in front of the camera, before the curve, roughly on screen
 * (`margin` squares past either side, its foot up to `below` squares under the box: a tall thing's top still shows).
 */
export function drawable(v: View, dx: number, dz: number, margin: number, below = 3.2): boolean {
  if (radial(v, dx, dz) > v.rim || dz < -v.back + 0.6) return false;
  if (!proj(v, dx, dz, 0, tmp)) return false;
  if (tmp.x < -margin * tmp.k || tmp.x > v.W + margin * tmp.k || tmp.y > v.H + tmp.k * below) return false;
  return !pastCurve(v, dx, dz);
}

/** The horizon's y at screen x (null off its ends). */
export function rimYAt(v: View, x: number): number | null {
  const px = v.rimPx;
  const py = v.rimPy;
  for (let i = 1; i < v.rimN; i++)
    if ((px[i - 1]! - x) * (px[i]! - x) <= 0) {
      const t = (x - px[i - 1]!) / (px[i]! - px[i - 1]! || 1);
      return py[i - 1]! + t * (py[i]! - py[i - 1]!);
    }
  return null;
}

/** A drawn square's corners, far-left, far-right, near-right, near-left: (x, y) pairs in q[0..7]. */
export type Quad = Float64Array;

/**
 * Visits every ground square drawn this frame: (c, r) wrapped (-1 off the world: past the street town's north or south edge), (cu, ru)
 * unwrapped near the camera, and its corners.
 * Far rows first (the drawing order), or near rows first (`nearFirst`, for picking: a nearer square wins). The visit
 * returns true to stop.
 */
export function forEachSquare(
  v: View,
  camX: number,
  camY: number,
  nearFirst: boolean,
  visit: (c: number, r: number, cu: number, ru: number, q: Quad) => boolean | void,
): void {
  if (v.hs !== 0 || v.hc !== 1) {
    turnedSquares(v, camX, camY, nearFirst, visit);
    return;
  }
  const near = Math.floor(camY - v.back + 0.5) - 1; // the row under the camera
  const far = Math.ceil(camY + v.rim + 1);
  for (let i = 0; i <= far - near; i++) {
    const ru = nearFirst ? near + i : far - i;
    if (scanRow(v, camX, camY, ru, visit)) return;
  }
}

// Each row's far and near edges, one vertex per column boundary: x, y and whether it projected.
const MAXV = SPAN + 8;
const fx = new Float64Array(MAXV);
const fy = new Float64Array(MAXV);
const nx = new Float64Array(MAXV);
const ny = new Float64Array(MAXV);
const ok = new Uint8Array(MAXV);
const quad: Quad = new Float64Array(8);

function scanRow(v: View, camX: number, camY: number, ru: number, visit: (c: number, r: number, cu: number, ru: number, q: Quad) => boolean | void): boolean {
  const zf = ru + 0.5 - camY;
  const zn = ru - 0.5 - camY;
  if (zn > SPAN / 2 - 1 || zf < -SPAN / 2 + 1) return false;
  if (zn > v.rim) return false; // beyond the rim
  if (!proj(v, 0, zn, 0, ta)) return false;
  const kn = ta.k;
  if (ta.y - 40 > v.H && proj(v, 0, zf, 0, tb) && tb.y > v.H) return false; // below the bottom of the box
  const zc = zn <= 0 && zf >= 0 ? 0 : Math.min(Math.abs(zn), Math.abs(zf));
  const Lrim = Math.sqrt(Math.max(0, v.rim * v.rim - zc * zc)) * v.rimX + 1.5;
  const L = Math.min(SPAN / 2 - 1, (v.W / 2 + Math.abs(v.ox) + 40) / kn + 1.5, Lrim);
  const c0 = Math.floor(camX - L);
  const c1 = Math.ceil(camX + L);
  const n = c1 - c0 + 2;
  for (let i = 0; i < n; i++) {
    const dx = c0 + i - 0.5 - camX;
    const a = proj(v, dx, zf, 0, ta);
    const b = proj(v, dx, zn, 0, tb);
    ok[i] = a && b ? 1 : 0;
    fx[i] = ta.x;
    fy[i] = ta.y;
    nx[i] = tb.x;
    ny[i] = tb.y;
  }
  const r = rowI(ru);
  for (let i = 0; i < n - 1; i++) {
    if (!ok[i] || !ok[i + 1]) continue;
    // Past the curve: the ground faces away here.
    if (fy[i]! >= ny[i]! - 0.15 || fy[i + 1]! >= ny[i + 1]! - 0.15) continue;
    const xmin = Math.min(fx[i]!, fx[i + 1]!, nx[i]!, nx[i + 1]!);
    const xmax = Math.max(fx[i]!, fx[i + 1]!, nx[i]!, nx[i + 1]!);
    if (xmax < 0 || xmin > v.W || Math.min(fy[i]!, fy[i + 1]!) > v.H) continue;
    quad[0] = fx[i]!;
    quad[1] = fy[i]!;
    quad[2] = fx[i + 1]!;
    quad[3] = fy[i + 1]!;
    quad[4] = nx[i + 1]!;
    quad[5] = ny[i + 1]!;
    quad[6] = nx[i]!;
    quad[7] = ny[i]!;
    const cu = c0 + i;
    if (visit(colI(cu), r, cu, ru, quad)) return true;
  }
  return false;
}

// The turned camera's squares (the street town's, Nov 5, round 3): a grid of the corners round the focus, each square from its four.
const TG = SPAN + 2;
const gx = new Float64Array(TG * TG);
const gy = new Float64Array(TG * TG);
const gz = new Float64Array(TG * TG);
const gok = new Uint8Array(TG * TG);
const tSq = new Int32Array(SPAN * SPAN * 2);
const tDz = new Float64Array(SPAN * SPAN);
const tOrder = new Int32Array(SPAN * SPAN);
const tq = { dx: 0, dz: 0 };
/**
 * forEachSquare's way when the camera is turned off north (the street town's turn): the squares within the rim round the focus, each
 * from the corners of a grid turned into the camera's frame, its corners far left, far right, near right, near left as the nearest
 * quarter turn has them. Near first (sorted by depth) for picking; otherwise in no order (the ground's fills are by color).
 */
/** The half side of the grid of squares round the focus that the ground is drawn from (turnedSquares; the GPU's, ground-gl.ts). */
export const groundGridR = (v: View): number => Math.min(SPAN / 2 - 1, Math.ceil(v.rim * Math.max(1, v.rimX)) + 2);
function turnedSquares(v: View, camX: number, camY: number, nearFirst: boolean, visit: (c: number, r: number, cu: number, ru: number, q: Quad) => boolean | void): boolean {
  const R = groundGridR(v);
  const c0 = Math.round(camX) - R;
  const r0 = Math.round(camY) - R;
  const n = 2 * R + 1;
  // The corners: (i, j) is the south-west corner of square (c0 + i, r0 + j).
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const k = j * TG + i;
      toCam(v, c0 + i - 0.5 - camX, r0 + j - 0.5 - camY, tq);
      gok[k] = proj(v, tq.dx, tq.dz, 0, ta) ? 1 : 0;
      gx[k] = ta.x;
      gy[k] = ta.y;
      gz[k] = tq.dz;
    }
  // (Which corner is far left: the quarter the camera faces most nearly. Its corners NW, NE, SE, SW turned by that quarter.)
  const quarter = ((Math.round(v.heading / 90) % 4) + 4) % 4;
  let m = 0;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = j * TG + i;
      // (NW, NE, SE, SW.)
      const ks0 = k + TG;
      const ks1 = k + TG + 1;
      const ks2 = k + 1;
      const ks3 = k;
      if (!gok[ks0] || !gok[ks1] || !gok[ks2] || !gok[ks3]) continue;
      toCam(v, c0 + i - camX, r0 + j - camY, tq);
      if (radial(v, tq.dx, tq.dz) > v.rim + 0.75 || tq.dz < -v.back - 1) continue;
      // Past the curve: its farthest corner no higher on screen than its nearest.
      let kf = ks0;
      let kn = ks0;
      for (let e = 1; e < 4; e++) {
        const kk = e === 1 ? ks1 : e === 2 ? ks2 : ks3;
        if (gz[kk]! > gz[kf]!) kf = kk;
        if (gz[kk]! < gz[kn]!) kn = kk;
      }
      if (gy[kf]! >= gy[kn]! - 0.15) continue;
      const xmin = Math.min(gx[ks0]!, gx[ks1]!, gx[ks2]!, gx[ks3]!);
      const xmax = Math.max(gx[ks0]!, gx[ks1]!, gx[ks2]!, gx[ks3]!);
      if (xmax < 0 || xmin > v.W || Math.min(gy[ks0]!, gy[ks1]!, gy[ks2]!, gy[ks3]!) > v.H) continue;
      tSq[m * 2] = i;
      tSq[m * 2 + 1] = j;
      tDz[m] = tq.dz;
      tOrder[m] = m;
      m++;
    }
  if (nearFirst) tOrder.subarray(0, m).sort((a, b) => tDz[a]! - tDz[b]!);
  for (let o = 0; o < m; o++) {
    const s = tOrder[o]!;
    const i = tSq[s * 2]!;
    const j = tSq[s * 2 + 1]!;
    const k = j * TG + i;
    for (let e = 0; e < 4; e++) {
      const w = (e + quarter) % 4;
      const kk = w === 0 ? k + TG : w === 1 ? k + TG + 1 : w === 2 ? k + 1 : k;
      quad[e * 2] = gx[kk]!;
      quad[e * 2 + 1] = gy[kk]!;
    }
    const cu = c0 + i;
    const ru = r0 + j;
    if (visit(colI(cu), rowI(ru), cu, ru, quad)) return true;
  }
  return false;
}

/** Is (x, y) inside a convex quad? */
export function inQuad(x: number, y: number, q: Quad): boolean {
  let pos = 0;
  let neg = 0;
  for (let i = 0; i < 4; i++) {
    const ax = q[2 * i]!;
    const ay = q[2 * i + 1]!;
    const bx = q[(2 * i + 2) % 8]!;
    const by = q[(2 * i + 3) % 8]!;
    const cross = (bx - ax) * (y - ay) - (by - ay) * (x - ax);
    if (cross > 0) pos++;
    else if (cross < 0) neg++;
  }
  return pos === 0 || neg === 0;
}

/** The square under a tap at (x, y) in the box, or null (the sky, or nothing drawn there). Nearest square wins. */
export function pickSquare(v: View, camX: number, camY: number, x: number, y: number): { c: number; r: number } | null {
  const rim = rimYAt(v, x);
  if (rim !== null && y < rim) return null; // the sky, above the horizon
  let hit: { c: number; r: number } | null = null;
  forEachSquare(v, camX, camY, true, (c, r, _cu, _ru, q) => {
    if (!inQuad(x, y, q)) return false;
    // (Off the world, past the street town's north or south edge: no square.)
    if (c < 0 || r < 0) return true;
    hit = { c, r };
    return true;
  });
  return hit;
}

/** How many rows show between the bottom of the box and the horizon, straight ahead. */
export function rowsInView(v: View): number {
  let n = 0;
  for (let k = -12; k < SPAN; k++) {
    const z = 0.5 + k;
    if (z > v.rim) break;
    if (proj(v, 0, z, 0, tmp) && tmp.y < v.H) n++;
  }
  return n;
}
