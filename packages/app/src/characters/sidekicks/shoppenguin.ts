/**
 * The shop's sign pawn (Dec 17; Eric: "A pawn dressed in a penguin costume standing out front. And he's holding a sign as well, like some
 * sale sign. He just walks back and forth between the width of the shop, and then occasionally does tricks with the sign, like throws it
 * up and catches it."). A HunChess pawn (the boards' own shape: a ball of a head, a rounder collar, a flared skirt on a wide base) in a
 * penguin suit: a black hood with a white face, a dot of an eye and an orange beak, a black suit with a white belly, orange feet on the
 * pawn's own white base, and a sale sign on a stick ("SALE" in red on white, a gold edge) held up in his near flipper.
 *
 * Three-quarters, facing our right, lit from the top left. Nobody's kid and not a town bot: the street draws him in front of the shop
 * (town/shop-penguin.ts), pacing. He is drawn at a pawn's size against the town's pawns (`PENGUIN_BODY`: his body's rows, foot to head).
 *
 * - `idle` (loops): the sign held up, pumped a pixel now and then, a blink.
 * - `walk` (loops, 4 x 150 ms): a waddle, the body leaning a pixel side to side, the feet in turn, the sign swaying.
 * - `sit`: his idle (the bake needs the row; he never sits).
 * - `wave` (once, 13 frames, about 1.6 s): his trick. A dip, a throw, the sign spinning up over his head and down again a quarter turn
 *   a frame, his eye on it, the catch, the sign held high, and back.
 *
 * Every part is painted from a few numbers (a pose), made the first time a frame draws it (lazyParts).
 *
 * Facing left he is his own sheet (`sidekickShopPenguinLeft`, shoppenguinleft.ts): every frame mirrored but his sign, which is only moved
 * across, so it still reads "SALE" (the town mirroring his picture wrote it backward).
 */
import type { Grid } from "../sprite.ts";
import { lazyAnim, lazyParts, mapFrames, partSize, type Anim, type Character, type Frame, type Layer } from "../sprite.ts";

export const PENGUIN_PALETTE = {
  k: "#121318", // outline
  b: "#1a1c22", // the suit: black, dark to lit
  B: "#2c3038",
  h: "#454b57",
  w: "#f6f4ee", // white: the belly, the face, the pawn's base; its shade
  W: "#cdc8bd",
  o: "#f59a23", // beak and feet, their shade
  O: "#c0650e",
  e: "#0b0c0f", // the eye
  g: "#f2c75a", // the sign's gold edge, its shade
  G: "#b98a2e",
  q: "#d23a32", // the sign's letters
  n: "#9a6a3c", // the stick, its shade
  N: "#6a4422",
} as const;

const W = 52;
const H = 86;
/** The ground row and the body's middle column. */
const GROUND = 82;
const CX = 22;
/** The pawn's height in pixels (its 30.5 units, from the top of its head to the foot of its base: render.ts PAWN_PATH). */
const BODY = 40;
const U = BODY / 30.5;
/** The body's top row, standing. */
const TOP = GROUND - BODY;
/** His body's rows from the foot up to the top of his head, for his size in the town (the sign held over his head isn't him). */
export const PENGUIN_BODY = BODY;

/** Half the pawn's width (px) at row `j` down from its top (0 to BODY - 1): the head ball, the collar ball, the skirt, the base. */
function halfAt(j: number): number {
  const u = 9 + (j + 0.5) / U;
  const ball = (c: number, r: number) => (Math.abs(u - c) <= r ? Math.sqrt(r * r - (u - c) ** 2) : -1);
  let hw = Math.max(ball(13, 4), ball(20.6, 6.6));
  if (u >= 25.7 && u < 36) hw = Math.max(hw, 4 + 6.5 * ((u - 25.7) / 10.3) ** 1.8);
  if (u >= 36) hw = u > 39 ? 11.4 : 11.9;
  return hw < 0 ? -1 : hw * U;
}
/** The rows where the head ends and the base begins (down from the body's top). */
const HEAD_END = Math.round((15.6 - 9) * U);
const BASE_TOP = Math.round((36 - 9) * U);

type Eye = "open" | "blink" | "up" | "happy";
/**
 * The body: the pawn in its suit. `lean`: its upper half slid a pixel that way (the waddle); `eye`: the eye's look.
 * Its grid's (0, 0) is the body's top left at (CX - 16, top).
 */
function bodyGrid(lean: number, eye: Eye): Grid {
  const rows: string[] = [];
  const x0 = -16;
  const headCy = (13 - 9) * U;
  for (let j = 0; j < BODY; j++) {
    const hw = halfAt(j);
    const slide = j < BASE_TOP - 6 ? lean : 0;
    let row = "";
    for (let i = 0; i < 33; i++) {
      const d = x0 + i + 0.5 - slide;
      if (hw < 0 || Math.abs(d) > hw) {
        row += ".";
        continue;
      }
      if (j >= BASE_TOP) {
        // The pawn's own base, white under the suit: its top row lit, its foot in shade.
        row += j === BASE_TOP || d < -hw + 3 ? "w" : j > BODY - 3 || d > hw - 3 ? "W" : "w";
        continue;
      }
      if (j <= HEAD_END) {
        // The hood: black, lit on its top left; the white face on its front, the eye in it.
        const fx = d - 2.4;
        const fy = j + 0.5 - (headCy + 1);
        if ((fx / 3.1) ** 2 + (fy / 3.3) ** 2 <= 1) row += "w";
        else row += d - (j - headCy) * 0.6 < -2.5 ? "h" : d < 2 ? "B" : "b";
        continue;
      }
      // The suit: black, lit on its left; the white belly on its front, shaded at its foot.
      const bx = d - 2.2;
      const by = j + 0.5 - (TOP + 0) - 25 + TOP;
      if ((bx / 6.2) ** 2 + (by / 11) ** 2 <= 1) row += by > 7 || bx > 4.6 ? "W" : "w";
      else row += d < -hw + 2.5 ? "h" : d < 1 ? "B" : "b";
    }
    rows.push(row);
  }
  // The eye: one dark pixel in the face (up: a row higher; a blink: a short line; happy: an arc), and the beak past the head's front.
  const put = (x: number, y: number, k: string) => {
    const i = x + 16 + (y < BASE_TOP - 6 ? lean : 0);
    const r = rows[y]!;
    if (i >= 0 && i < r.length) rows[y] = r.slice(0, i) + k + r.slice(i + 1);
  };
  const ey = Math.round(headCy);
  if (eye === "open") put(3, ey, "e");
  else if (eye === "up") put(3, ey - 1, "e");
  else if (eye === "blink") (put(2, ey + 1, "e"), put(3, ey + 1, "e"));
  else (put(2, ey, "e"), put(3, ey - 1, "e"), put(4, ey, "e"));
  for (const [x, y, k] of [[6, ey + 1, "o"], [7, ey + 1, "o"], [8, ey + 2, "o"], [6, ey + 2, "o"], [7, ey + 2, "O"], [6, ey + 3, "O"]] as const) put(x, y, k);
  return rows;
}

/** A foot: an orange webbed foot, seen a little from above. */
const FOOT: Grid = ["oooo.", "ooOOO"];

/** A flipper from its shoulder (sx, sy) to its tip (tx, ty), frame pixels: a tapering black wing, lit on its upper edge. */
function flipperGrid(sx: number, sy: number, tx: number, ty: number): { grid: Grid; at: readonly [number, number] } {
  const x0 = Math.floor(Math.min(sx, tx)) - 3;
  const y0 = Math.floor(Math.min(sy, ty)) - 3;
  const w = Math.ceil(Math.abs(tx - sx)) + 7;
  const h = Math.ceil(Math.abs(ty - sy)) + 7;
  const L = Math.hypot(tx - sx, ty - sy) || 1;
  const grid: string[] = [];
  for (let y = 0; y < h; y++) {
    let row = "";
    for (let x = 0; x < w; x++) {
      const px = x0 + x + 0.5 - sx;
      const py = y0 + y + 0.5 - sy;
      const t = Math.max(0, Math.min(1, (px * (tx - sx) + py * (ty - sy)) / (L * L)));
      const dist = Math.hypot(px - t * (tx - sx), py - t * (ty - sy));
      const r = 1.9 - 1.0 * t;
      const side = (px * (ty - sy) - py * (tx - sx)) / L;
      row += dist <= r ? (side < -0.4 ? "B" : "b") : ".";
    }
    grid.push(row);
  }
  return { grid, at: [x0, y0] };
}

/** The sale sign: a white board with a gold edge, "SALE" in red, on a stick under its middle. 19 x 28; the stick's foot its bottom. */
const SIGN_W = 19;
const SIGN_H = 28;
const SIGN_BOARD = 11;
/** Painted the first time a frame draws the sign (lazyParts), never as the module loads (lazy-art-paint.test.ts). */
function signGrid(): Grid {
  const letters: Record<string, readonly string[]> = {
    S: [".##", "#..", ".#.", "..#", "##."],
    A: [".#.", "#.#", "###", "#.#", "#.#"],
    L: ["#..", "#..", "#..", "#..", "###"],
    E: ["###", "#..", "##.", "#..", "###"],
  };
  const rows: string[][] = Array.from({ length: SIGN_H }, () => Array<string>(SIGN_W).fill("."));
  for (let y = 0; y < SIGN_BOARD; y++)
    for (let x = 0; x < SIGN_W; x++) rows[y]![x] = x === 0 || y === 0 ? "g" : x === SIGN_W - 1 || y === SIGN_BOARD - 1 ? "G" : "w";
  [..."SALE"].forEach((ch, n) => letters[ch]!.forEach((r, j) => [...r].forEach((p, i) => p === "#" && (rows[3 + j]![2 + n * 4 + i] = "q"))));
  for (let y = SIGN_BOARD; y < SIGN_H; y++) (rows[y]![9] = "n"), (rows[y]![10] = "N");
  return rows.map((r) => r.join(""));
}

const { parts: PARTS, add } = lazyParts();
add("sign", () => ({ grid: signGrid() }));
PARTS.foot = { grid: FOOT };

/** A pose: everything a frame's picture depends on. */
interface Pose {
  /** The body's lean (the waddle), its drop (a dip: +1 down; a hop: -1 up), the eye. */
  lean?: number;
  dy?: number;
  eye?: Eye;
  /** The near flipper's tip (the hand holding the stick), and the far one's, frame pixels. */
  hand?: readonly [number, number];
  far?: readonly [number, number];
  /** The sign: held (its stick in the hand) or flying, its middle at `sign` with `rot` quarter turns. */
  sign?: { at: readonly [number, number]; rot: 0 | 1 | 2 | 3 } | "held";
  /** The feet's offsets (near, far): across, and up. */
  feet?: readonly [readonly [number, number], readonly [number, number]];
}
const HAND: readonly [number, number] = [CX + 11, TOP + 15];
const FAR: readonly [number, number] = [CX - 11, TOP + 25];

function frame(ms: number, p: Pose = {}): Frame {
  const lean = p.lean ?? 0;
  const dy = p.dy ?? 0;
  const eye = p.eye ?? "open";
  const hand = p.hand ?? HAND;
  const far = p.far ?? FAR;
  const top = TOP + dy;
  const layers: Layer[] = [];
  // The far flipper (behind the body), from its shoulder on the collar's back.
  const fs: readonly [number, number] = [CX - 6 + lean, top + 16];
  const fName = add(`far:${far[0] - fs[0]},${far[1] - fs[1]}`, () => ({ grid: flipperGrid(0, 0, far[0] - fs[0], far[1] - fs[1]).grid }));
  const fAt = flipperGrid(0, 0, far[0] - fs[0], far[1] - fs[1]).at;
  layers.push({ part: fName, x: fs[0] + fAt[0], y: fs[1] + fAt[1] });
  // The body, and its feet on the base's front.
  layers.push({ part: add(`body:${lean}:${eye}`, () => ({ grid: bodyGrid(lean, eye) })), x: CX - 16, y: top });
  const [nf, ff] = p.feet ?? [[0, 0], [0, 0]];
  layers.push({ part: "foot", x: CX - 7 + ff[0], y: TOP + BASE_TOP - 1 + ff[1] });
  layers.push({ part: "foot", x: CX + 3 + nf[0], y: TOP + BASE_TOP + nf[1] });
  // The sign: held up by its stick (its foot just under the hand), or in the air, turned.
  const s = p.sign ?? "held";
  if (s === "held") layers.push({ part: "sign", x: hand[0] - 9, y: hand[1] + 2 - SIGN_H });
  else {
    const [sw, sh] = partSize(PARTS.sign!, s.rot);
    layers.push({ part: "sign", x: Math.round(s.at[0] - sw / 2), y: Math.round(s.at[1] - sh / 2), rot: s.rot });
  }
  // The near flipper over the stick, from its shoulder on the collar's front to the hand.
  const ns: readonly [number, number] = [CX + 5 + lean, top + 18];
  const nAt = flipperGrid(0, 0, hand[0] - ns[0], hand[1] - ns[1]).at;
  layers.push({ part: add(`near:${hand[0] - ns[0]},${hand[1] - ns[1]}`, () => ({ grid: flipperGrid(0, 0, hand[0] - ns[0], hand[1] - ns[1]).grid })), x: ns[0] + nAt[0], y: ns[1] + nAt[1] });
  return { ms, layers };
}

/** The held sign's middle for a hand at (x, y): where a toss starts and ends. */
const heldMid = (h: readonly [number, number]): readonly [number, number] => [h[0] + 0.5, h[1] + 2 - SIGN_H / 2];

const idle: Anim = lazyAnim(() => ({
  loop: true,
  frames: [
    frame(900),
    frame(160, { hand: [HAND[0], HAND[1] - 1] }),
    frame(220, { hand: [HAND[0], HAND[1] - 2], eye: "happy" }),
    frame(160, { hand: [HAND[0], HAND[1] - 1] }),
    frame(1100),
    frame(130, { eye: "blink" }),
    frame(700),
  ],
}));

const walk: Anim = lazyAnim(() => ({
  loop: true,
  frames: [
    frame(150, { lean: 1, hand: [HAND[0] + 1, HAND[1]], feet: [[1, -1], [-1, 0]] }),
    frame(150, { dy: -1, hand: [HAND[0], HAND[1] - 1], feet: [[0, 0], [0, 0]] }),
    frame(150, { lean: -1, hand: [HAND[0] - 1, HAND[1]], feet: [[-1, 0], [1, -1]] }),
    frame(150, { dy: -1, hand: [HAND[0], HAND[1] - 1], feet: [[0, 0], [0, 0]] }),
  ],
}));

const sit: Anim = lazyAnim(() => ({ loop: true, frames: idle.frames }));

/** The trick: the sign thrown up, a quarter turn a frame, caught. Its heights over the held sign's middle, frame by frame. */
const TOSS: readonly (readonly [up: number, rot: 0 | 1 | 2 | 3])[] = [
  [7, 0], [15, 1], [22, 2], [27, 3], [30, 0], [29, 1], [25, 2], [18, 3], [9, 0],
];
const wave: Anim = lazyAnim(() => {
  const up: readonly [number, number] = [HAND[0] + 1, HAND[1] - 9];
  const mid = heldMid(HAND);
  return {
    loop: false,
    frames: [
      frame(140, { dy: 1, hand: [HAND[0], HAND[1] + 3], far: [FAR[0] + 1, FAR[1] + 1] }),
      ...TOSS.map(([h, rot], i) =>
        frame(i === 4 ? 120 : 85, { eye: "up", hand: i < 2 ? up : [HAND[0] + 1, HAND[1] - 4], far: [FAR[0] - 1, FAR[1] - 4], sign: { at: [mid[0] + 1, mid[1] - h], rot } }),
      ),
      frame(120, { dy: 1, eye: "up", hand: [HAND[0], HAND[1] + 1] }),
      frame(320, { dy: -1, eye: "happy", hand: up, far: [FAR[0] - 2, FAR[1] - 7] }),
      frame(160, { eye: "happy" }),
    ],
  };
});

/** A frame facing left: every part mirrored across the frame, but the sign, moved across and still reading the right way. */
export function facingLeft(f: Frame): Frame {
  return {
    ...f,
    layers: f.layers.map((l) => {
      const x = W - l.x - partSize(PARTS[l.part]!, l.rot ?? 0)[0];
      return l.part === "sign" ? { ...l, x } : { ...l, x, flipX: !l.flipX };
    }),
  };
}

export const sidekickShopPenguin: Character = {
  id: "sidekick-shop-penguin",
  name: "The shop's sign pawn",
  w: W,
  h: H,
  foot: [CX, GROUND],
  palette: PENGUIN_PALETTE,
  parts: PARTS,
  anims: { idle, walk, sit, wave },
};

/** He, facing left (shoppenguinleft.ts bakes it as a sheet of its own): his feet where the mirror puts them. */
export const shopPenguinLeft = (): Character => ({
  ...sidekickShopPenguin,
  id: "sidekick-shop-penguin-left",
  name: "The shop's sign pawn, facing left",
  foot: [W - CX, GROUND],
  anims: mapFrames(sidekickShopPenguin.anims, facingLeft),
});
