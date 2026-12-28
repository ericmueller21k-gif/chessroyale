/**
 * A mockup (Dec 28): Bramble as the circus bear who ran away with Babur, two looks, for Eric to pick from. Today's bear (bramble.ts), same
 * size, with a crooked party hat and a big ruffled clown collar, riding A a unicycle or B a beach ball, which stand under him: his frame is
 * taller by `rise`, nothing of him is smaller. One loop only (`idle`): he wobbles and catches himself.
 */
import { boxOf, scan, smooth, type Box, type Painter, type Pt } from "./bramble-paint.ts";
import { BRAMBLE, BRAMBLE_PALETTE, GROUND, NECK, bearLayers, neckOf, part, rad, spin, type BearPose } from "./bramble.ts";
import { lazyAnim, type Anim, type Character, type Frame, type Layer } from "./sprite.ts";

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
function hat(tilt: number, tip: number, dx: number, dy: number): Layer {
  const at = (p: Pt): Pt => spin(spin([HAT_AT[0] + p[0], HAT_AT[1] - p[1]], HAT_AT, HAT.lean + tip), NECK, tilt);
  const { half, high } = HAT;
  const brim = Array.from({ length: 9 }, (_, i): Pt => { const a = (Math.PI * i) / 8; return at([half * Math.cos(a), -2.6 * Math.sin(a)]); });
  const cone: Pt[] = [...brim, at([-1.2, high]), at([1.2, high])];
  return part(`hat:${tilt},${tip}`, boxOf([cone], GROUND), (p) => {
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
      for (const up of [0, 0.8, 1.6]) {
        const [x, y] = at([half * 0.97 * Math.cos(a), -2.5 * Math.sin(a) + up + 0.3]);
        if (inside(Math.floor(x), Math.floor(y))) p.dot(Math.floor(x), Math.floor(y), up > 1 ? (i > 34 ? "X" : "W") : i > 20 ? "W" : "R");
      }
    }
  }, dx, dy);
}
/** The pom-pom, thrown `swing` degrees off the hat's tip as he moves. */
function pom(tilt: number, tip: number, swing: number, dx: number, dy: number): Layer {
  const top: Pt = [HAT_AT[0], HAT_AT[1] - HAT.high - 3.2];
  const [cx, cy] = spin(spin(spin(top, [HAT_AT[0], HAT_AT[1] - HAT.high + 1], swing), HAT_AT, HAT.lean + tip), NECK, tilt);
  const loops = Array.from({ length: 18 }, (_, i): Pt => { const a = (i * Math.PI) / 9 + rad(swing); const r = i % 2 ? 4.2 : 6.3; return [cx + r * Math.cos(a), cy + r * 0.95 * Math.sin(a)]; });
  return part(`pom:${tilt},${tip},${swing}`, boxOf([loops], GROUND), (p) => {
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
  const saddle = part("saddle", [52, 68, 33, 17], (p) => {
    p.fill(smooth([[54, 75], [66, 75], [73, 73.5], [78, 70], [82, 70.5], [82.5, 75.5], [77, 81], [66, 83], [56, 82]]), { ramp: "KLMMP", round: 5 });
    for (const [x, y] of [[80, 77], [77, 79], [74, 80]]) p.dot(x!, y!, "W");
  }, dx, 0);
  return { behind: [...crank(false, far)], front: [spokes, wheel, fork, saddle, ...crank(true, near), hub] };
}

const BALL = { x: 53, rx: 23.2, ry: 16.5, rise: 29 };
/** The beach ball, squashed by him (`press`, px lower and wider), rolled `roll` degrees. */
function ball(roll: number, press: number, dx: number): Layer {
  const [rx, ry] = [BALL.rx + press * 0.8, BALL.ry - press / 2];
  const [cx, cy] = [BALL.x, GROUND + BALL.rise - ry];
  const box: Box = [Math.floor(cx - rx) - 1, Math.floor(cy - ry) - 1, Math.ceil(rx * 2) + 3, Math.ceil(ry * 2) + 2];
  const E = 2.3;
  return part(`ball:${roll},${press}`, box, (p) => {
    // Its pole, where its six panels meet, toward us and up to the left; it turns with the ball.
    const a = rad(roll - 112);
    const pole = unit3([Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0.82]);
    const east = unit3(cross(pole, [Math.sin(a), -Math.cos(a), 0]));
    const north = cross(pole, east);
    for (let y = box[1]; y < box[1] + box[3]; y++)
      for (let x = box[0]; x < box[0] + box[2]; x++) {
        let [u, v] = [(x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry];
        const d = (Math.abs(u) ** E + Math.abs(v) ** E) ** (1 / E);
        if (d > 1) continue;
        const l = Math.hypot(u, v) || 1;
        [u, v] = [(u / l) * d, (v / l) * d];
        const n: V3 = [u, v, Math.sqrt(Math.max(0, 1 - d * d))];
        const lit = 0.5 + 0.5 * dot3(n, LIGHT);
        const from = dot3(n, pole);
        const lon = ((Math.atan2(dot3(n, north), dot3(n, east)) / (2 * Math.PI)) * 6 + 6) % 6;
        const ramp = from > 0.96 ? "RWWX" : ["KLMMP", "qrryy", "lmoop", "KLMMP", "qrryy", "lmoop"][Math.floor(lon)]!;
        p.dot(x, y, pick(ramp, lit * 1.02 - 0.06));
      }
    // Its shine.
    const [sx, sy] = [Math.round(cx - rx * 0.66), Math.round(cy - ry * 0.42)];
    p.stamp([".JJJ", "JJJ.", "JJ..", "J..."], sx, sy);
  }, dx, 0);
}

// ---- Him, dressed and riding.

export interface CircusPose extends BearPose {
  /** Degrees the hat tips past its rest, and its pom-pom past the hat. */
  hatTip?: number;
  pom?: number;
  /** The collar tipped, its edge thrown up, its pleats run round. */
  collar?: number;
  flap?: number;
  sway?: number;
  /** The wheel or ball under him, moved along the ground (it turns as it rolls), and the ball's squash. */
  along?: number;
  press?: number;
}
export type Ride = "unicycle" | "ball" | null;

export function circusLayers(ride: Ride, pose: CircusPose = {}): Layer[] {
  const { hatTip = 0, pom: swing = 0, collar = 0, flap = 0, sway = 0, along = 0, press = 0, ...bear } = pose;
  const dx = Math.round(along);
  const base: BearPose = { earN: 3, ...bear };
  const bx = Math.round(bear.dx ?? 0);
  let behind: Layer[] = [];
  let front: Layer[] = [];
  if (ride === "unicycle") {
    const roll = Math.round((along / WHEEL.r) * 57.3 / 5) * 5;
    ({ behind, front } = unicycle(roll, dx));
    const [n, f] = [pedal(true, roll), pedal(false, roll)];
    // (His feet's middles at rest: 60.5 and 42.5; a step's second number is up.)
    base.stepN = [Math.round(n[0] - 60.5) + dx - bx, GROUND - Math.round(n[1])];
    base.stepF = [Math.round(f[0] - 42.5) + dx - bx, GROUND - Math.round(f[1])];
  } else if (ride === "ball") {
    const roll = Math.round((along / BALL.ry) * 57.3 / 5) * 5;
    behind = [ball(roll, Math.round(press), dx)];
    base.stepN = [-2 + dx - bx, -1 - Math.round(press / 2)];
    base.stepF = [3 + dx - bx, -1 - Math.round(press / 2)];
  }
  const layers = bearLayers(base);
  const { neck, head, tilt } = neckOf(base);
  const is = (l: Layer, ...names: string[]) => names.some((n) => l.part.startsWith(n));
  const face = layers.filter((l) => is(l, "head:", "eartrue"));
  const rest = layers.filter((l) => !face.includes(l));
  const legs = rest.findIndex((l) => is(l, "tail"));
  const farLeg = rest.findIndex((l) => is(l, "legF"));
  const [turn, fl, sw] = [Math.round(collar / 2) * 2, Math.round(flap), r1(sway)];
  const tip = Math.round(hatTip / 2) * 2;
  const throwN = Math.round(swing / 5) * 5;
  return [
    ...rest.slice(0, farLeg), ...behind, ...rest.slice(farLeg, legs), ...front, ...rest.slice(legs),
    frill(0, turn, fl, sw, ...neck), frill(1, turn, fl, sw, ...neck),
    ...face,
    pom(tilt, tip, throwN, ...head), hat(tilt, tip, ...head), string(tilt, ...head),
  ];
}

const W2 = 16;
/**
 * The loop: he sways, goes too far back, throws his arms up, swings over to the front, catches himself, and stands proud. What he rides
 * rolls the other way under him; the hat, its pom-pom and the collar come after him.
 */
const KEYS: readonly { ms: number; pose: CircusPose }[] = [
  { ms: 420, pose: {} },
  { ms: 380, pose: { lean: 3, breath: 1, along: 1, pom: -10, sway: 0.4, run: 2 } },
  { ms: 340, pose: { lean: -3, along: -2, dx: -1, hatTip: 2, pom: 10, collar: 2, sway: -0.4, wand: [0, -1], run: 4 } },
  { ms: 300, pose: { lean: 5, along: 3, dx: 1, tilt: -3, hatTip: -4, pom: -20, collar: -4, sway: 0.8, eyes: "wide", jar: [0, 2], wand: [-1, 1], press: 1, run: 5 } },
  { ms: 260, pose: { lean: -11, along: -5, dx: 0, tilt: 9, hatTip: 8, pom: 35, collar: 8, flap: 3, sway: -1.2, eyes: "wide", jaw: 12, jar: [-1, -5], wand: [2, -4], deg: -104, earF: 2, slosh: 2, string: 2, press: 0, run: 6 } },
  { ms: 260, pose: { lean: 12, along: 5, dx: 1, tilt: -9, hatTip: -10, pom: -40, collar: -10, flap: 4, sway: 1.4, eyes: "wide", jaw: 12, jar: [-2, 5], wand: [-2, 4], deg: -122, earF: 2, slosh: 1, string: 2, press: 3, run: 7 } },
  { ms: 240, pose: { lean: -5, along: -2, tilt: 3, hatTip: 6, pom: 25, collar: 4, flap: 2, sway: -0.8, eyes: "shut", jar: [0, -2], wand: [1, -1], deg: -114, slosh: 1, press: 1, run: 9 } },
  { ms: 240, pose: { lean: 3, along: 1, tilt: 0, hatTip: -4, pom: -15, collar: -2, flap: 1, sway: 0.4, eyes: "half", press: 2, run: 11 } },
  { ms: 520, pose: { lean: -2, breath: 2, tilt: 6, hatTip: 2, pom: 5, eyes: "joy", run: 14 } },
  { ms: 420, pose: { lean: -1, breath: 1, tilt: 3, eyes: "joy", run: 16 } },
];
const NONE: Required<Pick<CircusPose, "lean" | "breath" | "along" | "dx" | "tilt" | "hatTip" | "pom" | "collar" | "flap" | "sway" | "jaw" | "earF" | "slosh" | "press" | "deg" | "string" | "jar" | "wand" | "run">> =
  { lean: 0, breath: 0, along: 0, dx: 0, tilt: 0, hatTip: 0, pom: 0, collar: 0, flap: 0, sway: 0, jaw: 0, earF: 0, slosh: 0, press: 0, deg: -116, string: 3, jar: [0, 0], wand: [0, 0], run: 0 };
function wobble(ride: Ride): Anim {
  const frames: Frame[] = [];
  KEYS.forEach((k, i) => {
    const [a, b] = [k.pose, KEYS[(i + 1) % KEYS.length]!.pose] as Record<string, unknown>[];
    const n = Math.max(1, Math.round(k.ms / 80));
    for (let j = 0; j < n; j++) {
      const t = j / n;
      const e = t * t * (3 - 2 * t);
      const pose: Record<string, unknown> = { ...a };
      for (const [name, zero] of Object.entries(NONE)) {
        const [v, w] = [a![name] ?? zero, b![name] ?? (name === "run" ? 18 : zero)];
        pose[name] = typeof v === "number" ? (name === "slosh" ? v : v + ((w as number) - v) * e) : (v as number[]).map((c, m) => c + ((w as number[])[m]! - c) * e);
      }
      // (At rest exactly: his wand's own numbers, as Eric picked it.)
      if (Math.abs((pose.deg as number) + 116) < 1) delete pose.deg;
      frames.push({ ms: Math.round(k.ms / n), layers: circusLayers(ride, pose as CircusPose) });
    }
  });
  return { loop: true, frames };
}

function circus(id: string, name: string, ride: Ride, rise: number): Character {
  const idle = lazyAnim(() => wobble(ride));
  // (Every other beat plays the loop too: a mockup.)
  const anims = Object.fromEntries(Object.keys(BRAMBLE.anims).map((n) => [n, idle]));
  const [fx, fy] = BRAMBLE.foot;
  return { ...BRAMBLE, id, name, h: BRAMBLE.h + rise + W2, foot: [fx, fy + rise], palette: CIRCUS_PALETTE, anims: { ...anims, idle } };
}
export const BRAMBLE_UNICYCLE = circus("bramble-unicycle", "Bramble A: the unicycle", "unicycle", WHEEL.rise);
export const BRAMBLE_BALL = circus("bramble-ball", "Bramble B: the beach ball", "ball", BALL.rise);
