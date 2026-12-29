/**
 * Bramble, the honey bear (Eric, Dec 27, 2026: "kind of like a cute bear, but like a real looking bear at the same time ... in one hand he
 * holds a pot of honey, the other hand he's got like one of those like things that you dip in bubbles to blow it"). Eric picked the shaggy
 * bear of three looks, a long sandy coat and dark limbs, and had him hold the second one's things: an open glass jar
 * of honey and a blue bubble wand. His still is `idle`'s first frame. Facing our left, light from the top left. His kit:
 * kits.ts; his powers on screen: components/Bramble.tsx (docs/decisions/2026-12-27-bramble-art.md).
 *
 * A pose is numbers (`BearPose`), and an animation is a few poses with the steps between worked out (`act`), so he moves with weight:
 * - his body bends from his hips (`lean`), sinks on his legs (`sink`) and swells with his breath (`breath`); his fur moves with his skin;
 * - his head tips (`tilt`), its jaw opens (`jaw`), its cheeks fill (`cheeks`), his ears turn;
 * - each arm bends at its elbow by itself: the far one goes where the wand's paw is (`wand`), the near one where the jar is (`jar`);
 * - the wand turns (`deg`), its ring turns edge-on (`across`), its film bulges into a bubble (`bubble`); honey hangs from it to the jar
 *   (`string`) or drips from it (`drip`).
 * A bubble that leaves the ring is the board's from there (effects/bramble.ts), at `BLOW_AT`.
 */
import { KING_ATTACK } from "@chessroyale/chess";
import { groundShadow, moved } from "./attack-frame.ts";
import { boxOf, furry, limb, paintBox, round, smooth, type Box, type Painter, type Pt } from "./bramble-paint.ts";
import { honeyName, honeyPart } from "./bramble-honey.ts";
import { cuedOnce, lazyAnim, lazyParts, lazyTable, onUse, silentLoop, type Anim, type Character, type Frame, type Layer, type Part, type Speck } from "./sprite.ts";

/** The room round the look's own scene: the bubble and the wand's swing to our left, his drop over him. */
export const OX = 30;
export const OY = 26;
export const GROUND = 86;
const W = OX + 90;
const H = OY + GROUND + 6;

export const BRAMBLE_PALETTE: Record<string, string> = {
  k: "#1a0f08", // outline
  "1": "#8a4306", "2": "#c96f0a", "3": "#f0a011", "4": "#ffc832", "5": "#ffe98f", "6": "#fffbe6", // honey, dark to its shine
  u: "#ffbe3aa8", v: "#ffcf4ae0", // the see-through film in the ring
  "%": "#e08c0ce0", "&": "#f7b21fc8", "~": "#ffcb45b8", "=": "#b8660ad0", // a bubble's film (bramble-honey.ts), thicker: he's on the dark page
  a: "#50301a", b: "#754823", c: "#9a6530", d: "#bb8242", e: "#d7a35e", f: "#ebc48a", // his sandy coat
  g: "#321d11", h: "#4a2d1a", i: "#653f25", j: "#845634", // his dark limbs
  n: "#1a100e", N: "#54423d", w: "#fff8ea", O: "#9a5a24", // nose, glint, eye
  s: "#b7a78c", S: "#ece0c8", // claws
  U: "#d8707a", V: "#5a1c1f", // tongue, the inside of his mouth
  A: "#5f7f8e", B: "#9cc3cf", C: "#dff3f6", // the jar's glass
  F: "#17508f", G: "#2f86d8", I: "#9ad3ff", // the wand, blue
  z: "#0d0e12", t: "#7d6c5a", T: "#b9a88f", // his shadow as he drops in, dust
  x: "#fff8ea9a", // his breath
};

export type Eyes = "open" | "half" | "shut" | "joy" | "wide" | "angry" | "blank";
type Mouth = "smile" | "pucker" | "lick" | "teeth";

export interface BearPose {
  breath?: number;
  /** Degrees his back bends toward the board (to our left; under 0: back). */
  lean?: number;
  sink?: number;
  dx?: number;
  air?: number;
  head?: Pt;
  /** Degrees, his nose up over 0. */
  tilt?: number;
  jaw?: number;
  cheeks?: number;
  eyes?: Eyes;
  mouth?: Mouth;
  /** Turned: under 0 forward, over 0 back and flat. */
  earN?: number;
  earF?: number;
  /** The wand's paw, moved from where it rests. */
  wand?: Pt;
  /** The way the wand points from his paw, degrees (0 to our right, 90 down, -90 up). */
  deg?: number;
  /** How far the ring is from his paw. */
  reach?: number;
  /** The ring's half width across the wand (small: seen edge-on). */
  across?: number;
  film?: boolean;
  /** The bubble out of the ring's far side, 0 none to 1 (its size against a bubble's on the board). */
  bubble?: number;
  /** The bubble's wobble, a tenth of its width. */
  wobble?: number;
  /** Honey from the ring down to the jar: how thick, px (0 none). */
  string?: number;
  /** How far along it the shine has run. */
  run?: number;
  /** A drip hanging from the ring: its length (0 none). */
  drip?: number;
  jar?: Pt;
  /** The honey in the jar heaped by a splash. */
  slosh?: number;
  /** Each foot moved and lifted. */
  stepN?: Pt;
  stepF?: Pt;
  /** Down on his seat, his legs out in front of him; the jar tipped over beside him, honey run out of it this far. */
  sat?: boolean;
  spilt?: number;
  /** Nothing in his paws. */
  dropped?: boolean;
}

const REST_DEG = -116;
const REST_REACH = 31.7;
const REST: Required<BearPose> = {
  breath: 0, lean: 0, sink: 0, dx: 0, air: 0, head: [0, 0], tilt: 0, jaw: 0, cheeks: 0, eyes: "open", mouth: "smile", earN: 0, earF: 0,
  wand: [0, 0], deg: REST_DEG, reach: REST_REACH, across: 9.5, film: true, bubble: 0, wobble: 0, string: 0, run: 0, drip: 0,
  jar: [0, 0], slosh: 0, stepN: [0, 0], stepF: [0, 0], sat: false, spilt: 0, dropped: false,
};

// ---- Painting.

const { parts, add } = lazyParts();
/** His parts, for the other form he takes (bramble-wild.ts), drawn on the same rig. */
export const BRAMBLE_PARTS = parts;
const at = (part: string, [x, y]: readonly number[], dx = 0, dy = 0): Layer => ({ part, x: OX + x! + Math.round(dx), y: OY + y! + Math.round(dy) });
/** A part painted over `box` the first time it's drawn, and where it goes. */
export function part(name: string, box: Box, draw: (p: Painter) => void, dx = 0, dy = 0, outline = true): Layer {
  add(name, () => paintBox(box, draw, outline));
  return at(name, box, dx, dy);
}
export const rad = (d: number) => (d * Math.PI) / 180;
export const spin = ([x, y]: Pt, [cx, cy]: Pt, deg: number): Pt => {
  const [c, s] = [Math.cos(rad(deg)), Math.sin(rad(deg))];
  return [cx + c * (x - cx) - s * (y - cy), cy + s * (x - cx) + c * (y - cy)];
};
export const ease = (v: number) => v * v * (3 - 2 * v);
export const unit = (v: number) => Math.max(0, Math.min(1, v));
export const id = (...v: readonly (string | number | boolean)[]) => v.map((n) => (typeof n === "number" ? Math.round(n * 10) / 10 : n)).join(",");

/** The outlines at rest, tufts and all, each worked out once: a pose moves their points, so a tuft stays the same tuft. */
const HIP: Pt = [58, 70];
const BODY = onUse(() => furry([[51, 24], [60, 22], [67, 28], [71, 40], [73, 54], [73, 67], [67, 75], [54, 76], [43, 72], [39, 60], [40, 47], [45, 36]], 3.6, 1.7));
const ARM_N = onUse(() => furry([[59, 36], [66, 39], [69, 48], [66, 57], [57, 64], [45, 67], [35, 67], [33, 62], [38, 58], [48, 56], [55, 51], [54, 42]], 3.6, 1.6));
const LEG_N = onUse(() => furry([[56, 60], [66, 58], [72, 64], [72, 76], [68, 84], [56, 84], [54, 73]], 3.4, 1.4));
const LEG_F = onUse(() => furry([[42, 62], [53, 62], [54, 76], [50, 84], [40, 84], [39, 74]], 3.4, 1));
const TAIL = onUse(() => furry([[70, 62], [75, 62], [77, 67], [73, 70], [69, 68]], 3, 1));
const SKULL = onUse(() => furry([[31, 27], [35, 23], [40, 20], [43, 14], [50, 9], [58, 11], [64, 18], [65, 28], [61, 37], [52, 40], [42, 37], [34, 34], [30, 31]], 3.6, 1.2));
/** His head with the chin gone from it (his jaw open): the jaw is drawn under it. */
const SKULL_OPEN = onUse(() => furry([[31, 27], [35, 23], [40, 20], [43, 14], [50, 9], [58, 11], [64, 18], [65, 28], [61, 37], [52, 40], [45, 37], [40, 32], [34, 32], [30, 30.5]], 3.6, 1.2));

/** A foot on the ground, its toes to our left: a flat sole. */
const foot = (heel: number, len: number, high: number): Pt[] => smooth([[heel, GROUND - high], [heel + 1.5, GROUND - high * 0.4], [heel, GROUND], [heel - len * 0.5, GROUND], [heel - len, GROUND], [heel - len - 1, GROUND - high * 0.45], [heel - len + 3, GROUND - high * 0.85], [heel - len * 0.45, GROUND - high * 1.05]]);

/** His back bent `lean` degrees from his hips up, sunk `sink`. */
const bend = (lean: number, sink: number) => (p: Pt): Pt => {
  const [x, y] = spin(p, HIP, -lean * Math.max(0, Math.min(1.15, (HIP[1] - p[1]) / 46)));
  return [x, y + sink];
};

function body(lean: number, breath: number, ground: number): Layer {
  const b = bend(lean, 0);
  // A breath: his ribs out, all round their middle, and his shoulders up.
  const swell = ([x, y]: Pt): Pt => {
    const v = breath * Math.exp(-(((y - 46) / 17) ** 2));
    return b([x + ((x - 57) / 16) * v * 0.9, y - breath * 0.55 * unit((68 - y) / 40)]);
  };
  const line = BODY().map(swell);
  return part(`body:${id(lean, breath, ground)}`, boxOf([line], ground), (p) => p.fill(line, { ramp: "abcdef", round: 14, fur: 0.85, at: swell }));
}

/** A leg: its hip moves with his body (`sink`), its foot by itself. */
function leg(near: boolean, sink: number, step: Pt): Layer {
  const move = ([x, y]: Pt): Pt => {
    const f = ease(unit((y - 60) / 20));
    return [x + step[0] * f, y + sink * (1 - f) - step[1] * f];
  };
  const line = (near ? LEG_N() : LEG_F()).map(move);
  const sole = (near ? foot(70, 19, 7.4) : foot(51, 17, 7)).map(([x, y]): Pt => [x + step[0], y - step[1]]);
  return part(`leg${near ? "N" : "F"}:${id(sink, ...step)}`, boxOf([line, sole], GROUND + Math.max(0, -step[1])), (p) => {
    if (near) p.fill(line, { ramp: "abcde", round: 8, fur: 0.7, at: move, patch: (x, y) => (y + step[1] > 70 + 1.5 * Math.sin(x * 1.9) ? "ghij" : null) });
    else p.fill(line, { ramp: "ghij", round: 6, fur: 0.4, bias: -0.1, at: move });
    p.fill(sole, { ramp: "ghij", round: 5, bias: near ? 0.08 : 0 });
    for (const x of near ? [51, 54, 57] : [34, 37, 40]) p.stamp(["S", "s"], x + step[0], GROUND - 2 - step[1]);
  });
}

/** His legs out in front of him as he sits, a pad and claws on each sole. */
function satLeg(near: boolean): Layer {
  const [x, y] = near ? [0, 0] : [7, -3];
  const thigh = furry(limb([[62 - x, 74 + y], [49, 77 + y], [33 + x, 80 + y]], [9, 7.4, 5]), 3.4, 1.3);
  const sole = smooth([[26 + x, 69 + y], [32 + x, 67.5 + y], [36 + x, 74 + y], [35 + x, 86 + y], [26 + x, 86 + y], [24 + x, 77 + y]]);
  return part(`sat:${near}`, boxOf([thigh, sole], GROUND + (near ? 0 : -2)), (p) => {
    p.fill(thigh, { ramp: near ? "abcde" : "ghij", round: 8, fur: 0.6, bias: near ? 0 : -0.1, patch: (px, py) => (px < 50 + 1.5 * Math.sin(py * 1.7) ? "ghij" : null) });
    p.fill(sole, { ramp: "ghij", round: 5, bias: near ? 0.14 : 0 });
    for (const i of [0, 3, 6]) p.stamp(["S", "s"], 26 + x + i, 67 + y + (i === 6 ? 1 : 0));
    if (near) { p.stamp([".gg..", "gghg.", "ghhhg", "ghhhg", ".ggg."], 27, 77); p.stamp(["g.g.g"], 27, 73); }
  });
}

/** An elbow for bones `l1`, `l2` from `s` to `t`: under the line between them (or on it, his arm straight). */
export function elbow(s: Pt, t: Pt, l1: number, l2: number): Pt {
  const dist = Math.hypot(t[0] - s[0], t[1] - s[1]) || 0.01;
  const d = Math.max(Math.abs(l1 - l2) + 0.1, Math.min(dist, l1 + l2 - 0.01));
  const [ux, uy] = [(t[0] - s[0]) / dist, (t[1] - s[1]) / dist];
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const mid: Pt = [s[0] + ux * a, s[1] + uy * a];
  const two: Pt[] = [[mid[0] - uy * h, mid[1] + ux * h], [mid[0] + uy * h, mid[1] - ux * h]];
  return two[0]![0] * 0.4 + two[0]![1] > two[1]![0] * 0.4 + two[1]![1] ? two[0]! : two[1]!;
}

const NEAR = { s: [61, 42], e: [62, 60], p: [33, 64] } as const;
/** The near arm (it holds the jar), its paw moved (`x`, `y`) from its rest against its shoulder. */
function armN(x: number, y: number, dx: number, dy: number): Layer {
  const { s, e, p: rest } = NEAR;
  const p: Pt = [rest[0] + x, rest[1] + y];
  const [l1, l2] = [Math.hypot(e[0] - s[0], e[1] - s[1]), Math.hypot(rest[0] - e[0], rest[1] - e[1])];
  const el: Pt = x || y ? elbow(s, p, l1, l2) : e;
  const turn = (a: Pt, b: Pt) => (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
  const [upper, fore] = [turn(s, el) - turn(s, e), turn(el, p) - turn(e, rest)];
  // Each spot of the arm goes with his upper arm or his forearm, or between them at the elbow.
  const move = (q: Pt): Pt => {
    const f = ease(unit((66 - q[0] + (q[1] - 48) - 4) / 22));
    const a = spin(q, s, upper);
    const b0 = spin(q, e, fore);
    const b: Pt = [b0[0] + el[0] - e[0], b0[1] + el[1] - e[1]];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  };
  const line = x || y ? ARM_N().map(move) : ARM_N();
  const dark = x || y ? (px: number, py: number) => Math.hypot(px - p[0], py - p[1]) < l2 * 0.58 + 1.5 * Math.sin((px + py) * 1.7) : (px: number, py: number) => px < 50 + 1.5 * Math.sin(py * 1.7);
  return part(`armN:${id(x, y)}`, boxOf([line], GROUND + 30), (q) => q.fill(line, { ramp: "abcdef", round: 8, fur: 0.75, bias: 0.03, at: x || y ? move : undefined, patch: (px, py) => (dark(px, py) ? "ghij" : null) }), dx, dy);
}
/** The far arm (it holds the wand), its paw moved (`x`, `y`) from its rest against its shoulder. */
function armF(x: number, y: number, dx: number, dy: number): Layer {
  const s: Pt = [49, 42];
  const wrist: Pt = [28 + x, 44 + y];
  const el = x || y ? elbow(s, wrist, 13.6, 11.7) : ([38, 50] as const);
  const line = furry(limb([s, el, wrist], [5.5, 5, 4]), 3.4, 1.1);
  return part(`armF:${id(x, y)}`, boxOf([line], GROUND + 30), (p) => p.fill(line, { ramp: "ghij", round: 5, fur: 0.4 }), dx, dy);
}
const paw = (near: boolean): Layer =>
  near
    ? part("pawN", boxOf([round(33, 64, 5, 4.8), [[25, 60]]], GROUND), (p) => { p.fill(smooth(round(33, 64, 5, 4.8)), { ramp: "ghij", round: 5, bias: 0.12 }); for (const y of [61, 64, 67]) p.stamp(["Ss"], 26, y); })
    : part("pawF", boxOf([round(26.5, 43, 4.8, 4.6), [[19, 40]]], GROUND), (p) => { p.fill(smooth(round(26.5, 43, 4.8, 4.6)), { ramp: "ghij", round: 4.6, bias: 0.12 }); for (const y of [40, 43, 46]) p.stamp(["Ss"], 20, y); });

const EYES: Record<Eyes, readonly [rows: readonly string[], dy: number]> = {
  open: [[".nnn.", "nwOnn", "nnOnn", ".nnn."], 0],
  half: [["ccccc", "nnnnn", "nnOnn", ".nnn."], 0],
  shut: [["n...n", ".nnn."], 2],
  joy: [[".nnn.", "n...n"], 1],
  wide: [[".nnn.", "nwwOn", "nwOOn", "nOOnn", ".nnn."], -1],
  angry: [["nnn..", "nwnnn", "nnOnn", ".nnn."], 0],
  blank: [["nnn..", "nwwnn", "nwwwn", ".nnn."], 0],
};
export const NECK: Pt = [52, 31];

/** His head and all on it but his ears, tipped about its middle. */
export function head(tilt: number, jaw: number, cheeks: number, eyes: Eyes, mouth: Mouth, dx: number, dy: number): Layer {
  const turn = (p: Pt): Pt => (tilt ? spin(p, NECK, tilt) : p);
  const skull = (jaw > 0 ? SKULL_OPEN() : SKULL()).map(turn);
  const hinge: Pt = [45, 33];
  const low = (p: Pt): Pt => turn(spin(p, hinge, -jaw));
  const full = cheeks > 0 ? round(...turn([41.6, 33]), 4.4 + cheeks * 1.35, 4 + cheeks * 1.2) : [];
  const chin = furry([[31, 31.5], [38, 32], [46, 32], [50, 36], [43, 38.5], [35, 36.5]], 3.4, 1).map(low);
  const box = boxOf([skull, ...(jaw > 0 ? [chin] : []), [turn([25, 21]), turn([26, 33])], full], GROUND + 30);
  return part(`head:${id(tilt, jaw, cheeks, eyes, mouth)}`, box, (p) => {
    /** Typed rows on his face, carried by its tip. */
    const on = (rows: readonly string[], x: number, y: number) => {
      const [w, h] = [Math.max(...rows.map((r) => r.length)), rows.length];
      const [cx, cy] = turn([x + w / 2, y + h / 2]);
      p.stamp(rows, Math.round(cx - w / 2), Math.round(cy - h / 2));
    };
    if (jaw > 0) {
      p.fill(chin, { ramp: "abcd", round: 5, bias: 0.02, fur: 0.4 });
      p.fill([turn([31, 31]), turn([46, 31]), low([46, 33]), low([33, 32.5])], { ramp: "V", round: 2 });
      p.fill([low([34, 32.8]), low([36, 30.6]), low([42, 31.4]), low([45, 33.4])], { ramp: "U", round: 2 });
      if (mouth === "teeth") for (const x of [33, 36]) { const [tx, ty] = low([x, 31.5]); p.stamp(["w"], Math.round(tx), Math.round(ty)); }
    }
    p.fill(skull, { ramp: "abcdef", round: 11, fur: 0.6, bias: 0.05, at: turn });
    p.fill(smooth(([[29, 26], [34, 23], [38, 26], [38, 32], [34, 35], [30, 32]] as Pt[]).map(([x, y]): Pt => turn([x, jaw > 0 ? Math.min(y, 31.5) : y]))), { ramp: "abc", round: 5, bias: 0.12 });
    if (cheeks > 0) {
      // Full of air: a round cheek over his jaw, its shade under it.
      const [cx, cy] = turn([41, 32]);
      const big = 3.4 + cheeks * 1.35;
      p.fill(smooth(round(cx + 0.6, cy + 1, big + 0.4, big * 0.86 + 0.5)), { ramp: "b", round: 2 });
      p.fill(smooth(round(cx, cy, big, big * 0.86)), { ramp: "cdeff", round: big, bias: 0.12 });
    }
    on([".nnnn", "nNwnn", "nnnnn", ".nnn."], 28, 23);
    if (mouth === "pucker") on([".cc.", "cVcb", ".cc."], 27, 29);
    else if (jaw > 0) {
      if (mouth === "teeth") { on(["w", "w"], 32, 31); on(["w"], 36, 32); on(["w"], 39, 32); }
    } else {
      on(["n.....", ".n....", "..nnnn"], 31, 29);
      on(["n"], 37, 30);
      if (mouth === "lick") on(["UU.", "UUU", ".UU"], 28, 27);
    }
    const [rows, up] = EYES[eyes];
    on(rows, 42, 20 + up);
    if (eyes !== "shut" && eyes !== "angry" && eyes !== "blank") on(["fff."], 42, 18 + Math.min(0, up));
  }, dx, dy);
}

/** An ear, `turned` forward (under 0) or back and flat (over 0). */
export function ear(near: boolean, tilt: number, turned: number, dx: number, dy: number): Layer {
  const flat = Math.max(0, turned);
  const [cx, cy] = spin(near ? [58 + turned * 1.6, 10.5 + flat * 1.3] : [43 + turned * 1.4, 10 + flat * 1.2], NECK, tilt);
  const line = furry(round(cx, cy, near ? 5 : 4, (near ? 5.4 : 4.4) - flat * 0.9), 3, near ? 1 : 0.7);
  return part(`ear${near}:${id(tilt, turned)}`, boxOf([line], GROUND), (p) => {
    p.fill(line, near ? { ramp: "bcde", round: 4, bias: 0.05 } : { ramp: "abc", round: 4 });
    if (near) p.stamp(flat > 1 ? [".gg.", "ghhg"] : [".gg.", "ghhg", "hiih", ".ii."], Math.round(cx - 2), Math.round(cy - 1.5));
  }, dx, dy);
}

/** Honey hanging `len` px down from (x, y), a drop at its end. */
function drip(p: Painter, x: number, y: number, len: number): void {
  for (let i = 0; i < len; i++) p.stamp([i < 2 ? "43" : "3"], x, y + i);
  p.stamp(["43.", "633", "432", ".2."], x - 1, y + len);
}
/** The honey film in the ring: thin in its middle, a white sweep at its top left and a gold one across from it. */
function film(p: Painter, cx: number, cy: number, along: number, across: number, deg: number): void {
  const R = Math.ceil(along) + 1;
  for (let y = Math.floor(cy - R); y <= cy + R; y++)
    for (let x = Math.floor(cx - R); x <= cx + R; x++) {
      const [px, py] = spin([x + 0.5 - cx, y + 0.5 - cy], [0, 0], -deg);
      const [dx, dy] = [px / along, py / across];
      const d = dx * dx + dy * dy;
      if (d > 1) continue;
      const turn = Math.atan2(y + 0.5 - cy, x + 0.5 - cx);
      p.dot(x, y, d > 0.3 && d < 0.72 && turn < -1.9 && turn > -2.9 ? "6" : d > 0.4 && d < 0.8 && turn > 0.2 && turn < 1.3 ? "4" : d > 0.5 ? "v" : "u");
    }
}
function ring(p: Painter, cx: number, cy: number, along: number, across: number, deg: number): void {
  const R = Math.ceil(Math.max(along, across)) + 1;
  const thin = Math.max(0.1, across - 2);
  for (let y = Math.floor(cy - R); y <= cy + R; y++)
    for (let x = Math.floor(cx - R); x <= cx + R; x++) {
      const [dx, dy] = [x + 0.5 - cx, y + 0.5 - cy];
      const [px, py] = spin([dx, dy], [0, 0], -deg);
      if ((px / along) ** 2 + (py / across) ** 2 > 1 || (px / (along - 2)) ** 2 + (py / thin) ** 2 <= 1) continue;
      const l = -(dx / along) * 0.6 - (dy / along) * 0.7;
      p.dot(x, y, "FGI"[l > 0.35 ? 2 : l > -0.35 ? 1 : 0]!);
    }
}
/** Where the ring's middle is from the wand's paw's own rest, for a wand pointing `deg`. */
const ringAt = (deg: number, reach: number): Pt => [28.3 + reach * Math.cos(rad(deg)), 43 + reach * Math.sin(rad(deg))];

/** The wand: its stick, its ring, the film in it. Drawn from the paw at its rest; the pose moves it. */
function wand(p: Required<BearPose>, dx: number, dy: number): Layer[] {
  const { deg, reach, across } = p;
  const [cx, cy] = ringAt(deg, reach);
  const key = id(deg, reach, across);
  const box: Box = [Math.floor(cx) - 12, Math.floor(cy) - 12, 25, 25];
  const dir: Pt = [Math.cos(rad(deg)), Math.sin(rad(deg))];
  const [a, b]: Pt[] = [[28.3 - dir[0] * 3, 43 - dir[1] * 3], [cx - dir[0] * 8, cy - dir[1] * 8]];
  const stick = boxOf([[[a![0] - 2, a![1] - 2], [a![0] + 2, a![1] + 2], [b![0] - 2, b![1] - 2], [b![0] + 2, b![1] + 2]]], GROUND + 30);
  const out: Layer[] = [
    part(`stick:${key}`, stick, (q) => {
      const len = Math.hypot(b![0] - a![0], b![1] - a![1]) || 1;
      const [ux, uy] = [(b![0] - a![0]) / len, (b![1] - a![1]) / len];
      for (let y = stick[1]; y < stick[1] + stick[3]; y++)
        for (let x = stick[0]; x < stick[0] + stick[2]; x++) {
          const [qx, qy] = [x + 0.5 - a![0], y + 0.5 - a![1]];
          const t = qx * ux + qy * uy;
          let side = qx * -uy + qy * ux;
          // (Light from the top left, whichever way it points.)
          if (uy - ux > 0) side = -side;
          if (t >= 0 && t <= len && Math.abs(side) <= 1.5) q.dot(x, y, side < -0.5 ? "I" : side < 0.5 ? "G" : "F");
        }
    }, dx, dy),
    part(`ring:${key}`, box, (q) => ring(q, cx, cy, 9.5, across, deg), dx, dy),
  ];
  if (p.film) out.push(part(`film:${key}`, box, (q) => film(q, cx, cy, 7.6, Math.max(0.8, across - 1.9), deg), dx, dy, false));
  return out;
}

/** Honey from (x0, y0) down to (x1, y1), `w` px thick at its thinnest, thicker where it leaves the ring; `run` how far its shine has run down. */
function honeyString(x0: number, y0: number, x1: number, y1: number, w: number, run: number): Layer {
  const n = Math.max(1, y1 - y0);
  const box: Box = [Math.min(x0, x1) - 3, y0, Math.abs(x1 - x0) + 9, n];
  return part(`string:${id(x0 - x1, n, w, run)}`, [box[0] - x1, 0, box[2], n], (p) => {
    for (let i = 0; i < n; i++) {
      const more = (i < 4 ? 2 : i < 9 ? 1 : 0) + (i > n - 3 && w < 3 ? 1 : 0);
      const wide = Math.max(1, Math.min(5, w + more));
      const x = Math.round((x0 - x1) * (1 - ease(i / n)));
      const shine = (i + 900 - run) % 9 < 3 && i >= 9;
      p.stamp([wide === 5 ? "54332" : wide === 4 ? "5432" : wide === 3 ? (shine ? "643" : "543") : wide === 2 ? (shine ? "63" : "43") : "3"], wide === 5 ? x - 1 : x + (wide < 3 ? 1 : 0), i);
    }
  }, x1, y0);
}

/** The jar's own box in the scene: a splash jumps over its rim. */
const JAR_BOX: Box = [2, 44, 30, 29];
/** The glass jar, full of honey and open: its wall, a shine down its side, its neck, honey up to its lip. No lid (Dec 27: it read as a brown lump). */
function jar(slosh: number, tipped = false): Layer {
  return part(tipped ? "jar:tipped" : `jar:${slosh}`, JAR_BOX, (p) => {
    p.fill(smooth([[12, 54], [27, 54], [30, 58], [30, 69], [26, 72], [13, 72], [9, 69], [9, 58]]), { ramp: "2333444", round: 8 });
    p.stamp(["..66..", ".65...", ".65...", ".65...", ".65...", ".65...", "..5..."], 10, 57);
    p.stamp(["5", "5", "4"], 27, 64);
    p.stamp(["4"], 22, 67);
    p.stamp(["55", "54"], 18, 62);
    // The glass round the honey, clearest where it turns: its left side, its foot.
    for (const y of [59, 60, 61, 62, 63, 64, 65, 66, 67, 68]) p.stamp([y < 63 ? "C" : "B"], 9, y);
    p.stamp(["BBBAAAAAAAAA"], 13, 71);
    // Its neck and its open mouth: the honey up to the lip.
    p.stamp(["..CCCCCCBBBBBBB...", "CC65554444444433BA", "CC44443333333332BA", ".CCCBBBBBBBBBBBAA.", "..ABCCBBBBBBBBAA.."], 11, 49);
    if (tipped) return;
    if (slosh === 0) p.stamp(["...44433..."], 14, 49);
    if (slosh === 1) p.stamp(["..44......43...", ".4554...44433.."], 12, 47);
    if (slosh === 2) p.stamp([".5........4....", ".44...54...43..", "4554.4443.4433."], 12, 46);
    if (slosh === 3) p.stamp(["...654433...", ".55444433333"], 13, 47);
    // A run of it over the lip and down the glass.
    p.stamp(["43", "43", "43", "54", ".3"], 23, 50);
  });
}

/** His jar on the ground with the wand standing in it, `up` px off the ground: where he leaves them when he goes wild. */
export function thingsLayers(up: number, slosh: number): Layer[] {
  const pot = jar(slosh);
  const y = GROUND - 73 - up;
  return [...wand({ ...REST, deg: -99, reach: 21, film: false }, -8, 12 + y), { ...pot, y: pot.y + y }];
}

/** The first row of the scene under his name in a phone's bar, where nothing of his has words to cover. */
const UNDER_NAME = 39;
/** How far from the ring's middle its bubble's is, at full size: it bulges away from his breath, and no farther out than the ring at rest. */
const BULGE = 6;

/** How far his neck and his head have moved in a pose, and his head's tip (where his hat and collar hang: bramble-circus.ts). */
export function neckOf(pose: BearPose): { neck: Pt; head: Pt; tilt: number } {
  const p = { ...REST, ...pose };
  const [x, y] = bend(Math.round(p.lean), 0)(NECK);
  const up = -Math.round(Math.round(p.breath * 2) / 4) + Math.round(p.sink);
  const [dx, dy] = [Math.round(x - NECK[0]) + Math.round(p.dx), Math.round(y - NECK[1]) + up - Math.round(p.air)];
  return { neck: [dx, dy], head: [dx + p.head[0], dy + p.head[1]], tilt: Math.round(p.tilt / 3) * 3 };
}

/** The pose each drawing was made from, so his hat, collar and wheel go on every animation as it is (bramble-circus.ts). */
const poses = new WeakMap<readonly Layer[], BearPose>();
export const poseOf = (layers: readonly Layer[]): BearPose | undefined => poses.get(layers);
const withPose = (from: readonly Layer[], to: Layer[]): Layer[] => {
  poses.set(to, poses.get(from) ?? {});
  return to;
};
/** The layers of a pose, back to front. */
export function bearLayers(pose: BearPose = {}): Layer[] {
  const layers = bareLayers(pose);
  poses.set(layers, pose);
  return layers;
}
function bareLayers(pose: BearPose): Layer[] {
  const p = { ...REST, ...pose };
  const [lean, tilt] = [Math.round(p.lean), Math.round(p.tilt / 3) * 3];
  const breath = Math.round(p.breath * 2) / 2;
  const sink = Math.round(p.sink);
  const b = bend(lean, 0);
  const up = -Math.round(breath * 0.5) + sink;
  /** How far a spot of his body has moved as he bends, breathes and sinks. */
  const off = (q: Pt): Pt => {
    const [x, y] = b(q);
    return [Math.round(x - q[0]), Math.round(y - q[1]) + up];
  };
  const [sN, sF, nk] = [off(NEAR.s), off([49, 42]), off(NECK)];
  const hd: Pt = [nk[0] + p.head[0], nk[1] + p.head[1]];
  const jaw = Math.round(p.jaw / 4) * 4;
  const cheeks = Math.round(p.cheeks * 2) / 2;
  let [wx, wy] = p.wand.map(Math.round) as [number, number];
  const [tx, ty] = p.jar.map(Math.round) as [number, number];
  const step = (s: Pt): Pt => [Math.round(s[0]), Math.round(s[1])];
  const deg = p.deg === REST_DEG ? REST_DEG : Math.round(p.deg / 3) * 3;
  let reach = p.reach === REST_REACH ? REST_REACH : Math.round(p.reach);
  // In a phone's bar his name is beside his head: up there the wand turns in toward us rather than reach out past where it is at rest.
  const past = () => ringAt(REST_DEG, REST_REACH)[0] - ringAt(deg, reach)[0] - wx - Math.round(p.dx);
  if (past() > 0.5 && ringAt(deg, reach)[1] + wy - 10 < UNDER_NAME) {
    reach = Math.max(12, Math.floor(reach - past() / Math.max(0.2, -Math.cos(rad(deg)))));
    wx += Math.max(0, Math.ceil(past()));
  }
  const across = p.across === REST.across ? REST.across : Math.round(p.across);
  const q = { ...p, deg, reach, across };
  const r = ringAt(deg, reach);
  const c: Pt = [r[0] + wx, r[1] + wy];
  const low: Pt = [Math.floor(c[0]) - 2, Math.round(c[1] + (Math.abs(Math.sin(rad(deg))) > 0.6 ? 9 : Math.max(3, across)))];
  const hangs: Layer[] = [];
  const w = Math.round(p.string);
  if (!p.dropped && w > 0) hangs.push(honeyString(low[0], low[1] - 1, 17 + tx, Math.max(low[1] + 1, 52 + ty), w, Math.round(p.run)));
  const d = Math.round(p.drip);
  if (!p.dropped && d > 0) hangs.push(part(`drip:${d}`, [-1, 0, 5, d + 4], (g) => drip(g, 0, 0, d), low[0] - (w && across > 6 ? 5 : -1), low[1] - (w ? 3 : 0)));
  if (!p.dropped && p.bubble > 0) {
    // The film out of the ring's far side, still held by it: it leaves as a bubble on the board.
    const size = Math.round(p.bubble * 20) / 20;
    const wob = Math.round(p.wobble * 10) / 100;
    const look = { size, wide: wob, tall: -wob };
    add(honeyName(look), () => honeyPart(look));
    hangs.push(at(honeyName(look), [-26, -26], c[0] - BULGE * size + 1, c[1]));
  }
  const held0 = jar(Math.round(p.slosh));
  const held: Layer[] = p.dropped ? [] : [{ ...held0, x: held0.x + tx, y: held0.y + ty }];
  const legs = p.sat ? [satLeg(false), satLeg(true)] : [leg(false, sink, step(p.stepF)), leg(true, sink, step(p.stepN))];
  const tail = part("tail", boxOf([TAIL()], GROUND), (g) => g.fill(TAIL(), { ramp: "abcd", round: 4 }), 0, sink);
  const torso = body(lean, breath, Math.min(GROUND, 80) - (p.sat ? sink - 6 : 0));
  const layers: Layer[] = [
    ear(false, tilt, p.earF, ...hd),
    armF(wx - sF[0], wy - sF[1], ...sF),
    legs[0]!,
    tail,
    { ...torso, y: torso.y + sink },
    legs[1]!,
    ...(p.dropped ? [] : wand(q, wx, wy)),
    ...hangs,
    { ...paw(false), x: paw(false).x + wx, y: paw(false).y + wy },
    ...held,
    head(tilt, jaw, cheeks, p.eyes, p.mouth, ...hd),
    ear(true, tilt, p.earN, ...hd),
    armN(tx - sN[0], ty - sN[1], ...sN),
    { ...paw(true), x: paw(true).x + tx, y: paw(true).y + ty },
  ];
  if (p.spilt > 0) layers.push(...spilt(Math.round(p.spilt)));
  if (!p.dx && !p.air) return layers;
  return layers.map((l) => ({ ...l, x: l.x + Math.round(p.dx), y: l.y - Math.round(p.air) }));
}

/** The jar on its side on the ground in front of him, its honey run out `n` px; the wand lying by it. */
function spilt(n: number): Layer[] {
  jar(0, true);
  const pool: Layer = part(`pool:${n}`, [-2 - n, GROUND - 6, n + 12, 6], (p) => {
    for (let y = -5; y < 0; y++)
      for (let x = -n; x <= 9; x++) {
        const e = ((x - 4) / (n + 5)) ** 2 + ((y + 0.2) / (x > 3 ? 5 : 3.2)) ** 2;
        if (e <= 1) p.dot(x, GROUND + y, y === -1 ? "2" : e > 0.72 ? "5" : (x + y * 2) % 9 === 0 ? "6" : y < -2 ? "4" : "3");
      }
  }, -18);
  return [{ part: "jar:tipped", x: OX - 13, y: OY + GROUND - 23, rot: 3 }, pool];
}

// ---- His animations. Each is a few poses and the time to the next: the frames between are worked out, about `STEP` ms each.

const STEP = 75;
interface Key {
  ms: number;
  pose: BearPose;
  /** Where he gets to by the next pose, when that one starts somewhere else (a bubble lets go, he's down on his seat). */
  to?: BearPose;
  /** How he goes from this pose to the next: evenly, slowing into it (default), or gathering speed. */
  way?: "even" | "in" | "out";
  cue?: string;
  shake?: Pt;
  specks?: (i: number) => Speck[];
  pal?: Frame["pal"];
}
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
function between(a: BearPose, b: BearPose, t: number): BearPose {
  const [p, q] = [{ ...REST, ...a }, { ...REST, ...b }] as Record<string, unknown>[];
  const out: Record<string, unknown> = { ...p };
  for (const k of Object.keys(REST)) {
    const [v, w] = [p![k], q![k]];
    if (typeof v === "number" && k !== "slosh") out[k] = mix(v, w as number, t);
    else if (Array.isArray(v)) out[k] = v.map((n: number, i) => mix(n, (w as number[])[i]!, t));
  }
  return out;
}
/** An animation from its poses; it ends on the last one's (a loop goes back to its first). */
function act(loop: boolean, keys: readonly Key[]): Anim {
  const frames: Frame[] = [];
  keys.forEach((k, i) => {
    const next = k.to ?? keys[i + 1]?.pose ?? (loop ? keys[0]!.pose : k.pose);
    const n = JSON.stringify(next) === JSON.stringify(k.pose) && !k.specks ? 1 : Math.max(1, Math.round(k.ms / STEP));
    for (let j = 0; j < n; j++) {
      const t = j / n;
      const e = k.way === "even" ? t : k.way === "out" ? t * t : 1 - (1 - t) * (1 - t);
      const specks = k.specks?.(j).filter(([x, y]) => x > 1 && y > 1 && x < W - 2 && y < H - 2);
      frames.push({
        ms: Math.round((k.ms * (j + 1)) / n) - Math.round((k.ms * j) / n),
        layers: bearLayers(j ? between(k.pose, next, e) : k.pose),
        ...(j === 0 && k.cue ? { cue: k.cue } : {}),
        ...(j === 0 && k.shake ? { shake: k.shake } : {}),
        ...(j === 0 && k.pal ? { pal: k.pal } : {}),
        ...(specks?.length ? { specks } : {}),
      });
    }
  });
  return { loop, frames };
}

export const sp = (x: number, y: number, k: string): Speck => [OX + Math.round(x), OY + Math.round(y), k];
/** Dust off the ground at both sides of him, `i` frames after a foot or his whole weight lands. */
export const dust = (n = 3, from = 14) => (i: number): Speck[] =>
  i > 4 ? [] : Array.from({ length: n * 2 }, (_, j) => sp(54 + (j % 2 ? 1 : -1) * (from + i * 3 + (j >> 1) * 4), GROUND - 1 - ((j + i) % 3) - (i === 1 ? 2 : 0), (j + i) % 2 ? "T" : "t"));
/** Drops of honey thrown from (x, y), falling. */
export const drops = (x: number, y: number, vx = 0, n = 6) => (i: number): Speck[] =>
  Array.from({ length: n }, (_, j) => j).flatMap((j) => {
    const a = -0.25 - ((j * 1.13) % 2.7);
    const v = 1.6 + ((j * 7) % 5) * 0.55;
    const [px, py] = [x + (Math.cos(a) * v + vx) * (i + 1), y + Math.sin(a) * v * 1.3 * (i + 1) + 0.42 * (i + 1) ** 2];
    return py > GROUND - 1 || i > 6 + (j % 3) ? [] : i < 3 && j % 2 ? [sp(px, py, "4"), sp(px + 1, py, "3"), sp(px, py + 1, "3"), sp(px + 1, py + 1, "2")] : [sp(px, py, "4"), sp(px, py + 1, "2")];
  });
/** Everything pale: a hit. */
const FLASH: Record<string, string> = Object.fromEntries(
  Object.entries(BRAMBLE_PALETTE).filter(([k, c]) => !"knxzVNO".includes(k) && c.length === 7).map(([k, c]) => {
    const n = parseInt(c.slice(1), 16);
    const pale = (v: number) => Math.round(v + (255 - v) * 0.55).toString(16).padStart(2, "0");
    return [k, `#${pale((n >> 16) & 255)}${pale((n >> 8) & 255)}${pale(n & 255)}`];
  }),
);

/**
 * One slow breath (his idle is built from these: bramble-circus.ts): his first frame is the look Eric picked, the wand clean. His ribs
 * fill, an ear turns, he blinks and sniffs at the honey.
 */
const idlePose = (i: number): BearPose => {
  const breath = 2 * ease(1 - Math.abs(((i / 12) % 1) * 2 - 1));
  const sniff = i >= 14 && i <= 18;
  return {
    breath,
    earN: i === 4 || i === 6 ? -1 : i === 5 ? -2 : 0,
    earF: i === 17 ? -1 : i === 18 ? -2 : 0,
    eyes: i === 9 || i === 20 ? "half" : i === 10 || i === 21 ? "shut" : "open",
    tilt: sniff ? (i % 2 ? 6 : 3) : 0,
    wand: [0, i >= 5 && i <= 9 ? -1 : 0],
  };
};
/** A drop of the strand falling back in the jar as it lets go. */
const letGo = (i: number): Speck[] => (i > 3 ? [] : [0, 1, 2].map((j) => sp(17, 31 + i * 5 + j, j === 1 ? "4" : "3")));
/**
 * Now and then in his idle (Eric, Dec 28: "he should just sometimes dip it over the top"): the wand swung over the jar, in at its top and
 * out; the honey stretches after it, thins and lets go, and the wand is clean again.
 */
export const idleDip = lazyAnim((): Anim => {
  const over: BearPose = { lean: 9, tilt: -9, wand: [2, -5], deg: -236, reach: 26, across: 8, film: false, jar: [1, 8] };
  return act(false, [
    { ms: 260, pose: {} },
    { ms: 260, pose: { lean: 2, wand: [1, -4], deg: -122, breath: 1 }, way: "even" },
    { ms: 160, pose: over, way: "even" },
    { ms: 240, pose: { ...IN, wand: [3, 5], slosh: 1 }, way: "even" },
    { ms: 240, pose: { ...IN, wand: [5, 6], slosh: 2 }, way: "even" },
    { ms: 280, pose: { ...IN, wand: [3, 4], slosh: 3 }, to: { ...over, lean: 7, wand: [3, -6], deg: -240, reach: 25, string: 5 }, way: "even" },
    { ms: 280, pose: { ...over, lean: 7, wand: [3, -6], deg: -240, reach: 25, string: 5, slosh: 2 }, way: "even" },
    { ms: 280, pose: { lean: 3, tilt: -3, jar: [1, 5], wand: [1, -4], deg: -170, reach: 24, across: 8, string: 4, slosh: 1 }, way: "even" },
    { ms: 300, pose: { lean: 0, wand: [0, -5], jar: [0, 2], deg: -122, string: 3, breath: 1 }, way: "even" },
    { ms: 240, pose: { wand: [0, -5], jar: [0, 1], string: 2, tilt: 3 }, way: "even" },
    { ms: 160, pose: { wand: [0, -5], string: 1, tilt: 3 }, to: { wand: [0, -5], string: 1, tilt: 3 } },
    { ms: 300, pose: { wand: [0, -5], tilt: 3, eyes: "joy", mouth: "lick" }, specks: letGo },
    { ms: 300, pose: { eyes: "joy", mouth: "lick", breath: 1 } },
  ]);
});
const idle = lazyAnim((): Anim => ({ loop: true, frames: Array.from({ length: 24 }, (_, i): Frame => ({ ms: 125, layers: bearLayers(idlePose(i)) })) }));

/** (His wand is clean at rest, no honey from it: Eric, Dec 28. A strand only while he dips.) */
const HOLD: BearPose = {};
/** He lands on the ground from above, sinks on his legs, the honey jumps out of the jar and back in; he shakes his coat out and huffs. */
const entrance = lazyAnim((): Anim => {
  const drop = act(false, [
    { ms: 150, pose: { ...HOLD, air: 22, stepN: [2, 4], stepF: [-2, 5], jar: [-1, -4], wand: [-1, -4], eyes: "wide", earN: 2, earF: 2, sink: -1 }, way: "out" },
    { ms: 90, pose: { ...HOLD, sink: 7, lean: 9, jar: [0, 6], wand: [0, 6], eyes: "shut", earN: -1, earF: -1, slosh: 2 }, cue: "land", shake: [0, 2], specks: (i) => [...dust(4)(i), ...drops(19, 50, 0, 5)(i)] },
    { ms: 230, pose: { ...HOLD, sink: 8, lean: 10, jar: [0, 7], wand: [0, 7], eyes: "shut", slosh: 1 }, specks: (i) => [...dust(4)(i + 1), ...drops(19, 48, 0, 5)(i + 1)] },
    { ms: 160, pose: { ...HOLD, sink: 0, lean: -2, breath: 2, tilt: 3 } },
    // (A bear's shake: his head goes first, then his coat after it.)
    { ms: 80, pose: { ...HOLD, head: [-2, 1], tilt: -9, eyes: "shut", earN: 3, earF: -2, lean: 4, dx: -1 }, cue: "shake" },
    { ms: 80, pose: { ...HOLD, head: [2, 0], tilt: 9, eyes: "shut", earN: -2, earF: 3, lean: 0, dx: 1 } },
    { ms: 80, pose: { ...HOLD, head: [-2, 1], tilt: -9, eyes: "shut", earN: 3, earF: -2, lean: 5, dx: -1 } },
    { ms: 80, pose: { ...HOLD, head: [2, 0], tilt: 6, eyes: "shut", earN: -2, earF: 2, lean: 1, dx: 1 } },
    { ms: 200, pose: { ...HOLD, breath: 2, tilt: 3, eyes: "half" } },
    { ms: 260, pose: { ...HOLD, breath: 0, tilt: 0, eyes: "open" }, cue: "huff" },
  ]);
  return { loop: false, frames: [{ ms: 90, layers: [], specks: shadow(9), cue: "drop" }, { ms: 90, layers: [], specks: shadow(17) }, ...drop.frames] };
});

/** Thinking: he leans over the board and sniffs it, nose up, nose down, his ears turning; now and then he licks his lips. */
const thinking = lazyAnim(() =>
  act(true, [
    { ms: 300, pose: { lean: 4, tilt: -6 } },
    { ms: 150, pose: { lean: 7, tilt: -9, earN: -1 }, way: "even" },
    { ms: 150, pose: { lean: 7, tilt: -3, breath: 1, earN: -1, run: 4 }, way: "even" },
    { ms: 150, pose: { lean: 7, tilt: -9, run: 6 }, way: "even" },
    { ms: 150, pose: { lean: 7, tilt: -3, breath: 1, run: 8, earF: -2 }, way: "even" },
    { ms: 300, pose: { lean: 5, tilt: 3, breath: 2, run: 10, eyes: "half" } },
    { ms: 225, pose: { lean: 4, tilt: 3, breath: 1, run: 13, eyes: "half", mouth: "lick" } },
    { ms: 225, pose: { lean: 4, tilt: 0, run: 16, eyes: "shut" } },
    { ms: 300, pose: { lean: 4, tilt: -3, run: 18 } },
  ]),
);

/** His move: his weight goes back, then a heavy step with each foot, the honey swinging, and he settles. */
const move = lazyAnim(() =>
  act(false, [
    { ms: 150, pose: {} },
    { ms: 160, pose: { lean: -3, stepF: [-3, 5], jar: [1, 0], tilt: 3 }, way: "out" },
    { ms: 170, pose: { lean: 6, sink: 3, stepF: [-4, 0], jar: [-1, 4], wand: [-1, 3], tilt: -3, slosh: 1 }, cue: "step", shake: [0, 1], specks: dust(2, 6) },
    { ms: 160, pose: { lean: 7, sink: 1, stepF: [-4, 0], stepN: [-2, 5], wand: [-1, 0], jar: [-1, 1] }, way: "out" },
    { ms: 170, pose: { lean: 5, sink: 3, stepF: [-2, 0], stepN: [-2, 0], jar: [-1, 4], wand: [-1, 3], tilt: -3, slosh: 1 }, cue: "step", shake: [0, 1], specks: dust(2) },
    { ms: 200, pose: { lean: 1, breath: 1 } },
    { ms: 90, pose: {} },
  ]),
);

/** He takes a piece: the wand back over his shoulder, then down hard on the board; honey flies; he licks his nose. */
const capture = lazyAnim(() =>
  act(false, [
    { ms: 170, pose: { ...HOLD } },
    { ms: 130, pose: { ...HOLD, lean: -8, wand: [6, -14], deg: -76, reach: 28, tilt: 9, eyes: "angry", earN: 2, earF: 2, breath: 2 }, cue: "swing", way: "out" },
    { ms: 90, pose: { ...HOLD, lean: 18, sink: 4, wand: [-8, 16], deg: -204, reach: 27, across: 6, tilt: -9, jar: [3, 3], eyes: "angry", jaw: 16, mouth: "teeth", film: false }, cue: "splat", shake: [-2, 1], specks: drops(-4, 66, -0.6, 8) },
    { ms: 230, pose: { ...HOLD, lean: 17, sink: 4, wand: [-7, 15], deg: -200, reach: 27, across: 6, tilt: -6, jar: [3, 3], eyes: "angry", jaw: 8, mouth: "teeth", film: false }, specks: (i) => drops(-4, 66, -0.6, 8)(i + 1) },
    { ms: 260, pose: { ...HOLD, lean: 4, wand: [-1, 2], deg: -140, film: false } },
    { ms: 330, pose: { ...HOLD, eyes: "joy", mouth: "lick", tilt: 6, breath: 1, film: false } },
    { ms: 150, pose: { ...HOLD } },
  ]),
);

/** Hurt: knocked back on his heels, his eyes shut, honey thrown from the jar; he shakes his head and glares. */
const hurt = lazyAnim(() =>
  act(false, [
    { ms: 80, pose: { ...HOLD, dx: 3, lean: -9, tilt: 15, eyes: "shut", earN: 3, earF: 3, jaw: 12, stepF: [0, 4], jar: [0, -3], wand: [3, -3], deg: -96, slosh: 2 }, cue: "hurt", pal: FLASH, shake: [2, 0], specks: drops(18, 46, -0.4, 6) },
    { ms: 210, pose: { ...HOLD, dx: 4, lean: -10, tilt: 12, eyes: "shut", earN: 3, earF: 3, stepF: [1, 2], jar: [0, -2], wand: [3, -2], deg: -96, slosh: 2 }, specks: (i) => drops(18, 46, -0.4, 6)(i + 1) },
    { ms: 160, pose: { ...HOLD, dx: 2, lean: 7, sink: 3, tilt: -9, eyes: "shut", earN: 2, earF: 2, jar: [0, 4], wand: [0, 3], slosh: 1 } },
    { ms: 80, pose: { ...HOLD, dx: 1, lean: 5, sink: 2, head: [-2, 0], tilt: -3, eyes: "shut", earN: 3, earF: 1, jar: [0, 2], wand: [0, 2] } },
    { ms: 80, pose: { ...HOLD, dx: 1, lean: 5, sink: 1, head: [1, 0], tilt: 3, eyes: "shut", earN: 1, earF: 3, jar: [0, 1], wand: [0, 1] } },
    { ms: 280, pose: { ...HOLD, lean: 4, tilt: -3, eyes: "angry", earN: 2, earF: 2, breath: 1 } },
    { ms: 120, pose: { ...HOLD } },
  ]),
);

/** Check: a real bear's roar: a breath in, then his neck out low, his jaw wide, his ears flat, his whole coat shaking. */
const check = lazyAnim(() =>
  act(false, [
    { ms: 260, pose: { ...HOLD } },
    { ms: 120, pose: { ...HOLD, breath: 4, lean: -7, tilt: 12, eyes: "shut", earN: 1, earF: 1, jar: [2, -1], wand: [3, -2] }, way: "out" },
    { ms: 90, pose: { ...HOLD, breath: 3, lean: 11, head: [-3, 2], tilt: 6, jaw: 32, mouth: "teeth", eyes: "angry", earN: 3, earF: 3, jar: [4, 3], wand: [2, 6], deg: -122 }, cue: "roar", shake: [-1, 0] },
    { ms: 80, pose: { ...HOLD, breath: 3, lean: 12, head: [-3, 2], tilt: 3, jaw: 36, mouth: "teeth", eyes: "angry", earN: 3, earF: 3, jar: [4, 3], wand: [2, 6], deg: -122 }, shake: [1, 0] },
    { ms: 80, pose: { ...HOLD, breath: 2.5, lean: 12, head: [-3, 2], tilt: 6, jaw: 36, mouth: "teeth", eyes: "angry", earN: 3, earF: 3, jar: [4, 4], wand: [2, 6], deg: -122 }, shake: [-1, 0] },
    { ms: 80, pose: { ...HOLD, breath: 2, lean: 12, head: [-3, 2], tilt: 3, jaw: 36, mouth: "teeth", eyes: "angry", earN: 3, earF: 3, jar: [4, 3], wand: [2, 6], deg: -122 }, shake: [1, 0] },
    { ms: 80, pose: { ...HOLD, breath: 1.5, lean: 11, head: [-3, 2], tilt: 6, jaw: 32, mouth: "teeth", eyes: "angry", earN: 3, earF: 3, jar: [4, 3], wand: [2, 6], deg: -122 }, shake: [-1, 0] },
    { ms: 300, pose: { ...HOLD, lean: 8, tilt: 0, jaw: 12, mouth: "teeth", eyes: "angry", earN: 2, earF: 2, jar: [2, 2], wand: [1, 3] } },
    { ms: 150, pose: { ...HOLD } },
  ]),
);

/** Smug: he sways from foot to foot with his eyes half shut, licking honey off his lips. */
const smug = lazyAnim(() =>
  act(true, [
    { ms: 450, pose: { lean: -3, tilt: 6, eyes: "half", breath: 1 }, way: "even" },
    { ms: 300, pose: { lean: -4, tilt: 9, eyes: "half", breath: 2, run: 6, mouth: "lick" }, way: "even" },
    { ms: 450, pose: { lean: -2, tilt: 6, eyes: "joy", breath: 1, run: 9 }, way: "even" },
    { ms: 450, pose: { lean: 0, tilt: 3, eyes: "half", run: 14, earN: -1 }, way: "even" },
  ]),
);

/** Rattled: he hugs the jar to him and shivers, his eyes wide and his ears flat; honey spills over its rim. */
const rattled = lazyAnim(() =>
  act(true, [0, 1, 2, 3].map((i): Key => ({ ms: 75, pose: { ...HOLD, dx: i % 2, sink: 3, lean: 4, head: [2, 2], tilt: i % 2 ? -3 : -6, eyes: "wide", earN: 3, earF: 3, jar: [6, i % 2], wand: [4, 2 + (i % 2)], deg: -108, slosh: i % 2 ? 1 : 2 } }))),
);

/** Beaten: he reels, sits down hard, the jar rolls from his paw and its honey runs out; his head sinks to his chest. */
const DOWN: BearPose = { ...HOLD, sat: true, dropped: true, sink: 12, lean: 10, jar: [14, 7], wand: [16, 25], spilt: 9, eyes: "shut", tilt: -18, head: [-1, 4], earN: 3, earF: 3 };
const defeat = lazyAnim(() =>
  act(false, [
    { ms: 90, pose: { ...HOLD, dx: 3, lean: -10, tilt: 15, eyes: "shut", earN: 3, earF: 3, jaw: 16, jar: [0, -3], wand: [3, -3], deg: -96, slosh: 2 }, cue: "hurt", pal: FLASH, shake: [2, 0], specks: drops(18, 46, -0.4, 6) },
    { ms: 260, pose: { ...HOLD, dx: 4, lean: -8, tilt: 9, eyes: "wide", earN: 2, earF: 2, stepF: [0, 3], jar: [0, 0], wand: [2, 0], deg: -100 } },
    { ms: 200, pose: { ...HOLD, dx: 2, lean: 4, sink: 3, tilt: -3, eyes: "half", earN: 2, earF: 2, jar: [0, 3], wand: [0, 4], deg: -122 }, to: { ...HOLD, dx: 1, lean: -2, sink: 9, eyes: "shut", earN: 3, earF: 3, jar: [-2, 8], wand: [2, 8], deg: -130, slosh: 2 }, way: "out" },
    { ms: 110, pose: { ...DOWN, lean: -4, tilt: 6, eyes: "shut", spilt: 1, head: [0, 2], sink: 13, jar: [8, 0], wand: [8, 8] }, cue: "sit", shake: [0, 2], specks: (i) => [...dust(4)(i), ...drops(14, 70, -0.8, 6)(i)] },
    { ms: 420, pose: { ...DOWN, lean: 0, tilt: 0, eyes: "half", spilt: 3, head: [0, 2], jar: [12, 5], wand: [14, 20] }, cue: "spill", specks: (i) => [...dust(4)(i + 1), ...drops(14, 70, -0.8, 6)(i + 1)] },
    { ms: 600, pose: { ...DOWN, lean: 5, tilt: -6, eyes: "half", spilt: 6 } },
    { ms: 1000, pose: DOWN },
  ]),
);

/** He wins: the wand held high, he dances from foot to foot as a big bear does, a heavy thump for each, his nose to the sky. */
const victory = lazyAnim(() =>
  act(true, [
    { ms: 260, pose: { ...HOLD, lean: -6, tilt: 12, eyes: "joy", wand: [2, -10], deg: -106, stepN: [-1, 5], jar: [1, -2], breath: 1 } },
    { ms: 190, pose: { ...HOLD, lean: 0, sink: 3, tilt: 3, eyes: "joy", wand: [1, -6], deg: -112, stepN: [-1, 0], jar: [0, 3], slosh: 1 }, cue: "step", shake: [0, 1], specks: dust(2) },
    { ms: 260, pose: { ...HOLD, lean: 5, tilt: 9, eyes: "joy", wand: [-2, -9], deg: -124, stepF: [-1, 5], jar: [-1, -2], breath: 1, jaw: 12 }, cue: "happy" },
    { ms: 190, pose: { ...HOLD, lean: 1, sink: 3, tilt: 3, eyes: "joy", wand: [0, -6], deg: -116, stepF: [-1, 0], jar: [0, 3], slosh: 1 }, cue: "step", shake: [0, 1], specks: dust(2, 6) },
  ]),
);

// ---- His own: the honey.

/** The wand down in the jar, the ring under the honey: he bends over it, the jar held lower. */
const IN: BearPose = { ...HOLD, lean: 12, sink: 2, tilt: -12, jar: [1, 9], wand: [3, 3], deg: -242, reach: 27, across: 8, film: false, drip: 0, slosh: 2 };
/** The wand up before his mouth, its ring turned to his breath; the jar at his hip. */
const AIM: BearPose = { ...HOLD, jar: [9, 7], wand: [-3, 13], deg: -99, reach: 25, across: 4 };

/** Dip: the wand swung over and pushed down into the jar, stirred round, then pulled up slowly, a thick rope of honey stretching after it. */
const dip = lazyAnim(() =>
  act(false, [
    { ms: 220, pose: {} },
    { ms: 330, pose: { ...HOLD, lean: 2, wand: [1, -4], deg: -122, tilt: 0, breath: 1 }, way: "even" },
    { ms: 120, pose: { ...HOLD, lean: 10, tilt: -9, wand: [2, -5], deg: -236, reach: 26, across: 8, film: false, jar: [1, 8] }, way: "out" },
    { ms: 200, pose: { ...IN, wand: [3, 5] }, cue: "dip", specks: drops(20, 60, 0, 6) },
    { ms: 200, pose: { ...IN, lean: 13, wand: [6, 6], deg: -238, slosh: 1 }, way: "even" },
    { ms: 200, pose: { ...IN, wand: [1, 6], deg: -246, mouth: "lick" }, way: "even" },
    { ms: 340, pose: { ...IN, wand: [3, 4], slosh: 3 }, cue: "stretch", way: "even" },
    // (It comes out the way it went in, then turns up: the rope of honey hangs from the ring to the jar.)
    { ms: 200, pose: { ...HOLD, lean: 8, tilt: -9, jar: [1, 8], wand: [3, -6], deg: -240, reach: 25, across: 8, string: 5, slosh: 3, drip: 0 }, way: "even" },
    { ms: 260, pose: { ...HOLD, lean: 4, tilt: -3, jar: [1, 6], wand: [1, -2], deg: -170, reach: 24, across: 8, string: 4, slosh: 1 }, way: "even" },
    { ms: 260, pose: { lean: 0, tilt: 3, wand: [0, -5], jar: [0, 2], string: 4, drip: 4, breath: 1 } },
    { ms: 200, pose: { string: 1 } },
  ]),
);

/** Blow: a deep breath in, his cheeks fill, then a long slow breath through the ring: its film bulges, swells and wobbles, and lets go. */
const blow = lazyAnim(() => {
  const puff = (r: number) => (i: number): Speck[] => [0, 1, 2].map((j) => sp(24 - ((i * 3 + j * 4) % 9), 27 + j * 2 + (i % 2) * (j - 1) - r, "x"));
  return act(false, [
    { ms: 260, pose: {} },
    { ms: 420, pose: { ...AIM, lean: -3, breath: 2, tilt: 3, drip: 3 }, cue: "breath", way: "even" },
    { ms: 160, pose: { ...AIM, lean: -8, breath: 4, tilt: 9, cheeks: 1.5, eyes: "shut", drip: 3 } },
    { ms: 220, pose: { ...AIM, lean: -5, breath: 4, tilt: 3, cheeks: 3, eyes: "half", mouth: "pucker", drip: 4 } },
    { ms: 300, pose: { ...AIM, lean: 1, breath: 3.5, tilt: 0, cheeks: 3, eyes: "half", mouth: "pucker", bubble: 0.35, wobble: -1, drip: 4 }, cue: "blow", way: "even", specks: puff(0) },
    { ms: 300, pose: { ...AIM, lean: 3, breath: 2.5, tilt: 0, cheeks: 2.5, eyes: "shut", mouth: "pucker", bubble: 0.6, wobble: 1, drip: 5 }, way: "even", specks: puff(0) },
    { ms: 300, pose: { ...AIM, lean: 5, breath: 1.5, tilt: 0, cheeks: 2, eyes: "shut", mouth: "pucker", bubble: 0.8, wobble: -1, drip: 5 }, way: "even", specks: puff(0) },
    { ms: 220, pose: { ...AIM, lean: 7, breath: 0.5, tilt: 0, cheeks: 1.5, eyes: "shut", mouth: "pucker", bubble: 1, wobble: 1, drip: 5 }, way: "even", specks: puff(0) },
    { ms: 130, pose: { ...AIM, lean: 8, tilt: 0, cheeks: 1, eyes: "half", mouth: "pucker", bubble: 1.05, wobble: -1, drip: 5 }, to: { ...AIM, lean: 9, cheeks: 0.5, eyes: "half", mouth: "pucker", bubble: 1.1, wobble: 1, drip: 5 }, way: "even", specks: puff(0) },
    // (It's off: the board's bubble from here, at BLOW_AT.)
    { ms: 200, pose: { ...AIM, lean: 7, tilt: 3, eyes: "wide", film: false, drip: 5 }, cue: "release" },
    { ms: 700, pose: { ...AIM, lean: 1, tilt: 12, eyes: "open", breath: 1, film: false, earN: -1, earF: -1 } },
    { ms: 330, pose: { ...HOLD, tilt: 12, eyes: "joy", breath: 1, film: false } },
    { ms: 100, pose: { ...HOLD } },
  ]);
});

/** A honey piece landed: he bounces on his feet, pleased, his ears up. */
const cheer = lazyAnim(() =>
  act(false, [
    { ms: 130, pose: { ...HOLD, sink: 3, lean: 3, eyes: "wide", earN: -2, earF: -2, jar: [0, 3], wand: [0, 3] }, cue: "happy" },
    { ms: 150, pose: { ...HOLD, sink: -1, air: 3, lean: -4, tilt: 12, eyes: "joy", jaw: 12, wand: [2, -8], deg: -108, jar: [0, -2] } },
    { ms: 130, pose: { ...HOLD, sink: 3, tilt: 3, eyes: "joy", wand: [1, 0], jar: [0, 4], slosh: 2 }, cue: "step", specks: dust(2) },
    { ms: 150, pose: { ...HOLD, sink: -1, air: 3, lean: -4, tilt: 12, eyes: "joy", jaw: 12, wand: [2, -8], deg: -108, jar: [0, -2] } },
    { ms: 160, pose: { ...HOLD, sink: 3, tilt: 3, eyes: "joy", wand: [1, 0], jar: [0, 4], slosh: 1 }, cue: "step", specks: dust(2) },
    { ms: 260, pose: { ...HOLD, tilt: 6, eyes: "joy", mouth: "lick", breath: 1 } },
    { ms: 100, pose: { ...HOLD } },
  ]),
);

/** A honey piece popped: he blinks, his ears drop, and he huffs it off. */
const wince = lazyAnim(() =>
  act(false, [
    { ms: 110, pose: { ...HOLD, lean: -4, tilt: 6, eyes: "shut", earN: 3, earF: 3 } },
    { ms: 260, pose: { ...HOLD, lean: -3, tilt: 3, eyes: "wide", earN: 2, earF: 2 } },
    { ms: 330, pose: { ...HOLD, lean: 4, sink: 1, tilt: -12, eyes: "half", earN: 2, earF: 2 } , cue: "huff" },
    { ms: 150, pose: { ...HOLD } },
  ]),
);

// ---- His ultimate, as himself: he paints the trap, and he notices what's in it. What comes between is bramble-wild.ts.

/** The honey his wand throws as it sweeps, thinning behind it (`i` 0 to 3). */
function swoosh(i: number): Layer {
  const line: Pt[] = [];
  const back: Pt[] = [];
  // (Thin at both ends, its front end the thicker one, its edge uneven: a splash of honey.)
  const [from, to] = ([[0, 0.55], [0.1, 1], [0.35, 1], [0.6, 1]] as const)[i]!;
  for (let k = 0; k <= 14; k++) {
    const t = k / 14;
    const a = rad(-96 - 112 * (from + (to - from) * t));
    const w = [2.6, 3.4, 2.6, 1.5][i]! * Math.sin(Math.PI * t ** 1.5) + 0.7;
    // (Steep: it comes down close by him, and only spreads out once it's under his name.)
    const [r, y] = [25 + 19 * unit((-rad(176) - a) / 0.5), 46 + i * 2];
    const out = w + (k % 3 === 1 ? 1.6 : 0);
    line.push([33 + (r + out) * Math.cos(a), y + (42 + out) * Math.sin(a)]);
    back.unshift([33 + (r - w) * Math.cos(a), y + (42 - w) * Math.sin(a)]);
  }
  const whole = [...line, ...back];
  return part(`swoosh:${i}`, boxOf([whole], GROUND), (p) => p.fill(whole, { ramp: "12345", round: 5, bias: 0.15 }));
}

/** The trap: a big dip, the wand up and back, then one long painter's sweep toward the board (`sweep`: the comb starts to spread). */
const sweep = lazyAnim((): Anim => {
  const a = act(false, [
    { ms: 150, pose: { ...HOLD, lean: 4, tilt: -3, wand: [2, -6], deg: -128 } },
    { ms: 110, pose: { ...HOLD, lean: 10, tilt: -9, wand: [2, -5], deg: -236, reach: 26, across: 8, film: false, jar: [1, 8] }, way: "out" },
    { ms: 330, pose: { ...IN, wand: [4, 6], slosh: 3 }, cue: "dip", way: "even", specks: drops(20, 58, 0, 9) },
    { ms: 160, pose: { ...HOLD, lean: 6, tilt: -6, jar: [1, 8], wand: [3, -7], deg: -236, reach: 25, across: 8, string: 5, slosh: 3, drip: 0 }, way: "even" },
    { ms: 230, pose: { ...HOLD, lean: -4, tilt: 6, jar: [3, 4], wand: [5, -12], deg: -100, reach: 28, drip: 5, eyes: "wide", breath: 2 } },
    { ms: 130, pose: { ...HOLD, lean: -11, tilt: 12, jar: [4, 3], wand: [10, -16], deg: -74, reach: 28, drip: 5, eyes: "angry", breath: 3 } },
    { ms: 150, pose: { ...HOLD, lean: 6, tilt: 3, jar: [4, 4], wand: [-4, -8], deg: -130, reach: 30, eyes: "angry", drip: 0, jaw: 8, mouth: "teeth" }, cue: "sweep", way: "even" },
    { ms: 150, pose: { ...HOLD, lean: 17, sink: 3, tilt: -3, jar: [5, 5], wand: [-9, 6], deg: -186, reach: 28, across: 7, film: false, eyes: "angry", drip: 0 }, shake: [-1, 0], specks: drops(-6, 54, -4, 14) },
    { ms: 170, pose: { ...HOLD, lean: 20, sink: 4, tilt: -6, jar: [5, 5], wand: [-6, 16], deg: -214, reach: 27, across: 7, film: false, eyes: "half" }, specks: drops(-2, 60, -3, 7) },
    { ms: 340, pose: { ...HOLD, lean: 17, sink: 3, tilt: 0, jar: [5, 5], wand: [-6, 15], deg: -210, reach: 27, across: 7, film: false, eyes: "joy" } },
    { ms: 120, pose: { ...HOLD } },
  ]);
  const at0 = a.frames.findIndex((f) => f.cue === "sweep");
  return { ...a, frames: a.frames.map((f, i) => (i > at0 && i <= at0 + 4 ? { ...f, layers: withPose(f.layers, [...f.layers, swoosh(i - at0 - 1)]) } : f)) };
});

/** Something's in the honey: he stops dead, then his nose goes up and he smells it (`sniff`, twice). */
const notice = lazyAnim(() =>
  act(false, [
    { ms: 260, pose: { ...HOLD, eyes: "wide", earN: -2, earF: -2 }, to: { ...HOLD, eyes: "wide", earN: -2, earF: -2 } },
    { ms: 130, pose: { ...HOLD, lean: -2, tilt: 12, eyes: "half", earN: -2, earF: -2, breath: 1 }, cue: "sniff" },
    { ms: 100, pose: { ...HOLD, lean: 1, tilt: 21, head: [-2, -1], eyes: "shut", earN: -1, earF: -1, breath: 3 } },
    { ms: 100, pose: { ...HOLD, lean: 0, tilt: 15, head: [-1, 0], eyes: "shut", earN: -1, earF: -1, breath: 2 } },
    { ms: 140, pose: { ...HOLD, lean: 2, tilt: 21, head: [-3, -1], eyes: "shut", earN: -1, earF: -1, breath: 4 } },
  ]),
);

function shadow(r: number): Speck[] {
  return groundShadow(OX + 54, OY + GROUND - 1, r);
}

/** Where his bubble's middle is as it leaves the ring (`blow`'s `release`), frame pixels, and its size against the board's own bubble. */
export const BLOW_AT = lazyTable(() => {
  const [x, y] = ringAt(AIM.deg!, AIM.reach!);
  return { x: OX + Math.round(x + AIM.wand![0]) - BULGE * 1.1 + 1, y: OY + Math.round(y + AIM.wand![1]), scale: 1.1 };
});

export const BRAMBLE_ANIMS = ["idle", "entrance", "thinking", "move", "capture", "hurt", "check", "smug", "rattled", "defeat", "victory", "victoryLoop", "dip", "blow", "cheer", "wince", "sweep", "notice"] as const;

/** The bear without his circus things: what the game draws is him dressed (bramble-circus.ts `BRAMBLE`). */
export const BEAR: Character = {
  id: "bramble",
  boss: true,
  name: "Bramble",
  w: W,
  h: H,
  foot: [OX + 52, OY + GROUND],
  palette: BRAMBLE_PALETTE,
  halo: "#6b563f66",
  parts,
  anims: { idle, entrance, thinking, move, capture, hurt, check, smug, rattled, defeat, victory: cuedOnce(victory), victoryLoop: silentLoop(victory), dip, blow, cheer, wince, sweep, notice },
};

// ---- His attack on a king (the ten shared beats, KING_ATTACK): he drops in beside the king and beats him with the sticky wand.

/** The king is 1.8 squares of 36 px to our left: the frame is this much wider on that side. */
export const ATTACK_REACH = 18;
const AW = W + ATTACK_REACH;
const fa = (f: Frame): Frame => moved(f, ATTACK_REACH, 0, AW, H);
const landing = (r: number): Speck[] => shadow(r).map(([x, y, k]): Speck => [x + ATTACK_REACH, y, k]);
const one = (ms: number, pose: BearPose, more: Partial<Frame> = {}): Frame => { const from = bearLayers(pose); const f = fa({ ms, layers: from, ...more }); return { ...f, layers: withPose(from, [...f.layers]) }; };
const UP: BearPose = { ...HOLD, lean: 11, sink: 10, wand: [0, -9], deg: -122, reach: 27, eyes: "angry", jaw: 8, mouth: "teeth", earN: 2, earF: 2, jar: [3, 2] };
/** The ring on the king: at his head, or a little lower, in turn. */
const HIT = (i: number): BearPose => ({ ...HOLD, lean: 17, sink: 7, wand: [-8, i % 2 ? 15 : 10], deg: -189, reach: 27, across: 6, eyes: "angry", jaw: 16, mouth: "teeth", earN: 3, earF: 3, jar: [4, 4], drip: 3, slosh: i % 2 });
/** Coming and going he's low, in a small hop, so his whole hat fits over the board's top row (Eric, Dec 28: never cut off anywhere). */
const LOW: BearPose = { ...HOLD, sink: 10, lean: 14, jar: [0, 7], wand: [0, 7] };
const splash = (i: number, late: number): Speck[] => drops(-13, i % 2 ? 64 : 59, 0.2, 7)(late).map(([x, y, k]): Speck => [x + ATTACK_REACH, y, k]);
const kingAttack = lazyAnim((): Anim => {
  const A = KING_ATTACK;
  const frames: Frame[] = [
    { ms: 100, layers: [], specks: landing(8) },
    { ms: 100, layers: [], specks: landing(16) },
    one(80, { ...LOW, air: 2, eyes: "angry", stepN: [2, 4], stepF: [-2, 5] }, { cue: "drop" }),
    one(80, { ...LOW, air: 1, eyes: "angry", stepN: [1, 2], stepF: [-1, 3] }),
    one(A.landAt - 360, { ...HOLD, sink: 8, lean: 12, jar: [0, 6], wand: [0, 6], eyes: "shut", slosh: 2 }, { cue: "land", shake: [0, 2], specks: dust(4)(0) }),
    one(A.lashAt - A.landAt, UP, { cue: "swing" }),
  ];
  for (let i = 0; i < A.lashes; i++) {
    const hit = one(90, HIT(i), { cue: "splat", shake: [i % 2 ? -1 : 1, 0] });
    const back = one(80, UP);
    frames.push({ ...hit, specks: splash(i, 0) }, { ...back, specks: splash(i, 1) });
  }
  const done = A.leaveAt - (A.lashAt + A.lashes * A.lashEveryMs);
  frames.push(one(done, { ...HOLD, sink: 10, lean: 9, jar: [0, 5], wand: [0, 5], eyes: "joy", mouth: "lick", tilt: 9, breath: 2 }, { cue: "huff" }));
  frames.push(
    one(A.ms - A.leaveAt - 300, { ...HOLD, sink: 9, lean: 9, jar: [0, 5], wand: [0, 5], eyes: "half" }),
    one(80, { ...LOW, air: 1, stepN: [1, 3], stepF: [-1, 3] }, { cue: "drop" }),
    one(80, { ...LOW, air: 2, stepN: [2, 5], stepF: [-2, 5] }),
    { ms: 80, layers: [], specks: landing(10) },
    { ms: 60, layers: [] },
  );
  return { loop: false, frames };
});
/** The bear for his attack on a king: the same drawing in a wider frame. Its `idle`, one still, is for the preview. */
export const BEAR_ATTACK: Character = {
  ...BEAR,
  id: "bramble-attack",
  name: "Bramble (his attack)",
  w: AW,
  foot: [BEAR.foot[0] + ATTACK_REACH, BEAR.foot[1]],
  anims: { idle: lazyAnim(() => ({ loop: true, frames: [one(1000, {})] })), kingAttack },
};
