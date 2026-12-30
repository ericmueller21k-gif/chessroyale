/**
 * The Stargazer's effects on the board (champion-fx.tsx): for Play move, a shooting star that leaves her planet and bursts into small stars
 * on the square; for a strike, three zodiac signs that light up one after another as constellations and hit the boss's king, the last with
 * her planet's full beam. Their colors are her planet's own (stargazer.ts PLANET: one for Play move, one for a strike), so no chroma
 * hides them, and her stars'. The signs are drawn here as dots and lines.
 */
import type { ChampionFx, FxAt } from "./champion-fx.tsx";
import { PLANET } from "./stargazer.ts";

type Pt = readonly [number, number];
/** A sign: its lines, each a list of points from -10 to 10. A star sits at each line's two ends and a dot at every point in between. */
type Sign = readonly (readonly Pt[])[];
const mirror = (line: readonly Pt[]): Pt[] => line.map(([x, y]) => [-x, y]);
const turn = (line: readonly Pt[]): Pt[] => line.map(([x, y]) => [-x, -y]);
/** A small closed ring. */
const ring = (x: number, y: number, r: number): Pt[] => ([[0, -1], [0.87, -0.5], [0.87, 0.5], [0, 1], [-0.87, 0.5], [-0.87, -0.5], [0, -1]] as const).map(([a, b]) => [x + a * r, y + b * r]);
/** The first two humps that Virgo and Scorpio share. */
const HUMPS: Sign = [[[-10, -7], [-7.5, -5], [-7.5, 6]], [[-7.5, -5], [-5, -8], [-2.5, -5], [-2.5, 6]]];
const HORN: Pt[] = [[-9, -3], [-8, -7], [-4, -9], [-1, -4], [0, 9]];
const CLAW: Pt[] = [[-8, -4], [-4, -8], [3, -8], [9, -5]];
const WAVE: Pt[] = [[-10, -2], [-6, -6], [-3, -2], [1, -6], [4, -2], [9, -6]];
const FISH: Pt[] = [[-8, -9], [-4, -4], [-3, 0], [-4, 4], [-8, 9]];
/** The twelve signs of the zodiac, in the year's order. */
export const SIGNS: Readonly<Record<string, Sign>> = {
  aries: [HORN, mirror(HORN)],
  taurus: [ring(0, 4, 5.5), [[-8, -10], [-5, -4], [0, -1.5], [5, -4], [8, -10]]],
  gemini: [[[-8, -10], [-3.5, -7.5], [3.5, -7.5], [8, -10]], [[-8, 10], [-3.5, 7.5], [3.5, 7.5], [8, 10]], [[-3.5, -7.5], [-3.5, 7.5]], [[3.5, -7.5], [3.5, 7.5]]],
  cancer: [ring(-5, -2.5, 3), CLAW, ring(5, 2.5, 3), turn(CLAW)],
  leo: [ring(-6, 3.5, 3), [[-3.4, 2], [-6, -4], [-3, -9], [3, -9], [6, -4], [3, 3], [3, 8], [6, 10], [9, 7]]],
  virgo: [...HUMPS, [[-2.5, -5], [0, -8], [2.5, -5], [2.5, 4], [5, 8], [9, 10]], [[2.5, -3], [6, -5.5], [8.5, -2], [6, 4], [0, 9]]],
  libra: [[[-10, 8], [10, 8]], [[-10, 3], [-3.5, 3], [-6, -2], [-3.5, -7], [3.5, -7], [6, -2], [3.5, 3], [10, 3]]],
  scorpio: [...HUMPS, [[-2.5, -5], [0, -8], [2.5, -5], [2.5, 5], [5, 8], [10, 7]], [[7, 4.5], [10, 7], [8, 10]]],
  sagittarius: [[[-8, 8], [8, -8]], [[0, -8], [8, -8], [8, 0]], [[-7, -1], [1, 7]]],
  capricorn: [[[-10, -8], [-7, -6], [-5, 3], [-1, -7], [2, -7], [3, 4], [1, 8], [-3, 10]], [[3, 4], [6, 0], [9, 2], [9, 6], [6, 8], [3, 4]]],
  aquarius: [WAVE, WAVE.map(([x, y]) => [x, y + 8])],
  pisces: [FISH, mirror(FISH), [[-8, 0], [8, 0]]],
};
const IN_ORDER = Object.values(SIGNS);
/** Which sign a hit is: three a third of the year apart, and which three goes by the king's square, so a new square brings new ones. */
export function signAt({ at, u, board }: Pick<FxAt, "at" | "u" | "board">, i: number): Sign {
  const square = board ? Math.floor((at.x - board.x) / (100 * u)) + 3 * Math.floor((at.y - board.y) / (100 * u)) : 0;
  return IN_ORDER[(((square % 12) + 12) % 12 + 4 * i) % 12]!;
}

const fade = (t: number, from: number, to: number) => Math.max(0, Math.min(1, (to - t) / (to - from)));
/** A four-pointed star's corners, `r` to its tips. */
const star = (x: number, y: number, r: number) => {
  const n = r * 0.28;
  return `${x},${y - r} ${x + n},${y - n} ${x + r},${y} ${x + n},${y + n} ${x},${y + r} ${x - n},${y + n} ${x - r},${y} ${x - n},${y - n}`;
};
/** Eight ways out from the middle, starting a little turned. */
const WAYS: readonly Pt[] = [[0.38, -0.92], [0.92, -0.38], [0.92, 0.38], [0.38, 0.92], [-0.38, 0.92], [-0.92, 0.38], [-0.92, -0.38], [-0.38, -0.92]];
/** Small stars thrown out to `r`, every other one nearer and smaller. */
const burst = (r: number, size: number, one: string, two: string, line: string) =>
  WAYS.map(([x, y], i) => {
    const far = i % 2 ? 0.72 : 1;
    return <polygon key={i} points={star(x * r * far, y * r * far, size * far)} fill={i % 2 ? two : one} stroke={line} stroke-width={1.5} />;
  });

/** When Play move's star reaches the square: the piece moves at 350. */
const LANDS_AT = 190;
const { move: MOVE, strike: STRIKE } = PLANET;

export const STARGAZER_FX: ChampionFx = {
  move: ({ t, from, at, u, colors, flight }) => {
    const [white, light, mid, deep, dark] = [MOVE["1"], MOVE["2"]!, MOVE["3"]!, MOVE["4"]!, colors.k!];
    if (t < LANDS_AT) {
      if (!flight) return null;
      // The star, spinning, with a tail that thins out behind it.
      const k = t / LANDS_AT;
      const [dx, dy] = [at.x - from.x, at.y - from.y];
      const far = Math.hypot(dx, dy) || 1;
      const tail = Math.min(far * k, 210 * u);
      const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
      const w = 9;
      return (
        <g transform={`translate(${from.x + dx * k} ${from.y + dy * k}) scale(${u})`}>
          <g transform={`rotate(${angle})`}>
            <polygon points={`0,${-w - 3} ${-tail / u},0 0,${w + 3}`} fill={deep} opacity={0.75} />
            <polygon points={`0,${-w * 0.6} ${(-tail / u) * 0.7},0 0,${w * 0.6}`} fill={light} opacity={0.9} />
          </g>
          <g transform={`rotate(${k * 180})`}>
            <polygon points={star(0, 0, 26)} fill={mid} stroke={dark} stroke-width={2.5} />
            <polygon points={star(0, 0, 15)} fill={white} />
          </g>
        </g>
      );
    }
    const a = t - LANDS_AT;
    const out = 1 - (1 - Math.min(1, a / 190)) ** 2;
    return (
      <g transform={`translate(${at.x} ${at.y}) scale(${u})`} opacity={fade(a, 110, 245)}>
        <circle cx={0} cy={0} r={18 + 26 * out} fill="none" stroke={mid} stroke-width={7 - 4 * out} />
        {burst(30 + 44 * out, 15 - 3 * out, light, colors.f!, deep)}
        <polygon points={star(0, 0, 34 * (1 - 0.6 * out))} fill={white} stroke={mid} stroke-width={3} />
      </g>
    );
  },
  strike: ({ t, i, from, at, u, colors, flight, board }) => {
    const [white, light, mid, deep, dark] = [STRIKE["1"]!, STRIKE["2"]!, STRIKE["3"]!, STRIKE["4"]!, colors.k!];
    if (t < 0 && !flight) return null;
    const last = i === 2;
    const sign = signAt({ at, u, board }, i);
    // Its stars come out as it nears, then its lines join them and it hits.
    const lit = Math.min(1, (t + 60) / 60);
    const out = 1 - (1 - Math.min(1, Math.max(0, t) / 220)) ** 2;
    const size = (last ? 3.8 : 3.4) * (1 + 0.35 * (1 - lit) + 0.12 * fade(t, 0, 90));
    const lines = (width: number, color: string) => sign.map((l, n) => <polyline key={n} points={l.map((p) => p.join(",")).join(" ")} fill="none" stroke={color} stroke-width={width} stroke-linejoin="round" stroke-linecap="round" />);
    // The beam from her planet: a thin ray that places each sign, and the full one on the last.
    const beam = !flight ? 0 : last ? (t < 0 ? 0.5 : fade(t, 120, 260)) : 0.8 * fade(t, 0, 90);
    const ray = (width: number, color: string) => <line x1={from.x} y1={from.y} x2={at.x} y2={at.y} stroke={color} stroke-width={width * u} stroke-linecap="round" />;
    return (
      <g>
        {beam > 0 && (
          <g opacity={beam}>
            {last ? [ray(t < 0 ? 12 : 40, deep), ray(t < 0 ? 8 : 28, mid), ray(t < 0 ? 4 : 13, white)] : [ray(7, mid), ray(3, white)]}
          </g>
        )}
        <g transform={`translate(${at.x} ${at.y}) scale(${u})`} opacity={fade(t, 215, 368)}>
          {t >= 0 && <circle cx={0} cy={0} r={(last ? 50 : 44) + 28 * out} fill="none" stroke={mid} stroke-width={(last ? 10 : 7) * (1 - 0.7 * out)} />}
          {t >= 0 && last && burst(56 + 28 * out, 13, light, colors.f!, deep)}
          <g transform={`scale(${size})`}>
            <circle cx={0} cy={0} r={13.5 * lit} fill={dark} stroke={mid} stroke-width={0.7} opacity={0.68} />
            {t >= 0 && [lines(2.5, mid), lines(1.1, white)]}
            {sign.filter((l) => l[0]!.join() !== l.at(-1)!.join()).map((l, n) => (
              <g key={n} fill={white}>
                {l.map(([x, y], m) => (m % (l.length - 1) ? <circle key={m} cx={x} cy={y} r={0.95 * lit} /> : <polygon key={m} points={star(x, y, 2.6 * lit)} />))}
              </g>
            ))}
          </g>
        </g>
      </g>
    );
  },
};
