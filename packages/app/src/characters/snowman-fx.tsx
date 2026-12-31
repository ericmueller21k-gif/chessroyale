/**
 * The Abominable Snowman's effects on the board (champion-fx.tsx): one big snowball for Play move, arcing through the air and bursting on
 * the square, and three for a strike, each bigger than the last, the third burying the boss's king in a drift. Pixel art like the rest of
 * him; his snow is white in every chroma (snowman.ts).
 */
import type { ChampionFx, FxAt } from "./champion-fx.tsx";
import { inEllipse, canvas, shade, type Canvas } from "./paint.ts";

/** A picture as one SVG path per color, a unit a pixel, its middle at (0, 0). */
type Art = readonly (readonly [key: string, d: string])[];
function art(cells: Canvas): Art {
  const [w, h] = [cells[0]!.length, cells.length];
  const paths = new Map<string, string>();
  // Each color in as few boxes as it takes: a run along the row, then down while the rows below have the same run.
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const k = cells[y]![x]!;
      if (k === ".") continue;
      let x2 = x;
      while (cells[y]![x2] === k) x2++;
      let y2 = y + 1;
      while (y2 < h && cells[y2]!.slice(x, x2).every((c) => c === k)) y2++;
      for (let v = y; v < y2; v++) cells[v]!.fill(".", x, x2);
      paths.set(k, `${paths.get(k) ?? ""}M${x - w / 2} ${y - h / 2}h${x2 - x}v${y2 - y}h${x - x2}z`);
    }
  return [...paths];
}
const hash = (a: number, b: number) => {
  let h = Math.imul(a + 7, 374761393) ^ Math.imul(b + 13, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** A round of snow with an outline, `r` pixels to its edge; `lobes`: how far its edge runs in and out (0: a ball). */
function paint(r: number, lobes: number): Art {
  const n = 2 * r + 3;
  const c = n / 2;
  const cv = canvas(n, n);
  const inside = (x: number, y: number) => {
    const [dx, dy] = [x + 0.5 - c, y + 0.5 - c];
    const turn = Math.floor(((Math.atan2(dy, dx) + Math.PI) / (2 * Math.PI)) * 13) % 13;
    return Math.hypot(dx, dy) <= r - lobes * hash(turn, r);
  };
  shade(cv, lobes ? inside : inEllipse(c, c, r, r), "OooNNnn", (x, y) => 0.62 - (0.36 * (x + 0.5 - c)) / r - (0.46 * (y + 0.5 - c)) / r + (hash(x >> 1, (y >> 1) + r) - 0.5) * 0.18);
  const full = cv.map((row) => row.map((k) => k !== "."));
  cv.forEach((row, y) => row.forEach((k, x) => k === "." && (full[y]![x - 1] || full[y]![x + 1] || full[y - 1]?.[x] || full[y + 1]?.[x]) && (row[x] = "k")));
  return art(cv);
}
/** Made when first drawn. */
const made = new Map<string, Art>();
const draw = (r: number, lobes: number, colors: FxAt["colors"]) => {
  const key = `${r}:${lobes}`;
  let a = made.get(key);
  if (!a) made.set(key, (a = paint(r, lobes)));
  return a.map(([k, d]) => <path key={k} d={d} fill={colors[k]} />);
};

const fade = (t: number, from: number, to: number) => Math.max(0, Math.min(1, (to - t) / (to - from)));
/** Clumps thrown out from the middle, `far` of the way (0 to 1) to `r`, sinking as they go: squares on the pixel grid; none off the board. */
const clumps = (n: number, r: number, far: number, size: number, turn: number, keys: string, { at, u, board, colors }: FxAt) =>
  Array.from({ length: n }, (_, i) => {
    const angle = ((i + turn) / n) * 2 * Math.PI;
    const d = r * far * (0.6 + 0.4 * hash(i, n));
    const s = i % 3 ? size : size * 1.6;
    const [x, y] = [Math.cos(angle) * d - s / 2, Math.min(r - s, Math.sin(angle) * d - s / 2 + 12 * far * far)];
    const inside = (v: number, middle: number, edge: number) => middle + v * u >= edge && middle + (v + s) * u <= edge + 800 * u;
    if (board && !(inside(x, at.x, board.x) && inside(y, at.y, board.y))) return null;
    return <rect key={i} x={x} y={y} width={s} height={s} fill={colors[keys[i % keys.length]!]} />;
  });

/** When Play move's snowball lands: the piece moves at 350. */
const LANDS_AT = 200;
/** A strike's three: how big each is (its pixels, and how many hundredths of a square one is), and where on the king it lands. */
const HURLED = [
  { r: 7, px: 4.2, x: -12, y: -14 },
  { r: 8, px: 4.4, x: 13, y: -4 },
  { r: 9, px: 5.4, x: 0, y: 2 },
] as const;

export const SNOWMAN_FX: ChampionFx = {
  move: (fx) => {
    const { t, from, at, u, colors, flight } = fx;
    if (t < LANDS_AT) {
      if (!flight) return null;
      const k = t / LANDS_AT;
      const lift = Math.sin(k * Math.PI) * 12 * u;
      return (
        <g transform={`translate(${from.x + (at.x - from.x) * k} ${from.y + (at.y - from.y) * k - lift}) scale(${4.2 * u})`} shape-rendering="crispEdges">
          {draw(7, 0, colors)}
        </g>
      );
    }
    const a = t - LANDS_AT;
    return (
      <g transform={`translate(${at.x} ${at.y}) scale(${u})`} opacity={fade(a, 120, 235)} shape-rendering="crispEdges">
        {clumps(14, 82, Math.min(1, 0.4 + a / 190), 7, 0.3, "nNnoI", fx)}
        <g transform={`scale(${4.6 * Math.min(1, 0.7 + a / 100)} ${4.6 * Math.min(1, 0.55 + a / 90)})`}>{draw(8, 4, colors)}</g>
      </g>
    );
  },
  strike: (fx) => {
    const { t, i, from, at, u, colors, flight } = fx;
    const { r, px, x, y } = HURLED[i]!;
    if (t < 0) {
      if (!flight) return null;
      // Its last stretch, along the line from him.
      const far = Math.hypot(from.x - at.x, from.y - at.y) || 1;
      const back = Math.min(far, 38 * u) * (-t / 60);
      return (
        <g transform={`translate(${at.x + ((from.x - at.x) / far) * back + x * u * 0.5} ${at.y + ((from.y - at.y) / far) * back + y * u * 0.5}) scale(${px * u})`} opacity={0.7 + (t + 60) / 200} shape-rendering="crispEdges">
          {draw(r, 0, colors)}
        </g>
      );
    }
    // It bursts flat and wide, throws its clumps out, and slides off.
    const flat = Math.max(0, 1 - t / 80);
    const big = i === 2;
    const slide = Math.max(0, t - 140) / (big ? 16 : 11);
    return (
      <g transform={`translate(${at.x} ${at.y}) scale(${u})`} shape-rendering="crispEdges">
        <g opacity={fade(t, 150, 370)}>{clumps(big ? 22 : 14, big ? 92 : 80, Math.min(1, 0.4 + t / 230), big ? 8 : 7, i * 0.37, big ? "nNInoI" : "nNnoI", fx)}</g>
        <g transform={`translate(${x} ${y + slide}) scale(${px * (1 + 0.22 * flat)} ${px * (1 - 0.24 * flat)})`} opacity={fade(t, big ? 210 : 150, big ? 360 : 300)}>
          {draw(r, big ? 3 : 5, colors)}
        </g>
      </g>
    );
  },
};
