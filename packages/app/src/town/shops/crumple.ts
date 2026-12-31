/**
 * The crumple (Folio's intro, beat 5; Eric's idea): a sketch of the maths, small and pure (no DOM), for the code round to
 * port. The screen as it is is taken as a still and laid on a grid mesh; over black the mesh crumples into a ball in the
 * middle (creases, foreshortened faces, light and shade; where the sheet turns over, its back shows: cream-gray paper with
 * faint ink showing through), holds a beat, and opens back up, and the unfolded sheet is the match screen.
 *
 * - **The mesh:** `cols` x `rows` cells over the screen (W x H px), two triangles a cell. 16 x 34 on a phone (cells about
 *   24 px) is enough: the ball is small and the creases are the triangles' own facets.
 * - **Where a point goes:** flat, it is at (x, y, 0) round the screen's middle. Crumpled, the sheet is wrapped round a ball
 *   of radius `R`: a point's distance from the middle sets how far round the ball it goes (the middle stays at the front,
 *   the corners reach round to the back), its direction from the middle sets which way. A ridged noise (the sum of a few
 *   |sin| waves across the sheet, each its own direction) pushes it in or out from the ball, so the ball has creases. In
 *   between (`p` from 0 to 1, eased) the point moves from flat to crumpled, the edges a little ahead of the middle, and the
 *   creases come up early (a wrinkle in z that peaks halfway), so the sheet buckles before it balls.
 * - **Shading:** each triangle's normal against a light from the top left and in front: Lambert, scaled so the flat sheet
 *   is exactly 1 (it looks unchanged until it moves). A triangle turned away from us (its normal's z below 0) is the
 *   paper's back: cream-gray (#e3dccd) at that shade, the screen showing through at 13% (mirrored, as the screen's own
 *   triangle drawn turned over is).
 * - **Drawing:** project each point (a mild perspective, focal length `F`), sort the triangles far to near, and draw each
 *   one as the screen's image mapped on it (an affine map from its three corners), then its shade over it (black at
 *   1 - shade, or a warm white over 1). The mockup does it on a 2D canvas (intro-folio-view.ts, `crumple`), each triangle
 *   grown 1.2 px so its neighbours leave no seam, and a flat frame drawn as the plain image. In the game a WebGL quad mesh
 *   (or a canvas with the same overlap) has no seams at all.
 * - **The open:** the same, `p` running back from 1 to 0, the image now the match screen (cross-faded while it's a ball).
 *   The creases' shade lingers a little after the sheet is flat and fades out (`creaseLinger`), so it reads as paper
 *   smoothed out, not a cut.
 *
 * Copied as drawn from `claude/boss-art` (scripts/boss-art/out/house-intro-folio/crumple.ts at e7e08bcf, Nov 5), its imports moved; the maths the WebGL crumple (crumple-gl.ts) runs, as drawn (only `creaseField`'s per-seed constants worked out once: the same field), and the game's own helpers after it. The
 * notes: scripts/boss-art/out/shop-folio-nov5.md and intro-folio-nov5.md on that branch.
 */

export interface CrumpleOpts {
  cols: number;
  rows: number;
  /** The ball's radius, a fraction of the screen's shorter side. */
  ball: number;
  /** How deep the creases are, a fraction of the ball's radius. */
  creases: number;
  /** The halfway wrinkle's depth, px. */
  wrinkle: number;
  /** The perspective's focal length, px. */
  F: number;
  seed: number;
  /** The ball's turn (radians, about the up axis) during the hold. */
  turn: number;
}
export const CRUMPLE_DEFAULTS: CrumpleOpts = { cols: 16, rows: 34, ball: 0.17, creases: 0.28, wrinkle: 56, F: 900, seed: 3, turn: 0 };

export type V3 = [number, number, number];

const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
/** A seeded random in [0, 1). */
const rnd = (i: number, seed: number) => {
  const x = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** Each seed's seven waves (their direction's cos and sin times their scale, and their phase), worked out once (the game's, Nov 5). */
const WAVES = new Map<number, Float64Array>();
function wavesOf(seed: number): Float64Array {
  let w = WAVES.get(seed);
  if (w) return w;
  w = new Float64Array(21);
  for (let i = 0; i < 7; i++) {
    const a = rnd(i, seed) * Math.PI;
    const k = 1 / (38 + rnd(i + 10, seed) * 70);
    w[i * 3] = Math.cos(a) * k;
    w[i * 3 + 1] = Math.sin(a) * k;
    w[i * 3 + 2] = rnd(i + 20, seed) * 6.28;
  }
  WAVES.set(seed, w);
  return w;
}
/** The ridged crease field at a point of the flat sheet (px): about -0.5 to 0.5. (Its waves' constants cached: the same numbers.) */
export function creaseField(x: number, y: number, seed: number): number {
  const w = wavesOf(seed);
  let s = 0;
  for (let i = 0; i < 21; i += 3) s += Math.abs(Math.sin(x * w[i]! + y * w[i + 1]! + w[i + 2]!));
  return s / 7 - 0.64;
}

/** Where a point of the sheet (px, round the screen's middle) is at crumple `p` (0 flat, 1 a ball). */
export function crumplePoint(x: number, y: number, p: number, W: number, H: number, o: CrumpleOpts = CRUMPLE_DEFAULTS): V3 {
  const rmax = Math.hypot(W / 2, H / 2);
  const r = Math.hypot(x, y);
  const R = o.ball * Math.min(W, H);
  // The edges lead, the middle follows.
  const pv = smooth(clamp01(p * 1.35 - 0.35 * (1 - r / rmax)));
  const phi = Math.PI * Math.pow(r / rmax, 0.85);
  const th = Math.atan2(y, x);
  const n = creaseField(x, y, o.seed);
  const Rr = R * (1 + o.creases * n * 2);
  let bx = Rr * Math.sin(phi) * Math.cos(th);
  const by = Rr * Math.sin(phi) * Math.sin(th);
  let bz = Rr * Math.cos(phi);
  if (o.turn) {
    const c = Math.cos(o.turn);
    const s = Math.sin(o.turn);
    [bx, bz] = [bx * c + bz * s, -bx * s + bz * c];
  }
  // The halfway wrinkle (buckling before it balls), from a second field: mostly in depth, some sideways, so the sheet's
  // outline breaks up as it goes (a sheet being crushed, not a pillow shrinking).
  const mid = Math.sin(Math.PI * pv);
  const wz = o.wrinkle * mid * creaseField(y * 1.3 + 50, x * 1.3 - 20, o.seed + 7) * 2;
  const jx = o.wrinkle * 0.6 * mid * creaseField(x * 0.9 + 13, y * 0.9, o.seed + 3) * 2;
  const jy = o.wrinkle * 0.6 * mid * creaseField(y * 0.9 - 31, x * 0.9 + 7, o.seed + 5) * 2;
  return [x + (bx - x) * pv + jx, y + (by - y) * pv + jy, bz * pv + wz];
}

/** The light (top left, in front; y is down the screen, z toward us). */
const L: V3 = (() => {
  const v: V3 = [-0.45, -0.55, 0.7];
  const m = Math.hypot(...v);
  return [v[0] / m, v[1] / m, v[2] / m];
})();

// ---- The game's (Nov 5, crumple-gl.ts draws it with WebGL): the mesh for a screen's shape (its fixed parts worked out once), its vertices filled into arrays a frame
// (no allocation), and the beat's clock with a hold that waits for the match screen. Pure; tested in packages/app/test/shop-folio.test.ts.

/** The mesh (the notes'): 16 columns by 34 rows on a portrait screen (a phone: cells about 24 px), turned (34 by 16) on a landscape one. */
export const CRUMPLE_MESH = { cols: 16, rows: 34 } as const;
export function meshSize(W: number, H: number): { cols: number; rows: number } {
  return W <= H ? { ...CRUMPLE_MESH } : { cols: CRUMPLE_MESH.rows, rows: CRUMPLE_MESH.cols };
}
/** Each triangle's three corners as (cell column, cell row) offsets: the cut alternating cell to cell, as `crumpleMesh`'s. */
const CUT_A = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const;
const CUT_B = [[0, 0], [1, 0], [0, 1], [1, 0], [1, 1], [0, 1]] as const;
/** The mesh's vertex arrays (6 vertices a cell, two triangles), made once for a screen and refilled each frame by `fillMesh`. */
export interface MeshBuf {
  cols: number;
  rows: number;
  W: number;
  H: number;
  /** Clip-space position and depth (x, y, z) a vertex. */
  pos: Float32Array;
  /** The image's point (0 to 1 across, 0 to 1 down) a vertex. */
  uv: Float32Array;
  /** Its triangle's shade (1 = as flat) and whether we see its back (1), a vertex. */
  shade: Float32Array;
  back: Float32Array;
  /** The grid's points at p, and at the shade's p (scratch: (cols + 1) x (rows + 1) x 3). */
  grid: Float32Array;
  sgrid: Float32Array;
  /**
   * Each grid point's parts that never change (worked out once, so a frame only blends them: `crumplePoint` as drawn, faster): its
   * flat place (x, y), its edge lead (`p`'s shift), its place on the ball before the turn (bx, by, bz), and its three wrinkle fields.
   */
  fixed: Float64Array;
  /** The options its fixed parts were worked out for (a change of seed, ball or creases works them out again). */
  for: string;
}
/** A grid point's fixed parts: 9 numbers. */
const FIX = 9;
function fixParts(b: MeshBuf, o: CrumpleOpts): void {
  const key = `${o.seed}|${o.ball}|${o.creases}`;
  if (b.for === key) return;
  b.for = key;
  const { W, H } = b;
  const rmax = Math.hypot(W / 2, H / 2);
  const R = o.ball * Math.min(W, H);
  let k = 0;
  for (let j = 0; j <= b.rows; j++)
    for (let i = 0; i <= b.cols; i++) {
      const x = (i / b.cols - 0.5) * W;
      const y = (j / b.rows - 0.5) * H;
      const r = Math.hypot(x, y);
      const phi = Math.PI * Math.pow(r / rmax, 0.85);
      const th = Math.atan2(y, x);
      const Rr = R * (1 + o.creases * creaseField(x, y, o.seed) * 2);
      const f = b.fixed;
      f[k] = x;
      f[k + 1] = y;
      f[k + 2] = 0.35 * (1 - r / rmax);
      f[k + 3] = Rr * Math.sin(phi) * Math.cos(th);
      f[k + 4] = Rr * Math.sin(phi) * Math.sin(th);
      f[k + 5] = Rr * Math.cos(phi);
      f[k + 6] = creaseField(y * 1.3 + 50, x * 1.3 - 20, o.seed + 7) * 2;
      f[k + 7] = creaseField(x * 0.9 + 13, y * 0.9, o.seed + 3) * 2;
      f[k + 8] = creaseField(y * 0.9 - 31, x * 0.9 + 7, o.seed + 5) * 2;
      k += FIX;
    }
}
export function meshBuf(W: number, H: number): MeshBuf {
  const { cols, rows } = meshSize(W, H);
  const n = cols * rows * 6;
  const uv = new Float32Array(n * 2);
  let k = 0;
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++)
      for (const [di, dj] of (i + j) % 2 === 0 ? CUT_A : CUT_B) {
        uv[k++] = (i + di) / cols;
        uv[k++] = (j + dj) / rows;
      }
  const g = (cols + 1) * (rows + 1) * 3;
  return {
    cols,
    rows,
    W,
    H,
    pos: new Float32Array(n * 3),
    uv,
    shade: new Float32Array(n),
    back: new Float32Array(n),
    grid: new Float32Array(g),
    sgrid: new Float32Array(g),
    fixed: new Float64Array((g / 3) * FIX),
    for: "",
  };
}
/** Fills the grid's points at `p` into `out`: `crumplePoint` for each, from its fixed parts. */
function gridAt(b: MeshBuf, p: number, o: CrumpleOpts, out: Float32Array): void {
  fixParts(b, o);
  const f = b.fixed;
  const c = Math.cos(o.turn);
  const sn = Math.sin(o.turn);
  const n = out.length / 3;
  for (let q = 0, k = 0; q < n; q++, k += FIX) {
    const x = f[k]!;
    const y = f[k + 1]!;
    const pv = smooth(clamp01(p * 1.35 - f[k + 2]!));
    let bx = f[k + 3]!;
    let bz = f[k + 5]!;
    if (o.turn) [bx, bz] = [bx * c + bz * sn, -bx * sn + bz * c];
    const mid = Math.sin(Math.PI * pv);
    const w = o.wrinkle * mid;
    out[q * 3] = x + (bx - x) * pv + w * 0.6 * f[k + 7]!;
    out[q * 3 + 1] = y + (f[k + 4]! - y) * pv + w * 0.6 * f[k + 8]!;
    out[q * 3 + 2] = bz * pv + w * f[k + 6]!;
  }
}
/**
 * The mesh at crumple `p` (0 flat, 1 a ball), shaded as at `shadeP` (the creases lingering on the flat sheet), into `b`: each vertex
 * projected as `crumpleMesh` projects it (a mild perspective, focal F), in clip space (y up), its depth nearer the larger `z`; each
 * triangle's shade and back side from `shadeOf`. The ball's turn is `o.turn`.
 */
export function fillMesh(b: MeshBuf, p: number, o: CrumpleOpts, shadeP = p): void {
  gridAt(b, p, o, b.grid);
  const sg = shadeP === p ? b.grid : b.sgrid;
  if (sg !== b.grid) gridAt(b, shadeP, o, sg);
  const W1 = b.cols + 1;
  const G = b.grid;
  // (No allocation a frame: each triangle's corners by index, its shade as `shadeOf` works it out, inline.)
  const [lx, ly, lz] = L;
  const flat = 0.42 + 0.68 * lz;
  const k3 = new Int32Array(3);
  let v = 0;
  for (let j = 0; j < b.rows; j++)
    for (let i = 0; i < b.cols; i++) {
      const cut = (i + j) % 2 === 0 ? CUT_A : CUT_B;
      for (let t = 0; t < 2; t++) {
        for (let c = 0; c < 3; c++) {
          const [di, dj] = cut[t * 3 + c]!;
          k3[c] = ((j + dj) * W1 + i + di) * 3;
        }
        const a = k3[0]!;
        const bb = k3[1]!;
        const cc = k3[2]!;
        const ux = sg[bb]! - sg[a]!, uy = sg[bb + 1]! - sg[a + 1]!, uz = sg[bb + 2]! - sg[a + 2]!;
        const vx = sg[cc]! - sg[a]!, vy = sg[cc + 1]! - sg[a + 1]!, vz = sg[cc + 2]! - sg[a + 2]!;
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const m = Math.hypot(nx, ny, nz) || 1;
        nx /= m;
        ny /= m;
        nz /= m;
        const back = nz < 0;
        if (back) (nx = -nx), (ny = -ny), (nz = -nz);
        const lam = Math.max(0, nx * lx + ny * ly + nz * lz);
        const shade = Math.max(0.22, Math.min(1.12, (0.42 + 0.68 * lam) / flat));
        for (let c = 0; c < 3; c++) {
          const q = k3[c]!;
          const z = G[q + 2]!;
          const k = o.F / (o.F - z);
          b.pos[v * 3] = ((G[q]! * k) / b.W) * 2;
          b.pos[v * 3 + 1] = -((G[q + 1]! * k) / b.H) * 2;
          // (Nearer, larger z: smaller depth. Well inside the clip range for any ball.)
          b.pos[v * 3 + 2] = -z / 4000;
          b.shade[v] = shade;
          b.back[v] = back ? 1 : 0;
          v++;
        }
      }
    }
}

/** The crumple's beats (ms): CHALLENGE_FEEL.folio.crumple. */
export interface CrumpleBeats {
  crumpleMs: number;
  holdMs: number;
  openMs: number;
  lingerMs: number;
}
/**
 * The whole beat `t` ms from its start, the match screen ready (taken, on its texture) `ready` ms from its start (Infinity: not yet);
 * `late`: the match shows but its picture didn't come in time (the cover's own limit):
 * crumpled over `crumpleMs`; held as a ball at least `holdMs`, and until the match screen has been ready for half a hold (the swap from
 * the still to it, cross-faded on the small ball, `mix`); opened over `openMs`; flat, its creases' shade fading over `lingerMs` (`live`:
 * from there the live match screen shows under the shade); done. `late` and not ready: "fail" (the ball fades through black to the
 * match instead). Held as a ball for as long as the match takes to load (as Hollow's dark holds). The ball turns a little while held and back as it opens (the art's crumpleAt).
 */
export function crumpleBeat(t: number, ready: number, T: CrumpleBeats, late = false): { phase: "crumple" | "hold" | "open" | "linger" | "done" | "fail"; p: number; turn: number; mix: number; linger: number; openAt: number } {
  const ease = (u: number) => (u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u));
  const sm = (u: number) => {
    const c = Math.min(1, Math.max(0, u));
    return c * c * (3 - 2 * c);
  };
  const half = T.holdMs / 2;
  const openAt = Math.max(T.crumpleMs + T.holdMs, ready + half);
  if (t < T.crumpleMs) return { phase: "crumple", p: ease(t / T.crumpleMs), turn: 0, mix: 0, linger: 1, openAt };
  if (t < openAt) {
    if (ready === Infinity && late) return { phase: "fail", p: 1, turn: 0.35, mix: 0, linger: 1, openAt };
    return { phase: "hold", p: 1, turn: 0.35 * sm((t - T.crumpleMs) / (openAt - T.crumpleMs)), mix: ready === Infinity ? 0 : sm((t - (openAt - half)) / half), linger: 1, openAt };
  }
  const o = t - openAt;
  if (o < T.openMs) return { phase: "open", p: 1 - ease(o / T.openMs), turn: 0.35 * (1 - sm(o / T.openMs)), mix: 1, linger: 1, openAt };
  const l = o - T.openMs;
  if (l < T.lingerMs) return { phase: "linger", p: 0, turn: 0, mix: 1, linger: 1 - l / T.lingerMs, openAt };
  return { phase: "done", p: 0, turn: 0, mix: 1, linger: 0, openAt };
}
/** The creases' shade on the flat sheet as it lingers (the art's: as if 0.1 crumpled, fading with `linger`). */
export const lingerShadeP = (linger: number): number => 0.1 * linger;
