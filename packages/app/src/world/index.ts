/**
 * A world's blocks found by where they stand (Dec 8, neon's second audit, section 2 #5: until then the town's own code, wired to its
 * boxes, so every next world would have written it again): which block stands on a ground point, which a tap on the screen lands on
 * (its drawn outline: a roof up in the sky is tapped, a far building whose foot the curved ground draws on a nearer row too), and
 * whether a block hides a point behind it (a name tag over a wall). Built once from `WorldData`; pure (no Three.js), on the lens's own
 * projection (`lens.ts`), with the engine's near side (`blocks.ts nearSide`): a block left out there is neither tapped nor hides.
 */
import { boundsOf, nearSide } from "./blocks.ts";
import { project, type Lens } from "./lens.ts";
import type { Block, WorldData } from "./types.ts";

/** What a world says of its blocks beyond the data. */
export interface IndexOpts {
  /** Block `i` takes a tap and hides what's behind it (none of the town's hedges and sheds: you see over them). Default: all. */
  solid?: (i: number) => boolean;
  /** Block `i`'s top as drawn (squares). Default: its tallest wall, extra wall or roof corner. */
  top?: (i: number) => number;
}
/** The near side as the engine leaves it out (`Engine.cut`, `Engine.way`): squares behind the focus (null: none), and the way kept clear. */
export interface Near {
  cut: number | null;
  way: number;
}

/** How tall a block is drawn (squares): its tallest wall, extra wall or roof corner. */
export const blockTop = (b: Block): number => Math.max(b.height, ...b.walls.map((w) => w?.h ?? 0), ...(b.extras ?? []).map((w) => w.h), ...b.roof.flatMap((f) => f.pts.map((p) => p[2])));

/** A point on the screen, as `lens.ts project` gives it. */
interface Pt {
  x: number;
  y: number;
  depth: number;
  k: number;
}
const newPt = (): Pt => ({ x: 0, y: 0, depth: 0, k: 0 });

export class WorldIndex {
  /** Each block's top as drawn (squares) and its bounds (blocks.ts `boundsOf`). */
  readonly tops: Float64Array;
  readonly bounds: (readonly number[])[];
  /** Each block's footprint's corners in order (x, y each). */
  private readonly feet: Float64Array[];
  private readonly solid: Uint8Array;
  /** The solid blocks whose footprints touch each square (by the ground's squares, rows from the south). */
  private readonly cells: number[][];
  private readonly W: number;
  private readonly D: number;
  private readonly wrap: boolean;
  /** (`pick`) How far along the view the block it found stands (its near crossing's depth; Infinity: none). */
  depth = Infinity;
  private readonly corners: Pt[];
  private readonly q = newPt();

  constructor(
    readonly world: WorldData,
    opts: IndexOpts = {},
  ) {
    const g = world.ground;
    this.W = g.w;
    this.D = g.d;
    this.wrap = g.wrapX;
    const bs = world.blocks;
    this.tops = Float64Array.from(bs, (b, i) => opts.top?.(i) ?? blockTop(b));
    this.bounds = bs.map(boundsOf);
    this.feet = bs.map((b) => Float64Array.from(b.foot.flat()));
    this.solid = Uint8Array.from(bs, (_, i) => (opts.solid?.(i) ?? true ? 1 : 0));
    this.corners = Array.from({ length: Math.max(0, ...bs.map((b) => b.foot.length)) }, newPt);
    this.cells = Array.from({ length: g.w * g.d }, () => []);
    bs.forEach((b, i) => {
      if (!this.solid[i] || !b.foot.length) return;
      const xs = b.foot.map((p) => p[0]);
      const ys = b.foot.map((p) => p[1]);
      for (let r = Math.round(Math.min(...ys)); r <= Math.round(Math.max(...ys)); r++)
        for (let c = Math.round(Math.min(...xs)); c <= Math.round(Math.max(...xs)); c++) this.cellAt(c, r)?.push(i);
    });
  }

  /** The blocks whose footprints touch square (c, r), or null: off the world. */
  cellAt(c: number, r: number): number[] | null {
    const cc = this.wrap ? ((c % this.W) + this.W) % this.W : c;
    if (cc < 0 || cc >= this.W || r < 0 || r >= this.D) return null;
    return this.cells[r * this.W + cc]!;
  }
  /** (Where the ground wraps) A difference of x the shortest way round. */
  private wrapd(dx: number): number {
    return this.wrap ? ((((dx + this.W / 2) % this.W) + this.W) % this.W) - this.W / 2 : dx;
  }
  /** A world point on the screen through lens `l`, in the copy of the world nearest its focus, as the engine draws it. */
  private proj(l: Lens, x: number, y: number, z: number, out: Pt): boolean {
    return project(l, l.x + this.wrapd(x - l.x), y, z, out);
  }
  /** Block `i` is left out on the near side, as the engine leaves it (measured from the copy of the focus nearest it). */
  out(i: number, l: Lens, n: Near): boolean {
    if (n.cut === null) return false;
    const bb = this.bounds[i]!;
    return nearSide(bb, bb[0]! - this.wrapd(bb[0]! - l.x), l.y, l.ahead[0]!, l.ahead[1]!, n.cut, n.way);
  }
  /** Ground point (x, y) inside block `i`'s footprint (the copy of it nearest the point). */
  private inside(i: number, x: number, y: number): boolean {
    const F = this.feet[i]!;
    const n = F.length / 2;
    const px = F[0]! + this.wrapd(x - F[0]!);
    let inn = false;
    for (let a = 0, b = n - 1; a < n; b = a++) {
      const ya = F[a * 2 + 1]!;
      const yb = F[b * 2 + 1]!;
      if (ya > y !== yb > y && px < F[a * 2]! + ((y - ya) * (F[b * 2]! - F[a * 2]!)) / (yb - ya)) inn = !inn;
    }
    return inn;
  }

  /** The solid block standing on ground point (x, y), at least `z` tall, not left out on the near side; -1: none. */
  at(x: number, y: number, z: number, l: Lens, n: Near): number {
    const cell = this.cellAt(Math.round(x), Math.round(y));
    if (!cell) return -1;
    for (const i of cell) if (this.tops[i]! >= z && this.inside(i, x, y) && !this.out(i, l, n)) return i;
    return -1;
  }

  /**
   * The solid block drawn at screen point (sx, sy), the nearest, or -1; `depth` says how far along the view it stands. A point `z` up is
   * drawn straight up the screen from its foot, at its foot's size, so down the screen's column through the point a block is drawn from
   * its footprint's feet there up to its top over each: the point shows the block when it lies between the highest of those tops and
   * the lowest of those feet. The column crosses the footprint between two of its edges, and the drawing is highest and lowest at
   * those crossings, so a block is tested at its crossings alone, each on its own projection. `reach`: past this many squares from the
   * focus, nothing is drawn. (A block is projected whole in the copy of the world its middle's nearest copy is in, as the engine draws
   * it: corner by corner, one standing across the line opposite the focus split into two copies and took every tap on the screen.
   * Dec 12, #1381: the wider shop on Colosseum Row stood across it when you looked at the bronze statue.)
   */
  pick(sx: number, sy: number, l: Lens, n: Near, reach: number): number {
    const q = this.q;
    const S = this.corners;
    let best = -1;
    let bestD = Infinity;
    for (let bi = 0; bi < this.feet.length; bi++) {
      if (!this.solid[bi]) continue;
      const bb = this.bounds[bi]!;
      if (Math.hypot(this.wrapd(bb[0]! - l.x), bb[1]! - l.y) - Math.hypot(bb[2]!, bb[3]!) > reach) continue;
      if (this.out(bi, l, n)) continue;
      const F = this.feet[bi]!;
      const m = F.length / 2;
      const ox = l.x + this.wrapd(bb[0]! - l.x) - bb[0]!;
      let on = m > 0;
      for (let k = 0; k < m && on; k++) on = project(l, F[k * 2]! + ox, F[k * 2 + 1]!, 0, S[k]!);
      if (!on) continue;
      const top = this.tops[bi]!;
      let high = Infinity;
      let low = -Infinity;
      let lowD = Infinity;
      for (let i = 0; i < m; i++) {
        const j = (i + 1) % m;
        const xi = S[i]!.x;
        const xj = S[j]!.x;
        if ((xi - sx) * (xj - sx) > 0 || xi === xj) continue;
        // (Where along the edge the column crosses it: the screen's share, made exact by two steps of the secant.)
        let s0 = 0;
        let x0 = xi;
        let s1 = 1;
        let x1 = xj;
        let s = (sx - xi) / (xj - xi);
        let seen = false;
        for (let k = 0; k < 3; k++) {
          seen = project(l, F[i * 2]! + (F[j * 2]! - F[i * 2]!) * s + ox, F[i * 2 + 1]! + (F[j * 2 + 1]! - F[i * 2 + 1]!) * s, 0, q);
          if (!seen || k === 2 || Math.abs(q.x - sx) < 0.25) break;
          if ((q.x - sx) * (x0 - sx) > 0) ((s0 = s), (x0 = q.x));
          else ((s1 = s), (x1 = q.x));
          s = x1 === x0 ? s : s0 + ((sx - x0) * (s1 - s0)) / (x1 - x0);
        }
        if (!seen) continue;
        high = Math.min(high, q.y - top * q.k);
        if (q.y > low) ((low = q.y), (lowD = q.depth));
      }
      if (sy < high || sy > low || lowD >= bestD) continue;
      best = bi;
      bestD = lowD;
    }
    this.depth = bestD;
    return best;
  }

  /**
   * Whether a solid block stands in front of a point up off the ground at (wx, wy) (a figure's head), which the screen shows at row `hy`,
   * `hd` along the view: what's drawn straight down the screen from it stands on the ground between its foot and the camera's own foot,
   * so that line is walked toward the camera, `step` squares at a time (only the squares' blocks looked at, no screen point worked out
   * until one is found): a block on it at least 0.4 squares nearer whose top is drawn above the point hides it.
   */
  hides(wx: number, wy: number, hy: number, hd: number, l: Lens, n: Near, step = 0.35): boolean {
    const dx = this.wrapd(l.pos[0]! - wx);
    const dy = l.pos[1]! - wy;
    const len = Math.hypot(dx, dy);
    const q = this.q;
    for (let t = step; t < len; t += step) {
      const x = wx + (dx * t) / len;
      const y = wy + (dy * t) / len;
      const bi = this.at(x, y, 0, l, n);
      if (bi < 0) continue;
      if (!this.proj(l, x, y, 0, q)) break;
      if (q.depth > hd - 0.4) continue;
      if (q.y - this.tops[bi]! * q.k < hy) return true;
    }
    return false;
  }
}
