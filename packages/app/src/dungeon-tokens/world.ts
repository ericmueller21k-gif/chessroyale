/**
 * The token dungeon drawn by the town's 3D engine (world/engine.ts; docs/areas/world-engine.md): the map as a world (the path, the goal,
 * the forest's floor and its tall spruces on every woods tile near a path), the town's camera math (town/camera.ts `setView`) with the
 * maze's own numbers (settings `DUNGEON_TOKENS.cam`: low behind your pawn, a phone's and a computer's), a misty sky the forest fades into,
 * and each frame your pawn, the minions, the glowing tiles and the sight lines. Only this file and the engine touch WebGL; the screen
 * (DungeonTokens.tsx) hands it what stands where.
 */
import { DUNGEON_TOKENS } from "@chessroyale/core";
import { newPt, newView, proj, setHeading, setView, type CamPair, type Pt, type View } from "../town/camera.ts";
import { TOWN_FEEL } from "../town/feel.ts";
import { SKY_STOPS } from "../town/sky.ts";
import { setLens, type LensSet } from "../world/lens.ts";
import type { Engine, FigureDraw, LabelDraw } from "../world/engine.ts";
import type { Block, Sprite, WorldData } from "../world/types.ts";
import type { YouFigure } from "../town/you-figure.ts";
import { GINGERBREAD_MAN_SHEET, LITTLE_REINDEER_SHEET, LITTLE_SNOWMAN_SHEET } from "../dungeon/holiday/minions/sheets.ts";
import { ABOMINABLE_SNOWMAN_SHEET } from "../dungeon/holiday/abominable-snowman-sheet.ts";
import { SANTA_MAZE_SHEET, SANTA_SWIRL_SHEET } from "../dungeon/holiday/santa-maze-sheet.ts";
import { ART, ART_H, ART_PX, ART_W, PAWN_FOOT, paintArt, paintBang, paintPawn, piecesOf, type Piece } from "./art.ts";
import { bankAt, woodsAt, fenceAt, iceAt } from "./solids.ts";
import { Kind, bossIn, isGoal, kindAt, walkable, type PickupPiece, type Place, type Tile } from "./rules.ts";
import wn from "../board/pieces/hunchess/wn.svg?url";
import wb from "../board/pieces/hunchess/wb.svg?url";
import wr from "../board/pieces/hunchess/wr.svg?url";
import wq from "../board/pieces/hunchess/wq.svg?url";

/** The world's margin round the map (tiles): the forest's floor past the map's edge, to the fog's end, so the camera never looks off the world. */
export const OX = 10;
export const OY = 10;

/**
 * A minion's sprite sheet: rows idle, walk and (a minion's own sheet) spot, a frame a column. The elf's is the town's layout
 * (town/sidekick-sheets.ts); a minion's own is baked from its sprite (scripts/bake-dungeon-minions.ts, the Abominable Snowman's
 * layout). The picture is loaded once as the maze opens; a frame only picks a column and a row of it.
 */
export interface MinionSheet {
  url: string;
  w: number;
  h: number;
  foot: readonly [number, number];
  /** Idle's first drawn row (its head): the sheet is drawn so foot to head is a sidekick's height. */
  top: number;
  /** The picture's size in frames (until it has loaded and says so itself). */
  cols: number;
  rows: number;
  /** Each row's frames' times (ms), and a loop's whole time. Idle and walk loop; spot plays once as it sees you and holds its last frame. */
  idle: readonly number[];
  walk: readonly number[];
  spot: readonly number[] | null;
  idleMs: number;
  walkMs: number;
  /** Drawn facing our right: mirrored when it looks or walks west (a front-on figure never is). */
  right: boolean;
  /** How many times a minion's height it stands (the boss; none: 1). */
  tall?: number;
  /**
   * (The boss) Rows of its own beyond idle, by name (`Scene`'s `act`): each its row on the sheet, its frames' times and a loop's whole
   * time. And where its two hands are in a frame (pixels), for the snow drawn into them.
   */
  acts?: Readonly<Record<string, { row: number; ms: readonly number[]; loopMs: number }>>;
  hands?: readonly (readonly [number, number])[];
}
/** A baked sheet's numbers (dungeon/holiday/minions/sheets.ts, abominable-snowman-sheet.ts) as the maze reads them. */
interface Baked {
  w: number;
  h: number;
  foot: readonly [number, number];
  top: number;
  ms: { readonly idle: readonly number[]; readonly walk: readonly number[]; readonly spot: readonly number[] };
}
const sum = (ms: readonly number[]) => ms.reduce((a, b) => a + b, 0);
/** A baked minion's sheet (rows idle, walk, spot), its picture at `url`. */
export const bakedSheet = (b: Baked, url: string, right: boolean): MinionSheet => ({
  url,
  w: b.w,
  h: b.h,
  foot: b.foot,
  top: b.top,
  cols: Math.max(b.ms.idle.length, b.ms.walk.length, b.ms.spot.length),
  rows: 3,
  idle: b.ms.idle,
  walk: b.ms.walk,
  spot: b.ms.spot,
  idleMs: sum(b.ms.idle),
  walkMs: sum(b.ms.walk),
  right,
});
/** The elf's sheet (town/sidekicks/elf.png, town/sidekick-sheets.ts `elf`): a minion's whose kind has no sheet of its own here. */
const ELF: MinionSheet = { url: new URL("../town/sidekicks/elf.png", import.meta.url).href, w: 36, h: 44, foot: [17, 41], top: 10, cols: 12, rows: 4, idle: Array<number>(12).fill(170), walk: Array<number>(6).fill(110), spot: null, idleMs: 12 * 170, walkMs: 6 * 110, right: false };
/** A figure's height from its earmuffs or hat to its feet, in its sheet's pixels: the Abominable Snowman's against a minion's. */
const tallOf = (b: Pick<Baked, "foot" | "top">) => b.foot[1] - b.top;
/**
 * Each minion's own sheet by its `sheet` name, its kind's roster id (rules.ts `MinionDef.sheet`). A name not here plays the elf's. The
 * Abominable Snowman's (Dec 21: his baked sheet, #1504) stands his own height against the minions (`tall`: his pixels to theirs, about
 * half again), as his art is drawn.
 */
export const MINION_SHEETS: Readonly<Record<string, MinionSheet>> = {
  "gingerbread-man": bakedSheet(GINGERBREAD_MAN_SHEET, new URL("../dungeon/holiday/minions/gingerbread-man.png", import.meta.url).href, false),
  "little-snowman": bakedSheet(LITTLE_SNOWMAN_SHEET, new URL("../dungeon/holiday/minions/little-snowman.png", import.meta.url).href, true),
  "little-reindeer": bakedSheet(LITTLE_REINDEER_SHEET, new URL("../dungeon/holiday/minions/little-reindeer.png", import.meta.url).href, true),
  "abominable-snowman": {
    ...bakedSheet(ABOMINABLE_SNOWMAN_SHEET, new URL("../dungeon/holiday/abominable-snowman.png", import.meta.url).href, true),
    tall: tallOf(ABOMINABLE_SNOWMAN_SHEET) / tallOf(LITTLE_SNOWMAN_SHEET),
  },
};
/**
 * The dungeon's boss's sheet by its `sheet` name (rules.ts `MinionDef.boss`): Santa's (dungeon/holiday/santa-maze-sheet.ts, baked by
 * scripts/bake-dungeon-santa.ts), rows idle, draw and speak. He never walks and never startles: his arrival is his own (`Scene`'s `act`
 * and `swirl`). Loaded once, as the place that holds him opens.
 */
const S = SANTA_MAZE_SHEET;
export const BOSS_SHEETS: Readonly<Record<string, MinionSheet>> = {
  santa: {
    url: new URL("../dungeon/holiday/santa-maze.png", import.meta.url).href,
    w: S.w,
    h: S.h,
    foot: S.foot,
    top: S.top,
    cols: Math.max(S.ms.idle.length, S.ms.draw.length, S.ms.speak.length),
    rows: S.rows.length,
    idle: S.ms.idle,
    walk: S.ms.idle,
    spot: null,
    idleMs: sum(S.ms.idle),
    walkMs: sum(S.ms.idle),
    right: false,
    tall: DUNGEON_TOKENS.arrival.tall,
    acts: { draw: { row: 1, ms: S.ms.draw, loopMs: sum(S.ms.draw) }, speak: { row: 2, ms: S.ms.speak, loopMs: sum(S.ms.speak) } },
    hands: S.hands,
  },
};
/** The snow drawn into one of the boss's hands (santa-swirl.png): its frames, `cols` across, the hand at each frame's middle. */
const SWIRL = { ...SANTA_SWIRL_SHEET, url: new URL("../dungeon/holiday/santa-swirl.png", import.meta.url).href, rows: Math.ceil(SANTA_SWIRL_SHEET.frames / SANTA_SWIRL_SHEET.cols) };
/**
 * The frame showing `t` ms into a row of frame times: a loop goes round (`loopMs`, its whole time), anything else holds its last frame.
 * No more than a dozen numbers are read, and nothing is made.
 */
export function frameAt(ms: readonly number[], t: number, loopMs: number): number {
  if (loopMs > 0) t %= loopMs;
  for (let i = 0; i < ms.length; i++) if ((t -= ms[i]!) < 0) return i;
  return ms.length - 1;
}
/** The figures at the town's sizes (town/feel.ts): your pawn's box `youSquares`, a sidekick `sidekickSquares` from its idle's top to its feet. */
const PAWN_SQ = TOWN_FEEL.youSquares;
/** (`drawYou`) The move-frame ends a figure on foot shows (it has none: one hop a tile). */
const NO_ENDS: readonly number[] = [];
export const heightOf = (s: MinionSheet) => (TOWN_FEEL.sidekickSquares * (s.tall ?? 1) * s.h) / (s.foot[1] - s.top);

/** A tile's own random number, 0 to 1, the same every time (where the trees stand). */
const hash = (c: number, r: number): number => (((Math.imul(c + 101, 73856093) ^ Math.imul(r + 37, 19349663)) >>> 0) % 1000) / 1000;

/** How far (in tiles, either way, diagonals one) the nearest path tile is from (c, r), up to `most`. */
function pathNear(p: Place, c: number, r: number, most: number): number {
  for (let k = 1; k <= most; k++)
    for (let dr = -k; dr <= k; dr++) for (let dc = -k; dc <= k; dc++) if ((Math.abs(dc) === k || Math.abs(dr) === k) && kindAt(p, c + dc, r + dr) !== Kind.Wall) return k;
  return most + 1;
}
/** How many rows ahead (north, up the screen) the nearest path tile in its column is from (c, r), up to `most`. */
function pathAhead(p: Place, c: number, r: number, most: number): number {
  for (let k = 1; k <= most; k++) if (kindAt(p, c, r + k) !== Kind.Wall) return k;
  return most + 1;
}
/**
 * The forest's trees by how near a path is ahead of them in their column (the camera always looks north), so none hides a tile, a minion
 * or your pawn: right in front of a path, a snow drift under the camera's line to that tile; then a small pine, a low spruce and a
 * middling one; deeper in, the tall spruces (Eric, Dec 18: "bigger trees ... as tall as the eye can see"). The camera leaves out what
 * stands more than two rows behind its focus (`draw`), so the rows that could hide you hold a drift and a small pine.
 */
const TALL = [ART.spruceA, ART.spruceB, ART.spruceC] as const;
function treeOf(ahead: number, h: number): (typeof ART)[keyof typeof ART] {
  if (ahead === 2) return ART.smallPine;
  if (ahead === 3) return ART.spruceLow;
  if (ahead === 4) return ART.spruceMid;
  return TALL[Math.floor(h * TALL.length) % TALL.length]!;
}

/** How wide Santa's workshop stands, in tiles (its picture is three tiles of pixels). */
const WORKSHOP_W = 3.6;
const sprite = (x: number, y: number, pic: (typeof ART)[keyof typeof ART], cut: boolean): Sprite => ({ x, y, w: pic.w / ART_PX, h: pic.h / ART_PX, ax: 0.5, ay: 1 - 0.5 / pic.h, pic, cut });

/** A tree, drift or cane of the forest standing on world tile (x, y), its picture's foot at (jx, jy): a drift lies at its tile's far edge. */
type Pic = (typeof ART)[keyof typeof ART];
const treeAt = (x: number, y: number, jx: number, jy: number, pic: Pic): Sprite & { tile: { x: number; y: number } } =>
  pic === ART.snowbank ? { ...sprite(x, y + 0.2, pic, true), w: 1.1, h: 0.4, tile: { x, y } } : { ...sprite(pic === ART.cane ? x : jx, pic === ART.cane ? y : jy, pic, true), tile: { x, y } };
/**
 * Each tree's picture a size down (`clearNear`): tall to middling, to low, to a small pine, to a drift. A drift and a candy cane stay
 * (knee-high, they lie on the ground in front of a path by design: `treeOf`).
 */
export const LOWER = new Map<Pic, Pic>([
  [ART.spruceA, ART.spruceMid],
  [ART.spruceB, ART.spruceMid],
  [ART.spruceC, ART.spruceMid],
  [ART.spruceMid, ART.spruceLow],
  [ART.spruceLow, ART.smallPine],
  [ART.smallPine, ART.snowbank],
]);
/** How near a tile of the path is kept clear of the trees, round any tile you can stand on (tiles; Eric, Dec 19: "I can barely see where I'm going now"). */
export const CLEAR_NEAR = 3;
/**
 * Boxes whose cameras `clearNear` looks through: a phone's (the camera numbers' `tall`), a computer's (`wide`) and one between, as
 * `setView` blends them by the box's shape (town/feel.ts `aspectTall` 0.6 to `aspectWide` 1.4).
 */
const CLEAR_BOXES = [
  [600, 1000],
  [1000, 1000],
  [1400, 1000],
] as const;

/**
 * Does tree `s` (world coordinates, as `worldOf` makes it) cover tile `at`, with the camera `v` on `you`: the tile's middle, or a quarter
 * of a tile either side of it across, inside the tree's picture (drawn upright at its foot's size, lens.ts `upright`, its crown narrowing
 * to its tip as art.ts `spruce`'s outline does at its widest), the tree nearer the camera than the tile and not left out (`CUT_BACK`).
 * `t` and `f`: points to work in.
 */
export function covers(v: View, s: Sprite, you: Tile, at: Tile, t: Pt, f: Pt): boolean {
  const sy = s.y - OY - you.r;
  if (sy < -CUT_BACK || !proj(v, at.c - you.c, at.r - you.r, 0, t) || !proj(v, s.x - OX - you.c, sy, 0, f) || f.depth >= t.depth) return false;
  const up = (f.y - t.y) / (f.k * s.h);
  if (up < 0 || up > 1) return false;
  const half = (s.w / 2) * (0.1 + 0.9 * Math.pow(1 - up, 0.85)) * f.k;
  return Math.abs(t.x - f.x) < half + t.k / 4;
}

/**
 * The forest kept off the path near you (Eric, Dec 19, his pawn at the bend onto the ice: "How am I supposed to see what's going on
 * here?"): from every tile you can stand on, with the camera on it (`viewOf`) in each of `CLEAR_BOXES`, a tree that covers a tile of the
 * path within `CLEAR_NEAR` of you (`covers`) is made a size lower (`LOWER`) until it covers none. Most of the forest stays tall: the
 * ones lowered stand beside a corridor or a room's corner, where you look past them. Once, as the world is made; `woods` in place.
 */
function clearNear(p: Place, woods: (Sprite | undefined)[], w: number): void {
  const t = newPt();
  const f = newPt();
  const cams: CamPair = { tall: { ...DUNGEON_TOKENS.cam.tall }, wide: { ...DUNGEON_TOKENS.cam.wide } };
  const open: Tile[] = [];
  for (let r = 0; r < p.d; r++) for (let c = 0; c < p.w; c++) if (walkable(p, c, r)) open.push({ c, r });
  const n = CLEAR_NEAR;
  for (const [W, H] of CLEAR_BOXES) {
    const v = newView();
    viewOf(v, W, H, cams);
    for (const you of open)
      for (const at of open) {
        const dc = at.c - you.c;
        const dr = at.r - you.r;
        if (dc * dc + dr * dr > n * n || (dc === 0 && dr === 0)) continue;
        // (A tree that can cover it stands between the camera's cut and the tile, and no further across than a tree's width past them.)
        for (let r = Math.ceil(you.r - CUT_BACK) - 1; r < at.r + 1; r++)
          for (let c = Math.min(you.c, at.c) - 2; c <= Math.max(you.c, at.c) + 2; c++) {
            const i = (r + OY) * w + c + OX;
            let s = woods[i];
            for (let pic = s && LOWER.get(s.pic as Pic); s && pic && covers(v, s, you, at, t, f); pic = LOWER.get(s.pic as Pic)) {
              const { x, y } = (s as ReturnType<typeof treeAt>).tile;
              s = woods[i] = treeAt(x, y, s.x, s.y, pic);
            }
          }
      }
  }
}

/**
 * The maze as a world: the ground's kinds (0 the forest's floor, 1 the path, 2 the goal, 3 ice), the snowbanks and fences standing on the
 * path, and a tree on every woods tile within `DUNGEON_TOKENS.woods` of a path (deeper ones would be hidden by nearer trees and the fog,
 * and still cost the GPU). The presents are drawn as figures (`draw`), so an opened one goes. `trees` false: no forest (the perf test's
 * yardstick, `?notrees`).
 */
export function worldOf(p: Place, trees = true): WorldData {
  const w = p.w + 2 * OX;
  const d = p.d + 2 * OY;
  const kind = new Uint8Array(w * d);
  const sprites: Sprite[] = [];
  const blocks: Block[] = [];
  /** The forest's tree (or drift, or cane) on each of the world's tiles, by the world's row and column. */
  const woods: (Sprite | undefined)[] = new Array(w * d);
  // (Where the big tree past the goal stands. A goal at a building's door has the building in its place (Santa's workshop), and a place
  // with no goal, the maze before its last stretch opens, has neither.)
  const bigTree = p.goal.length > 0 && !p.workshop;
  const gx = p.goal.reduce((s, t) => s + t.c, 0) / Math.max(1, p.goal.length);
  const gy = bigTree ? Math.max(...p.goal.map((t) => t.r)) : -9;
  for (let r = -OY; r < p.d + OY; r++)
    for (let c = -OX; c < p.w + OX; c++) {
      const i = (r + OY) * w + (c + OX);
      const k = kindAt(p, c, r);
      const x = c + OX;
      const y = r + OY;
      if (k !== Kind.Wall) {
        kind[i] = isGoal(p, { c, r }) ? 2 : k === Kind.Ice ? 3 : 1;
        // (What shuts a tile of the path fills it, solid: solids.ts.)
        if (k === Kind.Snowbank) blocks.push(bankAt(x, y));
        if (k === Kind.Fence) blocks.push(fenceAt(x, y));
        if (p.wall && p.wall.c === c && p.wall.r === r) blocks.push(iceAt(x, y));
        continue;
      }
      if (!trees || pathNear(p, c, r, DUNGEON_TOKENS.woods) > DUNGEON_TOKENS.woods) continue;
      // (The big tree past the goal stands on its own.)
      if (r === gy + 1 && Math.abs(c - gx) < 1) continue;
      const h = hash(c, r);
      const ahead = pathAhead(p, c, r, 4);
      // (A snow drift, or now and then a candy cane, right in front of a path.)
      if (ahead === 1) {
        woods[i] = treeAt(x, y, x, y, h > 0.85 ? ART.cane : ART.snowbank);
        continue;
      }
      // (A tree beside a path keeps to its tile, so it never leans over the path; deeper in, the rows are staggered.)
      const near = ahead <= 4 || pathNear(p, c, r, 1) === 1;
      const jx = x + (hash(r, c) - 0.5) * (near ? 0.1 : 0.4);
      const jy = y + (h - 0.5) * (near ? 0.1 : 0.35);
      woods[i] = treeAt(x, y, jx, jy, treeOf(ahead, h));
    }
  if (trees) clearNear(p, woods, w);
  // (The woods' floor, a step up from the path everywhere, its trees standing in it, so no low ground reads as another path. A tree
  // brought down to a drift is only that raised snow. The workshop stands on the path's level: its door opens onto it.)
  const shop = p.workshop;
  const low = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < d && (kind[y * w + x] !== 0 || (!!shop && y - OY === shop.r && Math.abs(x - OX - shop.c) <= 1));
  for (let y = 0; y < d; y++) for (let x = 0; x < w; x++) if (!low(x, y)) blocks.push(woodsAt(x, y, (dx, dy) => low(x + dx, y + dy)));
  for (const t of woods) if (t && t.pic !== ART.snowbank) sprites.push(t);
  if (bigTree) sprites.push(sprite(gx + OX, gy + OY + 1.2, ART.bigTree, false));
  // (Santa's workshop: one picture standing on its tiles' middle, a little bigger than its pixels so it reads past the fog's start.)
  if (p.workshop) sprites.push({ ...sprite(p.workshop.c + OX, p.workshop.r + OY + 0.3, ART.workshop, false), w: WORKSHOP_W, h: (WORKSHOP_W * ART.workshop.h) / ART.workshop.w });
  // (Nearest the camera first: it always looks north, so a tree behind a nearer one fails the depth test before it's shaded.)
  sprites.sort((a, b) => a.y - b.y);
  return {
    ground: {
      w,
      d,
      kind,
      colors: [
        // (The forest's floor: snow in the trees' shade, so a gap between trunks reads as deep woods.)
        { light: 0x8fa3b5, dark: 0x8599ac, seam: 1 },
        { light: 0xc9ad8a, dark: 0xb5976f, seam: 0.9 },
        { light: 0xf3d36b, dark: 0xe2bc4c, seam: 0.9 },
        { light: 0xd4ecf8, dark: 0xbfe0f2, seam: 0.95 },
      ],
      beyond: 0x8599ac,
      wrapX: false,
    },
    blocks,
    sprites,
    chunk: 8,
    fillColor: 0x808080,
  };
}

/** How far inside its rectangle a solid middle's picture starts (texels). */
const INSET = 0.02;
/** The forest's trees, cut into pieces as they're drawn (`drawnOf`). A drift and a cane stay whole: they're small. */
const SPLIT: ReadonlySet<Sprite["pic"]> = new Set([...TALL, ART.spruceMid, ART.spruceLow, ART.smallPine]);
/**
 * The world's sprites as the engine draws them: each of the forest's trees in its pieces (art.ts `piecesOf`), its solid middles marked
 * `solid` (no alpha test: the GPU skips their hidden pixels), every piece on the tree's foot where it was in the whole picture, so the
 * tree looks the same. The rest as they are.
 */
export function drawnOf(world: WorldData, page: HTMLCanvasElement): WorldData {
  const cache = new Map<Sprite["pic"], Piece[]>();
  const sprites: Sprite[] = [];
  for (const s of world.sprites) {
    if (!s.cut || !SPLIT.has(s.pic)) {
      sprites.push(s);
      continue;
    }
    let ps = cache.get(s.pic);
    if (!ps) cache.set(s.pic, (ps = piecesOf(page, s.pic)));
    for (const q of ps) {
      const w = q.w / ART_PX;
      const h = q.h / ART_PX;
      // (A solid middle's picture a hair inside its rectangle: at its edge the GPU could sample the clear pixel past it, drawn black
      // with no alpha test. Seen Dec 18 as dark lines at a band's foot.)
      const e = q.solid ? INSET : 0;
      const pic = { ...s.pic, x: s.pic.x + q.x + e, y: s.pic.y + q.y + e, w: q.w - 2 * e, h: q.h - 2 * e };
      sprites.push({ ...s, w, h, ax: (s.ax * s.w - q.x / ART_PX) / w, ay: (s.ay * s.h - q.y / ART_PX) / h, pic, ...(q.solid ? { solid: true } : {}) });
    }
  }
  return { ...world, sprites };
}

/** What stands where this frame (tile coordinates; fractions mid-move). */
export interface Scene {
  /**
   * You: where you stand (`z` lifted off the ground), `step` while you walk and `t` how far through the tile's step (0 to 1, even in
   * time), and the way you walked last (`dc` columns east, `dr` rows north): your figure is seen from that side, as in the town.
   */
  you: { x: number; y: number; z: number; step: boolean; t: number; dc: number; dr: number };
  /** The camera's focus (it follows you). */
  cam: { x: number; y: number };
  glow: readonly Tile[];
  sight: readonly Tile[];
  /** One slot a minion, in the maze's order (`show` false: beaten, not drawn). */
  /**
   * `spot`: ms since it saw you while it still stands there (-1: not now); `left`: it looks or walks west; `act`: a row of its own it
   * plays (the boss's "draw" or "speak": `MinionSheet.acts`), or "" for none.
   */
  minions: readonly { x: number; y: number; walking: boolean; bang: boolean; show: boolean; spot: number; left: boolean; act: string }[];
  /**
   * The snow drawn into the boss's two hands (his arrival): how much of the two streams shows (0: none drawn) and their size (1: the
   * settings' `arrival.swirl` of the screen's shorter side).
   */
  swirl: { a: number; k: number };
  /** One slot a present, the golden one last (`show` false: opened). */
  presents: readonly { show: boolean }[];
  /** One slot a piece to pick up, in the maze's order (`show` false: picked up). */
  pickups: readonly { show: boolean }[];
  /** The wall of ice (`Place.wall`): drawn while it stands (`show`), on its tile, as a figure, so a broken one goes. */
  wall: { show: boolean };
}

/**
 * The pieces to pick up (Dec 19; Eric: "little rotating 3d pieces like flat with a little 3d"): the tray's own pictures painted once on a
 * small page, a column a piece, the second row darker (the piece side-on, its edge). Drawn as a figure squashed by the cosine of its turn.
 */
const PICK_ORDER: readonly PickupPiece[] = ["knight", "bishop", "rook", "queen"];
const PICK_PX = 48;
async function paintPickups(): Promise<HTMLCanvasElement> {
  const cv = document.createElement("canvas");
  cv.width = PICK_PX * PICK_ORDER.length;
  cv.height = PICK_PX * 2;
  const g = cv.getContext("2d")!;
  const imgs = [wn, wb, wr, wq].map((src) => Object.assign(new Image(), { src }));
  await Promise.all(imgs.map((i) => i.decode().catch(() => undefined)));
  imgs.forEach((img, k) => {
    if (!img.naturalWidth) return;
    g.drawImage(img, k * PICK_PX, 0, PICK_PX, PICK_PX);
    g.drawImage(img, k * PICK_PX, PICK_PX, PICK_PX, PICK_PX);
  });
  // (Darkened by a wash over what's drawn: Safari ignores a canvas's `filter`.)
  g.globalCompositeOperation = "source-atop";
  g.fillStyle = "rgba(0, 0, 0, 0.45)";
  g.fillRect(0, PICK_PX, cv.width, PICK_PX);
  return cv;
}
/** A piece to pick up: its size (tiles) and how long a whole turn takes (ms). */
const PICK_SIZE = 0.7;
const PICK_TURN_MS = 2400;

/**
 * A glowing tile (`draw`): its half size (tiles), its face's gold and how opaque it is (plus a slow pulse), and its edge (its width, a
 * share of the half size), color and opacity.
 */
export const GLOW = { half: 0.46, fill: 0xffb81c, fillA: 0.5, pulseA: 0.12, edgeW: 0.16, edge: 0xfff3b0, edgeA: 0.95 } as const;

/** Trees more than this many tiles behind the camera's focus are left out (`draw`): the two rows beside you stay. */
export const CUT_BACK = 2.4;

/**
 * The camera for a W × H box (Eric, Dec 19: "you're always like centered ... even when you move one tile, the screen moves one tile"):
 * the maze's camera numbers (settings `DUNGEON_TOKENS.cam`), facing north, the picture moved up or down so its focus, your pawn, stands
 * `DUNGEON_TOKENS.youAt` of the way down the box, in the middle across, in every box. Worked out as the box changes, never a frame.
 */
export function viewOf(v: View, W: number, H: number, cams: CamPair): void {
  setView(v, W, H, 0, 1, 0, 0, cams, 0);
  setView(v, W, H, 0, 1, DUNGEON_TOKENS.youAt * H - v.fy, 0, cams, 0);
  setHeading(v, 0);
}

/** The sky: a winter mist, from the top of the box down to the horizon (sky.ts `SKY_STOPS`), that the forest fades into with distance. */
const MIST = [0x93a9be, 0xa9bccd, 0xbfcedb, 0xd2dde7, 0xdfe7ef];

export class TokenWorld {
  private W = 1;
  private H = 1;
  private DPR = 1;
  private readonly view = newView();
  private readonly cams: CamPair = { tall: { ...DUNGEON_TOKENS.cam.tall }, wide: { ...DUNGEON_TOKENS.cam.wide } };
  private readonly lensSet: LensSet = { W: 0, H: 0, F: 1, cx: 0, cy: 0, h: 1, back: 0, pitch: 0, heading: 0, x: 0, y: 0, near: 0.5, far: 200, curve: 0, curveX: 0, upright: true };
  private readonly fig: FigureDraw;
  private readonly bangLabel: LabelDraw;
  private bang: HTMLCanvasElement;
  private readonly pawn = paintPawn();
  /** Your figure as the town draws you (town/you-figure.ts): null until it's made (the plain pawn meanwhile). */
  private you: YouFigure | null = null;
  /** Its pictures still to go up to the GPU (a few a frame, so no frame waits on them), and whether its rider's have. */
  private warming: TexImageSource[] = [];
  private riderUp = false;
  /** The way you face across the screen (1 right, -1 left), kept while you walk up or down it, as in the town (engine3d.ts `faceOf`). */
  private facing: 1 | -1 = 1;
  /** (Tests, `__dungeonTokens`) Your figure as the last frame drew it. */
  readonly youShown = { pic: "pawn" as "pawn" | "dressed" | "ride", anim: "idle" as "idle" | "move", frame: 0, view: 1, flip: false, h: 0, z: 0, t: 0, ends: [] as readonly number[] };
  private readonly pt = { x: 0, y: 0, depth: 0, k: 0 };
  private readonly gp = { x: 0, y: 0 };
  private last = 0;
  /** The camera's focus in the last frame (tiles). */
  private readonly focus = { x: 0, y: 0 };

  private constructor(
    readonly engine: Engine,
    readonly canvas: HTMLCanvasElement,
    private readonly place: Place,
    /** Each minion's sheet and its picture, in the maze's order. */
    private readonly sheets: readonly { s: MinionSheet; img: HTMLImageElement }[],
    private readonly art: HTMLCanvasElement,
    mod: typeof import("../world/engine.ts"),
    /** The forest as drawn: every piece of every tree (`drawnOf`), for `fill`. */
    private readonly forest: readonly Sprite[],
    /** The pieces to pick up's page (`paintPickups`). */
    private readonly picks: HTMLCanvasElement,
    /** The snow drawn into the boss's hands (santa-swirl.png), in a place that holds him; null: none. */
    swirl: HTMLImageElement | null,
  ) {
    this.fig = mod.newFigure();
    this.bossAt = place.minions.findIndex((m) => m.boss);
    // (The two streams, one a hand, made once: a frame only moves and sizes them.)
    this.streams = swirl && this.bossAt >= 0 && this.sheets[this.bossAt]!.s.hands ? [mod.newLabel(swirl), mod.newLabel(swirl)] : null;
    this.bang = paintBang(1);
    this.bangLabel = Object.assign(mod.newLabel(this.bang), { w: 30, h: 30, ax: 0.5, ay: 1 });
    // (The view ends in fog a few tiles from you, whatever the box: the camera is locked close. The forest fades into the sky's color at
    // its height on the screen, so the sky is a winter mist, pale at the horizon.)
    engine.setLight({ sky: MIST, stops: SKY_STOPS, tint: 0xffffff, tintA: 0, glow: 0, fogNear: DUNGEON_TOKENS.fogNear, fogFar: DUNGEON_TOKENS.fogFar, fogWide: 1, haze: TOWN_FEEL.hazeNear });
    // (The snowfall. A place with its last stretch has the blizzard's flakes, of which the calm's share shows until it blows: `storm`.)
    const s = DUNGEON_TOKENS.storm;
    this.stormy = !!place.maze.last && place.d === place.full;
    engine.setSnow(this.stormy ? s.flakes : s.calm, 0xf4f8fc, 0);
    if (this.stormy) engine.snowShow(s.calm / s.flakes);
  }
  /** The boss's slot among the minions (-1: none here), and the two streams of snow drawn into his hands (null: none). */
  private readonly bossAt: number;
  private readonly streams: readonly [LabelDraw, LabelDraw] | null;
  /** This place has its last stretch, so the blizzard can blow here. */
  private readonly stormy: boolean;
  private blow = 0;
  /**
   * The blizzard blowing `a` hard (0 to 1; rules.ts `stormAt`): more of the flakes show, and the fog is drawn in round your pawn by
   * `a`'s square. Three numbers written when `a` changes (the screen calls it as you step onto a tile); nothing is made.
   */
  storm(a: number): void {
    if (!this.stormy || a === this.blow) return;
    this.blow = a;
    const s = DUNGEON_TOKENS.storm;
    const t = DUNGEON_TOKENS;
    this.engine.snowShow((s.calm + (s.flakes - s.calm) * a) / s.flakes);
    this.engine.setFog(t.fogNear + (s.fogNear - t.fogNear) * a * a, t.fogFar + (s.fogFar - t.fogFar) * a * a, 1);
  }

  /**
   * The engine on `canvas` with the map's world, its page on the GPU and each minion's sheet loaded (once: a kind's picture is
   * shared). Throws if WebGL won't start. `trees` false: no forest (`worldOf`).
   */
  static async start(canvas: HTMLCanvasElement, p: Place, trees = true): Promise<TokenWorld> {
    const mod = await import("../world/engine.ts");
    const byUrl = new Map<string, HTMLImageElement>();
    const sheets = p.minions.map((m) => {
      const s = (m.sheet && ((m.boss && BOSS_SHEETS[m.sheet]) || MINION_SHEETS[m.sheet])) || ELF;
      let img = byUrl.get(s.url);
      if (!img) byUrl.set(s.url, (img = Object.assign(new Image(), { src: s.url })));
      return { s, img };
    });
    // (The snow drawn into the boss's hands: loaded with his sheet, only in a place that holds him.)
    const swirl = bossIn(p) ? Object.assign(new Image(), { src: SWIRL.url }) : null;
    const art = paintArt();
    const pages = [{ img: art, w: ART_W, h: ART_H }];
    const world = worldOf(p, trees);
    const drawn = drawnOf(world, art);
    const engine = new mod.Engine(canvas, drawn, pages);
    const [, picks] = await Promise.all([engine.load(pages), paintPickups(), ...[...byUrl.values(), ...(swirl ? [swirl] : [])].map((i) => i.decode().catch(() => undefined))]);
    return new TokenWorld(engine, canvas, p, sheets, art, mod, drawn.sprites.filter((s) => s.cut), picks as HTMLCanvasElement, swirl?.naturalWidth ? swirl : null);
  }

  resize(W: number, H: number, DPR: number): void {
    if (DPR !== this.DPR) {
      this.engine.forget(this.bang);
      this.bang = paintBang(DPR);
      this.bangLabel.img = this.bang;
    }
    this.W = W;
    this.H = H;
    this.DPR = DPR;
    this.engine.resize(W, H, DPR);
    viewOf(this.view, W, H, this.cams);
  }

  /** The camera on (x, y) in tiles (`viewOf`, set as the box changes). */
  private aim(x: number, y: number): void {
    const v = this.view;
    const s = this.lensSet;
    s.W = this.W;
    s.H = this.H;
    s.F = v.F;
    s.cx = this.W / 2 + v.ox;
    s.cy = v.cy + v.oy;
    s.h = v.h;
    s.back = v.back;
    s.pitch = v.P.th;
    s.x = x + OX;
    s.y = y + OY;
    s.curve = v.c;
    s.curveX = v.kx;
    setLens(this.engine.lens, s);

    this.engine.skyline = v.hy;
  }

  /**
   * (Tests) The forest's overdraw in the last frame: the on-screen area of every forest quad the GPU drew (a tree's piece, a drift, a
   * cane: not cut, its foot nearer than the fog's end), clipped to the screen, summed, over the screen's area. `tested`: the alpha-tested
   * quads, every pixel shaded however deep it lies; `solid`: the solid middles, whose hidden pixels the depth test drops unshaded.
   * Deterministic, so CI can check it without a real GPU (e2e/dungeon-tokens.spec.ts).
   */
  fill(): { tested: number; solid: number } {
    const pt = this.pt;
    const far = DUNGEON_TOKENS.fogFar;
    let tested = 0;
    let solid = 0;
    for (const s of this.forest) {
      const dx = s.x - OX - this.focus.x;
      const dy = s.y - OY - this.focus.y;
      if (dy < -CUT_BACK || dx * dx + dy * dy >= far * far || !this.engine.project(s.x, s.y, 0, pt)) continue;
      const w = s.w * pt.k;
      const h = s.h * pt.k;
      const x0 = Math.max(0, pt.x - w * s.ax);
      const x1 = Math.min(this.W, pt.x + w * (1 - s.ax));
      const y0 = Math.max(0, pt.y - h * s.ay);
      const y1 = Math.min(this.H, pt.y + h * (1 - s.ay));
      if (x1 > x0 && y1 > y0) {
        if (s.solid) solid += (x1 - x0) * (y1 - y0);
        else tested += (x1 - x0) * (y1 - y0);
      }
    }
    const a = this.W * this.H;
    return { tested: tested / a, solid: solid / a };
  }

  /** Draws the frame. */
  draw(now: number, sc: Scene): void {
    const e = this.engine;
    this.focus.x = sc.cam.x;
    this.focus.y = sc.cam.y;
    const dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : 0;
    this.last = now;
    this.aim(sc.cam.x, sc.cam.y);
    // (A tree between the camera and you is left out; the two rows beside you stay, so the woods reach the screen's foot. A tree that
    // stands in front of a path tile is low (`treeOf`), so it never hides you there.)
    e.cutSprites = CUT_BACK;
    // (The Snowman's wall is the one block that doesn't stay: once it's broken the engine leaves out every such block.)
    e.cut = this.place.wall && !sc.wall.show ? -1000 : null;
    e.way = 1000;
    e.begin();
    const pulse = 0.5 + 0.5 * Math.sin(now / 260);
    for (const t of sc.sight) e.mark("press", t.c + OX, t.r + OY, 0.47, 0.08, 0xe0483c, 0.3);
    // (A tile you can reach: the whole square lit, a translucent gold over the path's tan, ice or snow, inside a clear edge (Eric, Dec 19:
    // "the blocks on the board are not clear they need to look like they occupy the square"). Two of the engine's marks: its face
    // ("edge" with a border all the way in), then its edge.)
    for (const t of sc.glow) {
      e.mark("edge", t.c + OX, t.r + OY, GLOW.half, 0.99, GLOW.fill, GLOW.fillA + GLOW.pulseA * pulse);
      e.mark("edge", t.c + OX, t.r + OY, GLOW.half, GLOW.edgeW, GLOW.edge, GLOW.edgeA);
    }
    // The minions (each its own sheet's frames: idle, seeing you, or walking up to you), each with its shadow, and the "!" over one
    // that spotted you.
    const f = this.fig;
    sc.minions.forEach((m, i) => {
      // (One not shown is beaten, or the boss before he shows himself: of him nothing is drawn here. His "!" is the page's, over the
      // blizzard's veil: `bossBangZ`.)
      if (!m.show && (!m.bang || i === this.bossAt)) return;
      const { s, img } = this.sheets[i]!;
      const walk = m.walking;
      // (Its row and frame: walking, the moment it sees you (a sheet of its own), or idle.)
      const spot = !walk && m.spot >= 0 ? s.spot : null;
      // (The boss's own rows, his arms out or speaking: `MinionSheet.acts`.)
      const act = m.act && s.acts ? s.acts[m.act] : undefined;
      const row = act ? act.row : walk ? 1 : spot ? 2 : 0;
      const k = act ? frameAt(act.ms, now, act.loopMs) : walk ? frameAt(s.walk, now, s.walkMs) : spot ? frameAt(spot, m.spot, 0) : frameAt(s.idle, now, s.idleMs);
      const H = heightOf(s);
      f.x = m.x + OX;
      f.y = m.y + OY;
      f.z = 0;
      f.w = (H * s.w) / s.h;
      f.h = H;
      f.flip = s.right && m.left;
      f.ax = (f.flip ? s.w - s.foot[0] : s.foot[0]) / s.w;
      f.ay = s.foot[1] / s.h;
      f.img = img;
      const sw = img.naturalWidth || s.w * s.cols;
      const sh = img.naturalHeight || s.h * s.rows;
      f.u0 = (k * s.w) / sw;
      f.u1 = ((k + 1) * s.w) / sw;
      f.v0 = (row * s.h) / sh;
      f.v1 = ((row + 1) * s.h) / sh;
      const big = s.tall ?? 1;
      if (m.show) {
        e.shadow(f.x, f.y, big > 1 ? 0.3 * big : 0.32, big > 1 ? 0.1 * big : 0.12, 0.25);
        e.figure(f);
      }
      if (m.bang && i !== this.bossAt) {
        const l = this.bangLabel;
        l.x = f.x;
        l.y = f.y;
        l.z = H * 0.92 + 0.06 * Math.sin(now / 90);
        e.label(l);
      }
    });
    f.flip = false;
    // The presents not yet opened (from the art's page, as figures).
    const pr = this.place.presents;
    sc.presents.forEach((q, i) => {
      if (!q.show) return;
      const t = i < pr.length ? pr[i]! : this.place.golden;
      if (!t) return;
      const pic = i < pr.length ? (i % 2 ? ART.presentGreen : ART.presentRed) : ART.presentGold;
      f.x = t.c + OX;
      f.y = t.r + OY;
      f.z = 0;
      f.w = pic.w / ART_PX;
      f.h = pic.h / ART_PX;
      f.ax = 0.5;
      f.ay = 1 - 0.5 / pic.h;
      f.img = this.art;
      f.u0 = pic.x / ART_W;
      f.u1 = (pic.x + pic.w) / ART_W;
      f.v0 = pic.y / ART_H;
      f.v1 = (pic.y + pic.h) / ART_H;
      e.figure(f);
    });
    // The pieces to pick up, each turning slowly: squashed by the cosine of its turn, its darker side shown edge-on.
    this.place.pickups.forEach((k, i) => {
      if (!sc.pickups[i]?.show) return;
      const cos = Math.cos((now / PICK_TURN_MS) * Math.PI * 2 + i);
      const col = PICK_ORDER.indexOf(k.piece);
      const row = Math.abs(cos) < 0.35 ? 1 : 0;
      f.x = k.c + OX;
      f.y = k.r + OY;
      f.z = 0.08 + 0.04 * Math.sin(now / 400 + i);
      f.w = PICK_SIZE * Math.max(0.12, Math.abs(cos));
      f.h = PICK_SIZE;
      f.ax = 0.5;
      f.ay = 0.95;
      f.flip = cos < 0;
      f.img = this.picks;
      f.u0 = col / PICK_ORDER.length;
      f.u1 = (col + 1) / PICK_ORDER.length;
      f.v0 = row / 2;
      f.v1 = (row + 1) / 2;
      e.shadow(f.x, f.y, 0.2, 0.08, 0.2);
      e.figure(f);
    });
    f.flip = false;
    this.drawYou(now, sc.you);
    // The snow drawn into the boss's two hands: one stream a hand, the far hand's mirrored, each a label on its hand (drawn over the
    // scene at a size on the screen, never fogged). A frame picks the stream's picture by the time and sizes it; nothing is made.
    if (sc.swirl.a > 0 && this.streams) {
      const { s } = this.sheets[this.bossAt]!;
      const b = this.place.minions[this.bossAt]!;
      const px = heightOf(s) / s.h;
      const size = DUNGEON_TOKENS.arrival.swirl * Math.min(this.W, this.H) * sc.swirl.k;
      const fr = Math.floor(now / SWIRL.ms) % SWIRL.frames;
      const u = (fr % SWIRL.cols) / SWIRL.cols;
      const v = Math.floor(fr / SWIRL.cols) / SWIRL.rows;
      for (let i = 0; i < 2; i++) {
        const l = this.streams[i]!;
        const hand = s.hands![i]!;
        l.x = b.c + OX + (hand[0] - s.foot[0]) * px;
        l.y = b.r + OY;
        l.z = (s.foot[1] - hand[1]) * px;
        l.w = l.h = size;
        l.ax = l.ay = 0.5;
        l.alpha = sc.swirl.a;
        // (The far hand's stream winds the other way.)
        l.u0 = i ? u + 1 / SWIRL.cols : u;
        l.u1 = i ? u : u + 1 / SWIRL.cols;
        l.v0 = v;
        l.v1 = v + 1 / SWIRL.rows;
        e.label(l);
      }
    }
    e.draw(dt);
  }

  /** Your figure (town/you-figure.ts), made: its pictures go up to the GPU over the next frames, and it's drawn from the frame they're there. */
  dress(y: YouFigure): void {
    this.you = y;
    this.riderUp = false;
    this.warming = [y.plain, ...(y.art ? [y.art.img, ...(y.art.loop?.frames ?? [])] : [])];
  }

  /**
   * (`draw`) You, as the town draws you (engine3d.ts's people, Eric Dec 19: "the pawn should run the same way they do in the town or if
   * you have a rider etc, that stays the same"): on your ride, its idle standing and one cycle of its move a tile, lifted by its hop, seen
   * from the side you walked (its side mirrored going west, its back going north, its front going south); on foot, your dressed pawn (or
   * the plain one) hopping a tile's hobble, with an item that plays in the town playing. At the town's size (`youSquares`) and with its
   * two shadows.
   */
  private drawYou(now: number, you: Scene["you"]): void {
    const e = this.engine;
    const f = this.fig;
    const fy = this.you;
    const shown = this.youShown;
    // (A few pictures a frame up to the GPU; a rider's once its frames are composed.)
    if (fy?.rider?.ready && !this.riderUp) {
      this.riderUp = true;
      this.warming.push(...fy.rider.pictures());
    }
    for (let n = 0; n < 3 && this.warming.length; n++) e.warm(this.warming.shift()!);
    const up = (img: TexImageSource | null | undefined): img is TexImageSource => !!img && e.has(img);
    if (you.dc) this.facing = you.dc < 0 ? -1 : 1;
    const view = Math.abs(you.dc) > Math.abs(you.dr) ? 0 : you.dr > 0 ? 1 : 2;
    const sq = PAWN_SQ;
    f.shrunk = true;
    f.x = you.x + OX;
    f.y = you.y + OY;
    f.u0 = f.v0 = 0;
    f.u1 = f.v1 = 1;
    f.over = 0;
    const rd = fy?.rider?.ready && this.riderUp && !this.warming.length ? fy.rider : null;
    if (rd) {
      const rv = rd.views[view];
      const step = you.step ? rv.moveIndex(you.t) : -1;
      const frame = step >= 0 ? step : rv.idleIndex(now);
      const img = step >= 0 ? rv.frames.move[step] : rv.frames.idle[frame];
      if (img?.width && up(img)) {
        f.img = img;
        f.h = (sq * rv.h) / 100;
        f.w = (f.h * rv.w) / rv.h;
        f.flip = rv.facing === "side" && this.facing < 0;
        f.ax = f.flip ? 1 - rv.footX : rv.footX;
        f.ay = rv.footY;
        f.z = you.z + (step >= 0 ? (rv.lift[step]! * sq) / 100 : 0);
        this.shade(rd.shadow, rd.shadow, f.z, false);
        e.figure(f);
        Object.assign(shown, { pic: "ride", anim: step >= 0 ? "move" : "idle", frame, view: rv === rd.views[0] ? 0 : view, flip: f.flip, h: f.h, z: f.z, t: you.t, ends: rv.moveEnds });
        f.flip = f.shrunk = false;
        return;
      }
    }
    // (On foot: dressed once its picture is on the GPU, plain until then.)
    const art = fy?.art && up(fy.art.img) ? fy.art : null;
    const pad = art?.pad ?? 0;
    const k = 1 + 2 * pad;
    f.img = art?.img ?? (up(fy?.plain) ? fy!.plain : this.pawn);
    f.z = you.z + (you.step ? Math.sin(Math.PI * you.t) * TOWN_FEEL.youHop : 0);
    f.w = f.h = sq * k;
    f.ax = 0.5;
    f.ay = (pad + PAWN_FOOT) / k;
    f.flip = this.facing < 0;
    this.shade(1, sq, f.z, true);
    e.figure(f);
    Object.assign(shown, { pic: art ? "dressed" : "pawn", anim: you.step ? "move" : "idle", frame: 0, view, flip: f.flip, h: f.h, z: f.z, t: you.t, ends: NO_ENDS });
    // (An item that plays in the town: its loop's frame, a patch over the still in the same place.)
    const patch = art?.loop ? fy!.loop(now) : null;
    if (art && patch && up(patch)) {
      const iw = art.img.width;
      const ih = art.img.height;
      const lp = art.loop!;
      const ax = (0.5 * iw - lp.x) / patch.width;
      f.img = patch;
      f.w = (f.w * patch.width) / iw;
      f.h = (f.h * patch.height) / ih;
      f.ax = f.flip ? 1 - ax : ax;
      f.ay = (f.ay * ih - lp.y) / patch.height;
      f.over = 0.001;
      e.figure(f);
      f.over = 0;
    }
    f.flip = f.shrunk = false;
  }

  /**
   * (`drawYou`) The town's two shadows under a figure (engine3d.ts `shade`): a soft one, `soft` its size and no wider than its base (`base`
   * squares), and a darker contact one right under it (`pawn`: a share of its base across); smaller and lighter the higher it is (`lift`).
   */
  private shade(soft: number, base: number, lift: number, pawn: boolean): void {
    const t = TOWN_FEEL;
    const f = this.fig;
    const up = Math.max(0, lift);
    const grow = 1 / (1 + up * t.shadowLiftShrink);
    const fade = Math.max(0, 1 - up * t.shadowLiftFade);
    this.engine.shadow(f.x, f.y, Math.min(base * 0.42, 0.42 * soft) * grow, 0.12 * soft * grow, t.shadowAlpha * (0.5 + 0.5 * fade));
    this.engine.shadow(f.x, f.y, (pawn ? base * t.contactShadowW : t.contactShadowW * 1.45 * Math.min(soft, 1.2)) * grow, t.contactShadowDepth * grow, t.contactShadowAlpha * fade);
  }

  /** The tile under a point on the screen (CSS px in the canvas), or null: off the ground. */
  tileAt(sx: number, sy: number): Tile | null {
    if (!this.engine.ground(sx, sy, this.gp)) return null;
    return { c: Math.round(this.gp.x) - OX, r: Math.round(this.gp.y) - OY };
  }
  /** Where tile (c, r)'s middle is on the screen (CSS px), or null: behind the camera. */
  screenOf(c: number, r: number, z = 0): { x: number; y: number } | null {
    return this.engine.project(c + OX, r + OY, z, this.pt) ? { x: this.pt.x, y: this.pt.y } : null;
  }
  /** How tall the boss stands, his foot to the top of his hat (tiles); 0: no boss here. */
  get bossTall(): number {
    const s = this.bossAt >= 0 ? this.sheets[this.bossAt]!.s : null;
    return s ? (heightOf(s) * (s.foot[1] - s.top)) / s.h : 0;
  }
  /**
   * How high over his tile the boss's "!" stands (tiles), where a minion's is drawn over it. His is an element of the page, over the
   * blizzard's veil, which washed a drawn one out to near white (the director's second browser check, Dec 19); 0: no boss here.
   */
  get bossBangZ(): number {
    return this.bossAt >= 0 ? heightOf(this.sheets[this.bossAt]!.s) * 0.92 : 0;
  }
  /** (Tests) Whether the two streams of snow could be drawn here: the boss's picture of them loaded. */
  get hasStreams(): boolean {
    return !!this.streams;
  }

  dispose(): void {
    this.engine.dispose();
    // (Its canvas emptied: an old render can keep the element. Dec 22, as the town's.)
    this.canvas.width = this.canvas.height = 0;
  }
}
