/**
 * The world engine's static geometry, worked out once as a world loads (pure: no Three.js, no DOM).
 *
 * `meshes`: every block's walls, roof and lid, every sprite and every glow as triangles: the blocks one mesh a chunk, the sprites
 * and the lights one mesh a kind. The engine uploads them once; a frame changes none of it.
 *
 * A block is whole or not there. Every block has all its walls, each turned outward, so any block can be left out on its own (the
 * engine leaves out the ones across the line of sight, `nearSide`) and its neighbors still stand closed. A wall between two
 * touching blocks is never seen while both stand: it faces into its neighbor, and the depth buffer drops it.
 */
import { POOL_UNDER, glowOnSprite, glowOnWall } from "./lightmap.ts";
import { NO_LOOK, type Block, type Color, type Frames, type Glow, type Look, type P2, type Page, type Pic, type Sprite, type WallArt, type WorldData } from "./types.ts";

/** A rectangle of a wall: `s0` to `s1` squares along it from its left end, `z0` to `z1` squares up. */
export interface Rect {
  s0: number;
  s1: number;
  z0: number;
  z1: number;
}

/** Wall `i` of a block: where it stands (left to right seen from outside) and how tall it is. */
export function wallOf(b: Block, i: number): { from: P2; to: P2; h: number } {
  const art = b.walls[i];
  if (art) return art;
  return { from: b.foot[i]!, to: b.foot[(i + 1) % b.foot.length]!, h: b.height };
}

const filled = (b: Block): boolean => b.fill !== false;

/**
 * The atlas: every page laid out on the layers of one texture array (`W` x `H` texels a layer), so the whole world draws from one
 * texture and a chunk is one draw whatever pages its pictures are on. `at[page]`: the layer a page is on, and where on it (its left
 * and top).
 */
export interface Atlas {
  W: number;
  H: number;
  layers: number;
  at: readonly { layer: number; x: number; y: number }[];
}
/**
 * Lays the pages out on layers in shelves: the tallest first, each beside the last on the first shelf with room (as tall as it, with
 * room across), else on a new shelf under the others on the first layer with room down, else on a new layer. A narrow page then
 * sits beside another rather than alone across a layer's width.
 */
export function packAtlas(pages: readonly Pick<Page, "w" | "h">[], minH = 1024): Atlas {
  const W = Math.max(1, ...pages.map((p) => p.w));
  const H = Math.max(minH, ...pages.map((p) => p.h));
  /** Each layer's shelves (top, height, how much across is taken) and how far down they reach. */
  const layers: { shelves: { y: number; h: number; x: number }[]; down: number }[] = [];
  const at: { layer: number; x: number; y: number }[] = pages.map(() => ({ layer: 0, x: 0, y: 0 }));
  const order = pages.map((_, i) => i).sort((a, b) => pages[b]!.h - pages[a]!.h || a - b);
  for (const i of order) {
    const { w, h } = pages[i]!;
    let placed = false;
    for (let li = 0; li < layers.length && !placed; li++) {
      const L = layers[li]!;
      const shelf = L.shelves.find((sh) => sh.h >= h && sh.x + w <= W);
      if (shelf) {
        at[i] = { layer: li, x: shelf.x, y: shelf.y };
        shelf.x += w;
        placed = true;
      } else if (L.down + h <= H) {
        L.shelves.push({ y: L.down, h, x: w });
        at[i] = { layer: li, x: 0, y: L.down };
        L.down += h;
        placed = true;
      }
    }
    if (placed) continue;
    layers.push({ shelves: [{ y: 0, h, x: w }], down: h });
    at[i] = { layer: layers.length - 1, x: 0, y: 0 };
  }
  return { W, H, layers: Math.max(1, layers.length), at };
}

/** Whether a block is closed: every edge of its footprint has a wall, and it has a lid (a filled block always is, by `meshes`). */
export const closed = (b: Block): boolean => filled(b) && b.foot.length >= 3;

/** One mesh: a chunk's blocks, or a coarser chunk's sprites or lights of a kind. */
export interface MeshData {
  /** (`soft`: the sprites whose pictures have see-through pixels, again, for the blended pass: Dec 8, neon's second audit, #2.) */
  kind: "block" | "sprite" | "solid" | "soft" | "glow" | "spriteGlow" | "halo";
  /** Its chunk: its squares are [cx * size, (cx + 1) * size) east and the same north (`size`: its side, `chunkSide`). */
  cx: number;
  cy: number;
  size: number;
  /** Corners: x, y, z each. A sprite's four corners all stand at its foot (`corner` moves them). */
  position: Float32Array;
  /** Texture points, 0 to 1 across a layer of the atlas, and each corner's layer. */
  uv: Float32Array;
  layer: Float32Array;
  /**
   * (Blocks) r, g, b, mode a corner: a textured face's shade in r (mode 0; g: how far it's turned to the sun, with `Look.sun`; b 0: a
   * wall of a block with `caps`, snow on its tops), or a plain face's own color (mode 255).
   * (Sprites) its cut switch in r (255: left out between the camera and the focus).
   */
  color: Uint8Array;
  /**
   * (Blocks, glows) Its block's bounds a corner: the middle (x, y) and half its size each way. The engine leaves a block out by them
   * (a block that never is: a half size past any world's).
   */
  box: Float32Array;
  /** (Sprites) Each corner's place from the foot: across and up, in squares. */
  corner: Float32Array;
  index: Uint16Array | Uint32Array;
  /** The tallest and widest thing in it (squares): the engine pads its bounds by them. */
  reach: number;
  /** (Lights) The most any one rectangle in it spans on the ground (squares): the engine's shader leaves one out whole only that far past the fog's end. */
  span: number;
  /** Its pictures that move: each a rectangle's four corners (`first`: the first's index) and each frame's texture points for them. */
  anims: Anim[];
}
/**
 * A moving picture on a mesh: corners `first` to `first + 3`, and for each frame their texture points (u, v each: 8 numbers) and
 * their layer; when each frame ends (ms from the loop's start) and how long the loop is.
 */
export interface Anim {
  first: number;
  uv: Float32Array[];
  layer: number[];
  ends: number[];
  loop: number;
}

class Build {
  position: number[] = [];
  uv: number[] = [];
  layer: number[] = [];
  color: number[] = [];
  box: number[] = [];
  corner: number[] = [];
  index: number[] = [];
  anims: Anim[] = [];
  reach = 0;
  span = 0;
  constructor(
    readonly kind: MeshData["kind"],
    readonly cx: number,
    readonly cy: number,
    readonly size: number,
  ) {}
  get n(): number {
    return this.position.length / 3;
  }
  done(): MeshData {
    return {
      kind: this.kind, cx: this.cx, cy: this.cy, size: this.size, reach: this.reach, span: this.span, anims: this.anims,
      position: new Float32Array(this.position), uv: new Float32Array(this.uv), layer: new Float32Array(this.layer), color: new Uint8Array(this.color),
      // (16-bit indices where they reach, as the GPU takes them: no second copy at load. Dec 8, neon's second audit, #5.)
      box: new Float32Array(this.box), corner: new Float32Array(this.corner), index: this.n <= 65536 ? new Uint16Array(this.index) : new Uint32Array(this.index),
    };
  }
}

const rgbOf = (c: Color): [number, number, number] => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
/** (A glow stands this far in front of its wall.) */
const GLOW_OUT = 0.012;
/** A light up to this size (squares, its longer side) has its soft glow in full; a bigger one's is less by its size. */
const HALO_FULL = 0.6;
/** (Lights) The last rectangle put on `m`: how far it spans on the ground, kept as the most of any (`MeshData.span`). */
const spanned = (m: Build) => {
  const p = m.position;
  const n = p.length - 12;
  for (const [a, b] of [[0, 2], [1, 3]] as const) m.span = Math.max(m.span, Math.hypot(p[n + a * 3]! - p[n + b * 3]!, p[n + a * 3 + 1]! - p[n + b * 3 + 1]!));
};
/**
 * The side of a mesh's chunk: a world's chunk for the blocks; four times it for the sprites and the lights, which are small and many to a
 * block's chunk (Dec 7, measured on the town at night: twice it halved the triangles but added a third more draws; four times drew fewer
 * than one mesh for the whole world in each of its copies, and our frame's own time fell most).
 */
export const chunkSide = (world: Pick<WorldData, "chunk">, kind: MeshData["kind"]): number => (kind === "block" ? world.chunk : world.chunk * 4);

/**
 * The world's static geometry as meshes, one a chunk and kind, so the engine draws only the chunks in view. The blocks by the world's
 * chunk; the sprites and the lights (a rectangle each) by a coarser one (`chunkSide`), to keep the draws few.
 * `atlas`: where each page lies on the texture array, for the texture points. `soft`: whether a sprite's picture (or a frame of it)
 * has see-through pixels, a prop's soft shadow or a fountain's spray: only those are drawn again, blended (none: all of them).
 */
export function meshes(world: WorldData, atlas: Atlas, look: Look = NO_LOOK, soft: (s: Sprite) => boolean = () => true): MeshData[] {
  const builds = new Map<string, Build>();
  const at = (kind: MeshData["kind"], x: number, y: number): Build => {
    const size = chunkSide(world, kind);
    const cx = Math.floor(x / size);
    const cy = Math.floor(y / size);
    const k = `${kind}|${cx}|${cy}`;
    let b = builds.get(k);
    if (!b) builds.set(k, (b = new Build(kind, cx, cy, size)));
    return b;
  };
  /** The block being laid out: its bounds, written with each of its corners. */
  let cur: readonly number[] = [0, 0, 0, 0];
  /** A texel of a page as a point of the atlas, into mesh `m`. */
  const texel = (m: Build, page: number, x: number, y: number) => {
    const pl = atlas.at[page]!;
    m.uv.push((pl.x + x) / atlas.W, (pl.y + y) / atlas.H);
    m.layer.push(pl.layer);
  };
  const noTexel = (m: Build) => {
    m.uv.push(0, 0);
    m.layer.push(0);
  };
  /**
   * The last rectangle put on `m` shows a moving picture: its corners' places in the picture (`ab`: across and down, 0 to 1, a corner
   * each) become each frame's texture points.
   */
  const moving = (m: Build, f: Frames, ab: readonly (readonly [number, number])[]) => {
    if (f.pics.length < 2) return;
    let t = 0;
    const ends = f.pics.map((_, k) => (t += Math.max(16, f.ms[k] ?? 200)));
    m.anims.push({
      first: m.n - 4,
      uv: f.pics.map((pic) => new Float32Array(ab.flatMap(([a, b]) => [(atlas.at[pic.page]!.x + pic.x + a * pic.w) / atlas.W, (atlas.at[pic.page]!.y + pic.y + b * pic.h) / atlas.H]))),
      layer: f.pics.map((pic) => atlas.at[pic.page]!.layer),
      ends,
      loop: t,
    });
  };
  /** The last four corners as a rectangle, seen from its front; `both`: from behind too (an open block's fence, seen from either side). */
  const quad = (m: Build, both = false) => {
    const n = m.n - 4;
    m.index.push(n, n + 1, n + 2, n, n + 2, n + 3);
    if (both) m.index.push(n, n + 2, n + 1, n, n + 3, n + 2);
  };
  /** A rectangle of an upright wall from `from` to `to`: its picture's part, or (no picture) a plain color. */
  const wallRect = (m: Build, from: P2, to: P2, len: number, h: number, r: Rect, pic: Pic | null, rgb: readonly number[], mode: number, both: boolean, out = 0, frames?: Frames, flip = false) => {
    const ux = (to[0] - from[0]) / len;
    const uy = (to[1] - from[1]) / len;
    // (Outward: the right of its way.)
    const ox = uy * out;
    const oy = -ux * out;
    for (const [s, z] of [[r.s0, r.z0], [r.s1, r.z0], [r.s1, r.z1], [r.s0, r.z1]] as const) {
      m.position.push(from[0] + ux * s + ox, from[1] + uy * s + oy, z);
      if (pic) texel(m, pic.page, pic.x + (flip ? 1 - s / len : s / len) * pic.w, pic.y + (1 - z / h) * pic.h);
      else noTexel(m);
      m.color.push(rgb[0]!, rgb[1]!, rgb[2]!, mode);
      m.box.push(cur[0]!, cur[1]!, cur[2]!, cur[3]!);
    }
    quad(m, both);
    m.reach = Math.max(m.reach, h);
    if (pic && frames) moving(m, frames, [[r.s0 / len, 1 - r.z0 / h], [r.s1 / len, 1 - r.z0 / h], [r.s1 / len, 1 - r.z1 / h], [r.s0 / len, 1 - r.z1 / h]]);
  };
  /** A flat polygon at height z, facing up, in a plain color. */
  const flat = (m: Build, pts: readonly P2[], z: number, rgb: readonly number[]) => {
    const n0 = m.n;
    for (const p of pts) {
      m.position.push(p[0], p[1], z);
      noTexel(m);
      m.color.push(rgb[0]!, rgb[1]!, rgb[2]!, 255);
      m.box.push(cur[0]!, cur[1]!, cur[2]!, cur[3]!);
    }
    for (let k = 1; k + 1 < pts.length; k++) m.index.push(n0, n0 + k, n0 + k + 1);
  };
  /**
   * (A textured face's green, with `look.sun`) How far the wall from `from` to `to` is turned to the sun: 0 away, 255 toward.
   * Without it: its shade again, as its red and blue are.
   */
  const sunward = (from: P2, to: P2, len: number, sh: number): number => (look.sun ? Math.round(127.5 + 127.5 * (((to[1] - from[1]) / len) * look.sun[0] - ((to[0] - from[0]) / len) * look.sun[1])) : sh);
  /** A light's sway, in a byte: 0 steady, else 128 and its own phase (the lights of a wall sway out of step). */
  let lights = 0;
  const sway = (g: Glow): number => (g.flicker ? 128 + ((lights++ * 37) & 127) : 0);
  const glowsOf = (art: WallArt, len: number, mx: number, my: number) => {
    const px = art.px ?? 37;
    const ux = (art.to[0] - art.from[0]) / len;
    const uy = (art.to[1] - art.from[1]) / len;
    for (const g of art.glows ?? []) {
      const on = glowOnWall(g, art.h, px);
      // (With the pools on, a pool drawn at the wall's foot is a light on the ground itself: lightmap.ts.)
      if (look.pools && on.z <= POOL_UNDER) continue;
      const m = at("glow", mx, my);
      const r: Rect = { s0: g.x / px, s1: (g.x + g.w) / px, z0: art.h - (g.y + g.h) / px, z1: art.h - g.y / px };
      const sw = sway(g);
      // (Its own picture across its own rectangle: a wall as long and as tall as the glow, moved to its place.)
      for (const [s, z, u, v] of [[r.s0, r.z0, 0, 1], [r.s1, r.z0, 1, 1], [r.s1, r.z1, 1, 0], [r.s0, r.z1, 0, 0]] as const) {
        m.position.push(art.from[0] + ux * s + uy * GLOW_OUT, art.from[1] + uy * s - ux * GLOW_OUT, z);
        texel(m, g.pic.page, g.pic.x + u * g.pic.w, g.pic.y + v * g.pic.h);
        m.color.push(255, 255, 255, sw);
        m.box.push(cur[0]!, cur[1]!, cur[2]!, cur[3]!);
      }
      quad(m);
      spanned(m);
      // (Only a light of its own has it, never a window (Eric, Dec 7); a pool drawn at the wall's foot has none: it lies on the ground.)
      if (!look.halo || !g.light || on.z <= POOL_UNDER) continue;
      // Its soft glow in the air: a rectangle `reach` wider all round (never under the ground), in its tone; each corner carries
      // where it is from the light's middle and the light's half size, and the shader fades it out from the light's edge.
      const h = at("halo", mx, my);
      const out = look.halo.reach;
      // (A big light, a lit doorway, glows less for its size: it's bright enough as it is.)
      const dim = Math.min(1, HALO_FULL / Math.max(on.w, on.h));
      const rgb = rgbOf(g.tone ?? 0xffb85c).map((c) => Math.round(c * dim));
      for (const [ds, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
        const s = on.s + ds * (on.w / 2 + out);
        const z = Math.max(0, on.z + dz * (on.h / 2 + out));
        h.position.push(art.from[0] + ux * s + uy * GLOW_OUT * 2, art.from[1] + uy * s - ux * GLOW_OUT * 2, z);
        h.uv.push(s - on.s, z - on.z);
        h.layer.push(0);
        h.corner.push(on.w / 2, on.h / 2);
        h.color.push(rgb[0]!, rgb[1]!, rgb[2]!, sw);
        h.box.push(cur[0]!, cur[1]!, cur[2]!, cur[3]!);
      }
      quad(h);
      spanned(h);
    }
  };

  world.blocks.forEach((b) => {
    const fillOn = filled(b);
    cur = boundsOf(b);
    const fc = rgbOf(b.fillColor ?? world.fillColor);
    const plain = rgbOf(b.plain ?? b.fillColor ?? world.fillColor);
    let mx = 0;
    let my = 0;
    for (const p of b.foot) ((mx += p[0] / b.foot.length), (my += p[1] / b.foot.length));
    b.foot.forEach((_, i) => {
      const art = b.walls[i] ?? null;
      const w = wallOf(b, i);
      const len = Math.hypot(w.to[0] - w.from[0], w.to[1] - w.from[1]);
      if (len < 1e-6 || w.h <= 0) return;
      // (A plain wall only closes a filled block: an open one has nothing there.)
      if (!art && !fillOn) return;
      const pic = art?.pic ?? null;
      const m = at("block", mx, my);
      const sh = Math.round(255 * Math.min(1, art?.shade ?? 1));
      wallRect(m, w.from, w.to, len, w.h, { s0: 0, s1: len, z0: 0, z1: w.h }, pic, pic ? [sh, sunward(w.from, w.to, len, sh), b.caps ? 0 : sh] : plain, pic ? 0 : 255, !fillOn, 0, art?.frames, art?.flip);
      if (art && pic) glowsOf(art, len, mx, my);
    });
    for (const art of b.extras ?? []) {
      const len = Math.hypot(art.to[0] - art.from[0], art.to[1] - art.from[1]);
      if (len < 1e-6 || art.h <= 0 || !art.pic) continue;
      const sh = Math.round(255 * Math.min(1, art.shade ?? 1));
      wallRect(at("block", mx, my), art.from, art.to, len, art.h, { s0: 0, s1: len, z0: 0, z1: art.h }, art.pic, [sh, sunward(art.from, art.to, len, sh), b.caps ? 0 : sh], 0, true, 0, art.frames);
      glowsOf(art, len, mx, my);
    }
    for (const f of b.roof) {
      const m = at("block", mx, my);
      const n0 = m.n;
      const sh = Math.round(255 * Math.min(1, f.shade ?? 1));
      f.pts.forEach((p, k) => {
        m.position.push(p[0], p[1], p[2]);
        texel(m, f.page, f.uv[k]![0], f.uv[k]![1]);
        // (A roof's alpha: how much snow lies on it, by how level it is. Under the sky, it takes both of the hour's lights alike.)
        m.color.push(sh, look.sun ? 128 : sh, sh, Math.round(200 * Math.max(0, f.up ?? 1)));
        m.box.push(cur[0]!, cur[1]!, cur[2]!, cur[3]!);
        m.reach = Math.max(m.reach, p[2]);
      });
      for (let k = 1; k + 1 < f.pts.length; k++) m.index.push(n0, n0 + k, n0 + k + 1);
    }
    // A filled block's lid, under its roof: its top where a roof's faces don't close over it. (No floor and no inside faces: a
    // block is seen only from outside.)
    if (fillOn && b.foot.length >= 3 && b.height > 0) flat(at("block", mx, my), b.foot, b.height, fc);
  });

  /** (`sw`: a light's sway, `sway`: a lamp's flame flickers, Dec 8.) */
  const spriteQuad = (m: Build, s: Sprite, pic: Pic, x0: number, x1: number, z0: number, z1: number, sw = 0) => {
    for (const [cx, cz, u, v] of [[x0, z0, 0, 1], [x1, z0, 1, 1], [x1, z1, 1, 0], [x0, z1, 0, 0]] as const) {
      m.position.push(s.x, s.y, 0);
      m.corner.push(cx, cz);
      texel(m, pic.page, pic.x + u * pic.w, pic.y + v * pic.h);
      m.color.push(s.cut ? 255 : 0, 0, 0, sw);
    }
    quad(m);
    m.reach = Math.max(m.reach, Math.abs(x0), Math.abs(x1), Math.abs(z0), Math.abs(z1));
  };
  for (const s of world.sprites) {
    const x0 = -s.ax * s.w;
    const z1 = s.ay * s.h;
    const sm = at(s.solid ? "solid" : "sprite", s.x, s.y);
    spriteQuad(sm, s, s.pic, x0, x0 + s.w, z1 - s.h, z1);
    if (s.frames) moving(sm, s.frames, [[0, 1], [1, 1], [1, 0], [0, 0]]);
    if (!s.solid && soft(s)) {
      const so = at("soft", s.x, s.y);
      spriteQuad(so, s, s.pic, x0, x0 + s.w, z1 - s.h, z1);
      if (s.frames) moving(so, s.frames, [[0, 1], [1, 1], [1, 0], [0, 0]]);
    }
    const px = s.px ?? 37;
    // (With the pools on, a pool drawn at its foot is a light on the ground itself: lightmap.ts.)
    for (const g of s.glows ?? []) if (!look.pools || glowOnSprite(g, s.h, s.ay, px) > POOL_UNDER) spriteGlow(at("spriteGlow", s.x, s.y), s, g, x0, z1, px, sway(g), spriteQuad);
  }
  return [...builds.values()].filter((b) => b.index.length).map((b) => b.done());
}

/** A sprite's glow: its piece at its place in the sprite's picture, as a sprite standing at the same foot. */
function spriteGlow(m: Build, s: Sprite, g: Glow, x0: number, z1: number, px: number, sw: number, quad: (m: Build, s: Sprite, pic: Pic, x0: number, x1: number, z0: number, z1: number, sw: number) => void): void {
  const gx0 = x0 + g.x / px;
  const gz1 = z1 - g.y / px;
  quad(m, { ...s, cut: false }, g.pic, gx0, gx0 + g.w / px, gz1 - g.h / px, gz1, sw);
}

/** (A block that stays: its half size, past any world's.) */
const STAYS = 1e6;
/**
 * A block's bounds as the engine reads them: the middle of its footprint and of everything standing with it, and half its size each
 * way; for a block that stays whatever side it's on (`Block.stays`), a size no camera gets past.
 */
export function boundsOf(b: Block): [number, number, number, number] {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  const grow = (p: P2) => {
    x0 = Math.min(x0, p[0]);
    y0 = Math.min(y0, p[1]);
    x1 = Math.max(x1, p[0]);
    y1 = Math.max(y1, p[1]);
  };
  for (const p of b.foot) grow(p);
  for (const w of [...b.walls, ...(b.extras ?? [])]) if (w) (grow(w.from), grow(w.to));
  return [(x0 + x1) / 2, (y0 + y1) / 2, b.stays ? STAYS : (x1 - x0) / 2, b.stays ? STAYS : (y1 - y0) / 2];
}

/**
 * Whether a block with these bounds is left out, so nothing stands across the line of sight from the camera to the focus (fx, fy),
 * the camera facing (ax, ay). The near side begins `cut` squares behind the focus. A block is left out when it reaches the near
 * side within `way` squares of the line of sight: it would cover the focus or what stands right round it. Every other block
 * stands whole, however near the camera: a row beside the way runs on past the camera and is never sliced. The engine's shader
 * asks the same of every corner (`NEAR_SIDE`); the game asks it for a tap (a block left out isn't tapped).
 */
export function nearSide(box: readonly number[], fx: number, fy: number, ax: number, ay: number, cut: number, way = 0): boolean {
  if (box[2]! >= STAYS) return false;
  // (Past the cut's line, all of it: it can't be in the way.)
  if ((box[0]! - fx) * ax + (box[1]! - fy) * ay + cut - Math.abs(box[2]! * ax) - Math.abs(box[3]! * ay) >= 0) return false;
  const across = Math.abs((box[0]! - fx) * ay - (box[1]! - fy) * ax) - Math.abs(box[2]! * ay) - Math.abs(box[3]! * ax);
  return across < way;
}
