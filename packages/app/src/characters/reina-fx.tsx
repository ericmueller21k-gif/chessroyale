/**
 * Reina's effects on the board (champion-fx.tsx). Her magic moves as a queen does. Play move: her crown rides a straight line of light to the
 * piece and lands on it in a queen's eight rays. Strike: a line of light down the king's file, one along his rank, then both diagonals with the
 * first two lit again, all crossing on him, and the board's own squares fly out. In her palette, so a chroma colors the light's edge.
 */
import type { ChampionFx, FxAt, Xy } from "./champion-fx.tsx";

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const between = (a: Xy, b: Xy, k: number): Xy => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
/** The queen's eight ways, straight then slantwise. */
const WAYS = [[0, -1], [1, 0], [0, 1], [-1, 0], [0.71, -0.71], [0.71, 0.71], [-0.71, 0.71], [-0.71, -0.71]] as const;

/** A line of light, pointed at both ends (widest from `near` of its length to near its end): her gem's color at its edge, gold, and white-hot in the middle. */
function light(a: Xy, b: Xy, w: number, c: FxAt["colors"], near = 0.15) {
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const [nx, ny] = [(a.y - b.y) / len, (b.x - a.x) / len];
  const blade = (half: number, fill: string) => {
    const side = (k: number, s: number) => `${a.x + (b.x - a.x) * k + nx * half * s} ${a.y + (b.y - a.y) * k + ny * half * s}`;
    return <polygon fill={fill} points={`${a.x} ${a.y} ${side(near, 1)} ${side(0.9, 1)} ${b.x} ${b.y} ${side(0.9, -1)} ${side(near, -1)}`} />;
  };
  return [blade(w, c.Z!), blade(w * 0.7, c.s!), blade(w * 0.34, c.f!)];
}
/** Her crown, `r` to each side of its middle. */
const crown = ({ x, y }: Xy, r: number, c: FxAt["colors"]) => (
  <g transform={`translate(${x} ${y}) scale(${r})`}>
    <polygon points="-1 .62 -1.1 -.5 -.5 -.02 0 -.85 .5 -.02 1.1 -.5 1 .62" fill={c.G} stroke={c.e} stroke-width="0.16" stroke-linejoin="round" />
    <circle cx="0" cy="0.25" r="0.2" fill={c.Z} />
  </g>
);
/** The light from her wand to the square, its head there at `lands` and its tail after it. */
const flightOf = ({ from, at, u, colors }: FxAt, k: number, tail: number) => (k > 0 && tail < 1 ? light(between(from, at, clamp(tail)), between(from, at, clamp(k)), 9 * u, colors, 0.8) : null);

export const REINA_FX: ChampionFx = {
  move(a) {
    const { t, from, at, u, colors: c, flight } = a;
    const k = clamp(t / 130);
    const open = clamp((t - 130) / 130);
    const fade = clamp((430 - t) / 170);
    return (
      <>
        {flight && flightOf(a, k, (t - 90) / 130)}
        {open > 0 && (
          <g style={{ opacity: fade }}>
            {WAYS.map(([x, y]) => light({ x: at.x + x * (28 + 30 * open) * u, y: at.y + y * (28 + 30 * open) * u }, { x: at.x + x * (36 + 58 * open) * u, y: at.y + y * (36 + 58 * open) * u }, 9 * u, c))}
          </g>
        )}
        {(flight || k === 1) && <g style={{ opacity: fade }}>{crown(k < 1 ? between(from, { x: at.x, y: at.y - 46 * u }, k) : { x: at.x, y: at.y - (46 + 14 * open) * u }, 25 * u, c)}</g>}
      </>
    );
  },
  strike(a) {
    const { t, i, at, u, colors: c, flight } = a;
    // Each line runs the way she swings the wand: down, across toward her left, and up the slant.
    const grown = clamp((t + 40) / 90);
    const out = clamp((370 - t) / 210);
    const line = ([x, y]: readonly [number, number], w: number, k = grown) =>
      light({ x: at.x - x * 94 * u, y: at.y - y * 94 * u }, { x: at.x + x * 94 * (2 * k - 1) * u, y: at.y + y * 94 * (2 * k - 1) * u }, w * (0.45 + 0.55 * out) * u, c);
    const far = (26 + 50 * clamp(t / 260)) * u;
    const chip = 8 * u;
    return (
      <>
        {flight && flightOf(a, (t + 60) / 60, (t - 10) / 90)}
        {grown > 0 && (
          <g style={{ opacity: out }}>
            {i === 0 && line([0, 1], 14)}
            {i === 1 && line([-1, 0], 14)}
            {i === 2 && [line([0, 1], 7, 1), line([-1, 0], 7, 1), line([0.92, -0.92], 11), line([-0.92, -0.92], 11)]}
            {i === 2 && t > 0 && WAYS.map(([x, y], n) => <rect key={n} x={at.x + (x * 0.92 - y * 0.38) * far - chip} y={at.y + (y * 0.92 + x * 0.38) * far - chip} width={chip * 2} height={chip * 2} fill={n % 2 ? c.l : c.n} stroke={c.e} stroke-width={1.5 * u} />)}
          </g>
        )}
      </>
    );
  },
};
