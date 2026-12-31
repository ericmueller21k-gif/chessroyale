/** Dash's looks: the slap that knocks time out of a piece, and the clocks that race over his friends' heads. */
import { CLAW_HIT } from "../../characters/effects/dash.ts";
import { between, disc, drawn, film, off } from "./film.ts";
import { along, chance, easeIn, easeOut, spring } from "./ease.ts";
import { BODY, CHEST, HEAD, type Look } from "./types.ts";

const CLOCK = { g: "#efb02e", G: "#9a5f10", y: "#ffdf73", w: "#fffdf2", W: "#e6dcc4", n: "#2b2438", r: "#dd4038", D: "#6fd8c8", C: "#22a8a0" };
/** A chess clock's face with its hand racing round, two buttons on top. */
const FACE = drawn("dash", "clock", CLOCK, { w: 26, h: 28, n: 8, each: 45 }, (dot, u) => {
  for (const x of [6, 16]) for (let y = 2; y < 6; y++) for (let a = 0; a < 4; a++) dot(x + a, y, y < 3 ? "y" : "r");
  disc(dot, 12.5, 15.5, 10, (d) => (d > 0.86 ? "G" : d > 0.7 ? "g" : d > 0.6 ? "y" : "w"));
  for (let i = 0; i < 4; i++) dot(12.5 + Math.cos((i * Math.PI) / 2) * 5, 15.5 + Math.sin((i * Math.PI) / 2) * 5, "W");
  const a = u * Math.PI * 2 - Math.PI / 2;
  for (let r = 0; r < 6; r += 0.5) { dot(12.5 + Math.cos(a) * r, 15.5 + Math.sin(a) * r, "n"); dot(13 + Math.cos(a) * r, 16 + Math.sin(a) * r, "n"); }
});
const CLAWS = [film("dash", CLAW_HIT, "hitHL"), film("dash", CLAW_HIT, "hitHR")] as const;
/** A streak of speed: long, thin and in his jacket's teal, its ends worn away. */
const STREAK = drawn("dash", "streak", { ...CLOCK, e: "#000000" }, { w: 5, h: 18, outline: false, edge: "e" }, (dot) => { for (let y = 1; y < 17; y++) { dot(2, y, y < 6 ? "w" : "D"); if (y > 3 && y < 15) dot(1, y, "e"), dot(3, y, "e"); } });

const TAKEN = 520;
export const LOOKS: Record<string, Look> = {
  slap: {
    touch: {
      ms: TAKEN + 60,
      draw(fx, from, to) {
        for (const p of to) {
          CLAWS[from.x <= p.x ? 0 : 1].play(fx, off(fx, p, 0, 0), fx.ms, 1.3);
          // Its time, knocked loose, flies to him.
          const t = along(fx.ms, 120, TAKEN);
          if (t > 0 && t < 1) FACE.play(fx, off(fx, between(off(fx, p, 0, BODY - 0.2), off(fx, from, 0, CHEST), easeIn(t)), 0, -0.6 * Math.sin(t * Math.PI)), fx.ms, 0.75 - 0.25 * t, { loop: true });
        }
      },
    },
  },
  scramble: {
    touch: {
      ms: 850,
      draw(fx, from, to) {
        // The big one over his head, then one over each of his friends.
        FACE.play(fx, off(fx, from, 0, HEAD - 0.55), fx.ms * 1.6, 1.5 * spring(along(fx.ms, 0, 200)) * (1 - along(fx.ms, 700, 850)), { loop: true });
        for (const p of to) FACE.play(fx, off(fx, p, 0, BODY - 0.75 - 0.15 * easeOut(along(fx.ms, 100, 500))), fx.ms * 1.6, 0.6 * spring(along(fx.ms, 100, 300)) * (1 - along(fx.ms, 700, 850)), { loop: true });
      },
    },
  },
  "on:hasted": {
    worn: {
      under: true,
      draw(fx, at, left) {
        // Streaks behind it as it runs.
        const thin = Math.min(1, left / 0.1);
        for (let i = 0; i < 4; i++) {
          const t = (fx.ms / 260 + chance(fx.seed, i)) % 1;
          STREAK.play(fx, off(fx, at, (i - 1.5) * 0.19, fx.up * (0.25 + 0.55 * t)), 0, 1.1, { loop: true, alpha: (1 - t * t) * thin, tall: 0.6 + 0.6 * t });
        }
      },
    },
  },
};
/** His own moves for them. */
export const CAST = { passive: "clockSlap", ult: "timeScramble" };
