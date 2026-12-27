/**
 * The honey bear: three looks, still, for Eric to pick from (Dec 27; "kind of like a cute bear, but like a real looking bear at the same
 * time"). Drafts: nothing in the game draws them. Each faces our left as drawn, light from the top left, no shadow under him.
 *
 *   1  the big old grizzly: heavy, a shoulder hump, grizzled fur, in profile; a clay pot against his belly, a brass wand at his mouth.
 *   2  the young one: small and round, dark cocoa with a cream collar; a glass jar hugged to him, a blue wand held high.
 *   3  the shaggy one: tall, long sandy coat and dark limbs; a wooden tub held out, a willow wand just lifted from it, honey running down.
 *
 * What moves later is a part of its own (wand, honey, pot, each limb, head, ears).
 */
import { furry, limb, paintPart, round, smooth, type Painter, type Pt } from "./bear-paint.ts";
import { inPoly } from "./paint.ts";
import type { Character, Layer, Part } from "./sprite.ts";

const W = 96;
const H = 92;
const GROUND = 86;
const FOOT: readonly [number, number] = [52, GROUND];

/** Honey, the same in every look: dark amber to a white shine; `u`, `v` the see-through film in the wand's ring. */
const HONEY = {
  "1": "#8a4306",
  "2": "#c96f0a",
  "3": "#f0a011",
  "4": "#ffc832",
  "5": "#ffe98f",
  "6": "#fffbe6",
  u: "#ffbe3aa8",
  v: "#ffcf4ae0",
} as const;

type Draw = readonly [name: string, draw: (p: Painter) => void, outline?: boolean];

function bear(id: string, name: string, palette: Record<string, string>, draws: readonly Draw[]): Character {
  const parts: Record<string, Part> = {};
  const layers: Layer[] = draws.map(([part, draw, outline]) => {
    const p = paintPart(W, GROUND, draw, outline ?? true);
    parts[part] = p.part;
    return { part, x: p.x, y: p.y };
  });
  return { id, name, w: W, h: H, foot: FOOT, palette: { ...HONEY, ...palette }, halo: "#6b563f66", parts, anims: { idle: { loop: true, frames: [{ ms: 1000, layers }] } }, boss: true };
}

/** A foot on the ground, its toes to our left: a flat sole, claws. */
const foot = (heel: number, len: number, high: number): Pt[] => smooth([[heel, GROUND - high], [heel + 1.5, GROUND - high * 0.4], [heel, GROUND], [heel - len * 0.5, GROUND], [heel - len, GROUND], [heel - len - 1, GROUND - high * 0.45], [heel - len + 3, GROUND - high * 0.85], [heel - len * 0.45, GROUND - high * 1.05]]);

/** The honey film in the wand's ring: see-through, thin in its middle, a white sweep at its top left and a gold one across from it. */
function film(p: Painter, cx: number, cy: number, rx: number, ry: number): void {
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const [dx, dy] = [(x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry];
      const d = dx * dx + dy * dy;
      if (d > 1) continue;
      const turn = Math.atan2(dy, dx);
      p.dot(x, y, d > 0.3 && d < 0.72 && turn < -1.9 && turn > -2.9 ? "6" : d > 0.4 && d < 0.8 && turn > 0.2 && turn < 1.3 ? "4" : d > 0.5 ? "v" : "u");
    }
}

/** The wand's ring (middle, radii), open in its middle; `metal` its three keys dark to light. */
function ring(p: Painter, cx: number, cy: number, rx: number, ry: number, metal: string, thick = 2): void {
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const [dx, dy] = [x + 0.5 - cx, y + 0.5 - cy];
      if ((dx / rx) ** 2 + (dy / ry) ** 2 > 1 || (dx / (rx - thick)) ** 2 + (dy / (ry - thick)) ** 2 <= 1) continue;
      const l = -(dx / rx) * 0.6 - (dy / ry) * 0.7;
      p.dot(x, y, metal[l > 0.35 ? 2 : l > -0.35 ? 1 : 0]!);
    }
}

/** A run of honey: down from (x, y), `len` long, a fat drop at its end. */
function drip(p: Painter, x: number, y: number, len: number, fat = 1): void {
  for (let i = 0; i < len; i++) p.stamp([fat > 1 ? "432" : i < 2 ? "43" : "3"], x, y + i);
  if (fat > 1) p.stamp([".432.", "44332", "46332", "43322", ".322."], x - 1, y + len);
  else p.stamp(["43.", "633", "432", ".2."], x - 1, y + len);
}

// ---------------------------------------------------------------- 1: the big old grizzly

const GRIZZLY = bear(
  "bear-1",
  "1",
  {
    k: "#170d08",
    a: "#3a2012", b: "#55311b", c: "#744627", d: "#956038", e: "#b98150", f: "#dcae7b",
    g: "#8a6844", h: "#b08e63", i: "#d4b78c", j: "#efdcb8",
    n: "#1d1412", N: "#4a3a37", w: "#fff8ea", o: "#4a2410", O: "#8a4a1c",
    s: "#c9b89c", S: "#efe4cd",
    A: "#5e2f1c", B: "#8f4a2a", C: "#bd6b3e", D: "#de9763", E: "#f5c598",
    F: "#7a4c10", G: "#c98f24", I: "#ffdf7c",
  },
  [
    ["tail", (p) => p.fill(furry([[78, 66], [83, 65], [85, 69], [82, 73], [77, 72]], 3, 0.8), { ramp: "abcd", round: 4 })],
    ["earFar", (p) => { p.fill(smooth(round(38, 12.5, 4, 4.2)), { ramp: "abc", round: 4 }); p.stamp(["aa", "aa"], 37, 12); }],
    ["armFar", (p) => p.fill(furry(limb([[42, 40], [31, 45], [24, 43]], [6, 5, 4]), 3.4, 0.6), { ramp: "abcd", round: 5, bias: -0.12, fur: 0.4 })],
    ["legFar", (p) => { p.fill(furry([[36, 62], [50, 62], [52, 74], [48, 84], [35, 84], [33, 74]], 3.6, 0.7), { ramp: "abcd", round: 7, bias: -0.14, fur: 0.4 }); p.fill(foot(49, 18, 7), { ramp: "abcd", round: 5, bias: -0.05 }); for (const x of [30, 33, 36]) p.stamp(["S", "s"], x, GROUND - 2); }],
    ["body", (p) =>
      p.fill(furry([[49, 24], [58, 20], [67, 23], [75, 32], [80, 45], [82, 58], [79, 70], [70, 78], [54, 79], [40, 75], [32, 65], [30, 54], [34, 43], [40, 34]], 4, 0.9), {
        ramp: "abcde", round: 17, fur: 0.62,
        // The hump over his shoulders is grizzled: pale tips.
        patch: (x, y) => (y < 38 - (x - 58) * 0.1 + 3 * Math.sin(x * 1.1) && x > 50 ? "bcdef" : null),
      })],
    ["legNear", (p) => { p.fill(furry([[54, 60], [66, 56], [76, 61], [77, 72], [71, 84], [56, 84], [53, 73]], 3.8, 0.8), { ramp: "abcde", round: 9, fur: 0.5 }); p.fill(foot(73, 21, 8), { ramp: "abcd", round: 5, bias: 0.05 }); for (const x of [51, 54, 57, 60]) p.stamp(["S", "s"], x, GROUND - 2); }],
    ["pot", (p) => {
      p.fill(smooth([[27, 52], [44, 52], [48, 58], [47, 65], [42, 70], [29, 70], [24, 65], [23, 58]]), { ramp: "ABCDE", round: 9 });
      p.stamp(["CDEEDDDCCCCCBBBBBBAA", "BCCCCCBBBBBBBAAAAAAA"], 26, 52);
      // Honey over the lip, running down the clay.
      p.stamp(["..44444444333333....", ".4466544444433333322", "44444444333333333222", ".443..443...332..22.", "..43..43....33......", ".......3.....2......"], 26, 49);
      p.stamp(["E", "E", "D"], 27, 58);
    }],
    ["wandStick", (p) => { for (let i = 0; i < 24; i++) p.stamp(["IGF"], 18 + Math.round(i * 0.16), 28 + i); }],
    ["wand", (p) => { ring(p, 16.5, 20.5, 9.5, 9.5, "FGI", 1.9); }],
    ["film", (p) => film(p, 16.5, 20.5, 7.6, 7.6), false],
    ["honey", (p) => { drip(p, 9, 27, 7, 2); drip(p, 14, 29, 1); }],
    ["pawFar", (p) => { p.fill(smooth(round(22, 43, 5, 4.6)), { ramp: "abcd", round: 5, bias: 0.02 }); for (const y of [40, 43, 46]) p.stamp(["Ss"], 16, y); }],
    ["head", (p) => {
      p.fill(furry([[29, 26], [33, 23.5], [37, 20], [41, 14], [48, 10.5], [56, 12], [62, 19], [63, 29], [58, 37], [48, 39], [38, 38], [31, 36], [27.5, 31]], 4, 0.6), {
        ramp: "abcde", round: 11, fur: 0.4, bias: 0.03,
        patch: (x, y) => (((x - 31) / 10.5) ** 2 + ((y - 31.5) / 8.6) ** 2 < 1 ? "ghij" : null),
      });
      // Nose, mouth line, the eye under its brow.
      p.stamp([".nnnn", "nNwnnn", "nnnnnn", ".nnnn."], 26, 24);
      p.stamp(["n....", ".n...", "..nnn"], 29, 31);
      p.stamp(["nnn"], 34, 33);
      p.stamp(["n", "."], 37, 32);
      p.stamp(["feed.", ".nnn.", "nwOnn", "nnonn", ".nnn.", "..d.."], 41, 19);
    }],
    ["earNear", (p) => { p.fill(furry(round(55, 12, 5, 5.2), 3.5, 0.5), { ramp: "abcde", round: 4 }); p.stamp([".bb.", "bggb", "ghhg", ".hh."], 52, 11); }],
    ["armNear", (p) => p.fill(furry([[58, 38], [66, 40], [70, 49], [67, 59], [58, 65], [47, 65], [44, 60], [49, 56], [55, 53], [54, 45]], 3.8, 0.8), { ramp: "abcde", round: 8, fur: 0.55, bias: 0.04 })],
    ["pawNear", (p) => { p.fill(smooth(round(45, 61.5, 5.4, 5)), { ramp: "abcde", round: 5, bias: 0.05 }); for (const y of [58, 61, 64]) p.stamp(["Ss"], 38, y); }],
  ],
);

// ---------------------------------------------------------------- 2: the young one

const CUB = bear(
  "bear-2",
  "2",
  {
    k: "#140b09",
    a: "#2c1813", b: "#43261c", c: "#5e3727", d: "#7d4c35", e: "#a06a4b", f: "#c08a66",
    g: "#a3825f", h: "#cbab83", i: "#e8d0a8", j: "#fbeed2",
    n: "#160e0e", N: "#5a4844", w: "#fffaf0", O: "#7c4320",
    s: "#a8967c", S: "#dccfb4",
    p: "#b05c5c", P: "#e58f86",
    A: "#5f7f8e", B: "#9cc3cf", C: "#dff3f6",
    F: "#17508f", G: "#2f86d8", I: "#9ad3ff",
    X: "#7e5a34", Y: "#b98a55", Z: "#e3bd86",
  },
  [
    ["earFar", (p) => { p.fill(furry(round(40.5, 21, 4.4, 5), 3.2, 0.6), { ramp: "abcd", round: 4, bias: 0.05 }); p.fill(smooth(round(40, 22, 2.2, 2.8)), { ramp: "gh", round: 3 }); }],
    ["legFar", (p) => { p.fill(furry([[37, 72], [48, 72], [49, 84], [36, 84]], 3.4, 0.5), { ramp: "abcd", round: 6, bias: -0.08 }); p.fill(foot(49, 15, 7), { ramp: "abcd", round: 5 }); for (const x of [34, 37, 40]) p.stamp(["S", "s"], x, GROUND - 2); }],
    ["body", (p) =>
      p.fill(furry([[40, 50], [51, 47], [62, 50], [68, 60], [70, 71], [65, 80], [52, 82], [40, 79], [35, 70], [36, 59]], 3.8, 0.8), {
        ramp: "abcde", round: 13, fur: 0.5,
        // The cream collar a young brown bear has, dipping in the middle of his chest.
        patch: (x, y) => (y < 58.5 - Math.abs(x - 46) * 0.42 + Math.sin(x * 1.7) && y > 46 ? "ghij" : null),
      })],
    ["legNear", (p) => { p.fill(furry([[52, 73], [62, 70], [70, 74], [69, 84], [53, 84]], 3.4, 0.6), { ramp: "abcde", round: 7, fur: 0.4 }); p.fill(foot(69, 17, 7.6), { ramp: "abcd", round: 5, bias: 0.05 }); for (const x of [52, 55, 58]) p.stamp(["S", "s"], x, GROUND - 2); }],
    ["wandStick", (p) => { for (let i = 0; i < 22; i++) p.stamp(["IGF"], 17 + Math.round(i * 0.24), 27 + i); }],
    ["wand", (p) => { ring(p, 15, 18, 9.5, 9.5, "FGI", 2); }],
    ["film", (p) => film(p, 15, 18, 7.5, 7.5), false],
    ["honey", (p) => { drip(p, 8, 26, 6, 2); drip(p, 13, 28, 1); }],
    ["armFar", (p) => p.fill(furry([[44, 54], [38, 60], [29, 57], [21, 50], [19, 45], [22, 42], [27, 45], [33, 50], [41, 51]], 3.4, 0.6), { ramp: "abcd", round: 5, fur: 0.4, bias: 0.05 })],
    ["pawFar", (p) => { p.fill(smooth(round(22, 45, 4.6, 4.4)), { ramp: "abcde", round: 4.4, bias: 0.08 }); for (const y of [39, 42, 45]) p.stamp(["Ss"], 15, y + 2); }],
    ["jar", (p) => {
      // A glass jar, full of honey: its wall, the honey in it, a wooden stopper tied on, a shine down its side.
      p.fill(smooth([[31, 62], [46, 62], [49, 66], [49, 77], [45, 80], [32, 80], [28, 77], [28, 66]]), { ramp: "2333444", round: 8 });
      p.stamp(["AABBBBBBBBBBAAAA", "ABCCBBBBBBBBBAAA"], 31, 60);
      p.stamp(["..66..", ".65...", ".65...", ".65...", ".65...", ".65...", "..5..."], 29, 65);
      p.stamp(["5", "5", "4"], 46, 72);
      p.stamp(["4"], 41, 75);
      p.stamp(["55", "54"], 37, 70);
    }],
    ["lid", (p) => { p.stamp([".ZZZZYYYYYYXX.", "ZZYYYYYYYYXXXX", "YYYYYYYXXXXXXX"], 32, 56); }],
    ["head", (p) => {
      p.fill(furry([[31, 37], [35, 32], [39, 26], [45, 21.5], [53, 21], [60, 25], [64, 33], [66, 42], [61, 50], [52, 53], [43, 52], [35, 49], [30, 43]], 3.6, 0.9), {
        ramp: "abcde", round: 11, fur: 0.5, bias: 0.05,
        // A lighter brow and cheek, as a young bear's.
        patch: (x, y) => ((x - 57) ** 2 / 60 + (y - 45) ** 2 / 40 < 1 ? "bcdef" : null),
      });
      // His muzzle, long and square, to our left: the nose at its tip, his mouth open in a small smile.
      p.fill(smooth([[26, 38], [30, 35], [37, 35.5], [42, 39], [43, 45], [38, 50], [31, 50], [26.5, 46]]), { ramp: "ghij", round: 7, bias: 0.05 });
      p.stamp([".nnnn.", "nNwnnn", "nnnnnn", ".nnnn.", "..n..."], 25, 35);
      p.stamp(["n.......n", ".nn...nn.", "..nPPpn..", "...nnn..."], 28, 42);
      p.stamp([".nn", "nwn", "nOn", ".nn"], 33, 30);
      p.stamp([".nnn.", "nwOnn", "nnOnn", ".nnn."], 45, 31);
      p.stamp(["eee."], 45, 28);
    }],
    ["earNear", (p) => { p.fill(furry(round(60, 21.5, 5, 5.4), 3.2, 0.7), { ramp: "abcd", round: 4.4, bias: 0.08 }); p.fill(smooth(round(59, 23, 2.6, 3)), { ramp: "gh", round: 3 }); }],
    ["armNear", (p) => p.fill(furry([[61, 52], [68, 56], [71, 65], [68, 73], [60, 76], [50, 75], [47, 71], [51, 67], [58, 66], [58, 58]], 3.6, 0.8), { ramp: "abcde", round: 7, fur: 0.5, bias: 0.05 })],
    ["pawNear", (p) => { p.fill(smooth(round(48, 71, 4.8, 4.6)), { ramp: "abcde", round: 4.6, bias: 0.08 }); for (const y of [68, 71, 74]) p.stamp(["Ss"], 41, y); }],
  ],
);

// ---------------------------------------------------------------- 3: the shaggy one

const SHAGGY = bear(
  "bear-3",
  "3",
  {
    k: "#1a0f08",
    a: "#50301a", b: "#754823", c: "#9a6530", d: "#bb8242", e: "#d7a35e", f: "#ebc48a",
    g: "#321d11", h: "#4a2d1a", i: "#653f25", j: "#845634",
    n: "#1a100e", N: "#54423d", w: "#fff8ea", O: "#9a5a24",
    s: "#b7a78c", S: "#ece0c8",
    A: "#4a2c16", B: "#74481f", C: "#9f6a32", D: "#c8924f", E: "#e6bd7c",
    Q: "#4b4a52", R: "#85848f", T: "#c4c3cc",
    F: "#4d2f17", G: "#80532b", I: "#b98a55",
    K: "#2f6b2a", L: "#4f9a3c", M: "#86cf5e",
  },
  [
    ["earFar", (p) => p.fill(furry(round(43, 10, 4, 4.4), 3, 0.7), { ramp: "abc", round: 4 })],
    ["armFar", (p) => p.fill(furry(limb([[49, 42], [38, 50], [28, 44]], [5.5, 5, 4]), 3.4, 1.1), { ramp: "ghij", round: 5, fur: 0.4 })],
    ["legFar", (p) => { p.fill(furry([[42, 62], [53, 62], [54, 76], [50, 84], [40, 84], [39, 74]], 3.4, 1), { ramp: "ghij", round: 6, fur: 0.4, bias: -0.1 }); p.fill(foot(51, 17, 7), { ramp: "ghij", round: 5 }); for (const x of [34, 37, 40]) p.stamp(["S", "s"], x, GROUND - 2); }],
    ["tail", (p) => p.fill(furry([[70, 62], [75, 62], [77, 67], [73, 70], [69, 68]], 3, 1), { ramp: "abcd", round: 4 })],
    ["body", (p) =>
      p.fill(furry([[51, 24], [60, 22], [67, 28], [71, 40], [73, 54], [73, 67], [67, 75], [54, 76], [43, 72], [39, 60], [40, 47], [45, 36]], 3.6, 1.7), { ramp: "abcdef", round: 14, fur: 0.85 })],
    ["legNear", (p) => {
      p.fill(furry([[56, 60], [66, 58], [72, 64], [72, 76], [68, 84], [56, 84], [54, 73]], 3.4, 1.4), { ramp: "abcde", round: 8, fur: 0.7, patch: (x, y) => (y > 70 + 1.5 * Math.sin(x * 1.9) ? "ghij" : null) });
      p.fill(foot(70, 19, 7.4), { ramp: "ghij", round: 5, bias: 0.08 });
      for (const x of [51, 54, 57]) p.stamp(["S", "s"], x, GROUND - 2);
    }],
    ["wandStick", (p) => { for (let i = 0; i < 25; i++) p.stamp(["IGF"], 18 + Math.round(i * 0.42), 22 + i); }],
    ["wand", (p) => { ring(p, 14.5, 14.5, 10, 9.5, "FGI", 2); p.stamp(["F"], 7, 9); p.stamp(["F"], 21, 21); }],
    ["leaf", (p) => p.stamp(["...MMM.", "..MMML.", ".MMLLK.", ".LLKK..", "GK....."], 21, 3)],
    ["film", (p) => film(p, 14.5, 14.5, 8, 7.5), false],
    ["string", (p) => { for (let i = 0; i < 31; i++) p.stamp([i < 4 ? "54332" : i < 9 ? "5432" : i % 9 < 3 ? "643" : "543"], i < 4 ? 11 : 12, 23 + i); drip(p, 7, 21, 2); }],
    ["pawFar", (p) => { p.fill(smooth(round(26.5, 43, 4.8, 4.6)), { ramp: "ghij", round: 4.6, bias: 0.12 }); for (const y of [40, 43, 46]) p.stamp(["Ss"], 20, y); }],
    ["tub", (p) => {
      // A wooden tub: staves, two iron hoops, honey heaped in it where the string lands.
      p.fill([[7, 55], [31, 55], [29, 72], [9, 72]], { ramp: "BCDE", round: 8 });
      for (const x of [11, 16, 21, 26]) for (let y = 57; y < 72; y++) p.dot(x, y, "A");
      p.stamp(["TTTRRRRRRRRRRRRRRQQQQQQQ"], 7, 59);
      p.stamp(["TTTRRRRRRRRRRRRRQQQQQQ"], 8, 68);
      p.stamp([".......44455544333......", "..4445544444433333322...", "444444444433333333332222", ".433..44.......33....22.", ".33....4.......3........", "..3....3................"], 7, 52);
    }],
    ["head", (p) => {
      p.fill(furry([[31, 27], [35, 23], [40, 20], [43, 14], [50, 9], [58, 11], [64, 18], [65, 28], [61, 37], [52, 40], [42, 37], [34, 34], [30, 31]], 3.6, 1.2), {
        ramp: "abcdef", round: 11, fur: 0.6, bias: 0.05,
      });
      // A dark muzzle's tip and dark rims to his eyes; he licks his lips.
      p.fill(smooth([[29, 26], [34, 23], [38, 26], [38, 32], [34, 35], [30, 32]]), { ramp: "abc", round: 5, bias: 0.12 });
      p.stamp([".nnnn", "nNwnn", "nnnnn", ".nnn."], 28, 23);
      p.stamp(["n.....", ".n....", "..nnnn"], 31, 29);
      p.stamp(["n"], 37, 30);
      p.stamp([".nnn.", "nwOnn", "nnOnn", ".nnn."], 42, 20);
      p.stamp(["fff."], 42, 18);
    }],
    ["earNear", (p) => { p.fill(furry(round(58, 10.5, 5, 5.4), 3, 1), { ramp: "bcde", round: 4, bias: 0.05 }); p.stamp([".gg.", "ghhg", "hiih", ".ii."], 56, 9); }],
    ["armNear", (p) => p.fill(furry([[59, 36], [66, 39], [69, 48], [66, 57], [57, 64], [45, 67], [35, 67], [33, 62], [38, 58], [48, 56], [55, 51], [54, 42]], 3.6, 1.6), { ramp: "abcdef", round: 8, fur: 0.75, bias: 0.03, patch: (x, y) => (x < 50 + 1.5 * Math.sin(y * 1.7) ? "ghij" : null) })],
    ["pawNear", (p) => { p.fill(smooth(round(33, 64, 5, 4.8)), { ramp: "ghij", round: 5, bias: 0.12 }); for (const y of [61, 64, 67]) p.stamp(["Ss"], 26, y); }],
  ],
);

export const BEARS: readonly Character[] = [GRIZZLY, CUB, SHAGGY];

// ---------------------------------------------------------------- the honey bubble: a chess piece blown in honey

/** A bubble's outline in its 32 x 32 square: the pieces' own shapes, plumper, as if full of air. */
const SHAPES: Readonly<Record<"knight" | "queen", readonly (readonly Pt[])[]>> = {
  knight: [
    smooth([[13, 5], [15.5, 2.5], [17.5, 5], [23, 8.5], [25.5, 15], [24, 21], [23.5, 25], [10, 25], [11, 20.5], [14.5, 16.5], [11, 17], [7.5, 18.5], [5.5, 16], [8, 11.5], [10.5, 8]]),
    smooth([[9, 23.5], [16.5, 22.5], [24.5, 23.5], [26, 26.5], [16.5, 28], [7.5, 26.5]]),
  ],
  queen: [
    smooth(round(6, 7.5, 2.4, 2.4)),
    smooth(round(16, 4.6, 2.9, 2.9)),
    smooth(round(26, 7.5, 2.4, 2.4)),
    [[5, 9], [11, 14.5], [14, 7], [18, 7], [21, 14.5], [27, 9], [24, 21], [8, 21]],
    smooth([[9, 19], [16, 18], [23, 19], [24.5, 23.5], [16, 25], [7.5, 23.5]]),
    smooth([[8, 23.5], [16, 22.5], [24, 23.5], [25.5, 26.5], [16, 28], [6.5, 26.5]]),
  ],
};

/** Honeycomb, one repeat of it. */
const COMB = ["s.....", "s.....", "s.....", ".s...s", "..s.s.", "...s..", "...s..", "...s..", "..s.s.", ".s...s"];

/** 1 thick and dark at its rim, honey pooled low; 2 thin and clear, little air bubbles in it; 3 raw: honeycomb in its film, dripping most. */
export type BubbleStyle = 1 | 2 | 3;

const BUBBLE_PALETTE = {
  k: "#5e2c04",
  a: "#8a4306", b: "#c4690a", c: "#ea9a12", d: "#ffc832", e: "#ffe98f", f: "#fffdf0",
  // See-through honey: the pool low in it, its body, its thin middle.
  p: "#d98207c8", q: "#f5ab18a0", r: "#ffd0526e", s: "#b8660ab0",
} as const;

export function honeyBubble(piece: "knight" | "queen", style: BubbleStyle): Character {
  const inside = SHAPES[piece].map((o) => inPoly(o));
  const at = (x: number, y: number) => inside.some((f) => f(x, y));
  const depth = (x: number, y: number) => {
    let d = 9;
    for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) if (!at(x + i, y + j)) d = Math.min(d, Math.hypot(i, j));
    return d;
  };
  const p = paintPart(32, 34, ({ dot, stamp }) => {
    for (let y = 0; y < 32; y++)
      for (let x = 0; x < 32; x++) {
        if (!at(x, y)) continue;
        const d = depth(x, y);
        const lit = !at(x - 1, y) || !at(x, y - 1);
        const dark = !at(x + 1, y) || !at(x, y + 1);
        if (d < 1.2) dot(x, y, dark ? "a" : lit && style !== 1 ? "c" : "b");
        else if (d < 2.3) dot(x, y, at(x - 2, y) && at(x, y - 2) ? (style === 2 ? "q" : "p") : style === 1 ? "c" : "d");
        else if (style === 3 && COMB[y % 10]![x % 6] === "s") dot(x, y, "s");
        else dot(x, y, y > (style === 1 ? 19 : 23) ? "p" : d > 3.4 ? "r" : "q");
      }
    // The shine: a white sweep at its top left, a small gold one low on its right.
    if (piece === "knight") {
      stamp(["..ff", ".ff.", "ff..", "f..."], 12, 7);
      stamp(["f"], 10, 13);
      stamp(["..e", ".ee", "ee."], 20, 18);
      stamp(["aa", "a."], 12, 10); // his eye
    } else {
      stamp(["ff", "f."], 14, 3);
      stamp(["f"], 5, 6);
      stamp(["f"], 25, 6);
      stamp(["f..", "ff.", ".f.", ".ff"], 8, 13);
      stamp(["..e", ".ee", "ee."], 20, 16);
    }
    stamp(["ff"], 10, 24);
    if (style === 2) for (const [x, y] of [[17, 12], [19, 14], [15, 20], [18, 21]] as const) stamp(["e"], x, y);
    // Honey hanging from it: it floats, it doesn't stand.
    const drips: readonly (readonly [number, number])[] = style === 1 ? [[13, 2]] : style === 2 ? [[19, 1]] : [[10, 1], [16, 3], [21, 1]];
    for (const [x, n] of drips) {
      for (let i = 0; i < n; i++) stamp(["dcb"], x, 28 + i);
      stamp(["ecb", ".b."], x, 28 + n);
    }
  }, false);
  return { id: `honey-${piece}-${style}`, name: piece, w: 34, h: 36, foot: [17, 32], palette: BUBBLE_PALETTE, parts: { bubble: p.part }, anims: { idle: { loop: true, frames: [{ ms: 1000, layers: [{ part: "bubble", x: p.x + 1, y: p.y + 1 }] }] } } };
}
