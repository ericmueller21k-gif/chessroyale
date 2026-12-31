/** Ginger's: his snowball, and the blizzard that blows across his half of the board. */
import { ICE_OVERLAY } from "../../characters/effects/ginger.ts";
import { canvas, inEllipse, roundLight, shade } from "../../characters/paint.ts";
import { art, hash, painted, rows, stamp, thrown } from "./stamp.ts";
import type { Look } from "./types.ts";

const SNOW: Record<string, string> = { D: "#9db3c8", C: "#d3e1ee", c: "#f4f8fc", w: "#ffffff" };
const ICE = ["#ffffff", "#d6f6ff", "#7fd3ff", "#3a8fd8"];
const THROW = 220;

const ball = painted("ginger-ball", [18, 18], { n: 4, ms: 50, loop: true }, (dot, _, i) => {
  const cv = canvas(13, 13);
  shade(cv, inEllipse(6, 6, 5.6, 5.6), "DDCcw", roundLight(5, 5, 6, 6, 0.1));
  rows(dot, cv.map((r) => r.join("")), SNOW, -6, -6);
  for (const n of [0, 1, 2]) dot(Math.cos(n * 2.1 + i * 1.57) * 3, Math.sin(n * 2.1 + i * 1.57) * 3, SNOW.D!);
});
/** It bursts: a puff of snow, and slivers of ice flying out of it. */
const burst = painted("ginger-burst", [46, 46], { n: 6, ms: 50 }, (dot, u, i) => {
  const r = 7 + 10 * (1 - (1 - u) ** 2);
  for (let y = -18; y <= 18; y++)
    for (let x = -18; x <= 18; x++) {
      const d = Math.hypot(x, y) / (r * (0.8 + 0.2 * Math.abs(Math.sin(Math.atan2(y, x) * 4))));
      if (d > 1 || d < u * 1.25 || (i > 2 && hash(x >> 1, y >> 1) < u * 0.8)) continue;
      dot(x, y, d < 0.55 ? SNOW.w! : d < 0.85 ? SNOW.c! : SNOW.C!);
    }
  for (let n = 0; n < 9; n++) {
    const a = (n / 9) * Math.PI * 2 + 0.3;
    const far = 8 + u * 15;
    for (let d = 0; d < 5 - (i >> 1); d++) for (const w of [0, 1]) dot(Math.cos(a) * (far - d) + w, Math.sin(a) * (far - d), ICE[Math.min(3, d + w)]!);
  }
});

const ice = art(ICE_OVERLAY, "frozen");
const BLOW = 950;
/** The front: a ragged bank of cloud, four squares deep and a square and a half wide. */
const front = painted("ginger-front", [56, 136], { n: 1, ms: BLOW }, (dot) => {
  const cv = canvas(52, 128);
  for (const [n, x] of [12, 24, 36].entries())
    for (let y = 2; y < 128; y += 11) {
      const r = 8.5 + hash(n, y) * 4 - n * 1.2;
      const cy = Math.max(r, Math.min(127 - r, y + n * 4));
      shade(cv, inEllipse(x + hash(y, n) * 5, cy, r, r * 0.9), "DCccw", roundLight(x - 1, cy - 2, r, r, 0.14));
    }
  rows(dot, cv.map((r) => r.join("")), SNOW, -26, -64);
});
/** Snow driven on the wind in a white haze: four squares by four that go on into the next four. */
const drift = painted("ginger-drift", [128, 128], { n: 1, ms: BLOW }, (dot) => {
  for (let y = -64; y < 64; y++) for (let x = -64; x < 64; x++) dot(x + 0.5, y + 0.5, "#d6eeff70");
  for (let n = 0; n < 110; n++) {
    const [x, y, long] = [hash(n, 1) * 128, hash(n, 2) * 126, n % 3 ? 4 + hash(n, 3) * 7 : 2];
    for (let d = 0; d < long; d++) {
      const X = ((x + d) % 128) - 63.5;
      dot(X, y - 63.5 + d * 0.25, "#ffffff");
      dot(X, y - 62.5 + d * 0.25, n % 3 ? "#8fc6ea" : "#ffffff");
    }
  }
}, true);

export const LOOKS: Record<string, Look> = {
  snowball: {
    touch: {
      ms: THROW + burst.ms,
      draw(fx, from, to) {
        for (const at of to) {
          const fly = thrown(fx, from, at, THROW);
          if (fly) stamp(fx, ball, fly);
          else stamp(fx, burst, at, { t: fx.ms - THROW });
        }
      },
    },
  },
  // The bank runs across his own four ranks with the snow behind it, thick and then thinning away.
  blizzard: {
    touch: {
      ms: BLOW,
      draw(fx) {
        const { ctx, sq, board } = fx;
        const top = board.y + (fx.up > 0 ? 4 * sq : 0);
        const u = fx.ms / BLOW;
        const at = board.x + (u * 1.7 - 0.1) * 8 * sq;
        const thin = Math.min(1, (1 - u) * 2.5);
        const back = { y: top + 2 * sq };
        const slide = ((fx.ms / 260) % 1) * 4 * sq;
        ctx.save();
        ctx.beginPath();
        ctx.rect(board.x, top, Math.min(8 * sq, at - board.x), 4 * sq);
        ctx.clip();
        for (let n = -1; n < 2; n++) if (slide + n * 4 * sq < at - board.x) stamp(fx, drift, { ...back, x: board.x + (2 + n * 4) * sq + slide }, { alpha: thin });
        ctx.restore();
        if (at - board.x > 9 * sq) return;
        ctx.save();
        ctx.beginPath();
        ctx.rect(board.x, top, 8 * sq, 4 * sq);
        ctx.clip();
        stamp(fx, front, { ...back, x: at });
        ctx.restore();
      },
    },
  },
  // (Nothing until the ball is there. In the blizzard the front hides that.)
  "on:frozen": { worn: { draw: (fx, at) => void (fx.ms >= THROW && stamp(fx, ice, { x: at.x, y: at.y - 0.05 * fx.sq }, { size: 1.05 })) } },
};
export const STEPS = [ball, burst, ice, front, drift].flatMap((c) => c.steps);
