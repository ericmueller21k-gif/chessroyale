/**
 * The Baboon: a champion (champions.ts) of the silly line. Wiry and wild: long arms, a shaggy mane, a red nose between blue cheeks, bared
 * fangs and a pink rear. Drawn facing front, light from the top left, in the God King's frame (god-king.ts: 60 x 60, his feet at the
 * bottom center).
 *
 * Only the God King's timing is his (`likeKing`: the frames' times and cues); every move is his own (Eric, Dec 21: "goes ape"): he
 * bounces, scratches and thumps his chest, hops shaking both fists, hurls a banana to move a piece, slams both fists for each blow of a
 * strike (what lands on the board: baboon-fx.tsx), pounds the ground under the blows of his Last Stand and drops flat. A pose gives his
 * hips, his hands and his feet, and his elbows and knees follow (`joint`), so his arms stretch and his body squashes. His fur is the cloth
 * of a chroma, his mane the trim; the `black` look, his own secondary colors, darkens his fur only.
 */
import { canvas, ellipse, toGrid, type Canvas } from "./paint.ts";
import { lazyAnim, lieDown, type Character, type Frame, type Layer, type Part, type Speck } from "./sprite.ts";
import { GOD_KING, GOD_KING_BOX, type GodKingAnim, type KingBeat } from "./god-king.ts";
import { chromaLooks } from "./champion-chromas.ts";
import { likeKing } from "./champion-frames.ts";

export const BABOON_PALETTE = {
  k: "#0c0a0c", // outline
  a: "#a98e5c", // fur, light to dark (the black look swaps these four)
  b: "#7f6840",
  c: "#5a482e",
  d: "#3a2e20",
  m: "#ffdf8e", // mane, light to dark
  M: "#e6ac48",
  n: "#b27428",
  N: "#744618",
  p: "#6b6070", // bare skin: hands, feet, round his eyes
  P: "#48404e",
  Q: "#2c2632",
  s: "#c9a48c", // belly
  S: "#9b7663",
  r: "#ff7a5e", // nose
  R: "#dd3026",
  q: "#94161e",
  A: "#a9d0ff", // cheeks: ridges and grooves
  B: "#5a93ee",
  C: "#2c57b4",
  y: "#ffd23e", // eyes
  Y: "#f08c1c",
  e: "#1a0e0e",
  f: "#ffffff", // fangs, the whites of his eyes
  F: "#d8d2bc",
  o: "#5a0f1c", // his mouth inside
  t: "#f0708a", // tongue
  T: "#b83c5a",
  u: "#ff9fb4", // rear
  U: "#ec6286",
  w: "#ac3a5e",
  v: "#ff6250", // the few stylized drops
  V: "#d8302c",
  x: "#e8b9a4", // scratches through his fur
  g: "#ffffff", // sparks, white-hot to red
  G: "#ffe9a8",
  h: "#ffab3d",
  H: "#e0512c",
  i: "#ded6c6", // dust, light to dark
  I: "#b3a690",
  j: "#7d7262",
  l: "#c8d2e4", // the blur of a swing
  L: "#7f8aa3",
  z: "#0d0e12", // ground shadow
} as const;

/** His own secondary colors: his fur nearly black. Everything else stays. */
export const BABOON_BLACK = { a: "#6a6676", b: "#464351", c: "#2e2b37", d: "#1d1b25" } as const;

type Pt = readonly [number, number];
const { x: OX, y: OY, size: SIZE } = GOD_KING_BOX;
const rounded = (n: number) => Math.round(n);
/** Deterministic noise (no trig, so every browser draws the same pixels). */
function hash(a: number, b: number): number {
  let h = Math.imul(a + 7, 374761393) ^ Math.imul(b + 13, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** A direction from an angle in degrees: 0 up, 90 to the right, -90 to the left, 180 down. */
const way = (deg: number): Pt => [Math.sin((deg * Math.PI) / 180), -Math.cos((deg * Math.PI) / 180)];

// ---- Parts.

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

/** A limb from joint to joint about its root (0, 0): tapered bones with hair along them and a ragged edge, lit from the top left. */
interface Bone {
  a: Pt;
  b: Pt;
  r0: number;
  r1: number;
}
function paintFur(bones: readonly Bone[], seed: number): { part: Part; at: Pt } {
  const xs = bones.flatMap((o) => [o.a[0], o.b[0]]);
  const ys = bones.flatMap((o) => [o.a[1], o.b[1]]);
  const x0 = Math.floor(Math.min(...xs) - 7);
  const y0 = Math.floor(Math.min(...ys) - 7);
  const cv = canvas(Math.ceil(Math.max(...xs) + 7) - x0 + 1, Math.ceil(Math.max(...ys) + 7) - y0 + 1);
  bones.forEach(({ a, b, r0, r1 }, n) => {
    const bx = b[0] - a[0];
    const by = b[1] - a[1];
    const len = Math.hypot(bx, by) || 1;
    for (let y = 0; y < cv.length; y++)
      for (let x = 0; x < cv[0]!.length; x++) {
        const px = x0 + x - a[0];
        const py = y0 + y - a[1];
        const along = (px * bx + py * by) / len;
        const across = (px * by - py * bx) / len;
        const t = Math.max(0, Math.min(1, along / len));
        const dx = px - t * bx;
        const dy = py - t * by;
        const r = r0 + (r1 - r0) * t;
        const tuft = hash(seed + n * 5 + Math.floor(along / 2), across < 0 ? 1 : 2) > 0.62 ? 0.8 : 0;
        if (Math.hypot(dx, dy) > r + tuft) continue;
        const hair = (hash(seed + rounded(across), Math.floor((along + rounded(across) * 2) / 3) + n * 9) - 0.5) * 0.3;
        const light = Math.max(0, Math.min(0.99, 0.56 - (0.34 * dx) / r - (0.36 * dy) / r + hair));
        cv[y]![x] = "dcba"[Math.floor(light * 4)]!;
      }
  });
  return { part: { grid: toGrid(cv) }, at: [x0, y0] };
}

/**
 * His trunk, `h` rows from shoulders to hips, wider as it's squashed; his shoulders `lean` pixels to a side of his hips. Its origin is the
 * middle of its top. `show`: his fur; his belly, bare and round, a part of its own over it, so a chroma's panes of glass
 * (stained-glass.ts) are cut from whole fur and keep their colors as he moves; or his fur from behind, with his pink rear.
 */
function paintTrunk(h: number, lean: number, show: "fur" | "belly" | "back"): { part: Part; at: Pt } {
  const wide = 1 + (20 - h) * 0.03;
  const half = [8, 10, 11.2, 11.6, 11.6, 11.2, 10.6, 9.8, 9.2, 8.8, 8.6, 8.8, 9.2, 9.6, 9.8, 9.8, 9.4, 8.6, 7.2, 5];
  const W = 30 + 2 * Math.abs(lean);
  const cv = canvas(W, h);
  const mid = W / 2;
  const at = (y: number) => mid - rounded(lean * (y / (h - 1)));
  for (let y = 0; y < h; y++) {
    const v = y / (h - 1);
    const r = half[rounded(v * 19)]! * wide + (hash(y >> 1, 77) > 0.6 ? 0.7 : 0);
    for (let x = 0; x < W; x++) {
      const nx = (x + 0.5 - at(y)) / r;
      if (Math.abs(nx) > 1) continue;
      const hair = (hash(x + y * 2, Math.floor(y / 3)) - 0.5) * 0.28;
      const light = Math.max(0, Math.min(0.99, 0.6 - 0.34 * nx - 0.3 * (v - 0.4) + hair));
      if (show !== "belly") {
        cv[y]![x] = "dcba"[Math.floor(light * 4)]!;
        continue;
      }
      const by = (v - 0.68) / 0.27;
      const bx = nx / 0.6;
      if (bx * bx + by * by < 1) cv[y]![x] = bx + by > 0.35 || (bx * bx + by * by > 0.72 && bx > -0.2) ? "S" : "s";
    }
  }
  if (show === "back")
    for (const side of [-1, 1]) {
      const cx = at(h - 1) + side * 4.4;
      const cy = h - 6.5;
      ellipse(cv, cx, cy, 4.8, 5.6, "w");
      ellipse(cv, cx - 0.4, cy - 0.5, 4.2, 4.8, "U");
      ellipse(cv, cx - 1.2, cy - 1.8, 2, 2, "u");
    }
  // (A neck, always hidden by his mane: the glass is cut along the longer way of a part, and with it that's up and down in every pose.)
  const neck = show === "fur" ? 10 : 0;
  for (let y = 0; y < neck; y++) cv.unshift(cv[0]!.map((_, x) => (Math.abs(x + 0.5 - mid) <= 7 ? "b" : ".")));
  return { part: { grid: toGrid(cv), outline: show !== "belly" }, at: [-at(0), -neck] };
}

/** Shaggy hair about a middle (0, 0): spikes round an oval, longer to the sides, each lit on its left; `wild` stands them on end. */
function paintMane(rx: number, ry: number, spikes: number, wild: number, seed: number): { part: Part; at: Pt } {
  const X = Math.ceil(rx + wild + 5);
  const Y = Math.ceil(ry + wild + 5);
  const cv = canvas(2 * X + 1, 2 * Y + 1);
  for (let y = -Y; y <= Y; y++)
    for (let x = -X; x <= X; x++) {
      const turn = (Math.atan2(x, -y) / (2 * Math.PI) + 1) * spikes;
      const n = Math.floor(turn) % spikes;
      const f = turn - Math.floor(turn);
      // (Each spike leans to one side: a long lit edge and a short dark one.)
      const lock = f < 0.62 ? f / 0.62 : (1 - f) / 0.38;
      const long = 2.6 + wild + 2.2 * hash(n, seed);
      const d = Math.hypot(x / rx, y / ry);
      const r = 1 + (long * lock - 1) / Math.max(rx, ry);
      if (d > r) continue;
      const light = 0.62 - (0.26 * x) / rx - (0.3 * y) / ry + (f < 0.62 ? 0.1 : -0.2) + (hash(n, seed + 3) - 0.5) * 0.2;
      cv[y + Y]![x + X] = "NnMm"[Math.floor(Math.max(0, Math.min(0.99, light)) * 4)]!;
    }
  return { part: { grid: toGrid(cv) }, at: [-X, -Y] };
}

/** His face, left half (its right edge is the middle): brows, then his eyes, his nose and the ridges of his cheeks. */
type Eyes = "open" | "wide" | "shut" | "hurt" | "out";
type Mouth = "grin" | "scream" | "ooh" | "shut" | "tongue";
const BROW = [".....bbabb", "...bbaabbb", "..baabbbbc", ".bbbbbbbbc"];
const EYES: Record<Eyes, readonly string[]> = {
  open: [".dddddccPP", ".QQkkddkRr", ".PQyykkkRr", ".PQyeyQPRr", ".PPYYQQPRr"],
  wide: ["dddddccPPP", ".Qkkkddcrr", ".QfffkkPRr", ".QfefyQPRr", ".PffyQPPRr"],
  shut: [".dddddccPP", ".QPPPPPPRr", ".PkPPPkPRr", ".PPkkkQPRr", ".PPQQQPPRr"],
  hurt: [".dddcccPPP", ".QkPPPPPRr", ".PQkkPPPRr", ".PPPkkkPRr", ".PQkkQPPRr"],
  out: [".dddddccPP", ".QkPPPkPRr", ".PPkPkPPRr", ".PPPkPPPRr", ".PPkPkQPRr"],
};
const CHEEKS = [".PBAABBPRr", ".BAAABBCRr", ".BCCCCBCRr", "..BAAABCRr", "..CCCCBqRr", "..BBBCqRRR"];
const NOSTRILS = "...CCqRkRR";
const MOUTHS: Record<Mouth, readonly string[]> = {
  grin: ["..kkkkkkkk", ".kFfkfkfkf", ".kofkkkkkk", ".kofkfkfkf", "..kkkkkkkk", "...PPPPPPP", "....QPPPPP"],
  scream: ["..kkkkkkkk", ".kFfoFoFoF", ".kofoooooo", ".kofoooooo", ".kooooottt", ".koofotttt", ".kfofoTTTT", "..kkfkkkkk", "...PPPPPPP", "....QQPPPP"],
  ooh: ["...PPPPPPP", "....PPkkkk", "....PPkooo", "....PPkooo", "....QPPkkk", ".....QPPPP"],
  shut: ["...PPPPPPP", "..PkkPPPPP", "...PPkkkkk", "...QPPPPPP", "....QQPPPP"],
  tongue: ["..PPPPPPPP", "..kkkkkkkk", "..PfoFottt", "...kkkkttT", "...QPPPktt", ".....QPPkt"],
};
const DARKER: Record<string, string> = { a: "b", b: "c", c: "d", A: "B", B: "C", r: "R", R: "q", P: "Q", y: "Y" };
function paintFace(eyes: Eyes, mouth: Mouth): { part: Part; at: Pt } {
  const rows = [...BROW, ...EYES[eyes], ...CHEEKS, NOSTRILS, ...MOUTHS[mouth]];
  const grid = rows.map((row, y) => {
    const right = [...row].reverse();
    // (The right half is out of the light: its far side a shade darker, and the nose's.)
    const shaded = right.map((k, i) => ((i > 5 || (y > 3 && i < 3)) && DARKER[k] && !(y >= rows.length - MOUTHS[mouth].length && k !== "P") ? DARKER[k]! : k)).join("");
    return row + shaded;
  });
  return { part: { grid }, at: [-10, -11] };
}
/** The back of his head: fur running down into his mane. */
function paintBackOfHead(): { part: Part; at: Pt } {
  const cv = canvas(20, 20);
  for (let y = 0; y < 20; y++)
    for (let x = 0; x < 20; x++) {
      const [nx, ny] = [(x + 0.5 - 10) / 9, (y + 0.5 - 10) / 10];
      if (nx * nx + ny * ny > 1) continue;
      cv[y]![x] = "dcba"[Math.floor(Math.max(0, Math.min(0.99, 0.6 - 0.3 * nx - 0.3 * ny + (hash(x, y >> 2) - 0.5) * 0.4)) * 4)]!;
    }
  return { part: { grid: toGrid(cv), outline: false }, at: [-10, -11] };
}

const plainPart = (grid: readonly string[], at: Pt) => () => ({ part: { grid }, at });
/** His hands: a fist from the front, an open hand with its fingers up, and knuckles on the ground. */
const HANDS = {
  fist: plainPart([".p.p.P.", "pPkPkPQ", "pPkPkPQ", "PQkQkQQ", "PPPPPPQ", ".PPPQQ."], [-3, -3]),
  open: plainPart(["p.p..P.", "p.pP.PP", "pppP.PQ", ".pPPPPQ", "PpPPPQ.", ".PPPQQ.", "..PQQ.."], [-3, -4]),
  knuckles: plainPart([".pPPP..", "pPPPPQ.", "pPPPPQQ", "PkPkPkQ", "Q.Q.Q.Q"], [-3, -2]),
  // A banana in his fist, about to go.
  banana: plainPart([".....yY", "....yyY", "p.p.yyY", "pPkykYQ", "PyyyYPQ", "yyYPPPQ", ".PPPQQ."], [-3, -3]),
} as const;
type Hand = keyof typeof HANDS;
/** His long foot, its toes to the left, flat; and dangling in the air. */
const FOOT = plainPart(["....pPPP..", "..ppPPPPQ.", "ppPPPPPPQQ", "PkPkPQQQQQ"], [-7, -1]);
const TOES = plainPart(["pPPQ", "pPPQ", "pPPQ", "pPPQ", "PkPQ", "P.PQ"], [-2, 0]);
const EAR = plainPart([".pP.", "pQQP", "pQPQ", ".PQ."], [-2, -2]);

/** His tail from its root (0, 0), arching up and out to the right, `curl` how high, waving at `phase` (of 8), a tuft at its end. */
function paintTail(curl: number, phase: number): { part: Part; at: Pt } {
  const cv: Canvas = canvas(34, 48);
  const [ox, oy] = [4, 34];
  const sway = Math.sin((phase / 8) * 2 * Math.PI);
  const spot = (t: number): Pt => [ox + 18 * Math.sin(t * 2.1) + sway * 3 * t * t, oy + 5 * Math.sin(t * 3.1) * (1 - t) - curl * t * t + sway * 1.5 * t];
  for (let i = 0; i <= 60; i++) {
    const t = i / 60;
    const [x, y] = spot(t);
    const tuft = t > 0.82;
    const r = tuft ? 2.6 - Math.abs(t - 0.91) * 9 : 1.5 - 0.3 * t;
    for (let Y = Math.floor(y - r); Y <= y + r; Y++)
      for (let X = Math.floor(x - r); X <= x + r; X++) {
        const [dx, dy] = [X + 0.5 - x, Y + 0.5 - y];
        if (dx * dx + dy * dy > r * r + 0.4 || !cv[Y]?.[X]) continue;
        const lit = dx + dy < -r * 0.3;
        cv[Y]![X] = tuft ? (lit ? "m" : dx + dy > r * 0.6 ? "n" : "M") : lit ? "a" : dx + dy > r * 0.5 ? "d" : "b";
      }
  }
  return { part: { grid: toGrid(cv) }, at: [-ox, -oy] };
}
const shadow = () => {
  const cv = canvas(34, 3);
  ellipse(cv, 17, 1.5, 17, 1.5, "z");
  return { part: { grid: toGrid(cv), outline: false } };
};

// ---- Poses.

interface Pose {
  /** His hips' move from standing by: sideways and down. */
  x?: number;
  y?: number;
  /** How much taller than usual his trunk is: he squashes (below 0) and stretches. */
  tall?: number;
  /** His shoulders and head, sideways from his hips. */
  lean?: number;
  /** His head's own move. */
  nod?: Pt;
  /** Where his hands are, on the frame's own place (`R` his right, on our left), and what they do. */
  handR: Pt;
  handL: Pt;
  R?: Hand;
  L?: Hand;
  /** Which way each elbow bends, and how much: out (1, unless given) or in (-1). */
  bendR?: number;
  bendL?: number;
  /** Arms in front of his head and mane. */
  front?: "R" | "L" | "both";
  /** Where his feet are; `air`: dangling. */
  footR?: Pt;
  footL?: Pt;
  air?: boolean;
  eyes?: Eyes;
  mouth?: Mouth;
  /** His hair standing on end, in pixels. */
  wild?: number;
  /** His tail's height and wave. */
  curl?: number;
  phase?: number;
  back?: boolean;
  /** Scratches through his fur, worse at each level. */
  hurt?: number;
  hit?: boolean;
}

/** The joint between a limb's two ends: two bones of `bone` pixels, bent to `side`; pulled further apart, they stretch. */
function joint(from: Pt, to: Pt, bone: number, side: number): Pt {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const d = Math.hypot(dx, dy) || 1;
  const out = Math.min(bone * 0.8, Math.sqrt(Math.max(4, bone * bone - (d * d) / 4))) * side;
  return [rounded((from[0] + to[0]) / 2 + (dy / d) * out), rounded((from[1] + to[1]) / 2 - (dx / d) * out)];
}
const whole = ([x, y]: Pt): Pt => [rounded(x), rounded(y)];

/** Scratches, worse at each level: an arm and his brow, his chest, then his belly and the other arm. From his shoulders' middle. */
const SCRATCHES: readonly (readonly Pt[])[] = [
  [[-6, 5], [-5, 6], [-4, 7], [7, -14], [8, -13], [-9, 3]],
  [[5, 5], [4, 6], [3, 7], [7, 6], [6, 7], [5, 8]],
  [[-3, 12], [-2, 13], [-1, 14], [9, 3], [10, 4], [-8, -12], [-7, -11]],
];

function figure(p: Pose): { layers: Layer[]; specks: Speck[] } {
  const { tall = 0, lean = 0, back = false } = p;
  const [x, y] = whole([p.x ?? 0, p.y ?? 0]);
  const [nx, ny] = whole(p.nod ?? [0, 0]);
  const h = 20 + tall;
  const hips: Pt = [30 + x, 48 + y];
  const top: Pt = [hips[0] + lean, hips[1] - h];
  const head: Pt = [top[0] + nx, top[1] - 8 + ny];
  const ph = (((p.phase ?? 0) % 8) + 8) % 8;
  const at = (m: { part: string; at: Pt }, [X, Y]: Pt, extra: Partial<Layer> = {}): Layer => ({ part: m.part, x: OX + X + m.at[0], y: OY + Y + m.at[1], ...extra });
  /** One mirrored: its origin stays where it is. */
  const flipped = (m: { part: string; at: Pt }, [X, Y]: Pt): Layer => {
    const w = PARTS[m.part]!.grid[0]!.length;
    return { part: m.part, x: OX + X - m.at[0] - w + 1, y: OY + Y + m.at[1], flipX: true };
  };
  const arm = (side: "R" | "L"): Layer[] => {
    const root: Pt = [top[0] + (side === "R" ? -9 : 9), top[1] + 4];
    const hand = whole(side === "R" ? p.handR : p.handL);
    const bend = ((side === "R" ? p.bendR : p.bendL) ?? 1) * (side === "R" ? -1 : 1);
    const down = hand[1] > root[1] ? 1 : -1;
    const el = joint(root, hand, 13, bend * down);
    const rel = (q: Pt): Pt => [q[0] - root[0], q[1] - root[1]];
    const fur = part(`arm:${side}:${rel(el)}:${rel(hand)}`, () => paintFur([{ a: rel(el), b: rel(hand), r0: 3, r1: 2.1 }, { a: [0, 0], b: rel(el), r0: 3.9, r1: 2.9 }], side === "R" ? 3 : 41));
    const kind = (side === "R" ? p.R : p.L) ?? "fist";
    const m = part(kind, HANDS[kind]);
    return [at(fur, root), side === "R" ? at(m, hand) : flipped(m, hand)];
  };
  const leg = (side: "R" | "L"): Layer[] => {
    const root: Pt = [hips[0] + (side === "R" ? -5 : 5), hips[1] - 4];
    const foot = whole((side === "R" ? p.footR : p.footL) ?? [side === "R" ? 19 : 41, 56]);
    const knee = joint(root, foot, 8, side === "R" ? -1 : 1);
    const rel = (q: Pt): Pt => [q[0] - root[0], q[1] - root[1]];
    const fur = part(`leg:${side}:${rel(knee)}:${rel(foot)}`, () => paintFur([{ a: rel(knee), b: rel(foot), r0: 3.4, r1: 2.5 }, { a: [0, 0], b: rel(knee), r0: 4.6, r1: 3.8 }], side === "R" ? 11 : 57));
    const m = p.air ? part("toes", TOES) : part("foot", FOOT);
    return [side === "R" ? at(m, foot) : flipped(m, foot), at(fur, root)];
  };
  const tail = at(part(`tail:${p.curl ?? 18}:${ph}`, () => paintTail(p.curl ?? 18, ph)), [hips[0] + (back ? 0 : 6), hips[1] - (back ? 12 : 5)]);
  const rear = part("rear", () => {
    const cv = canvas(9, 11);
    ellipse(cv, 4.5, 5.5, 4.5, 5.5, "w");
    ellipse(cv, 4, 5, 4, 4.8, "U");
    ellipse(cv, 3.6, 3.6, 2.2, 2.2, "u");
    return { part: { grid: toGrid(cv) }, at: [-4, -5] };
  });
  const wild = p.wild ?? 0;
  const mantle = at(part(`mantle:${wild}`, () => paintMane(14, 7, 17, wild * 0.6, 5)), [top[0], top[1] + 3]);
  const mane = at(part(`mane:${wild}`, () => paintMane(14, 13, 19, wild, 21)), [head[0], head[1] + 1]);
  const ears = [at(part("ear", EAR), [head[0] - 11, head[1] - 4]), flipped(part("ear", EAR), [head[0] + 10, head[1] - 4])];
  const face = back ? part("back", paintBackOfHead) : part(`face:${p.eyes ?? "open"}:${p.mouth ?? "grin"}`, () => paintFace(p.eyes ?? "open", p.mouth ?? "grin"));
  const inFront = (side: "R" | "L") => p.front === "both" || p.front === side;
  const layers: Layer[] = [
    at(part("shadow", shadow), [13, SIZE - 2]),
    ...(back ? [] : [tail, at(rear, [hips[0] + 9, hips[1] - 5])]),
    ...leg("L"),
    ...leg("R"),
    ...(inFront("L") ? [] : arm("L")),
    ...(inFront("R") ? [] : arm("R")),
    at(part(`trunk:${h}:${lean}:${back}`, () => paintTrunk(h, lean, back ? "back" : "fur")), top),
    ...(back ? [] : [at(part(`belly:${h}:${lean}`, () => paintTrunk(h, lean, "belly")), top)]),
    ...(back ? [tail] : []),
    mantle,
    mane,
    ...ears,
    at(face, head),
    ...(inFront("L") ? arm("L") : []),
    ...(inFront("R") ? arm("R") : []),
  ];
  const specks: Speck[] = [];
  for (const s of SCRATCHES.slice(0, p.hurt ?? 0)) s.forEach(([X, Y], i) => specks.push(speck(top[0] + X, top[1] + Y, i % 3 === 2 ? "V" : "x")));
  return { layers, specks };
}

// ---- What flies off him, as specks.

const speck = (x: number, y: number, k: string): Speck => [OX + rounded(x), OY + rounded(y), k];
/** A star of light, `r` long. */
function star([x, y]: Pt, r: number, turn = 0): Speck[] {
  const out: Speck[] = [];
  for (let j = 0; j < 8; j++) {
    const [ux, uy] = way(j * 45 + turn);
    for (let d = 1; d <= (j % 2 ? r * 0.6 : r); d++) out.push(speck(x + ux * d, y + uy * d, d < r * 0.35 ? "g" : d < r * 0.7 ? "G" : "h"));
  }
  return out;
}
/** Bits thrown out from a point: `n` of them, `d` away, in these colors. */
const bits = ([x, y]: Pt, n: number, d: number, seed: number, keys: string): Speck[] =>
  Array.from({ length: n }, (_, j) => {
    const [ux, uy] = way((j * 360) / n + hash(seed, j) * 40);
    const r = d * (0.6 + 0.6 * hash(seed + 1, j));
    return [speck(x + ux * r, y + uy * r, keys[j % keys.length]!), speck(x + ux * (r + 1), y + uy * (r + 1), keys[(j + 1) % keys.length]!)];
  }).flat();
const sparks = (c: Pt, n: number, d: number, seed: number) => bits(c, n, d, seed, "GhH");
/** Tufts of his fur knocked loose. */
const tufts = (c: Pt, n: number, d: number, seed: number) => bits(c, n, d, seed, "bMcn");
/** Dust thrown out to both sides of `cx` on the ground, `t` from 0 (thick) to 1 (gone), `wide` how far. */
function dust(cx: number, t: number, seed: number, wide = 1): Speck[] {
  const out: Speck[] = [];
  for (let j = 0; j < 10; j++) {
    const side = j % 2 ? 1 : -1;
    const x0 = cx + side * wide * (6 + (j >> 1) * 3.4 + 8 * t + hash(seed, j) * 3);
    const r = (4.6 - (j >> 1) * 0.55) * (1 - 0.5 * t) * (0.8 + 0.4 * hash(seed + 2, j));
    const y0 = 58 - r - hash(seed + 1, j) * (4 + 7 * t);
    for (let y = rounded(y0 - r); y <= Math.min(59, y0 + r); y++)
      for (let x = rounded(x0 - r); x <= x0 + r; x++) {
        const [dx, dy] = [x - x0, y - y0];
        if (dx * dx + dy * dy > r * r || (t > 0.45 && (x + y) % 2) || (t > 0.75 && x % 2)) continue;
        const l = ((dx + r * 0.35) ** 2 + (dy + r * 0.35) ** 2) / (r * r);
        out.push(speck(x, y, l < 0.25 ? "i" : l < 0.8 ? "I" : "j"));
      }
  }
  return out;
}
/** Three claws' marks about `c`, from one angle to another: white-hot, their tails red; `fade` breaks them up. */
function claws([cx, cy]: Pt, r: number, from: number, to: number, fade: boolean): Speck[] {
  const out: Speck[] = [];
  const n = Math.ceil((Math.abs(to - from) * Math.PI * r) / 180);
  for (let j = 0; j < 3; j++)
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      if (t < j * 0.07 || (fade && (i + j) % 2)) continue;
      const [ux, uy] = way(from + (to - from) * t);
      const thick = t > 0.35 && t < 0.92 ? 2 : 1;
      for (let d = 0; d < thick; d++) out.push(speck(cx + ux * (r - j * 5 - d), cy + uy * (r - j * 5 - d), fade ? (d ? "H" : "h") : t < 0.35 ? "H" : t < 0.6 ? "h" : d ? "G" : "g"));
    }
  return out;
}
/** The blur behind a fist that just came from `a` to `b`: lines thinning out toward where it was. */
function streak(a: Pt, b: Pt): Speck[] {
  const out: Speck[] = [];
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const d = Math.hypot(dx, dy) || 1;
  for (const o of [-3, 0, 3])
    for (let i = Math.abs(o); i < d * (o ? 0.6 : 0.85); i++) {
      if (i < 4 || (i > d * 0.35 && i % 2) || (i > d * 0.6 && i % 3)) continue;
      out.push(speck(b[0] - (dx / d) * i + (dy / d) * o, b[1] - (dy / d) * i - (dx / d) * o, i < d * 0.4 ? "l" : "L"));
    }
  return out;
}
/** His voice, as lines bursting from his mouth to both sides. */
const shoutLines = ([x, y]: Pt, near: number, long: number): Speck[] =>
  [-1, 1].flatMap((side) => [60, 85, 110].flatMap((deg) => Array.from({ length: long }, (_, i) => {
    const [ux, uy] = way(deg * side);
    return speck(x + ux * (near + i), y + uy * (near + i), i < long / 2 ? "g" : "G");
  })));
/** Stars going round his head: he's dizzy. */
const dizzy = ([x, y]: Pt, turn: number): Speck[] =>
  [0, 120, 240].flatMap((o) => {
    const [ux, uy] = way(turn + o);
    const [sx, sy] = [x + ux * 16, y - 17 + uy * 3];
    return ([[0, 0, "g"], [1, 0, "y"], [-1, 0, "y"], [0, 1, "y"], [0, -1, "y"]] as const).map(([a, b, k]) => speck(sx + a, sy + b, k));
  });

// ---- Frames.

/** A blow landing: he flashes red-white. */
const FLASH: Record<string, string> = { a: "#ffffff", b: "#ffd9d2", c: "#ff9e8f", d: "#c8453b", m: "#ffffff", M: "#ffe3dc", n: "#ffb0a2", N: "#d8584c", s: "#ffffff", S: "#ffd9d2" };
type Drawn = Omit<Frame, "ms" | "cue">;
function draw(p: Pose, extra: readonly Speck[] = []): Drawn {
  const { layers, specks } = figure(p);
  // (Nothing flies off under the ground.)
  return { layers, specks: [...specks, ...extra].filter(([, Y]) => Y < OY + SIZE), pal: p.hit ? FLASH : {} };
}
/** Where his mouth is in a pose. */
const mouthOf = (p: Pose): Pt => [30 + rounded(p.x ?? 0) + (p.lean ?? 0) + rounded(p.nod?.[0] ?? 0), 31 + rounded(p.y ?? 0) - (p.tall ?? 0) + rounded(p.nod?.[1] ?? 0)];
/** The same picture turned `quarters` (counterclockwise) about a point of his drawing space: a somersault, a fall. */
function turned(d: Drawn, quarters: number, [cx, cy]: Pt, [dx, dy]: Pt = [0, 0]): Drawn {
  let now = { layers: d.layers.filter((l) => l.part !== "shadow"), specks: [...(d.specks ?? [])] };
  for (let q = 0; q < quarters; q++) now = lieDown(PARTS, now, OX + cx, OY + cy);
  return { ...d, layers: now.layers.map((l) => ({ ...l, x: l.x + dx, y: l.y + dy })), specks: now.specks.map(([x, y, k]): Speck => [x + dx, y + dy, k]) };
}

/** Standing by: hunched on his knuckles, his arms hanging to the ground. */
const BASE: Pose = { handR: [11, 55], handL: [49, 55], R: "knuckles", L: "knuckles" };
/** Coiled low on his fists, about to spring. */
const COILED: Pose = { ...BASE, y: 5, tall: -5, handR: [8, 56], handL: [52, 56], wild: 1, curl: 24 };
/** Up off the ground, his arms bent and both fists beside his head: in the dock, nothing of him goes higher than the God King at rest (clear of the clock and his bubble). */
const UP: Pose = { y: -3, tall: 1, handR: [4, 5], handL: [56, 6], R: "fist", L: "fist", footR: [22, 53], footL: [38, 54], air: true, eyes: "wide", mouth: "scream", wild: 2, curl: 8 };
/** The bolt: the whole of him hurled after his fist. */
const HURL: Pose = { x: -6, y: -2, tall: 0, lean: -7, nod: [-1, 0], handR: [-15, 10], handL: [53, 40], R: "open", L: "open", footR: [13, 54], footL: [47, 52], air: true, eyes: "wide", mouth: "scream", wild: 2, curl: 4 };
/** Both fists slammed on the ground before him. */
const SLAM: Pose = { x: -1, y: 5, tall: -5, lean: -2, nod: [0, -1], handR: [15, 56], handL: [43, 56], R: "knuckles", L: "knuckles", front: "both", eyes: "wide", mouth: "scream", wild: 4, curl: 26 };
/** Flung down beaten: his arms hang, his tongue's out. */
const SPENT: Pose = { ...BASE, y: 4, tall: -2, lean: -2, nod: [-1, 3], handR: [12, 54], handL: [47, 55], hurt: 3, eyes: "hurt", mouth: "tongue", curl: 2 };

/** His chest: where a fist thumps it, `side` which. */
const thump = (i: number, p: Partial<Pose> = {}): Pose => {
  const right = i % 2 === 0;
  return { y: 0, tall: 2 + (i % 2), lean: right ? 1 : -1, handR: right ? [25, 38] : [7, 30], handL: right ? [53, 30] : [35, 38], R: "fist", L: "fist", front: right ? "R" : "L", eyes: "wide", mouth: "scream", wild: 2 + (i % 2), curl: 24, phase: i * 2, ...p };
};
const knock = (i: number): Speck[] => bits(i % 2 ? [35, 38] : [25, 38], 5, 7, i, "gG");

/** Standing by: he bounces on his knuckles, scratches his head, then all at once hops, lands and thumps his chest. */
function idleFrame(i: number, k: number): Drawn {
  if (i < 6 || i > 21) {
    // The bounce: three beats up and down, his head swinging from side to side.
    const beat = [0, 2, 1][(i + 24) % 3]!;
    const side = Math.floor(i / 3) % 2 ? 1 : -1;
    return draw({ ...BASE, y: [2, -2, -1][beat]!, tall: [-3, 2, 0][beat]!, nod: [side * (beat ? 2 : 1), beat ? 0 : 1], mouth: i === 1 || i === 4 ? "ooh" : "grin", eyes: i === 5 ? "shut" : "open", phase: i, wild: beat === 1 ? 1 : 0 });
  }
  if (i < 11) {
    // A scratch on top of his head, quick, one eye on the board.
    const n = (i - 6) * 2 + k;
    return draw({ ...BASE, y: 1, tall: -1, lean: 1, nod: [2, 1], handR: [23 + (n % 2) * 3, 12 + (n % 4 > 1 ? 1 : 0)], R: "open", bendR: 1, front: "R", mouth: n < 6 ? "shut" : "ooh", eyes: n < 5 ? "shut" : "open", phase: i }, n % 2 ? tufts([25, 10], 3, 7, n) : []);
  }
  if (i === 11 || i === 12) return draw({ ...COILED, y: i === 11 ? 2 : 3, tall: i === 11 ? -2 : -4, mouth: "ooh", eyes: "wide", phase: i });
  if (i === 13) return draw({ ...UP, y: -1, tall: 2, handR: [5, 9], handL: [55, 9], R: "open", L: "open", footR: [22, 54], footL: [38, 54], phase: i }, dust(30, 0.5, 2));
  if (i === 14) return draw({ ...UP, y: -6, tall: -3, handR: [3, 11], handL: [57, 11], R: "open", L: "open", footR: [18, 50], footL: [42, 50], phase: i });
  if (i === 15) return draw({ ...UP, y: -2, tall: 1, handR: [4, 6], handL: [56, 6], R: "open", L: "open", footR: [21, 53], footL: [39, 53], phase: i });
  if (i === 16) return draw({ ...COILED, y: 3, tall: -4, wild: 3, eyes: "shut", phase: i }, dust(30, 0.1, 3));
  const n = (i - 17) * 2 + k;
  return draw(thump(n), knock(n));
}

/** Up on his toes, hopping, shaking both fists beside his head. */
function shaking(n: number, p: Partial<Pose> = {}): Pose {
  const hop = [0, -2, -4, -5, -4, -2][n % 6]!;
  const low = hop > -2;
  return { ...UP, y: hop + 2, tall: low ? 2 : 0, handR: [4 + (n % 2), 4 + (n % 2) * 6], handL: [55 + (n % 2), 10 - (n % 2) * 6], footR: low ? [20, 56] : [21, 55 + hop], footL: low ? [40, 56] : [39, 56 + hop], air: !low, phase: n, wild: 1 + (n % 2), nod: [n % 2 ? 1 : -1, 1], ...p };
}

/** Fallen: flat on his side, his tongue out, scratched all over; now and then a foot twitches. */
function fallenFrame(i: number): Drawn {
  const kick = i % 6 === 2 ? 3 : i % 6 === 3 ? 1 : 0;
  const down: Pose = { handR: [12, 40], handL: [51, 24], R: "open", L: "open", footR: [24, 60], footL: [43 + kick, 58 - kick], air: true, eyes: "out", mouth: "tongue", hurt: 3, curl: 0, phase: 0 };
  const lying = turned(draw(down), 1, [30, 30], [-5, 7]);
  return { ...lying, layers: [{ part: "shadow", x: OX + 13, y: OY + SIZE - 2 }, ...lying.layers] };
}

/** Rage before the blows: he pounds the ground, one fist after the other, then thumps his chest and screams. */
function rage(i: number, p: Partial<Pose> = {}): Drawn {
  const n = i % 12;
  if (n < 7) {
    const right = n % 2 === 0;
    const pose: Pose = { ...SLAM, y: 4, tall: right ? -4 : -3, lean: right ? -2 : 2, handR: right ? [12, 56] : [6, 18], handL: right ? [54, 18] : [47, 56], R: right ? "knuckles" : "fist", L: right ? "fist" : "knuckles", front: right ? "R" : "L", phase: i, ...p };
    return draw(pose, [...dust(right ? 12 : 47, 0.4, i, 0.5), ...streak(right ? [12, 20] : [47, 20], right ? [12, 50] : [47, 50])]);
  }
  const pose = thump(n, { phase: i, ...p });
  return draw(pose, [...knock(n), ...(n > 9 ? shoutLines(mouthOf(pose), 20, 5) : [])]);
}

/** His Last Stand, by the King's beats: the dive, the crash, his rage over the square, the blows, then his strength gone and his fall. */
function lastStandFrame(b: KingBeat, i: number): Drawn {
  if (b.fallen !== undefined) return fallenFrame(b.fallen);
  if (i === 0) return draw({ ...UP, y: -8, tall: 7, handR: [9, -17], handL: [51, -17], footR: [23, 52], footL: [37, 53] }, [...streak([12, -34], [12, -12]), ...streak([48, -34], [48, -12])]);
  if (b.arm === "plant" && b.flame !== "dim") return draw({ ...SLAM, y: b.crouch === 4 ? 7 : 4, tall: b.crouch === 4 ? -7 : -3 }, b.crouch === 4 ? [...dust(30, 0.1, 3), ...sparks([30, 57], 9, 22, 2)] : dust(30, 0.6, 4));
  if (b.arm === "guard") {
    const worn = b.cracks ?? 0;
    const tired = b.flame === "dim";
    if (b.cracks === undefined) return rage(i);
    if (b.hit) {
      // Thrown about: his head snaps one way and his arms another, fur flying.
      const side = hash(i, 5) < 0.5 ? -1 : 1;
      const [u, v] = [hash(i, 6), hash(i, 7)];
      const p: Pose = { y: 2 + worn, tall: rounded(3 - 6 * u), lean: 4 * side, nod: [3 * side, v < 0.5 ? -2 : 2], handR: [2 + 10 * u, 6 + 34 * v], handL: [58 - 10 * v, 40 - 34 * u], R: "open", L: "open", front: side < 0 ? "R" : "L", eyes: "hurt", mouth: "scream", wild: 4, hurt: worn, hit: true, phase: i, curl: 28 * v };
      const spot: Pt = [30 - side * (6 + 8 * u), 24 + 18 * v];
      return draw(p, [...star(spot, 6, i * 20), ...tufts(spot, 6, 13, i)]);
    }
    return tired
      ? draw({ ...SLAM, y: 5, nod: [i % 2 ? 1 : -1, 3], handR: [13, i % 4 < 2 ? 56 : 50], handL: [46, i % 4 < 2 ? 50 : 56], eyes: "hurt", mouth: i % 4 < 2 ? "scream" : "tongue", wild: 1, hurt: worn, phase: i })
      : rage(i % 14 < 7 ? i % 7 : 7 + (i % 5), { hurt: worn });
  }
  // Spent, reeling with stars round his head, then down on his fists and flat.
  if (b.arm === "plant") return draw({ ...SPENT, x: b.dx, y: b.bob === 4 ? 8 : 6, tall: b.bob === 4 ? -8 : -5, nod: [-2, b.bob === 4 ? 5 : 3], handR: [6, 56], handL: [54, 56], eyes: b.eyes === "out" ? "out" : "hurt" });
  const reel = (b.dx ?? 0) * 2;
  const p: Pose = { ...SPENT, x: reel, y: 2 + (b.bob ?? 0), lean: reel, nod: [reel, 2], handR: [9 + reel * 2, 48], handL: [51 + reel * 2, 46], R: "open", L: "open", eyes: "out", phase: i };
  return draw(p, dizzy([30 + 3 * reel, 25], i * 50));
}

const like = (name: GodKingAnim, frame: (b: KingBeat, i: number, k: number) => Drawn, split?: (i: number) => number) => likeKing(name, frame, split);
const FIST: Pt = [-18, 9];

const ANIMS: Record<GodKingAnim, ReturnType<typeof likeKing>> = {
  idle: like("idle", (_, i, k) => idleFrame(i, k), (i) => ((i > 5 && i < 11) || (i > 16 && i < 22) ? 2 : 1)),
  // Dropped in from above: flattened on landing, sprung up screaming, and down on his knuckles.
  appear: like("appear", (_, i) => [draw({ ...COILED, y: 7, tall: -7, eyes: "shut", wild: 4 }, dust(30, 0, 1)), draw({ ...UP, y: -5, tall: 6, handR: [3, 10], handL: [57, 10], R: "open", L: "open", footR: [20, 53], footL: [40, 53] }, dust(30, 0.5, 1)), draw({ ...BASE, y: 3, tall: -3, mouth: "scream", wild: 1 }, dust(30, 0.85, 1))][i]!),
  // Coiled on his fists, then up off them, both fists beside his head.
  raise: like("raise", (_, i, k) => [draw({ ...COILED, y: 3, tall: -4, mouth: "ooh", eyes: "wide" }), draw({ ...UP, y: -2, tall: 2, footR: [23, 55], footL: [37, 55] }, [...dust(30, 0.3, 5), ...streak([4, 40], [4, 10]), ...streak([56, 40], [56, 11])]), draw({ ...UP, y: -3 + k }, [...(k ? [] : star([4, 4], 5, 20)), ...shoutLines(mouthOf(UP), 20, 5 - k * 2)])][i]!, (i) => (i === 2 ? 2 : 1)),
  raised: like("raised", (_, i, k) => {
    const n = i * 2 + k;
    const p = shaking(n);
    return draw(p, [...(n % 6 ? [] : dust(30, 0.7, n)), ...(n % 6 === 3 ? shoutLines(mouthOf(p), 20, 4) : [])]);
  }, () => 2),
  // A banana from behind his head, hurled with the whole of him after it; then his fists hammered down, and up again.
  point: like("point", (_, i, k) => {
    if (i === 0) return draw({ ...COILED, x: 3, y: 3, tall: -3, lean: 5, handR: [49, 6], handL: [55, 38], R: "banana", L: "open", eyes: "wide", mouth: "ooh", wild: 1 });
    if (i < 3) return draw({ ...HURL, phase: i + k }, i === 1 ? [...streak([24, 16], [-8, 11]), ...sparks(FIST, 5, 5, 1)] : []);
    if (i === 3) return k ? draw({ ...SLAM, y: 4, tall: -4 }, dust(29, 0.1, 9)) : draw({ ...UP, y: 0, tall: 0, lean: -3 });
    return draw(shaking(1), dust(30, 0.6, 9));
  }, (i) => (i === 2 || i === 3 ? 2 : 1)),
  // One pounding blow, as a fist lands on the boss's king (baboon-fx.tsx): up beside his head, down on the ground with both, and up again.
  slash: like("slash", (_, i, k) => {
    if (i === 0) return draw({ ...UP, y: 0, tall: 2, handR: [6, 4], handL: [54, 4], footR: [21, 56], footL: [39, 56], air: false });
    if (i === 1) return draw({ ...SLAM, y: 4, tall: -4 }, [...dust(29, 0, 6), ...sparks([29, 56], 9, 18, 4), ...streak([13, 18], [13, 50]), ...streak([45, 18], [45, 50])]);
    if (i === 2) return draw({ ...SLAM, y: 3, tall: -4 + k }, dust(29, 0.25 + 0.2 * k, 6));
    if (i === 3) return draw(k ? { ...UP, y: 0, tall: 0, wild: 3 } : { ...SLAM, y: 2, tall: -2 }, dust(30, 0.65 + 0.2 * k, 6));
    return draw(shaking(1), dust(30, 0.9, 6));
  }, (i) => (i === 2 || i === 3 ? 2 : 1)),
  // Dropped back to the ground, squashed, and hunched on his knuckles again.
  lower: like("lower", (_, i, k) => (i ? draw({ ...BASE, y: 1, tall: -2 }) : k ? draw({ ...COILED, y: 3, tall: -4, eyes: "shut" }, dust(30, 0.4, 7)) : draw({ ...UP, y: 0, tall: 1, handR: [3, 14], handL: [57, 14], R: "open", L: "open", footR: [20, 55], footL: [40, 55], mouth: "ooh", wild: 3 })), (i) => (i ? 1 : 2)),
  // A crouch, a spring, and head over heels up out of the dock, his rear going by.
  leap: like("leap", (_, i, k) => {
    if (i === 0) return draw({ ...COILED, y: 7, tall: -7, mouth: "scream", eyes: "wide" });
    if (i === 1) return draw({ ...UP, y: -7, tall: 8, handR: [10, -16], handL: [50, -14], footR: [24, 52], footL: [36, 53] }, dust(30, 0.5, 6));
    const tucked: Pose = { y: -8, tall: -3, handR: [14, 44], handL: [46, 44], R: "open", L: "open", footR: [22, 47], footL: [38, 47], air: true, eyes: "wide", mouth: "scream", wild: 3, curl: 10, phase: k * 2, front: "both" };
    return [turned(draw(tucked), 1, [30, 28], [0, -4]), turned(draw({ ...tucked, tall: 4, back: true, front: undefined }), 2, [30, 28], [0, -4]), draw({ ...tucked, y: -12, tall: 4, handR: [9, 34], handL: [51, 34], back: true, front: undefined, footR: [20, 45], footL: [40, 45] }), draw({ ...UP, y: -13, footR: [20, 44], footL: [40, 44] })][k]!;
  }, (i) => (i === 2 ? 4 : 1)),
  lastStand: like("lastStand", lastStandFrame),
  lastStandAttacked: like("lastStandAttacked", lastStandFrame),
  fallen: like("fallen", (_, i) => fallenFrame(i)),
  // Up with a start: he shakes his head clear, pounds the ground, and goes ape again.
  rise: like("rise", (_, i, k) => {
    if (i === 0) return fallenFrame(0);
    if (i === 1) return draw({ ...SPENT, y: 8 - k * 2, tall: -7 + k * 2, hurt: 1, nod: [k ? 3 : -3, 3], eyes: k ? "shut" : "out", mouth: "shut", handR: [7, 56], handL: [53, 56] }, dizzy([30, 28], k * 60));
    if (i === 2) return draw({ ...COILED, hurt: 1, nod: [k ? -3 : 3, 1], eyes: "shut", mouth: "grin", wild: 2 + k * 2 }, tufts([30, 18], 5, 16, k));
    if (i === 3) return k ? draw({ ...SLAM, hurt: 1 }, dust(29, 0.1, 8)) : draw({ ...UP, y: -3, tall: 4, handR: [9, -10], handL: [51, -10], hurt: 1 });
    return k < 2 ? draw(thump(k, { hurt: 1 }), knock(k)) : draw({ ...UP, y: k === 2 ? -4 : 0, tall: 2, hurt: 1, ...(k === 3 ? { air: false, footR: [19, 56] as const, footL: [41, 56] as const, handR: [4, 6] as const } : {}) }, k === 2 ? star([5, 2], 6, 20) : shoutLines([30, 28], 20, 5));
  }, (i) => (i === 0 ? 1 : i === 4 ? 4 : 2)),
  // His portraits: a scream, both fists up beside his face; and battle-worn.
  portrait: like("portrait", () => draw({ y: 2, tall: 1, handR: [8, 25], handL: [52, 25], bendR: 1, bendL: 1, R: "fist", L: "fist", eyes: "wide", mouth: "scream", wild: 3, phase: 2 })),
  portraitHurt: like("portraitHurt", () => draw({ ...BASE, y: 1, nod: [-1, 1], eyes: "hurt", mouth: "tongue", hurt: 3, phase: 3 }, ([[21, 17, "v"], [21, 18, "V"], [37, 20, "v"], [37, 21, "V"], [24, 40, "v"]] as const).map(([x, y, k]) => speck(x, y, k)))),
};

/** No charges left (`cant`): palms up and shoulders high, he looks one way, then the other. */
const CANT_MS = [60, 90, 90, 90, 70] as const;
const cantFrame = (i: number): Drawn =>
  i === 4
    ? draw({ ...BASE, y: 1, tall: -1, mouth: "shut" })
    : draw({ y: i ? 0 : 2, tall: i ? 0 : -3, handR: i ? [1, 28 - (i % 2)] : [6, 42], handL: i ? [59, 28 - (i % 2)] : [54, 42], R: "open", L: "open", bendR: -1, bendL: -1, nod: [[0, -3, 3, -3][i]!, i ? 3 : 1], eyes: i === 3 ? "shut" : "open", mouth: i ? "ooh" : "shut", wild: i ? 1 : 0, phase: i });
const CANT = lazyAnim(() => ({ loop: false, frames: CANT_MS.map((ms, i) => ({ ms, ...cantFrame(i) })) }));

export const BABOON: Character = {
  id: "baboon",
  boss: true,
  name: "The Baboon",
  w: GOD_KING.w,
  h: GOD_KING.h,
  foot: GOD_KING.foot,
  palette: BABOON_PALETTE,
  halo: "#4a3a26",
  // A chroma: his fur in its color, his mane in its partner's, and his belly in the pale color of the two that have one.
  looks: { black: BABOON_BLACK, ...chromaLooks(({ cloth: [a, b, c, d], trim: [m, M, n, N], wraps }) => ({ a, b, c, d, m, M, n, N, ...(wraps && { s: wraps[0], S: wraps[2] }) })) },
  parts: PARTS,
  anims: { ...ANIMS, cant: CANT },
};

/** Where his bolts leave from, from the top left of his square, in squares: his hand as he hurls, and just over his fist (KING_TIP). */
export const BABOON_TIP = { point: [FIST[0] / SIZE, FIST[1] / SIZE], raised: [4 / SIZE, -1 / SIZE] } as const;
/** The part of him his banners show. */
export const BABOON_PORTRAIT = { x: OX + 5, y: OY + 2, w: 50, h: 37 } as const;
