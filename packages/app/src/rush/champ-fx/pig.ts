/** Wrangler's looks: his rope, its loop, and the crack at the end of it. */
import { LASSO_HIT } from "../../characters/effects/pig.ts";
import { between, disc, drawn, film, off, type Film } from "./film.ts";
import { along, chance, easeOut, mix } from "./ease.ts";
import { BODY, CHEST, type At, type Fx, type Look } from "./types.ts";

const ROPE = { a: "#ecc47c", b: "#c58f4b", c: "#7a4f22", w: "#fffbe8", y: "#ffd451", d: "#d9c3a0", D: "#b0926a" };
const BEAD = drawn("pig", "bead", ROPE, { w: 5, h: 5, n: 2 }, (dot, _, i) => { for (let y = 1; y < 4; y++) for (let x = 1; x < 4; x++) dot(x, y, (x + y + i) % 3 ? "a" : "b"); });
/** The loop, whole while it flies, and only its near side once it's round a piece. */
const loop = (name: string, near: boolean): Film =>
  drawn("pig", name, ROPE, { w: 40, h: 24, n: 3, each: 70 }, (dot, _, i) => {
    for (let a = near ? 0 : -180; a <= 180; a += 2) {
      const [x, y] = [Math.cos((a * Math.PI) / 180) * 16, Math.sin((a * Math.PI) / 180) * 8];
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) dot(19 + x + dx, 11 + y + dy, Math.floor((a + 360) / 12 + i) % 2 ? "a" : "b");
    }
  });
const LOOP = loop("loop", false);
const ROUND = loop("round", true);
const CRACK = film("pig", LASSO_HIT, "hitHL", { foot: [18, 10] });
const DUST = drawn("pig", "dust", ROPE, { w: 11, h: 11, outline: false, plain: true }, (dot) => disc(dot, 5, 5, 4, (_, x, y) => (x + y < 1 ? "d" : "D")));
const STAR = drawn("pig", "star", ROPE, { w: 38, h: 38 }, (dot) =>
  disc(dot, 18.5, 18.5, 17, (_, x, y) => {
    const [a, r] = [Math.atan2(y, x), Math.hypot(x, y)];
    const point = Math.abs(((((a / Math.PI) * 4 + 0.5) % 1) + 1) % 1 - 0.5) * 2;
    return r > 7 + 10 * point ** 2 ? null : r > 4 + 7 * point ** 2 ? "y" : "w";
  }));

/** The rope from `a` to `b`, sagging by so many squares in its middle. */
function rope(fx: Fx, a: At, b: At, sag: number): void {
  const n = Math.min(70, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / (0.085 * fx.sq)));
  for (let i = 0; i <= n; i++) {
    const t = i / Math.max(1, n);
    BEAD.play(fx, off(fx, between(a, b, t), 0, Math.sin(t * Math.PI) * sag), (i % 2) * 1000, 1);
  }
}
/** His loop flies out in an arc, 0 to 1. */
function thrown(fx: Fx, hand: At, to: At, t: number, big = 1): void {
  const at = off(fx, between(hand, to, easeOut(t)), 0, -0.7 * Math.sin(t * Math.PI));
  rope(fx, hand, at, 0.15);
  LOOP.play(fx, at, fx.ms, big * (0.75 + 0.35 * Math.sin(t * Math.PI)), { loop: true });
}
function dust(fx: Fx, at: At, t: number, n: number, wide: number): void {
  if (t <= 0 || t >= 1) return;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + chance(fx.seed, i);
    DUST.play(fx, off(fx, at, Math.cos(a) * wide * easeOut(t), Math.sin(a) * wide * 0.45 * easeOut(t) - 0.25 * t), 0, 1.3 * (1 - t));
  }
}

const OUT = 130;
/** As long as the pull itself (2 squares). */
const PULL = 1000;
const SNAP = 110;
export const LOOKS: Record<string, Look> = {
  lasso: {
    touch: {
      ms: OUT + PULL + 160,
      draw(fx, from, to) {
        const hand = off(fx, from, 0, CHEST - 0.25);
        for (const p of to) {
          const waist = off(fx, p, 0, BODY + 0.12);
          if (fx.ms < OUT) thrown(fx, hand, waist, fx.ms / OUT);
          else if (fx.ms < PULL) {
            // Taut, with a tug now and then.
            rope(fx, hand, waist, 0.05 * Math.sin(fx.ms / 45));
            ROUND.play(fx, waist, fx.ms, mix(1.1, 0.85, along(fx.ms, OUT, OUT + 120)), { loop: true });
            dust(fx, off(fx, p, 0, 0.32), ((fx.ms - OUT) % 260) / 260, 3, 0.4);
          } else thrown(fx, hand, waist, 1 - along(fx.ms, PULL, PULL + OUT), 0.8);
        }
      },
    },
  },
  showdown: {
    touch: {
      ms: 900,
      still: true,
      draw(fx, from, to) {
        const { ms } = fx;
        const hands = [off(fx, from, -0.45, CHEST - 0.1), off(fx, from, 0.45, CHEST - 0.1)] as const;
        const [p] = to;
        // Beaten to it: both ropes crack on nothing in front of him.
        const at = p ? off(fx, p, 0, BODY) : off(fx, from, 0, CHEST - 1.6 * fx.up);
        const t = along(ms, 0, SNAP);
        if (ms < SNAP) hands.forEach((h, i) => thrown(fx, h, off(fx, at, i ? 0.2 : -0.2, 0), t, 1.1));
        else {
          const back = along(ms, SNAP + 240, SNAP + 440);
          if (back < 1) hands.forEach((h, i) => rope(fx, h, between(off(fx, at, i ? 0.2 : -0.2, 0), h, back), 0.1 * back));
          const hit = ms - SNAP;
          if (p) {
            if (hit < 260) STAR.play(fx, at, 0, 0.6 + 1.2 * easeOut(hit / 260), { loop: true, turn: hit / 500, alpha: 1 - along(hit, 170, 260) });
            dust(fx, off(fx, p, 0, 0.25), hit / 560, 10, 1);
          } else CRACK.play(fx, at, hit, 1.4);
        }
      },
    },
  },
};
/** His own moves for them. */
export const CAST = { passive: "lasso", ult: "haul" };
