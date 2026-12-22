import { writeFileSync } from "node:fs";
import { renderFrame, joinParts, type Character, type Layer, type Part } from "/home/user/chessroyale/packages/app/src/characters/sprite.ts";
import { GOD_KING, GOD_KING_PALETTE, kingLayers } from "/home/user/chessroyale/packages/app/src/characters/god-king.ts";
import { cvs, curve, edge, get, px, rows, seg, shape, stamp, toGrid, tube, PAD, type Pt } from "./kit.ts";
type Paint = (cv: string[][]) => void;
const part = (f: Paint, outline = true): Part => { const cv = cvs(); f(cv); return { grid: toGrid(cv), outline }; };

const PAL = { ...GOD_KING_PALETTE,
  t: "#ffe3cc", T: "#f3bfa0", S: "#cf8c74", B: "#f7a99b", p: "#c2414f", 4: "#dc7f7c", x: "#2a1420", X: "#7a4030",
  Z: "#17264f", // deepest blue
  1: "#2f6fe0", 2: "#8fc4ff", 3: "#10204f", // iris, its light, pupil
  l: "#fff3b0", L: "#f2c14e", D: "#c48a2c", H: "#7f5119",
  P: "#fbf8f1", Q: "#ddd5ca", W: "#aea59d", V: "#7a716d" } as Record<string, string>;
const HAIRS = {
  gold: { i: "#fff0b8", I: "#f0c468", j: "#c78a3a", J: "#84501f" },
  auburn: { i: "#e8895a", I: "#b84c30", j: "#7f2b25", J: "#4a1820" },
  raven: { i: "#8f86b8", I: "#4b4470", j: "#2d284a", J: "#1b1830" },
};

// ---- Shared parts.
/** Face: 9 wide, chin at the bottom; x0,y0 its top left. */
const FACES: Record<string, string[]> = {
  a: ["tttttttTT","tJJtttJJT","ttttttttT","txxtttxxT","xw3ttt3wx","t12ttt21T","BtttTtttB",".ttppptT.","..tTTTS..","...tTS..."],
  b: ["tttttttTT","tJJtttJJT","ttttttttT","xxxtttxxx","Pw3ttt3wP","t12ttt21T","BttTTtttB",".SttttTS.","..t4p4S..","...tTS..."],
  c: ["tttttttTT","tJJtttJJT","ttttttttT","xxxtttxxx","t3wtttw3T","t11ttt11T","BtttTtttB",".ttppttT.","..tttTS..","...tTS..."],
  d: ["tttttttTT","JJtttttJJ","ttJtttJtT","txxtttxxT","xw3ttt3wx","t12ttt21T","BtttTtttB",".ttppptT.","..tttTS..","...tTS..."],
};
const FACE = FACES[process.env.FACE ?? "b"]!;
const neck: Paint = (cv) => stamp(cv, 28, 14, ["tTSS", "ttTS", "ttTS", "ttTS", "tttTS"]);
const crownTall = [
  ".....w.....",
  "g...ygG...G",
  "yg.gyuGg.gG",
  "yygygUgGgGG",
  ".ygggggGGh.",
];
const wing = (flip: boolean): Paint => (cv) => { const r = ["w......", "wm.....", "wmM....", ".wmMn..", ".mwmMn.", "..mwmMg", "...mMnG", ".....gG"]; stamp(cv, flip ? 37 : 17, 2, flip ? r.map((s) => [...s].reverse().join("").replace(/w/g, "m")) : r); };

/** A slim arm: s, e, f; upper sleeve ramp, then a gauntlet with gold cuffs. */
const arm = (s: Pt, e: Pt, f: Pt, sleeve: string): Paint => (cv) => {
  tube(cv, [[s[0], s[1], 2.1], [(s[0] + e[0]) / 2, (s[1] + e[1]) / 2, 1.9], [e[0], e[1], 1.7], [(e[0] + f[0]) / 2, (e[1] + f[1]) / 2, 1.8], [f[0], f[1], 1.4]], (t, o) => {
    const i = o > 0.35 ? 0 : o > -0.3 ? 1 : 2;
    return t < 0.4 ? sleeve[i]! : t < 0.48 ? "ygG"[i]! : t > 0.9 ? "ygG"[i]! : "abc"[i]!;
  }, []);
};
const fist = (x: number, y: number): Paint => (cv) => stamp(cv, x - 1, y - 1, ["abb", "abc", ".cc"]);

/** Tall armored boots and leg: hip, knee, ankle. */
const leg = (h: Pt, k: Pt, a: Pt, toe: number, cloth: string): Paint => (cv) => {
  tube(cv, [[h[0], h[1], 2.7], [(h[0] + k[0]) / 2, (h[1] + k[1]) / 2, 2.5], [k[0], k[1], 1.9], [(k[0] + a[0]) / 2 + 0.2 * toe, k[1] + 3.5, 2.1], [a[0], a[1], 1.3]], (t, o) => {
    const i = o > 0.35 ? 0 : o > -0.25 ? 1 : o > -0.7 ? 2 : 3;
    return t < 0.46 ? cloth[i]! : "abcd"[i]!;
  });
  // The knee's plate, with a gold rim, and the boot's gold cuff.
  const [kx, ky] = [Math.round(k[0]), Math.round(k[1])];
  stamp(cv, kx - 2, ky - 2, [".yg.", "yaag", "gabG", ".gG."]);
  // The foot, heeled.
  const [ax, ay] = [Math.round(a[0]), Math.round(a[1])];
  stamp(cv, toe < 0 ? ax - 3 : ax - 1, ay, toe < 0 ? ["..aac", ".aabc", "aabcc", "gG..h"] : ["aac..", "aabc.", "babbc", "h..gG"]);
};

const torsoFit = (blue: string): Paint => (cv) => {
  // Shoulders to hips: a shaped breastplate over a fitted bodice.
  rows(cv, 19, [[25, 35], [23, 37], [23, 37], [23, 37], [24, 36], [24, 36], [25, 35], [26, 34], [27, 33], [27, 33], [27, 33], [26, 34], [25, 35], [25, 35]], "abbc", [0.34, 0.55, 0.78]);
  // Bodice under the plate.
  for (let y = 26; y <= 32; y++) for (let x = 20; x < 40; x++) if (get(cv, x, y) !== "." && y >= 26 + Math.max(0, 2 - Math.abs(x - 29.5) * 0.8)) px(cv, x, y, x < 28 ? blue[0]! : x < 31 ? blue[1]! : blue[2]!);
  // Its gold edge and the cross; soft shaping.
  for (const [x, y] of [[24, 24], [25, 25], [26, 26], [27, 26], [28, 27]] as Pt[]) { px(cv, x, y, "g"); px(cv, 59 - x, y, "G"); }
  px(cv, 29, 28, "g"); px(cv, 30, 28, "G");
  stamp(cv, 27, 20, ["..yG..", ".ywgG.", "yggGGh", "..gG..", "..gG..", "..gG.."]);
  stamp(cv, 24, 24, ["cc"]); stamp(cv, 34, 23, ["d", "d"]);
  // Collar.
  rows(cv, 18, [[27, 33]], "ygG", [0.4, 0.7]);
};
const belt: Paint = (cv) => { rows(cv, 30, [[26, 34], [25, 35]], "ygGG", [0.3, 0.6, 0.9]); stamp(cv, 29, 30, ["uU", "Uv"]); };
const pauldron = (flip: boolean, big = 0): Paint => (cv) => {
  const r = big ? ["y.....", "gy....", ".gaag.", ".aabbg", "gabbcG", ".ggGG."] : [".gaag.", "gaabbg", "gabbcG", ".ggGG."];
  const y = big ? 16 : 18;
  stamp(cv, flip ? 34 : 20, y, flip ? r.map((s) => [...s].reverse().map((c) => ({ y: "g", g: "G", a: "b", b: "c", c: "d", G: "h" })[c] ?? c).join("")) : r);
};

type Look = { hair: keyof typeof HAIRS; parts: [string, Part][] };
const head = (fringe: readonly string[], fx = 25, fy = 6): Paint => (cv) => { stamp(cv, fx, fy, FACE); stamp(cv, fx - 2, fy - 3, fringe); };


const FR_PART = ["....iiIII....", "..iiiIIIIIj..", ".iiIIIIIIIjj.", ".iIIItttIIjj.", "iII.......IjJ", "iI.........jJ", "iI.........jJ", "iI.........jJ", "iI.........jJ", ".I.........j.", ".Ij.......jJ.", "..I.......J.."];
const FR_SIDE = ["....iiIII....", "..iiiIIIIIj..", ".iiIIIIIIIjj.", ".iIItttIIIIj.", "iII.......IIj", "iI........IjJ", "iI.........jJ", "iI.........jJ", ".I.........jJ", ".Ij........jJ", "..I.......jJ.", "..........jJ."];
const FR_BANG = ["....iiIII....", "..iiiIIIIIj..", ".iiIIIIIIIjj.", ".iIIIIIIIIIj.", "iI..I....I.jJ", "iI.........jJ", "iI.........jJ", "iI.........jJ", "iI.........jJ", "iI.........jJ", "iIj.......IjJ", ".Ij.......jJ."];
const cape = (pts: readonly Pt[], folds: readonly [Pt, Pt][], ramp = "mMnN", mid = 22, far = 42): Paint => (cv) => {
  shape(cv, pts, "M");
  cv.forEach((r, y) => r.forEach((c, x) => c !== "." && (cv[y]![x] = x - PAD < mid ? ramp[0]! : x - PAD > far ? ramp[1]! : ramp[2]!)));
  folds.forEach(([a, b], i) => seg(cv, a, b, i % 2 ? ramp[0]! : ramp[2]!));
  edge(cv, 0, 1, "*", "L");
};
/** A skirt's cloth: folds by the angle from the waist, so they fan to the hem. */
const skirt = (pts: readonly Pt[], from: Pt, bands: (a: number) => string, trim: readonly [Pt, Pt][]): Paint => (cv) => {
  shape(cv, pts, "U");
  cv.forEach((r, y) => r.forEach((c, x) => { if (c !== ".") cv[y]![x] = bands((x - PAD + 0.5 - from[0]) / Math.max(3, y - PAD - from[1])); }));
  edge(cv, 0, 1, "*", "L");
  for (const [a, b] of trim) seg(cv, a, b, "L");
};
const crownWinged: Paint = (cv) => { stamp(cv, 24, -1, crownTall); };
const miniWing = (flip: boolean): Paint => (cv) => { const r = (({ a: [".y..", ".gy.", "ggy.", ".gwy", "..mg", "..gg"], b: ["y...", "gy..", "gmy.", ".gmy", ".Gmg", "..Gg"], c: [".w..", ".mw.", "wmm.", ".mwm", "..mg", "..GG"], d: ["w.w.", "mwmw", ".mwm", "..mm", "..gg", "...."] } as Record<string, string[]>)[process.env.WING ?? "b"]!); stamp(cv, flip ? 35 : 20, -1, flip ? r.map((q) => [...q].reverse().map((c) => ({ w: "m", m: "M", y: "g", g: "G" })[c] ?? c).join("")) : r); };

// ---- A: long straight golden hair, a blue skirt split in front, a white cape behind.
const A: Look = { hair: "gold", parts: [
  ["cape", part(cape([[25, 19], [36, 19], [41, 28], [46, 39], [54, 51], [49, 51], [45, 54], [40, 52], [35, 54], [26, 52], [25, 36]], [[[37, 22], [49, 50]], [[36, 24], [44, 53]]], "mMnN", 20, 38))],
  ["hairB", part((cv) => {
    tube(cv, [[27, 8, 4], [23.6, 16, 2.8], [22, 27, 2.3], [21.5, 39, 0.7]], "iIjJ"); tube(cv, [[33, 8, 4], [36.4, 16, 2.8], [38, 27, 2.5], [38.5, 40, 0.7]], "IIjJ");
  })],
  ["armL", part(arm([36.3, 21.5], [39.5, 28.5], [41.5, 35], "uUv"))],
  ["legL", part(leg([27.6, 34], [26.4, 44], [26.2, 55], -1, "PQWV"))],
  ["legR", part(leg([32.4, 34], [34, 44], [34.8, 55], 1, "PQWV"))],
  ["skirt", part(skirt([[25, 32], [35, 32], [37, 36], [40, 44], [43, 53], [39, 54], [36, 52], [35, 47], [32, 41], [30, 38], [28, 41], [25, 47], [23, 52], [20, 54], [16, 53], [20, 43], [23, 36]], [30, 24],
    (a) => (a < -0.4 ? "u" : a < -0.33 ? "U" : a < -0.27 ? "u" : a < -0.2 ? "U" : a < 0.2 ? "v" : a < 0.27 ? "U" : a < 0.32 ? "v" : a < 0.39 ? "U" : "v"),
    [[[29, 39], [23, 52]], [[31, 39], [36, 52]]]))],
  ["handL", part(fist(41, 36))],
  ["torso", part(torsoFit("uUv"))], ["belt", part(belt)],
  ["armR", part(arm([23.5, 21.5], [17, 29], [12.5, 35.5], "uUv"))],
  ["*sword", null as any], ["neck", part(neck)], ["pL", part(pauldron(false))], ["pR", part(pauldron(true))],
  ["wL", part(miniWing(false))], ["wR", part(miniWing(true))],
  ["head", part(head(FR_PART))], ["crown", part(crownWinged)],
] };

// ---- B: auburn waves on the wind, a white battle gown fitted to the knee and slit over one armored leg, a blue cape.
const B: Look = { hair: "auburn", parts: [
  ["cape", part(cape([[25, 19], [36, 19], [42, 27], [48, 36], [56, 43], [60, 45], [57, 49], [52, 50], [47, 55], [41, 54], [36, 50], [28, 40]], [[[37, 22], [55, 45]], [[36, 26], [49, 52]], [[34, 28], [42, 53]]], "uUvZ", 30, 36))],
  ["hairB", part((cv) => {
    tube(cv, [[28, 7, 4], [23.5, 14, 2.6], [23.5, 21, 1.6], [21.5, 27, 0.6]], "iIjJ");
    tube(cv, [[33, 8, 4.2], [38, 14, 3], [37.5, 21, 2.8], [42.5, 28, 2.4], [42, 34, 1.6], [47, 39, 0.5]], "iIjJ");
    tube(cv, [[34, 7, 3.6], [40, 13, 2.4], [42, 20, 2.2], [47.5, 24, 1.6], [50, 29, 0.5]], "iIjJ");
  })],
  ["armL", part(arm([36.3, 21.5], [41, 27.5], [36.5, 32], "PQW"))],
  ["legR", part(leg([32.6, 34], [35, 44], [36, 55], 1, "PQWV"))],
  ["legL", part(leg([28, 34], [27, 44], [26.4, 55], -1, "PQWV"))],
  ["skirt", part((cv) => {
    skirt([[25, 32], [35, 32], [35.5, 35], [34, 40], [32, 46], [32, 51], [33, 57], [27, 58], [20, 57], [14, 58], [18, 52], [21, 45], [23, 38], [24, 35]], [30, 20],
      (a) => (a < -0.3 ? "P" : a < -0.25 ? "Q" : a < -0.13 ? "P" : a < -0.08 ? "W" : a < 0.02 ? "Q" : a < 0.07 ? "W" : "Q"), [[[35, 35], [31, 46]], [[31, 46], [32, 57]]])(cv);
    // A blue sash falling from the belt.
    shape(cv, [[27, 32], [31, 32], [29, 40], [27, 49], [24, 49], [26, 40]], "U"); seg(cv, [27, 33], [24, 48], "u"); seg(cv, [30, 33], [27, 48], "v"); stamp(cv, 24, 49, ["LLLD"]);
  })],
  ["torso", part(torsoFit("PQW"))], ["belt", part(belt)],
  ["armR", part(arm([23.5, 21.5], [17, 29], [12.5, 35.5], "PQW"))],
  ["*sword", null as any], ["neck", part(neck)], ["pR", part(pauldron(true))], ["pL", part(pauldron(false, 1))],
  ["wL", part(miniWing(false))], ["wR", part(miniWing(true))],
  ["head", part(head(FR_SIDE))], ["crown", part(crownWinged)],
] };

// ---- C: raven hair to her hips, armored from the waist down, a long blue coat open in front.
const C: Look = { hair: "raven", parts: [
  ["cape", part((cv) => {
    shape(cv, [[24, 19], [36, 19], [40, 32], [43, 44], [47, 55], [41, 54], [36, 56], [30, 54], [24, 56], [19, 54], [13, 55], [17, 44], [20, 32]], "M");
    // White outside, his blue for its lining.
    cv.forEach((r, y) => r.forEach((c, x) => { if (c === ".") return; const X = x - PAD, Y = y - PAD, w = 5.5 + Math.max(0, Y - 30) * 0.32, d = X + 0.5 - 30; cv[y]![x] = d < -w - 1 ? "m" : d > w + 1 ? (d > w + 3 ? "M" : "n") : Math.abs(d) > w ? "L" : d < -w + 2 ? "u" : d < -2 ? "U" : d < w - 3 ? "v" : "U"; }));
    edge(cv, 0, 1, "*", "L");
  })],
  ["hairB", part((cv) => {
    tube(cv, [[27, 8, 4], [23, 16, 3], [22, 28, 2.7], [21.5, 38, 2.2], [22, 44, 0.6]], "iIjJ"); tube(cv, [[33, 8, 4], [37, 16, 3], [38, 28, 2.8], [38.5, 38, 2.2], [38, 45, 0.6]], "IIjJ");
    seg(cv, [23, 14], [21, 40], "i"); seg(cv, [38, 16], [39, 40], "I");
  })],
  ["armL", part(arm([36.3, 21.5], [40, 28.5], [42, 35], "abc"))], ["handL", part(fist(42, 36))],
  ["legR", part(leg([32.5, 33.5], [35, 44], [37, 55], 1, "abcd"))],
  ["legL", part(leg([27.7, 33.5], [26.6, 44], [26, 55], -1, "abcd"))],
  ["torso", part(torsoFit("uUv"))],
  ["tasset", part((cv) => { stamp(cv, 23, 31, [".yaabuUbbcG.", "yaabguUGbccG", "gabg.uv.GbcG", "gag..uv..GcG", ".g...uv...G.", ".....yG....."]); })],
  ["belt", part(belt)],
  ["armR", part(arm([23.5, 21.5], [17, 29], [12.5, 35.5], "abc"))],
  ["*sword", null as any], ["neck", part(neck)], ["pL", part(pauldron(false, 1))], ["pR", part(pauldron(true, 1))],
  ["wL", part(miniWing(false))], ["wR", part(miniWing(true))],
  ["head", part(head(FR_BANG))], ["crown", part(crownWinged)],
] };
export const LOOKS: Record<string, Look> = { A, B, C };
export { PAL, HAIRS, fist, part };
