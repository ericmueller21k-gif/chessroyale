/**
 * The Storm Wizard's effects on the board (champion-fx.tsx): lightning leaps from his crystal to the air over the square, a small storm
 * cloud gathers there, and branching lightning comes down out of it, with rain, leaving its scorch burned on the square until it fades.
 * Play move brings one cloud down on the piece; the strike brings three, from the left, from the right, then the biggest from straight above.
 * Drawn in his own drawing's pixels (storm-wizard.ts paints the clouds and bolts), each picture worked out once and then only placed.
 */
import type { ChampionFx, FxAt, Xy } from "./champion-fx.tsx";
import { GOD_KING_BOX } from "./god-king.ts";
import type { Speck } from "./sprite.ts";
import { cloud, hash, lightning } from "./storm-wizard.ts";

/** One of his pixels, in hundredths of a square, as big as on him. */
const PX = 100 / GOD_KING_BOX.size;

/** A picture in his pixels about the square's middle: one path a color, each row of a color a line one pixel thick, worked out the first time it's asked for. */
const pictures = new Map<string, readonly (readonly [string, string])[]>();
function picture(name: string, make: () => readonly Speck[]): readonly (readonly [string, string])[] {
  let paths = pictures.get(name);
  if (!paths) {
    const at = new Map<string, Speck>();
    for (const [x, y, k] of make()) at.set(`${x},${y}`, [x - GOD_KING_BOX.x, y - GOD_KING_BOX.y, k]);
    const all = [...at.values()].sort(([ax, ay], [bx, by]) => ay - by || ax - bx);
    const of = new Map<string, string>();
    for (let i = 0; i < all.length; ) {
      const [x, y, k] = all[i]!;
      let n = 1;
      while (i + n < all.length && all[i + n]![0] === x + n && all[i + n]![1] === y && all[i + n]![2] === k) n++;
      of.set(k, `${of.get(k) ?? ""}M${x} ${y + 0.5}h${n}`);
      i += n;
    }
    pictures.set(name, (paths = [...of]));
  }
  return paths;
}
const Picture = (paths: readonly (readonly [string, string])[], colors: FxAt["colors"], opacity = 1) =>
  opacity > 0.02 && (
    <g opacity={opacity} fill="none" stroke-width={1} shape-rendering="crispEdges">
      {paths.map(([k, d]) => (
        <path key={k} d={d} stroke={colors[k]} />
      ))}
    </g>
  );

/** 0 before `from`, 1 after `to`, evenly between. */
const ramp = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));

/** The scorch: a dark burn and the lightning's own branches in it, glowing for a moment. */
const scorch = (seed: number): readonly Speck[] => {
  const out: Speck[] = [];
  const { x, y } = GOD_KING_BOX;
  for (let dy = -7; dy <= 7; dy++)
    for (let dx = -14; dx <= 14; dx++) {
      const r = Math.hypot(dx / 14, dy / 7);
      if (r + 0.35 * hash(dx + 40 * seed, dy) < 1.05) out.push([x + dx, y + 16 + dy, r < 0.55 ? "s" : "z"]);
    }
  return out;
};
const cracks = (seed: number): readonly Speck[] =>
  [0, 1, 2, 3, 4, 5].flatMap((j) => {
    const a = ((j + hash(seed, j) * 0.7) * Math.PI) / 3;
    return lightning([0, 16], [Math.cos(a) * 21, 16 + Math.sin(a) * 11], seed * 20 + j, { thin: true, rough: 0.25, forks: 1 });
  });

/** The bolt out of the cloud: his staff's lightning, twice as thick, with branches. */
const bolt = ([x, y]: readonly [number, number], seed: number, forks: number): readonly Speck[] => {
  const all = lightning([x, y], [0, 16], seed, { forks, rough: 0.2 });
  // (Without its branches: the same line, as its seed is the same.)
  const main = lightning([x, y], [0, 16], seed, { rough: 0.2 }).filter(([, , k]) => k === "f");
  return [...all, ...main.flatMap(([X, Y]): Speck[] => [[X - 2, Y, "o"], [X + 2, Y, "o"]]), ...main.flatMap(([X, Y]): Speck[] => [[X - 1, Y, "F"], [X + 1, Y, "F"]]), ...main];
};
/** A storm cloud, darker than the one over his palm. */
const DARK: Readonly<Record<string, string>> = { w: "W", W: "x", x: "X" };
const stormCloud = (w: number, phase: number, lit: boolean): readonly Speck[] => cloud([0, 0], w, phase, lit).map(([x, y, k]) => [x, y, DARK[k] ?? k]);

/** Rain falling from the cloud to the square, `n` (of 6) of the way through its fall: strokes four pixels long, slanted by the wind. */
const downpour = ([x, y]: readonly [number, number], w: number, n: number): readonly Speck[] =>
  Array.from({ length: 13 }, (_, j) => {
    const fall = ((hash(j, 5) + n / 6) % 1) * (20 - y);
    const from = x - w * 0.38 + ((j + 0.5) * w * 0.76) / 13;
    return [0, 1, 2, 3].map((d): Speck => [GOD_KING_BOX.x + Math.round(from - (fall + d) * 0.15), GOD_KING_BOX.y + Math.round(y + fall + d), d < 2 ? "o" : "F"]);
  }).flat();

interface Storm {
  seed: number;
  /** The cloud's middle, from the square's, and its width, in his pixels. */
  cloud: readonly [number, number];
  w: number;
  /** When the bolt lands, when the storm is spent. */
  hit: number;
  end: number;
}
function storm({ t, from, at, u, colors, flight }: FxAt, s: Storm) {
  const [cx, cy] = s.cloud;
  const age = t - s.hit;
  const phase = Math.floor((t + 60) / 60) % 8;
  const formed = ramp(age, -60, 0);
  const cloudShows = Math.min(formed, 1 - ramp(t, s.end - 130, s.end - 15));
  // (Two strokes down the same way, as real lightning flickers.)
  const stroke = age < 0 ? 0 : age < 90 ? 1 : age < 120 ? 0.25 : 1 - ramp(age, 120, 200);
  const lit = age >= 0 && age < 130;
  const burn = age < 0 ? 0 : 1 - ramp(t, s.end - 170, s.end - 15);
  const sky: Xy = { x: at.x + cx * PX * u, y: at.y + cy * PX * u };
  const leap = 1 - ramp(age, -10, 45);
  const size = 0.5 + 0.5 * formed;
  return (
    <>
      <g transform={`translate(${at.x} ${at.y}) scale(${PX * u})`}>
        {burn > 0 && Picture(picture(`scorch${s.seed}`, () => scorch(s.seed)), colors, burn * 0.6)}
        {burn > 0 && Picture(picture(`cracks${s.seed}`, () => cracks(s.seed)), colors, 1 - ramp(age, 60, 220))}
        {age >= 0 && age < 160 && <ellipse cx={0} cy={16} rx={12 + age / 10} ry={6 + age / 20} fill={colors.F} opacity={0.7 * (1 - age / 160)} />}
        {age >= 40 && Picture(picture(`rain${s.seed}:${Math.floor(age / 40) % 6}`, () => downpour([cx, cy + 7], s.w, Math.floor(age / 40) % 6)), colors, cloudShows * 0.9)}
        {stroke > 0 && <path d={`M${cx} ${cy}L0 16`} fill="none" stroke={colors.a} stroke-width={12} stroke-linecap="round" opacity={stroke * 0.3} />}
        {stroke > 0 && Picture(picture(`bolt${s.seed}:${age < 90 ? 0 : 1}`, () => bolt([cx, cy + 3], s.seed * 7 + (age < 90 ? 0 : 3), age < 90 ? 6 : 2)), colors, stroke)}
        <g transform={`translate(${cx} ${cy}) scale(${size})`}>{Picture(picture(`cloud${s.w}:${phase}:${lit}`, () => stormCloud(s.w, phase, lit)), colors, cloudShows)}</g>
      </g>
      {flight && leap > 0 && leader(from, at, sky, s.seed + phase, u, colors, leap)}
    </>
  );
}

/** The leap from his crystal (`a`) to the cloud (`c`): one jagged line straight for the square (`b`), then up to its cloud; its glow, its edge and its white-hot middle. */
function leader(a: Xy, b: Xy, c: Xy, seed: number, u: number, colors: FxAt["colors"], opacity: number) {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const len = Math.hypot(dx, dy) || 1;
  const near = Math.max(0.1, 1 - (100 * u) / len);
  const n = Math.min(16, Math.max(3, Math.round(len / (32 * u))));
  const points = Array.from({ length: n + 1 }, (_, i) => {
    const k = i / n;
    const off = i === 0 || i === n ? 0 : (hash(seed, i) - 0.5) * 26 * u;
    // (Close to the line from him to the square, until it's over the squares round it.)
    const up = k < near ? (0.35 * k) / near : 0.35 + (0.65 * (k - near)) / (1 - near);
    return `${(a.x + dx * k + (c.x - b.x) * up - (dy / len) * off).toFixed(1)},${(a.y + dy * k + (c.y - b.y) * up + (dx / len) * off).toFixed(1)}`;
  }).join(" ");
  return (
    <g fill="none" stroke-linejoin="round" opacity={opacity}>
      <polyline points={points} fill="none" stroke={colors.a} stroke-width={11 * u} opacity={0.3} />
      <polyline points={points} fill="none" stroke={colors.o} stroke-width={4.5 * u} />
      <polyline points={points} fill="none" stroke={colors.f} stroke-width={2 * u} />
    </g>
  );
}

const STRIKES: readonly Storm[] = [
  { seed: 3, cloud: [-13, -36], w: 42, hit: 0, end: 380 },
  { seed: 5, cloud: [13, -37], w: 46, hit: 0, end: 380 },
  { seed: 8, cloud: [0, -38], w: 60, hit: 0, end: 380 },
];

export const STORM_WIZARD_FX: ChampionFx = {
  move: (a) => storm(a, { seed: 1, cloud: [0, -37], w: 48, hit: 90, end: 450 }),
  strike: (a) => storm(a, STRIKES[a.i]!),
};
