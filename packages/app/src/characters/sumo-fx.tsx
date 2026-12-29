/**
 * The Sumo Wrestler's effects on the board (champion-fx.tsx): for Play move, the ring of air his palm throws, which grows as it flies and
 * bursts round the square; for a strike, three blows of his open hand, each left on the boss's king as a big handprint in his paint, the last
 * with both hands at once. Pixel art like the rest of him, in his paint's own colors (sumo.ts), so a chroma colors them.
 */
import type { ChampionFx, FxAt } from "./champion-fx.tsx";

/** A picture as one SVG path per color, a unit a pixel, its middle at (0, 0). */
type Art = readonly (readonly [key: string, d: string])[];
/** Drawn by `key(x, y)` for each pixel's middle, from the picture's middle; "" is nothing. Painted the first time it's shown. */
function art(w: number, h: number, key: (x: number, y: number) => string): () => Art {
  let made: Art | undefined;
  return () => (made ??= painted(w, h, key));
}
function painted(w: number, h: number, key: (x: number, y: number) => string): Art {
  const paths = new Map<string, string>();
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; ) {
      const k = key(x + 0.5 - w / 2, y + 0.5 - h / 2);
      let n = 1;
      while (x + n < w && key(x + n + 0.5 - w / 2, y + 0.5 - h / 2) === k) n++;
      if (k) paths.set(k, `${paths.get(k) ?? ""}M${x - w / 2} ${y - h / 2}h${n}v1h${-n}z`);
      x += n;
    }
  return [...paths];
}
/** His hand's pads, as [from, to, thick]: the heel and the ball of his palm, four fingers and a thumb. */
const PADS = [
  [[-1.4, 6], [2.2, 5.8], 4.2],
  [[-2, 2], [3.4, 1.8], 2.9],
  [[-4.6, -1.6], [-6.6, -6.6], 1.35],
  [[-1.4, -2.4], [-2.2, -9.2], 1.45],
  [[2, -2.4], [2.2, -8.8], 1.45],
  [[5.1, -1.2], [6.6, -6], 1.3],
  [[-5.4, 4], [-9.4, 0.8], 1.6],
] as const;
/** How far inside the nearest pad a point is (below 0: outside them all). */
const inside = (x: number, y: number) =>
  Math.max(
    ...PADS.map(([[ax, ay], [bx, by], r]) => {
      const [dx, dy] = [bx - ax, by - ay];
      const k = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
      return r - Math.hypot(x - ax - dx * k, y - ay - dy * k);
    }),
  );
const HAND = art(24, 24, (x, y) => {
  const d = inside(x, y);
  return d <= -1.1 ? "" : d <= 0 ? "k" : x + y * 1.2 < -4.5 ? "1" : x + y * 1.4 > 8 ? "3" : "2";
});
/** A ring of air seen as it comes, thicker and brighter at its top. */
const RING = art(17, 17, (x, y) => {
  const d = Math.hypot(x, y);
  return d > 8.5 || d < 4.6 ? "" : d > 7.6 || d < 5.4 ? "F" : "f";
});

/** A paint color of his; in Stained Glass a pane's (stained-glass.ts), a different one for each hand `n`. */
const paint = (colors: FxAt["colors"], key: string, n: number) => (colors[`${key}${n}` in colors ? `${key}${n}` : key]);
const picture = (a: () => Art, colors: FxAt["colors"], n = 0) => a().map(([k, d]) => <path key={k} d={d} fill={/[1-3]/.test(k) ? paint(colors, k, n) : colors[k]} />);
const fade = (t: number, from: number, to: number) => Math.max(0, Math.min(1, (to - t) / (to - from)));
/** Eight ways out from the middle, starting a little turned. */
const WAYS = [[0.38, -0.92], [0.92, -0.38], [0.92, 0.38], [0.38, 0.92], [-0.38, 0.92], [-0.92, 0.38], [-0.92, -0.38], [-0.38, -0.92]] as const;
/** Square drops thrown out to `r` in every direction, two by two. */
const drops = (r: number, size: number, color: (i: number) => string | undefined) =>
  WAYS.map(([x, y], i) => {
    const d = r * (i % 2 ? 0.8 : 1);
    const s = i % 2 ? size * 0.7 : size;
    return <rect key={i} x={x * d - s / 2} y={y * d - s / 2} width={s} height={s} fill={color(i)} />;
  });

/** When Play move's ring reaches the square: the piece moves at 350. */
const LANDS_AT = 190;
/** A strike's prints: where on the king, how big, turned how far, and which hand (1 his right, -1 his left). */
const PRINTS = [
  [{ x: -14, y: -8, size: 4.4, turn: -14, side: 1 }],
  [{ x: 15, y: 3, size: 4.4, turn: 14, side: -1 }],
  [{ x: -39, y: 0, size: 4.3, turn: -6, side: 1 }, { x: 39, y: 0, size: 4.3, turn: 6, side: -1 }],
] as const;

export const SUMO_FX: ChampionFx = {
  move: ({ t, from, at, u, colors, flight }) => {
    if (t < LANDS_AT) {
      if (!flight) return null;
      // The ring, and two smaller ones in its wake.
      return (
        <g shape-rendering="crispEdges">
          {[2, 1, 0].map((n) => {
            const k = (t - n * 26) / LANDS_AT;
            if (k < 0) return null;
            return (
              <g key={n} transform={`translate(${from.x + (at.x - from.x) * k} ${from.y + (at.y - from.y) * k}) scale(${(2 + 2.6 * k) * (1 - 0.24 * n) * u})`} opacity={1 - 0.3 * n}>
                {picture(RING, colors)}
              </g>
            );
          })}
        </g>
      );
    }
    const a = t - LANDS_AT;
    // It bursts round the square, and his paint is on the air for a moment.
    const out = 1 - (1 - Math.min(1, a / 180)) ** 2;
    return (
      <g transform={`translate(${at.x} ${at.y}) scale(${u})`} opacity={fade(a, 110, 245)} shape-rendering="crispEdges">
        <g transform={`scale(${4.6 + 5 * out})`} opacity={1 - 0.55 * out}>{picture(RING, colors)}</g>
        <g transform={`scale(${3.1 * (1 + 0.25 * fade(a, 0, 60))})`}>{picture(HAND, colors)}</g>
        {drops(34 + 48 * out, 9, (i) => (i % 2 ? colors.F : colors.f))}
      </g>
    );
  },
  strike: ({ t, i, from, at, u, colors, flight }) => {
    if (t < 0 && !flight) return null;
    const coming = Math.max(0, -t / 60);
    const far = Math.hypot(from.x - at.x, from.y - at.y) || 1;
    const back = Math.min(far, 34 * u) * coming;
    const last = i === 2;
    const out = 1 - (1 - Math.min(1, Math.max(0, t) / 220)) ** 2;
    // It's pressed flat as it lands, then runs down a little as it dries.
    const flat = t < 0 ? 0 : fade(t, 0, 80);
    return (
      <g transform={`translate(${at.x + ((from.x - at.x) / far) * back} ${at.y + ((from.y - at.y) / far) * back}) scale(${u})`} shape-rendering="crispEdges">
        {t >= 0 && (
          <g opacity={fade(t, 60, 300)}>
            <g transform={`scale(${(last ? 6 : 5) + 4.4 * out})`} opacity={1 - 0.5 * out}>{picture(RING, colors)}</g>
            {drops((last ? 50 : 42) + 38 * out, last ? 11 : 9, (n) => paint(colors, n % 2 ? "1" : "2", n % 5))}
          </g>
        )}
        <g opacity={t < 0 ? 0.9 - 0.3 * coming : fade(t, 210, 368)}>
          {PRINTS[i]!.map(({ x, y, size, turn, side }, n) => (
            <g key={n} transform={`translate(${x * (1 - coming)} ${y}) rotate(${turn}) scale(${side * size * (1 - 0.35 * coming + 0.12 * flat)} ${size * (1 - 0.35 * coming - 0.1 * flat)})`}>
              {picture(HAND, colors, (i + n * 2) % 5)}
            </g>
          ))}
        </g>
      </g>
    );
  },
};
