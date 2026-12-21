/**
 * The "!" floating over the west gate while the Holiday Dungeon is open (Eric, Dec 19: "a big exclamation above this ... a floating,
 * simple up and down ... a little 3D looking ... so people see that it's there"; docs/decisions/2026-12-19-gate-bang.md). A pixel-art
 * "!" in the maze's "!" colors (dungeon-tokens.css `.dt-bang`: gold, a dark brown edge), with a darker side and a light edge on its
 * face so it looks a little solid. Drawn once; a frame only places it (engine3d.ts `gateBang`), bobbing slowly up and down.
 */
import { art2d } from "./paint.ts";
import { upName } from "./frame-report.ts";
import { TOWN_FEEL } from "./feel.ts";

/**
 * The "!"'s face, as seen from the front: its bar narrowing at the foot, a gap, then its dot. (The gap is four rows: its side and the
 * dark edge round the bar and the dot take three, so one row stays clear and the dot reads apart from the bar at any size.)
 */
const FACE = ["oooo", "oooo", "oooo", "oooo", "oooo", "oooo", "oooo", "oooo", ".oo.", ".oo.", "....", "....", "....", "....", "oooo", "oooo", "oooo"];
/** Its side: the face copied behind it at these offsets (right, down), two pixels thick to the right and one below. */
const SIDE_AT: readonly (readonly [number, number])[] = [
  [1, 1],
  [2, 1],
];
const FACE_W = FACE[0]!.length;
/** The picture's pixels across and down: the face, its side and a pixel of edge all round. */
export const BANG_COLS = FACE_W + 2 + 2;
export const BANG_ROWS = FACE.length + 1 + 2;
/** The face's gold, its light edge (top and left), its side's darker gold and the dark edge round it all. */
const FILL = "#ffd84a";
const LIGHT = "#fff4b8";
const SIDE = "#c98a16";
const EDGE = "#3a2a10";

const face = (x: number, y: number): boolean => FACE[y]?.[x] === "o";
const side = (x: number, y: number): boolean => SIDE_AT.some(([dx, dy]) => face(x - dx, y - dy));
/** Pixel (x, y) of the picture: on the face, on its side, on the edge round them, or clear. */
function pixel(x: number, y: number): string | null {
  const fx = x - 1;
  const fy = y - 1;
  if (face(fx, fy)) return face(fx - 1, fy) && face(fx, fy - 1) ? FILL : LIGHT;
  if (side(fx, fy)) return SIDE;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (face(fx + dx, fy + dy) || side(fx + dx, fy + dy)) return EDGE;
  return null;
}

let art: HTMLCanvasElement | null = null;
/** The "!"'s picture, a texel a pixel, made once (the town puts it on the GPU under its loading card: engine3d.ts `warmUp`). */
export function bangGlyph(): HTMLCanvasElement {
  if (art) return art;
  const c = upName(document.createElement("canvas"), "gate-bang");
  c.width = BANG_COLS;
  c.height = BANG_ROWS;
  const g = art2d(c);
  for (let y = 0; y < BANG_ROWS; y++)
    for (let x = 0; x < BANG_COLS; x++) {
      const p = pixel(x, y);
      if (!p) continue;
      g.fillStyle = p;
      g.fillRect(x, y, 1, 1);
    }
  return (art = c);
}

/** (Tests) The picture's rows as letters: "o" the face, "l" its light edge, "s" its side, "e" the dark edge, "." clear. */
export function bangRows(): string[] {
  const letter: Record<string, string> = { [FILL]: "o", [LIGHT]: "l", [SIDE]: "s", [EDGE]: "e" };
  const rows: string[] = [];
  for (let y = 0; y < BANG_ROWS; y++) {
    let r = "";
    for (let x = 0; x < BANG_COLS; x++) {
      const p = pixel(x, y);
      r += p ? letter[p]! : ".";
    }
    rows.push(r);
  }
  return rows;
}

/**
 * How high the "!" is lifted at `now` (ms), 0 to `height` px: an easy rise and fall, once every `TOWN_FEEL.gateBang.bobMs` (slow and
 * gentle, well apart from the maze's quick 0.28 s hop).
 */
export const bangLift = (now: number, height: number, ms = TOWN_FEEL.gateBang.bobMs): number => (height * (1 - Math.cos((2 * Math.PI * now) / ms))) / 2;
