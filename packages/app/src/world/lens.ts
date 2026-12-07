/**
 * The world engine's camera, as numbers (pure: no Three.js, no DOM). A pinhole camera that stands `back` squares behind a focus point
 * on the ground and `h` squares up, pitched down, facing `heading` degrees clockwise from north. Its lens center can sit off the
 * box's middle (`cy`), as the town's camera's does (town/camera.ts: the same numbers, without the old curved ground).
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
}

export interface Lens extends LensSet {
  /** Where the camera stands, and its right, up and forward (unit vectors). */
  pos: Float64Array;
  right: Float64Array;
  up: Float64Array;
  fwd: Float64Array;
}

export function newLens(): Lens {
  return { W: 1, H: 1, F: 1, cx: 0.5, cy: 0.5, h: 1, back: 1, pitch: 0, heading: 0, x: 0, y: 0, near: 0.1, far: 100, pos: new Float64Array(3), right: new Float64Array([1, 0, 0]), up: new Float64Array([0, 0, 1]), fwd: new Float64Array([0, 1, 0]) };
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
  l.fwd[0] = hs * cs;
  l.fwd[1] = hc * cs;
  l.fwd[2] = -sn;
  l.up[0] = hs * sn;
  l.up[1] = hc * sn;
  l.up[2] = cs;
  return l;
}

/** A world point on the screen: `out.x`, `out.y` (CSS px), `out.depth` (squares along the view) and `out.k` (px a square there). False: behind the camera. */
export function project(l: Lens, x: number, y: number, z: number, out: { x: number; y: number; depth: number; k: number }): boolean {
  const dx = x - l.pos[0]!;
  const dy = y - l.pos[1]!;
  const dz = z - l.pos[2]!;
  const depth = dx * l.fwd[0]! + dy * l.fwd[1]! + dz * l.fwd[2]!;
  if (depth < l.near) return false;
  const rx = dx * l.right[0]! + dy * l.right[1]!;
  const uy = dx * l.up[0]! + dy * l.up[1]! + dz * l.up[2]!;
  out.k = l.F / depth;
  out.x = l.cx + rx * out.k;
  out.y = l.cy - uy * out.k;
  out.depth = depth;
  return true;
}

/** The point of the plane z = `z` under a screen point. False: the ray never reaches it (the sky). */
export function toGround(l: Lens, sx: number, sy: number, z: number, out: { x: number; y: number }): boolean {
  const a = (sx - l.cx) / l.F;
  const b = -(sy - l.cy) / l.F;
  const dx = l.right[0]! * a + l.up[0]! * b + l.fwd[0]!;
  const dy = l.right[1]! * a + l.up[1]! * b + l.fwd[1]!;
  const dz = l.up[2]! * b + l.fwd[2]!;
  if (dz > -1e-6) return false;
  const t = (z - l.pos[2]!) / dz;
  out.x = l.pos[0]! + dx * t;
  out.y = l.pos[1]! + dy * t;
  return true;
}

/** The ray under a screen point: from the camera (`l.pos`) along `out` (not a unit vector: 1 along the view). */
export function rayAt(l: Lens, sx: number, sy: number, out: Float64Array | number[]): void {
  const a = (sx - l.cx) / l.F;
  const b = -(sy - l.cy) / l.F;
  out[0] = l.right[0]! * a + l.up[0]! * b + l.fwd[0]!;
  out[1] = l.right[1]! * a + l.up[1]! * b + l.fwd[1]!;
  out[2] = l.up[2]! * b + l.fwd[2]!;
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
