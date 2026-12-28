/**
 * Bramble's clerk (id "sidekick-bramble-bee", Dec 28; Eric picked it of two): a stout bumblebee in a blue bow tie and a counter apron with a
 * cell of comb on it, a honey dipper in its hand. Not a town bot. Facing our right, as every shopkeeper's drawn. Its colors: town/houses/honey-kit.ts.
 */
import { lazyAnim, type Character, type Frame, type Layer, type Part } from "../sprite.ts";
import { groundShadow, paint, type Pt } from "../../town/houses/kit.ts";
import { hexIn, HONEY_PAL, type Placed } from "../../town/houses/honey-kit.ts";

const oval = (cx: number, cy: number, rx: number, ry: number, fn: (nx: number, ny: number, x: number, y: number) => string | null, outline = true): Placed =>
  paint(Math.floor(cx - rx - 1), Math.floor(cy - ry - 1), Math.ceil(2 * rx) + 3, Math.ceil(2 * ry) + 3, (x, y) => {
    const nx = (x + 0.5 - cx) / rx;
    const ny = (y + 0.5 - cy) / ry;
    return Math.hypot(nx, ny) > 1 + 0.035 * Math.sin(Math.atan2(ny, nx) * 15) ? null : fn(nx, ny, x, y);
  }, outline);
const limb = (x0: number, y0: number, x1: number, y1: number, r: number, k: string, lit: string): Placed =>
  paint(Math.floor(Math.min(x0, x1) - r - 1), Math.floor(Math.min(y0, y1) - r - 1), Math.ceil(Math.abs(x1 - x0) + 2 * r) + 3, Math.ceil(Math.abs(y1 - y0) + 2 * r) + 3, (x, y) => {
    const L = (x1 - x0) ** 2 + (y1 - y0) ** 2 || 1;
    const t = Math.max(0, Math.min(1, ((x + 0.5 - x0) * (x1 - x0) + (y + 0.5 - y0) * (y1 - y0)) / L));
    const dx = x + 0.5 - x0 - t * (x1 - x0);
    const dy = y + 0.5 - y0 - t * (y1 - y0);
    return Math.hypot(dx, dy) > r ? null : dx + dy < -r * 0.5 ? lit : k;
  });
const bow = (cx: number, cy: number): Placed =>
  paint(cx - 7, cy - 4, 14, 8, (x, y) => {
    const dx = x + 0.5 - cx;
    const dy = y + 0.5 - cy;
    if (Math.abs(dx) < 1.6) return Math.abs(dy) < 2 ? "F" : null;
    if (Math.abs(dx) > 6.2 || Math.abs(dy) > Math.abs(dx) * 0.55 + 0.6) return null;
    return dy < -1 ? "I" : dy > 1.6 ? "F" : "G";
  });
const BEE_PAL: Record<string, string> = { ...HONEY_PAL, k: "#1a0f08", N: "#2a1d18", M: "#49342a", H: "#e9a21a", z: "#ff9f86", v: "#e4f5fbd8", V: "#b8dfeed0" };
/** A pose: how far it's lifted (px), its eyes shut, its wings in (a beat of them), its feet, its near arm, its dipper's lift. */
interface Pose {
  up?: number;
  shut?: boolean;
  beat?: boolean;
  /** Each foot's step: across and off the ground. */
  feet?: readonly [Pt, Pt];
  /** Its near hand's place (hanging at its side when left out). */
  hand?: Pt;
  dip?: number;
  sit?: boolean;
}
const beeBits = ({ up = 0, shut = false, beat = false, feet = [[0, 0], [0, 0]], hand, dip = 0, sit = false }: Pose): Placed[] => {
  const wing = (cx: number, cy: number, rx: number, ry: number) => oval(cx + (beat ? 1.5 : 0), cy, rx - (beat ? 1.5 : 0), ry, (nx, ny) => (nx + ny < -0.4 ? "v" : "V"));
  const y = up;
  return [
    groundShadow(28, 62, 14, 2.5),
    wing(12, 30 - y, 9, 12), wing(9, 43 - y, 7, 8),
    ...([24, 33] as const).flatMap((hip, i): Placed[] => {
      const [dx, dy] = feet[i]!;
      if (sit) return [limb(hip + 2, 58, hip + 10, 60, 1.8, "N", "M"), limb(hip + 10, 60, hip + 11, 57, 1.5, "N", "M")];
      const x = (i ? 34 : 23) + dx;
      return [limb(hip, 56 - y, x, 61 - dy, 1.8, "N", "M"), limb(x, 61 - dy, x + 3, 61 - dy, 1.5, "N", "M")];
    }),
    oval(27, 46 - y, 14, 13.5, (nx, ny) => {
      const s = Math.floor((ny + nx * 0.12 + 1.02) * 3.1);
      return s % 2 ? (nx < -0.5 ? "M" : "N") : nx + ny < -0.5 ? "5" : nx > 0.5 ? "H" : "4";
    }),
    paint(24, 41 - y, 17, 18, (x, yy) => {
      const j = yy - (41 - y);
      const dx = x + 0.5 - 33;
      if (Math.hypot((x + 0.5 - 27) / 14, (yy + 0.5 - 46 + y) / 13.5) > 1) return null;
      if (j > 4 && Math.abs(dx) > 7.5) return null;
      if (j <= 4 && Math.abs(dx) > 4.5) return null;
      if (hexIn(x, yy, 33, 49.5 - y, 3) > 0) return "3";
      return j === 5 && Math.abs(dx) > 4.5 ? "W" : dx > 4 ? "W" : "w";
    }),
    oval(28, 33 - y, 11, 5.4, (nx, ny, x, yy) => ((x + yy) % 3 === 0 ? "T" : nx + ny < 0 ? "U" : "S")),
    limb(24, 13 - y, 20, 6 - y, 0.9, "N", "N"), limb(33, 12 - y, 36, 5 - y, 0.9, "N", "N"),
    oval(19.5, 5 - y, 2.2, 2.2, () => "N"), oval(36.5, 4 - y, 2.2, 2.2, () => "N"),
    oval(28, 22 - y, 12, 11, (nx, ny) => (ny < -0.62 ? "N" : nx + ny < -0.55 ? "5" : nx * 0.5 + ny > 0.78 ? "H" : "4")),
    paint(24, 17 - y, 17, 13, (x, yy) => {
      const j = yy - (17 - y);
      if (shut) {
        if (j === 5 && ((x >= 26 && x <= 29) || (x >= 34 && x <= 37))) return "N";
      } else {
        for (const [ex, r] of [[27.6, 2.7], [35.8, 2.2]] as const) if (Math.hypot((x + 0.5 - ex) / r, (j + 0.5 - 4) / 3.6) <= 1) return x + 0.5 < ex && j < 4 ? "w" : "N";
      }
      if (j === 9 && (x === 31 || x === 34)) return "N";
      if (j === 10 && x > 31 && x < 34) return "N";
      if ((j === 8 || j === 9) && (x === 25 || x === 26 || x === 37 || x === 38)) return "z";
      return null;
    }, false),
    bow(31, 34 - y),
    limb(20, 40 - y, hand ? hand[0] : 17, (hand ? hand[1] : 47) - y, 1.7, "N", "M"), limb(38, 40 - y, 45, 39 - y - dip, 1.7, "N", "M"),
    paint(41, 22 - y - dip, 9, 21, (x, yy) => {
      const j = yy - (22 - y - dip);
      const dx = x + 0.5 - 45.5;
      if (j < 11) {
        const hw = 3.8 * Math.sqrt(Math.max(0, 1 - ((j - 5) / 6.4) ** 2));
        return Math.abs(dx) > hw ? null : j < 4 ? (dx < 0 ? "5" : "3") : j % 2 ? "c" : dx < 0 ? "f" : "e";
      }
      return Math.abs(dx) < 1.1 ? (dx < 0 ? "f" : "d") : null;
    }),
  ];
};

const parts: Record<string, Part> = {};
/** (Painted the first time it's drawn, its parts with it.) */
const anim = (name: string, poses: readonly (readonly [ms: number, pose: Pose])[]) => lazyAnim(() => ({
  loop: true,
  frames: poses.map(([ms, pose], f): Frame => ({
    ms,
    layers: beeBits(pose).map((b, i): Layer => {
      parts[`${name}${f}p${i}`] = b.part;
      return { part: `${name}${f}p${i}`, x: b.at[0], y: b.at[1] + 2 };
    }),
  })),
}));
const WAVE: readonly Pt[] = [[12, 31], [9, 29], [12, 27], [9, 29], [12, 27], [9, 29]];

export const sidekickBrambleBee: Character = {
  id: "sidekick-bramble-bee",
  name: "Bramble's clerk",
  w: 56,
  h: 68,
  foot: [28, 64],
  palette: BEE_PAL,
  parts,
  anims: {
    // (A slow breath, a flick of its wings, a blink, and now and then its dipper lifted for a look.)
    idle: anim("idle", [[420, {}], [420, { up: 1 }], [90, { up: 1, beat: true }], [90, { up: 1 }], [420, {}], [160, { shut: true }], [420, { up: 1 }], [420, {}], [260, { dip: 2 }], [520, { up: 1, dip: 3 }], [260, { dip: 1 }]]),
    walk: anim("walk", [[130, { feet: [[3, 0], [-3, 0]], beat: true }], [130, { up: 1, feet: [[0, 0], [0, 2]] }], [130, { feet: [[-3, 0], [3, 0]], beat: true }], [130, { up: 1, feet: [[0, 2], [0, 0]] }]]),
    sit: anim("sit", [[500, { up: -2, sit: true }], [500, { up: -1, sit: true }], [160, { up: -1, sit: true, shut: true }], [500, { up: -2, sit: true }]]),
    wave: anim("wave", WAVE.map((hand, i): [number, Pose] => [130, { up: i % 2, hand, beat: i % 2 === 1 }])),
  },
};
