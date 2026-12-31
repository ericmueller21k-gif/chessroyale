/** Smudgy's: a blob of his yellow paint that slows a piece, and the splash that turns one into his side's color. */
import { PAINT_DRIP, PAINT_FLY, PAINT_SPLASH } from "../../characters/effects/smudgy.ts";
import { art, hash, painted, stamp, thrown, type Clip } from "./stamp.ts";
import type { At, Fx, Look } from "./types.ts";

const THROW = 220;
const blob = art(PAINT_FLY, "fly");
const drip = art(PAINT_DRIP, "drip");
/** (Its landing's first two pictures, 110 ms, then the splash itself.) */
const SPREAD = 110;
const HOLD = 90;
const splashes = (["A", "B", "C"] as const).map((v) => [art(PAINT_SPLASH, `land${v}`), art(PAINT_SPLASH, `hold${v}`)] as const);
const COVERED = SPREAD + HOLD;

/** Yours is blue paint, theirs red, whatever the piece was. */
const TINT = [{ P: "#1b46a8", R: "#3f86f5", K: "#bcdcff", r: "#ffffff", b: "#ffd84a", g: "#ffffff" }, { P: "#8c121c", R: "#e8323a", K: "#ffb3ab", r: "#ffffff", b: "#ffd84a", g: "#ffffff" }] as const;
const pal = (side: 0 | 1) => TINT[side];
const cover = [art(PAINT_SPLASH, "landA", { pal }), art(PAINT_SPLASH, "holdA", { pal })] as const;
const off = art(PAINT_DRIP, "drip", { pal });
/** (The drawing's last pictures are yellow whatever he painted with, so it stops before them and thins away.) */
const RUN = 340;
const THIN = 100;
/** A splash spreading over a piece at `t`. */
const spread = (fx: Fx, at: At, [land, hold]: readonly [Clip, Clip], t: number, size: number) => stamp(fx, t < SPREAD ? land : hold, at, { t, size });
/** A puddle of his yellow under a slowed piece's feet. */
const puddle = painted("smudgy-puddle", [40, 22], { n: 2, ms: 400, loop: true }, (dot, _, i) => {
  for (let y = -9; y <= 9; y++)
    for (let x = -18; x <= 18; x++) {
      const a = Math.atan2(y * 2, x);
      const d = Math.hypot(x, y * 2) / (14.5 + Math.sin(a * 5 + i * 0.5) * 2.2);
      if (d <= 1) dot(x, y, d > 0.9 ? "#2a1c06" : y > 4 ? "#b97c06" : x + y * 2 < -9 && d > 0.6 ? "#fff48c" : "#f7c60f");
    }
});
/** Drops of it thrown out all round. */
const drops = painted("smudgy-drops", [72, 72], { n: 7, ms: 60 }, (dot, u, i, side) => {
  const { P, R, K } = TINT[side];
  for (let n = 0; n < 14; n++) {
    const a = (n / 14) * Math.PI * 2 + hash(n, 2) * 0.3;
    const far = 13 + (12 + hash(n, 3) * 9) * (1 - (1 - u) ** 2);
    const [x, y] = [Math.cos(a) * far, Math.sin(a) * far + u * u * 6];
    const r = (n % 3 ? 1.6 : 2.6) * (1 - u * 0.6);
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (Math.hypot(dx, dy) <= r) dot(x + dx, y + dy, dx + dy < -1 ? K : dx + dy > 1 ? P : R);
  }
  if (i === 0) for (let n = 0; n < 40; n++) dot(Math.cos(n) * 12, Math.sin(n) * 12, K);
});

export const LOOKS: Record<string, Look> = {
  splat: {
    touch: {
      ms: THROW + COVERED + drip.ms,
      draw(fx, from, to) {
        for (const at of to) {
          const fly = thrown(fx, from, at, THROW);
          const t = fx.ms - THROW;
          if (fly) stamp(fx, blob, fly);
          else if (t < COVERED) spread(fx, at, splashes[Math.floor(Math.abs(fx.seed)) % 3]!, t, 1.05);
          else stamp(fx, drip, at, { t: t - COVERED, size: 1.05 });
        }
      },
    },
  },
  "on:slowed": { worn: { under: true, draw: (fx, at) => void (fx.ms >= THROW && stamp(fx, puddle, { x: at.x, y: at.y + 0.36 * fx.sq })) } },
  // It's covered in one go, and comes out from under the paint as his.
  repaint: {
    touch: {
      ms: COVERED + 60 + RUN + THIN,
      draw(fx, _, to) {
        for (const at of to) {
          const t = fx.ms - COVERED - 60;
          if (fx.ms > 60 && fx.ms < 60 + drops.ms) stamp(fx, drops, at, { t: fx.ms - 60 });
          if (t < 0) spread(fx, at, cover, fx.ms, 1.35);
          else stamp(fx, off, at, { t: Math.min(t, RUN - 1), size: 1.35, alpha: Math.min(1, 1 - (t - RUN) / THIN) });
        }
      },
    },
  },
};
export const STEPS = [blob, drip, ...splashes.flat(), ...cover, off, drops, puddle].flatMap((c) => c.steps);
