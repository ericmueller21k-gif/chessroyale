/**
 * The God Queen's effects on the board (champion-fx.tsx): light off her sword's edge. Play move: a crescent of it flies to the piece and
 * opens round it like the wings on her crown. Strike: three long cuts, one down each slant and one straight across, the cross from her armor
 * lighting up on the last. Gold with a white core, edged in her skirt's darkest color (a chroma's too), so they show on any square and beside any piece.
 */
import type { ChampionFx, FxAt, Xy } from "./champion-fx.tsx";

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const between = (a: Xy, b: Xy, k: number): Xy => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });

/** A crescent from `a` to `b`, its back bowed out by `bow` to the right of that way and `thick` through its middle; `k`: how much of it is cut so far. */
function crescent(a: Xy, b: Xy, bow: number, thick: number, { u, colors: c }: Pick<FxAt, "u" | "colors">, k = 1) {
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const [nx, ny] = [(a.y - b.y) / len, (b.x - a.x) / len];
  const mid = between(a, b, 0.5);
  const bend = (by: number): Xy => ({ x: mid.x + nx * 2 * by, y: mid.y + ny * 2 * by });
  const shape = (out: number, inn: number) => {
    // (The curves' first `k`: their control points and end, cut where the light has got to.)
    const [o, i] = [bend(out), bend(inn)];
    const end = between(between(a, o, k), between(o, b, k), k);
    const back = between(between(a, i, k), between(i, b, k), k);
    const tip = between(end, back, 0.5);
    const [co, ci] = [between(a, o, k), between(a, i, k)];
    return `M${a.x} ${a.y} Q${co.x} ${co.y} ${tip.x} ${tip.y} Q${ci.x} ${ci.y} ${a.x} ${a.y}`;
  };
  return [
    <path fill={c.g} stroke={c.v} stroke-width={6 * u} stroke-linejoin="round" d={shape(bow, bow - thick)} />,
    <path fill={c.w} d={shape(bow - thick * 0.42, bow - thick * 0.72)} />,
  ];
}
/** The cross on her breastplate, in light: `r` to its top, its foot longer. */
const cross = ({ x, y }: Xy, r: number, { u, colors: c }: Pick<FxAt, "u" | "colors">) => (
  <g transform={`translate(${x} ${y})`}>
    <polygon fill={c.g} stroke={c.v} stroke-width={6 * u} stroke-linejoin="round" points={star(r, 1, 0.23, 0.84, 1.35)} />
    <polygon fill={c.w} points={star(r, 0.56, 0.08, 0.44, 0.8)} />
  </g>
);
/** A four-pointed star's corners: up, its waist, to each side, and down. */
const star = (r: number, up: number, waist: number, side: number, down: number) =>
  [[0, -up], [waist, -waist], [side, 0], [waist, waist], [0, down], [-waist, waist], [-side, 0], [-waist, -waist]].map(([x, y]) => `${x! * r} ${y! * r}`).join(" ");
/** The crescent on its way from her sword, its back to the front: `k` of the way there, `r` to each of its tips. */
function flying(fx: FxAt, k: number, r: number) {
  const { from, at } = fx;
  const len = Math.hypot(at.x - from.x, at.y - from.y) || 1;
  const [dx, dy] = [(at.x - from.x) / len, (at.y - from.y) / len];
  const p = between(from, at, k);
  return crescent({ x: p.x - dy * r - dx * r * 0.7, y: p.y + dx * r - dy * r * 0.7 }, { x: p.x + dy * r - dx * r * 0.7, y: p.y - dx * r - dy * r * 0.7 }, r, r * 0.86, fx);
}

/** Each cut's ends, in hundredths of a square from the target's middle, and how far it bows: down each slant, then across. */
const CUTS = [[-58, -56, 58, 54, -18], [58, -56, -58, 54, 18], [-78, 4, 78, 4, -18]] as const;

export const GOD_QUEEN_FX: ChampionFx = {
  move(a) {
    const { t, at, u, flight } = a;
    const k = clamp(t / 130);
    const open = 1 - (1 - clamp((t - 120) / 170)) ** 2;
    const fade = clamp((430 - t) / 170);
    // (Tips at the square's top and bottom edges once they're open.)
    const wing = (side: 1 | -1) => {
      const x = at.x + side * (12 + 24 * open) * u;
      const y = (24 + 25 * open) * u;
      return crescent({ x: x + side * 6 * open * u, y: at.y - y }, { x, y: at.y + y }, -side * (24 + 8 * open) * u, -side * (24 + 10 * open) * u, a);
    };
    return (
      <>
        {flight && k < 1 && flying(a, k, (26 + 14 * k) * u)}
        {t >= 120 && (
          <g style={{ opacity: fade }}>
            {wing(-1)}
            {wing(1)}
          </g>
        )}
      </>
    );
  },
  strike(a) {
    const { t, i, at, u, flight } = a;
    const cut = clamp((t + 40) / 100);
    const out = clamp((370 - t) / 210);
    const [x1, y1, x2, y2, bow] = CUTS[i]!;
    return (
      <>
        {flight && t < 0 && flying(a, clamp((t + 60) / 60), 34 * u)}
        {cut > 0 && (
          <g style={{ opacity: out }}>
            {crescent({ x: at.x + x1 * u, y: at.y + y1 * u }, { x: at.x + x2 * u, y: at.y + y2 * u }, bow * u, Math.sign(bow) * (10 + 26 * out) * u, a, cut)}
            {i === 2 && t > 30 && cross(at, (38 + 24 * clamp((t - 30) / 120)) * u, a)}
          </g>
        )}
      </>
    );
  },
};
