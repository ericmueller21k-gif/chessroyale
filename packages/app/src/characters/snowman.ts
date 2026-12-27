/**
 * The Abominable Snowman as a champion (champions.ts): the Holiday Dungeon's mini boss, won by beating him (Eric, Dec 27: "if you beat him,
 * then you get him"; docs/decisions/2026-12-27-snowman-champion.md). The same figure, drawn by his own file
 * (dungeon/holiday/abominable-snowman.ts `draw`) in the God King's frame (god-king.ts: 60 x 60, his feet at the bottom center): six pixels
 * taller to fill it, his face turned toward the board, each arm a part of its own.
 *
 * Only the God King's timing is his (`likeKing`: the frames' times and cues); the moves are his match's: the roar over his head, the
 * snowball throw, the chest thumps, the hands on his earmuffs, the sit-down with his lights out. What's new is what a champion needs: he
 * packs a snowball and eats it, holds a big one at his shoulder, and stands his Last Stand behind a wall of ice like his own.
 * His fur is the cloth of a chroma; his earmuffs, face and hands are the trim (earmuffs alone are too small to tell two dark chromas
 * apart). His lights and his snow keep their colors. The `black` look, his own secondary colors, is slate fur.
 */
import { canvas, inEllipse, poly, shade, toGrid, type Canvas } from "./paint.ts";
import { lazyAnim, type Anim, type Character, type Frame, type Layer, type Part, type Speck } from "./sprite.ts";
import { ABOMINABLE_SNOWMAN_PALETTE, DARK, draw as drawHim, type SnowmanPose } from "../dungeon/holiday/abominable-snowman.ts";
import { chromaLooks } from "./champion-chromas.ts";
import { likeKing } from "./champion-frames.ts";
import { GOD_KING, GOD_KING_BOX, type GodKingAnim, type KingBeat } from "./god-king.ts";

export const SNOWMAN_PALETTE = {
  ...ABOMINABLE_SNOWMAN_PALETTE,
  // Snow (his snowballs, what flies off him), light to dark: white whatever his fur is.
  n: "#ffffff",
  N: "#eaf2fb",
  o: "#c6d6ea",
  O: "#93aace",
  // Ice (his wall), light to dark.
  i: "#f2fcff",
  I: "#b9e4fa",
  j: "#7cbdea",
  J: "#4680c0",
} as const;

/** His own secondary colors: slate fur. Everything else stays. */
export const SNOWMAN_BLACK = { W: "#8493b3", w: "#5f6d8c", s: "#434f6b", S: "#2d364d" } as const;

type Pt = readonly [number, number];
const { x: OX, y: OY, size: SIZE } = GOD_KING_BOX;
const round = (n: number) => Math.round(n);
/** Deterministic noise (no trig, so every browser draws the same pixels). */
function hash(a: number, b: number): number {
  let h = Math.imul(a + 7, 374761393) ^ Math.imul(b + 13, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// ---- Parts. Everything is placed in his square's pixels: (0, 0) its top left corner, the ground at 59.

const PARTS: Record<string, Part> = {};
/** A canvas as a part, cut to what's on it, and where that sits: the same pixels are one part, however many frames use it. */
const kept = new Map<string, string>();
function keep(kind: string, cv: Canvas): { part: string; at: Pt } | null {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -1, -1];
  cv.forEach((row, y) =>
    row.forEach((k, x) => {
      if (k !== ".") [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
    }),
  );
  if (x1 < 0) return null;
  const grid = toGrid(cv.slice(y0, y1 + 1).map((r) => r.slice(x0, x1 + 1)));
  const key = `${kind}\n${grid.join("\n")}`;
  let part = kept.get(key);
  if (!part) {
    kept.set(key, (part = `${kind}:${kept.size}`));
    PARTS[part] = { grid };
  }
  return { part, at: [x0, y0] };
}
/** A part painted the first time a frame draws it. */
function once(name: string, paint: () => Canvas): string {
  PARTS[name] ??= { grid: toGrid(paint()) };
  return name;
}

/** The canvas his own file paints him on: room for an arm any way it points, the ground between his feet at `foot`. */
const ROOM = { w: 84, h: 84, foot: [42, 77] } as const;
const KINDS = ["feet", "body", "head", "muffs", "armR", "armL"] as const;
type Kind = (typeof KINDS)[number];

interface Pose extends Omit<SnowmanPose, "tall" | "face"> {
  /** All of him right and down (a lunge, a leap). */
  x?: number;
  y?: number;
  /** Single parts off their place (his head on the ground, his feet hanging). */
  off?: Partial<Record<Kind, Pt>>;
  /** His parts from back to front, if not as he stands. */
  order?: readonly Kind[];
}

const posed = new Map<string, Layer[]>();
function figure(p: Pose): Layer[] {
  const { x = 0, y = 0, off = {}, order = KINDS, ...pose } = p;
  const key = JSON.stringify([pose, off, order]);
  let layers = posed.get(key);
  if (!layers) {
    const all = drawHim({ ...pose, tall: 6, face: -2 }, ROOM, true).map((cv, i) => ({ kind: KINDS[i]!, put: keep(KINDS[i]!, cv) }));
    layers = order.flatMap((kind) => {
      const { put } = all.find((a) => a.kind === kind)!;
      const [dx, dy] = off[kind] ?? [0, 0];
      return put ? [{ part: put.part, x: OX + 30 - ROOM.foot[0] + put.at[0] + dx, y: OY + SIZE - 1 - ROOM.foot[1] + put.at[1] + dy }] : [];
    });
    posed.set(key, layers);
  }
  return x || y ? layers.map((l) => ({ ...l, x: l.x + x, y: l.y + y })) : layers;
}

/** A snowball `r` pixels to its edge, lit from the top left, with a few lumps in it. */
function ball([cx, cy]: Pt, r: number): Layer {
  const n = 2 * r + 1;
  const part = once(`ball${r}`, () => {
    const cv = canvas(n, n);
    shade(cv, inEllipse(r + 0.5, r + 0.5, r + 0.5, r + 0.5), "OooNNnn", (x, y) => 0.62 - (0.36 * (x - r)) / r - (0.46 * (y - r)) / r + (hash(x >> 1, (y >> 1) + r) - 0.5) * 0.16);
    return cv;
  });
  return { part, x: OX + round(cx) - r, y: OY + round(cy) - r };
}

/** How far his wall is down: whole, cracked, breaking, and only its rubble. */
type Wear = 0 | 1 | 2 | 3;
const WALL = { w: 52, h: 17 } as const;
/** The cracks a blow leaves in it, each a zigzag from its top. */
const CRACKS: readonly (readonly Pt[])[] = [
  [[14, 0], [16, 4], [13, 8], [15, 12]],
  [[36, 0], [34, 5], [38, 9], [35, 16]],
  [[25, 2], [27, 7], [23, 11], [26, 16]],
  [[6, 5], [9, 9], [6, 14]],
  [[45, 3], [43, 8], [46, 13]],
];
function paintWall(wear: Wear): Canvas {
  const { w, h } = WALL;
  const cv = canvas(w, h);
  // Five blocks of ice, each with a slanted top; a worn one is lower.
  const tops = [[4, 0, 2, 0, 5], [5, 1, 2, 3, 6], [9, 4, 7, 5, 11], [14, 12, 13, 11, 14]][wear]!;
  tops.forEach((top, n) => {
    const x0 = n * 10 + (n ? 1 : 0);
    const x1 = Math.min(w - 1, x0 + 9);
    for (let y = top; y < h; y++)
      for (let x = x0; x <= x1; x++) {
        if (y === top && (x === x0 || x === x1)) continue;
        const slant = (x - x0 + (y - top)) % 11;
        cv[y]![x] = y === top || x === x0 ? "i" : x === x1 || y > h - 3 ? "J" : slant === 3 || slant === 4 ? "I" : (y - top) / (h - top) > 0.6 ? "j" : wear === 3 ? "I" : "j";
        if (slant === 3 && y - top < 7) cv[y]![x] = "i";
      }
  });
  for (const line of CRACKS.slice(0, [0, 2, 5, 0][wear]!))
    line.slice(1).forEach(([x1, y1], j) => {
      const [x0, y0] = line[j]!;
      for (let t = 0; t <= 6; t++) {
        const [x, y] = [round(x0 + ((x1 - x0) * t) / 6), round(y0 + ((y1 - y0) * t) / 6)];
        if (cv[y]?.[x] && cv[y]![x] !== ".") cv[y]![x] = "k";
      }
    });
  return cv;
}
/** His wall of ice before him, `up` rows of it out of the ground. */
const wall = (wear: Wear, up: number = WALL.h): Layer => ({ part: once(`wall${wear}-${up}`, () => paintWall(wear).slice(0, up)), x: OX + 30 - WALL.w / 2, y: OY + SIZE - up });

/** A heap of snow, `w` wide and `h` high, its foot at (x, y). */
function heap([x, y]: Pt, w: number, h: number): Layer {
  const part = once(`heap${w}x${h}`, () => {
    const cv = canvas(w, h);
    const top = (px: number) => h * (1 - Math.sin((Math.PI * (px + 0.5)) / w)) + hash(px >> 2, w) * 1.4;
    poly(cv, [[0, h], ...Array.from({ length: w }, (_, px): Pt => [px, top(px)]), [w, h]], "N");
    cv.forEach((row, py) => row.forEach((k, px) => k !== "." && (row[px] = py - top(px) < 1.4 ? "n" : py > h - 3 || px > w * 0.8 ? "o" : "N")));
    return cv;
  });
  return { part, x: OX + round(x - w / 2), y: OY + y - h + 1 };
}

// ---- Snow in the air: loose pixels.

const speck = (x: number, y: number, k: string): Speck => [OX + round(x), OY + round(y), k];
/** Clumps thrown out from a point, `far` pixels at most, between two directions in degrees (0 up, 90 right): two pixels wide near it, one past that. */
function spray([cx, cy]: Pt, far: number, from: number, to: number, n: number, seed: number, keys = "nNno"): Speck[] {
  return Array.from({ length: n }, (_, j) => j).flatMap((j) => {
    const a = ((from + (to - from) * ((j + 0.5 * hash(seed, j)) / n)) * Math.PI) / 180;
    const d = far * (0.45 + 0.55 * hash(seed + 1, j));
    const [x, y] = [cx + Math.sin(a) * d, cy - Math.cos(a) * d];
    const k = keys[j % keys.length]!;
    return j % 3 ? [speck(x, y, k)] : [speck(x, y, "n"), speck(x + 1, y, k), speck(x, y + 1, k), speck(x + 1, y + 1, "o")];
  });
}
/** Snow kicked up to either side of him along the ground, `t` from 0 (thick) to 1 (gone). */
function kicked(t: number, seed: number): Speck[] {
  const out: Speck[] = [];
  for (let j = 0; j < 8; j++) {
    const side = j % 2 ? 1 : -1;
    const r = (3.8 - (j >> 1) * 0.5) * (1 - 0.5 * t);
    const [cx, cy] = [30 + side * (17 + (j >> 1) * 3 + 4 * t), 58.5 - r - hash(seed, j) * 3 - 3 * t];
    for (let y = round(cy - r); y <= Math.min(59, cy + r); y++)
      for (let x = round(cx - r); x <= cx + r; x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r && !(t > 0.4 && (x + y) % 2)) out.push(speck(x, y, x - cx + y - cy < 0 ? "n" : "o"));
  }
  return out;
}
/** The frost of a roar, leaving his mouth to our left. */
const frost = ([x, y]: Pt, t: number): Speck[] => Array.from({ length: 9 }, (_, j) => speck(x - 2 - (j % 5) * (2 + t), y + (hash(j, 3) - 0.5) * (4 + (j % 5) * 2), j % 2 ? "I" : "n"));

// ---- Frames.

type Drawn = Omit<Frame, "ms" | "cue">;
/** A blow landing: he flashes white-red, his wall with him. */
const FLASH: Record<string, string> = { W: "#ffffff", w: "#ffe3de", s: "#ffb3a8", S: "#e0685c", B: "#ffe3de", b: "#ffb3a8", d: "#e0685c", r: "#ffb3a8", R: "#ffffff", D: "#e0685c", i: "#ffffff", I: "#ffffff", j: "#ffe3de", J: "#ffb3a8" };
type Lights = keyof typeof DARK;
/** `behind` and `front`: loose layers on either side of him. */
function show(p: Pose, { lights = "none", hit = false, specks = [], behind = [], front = [] }: { lights?: Lights; hit?: boolean; specks?: readonly Speck[]; behind?: readonly Layer[]; front?: readonly Layer[] } = {}): Drawn {
  return { layers: [...behind, ...figure(p), ...front], specks: specks.filter(([x, y]) => y < OY + SIZE && x > 0 && x < GOD_KING.w - 1 && y > 0), pal: { ...DARK[lights], ...(hit ? FLASH : {}) } };
}
const blinking = (i: number): Lights => (i % 2 ? "odd" : "even");

/** Standing by: his long arms hanging. */
const READY: Pose = { left: [-5, 22], right: [5, 22] };
/** A big snowball on his palm at his shoulder, his other fist on his hip: all of it in his own square, clear of the bar over him and of his bubble. */
const HOLD_UP: Pose = { rise: 1, mouth: "roar", left: [-3, -1, "up"], right: [8, 14] };
const BIG = 7;
const SHOULDER: Pt = [10, 11];
/** Wound up: leaning back, the snowball by his ear. */
const WIND: Pose = { rise: 1, x: 3, lean: 3, mouth: "grin", left: [1, -3, "up"], right: [7, 10] };
const EAR: Pt = [15, 8];
/** The throw: a lunge at the board, his arm flung out to the end. */
const THROW: Pose = { x: -6, lean: -3, eyes: "wide", mouth: "roar", left: [-10, -4], right: [7, 14] };
/** Where the snow leaves his hand (KING_TIP). */
const LET_GO: Pt = [-9, 18];
/** Both arms slammed down before him, his body after them. */
const HURL: Pose = { x: -5, sit: 1, lean: -4, eyes: "wide", mouth: "roar", left: [-9, 6], right: [-17, 12] };
/** Landed low, his arms out. */
const LANDED: Pose = { sit: 4, mouth: "o", eyes: "wide", left: [-8, 8], right: [8, 8] };
/** Hands on his earmuffs. */
const EARS: Pose = { mouth: "frown", left: [4, -10], right: [-4, -10] };
/** His match's end: sat down, his lights out, his earmuffs slipped. */
const SAT: Pose = { sit: 5, blink: true, mouth: "frown", lean: -1, muffs: [-2, 3], left: [-3, 10], right: [3, 10] };

const held = (p: Pt = SHOULDER, r = BIG): readonly Layer[] => [ball(p, r)];
/** The snowball at his shoulder, `i` a beat of its sway: his weight goes from foot to foot. */
const highFrame = (i: number, p: Partial<Pose> = {}): Drawn => {
  const dx = [0, 1, 1, 0, -1, -1][i % 6]!;
  return show({ ...HOLD_UP, lean: -dx, rise: i % 6 < 3 ? 1 : 0, mouth: "grin", ...p }, { lights: blinking(i >> 1), front: held([SHOULDER[0] + dx, SHOULDER[1] + (i % 6 < 3 ? 0 : 1)]) });
};

/** Standing by: he breathes, blinks and his lights take turns; then he packs a snowball, admires it and eats it. */
function idleFrame(i: number): Drawn {
  const lights = blinking(i >> 2);
  const breath = (i >= 4 && i < 9) || i >= 22 ? 1 : 0;
  const base: Pose = { ...READY, rise: breath, left: [-5 - breath, 22 - breath], right: [5 + breath, 22 - breath], blink: i === 3 };
  if (i < 10 || i > 22) return show(base, { lights });
  // Snow patted into a ball between his hands, low enough that his lights show over them: it grows a pat at a time.
  if (i < 16) {
    const pat = i % 2;
    const r = 2 + ((i - 9) >> 1);
    return show({ lean: -1, left: [6 - pat, 19], right: [-6 + pat, 19] }, { lights, front: [ball([29, 49], r)], specks: pat ? spray([29, 49], r + 5, -80, 80, 5, i) : [] });
  }
  if (i < 18) return show({ lean: -1, eyes: "happy", mouth: "grin", left: [-3, 2, "up"], right: [5, 21] }, { lights, front: [ball([11, 18], 5)] });
  if (i === 18) return show({ lean: -2, eyes: "wide", mouth: "roar", left: [7, 1, "up"], right: [5, 21] }, { lights, front: [ball([20, 19], 5)] });
  // Gone in one bite, and chewed.
  return show({ lean: -1, eyes: "happy", mouth: i % 2 ? "o" : "smile", left: [-4, 20], right: [5, 21] }, { lights, specks: i < 21 ? spray([27, 26], 6 + (i - 18) * 2, 110, 250, 5, i) : [] });
}

/** Fallen: flat on his belly like a rug, his chin on the ground, his lights out, one bulb still trying. */
const RUG: Pose = { sit: 9, blink: true, mouth: "frown", muffs: [-3, 2], left: [-7, 6], right: [7, 6], off: { head: [-13, 8], muffs: [-13, 8], armR: [-3, -1], armL: [3, -1], feet: [6, 0] }, order: ["feet", "body", "armL", "armR", "head", "muffs"] };
function fallenFrame(i: number): Drawn {
  const drawn = show({ ...RUG, sit: i % 6 > 2 ? 10 : 9, off: { ...RUG.off, head: [-13, i % 6 > 2 ? 6 : 8], muffs: [-13, i % 6 > 2 ? 6 : 8] } }, {
    lights: "all",
    front: [heap([47, 59], 17, 5)],
    // (Flakes settling on him.)
    specks: [0, 1, 2, 3].map((j) => speck([14, 27, 39, 50][j]!, 12 + ((i * 3 + j * 7) % 18), j % 2 ? "o" : "n")),
  });
  return i % 6 === 2 ? { ...drawn, pal: { ...drawn.pal, "2": (SNOWMAN_PALETTE as Record<string, string>)["2"]! } } : drawn;
}

/** His Last Stand, by the King's beats: the belly flop, the wall of ice up out of the snow, the blows breaking it, then his fall. */
function lastStandFrame(b: KingBeat, i: number): Drawn {
  if (b.fallen !== undefined) return fallenFrame(b.fallen);
  if (i === 0) return show({ y: -6, rise: 2, mouth: "roar", eyes: "wide", left: [-9, -8], right: [9, -8], off: { feet: [0, 3] } }, { specks: spray([30, 58], 12, 100, 260, 12, 1) });
  if (b.arm === "plant" && b.flame !== "dim") {
    const low = b.crouch === 4;
    return show({ ...LANDED, sit: low ? 5 : 2, mouth: "roar", left: low ? [-6, 12] : [-8, -4], right: low ? [6, 12] : [8, -4] }, { front: [wall(0, low ? 6 : 13)], specks: [...kicked(low ? 0 : 0.5, 3), ...spray([30, 50], low ? 20 : 30, -80, 80, 18, 5)] });
  }
  if (b.arm === "guard") {
    const wear = Math.min(3, b.cracks ?? 0) as Wear;
    const hurt = !!b.hit;
    const tired = b.flame === "dim";
    const jolt = hurt ? (i % 4 < 2 ? 2 : -2) : 0;
    const p: Pose = {
      rise: hurt ? 0 : 1,
      lean: jolt,
      mouth: hurt ? "frown" : i % 10 < 6 ? "roar" : "grin",
      eyes: wear > 1 ? "wide" : undefined,
      blink: hurt,
      muffs: [wear ? -1 : 0, (hurt ? -2 : 0) + (wear > 1 ? 2 : 0)],
      left: [-8, wear < 3 ? 13 : 4],
      right: [8, wear < 3 ? 13 : 4],
    };
    // A blow knocks chips off the wall.
    const at: Pt = [30 + 34 * (hash(i, 5) - 0.5), 47];
    return show(p, { hit: hurt, lights: tired ? "all" : hurt ? "none" : blinking(i >> 1), front: [wall(wear)], specks: hurt ? spray(at, 15, -75, 75, 12, i, "iIjn") : [] });
  }
  // Reeling, then sitting down with a bump.
  if (b.arm === "plant") return show({ ...SAT, x: b.dx, sit: b.bob === 4 ? 7 : 5, mouth: "o" }, { lights: "all", front: [wall(3)], specks: kicked(b.bob === 4 ? 0.7 : 0.1, 9) });
  return show({ x: b.dx, sit: 1, lean: b.dx ? b.dx * 2 : 0, eyes: "wide", mouth: "o", muffs: [b.dx ?? 0, 1], left: b.dx && b.dx > 0 ? [-9, 2] : [-6, 12], right: b.dx && b.dx > 0 ? [6, 12] : [9, 2] }, { lights: i % 2 ? "odd" : "all", front: [wall(3)] });
}

/** Tapped with no charges left: his hands over his earmuffs, he shakes his head (he can't hear you), and he stands by again (400 ms). */
const cant = lazyAnim(() => ({
  loop: false,
  frames: [
    { ms: 80, ...show({ ...EARS, blink: true }) },
    ...[-3, 3, -3].map((lean, i) => ({ ms: 80, ...show({ ...EARS, lean, blink: true }, { lights: blinking(i) }) })),
    { ms: 80, ...show({ ...READY, mouth: "frown" }) },
  ],
}));

const like = (name: GodKingAnim, frame: (b: KingBeat, i: number, k: number) => Drawn, split?: (i: number) => number) => likeKing(name, frame, split);
const ANIMS: Record<GodKingAnim | "cant", Anim> = {
  cant,
  idle: like("idle", (_, i) => idleFrame(i)),
  // He lands with a thump that shakes the snow off him.
  appear: like("appear", (_, i) => [show({ ...LANDED, sit: 5 }, { specks: [...kicked(0, 1), ...spray([30, 24], 24, -90, 90, 14, 2)] }), show({ ...LANDED, sit: 1, mouth: "grin", muffs: [0, -2] }, { specks: kicked(0.6, 1), lights: "odd" }), show({ ...READY, rise: 1, mouth: "grin" }, { lights: "even" })][i]!),
  // Two armfuls of snow off the ground, and up to his shoulder with a roar.
  raise: like("raise", (_, i, k) =>
    i === 0 ? show({ sit: 3, lean: -1, mouth: "grin", left: [7, 15], right: [-7, 15] }, { front: [ball([29, 50], 7)], specks: kicked(0.2, 4) })
    : i === 1 ? show({ rise: 1, eyes: "wide", mouth: "roar", left: [0, 6], right: [-10, 10] }, { front: held([18, 28]), specks: spray([18, 28], 18, -80, 80, 10, 6) })
    : show({ ...HOLD_UP, eyes: "wide" }, { lights: blinking(k), front: held(), specks: frost([22, 27], k) }), (i) => (i === 2 ? 2 : 1)),
  raised: like("raised", (_, i) => highFrame(i)),
  // His match's snowball, the size of his head: back, and thrown at the board off one long step.
  point: like("point", (_, i, k) => {
    if (i === 0) return show(WIND, { front: held(EAR) });
    if (i === 1) return show({ ...THROW, step: 1 }, { lights: "odd", specks: [...spray(LET_GO, 11, -150, -30, 16, 11), ...frost([15, 28], 0)] });
    if (i === 2) return show(THROW, { lights: blinking(k), specks: spray(LET_GO, 16 + 5 * k, -150, -30, 14 - 5 * k, 11) });
    if (i === 3) return show({ ...THROW, x: k ? -2 : -5, lean: -1, eyes: "happy", mouth: "grin", left: k ? [-7, 14] : [-9, 7], right: [5, 19] }, { lights: "even" });
    return show({ ...HOLD_UP, mouth: "grin" }, { front: held([SHOULDER[0], SHOULDER[1] + 1]), specks: spray(SHOULDER, 13, -80, 80, 6, 12) });
  }, (i) => (i === 2 || i === 3 ? 2 : 1)),
  // One two-handed hurl a slash.
  slash: like("slash", (_, i, k) => {
    if (i === 0) return show({ ...WIND, x: 2, y: -2, mouth: "roar", eyes: "wide" }, { front: held([EAR[0], EAR[1] - 1]) });
    if (i === 1) return show(HURL, { lights: "odd", specks: spray([4, 24], 13, -150, 10, 18, 21) });
    if (i === 2) return show({ ...HURL, sit: 2 }, { lights: blinking(k), specks: [...spray([2, 26], 18 + 5 * k, -150, 0, 14 - 5 * k, 21), ...frost([16, 33], k)] });
    if (i === 3) return show({ ...HURL, x: k ? 0 : -3, sit: k ? 3 : 2, eyes: "happy", mouth: "grin", left: [2, 14], right: [-9, 15] }, k ? { front: [ball([28, 49], 7)] } : {});
    return show({ ...HOLD_UP, mouth: "grin" }, { front: held([SHOULDER[0], SHOULDER[1] + 1]), specks: spray(SHOULDER, 13, -80, 80, 6, 22) });
  }, (i) => (i === 2 || i === 3 ? 2 : 1)),
  // The snowball down into his arms, and dropped.
  lower: like("lower", (_, i) => (i ? show({ ...READY, mouth: "grin" }, { lights: "even", specks: kicked(0.6, 7) }) : show({ mouth: "grin", eyes: "happy", left: [3, 17], right: [-3, 17] }, { lights: "odd", front: [ball([29, 49], BIG)] }))),
  // Down low, then one great leap, arms up.
  leap: like("leap", (_, i, k) => {
    if (i === 0) return show({ ...LANDED, sit: 5, mouth: "grin", left: [-7, 12], right: [7, 12] });
    const wave = k % 2 ? 4 : 0;
    return show({ y: i === 1 ? -4 : -8, rise: 2, eyes: "wide", mouth: "roar", left: [-7, -14 + wave], right: [7, -14 + (4 - wave)], off: { feet: [0, i === 1 ? 2 : 3] } }, { lights: blinking(k), specks: k > 1 ? [] : kicked(i === 1 ? 0.2 : 0.7, 6) });
  }, (i) => (i === 2 ? 4 : 1)),
  lastStand: like("lastStand", lastStandFrame),
  lastStandAttacked: like("lastStandAttacked", lastStandFrame),
  fallen: like("fallen", (_, i) => fallenFrame(i)),
  // He sits up, shakes the snow off, gets to his feet, and the snowball is up again.
  rise: like("rise", (_, i, k) => {
    if (i === 0) return fallenFrame(0);
    if (i === 1) return show({ ...SAT, blink: !k, eyes: k ? "wide" : undefined, mouth: "o" }, { lights: k ? "odd" : "all", front: [heap([47, 59], 17, 5)] });
    if (i === 2) return show({ sit: 2, lean: k ? 3 : -3, blink: true, mouth: "frown", muffs: [k ? 1 : -1, -1], left: [-6, 12], right: [6, 12] }, { lights: blinking(k), specks: spray([30, 24], k ? 27 : 20, -100, 100, 14, 31) });
    if (i === 3) return show({ sit: 3 - k, mouth: "grin", left: [7, 15], right: [-7, 15] }, { front: [ball([29, 50 - 3 * k], 6 + k)] });
    return highFrame(k, { mouth: "roar", eyes: "wide" });
  }, (i) => (i === 0 ? 1 : 2)),
  // His portraits: a snowball ready beside his face; and battle-worn, his lights out and snow all over him.
  portrait: like("portrait", () => show({ mouth: "grin", left: [-5, -3], right: [5, 20] }, { front: [ball([9, 12], 6)] })),
  portraitHurt: like("portraitHurt", () =>
    show({ blink: true, mouth: "frown", lean: -2, muffs: [-2, 3], left: [-4, 21], right: [4, 21] }, { lights: "all", front: [heap([26, 7], 13, 4)], specks: [...spray([20, 40], 11, 0, 360, 9, 41), ...spray([42, 36], 8, 0, 360, 7, 43)] })),
};

export const SNOWMAN: Character = {
  id: "champion-abominable-snowman",
  boss: true,
  name: "The Abominable Snowman",
  w: GOD_KING.w,
  h: GOD_KING.h,
  foot: GOD_KING.foot,
  palette: SNOWMAN_PALETTE,
  halo: "#2a2030",
  looks: { black: SNOWMAN_BLACK, ...chromaLooks(({ cloth: [a, b, c], trim: [e, f, g] }) => ({ W: a, w: b, s: b, S: c, R: e, r: f, D: g, B: e, b: f, d: g, q: f })) },
  parts: PARTS,
  anims: ANIMS,
};

/** Where his snowballs leave from, from the top left of his square, in squares: thrown, and off the top of the one wound up by his ear (KING_TIP). */
export const SNOWMAN_TIP = { point: [LET_GO[0] / SIZE, LET_GO[1] / SIZE], raised: [EAR[0] / SIZE, (EAR[1] - BIG - 2) / SIZE] } as const;
/** The part of him his banners show. */
export const SNOWMAN_PORTRAIT = { x: OX + 3, y: OY, w: 50, h: 37 } as const;
