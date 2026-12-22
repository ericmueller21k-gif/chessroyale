/**
 * The Bunny's effects on the board (champion-fx.tsx): a painted egg thrown from his paw that bursts on the square, its shell flying apart,
 * and for Strike three of them, each another egg. The eggs and the paint are his basket's own pixels (bunny.ts), so they wear his chroma.
 */
import type { ChampionFx, FxAt, Xy } from "./champion-fx.tsx";
import { eggGrid, paintSplat, shellGrid, type EggKind } from "./bunny.ts";

/** When the egg lands (ms, on each effect's own clock): with its splat in bunny-sounds.ts. */
const LANDS = { move: 210, strike: 40 } as const;
/** One of an egg's pixels on the board, in hundredths of a square. */
const PIXEL = 4;

/** A path of each color, a run of pixels at a time, their middle at (0, 0); `*`: all of them, `+`: them and an outline round them. */
type Paths = readonly (readonly [key: string, d: string])[];
function paths(cells: ReadonlyMap<string, string>, order: readonly string[]): Paths {
  const all = [...cells].map(([at, key]) => [...at.split(",").map(Number), key] as [number, number, string]);
  return order.map((key) => {
    const mine = all.filter(([, , k]) => key === "*" || key === "+" || k === key).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    let d = "";
    for (let i = 0; i < mine.length; ) {
      const [x, y] = mine[i]!;
      let n = 1;
      while (mine[i + n]?.[1] === y && mine[i + n]![0] === x + n) n++;
      d += key === "+" ? `M${x - 0.8} ${y - 0.8}H${x + n + 0.8}V${y + 1.8}H${x - 0.8}Z` : `M${x} ${y}H${x + n}V${y + 1}H${x}Z`;
      i += n;
    }
    return [key, d];
  });
}
const kept = new Map<string, Paths>();
const keep = (name: string, make: () => Paths): Paths => kept.get(name) ?? (kept.set(name, make()), kept.get(name)!);
const cellsOf = (grid: readonly string[]) => new Map(grid.flatMap((row, y) => [...row].flatMap((k, x) => (k === "." ? [] : [[`${x - (row.length - 1) / 2 - 0.5},${y - grid.length / 2}`, k] as const]))));

/** An egg, or half its shell: an outline, then its colors. */
const solid = (what: "egg" | "shell", kind: EggKind) =>
  keep(`${what}${kind}`, () => {
    const cells = cellsOf(what === "egg" ? eggGrid(kind) : shellGrid(kind));
    return paths(cells, ["+", "*", ...new Set(cells.values())]);
  });
/** The paint where one burst: fresh, and once it has `run` down a little. */
const paint = (kind: EggKind, run: boolean) =>
  keep(`paint${kind}:${run}`, () => {
    const cells = new Map(paintSplat(7, kind, kind + 3, run ? 0.5 : 0).map(([x, y, k]) => [`${x},${y}`, k]));
    return paths(cells, ["*", ...new Set(cells.values())]);
  });

function Drawn(list: Paths, kind: EggKind, colors: FxAt["colors"], x: number, y: number, size: number, turn = 0) {
  const base = eggGrid(kind)[1]!.replace(/\./g, "")[0]!;
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`}>
      {list.map(([key, d]) => (
        <path key={key} d={d} fill={colors[key === "+" ? "k" : key === "*" ? base : key]} />
      ))}
    </g>
  );
}

/** The egg on its way, `s` from 0 (his paw) to 1: spinning, a little arc to it, its paint streaming behind. */
function Flying(kind: EggKind, { from, at, u, colors }: FxAt, s: number, big: number) {
  const spot = (k: number): Xy => ({ x: from.x + (at.x - from.x) * k, y: from.y + (at.y - from.y) * k - 14 * u * 4 * k * (1 - k) });
  const here = spot(s);
  // (Its burst's shapes are worked out on the way, one a frame, so the frame it lands on has only to show them.)
  if (s > 0.25) paint(kind, false);
  if (s > 0.55) solid("shell", kind);
  return (
    <g>
      {[0.2, 0.14, 0.08].map((back, i) => {
        const p = spot(Math.max(0, s - back));
        const r = (5 + 3 * i) * u;
        return <rect key={i} x={p.x - r} y={p.y - r} width={2 * r} height={2 * r} fill={colors[["f", "I", "I"][i]!]} opacity={(0.35 + 0.2 * i) * Math.min(1, s * 5)} />;
      })}
      {Drawn(solid("egg", kind), kind, colors, here.x, here.y, PIXEL * big * u * (0.6 + 0.4 * s), 540 * s - 30)}
    </g>
  );
}

/** It bursts, `t` ms after it lands, gone by `end`: a splash of paint, both halves of its shell and a ring of drops flying out. */
function Burst(kind: EggKind, { at, u, colors }: FxAt, t: number, end: number, big: number) {
  const s = Math.min(1, t / end);
  // (Quickly solid, then clearing, so the piece under it shows again.)
  const show = s < 0.35 ? 1 : Math.max(0, 1 - (s - 0.35) / 0.6);
  const out = 1 - (1 - s) ** 2;
  const size = PIXEL * big * u;
  return (
    <g opacity={show < 1 ? show : undefined}>
      {Drawn(paint(kind, t > 110), kind, colors, at.x, at.y, size * Math.min(1, 0.7 + t / 180))}
      {Array.from({ length: 8 }, (_, j) => {
        const a = ((j * 45 + 20 + 9 * kind) * Math.PI) / 180;
        const d = (26 + (j % 2 ? 34 : 24) * out) * big * u;
        const r = (j % 2 ? 3.4 : 4.6) * big * u * (1 - 0.4 * s);
        return <rect key={j} x={at.x + Math.cos(a) * d - r} y={at.y + Math.sin(a) * d - r} width={2 * r} height={2 * r} fill={colors[["f", "I", "6", "2"][j % 4]!]} />;
      })}
      {[-1, 1].map((side) => (
        <g key={side}>{Drawn(solid("shell", kind), kind, colors, at.x + side * (10 + 34 * out) * big * u, at.y - (10 + 60 * out - 52 * out * out) * big * u, size * 0.9, side * (30 + 220 * out))}</g>
      ))}
    </g>
  );
}

/** Strike's three: which egg, how big, and where on the king it hits (hundredths of a square from the middle). */
const HITS: readonly { kind: EggKind; big: number; x: number; y: number }[] = [
  { kind: 0, big: 0.95, x: -16, y: -10 },
  { kind: 3, big: 0.95, x: 16, y: -4 },
  { kind: 1, big: 1.15, x: 0, y: 2 },
];

export const BUNNY_FX: ChampionFx = {
  move: (a) => (a.t < LANDS.move ? a.flight && Flying(1, a, a.t / LANDS.move, 1) : Burst(1, a, a.t - LANDS.move, 440 - LANDS.move, 1)),
  strike: ({ i, ...a }) => {
    const { kind, big, x, y } = HITS[i]!;
    const hit = { ...a, at: { x: a.at.x + x * a.u, y: a.at.y + y * a.u } };
    return a.t < LANDS.strike ? a.flight && Flying(kind, hit, (a.t + 60) / (LANDS.strike + 60), big) : Burst(kind, hit, a.t - LANDS.strike, 370 - LANDS.strike, big);
  },
};
