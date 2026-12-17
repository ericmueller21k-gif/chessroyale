/**
 * The gingerbread man (id "minion-gingerbread-man"), a holiday dungeon minion: a small flat cookie of a fellow, round head, stubby
 * arms held out, white icing at his wrists and ankles, two gumdrop buttons, a green bow tie and a sprig of holly on his head. Drawn
 * to stand apart from Ginger's own gingerbread sidekick (who wears a scarf and carries a candy cane): darker bake, plainer face,
 * nothing in his hands. Front on, his eyes a little to our right. A design draft for Eric's stills (Dec 17).
 *
 * Frame 40 x 44, his feet at [20, 41], about 29 px tall.
 * - `idle` (loops): a breath, a blink, a little rock from foot to foot.
 * - `spot` (once): he sees you, a hop with his arms up (the "!" is the dungeon's, not his).
 */
import type { Anim, Character } from "../../../packages/app/src/characters/sprite.ts";
import { lazyAnim } from "../../../packages/app/src/characters/sprite.ts";
import { kit, lit, type Cv } from "./kit.ts";

const W = 40;
const H = 44;
const FX = 20;
const FY = 41;
const K = kit(W, H);

const PALETTE: Record<string, string> = {
  k: "#3a1d10", // outline: a dark bake
  // The cookie: lit, baked, its shade, the deep shade under his chin and arms.
  G: "#d08a4a",
  g: "#b5702f",
  d: "#955522",
  D: "#7a4219",
  // Icing, and its shade; his eyes and their glint; his cheeks.
  i: "#fff6e6",
  I: "#e6d2b8",
  e: "#2a140b",
  x: "#ffffff",
  p: "#e58a6a",
  // Gumdrops: red, its light; green, its light. The bow tie and holly share the greens, the berry the reds.
  r: "#d6323c",
  R: "#ff7a7a",
  n: "#2f8f4e",
  N: "#6fd08a",
};

interface Pose {
  bob?: number;
  blink?: boolean;
  /** A lean to one side (px): he rocks from foot to foot. */
  lean?: number;
  /** His arms' lift (px up): 0 held out, 4 up in surprise. */
  arms?: number;
  /** His feet off the ground (px): a hop. */
  hop?: number;
  mouth?: "smile" | "o";
}

const dough = lit("G", "g", "d");

function draw(p: Pose): Cv[] {
  const hop = p.hop ?? 0;
  const bob = p.bob ?? 0;
  const lean = p.lean ?? 0;
  const up = p.arms ?? 0;
  const fy = FY - hop;
  // His legs and arms: one canvas behind the body, so the body's outline cuts them out.
  const limbs = K.cv();
  for (const s of [-1, 1]) {
    K.oval(limbs, FX + s * 4.5, fy - 4, 3.6, 4.6, dough);
    // Icing at the ankle: a wavy line.
    for (let x = -2; x <= 2; x++) K.put(limbs, FX + s * 4.5 + x - 0.5, fy - 3 + (Math.abs(x) % 2), "i");
    const ax = FX + s * 10 + lean;
    const ay = fy - 15 + bob - up;
    K.oval(limbs, ax, ay, 4.4, 3.2, dough);
    for (let y = -2; y <= 1; y++) K.put(limbs, ax + s * 1.5 - 0.5 + (Math.abs(y) % 2) * s, ay + y, "i");
  }
  // His body: a round, his buttons and bow tie on it.
  const body = K.cv();
  const by = fy - 12 + bob;
  const bx = FX + lean * 0.5;
  K.oval(body, bx, by, 7.2, 7, dough);
  const drop = (x: number, y: number, a: string, b: string) => {
    K.box(body, x, y, x + 1, y + 1, a);
    K.put(body, x, y, b);
  };
  drop(Math.round(bx) - 1, by - 2, "r", "R");
  drop(Math.round(bx) - 1, by + 2, "n", "N");
  // His head: a big round over the body.
  const head = K.cv();
  const hx = FX + lean;
  const hy = fy - 25 + bob;
  K.oval(head, hx, hy, 8.2, 7.8, dough);
  // The bow tie under his chin.
  const ty = hy + 8;
  K.box(head, hx - 4, ty - 1, hx - 2, ty + 1, "n");
  K.box(head, hx + 1, ty - 1, hx + 3, ty + 1, "n");
  K.put(head, hx - 4, ty - 1, "N");
  K.put(head, hx + 1, ty - 1, "N");
  K.box(head, hx - 1, ty, hx, ty, "N");
  // His face: eyes a little to our right, cheeks, an icing smile.
  const ey = hy - 2;
  for (const ex of [hx - 4, hx + 3]) {
    if (p.blink) K.box(head, ex, ey + 1, ex + 1, ey + 1, "e");
    else {
      K.box(head, ex, ey, ex + 1, ey + 2, "e");
      K.put(head, ex + 1, ey, "x");
    }
  }
  K.box(head, hx - 7, hy + 2, hx - 6, hy + 3, "p");
  K.box(head, hx + 5, hy + 2, hx + 6, hy + 3, "p");
  if (p.mouth === "o") K.box(head, hx - 1, hy + 3, hx, hy + 4, "e");
  else {
    K.put(head, hx - 3, hy + 3, "i");
    K.box(head, hx - 2, hy + 4, hx + 1, hy + 4, "i");
    K.put(head, hx + 2, hy + 3, "i");
  }
  // An icing squiggle over his brow, and the holly: two leaves and a berry on top.
  for (let x = -4; x <= 3; x++) K.put(head, hx + x, hy - 6 + (Math.abs(x) % 2), "i");
  const holly = K.cv();
  K.box(holly, hx - 3, hy - 9, hx - 1, hy - 8, "n");
  K.put(holly, hx - 4, hy - 9, "n");
  K.put(holly, hx - 2, hy - 9, "N");
  K.box(holly, hx + 1, hy - 9, hx + 3, hy - 8, "n");
  K.put(holly, hx + 4, hy - 9, "n");
  K.put(holly, hx + 2, hy - 9, "N");
  K.box(holly, hx - 1, hy - 10, hx, hy - 9, "r");
  K.put(holly, hx - 1, hy - 10, "R");
  return [limbs, body, head, holly];
}

const f = (p: Pose, ms: number) => K.frame(draw(p), ms);

const idle: Anim = lazyAnim(() => ({
  loop: true,
  frames: [
    f({}, 420),
    f({ bob: 1 }, 380),
    f({ lean: 1 }, 420),
    f({ lean: 1, blink: true }, 140),
    f({ bob: 1 }, 380),
    f({ lean: -1 }, 420),
  ],
}));
const spot: Anim = lazyAnim(() => ({
  loop: false,
  frames: [f({ arms: 2, mouth: "o" }, 90), f({ arms: 4, hop: 3, mouth: "o" }, 160), f({ arms: 4, hop: 1, mouth: "o" }, 110), f({ arms: 3, mouth: "o" }, 400)],
}));

export const minionGingerbreadMan: Character = {
  id: "minion-gingerbread-man",
  name: "The gingerbread man",
  w: W,
  h: H,
  foot: [FX, FY],
  palette: PALETTE,
  halo: "#2a2030",
  parts: K.parts,
  anims: { idle, spot },
};
