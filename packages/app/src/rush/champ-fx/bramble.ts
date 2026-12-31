/** Bramble's looks: the honey bubble he blows round a piece, the comb he lays, and the honey that holds whoever steps in it. */
import { HONEY_COMB, HONEY_LUMP, combAnim } from "../../characters/effects/bramble-trap.ts";
import { between, disc, drawn, film, off } from "./film.ts";
import { chance, clamp, easeOut } from "./ease.ts";
import { BODY, CHEST, type At, type Fx, type Look } from "./types.ts";

const HONEY = { e: "#000000", a: "#ffc24a70", b: "#ffd97a90", c: "#fff2bc", w: "#ffffff", g: "#f2a51c", G: "#b8690c" };
/** The bubble: see-through honey with a light at its top left, wobbling. */
const BUBBLE = drawn("bramble", "bubble", HONEY, { w: 44, h: 44, n: 4, each: 90, outline: false, edge: "e" }, (dot, _, i) => {
  const [rx, ry] = [[19, 20], [20, 20], [21, 19], [20, 20]][i]! as [number, number];
  disc(dot, 21.5, 21.5, rx, (d, x, y) => {
    if (d > 0.93) return "e";
    if (d > 0.86) return "g";
    const a = Math.atan2(y, x);
    if (d > 0.62 && d < 0.76 && a > -2.7 && a < -1.75) return "w";
    if (d > 0.62 && d < 0.72 && a > 0.5 && a < 1.1) return "c";
    return d > 0.72 ? "b" : "a";
  }, ry / rx);
});
const DROP = drawn("bramble", "drop", HONEY, { w: 7, h: 8 }, (dot) => { dot(3, 1, "g"); disc(dot, 3, 4, 2, (_, x, y) => (x + y < -1 ? "c" : x + y > 1 ? "G" : "g")); });

const SPREAD = film("bramble", HONEY_COMB, combAnim("spread", 0), { edge: "k" });
const COMB = film("bramble", HONEY_COMB, combAnim("hold", 0), { edge: "k" });
const DRY = film("bramble", HONEY_COMB, combAnim("dry", 0), { edge: "k" });
const lump = { edge: "k", foot: [HONEY_LUMP.w / 2, HONEY_LUMP.foot[1] - 16] as const };
const SEAL = film("bramble", HONEY_LUMP, "seal", lump);
const HELD = film("bramble", HONEY_LUMP, "held", lump);
const TORN = film("bramble", HONEY_LUMP, "torn", lump);

/** Drops of honey thrown out and falling, `t` 0 to 1. */
function splash(fx: Fx, at: At, t: number, n = 9): void {
  if (t <= 0 || t >= 1) return;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + chance(fx.seed, i);
    const r = 0.35 + (0.35 + 0.3 * chance(fx.seed, i + 20)) * easeOut(t);
    DROP.play(fx, off(fx, at, Math.cos(a) * r, Math.sin(a) * r * 0.8 + 0.9 * t * t - 0.2 * t), 0, 1.2 * (1 - 0.6 * t));
  }
}

const BLOWN = 170;
/** The last part of the way, when the bubble bursts. */
const POPS = 0.15;
/** Squares off the ground. */
const UP = 0.5;
export const LOOKS: Record<string, Look> = {
  bubble: {
    touch: {
      ms: BLOWN,
      draw(fx, from, to) {
        const t = fx.ms / BLOWN;
        for (const p of to) BUBBLE.play(fx, between(off(fx, from, 0, CHEST), off(fx, p, 0, BODY - UP * t), easeOut(t)), fx.ms, 0.3 + 0.75 * t, { loop: true });
      },
    },
  },
  "on:lifted": {
    worn: {
      lift: UP,
      draw(fx, at, left) {
        const mid = off(fx, at, 0, BODY - UP);
        if (left > POPS) return fx.ms < BLOWN - 40 ? undefined : BUBBLE.play(fx, mid, fx.ms, 1.05, { loop: true });
        splash(fx, mid, clamp(1 - left / POPS) * 0.7 + 0.1);
      },
    },
  },
  honeycomb: {
    field: { under: true, draw: (fx, at) => (fx.ms < SPREAD.ms ? SPREAD.play(fx, at, fx.ms, 1.12) : COMB.play(fx, at, fx.ms, 1.12, { loop: true })) },
    end: { ms: DRY.ms, draw: (fx, at, why) => (why === "time" ? DRY.play(fx, at, fx.ms, 1.12) : splash(fx, at, fx.ms / 420, 7)) },
  },
  "on:stuck": {
    worn: {
      draw(fx, at, left) {
        if (fx.ms < SEAL.ms) SEAL.play(fx, at, fx.ms);
        else if (left < 0.1) TORN.play(fx, at, (1 - left / 0.1) * TORN.ms);
        else HELD.play(fx, at, fx.ms, 1, { loop: true });
      },
    },
  },
};
/** His own moves for them. */
export const CAST = { passive: "blow", ult: "sweep" };
