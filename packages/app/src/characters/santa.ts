/**
 * Santa (id "santa"), the holiday dungeon's boss (Eric's brief, Dec 17; his design still, Dec 18): a huge round Santa in his red suit,
 * white fur down its front and round its hem, a wide black belt whose gold buckle bears a plain black crown (Eric, Dec 18: a king's
 * crown, only its top, in place of a letter), black boots with fur cuffs, green mittens, a big white beard, a red nose, and his hat
 * drooping behind him. His big burlap bag is part of him: slung over his shoulder as he stands, and swung round to his front when he
 * reaches into it. Three-quarters, facing our right.
 *
 * Frame 116 x 108, his foot at [48, 102], about 82 px to the top of his hat (the God King's size, wider). A boss battle's moments
 * (boss-beats.ts), with no powers yet (his powers come in their own PRs):
 * - `idle`, `thinking` (a hand in his beard), `smug`, `rattled` and `victoryLoop` loop; `entrance` (he lands, snow thrown up round his
 *   boots), `move`, `capture`, `hurt`, `check`, `defeat` and `victory` play once (his defeat holds its last frame: slumped, his hat over his
 *   eyes; his victory goes on in `victoryLoop`). Two frames have a cue (Dec 21): his victory's first (`toll`) and his defeat's thump (`slump`).
 * - His missing piece, before move 1 (`missingKnight`, `missingBishop`): he swings the bag round, pulls a chess piece out and throws it.
 * - His attack on a king (`SANTA_ATTACK`, at the end): presents from his bag, one a beat.
 *
 * Every animation is made the first time a frame of it is read (`lazyAnim`) and kept: nothing here is drawn again while a match runs.
 */
import type { Anim, Character, Frame, Speck } from "./sprite.ts";
import { SANTA_MISSING } from "@chessroyale/chess";
import { lazyAnim } from "./sprite.ts";
import { attackOnBeats, kit, lit, moved, type Cv, type Timed } from "../dungeon/holiday/minions/kit.ts";

const W = 116;
const H = 108;
const FX = 48;
const FY = 102;
const K = kit(W, H);

const PALETTE: Record<string, string> = {
  k: "#2b1a24", // outline: a warm dark, softer than black
  // His suit: lit, red, its shade, the deep shade.
  R: "#f4594c",
  r: "#d62b30",
  d: "#aa1b28",
  D: "#7d1322",
  // Fur and beard: lit, white, its blue shade, the deep shade.
  W: "#ffffff",
  w: "#f0f4f9",
  s: "#ccd7e6",
  S: "#a5b3c9",
  // His face: lit, skin, its shade; his nose and cheeks.
  f: "#f8cfab",
  F: "#e6ab84",
  e: "#c88562",
  n: "#e2625c",
  c: "#f29a90",
  // Leather: black, its sheen. The buckle: gold, its shade.
  b: "#20222c",
  B: "#4a5066",
  g: "#f7c945",
  G: "#bf8a1f",
  // Mittens: green, lit, shade.
  m: "#2f8f5b",
  M: "#58bb84",
  u: "#1f6944",
  // The bag: burlap lit, burlap, its shade, the deep shade and its mouth; its patch; its rope.
  T: "#dcb47e",
  t: "#bd8e58",
  a: "#93683c",
  A: "#6b4827",
  p: "#5f8f6a",
  P: "#84b28c",
  o: "#f1e2bb",
  // Eyes and their glint; his mouth.
  x: "#1c1f29",
  i: "#ffffff",
  j: "#7a1f2a",
  // A present from his bag: its green paper, lit and in shade (its ribbon is the buckle's gold).
  v: "#3fae6a",
  V: "#7fd79b",
  y: "#267a48",
  // A bead of sweat, and its shade.
  q: "#a9dcf7",
  Q: "#5ea7da",
};

interface Pose {
  /** His whole top half a pixel or two down (breathing, a nod). */
  bob?: number;
  /** A squash as he lands or slumps (px): his body lower and wider. */
  squash?: number;
  /** His head, beard and hat a pixel or two to one side (px; below 0 to our left, away from the board): a flinch. */
  lean?: number;
  /** `cold`: narrowed under lowered brows, no glint (his stare: Eric, Dec 19, "the theme for him is kind of dark"). `happy`: only in the missing piece's scene. */
  eyes?: "blink" | "wide" | "happy" | "cold";
  /** `thin`: closed, its middle a pixel under its corners (his thin smile). `open`: only in the missing piece's scene. */
  mouth?: "open" | "o" | "thin";
  /**
   * The bag: over his shoulder (default), swung round and set down at his front, its mouth open, or set down in the snow behind him,
   * tied shut (the maze: his far hand is free).
   */
  bag?: "front" | "down";
  /**
   * His near arm: at his side (default), down in the bag, up in the air (with a present from the bag: `holds`), flung out (a throw, or
   * pointing at the board), its mitten in his beard, or held out wide and up, its mitten open (the maze: the snow drawn into it).
   */
  arm?: "in" | "up" | "throw" | "beard" | "brow" | "out";
  /** His far arm held out wide and up, its mitten open, as his near arm's `out` (with `bag: "down"`). */
  far?: "out";
  /** In his raised hand (with `arm: "up"`): a present, or the chess piece he pulls out of his bag for his missing pawn. */
  holds?: "gift" | "knight" | "bishop";
  /** The hat's tail swings (px up). */
  tail?: number;
  /** His hat slipped down over his eyes (px): beaten. */
  hatDrop?: number;
  /** Seated in his sleigh, both mittens out in front on the reins: no legs (the sleigh's wall hides them). */
  drive?: boolean;
  /**
   * His weakening (hurt, rattled), told by his outline as much as his face, so it reads at the dock's size (the director's browser
   * check, Dec 19: "nobody can tell he's losing"). `askew`: his hat knocked to our left (px), its brim tilted. `sag`: the bag slipping
   * off his shoulder (px down). `brows`: `knit`, their inner ends pulled up.
   *
   * And bigger, for the phone's bar, where he is about 90 px tall (the director's second browser check, Dec 19: the bar's Santa "looks
   * nearly like his standing self", his sweat "1-2 px pale dots"). `tilt`: all of him above his legs leaned back from the board, by
   * that many px at his hat's top and less the lower it is (his legs and the bag behind him stay, so his reach to our left is his
   * standing one). `arm: "brow"`: the back of his near mitten to his brow. `sweat`: two white drops off his temple into the air on
   * the board's side, 1 to 4 on their way out and down. `spray`: three drops knocked off his head as he's hurt (1, 2: out toward the
   * board and falling), where his head was before the blow. A drop is white, 3 px by 5, and outlined, so it reads on the bar's dark
   * panel and beside the board alike.
   */
  askew?: number;
  sag?: number;
  brows?: "knit";
  tilt?: number;
  sweat?: number;
  spray?: number;
}

/** A canvas of a frame, back to front: outlined unless it says not, and named when a test needs to find it. */
type Piece = Cv | { cv: Cv; outline?: false; as?: string };

const suit = lit("R", "r", "d", [-0.8, 0.45]);
const fur = lit("W", "w", "s", [-0.6, 0.6]);
const burlap = lit("T", "t", "a", [-0.7, 0.5]);
const leather = lit("B", "b", "b", [-1.05, 2]);

/** An oval whose key also gets its pixel (x, y). */
function ovalAt(c: Cv, cx: number, cy: number, rx: number, ry: number, key: (u: number, v: number, x: number, y: number) => string | null): void {
  K.oval(c, cx, cy, rx, ry, (u, v) => key(u, v, Math.floor(cx + u * rx), Math.floor(cy + v * ry)));
}

/** A thick line of rounds (a sleeve). */
function limb(c: Cv, x0: number, y0: number, x1: number, y1: number, r: number, key: (u: number, v: number) => string): void {
  const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)));
  for (let i = 0; i <= n; i++) K.oval(c, x0 + ((x1 - x0) * i) / Math.max(n, 1), y0 + ((y1 - y0) * i) / Math.max(n, 1), r, r, key);
}

/** A present from his bag (11 x 11, its top left at x, y): green paper, a gold ribbon round it and a bow on top. */
const GIFT = [
  "...gg.gg...",
  "..g.GgG.g..",
  "...ggGgg...",
  "VVVVVgvvvvv",
  "VvvvvGvvvvy",
  "ggggggggggG",
  "VvvvvGvvvvy",
  "VvvvvGvvvvy",
  "VvvvvGvvvvy",
  "VvvvvGvvvyy",
  "vyyyyGyyyyy",
];
function gift(c: Cv, x: number, y: number): void {
  GIFT.forEach((row, j) => [...row].forEach((ch, i2) => ch !== "." && K.put(c, x + i2, y + j, ch)));
}

/**
 * The chess piece from his bag (his missing piece; 9 x 11): a black knight or bishop with a sheen, and a pale rim round it so it reads
 * against his dark outline and the board (drawn with no outline of its own).
 */
const HELD: Record<"knight" | "bishop", readonly string[]> = {
  knight: ["..bb.b...", ".bbbbbb..", "bbBbbbbb.", "bBbbbbbbb", "bb.bbbbbb", "...bbbbbb", "..bbBbbb.", "..bbbbb..", ".bbbbbbb.", "bbbbbbbbb", "bbbbbbbbb"],
  bishop: ["....b....", "...bbb...", "..bbBbb..", "..bBbbb..", "..bbbbb..", "...bbb...", "..bbbbb..", "...bbb...", "..bbbbb..", ".bbbbbbb.", "bbbbbbbbb"],
};
function held(c: Cv, which: "knight" | "bishop", x: number, y: number): void {
  const rows = HELD[which];
  const on = (i: number, j: number) => (rows[j]?.[i] ?? ".") !== ".";
  for (let j = -1; j <= rows.length; j++)
    for (let i = -1; i <= 9; i++) {
      if (on(i, j)) K.put(c, x + i, y + j, rows[j]![i]!);
      else if (on(i - 1, j) || on(i + 1, j) || on(i, j - 1) || on(i, j + 1)) K.put(c, x + i, y + j, "S");
    }
}

/** The crown on his buckle: three points over a band. */
const CROWN = ["b...bb...b", "b...bb...b", "bb.bbbb.bb", "bbbbbbbbbb", "bbbbbbbbbb", "..........", "bbbbbbbbbb"];

/** The bag: a big round of burlap, a patch sewn on, darker at its foot. */
function sack(c: Cv, cx: number, cy: number, rx: number, ry: number): void {
  ovalAt(c, cx, cy, rx, ry, (u, v) => (v > 0.8 ? "A" : burlap(u, v)));
  // Its weave: a few short darker dashes.
  for (const [dx, dy] of [[-6, -7], [3, -10], [-9, 2], [6, 6], [-2, 9], [8, -3]] as const) K.box(c, cx + dx, cy + dy, cx + dx + 1, cy + dy, "a");
  // The patch, with its stitches.
  K.box(c, cx - 5, cy - 2, cx + 1, cy + 4, "p");
  K.box(c, cx - 5, cy - 2, cx + 1, cy - 2, "P");
  for (const [dx, dy] of [[-6, -1], [-6, 2], [2, 0], [2, 3], [-3, 5], [0, 5], [-3, -3], [0, -3]] as const) K.put(c, cx + dx, cy + dy, "o");
}

/**
 * Where his two mittens are with his arms held out (`arm: "out"`, `far: "out"`), in frame pixels, before any bob: his near hand (to our
 * right) and his far hand (to our left). The maze aims the two streams of snow at them (dungeon-tokens/world.ts).
 */
const NEAR_HAND: readonly [number, number] = [FX + 43, FY - 62];
const FAR_HAND: readonly [number, number] = [FX - 39, FY - 62];

/** A drop of sweat, its point up at (x, y): white, pale blue at its foot. */
function drop(c: Cv, x: number, y: number): void {
  K.put(c, x, y, "i");
  K.box(c, x - 1, y + 1, x + 1, y + 3, "i");
  K.box(c, x - 1, y + 3, x + 1, y + 3, "q");
  K.put(c, x, y + 4, "q");
}

/** (His lean: the row his legs start at, which stays, and his hat's top, which goes the whole way.) */
const TILT_FOOT = FY - 17;
const TILT_TOP = FY - 82;
/**
 * A layer leaned to our left: each row above his legs moved over, `px` at his hat's top and less the lower it is. The rows `rigid`
 * (his buckle's) move as one, by their middle row's step, so the crown on it keeps its shape.
 */
function tilted(c: Cv, px: number, rigid: readonly [number, number]): Cv {
  const out = K.cv();
  const step = (y: number) => (y >= TILT_FOOT ? 0 : Math.round((px * (TILT_FOOT - y)) / (TILT_FOOT - TILT_TOP)));
  const mid = step(Math.round((rigid[0] + rigid[1]) / 2));
  for (let y = 0; y < H; y++) {
    const d = y >= rigid[0] && y <= rigid[1] ? mid : step(y);
    for (let x = d; x < W; x++) if (c[y]![x] !== ".") out[y]![x - d] = c[y]![x]!;
  }
  return out;
}

function draw(p: Pose): Piece[] {
  const sq = p.squash ?? 0;
  const bob = (p.bob ?? 0) + sq;
  const front = p.bag === "front";
  const cy = FY - 35 + bob; // his body's middle
  const rx = 22 + sq * 0.6;
  const ry = 21 - sq * 0.5;
  const out: Piece[] = [];
  // (What a lean leaves where it is: the bag behind him, his legs, and drops already in the air.)
  const stay = new Set<Cv>();

  // The bag set down in the snow behind him, tied shut with its rope.
  if (p.bag === "down") {
    const bag = K.cv();
    sack(bag, FX - 29, FY - 16, 14, 15);
    limb(bag, FX - 29, FY - 32, FX - 28, FY - 36, 2.6, burlap);
    K.line(bag, FX - 32, FY - 31, FX - 26, FY - 31, "o");
    out.push(bag);
  }
  // The bag over his shoulder, behind him: it hangs down his back, its neck over his shoulder to his far hand.
  else if (!front) {
    const bag = K.cv();
    const sag = p.sag ?? 0;
    // (Straight down, never out to our left: his reach beside the board and in the phone's bar stays his standing one.)
    sack(bag, FX - 27, cy - 9 + sag, 15, 18);
    // Its gathered neck, tied with rope, up and over his shoulder.
    limb(bag, FX - 23, cy - 27 + sag, FX - 12, cy - 21, 3, burlap);
    K.line(bag, FX - 22, cy - 23 + sag, FX - 18, cy - 29 + sag, "o");
    K.line(bag, FX - 21, cy - 23 + sag, FX - 17, cy - 29 + sag, "o");
    stay.add(bag);
    out.push(bag);
  }

  // His legs, cuffs and boots.
  const legs = K.cv();
  for (const lx of p.drive ? [] : [FX - 9, FX + 9]) {
    K.box(legs, lx - 5, FY - 17, lx + 5, FY - 10, lx < FX ? "d" : "r");
    ovalAt(legs, lx + 2, FY - 4.5, 8.5, 4.6, (u, v) => (v < -0.35 && u < 0.2 ? "B" : "b"));
    K.box(legs, lx - 6, FY - 8, lx + 9, FY - 1, "b");
    K.box(legs, lx - 6, FY - 8, lx + 3, FY - 8, "B");
    K.box(legs, lx - 6, FY - 12, lx + 6, FY - 9, "w");
    K.box(legs, lx - 6, FY - 9, lx + 6, FY - 9, "s");
    K.put(legs, lx - 6, FY - 12, "W");
  }
  stay.add(legs);
  if (!p.drive) out.push(legs);

  if (p.drive) {
    const farD = K.cv();
    limb(farD, FX + 10, cy - 13, FX + 26, cy - 13, 5, lit("r", "d", "D"));
    K.box(farD, FX + 29, cy - 18, FX + 31, cy - 9, "s");
    K.oval(farD, FX + 35, cy - 14, 4.4, 4.2, lit("m", "u", "u"));
    out.push(farD);
  }
  // His body: the round red coat, fur down its front (toward our right, where he faces) and round its hem, the belt across it.
  const body = K.cv();
  ovalAt(body, FX, cy, rx, ry, (u, v, x, y) => {
    if (v > 0.74) return v > 0.9 ? "s" : u < -0.2 ? "W" : "w";
    if (y >= cy + 3 && y <= cy + 8) return y === cy + 3 && u < 0.1 ? "B" : "b";
    if (x >= FX + 3 && x <= FX + 8) return x === FX + 8 ? "s" : x === FX + 3 ? "W" : "w";
    return suit(u, v);
  });
  // The buckle: a gold plate with a plain black crown on it (Eric, Dec 18: a king's crown, only its top, short and wide).
  K.box(body, FX, cy, FX + 11, cy + 11, "g");
  K.box(body, FX, cy + 11, FX + 11, cy + 11, "G");
  K.box(body, FX + 11, cy, FX + 11, cy + 11, "G");
  CROWN.forEach((row, j) => [...row].forEach((ch, i2) => ch === "b" && K.put(body, FX + 1 + i2, cy + 2 + j, "b")));
  out.push(body);

  // His far arm (toward our left): bent up, its mitten on the bag's neck at his shoulder; with the bag at his front, on the bag's lip.
  const far = K.cv();
  if (p.drive) {
    // (drawn before the body)
  } else if (p.far === "out") {
    // (Held out wide and up to our left, its mitten open: the mirror of his near arm's `out`.)
    limb(far, FX - 18, cy - 9, FAR_HAND[0] + 7, FAR_HAND[1] + bob + 5, 5.2, lit("r", "d", "D"));
    K.box(far, FAR_HAND[0] + 2, FAR_HAND[1] + bob + 3, FAR_HAND[0] + 5, FAR_HAND[1] + bob + 9, "w");
    K.oval(far, FAR_HAND[0], FAR_HAND[1] + bob, 4.8, 4.6, lit("M", "m", "u"));
  } else if (front || p.bag === "down") {
    // (Down at his side: on the bag's lip, or, with the bag set down behind him, hanging free.)
    limb(far, FX - 20, cy - 8, FX - 22, cy + 4, 5.2, lit("r", "d", "D"));
    K.box(far, FX - 27, cy + 8, FX - 18, cy + 10, "w");
    K.oval(far, FX - 23, cy + 14, 4.6, 4.4, lit("M", "m", "u"));
  } else {
    limb(far, FX - 18, cy - 6, FX - 14, cy - 13, 5.4, lit("r", "d", "D"));
    K.box(far, FX - 18, cy - 19, FX - 10, cy - 17, "w");
    K.oval(far, FX - 12, cy - 22, 4.6, 4.4, lit("M", "m", "u"));
  }
  out.push(far);

  // His head, under the beard: skin, small dark eyes under bushy white brows, a red nose, rosy cheeks.
  const hx = FX + 3 + (p.lean ?? 0);
  const hy = FY - 61 + bob;
  const head = K.cv();
  K.oval(head, hx, hy, 11.5, 10.5, lit("f", "F", "e", [-0.5, 0.9]));
  for (const ex of [hx - 4, hx + 5]) {
    if (p.eyes === "blink") K.box(head, ex, hy - 1, ex + 2, hy - 1, "x");
    else if (p.eyes === "happy") {
      K.put(head, ex - 1, hy - 1, "x");
      K.box(head, ex, hy - 2, ex + 1, hy - 2, "x");
      K.put(head, ex + 2, hy - 1, "x");
    } else if (p.eyes === "cold") K.box(head, ex, hy - 2, ex + 1, hy - 1, "x");
    else {
      K.box(head, ex, hy - 3 - (p.eyes === "wide" ? 1 : 0), ex + 1, hy - 1, "x");
      K.put(head, ex, hy - 3 - (p.eyes === "wide" ? 1 : 0), "i");
    }
  }
  // (His brows: up with wide eyes, down onto the eyes for his cold stare.)
  const by = hy - 5 - (p.eyes === "wide" ? 1 : 0) + (p.eyes === "cold" ? 1 : 0);
  // (`knit`: the other way up, their inner ends a pixel above their outer ends.)
  const [inner, outer] = p.brows === "knit" ? [by - 1, by] : [by, by - 1];
  K.box(head, hx - 6, outer, hx - 4, outer, "w");
  K.box(head, hx - 4, inner, hx - 2, inner, "w");
  K.box(head, hx + 4, inner, hx + 6, inner, "w");
  K.box(head, hx + 6, outer, hx + 8, outer, "w");
  K.box(head, hx - 8, hy, hx - 6, hy + 1, "c");
  K.box(head, hx + 8, hy, hx + 9, hy + 1, "c");
  // (Named: his eyes are toward our right in it, where the board is. test/king-attack.test.ts finds his face by it.)
  out.push({ cv: head, as: "head" });

  // His beard: round his face and down over his chest, in three soft tufts; his mustache over it, his mouth under that.
  const beard = K.cv();
  ovalAt(beard, hx, hy + 8, 14, 13, (u, v, _x, y) => (y > hy + 2 || Math.abs(u) > 0.74 ? (y > hy + 1 - 6 * Math.abs(u) ? fur(u, v) : null) : null));
  K.oval(beard, hx - 7, hy + 17, 5, 5, fur);
  K.oval(beard, hx + 1, hy + 20, 6, 5.5, fur);
  K.oval(beard, hx + 8, hy + 17, 5, 5, fur);
  if (p.mouth === "open") {
    K.box(beard, hx - 1, hy + 6, hx + 5, hy + 10, "j");
    K.box(beard, hx, hy + 9, hx + 4, hy + 10, "n");
  } else if (p.mouth === "o") K.box(beard, hx + 1, hy + 7, hx + 3, hy + 9, "j");
  else if (p.mouth === "thin") {
    // (Its corners where his mouth's line is, its middle a pixel lower: his mustache covers anything higher.)
    K.put(beard, hx, hy + 7, "j");
    K.put(beard, hx + 4, hy + 7, "j");
    K.box(beard, hx + 1, hy + 8, hx + 3, hy + 8, "j");
  } else K.box(beard, hx, hy + 7, hx + 4, hy + 7, "j");
  out.push(beard);
  const face = K.cv();
  K.oval(face, hx - 3, hy + 4.5, 5.2, 2.6, lit("W", "W", "s", [-2, 0.5]));
  K.oval(face, hx + 7, hy + 4.5, 5.2, 2.6, lit("W", "W", "s", [-2, 0.5]));
  for (const [x0, x1] of [[hx - 6, hx - 1], [hx + 5, hx + 10]] as const) K.box(face, x0, hy + 7, x1, hy + 7, "s");
  K.oval(face, hx + 2, hy + 1.5, 3, 2.8, lit("c", "n", "n", [-0.9, 2]));
  out.push({ cv: face, outline: false });

  // His hat: a fur brim, the red crown, its tail drooping behind him to a white pom.
  const hat = K.cv();
  const tl = p.tail ?? 0;
  const ty = hy + (p.hatDrop ?? 0);
  const ak = p.askew ?? 0;
  if (ak) {
    // Knocked askew: the whole hat to our left, its brim a tilted band (low on our left, high on the board's side), his brow bare under it.
    const ax = hx - ak;
    ovalAt(hat, ax - 2, ty - 14, 11.5, 8, (u, v) => (v < 0.75 ? suit(u, v) : null));
    limb(hat, ax - 9, ty - 16, ax - 17, ty - 9 - tl, 4, lit("r", "d", "D"));
    K.oval(hat, ax - 19, ty - 4 - tl, 4, 4, fur);
    limb(hat, ax - 11, ty - 8, ax + 11, ty - 8 - Math.ceil(ak * 1.5), 3.1, (u, v) => (v > 0.4 ? "s" : u < -0.3 ? "W" : "w"));
  } else {
    ovalAt(hat, hx - 1, ty - 15, 11.5, 8, (u, v) => (v < 0.7 ? suit(u, v) : null));
    limb(hat, hx - 8, ty - 18, hx - 16, ty - 13 - tl, 4, lit("r", "d", "D"));
    K.oval(hat, hx - 19, ty - 9 - tl, 4, 4, fur);
    ovalAt(hat, hx, ty - 11, 13.5, 3.4, (u, v) => (v > 0.4 ? "s" : u < -0.3 ? "W" : "w"));
  }
  out.push(hat);
  // Knocked off his head as he's hurt: three drops where his head was, out toward the board and falling. (They don't lean with him.)
  if (p.spray) {
    const n = p.spray - 1;
    for (const [x, y] of [[FX + 15 + n * 4, FY - 77 + n * 4], [FX + 22 + n * 4, FY - 68 + n * 5], [FX + 8 + n * 3, FY - 86 + n * 3]] as const) {
      const one = K.cv();
      drop(one, x, y);
      stay.add(one);
      out.push(one);
    }
  }

  // The bag at his front, set down, its mouth open.
  if (front) {
    const bag = K.cv();
    sack(bag, FX + 34, FY - 17, 15, 16);
    ovalAt(bag, FX + 34, FY - 32, 10, 3.6, (u, v) => (v < -0.2 || Math.abs(u) > 0.8 ? "T" : "A"));
    out.push(bag);
  }

  // His near arm (toward our right).
  const near = K.cv();
  const sx = FX + 19;
  const sy = cy - 9;
  const sleeve = lit("R", "r", "d");
  if (p.drive) {
    const [ax, ay] = [sx + 9, sy + 1];
    limb(near, sx, sy, ax, ay, 5.4, sleeve);
    K.box(near, ax + 3, ay - 6, ax + 5, ay + 4, "w");
    K.box(near, ax + 5, ay - 6, ax + 5, ay + 4, "s");
    K.oval(near, ax + 9, ay - 1, 4.8, 4.6, lit("M", "m", "u"));
  } else if (p.arm === "in") {
    limb(near, sx, sy, FX + 31, FY - 36, 5.4, sleeve);
    K.box(near, FX + 27, FY - 35, FX + 36, FY - 33, "w");
  } else if (p.arm === "up" || p.arm === "throw") {
    const [ax, ay] = p.arm === "up" ? [sx + 8, sy - 22] : [sx + 17, sy - 8];
    limb(near, sx, sy, ax, ay, 5.4, sleeve);
    const [mx, my] = p.arm === "up" ? [ax + 2, ay - 8] : [ax + 8, ay - 3];
    if (p.arm === "up") K.box(near, ax - 3, ay - 5, ax + 6, ay - 3, "w");
    else K.box(near, ax + 3, ay - 6, ax + 5, ay + 3, "w");
    K.oval(near, mx, my, 4.8, 4.6, lit("M", "m", "u"));
    if (p.holds === "gift" && p.arm === "up") {
      const g = K.cv();
      gift(g, mx - 5, my - 14);
      out.push(g);
    } else if (p.holds && p.holds !== "gift" && p.arm === "up") {
      const g = K.cv();
      held(g, p.holds, mx - 4, my - 15);
      out.push({ cv: g, outline: false });
    }
  } else if (p.arm === "out") {
    // (Held out wide and up to our right, its mitten open.)
    limb(near, sx, sy, NEAR_HAND[0] - 7, NEAR_HAND[1] + bob + 5, 5.4, sleeve);
    K.box(near, NEAR_HAND[0] - 5, NEAR_HAND[1] + bob + 3, NEAR_HAND[0] - 2, NEAR_HAND[1] + bob + 9, "w");
    K.oval(near, NEAR_HAND[0], NEAR_HAND[1] + bob, 4.8, 4.6, lit("M", "m", "u"));
  } else if (p.arm === "brow") {
    // Bent up beside his face, the back of its mitten on his brow, under the brim of a hat knocked askew.
    limb(near, sx, sy, sx + 3, sy - 9, 5, sleeve);
    limb(near, sx + 3, sy - 9, hx + 15, hy - 2, 4.4, sleeve);
    K.box(near, hx + 12, hy - 5, hx + 14, hy + 1, "w");
    K.oval(near, hx + 9, hy - 7, 4.8, 4.4, lit("M", "m", "u"));
  } else if (p.arm === "beard") {
    // Bent up across his chest, its mitten in his beard under his chin.
    // (Its elbow out to our right, so his buckle and its crown stay in view.)
    limb(near, sx, sy, sx + 4, sy + 7, 5.2, sleeve);
    limb(near, sx + 4, sy + 7, hx + 13, hy + 19, 4.8, sleeve);
    K.box(near, hx + 8, hy + 14, hx + 16, hy + 16, "w");
    K.oval(near, hx + 11, hy + 11, 4.8, 4.4, lit("M", "m", "u"));
  } else {
    limb(near, sx + 1, sy, sx + 3, sy + 13, 5.6, sleeve);
    K.box(near, sx - 2, sy + 17, sx + 8, sy + 19, "w");
    K.box(near, sx - 2, sy + 19, sx + 8, sy + 19, "s");
    K.oval(near, sx + 3, sy + 24, 4.8, 4.6, lit("M", "m", "u"));
  }
  out.push(near);
  // Sweat off his temple, into the air on the board's side over his raised arm: one drop ahead of the other, on their way out and down.
  if (p.sweat) {
    const n = p.sweat - 1;
    for (const [dx, dy] of [[17 + n, -20 + n * 2], [23 + n, -15 + ((n + 2) % 4) * 2]] as const) {
      const one = K.cv();
      drop(one, hx + dx, hy + dy);
      out.push(one);
    }
  }
  const tilt = p.tilt ?? 0;
  if (!tilt) return out;
  return out.map((pc): Piece => {
    const c = Array.isArray(pc) ? pc : pc.cv;
    if (stay.has(c)) return pc;
    return Array.isArray(pc) ? tilted(c, tilt, [cy, cy + 11]) : { ...pc, cv: tilted(c, tilt, [cy, cy + 11]) };
  });
}

const f = (p: Pose, ms: number, extra: Partial<Frame> = {}) => K.frame(draw(p), ms, extra);
const once = (frames: () => Frame[]): Anim => lazyAnim(() => ({ loop: false, frames: frames() }));
const loop = (frames: () => Frame[]): Anim => lazyAnim(() => ({ loop: true, frames: frames() }));

/** Snow thrown up round his boots as he lands (step 0 to 2: out and up), about (ox, oy) in the frame. */
const puff = (n: number, ox = FX, oy = FY): Speck[] =>
  Array.from({ length: 10 }, (_, i): Speck => {
    const side = i % 2 ? 1 : -1;
    const d = 14 + Math.floor(i / 2) * 5 + n * 3;
    return [ox + 2 + side * d, oy - 2 - ((i * 7 + n * 5) % 9) - n * 2, i % 3 ? "W" : "s"];
  });


const idle = loop(() => [f({}, 520), f({ bob: 1, tail: 1 }, 420), f({ bob: 1 }, 320), f({ eyes: "blink" }, 140), f({}, 520), f({ bob: 1, tail: 1 }, 420)]);
// His landing: down out of the tree, squashed, snow thrown up; then he stands, looks you over and nods once, slowly.
const entrance = once(() => [
  f({ squash: 5, eyes: "blink", tail: 4 }, 140, { specks: puff(0), shake: [0, 2] }),
  f({ squash: 3, tail: 2 }, 120, { specks: puff(1) }),
  f({ squash: 1, eyes: "wide" }, 120, { specks: puff(2) }),
  f({ eyes: "cold", tail: 1 }, 220),
  f({ eyes: "cold", bob: 2 }, 180),
  f({ eyes: "cold", tail: 1 }, 220),
  f({}, 200),
]);
// Thinking: a mitten in his beard, a slow breath, a blink.
const thinking = loop(() => [f({ arm: "beard" }, 560), f({ arm: "beard", bob: 1 }, 520), f({ arm: "beard", bob: 1, eyes: "blink" }, 140), f({ arm: "beard" }, 560), f({ arm: "beard", bob: 1, tail: 1 }, 520)]);
// Smug: a cold stare, a thin smile and a slow nod that keeps coming.
const smug = loop(() => [f({ eyes: "cold" }, 320), f({ eyes: "cold", mouth: "thin", bob: 1 }, 240), f({ eyes: "cold", mouth: "thin", bob: 2, tail: 1 }, 240), f({ eyes: "cold", mouth: "thin", bob: 1 }, 240)]);
// Rattled: slumped and leaned back from the board, his hat askew, his bag slipping, his brows knit, the back of his mitten to his
// brow and sweat coming off him as he breathes fast. No flailing and no wide eyes: he is losing and knows it (cold, never comic).
const rattled = loop(() => {
  const weak: Pose = { askew: 4, sag: 6, brows: "knit", arm: "brow" };
  return [
    f({ ...weak, squash: 2, tilt: 6, sweat: 1, tail: 1 }, 120),
    f({ ...weak, squash: 3, tilt: 7, mouth: "o", sweat: 2, tail: 2 }, 120),
    f({ ...weak, squash: 2, tilt: 6, sweat: 3, tail: 1 }, 120),
    f({ ...weak, squash: 3, tilt: 7, eyes: "blink", mouth: "o", sweat: 4, tail: 2 }, 120),
  ];
});
// His move: a mitten out at the board.
const move = once(() => [f({ arm: "throw", bob: 1 }, 110), f({ arm: "throw", tail: 1 }, 170), f({}, 120)]);
// A capture: his eyes on the piece, and one slow nod.
const capture = once(() => [f({ eyes: "cold", bob: 1, tail: 1 }, 110), f({ eyes: "cold", bob: 2, tail: 1 }, 150), f({ eyes: "cold", bob: 1 }, 120), f({ eyes: "cold", mouth: "thin" }, 260)]);
// Hurt: knocked back from the board and down, his eyes shut, his hat knocked askew and sweat off his brow, his
// bag slipping; then he straightens most of the way and stares, his hat still crooked.
const hurt = once(() => [
  f({ tilt: 10, squash: 4, eyes: "blink", brows: "knit", mouth: "o", tail: 5, askew: 5, sag: 4, spray: 1 }, 120),
  f({ tilt: 8, squash: 3, eyes: "blink", brows: "knit", mouth: "o", tail: 2, askew: 5, sag: 6, spray: 2 }, 220),
  f({ tilt: 4, squash: 1, eyes: "cold", askew: 4, sag: 5, sweat: 2 }, 260),
]);
// Check: his mitten up in the air.
const check = once(() => [f({ arm: "up" }, 120), f({ arm: "up", eyes: "cold", bob: 1, tail: 2 }, 160), f({ arm: "up", eyes: "cold" }, 300)]);
// Beaten: he rocks, then slumps down with a thump, his hat slipping over his eyes, and stays there.
const defeat = once(() => [
  f({ lean: -2, eyes: "wide", mouth: "o", tail: 3 }, 160),
  f({ lean: 2, eyes: "wide", mouth: "o", tail: 1 }, 160),
  f({ squash: 3, eyes: "blink", mouth: "o", hatDrop: 2 }, 140),
  f({ squash: 6, eyes: "blink", mouth: "o", hatDrop: 5 }, 160, { specks: puff(0), shake: [0, 2], cue: "slump" }),
  f({ squash: 6, eyes: "blink", hatDrop: 8, bob: 1 }, 200, { specks: puff(1) }),
  f({ squash: 6, eyes: "blink", hatDrop: 8 }, 900),
]);
// He wins: no cheer. A thin, closed smile and a breath, his eyes still on you. Once with his bell's toll (Dec 21: `toll`, his kit's
// sound), then the same frames on in `victoryLoop`, silent (his kit's `loops`), so the toll is heard once.
const won = (cue?: string) => [f({ mouth: "thin", eyes: "cold", tail: 1 }, 200, cue ? { cue } : {}), f({ mouth: "thin", eyes: "cold", bob: 1 }, 160), f({ mouth: "thin", eyes: "cold", tail: 1 }, 200), f({ mouth: "thin", eyes: "cold", bob: 1 }, 160)];
const victory = once(() => won("toll"));
const victoryLoop = loop(() => won());

/**
 * His missing piece in the intro (chess bosses/santa.ts, SANTA_MISSING: the board's own clock; this is his part, cut to the same
 * beats): he looks about for it, swings his bag round to his front, rummages, pulls out the knight or the bishop and holds it up, throws
 * it (at SANTA_MISSING.throwAt), watches it land, and is pleased with it. One animation for each piece he may pull out. No frame has a
 * cue: the scene's clock (SantaMissing.tsx) is the rules', not a cue's.
 */
const missing = (piece: "knight" | "bishop"): Anim =>
  once(() => {
    const B = SANTA_MISSING;
    /** Poses sharing a beat's time evenly, in whole ms that add up to the beat's (so every beat starts on its own ms). */
    const beat = (ms: number, poses: readonly Pose[]) => poses.map((p, i) => f(p, Math.round(((i + 1) * ms) / poses.length) - Math.round((i * ms) / poses.length)));
    return [
      // (He looks one way and the other for it, then strokes his beard, while the board shows its square empty: SantaMissing.tsx.)
      ...beat(B.bagAt, [{ eyes: "wide", mouth: "o" }, { lean: -1, eyes: "wide" }, { lean: 1, eyes: "wide" }, { lean: -1, eyes: "wide", tail: 1 }, { lean: 1, eyes: "wide", arm: "beard" }]),
      ...beat(B.reachAt - B.bagAt, [{ bag: "front", bob: 1, tail: 2 }, { bag: "front" }]),
      ...beat(B.pullAt - B.reachAt, [{ bag: "front", arm: "in", eyes: "blink" }, { bag: "front", arm: "in", bob: 1, lean: 1 }, { bag: "front", arm: "in", eyes: "blink", tail: 1 }, { bag: "front", arm: "in", bob: 1, eyes: "wide" }]),
      ...beat(B.throwAt - B.pullAt, [{ bag: "front", arm: "up", holds: piece, eyes: "happy", mouth: "open", bob: 1 }, { bag: "front", arm: "up", holds: piece, eyes: "happy" }]),
      ...beat(B.landAt - B.throwAt, [{ bag: "front", arm: "throw", mouth: "open", tail: 2 }, { bag: "front", arm: "throw", tail: 1 }]),
      ...beat(B.verdictAt - B.landAt, [{ bag: "front", eyes: "wide" }]),
      ...beat(B.ms - B.verdictAt, [{ bag: "front", eyes: "happy", mouth: "open", bob: 1 }, { bag: "front", eyes: "happy" }, { eyes: "happy", tail: 2, bob: 1 }]),
    ];
  });

export const SANTA: Character = {
  id: "santa",
  name: "Santa",
  w: W,
  h: H,
  foot: [FX, FY],
  palette: PALETTE,
  halo: "#3a1c26",
  parts: K.parts,
  // (Drawn in a match as a boss is: the page draws no ground shadow under him. sprite.ts `boss`.)
  boss: true,
  anims: { drive: loop(() => [f({ drive: true, mouth: "thin", eyes: "cold", tail: 2 }, 200), f({ drive: true, eyes: "cold", bob: 1, tail: 0 }, 200)]), idle, entrance, thinking, move, capture, hurt, check, smug, rattled, defeat, victory, victoryLoop, missingKnight: missing("knight"), missingBishop: missing("bishop") },
};

/** The middle of the knight or bishop he holds up in his missing piece's scene (`holds`, frame pixels): the thrown piece leaves from here. */
export const SANTA_HELD = { x: 77.5, y: 18.5 } as const;

/** The part of him a portrait shows (his face, beard and hat), in frame pixels. */
export const SANTA_PORTRAIT = { x: 27, y: 16, w: 48, h: 48 } as const;

// ---- Santa in the token maze (dungeon-tokens/: he stands at the end of the last stretch, in front of his workshop). The same drawing,
// baked into one picture (scripts/bake-dungeon-santa.ts: santa-maze.png), so the maze paints nothing of his while you play. His bag is
// set down behind him there, and he is serious (Eric, Dec 19: "the theme for him is kind of dark"): no laugh in any frame.
// - `idle`: he stands and breathes.
// - `draw`: both arms held out wide, the snow drawn into his two mittens (Eric: "he's sucking in the snow ... into both ... of his
//   hands"), his hat's tail whipping in it. A loop.
// - `speak`: his mouth opening and closing as he says his lines. A loop.
const MAZE: Pose = { bag: "down" };
const OUT: Pose = { ...MAZE, arm: "out", far: "out" };
export const SANTA_MAZE: Character = {
  ...SANTA,
  id: "santa-maze",
  name: "Santa (in the maze)",
  anims: {
    idle: loop(() => [f(MAZE, 520), f({ ...MAZE, bob: 1, tail: 1 }, 420), f({ ...MAZE, bob: 1 }, 320), f({ ...MAZE, eyes: "blink" }, 140)]),
    draw: loop(() => [f({ ...OUT, tail: 2 }, 110), f({ ...OUT, tail: 5 }, 110), f({ ...OUT, bob: 1, tail: 3 }, 110), f({ ...OUT, tail: 6 }, 110)]),
    speak: loop(() => [f({ ...MAZE, mouth: "open" }, 170), f(MAZE, 150), f({ ...MAZE, mouth: "open", bob: 1 }, 170), f({ ...MAZE, bob: 1 }, 190)]),
  },
};
/** His two mittens in `draw` (frame pixels): [his near hand, to our right; his far hand, to our left]. */
export const SANTA_MAZE_HANDS: readonly (readonly [number, number])[] = [NEAR_HAND, FAR_HAND];

// ---- His attack on a king (dungeon/holiday/kits.ts: his kit's `kingAttack`), his own poses on the shared beats. He drops in out of
// the air and lands with a thump, snow thrown up, his bag swung round to his front; then a present from the bag for the king on every
// beat: thrown as the beat lands (it bursts on the king's square: `giftItem`), the next one already up in his mitten before the beat is
// over. A last look, a crouch, and he's off up into the air again. The king to our right; the board mirrors him when it's on his left.

/** His size by the king: frame pixels to a square (about a square and three quarters tall), and how far off he stands, in squares. */
export const SANTA_ATTACK_PER_SQUARE = 48;
export const SANTA_ATTACK_STAND = 1.5;
/** Room on the right for the present on the king, and above for his drop in and his leap away (clipped at the board's top). */
const A_RIGHT = 18;
const A_TOP = 64;
/** A pose of his, `dy` pixels up from where he lands. */
const a =
  (p: Pose, dy = 0, specks?: readonly Speck[], extra: Partial<Frame> = {}): Timed =>
  (ms) =>
    moved(K.frame(draw(p), ms, extra), 0, A_TOP - dy, specks);
/** The present on the king as a beat lands: its pixels in the attack's frame, its middle on the king's. */
const thrown = (): Speck[] => {
  const x0 = FX + Math.round(SANTA_ATTACK_STAND * SANTA_ATTACK_PER_SQUARE) - 5;
  const y0 = FY + A_TOP - 28;
  return GIFT.flatMap((row, j) => [...row].flatMap((ch, i2): Speck[] => (ch === "." ? [] : [[x0 + i2, y0 + j, ch]])));
};

const kingAttack: Anim = attackOnBeats({
  arrive: [
    a({ bag: "front", arm: "in", tail: 5, eyes: "cold" }, A_TOP - 2),
    a({ bag: "front", arm: "in", tail: 5, eyes: "cold" }, 30),
    a({ bag: "front", arm: "in", squash: 5, tail: 3, eyes: "blink" }, 0, puff(0, FX, FY + A_TOP), { shake: [0, 2] }),
  ],
  settle: a({ bag: "front", arm: "up", holds: "gift", eyes: "cold", mouth: "thin" }, 0, puff(2, FX, FY + A_TOP)),
  beat: (i) => [
    [a({ bag: "front", arm: "throw", eyes: "cold", mouth: "thin", tail: i % 2 ? 1 : 2 }, 0, thrown()), 0.5],
    [a({ bag: "front", arm: "up", holds: "gift", eyes: "cold", mouth: "thin", bob: 1 }), 0.5],
  ],
  done: a({ bag: "front", arm: "up", eyes: "cold", mouth: "thin", tail: 2 }),
  leave: [a({ bag: "front", arm: "in", squash: 4, eyes: "cold" }), a({ bag: "front", arm: "in", tail: 5, eyes: "cold", mouth: "thin" }, 34), a({ bag: "front", arm: "in", tail: 5, eyes: "cold", mouth: "thin" }, A_TOP - 2)],
});

/**
 * Santa for his attack on a king: the same drawing, parts and palette, in a frame wider on the right (the present on the king) and
 * `A_TOP` taller (he drops in and leaps away). Its `idle`, one still, is for the preview.
 */
export const SANTA_ATTACK: Character = {
  ...SANTA,
  id: "santa-attack",
  name: "Santa (his attack)",
  w: W + A_RIGHT,
  // (A row under his boots' outline, so no frame touches the frame's edge.)
  h: H + A_TOP + 1,
  foot: [FX, FY + A_TOP],
  anims: { idle: lazyAnim(() => ({ loop: true, frames: [a({ bag: "front", arm: "up", holds: "gift" })(1000)] })), kingAttack },
};
