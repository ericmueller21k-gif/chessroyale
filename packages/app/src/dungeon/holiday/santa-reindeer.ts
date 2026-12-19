/**
 * The two reindeer that pull Santa's sleigh in the Ultimate Sleigh Ride (Eric, Dec 18: "it's got to have reindeer ... 2 reindeer next
 * to each other that pull it"). Side on, facing our right, as the sleigh does (santa-sleigh-art.ts). The far one runs a little ahead
 * and higher, a shade darker. Both have dark noses.
 *
 * Frame 96 x 98; the near one's hooves on the ground at y = 95. `stand` (as the sleigh waits) and `gallop` (three frames: legs out,
 * legs under, the two a beat apart). Made the first time they're read (lazyAnim), and drawn ahead with his other powers'.
 */
import type { Character, Frame } from "../../characters/sprite.ts";
import { lazyAnim } from "../../characters/sprite.ts";
import { kit, lit, type Cv } from "./minions/kit.ts";

const W = 96;
const H = 98;
const GROUND = 95;
/** Every measure of a reindeer below is times this (drawn first at a smaller size; Santa's own are full grown). */
const Z = 1.25;
const NEAR_X = 30;
const K = kit(W, H);
export const TEAM_GROUND = GROUND;
/** The far reindeer's place from the near one's. */
export const FAR_DX = 14;
export const FAR_DY = -6;

const PALETTE: Record<string, string> = {
  k: "#3a2616",
  // The coat (the little reindeer's): lit, fawn, its shade, the deep shade; cream for the muzzle, chest, belly and tail.
  F: "#e0b07a",
  f: "#c8935a",
  d: "#a87644",
  D: "#8a5d34",
  E: "#6f4a2a",
  c: "#fff0d8",
  C: "#ecd3ae",
  B: "#cdb48e",
  // Hooves and antlers; the eye and its glint; the nose.
  h: "#4a3020",
  a: "#8a6238",
  A: "#b08a56",
  e: "#22140c",
  x: "#ffffff",
  n: "#3a2418",
  N: "#8a6a58",
  // The harness: red, its light, its shade; gold bells.
  r: "#d62b30",
  R: "#f4594c",
  q: "#aa1b28",
  g: "#f7c945",
  G: "#bf8a1f",
};

/** The far reindeer's colors: each a shade down. */
const FAR: Record<string, string> = { F: "f", f: "d", d: "D", D: "E", c: "C", C: "B", A: "a", a: "D", r: "q", R: "r", g: "G" };

type Gait = "stand" | "reach" | "gather";
type XY = readonly [number, number];

/** A leg: hip, knee and hoof, a thin limb with a dark hoof. */
type Pen = Pick<typeof K, "oval" | "line" | "box" | "put">;
function leg(P: Pen, c: Cv, hip: XY, knee: XY, hoof: XY, key: string): void {
  const seg = (a: XY, b: XY, r: number) => {
    const n = Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), 1));
    for (let i = 0; i <= n; i++) P.oval(c, a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n, r, r, () => key);
  };
  seg(hip, knee, 1.7);
  seg(knee, hoof, 1.05);
  P.box(c, Math.round(hoof[0]) - 1, Math.round(hoof[1]) - 1, Math.round(hoof[0]) + 1, Math.round(hoof[1]), "h");
}

/** One reindeer, its body's middle `bx`, its hooves' ground `g`: canvases back to front. */
function deer(bx: number, g: number, gait: Gait, far: boolean): Cv[] {
  const X = (x: number) => bx + (x - bx) * Z;
  const Y = (y: number) => g + (y - g) * Z;
  const K0 = K;
  // The kit, every place and size times Z about the hooves' ground under the body's middle.
  const P: Pen = {
    oval: (c, cx, cy, rx, ry, key) => K0.oval(c, X(cx), Y(cy), rx * Z, ry * Z, key),
    line: (c, x0, y0, x1, y1, k) => K0.line(c, X(x0), Y(y0), X(x1), Y(y1), k),
    box: (c, x0, y0, x1, y1, k) => K0.box(c, Math.round(X(x0)), Math.round(Y(y0)), Math.round(X(x1 + 1)) - 1, Math.round(Y(y1 + 1)) - 1, k),
    put: (c, x, y, k) => K0.box(c, Math.round(X(x)), Math.round(Y(y)), Math.max(Math.round(X(x)), Math.round(X(x + 1)) - 1), Math.max(Math.round(Y(y)), Math.round(Y(y + 1)) - 1), k),
  };
  const m = (k: string) => (far ? FAR[k] ?? k : k);
  const coat = (u: number, v: number) => m(lit("F", "f", "d")(u, v));
  const run = gait !== "stand";
  const by = g - 27 - (run ? 2 : 0);
  const at = (dx: number, dy: number): XY => [bx + dx, by + dy];

  // Where each leg goes: [hip, knee, hoof] for the hind and the fore, the near pair and the far pair (a little ahead).
  const legs: Record<Gait, { hind: [XY, XY, XY]; fore: [XY, XY, XY]; hind2: [XY, XY, XY]; fore2: [XY, XY, XY] }> = {
    stand: {
      hind: [at(-11, 3), at(-12, 14), at(-11, 26)],
      fore: [at(10, 4), at(10, 15), at(10, 26)],
      hind2: [at(-7, 3), at(-8, 14), at(-7, 26)],
      fore2: [at(14, 4), at(14, 15), at(14, 26)],
    },
    reach: {
      hind: [at(-11, 2), at(-17, 10), at(-23, 19)],
      fore: [at(11, 3), at(18, 9), at(25, 15)],
      hind2: [at(-9, 2), at(-14, 12), at(-18, 22)],
      fore2: [at(13, 3), at(19, 12), at(22, 20)],
    },
    gather: {
      hind: [at(-10, 3), at(-6, 13), at(0, 21)],
      fore: [at(10, 4), at(13, 13), at(6, 19)],
      hind2: [at(-8, 3), at(-2, 12), at(5, 19)],
      fore2: [at(12, 4), at(16, 12), at(11, 20)],
    },
  };
  const L = legs[gait];

  // The legs on its far side, behind the body, a shade darker.
  const back = K0.cv();
  leg(P, back, ...L.hind2, m("d"));
  leg(P, back, ...L.fore2, m("d"));

  // The tail: a cream tuft, up in a gallop.
  const tail = K0.cv();
  P.oval(tail, bx - 17, by - 3 - (run ? 3 : 0), 2.8, 2.8, (u, v) => m(u + v > 0.3 ? "C" : "c"));

  // The head's place: up as it stands, out ahead in a gallop.
  const hx = bx + 23 + (run ? 2 : 0);
  const hy = by - 19 + (run ? 3 : 0);

  // The antlers, behind the head: a beam swept back with three tines, and the far side's beside it.
  const antlers = K0.cv();
  const antler = (dx: number, dy: number, key: string, full: boolean) => {
    const pts: [number, number, number, number][] = [
      [-2, -4, -6, -11],
      [-6, -11, -5, -18],
      [-5, -18, -1, -22],
      [-6, -11, -11, -14],
      ...(full ? ([[-5, -18, -10, -21], [-2, -5, 3, -9]] as [number, number, number, number][]) : []),
    ];
    for (const [x0, y0, x1, y1] of pts) P.line(antlers, hx + dx + x0, hy + dy + y0, hx + dx + x1, hy + dy + y1, key);
  };
  antler(4, -1, m("a"), false);
  antler(0, 0, m("A"), true);

  // The body: a long barrel with a deep chest and a round rump, a cream belly, the neck up to the head with its pale mane, and the
  // near legs.
  const body = K0.cv();
  leg(P, body, ...L.hind, m("f"));
  leg(P, body, ...L.fore, m("f"));
  P.oval(body, bx - 9, by - 1, 8, 8.6, coat);
  P.oval(body, bx + 9, by, 8, 9, coat);
  P.oval(body, bx, by, 15, 8, (u, v) => (v > 0.55 && Math.abs(u) < 0.75 ? m(v > 0.82 ? "C" : "c") : coat(u, v)));
  const nx = hx - 4;
  const ny = hy + 5;
  for (let i = 0; i <= 14; i++) P.oval(body, bx + 11 + ((nx - bx - 11) * i) / 14, by - 3 + ((ny - by + 3) * i) / 14, 5.2 - i * 0.07, 5.2 - i * 0.07, coat);
  for (let i = 0; i <= 10; i++) P.oval(body, bx + 16.5 + ((nx + 3.5 - bx - 16.5) * i) / 10, by + 3 + ((ny + 4 - by - 3) * i) / 10, 1.8, 1.8, (u, v) => m(u + v > 0.5 ? "C" : "c"));

  // The harness: a red collar round the base of the neck with gold bells, a girth round the barrel, and a strap along the back.
  const on = (x: number, y: number, c: Cv = body) => (c[Math.round(Y(y))]?.[Math.round(X(x))] ?? ".") !== ".";
  for (let i = 0; i <= 16; i += 0.5) {
    const x = bx + 7 + (i * 7) / 16;
    const y = by - 9 + (i * 17) / 16;
    for (const ddx of [0, 1, 2]) if (on(x + ddx, y)) P.put(body, x + ddx, y, m(ddx === 0 ? "R" : "r"));
  }
  for (const i of [3, 8, 13]) P.put(body, bx + 8 + (i * 7) / 16, by - 9 + (i * 17) / 16, m("g"));
  for (let y = by - 9; y <= by + 9; y += 0.5) for (const x of [bx - 2, bx - 1]) if (on(x, y)) P.put(body, x, y, m(x === bx - 2 ? "R" : "r"));
  for (let x = bx - 2; x <= bx + 7; x += 0.5) if (on(x, by - 8)) P.put(body, x, by - 8, m("r"));

  // An ear, laid back.
  const ear = K0.cv();
  P.oval(ear, hx - 6, hy - 4, 3.2, 1.9, (u) => m(u > 0.2 ? "f" : "d"));

  // The head: long, with a cream muzzle, a dark nose, one eye, and a red halter with a gold ring for the rein.
  const head = K0.cv();
  P.oval(head, hx, hy, 6.2, 5.2, coat);
  P.oval(head, hx + 6, hy + 2, 5.2, 3.3, (u, v) => m(u + v > 0.8 ? "C" : "c"));
  P.box(head, hx + 10, hy, hx + 11, hy + 2, "n");
  P.put(head, hx + 10, hy, "N");
  P.box(head, hx + 1, hy - 3, hx + 2, hy - 2, "e");
  P.put(head, hx + 1, hy - 3, "x");
  for (let y = hy - 2; y <= hy + 5; y += 0.5) if (on(hx + 5, y, head)) P.put(head, hx + 5, y, m("r"));
  P.put(head, hx + 5, hy + 4, m("g"));

  return [back, tail, antlers, body, ear, head];
}

/** The team: the far reindeer, then the near one. */
function team(gait: Gait, farGait: Gait = gait): Cv[] {
  return [...deer(NEAR_X + FAR_DX, GROUND + FAR_DY, farGait, true), ...deer(NEAR_X, GROUND, gait, false)];
}

/**
 * Where a rein ends on each reindeer (its halter's ring) and where it passes its collar, in frame pixels: [near, far]. Standing, and
 * in the gallop (the same in its three frames: the reins don't move as they run).
 */
export const REIN_POINTS = {
  stand: { ring: [[65, 43], [79, 37]], collar: [[39, 49], [53, 43]] },
  run: { ring: [[68, 44], [82, 38]], collar: [[39, 46], [53, 40]] },
} as const;

const one = (cvs: Cv[], ms = 200): Frame => K.frame(cvs, ms);

export const TEAM: Character = {
  id: "santa-reindeer",
  name: "Santa's reindeer",
  w: W,
  h: H,
  foot: [NEAR_X, GROUND],
  palette: PALETTE,
  halo: "#3a1c26",
  parts: K.parts,
  anims: {
    stand: lazyAnim(() => ({ loop: false, frames: [one(team("stand"))] })),
    gallop: lazyAnim(() => ({ loop: true, frames: [one(team("reach", "gather"), 120), one(team("gather", "reach"), 120), one(team("reach"), 120)] })),
  },
};
