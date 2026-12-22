/**
 * Reina: a champion (champions.ts), a pawn who promoted. A small queen's crown, very long hair in two high tails (one white, one black), a
 * fitted ivory jacket with a high collar, a checkered skirt over dark leggings, tall boots, a short cape, and a wand with a queen's crown
 * on its end. Drawn facing front, light from the top left, in the God King's frame (god-king.ts: 60 x 60, her feet at the bottom center).
 *
 * Only the God King's timing is hers (`likeKing`: the frames' times and cues); every move is her own. A pose is a set of joints (`Pose`),
 * and her hair and cape are painted along a curve that `blow` bends, so they stream with each move. Her magic moves as a queen does: in
 * straight and diagonal lines of light. The bolt leaves the wand's crown. The `black` look, her own secondary colors, recolors her
 * jacket, boots and cape only.
 */
import { canvas, toGrid } from "./paint.ts";
import { lieDown, type Anim, type Character, type Frame, type Layer, type Part, type Speck } from "./sprite.ts";
import { GOD_KING, GOD_KING_BOX, type GodKingAnim, type KingBeat } from "./god-king.ts";
import { chromaLooks } from "./champion-chromas.ts";
import { likeKing } from "./champion-frames.ts";

export const REINA_PALETTE = {
  k: "#0d0a14", // outline
  a: "#fffdf2", // jacket and boots, light to dark (the black look swaps these four)
  b: "#efe6d2",
  c: "#cbbda6",
  d: "#978872",
  r: "#ff7fa6", // ribbons and the jacket's sash, light to dark
  R: "#e0386f",
  q: "#931f4c",
  y: "#ffe38a", // the jacket's edging
  Y: "#d9a137",
  x: "#c8325f", // the cape, light to dark
  X: "#98234a",
  w: "#661634",
  n: "#3a3546", // the skirt's dark squares
  N: "#24202d",
  l: "#fbf8f2", // its light squares
  L: "#cfc8d2",
  o: "#5a5368", // leggings
  O: "#3d384a",
  Q: "#292533",
  t: "#ffdcc0", // skin
  T: "#eeb294",
  S: "#c07f6c",
  B: "#f79d94", // blush
  h: "#ffffff", // her white hair, light to dark
  H: "#dfe2f0",
  i: "#b1b5d0",
  I: "#7d80a3",
  u: "#747a9c", // her black hair, light to dark
  U: "#434761",
  v: "#2a2c40",
  V: "#191a28",
  e: "#2a1626", // lashes
  E: "#ffffff",
  P: "#8a3fd1", // her eyes
  p: "#d79bff",
  m: "#b8424f", // mouth
  g: "#fff2b0", // her crown's and the wand's gold
  G: "#f0bd3f",
  j: "#a86c1c",
  z: "#ff9dc0", // the wand's gem
  Z: "#e0386f",
  f: "#ffffff", // her magic, white-hot to gold
  F: "#fff0a8",
  s: "#ffc94a",
  W: "#c98a24",
  K: "#5b4a4a", // tears in her clothes
  M: "#c8323c", // the few stylized drops
  A: "#a9a3c4a0", // a pawn's shadow, see-through
  C: "#fffaea6c", // the light she promotes in, see-through
  D: "#fff0c0a8",
} as const;

/** Black: her jacket, boots and cape turn to night. */
export const REINA_BLACK = { a: "#7d7896", b: "#524d68", c: "#373347", d: "#23202f", x: "#e7e0ee", X: "#b9aec8", w: "#7f7492" } as const;

type Pt = readonly [number, number];
const { x: OX, y: OY, size: SIZE } = GOD_KING_BOX;
/** A direction from an angle in degrees: 0 up, 90 to the right, -90 to the left, 180 down. */
const way = (deg: number): Pt => [Math.sin((deg * Math.PI) / 180), -Math.cos((deg * Math.PI) / 180)];
const rounded = (n: number) => Math.round(n);

// ---- Parts.

type Eyes = "open" | "shut" | "wide" | "hurt" | "wink" | "glad";
/** Her face and hair, white on her right (our left) and black on her left, parted at the middle. */
const HAIR = [
  ".....hhhuuU.....",
  "...hhhhHvuuUU...",
  "..hhhhhHvUuuUU..",
  ".hhhhHhHvUUuuUU.",
  ".hhHhhHHvUUUuUU.",
  "hhhHhhHttTvUUuUU",
  "hhHhhHttttTvUUUv",
  "hHhhHtttttttvUUv",
  "hHittttttttttVUv",
  "hHittttttttttVUv",
  "hHittttttttttVUv",
  "hHittttttttttVUv",
  ".Hi.ttttttttT.Vv",
  ".Hi..tttttTT..V.",
  ".i....tttTT...V.",
  "......TTSS......",
] as const;
/** What lies over the face from its row 7 down, columns 3 to 12. */
const FACE: Record<Eyes, readonly string[]> = {
  open: ["eee....eee", "eEPe..ePEe", ".PPe..ePP.", ".pp....pp.", "B.....m..B", "....mm...."],
  wide: ["eeee..eeee", "eEPe..ePEe", ".PPe..ePP.", ".pp....pp.", "B..mmmm..B", "....SS...."],
  glad: ["eee....eee", "eEPe..ePEe", ".PPe..ePP.", ".pp....pp.", "B..mmmm..B", "....mm...."],
  wink: ["eee.......", "eEPe..eee.", ".PPe.e...e", ".pp.......", "B..m..m..B", "....mm...."],
  shut: ["..........", "..........", "e..e..e..e", ".ee....ee.", "B........B", "....mm...."],
  hurt: ["..e....e..", "eee....eee", ".PPe..ePP.", ".pp....pp.", "B..mmmm..B", "...m..m..."],
};
const paintHead = (eyes: Eyes): Part => {
  const cv = HAIR.map((r) => [...r]);
  FACE[eyes].forEach((row, y) => [...row].forEach((k, x) => k !== "." && (cv[7 + y]![3 + x] = k)));
  return { grid: toGrid(cv) };
};
/** Her small crown: five points, the middle one the tallest. */
const crown: Part = { grid: ["....g....", "g..gGg..g", "GgGGzGGjG", "gGGGGGGjj", ".GjjjjjG."] };

/** Her jacket, her shoulders `lean` pixels to a side of her hips: a high collar, a closed front edged in gold, a sash at the waist. */
const TRUNK = [3.2, 3, 3, 5.4, 6.6, 6.8, 6.6, 6.5, 6.5, 6.2, 5.5, 4.8, 4.3, 4.1, 4.3, 5, 5.8, 6.4];
const TRUNK_PAD = 6;
const paintTrunk = (lean: number): Part => {
  const cv = canvas(17 + 2 * TRUNK_PAD, TRUNK.length);
  TRUNK.forEach((half, y) => {
    const x0 = TRUNK_PAD + rounded(lean * Math.max(0, 1 - y / 13));
    for (let x = 0; x < 17; x++) {
      const nx = x - 8;
      if (Math.abs(nx) > half) continue;
      const light = 0.62 - (0.4 * nx) / half - 0.012 * y;
      let k = "dcba"[Math.max(0, Math.min(3, Math.floor(light * 4)))]!;
      if (y === 0) k = nx < 1 ? "y" : "Y";
      else if (y < 3) k = nx === 0 ? "d" : nx < 0 ? "b" : "c";
      // The front's edge, from her collar down to the sash, and its buttons.
      const edge = rounded(3 - Math.abs(y - 6) * 0.3);
      if (y >= 3 && y < 13) {
        if (Math.abs(nx) === edge) k = nx < 0 ? "y" : "Y";
        else if (Math.abs(nx) < edge && y % 3 === 2 && nx === 0) k = "G";
        // Under her bust, a soft shadow.
        else if (y === 10 && Math.abs(nx) < 4.4 && k !== "d") k = k === "a" ? "b" : "c";
      }
      // Her shoulders' gold.
      if ((y === 4 || y === 5) && Math.abs(nx) > 4.6) k = y === 4 ? "y" : "Y";
      if (y === 13 || y === 14) k = y === 13 ? (nx < 1 ? "r" : "R") : nx < 2 ? "R" : "q";
      if ((y === 13 || y === 14) && Math.abs(nx) < 1.5) k = y === 13 ? "g" : "G";
      if (y === 17) k = nx < 0 ? "y" : "Y";
      if (y > 14 && nx === 0) k = "d";
      cv[y]![x0 + x] = k;
    }
  });
  return { grid: toGrid(cv) };
};

/** Her skirt, its hem `sway` pixels to a side: squares that narrow round its sides as on a real one. */
const SKIRT_H = 12;
const paintSkirt = (sway: number, flare: number): Part => {
  const cv = canvas(45, SKIRT_H + 2);
  for (let y = 0; y < SKIRT_H; y++) {
    const v = y / (SKIRT_H - 1);
    const half = 5.6 + (4.8 + flare) * v ** 0.85;
    const cx = 22 + sway * v;
    for (let x = 0; x < 45; x++) {
      const nx = (x - cx) / half;
      if (Math.abs(nx) > 1) continue;
      const turn = Math.asin(nx) / (Math.PI / 2);
      // Four squares a side, three rows; a scalloped hem.
      const col = Math.floor(turn * 3 + 50);
      const drop = y + 0.9 * Math.abs(nx) ** 2;
      if (y === SKIRT_H - 1 && Math.abs(nx) > 0.86) continue;
      const dark = (col + Math.floor(drop / 3.7)) % 2 === 0;
      const shade = nx > 0.42 || (y < 1 && nx > -0.4);
      let k = dark ? (shade ? "N" : "n") : shade ? "L" : "l";
      if (y === SKIRT_H - 1) k = nx < 0.1 ? "y" : "Y";
      cv[y]![x] = k;
    }
  }
  return { grid: toGrid(cv) };
};

/** Her shoulder's gold pad, fringed. */
const pad: Part = { grid: [".yyY.", "yyYYY", "y.Y.Y"] };

/** A run of capsules from joint to joint, lit from the top left, each in its own ramp (dark to light); `cuff`: a gold band near its end. */
interface Bone {
  a: Pt;
  b: Pt;
  r0: number;
  r1: number;
  ramp: string;
  cuff?: number;
}
function paintBones(bones: readonly Bone[]): { part: Part; x: number; y: number } {
  const xs = bones.flatMap((o) => [o.a[0], o.b[0]]);
  const ys = bones.flatMap((o) => [o.a[1], o.b[1]]);
  const x0 = Math.floor(Math.min(...xs) - 6);
  const y0 = Math.floor(Math.min(...ys) - 6);
  const cv = canvas(Math.ceil(Math.max(...xs) + 6) - x0 + 1, Math.ceil(Math.max(...ys) + 6) - y0 + 1);
  for (const { a, b, r0, r1, ramp, cuff } of bones) {
    const bx = b[0] - a[0];
    const by = b[1] - a[1];
    const l2 = bx * bx + by * by || 1;
    for (let y = 0; y < cv.length; y++)
      for (let x = 0; x < cv[0]!.length; x++) {
        const px = x0 + x - a[0];
        const py = y0 + y - a[1];
        const t = Math.max(0, Math.min(1, (px * bx + py * by) / l2));
        const dx = px - t * bx;
        const dy = py - t * by;
        const d = Math.sqrt(dx * dx + dy * dy);
        const r = r0 + (r1 - r0) * t;
        if (d > r) continue;
        const light = Math.max(0, Math.min(0.99, 0.6 - (0.4 * dx) / r - (0.3 * dy) / r));
        cv[y]![x] = cuff !== undefined && Math.abs(t * Math.sqrt(l2) - cuff) < 0.9 ? (light > 0.5 ? "y" : "Y") : ramp[Math.floor(light * ramp.length)]!;
      }
  }
  return { part: { grid: toGrid(cv) }, x: x0, y: y0 };
}

const fist: Part = { grid: [".tt.", "tttT", "tTTT", ".TS."] };
/** Her open hand. */
const palm: Part = { grid: [".t.t.", ".tttT", "ttttT", ".tTT.", "..TS."] };
/** A heeled boot, its toe to the left. */
const boot: Part = { grid: ["..abc", ".abbc", "abbcd", "Yd..d"] };
/** The same in the air, its toe down. */
const toes: Part = { grid: ["abc", "abc", "bbc", ".bd", ".d."] };

/** How far her hair and cape are blown at their ends, from hanging: sideways and up. */
type Blow = Pt;
/** A lock of hair along a curve from its ribbon: `side` -1 her white tail (our left), 1 her black one. */
const TAIL_BOX = { w: 92, h: 96, x: 46, y: 40 };
function paintTail(side: -1 | 1, [bx, by]: Blow, phase: number): Part {
  const cv = canvas(TAIL_BOX.w, TAIL_BOX.h);
  const ramp = side < 0 ? "IiHhh" : "VvUUu";
  const P: Pt[] = [[0, 0], [side * 9 + bx * 0.12, -5 - by * 0.1], [side * 13 + bx * 0.6, 15 - by * 0.55], [side * 8 + bx, 38 - by]];
  const N = 90;
  const spine = Array.from({ length: N + 1 }, (_, n) => {
    const t = n / N;
    const u = 1 - t;
    const q = [0, 1].map((i) => u * u * u * P[0]![i]! + 3 * u * u * t * P[1]![i]! + 3 * u * t * t * P[2]![i]! + t * t * t * P[3]![i]!) as unknown as Pt;
    const w = Math.sin((phase / 8) * 2 * Math.PI - t * 6 + side) * 2 * t;
    // (The ripple runs across the way the hair goes: sideways when it hangs, up and down when it's blown out.)
    const flat = Math.min(1, Math.abs(bx) / 24);
    return { x: q[0] + w * (1 - flat), y: q[1] + w * flat, r: t < 0.3 ? 1.6 + 9.5 * t : 4.45 * (1 - ((t - 0.3) / 0.7) ** 1.7) + 0.35 };
  });
  // Each pixel's nearest place on the curve, found from the curve's side.
  const best = new Map<number, [d: number, n: number]>();
  spine.forEach((s, n) => {
    for (let y = Math.max(0, Math.floor(s.y + TAIL_BOX.y - s.r)); y <= Math.min(TAIL_BOX.h - 1, s.y + TAIL_BOX.y + s.r); y++)
      for (let x = Math.max(0, Math.floor(s.x + TAIL_BOX.x - s.r)); x <= Math.min(TAIL_BOX.w - 1, s.x + TAIL_BOX.x + s.r); x++) {
        const d = Math.hypot(x - TAIL_BOX.x - s.x, y - TAIL_BOX.y - s.y) / s.r;
        const i = y * TAIL_BOX.w + x;
        if (d < (best.get(i)?.[0] ?? 1)) best.set(i, [d, n]);
      }
  });
  for (const [i, [, at]] of best) {
    const [x, y] = [i % TAIL_BOX.w, Math.floor(i / TAIL_BOX.w)];
    const s = spine[at]!;
    const [dx, dy] = [(x - TAIL_BOX.x - s.x) / s.r, (y - TAIL_BOX.y - s.y) / s.r];
    const [near, back] = [spine[Math.min(N, at + 2)]!, spine[Math.max(0, at - 2)]!];
    const len = Math.hypot(near.x - back.x, near.y - back.y) || 1;
    const across = (dx * (near.y - back.y) - dy * (near.x - back.x)) / len;
    // Its strands run along it: two dark partings, a gloss a third of the way down.
    const light = 0.66 - 0.34 * dx - 0.22 * dy + (Math.abs(at / N - 0.3) < 0.07 ? 0.2 : 0) - (Math.abs(across - 0.38) < 0.16 || Math.abs(across + 0.5) < 0.13 ? 0.26 : 0) - 0.12 * (at / N);
    cv[y]![x] = ramp[Math.max(0, Math.min(4, Math.floor(light * 5)))]!;
  }
  return { grid: toGrid(cv) };
}
/** A ribbon's bow at a tail's root. */
const bow: Part = { grid: ["rr..R", "rRRRq", ".Rqq.", "rq.Rq"] };

/** Her short cape, seen behind her: from her shoulders to her hips, blown at its hem. */
const CAPE_BOX = { w: 90, h: 60, x: 45, y: 16 };
function paintCape([bx, by]: Blow, phase: number): Part {
  const cv = canvas(CAPE_BOX.w, CAPE_BOX.h);
  const H = 24;
  for (let i = 0; i <= H * 2; i++) {
    const v = i / (H * 2);
    const half = 6 + 6 * v ** 0.8;
    const cx = CAPE_BOX.x + bx * v * v + Math.sin((phase / 8) * 2 * Math.PI - v * 4) * 1.4 * v;
    for (let s = -half * 2; s <= half * 2; s++) {
      const x = rounded(cx + s / 2);
      const u = s / 2 / half;
      const y = rounded(CAPE_BOX.y + v * (H - by) - 1.5 * v * Math.abs(u));
      if (y < 0 || y >= CAPE_BOX.h || x < 0 || x >= CAPE_BOX.w) continue;
      const fold = Math.sin(u * 9 + phase * 0.4) * 0.5 + 0.5;
      cv[y]![x] = v > 0.95 ? (u < 0 ? "y" : "Y") : v < 0.2 ? "w" : fold > 0.68 ? "x" : fold > 0.3 ? "X" : "w";
    }
  }
  return { grid: toGrid(cv) };
}

// ---- The wand: a slim gold shaft through her fist, a queen's crown on its end.

const GRIP = 6; // of the shaft, under her fist
const SHAFT = 13; // over it, to the crown
/** The wand's crown, its base at the bottom: five points tipped with pearls, a gem at its heart. */
const WAND_CROWN = [
  ".....f.....",
  "f....G....f",
  "G.f..g..f.j",
  "gGG.gGj.GGj",
  "gGGGgzGGGGj",
  ".gGGzZZGGj.",
  ".gGGGZGGGj.",
  "..jjjjjjj..",
  "...gGGGj...",
] as const;
const CROWN_H = WAND_CROWN.length;
/** From her fist to the wand's very end. */
const REACH = SHAFT + CROWN_H;
function paintWand(deg: number): { part: Part; r: number } {
  const r = 26;
  const cv = canvas(2 * r + 1, 2 * r + 1);
  const [ux, uy] = way(deg);
  for (let y = 0; y < cv.length; y++)
    for (let x = 0; x < cv.length; x++) {
      const [px, py] = [x - r, y - r];
      const along = px * ux + py * uy;
      const across = -px * uy + py * ux;
      if (along >= -GRIP - 0.5 && along <= SHAFT && Math.abs(across) <= 1.05) {
        const lit = (across < 0 ? -uy + ux : uy - ux) < 0 ? 0 : 1;
        cv[y]![x] = along < -GRIP + 1.5 ? "z" : Math.abs(across) < 0.5 ? "G" : lit ? "g" : "j";
      }
      const row = Math.floor(SHAFT + CROWN_H - along);
      const col = rounded(across) + 5;
      const k = WAND_CROWN[row]?.[col];
      if (k && k !== ".") cv[y]![x] = k;
    }
  return { part: { grid: toGrid(cv) }, r };
}

const PARTS: Record<string, Part> = {};
const made = new Map<string, { x: number; y: number }>();
/** A part painted the first time a frame draws it, and where its top left goes. */
function part(name: string, paint: () => { part: Part; x?: number; y?: number }): { part: string; x: number; y: number } {
  let at = made.get(name);
  if (!at) {
    const p = paint();
    PARTS[name] = p.part;
    made.set(name, (at = { x: p.x ?? 0, y: p.y ?? 0 }));
  }
  return { part: name, ...at };
}
const plain = (name: string, paint: () => Part): string => part(name, () => ({ part: paint() })).part;

// ---- Poses.

type Limb = readonly [joint: Pt, end: Pt];
interface Pose {
  /** Her body's move from standing tall: sideways and down. Her feet stay where they're put. */
  x?: number;
  y?: number;
  /** Her shoulders and head, sideways from her hips. */
  lean?: number;
  /** Her head's own nod. */
  nod?: Pt;
  /** Elbow and hand, moving with her shoulders: `R` her right (on our left), which holds the wand. */
  armR: Limb;
  armL: Limb;
  /** Her left hand open. */
  openL?: boolean;
  /** Knee and foot, on the ground's own place. */
  legR: Limb;
  legL: Limb;
  /** Her feet in the air, toes down. */
  air?: "R" | "L" | "both";
  /** The wand's angle (`way`). */
  wand: number;
  eyes?: Eyes;
  /** Her hair's and cape's sweep, and their ripple (of 8). */
  blow?: Blow;
  phase?: number;
  /** The skirt's hem, sideways and wider. */
  sway?: number;
  flare?: number;
  tears?: number;
  hit?: boolean;
  /** Without her crown (it has fallen). */
  bare?: boolean;
}

const SHOULDER_R: Pt = [24.5, 19];
const SHOULDER_L: Pt = [35.5, 19];
const HIP_R: Pt = [27.5, 36];
const HIP_L: Pt = [32.5, 36];

const handAt = (p: Pose): Pt => [p.armR[1][0] + (p.x ?? 0) + (p.lean ?? 0), p.armR[1][1] + (p.y ?? 0)];
/** Where the wand's end is, in her drawing space. */
function endAt(p: Pose): Pt {
  const [hx, hy] = handAt(p);
  const [ux, uy] = way(p.wand);
  return [rounded(hx + ux * REACH), rounded(hy + uy * REACH)];
}
const key = (l: Limb) => l.flat().map((n) => rounded(n * 2) / 2).join(",");

function figure(p: Pose): Layer[] {
  const x = p.x ?? 0;
  const y = p.y ?? 0;
  const lean = p.lean ?? 0;
  const [nx, ny] = p.nod ?? [0, 0];
  const sx = x + lean;
  const at = (name: string, X: number, Y: number, extra: Partial<Layer> = {}): Layer => ({ part: name, x: OX + rounded(X), y: OY + rounded(Y), ...extra });
  const limb = (name: string, root: Pt, l: Limb, dx: number, dy: number, bones: Bone[]): Layer => {
    const m = part(`${name}:${key([root, root])}:${key(l)}`, () => paintBones(bones));
    return at(m.part, m.x + dx, m.y + dy);
  };
  const arm = (name: string, root: Pt, l: Limb): Layer => limb(name, root, l, sx, y, [{ a: root, b: l[0], r0: 2.5, r1: 2, ramp: "dcba" }, { a: l[0], b: l[1], r0: 2, r1: 1.9, ramp: "dcba", cuff: Math.hypot(l[1][0] - l[0][0], l[1][1] - l[0][1]) - 2.4 }]);
  const leg = (name: string, hip: Pt, l: Limb): Layer => {
    const root: Pt = [hip[0] + x, hip[1] + y];
    return limb(name, root, l, 0, 0, [{ a: root, b: l[0], r0: 3.3, r1: 2.3, ramp: "QQOo" }, { a: [l[0][0] * 0.8 + l[1][0] * 0.2, l[0][1] * 0.8 + l[1][1] * 0.2], b: l[1], r0: 2.5, r1: 1.6, ramp: "dcba", cuff: 1.6 }]);
  };
  const foot = (side: "R" | "L", [, f]: Limb): Layer =>
    p.air === "both" || p.air === side ? at(plain("toes", () => toes), f[0] - 1, f[1]) : at(plain("boot", () => boot), side === "R" ? f[0] - 3 : f[0] - 1, f[1] - 1, side === "L" ? { flipX: true } : {});
  const ph = ((Math.floor(p.phase ?? 0) % 8) + 8) % 8;
  const blow = p.blow ?? [0, 0];
  const [hx, hy] = handAt(p);
  const [px, py] = [p.armL[1][0] + sx, p.armL[1][1] + y];
  const w = part(`wand:${rounded(p.wand)}`, () => {
    const s = paintWand(rounded(p.wand));
    return { part: s.part, x: -s.r, y: -s.r };
  });
  const tail = (side: -1 | 1) => at(plain(`tail:${side}:${blow}:${ph}`, () => paintTail(side, blow, ph)), 30 + side * 7 - TAIL_BOX.x + sx + nx, 0 - TAIL_BOX.y + y + ny);
  const [sway, flare] = [p.sway ?? 0, p.flare ?? 0];
  const layers: Layer[] = [
    at(plain(`cape:${blow}:${ph}`, () => paintCape([blow[0] * 0.7, blow[1] * 0.6], ph)), 30 - CAPE_BOX.x + sx, 16 - CAPE_BOX.y + y),
    tail(-1),
    tail(1),
    leg("legL", HIP_L, p.legL),
    foot("L", p.legL),
    leg("legR", HIP_R, p.legR),
    foot("R", p.legR),
    at(plain(`skirt:${sway}:${flare}`, () => paintSkirt(sway, flare)), 8 + x, 29 + y),
    at(plain(`head:${p.eyes ?? "open"}`, () => paintHead(p.eyes ?? "open")), 22 + sx + nx, -1 + y + ny),
    at(plain(`trunk:${lean}`, () => paintTrunk(lean)), 22 - TRUNK_PAD + x, 12.5 + y),
    arm("armL", SHOULDER_L, p.armL),
    at(plain("pad", () => pad), 33 + sx, 16 + y, { flipX: true }),
    p.openL ? at(plain("palm", () => palm), px - 2, py - 3, { flipX: true }) : at(plain("fist", () => fist), px - 1, py - 1, { flipX: true }),
    at(plain("bow", () => bow), 20 + sx + nx, -1 + y + ny),
    at(plain("bow", () => bow), 36 + sx + nx, -1 + y + ny, { flipX: true }),
    ...(p.bare ? [] : [at(plain("crown", () => crown), 26 + sx + nx, -5 + y + ny)]),
    arm("armR", SHOULDER_R, p.armR),
    at(plain("pad", () => pad), 22 + sx, 16 + y),
    at(w.part, hx + w.x, hy + w.y),
    at(plain("fist", () => fist), hx - 2, hy - 1),
  ];
  return layers;
}

// ---- Her magic, as specks: straight and diagonal lines of light, a queen's moves.

/** Deterministic noise (no trig, so every browser draws the same pixels). */
function hash(a: number, b: number): number {
  let h = Math.imul(a + 7, 374761393) ^ Math.imul(b + 13, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const speck = (x: number, y: number, k: string): Speck => [OX + rounded(x), OY + rounded(y), k];
/** The eight ways a queen moves, straight ones first. */
const QUEEN: readonly Pt[] = [[0, -1], [1, 0], [0, 1], [-1, 0], [1, -1], [1, 1], [-1, 1], [-1, -1]];
/** Lines of light from a point, from `r0` to `r1` out; `ways`: which of the eight. */
function rays([x, y]: Pt, r0: number, r1: number, ways: readonly Pt[] = QUEEN): Speck[] {
  const out: Speck[] = [];
  for (const [ux, uy] of ways) {
    // (A diagonal step is longer, so it takes fewer.)
    const k = ux && uy ? 0.72 : 1;
    for (let d = Math.max(1, rounded(r0 * k)); d <= rounded(r1 * k); d++) {
      const t = (d / k - r0) / Math.max(1, r1 - r0);
      out.push(speck(x + ux * d, y + uy * d, t < 0.4 ? "f" : t < 0.75 ? "F" : "s"));
    }
  }
  return out;
}
/** The wand's crown alight: a hot heart and its eight lines, `r` long. */
const flare = (c: Pt, r: number): Speck[] => [...rays(c, 0, r), speck(c[0], c[1], "f")];
/** One sweep of her strike, a whole line of light through a point along a queen's way; `fade` breaks it up. */
function sweep([cx, cy]: Pt, [ux, uy]: Pt, n: number, fade: boolean): Speck[] {
  const out: Speck[] = [];
  for (let d = -n; d <= n; d++) {
    const t = Math.abs(d) / n;
    const [x, y] = [cx + ux * d, cy + uy * d];
    if (fade && (d + n) % 2) continue;
    // (Its sides, across the way it goes; a diagonal's are beside it.)
    if (t < 0.8) for (const s of [-1, 1]) out.push(speck(x + (uy ? s : 0), y + (uy ? 0 : s), t < 0.45 ? "F" : "s"));
    if (t < 0.45 && !fade) for (const s of [-2, 2]) out.push(speck(x + (uy ? s : 0), y + (uy ? 0 : s), "W"));
    out.push(speck(x, y, fade ? "F" : "f"));
  }
  return out;
}
/** Little four-pointed glints round a point, `t` from 0 (new) to 1 (gone). */
function glints([x, y]: Pt, n: number, spread: number, t: number, seed: number): Speck[] {
  const out: Speck[] = [];
  for (let j = 0; j < n; j++) {
    const [ux, uy] = way((j * 360) / n + hash(seed, j) * 50);
    const r = spread * (0.45 + 0.55 * hash(seed + 1, j)) * (0.6 + 0.5 * t);
    const [gx, gy] = [x + ux * r, y + uy * r];
    out.push(speck(gx, gy, t < 0.7 ? "f" : "F"));
    if (t < 0.6 && j % 2 === 0) for (const [dx, dy] of QUEEN.slice(0, 4)) out.push(speck(gx + dx, gy + dy, "s"));
  }
  return out;
}
/**
 * Her shield: the wand's crown opened round her, a ring of light with the queen's eight lines standing out from it. `left` of the lines
 * still stand; `turn` runs a brighter glint round it.
 */
const GUARD_AT: Pt = [30, 27];
const RING = 29;
function shield(turn: number, left: number, gaps: number): Speck[] {
  const out: Speck[] = [];
  const n = 180;
  for (let i = 0; i < n; i++) {
    const [ux, uy] = way((i / n) * 360);
    const hot = (((i - turn * 9) % 60) + 60) % 60 < 14;
    if (!hot && (hash(i >> 1, 3) < gaps || i % 3 === 0)) continue;
    out.push(speck(GUARD_AT[0] + ux * RING, GUARD_AT[1] + uy * RING, hot ? "f" : "s"));
    if (hot) out.push(speck(GUARD_AT[0] + ux * (RING - 1), GUARD_AT[1] + uy * (RING - 1), "F"));
  }
  const order = [0, 6, 2, 4, 3, 5, 1, 7];
  for (const j of order.slice(0, left)) out.push(...rays(GUARD_AT, RING - 3, RING + 5 + (turn + j) % 2, [QUEEN[j]!]));
  return out;
}
/** A column of light she promotes in, `w` pixels wide. */
const column = (w: number): Part => {
  const cv = canvas(w, 96);
  cv.forEach((row, y) => row.forEach((_, x) => {
    const edge = Math.min(x, w - 1 - x);
    if (y < 14 && (x * 5 + y * 3) % 14 > y) return;
    row[x] = edge === 0 ? "s" : edge < 3 ? "D" : "C";
  }));
  return { grid: toGrid(cv), outline: false };
};
/** The pawn she was, `narrow` as it spins. */
const pawn = (narrow: number, big = 1): Part => {
  const light = "abbcd";
  const half = [1.5, 2.8, 3.4, 3.4, 2.8, 2, 3.6, 2.4, 1.8, 1.9, 2.1, 2.4, 2.8, 3.4, 4.2, 5, 5.8, 5.8, 6.6, 6.6];
  const mid = rounded(7 * big);
  const cv = canvas(2 * mid + 1, rounded(half.length * big));
  cv.forEach((_, Y) => {
    const y = Math.floor(Y / big);
    for (let x = 0; x <= 2 * mid; x++) {
      const nx = (x - mid) / (half[y]! * narrow * big + 0.4);
      if (Math.abs(nx) > 1) continue;
      cv[Y]![x] = y === 6 || y === 17 ? (nx < 0.2 ? "g" : "G") : light[Math.max(0, Math.min(light.length - 1, Math.floor((nx * 0.5 + 0.5) * light.length)))]!;
    }
  });
  return { grid: toGrid(cv) };
};
/** A pawn's shadow, standing behind her where she fell: what she was, and still is. */
const ghost = (): Part => ({ grid: pawn(1, 1.5).grid.map((r) => r.replace(/[^.]/g, "A")), outline: false });

// ---- Frames.

type Drawn = Omit<Frame, "ms" | "cue">;
/** A blow landing: she flashes red-white. */
const FLASH: Record<string, string> = { a: "#ffffff", b: "#ffd9d2", c: "#ff9e8f", d: "#c8453b", l: "#ffffff", L: "#ffd9d2", n: "#ff9e8f", N: "#c8453b" };
/** All light, as she promotes: every color of hers white-gold but the outline. */
const LIGHT = Object.fromEntries(Object.keys(REINA_PALETTE).filter((k) => !"kCDfFsW".includes(k)).map((k) => [k, "#fff6d0"]));
/** Scuffs on her clothes, worse at each level: her sleeve and skirt, then her jacket, then a boot and her other sleeve. */
const SCUFFS: readonly (readonly Pt[])[] = [
  [[25, 36], [26, 37], [25, 38], [35, 19], [36, 20]],
  [[27, 22], [28, 23], [27, 24], [34, 35], [35, 36], [34, 37]],
  [[24, 19], [23, 20], [30, 33], [31, 34], [32, 26], [33, 27]],
];
function draw(p: Pose, extra: readonly Speck[] = [], behind: readonly Layer[] = [], pal: Record<string, string> = {}): Drawn {
  const layers = figure(p);
  const scuffs = SCUFFS.slice(0, p.tears ?? 0).flat().map(([X, Y]) => speck(X + (p.x ?? 0) + (Y < 28 ? (p.lean ?? 0) : 0), Y + (p.y ?? 0), "K"));
  // (Nothing flies off under the ground.)
  return { layers: [...behind, ...layers], specks: [...scuffs, ...extra].filter(([, Y]) => Y < OY + SIZE), pal: { ...(p.hit ? FLASH : {}), ...pal } };
}

/** Standing by: her weight on one leg, a hand on her hip, the wand held up beside her. */
const STAND: Pose = { armR: [[18, 26], [12, 22]], armL: [[43, 25], [36.5, 29.5]], legR: [[27, 46], [26, 57]], legL: [[34.5, 46], [37, 57]], wand: -8 };
/** Off the ground, the wand held high: her hair and skirt lifted by the light under her. (Low enough that her head clears a phone's clock, as the God King's does.) */
const FLOAT: Pose = {
  x: -2,
  y: -1,
  armR: [[16, 11], [13.5, -2]],
  armL: [[45, 23], [50, 17]],
  openL: true,
  legR: [[27, 43], [28, 55]],
  legL: [[34, 42], [30, 50]],
  air: "both",
  wand: 0,
  blow: [6, 18],
  flare: 2,
};
/** Drawn back over her shoulder, before a throw or a sweep. */
const WIND: Pose = { x: 2, y: 1, lean: 2, armR: [[17, 13], [20, 4]], armL: [[42, 24], [38, 19]], openL: true, legR: [[25, 46], [23, 57]], legL: [[36, 46], [39, 57]], wand: 42, blow: [-7, 4], sway: -2, eyes: "wide" };
/** The bolt: a long step in, the wand thrown out straight from her shoulder. */
const POINT: Pose = { x: -6, y: 3, lean: -5, armR: [[18, 11], [11, 5]], armL: [[44, 22], [51, 25]], openL: true, legR: [[19, 46], [13, 57]], legL: [[34, 47], [43, 57]], wand: -55, blow: [20, 14], sway: 4, flare: 1, eyes: "wide" };
/** Down on one knee. */
const KNEEL: Pose = { y: 10, armR: [[17, 23], [13, 19]], armL: [[42, 27], [40, 34]], legR: [[22, 49], [21, 57]], legL: [[37, 56], [44, 57]], wand: 0, flare: 3 };
/** Behind her shield: both hands on the wand before her, her feet set wide. */
const GUARD: Pose = { y: 2, armR: [[17, 26], [17, 30]], armL: [[40, 28], [23, 29]], legR: [[24, 46], [20, 57]], legL: [[36, 46], [41, 57]], wand: -20, blow: [9, 6], sway: 2, flare: 1 };
/** Spent: bent over the wand, her arm hanging. */
const SPENT: Pose = { y: 5, lean: -3, nod: [-1, 2], armR: [[17, 26], [14, 29]], armL: [[40, 27], [38, 35]], legR: [[25, 48], [23, 57]], legL: [[36, 48], [38, 57]], wand: -24, eyes: "hurt", tears: 3, blow: [-3, -3] };

/** The wand swung down through her fingers and back up, clear of her face, in degrees. */
const TWIRL = [0, 0, 20, 60, 110, 155, 180, 185, 180, 150, 100, 50, 15, -4, 0, 0];
/** Standing by: she breathes, her hair ripples, she blinks, and now and then she swings the wand round in her fingers and winks. */
function idleFrame(i: number, k: number): Drawn {
  const breath = i % 12 >= 3 && i % 12 < 9 ? 1 : 0;
  const base: Pose = { ...STAND, y: breath, phase: i / 3, eyes: i === 4 || i === 21 ? "shut" : "open" };
  if (i < 9 || i > 16) return draw(base);
  const t = (i - 9) * 2 + k;
  const p: Pose = { ...base, armR: [[19, 26], [15, 24 - Math.min(t, 15 - t, 2)]], wand: -8 - TWIRL[t]!, eyes: t > 9 ? "wink" : "glad" };
  const c = endAt(p);
  return draw(p, t > 10 ? glints([c[0], c[1] + 3], 4, 7, (t - 10) / 5, 5) : []);
}
/** The wand held high, its crown's lines standing out straight, then slantwise. */
const raisedFrame = (n: number, p: Partial<Pose> = {}, r = 7): Drawn => {
  const pose: Pose = { ...FLOAT, y: FLOAT.y! + [0, 0, 1, 1][n % 4]!, phase: n, eyes: "wide", ...p };
  const c = endAt(pose);
  return draw(pose, [...rays([c[0], c[1] + 4], 6, r + (n % 2), n % 2 ? QUEEN.slice(4) : QUEEN.slice(0, 4)), ...glints([28, 54], 5, 13, (n % 4) / 4, n >> 2)]);
};
const like = (name: GodKingAnim, frame: (b: KingBeat, i: number, k: number) => Drawn, split?: (i: number) => number) => likeKing(name, frame, split);
const back = (name: string, paint: () => Part, x: number, y: number, extra: Partial<Layer> = {}): Layer => ({ part: plain(name, paint), x: OX + x, y: OY + y, ...extra });
const lightColumn = (w: number): Layer => back(`column:${w}`, () => column(w), 30 - (w >> 1), -37);

/** The same picture lying on its side, her head to the left. */
function lying(d: Drawn, [cx, cy]: Pt, [dx, dy]: Pt, keep: (part: string) => boolean): Drawn {
  const now = lieDown(PARTS, { layers: d.layers.filter((l) => keep(l.part)), specks: d.specks }, OX + cx, OY + cy);
  return { ...d, layers: now.layers.map((l) => ({ ...l, x: l.x + dx, y: l.y + dy })), specks: now.specks.map(([x, y, k]): Speck => [x + dx, y + dy, k]) };
}
/** Fallen: down on one side, her crown rolled off, the wand by her hand, a pawn's shadow standing behind her. */
function fallenFrame(i: number): Drawn {
  const phase = [0, 0, 1, 1, 1, 0][i % 6]!;
  const down = draw({ armR: [[19, 26], [18, 33]], armL: [[41, 26], [42, 33]], legR: [[27, 46], [26, 57]], legL: [[34, 45], [36, 55]], wand: 0, eyes: "shut", tears: 3, bare: true, air: "both" });
  const body = lying(down, [30, 30], [0, 15], (n) => !/^(wand|tail|cape)/.test(n));
  const tail = (side: -1 | 1, blow: Blow, X: number, Y: number): Layer => back(`tail:${side}:${blow}:${phase}`, () => paintTail(side, blow, phase), X - TAIL_BOX.x, Y - TAIL_BOX.y);
  const w = part("wand:90", () => {
    const s = paintWand(90);
    return { part: s.part, x: -s.r, y: -s.r };
  });
  return {
    ...body,
    layers: [back("ghost", ghost, 30, 13), tail(1, [26, 37], 5, 35), tail(-1, [34, 34], 6, 51), ...body.layers, { part: w.part, x: OX + 21 + w.x, y: OY + 54 + w.y }, back("crown", () => crown, 56, 49, { rot: 1 })],
  };
}

/** Her Last Stand, by the King's beats: the dive, the crash, her shield under the blows, then her strength gone and her fall. */
function lastStandFrame(b: KingBeat, i: number): Drawn {
  if (b.fallen !== undefined) return fallenFrame(b.fallen);
  if (i === 0) return draw({ ...FLOAT, y: -4, armR: [[15, 24], [11, 32]], wand: 195, blow: [14, 66], legR: [[26, 42], [27, 53]], legL: [[34, 41], [32, 50]], eyes: "wide" });
  if (b.arm === "plant" && b.flame !== "dim") {
    const landed = b.crouch === 4;
    return draw({ ...KNEEL, y: landed ? 12 : 9, blow: landed ? [12, 30] : [6, 12], eyes: "wide", flare: landed ? 5 : 3 }, [...rays([30, 57], landed ? 14 : 24, landed ? 30 : 32, QUEEN.filter(([, y]) => y <= 0)), ...glints([30, 52], 8, 26, landed ? 0.2 : 0.8, 3)]);
  }
  if (b.arm === "guard") {
    const tired = b.flame === "dim";
    const worn = b.cracks ?? 0;
    const p: Pose = { ...GUARD, y: 2 + (b.bob ?? 0) * 2 + worn, x: b.hit ? 2 : 0, phase: i, tears: worn, blow: b.hit ? [20, 16] : [9, 6], eyes: b.hit ? "hurt" : worn > 1 ? "wide" : "open", hit: b.hit };
    const c = endAt(p);
    const [ux, uy] = QUEEN[rounded(hash(i, 5) * 7)]!;
    const k = (ux && uy ? 0.71 : 1) * RING;
    const at: Pt = [GUARD_AT[0] + ux * k, Math.min(54, GUARD_AT[1] + uy * k)];
    return draw(p, [...shield(i, tired ? 4 : 8 - worn, tired ? 0.6 : worn * 0.15), ...rays([c[0], c[1] + 4], 6, 8), ...(b.hit ? [...flare(at, 7), ...glints(at, 5, 9, 0.7, i)] : [])]);
  }
  // Spent, reeling, then to her knees.
  if (b.arm === "plant") return draw({ ...KNEEL, y: b.bob === 4 ? 14 : 12, x: b.dx, nod: [-2, b.bob === 4 ? 4 : 2], eyes: b.eyes === "out" ? "shut" : "hurt", tears: 3, wand: b.bob === 4 ? -40 : -18, blow: [-4, -2] });
  return draw({ ...SPENT, x: b.dx, y: 4 + (b.bob ?? 0), phase: i });
}

/** Where her strike's three lines cross. */
const CROSS: Pt = [-1, 20];
/** No charges left (400 ms): she gives the wand a shake, it only fizzles, and she shows an empty hand. */
const CANT: Anim = {
  loop: false,
  get frames() {
    return (cantFrames ??= [-34, 6, -28, 0, -8].map((wand, i): Frame => {
      const p: Pose = { ...STAND, y: 1, wand, armR: [[18, 26], [12, i < 4 ? 20 : 22]], blow: [i % 2 ? 3 : -3, 0], phase: i, eyes: i < 2 ? "open" : "shut", ...(i > 1 ? { armL: [[44, 26], [50, 21]], openL: true } : {}) };
      const [x, y] = endAt(p);
      return { ms: 80, ...draw(i < 4 ? p : { ...p, y: 0 }, i < 4 ? [[-3, -1], [2, -3], [0, -6], [4, -5]].slice(i % 2, 2 + i).map(([dx, dy], n) => speck(x + dx!, y + dy! - i, n % 2 ? "i" : "I")) : []) };
    }));
  },
};
let cantFrames: Frame[] | undefined;
const ANIMS: Record<GodKingAnim, ReturnType<typeof likeKing>> = {
  idle: like("idle", (_, i, k) => idleFrame(i, k), (i) => (i >= 9 && i <= 16 ? 2 : 1)),
  // A pawn spins in a column of light, turns to light itself, and she steps out of it a queen.
  appear: like("appear", (_, i, k) => {
    if (i === 0) return { layers: [lightColumn(k ? 25 : 21), back(`pawn:${k}`, () => pawn(k ? 0.45 : 1), 23, k ? 34 : 38)], specks: glints([30, 40], 6, 18, 0.3 + k * 0.3, 1), pal: {} };
    if (i === 1) return k ? draw({ ...FLOAT, x: 0, y: -4, eyes: "shut", armR: [[18, 24], [13, 21]], armL: [[42, 24], [47, 21]], legR: [[27, 42], [28, 53]], legL: [[33, 42], [31, 52]], wand: -8 }, glints([30, 26], 8, 32, 0.4, 2), [lightColumn(17)]) : draw({ ...FLOAT, x: 0, y: -5, armR: [[19, 24], [17, 30]], armL: [[41, 24], [43, 30]], legR: [[27, 41], [28, 52]], legL: [[33, 41], [32, 52]], wand: -8 }, [], [lightColumn(29)], LIGHT);
    return draw({ ...STAND, eyes: "glad", blow: [0, 6], flare: 1 }, glints([30, 28], 8, 36, 0.9, 2));
  }, (i) => (i < 2 ? 2 : 1)),
  // A dip, and up off the ground with the wand high.
  raise: like("raise", (_, i, k) => [draw({ ...STAND, y: 5, armR: [[16, 27], [10, 31]], armL: [[43, 26], [46, 32]], openL: true, legR: [[25, 48], [26, 57]], legL: [[36, 48], [36, 57]], wand: -60, blow: [0, 10], flare: 2 }), raisedFrame(0, { y: 1, blow: [0, -6], legR: [[27, 41], [28, 53]], legL: [[34, 41], [31, 50]] }, 11), raisedFrame(k + 1, { blow: [2, 6 + k * 6] }, 13 - k * 3)][i]!, (i) => (i === 2 ? 2 : 1)),
  raised: like("raised", (_, i, k) => raisedFrame(i * 2 + k), () => 2),
  point: like("point", (_, i, k) => {
    if (i === 0) return draw(WIND, rays(endAt(WIND), 2, 5));
    const c = endAt(POINT);
    if (i < 3) return draw({ ...POINT, phase: i + k }, [...flare(c, i === 1 ? 7 : 11 - 3 * k), ...glints(c, 6, i === 1 ? 7 : 11, k * 0.8, i)]);
    if (i === 3) return draw({ ...POINT, x: -4, y: 2, phase: 4, blow: [14, 8], eyes: "glad" }, glints(c, 5, 13, 0.9, 2));
    return draw({ ...STAND, y: 0, armR: [[15, 21], [10, 12]], wand: -20, blow: [6, 8], eyes: "wide" });
  }, (i) => (i === 2 ? 2 : 1)),
  // Three sweeps: a file, a rank and a diagonal.
  slash: like("slash", (_, i, k) => {
    const cut: Pose = { ...POINT, x: -4, y: 4, lean: -4 };
    if (i === 0) return draw(WIND);
    if (i === 1) return draw({ ...cut, armR: [[16, 23], [11, 28]], wand: -165, blow: [14, 24] }, sweep(CROSS, [0, 1], 36, false));
    if (i === 2 && !k) return draw({ ...cut, armR: [[17, 20], [10, 18]], wand: -90, blow: [22, 14], phase: 1 }, [...sweep(CROSS, [0, 1], 36, true), ...sweep(CROSS, [1, 0], 29, false)]);
    if (i === 2) return draw({ ...cut, armR: [[17, 13], [11, 7]], wand: -45, blow: [18, 4], phase: 2 }, [...sweep(CROSS, [1, 0], 29, true), ...sweep(CROSS, [1, 1], 26, false)]);
    if (i === 3) return draw({ ...cut, armR: [[17, 12], [12, 5]], wand: -30, blow: [12, 4], phase: 3 }, k ? glints(CROSS, 6, 18, 0.9, 4) : [...sweep(CROSS, [1, 1], 26, true), ...flare(CROSS, 9)]);
    return draw({ ...STAND, y: 0, armR: [[15, 21], [10, 12]], wand: -20, blow: [6, 8], eyes: "wide" });
  }, (i) => (i === 2 || i === 3 ? 2 : 1)),
  // Down again as lightly as she rose.
  lower: like("lower", (_, i, k) => (i ? draw({ ...STAND, y: 1, blow: [0, 4], flare: 1, eyes: "glad" }) : draw({ ...STAND, y: -4 + k * 3, armR: [[16, 20 + 3 * k], [11, 12 + 5 * k]], wand: -14, blow: [2, 16 - 6 * k], flare: 2, legR: [[27, 41 + 2 * k], [27, 52 + 2 * k]], legL: [[34, 41 + 2 * k], [33, 51 + 2 * k]], air: "both" })), (i) => (i ? 1 : 2)),
  // A deep dip and a leap up out of the dock on a column of light.
  leap: like("leap", (_, i, k) => {
    if (i === 0) return draw({ ...KNEEL, y: 9, armR: [[16, 26], [10, 29]], armL: [[43, 26], [46, 31]], openL: true, legL: [[38, 50], [38, 57]], wand: -70, eyes: "wide", blow: [0, 8] }, rays([30, 57], 14, 20, [[-1, 0], [1, 0]]));
    if (i === 1) return draw({ ...FLOAT, x: 0, y: -6, blow: [0, -5], flare: -1, eyes: "wide", legR: [[27, 42], [28, 53]], legL: [[33, 42], [32, 53]] }, glints([30, 56], 8, 16, 0.3, 6));
    return draw({ ...FLOAT, x: 0, y: -10, blow: [[0, -5], [-8, -2], [8, 0]][k]! as unknown as Blow, sway: [0, -3, 3][k], phase: k * 3, eyes: "wide", legR: [[27, 36], [29, 47]], legL: [[34, 35], [30, 42]] }, glints([30, 50], 7, 18, 0.3 + k * 0.3, 6 + k), [back(`column:${15 - k * 4}`, () => column(15 - k * 4), 30 - ((15 - k * 4) >> 1), -37)]);
  }, (i) => (i === 2 ? 3 : 1)),
  lastStand: like("lastStand", lastStandFrame),
  lastStandAttacked: like("lastStandAttacked", lastStandFrame),
  fallen: like("fallen", (_, i) => fallenFrame(i)),
  // She sits up, picks up her crown, puts it on, and is off the ground again.
  rise: like("rise", (_, i, k) => {
    if (i === 0) return fallenFrame(0);
    // (The crown in her hand: found on the ground, lifted, and over her head.)
    const held = (d: Drawn, x: number, y: number): Drawn => ({ ...d, layers: [...d.layers, back("crown", () => crown, x, y)] });
    if (i === 1) return held(draw({ ...KNEEL, y: 13 - k, armR: [[17, 25], [13, 28]], armL: k ? [[44, 26], [51, 24]] : [[44, 30], [51, 39]], wand: -30, bare: true, tears: 2, nod: [2, 2], eyes: k ? "open" : "shut", blow: [-2, -2] }), 47, k ? 31 : 52);
    if (i === 2 && !k) return held(draw({ ...KNEEL, y: 9, armL: [[44, 13], [36, -4]], bare: true, tears: 1, eyes: "shut", blow: [0, 4] }), 26, -1);
    if (i === 2) return draw({ ...KNEEL, y: 7, armL: [[44, 15], [38, 1]], openL: true, tears: 1, eyes: "glad", blow: [0, 4] }, glints([30, 4], 6, 14, 0.4, 7));
    if (i === 3) return draw({ ...STAND, y: 3 - k * 3, armR: [[16, 24 - k * 5], [11, 20 - k * 8]], wand: -14, armL: [[43, 24], [46, 30]], openL: true, eyes: "glad", blow: [0, 8 + k * 6], flare: 1 });
    return raisedFrame(k, {}, 14 - k * 2);
  }, (i) => (i === 0 ? 1 : i === 4 ? 3 : 2)),
  // Her portraits: the wand up beside her face and a wink; and battle-worn, her crown askew.
  portrait: like("portrait", () => {
    const p: Pose = { ...STAND, y: 1, armR: [[18, 26], [13, 24]], wand: -10, eyes: "wink", blow: [5, 6], phase: 2 };
    const [x, y] = endAt(p);
    return draw(p, rays([x + 1, y + 4], 6, 8));
  }),
  portraitHurt: like("portraitHurt", () => draw({ ...STAND, y: 2, armR: [[18, 26], [13, 24]], wand: -16, eyes: "hurt", tears: 3, blow: [-2, -2], phase: 3 }, [[25, 13, "M"], [25, 14, "M"], [36, 9, "M"], [28, 27, "M"], [21, 23, "M"]].map(([x, y, k]) => speck(x as number, y as number, k as string)))),
};

export const REINA: Character = {
  id: "reina",
  boss: true,
  name: "Reina",
  w: GOD_KING.w,
  h: GOD_KING.h,
  foot: GOD_KING.foot,
  palette: REINA_PALETTE,
  halo: "#4a3547",
  // A chroma: her jacket, boots and the skirt's dark squares in its color; her ribbons, edging and the wand's gem in its partner's.
  looks: {
    black: REINA_BLACK,
    ...chromaLooks(({ cloth: [a, b, c, d], trim: [t0, t1, t2, t3], cloak: [, x, X, w] }) => ({ a, b, c, d, n: d, N: d, r: t0, R: t1, q: t3, y: t0, Y: t2, z: t0, Z: t1, x, X, w })),
  },
  parts: PARTS,
  anims: { ...ANIMS, cant: CANT },
};

/** Where the wand's end is, from the top-left of her square, in squares: thrown out, and held high (KING_TIP). */
const inSquares = ([x, y]: Pt): Pt => [x / SIZE, y / SIZE];
export const REINA_TIP = { point: inSquares(endAt(POINT)), raised: inSquares(endAt(FLOAT)) };
/** The part of her her banners show. */
export const REINA_PORTRAIT = { x: OX + 5, y: OY - 8, w: 50, h: 37 } as const;
