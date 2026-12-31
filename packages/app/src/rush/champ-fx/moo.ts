/** Moo & Moon's: the moonbeam that stuns a piece, and the full moon over them while five come down. */
import { MOONBEAM } from "../../characters/effects/moo.ts";
import { art, hash, painted, RIM, stamp } from "./stamp.ts";
import type { At, Fx, Look } from "./types.ts";

/** The middle of the beam's bottom square, which is the piece's. */
const foot = [16, MOONBEAM.h - 16] as const;
const fall = art(MOONBEAM, "fall", { bare: true, foot });
const hit = art(MOONBEAM, "hit", { bare: true, foot });
const FADE = 160;
const MS = fall.ms + hit.ms + FADE + 60;

const PALE = ["#fffdf0", "#fff0a8", "#e3c66a", "#a88a3c"];
/** A crescent over the stunned piece, in his side's rim. */
const crescent = painted("moo-crescent", [20, 20], { n: 1, ms: MS }, (dot) => {
  for (let y = -8; y <= 8; y++) for (let x = -8; x <= 8; x++) if (Math.hypot(x, y) <= 7.6 && Math.hypot(x - 3.6, y + 2) > 6.4) dot(x, y, PALE[x < -5 ? 2 : x + y < -3 ? 0 : 1]!);
});
/** A ring of light running out from where it lands. */
const ring = painted("moo-ring", [58, 58], { n: 6, ms: 60 }, (dot, u, i, side) => {
  const r = 11 + 16 * (1 - (1 - u) ** 2);
  for (let y = -29; y < 29; y++)
    for (let x = -29; x < 29; x++) {
      const d = Math.hypot(x, y) - r;
      if (Math.abs(d) > 2.6 - u * 1.8 || (i > 3 && hash(x >> 1, y >> 1) < 0.45)) continue;
      dot(x, y, Math.abs(d) < 1 ? "#ffffff" : RIM[side]);
    }
}, true);
/** The full moon: pale gold, with its seas and craters. */
const moon = painted("moo-moon", [44, 44], { n: 1, ms: MS }, (dot) => {
  for (let y = -19; y <= 19; y++)
    for (let x = -19; x <= 19; x++) {
      const d = Math.hypot(x, y);
      if (d > 18.6) continue;
      const pit = [[-7, -5, 4.5], [6, -9, 2.6], [5, 6, 5.2], [-6, 9, 2.8], [12, 0, 2]].some(([a, b, r]) => Math.hypot(x - a!, y - b!) < r!);
      const light = 1 - (x + y) / 34 - (d > 16 ? 0.35 : 0);
      dot(x, y, PALE[Math.max(0, Math.min(3, (light > 1.25 ? 0 : light > 0.62 ? 1 : 2) + (pit ? 1 : 0)))]!);
    }
});

function beam(fx: Fx, at: At): void {
  const { ctx, sq, board } = fx;
  const t = fx.ms - fall.ms;
  ctx.save();
  ctx.beginPath();
  ctx.rect(board.x, board.y, 8 * sq, 8 * sq);
  ctx.clip();
  if (t < 0) stamp(fx, fall, at);
  else if (t < hit.ms + FADE) stamp(fx, hit, at, { t, alpha: 1 - (t - hit.ms) / FADE });
  if (t >= 0 && t < ring.ms) stamp(fx, ring, at, { t });
  ctx.restore();
}

export const LOOKS: Record<string, Look> = {
  moonbeam: { touch: { ms: MS, draw: (fx, _, to) => to.forEach((at) => beam(fx, at)) } },
  // Stunned: a crescent rocking over its head, once the beam is down.
  "on:frozen": { worn: { draw: (fx, at, left) => void (fx.ms >= fall.ms && stamp(fx, crescent, { x: at.x + Math.sin(fx.ms / 160) * 0.08 * fx.sq, y: Math.max(fx.board.y + 0.3 * fx.sq, at.y - 0.84 * fx.sq) }, { alpha: left * 8 })) } },
  fullmoon: {
    touch: {
      ms: MS,
      draw(fx, from, to) {
        // (Each beam's moon is where the last one's was, so it hangs there from the first to the end of the last.)
        stamp(fx, moon, { x: from.x, y: Math.max(fx.board.y + 0.6 * fx.sq, from.y - 1.75 * fx.sq) }, { size: 0.75 });
        for (const at of to) beam(fx, at);
      },
    },
  },
};
export const STEPS = [fall, hit, crescent, ring, moon].flatMap((c) => c.steps);
