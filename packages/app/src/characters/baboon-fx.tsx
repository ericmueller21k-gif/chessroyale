/**
 * The Baboon's effects on the board (champion-fx.tsx): a banana hurled end over end that splats on the square for Play move, and for a
 * strike his own fists, big as the square, pounding the boss's king: one, the other, then both. Pixel art like the rest of him, in his
 * palette's colors, so a chroma's fur is on his wrists.
 */
import type { ChampionFx, FxAt } from "./champion-fx.tsx";

/** A picture as one SVG path per color, a unit a pixel, its middle at (0, 0). Made when first drawn. */
type Art = readonly (readonly [key: string, d: string])[];
const made = new Map<readonly string[], Art>();
function art(grid: readonly string[]): Art {
  let a = made.get(grid);
  if (a) return a;
  const cells = grid.map((row) => [...row]);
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
  a = [...paths];
  made.set(grid, a);
  return a;
}
const draw = (grid: readonly string[], colors: FxAt["colors"]) => art(grid).map(([k, d]) => <path key={k} d={d} fill={colors[k]} />);

const BANANA = [
  "..........kk.",
  ".........kNk.",
  ".........kyk.",
  "kk......kyYk.",
  "kyk....kyyYk.",
  "kyykkkkyyYk..",
  ".kyyyyyyYYk..",
  "..kYyyYYYk...",
  "...kkkkkk....",
];
/** Its peel, flat on the square: four flaps and the mush. */
const SPLAT = [
  "....kk.......kk.",
  "...kyyk.....kyyk",
  "...kyyyk.kkkyyYk",
  "....kyyykmmyyYk.",
  ".kkk.kymmmmyYk..",
  "kyyykkmmgmmmk...",
  "kYyyyymmmmmMkkk.",
  ".kkYYymmmmMyyyyk",
  "....kkYMMMkYYyyk",
  "...kyyYkkk..kkk.",
  "..kyyYk.........",
  "..kYYk..........",
  "...kk...........",
];
/** His right fist from the front, knuckles down: his fur over the back of his hand, his bare fingers curled under it. */
const FIST = [
  "....kkkkkkkk....",
  "...kaaabbbbck...",
  "..kkabbbbbbckk..",
  "..kaabbbbbbcck..",
  ".kaaabbbbbbbcck.",
  "kaaabbbbbbbbccck",
  "kaabbbbbbbbbccdk",
  "kbbkbbbkbbbkccdk",
  "kpppkpppkpppkPPk",
  "kpPPkpPPkpPPkPQk",
  "kpPPkpPPkpPPkPQk",
  "kPPQkPPQkPPQkQQk",
  ".kkk.kkk.kkk.kk.",
];
/** A jagged burst about the middle, `r` across its points: behind a blow as it lands. */
const burst = (r: number, turn: number) => Array.from({ length: 20 }, (_, i) => `${Math.cos((i / 10) * Math.PI + turn) * r * (i % 2 ? 0.6 : 1)},${Math.sin((i / 10) * Math.PI + turn) * r * (i % 2 ? 0.6 : 1)}`).join(" ");
const fade = (t: number, from: number, to: number) => Math.max(0, Math.min(1, (to - t) / (to - from)));
/** Bits thrown out from the middle, `far` of the way (0 to 1) to `r`: squares on the pixel grid, `size` across; none off the board. */
const bits = (n: number, r: number, far: number, size: number, turn: number, keys: string, { at, u, board, colors }: FxAt) =>
  Array.from({ length: n }, (_, i) => {
    const angle = ((i + turn) / n) * 2 * Math.PI;
    const d = r * far * (i % 2 ? 0.72 : 1);
    const [x, y] = [Math.cos(angle) * d - size / 2, Math.sin(angle) * d - size / 2];
    const inside = (v: number, middle: number, edge: number) => middle + v * u >= edge && middle + (v + size) * u <= edge + 800 * u;
    if (board && !(inside(x, at.x, board.x) && inside(y, at.y, board.y))) return null;
    return <rect key={i} x={x} y={y} width={size} height={size} fill={colors[keys[i % keys.length]!]} />;
  });

/** When the banana lands: the piece moves at 350. */
const SPLAT_AT = 200;
/** Each pound: one fist, the other, then both. `x` in hundredths of a square, `tilt` in degrees. */
const FISTS = [[{ x: -10, tilt: 14, flip: 1 }], [{ x: 10, tilt: -14, flip: -1 }], [{ x: -26, tilt: 8, flip: 1 }, { x: 26, tilt: -8, flip: -1 }]] as const;

export const BABOON_FX: ChampionFx = {
  move: (fx) => {
    const { t, from, at, u, colors, flight } = fx;
    if (t < SPLAT_AT) {
      if (!flight) return null;
      const k = t / SPLAT_AT;
      const lift = Math.sin(k * Math.PI) * 12 * u;
      return (
        <g transform={`translate(${from.x + (at.x - from.x) * k} ${from.y + (at.y - from.y) * k - lift}) rotate(${-(t * 2.7)}) scale(${4.2 * u})`} shape-rendering="crispEdges">
          {draw(BANANA, colors)}
        </g>
      );
    }
    const a = t - SPLAT_AT;
    return (
      <g transform={`translate(${at.x} ${at.y})`} opacity={fade(a, 120, 235)} shape-rendering="crispEdges">
        <g transform={`scale(${5.2 * u * Math.min(1, 0.7 + a / 100)} ${5.2 * u * Math.min(1, 0.55 + a / 90)})`}>{draw(SPLAT, colors)}</g>
        <g transform={`scale(${u})`}>{bits(10, 78, Math.min(1, 0.4 + a / 200), 9, 0.3, "ymYM", fx)}</g>
      </g>
    );
  },
  strike: (fx) => {
    const { t, i, at, u, colors } = fx;
    // It drops the last 60 ms, lands flat and wide, springs back, then lifts away.
    const y = t < 0 ? t : t < 60 ? 6 : 6 - Math.min(24, (t - 60) / 6);
    const flat = t < 0 ? 0 : Math.max(0, 1 - t / 90);
    const both = i === 2;
    const size = both ? 3.6 : 4.8;
    return (
      <g transform={`translate(${at.x} ${at.y}) scale(${u})`} shape-rendering="crispEdges">
        {t >= 0 && (
          <g opacity={fade(t, 120, 360)}>
            {bits(both ? 16 : 12, both ? 90 : 80, Math.min(1, 0.45 + t / 220), both ? 11 : 9, i * 0.37, "iIGhj", fx)}
          </g>
        )}
        {t >= 0 && t < 130 && (
          <g opacity={fade(t, 70, 130)}>
            <polygon points={burst(both ? 88 : 74, i * 0.4)} fill={colors.h} />
            <polygon points={burst(both ? 72 : 58, i * 0.4)} fill={colors.G} />
          </g>
        )}
        {t < 290 && (
          <g opacity={t < 0 ? 0.6 + (t + 60) / 150 : fade(t, 170, 290)}>
            {FISTS[i]!.map((f, n) => (
              <g key={n} transform={`translate(${f.x} ${y}) rotate(${f.tilt}) scale(${size * f.flip * (1 + 0.16 * flat)} ${size * (1 - 0.2 * flat)})`}>
                {draw(FIST, colors)}
              </g>
            ))}
          </g>
        )}
      </g>
    );
  },
};
