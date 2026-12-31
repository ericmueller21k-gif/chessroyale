/** The Stranger's: his Frostfire (ice first, then it burns), and the storm of fire and ice that goes round the board. */
import { STRANGER_SQUARE } from "../../characters/effects/stranger.ts";
import { art, hash, painted, stamp } from "./stamp.ts";
import type { At, Fx, Look } from "./types.ts";

const strike = art(STRANGER_SQUARE, "strike");
const frozen = art(STRANGER_SQUARE, "frozen");
const ignite = art(STRANGER_SQUARE, "ignite");
const burnOut = art(STRANGER_SQUARE, "burnOut", { bare: true });

const FIRE = ["#fff3b8", "#ffc45a", "#ff7a2a", "#bf3216", "#5e1208"];
const ICE = ["#ffffff", "#cdf5ff", "#7fd6ff", "#3a8cc4", "#18426b"];
/** Half the storm's width, in the drawing's pixels (its field is 1.2 squares to each side), and how much of the middle is clear. */
const R = 38;
const CLEAR = 15;
const FRAMES = 10;
/**
 * The storm: two arms of fire and two of ice chasing each other round an open middle, so what's in it still shows. A half turn is the whole
 * loop. `s`: how much of it there is, 0 to 1.
 */
const swirl = (dot: (x: number, y: number, color: string) => void, turn: number, s: number, seed: number) => {
  for (let y = -R - 5; y <= R + 5; y++)
    for (let x = -R - 5; x <= R + 5; x++) {
      const r = Math.hypot(x, y);
      if (r < CLEAR * (2 - s) || r > R + 5) continue;
      const out = (r - CLEAR) / (R - CLEAR);
      // Round the arm from its head back, 0 to 4: the arms trail outward.
      const arm = ((((Math.atan2(y, x) / Math.PI) * 2 - turn * 2 + out * 1.1) % 4) + 4) % 4;
      const along = 1 - (arm % 1);
      const wide = Math.sin(Math.min(1, along * 1.15) * Math.PI * 0.94) * 0.62 * s;
      // Each arm runs from the middle of the ring at its head to its edge at its tail.
      const off = Math.abs(out - 0.52 - (along - 0.5) * 0.35);
      const lick = (hash(Math.floor(arm * 9), Math.floor(r / 3) + seed) - 0.5) * 0.22;
      const heat = off / Math.max(0.01, wide) + lick;
      if (heat > 1) continue;
      const pal = Math.floor(arm) % 2 ? ICE : FIRE;
      dot(x, y, pal[Math.max(0, Math.min(4, Math.floor(heat * 5)))]!);
    }
  // Embers and flakes thrown off it.
  for (let n = 0; n < 14; n++) {
    const a = (hash(n, 1) + turn / 2 + (n % 2) * 0.5) * Math.PI * 2;
    const r = (R - 6 + hash(n, seed + 2) * 10) * s;
    dot(Math.cos(a) * r, Math.sin(a) * r, (n % 2 ? ICE : FIRE)[n % 3]!);
  }
};
const storm = painted("stranger-storm", [90, 90], { n: FRAMES, ms: 55, loop: true }, (dot, u, i) => swirl(dot, u, 1, i));
const gone = painted("stranger-storm-end", [90, 90], { n: 6, ms: 60 }, (dot, u, i) => swirl(dot, u, 0.8 - u * 0.8, i));

const IN = 260;
const onPiece = (fx: Fx, at: At): At => ({ x: at.x, y: at.y - fx.sq * 0.08 });

export const LOOKS: Record<string, Look> = {
  // The ice on a piece, for as long as it's held; its end is the fire.
  frostfire: {
    field: {
      draw(fx, at) {
        const on = onPiece(fx, at);
        if (fx.ms < strike.ms) stamp(fx, strike, on, { size: 1.15 });
        else stamp(fx, frozen, on, { t: fx.ms - strike.ms, size: 1.15 });
      },
    },
    end: {
      ms: ignite.ms + burnOut.ms,
      draw(fx, at) {
        const on = onPiece(fx, at);
        if (fx.ms < ignite.ms) stamp(fx, ignite, on, { size: 1.15 });
        else stamp(fx, burnOut, on, { t: fx.ms - ignite.ms, size: 1.15 });
      },
    },
  },
  storm: {
    field: { draw: (fx, at, half) => stamp(fx, storm, at, { size: ((half.w / fx.sq) * 32 * Math.min(1, 0.35 + fx.ms / IN)) / R }) },
    end: { ms: gone.ms, draw: (fx, at) => stamp(fx, gone, at) },
  },
};
export const STEPS = [strike, frozen, ignite, burnOut, storm, gone].flatMap((c) => c.steps);
