/**
 * Don Dough's boss token (Jan 2): the other tokens' coin (40 x 40) with its middle his vest's dark burgundy, his head on it as his
 * portrait has it (facing our right): the charcoal fedora with its red band, an ear up behind it, his striped neck, the vest's
 * shoulders and the end of his bread roll. He blinks now and then. His colors: characters/zebra-rig.ts's palette.
 */
import type { Character, Frame, Speck } from "../../characters/sprite.ts";
import { disc, W } from "./coin.ts";

/** The end of the roll over his far shoulder. */
const roll = ["..56.", ".4556", "34455", "34645", "33444", ".3344"];
/** The vest's shoulders. */
const vest = [
  "..vv........vv....",
  ".wvvx......vvxvv..",
  "wvxvvv....vvvxvvV.",
  "vvxvvvv..vvvvxvV..",
  ".vxvvvvggvvvvxV...",
  "...vvvvvvvvvvV....",
  "......vvvvV.......",
];
const neck = [
  "hhCCsscd.",
  "sshCCcss.",
  "hhsssccd.",
  "ChhCCsss.",
  "sssChCcds",
  "hhCssssdd",
  "ChhCCccss",
  ".sssChcd.",
  "...Csss..",
];
const head = [
  "hhChhshhsChh.......",
  "ssChhhshshhChs.....",
  "hhssChssssChhshs...",
  "CChhsCtteecChshhAA.",
  "sCCChCcteecCChhAAAa",
  "hssCCcccccCCChhAAea",
  "ChhssCcddcCCChAAaaa",
  ".ssChhsddccCCcaaaaa",
  "..hCssdd.mmmmgmmaa.",
  "........dccccaaaa..",
];
const ear = ["...h.", "..hC.", ".haC.", "hCaC.", "hCaC.", "CCCc."];
const hat = [
  "....llloo.ooq.....",
  "...lloooooooqq....",
  "...lloooooooqq....",
  "...looooooooqq....",
  "...RRRRRRRRRRr....",
  "...RRRRRRRRRRr....",
  "llllloooooooooooqq",
];

const layers = [W("disc", disc.at), W("roll", [7, 22]), W("neck", [12, 23]), W("vest", [10, 28]), W("ear", [9, 8]), W("head", [13, 14]), W("hat", [11, 8])];
/** Shut: the lid down over his eye. */
const SHUT: Speck[] = [[19, 17, "c"], [20, 17, "C"], [21, 17, "c"], [22, 17, "c"], [19, 18, "s"], [20, 18, "s"], [21, 18, "s"], [22, 18, "s"], [20, 19, "c"], [21, 19, "c"], [22, 19, "c"]];
const frames: Frame[] = [
  { layers, ms: 1800 },
  { layers, ms: 150, specks: SHUT },
];

export const TOKEN_ZEBRA: Character = {
  id: "token-zebra",
  name: "Don Dough token",
  w: 40,
  h: 40,
  foot: [20, 39],
  palette: {
    k: "#120d14",
    // the coin, its middle his vest's shade (so the vest here is a step lighter than on him)
    Y: "#f4b740", y: "#ffe08a", O: "#b97c10", N: "#4a1220", n: "#6e1f2e",
    // white fur, lit to shade, and the stripes
    h: "#ffffff", C: "#efeef4", c: "#d7d5df", d: "#a29fb2", s: "#231e29",
    e: "#0e0b12", t: "#fbf8f2", m: "#4a1420", g: "#f2c14e",
    // the fedora
    l: "#57514d", o: "#3a3533", q: "#24201f", R: "#a8302a", r: "#7e1d19",
    // his muzzle and his ear's inside, the vest, the roll
    A: "#5c5663", a: "#3d3843",
    v: "#8c3445", V: "#6e1f2e", w: "#a8566a", x: "#c98a98",
    "3": "#7a3e12", "4": "#a85f1c", "5": "#d98f2e", "6": "#f0b85c",
  },
  halo: "#ffe08a33",
  parts: { disc: disc.part, roll: { grid: roll }, neck: { grid: neck }, vest: { grid: vest }, ear: { grid: ear }, head: { grid: head }, hat: { grid: hat } },
  anims: { idle: { loop: true, frames } },
};
