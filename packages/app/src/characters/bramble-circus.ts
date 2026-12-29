/**
 * Bramble, the circus bear who ran away with Babur (Eric, Dec 28; docs/decisions/2026-12-28-bramble-circus.md): the bear of bramble.ts, his
 * size and his poses, in a crooked party hat and a big ruffled clown collar, on a unicycle. The hat and the collar hang on his head and neck,
 * the wheel and his legs are one lower half, and `dress` puts them on any of his animations. His frame is taller by the wheel's `rise`.
 * Gone wild, with his hat and collar on: bramble-circus-wild.ts.
 */
import { boxOf, scan, smooth, type Box, type Painter, type Pt } from "./bramble-paint.ts";
import { ATTACK_REACH, BEAR, BEAR_ATTACK, BRAMBLE_PALETTE, GROUND, NECK, OX, OY, bearLayers, idleDip, neckOf, part, poseOf, rad, spin, type BearPose } from "./bramble.ts";
import { lazyAnim, type Anim, type Character, type Frame, type Layer, type Speck } from "./sprite.ts";

export const CIRCUS_PALETTE: Record<string, string> = {
  ...BRAMBLE_PALETTE,
  l: "#0d4a48", m: "#14716a", o: "#1f9c8c", p: "#66d6bf", // teal: his hat
  q: "#b7a184", r: "#efdfbd", y: "#fff8e6", // cream: the hat's dots, the tire
  D: "#8388a6", E: "#b9bed3", H: "#e4e7f1", J: "#ffffff", // the collar's white
  K: "#7a1424", L: "#b5243a", M: "#e04850", P: "#ff9a8c", // berry red: the pom-pom, the wheel's rim, fork and saddle
  Q: "#8a5a10", R: "#d3941c", W: "#ffc94a", X: "#fff0b0", // brass
  Y: "#3a3d4e", Z: "#7d8399", "0": "#c5cbdb", // steel
};

type V3 = readonly [number, number, number];
const dot3 = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit3 = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** Light from the top left, toward us. */
const LIGHT = unit3([-0.55, -0.7, 0.5]);
const pick = (ramp: string, v: number) => ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(v * ramp.length)))]!;
export const r1 = (v: number) => Math.round(v * 10) / 10;

// ---- The collar: two frills round his neck, each a ring in space whose edge goes up and down in pleats, seen from a little above.

interface Frill { r: number; inner: number; droop: number; wave: number; n: number; up: number }
const FRILLS: readonly Frill[] = [
  { r: 20.5, inner: 9, droop: 5, wave: 2.7, n: 11, up: -1.5 },
  { r: 16.5, inner: 8, droop: 2.5, wave: 2.4, n: 11, up: 2.5 },
];
export const COLLAR_AT: Pt = [54.5, 35.5];
/** `turn`: degrees it's tipped off its rest; `flap`: how far its edge is thrown up (its pleats open), `sway` the pleats run round it. */
export function frill(i: number, turn: number, flap: number, sway: number, dx: number, dy: number): Layer {
  const f = FRILLS[i]!;
  const box: Box = [24, 8, 62, 56];
  return part(`collar${i}:${turn},${flap},${sway}`, box, (p) => {
    const a = rad(-37 + turn);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const see = 0.46;
    const lie = Math.sqrt(1 - see * see);
    const U: V3 = [c, s, 0];
    const V: V3 = [-s * see, c * see, lie];
    const N: V3 = [s * lie, -c * lie, see];
    const place = (t: number, u: number): V3 => {
      const d = f.inner + (f.r - f.inner) * u;
      const h = f.up - (f.droop - flap) * u * u + f.wave * u * Math.cos(f.n * t + sway + i * 1.6);
      return [0, 1, 2].map((k) => d * (Math.cos(t) * U[k]! + Math.sin(t) * V[k]!) + h * N[k]!) as unknown as V3;
    };
    // (The nearest point at each pixel first, in plain numbers, then only those are shaded: a tilt of it is painted in a millisecond.)
    const deep = new Float64Array(box[2] * box[3]).fill(-1e9);
    const [atT, atU] = [new Float64Array(deep.length), new Float64Array(deep.length)];
    for (let t = 0; t < Math.PI * 2; t += 0.012) {
      const [ct, st, crest] = [Math.cos(t), Math.sin(t), Math.cos(f.n * t + sway + i * 1.6)];
      const [ax, ay, az] = [ct * U[0] + st * V[0], ct * U[1] + st * V[1], ct * U[2] + st * V[2]];
      for (let u = 0; u <= 1; u += 0.04) {
        const d = f.inner + (f.r - f.inner) * u;
        const h = f.up - (f.droop - flap) * u * u + f.wave * u * crest;
        const z = d * az + h * N[2];
        const [x, y] = [Math.floor(COLLAR_AT[0] + d * ax + h * N[0]) - box[0], Math.floor(COLLAR_AT[1] + d * ay + h * N[1]) - box[1]];
        const o = y * box[2] + x;
        if (x < 0 || x >= box[2] || y < 0 || y >= box[3] || deep[o]! >= z) continue;
        deep[o] = z;
        atT[o] = t;
        atU[o] = u;
      }
    }
    for (let o = 0; o < deep.length; o++) {
      if (deep[o] === -1e9) continue;
      const [t, u] = [atT[o]!, atU[o]!];
      const [q, a1, a2] = [place(t, u), place(t + 0.02, u), place(t, u + 0.05)];
      let n = unit3(cross([a1[0] - q[0], a1[1] - q[1], a1[2] - q[2]], [a2[0] - q[0], a2[1] - q[1], a2[2] - q[2]]));
      if (n[2] < 0) n = [-n[0], -n[1], -n[2]];
      const crest = Math.cos(f.n * t + sway + i * 1.6);
      const v = 0.24 + 0.42 * dot3(n, LIGHT) + 0.3 * crest + 0.14 * u;
      p.dot(box[0] + (o % box[2]), box[1] + Math.floor(o / box[2]), u > 0.94 && crest > -0.5 ? "J" : pick("DEHJ", v));
    }
  }, dx, dy);
}

// ---- The hat: a tall cone with dots, its brass band, a pom-pom of ribbon, and the string under his chin.

export const HAT_AT: Pt = [50.5, 11.5];
const HAT = { half: 8.2, high: 22, lean: 17 };
export function hat(tilt: number, tip: number, dx: number, dy: number, about: Pt = NECK): Layer {
  const at = (p: Pt): Pt => spin(spin([HAT_AT[0] + p[0], HAT_AT[1] - p[1]], HAT_AT, HAT.lean + tip), about, tilt);
  const { half, high } = HAT;
  const brim = Array.from({ length: 9 }, (_, i): Pt => { const a = (Math.PI * i) / 8; return at([half * Math.cos(a), -2.6 * Math.sin(a)]); });
  const cone: Pt[] = [...brim, at([-1.2, high]), at([1.2, high])];
  return part(`hat:${tilt},${tip},${about[0]}`, boxOf([cone], GROUND), (p) => {
    p.fill(cone, { ramp: "lmmoop", round: 8, bias: 0.04 });
    const [x0, y0, w, h] = boxOf([cone], GROUND);
    const mask = scan(cone, x0, y0, w, h);
    const inside = (x: number, y: number) => x >= x0 && y >= y0 && x < x0 + w && y < y0 + h && mask[(y - y0) * w + x - x0] === 1;
    const stamp = (cx: number, cy: number, rows: readonly string[]) => {
      const [X, Y] = at([cx, cy]);
      rows.forEach((row, j) => [...row].forEach((k, i) => { const [x, y] = [Math.round(X - row.length / 2) + i, Math.round(Y - rows.length / 2) + j]; if (k !== "." && inside(x, y)) p.dot(x, y, k); }));
    };
    const big = [".yy.", "yyyr", "yyrr", ".rr."];
    stamp(-4.6, 5, big); stamp(2.6, 4, big); stamp(-1.2, 10.3, big); stamp(3.6, 11.5, ["yy", "yr"]); stamp(-0.6, 16.6, ["yy", "yr"]);
    // Its band, round the front of the cone.
    for (let i = 0; i <= 60; i++) {
      const a = (Math.PI * i) / 60;
      for (const up of [-1.2, -0.6, 0, 0.8, 1.6]) {
        const [x, y] = at([half * 0.97 * Math.cos(a), -2.5 * Math.sin(a) + up + 0.3]);
        if (inside(Math.floor(x), Math.floor(y))) p.dot(Math.floor(x), Math.floor(y), up > 1 ? (i > 34 ? "X" : "W") : up >= 0 && i > 20 ? "W" : "R");
      }
    }
  }, dx, dy);
}
/** The pom-pom, thrown `swing` degrees off the hat's tip as he moves. */
export function pom(tilt: number, tip: number, swing: number, dx: number, dy: number, about: Pt = NECK): Layer {
  const top: Pt = [HAT_AT[0], HAT_AT[1] - HAT.high - 3.2];
  const [cx, cy] = spin(spin(spin(top, [HAT_AT[0], HAT_AT[1] - HAT.high + 1], swing), HAT_AT, HAT.lean + tip), about, tilt);
  const loops = Array.from({ length: 18 }, (_, i): Pt => { const a = (i * Math.PI) / 9 + rad(swing); const r = i % 2 ? 4.2 : 6.3; return [cx + r * Math.cos(a), cy + r * 0.95 * Math.sin(a)]; });
  return part(`pom:${tilt},${tip},${swing},${about[0]}`, boxOf([loops], GROUND), (p) => {
    p.fill(loops, { ramp: "KLMMP", round: 5, bias: 0.05 });
    // The ribbon's loops: a dark crease between each two.
    for (let i = 0; i < 9; i++) {
      const a = ((2 * i + 1) * Math.PI) / 9 + rad(swing);
      for (const r of [1.6, 2.6, 3.5]) p.dot(Math.floor(cx + r * Math.cos(a)), Math.floor(cy + r * Math.sin(a)), "K");
    }
    p.dot(Math.floor(cx), Math.floor(cy), "P");
  }, dx, dy);
}
/** The thin string from the hat's band, over the ear it holds down, round his cheek to his chin. */
export function string(tilt: number, dx: number, dy: number): Layer {
  const pts = ([[58.5, 13.5], [60.5, 20], [58.5, 28], [53.5, 35], [47, 39.5]] as Pt[]).map((q) => spin(q, NECK, tilt));
  return part(`hatstring:${tilt}`, boxOf([pts], GROUND), (p) => {
    for (let i = 0; i + 1 < pts.length; i++)
      for (let t = 0; t <= 1; t += 0.05) p.dot(Math.floor(pts[i]![0] + (pts[i + 1]![0] - pts[i]![0]) * t), Math.floor(pts[i]![1] + (pts[i + 1]![1] - pts[i]![1]) * t), "J");
  }, dx, dy, false);
}

// ---- What he rides.

export const WHEEL = { x: 57, r: 18, crank: 8, rise: 24 };
const wheelY = GROUND + WHEEL.rise - WHEEL.r;
/** The near pedal, `roll` degrees round from its rest (behind the hub, a little up); the far one is across from it. */
const NEAR_PEDAL = -22;
const pedal = (near: boolean, roll: number): Pt => {
  const a = rad(NEAR_PEDAL + roll + (near ? 0 : 180));
  return [WHEEL.x + WHEEL.crank * Math.cos(a), wheelY + WHEEL.crank * Math.sin(a)];
};
const bar = (p: Painter, a: Pt, b: Pt, w: number, ramp: string) => {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const [ux, uy] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
  for (let y = Math.floor(Math.min(a[1], b[1]) - w); y <= Math.max(a[1], b[1]) + w; y++)
    for (let x = Math.floor(Math.min(a[0], b[0]) - w); x <= Math.max(a[0], b[0]) + w; x++) {
      const [qx, qy] = [x + 0.5 - a[0], y + 0.5 - a[1]];
      const t = qx * ux + qy * uy;
      const side = (qx * -uy + qy * ux) * (uy - ux > 0 ? -1 : 1);
      if (t >= 0 && t <= len && Math.abs(side) <= w / 2) p.dot(x, y, pick(ramp, 0.98 - (side / w + 0.5)));
    }
};
/** `seat`: how far his seat has moved with him, over the wheel that has rolled `dx`: the fork leans between the two. */
function unicycle(roll: number, dx: number, seat = 0): { behind: Layer[]; front: Layer[] } {
  const { x: cx, r } = WHEEL;
  const cy = wheelY;
  const box: Box = [cx - r - 1, cy - r - 1, 2 * r + 2, 2 * r + 2];
  const [near, far] = [pedal(true, roll), pedal(false, roll)];
  const crank = (n: boolean, q: Pt): Layer[] => [
    part(`crank${n}:${roll}`, [cx - 12, cy - 12, 24, 24], (p) => bar(p, [cx, cy], q, 2.4, "YZ0"), dx, 0),
    part(`pedal${n}`, [0, 0, 11, 3], (p) => p.stamp(["0000000000Z", "ZZZZZZZZZZY", "YYYYYYYYYYY"], 0, 0), Math.round(q[0]) - 5 + dx, Math.round(q[1])),
  ];
  const wheel = part("wheel", box, (p) => {
    for (let y = cy - r; y < cy + r; y++)
      for (let x = cx - r; x < cx + r; x++) {
        const [qx, qy] = [x + 0.5 - cx, y + 0.5 - cy];
        const d = Math.hypot(qx, qy);
        if (d > r || d < r - 5) continue;
        const lit = (-qx * 0.55 - qy * 0.7) / d;
        // Its cream tire, its red rim inside it.
        const inner = d < r - 3.2;
        p.dot(x, y, inner ? pick("KLMP", 0.5 - lit * 0.45) : pick("qrryy", 0.55 + lit * 0.45));
      }
  }, dx, 0);
  const spokes = part(`spokes:${((roll % 60) + 60) % 60}`, box, (p) => {
    for (let i = 0; i < 6; i++) {
      const a = rad(roll + i * 60 + 20);
      for (let d = 2; d < r - 4.5; d += 0.5) p.dot(Math.floor(cx + d * Math.cos(a)), Math.floor(cy + d * Math.sin(a)), "0");
    }
  }, dx, 0, false);
  const hub = part("hub", [cx - 4, cy - 4, 8, 8], (p) => p.stamp([".WW.", "WXWR", "WWRR", ".RQ."], cx - 2, cy - 2), dx, 0);
  const top = cx + 9 + seat - dx;
  const fork = part(`fork:${top - cx}`, [Math.min(top, cx) - 4, 70, Math.abs(top - cx) + 9, cy - 68], (p) => bar(p, [top, 74], [cx, cy], 3.4, "KLMP"), dx, 0);
  // The saddle under his seat, its back curled up behind him.
  const saddle = part("saddle", [60, 68, 27, 16], (p) => {
    p.fill(smooth([[62, 76], [70, 75.5], [77, 73.5], [83, 72.5], [85, 74.5], [82, 77.5], [74, 80], [64, 81]]), { ramp: "KLMMP", round: 4 });
    for (let x = 71; x < 84; x++) p.dot(x, Math.round(80.5 - (x - 71) * 0.27), x % 3 ? "R" : "X");
  }, seat, 0);
  return { behind: [...crank(false, far)], front: [spokes, wheel, fork, saddle, ...crank(true, near), hub] };
}

// ---- Him, dressed and riding.

/** What hangs on his head and neck, and how it's thrown: worked out from how he moves (`dress`), never drawn for a pose. */
export interface Thrown { hatTip?: number; pom?: number; collar?: number; flap?: number; sway?: number }
export interface CircusPose extends BearPose, Thrown {
  /** The wheel, moved along the ground: it turns as it rolls, and his feet go round with its pedals. */
  along?: number;
}
export const round = (v: number, to: number) => Math.round(v / to) * to;

/** Collar and hat on any drawing of him: put his collar under his head, his hat over it. `at`: how far his neck and head have moved. */
export function wear(layers: Layer[], pose: BearPose, { hatTip = 0, pom: swing = 0, collar = 0, flap = 0, sway = 0 }: Thrown): Layer[] {
  const { neck, head, tilt } = neckOf(pose);
  const face = layers.filter((l) => l.part.startsWith("head:") || l.part.startsWith("eartrue"));
  const [turn, fl, sw, tip] = [round(collar, 2), Math.round(flap), r1(round(sway, 0.4)), round(hatTip, 2)];
  return [
    ...layers.filter((l) => !face.includes(l)),
    frill(0, turn, fl, sw, ...neck), frill(1, turn, fl, sw, ...neck),
    ...face,
    pom(tilt, tip, round(swing, 5), ...head), hat(tilt, tip, ...head), string(tilt, ...head),
  ];
}

/** The lower half: the unicycle and his legs on its pedals, under any pose of his. */
export function ridingLayers({ along = 0, ...pose }: CircusPose): Layer[] {
  const dx = Math.round(along);
  const bx = Math.round(pose.dx ?? 0);
  const roll = round((along / WHEEL.r) * 57.3, 5);
  // Off it, down on the ground, the wheel standing behind his back.
  if (pose.sat) return [...parked(7), ...footLayers(pose).map((l) => ({ ...l, x: l.x + (/^(jar|pool)/.test(l.part) ? 26 : 0), y: l.y + WHEEL.rise }))];
  const { behind, front } = unicycle(roll, dx, bx);
  const [n, f] = [pedal(true, roll), pedal(false, roll)];
  // (His feet's middles at rest: 60.5 and 42.5; a step's second number is up. On the seat he sinks only a little.)
  const base: BearPose = {
    ...pose, sink: Math.min(3, pose.sink ?? 0), air: 0, earN: Math.max(3, pose.earN ?? 3),
    stepN: [Math.round(n[0] - 60.5) + dx - bx, GROUND - Math.round(n[1])],
    stepF: [Math.round(f[0] - 42.5) + dx - bx, GROUND - Math.round(f[1])],
  };
  const all = wear(bearLayers(base), base, pose);
  const at = (name: string) => all.findIndex((l) => l.part.startsWith(name));
  const [legF, tail] = [at("legF"), at("tail")];
  const up = Math.round(pose.air ?? 0);
  return [...all.slice(0, legF), ...behind, ...all.slice(legF, tail), ...front, ...all.slice(tail)].map((l) => (up ? { ...l, y: l.y - up } : l));
}
/** On foot (on the board: his attack on a king), dressed. */
export const footLayers = (pose: CircusPose): Layer[] => wear(bearLayers({ ...pose, earN: 3 }), { ...pose, earN: 3 }, pose);
/** The wand held out level, his hand comes in with it: it never reaches farther from him than it does at rest. */
const tucked = (p: BearPose): BearPose => {
  const out = Math.min(1, Math.max(0, 1 - (Math.abs((p.deg ?? -240) + 200) - 14) / 22));
  return out > 0 ? { ...p, wand: [(p.wand?.[0] ?? 0) + Math.round(7 * out), p.wand?.[1] ?? 0] } : p;
};

/** He never hops higher than this on the wheel: his hat's tip is on a phone's screen. */
const HOP = 4;
/** The wheel by itself at his place while he's off it, standing up, its saddle right over it: whole while he's away, and all behind him when he stands there. */
export const parked = (dx = 0): Layer[] => { const { behind, front } = unicycle(0, dx, dx - 16); return [...behind, ...front]; };

interface Dress {
  /** He's off the wheel. */
  foot?: boolean;
  /** Where he and the wheel have rolled to, `t` of the way through. */
  roll?: (t: number) => number;
  /** He keeps his balance: how many times in the animation the wheel rocks back and forth under him, his feet going with the pedals. */
  rock?: number;
  /** A pose changed on the wheel: 24 px up, his arm comes down lower for a blow to land on the ground. */
  pose?: (p: BearPose) => BearPose;
  /** What flies lands on the ground, under the wheel (a blow's honey). */
  splat?: boolean;
}
/** How far the wheel rocks each way, px (16 degrees of a turn). */
const ROCK = 5;
/**
 * One of his animations as it is, dressed: each drawing's own pose, on the wheel; the wheel goes against his lean; the hat, the pom-pom and
 * the collar are thrown by a spring from how his head moved since the frame before, so nobody draws them.
 */
export function dress(anim: Anim, { foot = false, roll, rock = 0, pose: change = (p) => p, splat = false }: Dress = {}): Anim {
  let [angle, speed, flap] = [0, 0, 0];
  let last: Pt | null = null;
  const total = anim.frames.reduce((t, f) => t + f.ms, 0);
  let since = 0;
  const run = (): Frame[] =>
    anim.frames.map((f) => {
      const drawn = poseOf(f.layers);
      const pose = drawn && change(drawn);
      const specks = f.specks && { specks: f.specks.map(splat ? down : low).filter(([x]) => foot || x >= FARTHEST) };
      const t = since / total;
      since += f.ms;
      if (!pose) return foot ? f : { ...f, ...specks };
      const { head, tilt } = neckOf(pose);
      const now: Pt = [head[0] - tilt * 0.35, head[1]];
      const steps = Math.max(1, Math.min(4, Math.round(f.ms / 75)));
      const [vx, vy] = last ? [now[0] - last[0], now[1] - last[1]] : [0, 0];
      last = now;
      speed -= vx * 7;
      flap = Math.max(-1, Math.min(4, flap * 0.5 + vy * 0.6));
      for (let k = 0; k < steps; k++) { speed = (speed - angle * 0.4) * 0.62; angle = Math.max(-40, Math.min(40, angle + speed)); }
      const thrown: Thrown = { pom: angle, hatTip: angle * 0.22, collar: angle * 0.2, flap: Math.max(0, flap), sway: angle / 30 };
      if (foot) return { ...f, layers: footLayers({ ...pose, ...thrown }).map((l) => ({ ...l, x: l.x + ATTACK_REACH })) };
      const go = roll?.(t) ?? 0;
      const along = pose.sat ? 0 : go - (pose.lean ?? 0) * 0.25 + ROCK * Math.sin(2 * Math.PI * rock * t);
      const layers = ridingLayers({ ...tucked(pose), ...thrown, dx: (pose.dx ?? 0) + go, air: Math.min(HOP, pose.air ?? 0), along });
      return { ...f, layers: [...layers, ...f.layers.filter((l) => l.part.startsWith("swoosh")).map((l) => ({ ...l, x: l.x + 14 }))], ...specks };
    });
  // (A loop is run twice, so its first frame follows its last.)
  if (anim.loop) { run(); since = 0; }
  return { loop: anim.loop, frames: run() };
}
/** What flies from him is gone before it's farther out than his wand ever is, so nothing of it lies over the board's numbers. */
const FARTHEST = BEAR.foot[0] - 50;
/** Dust and his landing's shadow are on the ground, under the wheel. */
const down = ([x, y, k]: Speck): Speck => [x, y + WHEEL.rise, k];
const low = (s: Speck): Speck => ("tTz".includes(s[2]) ? down(s) : s);

/**
 * The wobble (now and then in his idle, between two breaths): he sways, goes too far back, throws his arms up, swings over
 * to the front, catches himself, and stands proud.
 */
const KEYS: readonly { ms: number; pose: CircusPose }[] = [
  { ms: 420, pose: {} },
  { ms: 380, pose: { lean: 3, breath: 1, along: 2, pom: -10, sway: 0.4 } },
  { ms: 340, pose: { lean: -3, along: -4, dx: -1, hatTip: 2, pom: 10, collar: 2, sway: -0.4, wand: [0, -1] } },
  { ms: 300, pose: { lean: 5, along: 5, dx: 1, tilt: -3, hatTip: -4, pom: -20, collar: -4, sway: 0.8, eyes: "wide", jar: [0, 2], wand: [-1, 1] } },
  { ms: 260, pose: { lean: -11, along: -7, dx: 0, tilt: 9, hatTip: 8, pom: 35, collar: 8, flap: 3, sway: -1.2, eyes: "wide", jaw: 12, jar: [-1, -5], wand: [2, -4], deg: -104, earF: 2, slosh: 2 } },
  { ms: 260, pose: { lean: 12, along: 9, dx: 1, tilt: -9, hatTip: -10, pom: -40, collar: -10, flap: 4, sway: 1.4, eyes: "wide", jaw: 12, jar: [-2, 5], wand: [-2, 4], deg: -122, earF: 2, slosh: 1 } },
  { ms: 240, pose: { lean: -5, along: -4, tilt: 3, hatTip: 6, pom: 25, collar: 4, flap: 2, sway: -0.8, eyes: "shut", jar: [0, -2], wand: [1, -1], deg: -114, slosh: 1 } },
  { ms: 240, pose: { lean: 3, along: 2, tilt: 0, hatTip: -4, pom: -15, collar: -2, flap: 1, sway: 0.4, eyes: "half" } },
  { ms: 520, pose: { lean: -2, breath: 2, tilt: 6, hatTip: 2, pom: 5, eyes: "joy" } },
  { ms: 420, pose: { lean: -1, breath: 1, tilt: 3, eyes: "joy" } },
];
const NONE = { lean: 0, breath: 0, along: 0, dx: 0, tilt: 0, hatTip: 0, pom: 0, collar: 0, flap: 0, sway: 0, jaw: 0, earF: 0, slosh: 0, deg: -116, jar: [0, 0], wand: [0, 0] };
const wobble = lazyAnim((): Anim => {
  const frames: Frame[] = [];
  KEYS.forEach((k, i) => {
    const [a, b] = [k.pose, KEYS[(i + 1) % KEYS.length]!.pose] as Record<string, unknown>[];
    const n = Math.max(1, Math.round(k.ms / 80));
    for (let j = 0; j < n; j++) {
      const t = j / n;
      const e = t * t * (3 - 2 * t);
      const pose: Record<string, unknown> = { ...a };
      for (const [name, zero] of Object.entries(NONE)) {
        const [v, w] = [a![name] ?? zero, b![name] ?? zero];
        pose[name] = typeof v === "number" ? (name === "slosh" ? v : v + ((w as number) - v) * e) : (v as number[]).map((c, m) => c + ((w as number[])[m]! - c) * e);
      }
      // (At rest exactly: his wand's own numbers, as Eric picked it.)
      if (Math.abs((pose.deg as number) + 116) < 1) delete pose.deg;
      frames.push({ ms: Math.round(k.ms / n / 10) * 10, layers: ridingLayers(pose as CircusPose) });
    }
  });
  return { loop: false, frames };
});

/** On the ground he brings the wand down from over his head; from the seat he bends farther and reaches lower (the wand pointing at the ground). */
const reach = (p: BearPose): BearPose =>
  (p.deg ?? 0) <= -186 && p.film === false && !p.string && (p.lean ?? 0) > 12
    ? { ...p, lean: 26, tilt: (p.tilt ?? 0) - 6, wand: [(p.wand?.[0] ?? 0) + 8, (p.wand?.[1] ?? 0) + 13], deg: -240, reach: 30, jar: [(p.jar?.[0] ?? 0) + 4, (p.jar?.[1] ?? 0) + 2] }
    : p;
/** The sweep's the same; brought back up past level, the wand points a little toward us, so it reaches no farther over the board. */
const sweepReach = (p: BearPose): BearPose => { const q = reach(p); return q === p && p.film === false && (p.deg ?? 0) < -150 && (p.wand?.[0] ?? 0) < 0 ? { ...p, reach: 17 } : q; };
/** Knocked back, the wheel keeps him nearer where he was: he's no wider than at rest behind him. */
const steady = (p: BearPose): BearPose => ({ ...p, dx: Math.min(0, p.dx ?? 0), lean: Math.max(-6, p.lean ?? 0) });
/** Down on the ground, his jar and his wand lie by his feet, so all of it fits beside the board. */
const near = (p: BearPose): BearPose => {
  const { dx, lean } = steady(p);
  return p.sat ? { ...p, dx: 0, spilt: Math.min(4, p.spilt ?? 0) } : { ...p, dx, lean };
};
/** Beside the board he rides: his present animations, dressed, none redrawn. */
const HOW: Readonly<Record<string, Dress>> = {
  thinking: { rock: 2 },
  hurt: { pose: steady },
  defeat: { pose: near },
  capture: { pose: reach, splat: true },
  sweep: { pose: sweepReach, roll: (t) => 2 * Math.min(1, t * 20, (1 - t) * 20) },
  move: { roll: (t) => -4 * Math.sin(Math.PI * Math.min(1, t * 1.15)) },
  victory: { roll: (t) => 2 * Math.sin(2 * Math.PI * t) },
  victoryLoop: { roll: (t) => 2 * Math.sin(2 * Math.PI * t) },
};
/**
 * His idle, about 25 s round: slow breaths, the wheel rocking twice in each to keep his balance; every 12 s or so he dips the wand (Eric,
 * Dec 28), and once a round he wobbles. (A breath's drawings are the same ones every time: only what's new costs a drawing.)
 */
const idle = lazyAnim((): Anim => {
  const breath = dress(BEAR.anims.idle!, { rock: 2 }).frames;
  const dip = dress(idleDip, { rock: 2 }).frames;
  return { loop: true, frames: [...breath, ...breath, ...breath, ...dip, ...breath, ...wobble.frames, ...breath, ...dip] };
});
export const BRAMBLE: Character = {
  ...BEAR,
  w: BEAR.w + 8,
  h: BEAR.h + WHEEL.rise,
  foot: [BEAR.foot[0], BEAR.foot[1] + WHEEL.rise],
  palette: CIRCUS_PALETTE,
  anims: { ...Object.fromEntries(Object.entries(BEAR.anims).map(([n, a]) => [n, lazyAnim(() => dress(a, HOW[n]))])), idle },
};
/** Out front in the town (it draws a boss's `idle` only): one of his breaths on the wheel, so the town's pictures of him stay few. */
export const BRAMBLE_TOWN: Character = {
  ...BRAMBLE,
  id: "bramble-town",
  anims: { idle: lazyAnim(() => dress(BEAR.anims.idle!, { rock: 2 })) },
};
/**
 * The part of him a portrait shows, frame pixels: from his chest up, his hat to its pom-pom's tip, his nose to his collar's back, nothing of
 * them cut (Eric, Dec 28). It's his dip's drawing with the wand down in the jar (kits.ts), so the wand isn't cut by the picture's edge.
 */
export const BRAMBLE_PORTRAIT = { x: OX + 14, y: OY - 22, w: 66, h: 66 } as const;

/** His attack on a king: on the board he's on foot. */
export const BRAMBLE_ATTACK: Character = {
  ...BEAR_ATTACK, palette: CIRCUS_PALETTE,
  anims: Object.fromEntries(Object.entries(BEAR_ATTACK.anims).map(([n, a]) => [n, lazyAnim(() => dress(a, { foot: true }))])),
};
