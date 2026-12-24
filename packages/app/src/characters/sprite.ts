/**
 * Boss characters as code-drawn pixel art.
 *
 * A character is a palette, a set of parts (small pixel grids, one character per pixel, each character a palette
 * key) and animations. A frame stacks parts back to front at whole-pixel positions; a part can be rotated by quarter
 * turns, mirrored, or rippled (a cape or a plume: each row or column slides by whole pixels, more toward its free
 * end). Every part gets a 1-pixel dark outline of its own, so a part in front of another is always cut out from it,
 * however the parts move. Nothing is ever smoothed: frames are drawn on the grid and scaled up with nearest-neighbor.
 *
 * Frames carry `cue`s (sound and game hooks: "thrust", "impact") that fire when the frame shows, and recolors are
 * palette swaps (a whole look, or one frame's flash).
 */

import { drawings } from "./drawn.ts";
import { LEAD, glassCloth, glazed } from "./stained-glass.ts";

/** Rows of pixels; each character is a palette key. `.` and space are transparent. */
export type Grid = readonly string[];

export interface Part {
  grid: Grid;
  /** Draw the 1-pixel outline around this part (default true). Glows and effects turn it off. */
  outline?: boolean;
}

/** A ripple: each row (or column) of a part slides sideways (or up and down) by whole pixels. */
export interface Wave {
  along: "rows" | "cols";
  /** The largest slide, in pixels, at the free end. */
  amp: number;
  /** Wavelength in pixels along the part. */
  len: number;
  /** Phase in radians; animate it to make the ripple travel. */
  phase: number;
  /** The pinned end, which never moves (rows: top or bottom; cols: left or right). */
  pin: "top" | "bottom" | "left" | "right";
}

export interface Layer {
  part: string;
  /** Top-left of the part's pixels (not its outline) on the frame. */
  x: number;
  y: number;
  /** Quarter turns clockwise. */
  rot?: 0 | 1 | 2 | 3;
  flipX?: boolean;
  wave?: Wave;
}

/** A loose pixel drawn on top, without an outline: a spark, a speck of dust, a chip of stone. */
export type Speck = readonly [x: number, y: number, key: string];

export interface Frame {
  layers: readonly Layer[];
  ms: number;
  /** A sound or game hook fired when this frame shows ("thrust", "impact", "step"). */
  cue?: string;
  /** Moves the whole picture (a hit's shudder). */
  shake?: readonly [number, number];
  /** Palette changes for this frame only (an eye flash, a pulsing glow). */
  pal?: Readonly<Record<string, string>>;
  specks?: readonly Speck[];
}

export interface Anim {
  frames: readonly Frame[];
  loop: boolean;
}

export interface Character {
  id: string;
  name: string;
  /** Frame size in pixels. */
  w: number;
  h: number;
  /** Where the character stands (the ground between its feet), in frame pixels: for placing it on screen. */
  foot: readonly [number, number];
  /** Palette: key -> #rrggbb (or #rrggbbaa, see-through). `k` is the outline color and must be present. */
  palette: Readonly<Record<string, string>>;
  /** A faint 1-pixel backlight around the whole silhouette, so a dark boss still reads on the dark ground. */
  halo?: string;
  /** Named recolors (palette changes) for whole looks: "frozen", "enraged". One with panes on its cloth has keys of two characters: stained-glass.ts. */
  looks?: Readonly<Record<string, Readonly<Record<string, string>>>>;
  /**
   * A recolor that changes from battle to battle (Hollow's lights), read as frames are drawn: whatever draws and
   * caches frames passes it to renderFrame (`swap`) and keys its cache by its id. Null: the palette as it is.
   */
  swap?: () => Swap | null;
  parts: Readonly<Record<string, Part>>;
  anims: Readonly<Record<string, Anim>>;
  /**
   * Drawn mirrored, pixel for pixel (the sprite kit's facing: sprite-kit.ts `facingAs`, which also mirrors `foot`). Its layers and
   * specks stay as the art has them; only the finished picture is turned round.
   */
  mirror?: boolean;
  /**
   * Parts with writing on them (Big Boy's shirt's "BIG BOY"): drawn mirrored, the character draws each of these unmirrored where it
   * stands, so it still reads (sprite-kit.ts `turned`).
   */
  reads?: readonly string[];
  /**
   * A boss's drawing (every boss's and the God King's, and every copy of one made by spreading it: his attack on a king, his intro, his
   * town figure, a bar's cut): its own ground shadow's layers (`isGroundShadow`) are never drawn, wherever and however it's drawn
   * (`frameKeys`, which every drawing of a frame goes through). Each place draws its own ground under a boss: the select's platform, the
   * town's and the rooms' soft shadows, nothing on the plain page beside the board (Eric, Dec 4: "they don't need these black shadows";
   * Dec 13, the Stranger out of the tower's elevator: "a pure black shadow that's drawn underneath him"). Shadows drawn as loose specks
   * stay: they mark where a boss dropping in from above will land (attack-frame.ts `groundShadow`).
   * docs/decisions/2026-12-13-no-boss-black-shadow.md.
   */
  boss?: true;
}

/**
 * A recolor by color, key by key: for each palette key, a map from a color (`#rrggbb`, lower case) to the one it
 * becomes. It applies to the key's final color (after the palette, the look and the frame's own changes), keeping its
 * alpha, so a frame that puts a key out, dims it or flashes it still does. `id` names it for the caches of drawn frames.
 * Hollow's lights use it: each bulb has keys of its own, drawn in a default color and swapped to the battle's
 * (lights.ts).
 */
export interface Swap {
  id: string;
  keys: Readonly<Record<string, Readonly<Record<string, string>>>>;
}

const OUTLINE = "k";
const HALO = "@";

type Cells = (string | null)[][];

// (Plain loops, no callbacks a pixel, here and in `ring` and `frameKeys`: Nov 10, phone load 3, the town's first frame composed its
// buildings through them. The same pixels.)
function toCells(grid: Grid): Cells {
  let w = 0;
  for (const r of grid) if (r.length > w) w = r.length;
  const out: Cells = new Array(grid.length);
  for (let y = 0; y < grid.length; y++) {
    const row = grid[y]!;
    const cells = new Array<string | null>(w);
    for (let x = 0; x < w; x++) {
      const c = x < row.length ? row[x]! : ".";
      // ("." and " " mean nothing here.)
      cells[x] = c === "." || c === " " ? null : c;
    }
    out[y] = cells;
  }
  return out;
}

function rotate(cells: Cells, quarter: number): Cells {
  let out = cells;
  for (let q = 0; q < ((quarter % 4) + 4) % 4; q++) {
    const h = out.length;
    const w = out[0]?.length ?? 0;
    const src = out;
    out = Array.from({ length: w }, (_, y) => Array.from({ length: h }, (_, x) => src[h - 1 - x]![y]!));
  }
  return out;
}

/** The slide for position `i` of `n` along a ripple. */
function waveShift(wave: Wave, i: number, n: number): number {
  const t = n <= 1 ? 1 : i / (n - 1);
  const weight = wave.pin === "top" || wave.pin === "left" ? t : 1 - t;
  return Math.round(wave.amp * weight * Math.sin(wave.phase + (2 * Math.PI * i) / wave.len));
}

/** Applies a ripple. The part grows by `amp` on each side so nothing is cut off; returns the cells and that margin. */
function ripple(cells: Cells, wave: Wave): { cells: Cells; pad: number } {
  const pad = Math.ceil(Math.abs(wave.amp));
  const h = cells.length;
  const w = cells[0]?.length ?? 0;
  const out: Cells = Array.from({ length: h + 2 * pad }, () => Array<string | null>(w + 2 * pad).fill(null));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const c = cells[y]![x];
      if (!c) continue;
      const dx = wave.along === "rows" ? waveShift(wave, y, h) : 0;
      const dy = wave.along === "cols" ? waveShift(wave, x, w) : 0;
      out[y + pad + dy]![x + pad + dx] = c;
    }
  }
  return { cells: out, pad };
}

const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

/** Rings the filled cells with `key` (4-neighbor), growing the part by one pixel each side. */
function ring(cells: Cells, key: string): Cells {
  const h = cells.length;
  const w = cells[0]?.length ?? 0;
  const out: Cells = new Array(h + 2);
  for (let y = 0; y < h + 2; y++) {
    const up = cells[y - 2];
    const at = cells[y - 1];
    const down = cells[y];
    const row = new Array<string | null>(w + 2);
    for (let x = 0; x < w + 2; x++) {
      const c = at?.[x - 1] ?? null;
      // (Empty with a filled 4-neighbor: the ring.)
      row[x] = c ?? (at?.[x] || at?.[x - 2] || down?.[x - 1] || up?.[x - 1] ? key : null);
    }
    out[y] = row;
  }
  return out;
}

/**
 * A part as a layer draws it: turned, mirrored, rippled and outlined, and how far that moves its top-left. The same
 * part drawn the same way in many frames is worked out once (frames are drawn as they first show, during play, and
 * redoing every part's outline for every frame made a big effect like the blizzard stutter on a phone). Read only.
 */
const placings = drawings<Part, Map<string, { cells: Cells; dx: number; dy: number }>>();
function placed(id: string, part: Part, layer: Layer, glass: ReadonlySet<string> | null = null): { cells: Cells; dx: number; dy: number } {
  const own = placings(id);
  let byWay = own.get(part);
  if (!byWay) own.set(part, (byWay = new Map()));
  const way = `${layer.flipX ? 1 : 0}|${layer.rot ?? 0}|${layer.wave ? JSON.stringify(layer.wave) : ""}${glass ? "|glass" : ""}`;
  let done = byWay.get(way);
  if (done) return done;
  let cells = toCells(part.grid);
  if (glass) cells = glazed(cells, layer.part, glass);
  if (layer.flipX) cells = cells.map((r) => [...r].reverse());
  if (layer.rot) cells = rotate(cells, layer.rot);
  let dx = 0;
  let dy = 0;
  if (layer.wave) {
    const r = ripple(cells, layer.wave);
    cells = r.cells;
    dx -= r.pad;
    dy -= r.pad;
  }
  if (part.outline !== false) {
    cells = ring(cells, OUTLINE);
    dx -= 1;
    dy -= 1;
  }
  byWay.set(way, (done = { cells, dx, dy }));
  return done;
}

/**
 * A figure's ground shadow: a part named for it ("shadow", "shadow:50", Don Dough's "zshadow:stand", Moo's "shadowSmall") and drawn
 * without an outline. Every boss's drawing names its own so (a test walks them: test/stand-on-page.test.ts). A boss's (`Character.boss`)
 * is never drawn (`frameKeys`).
 */
export const isGroundShadow = (ch: Character, part: string): boolean => /shadow/i.test(part) && ch.parts[part]?.outline === false;

/** A frame as palette keys (null = transparent), before colors; `glass`: the cloth keys cut into panes (stained-glass.ts). */
export function frameKeys(ch: Character, frame: Frame, glass: ReadonlySet<string> | null = null): Cells {
  const W = ch.w;
  const H = ch.h;
  const canvas: Cells = Array.from({ length: H }, () => new Array<string | null>(W).fill(null));
  // Pixels of outlined parts: the halo rings these only, not a ground shadow or a glow (kept only for a halo).
  const solid = ch.halo ? Array.from({ length: H }, () => new Array<boolean>(W).fill(false)) : null;
  const [sx, sy] = frame.shake ?? [0, 0];
  for (const layer of frame.layers) {
    const part = ch.parts[layer.part];
    if (!part) throw new Error(`${ch.id}: no part "${layer.part}"`);
    // (A boss's own ground shadow: never drawn, here where every drawing of a frame is made. See `Character.boss`.)
    if (ch.boss && isGroundShadow(ch, layer.part)) continue;
    // (Writing drawn mirrored: its own pixels turned back where it stands, so the whole picture's mirror leaves it reading.)
    const { cells, dx, dy } = placed(ch.id, part, ch.mirror && ch.reads?.includes(layer.part) ? { ...layer, flipX: !layer.flipX } : layer, glass);
    const outlined = part.outline !== false;
    const ox = layer.x + dx + sx;
    const oy = layer.y + dy + sy;
    for (let y = 0; y < cells.length; y++) {
      const Y = oy + y;
      if (Y < 0 || Y >= H) continue;
      const row = cells[y]!;
      const to = canvas[Y]!;
      const so = solid?.[Y];
      for (let x = 0; x < row.length; x++) {
        const c = row[x];
        const X = ox + x;
        if (!c || X < 0 || X >= W) continue;
        to[X] = c;
        if (so) so[X] = outlined;
      }
    }
  }
  let out = canvas;
  if (ch.halo) {
    out = canvas.map((row, y) =>
      row.map((c, x) => c ?? (N4.some(([dx, dy]) => solid![y + dy]?.[x + dx]) ? HALO : null)),
    );
  }
  for (const [x, y, k] of frame.specks ?? []) {
    const X = x + sx;
    const Y = y + sy;
    if (X >= 0 && Y >= 0 && X < ch.w && Y < ch.h) out[Y]![X] = k;
  }
  if (ch.mirror) for (const row of out) row.reverse();
  return out;
}

/** `#rrggbb`, or `#rrggbbaa` for a see-through color (ice over a piece, a cloud): [r, g, b, a]. */
function hex(c: string): [number, number, number, number] {
  const s = c.replace("#", "");
  const n = parseInt(s.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, s.length === 8 ? parseInt(s.slice(6), 16) : 255];
}

/**
 * Draws one frame as RGBA pixels (ImageData-shaped): `bg` fills the empty pixels (transparent if left out);
 * `look` picks a recolor; `swap` swaps colors key by key after everything else (Hollow's lights: see Swap).
 */
export function renderFrame(ch: Character, frame: Frame, opts: { bg?: string; look?: string; swap?: Swap | null } = {}): { w: number; h: number; data: Uint8ClampedArray } {
  const look = opts.look ? ch.looks?.[opts.look] : undefined;
  const pal: Record<string, string> = { ...ch.palette, ...look, ...frame.pal };
  const glass = glassCloth(look);
  // (A frame that recolors the cloth, a blow's flash, recolors every pane of it.)
  if (glass) for (const [k, c] of Object.entries(frame.pal ?? {})) if (glass.has(k)) for (let p = 0; p <= LEAD; p++) pal[`${k}${p}`] = c;
  if (ch.halo) pal[HALO] = ch.halo;
  for (const [k, to] of Object.entries(opts.swap?.keys ?? {})) {
    const c = pal[k];
    const swapped = c ? to[c.slice(0, 7).toLowerCase()] : undefined;
    if (swapped) pal[k] = swapped + c!.slice(7);
  }
  const keys = frameKeys(ch, frame, glass);
  const data = new Uint8ClampedArray(ch.w * ch.h * 4);
  const bg = opts.bg ? hex(opts.bg) : null;
  // Each palette key's pixel, worked out once per frame rather than once per pixel: [r, g, b, a], or null (left empty).
  const pixels = new Map<string | null, readonly number[] | null>();
  const pixelOf = (k: string | null): readonly number[] | null => {
    let px = pixels.get(k);
    if (px !== undefined) return px;
    const colour = k ? pal[k] : undefined;
    if (k && !colour) throw new Error(`${ch.id}: no color for "${k}"`);
    const c = colour ? hex(colour) : null;
    const rgb = c && bg && c[3] < 255 ? ([0, 1, 2].map((j) => Math.round(c[j]! * (c[3] / 255) + bg[j]! * (1 - c[3] / 255))) as number[]) : (c ?? bg);
    // A see-through color keeps its alpha, unless it was laid over `bg`.
    px = rgb ? [rgb[0]!, rgb[1]!, rgb[2]!, c && !bg ? c[3] : 255] : null;
    pixels.set(k, px);
    return px;
  };
  for (let y = 0; y < keys.length; y++) {
    const row = keys[y]!;
    for (let x = 0; x < row.length; x++) {
      const px = pixelOf(row[x] ?? null);
      if (!px) continue;
      const i = (y * ch.w + x) * 4;
      data[i] = px[0]!;
      data[i + 1] = px[1]!;
      data[i + 2] = px[2]!;
      data[i + 3] = px[3]!;
    }
  }
  return { w: ch.w, h: ch.h, data };
}

/** A part's size in pixels as a layer draws it (after its own quarter turns, before any ripple or outline). */
export function partSize(part: Part, rot = 0): [number, number] {
  const w = Math.max(0, ...part.grid.map((r) => r.length));
  const h = part.grid.length;
  return rot % 2 ? [h, w] : [w, h];
}

/**
 * The same picture lying on its side (a fallen figure): every layer and speck turned a quarter about the pixel
 * corner (cx, cy), the head to the left (counter-clockwise) or to the right. Each part turns with its own quarter
 * turns, so its outline stays right. Ripples are dropped (cloth lies still).
 */
export function lieDown(
  parts: Readonly<Record<string, Part>>,
  frame: { layers: readonly Layer[]; specks?: readonly Speck[] },
  cx: number,
  cy: number,
  head: "left" | "right" = "left",
): { layers: Layer[]; specks: Speck[] } {
  const layers = frame.layers.map((l): Layer => {
    const part = parts[l.part];
    if (!part) throw new Error(`no part "${l.part}"`);
    const [w, h] = partSize(part, l.rot ?? 0);
    const left = head === "left";
    return {
      part: l.part,
      flipX: l.flipX,
      x: left ? cx + l.y - cy : cx + cy - l.y - h,
      y: left ? cy + cx - l.x - w : cy + l.x - cx,
      rot: (((l.rot ?? 0) + (left ? 3 : 1)) % 4) as 0 | 1 | 2 | 3,
    };
  });
  const specks = (frame.specks ?? []).map(([x, y, k]): Speck => (head === "left" ? [cx + y - cy, cy + cx - x - 1, k] : [cx + cy - y - 1, cy + x - cx, k]));
  return { layers, specks };
}

/**
 * An animation made the first time it's read (its `frames` or `loop`), not when the app loads: a page then builds only
 * the bosses it shows (Nov 10: every boss's poses cost about 1.4 s of a fast core on every load). Every boss wraps its
 * top-level animations in it; the art comes out the same, pixel for pixel.
 */
let animsMadeSoFar = 0;
/** How many lazy animations have been made so far (a unit test checks the app's load makes none). */
export const animsMade = (): number => animsMadeSoFar;
export function lazyAnim(make: () => Anim): Anim {
  let made: Anim | undefined;
  const get = () => (made ??= (animsMadeSoFar++, make()));
  return {
    get loop() {
      return get().loop;
    },
    get frames() {
      return get().frames;
    },
  };
}

/**
 * A looping animation played once, its cues and all: a boss's `victory` (Dec 17), whose kit then rests him in `silentLoop` of the same
 * frames (`loops.victory`). A loop with cues would replay its sounds and haptics every cycle for as long as he's shown winning.
 */
export const cuedOnce = (a: Anim): Anim => ({
  get loop() {
    return false;
  },
  get frames() {
    return a.frames;
  },
});
/** The same frames looping with no cues (`cuedOnce`'s rest): a frame without a cue is the same object, so nothing is drawn twice. */
export const silentLoop = (a: Anim): Anim =>
  lazyAnim(() => ({ loop: true, frames: a.frames.map((f) => (f.cue === undefined ? f : (({ cue: _, ...rest }) => rest)(f))) }));

/**
 * A table made the first time one of its fields is read (timings read from a boss's animations, which reading would
 * make): `lazyTable(() => ({ ... }))` in place of `(() => ({ ... }))()`, its uses unchanged.
 */
export function lazyTable<T extends object>(make: () => T): T {
  let t: T | undefined;
  const of = () => (t ??= make());
  return new Proxy({} as T, {
    get: (_, k) => Reflect.get(of(), k),
    has: (_, k) => Reflect.has(of(), k),
    ownKeys: () => Reflect.ownKeys(of()),
    getOwnPropertyDescriptor: (_, k) => {
      const d = Reflect.getOwnPropertyDescriptor(of(), k);
      return d && { ...d, configurable: true };
    },
  });
}

/**
 * lazyAnim for a file whose frames share what they make (a part cached by a rounded pose, a counter), so the frame made first
 * decides it. There, reading an animation makes the file's animations up to it, in the file's order, as the load did before (the
 * ones after it were made after it, so can't have changed it): the art comes out the same whichever the page shows first, and a
 * warm-up can still make them one at a time. `const lazyAnim = lazyAnimsTogether();` in that file. Its `first()` makes them
 * all: a pose builder another file uses calls it, so that file's frames come after the boss's own, as before.
 */
export function lazyAnimsTogether(): ((make: () => Anim) => Anim) & { first: () => void } {
  const makers: (() => Anim)[] = [];
  const made: Anim[] = [];
  let making = 0;
  const upTo = (i: number): Anim => {
    making++;
    try {
      while (made.length <= i) made.push((animsMadeSoFar++, makers[made.length]!()));
    } finally {
      making--;
    }
    return made[i]!;
  };
  // (Not while one of the file's own is being made: its pose builder is calling, and the rest come after.)
  const first = () => void (making === 0 && makers.length > made.length && upTo(makers.length - 1));
  const wrap = (make: () => Anim): Anim => {
    const i = makers.push(make) - 1;
    return {
      get loop() {
        return upTo(i).loop;
      },
      get frames() {
        return upTo(i).frames;
      },
    };
  };
  return Object.assign(wrap, { first });
}

/** A character's animations with every frame changed by `fn` (moved, cropped, a layer left out): each made when first read. */
export function mapFrames(anims: Readonly<Record<string, Anim>>, fn: (f: Frame) => Frame): Record<string, Anim> {
  return Object.fromEntries(Object.entries(anims).map(([k, a]) => [k, lazyAnim(() => ({ loop: a.loop, frames: a.frames.map(fn) }))]));
}

/**
 * Two parts records read as one, live: a part added to either later (one made the first time a lazy animation draws it)
 * is there too, where a copy (`{ ...a, ...b }`) would miss it. `a` wins a clash, as the later spread did.
 */
export function joinParts(a: Readonly<Record<string, Part>>, b: Readonly<Record<string, Part>>): Record<string, Part> {
  const has = (k: string | symbol) => k in a || k in b;
  return new Proxy({} as Record<string, Part>, {
    get: (_, k) => (typeof k === "string" ? (a[k] ?? b[k]) : undefined),
    has: (_, k) => has(k),
    ownKeys: () => [...new Set([...Object.keys(b), ...Object.keys(a)])],
    getOwnPropertyDescriptor: (_, k) => (typeof k === "string" && has(k) ? { enumerable: true, configurable: true, value: a[k] ?? b[k] } : undefined),
  });
}

/**
 * Parts made the first time they're drawn: a boss's dozens of poses (each limb painted from its points), or a hundred
 * night tiles, cost nothing when the app loads, only when a frame that uses them first shows. `add` registers a part's
 * maker by name (and returns the name, for a layer); `parts` reads like any parts record (listing it makes them all), and a
 * part set on it by hand is kept as set.
 */
export function lazyParts(): { parts: Record<string, Part>; add: (name: string, make: () => Part) => string } {
  const makers = new Map<string, () => Part>();
  const made = new Map<string, Part>();
  const get = (name: string): Part | undefined => {
    let p = made.get(name);
    if (!p) {
      const make = makers.get(name);
      if (!make) return undefined;
      made.set(name, (p = make()));
    }
    return p;
  };
  const parts = new Proxy({} as Record<string, Part>, {
    get: (_, k) => (typeof k === "string" ? get(k) : undefined),
    has: (_, k) => typeof k === "string" && makers.has(k),
    ownKeys: () => [...makers.keys()],
    // (An accessor, so listing the parts doesn't make them; reading one does.)
    getOwnPropertyDescriptor: (_, k) => (typeof k === "string" && makers.has(k) ? { enumerable: true, configurable: true, get: () => get(k) } : undefined),
    // A part set by hand (one already made, on first use) is kept as it is.
    set: (_, k, p: Part) => {
      if (typeof k !== "string") return false;
      made.set(k, p);
      makers.set(k, () => p);
      return true;
    },
  });
  return {
    parts,
    add: (name, make) => {
      if (!makers.has(name)) makers.set(name, make);
      return name;
    },
  };
}

/**
 * An animation made (reading its frames), and one step for each part its frames draw that `seen` hasn't had yet, which paints it
 * (a part through lazyParts paints the first time it's read). A battle's warm-up runs them in quiet slices, so his art is painted
 * while it loads, never the first time a pose shows. A part each, never an animation's at once: one of Folio's wings takes about
 * 35 ms on a fast core, his whole entrance 250 ms (Dec 11 review).
 */
export function partSteps(ch: Character, a: Anim, seen = new Set<string>()): (() => void)[] {
  const steps: (() => void)[] = [];
  for (const f of a.frames)
    for (const { part } of f.layers)
      if (!seen.has(part)) {
        seen.add(part);
        steps.push(() => void ch.parts[part]);
      }
  return steps;
}

/** A value made the first time it's asked for (a canvas, a part or a point that painting works out): `const x = onUse(() => ...)`, read as `x()`. */
export function onUse<T>(make: () => T): () => T {
  let made = false;
  let v: T;
  return () => {
    if (!made) {
      v = make();
      made = true;
    }
    return v;
  };
}

/** A parts record from makers, each part made the first time it's drawn: `partsOnUse({ name: () => part })` (lazyParts). */
export function partsOnUse(makers: Readonly<Record<string, () => Part>>): Record<string, Part> {
  const { parts, add } = lazyParts();
  for (const [name, make] of Object.entries(makers)) add(name, make);
  return parts;
}

/** An animation's length in ms. */
export const animLength = (a: Anim) => a.frames.reduce((s, f) => s + f.ms, 0);

/** When a cue fires in an animation, in ms from its start (the start of its first frame with that cue), or null. */
export function cueAt(a: Anim, cue: string): number | null {
  let t = 0;
  for (const f of a.frames) {
    if (f.cue === cue) return t;
    t += f.ms;
  }
  return null;
}
