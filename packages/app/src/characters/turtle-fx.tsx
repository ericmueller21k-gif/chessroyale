/**
 * The Turtle's effects on the board (champion-fx.tsx): for Play move, a stone off his castle, thrown from his spoon, which lands on the
 * square and puts up his little flag there; for a strike, two stones that break on the boss's king, and then his whole front gate, flat on
 * top of it. Pixel art like the rest of him, in his castle's and his flag's colors as he wears them (turtle.ts).
 */
import type { ChampionFx, FxAt } from "./champion-fx.tsx";

/** A picture as one SVG path per color, a unit a pixel, its middle at (0, 0). */
type Art = readonly (readonly [key: string, d: string])[];
function art(rows: readonly string[]): Art {
  const [w, h] = [Math.max(...rows.map((r) => r.length)), rows.length];
  const paths = new Map<string, string>();
  rows.forEach((row, y) => {
    for (const { 0: run, index: x } of row.matchAll(/([^.])\1*/g)) paths.set(run[0]!, `${paths.get(run[0]!) ?? ""}M${x - w / 2} ${y - h / 2}h${run.length}v1h${-run.length}z`);
  });
  return [...paths];
}
const STONE = art([
  "..kkkkkkkkk..",
  ".k111111122k.",
  "k11111222223k",
  "k11122222233k",
  "k11222222233k",
  "k12222322333k",
  "k12222332333k",
  "k22222333334k",
  "k22333333344k",
  "k23333333444k",
  ".k333334444k.",
  "..kkkkkkkkk..",
]);
/** What's left of one: broken blocks lying where it hit. */
const RUBBLE = art([
  "......kkk........",
  ".....k112k..kk...",
  "..kkkk1223kk12k..",
  ".k11k22233k1223k.",
  "k1122k333k12223k.",
  "k12233kk11k2233k.",
  "k223334k1223k34kk",
  ".k33344k22333k34k",
  "..kkkkkkkkkkkkkk.",
]);
/** His front gate, off its hinges: planks, iron bands and studs. */
const GATE = art([
  "....kkkkkkkkkk....",
  "..kkwvWWvWWvWvkk..",
  ".kwWvWWvWWvWWvWWk.",
  ".kwWvWWvWWvWWvWWk.",
  "kwWWvWWvWWvWWvWWvk",
  "kMmMMmMMmMMmMMmMMk",
  "kMMMMMMMMMMMMMMMMk",
  "kwWWvWWvWWvWWvWWvk",
  "kwWWvWWvWWvWWvWWvk",
  "kwWWvWWvWWvWWvWWvk",
  "kwWWvWWvWWvYYvWWvk",
  "kwWWvWWvWWvYYvWWvk",
  "kwWWvWWvWWvWWvWWvk",
  "kMmMMmMMmMMmMMmMMk",
  "kMMMMMMMMMMMMMMMMk",
  "kwWWvWWvWWvWWvWWvk",
  "kwWWvWWvWWvWWvWWvk",
  "kkkkkkkkkkkkkkkkkk",
]);
const POLE = ["kkk", "kWk", "kWk", "kWk", "kWk", "kWk", "kWk", "kWk", "kWk", "kWk", "kWk", "kWk", "kWk", "kvk", "kvk"];
/** His flag on its pole, its foot at the bottom middle; two pictures of it flying. */
const FLAGS = [
  ["", "kkkkk......", "ttTTTkkkk..", "tTTTTTTTTkk", "TTTTTTTTTTu", "TTTTTTTukk.", "TTTuukkk...", "kkkkk......"],
  ["", "kk.........", "ttkkkkkk...", "tTTTTTTTkkk", "TTTTTTTTTTu", "TTTTTTTTukk", "TTTTuuukk..", "kkkkkkk...."],
].map((cloth) => art(POLE.map((p, y) => `${"."}${p}${cloth[y] ?? ""}`.padEnd(15, "."))));

const picture = (a: Art, colors: FxAt["colors"]) => a.map(([k, d]) => <path key={k} d={d} fill={colors[k]} />);
const fade = (t: number, from: number, to: number) => Math.max(0, Math.min(1, (to - t) / (to - from)));
const hash = (a: number, b: number) => {
  let h = Math.imul(a + 7, 374761393) ^ Math.imul(b + 13, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Chips thrown out from the middle, `far` of the way (0 to 1) to `r`, falling as they go: squares, none off the board. */
const chips = (n: number, r: number, far: number, size: number, turn: number, keys: string, { at, u, board, colors }: FxAt) =>
  Array.from({ length: n }, (_, i) => {
    const angle = ((i + turn) / n) * 2 * Math.PI;
    const d = r * far * (0.55 + 0.45 * hash(i, n));
    const s = i % 3 ? size : size * 1.7;
    const [x, y] = [Math.cos(angle) * d - s / 2, Math.min(r - s, Math.sin(angle) * d - s / 2 + 14 * far * far)];
    const inside = (v: number, middle: number, edge: number) => middle + v * u >= edge && middle + (v + s) * u <= edge + 800 * u;
    if (board && !(inside(x, at.x, board.x) && inside(y, at.y, board.y))) return null;
    return <rect key={i} x={x} y={y} width={s} height={s} fill={colors[keys[i % keys.length]!]} />;
  });
/** Dust rolling out flat along the ground on both sides, `t` from 0 to 1. */
const dust = (t: number, wide: number, foot: number, { at, u, board, colors }: FxAt) =>
  Array.from({ length: 10 }, (_, i) => {
    const side = i % 2 ? 1 : -1;
    const s = (11 - (i >> 1)) * (1 - 0.5 * t);
    const [x, y] = [side * (wide * (0.45 + 0.35 * t) + (i >> 1) * 6) - s / 2, foot - s - hash(i, 5) * 9 - 6 * t];
    if (Math.abs(x) + s > 98 || (board && (at.x + x * u < board.x || at.x + (x + s) * u > board.x + 800 * u || at.y + (y + s) * u > board.y + 800 * u))) return null;
    return <rect key={i} x={x} y={y} width={s} height={s} fill={colors[i % 4 < 2 ? "p" : "q"]} />;
  });

/** When Play move's stone lands: the piece moves at 350. */
const LANDS_AT = 200;
/** A strike's three: where each lands on the king, in hundredths of a square. */
const HITS = [
  { x: -15, y: -13 },
  { x: 16, y: -5 },
  { x: 0, y: 0 },
] as const;

export const TURTLE_FX: ChampionFx = {
  move: (fx) => {
    const { t, from, at, u, colors, flight } = fx;
    if (t < LANDS_AT) {
      if (!flight) return null;
      const k = t / LANDS_AT;
      const lift = Math.sin(k * Math.PI) * 14 * u;
      // It tumbles, a quarter turn at a time.
      return (
        <g transform={`translate(${from.x + (at.x - from.x) * k} ${from.y + (at.y - from.y) * k - lift}) scale(${3.6 * u}) rotate(${-90 * Math.floor(t / 40)})`} shape-rendering="crispEdges">
          {picture(STONE, colors)}
        </g>
      );
    }
    const a = t - LANDS_AT;
    // Down with a thump, and the flag springs up on it.
    const flat = Math.max(0, 1 - a / 60);
    const up = Math.min(1, 0.2 + a / 70);
    return (
      <g transform={`translate(${at.x} ${at.y}) scale(${u})`} opacity={fade(a, 130, 235)} shape-rendering="crispEdges">
        {dust(Math.min(1, a / 200), 60, 44, fx)}
        <g transform={`translate(12 14) scale(4 ${4 * up}) translate(0 -7.5)`}>{picture(FLAGS[Math.floor(a / 60) % 2]!, colors)}</g>
        <g transform={`translate(0 ${20 + 8 * flat}) scale(${3.6 * (1 + 0.2 * flat)} ${3.6 * (1 - 0.3 * flat)})`}>{picture(STONE, colors)}</g>
      </g>
    );
  },
  strike: (fx) => {
    const { t, i, from, at, u, colors, flight } = fx;
    const { x, y } = HITS[i]!;
    const last = i === 2;
    if (t < 0) {
      if (!flight) return null;
      // Its last stretch, along the line from him.
      const far = Math.hypot(from.x - at.x, from.y - at.y) || 1;
      const back = Math.min(far, 38 * u) * (-t / 60);
      return (
        <g transform={`translate(${at.x + ((from.x - at.x) / far) * back + x * u * 0.5} ${at.y + ((from.y - at.y) / far) * back + y * u * 0.5}) scale(${(last ? 3 : 3.8) * u}) rotate(${-90 * Math.floor((t + 60) / 20)})`} opacity={0.7 + (t + 60) / 200} shape-rendering="crispEdges">
          {picture(last ? GATE : STONE, colors)}
        </g>
      );
    }
    if (last) {
      // Flat on top of it, one bounce, dust on both sides.
      const flat = Math.max(0, 1 - t / 70);
      const hop = t > 70 && t < 150 ? Math.sin(((t - 70) / 80) * Math.PI) * 7 : 0;
      return (
        <g transform={`translate(${at.x} ${at.y}) scale(${u})`} shape-rendering="crispEdges">
          <g opacity={fade(t, 150, 370)}>
            {dust(Math.min(1, t / 260), 92, 48, fx)}
            {chips(12, 88, Math.min(1, 0.45 + t / 240), 6, 0.2, "wWv1M", fx)}
          </g>
          <g transform={`translate(0 ${-hop}) scale(${5 * (1 + 0.14 * flat)} ${5 * (1 - 0.18 * flat)})`} opacity={fade(t, 230, 365)}>
            {picture(GATE, colors)}
          </g>
        </g>
      );
    }
    // It breaks: chips out, and the pieces slide off.
    const flat = Math.max(0, 1 - t / 80);
    return (
      <g transform={`translate(${at.x} ${at.y}) scale(${u})`} shape-rendering="crispEdges">
        <g opacity={fade(t, 150, 370)}>{chips(14, 84, Math.min(1, 0.4 + t / 230), 7, i * 0.4, "12321", fx)}</g>
        <g transform={`translate(${x} ${y + Math.max(0, t - 130) / 9}) scale(${4 * (1 + 0.2 * flat)} ${4 * (1 - 0.2 * flat)})`} opacity={fade(t, 160, 300)}>
          {picture(t < 45 ? STONE : RUBBLE, colors)}
        </g>
      </g>
    );
  },
};
