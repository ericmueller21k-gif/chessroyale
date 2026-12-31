/** Birdie's looks in Rush: his toy train running up a file, and a toot of its horn. */
import { BIRDIE_SMASH, BIRDIE_TRAIN } from "../../characters/effects/birdie.ts";
import { canvas, toGrid } from "../../characters/paint.ts";
import { TICK_MS } from "@chessroyale/chess/rush";
import { dice, easeOut, frameCell, part, put, rowsCell, SIDE } from "./stamps.ts";
import type { At, Fx, Look } from "./types.ts";

/** His own drawing is 32 pixels a square, its nose to our right. */
const OWN = 32;
const PALETTE = { k: "#1d1411", l: "#8d94a1", J: "#d3d8e0", b: "#5c4638", c: "#7c624f", w: "#ffffff", y: "#f4c21e", Y: "#ffe27a" };

/** A sleeper and its two rails, a quarter of a square of track. */
const track = () => rowsCell("track", () => {
  const cv = canvas(24, 10);
  for (let y = 0; y < 10; y++) for (let x = 0; x < 24; x++) cv[y]![x] = x === 5 || x === 18 ? "J" : x === 6 || x === 19 ? "l" : y >= 3 && y < 7 ? (y === 3 ? "c" : "b") : ".";
  return toGrid(cv);
}, PALETTE, [12, 5], false);
const puff = (r: number) => rowsCell(`steam|${r}`, () => {
  const cv = canvas(2 * r + 1, 2 * r + 1);
  for (let y = 0; y <= 2 * r; y++) for (let x = 0; x <= 2 * r; x++) if (Math.hypot(x - r, y - r) <= r + 0.3) cv[y]![x] = x + y < 2 * r - r * 0.5 ? "w" : x + y < 2 * r + r * 0.7 ? "J" : "l";
  return toGrid(cv);
}, PALETTE, [r, r]);
/** A wave of sound, bulging up. */
const wave = (side: 0 | 1, n: number) => rowsCell(`toot|${side}|${n}`, () => {
  const [w, h] = [19 + n * 8, 12 + n * 3];
  const cv = canvas(w, h);
  const [cx, r] = [(w - 1) / 2, w * 0.62];
  for (let x = 0; x < w; x++) {
    const y = Math.round(r - Math.sqrt(Math.max(0, r * r - (x - cx) ** 2)));
    ["Y", "Y", "y", "S", "S"].forEach((c, i) => y + i < h && (cv[y + i]![x] = c));
  }
  return toGrid(cv);
}, { ...PALETTE, ...SIDE[side] }, [9 + n * 4, 4 + n]);

/** Three waves run from him to the piece, then steam pushes it back. */
function toot(fx: Fx, from: At, to: readonly At[]): void {
  const { sq, ms, up, side } = fx;
  for (const p of to) {
    const [dx, dy] = [p.x - from.x, p.y - from.y];
    const turn = Math.atan2(dy, dx) + Math.PI / 2;
    for (let i = 0; i < 3; i++) {
      const t = part(ms, i * 60, 200 + i * 60);
      if (t > 0 && t < 1) put(fx, wave(side, Math.min(2, Math.floor(t * 3))), from.x + dx * (0.12 + 0.88 * t), from.y + dy * (0.12 + 0.88 * t), { turn });
    }
    const t = part(ms, 190, 560);
    if (t <= 0 || t >= 1) continue;
    for (let i = 0; i < 5; i++)
      put(fx, puff(3 + (i % 3)), p.x + ((i - 2) * 0.17 * (0.6 + easeOut(t))) * sq, p.y + (0.3 - easeOut(t) * (0.35 + 0.2 * dice(i, fx.seed))) * up * sq, { size: 1.6 - t * 0.6, alpha: 2.2 - 2.2 * t });
    put(fx, wave(side, 2), p.x, p.y - (0.45 + easeOut(t) * 0.5) * up * sq, { turn: up > 0 ? 0 : Math.PI, alpha: 2 - 2 * t });
  }
}

/** The train's nose is where the shot is; the track it came on fades behind it. */
function train(fx: Fx, at: At): void {
  const { sq, ms, up, side } = fx;
  // (He comes on at his edge: no track from before that.)
  const come = (ms / TICK_MS) * 0.26 * sq;
  for (let i = 0; i < 14; i++) {
    const back = 0.12 + i * 0.25;
    if (back * sq < come) put(fx, track(), at.x, at.y + back * sq * up, { alpha: Math.min(1, (14 - i) / 6) });
  }
  const frames = BIRDIE_TRAIN.anims.ride!.frames;
  put(fx, frameCell(BIRDIE_TRAIN, "ride", Math.floor(ms / 65) % frames.length, side, [60, 16], /shadow/), at.x, at.y, { turn: (-Math.PI / 2) * up }, OWN);
}

const HIT = [60, 80, 90, 100, 90];
/** His own drawing's animations for each. */
export const CAST = { passive: "check", ult: "signal" };
export const LOOKS: Record<string, Look> = {
  toot: { touch: { ms: 560, draw: toot } },
  train: {
    shot: train,
    end: {
      ms: 420,
      draw(fx, at) {
        let [i, left] = [0, fx.ms];
        while (i < HIT.length && left >= HIT[i]!) left -= HIT[i++]!;
        if (i < HIT.length) put(fx, frameCell(BIRDIE_SMASH, "smash", i, i ? null : fx.side, [16, 16]), at.x, at.y, { size: 1.25 }, OWN);
      },
    },
  },
};
