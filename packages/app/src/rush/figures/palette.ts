/** Rush's colors: one drawing, two sides. White is ivory with gold and blue; black is ebony with copper and crimson. */
import type { Side } from "../../../../chess/src/rush/types.ts";

/** What both sides share: the ink, steel, gold, red, chalk white, wood, sparks and frost. Ramps run dark to light. */
const SHARED: Record<string, string> = {
  k: "#1a1214",
  "1": "#2c3342", "2": "#566178", "3": "#8d9ab0", "4": "#c6d0de", "5": "#ffffff", // steel
  "6": "#6b3d0c", "7": "#b87414", "8": "#efb02e", "9": "#ffdf73", "0": "#fff8d2", // gold
  R: "#571022", S: "#a01f2e", T: "#dd4038", U: "#ff8f72", // red
  V: "#8f8a9c", W: "#cfcad6", X: "#f6f2f4", Y: "#ffffff", // chalk
  A: "#3a1f12", B: "#6b3b1e", C: "#a2622f", D: "#d1914f", F: "#f0c07c", // wood
  G: "#0f4a3f", H: "#1c8566", I: "#4fc48b", J: "#b6f2c0", // green
  L: "#3b1d63", M: "#6b36a8", N: "#a56be0", O: "#dcb8ff", // purple
  q: "#4fd8ff", r: "#e2fbff", // sparks
  s: "#c98a63", t: "#eab88c", u: "#ffd9b3", // skin
};

/** `a`-`e` its body, `f`-`i` its metal, `l`-`o` its cloth, `v`-`z` its steel, `P` its eyes, `E` the light in them. */
export const PALETTES: readonly [Record<string, string>, Record<string, string>] = [
  { ...SHARED, a: "#8a6a4e", b: "#c3a37c", c: "#e8d4ae", d: "#faf0d6", e: "#ffffff", f: "#7a470e", g: "#c98718", h: "#f5c23c", i: "#fff0a6", l: "#14295e", m: "#2450a8", n: "#4b86e8", o: "#a4ccff", P: "#24150f", E: "#ffffff", v: "#3d4a61", w: "#71819c", x: "#a9b7cb", y: "#dde6f0", z: "#ffffff" },
  { ...SHARED, a: "#17131f", b: "#2b2638", c: "#443d56", d: "#6a6180", e: "#a79dbd", f: "#4f1d12", g: "#97401f", h: "#db7440", i: "#ffc194", l: "#480a1c", m: "#8c152c", n: "#d2303c", o: "#ff8a78", P: "#ffc83d", E: "#fff7c4", v: "#15141d", w: "#2d2f3d", x: "#4a4e61", y: "#747a92", z: "#b7bfd2" },
];
export const paletteOf = (side: Side) => PALETTES[side];

const swap = (from: string, to: string) => Object.fromEntries([...from].map((k, i) => [k, SHARED[to[i]!]!]));
/** What a frozen or a struck figure, or a hero out of wind, turns toward, and how far. */
export const TINTS: Record<"frozen" | "flash" | "spent", readonly [readonly number[], number]> = { frozen: [[150, 215, 255], 0.62], flash: [[255, 255, 255], 0.75], spent: [[128, 122, 114], 0.55] };
/** A piece out of wind: white goes a light gray and black a dark one, and its cloth keeps more of its blue or red, so its side still shows. */
const SPENT: readonly (readonly number[])[] = [[176, 176, 180], [96, 92, 94]];
/** A look any piece can wear over its own colors: its metal made steel or gold (an upgrade), all of it frozen, burning, flashing white, or gray once its wind is out. */
export const LOOKS: Record<"steel" | "gold" | "frozen" | "burning" | "flash" | "spent", (side: Side) => Record<string, string>> = {
  steel: () => swap("fghi", "2345"),
  gold: () => ({ ...swap("fghi", "7890") }),
  frozen: (side) => iced(PALETTES[side], ...TINTS.frozen),
  burning: (side) => iced(PALETTES[side], [255, 110, 30], 0.4),
  flash: (side) => iced(PALETTES[side], ...TINTS.flash),
  spent: (side) => iced(PALETTES[side], SPENT[side]!, 0.68, 0.5),
};
function iced(pal: Record<string, string>, to: readonly number[], by: number, cloth = by): Record<string, string> {
  return Object.fromEntries(
    Object.entries(pal).map(([k, c]) => {
      const n = parseInt(c.slice(1), 16);
      const mix = [n >> 16, (n >> 8) & 255, n & 255].map((v, i) => Math.round(v + (to[i]! - v) * (k === "k" ? by * 0.35 : "lmno".includes(k) ? cloth : by)));
      return [k, `#${mix.map((v) => v.toString(16).padStart(2, "0")).join("")}`];
    }),
  );
}
