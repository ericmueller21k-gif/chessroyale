/** Santa's looks in Rush: a present for one of his pieces, and his sleigh flying over with three more, each in a present. */
import { canvas, ellipse, line, poly, toGrid } from "../../characters/paint.ts";
import { dice, easeOut, part, put, RIM, rowsCell, SIDE } from "./stamps.ts";
import type { At, Fx, Look } from "./types.ts";

/** His own colors (characters/santa.ts): red cloth, gold, green paper, snow; and the deer's coat. */
const PALETTE = {
  k: "#2b1a24", R: "#f4594c", r: "#d62b30", d: "#aa1b28", D: "#7d1322", W: "#ffffff", w: "#f0f4f9", q: "#a5b3c9",
  g: "#f7c945", G: "#bf8a1f", h: "#fff0b8", V: "#7fd79b", v: "#3fae6a", y: "#267a48",
  a: "#6b4224", b: "#93613a", c: "#bd8a5a", e: "#ecd6b4", n: "#ff3b2f",
};
const colors = (side: 0 | 1) => ({ ...PALETTE, ...SIDE[side] });
/** The sleigh and its deer are drawn at this many pixels a square. */
const FINE = 58;

const gift = (side: 0 | 1, open: boolean) => rowsCell(`gift|${side}|${open}`, () => {
  const box = ["VVVVVVVgGvvvvvv", "VvvvvvvgGvvvvvy", "VvvvvvvgGvvvvvy", "ggggggggGgggggG", "VvvvvvvgGvvvvvy", "VvvvvvvgGvvvvyy", "VvvvvvvgGvvvyyy", "vyyyyyyGGyyyyyy"];
  return open ? ["aDDDDDDDDDDDDDa", ...box.slice(1)] : ["...hg...hg.....", "..g..ggg..g....", "...gg.g.gg.....", "VVVVVVVgGvvvvvvv".slice(0, 15), "yyyyyyyGGyyyyyy", ...box];
}, colors(side), [7, open ? 8 : 13], true, RIM[side]);
const lid = () => rowsCell("giftlid", () => ["...hg..gh......", "....gggg.......", "VVVVVVVgGvvvvvv", "yyyyyyyGGyyyyyy"], PALETTE, [7, 2]);

/** What was in it: a wind-up key, a shield, a boot with a wing. */
const INSIDE = {
  wind: ["..hhh...hhh..", ".hgggg.ggggG.", "hgg.ggggg.ggG", "hg...ggg...gG", "hgg.ggggg.ggG", ".hgggg.ggggG.", "..GGG.g.GGG..", ".....hgG.....", ".....hgG.....", ".....hgG.....", "....hgggG....", "....GGGGG...."],
  shield: ["WttttttttttS", "WtSSSSSSSSsS", "WtSSSggSSSsS", "WtSSSggSSSsS", "WtSggggggSsS", "WtSggggggSsS", "WtSSSggSSSsS", ".WtSSggSSsS.", ".WtSSSSSSsS.", "..WtSSSSsS..", "...WtSSsS...", "....SssS...."],
  speed: ["W.....rrrrr..", "WW....RrrrD..", ".WWW..RrrrD..", "WWWWW.RrrrD..", ".WWWWWRrrrD..", "..WWWqRrrrD..", "...qqqRrrrrr.", "......Rrrrrrr", "......RrrrrrD", "......ggggggg", ".....GGGGGGGG"],
} as const;
type Kind = keyof typeof INSIDE;
const icon = (kind: Kind, side: 0 | 1) => rowsCell(`inside|${kind}|${side}`, () => INSIDE[kind], colors(side), [6, 6], true, "#fffbe8");
const flake = (n: number) => rowsCell(`flake|${n}`, () => [["w"], [".W.", "WWW", ".W."], ["W.W", ".w.", "W.W"], ["g"], [".h.", "hWh", ".h."]][n]!, PALETTE, [1, 1], false);

/** A pop of snow and glitter. */
function pop(fx: Fx, p: At, t: number, many: number): void {
  if (t <= 0 || t >= 1) return;
  for (let i = 0; i < many; i++) {
    const a = (i / many) * Math.PI * 2 + dice(i, fx.seed);
    put(fx, flake(i % 5), p.x + Math.cos(a) * 0.62 * easeOut(t) * fx.sq, p.y + (Math.sin(a) * 0.5 * easeOut(t) + t * t * 0.25) * fx.sq, { size: 1.6, alpha: 2 - 2 * t });
  }
}

/** The present flies over, opens on the piece, and what's in it goes into the piece. */
const present = (kind: Kind): Look => ({
  touch: {
    ms: 760,
    draw(fx, from, to) {
      const { sq, ms, side } = fx;
      for (const p of to) {
        const t = part(ms, 0, 240);
        const top = p.y - 0.3 * sq;
        if (t < 1) {
          put(fx, gift(side, false), from.x + (p.x - from.x) * t, from.y - 0.5 * sq * (1 - t) + (top - from.y) * t - Math.sin(t * Math.PI) * 0.9 * sq, { turn: Math.sin(t * Math.PI) * 0.5 * (p.x < from.x ? -1 : 1) });
          continue;
        }
        const open = part(ms, 240, 520);
        if (open < 1) {
          put(fx, lid(), p.x + open * 0.5 * sq, top - (0.3 + Math.sin(open * Math.PI * 0.8) * 0.6) * sq, { turn: open * 3, alpha: 2 - 2 * open });
          put(fx, gift(side, true), p.x, top, { alpha: 2.5 - 2.5 * open });
        }
        pop(fx, { x: p.x, y: top - 0.2 * sq }, open, 12);
        const rise = easeOut(part(ms, 250, 430));
        const into = part(ms, 560, 760);
        put(fx, icon(kind, side), p.x, top - (0.25 + 0.45 * rise - 0.75 * into * into) * sq, { size: 1.35 * rise * (1 - into * 0.6), alpha: 1.6 - 1.6 * into });
      }
    },
  },
});

/** His sleigh from the side, going right: a red hull with a gold rail, its runner in the side's color. */
const hull = (side: 0 | 1) => rowsCell(`sleigh|${side}`, () => {
  const cv = canvas(94, 46);
  const body = [[3, 6], [9, 2], [16, 5], [19, 16], [60, 16], [67, 12], [71, 4], [78, 1], [84, 6], [82, 20], [73, 33], [15, 33], [6, 23]] as const;
  poly(cv, body, "r");
  for (let y = 0; y < 34; y++) for (let x = 0; x < 94; x++) if (cv[y]![x] === "r") cv[y]![x] = y > 28 ? "D" : y > 23 ? "d" : y < 19 && x > 18 && x < 62 ? "R" : "r";
  for (const [x0, y0, x1, y1] of [[4, 6, 9, 3], [9, 3, 15, 6], [15, 6, 19, 17], [19, 17, 60, 17], [60, 17, 68, 12], [68, 12, 72, 5], [72, 5, 78, 2], [78, 2, 83, 7]] as const) line(cv, x0, y0, x1, y1, "g"), line(cv, x0, y0 + 1, x1, y1 + 1, "G");
  // A gold star on its side, as on his buckle.
  ["...g...", "...h...", "ggghggg", ".ghhhg.", "..ghg..", ".gg.gg.", ".g...g."].forEach((row, y) => [...row].forEach((c, x) => c !== "." && (cv[20 + y]![38 + x] = c)));
  for (const x of [22, 60]) for (let y = 33; y < 41; y++) for (let i = 0; i < 3; i++) cv[y]![x + i] = i ? "G" : "g";
  for (const [x0, y0, x1, y1] of [[4, 41, 78, 41], [78, 41, 87, 36], [87, 36, 90, 28], [90, 28, 86, 24]] as const) line(cv, x0, y0, x1, y1, "t"), line(cv, x0, y0 + 1, x1, y1 + 1, "S"), line(cv, x0, y0 + 2, x1, y1 + 2, "s");
  return toGrid(cv) as string[];
}, colors(side), [45, 44], true, RIM[side]);
/** A reindeer at a gallop, going right, its legs gathered or stretched. The first one has the red nose. */
const deer = (side: 0 | 1, stretched: boolean, first: boolean) => rowsCell(`deer|${side}|${stretched}|${first}`, () => {
  const cv = canvas(52, 50);
  const legs = stretched ? [[13, 32, 4, 41], [16, 33, 8, 44], [29, 32, 39, 41], [31, 31, 43, 38]] : [[14, 32, 18, 42], [16, 33, 22, 44], [29, 33, 24, 42], [31, 32, 29, 44]];
  legs.forEach(([x0, y0, x1, y1], i) => {
    for (const n of [0, 1, 2]) line(cv, x0! + n, y0!, x1! + n, y1!, i % 2 ? "b" : "a");
    for (let n = 0; n < 3; n++) for (let m = 0; m < 2; m++) cv[y1! + m]![x1! + n] = "k";
  });
  ellipse(cv, 22, 27, 13, 7.5, "b");
  ellipse(cv, 21, 25, 11, 4.5, "c");
  poly(cv, [[28, 24], [36, 13], [42, 17], [35, 31]], "b");
  ellipse(cv, 40, 14, 6, 4.6, "b");
  ellipse(cv, 45, 16, 4.6, 3, "c");
  ellipse(cv, 10, 22, 2.6, 2.2, "W");
  poly(cv, [[32, 9], [36, 9], [37, 13]], "c");
  for (const [x0, y0, x1, y1] of [[38, 10, 34, 2], [36, 6, 30, 4], [40, 9, 43, 1], [42, 5, 47, 4]] as const) line(cv, x0, y0, x1, y1, "e"), line(cv, x0 + 1, y0, x1 + 1, y1, "e");
  cv[13]![41] = cv[14]![41] = "k";
  ellipse(cv, 49, 15, 1.9, 1.9, first ? "n" : "k");
  // Its harness, in the side's color, with a bell.
  for (const n of [0, 1, 2]) line(cv, 25 + n, 20, 27 + n, 34, n === 1 ? "S" : "s"), line(cv, 32 + n, 20, 38 + n, 26, n === 1 ? "S" : "s");
  ellipse(cv, 38, 27, 2, 2, "g");
  return toGrid(cv) as string[];
}, colors(side), [26, 25], true, RIM[side]);

/** Each of the three stands in a big present that opens round it, as the sleigh flies over. (He stays where he stands: there's one of him.) */
function sleigh(fx: Fx, _: At, to: readonly At[]): void {
  const { ctx: g, sq, ms, side, up } = fx;
  if (!to.length) return;
  for (const [i, p] of to.entries()) {
    const start = 220 + i * 110;
    const foot = p.y + 0.4 * sq;
    const lands = Math.sin(part(ms, 0, 160) * Math.PI) * 0.16;
    const open = part(ms, start, start + 330);
    if (!open) put(fx, gift(side, false), p.x, foot, { size: 2.6, sx: 1 + lands, sy: 1 - lands + 0.08 * Math.sin(part(ms, start - 90, start) * Math.PI) });
    else if (open < 1) {
      put(fx, lid(), p.x + open * 0.7 * sq * (i % 2 ? 1 : -1), foot - (0.9 + Math.sin(open * Math.PI * 0.8) * 0.8) * sq, { size: 2.6, turn: open * 4, alpha: 2 - 2 * open });
      put(fx, gift(side, true), p.x, foot, { size: 2.6, sy: 1 - open * 0.7, alpha: 1.8 - 2.6 * open });
    }
    pop(fx, p, open, 16);
  }
  const [lo, hi] = [Math.min(...to.map((p) => p.x)), Math.max(...to.map((p) => p.x))];
  const mid = to.reduce((n, p) => n + p.y, 0) / to.length;
  const t = part(ms, 0, 1150);
  const way = up;
  const x = (lo + hi) / 2 + way * (t - 0.42) * (hi - lo + 13 * sq);
  const y = mid - (0.95 + Math.sin(t * Math.PI) * 0.35) * sq;
  const s = sq / FINE;
  const step = Math.floor(ms / 110) % 2 === 0;
  // Snow off the runner.
  for (let i = 0; i < 10; i++) put(fx, flake(i % 3), x - way * (60 + i * 13) * s, y + (24 + 10 * Math.sin(i * 2 + ms / 90)) * s, { size: 1.5, alpha: 1 - i / 10 });
  // The reins, from its rail to the first deer.
  g.strokeStyle = PALETTE.a;
  g.lineWidth = Math.max(1, 1.5 * s);
  g.beginPath();
  g.moveTo(x + way * 34 * s, y - 6 * s);
  g.lineTo(x + way * 74 * s, y - 2 * s);
  g.lineTo(x + way * 126 * s, y - 6 * s);
  g.stroke();
  put(fx, deer(side, !step, true), x + way * 126 * s, y - 2 * s + (step ? 2 : 0) * s, { sx: way }, FINE);
  put(fx, deer(side, step, false), x + way * 74 * s, y + (step ? 0 : 2) * s, { sx: way }, FINE);
  // What's left of the load.
  for (const [dx, dy, size] of [[-12, -2, 1.3], [16, -1, 1.2], [3, -13, 1.2], [-20, 6, 1.1], [4, 5, 1.5], [22, 7, 1.1]] as const) put(fx, gift(side, false), x + way * dx * s, y + (dy + (step ? 1 : 0)) * s, { size }, FINE);
  put(fx, hull(side), x, y + 32 * s, { sx: way }, FINE);
}

/** His own drawing's animations for each. */
export const CAST = { passive: "capture", ult: "victory" };
export const LOOKS: Record<string, Look> = {
  "present-wind": present("wind"),
  "present-shield": present("shield"),
  "present-speed": present("speed"),
  send: { touch: { ms: 1150, draw: sleigh } },
};
