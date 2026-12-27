/**
 * DRAFT (Dec 27): three looks of the Turtle, the fourth silly champion, still, for Eric to pick from (notes/briefs/turtle-looks.md on
 * claude/director-notes). Nothing imports this file; the one he picks becomes turtle.ts and this goes.
 *
 * All three share one body: a turtle standing up, turned a little to the left as the Goose is, his shell on his back to the right. In the
 * God King's frame (60 x 60, feet at the bottom center), light from the top left, no shadow under him. `1234` is his shell's cloth ramp
 * and `tTuU` its trim: the two a chroma recolors.
 */
import { canvas, toGrid } from "./paint.ts";
import { chromaLooks } from "./champion-chromas.ts";
import { GOD_KING, GOD_KING_BOX } from "./god-king.ts";
import type { Anim, Character, Frame, Layer, Part, Speck } from "./sprite.ts";

type Cv = ReturnType<typeof canvas>;
const { x: OX, y: OY } = GOD_KING_BOX;
/** Every part is painted on the box itself with a margin, so its pixels are where they stand. */
const PAD = 12;
const SIDE = 60 + 2 * PAD;
const N = Math.round;

const COMMON = {
  k: "#120d16", // outline
  o: "#231a2a", // eyes
  O: "#ffffff",
  p: "#fff6d8", // belly, light to dark
  q: "#f3dfa8",
  r: "#d3b272",
  R: "#a98550",
  w: "#e9bb7a", // wood
  W: "#b97c40",
  v: "#7d4c25",
  m: "#f4f7fb", // metal
  M: "#b9c2d0",
  n: "#7f899c",
  N: "#4b5366",
  y: "#fff7c2", // light and fire
  Y: "#ffd34d",
  g: "#ff8f2b",
  G: "#d8431f",
  s: "#ffffff", // steam and smoke
  S: "#cfd3de",
  z: "#9a9fb0",
} as const;

// ---- Painting.

const paint = (draw: (put: (x: number, y: number, key: string) => void, cv: Cv) => void, outline = true): Part => {
  const cv = canvas(SIDE, SIDE);
  draw((x, y, key) => {
    const [X, Y] = [N(x) + PAD, N(y) + PAD];
    if (key !== "." && X >= 0 && Y >= 0 && X < SIDE && Y < SIDE) cv[Y]![X] = key;
  }, cv);
  return { grid: toGrid(cv), ...(outline ? {} : { outline: false }) };
};
type Put = (x: number, y: number, key: string) => void;
const tone = (ramp: string, light: number): string => ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor((1 - light) * ramp.length)))]!;
/** A ball's light at (u, v) of its middle, each -1 to 1: 0 dark to 1 lit. */
const ball = (u: number, v: number): number => {
  const z = Math.sqrt(Math.max(0, 1 - u * u - v * v));
  return Math.max(0, Math.min(1, 0.2 + 0.78 * (-0.46 * u - 0.56 * v + 0.69 * z)));
};
function oval(put: Put, cx: number, cy: number, rx: number, ry: number, ramp: string, on: (x: number, y: number, u: number, v: number) => string | null = () => null) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const [u, v] = [(x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry];
      if (u * u + v * v <= 1) put(x, y, on(x, y, u, v) ?? tone(ramp, ball(u, v)));
    }
}
/** A limb from joint to joint, round, lit from the top left. */
function limb(put: Put, joints: readonly (readonly [x: number, y: number, r: number])[], ramp: string) {
  const xs = joints.map((j) => j[0]);
  const ys = joints.map((j) => j[1]);
  for (let y = Math.floor(Math.min(...ys) - 8); y <= Math.max(...ys) + 8; y++)
    for (let x = Math.floor(Math.min(...xs) - 8); x <= Math.max(...xs) + 8; x++) {
      let best = 9;
      let key = "";
      for (let i = 0; i + 1 < joints.length; i++) {
        const [[ax, ay, ar], [bx, by, br]] = [joints[i]!, joints[i + 1]!];
        const [dx, dy] = [bx - ax, by - ay];
        const t = Math.max(0, Math.min(1, ((x + 0.5 - ax) * dx + (y + 0.5 - ay) * dy) / (dx * dx + dy * dy || 1)));
        const r = ar + (br - ar) * t;
        const [u, v] = [(x + 0.5 - ax - dx * t) / r, (y + 0.5 - ay - dy * t) / r];
        const d = Math.hypot(u, v);
        if (d <= 1 && d < best) [best, key] = [d, tone(ramp, ball(u, v))];
      }
      if (key) put(x, y, key);
    }
}
const rows = (put: Put, x: number, y: number, grid: readonly string[]) => grid.forEach((r, j) => [...r].forEach((c, i) => c !== "." && put(x + i, y + j, c)));
const SKIN = "abbccd";

// ---- The body they share.

const legs = paint((put) => {
  limb(put, [[19.5, 51, 4.8], [19, 55, 4.8]], SKIN);
  rows(put, 12, 55, ["..abbbbbbc..", ".abbbbbbbcc.", "abbbbbbbbccd", "pqcpqcpqcddd"]);
});
const legFar = paint((put) => {
  limb(put, [[35.5, 51, 4.8], [35.5, 55, 4.8]], "bbccdd");
  rows(put, 30, 55, ["..bbbbbbcc..", ".bbbbbbbccc.", "bbbbbbbcccdd", "pqcpqcpqcddd"]);
});
const tail = paint((put) => limb(put, [[48, 51, 3.4], [54, 53, 2.2], [58, 51.5, 1]], "bccdd"));
/** His front: the shell's rim all round, and in it his belly's cream plates, a seam down the middle and three across. */
const trunk = (rim: string, joint: string | null = null) =>
  paint((put) => {
    oval(put, 26.5, 40, 15, 14.6, rim, (x, y) => (joint && (Math.abs(y - 33) < 1 || Math.abs(y - 41) < 1 || Math.abs(y - 48) < 1) ? joint : null));
    oval(put, 25.5, 40, 11.8, 12.6, "pppqqqr", (_, y, u, v) => {
      const bow = Math.round(y - 1.8 * (1 - u * u));
      if (u * u + v * v > 0.86) return u + v > 0.2 ? "R" : "r";
      if (bow === 32 || bow === 38 || bow === 44) return v > 0.1 ? "R" : "r";
      return Math.abs(u + 0.1) < 0.045 ? "r" : null;
    });
  });

type Eyes = "bright" | "sleepy" | "none";
/** His head, big and round, his beak a little to the left. */
const head = (eyes: Eyes, more: (put: Put) => void = () => {}) =>
  paint((put) => {
    limb(put, [[26, 29, 4.6], [24, 22, 5.6]], "ccddd");
    oval(put, 24, 15.5, 13, 11.2, "aabbbccd");
    // His cheeks and beak, lower and wider than his crown.
    oval(put, 20, 20, 11.5, 7, "aabbbbcc", (_, __, u, v) => (v < -0.35 && u > -0.5 ? "." : null));
    // Two nostrils, a smile that turns up at both ends, blush.
    put(13, 18, "d"), put(16, 18, "d");
    for (const [x, y] of [[11, 21], [12, 22], [13, 23], [14, 23], [15, 23], [16, 23], [17, 23], [18, 23], [19, 23], [20, 23], [21, 22], [22, 21]] as const) put(x, y, "e");
    rows(put, 25, 19, ["hhh", ".hh"]);
    if (eyes === "bright") {
      rows(put, 11, 9, [".ooo.", "oOOoo", "oOOoo", "ooooo", "ooooo", "oooOo", ".ooo."]);
      rows(put, 21, 9, ["..oo..", ".oOOo.", "oOOOoo", "oOOooo", "oooooo", ".ooOo.", "..oo.."]);
    }
    if (eyes === "sleepy") {
      rows(put, 12, 11, ["cccc", "dddd", "oOoo", ".oo."]);
      rows(put, 21, 11, ["ccccc", "ddddd", "oOooo", ".ooo."]);
    }
    more(put);
  });
const freckles = (put: Put) => {
  for (const [x, y] of [[28, 7], [31, 9], [30, 12], [33, 13], [26, 5]] as const) put(x, y, "c");
};

const layer = (part: string, x = 0, y = 0): Layer => ({ part, x: OX - PAD + x, y: OY - PAD + y });
const specks = (list: readonly Speck[]): Speck[] => list.map(([x, y, k]) => [OX + x, OY + y, k]);
const still = (layers: readonly Layer[], dots: readonly Speck[] = []): Anim => ({ loop: true, frames: [{ ms: 1000, layers, specks: specks(dots) } satisfies Frame] });

function turtle(id: string, name: string, palette: Record<string, string>, second: Record<string, string>, parts: Record<string, Part>, idle: Anim, blow: Anim): Character {
  return {
    id,
    boss: true,
    name,
    w: GOD_KING.w,
    h: GOD_KING.h,
    foot: GOD_KING.foot,
    palette: { ...COMMON, ...palette },
    halo: "#453c50",
    looks: { black: second, ...chromaLooks(({ cloth, trim }) => ({ 1: cloth[0], 2: cloth[1], 3: cloth[2], 4: cloth[3], t: trim[0], T: trim[1], u: trim[2], U: trim[3] })) },
    parts,
    anims: { idle, blow },
  };
}

// ---- 1. The castle turtle: his shell is a rook.

/** A rook of cut stone round x = `cx`, its crown's top at `top`: battlements, a neck, a wall that bulges as a shell does, a wide foot. */
function rook(put: Put, cx: number, top: number, foot: number, half: number) {
  const tall = foot - top;
  for (let y = top; y <= foot; y++) {
    const r = y - top;
    const wall = half - 2.5 + 1.6 * Math.sin((Math.PI * (r - 10)) / (tall - 14));
    const w = r < 9 ? half + 0.5 : r === 9 ? half - 0.5 : r > tall - 3 ? half + 1.5 : r > tall - 5 ? half : wall;
    for (let x = Math.ceil(cx - w); x < cx + w; x++) {
      const u = (x + 0.5 - cx) / w;
      // The battlements: gaps two wide between four teeth.
      const tooth = ((x - Math.ceil(cx - half - 0.5)) * 1.0) % 8;
      if (r < 5 && tooth >= 5) continue;
      const light = 0.86 - 0.42 * (u + 0.35) - (r === 9 || r === 10 ? 0.3 : 0) - (r > tall - 3 ? 0.04 : 0);
      let key = tone("1122233", Math.max(0, light));
      if (r === 0 || (r === 5 && tooth >= 5)) key = u < 0.5 ? "1" : "2";
      if (r === 8 || r === tall - 5) key = "3";
      // Courses of stone, each half a block on from the last.
      if (r > 10 && r < tall - 5) {
        const course = Math.floor((r - 11) / 6);
        const joint = (((x - Math.round(cx) + 60 + (course % 2) * 4) % 8) + 8) % 8 === 0;
        if ((r - 11) % 6 === 5 || (joint && Math.abs(x + 0.5 - cx) < w - 2)) key = u > 0.4 ? "4" : "3";
        else if ((r - 11) % 6 === 0 && u < 0.2) key = "1";
      }
      put(x, y, key);
    }
  }
}
const flag = (x: number, y: number) => (put: Put) => {
  for (let j = 0; j < 14; j++) put(x, y + j, "v"), put(x + 1, y + j, "W");
  rows(put, x + 2, y + 1, ["ttTTT.....", "tTTTTTTT..", "TTTTTTTTTu", "TTTTTTTu..", "TTTuu....."]);
};
const castle = {
  legs,
  legFar,
  tail,
  trunk: trunk("1122334", "3"),
  rook: paint((put) => {
    rook(put, 43, 10, 53, 14);
    // A tiny lit window, arched.
    rows(put, 47, 23, [".44.", "4YY4", "4yY4", "4Yg4", "4Yg4", "1111"]);
    // His banner on the wall, a pawn on it.
    rows(put, 45, 31, ["vvvvvvvvvv", ".tTTTTTTu.", ".tTTOOTTu.", ".tTTOOTTu.", ".tTTOOTTu.", ".tTOOOOTu.", ".tTTTTTTu.", ".tTTuuTTu.", ".tTu..TTu.", ".Tu....uu."]);
  }),
  flag: paint(flag(46, 0)),
  head: head("bright", freckles),
  // A wooden spoon, held up as the King holds his sword.
  armR: paint((put) => limb(put, [[18, 34, 3.6], [11, 39, 3.2], [7, 35, 3.6]], SKIN)),
  spoon: paint((put) => {
    for (let i = 0; i < 17; i++) put(8 - i * 0.28, 37 - i, "w"), put(9 - i * 0.28, 37 - i, "v");
    oval(put, 3, 17, 3.6, 4.6, "wwwWW", (_, __, u, v) => (Math.hypot(u - 0.05, v - 0.05) < 0.5 ? "W" : null));
  }),
  fist: paint((put) => rows(put, 5, 32, [".abb.", "abbbc", "bcbcc", ".ccd."])),
  armL: paint((put) => limb(put, [[37, 34, 3.6], [41, 41, 3.2], [37, 46, 3.5]], SKIN)),
  // Shut in: the rook on the ground, his gate down, his eyes at the slit.
  shut: paint((put) => {
    rook(put, 30, 16, 58, 18);
    rows(put, 20, 26, ["44444444444444444444", "4cbbbbbbbbbbbbbbbbc4", "4bboooobbbbbboooobb4", "4bboOOobbbbbboOOobb4", "4bboOoobbbbbboOoobb4", "4cbbbbbbbbbbbbbbbbc4", "11111111111111111111"]);
    for (let y = 38; y <= 58; y++)
      for (let x = 21; x <= 38; x++) {
        const arch = y >= 46 || ((x + 0.5 - 30) / 9) ** 2 + ((y - 46) / 8) ** 2 <= 1;
        if (!arch) continue;
        const edge = x === 21 || x === 38 || (y < 46 && ((x + 0.5 - 30) / 7.6) ** 2 + ((y - 46) / 6.8) ** 2 > 1);
        put(x, y, edge ? "4" : (x - 22) % 4 === 0 ? "v" : y === 44 || y === 53 ? ((x - 22) % 4 === 2 ? "M" : "N") : (x - 22) % 4 === 1 ? "w" : "W");
      }
  }),
  toes: paint((put) => (rows(put, 3, 54, ["..abbbbb", ".abbbbbb", "abbbbbbb", "abbbbbcc", "pqcpqcpc"]), rows(put, 49, 54, ["bbbbbc..", "bbbbbcc.", "bbbbbccc", "bbbbcccd", "pqcpqcpd"]))),
  flagBent: paint((put) => {
    for (let j = 0; j < 12; j++) put(33 + (11 - j) * 0.45, 5 + j, "v"), put(34 + (11 - j) * 0.45, 5 + j, "W");
    rows(put, 39, 5, ["tTTT......", "TTTTTTT...", "uTTTTTTTT.", ".uTTTTTu..", "..uuTu...."]);
  }),
  hit: paint((put) => rows(put, -5, 27, ["....Y....", "Y...Y...Y", ".Y.yyy.Y.", "..yyyyy..", "YYyyyyyYY", "..yyyyy..", ".Y.yyy.Y.", "Y...Y...Y", "....Y...."]), false),
  spoonOut: paint((put) => {
    for (let i = 0; i < 10; i++) put(47 + i * 0.7, 24 - i, "w"), put(48 + i * 0.7, 24 - i, "v");
    oval(put, 55, 12, 3.4, 4, "wwwWW");
  }),
};
export const TURTLE_CASTLE = turtle(
  "turtle-castle",
  "The castle turtle",
  { a: "#c9f28e", b: "#8fd45c", c: "#54a544", d: "#2f7038", e: "#24522f", h: "#ff9d8a", 1: "#fbf4e6", 2: "#d9cfc0", 3: "#a99d94", 4: "#6f6568", t: "#7fb8ff", T: "#3a7de6", u: "#2453a8", U: "#17346e" },
  { 1: "#7c86a6", 2: "#555e7e", 3: "#3a4160", 4: "#232840", t: "#ffe08a", T: "#f2b632", u: "#b97a1c", U: "#754812" },
  castle,
  still([layer("tail"), layer("flag"), layer("rook"), layer("legFar"), layer("trunk"), layer("legs"), layer("armL"), layer("head"), layer("armR"), layer("spoon"), layer("fist")]),
  still([layer("flagBent"), layer("toes"), layer("shut"), layer("hit")], [[4, 22, "2"], [5, 22, "3"], [1, 41, "2"], [2, 42, "3"], [8, 18, "1"], [7, 45, "3"]]),
);

// ---- 2. The racer.

const DIGITS = { 6: [".oo", "o..", "ooo", "o.o", "ooo"], 4: ["o.o", "o.o", "ooo", "..o", "..o"] } as const;
/** His number, the board's 64, in a white disc. */
const number = (put: Put, x: number, y: number) => {
  oval(put, x, y, 6.8, 6.8, "OOOOOSS");
  rows(put, N(x) - 4, N(y) - 3, DIGITS[6]);
  rows(put, N(x), N(y) - 3, DIGITS[4]);
};
const checks = (x: number, y: number) => ((Math.floor(x / 3) + Math.floor(y / 3)) % 2 ? "O" : "o");
/** A rocket lying down, its nose to the left, its bell to the right, a strap round it. */
const rocket = (x: number, y: number) => (put: Put) =>
  rows(put, x, y, [
    "...tmmmmTmmmmN..tT",
    "..tTmmMMTMMMMNmMTT",
    ".tTTMMMMTMMMMNMMn.",
    "tTTuMMMMTMMMMNMnn.",
    ".TuuMMnnunnnnNnnn.",
    "..uunnnnunnnnNnNuu",
    "...unnnnunnnnN..uU",
  ]);
const flame = (x: number, y: number) => (put: Put) => rows(put, x, y, ["yyYg...", "yyyYYg.", "yyYYggG", "yYYgg..", "YggG..."]);
const puff = (list: readonly (readonly [number, number, number])[]) => (put: Put) => {
  for (const [x, y, r] of list) oval(put, x, y, r, r, "sssSSz");
};
const LENSES = ["..WWWW...WWWWW..", ".WxxxxW.WxxxxxW.", "WxOOooxWxOOooxxW", "WxOoooxWxOooooxW", "vxooooXvxoooooXv", "vxxooXXvxxoooXXv", ".vXXXXv.vXXXXXv.", "..vvvv...vvvvv.."];
const goggles = (y: number) => (put: Put) => {
  // The strap round his head, then two big round lenses, his eyes wide behind them.
  for (let x = 24; x <= 37; x++) for (let j = 0; j < 3; j++) if (((x + 0.5 - 24) / 13) ** 2 + ((y + 2 + j + 0.5 - 15.5) / 11.2) ** 2 <= 1) put(x, y + 2 + j, j === 2 ? "v" : "W");
  rows(put, 10, y - 1, LENSES);
};
const racer = {
  legFar: paint((put) => {
    limb(put, [[36, 49, 5], [43, 52, 4.6], [48, 52, 4]], "bbccdd");
    rows(put, 48, 48, [".bbcc", "bbbcc", "bbbcq", "bbccd", "bbccq", ".bccd", "..cdq"]);
  }),
  legs,
  trunk: trunk("tTTTuu"),
  shell: paint((put) =>
    oval(put, 40, 33, 17, 18.5, "1222233", (x, y, u, v) => {
      const d = Math.hypot(u, v);
      if (d > 0.94) return u + v > 0.5 ? "u" : "T";
      return d > 0.7 && u > 0.1 ? checks(x, y) : null;
    }),
  ),
  number: paint((put) => number(put, 44, 29), false),
  top: paint(rocket(36, 7)),
  low: paint(rocket(36, 39)),
  fire: paint((put) => (flame(54, 8)(put), flame(54, 40)(put))),
  smoke: paint(puff([[59, 6, 2.6], [56, 3.2, 3], [60.5, 2.6, 2.2], [59.5, 36, 3], [60.5, 31, 2.4], [58, 47, 2.2]])),
  head: head("none", goggles(9)),
  armR: paint((put) => limb(put, [[16, 34, 3.6], [9, 37, 3.2], [5, 31, 3.8]], SKIN)),
  armL: paint((put) => limb(put, [[37, 34, 3.6], [40, 41, 3.3], [33, 44, 3.8]], SKIN)),
  // The finish line's flag, his to wave.
  pole: paint((put) => {
    for (let i = 0; i < 31; i++) put(5 - i * 0.12, 33 - i, "W"), put(6 - i * 0.12, 33 - i, "v");
  }),
  finish: paint((put) => {
    for (let x = 0; x < 9; x++) for (let y = 0; y < 9; y++) put(1 - x, 2 + y + [0, 0, 0, -1, -1, -1, 0, 0, 0][x]!, (Math.floor(x / 3) + Math.floor(y / 3)) % 2 ? "o" : y > 7 || x > 7 ? "S" : "O");
  }),
  fist: paint((put) => rows(put, 3, 28, [".abb.", "abbbc", "bcbcc", ".ccd."])),
  // Tucked in, only his goggles out of the hole, spinning; one rocket blown out.
  tucked: paint((put) =>
    oval(put, 32, 42, 24, 15.6, "1222233", (x, y, u, v) => {
      const d = Math.hypot(u, v);
      if (v > 0.62) return v > 0.8 ? "u" : "T";
      if (v > 0.32) return checks(x, y);
      return d > 1 ? "T" : null;
    }),
  ),
  numberIn: paint((put) => number(put, 36, 35), false),
  hole: paint((put) => oval(put, 15, 45, 11, 8.6, "ooooo", (_, __, u, v) => (u * u + v * v > 0.8 ? "u" : null))),
  peek: paint((put) => rows(put, 7, 42, ["..WWWW...WWWWW..", ".WxxxxW.WxxxxxW.", "WxoxxoxWxoxxxoxW", "WxxooxxWxxoooxxW", "vxoxxoXvxoxxxoXv", ".vXXXXv.vXXXXXv.", "..vvvv...vvvvv.."])),
  toes: paint((put) => (rows(put, 18, 55, [".abbbb.", "abbbbbc", "pcpcpcc"]), rows(put, 42, 55, [".bbbbc.", "bbbbbcc", "pcpcpcd"]))),
  dead: paint(rocket(28, 18)),
  soot: paint(puff([[49, 17, 3.4], [54, 13, 3], [50, 9, 2.4], [56, 8, 1.8]])),
  hit: castle.hit,
};
export const TURTLE_RACER = turtle(
  "turtle-racer",
  "The racer",
  { a: "#a6f5e2", b: "#4fcdbb", c: "#25939a", d: "#195f74", e: "#12465a", h: "#ff9db0", x: "#fff3b4", X: "#f2bd4a", 1: "#ffb066", 2: "#f9781f", 3: "#c24d14", 4: "#7a2c10", t: "#ffffff", T: "#dfe5ef", u: "#94a0b6", U: "#59637a" },
  { 1: "#a98bff", 2: "#6a3fd6", 3: "#452799", 4: "#28165f", t: "#f3ffb0", T: "#c3ec3c", u: "#7da41f", U: "#465f12" },
  racer,
  still([layer("smoke"), layer("fire"), layer("top"), layer("legFar"), layer("shell"), layer("number"), layer("low"), layer("trunk"), layer("legs"), layer("armL"), layer("head"), layer("armR"), layer("finish"), layer("pole"), layer("fist")]),
  still([layer("soot"), layer("dead"), layer("toes"), layer("tucked"), layer("numberIn"), layer("hole"), layer("peek"), layer("hit", 1, -1)]),
);

// ---- 3. The old camper.

/** His own shell: six-sided plates, each domed, a dark seam between. */
const plated = (put: Put, cx: number, cy: number, rx: number, ry: number) =>
  oval(put, cx, cy, rx, ry, "1122233", (x, y, u, v) => {
    if (u * u + v * v > 0.86) return u + v > 0.3 ? "4" : "3";
    let [best, next, bx, by] = [99, 99, 0, 0];
    for (let r = -3; r <= 3; r++)
      for (let c = -3; c <= 3; c++) {
        const [px, py] = [cx + c * 11 + (r & 1 ? 5.5 : 0), cy + r * 9.5];
        const d = Math.hypot(x + 0.5 - px, y + 0.5 - py);
        if (d < best) [next, best, bx, by] = [best, d, x + 0.5 - px, y + 0.5 - py];
        else if (d < next) next = d;
      }
    if (next - best < 1.5) return ball(u, v) > 0.5 ? "3" : "4";
    return tone("11222334", Math.max(0, Math.min(1, ball(u, v) - 0.045 * (bx + by))));
  });
const roll = (x: number, y: number) => (put: Put) => {
  for (let j = 0; j < 8; j++)
    for (let i = 0; i < 22; i++) {
      const strap = i === 6 || i === 7 || i === 15 || i === 16;
      put(x + i, y + j, strap ? (j < 4 ? "W" : "v") : i % 9 === 2 ? (j < 5 ? "p" : "q") : j < 2 ? "t" : j < 5 ? "T" : "u");
    }
};
/** Its end, a spiral. */
const rollEnd = (x: number, y: number) => (put: Put) => rows(put, x, y, ["..uuuu..", ".uttttu.", "utuuuutu", "ututtutu", "utuTuutu", "utuTTTTu", ".uuuuuu.", "..uuuu.."]);
/** A cream enamel teapot, its spout to the left. */
const teapot = (x: number, y: number) => (put: Put) =>
  rows(put, x, y, [".......NN.......", "......pqqr......", ".....uuuuuu.....", "p...pppqqqqr.rr.", "pq.ppppqqqqqr..r", ".qppppqqqqqqr..r", "..qpppqqqqqrrrr.", "...ppqqqqqrr....", "....rrrrrrr....."]);
const lantern = (x: number, y: number) => (put: Put) => rows(put, x, y, ["..NN..", ".N..N.", ".NnnN.", "NnMMnN", "NyYYgN", "NyyYgN", "NyyYgN", "NYYggN", "NnMMnN", ".NNNN."]);
const glow = (cx: number, cy: number, r: number) =>
  paint((put) => {
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r) put(cx + x, cy + y, x * x + y * y < (r * 0.62) ** 2 ? "L" : "l");
  }, false);
const camper = {
  legs,
  legFar,
  tail,
  trunk: trunk("223334"),
  shell: paint((put) => plated(put, 40, 37, 16.5, 17)),
  roll: paint(roll(35, 15)),
  rollEnd: paint(rollEnd(53, 15)),
  pot: paint(teapot(38, 6)),
  steam: paint(puff([[37.5, 6, 1.4], [35.5, 3.6, 1.7], [39, 2.4, 2.2]])),
  hook: paint((put) => rows(put, 53, 24, ["WWWWWWWv", "vvvvvvvv"])),
  lantern: paint(lantern(56, 26)),
  glow: glow(59, 31, 7),
  head: head("sleepy", (put) => {
    // Brows and a mustache gone white, wrinkles by his eye.
    rows(put, 9, 6, ["..OOOO", ".OOOOO", "OOO.SS", "O....."]);
    rows(put, 20, 6, [".OOOOO..", "OOOOOOO.", "SS..OOOO", "......SO"]);
    rows(put, 9, 19, ["...OOOOOOOO...", ".OOOOOSOOOOOO.", "OOOOOSSSOOOOOO", "OOOSS...SSOOOO", ".SS.......SSS."]);
    put(30, 14, "c"), put(31, 15, "c"), put(30, 16, "c");
  }),
  // A marshmallow on a long twig, toasted on one side; a tin mug of tea.
  twig: paint((put) => {
    for (let i = 0; i < 24; i++) put(9 - i * 0.3, 40 - i, i % 6 === 4 ? "v" : "W");
    put(5, 24, "W"), put(6, 23, "W");
  }),
  mallow: paint((put) => rows(put, -2, 9, [".OOOOO.", "OOOOOOS", "OOOOOSS", "OOOpqqq", "pqqwwWw", "qwWWWvW", ".WWvvv."])),
  fist: paint((put) => rows(put, 5, 34, [".abb.", "abbbc", "bcbcc", ".ccd."])),
  armR: paint((put) => limb(put, [[17, 34, 3.6], [11, 40, 3.2], [7, 37, 3.4]], SKIN)),
  mug: paint((put) => rows(put, 24, 37, ["mMMMMMn...", "MWWWWWnMM.", "mMMMMnn..M", "mMMMMnn..M", "mTTTTunMM.", "mMMMMnn...", ".MMMnn...."])),
  armL: paint((put) => limb(put, [[37, 35, 3.6], [40, 43, 3.3], [33, 45, 3.4]], SKIN)),
  // Pulled in, his lantern hung in the doorway, not quite woken; the teapot jumping.
  tucked: paint((put) => plated(put, 32, 42, 25, 16)),
  hole: paint((put) => oval(put, 16, 46.5, 13, 10, "ooooo", (_, __, u, v) => (u * u + v * v > 0.84 ? "3" : null))),
  face: paint((put) => {
    oval(put, 15, 47, 9.5, 7.6, "aabbbcc");
    rows(put, 7, 41, [".OOOOO...OOOOO.", "OOOSS.....SSOOO"]);
    rows(put, 8, 44, ["e...e...e...e", ".eee.....eee."]);
    rows(put, 8, 48, ["...OOOOOOOO...", ".OOOOOSSOOOOO.", "OOOOSS..SSOOOO", ".SS........SS."]);
  }),
  inner: paint(lantern(26, 41)),
  innerGlow: glow(29, 46, 8),
  toes: paint((put) => (rows(put, 24, 55, [".abbbb.", "abbbbbc", "pcpcpcc"]), rows(put, 44, 55, [".bbbbc.", "bbbbbcc", "pcpcpcd"]))),
  rollUp: paint(roll(24, 19)),
  rollEndUp: paint(rollEnd(42, 19)),
  potUp: paint(teapot(28, 5)),
  steamUp: paint(puff([[27, 3, 1.6], [25, 0, 2.1], [28, -4, 2.6], [33, -5, 1.8]])),
  hit: castle.hit,
};
export const TURTLE_CAMPER = turtle(
  "turtle-camper",
  "The old camper",
  { a: "#dfe3b4", b: "#b3bd80", c: "#7f8c58", d: "#535f3f", e: "#38402c", h: "#e0a184", l: "#ffd34d22", L: "#ffd34d44", 1: "#c98d62", 2: "#965a3a", 3: "#693a28", 4: "#40221b", t: "#ff9b7a", T: "#d9503f", u: "#9c2f35", U: "#5f1b28" },
  { 1: "#7fae9f", 2: "#4c7a70", 3: "#305450", 4: "#1b3336", t: "#ffe09a", T: "#e0a23c", u: "#a56a20", U: "#643c14" },
  camper,
  still([layer("tail"), layer("steam"), layer("pot"), layer("roll"), layer("rollEnd"), layer("hook"), layer("shell"), layer("glow"), layer("lantern"), layer("legFar"), layer("trunk"), layer("legs"), layer("mug"), layer("armL"), layer("head"), layer("twig"), layer("mallow"), layer("armR"), layer("fist")]),
  still([layer("steamUp"), layer("potUp"), layer("rollUp"), layer("rollEndUp"), layer("toes"), layer("tucked"), layer("hole"), layer("innerGlow"), layer("face"), layer("inner"), layer("hit", 1, -4)]),
);

export const TURTLES = [TURTLE_CASTLE, TURTLE_RACER, TURTLE_CAMPER] as const;
