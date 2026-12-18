/**
 * Sawyer's challenge intro's art (Dec 17, intros/sawyer.ts), at the room's 37 px a square:
 * 1. INTRO_SAWYER_TAPE: his tape measure on the floor, its red case by his foot, the yellow tape run east to your mark. `pull` (out,
 *    cue "tape", held on its last frame), `snap` (back into the case, cue "tape"). Foot: his foot (its left end).
 * 2. INTRO_SAWYER_FRONT: the wipe's leading edge, a column of his big blades spinning ahead of Timber's sawdust (INTRO_TIMBER_STORM,
 *    the tile behind it, whose pixels its left side carries on). 6 frames, as the tile's.
 */
import type { Character, Frame, Part } from "../../characters/sprite.ts";
import { CHALLENGE_FEEL } from "./challenge.ts";
import { bladeAt } from "./sawyer-art.ts";
import { INTRO_TIMBER_STORM } from "./timber-intro-art.ts";

const T = 37;
const STEEL = { s: "#e2e7ec", S: "#9aa4af", T: "#5c6570", R: "#e1262c", r: "#9c141a", v: "#ffffff" };
const one = (name: string, grid: string[], ms: number, cue?: string): { part: [string, Part]; frame: Frame } => ({
  part: [name, { grid, outline: false }],
  frame: { ms, layers: [{ part: name, x: 0, y: 0 }], ...(cue ? { cue } : {}) },
});

// ==== The tape measure.

/** From his foot to yours (the marks, CHALLENGE_FEEL.standOff.across either side of the table's middle). */
const LEN = Math.round(2 * CHALLENGE_FEEL.standOff.across * T);
const TW = LEN + 6;
const TH = 14;
const TF = TH - 2;
const CASE = [6, 18] as const; // the case's west and east edges
/** The picture with the tape run out to `x` (its hook's column). */
function tapeGrid(x: number): string[] {
  const g = Array.from({ length: TH }, () => Array<string>(TW).fill("."));
  const put = (i: number, j: number, k: string) => i >= 0 && i < TW && j >= 0 && j < TH && (g[j]![i] = k);
  // The tape: a yellow strip on the floor, lit along its top, a tick every 4 px, a longer one every 12.
  for (let i = CASE[1]; i <= x; i++) {
    put(i, TF - 2, "Z");
    put(i, TF - 1, (i - CASE[1]) % 4 === 0 ? "k" : "Y");
    put(i, TF, (i - CASE[1]) % 12 === 0 ? "k" : "y");
  }
  // Its hook, standing up at the end.
  if (x > CASE[1]) for (let j = TF - 4; j <= TF; j++) put(x + 1, j, j === TF - 4 ? "S" : "T");
  // The case: a red box lit on its top left, its steel clip, the slot the tape runs out of.
  for (let j = TF - 9; j <= TF; j++)
    for (let i = CASE[0]; i < CASE[1]; i++) {
      const edge = i === CASE[0] || i === CASE[1] - 1 || j === TF - 9 || j === TF;
      const corner = (i === CASE[0] || i === CASE[1] - 1) && (j === TF - 9 || j === TF);
      if (corner) continue;
      put(i, j, edge ? "k" : j < TF - 6 || i < CASE[0] + 3 ? "R" : "r");
    }
  for (let j = TF - 7; j <= TF - 3; j++) put(CASE[0] + 6, j, "S");
  put(CASE[1] - 1, TF - 2, "Y");
  return g.map((r) => r.join(""));
}
const ease = (u: number) => 1 - (1 - u) ** 3;
const PULL = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => CASE[1] + Math.round(ease((i + 1) / 8) * (LEN - CASE[1])));
const SNAP = [0.55, 0.2, 0.04, 0].map((u) => CASE[1] + Math.round(u * (LEN - CASE[1])));
const tapeParts: Record<string, Part> = {};
const tapeFrames = (name: string, xs: readonly number[], ms: number) =>
  xs.map((x, i) => {
    const f = one(`${name}${i}`, tapeGrid(x), ms, i === 0 ? "tape" : undefined);
    tapeParts[f.part[0]] = f.part[1];
    return f.frame;
  });
export const INTRO_SAWYER_TAPE: Character = {
  id: "intro-sawyer-tape",
  name: "Sawyer's tape measure",
  w: TW,
  h: TH,
  foot: [0, TF],
  palette: { k: "#1c1413", Y: "#f6c21c", y: "#d39a0b", Z: "#fff3ad", ...STEEL },
  parts: tapeParts,
  anims: {
    pull: { loop: false, frames: tapeFrames("pull", PULL, 45) },
    snap: { loop: false, frames: tapeFrames("snap", SNAP, 35) },
  },
};

// ==== The wipe's front: his blades spinning down the sawdust's edge.

const ST = INTRO_TIMBER_STORM.w; // the tile's size (128)
const RB = 40; // a blade's radius
const BODY = 14; // the sawdust's edge
const FW = BODY + 2 * RB + 4;
const BY = ST / 2;
const BX = BODY + RB - 6;
/** The tile's own frame `f` at (x, y), so the front's left side carries it on with no seam. */
const tileKey = (f: number, x: number, y: number) => INTRO_TIMBER_STORM.parts[`s${f}`]!.grid[y % ST]![x % ST]!;
const frontParts: Record<string, Part> = {};
const frontFrames: Frame[] = [0, 1, 2, 3, 4, 5].map((f) => {
  // (A turn of 15° a frame: the slots' quarter in 6 frames, so it loops; clockwise, rolling the way it sweeps.)
  const turn = (f * Math.PI) / 12;
  const grid = Array.from({ length: ST }, (_, y) => {
    let row = "";
    for (let x = 0; x < FW; x++) {
      const b = bladeAt(x + 0.5 - BX, y + 0.5 - BY, RB, turn);
      const edge = BODY + 3 * Math.sin((y + f * 5) * 0.21) + 2 * Math.sin(y * 0.53);
      row += b ?? (x < edge ? tileKey(f, x, y) : x < edge + 1 ? "G" : ".");
    }
    return row;
  });
  frontParts[`e${f}`] = { grid, outline: false };
  return { ms: INTRO_TIMBER_STORM.anims.idle!.frames[f]!.ms, layers: [{ part: `e${f}`, x: 0, y: 0 }] };
});
export const INTRO_SAWYER_FRONT: Character = {
  id: "intro-sawyer-front",
  name: "Sawyer's spinning blades (the wipe's leading edge)",
  w: FW,
  h: ST,
  foot: [0, ST - 1],
  palette: { ...INTRO_TIMBER_STORM.palette, ...STEEL },
  parts: frontParts,
  anims: { idle: { loop: true, frames: frontFrames } },
};
export { INTRO_TIMBER_STORM as INTRO_SAWYER_STORM };
