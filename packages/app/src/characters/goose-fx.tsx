/**
 * The Goose's effects on the board (champion-fx.tsx). Play move: a honk rolls out of his beak to the square in rings, and its last ring
 * spreads round the piece. Strike: three pecks, from the left, the right and straight above, each knocking feathers loose. The rings are
 * his scarf's color and the feathers his own, so a chroma colors them; a peck is his beak, cap and goggles, as he is.
 */
import type { ChampionFx, Xy } from "./champion-fx.tsx";

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const poly = (...ps: readonly (readonly [number, number])[]) => ps.map((p) => p.join(",")).join(" ");
/** The way from `a` to `b`, in degrees (0: right, 90: down). */
const heading = (a: Xy, b: Xy) => (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;

/** One sound wave, bulging the way it goes (right), `h` tall either side of the line; dark behind the color, so it reads on every square. */
const wave = (key: string, transform: string, h: number, thick: number, ink: string, color: string, opacity: number) => {
  const d = `M${-h * 0.35} ${-h} Q${h * 0.55} 0 ${-h * 0.35} ${h}`;
  return (
    <g key={key} transform={transform} style={{ opacity, fill: "none", strokeLinecap: "round" }}>
      <path d={d} style={{ stroke: ink, strokeWidth: thick + 4 }} />
      <path d={d} style={{ stroke: color, strokeWidth: thick }} />
    </g>
  );
};

const FEATHER = poly([-11, 0], [-5, -4], [5, -4], [11, 0], [5, 4], [-5, 4]);
/** `n` feathers knocked loose from the square's middle, spreading for `life` ms and dropping a little, each turning its own way. */
const feathers = (n: number, seed: number, t: number, life: number, { at, u, colors }: { at: Xy; u: number; colors: Readonly<Record<string, string>> }) => {
  const k = clamp(t / life);
  if (t < 0 || k >= 1) return null;
  const out = 1 - (1 - k) ** 2;
  return Array.from({ length: n }, (_, i) => {
    const way = ((i + seed * 0.37) / n) * 2 * Math.PI;
    const far = 26 + ((i * 17 + seed * 11) % 5) * 6;
    const x = Math.cos(way) * far * out;
    const y = Math.sin(way) * far * out * 0.8 + 16 * k * k;
    return (
      <g key={`f${i}`} transform={`translate(${at.x} ${at.y}) scale(${u}) translate(${x} ${y}) rotate(${(way * 180) / Math.PI + (i % 2 ? 150 : -150) * k})`} style={{ opacity: Math.min(1, (1 - k) * 2.2) }}>
        <polygon points={FEATHER} style={{ fill: colors.a, stroke: colors.k, strokeWidth: 2.5 }} />
        <line x1={-8} y1={0} x2={8} y2={0} style={{ stroke: colors.c, strokeWidth: 2 }} />
      </g>
    );
  });
};

/** When each ring of the honk leaves him (ms), and how long it takes to reach the square. */
const RINGS = [0, 45, 90] as const;
const ROLL = 130;

/** Where each peck comes from (degrees round the square's middle, 0 its right) and where it lands from the middle. */
const PECKS = [
  { from: 215, to: [-10, -4] },
  { from: -35, to: [10, -2] },
  { from: -90, to: [0, 4] },
] as const;
/** His head pecking to the right, his beak's tip at 0,0, in hundredths of a square: neck, cap, face, goggles, beak. */
const head = (c: Readonly<Record<string, string>>) => (
  <g style={{ stroke: c.k, strokeWidth: 3, strokeLinejoin: "round" }}>
    <polygon points={poly([-76, -8], [-50, -10], [-50, 10], [-76, 8])} style={{ fill: c.a }} />
    <polygon points={poly([-78, -10], [-68, -11], [-68, 11], [-78, 10])} style={{ fill: c.R }} />
    <circle cx={-42} cy={0} r={15} style={{ fill: c.a }} />
    <polygon points={poly([-58, -4], [-52, -15], [-42, -18], [-33, -14], [-35, -5], [-47, -1], [-49, 9], [-57, 8])} style={{ fill: c.h }} />
    <circle cx={-34} cy={-3} r={7.5} style={{ fill: c.T, stroke: c.g, strokeWidth: 3.5 }} />
    <polygon points={poly([-29, -8], [0, 0], [-28, 9])} style={{ fill: c.o }} />
    <line x1={-28} y1={2} x2={-5} y2={0.5} style={{ stroke: c.j, strokeWidth: 2 }} />
  </g>
);
const BURST = [15, 60, 105, 165, 210, 250, 300, 340] as const;

export const GOOSE_FX: ChampionFx = {
  move: ({ t, from, at, u, colors, flight }) => {
    const turn = heading(from, at);
    const landed = t - ROLL * 0.6;
    const spread = clamp(landed / 330);
    return (
      <>
        {flight &&
          RINGS.map((go, i) => {
            const p = (t - go) / ROLL;
            if (p < 0 || p >= 1) return null;
            return wave(`w${i}`, `translate(${from.x + (at.x - from.x) * p} ${from.y + (at.y - from.y) * p}) rotate(${turn}) scale(${u})`, 14 + 16 * p, 6, colors.k!, colors.R!, 1 - 0.3 * p);
          })}
        {landed >= 0 &&
          [0, 1].map((i) => {
            const k = clamp(spread * 1.25 - i * 0.25);
            const r = (24 + 46 * k) * u;
            const opacity = (1 - k) * (k > 0 || i === 0 ? 1 : 0);
            return (
              <g key={`r${i}`} style={{ opacity, fill: "none" }}>
                <circle cx={at.x} cy={at.y} r={r} style={{ stroke: colors.k, strokeWidth: 9 * u }} />
                <circle cx={at.x} cy={at.y} r={r} style={{ stroke: i ? colors.F : colors.R, strokeWidth: 5 * u }} />
              </g>
            );
          })}
        {feathers(3, 2, t - ROLL, 300, { at, u, colors })}
      </>
    );
  },
  strike: ({ t, i, from, at, u, colors, flight }) => {
    const { from: side, to } = PECKS[i]!;
    // In over the lead, its tip in at the hit, held a beat, and back out.
    const back = t < 0 ? 16 * (-t / 60) ** 2 : t < 50 ? 0 : 16 * clamp((t - 50) / 110);
    const shown = t < 0 ? clamp((t + 60) / 25) : clamp((170 - t) / 70);
    const tip = { x: at.x + to[0] * u, y: at.y + to[1] * u };
    const k = clamp(t / 260);
    const p = (t + 60) / 80;
    return (
      <g>
        {flight && p < 1 && wave("w", `translate(${from.x + (at.x - from.x) * p} ${from.y + (at.y - from.y) * p}) rotate(${heading(from, at)}) scale(${u})`, 16 + 10 * p, 6, colors.k!, colors.R!, 0.9)}
        {t >= 0 && k < 1 && (
          <g transform={`translate(${tip.x} ${tip.y}) rotate(${i * 25}) scale(${u})`} style={{ opacity: Math.min(1, (1 - k) * 1.8), strokeLinecap: "round" }}>
            {BURST.map((a) => (
              <g key={a} transform={`rotate(${a})`}>
                <line x1={14 + 26 * k} y1={0} x2={30 + 30 * k} y2={0} style={{ stroke: colors.k, strokeWidth: 9 }} />
                <line x1={14 + 26 * k} y1={0} x2={30 + 30 * k} y2={0} style={{ stroke: colors.F, strokeWidth: 5 }} />
              </g>
            ))}
          </g>
        )}
        {shown > 0 && (
          // (From the left his picture is turned over, so his cap stays on top.)
          <g transform={`translate(${tip.x} ${tip.y}) rotate(${side}) scale(${-u} ${i === 0 ? -u : u}) translate(${-back} 0)`} style={{ opacity: shown }}>
            {head(colors)}
          </g>
        )}
        {feathers(i === 2 ? 7 : 5, i + 3, t, 370, { at, u, colors })}
      </g>
    );
  },
};
