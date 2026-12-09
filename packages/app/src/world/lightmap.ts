/**
 * The lights' pools (Dec 7, the look pass; pure: no Three.js): at dusk and night a lamp lights the ground round it, the walls near it
 * and whoever stands there, and a lit window lights the street under it. All of it is one small picture of the whole ground, a few
 * texels a square, made once as the world loads; every world shader reads one texel of it (`engine.ts LIT`). Nothing is worked out
 * per frame, and a world may have any number of lights.
 *
 * The lights come from the world's own glows (`types.ts Glow`): a glow lying at its sprite's or its wall's foot is a pool on the
 * ground (a lamp's, an open door's); a glow up a wall is a window, which lights the ground in front of it, less the higher it is.
 * A lamp's light stops at a building: the ground behind one is in its shadow.
 */
import type { Block, Color, Glow, P2, PoolSet, WorldData } from "./types.ts";

/** A light on the ground: where, how far it reaches (squares), its color and strength, and whether buildings shadow it. */
export interface Lamp {
  x: number;
  y: number;
  r: number;
  color: Color;
  k: number;
  shadows: boolean;
}

/** A glow lies on the ground when its middle is this low on its wall or its sprite (squares) or lower. */
export const POOL_UNDER = 0.1;
/** A window's light falls this far out from its wall. */
const WINDOW_OUT = 0.45;
/** A block this tall or taller stops a lamp's light (a hedge doesn't). */
const TALL = 1;

/** Where a wall's glow is on it: along the wall and up it (squares), and its size. */
export function glowOnWall(g: Glow, h: number, px: number): { s: number; z: number; w: number; h: number } {
  return { s: (g.x + g.w / 2) / px, z: h - (g.y + g.h / 2) / px, w: g.w / px, h: g.h / px };
}
/** How high a sprite's glow's middle is over its foot (squares). */
export const glowOnSprite = (g: Glow, h: number, ay: number, px: number): number => ay * h - (g.y + g.h / 2) / px;

/** The world's lights on the ground: its sprites' pools (the lamps'), its walls' pools and its windows. */
export function lampsOf(world: WorldData, set: PoolSet): Lamp[] {
  const out: Lamp[] = [];
  for (const s of world.sprites) {
    const px = s.px ?? 37;
    for (const g of s.glows ?? []) {
      if (glowOnSprite(g, s.h, s.ay, px) > POOL_UNDER) continue;
      out.push({ x: s.x, y: s.y, r: (g.w / 2 / px) * set.lampReach, color: g.tone ?? set.color, k: set.lampK, shadows: true });
    }
  }
  for (const b of world.blocks)
    for (const art of [...b.walls, ...(b.extras ?? [])]) {
      if (!art?.glows?.length) continue;
      const len = Math.hypot(art.to[0] - art.from[0], art.to[1] - art.from[1]);
      if (len < 1e-6) continue;
      const ux = (art.to[0] - art.from[0]) / len;
      const uy = (art.to[1] - art.from[1]) / len;
      const px = art.px ?? 37;
      for (const g of art.glows) {
        const at = glowOnWall(g, art.h, px);
        // (Outward: the right of the wall's way, blocks.ts.)
        const lamp = (out_: number, r: number, k: number, shadows: boolean) => out.push({ x: art.from[0] + ux * at.s + uy * out_, y: art.from[1] + uy * at.s - ux * out_, r, color: g.tone ?? set.color, k, shadows });
        // A pool drawn under the wall's foot lies on the ground in front of it, as far out as it's drawn down (a round pool is
        // drawn as wide as it is, and flatter).
        if (at.z <= POOL_UNDER) lamp(Math.max(0.3, (-at.z * at.w) / Math.max(at.h, 1e-6)), (at.w / 2) * set.doorReach, set.doorK, true);
        else {
          const k = set.windowK * Math.max(0, 1 - at.z / set.windowTop) * Math.min(1, at.w);
          if (k > 0.02) lamp(WINDOW_OUT, set.windowReach + at.w / 2, k, false);
        }
      }
    }
  return out;
}

/** Whether the segment from a to b crosses the closed polygon `foot`, moved `ox` east. */
function crosses(ax: number, ay: number, bx: number, by: number, foot: readonly P2[], ox: number): boolean {
  const dx = bx - ax;
  const dy = by - ay;
  for (let i = 0; i < foot.length; i++) {
    const p = foot[i]!;
    const q = foot[(i + 1) % foot.length]!;
    const px = p[0] + ox - ax;
    const py = p[1] - ay;
    const ex = q[0] - p[0];
    const ey = q[1] - p[1];
    const den = dx * ey - dy * ex;
    if (Math.abs(den) < 1e-9) continue;
    const t = (px * ey - py * ex) / den;
    const u = (px * dy - py * dx) / den;
    if (t > 1e-4 && t < 1 - 1e-4 && u >= 0 && u <= 1) return true;
  }
  return false;
}
/** Whether (x, y) is inside the polygon `foot`, moved `ox` east. */
function within(x: number, y: number, foot: readonly P2[], ox: number): boolean {
  let inside = false;
  for (let i = 0, j = foot.length - 1; i < foot.length; j = i++) {
    const a = foot[i]!;
    const b = foot[j]!;
    if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0] + ox) inside = !inside;
  }
  return inside;
}

/** The pools as a picture: RGBA, `w` x `h` texels, rows from the south; texel (i, j)'s middle is at ((i + 0.5) / texels - 0.5, ...). */
export interface PoolMap {
  w: number;
  h: number;
  data: Uint8Array<ArrayBuffer>;
}

/**
 * The pools baked: each lamp's light, falling off smoothly to nothing at its reach, added up; none behind a building from a lamp
 * that casts shadows, and none inside one. The sum is rolled off so that pools lying over each other never burn out, softened by
 * a texel, and spread a little way in under the walls, so a wall's foot reads the light of the ground it stands on.
 */
export function bakePools(world: WorldData, lamps: readonly Lamp[], texels: number): PoolMap {
  const g = world.ground;
  const W = g.w * texels;
  const H = g.d * texels;
  const sum = new Float32Array(W * H * 3);
  const inside = new Uint8Array(W * H);
  const col = (i: number): number => (g.wrapX ? ((i % W) + W) % W : i);
  const tall: { b: Block; x0: number; y0: number; x1: number; y1: number }[] = [];
  for (const b of world.blocks) {
    if (b.fill === false || b.height < TALL || b.foot.length < 3) continue;
    const xs = b.foot.map((p) => p[0]);
    const ys = b.foot.map((p) => p[1]);
    const t = { b, x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
    tall.push(t);
    for (let j = Math.max(0, Math.floor((t.y0 + 0.5) * texels)); j <= Math.min(H - 1, Math.ceil((t.y1 + 0.5) * texels)); j++)
      for (let i = Math.floor((t.x0 + 0.5) * texels); i <= Math.ceil((t.x1 + 0.5) * texels); i++) {
        const c = col(i);
        if (c >= 0 && c < W && within((i + 0.5) / texels - 0.5, (j + 0.5) / texels - 0.5, b.foot, 0)) inside[j * W + c] = 1;
      }
  }
  for (const l of lamps) {
    if (l.r <= 0 || l.k <= 0) continue;
    // The buildings that can shadow it: those within its reach, each in the copy of the world nearest it.
    const near: { foot: readonly P2[]; ox: number }[] = [];
    if (l.shadows)
      for (const t of tall) {
        const mid = (t.x0 + t.x1) / 2;
        const ox = g.wrapX ? Math.round((l.x - mid) / g.w) * g.w : 0;
        if (t.x0 + ox < l.x + l.r && t.x1 + ox > l.x - l.r && t.y0 < l.y + l.r && t.y1 > l.y - l.r) near.push({ foot: t.b.foot, ox });
      }
    const cr = ((l.color >> 16) & 255) / 255;
    const cg = ((l.color >> 8) & 255) / 255;
    const cb = (l.color & 255) / 255;
    for (let j = Math.max(0, Math.floor((l.y - l.r + 0.5) * texels)); j <= Math.min(H - 1, Math.ceil((l.y + l.r + 0.5) * texels)); j++)
      for (let i = Math.floor((l.x - l.r + 0.5) * texels); i <= Math.ceil((l.x + l.r + 0.5) * texels); i++) {
        const c = col(i);
        if (c < 0 || c >= W || inside[j * W + c]) continue;
        const x = (i + 0.5) / texels - 0.5;
        const y = (j + 0.5) / texels - 0.5;
        const d2 = ((x - l.x) * (x - l.x) + (y - l.y) * (y - l.y)) / (l.r * l.r);
        if (d2 >= 1) continue;
        if (near.some((n) => crosses(l.x, l.y, x, y, n.foot, n.ox))) continue;
        const f = l.k * (1 - d2) * (1 - d2);
        const o = (j * W + c) * 3;
        sum[o] = sum[o]! + cr * f;
        sum[o + 1] = sum[o + 1]! + cg * f;
        sum[o + 2] = sum[o + 2]! + cb * f;
      }
  }
  // Rolled off, then softened by a texel (the ground's texels only: a shadow's edge is soft, and no light leaks out of a wall).
  for (let k = 0; k < sum.length; k++) sum[k] = 1 - Math.exp(-sum[k]!);
  const soft = new Float32Array(sum.length);
  const spread = (from: Float32Array, to: Float32Array, lit: Uint8Array, fill: boolean, mark: Uint8Array | null) => {
    for (let j = 0; j < H; j++)
      for (let i = 0; i < W; i++) {
        const at = j * W + i;
        // (Softening: a ground texel from the ground round it. Filling: a texel inside a wall from the lit texels beside it.)
        if (fill ? lit[at] : !lit[at]) {
          if (fill) for (let k = 0; k < 3; k++) to[at * 3 + k] = from[at * 3 + k]!;
          continue;
        }
        let n = 0;
        let r = 0;
        let gg = 0;
        let b = 0;
        for (let dj = -1; dj <= 1; dj++)
          for (let di = -1; di <= 1; di++) {
            const jj = j + dj;
            const ii = col(i + di);
            if (jj < 0 || jj >= H || ii < 0 || ii >= W || !lit[jj * W + ii]) continue;
            const o = (jj * W + ii) * 3;
            n++;
            r += from[o]!;
            gg += from[o + 1]!;
            b += from[o + 2]!;
          }
        if (!n) continue;
        to[at * 3] = r / n;
        to[at * 3 + 1] = gg / n;
        to[at * 3 + 2] = b / n;
        if (mark) mark[at] = 1;
      }
  };
  const ground = inside.map((v) => 1 - v);
  spread(sum, soft, ground, false, null);
  // (In under the walls: two texels, a ring at a time.)
  // (Two buffers taken in turn, no new one a pass (Dec 8, neon's second audit, #5): `sum` is free now. A texel a pass doesn't write stays
  // what both buffers hold there, nothing: inside a wall, out of the light's reach.)
  let from = soft;
  let to = sum;
  let lit = ground;
  let next = ground.slice();
  for (let pass = 0; pass < 2; pass++) {
    next.set(lit);
    spread(from, to, lit, true, next);
    [from, to] = [to, from];
    [lit, next] = [next, lit];
  }
  const data = new Uint8Array(new ArrayBuffer(W * H * 4));
  for (let k = 0; k < W * H; k++) {
    data[k * 4] = Math.round(255 * Math.min(1, from[k * 3]!));
    data[k * 4 + 1] = Math.round(255 * Math.min(1, from[k * 3 + 1]!));
    data[k * 4 + 2] = Math.round(255 * Math.min(1, from[k * 3 + 2]!));
    data[k * 4 + 3] = 255;
  }
  return { w: W, h: H, data };
}
