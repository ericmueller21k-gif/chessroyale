/**
 * The little reindeer (id "minion-little-reindeer"), a holiday dungeon minion: a fawn with a big head, a round red nose, small
 * antlers, a cream muzzle and belly, pale spots on his back, a red collar with a gold bell and a stub of a tail. Three-quarters,
 * facing our right. Light and round, so he never reads as Hollow's antlered dog. A design draft for Eric's stills (Dec 17).
 *
 * Frame 44 x 44, his feet at [20, 41], about 31 px to the tips of his antlers.
 * - `idle` (loops): a breath, a blink, an ear's flick, his tail's wag.
 * - `spot` (once): he sees you: his head and ears go up and he gives a little hop.
 */
import type { Anim, Character } from "../../../packages/app/src/characters/sprite.ts";
import { lazyAnim } from "../../../packages/app/src/characters/sprite.ts";
import { kit, lit, type Cv } from "./kit.ts";

const W = 44;
const H = 44;
const FX = 20;
const FY = 41;
const K = kit(W, H);

const PALETTE: Record<string, string> = {
  k: "#3a2616", // outline: a dark fawn brown
  // His coat: lit, fawn, its shade, the deep shade; cream for his muzzle, belly, spots and tail.
  F: "#e0b07a",
  f: "#c8935a",
  d: "#a87644",
  D: "#8a5d34",
  c: "#fff0d8",
  C: "#ecd3ae",
  // Hooves and antlers; his eyes and their glint; the insides of his ears and his cheek.
  h: "#4a3020",
  a: "#8a6238",
  A: "#b08a56",
  e: "#22140c",
  x: "#ffffff",
  p: "#eaa08a",
  // His nose: red, its light. The collar shares the reds; its bell is gold.
  r: "#e0303a",
  R: "#ff8a8a",
  g: "#f2c75a",
  G: "#b98a2e",
};

interface Pose {
  bob?: number;
  blink?: boolean;
  /** His head's lift (px up). */
  lift?: number;
  /** His near ear flicked back. */
  flick?: boolean;
  /** His tail up (a wag). */
  wag?: boolean;
  /** His feet off the ground (px): a hop. */
  hop?: number;
  mouth?: "smile" | "o";
}

const coat = lit("F", "f", "d");

function draw(p: Pose): Cv[] {
  const hop = p.hop ?? 0;
  const bob = p.bob ?? 0;
  const fy = FY - hop;
  const by = fy - 11 + bob;
  // The far legs, behind the body, a shade darker.
  const far = K.cv();
  for (const x of [FX - 5, FX + 5]) {
    K.box(far, x, by + 3, x + 2, fy - 2, "d");
    K.box(far, x, fy - 1, x + 2, fy, "h");
  }
  // His tail: a cream stub at his back, up on a wag.
  const tail = K.cv();
  K.oval(tail, FX - 10, by - 3 - (p.wag ? 2 : 0), 2.4, 2.4, (u, v) => (u + v > 0.3 ? "C" : "c"));
  // His body: a round barrel, a cream belly, pale spots on his back, the near legs under it.
  const body = K.cv();
  for (const x of [FX - 8, FX + 2]) {
    K.box(body, x, by + 3, x + 2, fy - 2, "f");
    K.box(body, x + 2, by + 3, x + 2, fy - 2, "d");
    K.box(body, x, fy - 1, x + 2, fy, "h");
  }
  K.oval(body, FX - 1, by, 9.4, 6.4, (u, v) => (v > 0.45 && u > -0.6 ? (v > 0.8 ? "C" : "c") : coat(u, v)));
  for (const [dx, dy] of [[-6, -3], [-3, -4], [-1, -2], [-5, -1]] as const) K.put(body, FX + dx, by + dy, "c");
  // The collar, at the base of his neck, and its bell.
  const lift = p.lift ?? 0;
  const hx = FX + 8;
  const hy = by - 11 - lift;
  // His antlers, behind his head: two small forks.
  const antlers = K.cv();
  for (const [ax, lean] of [[hx - 4, -1], [hx + 3, 1]] as const) {
    K.line(antlers, ax, hy - 6, ax + lean, hy - 12, "a");
    K.line(antlers, ax + lean, hy - 9, ax + lean * 3, hy - 11, "a");
    K.put(antlers, ax + lean, hy - 12, "A");
    K.put(antlers, ax + lean * 3, hy - 11, "A");
  }
  // His ears: leaves out to the sides, pink inside; the near one back on a flick.
  const ears = K.cv();
  K.oval(ears, hx - 8, hy - 4, 3.2, 2.2, (u) => (u > 0 ? "p" : "f"));
  if (p.flick) K.oval(ears, hx + 7, hy - 6, 2.2, 3.2, (u, v) => (v > 0 ? "p" : "f"));
  else K.oval(ears, hx + 8, hy - 4, 3.2, 2.2, (u) => (u < 0 ? "p" : "f"));
  // His head: big and round; a cream muzzle to our right with the red nose on its end.
  const head = K.cv();
  K.oval(head, hx, hy, 7.6, 7, coat);
  K.oval(head, hx + 4, hy + 3, 5, 3.6, (u, v) => (u + v > 0.9 ? "C" : "c"));
  K.box(head, hx + 7, hy + 1, hx + 9, hy + 3, "r");
  K.put(head, hx + 7, hy + 1, "R");
  for (const x of [hx - 2, hx + 4]) {
    if (p.blink) K.box(head, x, hy - 1, x + 1, hy - 1, "e");
    else {
      K.box(head, x, hy - 3, x + 1, hy - 1, "e");
      K.put(head, x, hy - 3, "x");
    }
  }
  K.box(head, hx - 5, hy + 1, hx - 4, hy + 2, "p");
  if (p.mouth === "o") K.box(head, hx + 4, hy + 5, hx + 5, hy + 5, "e");
  else K.box(head, hx + 3, hy + 5, hx + 5, hy + 5, "D");
  const collar = K.cv();
  for (let x = -5; x <= 3; x++) K.box(collar, hx + x - 2, hy + 8 + (x < -3 ? -1 : 0), hx + x - 2, hy + 9 + (x < -3 ? -1 : 0), x > 1 ? "d" : "r");
  K.box(collar, hx - 2, hy + 10, hx - 1, hy + 11, "g");
  K.put(collar, hx - 1, hy + 11, "G");
  return [far, tail, body, antlers, ears, collar, head];
}

const f = (p: Pose, ms: number) => K.frame(draw(p), ms);

const idle: Anim = lazyAnim(() => ({
  loop: true,
  frames: [f({}, 440), f({ bob: 1 }, 380), f({ wag: true }, 200), f({ blink: true }, 140), f({ flick: true, wag: true }, 200), f({ bob: 1 }, 380)],
}));
const spot: Anim = lazyAnim(() => ({
  loop: false,
  frames: [f({ lift: 1, mouth: "o" }, 90), f({ lift: 2, hop: 3, mouth: "o", wag: true }, 160), f({ lift: 2, hop: 1, mouth: "o" }, 110), f({ lift: 2, mouth: "o", wag: true }, 400)],
}));

export const minionLittleReindeer: Character = {
  id: "minion-little-reindeer",
  name: "The little reindeer",
  w: W,
  h: H,
  foot: [FX, FY],
  palette: PALETTE,
  halo: "#2a2030",
  parts: K.parts,
  anims: { idle, spot },
};
