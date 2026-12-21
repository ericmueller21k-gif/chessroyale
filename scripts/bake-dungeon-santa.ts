/**
 * Bakes Santa for the token maze (packages/app/src/dungeon-tokens/: he stands at the end of the last stretch, in front of his
 * workshop) into two pictures beside his kit, with their numbers in `santa-maze-sheet.ts` (all generated; don't edit them by hand):
 * - `santa-maze.png`: his figure (characters/santa.ts `SANTA_MAZE`), rows idle, draw and speak, a frame a column.
 * - `santa-swirl.png`: the snow drawn into one of his hands (Eric, Dec 19: "two different kind of streams of snow getting sucked in
 *   ... into both ... of his hands"), `SWIRL.frames` frames of one stream winding into the frame's middle. The maze draws it twice,
 *   once a hand, the second mirrored.
 *
 * Why (Eric, Dec 18: nothing in the dungeon may slow the frame rate, "loading it once when you enter the dungeon"; docs/rules/eric.md,
 * "Keep the frame rate"): baked, the maze loads two small pictures as its last stretch opens and only picks frames from them.
 * `packages/app/test/dungeon-santa-arrival.test.ts` checks both hashes, so neither picture can go stale.
 *
 * Run after changing him: `npx tsx scripts/bake-dungeon-santa.ts` (tsx, not plain node: the sprite reads the chess package).
 */
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { renderFrame, type Character } from "../packages/app/src/characters/sprite.ts";
import { png } from "./png.ts";

const DIR = "packages/app/src/dungeon/holiday";
export const SANTA_SHEET_ANIMS = ["idle", "draw", "speak"] as const;

/** A hash of his frames' pixels, in the sheet's order (the test recomputes it from the sprite). */
export function santaSheetHash(ch: Character): string {
  const h = createHash("sha256");
  for (const a of SANTA_SHEET_ANIMS) for (const f of ch.anims[a]!.frames) h.update(renderFrame(ch, f).data);
  return h.digest("hex").slice(0, 16);
}

/** His sheet: its pixels (a row an animation, a column a frame of the longest row) and idle's first drawn row. */
export function santaSheet(ch: Character): { w: number; h: number; data: Uint8Array; top: number } {
  const cols = Math.max(...SANTA_SHEET_ANIMS.map((a) => ch.anims[a]!.frames.length));
  const W = cols * ch.w;
  const H = SANTA_SHEET_ANIMS.length * ch.h;
  const data = new Uint8Array(W * H * 4);
  let top = 0;
  SANTA_SHEET_ANIMS.forEach((a, row) =>
    ch.anims[a]!.frames.forEach((f, col) => {
      const px = renderFrame(ch, f).data;
      if (row === 0 && col === 0) for (let i = 3; i < px.length; i += 4) if (px[i]! > 0) { top = Math.floor((i - 3) / 4 / ch.w); break; }
      for (let y = 0; y < ch.h; y++) data.set(px.subarray(y * ch.w * 4, (y + 1) * ch.w * 4), ((row * ch.h + y) * W + col * ch.w) * 4);
    }),
  );
  return { w: W, h: H, data, top };
}

/**
 * The stream of snow: `frames` frames of `px` by `px`, `cols` across the picture. One spiral arm of flakes winding in from the frame's
 * top right to its middle (a hand), each flake a little further along it every frame, so the frames loop. A flake is drawn larger and
 * fainter far out, small and bright near the hand, and nothing is drawn within `EDGE` pixels of a frame's sides (the frame beside it).
 */
export const SWIRL = { px: 128, frames: 8, cols: 4, flakes: 230, turns: 1.2, ms: 70 } as const;
const EDGE = 3;
/** (A small seeded generator, the same numbers every bake.) */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function swirlPixels(): { w: number; h: number; data: Uint8Array } {
  const { px, frames, cols, flakes, turns } = SWIRL;
  const rows = Math.ceil(frames / cols);
  const W = cols * px;
  const H = rows * px;
  const data = new Uint8Array(W * H * 4);
  const next = rng(1219);
  const half = px / 2;
  const reach = half - EDGE - 2;
  // (Each flake: where along the arm it is in frame 0, how far off the arm's middle it sits, its size and its color.)
  const all = Array.from({ length: flakes }, () => ({ at: next(), off: (next() - 0.5) * 2, big: next() < 0.35, blue: next() < 0.3 }));
  const dot = (f: number, x: number, y: number, a: number, blue: boolean) => {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < EDGE || iy < EDGE || ix >= px - EDGE || iy >= px - EDGE) return;
    const i = ((Math.floor(f / cols) * px + iy) * W + (f % cols) * px + ix) * 4;
    if (a * 255 <= data[i + 3]!) return;
    data[i] = blue ? 214 : 255;
    data[i + 1] = blue ? 230 : 255;
    data[i + 2] = 255;
    data[i + 3] = Math.round(a * 255);
  };
  for (let f = 0; f < frames; f++)
    for (const k of all) {
      // (s: 0 far out, 1 at the hand. The arm starts up and to the right and winds in clockwise.)
      const s = (k.at + f / frames) % 1;
      const r = reach * (1 - s) + 1;
      const th = -Math.PI / 4 + turns * 2 * Math.PI * s;
      // (The arm is wide far out and a thread at the hand.)
      const wide = 0.8 + 10 * (1 - s) * (1 - s);
      const x = half + Math.cos(th) * (r + k.off * wide);
      const y = half + Math.sin(th) * (r + k.off * wide);
      // (Fading in far out, so no flake pops in at the frame's edge; bright the rest of the way in.)
      const a = Math.min(1, s * 6) * (0.55 + 0.45 * s);
      dot(f, x, y, a, k.blue);
      if (k.big && s < 0.75) {
        dot(f, x + 1, y, a * 0.8, k.blue);
        dot(f, x, y + 1, a * 0.8, k.blue);
        dot(f, x + 1, y + 1, a * 0.6, k.blue);
      }
    }
  return { w: W, h: H, data };
}
export const swirlHash = (): string => createHash("sha256").update(swirlPixels().data).digest("hex").slice(0, 16);

async function main() {
  const { SANTA_MAZE: ch, SANTA_MAZE_HANDS: hands } = await import("../packages/app/src/characters/santa.ts");
  const s = santaSheet(ch);
  const pic = png(s.w, s.h, s.data);
  writeFileSync(`${DIR}/santa-maze.png`, pic);
  const sw = swirlPixels();
  const swirl = png(sw.w, sw.h, sw.data);
  writeFileSync(`${DIR}/santa-swirl.png`, swirl);
  const ms = SANTA_SHEET_ANIMS.map((a) => `${a}: [${ch.anims[a]!.frames.map((f) => f.ms).join(", ")}]`).join(", ");
  writeFileSync(
    `${DIR}/santa-maze-sheet.ts`,
    `// Generated by scripts/bake-dungeon-santa.ts from characters/santa.ts \`SANTA_MAZE\`: don't edit by hand (npx tsx scripts/bake-dungeon-santa.ts).
// Santa in the token maze is ./santa-maze.png: rows idle, draw (his arms out, the snow drawn into his hands) and speak; a frame a
// column, \`w\` x \`h\` pixels each. The snow drawn into a hand is ./santa-swirl.png: \`frames\` frames of \`px\` x \`px\`, \`cols\` across,
// the hand at each frame's middle. The maze loads both once, as its last stretch opens, and only picks frames from them.
//
// \`foot\` is where the ground under him is in a frame; \`top\` is the first drawn row of idle's first frame; \`ms\` is each frame's time
// by animation (all three loop); \`hands\` is where his two mittens are in \`draw\` (his near hand, to our right, then his far hand);
// each \`hash\` is a hash of its picture's pixels (the test checks them against the sprite and the bake).

/** ${ch.name}: ./santa-maze.png. */
export const SANTA_MAZE_SHEET = {
  id: ${JSON.stringify(ch.id)},
  w: ${ch.w},
  h: ${ch.h},
  foot: [${ch.foot[0]}, ${ch.foot[1]}],
  top: ${s.top},
  rows: ${JSON.stringify(SANTA_SHEET_ANIMS).replace(/,/g, ", ")},
  ms: { ${ms} },
  hands: [[${hands[0]![0]}, ${hands[0]![1]}], [${hands[1]![0]}, ${hands[1]![1]}]],
  hash: "${santaSheetHash(ch)}",
} as const;

/** The snow drawn into a hand: ./santa-swirl.png. */
export const SANTA_SWIRL_SHEET = {
  px: ${SWIRL.px},
  frames: ${SWIRL.frames},
  cols: ${SWIRL.cols},
  ms: ${SWIRL.ms},
  hash: "${swirlHash()}",
} as const;
`,
  );
  console.log(`${ch.id}: ${s.w} x ${s.h}, ${(pic.length / 1024).toFixed(1)} KB; the swirl: ${sw.w} x ${sw.h}, ${(swirl.length / 1024).toFixed(1)} KB`);
}

if (process.argv[1]?.endsWith("bake-dungeon-santa.ts")) await main();
