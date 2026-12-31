/** Grex's: his sparkler, and the Roman candles' rockets with the firework each one bursts into, in his side's color. */
import { SPARK_FLY } from "../../characters/effects/grex.ts";
import { flame } from "../../characters/paint.ts";
import { art, hash, painted, stamp, thrown, type Dot } from "./stamp.ts";
import type { Look } from "./types.ts";

const FIRE = ["#ffffff", "#fff7b8", "#ffd23a", "#ff9a1f", "#f2541b", "#b3270f"];
const HEAT: Record<string, string> = { y: "#fff7b8", Y: "#ffd23a", f: "#ff9a1f", F: "#f2541b", R: "#b3270f" };
const INK = "#2a0d05";
/** The paper and the sparks: dark, plain, pale. */
const PAPER = [["#1a4fc4", "#3f8cff", "#cfe4ff"], ["#a3141c", "#ff3b3b", "#ffd0c8"]] as const;
const THROW = 220;

const sparkler = art(SPARK_FLY, "fly", { bare: true });

const ROCKET = ["....k....", "...kYk...", "..kYyYk..", "..kYyYk..", ".kppPPdk.", ".kpPPPdk.", ".kwwwwwk.", ".kpPPPdk.", ".kpPPPdk.", "kkpPPPdkk", "kdkkkkkdk", "kk.....kk"];
const rocket = painted("grex-rocket", [24, 46], { n: 4, ms: 50, loop: true }, (dot, _, i, side) => {
  flame(9, 24, i * 1.9, ((i % 3) - 1) * 2).slice().reverse().forEach((row, y) => [...row].forEach((k, x) => k !== "." && dot(x - 4, y - 9, HEAT[k]!)));
  for (let n = 0; n < 5; n++) dot((hash(n, i) - 0.5) * 14, 2 + hash(n, i + 9) * 18, FIRE[1 + (n % 3)]!);
  const [d, P, p] = PAPER[side];
  const ink: Record<string, string> = { k: INK, Y: HEAT.Y!, y: HEAT.y!, d, P, p, w: "#ffffff" };
  ROCKET.forEach((row, y) => [...row].forEach((k, x) => k !== "." && dot(x - 4, y - 21, ink[k]!)));
}, true);

/** A firework 2.2 squares wide: a white flash, golden rays running out with heads in the side's color, then those fall and go out. */
const blob = (dot: Dot, x: number, y: number, r: number, color: string) => {
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r + 0.3) dot(x + dx, y + dy, color);
};
const burst = painted("grex-burst", [84, 84], { n: 9, ms: 50 }, (dot, u, i, side) => {
  const RAYS = 14;
  for (let n = 0; n < RAYS; n++) {
    const a = ((n + 0.5) / RAYS) * Math.PI * 2;
    const far = (n % 2 ? 37 : 26) * (1 - (1 - Math.min(1, u * 1.3)) ** 2.4) + 4;
    // A streak that thins as it goes out: gold behind, its head in the side's color.
    const long = i < 5 ? 17 - i : 13 - i;
    for (let d = long; d >= 0; d--) {
      if (far - d < 5 || (i > 5 && hash(n, d) < 0.35)) continue;
      const [x, y] = [Math.cos(a) * (far - d), Math.sin(a) * (far - d) + u * u * 8];
      const head = d < 6;
      const wide = i < 5 && d < long * 0.7 ? 1 : 0;
      if (wide && head) for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) dot(x + dx, y + dy, PAPER[side][0]);
      blob(dot, x, y, wide, head ? PAPER[side][d < 2 ? 2 : 1] : FIRE[Math.min(5, 2 + Math.floor((d - 6) / 4 + u * 2))]!);
    }
  }
  if (i < 3) for (const [r, c] of [[[9, 15, 11][i]!, 3], [[8, 13, 8][i]!, 2], [[6, 10, 5][i]!, 0]] as const) blob(dot, 0, 0, r, FIRE[c]!);
}, true);

export const LOOKS: Record<string, Look> = {
  // A sparkler thrown, and a small firework where it lands.
  sparkler: {
    touch: {
      ms: THROW + burst.ms * 0.8,
      draw(fx, from, to) {
        for (const at of to) {
          const fly = thrown(fx, from, at, THROW);
          if (fly) stamp(fx, sparkler, fly, { size: 1.3 });
          else stamp(fx, burst, at, { t: (fx.ms - THROW) / 0.8, size: 0.55 });
        }
      },
    },
  },
  rocket: {
    shot: (fx, at) => stamp(fx, rocket, at, { flip: fx.up < 0 }),
    end: { ms: burst.ms, draw: (fx, at) => stamp(fx, burst, at) },
  },
};
export const STEPS = [sparkler, rocket, burst].flatMap((c) => c.steps);
