/**
 * Reina: a champion (champions.ts), a pawn who promoted. A small queen's crown, very long hair in two high tails (one white, one black), a
 * fitted ivory jacket with a high collar, a checkered skirt over dark leggings, tall boots, a short cape, and a wand with a queen's crown
 * on its end. Drawn facing front, light from the top left, in the God King's frame (god-king.ts: 60 x 60, her feet at the bottom center).
 *
 * Only the God King's timing is hers (`likeKing`: the frames' times and cues); every move is her own. A pose is a set of joints (`Pose`),
 * and her hair and cape are painted along a curve that `blow` bends, so they stream with each move. Her magic moves as a queen does: in
 * straight and diagonal lines of light. The bolt leaves the wand's crown. The `black` look recolors her jacket, boots and cape only.
 */
import { canvas, toGrid } from "./paint.ts";
import { lieDown, type Character, type Frame, type Layer, type Part, type Speck } from "./sprite.ts";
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
  A: "#8a919f", // a pawn's shadow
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
  for (let y = 0; y < cv.length; y++)
    for (let x = 0; x < TAIL_BOX.w; x++) {
      const [px, py] = [x - TAIL_BOX.x, y - TAIL_BOX.y];
      let [best, at] = [1, -1];
      for (let n = 0; n <= N; n++) {
        const s = spine[n]!;
        const d = Math.hypot(px - s.x, py - s.y) / s.r;
        if (d < best) [best, at] = [d, n];
      }
      if (at < 0) continue;
      const s = spine[at]!;
      const [dx, dy] = [(px - s.x) / s.r, (py - s.y) / s.r];
      const near = spine[Math.min(N, at + 2)]!;
      const back = spine[Math.max(0, at - 2)]!;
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
      const y = rounded(CAPE_BOX.y + v * (H - by) + (v > 0.9 ? 0 : 0) + Math.abs(u) * -1.5 * v);
      if (y < 0 || y >= CAPE_BOX.h || x < 0 || x >= CAPE_BOX.w) continue;
      const fold = Math.sin(u * 9 + phase * 0.4) * 0.5 + 0.5;
      cv[y]![x] = v > 0.95 ? (u < 0 ? "y" : "Y") : v < 0.2 ? "w" : fold > 0.68 ? "x" : fold > 0.3 ? "X" : "w";
    }
  }
  return { grid: toGrid(cv) };
}

// ---- The wand: a slim gold shaft through her fist, a queen's crown on its end.

const GRIP = 7; // of the shaft, under her fist
const SHAFT = 11; // over it, to the crown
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
export interface Pose {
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
  /** Her left arm behind her trunk (her hand on her hip shows before it). */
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

export function figure(p: Pose): { layers: Layer[]; specks: Speck[] } {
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
  const ph = ((rounded(p.phase ?? 0) % 8) + 8) % 8;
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
  return { layers, specks: [] };
}

type Drawn = Omit<Frame, "ms" | "cue">;
export function draw(p: Pose, extra: readonly Speck[] = []): Drawn {
  const { layers, specks } = figure(p);
  return { layers, specks: [...specks, ...extra].filter(([, Y]) => Y < OY + SIZE) };
}

/** Standing by: her weight on one leg, a hand on her hip, the wand held up beside her. */
export const STAND: Pose = {
  armR: [[18, 26], [12, 22]],
  armL: [[43, 25], [36.5, 29.5]],
  legR: [[27, 46], [26, 57]],
  legL: [[34.5, 46], [37, 57]],
  wand: -8,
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
  looks: { black: REINA_BLACK },
  parts: PARTS,
  anims: { idle: { loop: true, frames: [{ ms: 100, ...draw(STAND) }] } },
};
export { endAt, handAt };
