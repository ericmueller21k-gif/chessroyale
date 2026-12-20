/**
 * The candy-cane trail to the west gate while the Holiday Dungeon is open (Eric, Dec 20: "a little festival trail ... 10-15 squares
 * that has like little Christmas candy canes, and then like lights that ... dangle between the poles ... start there, move to the left,
 * and then go straight up ... like an entrance you'd see at like a amusement park"; docs/decisions/2026-12-20-candy-trail.md).
 *
 * An L of 15 squares from where Eric stood on Colosseum Row (22, 36): west along the row to the gate's column, then north up the plaza
 * to the square before the gate's arch (DUNGEON_PLACE.door). Small candy-cane poles stand on both edges of the trail, on the lines
 * between squares (never on a square anyone stands on, and never solid: the trail is walked like the rest of the street), with a string
 * of lights hanging in a gentle dip from pole to pole. The bulbs blink in two turns, as the gate's own string does (wall.ts `dress`).
 *
 * Cheap: two pictures (the pole, and the string's two frames), baked with the gate's dress (bake.ts), so nothing is painted on the device.
 * The poles are sprites and each string a picture standing between its two poles (world-town.ts `trailWorld`), all static geometry the
 * engine merges once; the blink is the engine's idle animation (a UV swap when the frame turns), as a lit window's.
 */
import type { Character } from "../characters/sprite.ts";
import { DUNGEON_PLACE, type Sq } from "./world.ts";
import { box, character, type Piece } from "./town-kit.ts";

/** Where the trail starts: where Eric stood in his screenshot, on Colosseum Row in front of the Colosseum. */
export const TRAIL_START: Sq = { c: 22, r: 36 };
/** Its end: the square before the gate's arch (where a tap on the gate brings you), or, with no gate, where it turns. */
const END: Sq = DUNGEON_PLACE?.door ?? { c: 15, r: 43 };

/** The trail's squares, in order: west along the start's row to the gate's column, then north to the gate. */
export const TRAIL: readonly Sq[] = [
  ...Array.from({ length: TRAIL_START.c - END.c + 1 }, (_, i) => ({ c: TRAIL_START.c - i, r: TRAIL_START.r })),
  ...Array.from({ length: END.r - TRAIL_START.r }, (_, i) => ({ c: END.c, r: TRAIL_START.r + 1 + i })),
];

/** A run of poles along one edge of the trail: its points (the lines between squares), a pole at each and a string between each two. */
export type TrailLine = readonly (readonly [number, number])[];

/**
 * The poles along a straight run from `a` to `b`, about `TRAIL_SPAN` apart and evenly spaced (a run's own length decides: 1.75 to 2
 * squares here), `a` itself left out unless `first`.
 */
function along(a: readonly [number, number], b: readonly [number, number], first: boolean): [number, number][] {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const n = Math.max(1, Math.round(len / TRAIL_SPAN));
  const out: [number, number][] = [];
  for (let k = first ? 0 : 1; k <= n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  return out;
}
/** About how far apart the poles stand (squares). */
export const TRAIL_SPAN = 2;

/**
 * The trail's two edges, each a line of poles: the outer one (south of the row, then west of the column) and the inner one (north of the
 * row, then east of the column). Each runs from the trail's start to the edge of the square before the gate.
 */
export const TRAIL_LINES: readonly TrailLine[] = [-0.5, 0.5].map((d) => {
  const start: [number, number] = [TRAIL_START.c + 0.5, TRAIL_START.r + d];
  const turn: [number, number] = [END.c + d, TRAIL_START.r + d];
  const end: [number, number] = [END.c + d, END.r - 0.5];
  return [...along(start, turn, true), ...along(turn, end, false)];
});

// ---- The art (37 px a square, as the town's: TOWN_FEEL.housePxPerSquare).

/** The bulbs lit (red, green, blue, gold: the gate's own) and unlit; keys 1 to 4 are the first turn's bulbs, 5 to 8 the second's. */
const LIT = ["#ff6a5c", "#6be585", "#66b2ff", "#ffd966"] as const;
const DIM = ["#7a2a25", "#235f33", "#27477a", "#84681f"] as const;
const PAL: Record<string, string> = {
  k: "#3a1616",
  R: "#d8453a",
  D: "#a52d27",
  W: "#fbf6ec",
  H: "#d9cfc0",
  Z: "#2b3a2b",
  c: "#4a3f36",
  1: DIM[0], 2: DIM[1], 3: DIM[2], 4: DIM[3], 5: DIM[0], 6: DIM[1], 7: DIM[2], 8: DIM[3],
};
/** The two turns: the first's bulbs lit, then the second's; how long each holds (ms: slower than the gate's 640, a gentle twinkle). */
const BLINK: readonly Record<string, string>[] = [
  { 1: LIT[0], 2: LIT[1], 3: LIT[2], 4: LIT[3] },
  { 5: LIT[0], 6: LIT[1], 7: LIT[2], 8: LIT[3] },
];
export const TRAIL_BLINK_MS = 900;

/** The pole's picture: its size (px), and how high its string hangs from (px up from the ground: the top of its shaft, under the crook). */
const POLE_W = 11;
const POLE_H = 25;
export const TRAIL_TIE = 16;

/** A candy cane standing on a little iron foot: its shaft striped red and white, its crook curling over to the left. */
export const TRAIL_POLE: Character = (() => {
  // (Stripes climbing to the right; its right edge in shade, as the gate's pilasters.)
  const stripe = (x: number, y: number, shade: boolean) => (Math.floor((x + y) / 3) % 2 ? (shade ? "D" : "R") : shade ? "H" : "W");
  const P: Piece[] = [
    // The shaft, 3 px wide, from the foot up to the crook.
    box(6, 7, 3, POLE_H - 9, (i, _j, x, y) => stripe(x, y, i === 2)),
    // The crook: a half ring over to the left, and its tip hanging down.
    box(1, 2, 8, 7, (_i, _j, x, y) => {
      const dx = x + 0.5 - 5;
      const dy = y + 0.5 - 6;
      const d = Math.hypot(dx, dy);
      if (dy > 0.5 && x >= 6) return null;
      if (dy > 0.5) return x <= 3 && d >= 2 && d <= 4.6 ? stripe(x, y, x === 3) : null;
      return d >= 2 && d <= 4.6 ? stripe(x, y, dx > 2) : null;
    }),
    // Its foot: a little round iron base.
    box(4, POLE_H - 3, 7, 2, (_i, j) => (j === 0 ? "c" : "k")),
  ];
  return character("candy-trail-pole", POLE_W, POLE_H, PAL, P, [7, POLE_H - 1]);
})();

/** The string's picture: a span of `TRAIL_SPAN` squares across, and as tall as its tie (it stands from the ground up between two poles). */
const SWAG_W = 37 * TRAIL_SPAN;
const SWAG_H = TRAIL_TIE + 2;
/** How far the string dips in its middle (px). */
const SAG = 6;

/**
 * The string of lights between two poles: its wire in a gentle dip (a catenary's shallow curve) from one tie to the next, a bulb hanging
 * from it every few pixels, the two turns' bulbs by turns; two frames, the bulbs' colors swapped.
 */
export const TRAIL_SWAG: Character = (() => {
  const px = new Map<number, string>();
  /** The wire's height (px up from the ground) at `x` across. */
  const wire = (x: number) => {
    const t = (2 * (x + 0.5)) / SWAG_W - 1;
    return TRAIL_TIE - SAG * (Math.cosh(1.3) - Math.cosh(1.3 * t)) / (Math.cosh(1.3) - 1);
  };
  const put = (x: number, h: number, k: string) => px.set(Math.round(SWAG_H - 1 - h) * SWAG_W + x, k);
  for (let x = 0; x < SWAG_W; x++) put(x, wire(x), "Z");
  const n = 8;
  for (let k = 0; k < n; k++) {
    const x = Math.round(((k + 0.5) * SWAG_W) / n);
    const h = Math.round(wire(x));
    const key = String((k % 2) * 4 + (Math.floor(k / 2) % 4) + 1);
    put(x, h - 1, "Z");
    for (const [ox, oy] of [[0, 2], [1, 2], [0, 3], [1, 3], [0, 4], [1, 4]] as const) put(x + ox - 0, h - oy, key);
  }
  const P: Piece[] = [box(0, 0, SWAG_W, SWAG_H, (_i, _j, x, y) => px.get(y * SWAG_W + x) ?? null, false)];
  const ch = character("candy-trail-lights", SWAG_W, SWAG_H, PAL, P, [0, SWAG_H]);
  const layers = ch.anims.idle!.frames[0]!.layers;
  return { ...ch, anims: { ...ch.anims, idle: { loop: true, frames: BLINK.map((pal) => ({ ms: TRAIL_BLINK_MS, layers, pal })) } } };
})();

/** The trail's two pictures, for the bake and the world (pictures.ts `townWants`, world-town.ts `trailWorld`). */
export const TRAIL_ART: readonly Character[] = [TRAIL_POLE, TRAIL_SWAG];
