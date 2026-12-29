/**
 * Bramble gone wild: what his ultimate makes of him (Dec 27, 2026; Eric: "his eyes roll to white eyes with his mouth being like big sharp
 * teeth… everything's crazy looking for a moment"; played by components/Bramble.tsx; docs/decisions/2026-12-27-bramble-art.md). Down on all fours,
 * bigger in the shoulders, his fur on end, his eyes blank, his mouth all teeth. No blood: what flies is honey. Facing our left, as he does.
 *
 * In order: `turn` (from his own `notice`: he drops his things, changes, comes down on his front feet and roars), `charge` (loop, the board
 * moves him), `grab` (his jaws shut on it, `crunch`), `thrash`, `devour`, `calm` (he's himself again), `lope` (loop: back to his place)
 * and `settle` (he sits up, licks his nose and his paw, picks up his things). `stillChange` and `stillBite` are the two
 * pictures shown under reduced motion. What he bites is drawn by the board, under him: `BRAMBLE_JAWS` says where his mouth is.
 * On all fours he's too long to stay beside his name in a phone's bar: `wildLanding` is where he comes down (`WILD_LEAP`: when), and
 * `wildStand` where he stands to bite on any square, his whole outline always on the page and clear of the words.
 * `BEAR_THINGS` is his jar with the wand standing in it, on the ground at his place while he's away. This is the bear himself: the game
 * draws him with his hat and collar on (bramble-circus-wild.ts).
 */
import { boxOf, furry, limb, round, smooth, type Painter, type Pt } from "./bramble-paint.ts";
import { BEAR, BRAMBLE_PALETTE, BRAMBLE_PARTS, GROUND, NECK, OX, OY, bearLayers, drops as dropsAt, dust as dustAt, ear, ease, head, id, part, spin, thingsLayers, unit, type BearPose, type Eyes } from "./bramble.ts";
import { lazyAnim, lazyTable, onUse, type Anim, type Character, type Frame, type Layer, type Speck } from "./sprite.ts";

/** How much farther right than in his own frame he's drawn: on all fours he's longer. */
export const MORE = 26;
const W = OX + MORE + 120;
const H = OY + GROUND + 6;

interface WildPose {
  /** 1 wild, 0 himself; between them his fur is on its way up or down. */
  wild?: number;
  /** His whole body turned, degrees: front down over 0. */
  pitch?: number;
  /** Lifted off the ground, px (his feet have their own). */
  up?: number;
  /** His back arched, px. */
  arch?: number;
  dx?: number;
  head?: Pt;
  tilt?: number;
  jaw?: number;
  eyes?: Eyes;
  /** Each foot from under its own shoulder or hip: along, and off the ground. */
  nearF?: Pt;
  farF?: Pt;
  nearH?: Pt;
  farH?: Pt;
  /** Honey strings from his jaws, px. */
  drool?: number;
}
const REST: Required<WildPose> = { wild: 1, pitch: 0, up: 0, arch: 0, dx: 0, head: [0, 0], tilt: 0, jaw: 12, eyes: "blank", nearF: [0, 0], farF: [0, 0], nearH: [0, 0], farH: [0, 0], drool: 0 };

const PIVOT: Pt = [62, 52];
/** His shoulder, his hip and where his neck leaves his chest. */
const SHOULDER: Pt = [40, 50];
const HIP: Pt = [84, 52];
export const NAPE: Pt = [30, 42];
const CALM = onUse(() => furry([[33, 31], [43, 27], [54, 29], [65, 33], [77, 32], [88, 36], [95, 45], [96, 57], [90, 66], [78, 68], [64, 69], [50, 70], [38, 68], [28, 60], [25, 49], [27, 38]], 3.6, 1.7));
const WILD = onUse(() => furry([[31, 24], [43, 17], [55, 22], [65, 31], [77, 31], [88, 35], [95, 45], [96, 57], [90, 66], [78, 66], [64, 67], [50, 71], [36, 71], [23, 62], [20, 47], [23, 33]], 4.4, 3));
/** The fur standing up along his back: each spike's foot, and its tip. */
const SPIKES: readonly (readonly [x: number, y: number, tx: number, ty: number])[] = [
  [23, 31, 21, 22], [27, 28, 27, 14], [31, 25, 34, 13], [35, 22, 38, 7], [39, 20, 44, 9], [43, 19, 49, 4], [47, 20, 53, 9], [51, 22, 59, 8], [55, 24, 62, 14],
  [59, 27, 68, 15], [63, 30, 71, 21], [67, 32, 77, 21], [71, 32, 79, 25], [75, 33, 85, 24], [79, 33, 87, 28], [83, 35, 93, 28], [87, 37, 95, 33],
];

/** A leg of two bones from `s` to a foot, its joint bent to our right (`way` 1: an elbow) or left (-1: a knee). */
function bone(s: Pt, t: Pt, l1: number, l2: number, way: 1 | -1): Pt {
  const dist = Math.hypot(t[0] - s[0], t[1] - s[1]) || 0.01;
  const d = Math.min(dist, l1 + l2 - 0.01);
  const [ux, uy] = [(t[0] - s[0]) / dist, (t[1] - s[1]) / dist];
  const a = Math.max(0, (l1 * l1 - l2 * l2 + d * d) / (2 * d));
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  return [s[0] + ux * a + way * uy * h, s[1] + uy * a - way * ux * h];
}

function leg4(front: boolean, near: boolean, top: Pt, step: Pt, wild: boolean): Layer {
  const s: Pt = [top[0] + (near ? 0 : front ? -7 : -8), top[1]];
  const t: Pt = [s[0] + (front ? -3 : 2) + step[0], GROUND - 5 - step[1]];
  const el = bone(s, t, front ? 18 : 17, front ? 17 : 18, front ? 1 : -1);
  const line = furry(limb([s, el, t], front ? (wild ? [11, 8, 6] : [9, 7.4, 5.6]) : [11, 8, 5.4]), wild ? 4 : 3.4, wild ? 2 : 1.3);
  const [fx, fy] = [t[0], GROUND - step[1]];
  // (A foot off the ground hangs from its wrist.)
  const lift = Math.min(1, step[1] / 8);
  const sole = smooth(([[4.5, -7.5], [6, -3], [4.5, 0], [-3, 0], [-10, 0], [-11, -3], [-7, -6.6], [-1, -8]] as Pt[]).map((q): Pt => { const [x, y] = spin(q, [1, -5], -34 * lift); return [fx + x, fy + y]; }));
  const name = `leg4:${id(front, near, wild, ...s, ...step)}`;
  return part(name, boxOf([line, sole, [[fx - 15, fy + 2]]], GROUND), (p) => {
    p.fill(line, near ? { ramp: "abcde", round: 8, fur: 0.7, patch: (x, y) => (Math.hypot(x - t[0], y - t[1]) < 17 + 1.6 * Math.sin((x + y) * 1.7) ? "ghij" : null) } : { ramp: "ghij", round: 6, fur: 0.4, bias: -0.12 });
    p.fill(sole, { ramp: "ghij", round: 5, bias: near ? 0.1 : -0.04 });
    for (const q of [-9.5, -6, -2.5]) {
      const [x, y] = spin([q, -1], [1, -5], -34 * lift);
      p.stamp(wild ? [".S", "S.", "s."] : ["S", "s"], Math.round(fx + x) - (wild ? 2 : 0), Math.round(fy + y) - 1);
    }
  });
}

/** A tooth from (x, y), `len` px, `dir` 1 down or -1 up. */
function tooth(p: Painter, [x, y]: Pt, len: number, dir: 1 | -1): void {
  const [X, Y] = [Math.round(x), Math.round(y)];
  for (let i = 0; i < len; i++) {
    const w = i < len * 0.45 ? 3 : i < len * 0.8 ? 2 : 1;
    for (let j = 0; j < w; j++) p.dot(X + j, Y + i * dir, j === w - 1 && w > 1 ? "s" : "w");
  }
}
const FACE = onUse(() => furry([[1, 40], [-3, 35], [0, 31], [6, 28.5], [12, 25], [17, 19], [25, 15], [34, 17], [41, 25], [43, 36], [39, 47], [30, 52], [20, 49], [12, 45.5], [5, 45], [0, 45]], 4, 2));
const HINGE: Pt = [24, 46];

/** His wild face: his ears flat, his lip drawn up off his teeth, his eye blank. At rest his nose is at (-4, 34). */
function wildHead(tilt: number, jaw: number, drool: number, dx: number, dy: number): Layer {
  const turn = (q: Pt): Pt => (tilt ? spin(q, NAPE, tilt) : q);
  const low = (q: Pt): Pt => turn(spin(q, HINGE, -jaw));
  const skull = FACE().map(turn);
  const chin = furry([[-1, 47], [5, 48.5], [14, 48], [26, 45], [31, 49], [25, 56], [13, 57], [3, 54], [-2, 51]], 3.6, 1.8).map(low);
  const ruff = furry(round(...turn([35, 40]), 12, 17), 4.6, 4.2);
  const box = boxOf([skull, chin, ruff, [turn([-9, 30]), turn([-9, 44]), [turn([30, 5])[0], turn([30, 5])[1]]], [low([-4, 42]), low([0, 58 + drool])]], GROUND + 24);
  return part(`wild:${id(tilt, jaw, drool)}`, box, (p) => {
    p.fill(ruff, { ramp: "abcd", round: 9, fur: 0.9, bias: -0.08 });
    // His mouth: dark, his tongue in it, then his jaw in front.
    const cave = [turn([0, 43]), turn([14, 44]), turn([30, 42]), HINGE, low([26, 49]), low([12, 51]), low([0, 50])].map((q, i) => (i === 3 ? turn(q) : q));
    p.fill(cave, { ramp: "V", round: 2 });
    p.fill([turn([18, 45]), turn([30, 43]), low([28, 48]), low([18, 49])], { ramp: "n", round: 2 });
    p.fill(smooth([low([4, 49]), low([8, 45.5]), low([17, 45]), low([23, 47]), low([18, 50]), low([9, 50.5])]), { ramp: "VUU", round: 3 });
    p.fill(chin, { ramp: "abcd", round: 6, bias: 0.02, fur: 0.6 });
    if (jaw > 4) for (const [x, len] of [[0, 7], [6, 4], [10, 3], [14, 4], [18, 3]] as const) tooth(p, low([x, 48.5]), len, -1);
    p.fill(skull, { ramp: "abcdef", round: 11, fur: 0.75, bias: 0.02, at: turn });
    // His muzzle, wrinkled right up, and the lip off his teeth.
    p.fill(smooth(([[-2, 37], [2, 31.5], [8, 30], [12, 35], [12, 43], [6, 45], [0, 44.5]] as Pt[]).map(turn)), { ramp: "abc", round: 5, bias: 0.1 });
    const mark = (rows: readonly string[], x: number, y: number) => {
      const [w, h] = [Math.max(...rows.map((r) => r.length)), rows.length];
      const [cx, cy] = turn([x + w / 2, y + h / 2]);
      p.stamp(rows, Math.round(cx - w / 2), Math.round(cy - h / 2));
    };
    mark(["n..", ".n.", ".nn"], 4, 32);
    mark(["n..", ".n.", ".nn"], 8, 30);
    mark(["n..", ".n.", ".nn"], 12, 28);
    for (let x = 1; x < 25; x++) { const [X, Y] = turn([x, 44.4 - 1.4 * Math.sin(x * 0.55)]); p.dot(Math.round(X), Math.round(Y), "V"); }
    for (const [x, len] of [[1, 9], [6, 5], [10, 4], [14, 5], [18, 4], [21, 3]] as const) tooth(p, turn([x, 44.5]), len, 1);
    mark([".nnnn", "nNwnn", "nnnnn", ".nnn."], -6, 32);
    // His eye: blank white under a hard brow.
    mark(["nnn......", "nnnnnn...", "nwwwwnnn.", "nwwwwwwnn", ".nwwwwwn.", "..nnnnn.."], 12, 25);
    mark(["aa.....", ".aaaaa.", "....aaa"], 12, 23);
    const flat = furry([[33, 17], [39, 13], [46, 13], [44, 19], [38, 23]], 3, 1.4).map(turn);
    p.fill(flat, { ramp: "abcd", round: 4 });
    if (drool > 0) for (const [x, n] of [[3, drool], [12, drool * 0.6]] as const) { const [X, Y] = low([x, 51]); for (let i = 0; i < n; i++) p.dot(Math.round(X), Math.round(Y) + i, i > n - 2 ? "5" : i % 3 ? "3" : "4"); }
  }, dx, dy);
}

/** Where his mouth is in a pose, scene px. */
const mouthOf = (q: Required<WildPose>): Pt => {
  const n = spin(NAPE, PIVOT, -q.pitch);
  const [x, y] = spin([-3, 49], NAPE, q.tilt);
  return [x + n[0] - NAPE[0] + q.head[0] + q.dx, y + n[1] - NAPE[1] + q.head[1] - q.up];
};

/** How each drawing of him here is posed (for what he wears): `up`, on his hind legs, or his head and neck on all fours. */
export type WildAt = { up: BearPose } | { head: Pt; tilt: number; pitch: number; neck: Pt; wild: boolean };
const drawnAt = new WeakMap<readonly Layer[], WildAt>();
export const wildAt = (layers: readonly Layer[]): WildAt | undefined => drawnAt.get(layers);
const note = (layers: Layer[], at: WildAt): Layer[] => { drawnAt.set(layers, at); return layers; };

/** The layers of him on all fours, back to front. */
export function wildLayers(pose: WildPose = {}): Layer[] {
  const q = { ...REST, ...pose };
  const [pitch, up, arch, tilt, jaw] = [Math.round(q.pitch / 2) * 2, Math.round(q.up), Math.round(q.arch), Math.round(q.tilt / 3) * 3, Math.round(q.jaw / 4) * 4];
  const wild = Math.round(q.wild * 3) / 3;
  const place = ([x, y]: Pt): Pt => {
    const [a, b] = spin([x, y - arch * Math.exp(-(((x - 62) / 20) ** 2))], PIVOT, -pitch);
    return [a, b - up];
  };
  const [calm, big] = [CALM(), WILD()];
  // (On its way between the two, his outline is one or the other: his fur does the rest.)
  const line = (wild > 0.4 ? big : calm).map(place);
  const layers: Layer[] = [];
  const [sh, hip, nape] = [place(SHOULDER), place(HIP), place(NAPE)].map(([x, y]): Pt => [Math.round(x), Math.round(y)]) as [Pt, Pt, Pt];
  const step = (s: Pt): Pt => [Math.round(s[0]), Math.round(s[1])];
  const is = wild > 0.4;
  layers.push(leg4(true, false, sh, step(q.farF), is), leg4(false, false, hip, step(q.farH), is));
  const key = id(wild, pitch, up, arch);
  // (His standing fur is one shape with his back: only its tips have an outline.)
  const spikes = wild > 0 ? SPIKES.map(([x, y, tx, ty]): Pt[] => [place([x - 4.5, y + 9]), place([x + (tx - x) * wild, y + (ty - y) * wild]), place([x + 5, y + 10])]) : [];
  layers.push(part(`body4:${key}`, boxOf([line, ...spikes], GROUND), (p) => {
    spikes.forEach((s, i) => p.fill(s, { ramp: i % 2 ? "abc" : "bcd", round: 3, bias: 0.05 }));
    p.fill(line, { ramp: "abcdef", round: 15, fur: 0.9, at: place, bias: is ? -0.04 : 0 });
  }));
  layers.push(leg4(false, true, hip, step(q.nearH), is), leg4(true, true, sh, step(q.nearF), is));
  const [dx, dy] = [nape[0] - NAPE[0] + q.head[0], nape[1] - NAPE[1] + q.head[1]];
  const nx = MORE + Math.round(q.dx);
  let at: WildAt = { head: [dx + nx, dy], tilt, pitch, neck: [nape[0] - NAPE[0] + nx, nape[1] - NAPE[1]], wild: true };
  if (is) layers.push(wildHead(tilt, jaw, Math.round(q.drool), dx, dy));
  else {
    // (His own head, low in front of him.)
    const [hx, hy] = [dx + NAPE[0] - NECK[0] + 1, dy + NAPE[1] - NECK[1] + 4];
    const eyes = q.eyes === "blank" ? "open" : q.eyes;
    at = { ...at, head: [hx + nx, hy], wild: false };
    layers.push(ear(false, tilt, 0, hx, hy), head(tilt, jaw, 0, eyes, "smile", hx, hy), ear(true, tilt, 0, hx, hy));
  }
  return note(layers.map((l) => ({ ...l, x: l.x + nx })), at);
}
/** Him on his hind legs, as his own pose, in this frame. */
const standing = (pose: BearPose): Layer[] => note(bearLayers({ dropped: true, ...pose }).map((l) => ({ ...l, x: l.x + MORE })), { up: { dropped: true, ...pose } });

const moved = (s: readonly Speck[], dx = 0): Speck[] => s.map(([x, y, k]): Speck => [x + MORE + dx, y, k]).filter(([x, y]) => x > 1 && y > 1 && x < W - 2 && y < H - 2);
const dust = (n: number, i: number, dx = 0) => moved(dustAt(n)(i), dx);
/** Honey thrown from his jaws, `i` frames after: fat drops, with thinner ones among them. */
const thrown = (at: Pt, i: number, n = 9, vx = 0) =>
  moved([
    ...dropsAt(at[0], at[1], vx, n)(i),
    ...dropsAt(at[0] - 2, at[1] - 1, vx * 1.4 - 1, n)(i + 1).flatMap(([x, y, k]): Speck[] => [[x, y, k], [x + 1, y, "4"], [x, y + 1, "3"], [x + 1, y + 1, "2"], [x - 1, y, "5"]]),
  ].filter(([, y]) => y < OY + GROUND));

const STAND: WildPose = { jaw: 12, drool: 4 };
const ROAR: WildPose = { pitch: -8, head: [-3, -4], tilt: 12, jaw: 44, drool: 7, nearF: [-3, 0], farF: [-4, 0] };

/** When in `turn` he drops to `wildLanding` (still on his hind legs, then he goes down on all fours), ms; and how long from the start of `settle` he takes back up. */
export const WILD_LEAP = { from: 200, to: 320, back: 230 } as const;
const turn = lazyAnim((): Anim => {
  const f = (ms: number, layers: Layer[], more: Partial<Frame> = {}): Frame => ({ ms, layers, ...more });
  return {
    loop: false,
    frames: [
      f(90, standing({ lean: -4, tilt: 15, eyes: "wide", breath: 3, earN: 1, earF: 1, wand: [2, 10], jar: [2, 0] })),
      f(110, standing({ lean: -7, tilt: 9, eyes: "blank", breath: 4, earN: 3, earF: 3, wand: [4, 14], jar: [4, 2] }), { cue: "wild", shake: [1, 0] }),
      f(60, standing({ lean: -3, tilt: 3, eyes: "blank", breath: 4, jaw: 16, mouth: "teeth", earN: 3, earF: 3, wand: [-2, 10], jar: [0, -2], dx: 1 }), { shake: [-1, 0] }),
      f(60, standing({ lean: 2, tilt: -3, eyes: "blank", breath: 4, jaw: 24, mouth: "teeth", earN: 3, earF: 3, wand: [-6, 6], jar: [-4, -4], dx: -1 }), { shake: [1, 0] }),
      f(80, wildLayers({ wild: 0.67, pitch: -26, up: 0, head: [2, -2], tilt: 6, jaw: 28, nearF: [-10, 26], farF: [-12, 30], nearH: [-6, 0], farH: [-6, 0] }), { shake: [-1, 0] }),
      f(70, wildLayers({ pitch: -16, up: 1, head: [-1, -3], tilt: 3, jaw: 28, nearF: [-8, 12], farF: [-10, 15], nearH: [-3, 0], farH: [-3, 0] })),
      f(90, wildLayers({ pitch: 6, up: -3, head: [-2, 3], tilt: -9, jaw: 8 }), { cue: "slam", shake: [0, 2], specks: dust(5, 1) }),
      f(80, wildLayers({ pitch: 0, head: [-1, 1], jaw: 20, drool: 3 }), { specks: dust(5, 2) }),
      f(80, wildLayers(ROAR), { cue: "roar", shake: [-1, 0], specks: dust(5, 3) }),
      ...[1, 2, 3, 4].map((i) => f(70, wildLayers({ ...ROAR, jaw: i % 2 ? 48 : 44, drool: 7 + i, head: [-3 - (i % 2), -4] }), { shake: [i % 2 ? 1 : -1, 0] })),
    ],
  };
});

/** A gallop's six beats: his hind feet land together, he stretches, his front feet land, he gathers. */
const GALLOP: readonly WildPose[] = [
  { pitch: -4, up: 5, arch: -2, nearF: [-19, 7], farF: [-23, 10], nearH: [15, 5], farH: [19, 7], head: [-4, 1] },
  { pitch: 5, up: 2, arch: 0, nearF: [-13, 0], farF: [-17, 2], nearH: [15, 13], farH: [12, 16], head: [-2, 2] },
  { pitch: 9, up: 1, arch: 3, nearF: [2, 0], farF: [-3, 0], nearH: [0, 16], farH: [-6, 15], head: [0, 2] },
  { pitch: 3, up: 5, arch: 6, nearF: [13, 7], farF: [9, 9], nearH: [-19, 7], farH: [-23, 5], head: [1, 0] },
  { pitch: -7, up: 2, arch: 3, nearF: [2, 15], farF: [-4, 17], nearH: [-15, 0], farH: [-19, 0], head: [0, -1] },
  { pitch: -9, up: 1, arch: 0, nearF: [-13, 13], farF: [-18, 15], nearH: [2, 0], farH: [-2, 0], head: [-3, 0] },
];
const gallop = (more: WildPose, ms: number): Anim => ({
  loop: true,
  frames: GALLOP.map((g, i): Frame => ({ ms, layers: wildLayers({ ...g, ...more, head: [g.head![0], g.head![1] + (i === 2 ? 1 : 0)] }), ...(i === 1 ? { cue: "gallop" } : {}), ...(i === 2 || i === 5 ? { specks: dust(3, 1, i === 2 ? -14 : 24) } : {}) })),
});
const charge = lazyAnim(() => gallop({ jaw: 24, drool: 5, tilt: 3 }, 60));
const lope = lazyAnim(() => gallop({ wild: 0, jaw: 0, eyes: "open" }, 75));

/** The poses with what he caught in his jaws, each with its time: the frames are made from them, and where his mouth is. */
interface Bite { ms: number; pose: WildPose; more?: (at: Pt) => Partial<Frame> }
const BITES: Readonly<Record<"grab" | "reach" | "thrash" | "devour", readonly Bite[]>> = {
  grab: [
    { ms: 80, pose: { pitch: -8, up: 4, head: [-4, -6], tilt: 15, jaw: 48, drool: 5, nearF: [-16, 6], farF: [-19, 8], nearH: [10, 0], farH: [13, 0] } },
    { ms: 60, pose: { pitch: 8, head: [-7, 6], tilt: -3, jaw: 48, nearF: [-13, 0], farF: [-16, 0], nearH: [8, 0], farH: [11, 0] } },
    { ms: 110, pose: { pitch: 11, up: -1, head: [-7, 9], tilt: -9, jaw: 20, nearF: [-13, 0], farF: [-16, 0], nearH: [7, 0], farH: [10, 0] }, more: (m) => ({ cue: "crunch", shake: [0, 2], specks: [...thrown(m, 0, 12), ...dust(4, 1, -10)] }) },
    { ms: 80, pose: { pitch: 6, head: [-6, 4], tilt: -3, jaw: 20, nearF: [-12, 0], farF: [-15, 0], nearH: [6, 0], farH: [9, 0] }, more: (m) => ({ specks: thrown(m, 2, 12) }) },
  ],
  // (The same bite upward, for a piece too high up the page to come down on.)
  reach: [
    { ms: 80, pose: { pitch: 4, up: -1, head: [-4, 3], tilt: 0, jaw: 32, drool: 5, nearF: [-12, 0], farF: [-15, 0], nearH: [8, 0], farH: [11, 0] } },
    { ms: 60, pose: { pitch: -8, up: 2, head: [-5, -6], tilt: 21, jaw: 48, nearF: [-12, 6], farF: [-15, 8], nearH: [6, 0], farH: [9, 0] } },
    { ms: 110, pose: { pitch: -10, up: 2, head: [-5, -8], tilt: 27, jaw: 20, nearF: [-12, 9], farF: [-15, 12], nearH: [5, 0], farH: [8, 0] }, more: (m) => ({ cue: "crunch", shake: [0, -2], specks: thrown(m, 0, 12) }) },
    { ms: 80, pose: { pitch: -4, head: [-5, -4], tilt: 18, jaw: 20, nearF: [-11, 0], farF: [-14, 0], nearH: [5, 0], farH: [8, 0] }, more: (m) => ({ specks: [...thrown(m, 2, 12), ...dust(4, 1, -10)] }) },
  ],
  thrash: ([[21, -2, -9], [6, -7, -4], [-15, -3, 5], [3, -8, -2], [21, 0, -9], [0, -7, 0], [-15, -3, 5]] as const).map(([tilt, x, y], i): Bite => ({
    ms: 65,
    pose: { pitch: i % 2 ? 0 : tilt > 0 ? -5 : 6, head: [x, y], tilt, jaw: 20, nearF: [-11, 0], farF: [-14, 0], nearH: [5, 0], farH: [8, 0] },
    more: (m) => ({ ...(i === 0 ? { cue: "thrash" } : {}), shake: [i % 2 ? 1 : -1, 0], specks: [...thrown(m, 1 + (i % 3), 7, i % 2 ? 2 : -2)] }),
  })),
  devour: [
    { ms: 90, pose: { pitch: -8, head: [-2, -7], tilt: 27, jaw: 44, nearF: [-8, 0], farF: [-11, 0] } },
    { ms: 80, pose: { pitch: -5, head: [-2, -5], tilt: 21, jaw: 8, nearF: [-8, 0], farF: [-11, 0] }, more: (m) => ({ cue: "crunch", shake: [0, 1], specks: thrown(m, 0, 12) }) },
    { ms: 80, pose: { pitch: -6, head: [-2, -6], tilt: 24, jaw: 32, nearF: [-8, 0], farF: [-11, 0] }, more: (m) => ({ specks: thrown(m, 2, 12) }) },
    { ms: 80, pose: { pitch: -4, head: [-2, -4], tilt: 18, jaw: 8, nearF: [-8, 0], farF: [-11, 0] }, more: (m) => ({ cue: "crunch", shake: [0, 1], specks: thrown(m, 1, 9) }) },
    { ms: 80, pose: { pitch: -6, head: [-1, -5], tilt: 24, jaw: 16, drool: 5, nearF: [-6, 0], farF: [-9, 0] }, more: (m) => ({ specks: thrown(m, 3, 9) }) },
    { ms: 160, pose: { pitch: -2, head: [0, -2], tilt: 9, jaw: 8, drool: 6, nearF: [-4, 0], farF: [-6, 0] } },
  ],
};
const bite = (name: keyof typeof BITES): Anim =>
  lazyAnim(() => ({ loop: false, frames: BITES[name].map(({ ms, pose, more }): Frame => ({ ms, layers: wildLayers(pose), ...more?.(mouthOf({ ...REST, ...pose })) })) }));
type Jaws = readonly [x: number, y: number, tilt: number];
/** Where the middle of his mouth is on each frame of the bite, art px from his foot: what he has in it goes there, under him, turned with his head. */
export const BRAMBLE_JAWS = lazyTable((): Record<string, readonly Jaws[]> =>
  Object.fromEntries(Object.entries(BITES).map(([name, list]) => [name, list.map(({ pose }): Jaws => { const [x, y] = mouthOf({ ...REST, ...pose }); return [Math.round(x) - 52, Math.round(y) - GROUND, pose.tilt ?? 0]; })])),
);

/** How far his outline goes from his foot on all fours, art px: past his nose, past his rump, up and down (the test measures every frame). */
export const WILD_REACH = { nose: 70, rump: 58, up: 98, down: 4 } as const;
/** What he may cover, in the page's px: the page's sides, the lowest words over the board and the highest under it. */
export interface WildPage { left: number; right: number; top: number; bottom: number }

/** Where he comes down from beside his name (`home`: his foot there), and where he goes back to it from: on the page, under the words. */
export const wildLanding = (home: { x: number; y: number }, k: number, page: WildPage): { x: number; y: number } => ({
  x: Math.max(home.x, page.left + (WILD_REACH.rump + 1) * k),
  y: Math.max(Math.min(home.y, page.bottom - WILD_REACH.down * k), page.top + WILD_REACH.up * k),
});

/**
 * Where his foot goes to bite a piece whose middle is at `at`, his art at `k`: his jaws on it and all of him on the page. He faces the way
 * he came, our right, unless his rump would then be past the page's left edge: then he runs past it and turns (`turned`: drawn as he is,
 * facing our left). Near the top he bites upward (`reach`). Where the words still leave him no room the piece comes the rest of the way to
 * his jaws as they shut.
 */
export function wildStand(at: { x: number; y: number }, k: number, page: WildPage): { x: number; y: number; turned: boolean; bite: "grab" | "reach" } {
  const { nose, rump, up, down } = WILD_REACH;
  const from = (bite: "grab" | "reach") => { const [x, y] = BRAMBLE_JAWS[bite]![2]!; return { along: -x * k, high: -y * k }; };
  const bite = at.y + from("grab").high - up * k < page.top ? "reach" : "grab";
  const { along, high } = from(bite);
  const turned = at.x - along - rump * k < page.left;
  const [l, r] = turned ? [nose, rump] : [rump, nose];
  const within = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
  return { x: within(at.x + (turned ? along : -along), page.left + l * k, page.right - r * k), y: within(at.y + high, page.top + up * k, page.bottom - down * k), turned, bite };
}

/** His fur goes down, his eyes come back, and he blinks: himself, on all fours. */
const calm = lazyAnim((): Anim => ({
  loop: false,
  frames: [
    { ms: 110, layers: wildLayers({ wild: 0.67, jaw: 8, tilt: 0 }) },
    { ms: 90, layers: wildLayers({ wild: 0.33, jaw: 0, eyes: "shut", tilt: -3 }) },
    { ms: 90, layers: wildLayers({ wild: 0, jaw: 0, eyes: "wide", tilt: 3 }), cue: "calm" },
    { ms: 110, layers: wildLayers({ wild: 0, jaw: 0, eyes: "open", tilt: 6 }) },
  ],
}));

/** Back in his place: up on his hind legs, a lick of his nose, a lick of his paw, and his things. */
const settle = lazyAnim((): Anim => {
  const f = (ms: number, pose: BearPose, more: Partial<Frame> = {}): Frame => ({ ms, layers: standing(pose), ...more });
  /** The wand's paw up at his mouth. */
  const PAW: BearPose = { wand: [2, -8], jar: [6, 2], tilt: -6 };
  const held = (ms: number, pose: BearPose, more: Partial<Frame> = {}): Frame => ({ ms, layers: note(bearLayers({ film: false, ...pose }).map((l) => ({ ...l, x: l.x + MORE })), { up: { film: false, ...pose } }), ...more });
  return {
    loop: false,
    frames: [
      { ms: 80, layers: wildLayers({ wild: 0, jaw: 0, eyes: "open", tilt: 3, pitch: -14, up: 0, nearF: [-3, 9], farF: [-5, 11], nearH: [-4, 0], farH: [-4, 0] }) },
      { ms: 70, layers: wildLayers({ wild: 0, jaw: 0, eyes: "open", tilt: 3, pitch: -34, up: 1, nearF: [-6, 26], farF: [-8, 28], nearH: [-8, 0], farH: [-8, 0] }) },
      f(80, { lean: 10, sink: 4, eyes: "open", jar: [2, 6], wand: [2, 12] }, { cue: "sit", shake: [0, 1] }),
      f(150, { lean: 0, tilt: 6, eyes: "joy", mouth: "lick", jar: [4, 4], wand: [3, 12] }, { cue: "lick" }),
      f(90, { lean: -1, tilt: 0, eyes: "joy", jar: [6, 3], wand: [3, 2] }),
      f(110, { ...PAW, eyes: "shut", mouth: "lick" }),
      f(80, { ...PAW, wand: [2, -10], tilt: 0, eyes: "shut" }),
      f(110, { ...PAW, wand: [2, -7], tilt: -6, eyes: "shut", mouth: "lick" }),
      f(90, { lean: 14, sink: 5, tilt: -9, eyes: "half", jar: [0, 10], wand: [-2, 18] }),
      held(110, { lean: 6, sink: 2, jar: [0, 5], wand: [0, 6], deg: -120, eyes: "half", slosh: 1 }, { cue: "take" }),
      held(120, { eyes: "joy", breath: 1 }),
    ],
  };
});

const one = (pose: WildPose): Anim => lazyAnim(() => ({ loop: false, frames: [{ ms: 600, layers: wildLayers(pose) }] }));

export const BRAMBLE_WILD_ANIMS = ["stand", "turn", "charge", "grab", "reach", "thrash", "devour", "calm", "lope", "settle", "stillChange", "stillBite"] as const;
/** The wild bear without his hat and collar: the game draws bramble-circus-wild.ts's. */
export const BEAR_WILD: Character = {
  id: "bramble-wild",
  boss: true,
  name: "Bramble",
  w: W,
  h: H,
  foot: [OX + MORE + 52, OY + GROUND],
  palette: BRAMBLE_PALETTE,
  halo: "#33302b",
  parts: BRAMBLE_PARTS,
  anims: {
    stand: lazyAnim(() => ({ loop: true, frames: [0, 1, 2, 1].map((i): Frame => ({ ms: 160, layers: wildLayers({ ...STAND, arch: i, jaw: 12 + 4 * (i >> 1), drool: 4 + i }) })) })),
    turn, charge, grab: bite("grab"), reach: bite("reach"), thrash: bite("thrash"), devour: bite("devour"), calm, lope, settle,
    stillChange: one({ ...ROAR, drool: 9 }),
    stillBite: one(BITES.grab[2]!.pose),
  },
};

/** His things at his place, in his own frame's place (`BEAR`): `put` once as he lets go of them, `stand` till he takes them back. */
export const BEAR_THINGS: Character = {
  ...BEAR,
  id: "bramble-things",
  anims: {
    put: lazyAnim(() => ({ loop: false, frames: [[9, 0], [3, 0], [0, 2], [2, 1], [0, 1]].map(([up, slosh], i): Frame => ({ ms: 60, layers: thingsLayers(up!, slosh!), ...(i === 2 ? { cue: "put" } : {}) })) })),
    stand: lazyAnim(() => ({ loop: true, frames: [{ ms: 1000, layers: thingsLayers(0, 0) }] })),
  },
};
