/**
 * The Octopus's effects on the board (champion-fx.tsx): for Play move, his drill's crack runs along the ground to the square, throwing dust
 * and chips, and bursts there; for a strike, two bursts of the drill in the square, each a bigger crack, and then the whole of him, seen
 * from above, all eight arms slapping down. The cracks fade with the hit: nothing stays on the board. Pixel art like the rest of him, in his
 * skin's and his drill's colors as he wears them (octopus.ts). Only the drill shakes, and not with reduced motion.
 */
import type { ChampionFx, FxAt } from "./champion-fx.tsx";
import { DRILL } from "./octopus.ts";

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
/** The same with a dark line round it, as his parts have. */
function outlined(rows: readonly string[]): string[] {
  const at = (x: number, y: number) => rows[y]?.[x] ?? ".";
  return Array.from({ length: rows.length + 2 }, (_, j) =>
    Array.from({ length: rows[0]!.length + 2 }, (_, i) => {
      const [x, y] = [i - 1, j - 1];
      return at(x, y) !== "." ? at(x, y) : [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => at(x + a!, y + b!) !== ".") ? "k" : ".";
    }).join(""),
  );
}
/** Made the first time it's drawn. */
const once = <T,>(make: () => T) => {
  let made: T | undefined;
  return () => (made ??= make());
};
const hash = (a: number, b: number) => {
  let h = Math.imul(a + 7, 374761393) ^ Math.imul(b + 13, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

const drillArt = once(() => art(outlined(DRILL)));
/** His head as he lands, from a little above: his hat, and both eyes on you. */
const HEAD = art([
  ".......kkkkkkkk.......",
  ".....kkWWWWWwwwkk.....",
  "....kWWWWWWWwwwvvk....",
  "..kkkkkkkkkkkkkkkkkk..",
  ".kWWWWWWWWWWWWwwwwvvk.",
  ".kk556666666666677kk..",
  "..kWWWWWWWWWWwwwwvvk..",
  "..kkkkkkkkkkkkkkkkkk..",
  ".k11eeeee2222eeeee33k.",
  ".k1eOOOOOe22eOOOOOe3k.",
  "k11eOOoOOe22eOOoOOe33k",
  "k12eOooooe22eOooooe33k",
  "k12eOOooOe22eOOooOe34k",
  "k122eeeee2222eeeee334k",
  ".k1h2222eeeeee2222h4k.",
  ".kk22222ehhhhe22334kk.",
  "...kk3333eeee3344kk...",
  ".....kkkkkkkkkkkk.....",
]);
/** His eight arms flat on the ground, by the half: out from his middle in pixels, their tips curled. */
const HALF: readonly (readonly (readonly [number, number])[])[] = [
  [[6, -3], [13, -9], [17, -15], [22, -18], [26, -16], [24.5, -13]],
  [[6, 4], [11, 11], [15, 15.5], [21, 17], [24.5, 14.5], [22, 12.5]],
  [[7, 0], [16, -4], [23, -8], [30, -8.5], [32.5, -5], [29.5, -3.5]],
  [[7, 2], [15, 4.5], [22, 4.5], [29, 5.5], [32.5, 9], [29.5, 11]],
];
const ARMS = once(() => {
  const [w, h] = [72, 40];
  const grid = Array.from({ length: h }, () => Array<string>(w).fill("."));
  for (const path of HALF)
    for (const way of [-1, 1]) {
      const legs = path.length - 1;
      // (Each arm has a dark line of its own, so one lying over another is cut out from it.)
      for (const edge of [1, 0])
        for (let k = 0; k <= legs * 12; k++) {
          const [n, f] = [Math.min(legs - 1, Math.floor(k / 12)), k / 12 - Math.min(legs - 1, Math.floor(k / 12))];
          const [a, b, c, d] = [path[Math.max(0, n - 1)]!, path[n]!, path[n + 1]!, path[Math.min(legs, n + 2)]!];
          const [px, py] = [0, 1].map((j) => 0.5 * (2 * b[j]! + (c[j]! - a[j]!) * f + (2 * a[j]! - 5 * b[j]! + 4 * c[j]! - d[j]!) * f * f + (3 * b[j]! - a[j]! - 3 * c[j]! + d[j]!) * f * f * f)) as [number, number];
          const [cx, cy, r] = [w / 2 + way * px, h / 2 + py, 2.5 - (1.2 * k) / (legs * 12) + edge];
          for (let y = Math.floor(cy - r); y <= cy + r; y++)
            for (let x = Math.floor(cx - r); x <= cx + r; x++) {
              const [u, v] = [(x + 0.5 - cx) / r, (y + 0.5 - cy) / r];
              if (u * u + v * v > 1 || !grid[y] || x < 0 || x >= w) continue;
              grid[y]![x] = edge ? "k" : k % 8 < 3 && v > 0.1 ? "p" : u + v < -0.3 ? "1" : u + v < 0.7 ? "2" : "3";
            }
        }
    }
  return art(grid.map((r) => r.join("")));
});
/** The crack: jagged lines out from the middle, a cell 4 units, longer and more of them each time, all in the square. */
const CELL = 4;
const crack = (n: number): Art => {
  const grid = Array.from({ length: 25 }, () => Array<string>(25).fill("."));
  const [lines, long] = [[5, 8], [6, 10.5], [8, 13]][n]!;
  for (let i = 0; i < lines!; i++) {
    // (The first ones stay where they are as the crack grows.)
    const turn = ([0, 4, 2, 6, 1, 5, 3, 7][i]! / 8) * 2 * Math.PI + 0.35;
    let off = 0;
    for (let d = 0; d < long!; d += 0.5) {
      if (d % 2 === 0) off += (hash(i * 31 + d, 17) - 0.5) * 2.6;
      const [x, y] = [Math.round(12 + Math.cos(turn) * d - Math.sin(turn) * off), Math.round(12 + Math.sin(turn) * d + Math.cos(turn) * off)];
      if (!grid[y] || x < 0 || x > 24) continue;
      grid[y]![x] = "k";
      // Near the middle it's wide, and its lower edge catches the light.
      if (d > 1 && d < long! * 0.4 && x < 24) grid[y]![x + 1] = "k";
      if (grid[y + 1]?.[x] === ".") grid[y + 1]![x] = "c";
    }
  }
  return art(grid.map((r) => r.join("")));
};
const CRACKS = [0, 1, 2].map((n) => once(() => crack(n)));

const picture = (a: Art, colors: FxAt["colors"]) => a.map(([k, d]) => <path key={k} d={d} fill={colors[k]} />);
const fade = (t: number, from: number, to: number) => Math.max(0, Math.min(1, (to - t) / (to - from)));
/** A square bit `s` wide at (x, y) from the target's middle, unless it would be off the board. */
const bit = (key: number, x: number, y: number, s: number, color: string, { at, u, board, colors }: FxAt) =>
  board && (at.x + x * u < board.x || at.x + (x + s) * u > board.x + 800 * u || at.y + y * u < board.y || at.y + (y + s) * u > board.y + 800 * u) ? null : (
    <rect key={key} x={x} y={y} width={s} height={s} fill={colors[color]} />
  );
/** The ground, down from the target's middle: nothing falls below it (on the end page, the player's name is right under it). */
const GROUND = 56;
/** Chips thrown up and out from the middle, `far` of the way (0 to 1) to `r`, falling as they go. */
const chips = (n: number, r: number, far: number, size: number, turn: number, keys: string, fx: FxAt) =>
  Array.from({ length: n }, (_, i) => {
    const angle = ((i + turn) / n) * 2 * Math.PI;
    const d = r * far * (0.55 + 0.45 * hash(i, n));
    const s = i % 3 ? size : size * 1.7;
    return bit(i, Math.cos(angle) * d - s / 2, Math.min(GROUND - s, Math.sin(angle) * d - s / 2 - 20 * far + 34 * far * far), s, keys[i % keys.length]!, fx);
  });
/** Dust rolling out along the ground on both sides, `t` from 0 to 1, `big` puffs that shrink as they go. */
const dust = (t: number, wide: number, foot: number, big: number, fx: FxAt) =>
  Array.from({ length: 12 }, (_, i) => {
    const s = (big - (i >> 1)) * (1 - 0.5 * t);
    const x = (i % 2 ? 1 : -1) * Math.min(97 - s / 2, wide * (0.5 + 0.45 * t) + (i >> 1) * 5) - s / 2;
    return bit(i, x, foot - s - hash(i, 5) * 14 - 10 * t, s, i % 4 < 2 ? "c" : "C", fx);
  });

/** When Play move's crack reaches the square: the piece moves at 350. */
const LANDS_AT = 210;
/** How many steps the crack takes on its way. */
const STEPS = 12;
/** How long the drill hammers in the square, from its hit. */
const HAMMERS = 170;

export const OCTOPUS_FX: ChampionFx = {
  move: (fx) => {
    const { t, from, at, u, colors, flight } = fx;
    if (t < LANDS_AT + 90 && t >= 0 && flight) {
      const far = Math.hypot(at.x - from.x, at.y - from.y) || 1;
      const [ax, ay] = [(at.x - from.x) / far, (at.y - from.y) / far];
      const front = Math.min(1, t / LANDS_AT);
      /** Each step of the crack: a zigzag a little to one side of the line, then the other. */
      const spot = (i: number) => {
        const side = i % STEPS ? (i % 2 ? 1 : -1) * (5 + 6 * hash(i, 3)) * u : 0;
        return [from.x + ax * far * (i / STEPS) - ay * side, from.y + ay * far * (i / STEPS) + ax * side] as const;
      };
      const steps = Array.from({ length: STEPS }, (_, i) => i).filter((i) => i / STEPS < front);
      const trail = (
        <g key="trail" shape-rendering="crispEdges">
          {steps.map((i) => {
            const age = t - (i / STEPS) * LANDS_AT;
            const [[x1, y1], [x2, y2]] = [spot(i), spot(i + 1)];
            const s = (15 - age / 16) * u;
            const up = (6 + age / 7) * u;
            return (
              <g key={i} opacity={fade(age, 60, 150)}>
                <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={colors.k} stroke-width={7 * u} />
                {s > 0 && <rect x={x1 - s - 5 * u} y={y1 - up} width={s} height={s} fill={colors.c} />}
                {s > 0 && <rect x={x1 + 6 * u} y={y1 - up * 1.3} width={s * 0.7} height={s * 0.7} fill={colors[i % 2 ? "C" : "6"]} />}
              </g>
            );
          })}
        </g>
      );
      if (t < LANDS_AT) return trail;
      return [trail, burst(fx)];
    }
    return t < LANDS_AT ? null : burst(fx);
  },
  strike: (fx) => {
    const { t, i, from, at, u, colors, flight } = fx;
    if (t < 0 && !flight) return null;
    if (i === 2) {
      // Down he comes with all eight, and lies flat; the crack goes right across the square.
      const drop = t < 0 ? (t / 60) ** 2 * 30 : 0;
      const flat = t < 0 ? 0 : Math.max(0, 1 - t / 70);
      const size = t < 0 ? 0.72 + 0.28 * (1 + t / 60) : 1;
      const up = Math.max(0, t - 190) / 7;
      return (
        <g transform={`translate(${at.x} ${at.y}) scale(${u})`} shape-rendering="crispEdges">
          {t >= 0 && (
            <g opacity={fade(t, 270, 368)}>
              <g transform={`scale(${CELL})`}>{picture(CRACKS[2]!(), colors)}</g>
              {dust(Math.min(1, t / 280), 88, GROUND, 24, fx)}
              {chips(18, 94, Math.min(1, 0.45 + t / 230), 8, 0.2, "cCc56", fx)}
            </g>
          )}
          <g transform={`translate(0 ${-drop - up})`} opacity={t < 0 ? 0.6 + (t + 60) / 150 : fade(t, 190, 300)}>
            <g transform={`scale(${2.5 * size * (1 + 0.05 * flat)} ${2.5 * size * (1 - 0.12 * flat)})`}>{picture(ARMS(), colors)}</g>
            <g transform={`translate(0 ${-6 + 6 * flat}) scale(${3.4 * (1 + 0.12 * flat)} ${3.4 * (1 - 0.16 * flat)})`}>{picture(HEAD, colors)}</g>
          </g>
        </g>
      );
    }
    // The drill, down on its point in the square's middle, leaning a little one way and then the other.
    const lean = i ? -7 : 7;
    const far = Math.hypot(from.x - at.x, from.y - at.y) || 1;
    const back = t < 0 ? Math.min(far, 18 * u) * (-t / 60) : 0;
    const [x, y] = [at.x + ((from.x - at.x) / far) * back, at.y + ((from.y - at.y) / far) * back - (t < 0 ? (t / 60) ** 2 * 6 * u : 0)];
    const hammering = t >= 0 && t < HAMMERS;
    const jump = hammering && flight ? (Math.floor(t / 20) % 2 ? 5 : 0) : 0;
    const off = Math.max(0, t - HAMMERS) / 14;
    const scale = 2.6 + i * 0.1;
    const grown = Math.min(1, 0.5 + t / 160);
    return (
      <g transform={`translate(${x} ${y}) scale(${u})`} shape-rendering="crispEdges">
        {t >= 0 && (
          <g opacity={fade(t, 230, 368)}>
            <g transform={`scale(${CELL * grown})`}>{picture(CRACKS[i]!(), colors)}</g>
            {chips(8 + 4 * i, 56 + 14 * i, Math.min(1, 0.3 + t / 240), 6, i * 0.5, "cC6c", fx)}
          </g>
        )}
        <g transform={`rotate(${lean}) translate(0 ${-16.5 * scale + 10 - jump - off}) scale(${scale})`} opacity={t < 0 ? 0.7 + (t + 60) / 200 : fade(t, HAMMERS, HAMMERS + 90)}>
          {picture(drillArt(), colors)}
        </g>
      </g>
    );
  },
};

/** Play move's burst in the square: the crack opens, and the dust and chips fly. */
function burst(fx: FxAt) {
  const { t, at, u, colors } = fx;
  const a = t - LANDS_AT;
  return (
    <g key="burst" transform={`translate(${at.x} ${at.y}) scale(${u})`} opacity={fade(a, 135, 228)} shape-rendering="crispEdges">
      <g transform={`scale(${CELL * Math.min(1, 0.6 + a / 120)})`}>{picture(CRACKS[1]!(), colors)}</g>
      {dust(Math.min(1, a / 200), 62, 46, 17, fx)}
      {chips(14, 82, Math.min(1, 0.35 + a / 200), 7, 0.3, "cC6c5", fx)}
    </g>
  );
}
