/**
 * The little snowman (id "minion-little-snowman"), a holiday dungeon minion: two snowballs, coal eyes and a coal smile, a carrot
 * nose, a small black top hat with a red band, a red scarf with a white stripe and two twig arms. Three-quarters, facing our
 * right. A design draft for Eric's stills (Dec 17).
 *
 * Frame 40 x 44, his foot at [19, 41], about 32 px to the top of his hat.
 * - `idle` (loops): a breath, a blink, his hat settling, his scarf's end swinging.
 * - `spot` (once): he sees you: his twig arms go up and his hat jumps.
 */
import type { Anim, Character } from "../../../packages/app/src/characters/sprite.ts";
import { lazyAnim } from "../../../packages/app/src/characters/sprite.ts";
import { kit, lit, type Cv } from "./kit.ts";

const W = 40;
const H = 44;
const FX = 19;
const FY = 41;
const K = kit(W, H);

const PALETTE: Record<string, string> = {
  k: "#27324a", // outline: a deep winter blue, softer than black on snow
  // Snow: lit, white, its blue shade, the deep shade under his head.
  W: "#ffffff",
  w: "#eef4fb",
  s: "#cfdcee",
  S: "#a9bcd8",
  // Coal, and its glint; the carrot, its shade.
  c: "#1c1f29",
  x: "#ffffff",
  o: "#f08a2a",
  O: "#c8641a",
  // The hat: black, its sheen; the band and scarf: red, its light, its shade; the scarf's stripe.
  h: "#22242e",
  H: "#3c4052",
  r: "#d6323c",
  R: "#f06a6a",
  d: "#a3202c",
  i: "#fff6e6",
  // The twigs.
  t: "#6b4426",
  T: "#8a5a34",
};

interface Pose {
  bob?: number;
  blink?: boolean;
  /** The hat's lift off his head (px). */
  hat?: number;
  /** The scarf end's swing (px, to our right). */
  swing?: number;
  /** His arms' lift (px up at their tips). */
  arms?: number;
  mouth?: "smile" | "o";
}

const snow = lit("W", "w", "s", [-0.85, 0.5]);

function draw(p: Pose): Cv[] {
  const bob = p.bob ?? 0;
  const up = p.arms ?? 0;
  // The twig arms, behind the snow.
  const arms = K.cv();
  const ay = FY - 13 + bob;
  K.line(arms, FX - 8, ay, FX - 15, ay - 4 - up, "t");
  K.line(arms, FX - 13, ay - 3 - up * 0.8, FX - 13, ay - 7 - up, "t");
  K.put(arms, FX - 15, ay - 4 - up, "T");
  K.line(arms, FX + 8, ay, FX + 16, ay - 4 - up, "t");
  K.line(arms, FX + 13, ay - 3 - up * 0.8, FX + 13, ay - 7 - up, "t");
  K.put(arms, FX + 16, ay - 4 - up, "T");
  // The base: a wide ball, flat where it sits, two coal buttons toward our right.
  const base = K.cv();
  K.oval(base, FX, FY - 8, 9.6, 8.2, (u, v) => (v > 0.82 ? "S" : snow(u, v)));
  K.box(base, FX + 2, FY - 11 + bob, FX + 3, FY - 10 + bob, "c");
  K.box(base, FX + 2, FY - 6, FX + 3, FY - 5, "c");
  // His head: a rounder ball over it.
  const head = K.cv();
  const hx = FX + 1;
  const hy = FY - 21 + bob;
  K.oval(head, hx, hy, 7.8, 7.2, snow);
  const ex = hx + 1;
  for (const x of [ex - 3, ex + 3]) {
    if (p.blink) K.box(head, x, hy - 1, x + 1, hy - 1, "c");
    else {
      K.box(head, x, hy - 3, x + 1, hy - 1, "c");
      K.put(head, x, hy - 3, "x");
    }
  }
  if (p.mouth === "o") K.box(head, ex, hy + 4, ex + 1, hy + 5, "c");
  else for (const [dx, dy] of [[-3, 3], [-1, 4], [1, 4], [3, 3]] as const) K.put(head, ex + dx, hy + dy, "c");
  // The scarf: round his neck, its end hanging at his front, striped.
  const scarf = K.cv();
  const sy = hy + 7;
  for (let x = -7; x <= 7; x++) {
    const y = sy + (Math.abs(x) > 5 ? -1 : 0);
    K.put(scarf, hx + x, y, x < -3 ? "R" : x > 4 ? "d" : "r");
    K.put(scarf, hx + x, y + 1, x > 3 ? "d" : "r");
  }
  const sw = p.swing ?? 0;
  for (let y = 2; y <= 8; y++) {
    const x = hx - 5 + Math.round((sw * y) / 8);
    K.box(scarf, x, sy + y, x + 2, sy + y, y === 6 ? "i" : y === 8 ? "d" : "r");
    if (y !== 6) K.put(scarf, x, sy + y, "R");
  }
  // The carrot, over the scarf's line: it points to our right.
  const nose = K.cv();
  K.box(nose, hx + 2, hy + 1, hx + 4, hy + 2, "o");
  K.box(nose, hx + 5, hy + 1, hx + 8, hy + 1, "o");
  K.box(nose, hx + 5, hy + 2, hx + 6, hy + 2, "O");
  K.put(nose, hx + 2, hy + 2, "O");
  // The top hat: a brim, a crown, a red band.
  const hat = K.cv();
  const ty = hy - 7 - (p.hat ?? 0);
  K.box(hat, hx - 7, ty, hx + 6, ty + 1, "h");
  K.box(hat, hx - 4, ty - 7, hx + 4, ty - 1, "h");
  K.box(hat, hx - 4, ty - 2, hx + 4, ty - 1, "r");
  K.put(hat, hx - 4, ty - 2, "R");
  K.box(hat, hx - 3, ty - 6, hx - 3, ty - 3, "H");
  K.box(hat, hx - 6, ty, hx - 2, ty, "H");
  return [arms, base, head, scarf, nose, hat];
}

const f = (p: Pose, ms: number) => K.frame(draw(p), ms);

const idle: Anim = lazyAnim(() => ({
  loop: true,
  frames: [
    f({}, 460),
    f({ bob: 1, hat: 1, swing: 1 }, 380),
    f({ bob: 1, swing: 1 }, 300),
    f({ blink: true }, 140),
    f({}, 460),
    f({ bob: 1, hat: 1, swing: -1 }, 380),
  ],
}));
const spot: Anim = lazyAnim(() => ({
  loop: false,
  frames: [f({ arms: 2, mouth: "o" }, 90), f({ arms: 5, hat: 3, mouth: "o" }, 160), f({ arms: 5, hat: 1, mouth: "o" }, 110), f({ arms: 4, mouth: "o" }, 400)],
}));

export const minionLittleSnowman: Character = {
  id: "minion-little-snowman",
  name: "The little snowman",
  w: W,
  h: H,
  foot: [FX, FY],
  palette: PALETTE,
  halo: "#2a2030",
  parts: K.parts,
  anims: { idle, spot },
};
