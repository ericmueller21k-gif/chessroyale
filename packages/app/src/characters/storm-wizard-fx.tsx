/**
 * The Storm Wizard's effects on the board (champion-fx.tsx): lightning leaps from his crystal to the air over the square, a small storm
 * cloud gathers there, and branching lightning comes down out of it, with rain, leaving its scorch burned on the square until it fades.
 * Play move brings one cloud down on the piece; the strike brings three, from the left, from the right, then the biggest from straight above.
 * The clouds are in his own drawing's pixels (storm-wizard.ts paints them); the rest is a few plain lines, so a slow phone keeps up.
 */
import { hash } from "./champion-frames.ts";
import type { ChampionFx, FxAt, Xy } from "./champion-fx.tsx";
import { GOD_KING_BOX } from "./god-king.ts";
import { cloud } from "./storm-wizard.ts";

type Pt = readonly [number, number];
type Colors = FxAt["colors"];

/** One of his pixels, in hundredths of a square, as big as on him. Everything over the square is drawn in them, from its middle. */
const PX = 100 / GOD_KING_BOX.size;
/** Where a bolt lands: at the foot of the piece. */
const FOOT: Pt = [0, 16];

/** 0 before `from`, 1 after `to`, evenly between. */
const ramp = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));

/** What `make` gives for a name, worked out the first time it's asked for. */
const made = new Map<string, unknown>();
function once<T>(name: string, make: () => T): T {
  if (!made.has(name)) made.set(name, make());
  return made.get(name) as T;
}

/** A storm cloud `w` wide, darker than the one over his palm: a path a color, each row of a color a line one pixel thick. */
const DARK: Readonly<Record<string, string>> = { w: "W", W: "x", x: "X" };
const stormCloud = (w: number, lit: boolean): readonly (readonly [string, string])[] =>
  once(`cloud${w}:${lit}`, () => {
    const paths = new Map<string, string>();
    let [px, py, pk, n] = [0, 0, "", 0];
    const end = () => void (n && paths.set(pk, `${paths.get(pk) ?? ""}M${px} ${py + 0.5}h${n}`));
    for (const [X, Y, K] of cloud([0, 0], w, 0, lit)) {
      const [x, y, k] = [X - GOD_KING_BOX.x, Y - GOD_KING_BOX.y, DARK[K] ?? K];
      if (k === pk && y === py && x === px + n) n++;
      else end(), ([px, py, pk, n] = [x, y, k, 1]);
    }
    end();
    return [...paths];
  });

/** A jagged line from one point to another in `n` pieces, up to `wide` off the straight one, `forks` branches splitting off it. */
function jag(a: Pt, b: Pt, seed: number, n: number, wide: number, forks = 0): string {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const len = Math.hypot(dx, dy) || 1;
  const pts = Array.from({ length: n + 1 }, (_, i): Pt => {
    const off = i === 0 || i === n ? 0 : (hash(seed, i) - 0.5) * 2 * wide;
    return [a[0] + (dx * i) / n - (dy / len) * off, a[1] + (dy * i) / n + (dx / len) * off];
  });
  const branches = Array.from({ length: forks }, (_, j) => {
    const p = pts[1 + Math.floor(((j + hash(seed, 40 + j)) * (n - 1)) / forks)]!;
    const long = len * (0.22 + 0.16 * hash(seed, 60 + j));
    const turn = (j % 2 ? 1 : -1) * (0.5 + 0.4 * hash(seed, 50 + j)) + Math.atan2(dy, dx);
    return jag(p, [p[0] + Math.cos(turn) * long, p[1] + Math.sin(turn) * long], seed + 90 + j, 3, wide * 0.5);
  });
  return `M${pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}${branches.join("")}`;
}
/** Lightning along a path: its glow, its blue edge and its white-hot middle, `k` thick. */
const Lightning = (d: string, colors: Colors, k: number) => (
  <>
    <path d={d} fill="none" stroke={colors.a} stroke-width={5 * k} opacity={0.3} />
    <path d={d} fill="none" stroke={colors.o} stroke-width={2 * k} />
    <path d={d} fill="none" stroke={colors.f} stroke-width={0.9 * k} />
  </>
);

/** The lightning's own branches burned into the square, around its foot. */
const cracks = (seed: number) =>
  once(`cracks${seed}`, () =>
    [0, 1, 2, 3, 4, 5]
      .map((j) => {
        const a = ((j + hash(seed, j) * 0.7) * Math.PI) / 3;
        return jag(FOOT, [Math.cos(a) * 21, FOOT[1] + Math.sin(a) * 11], seed * 20 + j, 4, 2.5, 1);
      })
      .join(""),
  );
/** Rain from the cloud to the square, `n` (of 4) of the way through its fall. */
const rain = ([x, y]: Pt, w: number, n: number) =>
  once(`rain${x}:${w}:${n}`, () =>
    Array.from({ length: 13 }, (_, j) => {
      const fall = ((hash(j, 5) + n / 4) % 1) * (13 - y);
      return `M${(x - w * 0.38 + ((j + 0.5) * w * 0.76) / 13 - fall * 0.15).toFixed(1)} ${(y + 7 + fall).toFixed(1)}l-0.6 4`;
    }).join(""),
  );

interface Storm {
  seed: number;
  /** The cloud's middle, from the square's, and its width, in his pixels. */
  sky: Pt;
  w: number;
  /** When the bolt lands, when the storm is spent. */
  hit: number;
  end: number;
}
function storm({ t, from, at, u, colors, flight }: FxAt, { seed, sky, w, hit, end }: Storm) {
  const age = t - hit;
  const formed = ramp(age, -60, 0);
  const shows = Math.min(formed, 1 - ramp(t, end - 130, end - 15));
  const burn = age < 0 ? 0 : 1 - ramp(t, end - 170, end - 15);
  // (Two strokes down the same way, as real lightning flickers.)
  const first = age < 100;
  const stroke = age < 0 ? 0 : first ? 1 : 1 - ramp(age, 110, 200);
  const leap = 1 - ramp(age, -10, 45);
  return (
    <>
      <g transform={`translate(${at.x} ${at.y}) scale(${PX * u})`}>
        {burn > 0 && <ellipse cx={FOOT[0]} cy={FOOT[1]} rx={14} ry={7} fill={colors.s} opacity={burn * 0.5} />}
        {burn > 0 && <path d={cracks(seed)} fill="none" stroke={age < 130 ? colors.F : colors.s} stroke-width={1} opacity={burn * 0.8} />}
        {age >= 0 && age < 160 && <ellipse cx={FOOT[0]} cy={FOOT[1]} rx={12 + age / 10} ry={6 + age / 20} fill={colors.F} opacity={0.6 * (1 - age / 160)} />}
        {age >= 40 && <path d={rain(sky, w, Math.floor(age / 60) % 4)} fill="none" stroke={colors.o} stroke-width={1} opacity={shows * 0.9} />}
        {stroke > 0 && <g opacity={stroke}>{Lightning(once(`bolt${seed}:${first}`, () => jag([sky[0], sky[1] + 5], FOOT, seed * 7 + (first ? 0 : 3), 8, 5, first ? 5 : 2)), colors, 2)}</g>}
        {shows > 0.02 && (
          <g transform={`translate(${sky[0]} ${sky[1]}) scale(${0.5 + 0.5 * formed})`} opacity={shows} fill="none" stroke-width={1} shape-rendering="crispEdges">
            {stormCloud(w, age >= 0 && age < 130).map(([k, d]) => (
              <path key={k} d={d} stroke={colors[k]} />
            ))}
          </g>
        )}
      </g>
      {flight && leap > 0 && <g opacity={leap}>{Lightning(leader(from, at, { x: at.x + sky[0] * PX * u, y: at.y + sky[1] * PX * u }, seed + Math.floor((t + 60) / 60), u), colors, 2.2 * u)}</g>}
    </>
  );
}

/** The leap from his crystal (`a`) to the cloud (`c`): straight for the square (`b`) until it's near, then up to its cloud. */
function leader(a: Xy, b: Xy, c: Xy, seed: number, u: number): string {
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  // (A square from its middle; the reach the champions' contract gives is wider from there.)
  const k = Math.max(0.1, 1 - (100 * u) / len);
  const near: Pt = [a.x + (b.x - a.x) * k + (c.x - b.x) * 0.35, a.y + (b.y - a.y) * k + (c.y - b.y) * 0.35];
  return jag([a.x, a.y], near, seed, Math.min(14, Math.max(2, Math.round((len * k) / (36 * u)))), 13 * u) + jag(near, [c.x, c.y], seed + 5, 3, 8 * u);
}

const STRIKES: readonly Storm[] = [
  { seed: 3, sky: [-13, -36], w: 42, hit: 0, end: 380 },
  { seed: 5, sky: [13, -37], w: 46, hit: 0, end: 380 },
  { seed: 8, sky: [0, -38], w: 60, hit: 0, end: 380 },
];

export const STORM_WIZARD_FX: ChampionFx = {
  move: (a) => storm(a, { seed: 1, sky: [0, -37], w: 48, hit: 90, end: 450 }),
  strike: (a) => storm(a, STRIKES[a.i]!),
};
