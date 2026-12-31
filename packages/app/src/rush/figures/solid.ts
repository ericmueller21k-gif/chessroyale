/**
 * Rush's painter: a piece is built from a few round and boxy solids (balls, limbs, turned bodies, boxes, cut-out boards) standing in space,
 * and drawn as a small pixel picture seen from slightly above, lit from the top left like the bosses. One build gives every view: its front,
 * its back, and any lean or turn between. Light is banded into each color's own ramp and never blended, and a solid in front of another is
 * cut out from it by a dark line. What comes out is rows of palette keys (characters/sprite.ts draws the outer outline and the colors).
 * All plain numbers, so the same pose is the same picture every time.
 */

export type V3 = readonly [x: number, y: number, z: number];
/** Three columns (where x, y and z go) and a move. x: its left hand's side as we see its face, right on the screen; y: the way it faces; z: up. */
export interface Place { x: V3; y: V3; z: V3; at: V3 }

export const HERE: Place = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1], at: [0, 0, 0] };
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const times = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const turnVec = (p: Place, v: V3): V3 => add(add(times(p.x, v[0]), times(p.y, v[1])), times(p.z, v[2]));
export const spot = (p: Place, v: V3): V3 => add(turnVec(p, v), p.at);
/** `inner`, placed by `outer`. */
export const within = (outer: Place, inner: Place): Place => ({ x: turnVec(outer, inner.x), y: turnVec(outer, inner.y), z: turnVec(outer, inner.z), at: spot(outer, inner.at) });
export const move = (x: number, y: number, z: number): Place => ({ ...HERE, at: [x, y, z] });
const rad = (d: number) => (d * Math.PI) / 180;
/** Nodding forward by `d` degrees (the top goes the way it faces). */
export const nod = (d: number): Place => { const [c, s] = [Math.cos(rad(d)), Math.sin(rad(d))]; return { ...HERE, y: [0, c, -s], z: [0, s, c] }; };
/** Leaning over to the right of the screen, seen from its front, by `d` degrees. */
export const roll = (d: number): Place => { const [c, s] = [Math.cos(rad(d)), Math.sin(rad(d))]; return { ...HERE, x: [c, 0, -s], z: [s, 0, c] }; };
/** Turning round on the spot by `d` degrees. */
export const spin = (d: number): Place => { const [c, s] = [Math.cos(rad(d)), Math.sin(rad(d))]; return { ...HERE, x: [c, s, 0], y: [-s, c, 0] }; };
export const size = (x: number, y = x, z = x): Place => ({ x: [x, 0, 0], y: [0, y, 0], z: [0, 0, z], at: [0, 0, 0] });
export const chain = (...ps: Place[]): Place => ps.reduce(within);

export interface Paint {
  /** Palette keys, dark to light. */
  ramp: string;
  /** Lighter or darker as a whole. */
  bias?: number;
  /** Another ramp at some spots, by the spot in the solid's own space. */
  spots?: (x: number, y: number, z: number) => string | null;
}

/** Where a ray through a solid's own space first meets it: how far along, and the way its surface faces there (own space). Null: a miss. */
type Meet = (o: V3, d: V3) => { t: number; n: V3 } | null;

interface Solid { place: Place; meet: Meet; box: readonly V3[]; paint: Paint; group: string }
interface Stamp { at: V3; out: V3; rows: readonly string[]; group?: string }

/** How far down we look, as a sine and cosine: about 30 degrees. */
const DOWN = 0.5;
const FLAT = Math.sqrt(1 - DOWN * DOWN);
/** Light from the top left, toward us (across, down, toward us). */
const LIGHT: V3 = [-0.5, -0.62, 0.605];

const cornersOf = (x: number, y: number, z0: number, z1: number): V3[] => [-x, x].flatMap((a) => [-y, y].flatMap((b) => [z0, z1].map((c): V3 => [a, b, c])));

const ballMeet: Meet = (o, d) => {
  const a = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
  const b = o[0] * d[0] + o[1] * d[1] + o[2] * d[2];
  const c = o[0] * o[0] + o[1] * o[1] + o[2] * o[2] - 1;
  const q = b * b - a * c;
  if (q < 0) return null;
  const t = (-b + Math.sqrt(q)) / a;
  return { t, n: [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t] };
};

/** A body turned on a lathe: `[height, radius]` from the bottom up, closed at both ends. */
const latheMeet = (rows: readonly (readonly [number, number])[]): Meet => (o, d) => {
  let best = -Infinity;
  let n: V3 = [0, 0, 1];
  const a0 = d[0] * d[0] + d[1] * d[1];
  const b0 = o[0] * d[0] + o[1] * d[1];
  const c0 = o[0] * o[0] + o[1] * o[1];
  for (let i = 0; i + 1 < rows.length; i++) {
    const [z0, r0] = rows[i]!;
    const [z1, r1] = rows[i + 1]!;
    if (z1 - z0 < 1e-6) continue;
    const k = (r1 - r0) / (z1 - z0);
    const e = r0 + k * (o[2] - z0);
    const a = a0 - k * k * d[2] * d[2];
    const b = b0 - e * k * d[2];
    const c = c0 - e * e;
    const q = b * b - a * c;
    if (q < 0 || Math.abs(a) < 1e-9) continue;
    const s = Math.sqrt(q);
    for (let w = 0; w < 2; w++) {
      const t = (w ? -b - s : -b + s) / a;
      if (t <= best) continue;
      const z = o[2] + d[2] * t;
      if (z < z0 || z > z1) continue;
      const r = r0 + k * (z - z0);
      if (r < 0) continue;
      best = t;
      n = [o[0] + d[0] * t, o[1] + d[1] * t, -k * r];
    }
  }
  for (const [end, up] of [[rows[0]!, -1], [rows[rows.length - 1]!, 1]] as const) {
    if (Math.abs(d[2]) < 1e-9) continue;
    const t = (end[0] - o[2]) / d[2];
    if (t > best && (o[0] + d[0] * t) ** 2 + (o[1] + d[1] * t) ** 2 <= end[1] ** 2) {
      best = t;
      n = [0, 0, up];
    }
  }
  return best === -Infinity ? null : { t: best, n };
};

const boxMeet: Meet = (o, d) => {
  let far = Infinity;
  let near = -Infinity;
  let axis = 0;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]!) < 1e-9) {
      if (Math.abs(o[i]!) > 1) return null;
      continue;
    }
    const [a, b] = [(-1 - o[i]!) / d[i]!, (1 - o[i]!) / d[i]!];
    const [lo, hi] = a < b ? [a, b] : [b, a];
    near = Math.max(near, lo);
    if (hi < far) {
      far = hi;
      axis = i;
    }
  }
  if (near > far) return null;
  const n: [number, number, number] = [0, 0, 0];
  n[axis] = Math.sign(o[axis]! + d[axis]! * far);
  return { t: far, n };
};

/** A board cut to an outline (across, up), `half` thick each way, its edges rounded `round` deep. */
const cutMeet = (line: readonly (readonly [number, number])[], half: number, round: number): Meet => {
  // Which way round it was drawn says which side of each edge is out.
  const way = Math.sign(line.reduce((s, [bx, bz], i) => { const [ax, az] = line[(i || line.length) - 1]!; return s + ax * bz - bx * az; }, 0));
  return (o, d) => {
  let best = -Infinity;
  let n: V3 = [0, 1, 0];
  const edge = (x: number, z: number): { in: boolean; far: number; nx: number; nz: number } => {
    let inside = false;
    let far = Infinity;
    let [nx, nz] = [0, 0];
    for (let i = 0, j = line.length - 1; i < line.length; j = i++) {
      const [ax, az] = line[j]!;
      const [bx, bz] = line[i]!;
      if (bz > z !== az > z && x < ((ax - bx) * (z - bz)) / (az - bz) + bx) inside = !inside;
      const l = (bx - ax) ** 2 + (bz - az) ** 2 || 1;
      const u = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l));
      const [ex, ez] = [ax + (bx - ax) * u - x, az + (bz - az) * u - z];
      const m = Math.hypot(ex, ez);
      if (m < far) [far, nx, nz] = [m, ex / (m || 1), ez / (m || 1)];
    }
    return { in: inside, far, nx, nz };
  };
  if (Math.abs(d[1]) > 1e-9)
    for (const s of [1, -1]) {
      const t = (s * half - o[1]) / d[1];
      if (t <= best) continue;
      const e = edge(o[0] + d[0] * t, o[2] + d[2] * t);
      if (!e.in) continue;
      const tip = Math.max(0, 1 - e.far / round);
      best = t;
      n = [e.nx * tip * 1.3, s * (1 - tip * 0.6), e.nz * tip * 1.3];
    }
  for (let i = 0, j = line.length - 1; i < line.length; j = i++) {
    const [ax, az] = line[j]!;
    const [bx, bz] = line[i]!;
    const [ex, ez] = [bz - az, ax - bx];
    const den = ex * d[0] + ez * d[2];
    if (Math.abs(den) < 1e-9) continue;
    const t = (ex * (ax - o[0]) + ez * (az - o[2])) / den;
    if (t <= best || Math.abs(o[1] + d[1] * t) > half) continue;
    const [x, z] = [o[0] + d[0] * t, o[2] + d[2] * t];
    const u = ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2 || 1);
    if (u < 0 || u > 1) continue;
    const l = Math.hypot(ex, ez) || 1;
    best = t;
    n = [(ex / l) * way, 0, (ez / l) * way];
  }
  return best === -Infinity ? null : { t: best, n };
  };
};

/** A turned body's outline drawn smooth through a few heights. */
export function turnedBy(points: readonly (readonly [number, number])[], steps = 4): (readonly [number, number])[] {
  const out: (readonly [number, number])[] = [];
  for (let i = 0; i + 1 < points.length; i++) {
    const [a, b, c, d] = [points[Math.max(0, i - 1)]!, points[i]!, points[i + 1]!, points[Math.min(points.length - 1, i + 2)]!];
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const r = 0.5 * (2 * b[1] + (c[1] - a[1]) * t + (2 * a[1] - 5 * b[1] + 4 * c[1] - d[1]) * t * t + (3 * b[1] - a[1] - 3 * c[1] + d[1]) * t * t * t);
      out.push([b[0] + (c[0] - b[0]) * t, Math.max(0, r)]);
    }
  }
  return [...out, points[points.length - 1]!];
}

export class Build {
  private solids: Solid[] = [];
  private stamps: Stamp[] = [];
  private at: Place = HERE;
  /** Where the wind-up key goes in. */
  key: V3 | null = null;

  /** Everything `make` adds is placed by `p`, inside whatever it's called in. */
  in(p: Place, make: () => void): this {
    const was = this.at;
    this.at = within(was, p);
    make();
    this.at = was;
    return this;
  }
  private solid(place: Place, meet: Meet, box: readonly V3[], paint: Paint, group: string) {
    this.solids.push({ place: within(this.at, place), meet, box, paint, group });
  }
  ball(group: string, at: V3, r: number | V3, paint: Paint, turned: Place = HERE) {
    const s = typeof r === "number" ? size(r) : size(...r);
    this.solid({ ...within(turned, s), at }, ballMeet, cornersOf(1, 1, -1, 1), paint, group);
  }
  /** A turned body standing at `at`: `[height, radius]` from the bottom up. */
  lathe(group: string, at: V3, rows: readonly (readonly [number, number])[], paint: Paint, turned: Place = HERE) {
    const r = Math.max(...rows.map((p) => p[1]));
    this.solid({ ...turned, at }, latheMeet(rows), cornersOf(r, r, rows[0]![0], rows[rows.length - 1]![0]), paint, group);
  }
  /** A round limb from `a` to `b`. */
  limb(group: string, a: V3, b: V3, ra: number, rb: number, paint: Paint) {
    const v: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const l = Math.hypot(...v) || 0.001;
    const z = times(v, 1 / l);
    const side: V3 = Math.abs(z[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
    const cross = (p: V3, q: V3): V3 => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
    const y0 = cross(z, side);
    const y = times(y0, 1 / Math.hypot(...y0));
    const x = cross(y, z);
    this.lathe(group, a, [[0, ra], [l, rb]], paint, { x, y, z, at: [0, 0, 0] });
    this.ball(group, a, ra, paint);
    this.ball(group, b, rb, paint);
  }
  box(group: string, at: V3, half: V3, paint: Paint, turned: Place = HERE) {
    this.solid({ ...within(turned, size(...half)), at }, boxMeet, cornersOf(1, 1, -1, 1), paint, group);
  }
  /** A board cut to an outline (across, up). */
  cut(group: string, at: V3, line: readonly (readonly [number, number])[], half: number, paint: Paint, round = 3, turned: Place = HERE) {
    const xs = line.map((p) => p[0]);
    const zs = line.map((p) => p[1]);
    const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    const box = [x0, x1].flatMap((x) => [-half, half].flatMap((y) => [z0, z1].map((z): V3 => [x, y, z])));
    this.solid({ ...turned, at }, cutMeet(line, half, round), box, paint, group);
  }
  /** Typed pixels (`.` skips) laid on a surface at `at` that faces `out`: drawn when we see that side. */
  stamp(at: V3, out: V3, rows: readonly string[]) {
    this.stamps.push({ at: spot(this.at, at), out: turnVec(this.at, out), rows });
  }
  /** How high it reaches. */
  top(): number {
    return Math.max(...this.solids.flatMap((s) => s.box.map((v) => spot(s.place, v)[2])));
  }
  /** Where the key goes in, here. */
  keyAt(at: V3) {
    this.key = spot(this.at, at);
  }

  /** The picture, `w` by `h`, with the ground under its middle at (`fx`, `fy`), seen with the whole thing turned by `view` degrees (0: its face). */
  draw(w: number, h: number, fx: number, fy: number, view: number): { rows: string[]; key: readonly [number, number] | null } {
    const turn = spin(view);
    const deep = new Float32Array(w * h).fill(-1e9);
    const who = new Int16Array(w * h).fill(-1);
    const keys = new Array<string>(w * h).fill(".");
    const groups: string[] = [];
    /** A spot in space on the screen: across, down, and how near. */
    const seen = (v: V3): V3 => [v[0], v[1] * DOWN - v[2] * FLAT, v[1] * FLAT + v[2] * DOWN];
    for (const s of this.solids) {
      const p = within(turn, s.place);
      const [a, b, c, at] = [seen(p.x), seen(p.y), seen(p.z), seen(p.at)];
      const det = a[0] * (b[1] * c[2] - b[2] * c[1]) - b[0] * (a[1] * c[2] - a[2] * c[1]) + c[0] * (a[1] * b[2] - a[2] * b[1]);
      if (Math.abs(det) < 1e-9) continue;
      // The way back from the screen to the solid's own space, by rows.
      const m = [
        [(b[1] * c[2] - c[1] * b[2]) / det, (c[0] * b[2] - b[0] * c[2]) / det, (b[0] * c[1] - c[0] * b[1]) / det],
        [(c[1] * a[2] - a[1] * c[2]) / det, (a[0] * c[2] - c[0] * a[2]) / det, (c[0] * a[1] - a[0] * c[1]) / det],
        [(a[1] * b[2] - b[1] * a[2]) / det, (b[0] * a[2] - a[0] * b[2]) / det, (a[0] * b[1] - b[0] * a[1]) / det],
      ] as const;
      let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
      for (const q of s.box) {
        const [x, y] = [a[0] * q[0] + b[0] * q[1] + c[0] * q[2] + at[0], a[1] * q[0] + b[1] * q[1] + c[1] * q[2] + at[1]];
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
      let g = groups.indexOf(s.group);
      if (g < 0) g = groups.push(s.group) - 1;
      const d: V3 = [m[0][2], m[1][2], m[2][2]];
      const { ramp, bias = 0, spots } = s.paint;
      for (let Y = Math.max(0, Math.floor(y0 + fy)); Y <= Math.min(h - 1, Math.ceil(y1 + fy)); Y++)
        for (let X = Math.max(0, Math.floor(x0 + fx)); X <= Math.min(w - 1, Math.ceil(x1 + fx)); X++) {
          const [sx, sy] = [X + 0.5 - fx - at[0], Y + 0.5 - fy - at[1]];
          const o: V3 = [m[0][0] * sx + m[0][1] * sy, m[1][0] * sx + m[1][1] * sy, m[2][0] * sx + m[2][1] * sy];
          const hit = s.meet(o, d);
          const i = Y * w + X;
          if (!hit || hit.t + at[2] <= deep[i]!) continue;
          deep[i] = hit.t + at[2];
          who[i] = g;
          const [n0, n1, n2] = hit.n;
          const [nx, ny, nz] = [m[0][0] * n0 + m[1][0] * n1 + m[2][0] * n2, m[0][1] * n0 + m[1][1] * n1 + m[2][1] * n2, m[0][2] * n0 + m[1][2] * n1 + m[2][2] * n2];
          const l = Math.hypot(nx, ny, nz) || 1;
          const lit = (nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]) / l;
          const v = 0.42 + 0.56 * lit + bias;
          const from = spots?.(o[0] + d[0] * hit.t, o[1] + d[1] * hit.t, o[2] + d[2] * hit.t) ?? ramp;
          keys[i] = from[Math.max(0, Math.min(from.length - 1, Math.floor(v * from.length)))]!;
        }
    }
    // A solid well in front of another is cut out from it: the one behind gives up the pixel beside it.
    const lined = keys.slice();
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (who[i]! < 0) continue;
        const over = (j: number) => who[j]! >= 0 && who[j] !== who[i] && deep[j]! > deep[i]! + 0.9;
        if ((x > 0 && over(i - 1)) || (x < w - 1 && over(i + 1)) || (y > 0 && over(i - w)) || (y < h - 1 && over(i + w))) lined[i] = "k";
      }
    for (const s of this.stamps) {
      const p = seen(spot(turn, s.at));
      const out = seen(turnVec(turn, s.out));
      if (out[2] < 0.25 * Math.hypot(...out)) continue;
      const wide = Math.max(...s.rows.map((r) => r.length));
      const [left, top] = [Math.round(p[0] + fx - wide / 2), Math.round(p[1] + fy - s.rows.length / 2)];
      s.rows.forEach((row, j) => {
        for (let k = 0; k < row.length; k++) {
          const [X, Y] = [left + k, top + j];
          const i = Y * w + X;
          if (row[k] === "." || X < 0 || Y < 0 || X >= w || Y >= h || who[i]! < 0 || deep[i]! > p[2] + 3) continue;
          lined[i] = row[k]!;
        }
      });
    }
    const key = this.key && seen(spot(turn, this.key));
    return { rows: Array.from({ length: h }, (_, y) => lined.slice(y * w, y * w + w).join("")), key: key && [Math.round(key[0] + fx), Math.round(key[1] + fy)] };
  }
}
