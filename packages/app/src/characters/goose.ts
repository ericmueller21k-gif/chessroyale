/**
 * The Goose: a champion (champions.ts), a white goose with a very long neck, an orange beak and feet, a brown leather pilot cap with ear
 * flaps, round goggles and a short red scarf. Drawn from the side and a little from the front, looking left (at the board), light from the
 * top left, in the God King's frame (god-king.ts: 60 x 60, his feet at the bottom center).
 *
 * Only the God King's timing is his (`likeKing`: the frames' times and cues); every move is his own, and his neck does most of the acting:
 * it cranes, coils and shoots out. His goggles rest on his cap and come down for the big moves. A pose says where his body, head, wings
 * and feet are (`Pose`), and the neck is a curve drawn between body and head, so the head goes anywhere. The bolt leaves his beak's tip.
 * The `black` look is a gray goose: his feathers only.
 */
import { canvas, toGrid } from "./paint.ts";
import { lazyAnim, type Anim, type Character, type Frame, type Layer, type Part, type Speck } from "./sprite.ts";
import { GOD_KING, GOD_KING_BOX, type GodKingAnim, type KingBeat } from "./god-king.ts";
import { chromaLooks } from "./champion-chromas.ts";
import { likeKing } from "./champion-frames.ts";

export const GOOSE_PALETTE = {
  k: "#15121a", // outline
  a: "#ffffff", // feathers, light to dark (his secondary colors, the `black` look, swap these and the wings')
  b: "#e3e8f1",
  c: "#b3bdd0",
  d: "#7f8aa3",
  p: "#c6cfde", // the wings' long feathers
  P: "#93a0b8",
  q: "#5f6b85",
  r: "#ff6250", // scarf
  R: "#d8302c",
  Q: "#8c1a22",
  h: "#b98049", // the cap's leather
  H: "#8a5529",
  i: "#5f3617",
  I: "#3f220e",
  m: "#f6e8c8", // its fleece
  M: "#cdb48a",
  y: "#fff3b0", // the goggles' brass
  g: "#dfae48",
  G: "#94661f",
  t: "#c9f6ff", // their glass
  T: "#59bfe0",
  u: "#2c7fa8",
  o: "#ffb53f", // beak and feet
  O: "#f0861c",
  j: "#ad5210",
  v: "#6b1420", // his mouth
  V: "#ef6f78",
  E: "#ffffff", // eyes (white whatever his chroma)
  e: "#17131c",
  f: "#ffffff", // light: white-hot to red
  F: "#ffe9a8",
  l: "#ffab3d",
  L: "#e0512c",
  w: "#d5d9e4", // dust and the air he cuts
  W: "#8e95a8",
  s: "#4a4450", // soot
  z: "#0d0e12", // ground shadow
} as const;

/** Black: a gray goose. Everything else stays. */
export const GOOSE_BLACK = { a: "#aeb6c6", b: "#838ca0", c: "#5d667b", d: "#404759", p: "#727b90", P: "#4d5569", q: "#2f3546" } as const;

type Pt = readonly [number, number];
const { x: OX, y: OY, size: SIZE } = GOD_KING_BOX;
const rounded = (n: number) => Math.round(n);
const half = (n: number) => Math.round(n * 2) / 2;
/** A direction from an angle in degrees: 0 up, 90 to the right, -90 to the left, 180 down. */
const way = (deg: number): Pt => [Math.sin((deg * Math.PI) / 180), -Math.cos((deg * Math.PI) / 180)];
/** Deterministic noise (no trig, so every browser draws the same pixels). */
function hash(a: number, b: number): number {
  let h = Math.imul(a + 7, 374761393) ^ Math.imul(b + 13, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const PARTS: Record<string, Part> = {};
const made = new Map<string, Pt>();
/** A part painted the first time a frame draws it, and where its top left goes from its own origin. */
function part(name: string, paint: () => { part: Part; at?: Pt }): { part: string; at: Pt } {
  let at = made.get(name);
  if (!at) {
    const p = paint();
    PARTS[name] = p.part;
    made.set(name, (at = p.at ?? [0, 0]));
  }
  return { part: name, at };
}
/** Paints the pixels of a box round the origin: `ink` gives a pixel's key from its center, or nothing. */
function painted(x0: number, y0: number, x1: number, y1: number, ink: (x: number, y: number) => string | null | undefined | false): { part: Part; at: Pt } {
  const cv = canvas(x1 - x0, y1 - y0);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) cv[y - y0]![x - x0] = ink(x + 0.5, y + 0.5) || ".";
  return { part: { grid: toGrid(cv) }, at: [x0, y0] };
}
const step = (ramp: string, light: number) => ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(light * ramp.length)))]!;
const inside = (x: number, y: number, [cx, cy]: Pt, rx: number, ry = rx) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
/** How far a point is from the line a-b, and how far along it. */
function near(x: number, y: number, a: Pt, b: Pt): { d: number; t: number; dx: number; dy: number } {
  const [bx, by] = [b[0] - a[0], b[1] - a[1]];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * bx + (y - a[1]) * by) / (bx * bx + by * by || 1)));
  const [dx, dy] = [x - a[0] - t * bx, y - a[1] - t * by];
  return { d: Math.sqrt(dx * dx + dy * dy), t, dx, dy };
}

// ---- His head. Its own space: the middle of it at (0, 0), his beak to the left. `tip` turns it, his beak up.

type Eyes = "open" | "angry" | "wide" | "shut" | "hurt" | "out";
type Goggles = "up" | "down" | "askew";
/** Turns a pixel back into his own space. (The angle's sine and cosine are worked out once a part: a slow phone paints thousands of pixels.) */
const unturn = (tip: number, flip: boolean) => {
  const [s, c] = [Math.sin((tip * Math.PI) / 180), Math.cos((tip * Math.PI) / 180)];
  return (x: number, y: number): Pt => {
    const X = flip ? -x : x;
    return [X * c + y * s, -X * s + y * c];
  };
};
const turnPt = ([u, v]: Pt, tip: number, flip: boolean): Pt => {
  const [s, c] = [Math.sin((tip * Math.PI) / 180), Math.cos((tip * Math.PI) / 180)];
  const x = u * c - v * s;
  return [flip ? -x : x, u * s + v * c];
};
const R = 24;
/** A piece of his head, painted in its own space and turned. `lit`: how much a pixel faces the light, for a round of radius `r`. */
const headPiece = (tip: number, flip: boolean, ink: (u: number, v: number, lit: (c: Pt, r: number) => number) => string | null | undefined | false) => {
  const back = unturn(tip, flip);
  return painted(-R, -R, R, R, (x, y) => {
    const [u, v] = back(x, y);
    return ink(u, v, (c, r) => {
      const [cx, cy] = turnPt(c, tip, flip);
      return 0.56 - (0.34 * (x - cx)) / r - (0.38 * (y - cy)) / r;
    });
  });
};

const NEAR_EYE: Pt = [-1.4, 0.2];
const FAR_EYE: Pt = [-6.4, 0];
/** An eye's pixel, or nothing: `rx` narrower for the far one. */
function eyeInk(u: number, v: number, c: Pt, rx: number, eyes: Eyes): string | null {
  const [x, y] = [u - c[0], v - c[1]];
  if (eyes === "shut") return Math.abs(y - 0.5 + (x * x) / 9) < 0.6 && Math.abs(x) < rx ? "e" : null;
  if (eyes === "hurt") return Math.abs(Math.abs(y) - (rx - 0.2 + x) * 0.62) < 0.62 && Math.abs(x) < rx + 0.2 ? "e" : null;
  if (eyes === "out") return Math.abs(Math.abs(x) * (2.5 / rx) - Math.abs(y)) < 0.75 && Math.abs(y) < 2.6 ? "e" : null;
  // A black bead with a glint (an angry lid slants down to his beak over it); wide, white all round it.
  if (eyes === "wide") return (x / rx) ** 2 + (y / 3.2) ** 2 > 1 ? null : Math.abs(x + 0.4) < 1.1 && Math.abs(y) < 1.1 ? "e" : (x / rx) ** 2 + (y / 3.2) ** 2 > 0.62 ? "d" : "E";
  if ((x / 1.8) ** 2 + (y / 2.4) ** 2 > 1 || (eyes === "angry" && y < -0.7 - x * 0.45)) return null;
  return x > -1.1 && x < -0.1 && y > -1.6 && y < -0.6 ? "E" : "e";
}
const paintHead = (tip: number, flip: boolean, eyes: Eyes) =>
  headPiece(tip, flip, (u, v, lit) => {
    if (!inside(u, v, [0, 0], 7.7, 7.3)) return null;
    const eye = eyeInk(u, v, NEAR_EYE, 2.6, eyes) ?? (eyes === "wide" || eyes === "out" ? eyeInk(u, v, FAR_EYE, 1.7, eyes) : null);
    if (eye) return eye;
    // The cap: over his brow and down the back of his head, its fleece showing along the edge.
    const brim = -3.4 + Math.max(0, u - 1.2) * 1.5;
    if (v < brim - 1.1) return u > 0.2 && u < 1.2 ? "i" : step("IiHHh", lit([0, 0], 7.7) + 0.08);
    if (v < brim) return u < 0 ? "m" : "M";
    return step("dcbbaa", lit([0, 0], 7.7) + 0.12);
  });
/** An ear flap, hanging by `swing` degrees from straight down whatever way his head is turned. */
const paintFlap = (swing: number, [dx, dy] = way(180 - swing)) =>
  painted(-12, -12, 12, 12, (x, y) => {
    const n = near(x, y, [0, 0], [dx * 4.8, dy * 4.8]);
    if (n.d > 2.7 - 0.5 * n.t) return null;
    if (n.t > 0.93) return "M";
    return step("iHHh", 0.5 - 0.2 * n.dx - 0.12 * n.dy);
  });
/** Half his beak: the upper, or the lower dropped by `open` degrees. */
const BEAK: Pt = [-5.5, 2.6];
const TIP: Pt = [-16, 3];
const paintBeak = (tip: number, flip: boolean, open: number, lower: boolean) =>
  headPiece(tip, flip, (u0, v0) => {
    const swing = ((lower ? open * 0.75 : -open * 0.25) * Math.PI) / 180;
    const [x, y] = [u0 - BEAK[0], v0 - BEAK[1]];
    // (The lower half turns about the corner of his mouth.)
    const u = x * Math.cos(swing) - y * Math.sin(swing);
    const v = x * Math.sin(swing) + y * Math.cos(swing);
    const t = -u / 10.5;
    if (t < 0 || t > 1) return null;
    if (lower) {
      const h = 2.3 * (1 - t * t * 0.7);
      if (v < 0 || v > h) return null;
      if (open > 12 && v < 1.1) return t < 0.75 && t > 0.15 ? "V" : "v";
      return v > h - 1 ? "j" : "O";
    }
    const h = 3.6 * (1 - t) ** 0.6 + 0.9;
    if (v > 0.4 || v < -h) return null;
    if (t > 0.35 && t < 0.5 && v > -h + 1 && v < -h + 2.2) return "j"; // his nostril
    return v > -0.7 ? "O" : v < -h + 1.2 ? "o" : t > 0.85 ? "O" : "o";
  });
const LENSES: Record<Goggles, readonly [far: Pt, near: Pt]> = { up: [[-5, -6], [0.8, -6.5]], down: [[-6.6, -0.7], [-1.2, -0.5]], askew: [[-5.4, -5], [0.2, 1.6]] };
const paintLens = (tip: number, flip: boolean, on: Goggles, far: boolean, cracked: boolean) =>
  headPiece(tip, flip, (u, v) => {
    const c = LENSES[on][far ? 0 : 1];
    const [rx, ry] = far ? [2.5, 3.2] : [3.7, 3.6];
    const [x, y] = [(u - c[0]) / rx, (v - c[1]) / ry];
    const d = Math.hypot(x, y);
    if (d > 1) {
      // The strap, back round his cap.
      if (far) return null;
      const back = on === "up" ? [6.2, -3.6] : on === "down" ? [7.4, -0.6] : [7, -2];
      const n = near(u, v, c, back as unknown as Pt);
      return n.d < 1.15 && inside(u, v, [0, 0], 8.1, 7.7) ? (n.dy < 0 ? "i" : "I") : null;
    }
    if (d > 0.68) return x + y < -0.4 ? "y" : x + y < 0.7 ? "g" : "G";
    if (cracked && !far && Math.abs(x - y * 0.4 + (y > 0 ? 0.25 : -0.1)) < 0.16) return "e";
    return x + y < -0.35 ? "f" : Math.abs(x + y - 0.25) < 0.22 ? "t" : x + y > 0.6 ? "u" : "T";
  });

// ---- His neck: a curve from his chest to his head, the scarf round its foot.

const curve = (p: readonly [Pt, Pt, Pt, Pt], t: number): Pt => {
  const [a, b, c, d] = [(1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3];
  return [a * p[0][0] + b * p[1][0] + c * p[2][0] + d * p[3][0], a * p[0][1] + b * p[1][1] + c * p[2][1] + d * p[3][1]];
};
const NECK_N = 22;
/** How far along his neck his scarf goes, in pixels from his chest. */
const SCARF: Pt = [6, 10.5];
function paintNeck(p: readonly [Pt, Pt, Pt, Pt]): { neck: { part: Part; at: Pt }; scarf: { part: Part; at: Pt } } {
  const pts = Array.from({ length: NECK_N + 1 }, (_, i) => curve(p, i / NECK_N));
  const xs = pts.map((q) => q[0]);
  const ys = pts.map((q) => q[1]);
  const box = [Math.floor(Math.min(...xs)) - 8, Math.floor(Math.min(...ys)) - 8, Math.ceil(Math.max(...xs)) + 8, Math.ceil(Math.max(...ys)) + 8] as const;
  const length = pts.slice(1).reduce((n, q, i) => n + Math.hypot(q[0] - pts[i]![0], q[1] - pts[i]![1]), 0);
  // (The scarf sits where his neck leaves his chest, over the seam, as long however far the neck is stretched.)
  const [from, to] = SCARF.map((n) => n / length) as [number, number];
  // (Half his neck at its thickest, and the longest piece of it.)
  const far = 5.7 + Math.max(...pts.slice(1).map((q, i) => Math.hypot(q[0] - pts[i]![0], q[1] - pts[i]![1])));
  const paint = (scarf: boolean) =>
    painted(...box, (x, y) => {
      let best: { d: number; r: number; t: number; dx: number; dy: number } | null = null;
      for (let i = 0; i < NECK_N; i++) {
        // (A piece too far from this pixel to reach it, or one the scarf isn't round, is passed over: it's most of them.)
        if (Math.abs(x - pts[i]![0]) > far || Math.abs(y - pts[i]![1]) > far || (scarf && ((i + 1) / NECK_N < from || i / NECK_N > to))) continue;
        const n = near(x, y, pts[i]!, pts[i + 1]!);
        const t = (i + n.t) / NECK_N;
        const r = scarf ? 4.7 - 1.1 * ((t - from) / (to - from)) : 3 + 2.6 * Math.max(0, 1 - (t * length) / 13) ** 1.5;
        if (scarf && (t < from || t > to)) continue;
        if (n.d <= r && (!best || n.d / r < best.d / best.r)) best = { ...n, r, t };
      }
      if (!best) return null;
      const light = 0.6 - (0.38 * best.dx) / best.r - (0.3 * best.dy) / best.r;
      return scarf ? (Math.abs(best.t * length - 8.5) < 0.6 ? "Q" : step("QRRr", light)) : step("dcbbaa", light);
    });
  return { neck: paint(false), scarf: paint(true) };
}
/** The scarf's end, `n` long, streaming right by `lift` (hanging -8, flying 8), waving at `phase` (of 8). */
const paintTail = (n: number, lift: number, phase: number) =>
  painted(0, -16, n + 2, 18, (x, y) => {
    const t = x / n;
    const mid = -lift * t * 0.9 + Math.sin((phase / 8) * 2 * Math.PI - t * 4.5) * 2.2 * t + 2 * t * t;
    const d = y - mid;
    if (Math.abs(d) > 2 + 0.7 * t || (t > 0.86 && Math.abs(d) < 0.8)) return null;
    return t > 0.72 && t < 0.8 ? "Q" : d < -0.8 ? "r" : d < 1 ? "R" : "Q";
  });

// ---- His body, turned by `tilt` (his chest up), in its own space: the middle at (0, 0), his chest to the left.

const paintBody = (tilt: number, ruffled: boolean, back = unturn(tilt, false)) =>
  painted(-26, -22, 26, 22, (x, y) => {
    const [u, v] = back(x, y);
    const egg = (u / 15) ** 2 + ((v + (u > 0 ? u * 0.1 : 0)) / (8.8 - (u > 0 ? u * 0.16 : 0))) ** 2;
    // His tail: three short feathers, turned up.
    const tail = u > 9 && u < 22 - (Math.floor(v + 12) % 3 === 0 ? 2.5 : 0) && Math.abs(v + 1.5 + (u - 9) * 0.42) < 4.6 - (u - 9) * 0.2;
    if (egg > 1 && !tail) return ruffled && egg < 1.22 && Math.floor(u + 40) % 4 === 0 && v < 2 ? "b" : null;
    if (tail && egg > 0.92) return v + 1.5 + (u - 9) * 0.42 < 0 ? "b" : "c";
    const light = 0.62 - x / 46 - y / 25;
    // A few feathers' edges on his breast.
    if (egg < 0.7 && v > 1 && (Math.floor(u) * 2 + Math.floor(v) * 5 + 200) % 11 === 0) return "c";
    return step("dcbbaa", light);
  });
/** His wing folded along his side. */
const paintFolded = (tilt: number, ruffled: boolean, back = unturn(tilt, false)) =>
  painted(-26, -22, 28, 22, (x, y) => {
    const [u, v0] = back(x, y);
    const v = v0 + 1.5;
    const t = (u + 7) / 26;
    if (t < 0 || t > 1) return null;
    const top = -1.5 - 4 * Math.sqrt(Math.min(1, t * 5)) * (1 - t) ** 0.5;
    const low = 6.2 * Math.min(1, t * 4) ** 0.6 * (1 - t) ** 0.75 - 1.5 * t;
    if (v < top - (ruffled && Math.floor(u + 30) % 4 < 2 ? 1.6 : 0) || v > low) return null;
    // (The ruffled tufts in the wing feathers' color: as cloth, they'd move Stained Glass's panes, stained-glass.ts.)
    if (v < top) return "p";
    if (t < 0.45 || v < top + 1.6) return (Math.floor(u + 30) + Math.floor(v + 20)) % 5 === 0 ? "c" : v < 0 ? "a" : "b";
    const row = Math.floor((v + 20 + t * 3) / 2);
    return Math.abs((v + 20 + t * 3) / 2 - row) < 0.4 ? "q" : t > 0.85 ? "P" : row % 2 ? "p" : "P";
  });
/** A wing spread from his shoulder along `a` (`way`), its feathers trailing to `side` (1: clockwise). `size` 1 is its full span. */
function paintWing(a: number, side: 1 | -1, size: number): { part: Part; at: Pt } {
  const bone = 13 * size;
  const at = (deg: number, n: number): Pt => [way(deg)[0] * n, way(deg)[1] * n];
  const N = 7;
  const feathers = Array.from({ length: N }, (_, i) => {
    const t = i / (N - 1);
    const from = at(a, bone * (0.15 + 0.85 * t));
    const d = at(a + side * (88 - 76 * t), (9.5 + 6 * t) * size);
    return { from, to: [from[0] + d[0], from[1] + d[1]] as Pt };
  });
  const elbow = at(a, bone);
  const [ax, ay] = way(a);
  // (Nothing of it is farther from his shoulder than its bone, its longest feather and half a feather's width; the bone is 4 thick.)
  const span = Math.max(4 + bone, ...feathers.map((f) => Math.hypot(...f.from) + Math.hypot(f.to[0] - f.from[0], f.to[1] - f.from[1]) + 2.5));
  return painted(-34, -34, 34, 34, (x, y) => {
    if (x * x + y * y > span * span) return null;
    const n = near(x, y, [0, 0], elbow);
    if (n.d <= 4 - 1.2 * n.t) return step("cbbaa", 0.6 - n.dx * 0.12 - n.dy * 0.12);
    // (The outer feathers over the inner ones.)
    for (let i = N - 1; i >= 0; i--) {
      const f = near(x, y, feathers[i]!.from, feathers[i]!.to);
      const r = 2.5 - 0.6 * f.t;
      if (f.d > r) continue;
      if (f.d > r - 0.7 && f.dx * ax + f.dy * ay < 0) return "q";
      return f.t > 0.8 ? "P" : f.t < 0.35 ? "b" : "p";
    }
    return null;
  });
}

// ---- Legs and feet.

const paintLeg = (to: Pt) =>
  painted(-20, -20, 20, 20, (x, y) => {
    const n = near(x, y, [0, 0], to);
    return n.d <= 1.35 ? (n.dx < 0 ? "o" : "O") : null;
  });
/** A webbed foot on the ground, its toes to the left. */
const foot: Part = { grid: ["......oO.", "...oooOO.", ".ooOooOOj", "oOjoOjoOj"] };
/** The same in the air, toes down. */
const loose: Part = { grid: ["..oO.", ".ooO.", "ooOOj", "oOoOj", "o.O.j"] };
/** The same on its back, toes up. */
const upturned: Part = { grid: ["o.o.O", "oOoOj", "ooOOj", ".oOj.", ".oO.."] };

// ---- Poses.

interface WingPose {
  a: number;
  size?: number;
  /** Its feathers trail clockwise (1) or not (-1); by default down and away from him. */
  side?: 1 | -1;
}
interface Pose {
  /** His body's middle, from where it is at rest, and its tilt (his chest up). */
  x?: number;
  y?: number;
  tilt?: number;
  /** His head's middle, in his drawing space, and how far his beak is tipped up. */
  head: Pt;
  tip?: number;
  /** Looking right, over his back. */
  flip?: boolean;
  /** His neck reaches his head from behind it (1: stretched out) or from under it (0). */
  reach?: number;
  /** How far the neck bows: its S. */
  bow?: number;
  /** How far his beak is open, in degrees. */
  open?: number;
  eyes?: Eyes;
  goggles?: Goggles;
  cracked?: boolean;
  /** The ear flap's swing (0 hanging). */
  flap?: number;
  /** His near wing (on our right) and his far one, spread; folded unless given. */
  wing?: WingPose;
  far?: WingPose;
  /** The near wing drawn over his neck (a slap across). */
  over?: boolean;
  ruffled?: boolean;
  /** Where his feet are: on the ground, or in the air. */
  feet?: readonly [far: Pt, near: Pt];
  air?: boolean;
  /** His scarf's end: how high it streams, and its wave (of 8). */
  lift?: number;
  phase?: number;
  /** How battered: soot and plucked feathers, worse at each level. */
  worn?: number;
  hit?: boolean;
}
const BODY: Pt = [36, 43];
const CHEST: Pt = [-10, -2];
const SHOULDER: Pt = [-1, -4];
const FAR_SHOULDER: Pt = [-8, -4];
const HIPS: readonly [Pt, Pt] = [[-3, 6], [4, 6]];
const FEET: readonly [Pt, Pt] = [[29, 57], [39, 57]];
const SOOT: readonly (readonly Pt[])[] = [
  [[-4, -3], [-3, -3], [-3, -2], [9, -2], [10, -2]],
  [[-9, 3], [-8, 3], [-8, 4], [3, 4], [4, 4], [4, 5]],
  [[-1, 1], [0, 1], [0, 2], [12, -4], [13, -4], [-11, -1]],
];

/** Where his beak's tip is in a pose, in his drawing space. */
const beakAt = (p: Pose): Pt => {
  const [x, y] = turnPt(TIP, p.tip ?? 0, !!p.flip);
  return [rounded(p.head[0] + x), rounded(p.head[1] + y)];
};
const bodyPt = (p: Pose, q: Pt): Pt => {
  const [x, y] = turnPt(q, p.tilt ?? 0, false);
  return [BODY[0] + (p.x ?? 0) + x, BODY[1] + (p.y ?? 0) + y];
};

function figure(p: Pose): { layers: Layer[]; specks: Speck[] } {
  const tilt = rounded(p.tilt ?? 0);
  const tip = rounded(p.tip ?? 0);
  const flip = !!p.flip;
  const [hx, hy] = p.head;
  const layer = (name: string, [X, Y]: Pt, paint: () => { part: Part; at?: Pt }): Layer => {
    const m = part(name, paint);
    return { part: m.part, x: OX + rounded(X) + m.at[0], y: OY + rounded(Y) + m.at[1] };
  };
  const mid = bodyPt(p, [0, 0]);
  // The neck, from his chest: out and up, then into his head from under it or from behind.
  const chest = bodyPt(p, CHEST);
  const [jx, jy] = turnPt([1.5, 1.5], tip, flip);
  const end: Pt = [hx + jx, hy + jy];
  const long = Math.hypot(end[0] - chest[0], end[1] - chest[1]);
  const reach = p.reach ?? 0;
  const [ex, ey] = turnPt([reach, 1 - reach], tip, flip);
  const n = Math.hypot(ex, ey) || 1;
  const bow = p.bow ?? 7;
  const pull = long * 0.42;
  const rel = ([x, y]: Pt): Pt => [half(x - rounded(chest[0])), half(y - rounded(chest[1]))];
  const out: Pt = reach > 0.5 ? [(end[0] - chest[0]) * 0.4, (end[1] - chest[1]) * 0.4] : [-bow, -pull * 0.8];
  const path = [rel(chest), rel([chest[0] + out[0], chest[1] + out[1]]), rel([end[0] + (ex / n) * pull + (reach > 0.5 ? 0 : bow * 0.5), end[1] + (ey / n) * pull]), rel(end)] as const;
  const neckKey = path.flat().join(",");
  let neck: ReturnType<typeof paintNeck> | undefined;
  const neckOf = () => (neck ??= paintNeck(path));
  const knot = curve(path, Math.min(0.5, 9 / (long * 1.1)));
  const ph = (((p.phase ?? 0) % 8) + 8) % 8;
  const lift = p.lift ?? -3;
  const wing = (w: WingPose, root: Pt, dflt: 1 | -1): Layer => {
    const [a, size, side] = [rounded(w.a / 5) * 5, w.size ?? 1, w.side ?? dflt];
    return layer(`wing:${a}:${side}:${size}`, root, () => paintWing(a, side, size));
  };
  const feet = p.feet ?? FEET;
  const leg = (i: 0 | 1): Layer[] => {
    const hip = bodyPt(p, HIPS[i]).map(rounded) as unknown as Pt;
    const to: Pt = [rounded(feet[i][0]) - hip[0], rounded(feet[i][1]) - hip[1]];
    return [layer(`leg:${to}`, hip, () => paintLeg(to)), p.air ? layer("loose", [feet[i][0] - 2, feet[i][1]], () => ({ part: loose })) : layer("foot", [feet[i][0] - 7, feet[i][1] - 2], () => ({ part: foot }))];
  };
  const goggles = p.goggles ?? "up";
  const head = [rounded(hx), rounded(hy)] as const;
  const at = (name: string, paint: () => { part: Part; at: Pt }): Layer => layer(`${name}:${tip}:${flip}`, head, paint);
  const open = rounded(p.open ?? 0);
  const eyes = p.eyes ?? "open";
  const flapAt = turnPt([4.2, 1.8], tip, flip);
  const swing = rounded((p.flap ?? 0) / 10) * 10;
  const layers: Layer[] = [
    { part: part("shadow", () => ({ part: shadow() })).part, x: OX + 13, y: OY + SIZE - 2 },
    ...(p.far ? [wing(p.far, bodyPt(p, FAR_SHOULDER), -1)] : []),
    ...leg(0),
    ...leg(1),
    layer(`neck:${neckKey}`, chest, () => neckOf().neck),
    layer(`body:${tilt}:${!!p.ruffled}`, mid, () => paintBody(tilt, !!p.ruffled)),
    ...(p.wing ? (p.over ? [] : [wing(p.wing, bodyPt(p, SHOULDER), 1)]) : [layer(`folded:${tilt}:${!!p.ruffled}`, mid, () => paintFolded(tilt, !!p.ruffled))]),
    layer(`tail:13:${lift}:${ph}`, [chest[0] + knot[0] + 3, chest[1] + knot[1]], () => paintTail(13, lift, ph)),
    layer(`scarf:${neckKey}`, chest, () => neckOf().scarf),
    at(`beak:low:${open}`, () => paintBeak(tip, flip, open, true)),
    at(`beak:top:${open}`, () => paintBeak(tip, flip, open, false)),
    at(`head:${eyes}`, () => paintHead(tip, flip, eyes)),
    at(`lens:far:${goggles}`, () => paintLens(tip, flip, goggles, true, false)),
    at(`lens:near:${goggles}:${!!p.cracked}`, () => paintLens(tip, flip, goggles, false, !!p.cracked)),
    layer(`flap:${swing}`, [hx + flapAt[0], hy + flapAt[1]], () => paintFlap(swing)),
    ...(p.wing && p.over ? [wing(p.wing, bodyPt(p, SHOULDER), 1)] : []),
  ];
  const specks = SOOT.slice(0, p.worn ?? 0).flatMap((spots) => spots.map((q) => speck(...bodyPt(p, q), "s")));
  return { layers, specks };
}
const shadow = (): Part => ({ ...painted(0, 0, 34, 3, (x, y) => inside(x, y, [17, 1.5], 17, 1.5) && "z").part, outline: false });

// ---- What flies off him, as specks.

const speck = (x: number, y: number, k: string): Speck => [OX + rounded(x), OY + rounded(y), k];
/** Feathers floating off `at`: `n` of them, `t` from 0 (just loose) to 1 (settling), out to `d` away. */
const feathers = ([x, y]: Pt, n: number, t: number, d: number, seed: number): Speck[] =>
  Array.from({ length: n }, (_, j) => {
    const [ux, uy] = way((j * 360) / n + hash(seed, j) * 50);
    const r = d * (0.4 + 0.6 * hash(seed + 1, j)) * Math.sqrt(0.15 + 0.85 * t);
    const [X, Y] = [x + ux * r, Math.min(56, y + uy * r * 0.8 + 9 * t * t)];
    const s = hash(seed + 2, j) < 0.5 ? 1 : -1;
    // (A curl, its quill at one end.)
    return ([[-2, -2, "a"], [-1, -2, "a"], [-2, -1, "b"], [-1, -1, "a"], [0, -1, "a"], [-1, 0, "c"], [0, 0, "b"], [1, 0, "b"], [1, 1, "d"], [2, 1, "d"]] as const).map(([dx, dy, k]) => speck(X + s * dx, Y + dy, k));
  }).flat();
/** A star of light, `r` long. */
const star = ([x, y]: Pt, r: number, turn = 0): Speck[] =>
  Array.from({ length: 8 }, (_, j) => {
    const [ux, uy] = way(j * 45 + turn);
    return Array.from({ length: Math.floor(j % 2 ? r * 0.6 : r) }, (_, d) => speck(x + ux * (d + 1), y + uy * (d + 1), d < r * 0.35 ? "f" : d < r * 0.7 ? "F" : "l"));
  }).flat();
/** His quack: arcs out from his open beak, along the way it points. */
function quack(p: Pose, i: number, n = 2, aim = p.tip ?? 0): Speck[] {
  const [x, y] = beakAt(p);
  const deg = p.flip ? 90 - aim : aim - 90;
  return Array.from({ length: n }, (_, k) => {
    const r = 5 + k * 4 + (i % 2) * 2;
    return Array.from({ length: 2 * r + 1 }, (_, j) => {
      const [ux, uy] = way(deg + ((j - r) / r) * 34);
      return speck(x + ux * r, y + uy * r, k ? "F" : "f");
    });
  }).flat();
}
/** The air his wing or his beak cuts: a crescent about `c`, from one angle to another; `fade` breaks it up. */
function cut([cx, cy]: Pt, r: number, from: number, to: number, fade: boolean): Speck[] {
  const n = Math.ceil((Math.abs(to - from) * Math.PI * r) / 180);
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const [ux, uy] = way(from + (to - from) * t);
    const thick = rounded(4.6 * t ** 0.7 * Math.min(1, (1.08 - t) * 5));
    return Array.from({ length: thick }, (_, d) => (fade && (i + d) % 2 ? [] : [speck(cx + ux * (r - d), cy + uy * (r - d), "fFlL"[fade ? Math.min(3, d + 2) : Math.min(3, d)]!)])).flat();
  }).flat();
}
/** Dust round his feet, `t` from 0 (thick) to 1 (gone). */
const dust = (t: number, seed: number): Speck[] =>
  Array.from({ length: 10 }, (_, j) => {
    const side = j % 2 ? 1 : -1;
    const r = (4.4 - (j >> 1) * 0.5) * (1 - 0.5 * t);
    const [cx, cy] = [33 + side * (9 + (j >> 1) * 3.4 + 6 * t + hash(seed, j) * 3), 58 - r - hash(seed + 1, j) * 5 * t];
    const out: Speck[] = [];
    for (let y = rounded(cy - r); y <= Math.min(58, cy + r); y++)
      for (let x = rounded(cx - r); x <= cx + r; x++) if (inside(x, y, [cx, cy], r) && !(t > 0.45 && (x + y) % 2)) out.push(speck(x, y, x - cx + y - cy < 0 ? "w" : "W"));
    return out;
  }).flat();
/** Stars going round his head. */
const dizzy = ([x, y]: Pt, i: number): Speck[] =>
  [0, 1, 2].flatMap((j) => {
    const a = ((i * 40 + j * 120) * Math.PI) / 180;
    const [X, Y] = [x + Math.cos(a) * 11, y - 9 + Math.sin(a) * 3];
    return [speck(X, Y, "f"), speck(X - 1, Y, "F"), speck(X + 1, Y, "F"), speck(X, Y - 1, "F"), speck(X, Y + 1, "F")];
  });

// ---- Frames.

/** A blow landing: he flashes red-white. */
const FLASH: Record<string, string> = { a: "#ffffff", b: "#ffd9d2", c: "#ff9e8f", d: "#c8453b", p: "#ffd9d2", P: "#ff9e8f", q: "#c8453b" };
type Drawn = Omit<Frame, "ms" | "cue">;
function draw(p: Pose, extra: readonly Speck[] = []): Drawn {
  const { layers, specks } = figure(p);
  // (Nothing flies off under the ground.)
  return { layers, specks: [...specks, ...extra].filter(([, y]) => y < OY + SIZE), pal: p.hit ? FLASH : {} };
}

/** Standing by. */
const READY: Pose = { head: [15, 11] };
/**
 * Up on his toes, beating his wings, his neck as tall as it goes and his goggles down. His highest pixel is just under the clock on a phone,
 * which sits right above him there: a raised head any higher hid the time.
 */
const UP: Pose = { y: 5, x: 1, tilt: 36, head: [16, 8], tip: 52, reach: 1, goggles: "down", eyes: "angry", feet: [[27, 57], [37, 57]], lift: -4, flap: 10 };
/** The bolt: his whole neck thrown out at the board. */
const THRUST: Pose = { x: -6, y: 1, tilt: 24, head: [-5, 5], tip: 45, reach: 1, goggles: "down", eyes: "angry", open: 34, wing: { a: 60 }, far: { a: 20, side: 1 }, feet: [[22, 57], [42, 57]], lift: 5, flap: 50 };
/** Coiled for it: his neck drawn back in a deep S. */
const COIL: Pose = { x: 4, y: 2, tilt: 6, head: [30, 20], tip: 12, bow: 20, goggles: "down", eyes: "angry", wing: { a: 40, size: 0.9 }, far: { a: -20, size: 0.8 }, lift: 2 };
/** Wings wide over the square, honking at the blows. */
const DEFY: Pose = { y: 0, x: 1, tilt: 22, head: [18, 11], tip: 8, goggles: "down", eyes: "angry", open: 36, wing: { a: 62 }, far: { a: -62 }, feet: [[26, 57], [42, 57]], lift: 2 };
/** Landed hard and flat: a squashed goose. */
const SPLAT: Pose = { y: 6, head: [14, 34], tip: -6, bow: 12, goggles: "down", eyes: "wide", wing: { a: 75, size: 0.92 }, far: { a: -75, size: 0.92 }, feet: [[22, 57], [46, 57]], lift: 8, flap: 40 };

const like = (name: GodKingAnim, frame: (b: KingBeat, i: number, k: number) => Drawn, split?: (i: number) => number) => likeKing(name, frame, split);
/** His wings beating: the angles at each of 4 beats, up to down. */
const BEAT = [20, 55, 95, 60] as const;
const beating = (i: number, size = 1): Pick<Pose, "wing" | "far"> => ({ wing: { a: BEAT[i % 4]!, size }, far: { a: -BEAT[i % 4]!, size } });

/**
 * Standing by, 24 beats: he bobs, blinks, cranes his neck down at the board for a good look, snaps back up, looks over his shoulder,
 * and shakes out his wings with a little waddle.
 */
function idleFrame(i: number): Drawn {
  const bob = [0, 0, 1, 1, 1, 0][i % 6]!;
  const base: Pose = { ...READY, y: bob, head: [15, 11 + bob], phase: Math.floor(i / 3), eyes: i === 4 || i === 15 ? "shut" : "open", flap: bob * 10 };
  if (i >= 6 && i <= 11) {
    // Down at the board, his beak nearly on it, and one honk at it.
    const [head, tip] = ([[[13, 13], -8], [[11, 20], -14], [[10, 25], -18], [[10, 26], -14], [[10, 25], -16], [[14, 9], 6]] as const)[i - 6]!;
    return draw({ ...base, head, tip, bow: 9, tilt: i < 11 ? -4 : 2, open: i === 9 ? 26 : 0, eyes: i === 9 ? "angry" : i === 11 ? "wide" : "open", flap: i === 11 ? 40 : -10 });
  }
  if (i === 12) return draw({ ...base, head: [16, 10], eyes: "wide" });
  if (i >= 16 && i <= 18) return draw({ ...base, head: [20, 11 + bob], flip: true, bow: 5 });
  if (i >= 20 && i <= 22) {
    // A shake and a waddle.
    const s = i % 2 ? 1 : -1;
    return draw({ ...base, x: s, ruffled: true, head: [15 - s * 2, 12], tip: s * 10, eyes: "shut", flap: s * 40, tilt: s * 4, feet: s > 0 ? [[29, 55], [39, 57]] : [[29, 57], [39, 55]] }, i === 21 ? feathers([40, 34], 2, 0.4, 12, 3) : []);
  }
  return draw(base);
}
/** Up on his toes with his neck tall: `j` counts his wings' beats. */
const hover = (j: number, p: Partial<Pose> = {}): Pose => {
  const lift = [0, 1, -1, -1][j % 4]!;
  return { ...UP, y: UP.y! + lift, phase: j, ...beating(j, 0.74), ...p };
};

/** Fallen: flat on his back, his feet in the air, his neck laid out along the ground and his tongue out; one foot still twitches. */
function fallenFrame(i: number): Drawn {
  const twitch = i % 6 === 2 || i % 6 === 3 ? 1 : 0;
  const p: Pose = { x: 2, y: 8, head: [10, 50], tip: 180, flip: true, reach: 1, open: 24, eyes: "out", goggles: "askew", cracked: true, wing: { a: 95, size: 0.75, side: -1 }, worn: 3, flap: 80, lift: -2, phase: twitch };
  const { layers, specks } = figure(p);
  const mid: Pt = [BODY[0] + p.x!, BODY[1] + p.y!];
  // (His legs, up: the figure's own stand on the ground.)
  const legs = ([[-4, 0], [5, twitch]] as const).flatMap(([dx, up]): Layer[] => {
    const l = part(`leg:0,-9`, () => paintLeg([0, -9]));
    return [
      { part: l.part, x: OX + mid[0] + dx + l.at[0], y: OY + mid[1] - 6 - up + l.at[1] },
      { part: part("upturned", () => ({ part: upturned })).part, x: OX + mid[0] + dx - 2, y: OY + mid[1] - 20 - up },
    ];
  });
  const upright = layers.filter((l) => !/^(leg|foot|loose|tail)/.test(l.part));
  const wing = upright.findIndex((l) => l.part.startsWith("wing"));
  const body = upright.findIndex((l) => l.part.startsWith("body"));
  // (His wing spread under him, his feet over it.)
  return { layers: [upright[0]!, upright[wing]!, ...legs, ...upright.slice(body).filter((l) => l !== upright[wing])], specks: [...specks, ...feathers([30, 34 + (i % 6) * 3], 2, 0.5, 14, 9), ...feathers([30, 56], 4, 0.6, 24, 12)] };
}

/** His Last Stand, by the King's beats: the dive, the crash, wings wide and honking under the blows, reeling, and down. */
function lastStandFrame(b: KingBeat, i: number): Drawn {
  if (b.fallen !== undefined) return fallenFrame(b.fallen);
  const worn = b.cracks ?? 0;
  if (i === 0) return draw({ ...THRUST, x: 0, y: -6, tilt: -20, head: [6, 40], tip: -50, eyes: "wide", wing: { a: 30 }, far: { a: -10 }, feet: [[44, 34], [50, 36]], air: true, lift: 8 });
  if (b.arm === "plant" && b.flame !== "dim") return b.crouch === 4 ? draw(SPLAT, [...dust(0.2, 3), ...feathers([32, 40], 8, 0.4, 24, 2)]) : draw({ ...SPLAT, y: 3, head: [15, 20], ...beating(1) }, [...dust(0.7, 3), ...feathers([32, 40], 8, 0.8, 30, 2)]);
  if (b.arm === "guard") {
    const tired = b.flame === "dim";
    const s = hash(i, 5) - 0.5;
    if (b.hit) return draw({ ...DEFY, y: 3, hit: true, worn, head: [18 + s * 14, 15 + s * 4], tip: s * 50, eyes: "hurt", open: 44, wing: { a: 80, size: 0.8 }, far: { a: -80, size: 0.8 }, goggles: tired ? "askew" : "down", cracked: worn > 1, flap: s * 160, phase: i }, [...star([28 + s * 34, 30 + hash(i, 6) * 18], 5, i * 20), ...feathers([32, 34], 3, 0.5, 26, i)]);
    // Between them (and before the first): flapping, his neck weaving, a honk every few beats.
    const weave = Math.sin(i * 0.9);
    const p: Pose = { ...DEFY, worn, y: tired ? 3 : 0, head: [18 + weave * 5, (tired ? 17 : 10) + Math.abs(weave) * 2], tip: 8 - weave * 12, open: i % 4 < 2 ? 40 : 8, wing: { a: (tired ? 95 : 55) + (i % 3) * 10, size: 0.8 }, far: { a: -(tired ? 95 : 55) - (i % 3) * 10, size: 0.8 }, goggles: tired ? "askew" : "down", cracked: worn > 1, eyes: "angry", phase: i, flap: weave * 30 };
    return draw(p, i % 4 < 2 && !b.cracks && b.wave !== undefined ? quack(p, i) : b.wave === undefined ? feathers([32, 38], 3, 0.9, 28, i - 1) : []);
  }
  const spent: Pose = { ...READY, y: 4, worn: 3, goggles: "askew", cracked: true, eyes: "hurt", lift: -7, ruffled: true };
  // Down on his seat, his neck going like a rope.
  if (b.arm === "plant") return b.eyes === "out" ? draw({ ...spent, y: 8, tilt: 14, head: [6, 45], tip: -30, bow: 26, eyes: "out", open: 20, feet: [[24, 57], [44, 57]] }, feathers([30, 40], 4, 0.6, 24, 7)) : draw({ ...spent, y: 7, tilt: 10, head: [12, 25], tip: 24, bow: 18, eyes: "out", open: 14, feet: [[24, 57], [44, 57]] }, dizzy([12, 25], i));
  // Reeling: his head swings round on his neck, his feet all over.
  const dx = b.dx ?? 0;
  return draw({ ...spent, x: dx, head: [18 + dx * 5, 16 + (b.bob ?? 0) * 2], tip: dx * 12, bow: 9 - dx * 4, open: 12, eyes: i % 2 ? "out" : "hurt", feet: [[29 + dx, 57], [39 - dx * 2, 57]], flap: dx * 30 }, dizzy([18 + dx * 5, 16], i));
}

/** No charges left: his beak goes up and his head turns away, eyes shut, with one offended huff (400 ms, the God King's shake's). */
const cant = lazyAnim((): Anim => ({
  loop: false,
  frames: [
    { ms: 60, ...draw({ ...READY, eyes: "wide", head: [16, 9], open: 18, flap: 20 }) },
    { ms: 70, ...draw({ ...READY, eyes: "shut", head: [20, 7], tip: 26, flip: true, bow: 5, ruffled: true, flap: -30 }) },
    { ms: 90, ...draw({ ...READY, eyes: "shut", head: [22, 7], tip: 30, flip: true, bow: 5, ruffled: true, flap: -10 }, feathers([40, 34], 2, 0.3, 12, 4)) },
    { ms: 90, ...draw({ ...READY, eyes: "shut", head: [21, 8], tip: 26, flip: true, bow: 5 }, feathers([40, 34], 2, 0.7, 12, 4)) },
    { ms: 90, ...draw({ ...READY, head: [18, 10], tip: 8, flip: true, bow: 5 }) },
  ],
}));

const ANIMS: Record<GodKingAnim, ReturnType<typeof likeKing>> & { cant: Anim } = {
  cant,
  idle: like("idle", (_, i) => idleFrame(i)),
  // In to land: wings back, feet first, a skid, and he folds up.
  appear: like("appear", (_, i) => [draw({ ...DEFY, y: -3, tilt: 34, head: [20, 9], eyes: "wide", wing: { a: 20 }, far: { a: -20 }, feet: [[20, 55], [31, 56]], lift: 8 }, [...dust(0.1, 1), ...feathers([34, 30], 6, 0.3, 24, 1)]), draw({ ...DEFY, y: 2, tilt: 14, head: [16, 15], open: 0, wing: { a: 70, size: 0.92 }, far: { a: -70, size: 0.92 } }, [...dust(0.5, 1), ...feathers([34, 30], 6, 0.6, 28, 1)]), draw({ ...READY, y: 1, head: [18, 11], ruffled: true, lift: 2 }, [...dust(0.9, 1), ...feathers([34, 30], 6, 0.9, 30, 1)])][i]!),
  // His head ducks into his goggles, and his neck shoots up.
  raise: like("raise", (_, i, k) => {
    if (i === 0) return draw({ ...READY, y: 3, head: [22, 26], tip: -10, bow: 18, goggles: "down", eyes: "angry", wing: { a: 100, size: 0.9 }, far: { a: -100, size: 0.9 }, flap: -30 }, star([18, 24], 5, 20));
    if (i === 1) return draw(hover(0, { head: [16, 13], open: 20 }), dust(0.6, 5));
    const p = hover(k + 1, { open: 44 });
    return draw(p, quack(p, k, 1, -12));
  }, (i) => (i === 2 ? 2 : 1)),
  // Up on his toes, honking.
  raised: like("raised", (_, i, k) => {
    const j = i * 2 + k;
    const p = hover(j, { open: j % 4 < 2 ? 42 : 10 });
    return draw(p, j % 4 < 2 ? quack(p, j, 1, -12) : j % 6 === 3 ? feathers([34, 30], 2, 0.6, 24, j) : []);
  }, () => 2),
  // The bolt: coiled, then all of his neck at once, and it springs back.
  point: like("point", (_, i, k) => {
    if (i === 0) return draw(COIL);
    if (i < 3) return draw({ ...THRUST, phase: i + k, open: i === 1 ? 46 : 34 }, [...star(beakAt(THRUST), i === 1 ? 6 : 8 - 2 * k, k * 22), ...feathers([36, 34], 4, i === 1 ? 0.2 : 0.5 + 0.3 * k, 24, 4)]);
    // (A spring: it wobbles as it comes home.)
    if (i === 3) return draw({ ...THRUST, x: -3, tilt: 14, open: 0, head: k ? [7, 14] : [2, 7], tip: k ? 10 : 34, reach: k ? 0 : 0.8, bow: k ? 16 : 7, eyes: "wide" });
    return draw(hover(2));
  }, (i) => (i === 2 || i === 3 ? 2 : 1)),
  // A jab, a slap with his wing, a jab back up, a slap the other way.
  slash: like("slash", (_, i, k) => {
    if (i === 0) return draw(COIL);
    const jab: Pose = { ...THRUST, head: [-3, 20], tip: 4, open: 0, wing: { a: 40 } };
    if (i === 1) return draw(jab, [...cut([24, 28], 45, -42, -84, false), ...star([-20, 24], 5)]);
    if (i === 2 && !k) return draw({ ...COIL, x: -4, tilt: 10, head: [22, 12], tip: 10, wing: { a: -75, side: -1, size: 1.15 }, far: { a: 30 }, over: true }, cut([32, 36], 38, 10, -84, false));
    if (i === 2) return draw({ ...jab, head: [-2, 30], tip: -14 }, [...cut([24, 30], 42, -60, -112, false), ...feathers([20, 36], 3, 0.4, 20, 6)]);
    if (i === 3) return draw({ ...COIL, x: -3, tilt: 16, head: [20, 10], tip: 20, wing: { a: k ? 30 : -30, side: k ? 1 : -1, size: 1.1 }, far: { a: -50 }, over: !k, open: 30 }, k ? [] : cut([32, 36], 36, -110, -30, true));
    return draw(hover(2));
  }, (i) => (i === 2 || i === 3 ? 2 : 1)),
  // Down he comes, up go his goggles, and he shakes his feathers flat.
  lower: like("lower", (_, i, k) => (i ? draw({ ...READY, y: 1, head: [18, 13], ruffled: true, lift: 0 }) : draw({ ...READY, y: k ? 2 : -2, tilt: 10, head: [15, k ? 13 : 4], tip: k ? 0 : 30, goggles: k ? "up" : "down", eyes: k ? "shut" : "angry", ...beating(k + 1, 0.92), lift: 6 })), (i) => (i ? 1 : 2)),
  // A crouch with his neck folded away, a run-up of one step, and off.
  leap: like("leap", (_, i, k) => {
    if (i === 0) return draw({ ...COIL, x: 0, y: 5, head: [24, 28], bow: 22, wing: { a: 20 }, far: { a: -20 }, eyes: "wide" });
    if (i === 1) return draw({ ...UP, x: -3, y: -6, tilt: 28, head: [4, 2], tip: 50, air: true, lift: -6, flap: 20, open: 40, wing: { a: 100 }, far: { a: -100 }, feet: [[40, 51], [47, 50]] }, [...dust(0.5, 6), ...feathers([36, 48], 5, 0.4, 20, 6)]);
    return draw({ ...UP, x: -2, y: -12 - k, tilt: 24, head: [8, -7 - k], tip: 45, air: true, lift: -6, flap: 20, eyes: "wide", open: k % 2 ? 10 : 36, ...beating(k + 2, 0.94), feet: [[42, 43], [49, 42]], phase: k });
  }, (i) => (i === 2 ? 4 : 1)),
  lastStand: like("lastStand", lastStandFrame),
  lastStandAttacked: like("lastStandAttacked", lastStandFrame),
  fallen: like("fallen", (_, i) => fallenFrame(i)),
  // His head comes up first, like a periscope, looks both ways, and hauls the rest of him after it.
  rise: like("rise", (_, i, k) => {
    if (i === 0) return fallenFrame(0);
    if (i === 1) return draw({ ...READY, y: 8, x: 2, worn: 2, head: [18, k ? 14 : 30], flip: !!k, goggles: "askew", cracked: true, eyes: "wide", feet: [[24, 57], [46, 57]], bow: 3 });
    if (i === 2) return draw({ ...READY, y: 5, x: 1, worn: 1, head: [18, k ? 20 : 10], goggles: k ? "down" : "askew", eyes: k ? "angry" : "wide", bow: k ? 14 : 4, wing: { a: 100, size: 0.94 }, far: { a: -100, size: 0.94 }, feet: [[24, 57], [44, 57]] }, k ? star([14, 18], 5, 20) : []);
    if (i === 3) return draw({ ...DEFY, y: 1 - k, worn: k ? 0 : 1, head: [17, 12 - 2 * k], ...beating(k, 0.9), ruffled: true }, feathers([34, 36], 6, 0.3 + 0.4 * k, 28, 8));
    const p = hover(k, { open: k % 4 < 3 ? 44 : 12 });
    return draw(p, quack(p, k));
  }, (i) => (i === 0 ? 1 : i === 4 ? 4 : 2)),
  // His portraits: goggles down, wings up, mid-honk; and battle-worn, a lens cracked and his feathers on end.
  portrait: like("portrait", () => draw({ ...DEFY, tilt: 26, head: [22, 13], tip: 10, open: 40, wing: { a: 35 }, far: { a: -40 }, lift: 6, phase: 2 })),
  portraitHurt: like("portraitHurt", () => draw({ ...READY, y: -7, x: 3, tilt: 28, worn: 3, head: [16, 12], tip: -8, bow: 14, goggles: "askew", cracked: true, eyes: "hurt", ruffled: true, open: 10, wing: { a: 25, size: 0.85 }, lift: -5, phase: 3 }, feathers([34, 12], 3, 0.6, 14, 5))),
};

export const GOOSE: Character = {
  id: "goose",
  boss: true,
  name: "The Goose",
  w: GOD_KING.w,
  h: GOD_KING.h,
  foot: GOD_KING.foot,
  palette: GOOSE_PALETTE,
  halo: "#3a3f52",
  // A chroma: his feathers in its color, his wings' long ones in its deep one, his scarf in its partner's. His cap stays leather. In Stained Glass his wings are glass too.
  looks: { black: GOOSE_BLACK, ...chromaLooks(({ cloth: [a, b, c, d], cloak: [p, P, q], trim: [r, R, Q], glass }) => ({ a, b, c, d, p, P, q, r, R, Q, ...(glass && { p: glass[1], P: glass[2], q: glass[3] }) })) },
  parts: PARTS,
  anims: ANIMS,
};

/** Where his beak's tip is, from the top-left of his square, in squares: thrown out, and straight up (KING_TIP). */
const inSquares = ([x, y]: Pt): Pt => [x / SIZE, y / SIZE];
export const GOOSE_TIP = { point: inSquares(beakAt(THRUST)), raised: inSquares(beakAt(UP)) };
/** The part of him his banners show: his head, his goggles and the wings behind them. */
export const GOOSE_PORTRAIT = { x: OX - 2, y: OY - 2, w: 50, h: 37 } as const;
