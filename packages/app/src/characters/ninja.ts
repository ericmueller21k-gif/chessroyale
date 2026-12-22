/**
 * The Ninja: a champion (champions.ts), clad in black with a face wrap, a red headband and sash whose tails stream behind him, and
 * nunchucks. Drawn facing front, light from the top left, in the God King's frame (god-king.ts: 60 x 60, his feet at the bottom center).
 *
 * Only the God King's timing is his (`likeKing`: the frames' times and cues); every move is his own (Eric, Dec 21): he crouches
 * ready and twirls the nunchucks, whirls them over his head on one leg, throws stars from his free hand for the bolt, strikes in a flurry, somersaults
 * into his Last Stand, spins them as a shield against the blows, and kicks himself back up. A pose is a set of joints (`Pose`), so
 * his arms, legs and nunchucks go anywhere. The strike leaves the free stick's end. The `black` look, his own secondary colors, recolors his garb only.
 */
import { canvas, ellipse, poly, shade, toGrid } from "./paint.ts";
import { lazyAnim, lieDown, type Anim, type Character, type Frame, type Layer, type Part, type Speck } from "./sprite.ts";
import { GOD_KING, GOD_KING_BOX, type GodKingAnim, type KingBeat } from "./god-king.ts";
import { chromaLooks } from "./champion-chromas.ts";
import { likeKing } from "./champion-frames.ts";

export const NINJA_PALETTE = {
  k: "#0a0a10", // outline
  a: "#6c7183", // garb, light to dark (the black look swaps these four)
  b: "#474b5a",
  c: "#2f323e",
  d: "#1f212a",
  r: "#ff6250", // headband and sash, light to dark
  R: "#d8302c",
  q: "#8c1a22",
  v: "#ff6250", // the few stylized drops (red whatever his chroma)
  V: "#d8302c",
  m: "#d5d8e2", // the wraps on his forearms and shins
  M: "#9ba1b2",
  n: "#646a7c",
  t: "#f0c39a", // skin
  T: "#d19870",
  S: "#97634a",
  E: "#ffffff", // eyes
  e: "#2a1c1c",
  l: "#e0a75f", // the nunchucks' wood
  L: "#b0713a",
  j: "#6d3f22",
  y: "#ffffff", // their steel caps and chain
  g: "#c9d0de",
  G: "#8a93a8",
  f: "#ffffff", // the whirl and its sparks, white-hot to red
  F: "#ffe9a8",
  o: "#ffab3d",
  O: "#e0512c",
  x: "#aeb6c8", // the sticks' blur
  X: "#6d7488",
  w: "#c4c8d4", // smoke
  W: "#8a8fa0",
  s: "#0a0a10", // tears in his garb
  z: "#0d0e12", // ground shadow
} as const;

/** Black: dark gray-blue garb. Everything else stays. */
export const NINJA_BLACK = { a: "#93a9d0", b: "#5f769f", c: "#41547a", d: "#2b3957" } as const;

type Pt = readonly [number, number];
const { x: OX, y: OY, size: SIZE } = GOD_KING_BOX;
/** A direction from an angle in degrees: 0 up, 90 to the right, -90 to the left, 180 down. */
const way = (deg: number): Pt => [Math.sin((deg * Math.PI) / 180), -Math.cos((deg * Math.PI) / 180)];
const rounded = (n: number) => Math.round(n);

// ---- Parts.

/** His head: the hood, the red band, the slit with his eyes (`eyes`), the wrap over his nose and mouth. */
type Eyes = "open" | "shut" | "wide" | "hurt";
const SLIT: Record<Eyes, readonly string[]> = {
  open: ["SSSSSSSSSSSSSSSS", "SkkkTTttTTTTkkkS", "tEEEkkttTTkkEEES", "ttEEektTTTkeEESS", ".ttttTttTTTTSSS."],
  wide: ["SSSSSSSSSSSSSSSS", "kkkkTTttTTTTkkkk", "tEEEEkkTTkkEEEES", "tEEeektTTTkeeEES", ".tEEEtttTTTEEES."],
  shut: ["SSSSSSSSSSSSSSSS", "SkkkTTttTTTTkkkS", "tttTkkttTTkkTTTS", "tkkkkttTTTTkkkkS", ".ttttTttTTTTSSS."],
  hurt: ["SSSSSSSSSSSSSSSS", "STTkkTttTTTkkTSS", "tkkkTTttTTTTkkkS", "tkEEettTTTTeEEkS", ".tkkkTttTTTTkkk."],
};
const paintHead = (eyes: Eyes): Part => {
  const cv = canvas(24, 21);
  shade(
    cv,
    (x, y) => {
      const nx = (x + 0.5 - 12) / (y > 12 ? 10.6 - (y - 12) * 0.35 : 11.2);
      const ny = (y + 0.5 - 10.5) / 10.6;
      return nx * nx + ny * ny <= 1;
    },
    "dccbba",
    (x, y) => 0.98 - 0.032 * x - 0.028 * y,
  );
  // The band, its curve following his brow, lit from the left.
  for (let x = 0; x < 24; x++) {
    const dip = x < 3 || x > 20 ? 1 : 0;
    for (let y = 0; y < 3; y++) if (cv[5 + y - dip + 0]![x] !== ".") cv[5 + y - dip]![x] = y === 0 ? (x < 14 ? "r" : "R") : y === 1 ? (x < 6 ? "r" : x < 18 ? "R" : "q") : x < 10 ? "R" : "q";
  }
  SLIT[eyes].forEach((row, y) => [...row].forEach((k, x) => k !== "." && (cv[8 + y]![4 + x] = k)));
  // The wrap: its lit top edge over his nose, two folds.
  for (let x = 4; x < 20; x++) {
    const top = x > 9 && x < 14 ? 12 : 13;
    cv[top]![x] = x < 13 ? "a" : "b";
  }
  for (const [x, y] of [[6, 16], [7, 16], [8, 15], [9, 15], [13, 17], [14, 17], [15, 16], [16, 16], [17, 15], [10, 18], [11, 18], [12, 18]] as const) cv[y]![x] = "d";
  for (const [x, y] of [[6, 15], [7, 15], [8, 14], [9, 14], [12, 16], [13, 16]] as const) cv[y]![x] = "a";
  return { grid: toGrid(cv) };
};

/** His trunk, his shoulders `lean` pixels to a side of his hips: a crossed jacket, a mesh collar, a short split skirt under the sash. */
const TRUNK_H = 21;
const paintTrunk = (lean: number): Part => {
  const pad = 6;
  const cv = canvas(22 + 2 * pad, TRUNK_H);
  const at = (y: number) => pad + rounded(lean * Math.max(0, 1 - y / 14));
  const half = [8, 10, 10.6, 10.6, 10.2, 9.8, 9.4, 9, 8.6, 8.2, 8, 7.8, 7.6, 7.6, 7.8, 8, 8.4, 8.8, 9.2, 9.4, 9.4];
  for (let y = 0; y < TRUNK_H; y++) {
    const x0 = at(y);
    for (let x = 0; x < 22; x++) {
      if (Math.abs(x + 0.5 - 11) > half[y]!) continue;
      const light = 0.98 - 0.036 * x - 0.014 * y;
      let k = "ddccbba"[Math.max(0, Math.min(6, Math.floor(light * 7)))]!;
      // The crossed lapels: the left one over the right.
      const l1 = Math.abs(x - (4 + y * 0.95));
      const l2 = Math.abs(x - (18 - y * 0.95));
      if (y < 13 && l1 < 0.9) k = "a";
      else if (y < 13 && l1 < 1.9) k = "d";
      else if (y < 7 && l2 < 0.9) k = "b";
      else if (y < 7 && x > 4 + y && x < 18 - y) k = (x + y) % 2 ? "n" : "d";
      // The sash, a knot at his left hip.
      if (y >= 12 && y <= 15) k = y === 12 ? (x < 12 ? "r" : "R") : y === 15 ? "q" : x < 5 ? "r" : x < 15 ? "R" : "q";
      // The skirt's split.
      if (y > 16 && Math.abs(x - 11) < 0.6 + (y - 16) * 0.35) k = ".";
      cv[y]![x0 + x] = k;
    }
  }
  return { grid: toGrid(cv) };
};
const TRUNK_PAD = 6;

/** A run of capsules from joint to joint, lit from the top left; a wrapped one has its bands. */
interface Bone {
  a: Pt;
  b: Pt;
  r0: number;
  r1: number;
  wrap?: boolean;
}
function paintBones(bones: readonly Bone[]): { part: Part; x: number; y: number } {
  const xs = bones.flatMap((o) => [o.a[0], o.b[0]]);
  const ys = bones.flatMap((o) => [o.a[1], o.b[1]]);
  const x0 = Math.floor(Math.min(...xs) - 7);
  const y0 = Math.floor(Math.min(...ys) - 7);
  const cv = canvas(Math.ceil(Math.max(...xs) + 7) - x0 + 1, Math.ceil(Math.max(...ys) + 7) - y0 + 1);
  for (const { a, b, r0, r1, wrap } of bones) {
    const bx = b[0] - a[0];
    const by = b[1] - a[1];
    const l2 = bx * bx + by * by || 1;
    const len = Math.sqrt(l2);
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
        const light = Math.max(0, Math.min(0.99, 0.58 - (0.36 * dx) / r - (0.34 * dy) / r));
        cv[y]![x] = wrap ? (Math.floor(t * len + 0.4 * (dx + dy)) % 3 === 0 ? "n" : "nMm"[Math.floor(light * 3)]!) : "dcba"[Math.floor(light * 4)]!;
      }
  }
  return { part: { grid: toGrid(cv) }, x: x0, y: y0 };
}

const fist: Part = { grid: [".ttt.", "ttttT", "tTtTT", "tTTTS", ".TSS."] };
/** A flat hand, its fingers up: his guard. */
const palm: Part = { grid: [".t.t.", "ttttT", "ttttT", "ttttT", "tttTT", ".tTTS", ".TTS."] };
/** His hand flung open as he throws, its fingers toward the board. */
const openHand: Part = { grid: ["t..t...", ".t.tt..", "..ttttT", "tttttTT", "..tttTS", "...TTS."] };
/** A split-toed boot, its toe to the left. */
const boot: Part = { grid: ["....bbbc.", "..abbbcc.", "abbbbcccd", "abdbbcccd", "ddddddddd"] };
/** The same in the air, its toes down. */
const toes: Part = { grid: ["abbc", "abbc", "abcd", "bbcd", "bdcd", ".d.d"] };

const shadow = (): Part => {
  const cv = canvas(34, 3);
  ellipse(cv, 17, 1.5, 17, 1.5, "z");
  return { grid: toGrid(cv), outline: false };
};

/** A ribbon `n` pixels long streaming right from its knot, rising by `lift`, waving at `phase` (of 8). */
function paintRibbon(n: number, lift: number, phase: number, seed: number): Part {
  const cv = canvas(n + 2, 26);
  for (let x = 0; x < n; x++) {
    const t = x / n;
    const y = 12 - lift * t + Math.sin((phase / 8) * 2 * Math.PI - t * 5 + seed) * 2.6 * t + 3 * t * t;
    const thick = x > n - 3 ? 2 : 3;
    for (let d = 0; d < thick; d++) {
      const Y = rounded(y) + d;
      if (Y >= 0 && Y < 26) cv[Y]![x] = d === 0 ? "r" : d === 1 ? "R" : "q";
    }
  }
  return { grid: toGrid(cv) };
}

/** An end of his sash, hanging from its knot. */
const sashEnd = (n: number): Part => ({ grid: ["rRq", ...Array.from({ length: n - 2 }, (_, i) => (i % 4 === 3 ? "RRq" : "rRq")), ".Rq"] });

// ---- The nunchucks: the held stick through his fist, a chain, the free stick.

const GRIP = 3; // of the held stick, under his fist
const HELD = 9; // over it, to the chain
const CHAIN = 4;
const STICK = 13;
/** The held stick's end by the chain, and the free stick's two ends. */
function sticks(f: Pt, a1: number, a2: number): { top: Pt; from: Pt; end: Pt } {
  const [ux, uy] = way(a1);
  const top: Pt = [f[0] + ux * HELD, f[1] + uy * HELD];
  const [vx, vy] = way(a2);
  // Folded back on itself, the free stick hangs beside the held one.
  const fold = Math.max(0, -(ux * vx + uy * vy) - 0.6) * 2.5;
  const side = ux * vy - uy * vx < 0 ? -1 : 1;
  const c = CHAIN * (1 - fold * 0.75);
  const from: Pt = [top[0] + vx * c - vy * fold * 4 * -side, top[1] + vy * c + vx * fold * 4 * -side];
  return { top, from, end: [from[0] + vx * STICK, from[1] + vy * STICK] };
}
function paintSticks(a1: number, a2: number): { part: Part; r: number } {
  const r = 30;
  const c: Pt = [r, r];
  const cv = canvas(2 * r + 1, 2 * r + 1);
  const { top, from, end } = sticks(c, a1, a2);
  const [ux, uy] = way(a1);
  // The chain's links, then the sticks over its ends.
  const n = Math.max(2, Math.ceil(Math.hypot(from[0] - top[0], from[1] - top[1])));
  for (let i = 0; i <= n; i++) {
    const [x, y] = [rounded(top[0] + ((from[0] - top[0]) * i) / n), rounded(top[1] + ((from[1] - top[1]) * i) / n)];
    cv[y]![x] = i % 2 ? "G" : "y";
  }
  const stick = (p: Pt, q: Pt, capAt: "p" | "q") => {
    const bx = q[0] - p[0];
    const by = q[1] - p[1];
    const len = Math.hypot(bx, by);
    // Which side of it faces the light.
    const lit = by - bx < 0 ? 1 : -1;
    for (let y = 0; y < cv.length; y++)
      for (let x = 0; x < cv.length; x++) {
        const along = ((x - p[0]) * bx + (y - p[1]) * by) / len;
        const across = (((x - p[0]) * by - (y - p[1]) * bx) / len) * lit;
        if (along < -0.4 || along > len + 0.4 || Math.abs(across) > 1.55) continue;
        const cap = capAt === "p" ? along : len - along;
        const v = across > 0.5 ? 0 : across > -0.5 ? 1 : 2;
        cv[y]![x] = cap < 2 ? "ygG"[v]! : "lLj"[v]!;
      }
  };
  stick([c[0] - ux * GRIP, c[1] - uy * GRIP], top, "q");
  stick(from, end, "p");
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
  /** His body's move from standing tall: sideways and down. His feet stay where they're put. */
  x?: number;
  y?: number;
  /** His shoulders and head, sideways from his hips. */
  lean?: number;
  /** His head's own nod. */
  nod?: Pt;
  /** Elbow and hand, moving with his shoulders: `R` his right (on our left), which holds the nunchucks. */
  armR: Limb;
  armL: Limb;
  /** His left hand: flat unless closed. */
  shutL?: boolean;
  /** The nunchucks are in his left hand (`armL`), his right one open to throw. */
  throws?: boolean;
  /** Knee and foot, on the ground's own place. */
  legR: Limb;
  legL: Limb;
  /** Down on his heels: his legs before his trunk. */
  squat?: boolean;
  /** His feet in the air, toes down. */
  air?: "R" | "L" | "both";
  /** The held stick's angle and the free one's (`way`). */
  held: number;
  free: number;
  /** How far the free stick has just swung, in degrees: its blur. */
  swing?: number;
  eyes?: Eyes;
  /** The ribbons: how high they stream (from hanging, -6, to flying, 10) and their wave (of 8). */
  lift?: number;
  phase?: number;
  tears?: number;
  hit?: boolean;
}

const SHOULDER_R: Pt = [21, 29];
const SHOULDER_L: Pt = [39, 29];
const HIP_R: Pt = [26, 43];
const HIP_L: Pt = [34, 43];

/** Tears in his garb, worse at each level: the hood and a sleeve, then his chest, then his legs. */
const TEARS: readonly (readonly Pt[])[] = [
  [[22, 10], [23, 11], [22, 12], [40, 31], [41, 32], [40, 33]],
  [[24, 31], [25, 32], [24, 33], [25, 34], [34, 35], [35, 36], [34, 37]],
  [[25, 45], [26, 46], [25, 47], [36, 24], [37, 23], [36, 22], [20, 28], [21, 29]],
];

const key = (l: Limb) => l.flat().map((n) => rounded(n * 2) / 2).join(",");
/** Where a pose's hand and the nunchucks' free end are, in his drawing space. */
const handOf = (p: Pose, [, hand]: Limb): Pt => [hand[0] + (p.x ?? 0) + (p.lean ?? 0), hand[1] + (p.y ?? 0)];
const handAt = (p: Pose): Pt => handOf(p, p.throws ? p.armL : p.armR);
function endAt(p: Pose): Pt {
  const { end } = sticks(handAt(p), p.held, p.free);
  return [rounded(end[0]), rounded(end[1])];
}

function figure(p: Pose): { layers: Layer[]; specks: Speck[] } {
  const x = p.x ?? 0;
  const y = p.y ?? 0;
  const lean = p.lean ?? 0;
  const [nx, ny] = p.nod ?? [0, 0];
  const at = (name: string, X: number, Y: number, extra: Partial<Layer> = {}): Layer => ({ part: name, x: OX + rounded(X), y: OY + rounded(Y), ...extra });
  const limb = (name: string, root: Pt, l: Limb, dx: number, dy: number, bones: (root: Pt, l: Limb) => Bone[]): Layer => {
    const m = part(`${name}:${key([root, root])}:${key(l)}`, () => paintBones(bones(root, l)));
    return at(m.part, m.x + dx, m.y + dy);
  };
  const arm = (root: Pt, [e, h]: Limb): Bone[] => [
    { a: root, b: e, r0: 4.1, r1: 3.5 },
    { a: e, b: h, r0: 3.1, r1: 2.6, wrap: true },
  ];
  const leg = (root: Pt, [k, f]: Limb): Bone[] => [
    { a: k, b: f, r0: 3.4, r1: 2.8, wrap: true },
    { a: root, b: k, r0: 5, r1: 4.5 },
  ];
  const ph = ((p.phase ?? 0) % 8 + 8) % 8;
  const lift = p.lift ?? 2;
  const foot = (side: "R" | "L", [, f]: Limb): Layer =>
    p.air === "both" || p.air === side ? at(plain("toes", () => toes), f[0] - 2, f[1] - 1) : at(plain("boot", () => boot), side === "R" ? f[0] - 6 : f[0] - 2, f[1] - 2, side === "L" ? { flipX: true } : {});
  const sx = x + lean;
  const [hx, hy] = handAt(p);
  const [px, py] = handOf(p, p.armL);
  const [rx, ry] = handOf(p, p.armR);
  const st = part(`sticks:${rounded(p.held)}:${rounded(p.free)}`, () => {
    const s = paintSticks(rounded(p.held), rounded(p.free));
    return { part: s.part, x: -s.r, y: -s.r };
  });
  const legAt = (l: Limb, root: Pt): [Pt, Limb] => [[root[0] + x, root[1] + y], l];
  const legs = [limb("legL", ...legAt(p.legL, HIP_L), 0, 0, leg), foot("L", p.legL), limb("legR", ...legAt(p.legR, HIP_R), 0, 0, leg), foot("R", p.legR)];
  const wave = (phase: number) => ({ wave: { along: "rows", amp: 1.6, len: 16, phase: (ph * Math.PI) / 4 + phase, pin: "top" } }) as const;
  const layers: Layer[] = [
    at(plain("shadow", shadow), 13, SIZE - 2),
    at(plain(`ribbon:19:${lift}:${ph}:1`, () => paintRibbon(19, lift, ph, 1)), 40 + sx + nx, 1 + y + ny),
    at(plain(`ribbon:15:${lift - 5}:${ph}:2`, () => paintRibbon(15, lift - 5, ph, 2)), 40 + sx + nx, 3 + y + ny),
    ...(p.squat ? [] : legs),
    at(plain(`trunk:${lean}`, () => paintTrunk(lean)), 19 - TRUNK_PAD + x, 26 + y),
    ...(p.squat ? legs : []),
    ...[9, 12].map((n, i) => {
      // (Low down, its ends stop at the ground.)
      const long = Math.max(4, Math.min(n, 17 - rounded(y) - (i ? 0 : 2)));
      return at(plain(`sash:${long}`, () => sashEnd(long)), 36 - 3 * i + x, 41 + y, wave(1 - i));
    }),
    limb("armL", SHOULDER_L, p.armL, sx, y, arm),
    at(plain(`head:${p.eyes ?? "open"}`, () => paintHead(p.eyes ?? "open")), 18 + sx + nx, 6 + y + ny),
    ...(p.throws ? [at(st.part, hx + st.x, hy + st.y)] : []),
    p.shutL || p.throws ? at(plain("fist", () => fist), px - 2, py - 2, { flipX: true }) : at(plain("palm", () => palm), px - 2, py - 4, { flipX: true }),
    limb("armR", SHOULDER_R, p.armR, sx, y, arm),
    ...(p.throws ? [at(plain("open", () => openHand), rx - 3, ry - 3)] : [at(st.part, hx + st.x, hy + st.y), at(plain("fist", () => fist), hx - 2, hy - 2)]),
  ];
  const specks: Speck[] = p.swing ? blur(p) : [];
  for (const tear of TEARS.slice(0, p.tears ?? 0)) tear.forEach(([X, Y], i) => specks.push([OX + X + rounded(sx), OY + Y + rounded(y), i % 3 === 2 ? "T" : "s"]));
  return { layers, specks };
}

// ---- What flies off him, as specks.

/** Deterministic noise (no trig, so every browser draws the same pixels). */
function hash(a: number, b: number): number {
  let h = Math.imul(a + 7, 374761393) ^ Math.imul(b + 13, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const speck = (x: number, y: number, k: string): Speck => [OX + rounded(x), OY + rounded(y), k];
/** The free stick's blur: arcs behind it over the way it just came, thinning out. */
function blur(p: Pose): Speck[] {
  const { top } = sticks(handAt(p), p.held, p.free);
  const swing = p.swing!;
  const out: Speck[] = [];
  for (const [r, from] of [[17, 0], [16, 0], [12, 0.1], [8, 0.2]] as const) {
    const n = Math.max(4, Math.ceil((Math.abs(swing) * Math.PI * r) / 180));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      if (t < 0.08 || t < from) continue;
      if (t > 0.45 && (i + r) % 2) continue;
      if (t > 0.75 && i % 3) continue;
      const [ux, uy] = way(p.free - swing * t);
      out.push(speck(top[0] + ux * r, top[1] + uy * r, r === 17 ? (t < 0.4 ? "f" : t < 0.75 ? "x" : "X") : t < 0.5 ? "x" : "X"));
    }
  }
  return out;
}
/** A star of light, `r` long. */
function star([x, y]: Pt, r: number, turn = 0): Speck[] {
  const out: Speck[] = [];
  for (let j = 0; j < 8; j++) {
    const [ux, uy] = way(j * 45 + turn);
    for (let d = 1; d <= (j % 2 ? r * 0.6 : r); d++) out.push(speck(x + ux * d, y + uy * d, d < r * 0.35 ? "f" : d < r * 0.7 ? "F" : "o"));
  }
  return out;
}
/** A throwing star in his hand, edge to edge five pixels. */
const held = ([x, y]: Pt): Speck[] => [speck(x, y, "k"), ...[1, 2].flatMap((d) => [speck(x, y - d, "y"), speck(x - d, y, "y"), speck(x + d, y, "g"), speck(x, y + d, "G")])];
/** Sparks flying out from a point: `n` of them, `d` away. */
const sparks = ([x, y]: Pt, n: number, d: number, seed: number): Speck[] =>
  Array.from({ length: n }, (_, j) => {
    const [ux, uy] = way((j * 360) / n + hash(seed, j) * 40);
    const r = d * (0.6 + 0.6 * hash(seed + 1, j));
    return [speck(x + ux * r, y + uy * r, "F"), speck(x + ux * (r + 1), y + uy * (r + 1), j % 2 ? "o" : "O")];
  }).flat();
/** Smoke round his feet, `t` from 0 (thick) to 1 (gone): puffs to either side, each lit from the top left. */
function smoke(t: number, seed: number): Speck[] {
  const out: Speck[] = [];
  for (let j = 0; j < 12; j++) {
    const side = j % 2 ? 1 : -1;
    const cx = 30 + side * (9 + (j >> 1) * 3.2 + 6 * t + hash(seed, j) * 3);
    const r = (5.2 - (j >> 1) * 0.45) * (1 - 0.5 * t) * (0.8 + 0.4 * hash(seed + 2, j));
    const cy = 58 - r - hash(seed + 1, j) * (6 + 6 * t);
    for (let y = rounded(cy - r); y <= Math.min(59, cy + r); y++)
      for (let x = rounded(cx - r); x <= cx + r; x++) {
        const [dx, dy] = [x - cx, y - cy];
        if (dx * dx + dy * dy > r * r || (t > 0.45 && (x + y) % 2) || (t > 0.75 && x % 2)) continue;
        const [lx, ly] = [dx + r * 0.35, dy + r * 0.35];
        const l = (lx * lx + ly * ly) / (r * r);
        out.push(speck(x, y, l < 0.22 ? "y" : l < 0.75 ? "w" : "W"));
      }
  }
  return out;
}
/** The nunchucks whirling before him as a shield: a wheel round his fist, `gaps` (0 to 1) of it missing as he tires. */
function wheel([x, y]: Pt, turn: number, gaps: number): Speck[] {
  const out: Speck[] = [];
  for (const r of [25, 24, 18, 11]) {
    const n = rounded(r * 6.2);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 360;
      const behind = (((turn - a) % 180) + 180) % 180;
      if (behind > 125 - gaps * 80 || (behind > 45 && (i + r) % 2) || (behind > 85 && i % 3)) continue;
      const [ux, uy] = way(a);
      if (y + uy * r > 59) continue;
      out.push(speck(x + ux * r, y + uy * r, r >= 24 ? (behind < 35 ? "f" : behind < 80 ? "F" : "x") : behind < 45 ? "x" : "X"));
    }
  }
  return out;
}
/** A strike's crescent about `c`, from one angle to another: white, its edge gold and red; `fade` breaks it up. */
function crescent([cx, cy]: Pt, r: number, from: number, to: number, fade: boolean): Speck[] {
  const out: Speck[] = [];
  const n = Math.ceil((Math.abs(to - from) * Math.PI * r) / 180);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const [ux, uy] = way(from + (to - from) * t);
    const thick = rounded(5 * t ** 0.7 * Math.min(1, (1.08 - t) * 5));
    for (let d = 0; d < thick; d++) {
      if (fade && (i + d) % 2) continue;
      out.push(speck(cx + ux * (r - d), cy + uy * (r - d), fade ? (d ? "O" : "o") : d === 0 ? "f" : d === 1 ? "F" : d === 2 ? "o" : "O"));
    }
  }
  return out;
}

// ---- Frames.

/** A blow landing: he flashes red-white. */
const FLASH: Record<string, string> = { a: "#ffffff", b: "#ffd9d2", c: "#ff9e8f", d: "#c8453b", m: "#ffffff", M: "#ffd9d2", n: "#ff9e8f" };
type Drawn = Omit<Frame, "ms" | "cue">;
function draw(p: Pose, extra: readonly Speck[] = []): Drawn {
  const { layers, specks } = figure(p);
  // (Nothing flies off under the ground.)
  return { layers, specks: [...specks, ...extra].filter(([, Y]) => Y < OY + SIZE), pal: p.hit ? FLASH : {} };
}
/** The same picture turned `quarters` (counterclockwise) about a point of his drawing space: a somersault, a fall. */
function turned(d: Drawn, quarters: number, [cx, cy]: Pt, [dx, dy]: Pt = [0, 0], keep: (part: string) => boolean = () => true): Drawn {
  let now = { layers: d.layers.filter((l) => l.part !== "shadow" && keep(l.part)), specks: [...(d.specks ?? [])] };
  for (let q = 0; q < quarters; q++) now = lieDown(PARTS, now, OX + cx, OY + cy);
  return { ...d, layers: now.layers.map((l) => ({ ...l, x: l.x + dx, y: l.y + dy })), specks: now.specks.map(([x, y, k]): Speck => [x + dx, y + dy, k]) };
}

/** Ready: low on both feet, the free stick hanging, his left hand flat before him. */
const READY: Pose = {
  y: 2,
  lean: -1,
  armR: [[14, 37], [10, 28]],
  armL: [[47, 37], [45, 28]],
  legR: [[17, 50], [15, 57]],
  legL: [[43, 50], [45, 57]],
  held: -28,
  free: 184,
};
/** On one leg like a crane, the nunchucks whirling over his head. */
const CRANE: Pose = {
  y: -3,
  armR: [[13, 17], [12, 2]],
  armL: [[50, 28], [54, 19]],
  legR: [[17, 42], [24, 49]],
  legL: [[34, 50], [33, 57]],
  air: "R",
  held: -5,
  free: 0,
  lift: 7,
};
/** His cuts: a deep lunge, the nunchucks whipped out straight from his hand. */
const WHIP: Pose = {
  x: -3,
  y: 4,
  lean: -4,
  armR: [[16, 20], [7, 10]],
  armL: [[49, 33], [55, 27]],
  legR: [[13, 48], [8, 57]],
  legL: [[42, 51], [52, 57]],
  held: -45,
  free: -45,
  lift: 9,
};
/** His throw: the same lunge, his open hand flung out at the board, the nunchucks passed to the other and held back. */
const CAST: Pose = { ...WHIP, throws: true, armR: [[14, 20], [5, 9]], armL: [[48, 37], [52, 30]], held: 35, free: 165, eyes: "wide" };
/** Crouched on three points: one hand on the ground, the nunchucks held back. */
const LANDED: Pose = {
  y: 9,
  lean: -3,
  squat: true,
  armR: [[12, 22], [6, 13]],
  armL: [[46, 38], [48, 46]],
  shutL: true,
  legR: [[15, 48], [13, 57]],
  legL: [[44, 52], [54, 57]],
  held: 30,
  free: 95,
  lift: 10,
};
const TUCKED: Pose = {
  y: -4,
  nod: [0, 2],
  armR: [[15, 36], [18, 43]],
  armL: [[45, 36], [42, 43]],
  shutL: true,
  legR: [[20, 38], [24, 47]],
  legL: [[40, 38], [36, 47]],
  air: "both",
  held: -60,
  free: -120,
  lift: 2,
};
const WIND: Pose = {
  x: 1,
  y: 3,
  lean: 3,
  armR: [[12, 21], [13, 10]],
  armL: [[45, 38], [42, 32]],
  legR: [[17, 50], [14, 57]],
  legL: [[43, 50], [47, 57]],
  held: 35,
  free: 110,
  lift: 4,
};
/** His shield: braced wide, the nunchucks' wheel before him. */
const SHIELD: Pose = {
  y: 3,
  armR: [[15, 39], [27, 36]],
  armL: [[49, 36], [52, 27]],
  legR: [[15, 50], [11, 57]],
  legL: [[45, 50], [49, 57]],
  held: 0,
  free: 0,
  lift: 7,
};
/** Spent: bent over, his hand on his knee, the nunchucks hanging. */
const SPENT: Pose = {
  y: 7,
  lean: -3,
  nod: [-1, 2],
  armR: [[14, 38], [11, 40]],
  armL: [[47, 38], [43, 42]],
  shutL: true,
  legR: [[18, 51], [15, 57]],
  legL: [[43, 51], [45, 57]],
  held: 238,
  free: 262,
  eyes: "hurt",
  lift: -4,
  tears: 3,
};

/** Standing by: he breathes, his ribbons stream, he blinks, and now and then he twirls the nunchucks and catches them. */
function idleFrame(i: number, k: number): Drawn {
  const breath = i % 12 >= 3 && i % 12 < 9 ? 1 : 0;
  const base: Pose = { ...READY, y: 2 + breath, phase: i, eyes: i === 4 || i === 20 ? "shut" : "open" };
  if (i < 9 || i > 16) return draw({ ...base, free: 184 + Math.round(7 * Math.sin((i / 24) * 4 * Math.PI)) });
  // The twirl, up beside his head: three turns, his hand coming round with it.
  const t = (i - 9) * 2 + k;
  const up = t === 0 || t === 15 ? 0.5 : 1;
  const wrist: Pt = [14 + [0, -0.5, 0, 0.5][t % 4]!, 28 - 15 * up + [0.5, 0, -0.5, 0][t % 4]!];
  return draw({ ...base, armR: [[14, 36 - 11 * up], wrist], held: -14 * (2 - up), free: 184 + t * 67.5, swing: t ? 70 : 0, lift: 3 });
}
/** The whirl over his head: `turn` in degrees. */
const whirl = (turn: number, p: Partial<Pose> = {}): Pose => ({ ...CRANE, held: -5 + rounded(5 * Math.sin((turn * Math.PI) / 180)), free: turn, swing: 110, ...p });
const like = (name: GodKingAnim, frame: (b: KingBeat, i: number, k: number) => Drawn, split?: (i: number) => number) => likeKing(name, frame, split);

/** Fallen: on his side, his garb torn, his eyes shut, the nunchucks lying by him; the ends of his ribbons still stir. */
function fallenFrame(i: number): Drawn {
  const down = draw({
    armR: [[15, 38], [13, 46]],
    armL: [[44, 38], [45, 46]],
    legR: [[24, 50], [22, 57]],
    legL: [[36, 50], [38, 57]],
    held: 0,
    free: 0,
    eyes: "shut",
    tears: 3,
    lift: -5,
    phase: [0, 0, 1, 1, 1, 0][i % 6]!,
  });
  const lying = turned(down, 1, [30, 30], [2, 11], (n) => !n.startsWith("sticks"));
  const st = part("sticks:-96:-70", () => {
    const s = paintSticks(-96, -70);
    return { part: s.part, x: -s.r, y: -s.r };
  });
  return { ...lying, layers: [{ part: "shadow", x: OX + 13, y: OY + SIZE - 2 }, ...lying.layers, { part: st.part, x: OX + 24 + st.x, y: OY + 55 + st.y }] };
}

/** His Last Stand, by the King's beats: the dive, the crash, the shield under the blows, then his strength gone and his fall. */
function lastStandFrame(b: KingBeat, i: number): Drawn {
  if (b.fallen !== undefined) return fallenFrame(b.fallen);
  if (i === 0) return draw({ ...CRANE, y: -6, legR: [[21, 42], [27, 46]], legL: [[34, 46], [31, 53]], air: "both", held: 20, free: 40, swing: 90, lift: 14, eyes: "wide" });
  if (b.arm === "plant" && b.flame !== "dim") return draw({ ...LANDED, y: b.crouch === 4 ? 10 : 8, eyes: "wide", swing: b.crouch === 4 ? 120 : 0 }, b.crouch === 4 ? [...smoke(0.4, 3), ...sparks([30, 57], 9, 20, 2)] : smoke(0.8, 4));
  if (b.arm === "guard") {
    const tired = b.flame === "dim";
    // (The wheel's two ends look alike, so the free stick is drawn at its upper one, never through the ground.)
    const turn = ((i * (tired ? 50 : 70) + 105) % 180) - 105;
    const p: Pose = { ...SHIELD, y: 3 + (b.bob ?? 0) * 2 + (b.cracks ?? 0), held: turn, free: turn, phase: i, tears: b.cracks, eyes: b.hit ? "hurt" : i % 8 < 4 ? "open" : "wide", hit: b.hit };
    const hub = handAt(p);
    const [ux, uy] = way(hash(i, 5) * 300 - 150);
    return draw(p, [...wheel(hub, turn, tired ? 0.8 : (b.cracks ?? 0) * 0.2), ...(b.hit ? star([hub[0] + ux * 22, hub[1] + uy * 22], 5, i * 20) : [])]);
  }
  // Spent, reeling, then to his knees.
  if (b.arm === "plant") return draw({ ...SPENT, y: b.bob === 4 ? 12 : 10, x: b.dx, squat: true, armR: [[13, 38], [11, 43]], armL: [[46, 38], [48, 43]], legR: [[16, 54], [23, 57]], legL: [[44, 54], [37, 57]], nod: [-2, b.bob === 4 ? 4 : 3], eyes: b.eyes === "out" ? "shut" : "hurt", held: 262, free: 272 });
  return draw({ ...SPENT, x: b.dx, y: 6 + (b.bob ?? 0), phase: i });
}

/** No charges left: his forearms snapped into an X before him, knocked together twice (his sound's two knocks), his head shaking "no". */
const REFUSES: Pose = { ...READY, lean: 0, y: 3, armR: [[17, 39], [37, 29]], armL: [[43, 39], [23, 29]], shutL: true, held: 24, free: 200, eyes: "shut" };
const cant = lazyAnim((): Anim => ({
  loop: false,
  frames: [
    { ms: 70, ...draw({ ...REFUSES, y: 5, nod: [0, 1] }, sparks([30, 33], 6, 5, 1)) },
    { ms: 50, ...draw({ ...REFUSES, y: 3, armR: [[15, 39], [33, 31]], armL: [[45, 39], [27, 31]], nod: [-1, 0] }) },
    { ms: 60, ...draw({ ...REFUSES, y: 5, nod: [-2, 1], phase: 1 }, sparks([30, 33], 6, 4, 2)) },
    { ms: 80, ...draw({ ...REFUSES, y: 4, nod: [2, 0], phase: 2 }) },
    { ms: 80, ...draw({ ...REFUSES, y: 4, nod: [-2, 0], phase: 3, eyes: "open" }) },
    { ms: 60, ...draw({ ...READY, y: 3, phase: 4 }) },
  ],
}));

const ANIMS: Record<GodKingAnim, ReturnType<typeof likeKing>> & { cant: Anim } = {
  cant,
  idle: like("idle", (_, i, k) => idleFrame(i, k), (i) => (i >= 9 && i <= 16 ? 2 : 1)),
  // Out of a puff of smoke: landed low on one hand, then up into his stance.
  appear: like("appear", (_, i) => [draw({ ...LANDED, eyes: "wide" }, smoke(0, 1)), draw({ ...LANDED, y: 7, free: 140, swing: 60 }, smoke(0.5, 1)), draw({ ...READY, y: 4, free: 200 }, smoke(0.85, 1))][i]!),
  // A low sweep that snaps up over his head as he rises onto one leg.
  raise: like("raise", (_, i, k) => [draw({ ...WIND, y: 7, held: 235, free: 268, swing: -70, armR: [[13, 35], [8, 38]] }), draw(whirl(-30, { y: 0, swing: 190, eyes: "wide" })), draw(whirl(70 + k * 110, { eyes: "wide" }), k ? [] : star([12, -9], 6, 20))][i]!, (i) => (i === 2 ? 2 : 1)),
  raised: like("raised", (_, i, k) => draw(whirl((i * 2 + k) * 60, { y: i >= 3 ? -2 : -3, phase: i * 2 + k, eyes: "wide" }), (i * 2 + k) % 3 ? [] : sparks([12, -10], 4, 19, i)), () => 2),
  // Three stars fanned in his hand by his ear, then thrown (they leave from it: ninja-fx.tsx); the nunchucks caught again after.
  point: like("point", (_, i, k) => {
    if (i === 0) return draw({ ...WIND, throws: true, armR: [[11, 24], [14, 11]], armL: [[45, 38], [47, 31]], held: 35, free: 175, eyes: "wide" }, [-4, 0, 4].flatMap((d) => held([17 + d, 6 + Math.abs(d) / 2])));
    if (i < 3) return draw({ ...CAST, phase: i + k }, i === 1 ? crescent([17, 32], 25, 50, -38, false) : k ? [] : crescent([17, 32], 25, 0, -38, true));
    if (i === 3 && !k) return draw({ ...CAST, x: -2, y: 3, armR: [[13, 25], [5, 18]], held: 20, free: 15, swing: -45, phase: 4 });
    if (i === 3) return draw({ ...WHIP, x: -2, y: 3, eyes: "wide", held: -35, free: 100, swing: 110, phase: 5 });
    return draw(whirl(-70, { y: 1, legR: [[17, 47], [16, 55]], swing: 120 }));
  }, (i) => (i === 2 || i === 3 ? 2 : 1)),
  // A flurry: across, back up, and across again before his hand comes home.
  slash: like("slash", (_, i, k) => {
    const c: Pt = [9, 24];
    const cut: Pose = { ...WHIP, x: -2, y: 5, eyes: "wide" };
    if (i === 0) return draw({ ...WIND, eyes: "wide" });
    if (i === 1) return draw({ ...cut, armR: [[13, 24], [5, 23]], held: -80, free: -88 }, crescent(c, 34, 20, -88, false));
    if (i === 2 && !k) return draw({ ...cut, armR: [[14, 33], [7, 36]], held: -115, free: -135, swing: -50 }, crescent(c, 34, -20, -125, true));
    if (i === 2) return draw({ ...cut, armR: [[13, 26], [7, 19]], held: -60, free: -50 }, crescent(c, 29, -140, -48, false));
    if (i === 3) return draw({ ...cut, armR: k ? [[14, 36], [19, 31]] : [[13, 22], [8, 14]], held: k ? 60 : -30, free: k ? 100 : 10, swing: 110 }, k ? [] : crescent(c, 29, -110, -20, true));
    return draw(whirl(-60, { y: 1, legR: [[17, 47], [16, 55]], swing: 120 }));
  }, (i) => (i === 2 || i === 3 ? 2 : 1)),
  // The free stick swung down and caught, and his stance again.
  lower: like("lower", (_, i, k) => (i ? draw({ ...READY, y: 3 }) : draw({ ...READY, y: 1 + k, armR: [[12, 30], [8, 18 + k * 6]], held: -20, free: 60 + k * 80, swing: 90, lift: 5 })), (i) => (i ? 1 : 2)),
  // A crouch, a spring, and a somersault up out of the dock.
  leap: like("leap", (_, i, k) => {
    if (i === 0) return draw({ ...READY, y: 9, armR: [[12, 36], [6, 34]], armL: [[48, 38], [52, 43]], shutL: true, held: 245, free: 235, eyes: "wide", lift: 0 });
    if (i === 1) return draw({ ...CRANE, y: -5, legR: [[25, 50], [23, 55]], legL: [[35, 49], [37, 54]], air: "both", free: 10, swing: 120, eyes: "wide", lift: -8 }, smoke(0.6, 6));
    return turned(draw({ ...TUCKED, eyes: "wide", phase: k * 2 }), (k + 1) % 4, [30, 28], [0, -4]);
  }, (i) => (i === 2 ? 4 : 1)),
  lastStand: like("lastStand", lastStandFrame),
  lastStandAttacked: like("lastStandAttacked", lastStandFrame),
  fallen: like("fallen", (_, i) => fallenFrame(i)),
  // He kicks himself up off his back, lands low, and whirls the nunchucks over his head.
  rise: like("rise", (_, i, k) => {
    if (i === 0) return fallenFrame(0);
    if (i === 1) return k ? draw({ ...TUCKED, y: 3, nod: [0, 0], tears: 1, lift: -6 }) : turned(draw({ ...TUCKED, tears: 1, held: 8, free: -4 }), 1, [30, 34], [0, 3]);
    if (i === 2) return draw({ ...LANDED, y: k ? 7 : 10, tears: 1 }, smoke(0.5 + k * 0.35, 8));
    if (i === 3) return draw({ ...WIND, y: 5 - k * 2, held: 240 + k * 45, free: 262 + k * 50, armR: k ? [[11, 30], [6, 22]] : [[13, 34], [8, 35]], swing: 90 });
    return draw(whirl(k * 120, { eyes: "wide", phase: k * 2 }), k ? [] : star([12, -9], 7, 20));
  }, (i) => (i === 0 ? 1 : i === 4 ? 4 : 2)),
  // His portraits: the nunchucks held out before him, the chain pulled tight; and battle-worn.
  portrait: like("portrait", () => draw({ ...READY, y: 0, lean: 0, armR: [[13, 38], [11, 31]], armL: [[48, 37], [46, 28]], held: -8, free: 24, swing: 70, eyes: "wide", lift: 7, phase: 2 })),
  portraitHurt: like("portraitHurt", () => draw({ ...READY, y: 1, lean: 0, armL: [[48, 37], [48, 44]], shutL: true, eyes: "hurt", tears: 3, lift: -2, phase: 3, armR: [[13, 38], [12, 30]] }, [[22, 19, "v"], [22, 20, "V"], [35, 22, "v"], [35, 23, "V"], [28, 34, "v"]].map(([x, y, k]) => speck(x as number, y as number, k as string)))),
};

export const NINJA: Character = {
  id: "ninja",
  boss: true,
  name: "The Ninja",
  w: GOD_KING.w,
  h: GOD_KING.h,
  foot: GOD_KING.foot,
  palette: NINJA_PALETTE,
  halo: "#4f2c33",
  // A chroma: his garb in its color, his headband and sash in its partner's.
  looks: { black: NINJA_BLACK, ...chromaLooks(({ cloth: [a, b, c, d], trim: [, r, R, q], wraps }) => ({ a, b, c, d, r, R, q, ...(wraps && { m: wraps[0], M: wraps[1], n: wraps[2] }) })) },
  parts: PARTS,
  anims: ANIMS,
};

/** Where his throwing hand is, and the free stick's end whirling straight up, from the top-left of his square, in squares (KING_TIP). */
const inSquares = ([x, y]: Pt): Pt => [x / SIZE, y / SIZE];
export const NINJA_TIP = { point: inSquares(handOf(CAST, CAST.armR)), raised: inSquares(endAt(whirl(0))) };
/** The part of him his banners show. */
export const NINJA_PORTRAIT = { x: OX + 5, y: OY + 2, w: 50, h: 37 } as const;
