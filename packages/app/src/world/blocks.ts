/**
 * The world engine's static geometry, worked out once as a world loads (pure: no Three.js, no DOM).
 *
 * - `mergeRows`: touching blocks in a row share their inner walls. The part two blocks share is left out of both, so what remains
 *   is a step wall only where their heights differ (Eric, Dec 6: "3 buildings could just be one in coding terms, if the inner walls
 *   are shared").
 * - `meshes`: every block's walls, roof, floor and lid, every sprite and every glow as triangles, merged into one mesh for each
 *   chunk and atlas page. The engine uploads them once; a frame changes none of it.
 */
import type { Block, Color, Frames, Glow, P2, Page, Pic, Sprite, WallArt, WorldData } from "./types.ts";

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

/** `a` less `cut`: up to four rectangles. */
function less(a: Rect, cut: Rect, out: Rect[]): void {
  const s0 = Math.max(a.s0, cut.s0);
  const s1 = Math.min(a.s1, cut.s1);
  const z0 = Math.max(a.z0, cut.z0);
  const z1 = Math.min(a.z1, cut.z1);
  if (s1 - s0 <= 1e-6 || z1 - z0 <= 1e-6) {
    out.push(a);
    return;
  }
  if (a.s0 < s0) out.push({ s0: a.s0, s1: s0, z0: a.z0, z1: a.z1 });
  if (s1 < a.s1) out.push({ s0: s1, s1: a.s1, z0: a.z0, z1: a.z1 });
  if (z1 < a.z1) out.push({ s0, s1, z0: z1, z1: a.z1 });
  if (a.z0 < z0) out.push({ s0, s1, z0: a.z0, z1: z0 });
}

/**
 * What is left of each block's each wall once the parts it shares with a touching block are taken out: `out[block][wall]`, the
 * remaining rectangles (a whole wall: one). Two walls share where they stand back to back on one line (within `tol` squares of
 * each other) and overlap along it; the shared part runs from the ground to the lower wall's top. Only filled blocks share.
 */
export function mergeRows(blocks: readonly Block[], tol = 0.12): Rect[][][] {
  const walls = blocks.map((b) =>
    b.foot.map((_, i) => {
      const w = wallOf(b, i);
      const dx = w.to[0] - w.from[0];
      const dy = w.to[1] - w.from[1];
      const len = Math.hypot(dx, dy);
      return { ...w, len, ux: len ? dx / len : 0, uy: len ? dy / len : 0 };
    }),
  );
  const out: Rect[][][] = walls.map((ws) => ws.map((w) => [{ s0: 0, s1: w.len, z0: 0, z1: w.h }]));
  // (Blocks by the squares they touch, so a town's few hundred blocks are each tried against their neighbors only.)
  const cell = 4;
  const grid = new Map<string, number[]>();
  const box = blocks.map((b, bi) => {
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const w of walls[bi]!)
      for (const p of [w.from, w.to]) {
        x0 = Math.min(x0, p[0]);
        y0 = Math.min(y0, p[1]);
        x1 = Math.max(x1, p[0]);
        y1 = Math.max(y1, p[1]);
      }
    if (filled(b))
      for (let gx = Math.floor((x0 - tol) / cell); gx <= Math.floor((x1 + tol) / cell); gx++)
        for (let gy = Math.floor((y0 - tol) / cell); gy <= Math.floor((y1 + tol) / cell); gy++) {
          const k = `${gx},${gy}`;
          let l = grid.get(k);
          if (!l) grid.set(k, (l = []));
          l.push(bi);
        }
    return { x0, y0, x1, y1 };
  });
  const tried = new Set<number>();
  for (const list of grid.values())
    for (const ai of list)
      for (const bi of list) {
        if (bi <= ai || tried.has(ai * blocks.length + bi)) continue;
        tried.add(ai * blocks.length + bi);
        const A = box[ai]!;
        const B = box[bi]!;
        if (A.x0 > B.x1 + tol || B.x0 > A.x1 + tol || A.y0 > B.y1 + tol || B.y0 > A.y1 + tol) continue;
        for (let i = 0; i < walls[ai]!.length; i++) {
          const a = walls[ai]![i]!;
          if (a.len < 1e-6 || a.h <= 0) continue;
          for (let j = 0; j < walls[bi]!.length; j++) {
            const b = walls[bi]![j]!;
            if (b.len < 1e-6 || b.h <= 0) continue;
            // Back to back: opposite ways along one line.
            if (a.ux * b.ux + a.uy * b.uy > -0.999) continue;
            // (How far b's line stands outside a's: along a's outward normal, the right of its way.)
            const gap = (b.from[0] - a.from[0]) * a.uy - (b.from[1] - a.from[1]) * a.ux;
            if (Math.abs(gap) > tol) continue;
            // b's ends along a (b runs the other way: its `to` comes first).
            const t0 = (b.to[0] - a.from[0]) * a.ux + (b.to[1] - a.from[1]) * a.uy;
            const t1 = (b.from[0] - a.from[0]) * a.ux + (b.from[1] - a.from[1]) * a.uy;
            const s0 = Math.max(0, t0);
            const s1 = Math.min(a.len, t1);
            if (s1 - s0 < 0.05) continue;
            const z1 = Math.min(a.h, b.h);
            const cutA: Rect = { s0, s1, z0: 0, z1 };
            // (The same stretch along b, from its own left end.)
            const cutB: Rect = { s0: t1 - s1, s1: t1 - s0, z0: 0, z1 };
            const na: Rect[] = [];
            for (const r of out[ai]![i]!) less(r, cutA, na);
            out[ai]![i] = na;
            const nb: Rect[] = [];
            for (const r of out[bi]![j]!) less(r, cutB, nb);
            out[bi]![j] = nb;
          }
        }
      }
  return out;
}

/**
 * The atlas: every page stacked into the layers of one texture array (`W` x `H` texels a layer), so the whole world draws from one
 * texture and a chunk is one draw whatever pages its pictures are on. `at[page]`: the layer a page is on and how far down it.
 */
export interface Atlas {
  W: number;
  H: number;
  layers: number;
  at: readonly { layer: number; y: number }[];
}
/** Lays the pages out on layers: the tallest first, each on the first layer with room under what's there. */
export function packAtlas(pages: readonly Pick<Page, "w" | "h">[], minH = 1024): Atlas {
  const W = Math.max(1, ...pages.map((p) => p.w));
  const H = Math.max(minH, ...pages.map((p) => p.h));
  const used: number[] = [];
  const at: { layer: number; y: number }[] = pages.map(() => ({ layer: 0, y: 0 }));
  const order = pages.map((_, i) => i).sort((a, b) => pages[b]!.h - pages[a]!.h || a - b);
  for (const i of order) {
    let layer = used.findIndex((u) => u + pages[i]!.h <= H);
    if (layer < 0) layer = used.push(0) - 1;
    at[i] = { layer, y: used[layer]! };
    used[layer]! += pages[i]!.h;
  }
  return { W, H, layers: Math.max(1, used.length), at };
}

/** Whether a block is closed: every edge of its footprint has a wall, and it has a floor (a filled block always is, by `meshes`). */
export const closed = (b: Block): boolean => filled(b) && b.foot.length >= 3;

/** One mesh: a chunk's blocks, or all the world's sprites or lights of a kind. */
export interface MeshData {
  kind: "block" | "sprite" | "glow" | "spriteGlow";
  /** Its chunk: its squares are [cx * chunk, (cx + 1) * chunk) east and the same north. (`whole`: no chunk, the whole world.) */
  cx: number;
  cy: number;
  whole: boolean;
  /** Corners: x, y, z each. A sprite's four corners all stand at its foot (`corner` moves them). */
  position: Float32Array;
  /** Texture points, 0 to 1 across a layer of the atlas, and each corner's layer. */
  uv: Float32Array;
  layer: Float32Array;
  /**
   * (Blocks) r, g, b, mode a corner: a textured face's shade as a gray (mode 0), or a plain face's own color (mode 255).
   * (Sprites) its cut switch in r (255: left out between the camera and the focus).
   */
  color: Uint8Array;
  /** (Blocks) The inside's color r, g, b and whether the block is filled (255) a corner. */
  fill: Uint8Array;
  /** (Sprites) Each corner's place from the foot: across and up, in squares. */
  corner: Float32Array;
  index: Uint32Array;
  /** The tallest and widest thing in it (squares): the engine pads its bounds by them. */
  reach: number;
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
  fill: number[] = [];
  corner: number[] = [];
  index: number[] = [];
  anims: Anim[] = [];
  reach = 0;
  constructor(
    readonly kind: MeshData["kind"],
    readonly cx: number,
    readonly cy: number,
    readonly whole: boolean,
  ) {}
  get n(): number {
    return this.position.length / 3;
  }
  done(): MeshData {
    return {
      kind: this.kind, cx: this.cx, cy: this.cy, whole: this.whole, reach: this.reach, anims: this.anims,
      position: new Float32Array(this.position), uv: new Float32Array(this.uv), layer: new Float32Array(this.layer), color: new Uint8Array(this.color), fill: new Uint8Array(this.fill),
      corner: new Float32Array(this.corner), index: new Uint32Array(this.index),
    };
  }
}

const rgbOf = (c: Color): [number, number, number] => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
/** (A plain face: lifted off the ground by this much, so it never fights the ground for a pixel.) */
const FLOOR_Z = 0.004;
/** (A glow stands this far in front of its wall.) */
const GLOW_OUT = 0.012;

/**
 * The world's static geometry as meshes. The blocks: one mesh a chunk, so the engine draws only the chunks in view. The sprites and
 * the lights: one mesh a kind for the whole world (a rectangle each, a few hundred in all: cheaper drawn whole in one call than
 * chunk by chunk in ten). `atlas`: where each page lies on the texture array, for the texture points. `rows`: what `mergeRows`
 * left of each wall (by default, worked out here).
 */
export function meshes(world: WorldData, atlas: Atlas, rows: Rect[][][] = mergeRows(world.blocks)): MeshData[] {
  const builds = new Map<string, Build>();
  const at = (kind: MeshData["kind"], x: number, y: number): Build => {
    const whole = kind !== "block";
    const cx = whole ? 0 : Math.floor(x / world.chunk);
    const cy = whole ? 0 : Math.floor(y / world.chunk);
    const k = `${kind}|${cx}|${cy}`;
    let b = builds.get(k);
    if (!b) builds.set(k, (b = new Build(kind, cx, cy, whole)));
    return b;
  };
  /** A texel of a page as a point of the atlas, into mesh `m`. */
  const texel = (m: Build, page: number, x: number, y: number) => {
    const pl = atlas.at[page]!;
    m.uv.push(x / atlas.W, (pl.y + y) / atlas.H);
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
      uv: f.pics.map((pic) => new Float32Array(ab.flatMap(([a, b]) => [(pic.x + a * pic.w) / atlas.W, (atlas.at[pic.page]!.y + pic.y + b * pic.h) / atlas.H]))),
      layer: f.pics.map((pic) => atlas.at[pic.page]!.layer),
      ends,
      loop: t,
    });
  };
  const quad = (m: Build) => {
    const n = m.n - 4;
    m.index.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  /** A rectangle of an upright wall from `from` to `to`: its picture's part, or (no picture) a plain color. */
  const wallRect = (m: Build, from: P2, to: P2, len: number, h: number, r: Rect, pic: Pic | null, rgb: readonly number[], mode: number, fill: readonly number[], out = 0, frames?: Frames) => {
    const ux = (to[0] - from[0]) / len;
    const uy = (to[1] - from[1]) / len;
    // (Outward: the right of its way.)
    const ox = uy * out;
    const oy = -ux * out;
    for (const [s, z] of [[r.s0, r.z0], [r.s1, r.z0], [r.s1, r.z1], [r.s0, r.z1]] as const) {
      m.position.push(from[0] + ux * s + ox, from[1] + uy * s + oy, z);
      if (pic) texel(m, pic.page, pic.x + (s / len) * pic.w, pic.y + (1 - z / h) * pic.h);
      else noTexel(m);
      m.color.push(rgb[0]!, rgb[1]!, rgb[2]!, mode);
      m.fill.push(fill[0]!, fill[1]!, fill[2]!, fill[3]!);
    }
    quad(m);
    m.reach = Math.max(m.reach, h);
    if (pic && frames) moving(m, frames, [[r.s0 / len, 1 - r.z0 / h], [r.s1 / len, 1 - r.z0 / h], [r.s1 / len, 1 - r.z1 / h], [r.s0 / len, 1 - r.z1 / h]]);
  };
  /** A flat polygon at height z, facing up, in a plain color. */
  const flat = (m: Build, pts: readonly P2[], z: number, rgb: readonly number[], fill: readonly number[]) => {
    const n0 = m.n;
    for (const p of pts) {
      m.position.push(p[0], p[1], z);
      noTexel(m);
      m.color.push(rgb[0]!, rgb[1]!, rgb[2]!, 255);
      m.fill.push(fill[0]!, fill[1]!, fill[2]!, fill[3]!);
    }
    for (let k = 1; k + 1 < pts.length; k++) m.index.push(n0, n0 + k, n0 + k + 1);
  };
  const glowsOf = (art: WallArt, len: number, mx: number, my: number) => {
    const px = art.px ?? 37;
    for (const g of art.glows ?? []) {
      const m = at("glow", mx, my);
      const r: Rect = { s0: g.x / px, s1: (g.x + g.w) / px, z0: art.h - (g.y + g.h) / px, z1: art.h - g.y / px };
      // (Its own picture across its own rectangle: a wall as long and as tall as the glow, moved to its place.)
      const ux = (art.to[0] - art.from[0]) / len;
      const uy = (art.to[1] - art.from[1]) / len;
      for (const [s, z, u, v] of [[r.s0, r.z0, 0, 1], [r.s1, r.z0, 1, 1], [r.s1, r.z1, 1, 0], [r.s0, r.z1, 0, 0]] as const) {
        m.position.push(art.from[0] + ux * s + uy * GLOW_OUT, art.from[1] + uy * s - ux * GLOW_OUT, z);
        texel(m, g.pic.page, g.pic.x + u * g.pic.w, g.pic.y + v * g.pic.h);
        m.color.push(255, 255, 255, 0);
        m.fill.push(0, 0, 0, 0);
      }
      quad(m);
    }
  };

  world.blocks.forEach((b, bi) => {
    const fillOn = filled(b);
    const fc = rgbOf(b.fillColor ?? world.fillColor);
    const fill = [fc[0], fc[1], fc[2], fillOn ? 255 : 0];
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
      for (const r of rows[bi]![i]!) wallRect(m, w.from, w.to, len, w.h, r, pic, pic ? [sh, sh, sh] : plain, pic ? 0 : 255, fill, 0, art?.frames);
      if (art && pic) glowsOf(art, len, mx, my);
    });
    for (const art of b.extras ?? []) {
      const len = Math.hypot(art.to[0] - art.from[0], art.to[1] - art.from[1]);
      if (len < 1e-6 || art.h <= 0 || !art.pic) continue;
      const sh = Math.round(255 * Math.min(1, art.shade ?? 1));
      wallRect(at("block", mx, my), art.from, art.to, len, art.h, { s0: 0, s1: len, z0: 0, z1: art.h }, art.pic, [sh, sh, sh], 0, [fc[0], fc[1], fc[2], 0], 0, art.frames);
      glowsOf(art, len, mx, my);
    }
    for (const f of b.roof) {
      const m = at("block", mx, my);
      const n0 = m.n;
      const sh = Math.round(255 * Math.min(1, f.shade ?? 1));
      f.pts.forEach((p, k) => {
        m.position.push(p[0], p[1], p[2]);
        texel(m, f.page, f.uv[k]![0], f.uv[k]![1]);
        // (A roof's alpha: how much snow lies on it, by how level it is.)
        m.color.push(sh, sh, sh, Math.round(200 * Math.max(0, f.up ?? 1)));
        m.fill.push(fill[0]!, fill[1]!, fill[2]!, fill[3]!);
        m.reach = Math.max(m.reach, p[2]);
      });
      for (let k = 1; k + 1 < f.pts.length; k++) m.index.push(n0, n0 + k, n0 + k + 1);
    }
    if (fillOn && b.foot.length >= 3) {
      const m = at("block", mx, my);
      flat(m, b.foot, FLOOR_Z, fc, fill);
      if (b.height > FLOOR_Z) flat(m, b.foot, b.height, fc, fill);
    }
  });

  const spriteQuad = (m: Build, s: Sprite, pic: Pic, x0: number, x1: number, z0: number, z1: number) => {
    for (const [cx, cz, u, v] of [[x0, z0, 0, 1], [x1, z0, 1, 1], [x1, z1, 1, 0], [x0, z1, 0, 0]] as const) {
      m.position.push(s.x, s.y, 0);
      m.corner.push(cx, cz);
      texel(m, pic.page, pic.x + u * pic.w, pic.y + v * pic.h);
      m.color.push(s.cut ? 255 : 0, 0, 0, 0);
    }
    quad(m);
    m.reach = Math.max(m.reach, Math.abs(x0), Math.abs(x1), Math.abs(z0), Math.abs(z1));
  };
  for (const s of world.sprites) {
    const x0 = -s.ax * s.w;
    const z1 = s.ay * s.h;
    const sm = at("sprite", s.x, s.y);
    spriteQuad(sm, s, s.pic, x0, x0 + s.w, z1 - s.h, z1);
    if (s.frames) moving(sm, s.frames, [[0, 1], [1, 1], [1, 0], [0, 0]]);
    const px = s.px ?? 37;
    for (const g of s.glows ?? []) spriteGlow(at("spriteGlow", s.x, s.y), s, g, x0, z1, px, spriteQuad);
  }
  return [...builds.values()].filter((b) => b.index.length).map((b) => b.done());
}

/** A sprite's glow: its piece at its place in the sprite's picture, as a sprite standing at the same foot. */
function spriteGlow(m: Build, s: Sprite, g: Glow, x0: number, z1: number, px: number, quad: (m: Build, s: Sprite, pic: Pic, x0: number, x1: number, z0: number, z1: number) => void): void {
  const gx0 = x0 + g.x / px;
  const gz1 = z1 - g.y / px;
  quad(m, { ...s, cut: false }, g.pic, gx0, gx0 + g.w / px, gz1 - g.h / px, gz1);
}

/** What `cutFaces` reads of the world's filled blocks, laid out once: each one's bounds, footprint, top and inside color. */
export interface CutSet {
  /** x0, y0, x1, y1 a block. */
  box: Float32Array;
  foot: Float32Array[];
  height: Float32Array;
  color: Color[];
}
export function cutSet(world: WorldData): CutSet {
  const bs = world.blocks.filter((b) => filled(b) && b.foot.length >= 3 && b.height > 0);
  const box = new Float32Array(bs.length * 4);
  bs.forEach((b, i) => {
    box[i * 4] = Math.min(...b.foot.map((p) => p[0]));
    box[i * 4 + 1] = Math.min(...b.foot.map((p) => p[1]));
    box[i * 4 + 2] = Math.max(...b.foot.map((p) => p[0]));
    box[i * 4 + 3] = Math.max(...b.foot.map((p) => p[1]));
  });
  return { box, foot: bs.map((b) => new Float32Array(b.foot.flat())), height: new Float32Array(bs.map((b) => b.height)), color: bs.map((b) => b.fillColor ?? world.fillColor) };
}

const CROSS = new Float32Array(8);
/**
 * Where an upright cut crosses the filled blocks: the cut stands on the line through (px, py) that runs the way (rx, ry), a unit
 * vector, and what's on its right is cut away. Each crossing is a face of the block's inside, from the ground to its top, so a
 * cut block shows one flat face on the cut, as a solid thing would. Written into `out`, five numbers a face (its two ends on the
 * ground, and which block of `set`), from face `n` on; returns the count. Only crossings within `half` of (px, py) along the line
 * (what the camera can see of it). `shift`: the blocks stand this far east (a wrapped copy of the world). No allocations: it runs
 * every frame.
 */
export function cutFaces(set: CutSet, px: number, py: number, rx: number, ry: number, half: number, shift: number, out: Float32Array, n = 0): number {
  const max = Math.floor(out.length / 5);
  const B = set.box;
  for (let i = 0; i < set.height.length && n < max; i++) {
    // Its bounds against the line: all on one side (the corner farthest each way decides), or off the seen stretch: no crossing.
    const x0 = B[i * 4]! + shift - px;
    const y0 = B[i * 4 + 1]! - py;
    const x1 = B[i * 4 + 2]! + shift - px;
    const y1 = B[i * 4 + 3]! - py;
    // (A point's side of the line: its distance to the line's left, `x * -ry + y * rx`.)
    const da = (ry > 0 ? x1 : x0) * -ry + (rx > 0 ? y0 : y1) * rx;
    const db = (ry > 0 ? x0 : x1) * -ry + (rx > 0 ? y1 : y0) * rx;
    if (da > 0 || db < 0) continue;
    const ta = (rx > 0 ? x0 : x1) * rx + (ry > 0 ? y0 : y1) * ry;
    const tb = (rx > 0 ? x1 : x0) * rx + (ry > 0 ? y1 : y0) * ry;
    if (ta > half || tb < -half) continue;
    // Each edge that crosses the line gives a point of it; in order along the line, they pair up into the faces.
    const F = set.foot[i]!;
    const m = F.length / 2;
    let k = 0;
    for (let e = 0; e < m && k < CROSS.length; e++) {
      const ax = F[e * 2]! + shift - px;
      const ay = F[e * 2 + 1]! - py;
      const bx = F[((e + 1) % m) * 2]! + shift - px;
      const by = F[((e + 1) % m) * 2 + 1]! - py;
      const sa = ax * -ry + ay * rx;
      const sb = bx * -ry + by * rx;
      if (sa < 0 === sb < 0) continue;
      const u = sa / (sa - sb);
      const t = (ax + (bx - ax) * u) * rx + (ay + (by - ay) * u) * ry;
      let j = k++;
      for (; j > 0 && CROSS[j - 1]! > t; j--) CROSS[j] = CROSS[j - 1]!;
      CROSS[j] = t;
    }
    for (let j = 0; j + 1 < k && n < max; j += 2) {
      if (CROSS[j + 1]! - CROSS[j]! < 1e-4) continue;
      out[n * 5] = px + rx * CROSS[j]!;
      out[n * 5 + 1] = py + ry * CROSS[j]!;
      out[n * 5 + 2] = px + rx * CROSS[j + 1]!;
      out[n * 5 + 3] = py + ry * CROSS[j + 1]!;
      out[n * 5 + 4] = i;
      n++;
    }
  }
  return n;
}
