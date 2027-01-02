/**
 * Chandy's boss token (Jan 2): the other tokens' coin (40 x 40) with its middle the deep cyan of his rifle's energy, his head on it as
 * his portrait has it (facing our right): the long alligator snout with its teeth, the scope lens over his near eye on its olive strap,
 * the three slashes of war paint and the sling across his chest. He blinks now and then. His colors: characters/chandy.ts's palette.
 */
import type { Character, Frame, Speck } from "../../characters/sprite.ts";
import { disc, W } from "./coin.ts";

/** His neck and chest: the cream throat in bands, the sling. */
const neck = [
  "..vvedhhhhgg..",
  "..veedggggff..",
  ".vvLedhiihhg..",
  ".veLLdggggff..",
  "vveeLLiihhhgd.",
  ".veedLLgggfd..",
  "..eeddLLhhg...",
  "....ddgLLg....",
];
const head = [
  "...vvvv...................",
  "..vveeevvvv...............",
  ".vve1x1evvvvv.........vv..",
  ".vee1x1eevvvvvv......vvve.",
  "vveeeeeeeevvvvvvvvvvvvvpe.",
  "veeeeeeeeeeeevevvevvevvveed",
  "eeeeeeeeeeeeeeeeeeeeeeeeed",
  "eeeddpdpddpddeeeeeeeeeeedd",
  "eeddppdppdppddddddddddddd",
  "edddpddpddpddddddddddddcc",
  "dddcccmccccccccccccccccm.",
  "ddccccmmmmmmmmmmmmmmmmm..",
  ".cccbbbwbwbbwbwbbwbwbw...",
  ".ccbbbbbWbbbWbbbbWbbb....",
  "..cbbbbbbbbccccccccc.....",
  "....gggggggggggggg.......",
];
const strap = [".....lll", "..lllLLL", "llLLL...", "LL......"];
const lens = [".JjJ...", "JFuFJ..", "juQuIJu", "JFuFI..", ".IJI..."];

const layers: Frame["layers"] = [W("disc", disc.at), W("neck", [10, 25]), W("head", [7, 10]), W("strap", [7, 14]), W("lens", [15, 10])];
/** Shut: the lid down over his far eye. */
const SHUT: Speck[] = [[11, 12, "e"], [12, 12, "e"], [13, 12, "e"], [11, 13, "p"], [12, 13, "p"], [13, 13, "p"]];
const frames: Frame[] = [
  { layers, ms: 1800 },
  { layers, ms: 150, specks: SHUT },
];

export const TOKEN_CHANDY: Character = {
  id: "token-chandy",
  name: "Chandy token",
  w: 40,
  h: 40,
  foot: [20, 39],
  palette: {
    k: "#0d130b",
    // the coin, its middle his energy's deep cyan
    Y: "#f4b740", y: "#ffe08a", O: "#b97c10", N: "#0a5470", n: "#0f6a8c",
    // his green, shade to light; his cream throat; the war paint; his iris and its slit
    b: "#2c4320", c: "#3f5e2b", d: "#567c37", e: "#76994a", v: "#9cba68",
    f: "#6d6a3e", g: "#9f9a64", h: "#c9c290", i: "#e6dfb2",
    p: "#0f130c", "1": "#dcca45", "2": "#a38f22", x: "#090a06",
    m: "#3d1a16", w: "#f3eed8", W: "#b9b196",
    // the strap and the sling, the lens: gunmetal round its glow
    L: "#45442a", M: "#666340", l: "#8a865a",
    I: "#414b57", J: "#a1aec0", j: "#69768a", F: "#129cc3", u: "#58e6ff", Q: "#e4ffff",
  },
  halo: "#ffe08a33",
  parts: { disc: disc.part, neck: { grid: neck }, head: { grid: head }, strap: { grid: strap, outline: false }, lens: { grid: lens } },
  anims: { idle: { loop: true, frames } },
};
