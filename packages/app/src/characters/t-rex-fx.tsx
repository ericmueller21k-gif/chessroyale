/**
 * The T-Rex's effects on the board (champion-fx.tsx): for Play move, his toy airplane, seen from above, which flies to the square with its
 * propeller spinning and lands there with a bump; for a strike, two quick swipes of his tiny claws, and then the whole of his foot, which
 * stomps the dust off the square and leaves its print. Pixel art like the rest of him, in his hide's and his airplane's colors as he wears
 * them (t-rex.ts).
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
/** His airplane from above, its nose up; the propeller is drawn over the first row. */
const PLANE = art([
  "...............",
  "......kyk......",
  ".....kttTk.....",
  ".....ktTuk.....",
  ".kkkkktTukkkkk.",
  "k8888ktTuk9999k",
  "k8OO9ktTuk9990k",
  "k9999kmMuk9000k",
  ".kkkkkoouk0kkk.",
  ".....ktTuk.....",
  ".....ktTuk.....",
  "......kTk......",
  "...kkkkTkkkk...",
  "..k889kTk990k..",
  "...kkkkkkkkk...",
]);
/** His foot from the side, his ankle down: three toes with claws, and his stripes. */
const FOOT = art([
  "......kkkkkkkkk.....",
  "......k11aa223k.....",
  "......k1a56663k.....",
  ".....k111a2233k.....",
  ".....k11a566633k....",
  ".....k11aa22233k....",
  "....k111aa222333k...",
  "...k1111a2222333kk..",
  "..k1111k22223k3333k.",
  ".k1111kk2222kk33334k",
  "k1111k.k122k.k23334k",
  "k1122kkk223kkk33344k",
  "kOO23kkOO23kkOO3344k",
  "kOSS3kkOSS3kkOSS444k",
  ".kOSkk.kOSkk.kOSkkk.",
  "..kk....kk....kk....",
]);
/** The print it leaves: three toes and the heel. */
const PRINT = art([
  ".......kk.......",
  "......kook......",
  ".kk...kook...kk.",
  "kook..kook..kook",
  "kook..kook..kook",
  ".kook..kk..kook.",
  "..kk........kk..",
  ".....kkkkkk.....",
  "....koooooook...",
  "....koooooook...",
  ".....koooook....",
  "......kkkkk.....",
]);
/** One hand of his, two claws, coming down to the left. */
const HAND = art([
  "......kkkkk.",
  "....kk11a2k.",
  "...k111a22k.",
  "..k11aa223k.",
  ".kOk122233k.",
  "kOSkk2233k..",
  "kSk.kOk3k...",
  "kk.kOSkk....",
  "...kSk......",
  "...kk.......",
]);
/** A swipe's marks, two curved cuts down to the left, each thick in the middle: `n` rows of them so far. */
const LONG = 18;
const cuts = (n: number): Art => {
  const grid = Array.from({ length: LONG + 2 }, () => Array<string>(24).fill("."));
  for (const claw of [0, 1])
    for (let j = 0; j < n; j++) {
      const wide = 1 + Math.round(2 * Math.sin(((j + 0.5) / LONG) * Math.PI));
      const x = Math.round(14 - j * 0.72 + 2.6 * Math.sin((j / LONG) * Math.PI)) + claw * 7;
      for (let k = -1; k <= wide; k++) grid[j + 1]![x + k] = k < 0 || k === wide ? "k" : k ? "O" : "g";
    }
  return art(grid.map((r) => r.join("")));
};
/** Three pictures of them, longer and longer, each made when it's first drawn. */
const CUTS: Art[] = [];
const cutsAt = (i: number): Art => (CUTS[i] ??= cuts((LONG / 3) * (i + 1)));

const picture = (a: Art, colors: FxAt["colors"]) => a.map(([k, d]) => <path key={k} d={d} fill={colors[k]} />);
const fade = (t: number, from: number, to: number) => Math.max(0, Math.min(1, (to - t) / (to - from)));
const hash = (a: number, b: number) => {
  let h = Math.imul(a + 7, 374761393) ^ Math.imul(b + 13, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** A square bit `s` wide at (x, y) from the target's middle, unless it would be off the board. */
const bit = (key: number, x: number, y: number, s: number, color: string, { at, u, board, colors }: FxAt) =>
  board && (at.x + x * u < board.x || at.x + (x + s) * u > board.x + 800 * u || at.y + y * u < board.y || at.y + (y + s) * u > board.y + 800 * u) ? null : (
    <rect key={key} x={x} y={y} width={s} height={s} fill={colors[color]} />
  );
/** The ground, down from the target's middle: nothing falls below it (on the end page, the player's name is right under it). */
const GROUND = 56;
/** Bits thrown up and out from the middle, `far` of the way (0 to 1) to `r`, falling as they go. */
const bits = (n: number, r: number, far: number, size: number, turn: number, keys: string, fx: FxAt) =>
  Array.from({ length: n }, (_, i) => {
    const angle = ((i + turn) / n) * 2 * Math.PI;
    const d = r * far * (0.55 + 0.45 * hash(i, n));
    const s = i % 3 ? size : size * 1.7;
    return bit(i, Math.cos(angle) * d - s / 2, Math.min(GROUND - s, Math.sin(angle) * d - s / 2 + 14 * far * far), s, keys[i % keys.length]!, fx);
  });
/** Dust rolling out along the ground on both sides, `t` from 0 to 1, `big` puffs that shrink as they go. */
const dust = (t: number, wide: number, foot: number, big: number, fx: FxAt) =>
  Array.from({ length: 12 }, (_, i) => {
    const s = (big - (i >> 1)) * (1 - 0.5 * t);
    const x = (i % 2 ? 1 : -1) * Math.min(97 - s / 2, wide * (0.5 + 0.45 * t) + (i >> 1) * 5) - s / 2;
    return bit(i, x, foot - s - hash(i, 5) * 14 - 10 * t, s, i % 4 < 2 ? "c" : "C", fx);
  });

/** When Play move's airplane lands: the piece moves at 350. */
const LANDS_AT = 210;
/** The propeller, end to end, a picture at a time. */
const BLADES = [11, 7, 3];
const airplane = (spin: number, colors: FxAt["colors"]) => {
  const w = BLADES[spin % 3]!;
  return [
    ...picture(PLANE, colors),
    <rect key="blade" x={-w / 2 - 0.5} y={-8} width={w + 1} height={2} fill={colors.k} />,
    <rect key="shine" x={-w / 2} y={-7.6} width={w} height={1.1} fill={colors.m} />,
  ];
};

export const T_REX_FX: ChampionFx = {
  move: (fx) => {
    const { t, from, at, u, colors, flight } = fx;
    // Nose first along its line, and as it comes to rest it stays that way round.
    const turn = Math.round((Math.atan2(at.y - from.y, at.x - from.x) * 180) / Math.PI + 90);
    if (t < LANDS_AT) {
      if (!flight) return null;
      const k = t / LANDS_AT;
      const lift = Math.sin(k * Math.PI) * 11 * u;
      return (
        <g transform={`translate(${from.x + (at.x - from.x) * k} ${from.y + (at.y - from.y) * k - lift}) scale(${4.1 * u}) rotate(${turn + 9 * Math.sin(k * 2 * Math.PI)})`} shape-rendering="crispEdges">
          {airplane(Math.floor(t / 20), colors)}
        </g>
      );
    }
    const a = t - LANDS_AT;
    // A bump, one hop, and it's down, its propeller running out.
    const flat = Math.max(0, 1 - a / 50);
    const hop = a > 40 && a < 120 ? Math.sin(((a - 40) / 80) * Math.PI) * 13 : 0;
    return (
      <g transform={`translate(${at.x} ${at.y}) scale(${u})`} opacity={fade(a, 135, 228)} shape-rendering="crispEdges">
        {dust(Math.min(1, a / 200), 62, 42, 15, fx)}
        {bits(9, 74, Math.min(1, 0.4 + a / 220), 5, 0.3, "gcO", fx)}
        <g transform={`translate(0 ${-hop}) scale(${5 * (1 + 0.16 * flat)} ${5 * (1 - 0.2 * flat)}) rotate(${turn})`}>{airplane(Math.floor(a / (a < 90 ? 20 : 45)), colors)}</g>
      </g>
    );
  },
  strike: (fx) => {
    const { t, i, from, at, u, colors, flight } = fx;
    if (i === 2) {
      // Down it comes, off the top of the square; the ground jumps, and as it lifts, there's its print.
      const drop = t < 0 ? (t / 60) ** 2 * 38 : 0;
      if (t < 0 && !flight) return null;
      const flat = t < 0 ? 0 : Math.max(0, 1 - t / 70);
      const shake = t > 0 && t < 120 ? (Math.floor(t / 20) % 2 ? 3 : -3) * (1 - t / 120) : 0;
      const up = Math.max(0, t - 190) / 7;
      return (
        <g transform={`translate(${at.x} ${at.y}) scale(${u})`} shape-rendering="crispEdges">
          {t >= 0 && (
            <g opacity={fade(t, 270, 368)}>
              {t > 150 && <g transform="translate(0 6) scale(6)">{picture(PRINT, colors)}</g>}
              {bits(18, 97, Math.min(1, 0.45 + t / 230), 9, 0.2, "cCc1g", fx)}
              {dust(Math.min(1, t / 280), 88, GROUND, 25, fx)}
            </g>
          )}
          <g transform={`translate(${shake} ${-drop - up + 7 * flat - 2}) scale(${6.9 * (1 + 0.14 * flat)} ${6.9 * (1 - 0.16 * flat)})`} opacity={t < 0 ? 0.6 + (t + 60) / 150 : fade(t, 190, 290)}>
            {picture(FOOT, colors)}
          </g>
        </g>
      );
    }
    // One hand across from the right, and then the other from the left.
    const side = i ? -1 : 1;
    if (t < 0) {
      if (!flight) return null;
      const far = Math.hypot(from.x - at.x, from.y - at.y) || 1;
      const back = Math.min(far, 20 * u) * (-t / 60);
      return (
        <g transform={`translate(${at.x + ((from.x - at.x) / far) * back + side * 26 * u} ${at.y + ((from.y - at.y) / far) * back - 34 * u}) scale(${side * 4 * u} ${4 * u})`} opacity={0.7 + (t + 60) / 200} shape-rendering="crispEdges">
          {picture(HAND, colors)}
        </g>
      );
    }
    const k = Math.min(1, t / 70);
    return (
      <g transform={`translate(${at.x} ${at.y}) scale(${u})`} shape-rendering="crispEdges">
        <g opacity={fade(t, 150, 360)}>{t > 20 && bits(10, 70, Math.min(1, 0.35 + t / 260), 5, i * 0.5, "gOc", fx)}</g>
        <g transform={`scale(${side * 4.4} 4.4)`} opacity={fade(t, 190, 340)}>
          {picture(cutsAt(Math.min(2, Math.floor(t / 25))), colors)}
        </g>
        <g transform={`translate(${side * (26 - 62 * k)} ${-34 + 74 * k}) scale(${side * 4} 4)`} opacity={fade(t, 70, 150)}>
          {picture(HAND, colors)}
        </g>
      </g>
    );
  },
};
