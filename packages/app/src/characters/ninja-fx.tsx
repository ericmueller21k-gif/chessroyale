/**
 * The Ninja's effects on the board (champion-fx.tsx). Play move: three throwing stars leave his open hand one after another, spin to the square and stick
 * round the piece. Strike: three cuts, each a dash of his from the dock and a blade's crescent across the boss's king, the last the widest.
 * Steel, sparks and shadow are his own colors; the stars' trails and bosses and the cuts' edges are his headband's,
 * so a chroma colors them.
 */
import type { ChampionFx, Xy } from "./champion-fx.tsx";

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const along = (a: Xy, b: Xy, k: number): Xy => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
/** The unit step to the left of the way from `a` to `b`. */
const across = (a: Xy, b: Xy): Xy => {
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  return { x: -(b.y - a.y) / len, y: (b.x - a.x) / len };
};
const off = (p: Xy, n: Xy, d: number): Xy => ({ x: p.x + n.x * d, y: p.y + n.y * d });
/** The color of trail or edge `i`: his headband's, or in Stained Glass a pane's of his cloth (stained-glass.ts), a different one for each. */
const tint = (colors: Readonly<Record<string, string>>, i: number) => (`b${i}` in colors ? colors[`b${i}`] : colors.r);
const poly = (...ps: Xy[]) => ps.map((p) => `${p.x},${p.y}`).join(" ");

/** A star of radius 100: four swept points, and the lit half of each. */
const spoke = (deg: number, r: number): Xy => ({ x: r * Math.sin((deg * Math.PI) / 180), y: -r * Math.cos((deg * Math.PI) / 180) });
const QUARTERS = [0, 90, 180, 270];
const STAR = poly(...QUARTERS.flatMap((q) => [spoke(q, 100), spoke(q + 52, 40)]));
const LIT = QUARTERS.map((q) => poly(spoke(q, 88), spoke(q - 38, 36), { x: 0, y: 0 }));

/** The three stars: when each leaves (ms), where it sticks from the square's middle, how far its flight bows, the angle it rests at. */
const STARS = [
  { go: 0, to: [-25, -15], bow: -8, rest: 12 },
  { go: 45, to: [20, -21], bow: 6, rest: -22 },
  { go: 90, to: [4, 25], bow: -6, rest: 38 },
] as const;
const FLY = 130;
const SIZE = 19;

/** The three cuts: from and to, from the square's middle, and how thick. */
const CUTS = [
  { a: [-66, -66], b: [66, 66], w: 14 },
  { a: [66, -66], b: [-66, 66], w: 14 },
  { a: [-90, 8], b: [90, -8], w: 19 },
] as const;

export const NINJA_FX: ChampionFx = {
  move: ({ t, from, at, u, colors, flight }) => {
    const fade = clamp((440 - t) / 110);
    return STARS.map(({ go, to, bow, rest }, i) => {
      const p = (t - go) / FLY;
      if (p < 0 || (p < 1 && !flight)) return null;
      const end = { x: at.x + to[0] * u, y: at.y + to[1] * u };
      const n = across(from, end);
      const where = (k: number) => off(along(from, end, k), n, bow * u * Math.sin(k * Math.PI));
      const flying = p < 1;
      const c = flying ? where(p) : end;
      const since = t - go - FLY;
      // Spinning in, then quivering as it sticks.
      const turn = flying ? rest - 540 * (1 - p) : flight ? rest + 11 * Math.sin(since / 14) * Math.exp(-since / 45) : rest;
      const r = SIZE * u * (flying ? 0.75 + 0.35 * p : 1);
      const tail = where(Math.max(0, p - 0.38));
      return (
        <g key={i} opacity={fade}>
          {flying && <polygon points={poly(tail, off(c, n, 6 * u), off(c, n, -6 * u))} fill={tint(colors, i)} opacity={0.6} />}
          {!flying && since < 120 && [-50, 10, 70].map((a) => {
            const [near, far] = [16 + since * 0.1, 26 + since * 0.14].map((d) => spoke(a + rest * 2, d * u));
            return <line key={a} x1={c.x + near!.x} y1={c.y + near!.y} x2={c.x + far!.x} y2={c.y + far!.y} stroke={colors.F} stroke-width={3 * u} opacity={1 - since / 120} />;
          })}
          <g transform={`translate(${c.x} ${c.y}) rotate(${turn}) scale(${r / 100})`}>
            <polygon points={STAR} fill={colors.G} stroke={colors.k} stroke-width={14} />
            {LIT.map((d, k) => (
              <polygon key={k} points={d} fill={colors.y} />
            ))}
            <circle cx={0} cy={0} r={20} fill={tint(colors, i)} stroke={colors.k} stroke-width={10} />
          </g>
        </g>
      );
    });
  },
  strike: ({ t, i, from, at, u, colors, flight }) => {
    const cut = CUTS[i]!;
    const [a, b] = [cut.a, cut.b].map(([x, y]) => ({ x: at.x + x * u, y: at.y + y * u })) as [Xy, Xy];
    const grown = 1 - (1 - clamp((t + 15) / 75)) ** 2;
    const tip = along(a, b, grown);
    const n = across(a, b);
    const mid = along(a, tip, 0.5);
    /** A blade's shape: from the cut's start to its tip, bowed, `w` thick at its middle. */
    const blade = (w: number) => {
      const [out, back] = [off(mid, n, (18 * grown + w) * u), off(mid, n, (18 * grown - w) * u)];
      return `M${a.x} ${a.y} Q${out.x} ${out.y} ${tip.x} ${tip.y} Q${back.x} ${back.y} ${a.x} ${a.y} Z`;
    };
    const thin = 1 - clamp((t - 80) / 170);
    const fade = clamp((370 - t) / 200);
    // His dash: a streak whose tail catches its head up at the square.
    const [head, tail] = [clamp((t + 60) / 60), clamp((t + 15) / 75)];
    const [h, m, z] = [head, tail + (head - tail) * 0.8, tail].map((k) => along(from, at, k)) as [Xy, Xy, Xy];
    const side = across(from, at);
    const flown = 1 - (1 - clamp(t / 300)) ** 2;
    return (
      <g>
        {flight && tail < 1 && (
          <>
            <polygon points={poly(z, off(m, side, 9 * u), h, off(m, side, -9 * u))} fill={colors.k} opacity={0.75} />
            <polygon points={poly(z, off(m, side, 3 * u), h, off(m, side, -3 * u))} fill={tint(colors, 4 - i)} />
          </>
        )}
        {grown > 0 && (
          <g opacity={fade}>
            <path d={blade(cut.w * thin + 2.5)} fill={colors.k} />
            <path d={blade(cut.w * thin + 0.5)} fill={tint(colors, 4 - i)} />
            <path d={blade(cut.w * thin * 0.6)} fill={colors.f} />
            {t > 0 && [-1, -0.6, 0.5, 0.8, 1].map((way, k) => {
              const s = off(along(at, way < 0 ? a : b, Math.abs(way) * (0.25 + 0.6 * flown)), n, (k % 2 ? -1 : 1) * (8 + 20 * flown) * u);
              const size = (k % 2 ? 5 : 7) * u * (1 - 0.6 * flown);
              return <polygon key={k} points={poly({ x: s.x, y: s.y - size }, { x: s.x + size, y: s.y }, { x: s.x, y: s.y + size }, { x: s.x - size, y: s.y })} fill={k % 2 ? colors.o : colors.F} />;
            })}
          </g>
        )}
      </g>
    );
  },
};
