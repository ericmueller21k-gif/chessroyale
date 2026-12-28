/**
 * A mockup (Dec 28; Eric picked the unicycle): Bramble as the circus bear who ran away with Babur. Today's bear (bramble.ts), same size and
 * same poses, with a crooked party hat and a big ruffled clown collar, on a unicycle. Built for reuse: the hat and the collar hang on his head
 * and neck, the wheel and his legs are one lower half, and `dress` puts them on any of his animations. His frame is taller by `rise`.
 */
import { boxOf, scan, smooth, type Box, type Painter, type Pt } from "./bramble-paint.ts";
import { BRAMBLE_THINGS, BRAMBLE_WILD, MORE, NAPE, wildAt } from "./bramble-wild.ts";
import { ATTACK_REACH, BRAMBLE, BRAMBLE_ATTACK, BRAMBLE_PALETTE, GROUND, NECK, bearLayers, neckOf, part, poseOf, rad, spin, type BearPose } from "./bramble.ts";
import { lazyAnim, type Anim, type Character, type Frame, type Layer, type Speck } from "./sprite.ts";

export const CIRCUS_PALETTE: Record<string, string> = {
  ...BRAMBLE_PALETTE,
  l: "#0d4a48", m: "#14716a", o: "#1f9c8c", p: "#66d6bf", // teal: his hat, the ball
  q: "#b7a184", r: "#efdfbd", y: "#fff8e6", // cream: dots, the ball, the tire
  D: "#8388a6", E: "#b9bed3", H: "#e4e7f1", J: "#ffffff", // the collar's white
  K: "#7a1424", L: "#b5243a", M: "#e04850", P: "#ff9a8c", // berry red: the pom-pom, the ball, the cycle's fork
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
const r1 = (v: number) => Math.round(v * 10) / 10;

// ---- The collar: two frills round his neck, each a ring in space whose edge goes up and down in pleats, seen from a little above.

interface Frill { r: number; inner: number; droop: number; wave: number; n: number; up: number }
const FRILLS: readonly Frill[] = [
  { r: 20.5, inner: 9, droop: 5, wave: 2.7, n: 11, up: -1.5 },
  { r: 16.5, inner: 8, droop: 2.5, wave: 2.4, n: 11, up: 2.5 },
];
const COLLAR_AT: Pt = [54.5, 35.5];
/** `turn`: degrees it's tipped off its rest; `flap`: how far its edge is thrown up (its pleats open), `sway` the pleats run round it. */
function frill(i: number, turn: number, flap: number, sway: number, dx: number, dy: number): Layer {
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
    const deep = new Map<number, number>();
    for (let t = 0; t < Math.PI * 2; t += 0.006)
      for (let u = 0; u <= 1; u += 0.04) {
        const q = place(t, u);
        const [x, y] = [Math.floor(COLLAR_AT[0] + q[0]), Math.floor(COLLAR_AT[1] + q[1])];
        const o = y * 200 + x;
        if ((deep.get(o) ?? -1e9) >= q[2]) continue;
        deep.set(o, q[2]);
        const [a1, a2] = [place(t + 0.02, u), place(t, u + 0.05)];
        let n = unit3(cross([a1[0] - q[0], a1[1] - q[1], a1[2] - q[2]], [a2[0] - q[0], a2[1] - q[1], a2[2] - q[2]]));
        if (n[2] < 0) n = [-n[0], -n[1], -n[2]];
        const crest = Math.cos(f.n * t + sway + i * 1.6);
        const v = 0.24 + 0.42 * dot3(n, LIGHT) + 0.3 * crest + 0.14 * u;
        p.dot(x, y, u > 0.94 && crest > -0.5 ? "J" : pick("DEHJ", v));
      }
  }, dx, dy);
}

// ---- The hat: a tall cone with dots, its brass band, a pom-pom of ribbon, and the string under his chin.

const HAT_AT: Pt = [50.5, 11.5];
const HAT = { half: 8.2, high: 22, lean: 17 };
function hat(tilt: number, tip: number, dx: number, dy: number, about: Pt = NECK): Layer {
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
function pom(tilt: number, tip: number, swing: number, dx: number, dy: number, about: Pt = NECK): Layer {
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
function string(tilt: number, dx: number, dy: number): Layer {
  const pts = ([[58.5, 13.5], [60.5, 20], [58.5, 28], [53.5, 35], [47, 39.5]] as Pt[]).map((q) => spin(q, NECK, tilt));
  return part(`hatstring:${tilt}`, boxOf([pts], GROUND), (p) => {
    for (let i = 0; i + 1 < pts.length; i++)
      for (let t = 0; t <= 1; t += 0.05) p.dot(Math.floor(pts[i]![0] + (pts[i + 1]![0] - pts[i]![0]) * t), Math.floor(pts[i]![1] + (pts[i + 1]![1] - pts[i]![1]) * t), "J");
  }, dx, dy, false);
}

// ---- What he rides.

const WHEEL = { x: 57, r: 18, crank: 8, rise: 24 };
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
function unicycle(roll: number, dx: number): { behind: Layer[]; front: Layer[] } {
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
  const fork = part("fork", [cx - 3, 70, 16, cy - 68], (p) => bar(p, [cx + 9, 74], [cx, cy], 3.4, "KLMP"), dx, 0);
  // The saddle under his seat, its back curled up behind him.
  const saddle = part("saddle", [60, 68, 27, 16], (p) => {
    p.fill(smooth([[62, 76], [70, 75.5], [77, 73.5], [83, 72.5], [85, 74.5], [82, 77.5], [74, 80], [64, 81]]), { ramp: "KLMMP", round: 4 });
    for (let x = 71; x < 84; x++) p.dot(x, Math.round(80.5 - (x - 71) * 0.27), x % 3 ? "R" : "X");
  }, dx, 0);
  return { behind: [...crank(false, far)], front: [spokes, wheel, fork, saddle, ...crank(true, near), hub] };
}

// ---- Him, dressed and riding.

/** What hangs on his head and neck, and how it's thrown: worked out from how he moves (`dress`), never drawn for a pose. */
export interface Thrown { hatTip?: number; pom?: number; collar?: number; flap?: number; sway?: number }
export interface CircusPose extends BearPose, Thrown {
  /** The wheel, moved along the ground: it turns as it rolls, and his feet go round with its pedals. */
  along?: number;
}
const round = (v: number, to: number) => Math.round(v / to) * to;

/** Collar and hat on any drawing of him: put his collar under his head, his hat over it. `at`: how far his neck and head have moved. */
function wear(layers: Layer[], pose: BearPose, { hatTip = 0, pom: swing = 0, collar = 0, flap = 0, sway = 0 }: Thrown): Layer[] {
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
  if (pose.sat) {
    // Off it, down on the ground; it rolls away behind him.
    const { behind, front } = unicycle(roll, dx);
    return [...behind, ...front, ...wear(bearLayers({ earN: 3, ...pose }), { earN: 3, ...pose }, pose).map((l) => ({ ...l, y: l.y + WHEEL.rise }))];
  }
  const { behind, front } = unicycle(roll, dx);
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

/** He never hops higher than this on the wheel: his hat's tip is on a phone's screen. */
const HOP = 6;
/** The wheel by itself at his place while he's off it, stopped where he left it. */
const parked = (): Layer[] => { const { behind, front } = unicycle(0, 0); return [...behind, ...front]; };

// ---- On all fours (his wild change, the hunt, the bite, the way back): the hat on his wild skull, the collar round his neck.

/** From his own head to the wild one: where the hat's foot goes, and how far more it leans back. */
const WILD_HAT = { at: [28, 17.5] as Pt, tip: 10 };
const WILD_COLLAR = { at: [43, 41] as Pt, turn: -46 };
function wearWild(layers: readonly Layer[], { hatTip = 0, pom: swing = 0, collar = 0, flap = 0, sway = 0 }: Thrown): Layer[] {
  const at = wildAt(layers);
  if (!at) return [...layers];
  if ("up" in at) return wear(bearLayers({ ...at.up, earN: 3 }), { ...at.up, earN: 3 }, { hatTip, pom: swing, collar, flap, sway }).map((l) => ({ ...l, x: l.x + MORE }));
  const { head, tilt, pitch, neck, wild } = at;
  const turn = round(WILD_COLLAR.turn - pitch + tilt * 0.3 + collar, 2);
  const [cx, cy] = [Math.round(WILD_COLLAR.at[0] - COLLAR_AT[0] + neck[0]), Math.round(WILD_COLLAR.at[1] - COLLAR_AT[1] + neck[1])];
  const frills = [0, 1].map((i) => frill(i, turn, Math.round(flap), r1(round(sway, 0.4)), cx, cy));
  const from = layers.findIndex((l) => /^(wild|head|ear)/.test(l.part));
  const tip = round(hatTip + (wild ? WILD_HAT.tip : 0), 2);
  const [mx, my] = wild ? [Math.round(WILD_HAT.at[0] - HAT_AT[0]), Math.round(WILD_HAT.at[1] - HAT_AT[1])] : [0, 0];
  const about: Pt = wild ? [NAPE[0] - mx, NAPE[1] - my] : NECK;
  const [x, y] = [head[0] + mx, head[1] + my];
  return [...layers.slice(0, from), ...frills, ...layers.slice(from), pom(tilt, tip, round(swing, 5), x, y, about), hat(tilt, tip, x, y, about), ...(wild ? [] : [string(tilt, x, y)])];
}

interface Dress {
  /** He's off the wheel. */
  foot?: boolean;
  /** Where he and the wheel have rolled to, `t` of the way through. */
  roll?: (t: number) => number;
  /** He keeps his balance: how many times in the animation the wheel rocks back and forth under him, his feet going with the pedals. */
  rock?: number;
}
/** How far the wheel rocks each way, px (16 degrees of a turn). */
const ROCK = 5;
/**
 * One of his animations as it is, dressed: each drawing's own pose, on the wheel; the wheel goes against his lean; the hat, the pom-pom and
 * the collar are thrown by a spring from how his head moved since the frame before, so nobody draws them.
 */
export function dress(anim: Anim, { foot = false, roll, rock = 0 }: Dress = {}): Anim {
  let [angle, speed, flap] = [0, 0, 0];
  let last: Pt | null = null;
  const total = anim.frames.reduce((t, f) => t + f.ms, 0);
  let since = 0;
  let fell = 0;
  const run = (): Frame[] =>
    anim.frames.map((f) => {
      const pose = poseOf(f.layers);
      const t = since / total;
      since += f.ms;
      if (!pose) return foot ? f : { ...f, ...(f.specks ? { specks: f.specks.map(low) } : {}) };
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
      if (pose.sat) fell++;
      const go = roll?.(t) ?? 0;
      const along = pose.sat ? Math.min(9, 4 + fell) : go - (pose.lean ?? 0) * 0.25 + ROCK * Math.sin(2 * Math.PI * rock * t);
      const layers = ridingLayers({ ...pose, ...thrown, dx: (pose.dx ?? 0) + go, air: Math.min(HOP, pose.air ?? 0), along });
      return { ...f, layers: [...layers, ...f.layers.filter((l) => l.part.startsWith("swoosh"))], ...(f.specks ? { specks: f.specks.map(low) } : {}) };
    });
  // (A loop is run twice, so its first frame follows its last.)
  if (anim.loop) { run(); since = 0; }
  return { loop: anim.loop, frames: run() };
}
/** Dust and his landing's shadow are on the ground, under the wheel. */
const low = ([x, y, k]: Speck): Speck => ("tTz".includes(k) ? [x, y + WHEEL.rise, k] : [x, y, k]);

/**
 * The wobble (a picture's loop; in the game now and then between his breaths): he sways, goes too far back, throws his arms up, swings over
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
  return { loop: true, frames };
});

/** Beside the board he rides: his present animations, dressed, none redrawn. */
const HOW: Readonly<Record<string, Dress>> = {
  idle: { rock: 7 },
  thinking: { rock: 2 },
  move: { roll: (t) => -7 * Math.sin(Math.PI * Math.min(1, t * 1.15)) },
  victory: { roll: (t) => 5 * Math.sin(2 * Math.PI * t) },
  victoryLoop: { roll: (t) => 5 * Math.sin(2 * Math.PI * t) },
};
export const BRAMBLE_CIRCUS: Character = {
  ...BRAMBLE,
  id: "bramble-circus",
  w: BRAMBLE.w + 8,
  h: BRAMBLE.h + WHEEL.rise,
  foot: [BRAMBLE.foot[0], BRAMBLE.foot[1] + WHEEL.rise],
  palette: CIRCUS_PALETTE,
  anims: { ...Object.fromEntries(Object.entries(BRAMBLE.anims).map(([n, a]) => [n, lazyAnim(() => dress(a, HOW[n]))])), wobble },
};

/** His attack on a king: on the board he's on foot. */
export const BRAMBLE_CIRCUS_ATTACK: Character = {
  ...BRAMBLE_ATTACK, id: "bramble-circus-attack", palette: CIRCUS_PALETTE,
  anims: Object.fromEntries(Object.entries(BRAMBLE_ATTACK.anims).map(([n, a]) => [n, lazyAnim(() => dress(a, { foot: true }))])),
};

/** His wild change, the hunt and the bite: his present animations, his hat and collar on them, each thrown by his head as beside the board. */
function dressWild(name: string, anim: Anim): Anim {
  let [angle, speed] = [0, 0];
  let last: Pt | null = null;
  const run = (): Frame[] => anim.frames.map((f, i) => {
    const at = wildAt(f.layers);
    const specks = f.specks?.map(([x, y, k]): Speck => [x, y + WHEEL.rise, k]);
    const upright = at && "up" in at ? neckOf(at.up) : null;
    const [head, tilt] = upright ? [upright.head, upright.tilt] : at && "head" in at ? [at.head, at.tilt] : [[0, 0] as Pt, 0];
    const now: Pt = [head[0] - tilt * 0.35, head[1]];
    // (From standing to all fours his head is somewhere else: no throw from that.)
    const vx = last && Math.abs(now[0] - last[0]) < 16 ? now[0] - last[0] : 0;
    last = now;
    speed -= vx * 5;
    speed = (speed - angle * 0.4) * 0.62;
    angle = Math.max(-35, Math.min(35, angle + speed));
    const thrown: Thrown = { pom: angle, hatTip: angle * 0.2, collar: angle * 0.15, flap: Math.min(3, Math.abs(angle) / 12), sway: angle / 30 };
    // He's still on the wheel for the first two drawings of the change; he leaves it with the leap he already makes.
    const onWheel = name === "turn" && i < 2 && at && "up" in at;
    const layers = onWheel
      ? ridingLayers({ ...at.up, ...thrown }).map((l) => ({ ...l, x: l.x + MORE }))
      : wearWild(f.layers, thrown).map((l) => ({ ...l, y: l.y + WHEEL.rise }));
    return { ...f, layers, ...(specks ? { specks } : {}) };
  });
  if (anim.loop) run();
  const frames = run();
  if (name !== "settle") return { loop: anim.loop, frames };
  // He has his things again: down, up, and back on the wheel standing behind him.
  const wheel = parked().map((l) => ({ ...l, x: l.x + MORE }));
  const foot = (pose: CircusPose, up: number): Layer[] => footLayers(pose).map((l) => ({ ...l, x: l.x + MORE, y: l.y + WHEEL.rise - up }));
  const ride = (pose: CircusPose): Layer[] => ridingLayers(pose).map((l) => ({ ...l, x: l.x + MORE }));
  return {
    loop: false,
    frames: [
      ...frames.map((f) => ({ ...f, layers: [...wheel, ...f.layers] })),
      { ms: 90, layers: [...wheel, ...foot({ sink: 7, lean: 5, eyes: "open", flap: 1 }, 0)] },
      { ms: 70, layers: [...wheel, ...foot({ lean: -3, eyes: "wide", flap: 2, pom: 10, stepN: [2, 6], stepF: [4, 8] }, 18)] },
      { ms: 80, layers: ride({ lean: -4, air: 6, eyes: "wide", flap: 4, pom: 25, hatTip: 4 }) },
      { ms: 90, layers: ride({ lean: 8, sink: 3, along: 2, eyes: "shut", flap: 0, pom: -25, hatTip: -4 }) },
      { ms: 100, layers: ride({ lean: -5, along: -1, tilt: 3, eyes: "wide", pom: 15 }) },
      { ms: 120, layers: ride({ lean: 0, eyes: "joy" }) },
    ],
  };
}
export const BRAMBLE_CIRCUS_WILD: Character = {
  ...BRAMBLE_WILD, id: "bramble-circus-wild", h: BRAMBLE_WILD.h + WHEEL.rise, foot: [BRAMBLE_WILD.foot[0], BRAMBLE_WILD.foot[1] + WHEEL.rise], palette: CIRCUS_PALETTE,
  anims: Object.fromEntries(Object.entries(BRAMBLE_WILD.anims).map(([n, a]) => [n, lazyAnim(() => dressWild(n, a))])),
};
/** While he's away: his jar and wand, and the wheel standing behind them. */
export const BRAMBLE_CIRCUS_THINGS: Character = {
  ...BRAMBLE_CIRCUS, id: "bramble-circus-things",
  anims: Object.fromEntries(Object.entries(BRAMBLE_THINGS.anims).map(([n, a]) => [n, lazyAnim(() => ({ ...a, frames: a.frames.map((f) => ({ ...f, layers: [...parked(), ...f.layers.map((l) => ({ ...l, y: l.y + WHEEL.rise }))] })) }))])),
};
