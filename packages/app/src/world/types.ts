/**
 * The world engine's data (Dec 6, docs/decisions/2026-12-06-world-engine.md). A world is data: a ground, blocks, sprites, figures,
 * lights and weather. Nothing in `world/` knows about the town: the town is the first world (`town/world-town.ts`); a full-size map
 * or a dungeon is other data.
 *
 * Coordinates: x east, y north, z up, in squares. A square (c, r) covers [c - 0.5, c + 0.5] x [r - 0.5, r + 0.5].
 */

/** A point on the ground. */
export type P2 = readonly [x: number, y: number];
/** A point in the world. */
export type P3 = readonly [x: number, y: number, z: number];
/** A color, 0xRRGGBB. */
export type Color = number;

/** A picture: a rectangle of texels on an atlas page. */
export interface Pic {
  page: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A picture that moves: its frames (the first is the thing's own `pic`) and how long each shows (ms). They loop. */
export interface Frames {
  pics: readonly Pic[];
  ms: readonly number[];
}

/** A light drawn over a wall or a sprite at dusk and night: a piece of a glow picture at (x, y) in its wall's or sprite's own pixels. */
export interface Glow {
  pic: Pic;
  /** Where its top left stands in its wall's or sprite's picture (px), and the size it's drawn there (px). */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Its color (the light it casts on the ground, its soft glow in the air). None: the game's warm light. */
  tone?: Color;
  /** It sways like a candle's flame. */
  flicker?: boolean;
  /**
   * A light of its own (a lamp, a lantern, a torch, a candle, a door's lamp): it has its soft glow in the air (`Look.halo`). Unset: a
   * window, lit from inside, with no glow in the air. A world shows only the windows it wants lit (Eric, Dec 7: "a couple windows in a
   * couple of the buildings lit is plenty"): a window it leaves dark simply isn't among its wall's glows.
   */
  light?: boolean;
}

/** A wall: an upright rectangle from `from` to `to` (left to right, seen from outside), `h` squares tall; its picture, or (null) plain. */
export interface WallArt {
  pic: Pic | null;
  from: P2;
  to: P2;
  h: number;
  /** How much of its color it keeps (1: all; a side turned from the sun is darker). */
  shade?: number;
  /** Its picture's pixels a square (for its glows' places). */
  px?: number;
  glows?: readonly Glow[];
  /** Its picture moves (a flag, a chimney's smoke). */
  frames?: Frames;
  /** Its picture is mirrored left to right (a side wall wearing the opposite side's picture). */
  flip?: boolean;
}

/** A roof face: a flat polygon (3 to 5 corners, counter-clockwise seen from outside), a texel of its page for each corner. */
export interface RoofFace {
  pts: readonly P3[];
  page: number;
  uv: readonly P2[];
  shade?: number;
  /** How level it is (its normal's upward part, 0 to 1): snow lies on it by that much. 1 unless said. */
  up?: number;
}

/**
 * A block: a closed box. Its body's footprint runs counter-clockwise seen from above, and wall `i` stands on the edge from `foot[i]`
 * to `foot[i + 1]`. A wall is a picture (which may be wider or taller than its edge: a fence, a gable) or null: a plain wall in the
 * block's `plain` color, as tall as the body.
 *
 * `fill` (on unless set false): the block is solid. It gets a floor and a lid, and its inside shows one flat color, so a block the
 * camera cuts through reads as a solid, never as loose walls. Off: an open thing (a pen, a paddock): its walls show from both sides.
 */
export interface Block {
  id: string;
  foot: readonly P2[];
  /** The body's height (squares): its plain walls and its lid reach it. */
  height: number;
  walls: readonly (WallArt | null)[];
  roof: readonly RoofFace[];
  /** Pictures standing with it that aren't on an edge (an open pen's inner back wall). Drawn from both sides. */
  extras?: readonly WallArt[];
  fill?: boolean;
  fillColor?: Color;
  plain?: Color;
  /** Never left out on the near side (a low hedge you see over; a great ring you never stand behind). */
  stays?: boolean;
  /** Snow lies on its walls' tops while it snows (a town wall, the Colosseum's ring): where a wall's texel has clear above it. */
  caps?: boolean;
}

/** A thing standing still (a tree, a lamp): a picture on an upright rectangle that faces the camera, its foot at (x, y). */
export interface Sprite {
  x: number;
  y: number;
  /** Its size (squares) and where its foot is in it (0 to 1 from its left, 0 to 1 from its top). */
  w: number;
  h: number;
  ax: number;
  ay: number;
  pic: Pic;
  /** Left out while it stands between the camera and the focus (a tree in front of you). */
  cut?: boolean;
  /**
   * Its picture is opaque in every pixel (the solid middle of a tree's crown): drawn with no alpha test, so the depth test can drop its
   * hidden pixels before they're shaded (a shader that may discard a pixel loses that on most GPUs). Never see-through, never soft.
   */
  solid?: boolean;
  glows?: readonly Glow[];
  /** Its picture's pixels a square (for its glows' places). */
  px?: number;
  /** Its picture moves (a fountain's water). */
  frames?: Frames;
}

/** The ground: `w` x `d` squares. `kind[r * w + c]` picks a square's pair of colors; light and dark alternate like a board. */
export interface Ground {
  w: number;
  d: number;
  kind: Uint8Array;
  /** Each kind's light and dark color and its seam's darkening (0 to 1: 1 is no seam). */
  colors: readonly { light: Color; dark: Color; seam: number }[];
  /** The color past its north and south edges. */
  beyond: Color;
  /** It wraps east-west: walking off the east edge comes in at the west. */
  wrapX: boolean;
}

/** A world. */
export interface WorldData {
  ground: Ground;
  blocks: readonly Block[];
  sprites: readonly Sprite[];
  /** Squares a side of a chunk: static geometry is merged and culled a chunk at a time. */
  chunk: number;
  /** Every block's inside color unless it has its own. */
  fillColor: Color;
}

/** An atlas page: its pixels and size. */
export interface Page {
  img: TexImageSource;
  w: number;
  h: number;
}

/** The hour's look. */
export interface Light {
  /** The sky's colors from its top to the horizon, and where each stops (0 top, 1 horizon). */
  sky: readonly Color[];
  stops: readonly number[];
  /** The tint over the world: its color and strength (0: none). */
  tint: Color;
  tintA: number;
  /** How strongly the lights shine (0 off, 1 night). */
  glow: number;
  /**
   * The fog, by how far a thing stands from the focus (squares): none nearer than `fogNear`, and the world ends at `fogFar` (the
   * ground stops there; what stands there is gone). Across the view a square counts as `1 / fogWide` of one (the world reaches
   * farther to the sides). `haze`: a light fade with distance ahead before the fog (0: none).
   */
  fogNear: number;
  fogFar: number;
  fogWide: number;
  haze: number;
  /** With `Look.sun`: what a wall turned to the sun is multiplied by, and one turned away (r, g, b; 1s unless given). */
  lit?: readonly [number, number, number];
  shade?: readonly [number, number, number];
}

/** How the lights' pools are made (`lightmap.ts`). */
export interface PoolSet {
  /** Texels a square. */
  texels: number;
  /** A pool on the ground reaches this many times its glow's half width, at this strength. */
  lampReach: number;
  lampK: number;
  /** The same for a pool drawn in front of a wall (an open door's). */
  doorReach: number;
  doorK: number;
  /** A window lights the ground this far round the spot under it (squares), at this strength at ground level, none from this high up. */
  windowReach: number;
  windowK: number;
  windowTop: number;
  /** A glow with no tone of its own shines in this color. */
  color: Color;
  /** How strongly the pools light what they fall on, and the heights (squares) a wall's light fades out between. */
  strength: number;
  wallFrom: number;
  wallTo: number;
}

/**
 * The look pass's switches (Dec 7; Eric: "make it look a bit nicer and feel like the animation, the lighting"): each on its own, so
 * any can be dropped. All off (`NO_LOOK`): the engine draws as it did before them.
 */
export interface Look {
  /** Lamps and lit windows light the ground, the walls near them and whoever stands there (`lightmap.ts`); null: off. */
  pools: PoolSet | null;
  /** A light's soft glow in the air round it (`Glow.light`; never a window's): how far out it reaches (squares) and how strong; null: off. */
  halo: { reach: number; strength: number } | null;
  /** The lights marked `flicker` sway: how deep (0 to 1) and how slow (ms a sway); null: steady. */
  flicker: { depth: number; ms: number } | null;
  /** The hour's colors (sky, tint, haze, the lights' strength) ease to a new setting over about this many seconds (0: at once). */
  easeS: number;
  /**
   * The way to the sun on the ground (east, north; a unit vector), for the hour's two lights (`Light.lit`, `Light.shade`): a wall
   * turned that way takes the first, one turned away the second. Null: every wall the same.
   */
  sun: P2 | null;
}
export const NO_LOOK: Look = { pools: null, halo: null, flicker: null, easeS: 0, sun: null };
