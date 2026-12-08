/**
 * The world engine's camera, as numbers (pure: no Three.js, no DOM). A pinhole camera that stands `back` squares behind a focus point
 * on the ground and `h` squares up, pitched down, facing `heading` degrees clockwise from north. Its lens center can sit off the
 * box's middle (`cy`). The ground may curve away from the focus, and heights may stand parallel to the screen (`LensSet`): with
 * both, it is the town's camera number for number (town/camera.ts `proj`), so the town looks through the engine as it always has.
 *
 * World: x east, y north, z up, in squares. Screen: CSS pixels in the box, y down.
 */

export interface LensSet {
  /** The box (CSS px). */
  W: number;
  H: number;
  /** Focal length (px) and the lens center (px from the left and the top). */
  F: number;
  cx: number;
  cy: number;
  /** Height over the ground and distance behind the focus (squares), pitch down and heading (degrees). */
  h: number;
  back: number;
  pitch: number;
  heading: number;
  /** The focus point on the ground. */
  x: number;
  y: number;
  near: number;
  far: number;
  /**
   * The ground's curve: it drops `curve` x (`curveX` across² + ahead²) below the focus's height, across and ahead measured from the
   * focus the way the camera faces (a small round world; 0: flat).
   */
  curve: number;
  curveX: number;
  /**
   * Heights stand parallel to the screen: a point `z` up is drawn `z` squares straight up the screen from its foot, at its foot's
   * size and depth (a pixel game's look: a wall never leans or grows toward the camera, and a thing is in front of another by
   * where it stands, never by how tall it is). Off: true perspective.
   */
  upright: boolean;
}

export interface Lens extends LensSet {
  /** Where the camera stands, and its right, up and forward (unit vectors); the way it faces along the ground. */
  pos: Float64Array;
  right: Float64Array;
  up: Float64Array;
  fwd: Float64Array;
  ahead: Float64Array;
}

export function newLens(): Lens {
  return { W: 1, H: 1, F: 1, cx: 0.5, cy: 0.5, h: 1, back: 1, pitch: 0, heading: 0, x: 0, y: 0, near: 0.1, far: 100, curve: 0, curveX: 1, upright: false, pos: new Float64Array(3), right: new Float64Array([1, 0, 0]), up: new Float64Array([0, 0, 1]), fwd: new Float64Array([0, 1, 0]), ahead: new Float64Array([0, 1]) };
}

/** Sets the lens and works out where it stands and which way it looks. */
export function setLens(l: Lens, s: LensSet): Lens {
  l.W = s.W;
  l.H = s.H;
  l.F = s.F;
  l.cx = s.cx;
  l.cy = s.cy;
  l.h = s.h;
  l.back = s.back;
  l.pitch = s.pitch;
  l.heading = s.heading;
  l.x = s.x;
  l.y = s.y;
  l.near = s.near;
  l.far = s.far;
  l.curve = s.curve;
  l.curveX = s.curveX;
  l.upright = s.upright;
  const a = (s.heading * Math.PI) / 180;
  let hc = Math.cos(a);
  let hs = Math.sin(a);
  // (Exact at the quarters.)
  if (s.heading % 90 === 0) ((hc = Math.round(hc)), (hs = Math.round(hs)));
  const p = (s.pitch * Math.PI) / 180;
  const cs = Math.cos(p);
  const sn = Math.sin(p);
  l.pos[0] = s.x - s.back * hs;
  l.pos[1] = s.y - s.back * hc;
  l.pos[2] = s.h;
  l.right[0] = hc;
  l.right[1] = -hs;
  l.right[2] = 0;
  l.ahead[0] = hs;
  l.ahead[1] = hc;
  l.fwd[0] = hs * cs;
  l.fwd[1] = hc * cs;
  l.fwd[2] = -sn;
  l.up[0] = hs * sn;
  l.up[1] = hc * sn;
  l.up[2] = cs;
  return l;
}

/** How far the ground at (x, y) lies below the focus's height (the curve). */
export function dropAt(l: Lens, x: number, y: number): number {
  if (!l.curve) return 0;
  const ex = x - l.x;
  const ey = y - l.y;
  const across = ex * l.right[0]! + ey * l.right[1]!;
  const ahead = ex * l.ahead[0]! + ey * l.ahead[1]!;
  return l.curve * (l.curveX * across * across + ahead * ahead);
}

/**
 * A world point on the screen: `out.x`, `out.y` (CSS px), `out.depth` (squares along the view, its foot's when heights stand
 * parallel to the screen) and `out.k` (px a square there). False: behind the camera.
 */
export function project(l: Lens, x: number, y: number, z: number, out: { x: number; y: number; depth: number; k: number }): boolean {
  const dx = x - l.pos[0]!;
  const dy = y - l.pos[1]!;
  const dz = -dropAt(l, x, y) + (l.upright ? 0 : z) - l.pos[2]!;
  const depth = dx * l.fwd[0]! + dy * l.fwd[1]! + dz * l.fwd[2]!;
  if (depth < l.near) return false;
  const rx = dx * l.right[0]! + dy * l.right[1]!;
  const uy = dx * l.up[0]! + dy * l.up[1]! + dz * l.up[2]! + (l.upright ? z : 0);
  out.k = l.F / depth;
  out.x = l.cx + rx * out.k;
  out.y = l.cy - uy * out.k;
  out.depth = depth;
  return true;
}

/** The ground point under a screen point (on a curved ground: found in a few steps). False: the ray never reaches the ground (the sky). */
export function toGround(l: Lens, sx: number, sy: number, out: { x: number; y: number }): boolean {
  const a = (sx - l.cx) / l.F;
  const b = -(sy - l.cy) / l.F;
  const dx = l.right[0]! * a + l.up[0]! * b + l.fwd[0]!;
  const dy = l.right[1]! * a + l.up[1]! * b + l.fwd[1]!;
  const dz = l.up[2]! * b + l.fwd[2]!;
  if (dz > -1e-6) return false;
  // The ray meets the ground, which falls away as curve * (curveX * across² + ahead²) from the focus (`dropAt`): a quadratic in the
  // ray's length t, solved exactly; its nearest root ahead is where the tap lands. (Dec 7: until then a fixed-point search, which
  // didn't settle far up the screen, so a tap on ground drawn far ahead landed nowhere.) No root: past the curve's crest, no ground.
  const px = l.pos[0]! - l.x;
  const py = l.pos[1]! - l.y;
  const a0 = px * l.right[0]! + py * l.right[1]!;
  const a1 = dx * l.right[0]! + dy * l.right[1]!;
  const b0 = px * l.ahead[0]! + py * l.ahead[1]!;
  const b1 = dx * l.ahead[0]! + dy * l.ahead[1]!;
  const c = l.curve;
  const qa = c * (l.curveX * a1 * a1 + b1 * b1);
  const qb = 2 * c * (l.curveX * a0 * a1 + b0 * b1) + dz;
  const qc = c * (l.curveX * a0 * a0 + b0 * b0) + l.pos[2]!;
  let t: number;
  if (Math.abs(qa) < 1e-12) t = -qc / qb;
  else {
    const disc = qb * qb - 4 * qa * qc;
    if (disc < 0) return false;
    const r = Math.sqrt(disc);
    const t0 = (-qb - r) / (2 * qa);
    const t1 = (-qb + r) / (2 * qa);
    t = t0 > 0 && (t0 <= t1 || t1 <= 0) ? t0 : t1;
  }
  if (!(t > 0) || !Number.isFinite(t)) return false;
  out.x = l.pos[0]! + dx * t;
  out.y = l.pos[1]! + dy * t;
  return true;
}

/** The camera's place and turn as a 4 x 4 matrix (column-major: right, up, back, position). */
export function worldMatrix(l: Lens, out: number[] | Float32Array | Float64Array): void {
  out[0] = l.right[0]!;
  out[1] = l.right[1]!;
  out[2] = l.right[2]!;
  out[3] = 0;
  out[4] = l.up[0]!;
  out[5] = l.up[1]!;
  out[6] = l.up[2]!;
  out[7] = 0;
  out[8] = -l.fwd[0]!;
  out[9] = -l.fwd[1]!;
  out[10] = -l.fwd[2]!;
  out[11] = 0;
  out[12] = l.pos[0]!;
  out[13] = l.pos[1]!;
  out[14] = l.pos[2]!;
  out[15] = 1;
}

/** Its projection as a 4 x 4 matrix (column-major, OpenGL clip space), the lens center where `cx`, `cy` put it. */
export function projectionMatrix(l: Lens, out: number[] | Float32Array | Float64Array): void {
  const n = l.near;
  const f = l.far;
  for (let i = 0; i < 16; i++) out[i] = 0;
  out[0] = (2 * l.F) / l.W;
  out[5] = (2 * l.F) / l.H;
  // (The lens center off the box's middle: clip x += (2 cx / W - 1) depth, clip y += (1 - 2 cy / H) depth; depth = -z.)
  out[8] = -((2 * l.cx) / l.W - 1);
  out[9] = -(1 - (2 * l.cy) / l.H);
  out[10] = -(f + n) / (f - n);
  out[11] = -1;
  out[14] = (-2 * f * n) / (f - n);
}
