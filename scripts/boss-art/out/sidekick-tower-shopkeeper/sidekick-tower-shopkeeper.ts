/**
 * The Battle Tower's shopkeeper (id "sidekick-tower-shopkeeper"): a harbor seal who keeps a little shop on the east side
 * of the lobby, across the room from the clerk. Nobody's kid: he belongs to HunChess itself, so he wears the house gold,
 * the clerk's pillbox cap with its chin strap and a gold bow tie, over his own spotted dove-gray coat. Friendly and a
 * little sly: a half-smile at one corner of the muzzle, one brow up, eyes a touch narrowed.
 *
 * Three-quarters, facing our LEFT (the clerk faces right: they face each other across the lobby), light from the top
 * left. He stands up on his hind flippers, spread flat on the floor like a little fishtail stand. The cap, face,
 * whiskers and bow tie sit in his top 26 px so they show over a 30 px counter.
 *
 * Rigging, as the clerk's: the head (one per face), the body (spots painted on), the cap, the bow tie, the whiskers and
 * the two hind flippers are painted once; the fore-flippers are painted from points (shoulder, elbow, tip) per pose.
 */
import { canvas, ellipse, poly, toGrid, type Canvas } from "../../../../packages/app/src/characters/paint.ts";
import type { Anim, Character, Frame, Layer, Part, Speck } from "../../../../packages/app/src/characters/sprite.ts";

export const SHOPKEEPER_PALETTE = {
  k: "#0e1014", // outline
  a: "#b4bac0", // dove-gray coat, lit to shade
  s: "#8d949c",
  d: "#5f666f",
  p: "#4a5059", // spots
  b: "#3a4048", // brows, flipper claws
  c: "#dcd8cf", // cream-gray belly
  C: "#b8b3a8",
  g: "#f4b740", // HunChess gold
  G: "#c8860d",
  D: "#8a5c08",
  y: "#ffe39a",
  e: "#101216", // eyes, nose
  x: "#ffffff",
  w: "#eef0ee", // whiskers
  q: "#e8a09a", // blush
  m: "#5a1a14", // inside the mouth
  r: "#d8706a", // tongue
  z: "#0b0c10", // ground shadow
} as const;

type Pt = readonly [number, number];

const W = 64;
/** Drawn on a 64 x 64 grid (ground at 61), then set OY lower in a taller frame, as the clerk is. */
const OY = 4;
const H = 64 + OY;
const GROUND = 61;

const PARTS: Record<string, Part> = {};
interface Painted {
  part: Part;
  at: Pt;
}
const PAINTED = new Map<string, Painted>();
function painted(name: string, make: () => Painted): Painted & { name: string } {
  let p = PAINTED.get(name);
  if (!p) {
    p = make();
    PAINTED.set(name, p);
    PARTS[name] = p.part;
  }
  return { ...p, name };
}
function crop(cv: Canvas): Painted {
  let x0 = W;
  let y0 = H;
  let x1 = -1;
  let y1 = -1;
  cv.forEach((row, y) =>
    row.forEach((k, x) => {
      if (k === ".") return;
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }),
  );
  if (x1 < 0) return { part: { grid: ["."] }, at: [0, 0] };
  return { part: { grid: cv.slice(y0, y1 + 1).map((r) => r.slice(x0, x1 + 1).join("")) }, at: [x0, y0] };
}

const ell = (cx: number, cy: number, rx: number, ry: number) => (x: number, y: number) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
function stamp(cv: Canvas, rows: readonly string[], x0: number, y0: number): void {
  rows.forEach((row, y) =>
    [...row].forEach((k, i) => {
      if (k === "." || cv[y0 + y]?.[x0 + i] === undefined) return;
      cv[y0 + y]![x0 + i] = k;
    }),
  );
}
function dots(cv: Canvas, pts: readonly Pt[], k: string): void {
  for (const [x, y] of pts) if (cv[y]?.[x] !== undefined) cv[y]![x] = k;
}

// ---- The head: round, a short muzzle pointing left with a dark nose, big dark eyes, the gold chin strap.

export type Mood = "calm" | "blink" | "glance" | "open" | "happy" | "talk1" | "talk2" | "talk3" | "talk2b" | "sniff" | "pleased";
type Eye = "calm" | "open" | "shut" | "arc" | "glance";
type Mouth = "smile" | "grin" | "talk1" | "talk2" | "talk3";

/** Near eye (4 x 5, at 16,6) and far eye (3 x 5, at 10,6): local to the head. */
const NEAR_EYE: Record<Eye, readonly string[]> = {
  calm: ["kkkk", "exee", "eeee", "eeee", ".ee."],
  open: [".ee.", "exee", "eeee", "eeee", ".ee."],
  shut: ["....", "....", "....", "kkkk", "...."],
  arc: ["....", ".kk.", "k..k", "....", "...."],
  glance: ["....", "kkkk", "eeex", "eeee", ".ee."],
};
const FAR_EYE: Record<Eye, readonly string[]> = {
  calm: ["kkk", "xee", "eee", "eee", ".e."],
  open: [".e.", "xee", "eee", "eee", ".e."],
  shut: ["...", "...", "...", "kkk", "..."],
  arc: ["...", ".k.", "k.k", "...", "..."],
  glance: ["...", "kkk", "eex", "eee", ".e."],
};
/** The mouth, at 2,12 local: a split under the nose, then the line, curling up at the back corner. */
const MOUTHS: Record<Mouth, readonly string[]> = {
  smile: [".k......k.", ".k.....k..", "..kkkkk..."],
  grin: [".k........", ".kkkkkkkk.", "..kmmmmk..", "...kkkk..."],
  talk1: [".k........", ".kkkkkk.k.", "..kmmk....", "...kk....."],
  talk2: [".k........", ".kkkkkkkk.", "..kmmmmk..", "..kmrrmk..", "...kkkk..."],
  talk3: [".k........", ".kkkkk..k.", "..kmmkkk..", "...kk....."],
};
const FACES: Record<Mood, { near: Eye; far: Eye; mouth: Mouth; brow: number; nose?: number }> = {
  calm: { near: "calm", far: "calm", mouth: "smile", brow: 1 },
  blink: { near: "shut", far: "shut", mouth: "smile", brow: 1 },
  glance: { near: "glance", far: "glance", mouth: "smile", brow: 2 },
  open: { near: "open", far: "open", mouth: "smile", brow: 1 },
  happy: { near: "arc", far: "arc", mouth: "grin", brow: 1 },
  talk1: { near: "calm", far: "calm", mouth: "talk1", brow: 1 },
  talk2: { near: "open", far: "open", mouth: "talk2", brow: 2 },
  talk3: { near: "calm", far: "calm", mouth: "talk3", brow: 1 },
  talk2b: { near: "calm", far: "calm", mouth: "talk2", brow: 1 },
  sniff: { near: "arc", far: "arc", mouth: "smile", brow: 1, nose: 1 },
  pleased: { near: "arc", far: "arc", mouth: "smile", brow: 1 },
};

const HX0 = 17;
const HY0 = 6;
const HEAD_W = 31;
const HEAD_H = 23;

/** Fixed spots on the head (local). */
const HEAD_SPOTS: readonly Pt[] = [[25, 6], [26, 7], [24, 11], [20, 16], [25, 15], [26, 14]];

function head(mood: Mood): Part {
  const cv = canvas(HEAD_W, HEAD_H);
  const skull = ell(17, 11, 10.4, 9.8);
  const muzzle = ell(9.5, 15, 6.6, 5.1);
  for (let y = 0; y < HEAD_H; y++)
    for (let x = 0; x < HEAD_W; x++) {
      const inS = skull(x, y);
      const inM = muzzle(x, y);
      if (!inS && !inM) continue;
      const l = inS ? 0.5 - 0.45 * ((x - 17) / 10.4) - 0.55 * ((y - 11) / 9.8) : 0.75 - 0.3 * ((x - 9) / 7) - 0.6 * ((y - 14.5) / 4.7);
      cv[y]![x] = l > 0.95 ? "a" : l > 0.2 ? "s" : "d";
    }
  // The muzzle a shade paler on top, with whisker spots.
  for (let y = 0; y < HEAD_H; y++)
    for (let x = 0; x < HEAD_W; x++) if (ell(9, 13.6, 5.8, 3.4)(x, y) && y <= 14) cv[y]![x] = "a";
  dots(cv, HEAD_SPOTS, "p");
  dots(cv, [[7, 14], [9, 14], [8, 15], [10, 15]], "d");
  const face = FACES[mood];
  // The chin strap: from the cap's back corner down the cheek, round under the jaw.
  dots(cv, [[23, 3], [23, 4], [23, 5], [23, 6], [23, 7], [22, 8], [22, 9], [22, 10], [22, 11], [21, 12], [21, 13], [21, 14], [20, 15], [20, 16], [19, 17], [18, 18], [17, 19], [16, 19], [15, 19], [14, 19], [13, 19]], "G");
  stamp(cv, NEAR_EYE[face.near], 16, 6);
  stamp(cv, FAR_EYE[face.far], 10, 6);
  // Brows: the near one a touch raised (sly).
  const by = 5 - face.brow;
  dots(cv, [[17, by], [18, by], [19, by - (face.brow > 0 ? 1 : 0)]], "b");
  dots(cv, [[10, 4], [11, 4], [12, 4]], "b");
  dots(cv, [[17, 12], [18, 12]], "q");
  // The nose: a dark button at the muzzle's tip.
  const n = face.nose ?? 0;
  stamp(cv, ["eee", "ee.", ".e."], 3, 12 - n);
  stamp(cv, MOUTHS[face.mouth], 3, 15);
  return { grid: toGrid(cv) };
}
const MOODS: readonly Mood[] = ["calm", "blink", "glance", "open", "happy", "talk1", "talk2", "talk3", "talk2b", "sniff", "pleased"];
for (const m of MOODS) PARTS[`head:${m}`] = head(m);

/** The gold pillbox cap: the clerk's, pixel for pixel. */
PARTS["cap"] = {
  grid: [
    "..yyyyy...",
    ".yyyyyyyg.",
    "ygggggggGD",
    "ygggggggGD",
    "yggggggGGD",
    "GDDDDDDDDD",
  ],
};
PARTS["tie"] = { grid: ["yy...gG", "yggDggG", "gG...GD"] };
/** Whiskers: pale 1 px strokes off the muzzle, no outline. */
PARTS["whisk:0"] = { grid: ["ww...", "..ww.", ".....", "..ww.", "ww..."], outline: false };
PARTS["whisk:1"] = { grid: ["w....", ".w...", "..ww.", ".....", "wwww."], outline: false };
PARTS["whisk:2"] = { grid: [".....", "wwww.", ".....", ".www.", "w...."], outline: false };
PARTS["shadow"] = (() => {
  const cv = canvas(32, 3);
  ellipse(cv, 16, 1.5, 16, 1.5, "z");
  return { grid: toGrid(cv), outline: false };
})();

// ---- The body: a smooth bean tapering to the tail, the cream belly in front, a few fixed spots.

const BCX = 33;
const BCY = 40;
const BRY = 18;
function bodyPart(): Painted {
  const cv = canvas(W, H);
  const rx = (y: number) => 12 * (y > 42 ? 1 - 0.5 * ((y - 42) / 16) : 1);
  const inside = (x: number, y: number) => ((x - BCX) / rx(y)) ** 2 + ((y - BCY) / BRY) ** 2 <= 1;
  const belly = ell(28, 45, 7.5, 12.5);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (!inside(x, y)) continue;
      const l = 0.52 - 0.45 * ((x - BCX) / 12) - 0.5 * ((y - BCY) / BRY);
      cv[y]![x] = belly(x, y) ? (l > 0.3 ? "c" : "C") : l > 0.8 ? "a" : l > 0.25 ? "s" : "d";
    }
  dots(cv, [[40, 29], [41, 29], [37, 33], [38, 33], [42, 37], [42, 38], [38, 42], [41, 47], [42, 47], [37, 51], [24, 34], [25, 34]], "p");
  dots(cv, [[29, 38], [26, 47], [27, 47], [31, 52]], "C");
  return crop(cv);
}
const BODY = painted("body", bodyPart);

/** The hind flippers, one fishtail spread flat on the floor, fanned at both tips, dark lines between the digits. */
function tail(): Painted {
  const cv = canvas(W, H);
  const half = [
    "s.s.............",
    "ssss............",
    "sssss...........",
    ".ssssss.........",
    "..ssssssss..ssss",
    "...sssssssssssss",
    ".....sssssssssss",
  ];
  half.forEach((row, i) => [...row].forEach((k, c) => {
    if (k === ".") return;
    cv[54 + i]![18 + c] = k;
    cv[54 + i]![48 - c] = k;
  }));
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (cv[y]![x] === ".") continue;
      const l = 0.5 - 0.35 * ((x - 33) / 13) - 0.6 * ((y - 57) / 4);
      cv[y]![x] = y >= 60 ? "d" : l > 0.75 ? "a" : l > 0.2 ? "s" : "d";
    }
  dots(cv, [[20, 56], [21, 57], [22, 58], [46, 56], [45, 57], [44, 58]], "p");
  return crop(cv);
}
const TAIL = painted("tail", tail);

// ---- Fore-flippers: a short paddle stroked from the shoulder, fattest in the middle, a dark tip.

function flipper(pts: readonly Pt[], far: boolean): Painted & { name: string } {
  return painted(`flip:${far ? 1 : 0}:${pts.map((p) => p.join(",")).join(";")}`, () => {
    const cv = canvas(W, H);
    const lens: number[] = [];
    let total = 0;
    for (let i = 0; i + 1 < pts.length; i++) {
      const l = Math.hypot(pts[i + 1]![0] - pts[i]![0], pts[i + 1]![1] - pts[i]![1]);
      lens.push(l);
      total += l;
    }
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        let best = { d: Infinity, t: 0, nx: 0, ny: 0 };
        let acc = 0;
        for (let i = 0; i + 1 < pts.length; i++) {
          const [ax, ay] = pts[i]!;
          const [bx, by] = pts[i + 1]!;
          const vx = bx - ax;
          const vy = by - ay;
          const u = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy || 1)));
          const nx = x - (ax + u * vx);
          const ny = y - (ay + u * vy);
          const d = Math.hypot(nx, ny);
          if (d < best.d) best = { d, t: (acc + u * lens[i]!) / total, nx, ny };
          acc += lens[i]!;
        }
        const r = 2.4 + 0.6 * Math.sin(Math.PI * Math.min(1, best.t * 1.3)) - 1.2 * best.t;
        if (best.d > r) continue;
        const l = 0.5 - 0.45 * (best.nx / r) - 0.35 * (best.ny / r) - (far ? 0.2 : 0);
        cv[y]![x] = best.t > 0.88 ? "d" : l > 0.85 ? "a" : l > 0.3 ? "s" : "d";
      }
    return crop(cv);
  });
}

const SHN: Pt = [41, 31];
const SHF: Pt = [26, 32];
export type NearFlip = "side" | "show" | "lift" | "belly" | "wave1" | "wave2" | "wave3";
export type FarFlip = "side" | "out" | "wave1" | "wave2" | "wave3";
const NEAR: Record<NearFlip, readonly Pt[]> = {
  side: [SHN, [45, 36], [48, 41]],
  show: [SHN, [46, 33], [51, 31]],
  lift: [SHN, [46, 31], [49, 25]],
  belly: [SHN, [38, 39], [31, 41]],
  wave1: [SHN, [47, 27], [50, 17]],
  wave2: [SHN, [47, 27], [55, 20]],
  wave3: [SHN, [46, 27], [45, 16]],
};
const FAR: Record<FarFlip, readonly Pt[]> = {
  side: [SHF, [22, 38], [19, 43]],
  out: [SHF, [20, 35], [16, 37]],
  wave1: [SHF, [19, 28], [15, 19]],
  wave2: [SHF, [18, 29], [11, 22]],
  wave3: [SHF, [19, 28], [18, 17]],
};

// ---- Poses.

export interface Pose {
  mood?: Mood;
  /** Upper body down this many pixels (a breath). */
  bob?: number;
  hx?: number;
  hy?: number;
  near?: NearFlip;
  far?: FarFlip;
  whisk?: 0 | 1 | 2;
}

function build(p: Pose): Layer[] {
  const uy = p.bob ?? 0;
  const layers: Layer[] = [];
  const add = (l: { name: string; at: Pt }, ox = 0, oy = 0) => layers.push({ part: l.name, x: l.at[0] + ox, y: l.at[1] + oy });
  const put = (part: string, x: number, y: number) => layers.push({ part, x, y });
  const mv = (pts: readonly Pt[]): Pt[] => pts.map(([x, y]) => [x, y + uy]);

  put("shadow", 17, GROUND - 2);
  add(flipper(mv(FAR[p.far ?? "side"]), true));
  add(BODY, 0, uy);
  add(TAIL);
  const hx = HX0 + (p.hx ?? 0);
  const hy = HY0 + (p.hy ?? 0) + uy;
  put(`head:${p.mood ?? "calm"}`, hx, hy);
  put("whisk:" + (p.whisk ?? 0), hx - 2, hy + 14);
  put("cap", hx + 14, hy - 2);
  put("tie", 26 + (p.hx ?? 0), 25 + uy);
  add(flipper(mv(NEAR[p.near ?? "side"]), false));
  return layers;
}

/** Lowers a frame drawn on the 64 x 64 grid into the taller frame. */
function low(fr: Frame): Frame {
  const specks = (fr.specks ?? []).map(([x, y, k]): Speck => [x, y + OY, k]).filter(([x, y]) => x >= 1 && y >= 1 && x <= W - 2 && y <= H - 2);
  return { ...fr, layers: fr.layers.map((l) => ({ ...l, y: l.y + OY })), specks };
}
function f(ms: number, p: Pose, extra: Partial<Frame> = {}): Frame {
  return low({ ms, layers: build(p), ...extra });
}

// ---- Animations.

/**
 * Idle (3 s): a slow 1 px breath; a slow blink; the whiskers flick twice; a sly side-glance with the brow up; a pleased
 * little nose wiggle; another blink.
 */
const idle: Anim = {
  loop: true,
  frames: Array.from({ length: 30 }, (_, i) => {
    const bob = i % 15 >= 8 ? 1 : 0;
    let mood: Mood = "calm";
    if (i === 4 || i === 5 || i === 28) mood = "blink";
    else if (i >= 14 && i <= 18) mood = "glance";
    else if (i === 22 || i === 24) mood = "sniff";
    else if (i === 21 || i === 23 || i === 25) mood = "pleased";
    const whisk = i === 9 || i === 11 ? 1 : i === 10 || i === 12 ? 2 : i === 23 ? 1 : 0;
    return f(100, { bob, mood, whisk, hx: i >= 15 && i <= 17 ? 1 : 0 });
  }),
};

/** Talk (1.2 s): chatting with a customer: the muzzle opens and shuts, the near flipper gestures, a brow lifts. */
const talk: Anim = {
  loop: true,
  frames: [
    f(150, { mood: "talk1", near: "side" }),
    f(150, { mood: "talk2", near: "lift", whisk: 1 }),
    f(150, { mood: "talk3", near: "show" }),
    f(150, { mood: "calm", near: "show", bob: 1 }),
    f(150, { mood: "talk2b", near: "lift" }),
    f(150, { mood: "talk1", near: "lift", whisk: 2 }),
    f(150, { mood: "talk3", near: "side", bob: 1 }),
    f(150, { mood: "calm", near: "side" }),
  ],
};

/** Wave (1.2 s, once): a friendly wave with the front flipper, eyes happy, then back to his idle pose. */
const wave: Anim = {
  loop: false,
  frames: [
    f(100, { mood: "open", near: "lift" }),
    f(120, { mood: "happy", near: "wave1", hy: -1 }, { cue: "wave" }),
    f(120, { mood: "happy", near: "wave2", hy: -1, whisk: 1 }),
    f(120, { mood: "happy", near: "wave1" }),
    f(120, { mood: "happy", near: "wave3", hy: -1, whisk: 2 }),
    f(120, { mood: "happy", near: "wave2", hy: -1 }),
    f(120, { mood: "happy", near: "wave1" }),
    f(120, { mood: "pleased", near: "lift" }),
    f(260, { mood: "calm" }),
  ],
};

/** He never leaves his shop: walk and sit are his idle's first frame. */
const still: Anim = { loop: true, frames: [f(300, {})] };

export const SIDEKICK_TOWER_SHOPKEEPER: Character = {
  id: "sidekick-tower-shopkeeper",
  name: "Shopkeeper",
  w: W,
  h: H,
  foot: [33, GROUND + OY],
  palette: SHOPKEEPER_PALETTE,
  halo: "#323846",
  parts: PARTS,
  anims: { idle, talk, wave, walk: still, sit: still },
};
