/**
 * Bramble's boss crate, his boss token and two ideas for his clerk (pictures only: honey-kit.ts). The crate is the other homes' size (32 x 30,
 * standing on its counter), the token the other tokens' coin (40 x 40, Birdie's gold and navy), the clerks the other shopkeepers' height.
 */
import type { Character, Frame, Layer, Part } from "../../../packages/app/src/characters/sprite.ts";
import { groundShadow, paint, type Pt } from "../../../packages/app/src/town/houses/kit.ts";
import { TOKEN_BIRDIE } from "../../../packages/app/src/components/tokens/token-birdie.ts";
import { band, hexIn, honeyRuns, HONEY_PAL, type Placed } from "./honey-kit.ts";

const make = (id: string, name: string, w: number, h: number, foot: Pt, palette: Record<string, string>, frames: { ms: number; bits: Placed[] }[], halo?: string): Character => {
  const parts: Record<string, Part> = {};
  const out: Frame[] = frames.map(({ ms, bits }, f) => ({ ms, layers: bits.map((b, i): Layer => ((parts[`f${f}p${i}`] = b.part), { part: `f${f}p${i}`, x: b.at[0], y: b.at[1] })) }));
  return { id, name, w, h, foot, palette, parts, anims: { idle: { loop: true, frames: out } }, ...(halo ? { halo } : {}) };
};

// ---- The crate: honey-colored planks, two straps of his wand's blue, a lit cell of comb for its lock, honey oozing from under the lid, a dipper on top.
const crateBits = (ooze: number): Placed[] => {
  const box = paint(2, 11, 28, 16, (x, y) => {
    const j = y - 11;
    if (x < 5 || x > 26) return x === 2 || x === 27 ? "e" : x === 29 || x === 4 ? "b" : "c";
    if (j === 15) return "b";
    return j % 5 === 4 ? "b" : j % 5 === 0 ? "f" : (x * 5 + j * 3) % 17 === 0 ? "c" : x > 20 ? "d" : "e";
  });
  const lid = paint(1, 8, 30, 4, (x, y) => (y === 8 ? "f" : y === 11 ? "b" : x > 22 ? "c" : "d"));
  const strap = (sx: number) => paint(sx, 8, 3, 19, (x, y) => (y === 26 ? "F" : x === sx ? "I" : x === sx + 1 ? "G" : "F"), false);
  const lock = paint(11, 13, 10, 11, (x, y) => {
    const g = hexIn(x, y, 16, 18.5, 4.6);
    if (g <= 0) return null;
    return g < 1.3 ? (x + y < 34 ? "Y" : "2") : x + y < 33 ? "6" : x + y < 36 ? "4" : "3";
  });
  const honey = honeyRuns(2, 11, 28, 16, [[9.8, 11, 4 + ooze, 1.1], [23.5, 11, 7 - ooze, 1.2]], (x, y) => y === 11 && ((x > 7 && x < 13) || (x > 20 && x < 27)));
  const stick = paint(8, 3, 18, 6, (x, y) => {
    const c = 6.4 - (x - 8) * 0.06;
    if (x < 16) {
      const hw = x === 8 || x === 15 ? 1.4 : 2.6;
      return Math.abs(y + 0.5 - c) > hw ? null : (x - 8) % 2 ? "c" : y < c - 1 ? "f" : "e";
    }
    return Math.abs(y + 0.5 - c) < 1 ? (y < c - 0.4 ? "f" : "d") : null;
  });
  return [groundShadow(16, 27, 15, 2), box, strap(5), strap(24), lid, honey, lock, stick];
};
export const BRAMBLE_CRATE = make("shop-bramble-crate", "Bramble's shop: crate", 32, 30, [16, 28], HONEY_PAL, [{ ms: 700, bits: crateBits(0) }, { ms: 700, bits: crateBits(1) }, { ms: 700, bits: crateBits(2) }, { ms: 700, bits: crateBits(1) }]);

// ---- The token: the approved coin, his face on it, honey on his nose.
const C = 20;
const inside = (x: number, y: number) => Math.hypot(x + 0.5 - C, y + 0.5 - C) < 14.2;
const TOKEN_PAL: Record<string, string> = {
  ...TOKEN_BIRDIE.palette, k: "#1a0f08",
  a: "#50301a", b: "#754823", c: "#9a6530", d: "#bb8242", e: "#d7a35e", f: "#ebc48a", g: "#321d11", h: "#4a2d1a", i: "#653f25",
  w: "#fff8ea", n: "#1a100e", "1": "#8a4306", "2": "#c96f0a", "3": "#f0a011", "4": "#ffc832", "5": "#ffe98f", "6": "#fffbe6", F: "#17508f", G: "#2f86d8", I: "#9ad3ff",
};
const tuftEdge = (a: number) => 0.55 * Math.sin(a * 13) + 0.35 * Math.sin(a * 7 + 1);
const ear = (cx: number) => paint(cx - 5, 6, 10, 12, (x, y) => {
  const d = Math.hypot(x + 0.5 - cx, y + 0.5 - 12.5);
  if (d > 4.4 || !inside(x, y)) return null;
  return d < 2 ? "h" : x + y < cx + 10.5 ? "d" : "c";
});
const chest = paint(5, 27, 30, 8, (x, y) => (!inside(x, y) || ((x + 0.5 - C) / 13) ** 2 + ((y + 0.5 - 37) / 9) ** 2 > 1 ? null : (x * 3 + y * 5) % 7 === 0 ? "c" : x < 17 ? "d" : x > 25 ? "b" : "c"));
const head = paint(7, 8, 26, 24, (x, y) => {
  const dx = x + 0.5 - C;
  const dy = y + 0.5 - 20.5;
  const a = Math.atan2(dy, dx);
  if (!inside(x, y) || Math.hypot(dx / 10.6, dy / 9.6) > 1 + tuftEdge(a) * 0.06) return null;
  const l = 0.62 - 0.035 * dx - 0.045 * dy + ((x * 7 + y * 11) % 5 === 0 ? -0.16 : 0);
  return band(Math.max(0, Math.min(0.999, l)), "bcdef");
});
const muzzle = paint(13, 20, 14, 11, (x, y) => {
  const d = ((x + 0.5 - C) / 6) ** 2 + ((y + 0.5 - 25) / 4.7) ** 2;
  return d > 1 ? null : x + y < 43 ? "f" : x + y > 49 ? "d" : "e";
}, false);
const face = paint(10, 14, 20, 17, (x, y) => {
  const dx = Math.abs(x + 0.5 - C);
  if (y >= 21 && y <= 23 && dx < (y === 23 ? 1.2 : 2.6)) return y === 21 && x < 20 ? "w" : "n"; // his nose
  if (y === 24 && dx < 1) return "n";
  if ((y === 26 && dx > 0.6 && dx < 2.8) || (y === 25 && dx < 1)) return "g";
  return null;
}, false);
const eyesOf = (shut: boolean) => paint(12, 15, 16, 5, (x, y) => {
  const s = x < C ? x - 14 : 25 - x;
  if (shut) return y === 18 && s >= 0 && s <= 2 ? "g" : y === 17 && s === 1 ? "g" : null;
  if (y < 16 || y > 18 || s < 0 || s > 2 || ((s === 0 || s === 2) && y === 18)) return null;
  return y === 16 && (x === 14 || x === 23) ? "w" : "n";
}, false);
const smear = honeyRuns(11, 6, 14, 10, [[15.4, 10, 1.6, 1], [18.6, 10, 3.4, 1.1]], (x, y) => ((x + 0.5 - 17.6) / 5) ** 2 + ((y + 0.5 - 9.8) / 1.9) ** 2 < 1);
const disc: Placed = { part: TOKEN_BIRDIE.parts.disc!, at: [0, 0] };
const coin = (shut: boolean) => [disc, chest, ear(11), ear(29), head, muzzle, face, eyesOf(shut), smear];
export const BRAMBLE_TOKEN = make("token-bramble", "Bramble token", 40, 40, [20, 39], TOKEN_PAL, [{ ms: 1800, bits: coin(false) }, { ms: 150, bits: coin(true) }], TOKEN_BIRDIE.halo);

// ---- Clerk 1: a stout bumblebee in a blue bow tie and a counter apron, a dipper in hand. Facing our right, as every shopkeeper's drawn.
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
const beeBits = (up: number, shut: boolean): Placed[] => {
  const wing = (cx: number, cy: number, rx: number, ry: number) => oval(cx, cy, rx, ry, (nx, ny) => (nx + ny < -0.4 ? "v" : "V"));
  const y = up;
  return [
    groundShadow(28, 62, 14, 2.5),
    wing(12, 30 - y, 9, 12), wing(9, 43 - y, 7, 8),
    limb(24, 56, 23, 61, 1.8, "N", "M"), limb(33, 56, 34, 61, 1.8, "N", "M"),
    limb(23, 61, 26, 61, 1.5, "N", "M"), limb(34, 61, 37, 61, 1.5, "N", "M"),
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
    limb(20, 40 - y, 17, 47 - y, 1.7, "N", "M"), limb(38, 40 - y, 45, 39 - y, 1.7, "N", "M"),
    paint(41, 22 - y, 9, 21, (x, yy) => {
      const j = yy - (22 - y);
      const dx = x + 0.5 - 45.5;
      if (j < 11) {
        const hw = 3.8 * Math.sqrt(Math.max(0, 1 - ((j - 5) / 6.4) ** 2));
        return Math.abs(dx) > hw ? null : j < 4 ? (dx < 0 ? "5" : "3") : j % 2 ? "c" : dx < 0 ? "f" : "e";
      }
      return Math.abs(dx) < 1.1 ? (dx < 0 ? "f" : "d") : null;
    }),
  ];
};
export const CLERK_BEE = make("sidekick-bramble-bee", "Clerk idea 1: a bee in a bow tie", 56, 66, [28, 62], BEE_PAL, [{ ms: 420, bits: beeBits(0, false) }, { ms: 420, bits: beeBits(1, false) }, { ms: 420, bits: beeBits(0, false) }, { ms: 160, bits: beeBits(1, true) }]);

// ---- Clerk 2: a honey badger in shirt sleeves, a green visor and a honey-gold apron, a jar under his arm, not impressed.
const BADGER_PAL: Record<string, string> = { ...HONEY_PAL, k: "#0e0d12", N: "#24222b", M: "#3b3845", L: "#57536a", H: "#f1eee6", D: "#cfcac0", E: "#a39d95", q: "#2f7d57", Q: "#1e5a3e", r: "#5fb487", t: "#ffc832", T: "#e8cc95" };
const badgerBits = (up: number, shut: boolean): Placed[] => {
  const y = up;
  return [
    groundShadow(27, 62, 15, 2.5),
    limb(13, 52, 6, 48, 2.8, "N", "D"), limb(6, 48, 4, 43, 2.2, "D", "H"),
    oval(21, 60, 5.5, 2.6, (nx) => (nx > 0.5 ? "M" : "N")), oval(33, 60, 5.5, 2.6, (nx) => (nx > 0.5 ? "M" : "N")),
    oval(26, 47 - y, 13, 14, (nx, ny) => (nx < -0.52 ? (nx + ny < -0.7 ? "H" : "D") : nx < -0.42 ? "E" : ny > 0.4 && nx > 0.4 ? "N" : "M")),
    paint(21, 37 - y, 20, 23, (x, yy) => {
      const j = yy - (37 - y);
      const dx = x + 0.5 - 31.5;
      if (Math.hypot((x + 0.5 - 26) / 13, (yy + 0.5 - 47 + y) / 14) > 1) return null;
      if (j < 6 ? Math.abs(dx) > 5 : Math.abs(dx) > 8.5) return null;
      if (j === 6 && Math.abs(dx) > 5) return "5";
      if (j === 13 && Math.abs(dx) < 5) return "2"; // its pocket
      return dx > 4.5 ? "2" : dx < -4 || j === 0 ? "4" : "3";
    }),
    oval(28, 22 - y, 13, 11.5, (nx, ny) => (ny < -0.2 - nx * 0.12 ? (nx + ny < -0.8 ? "H" : nx > 0.45 ? "E" : "D") : nx < -0.75 ? "D" : nx + ny > 0.75 ? "N" : "M")),
    oval(17, 21 - y, 3.2, 3.6, (nx, ny) => (nx + ny < 0 ? "L" : "N")),
    oval(38, 27 - y, 6.6, 4.8, (nx, ny) => (ny < -0.3 ? "L" : ny > 0.6 ? "N" : "M")),
    oval(43.5, 24.5 - y, 2.4, 1.9, (nx, ny) => (nx + ny < -0.5 ? "D" : "k")),
    paint(16, 10 - y, 32, 7, (x, yy) => {
      const j = yy - (10 - y);
      if (j < 3) return x >= 16 && x <= 39 - (2 - j) ? (j === 0 ? "r" : "q") : null; // the visor's band and its bill
      return x >= 32 && x <= 47 - (j - 3) * 2 && j <= 5 ? (j === 3 ? "r" : j === 4 ? "q" : "Q") : null;
    }),
    paint(29, 18 - y, 17, 14, (x, yy) => {
      const j = yy - (18 - y);
      if (j === 2 && x >= 31 && x <= 35) return "k"; // a heavy lid
      if (!shut && j >= 3 && j <= 5 && x >= 32 && x <= 34) return x === 32 && j === 3 ? "H" : "t";
      if (j === 4 && x === 34 && !shut) return "k";
      if (shut && j === 4 && x >= 31 && x <= 35) return "k";
      if (j === 11 && x >= 35 && x <= 41) return "k"; // his mouth: a straight line
      return null;
    }, false),
    limb(20, 40 - y, 19, 51 - y, 3, "N", "D"), limb(19, 51 - y, 25, 53 - y, 2.7, "N", "M"),
    limb(37, 40 - y, 42, 46 - y, 2.8, "N", "M"),
    paint(36, 41 - y, 15, 15, (x, yy) => {
      const i = x - 36;
      const j = yy - (41 - y);
      if (j < 3) return i < 1 || i > 13 ? null : (i >> 1) % 2 ? "I" : j === 2 ? "F" : "G";
      if ((j === 3 || j === 14) && (i < 1 || i > 13)) return null;
      return i === 2 && j > 4 && j < 12 ? "6" : j === 3 ? "C" : i > 11 ? "2" : i > 7 ? "3" : "4";
    }),
    limb(42, 48 - y, 41, 50 - y, 2.4, "N", "M"),
  ];
};
export const CLERK_BADGER = make("sidekick-bramble-badger", "Clerk idea 2: a honey badger in an apron", 56, 66, [28, 62], BADGER_PAL, [{ ms: 700, bits: badgerBits(0, false) }, { ms: 700, bits: badgerBits(1, false) }, { ms: 700, bits: badgerBits(0, false) }, { ms: 160, bits: badgerBits(1, true) }]);
