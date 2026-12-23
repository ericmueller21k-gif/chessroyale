/**
 * What a room hands the code that isn't every room's (Dec 9, Eric: "one set of code for every room ... a new room should be easy to
 * build"; docs/decisions/2026-12-09-rooms-intros-out.md): a boss's own intro (`IntroFx`, shops/intro-fx/<boss>.ts) and a room's own
 * scene made from the room (ShopRoom.tsx `RoomFx`, shops.ts `ShopDef.scene`). The room's loop (ShopRoom.tsx `startRoom`) knows neither
 * by name: it makes one `RoomKit`, gives it to whatever the room's definition and the challenge's intro name, and calls what comes back
 * at fixed places in its frame. Types only.
 */
import type { Pen } from "../../world/pen.ts";
import type { Pt, View } from "../camera.ts";
import type { Walker } from "../world.ts";
import type { IntroNow, Marks } from "./challenge.ts";
import type { LoadedIntro } from "./intro.ts";
import type { Levels } from "./levels.ts";
import type { Room, Sq } from "./room.ts";
import type { LoadedRoom, RoomFx } from "./ShopRoom.tsx";

/** An upright thing in the room, drawn at its foot, sorted far to near by `z` (its row). */
export interface Up {
  name: string;
  /** Its placement's column (its west-most square), and its place in the room's list (set once sorted). */
  col: number;
  i: number;
  /** Its foot: a square (fractions allowed). */
  c: number;
  r: number;
  z: number;
  /** Moved from its foot this many of its pixels (the crate on the counter). */
  ox: number;
  oy: number;
  flip: boolean;
  /** Only this strip of its picture, from its top (a deep piece's part that stands up): its height in pixels; 0 = all. */
  cut: number;
  /** How far into its loop it stands (ms; ShopPlace `t0`). */
  t0?: number;
  /** A door (the way out, or to another room): it goes see-through over you in every room (room.ts `goesThru`). */
  door?: boolean;
  /** A counter's squares deep (RoomArt `counters`): drawn in slices along its depth. */
  deep?: number;
}

/**
 * A figure drawn from a picture this frame (one of a crew, an elf, one of a room's people, a carried thing): a frame of a sheet, its
 * foot at (c, r), mirrored or not, raised `up` px; drawn by `z` among the room's pieces. The room keeps a fixed list of them
 * (`RoomKit.fig`), so nothing is made in a frame.
 */
export interface SheetFig {
  img: CanvasImageSource | null;
  /** An elf: its small shadow on the floor or the planks under its feet (the art's), wherever it stands. */
  elf?: boolean;
  sx: number;
  sy: number;
  w: number;
  h: number;
  fx: number;
  fy: number;
  k: number;
  c: number;
  r: number;
  z: number;
  flip: boolean;
  up: number;
  /** How solid (through a door; 1 unless set). */
  a?: number;
}

/** A point on the screen kept from the frame's drawing (`on` false: not drawn this frame). */
export interface Spot {
  x: number;
  y: number;
  on: boolean;
}

/**
 * The room, as its loop hands it to an intro or a scene: what it draws with, who is in it, and its state this frame. The plain members
 * never change while the room shows, so a module may keep them; the ones marked "now" change (read them through the kit each time).
 */
export interface RoomKit {
  /** What the room draws with (the engine's ordered layer, or a 2D canvas), and its canvas (the tests' `data-` hooks). */
  readonly g: Pen;
  readonly cv: HTMLCanvasElement;
  /** The camera's view, the room's scratch point (`P` writes it) and four more. */
  readonly v: View;
  readonly pt: Pt;
  readonly pq: Pt[];
  /** The room loaded (its definition, its art, every piece's frames), its squares, its second level (or null) and its upright pieces. */
  readonly loaded: LoadedRoom;
  readonly room: Room;
  readonly lv: Levels | null;
  readonly ups: readonly Up[];
  /** You, and your pose this frame as last worked out. */
  readonly you: Walker;
  readonly pose: { x: number; y: number; hop: number; tilt: number; step: boolean; t: number };
  /** The challenge (null: none): its intro, its marks, the boss walking in and his pose. */
  readonly ci: LoadedIntro | null;
  readonly marks: Marks | null;
  readonly boss: Walker | null;
  readonly bossPose: { x: number; y: number; hop: number; tilt: number; step: boolean; t: number };
  /** Where the boss's head is on screen as drawn this frame (his line's bubble), how tall he's drawn. */
  readonly bossHead: Spot & { px: number };
  /** Where his feet are on screen this frame and a pixel of his; and your feet's, `k` px a square there. */
  readonly hisFoot: Spot & { k: number };
  readonly youFoot: Spot & { k: number };
  /** Where the Shopkeeper was drawn this frame: his box, his head's point and his height on screen (`on` false: not drawn). */
  readonly kidBox: { x0: number; y0: number; x1: number; y1: number; on: boolean; hx: number; hy: number; px: number };
  /** The same for the room's second keeper (the Battle Tower's seal). */
  readonly asideBox: { x0: number; y0: number; x1: number; y1: number; on: boolean; hx: number; hy: number; px: number };
  /** Where you came in through the door from the home's other room, or null: from the street. */
  readonly arrive: Sq | null;
  /** A light's middle on screen, as `litAt` last worked it out. */
  readonly lit: { x: number; y: number };

  /** (now) The box's size in CSS px and the canvas's pixels a CSS pixel; where the camera looks. */
  readonly W: number;
  readonly H: number;
  readonly DPR: number;
  readonly camX: number;
  readonly camY: number;
  /** (now) The intro's state (null: none, or still walking in), ms into it, and the boss's attack's frame (-1: not attacking). */
  readonly introNow: IntroNow | null;
  readonly introT: number;
  readonly attackFrame: number;
  /** (now) The camera follows you (not looked away from you by a drag). */
  readonly following: boolean;

  /** The square (c, r)'s middle on screen, into `out` (the room's `pt` unless given); false: behind the camera. */
  P(c: number, r: number, out?: Pt): boolean;
  /** How far you, or the boss, stand from your square's middle now (onto a mark's middle; the intro's hop back), squares. */
  youOx(now: number): number;
  youOy(now: number): number;
  bossOx(now: number): number;
  bossOy(now: number): number;
  /** The town's two shadows under a boss, `w` wide at most (after `P` at his foot). */
  drawShadows(x: number, y: number, w: number): void;
  /** A soft round glow of a color, made once. */
  glow(color: string): HTMLCanvasElement;
  /** A light's middle `lx`, `ly` (its piece's pixels) on screen, its piece standing at `u` (after `P` at its foot): into `lit`. */
  litAt(u: Up, lx: number, ly: number): void;
  /** The room's own glows (its pools and halos). */
  drawGlows(now: number): void;
  /** A room piece's frame index on the room's clock. */
  frameIdx(name: string, t: number): number;
  /** A textured triangle (a picture's part onto three screen points). */
  tri(img: CanvasImageSource, sx: number, sy: number, sw: number, sh: number, u0: number, v0: number, u1: number, v1: number, u2: number, v2: number, x0: number, y0: number, x1: number, y1: number, x2: number, y2: number): void;
  /** A picture's part laid flat on the floor's squares from (c0, r0), `nc` by `nr`, in blocks of `B` squares. */
  flat(img: HTMLCanvasElement, sx: number, sy: number, c0: number, r0: number, nc: number, nr: number, B: number): void;
  /** A line in the town's speech bubble over a head at (ax, ay), sized for a speaker `px` tall. */
  drawBubble(text: string, ax: number, ay: number, px: number): void;
  /** The next free figure of this frame's list (to fill: `Object.assign`), or null: the list is full. */
  fig(): SheetFig | null;
  /** The list is full: `fig()` would give none. */
  figsFull(): boolean;
  /** (Tests) The figures of the list as the last frame filled it. */
  figsDrawn(): SheetFig[];
  /** A canvas the room draws from was drawn on again: its pixels are sent to the GPU again. */
  touch(img: CanvasImageSource): void;
  /** The camera's lens over the plain camera this frame: `mag` times nearer, the picture moved `oy` px down (camera.ts setView). */
  setLens(mag: number, oy: number): void;
  /** The scene has walked you out through the door to the home's other room: what was begun here goes on there. */
  walkedOut(): void;
  /** The room's own way from `from` to `to`, or null: none. */
  findPath(from: Sq, to: Sq): Sq[] | null;
  /** How tall the Shopkeeper is drawn, in squares (his sheet's whole frame). */
  readonly kidSquares: number;
  /** Your destination's ring on the floor (a tap's square), while it shows. */
  readonly dest: { c: number; r: number; on: boolean };
  /** (now, and to set) Where you're waiting to go while something of the scene's is in your way (a tap's square), or null. */
  waitFor: Sq | null;
  /** Someone stands on the square, or is stepping onto it: you, or the boss walking in with you. */
  figureOn(c: number, r: number): boolean;
  /** (Tests, a room with a second level) Your figure as drawn in each of the last frames; cleared with `clear`. */
  youTrail(clear: boolean): { x: number; y: number; up: number; sy: number; z: number; t: number }[];
}

/** A figure of an intro's own this frame: drawn at its row (`z`, squares) among the room's pieces, far to near. */
export interface IntroFig {
  z: number;
  draw: (now: number) => void;
}

/**
 * A boss's own intro's part in its room (as `RoomFx` is a scene's): what it does at each place in the room's frame. Made once as the
 * challenge's room starts (`LoadedIntro.fx`, from the room's kit). Every member is optional; an intro as data (shops/timeline.ts)
 * and the default intro have none.
 */
export interface IntroFx {
  /** A frame on, once you're both on your marks: `t` ms into the intro. */
  step?: (now: number, t: number) => void;
  /** The frame's drawing begins. */
  begin?: () => void;
  /** A room piece it stands in for now: the room doesn't draw it. */
  hides?: (name: string) => boolean;
  /** A room piece drawn as another of the room's pieces now, or null: as laid out. */
  swap?: (name: string) => string | null;
  /** A room piece's own picture now, or null: the room's. */
  piece?: (u: Up, now: number) => HTMLCanvasElement | null;
  /** A room piece was just drawn: its picture's corner on screen, `s` px a pixel, its width in pixels, mirrored or not, how solid. */
  drawn?: (u: Up, x: number, y: number, s: number, w: number, flip: boolean, a: number) => void;
  /** A room light's strength now (1: as the room has it), its piece `u`. */
  light?: (u: Up) => number;
  /** It draws the room's glows itself, in `over` (with its dark): the room doesn't draw them under the pieces. */
  holdsGlows?: boolean;
  /** Laid flat on the floor, under everything that stands. */
  floor?: (now: number) => void;
  /** Its table stands from the walk in, before you're on your marks. */
  fromWalkIn?: boolean;
  /** The set between you in place of the room's table and stools, each by its row; null: the room's table and stools. */
  set?: (now: number) => readonly IntroFig[] | null;
  /** The table between you, drawn its own way, at the table's row. None: the room's table. */
  center?: (now: number) => void;
  /** Its own figures this frame, put in the room's list (`RoomKit.fig`). */
  collect?: (now: number) => void;
  /** The boss drawn its own way now; false: the room draws his town figure (or his attack). */
  boss?: (now: number) => boolean;
  /** Drawn at your mark just before you are; and how high you stand on it now (the room's px). */
  underYou?: () => void;
  youUp?: () => number;
  /** How far your plain pawn is tinted now (0 none), and how solid your tag is (1 whole). */
  youTint?: () => number;
  youTag?: () => number;
  /** Drawn over the whole room, before the room's scene's own and the tags. */
  over?: (now: number) => void;
  /** Its own speech bubbles, with the room's tags and bubbles. */
  labels?: (now: number) => void;
  /** The room stops drawing once the intro is done (its last frame is what the boss's transition takes). */
  stopsWhenDone?: boolean;
  /** (Tests) Its own part of `__shopIntro()`: one of `INTRO_HOOK_NONE`'s keys. */
  hook?: () => Record<string, unknown>;
}
/** Makes an intro's part for a room (shops/intro-fx/<boss>.ts), from the room's kit. */
export type IntroFxMake = (R: RoomKit) => IntroFx;

/** (Tests) `__shopIntro()`'s keys for the bosses' own intros, each null unless that intro is playing (its `IntroFx.hook`). */
export const INTRO_HOOK_NONE: Readonly<Record<string, null>> = { ice: null, folio: null, dark: null, rope: null, crew: null, blitz: null };

/** A room's scene as its definition names it: the scene itself, or one made from the room's kit as the room starts. */
export type RoomScene = RoomFx | ((R: RoomKit) => RoomFx);
