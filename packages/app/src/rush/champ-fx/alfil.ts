/** Alfil's looks: his gold-ringed tusks, the ground jumping under his stomp, and the stars a thrown piece sees. */
import { DIZZY } from "../../characters/effects/chandy.ts";
import { between, disc, drawn, film, off } from "./film.ts";
import { along, chance, easeOut } from "./ease.ts";
import { BODY, CHEST, FEET, type Look } from "./types.ts";

const IVORY = { a: "#fff8e4", b: "#e6d3a8", c: "#b7976a", g: "#f2c14e", G: "#a86a12", w: "#ffffff", y: "#ffd451", d: "#cdb18a", D: "#8f7350", e: "#000000" };
/** One tusk, root at the left, curving up to its point. */
const TUSK = drawn("alfil", "tusk", IVORY, { w: 40, h: 22, foot: [5, 15] }, (dot) => {
  for (let t = 0; t <= 1; t += 0.01) {
    const [x, y] = [4 + 32 * t, 14 - 9 * t ** 2.2 + 3 * Math.sin(t * Math.PI)];
    const r = 4 * (1 - t) ** 0.7 + 0.4;
    for (let d = -r; d <= r; d += 0.5) dot(x, y + d, t > 0.16 && t < 0.3 ? (d < 0 ? "g" : "G") : d < -r * 0.3 ? "a" : d < r * 0.5 ? "b" : "c");
  }
});
const HIT = drawn("alfil", "hit", IVORY, { w: 30, h: 30 }, (dot) =>
  disc(dot, 14.5, 14.5, 13, (_, x, y) => {
    const point = Math.abs(((((Math.atan2(y, x) / Math.PI) * 4 + 0.5) % 1) + 1) % 1 - 0.5) * 2;
    const r = Math.hypot(x, y);
    return r > 5 + 8 * point ** 2 ? null : r > 3 + 5 * point ** 2 ? "y" : "w";
  }));
const CHUNK = drawn("alfil", "chunk", IVORY, { w: 11, h: 10, plain: true }, (dot) => disc(dot, 5, 4.5, 3.6, (_, x, y) => (x + y < -1 ? "d" : "D"), 0.85));
/** The shock on the ground: a ring of broken earth, wider in each picture, open between its pieces so the pieces of both sides show. */
const RING = drawn("alfil", "ring", IVORY, { w: 200, h: 124, n: 7, each: 70, per: 20, outline: false, edge: "e" }, (dot, u, i) => {
  const r = 18 + 78 * easeOut(u);
  disc(dot, 99.5, 61.5, r, (d, x, y) => {
    const a = (Math.atan2(y / 0.6, x) / Math.PI + 1) * 13;
    const gap = Math.abs((a % 1) - 0.5) * 2;
    if (gap > 0.86 - u * 0.75) return null;
    const band = (1 - d) * r;
    return band < 1.6 ? "e" : band < 4 - i * 0.3 ? "d" : band < 7 - i * 0.7 ? "D" : null;
  }, 0.6);
});
const STARS = film("alfil", DIZZY, "dizzy", { plain: true });

const JAB = 110;
export const LOOKS: Record<string, Look> = {
  tusks: {
    touch: {
      ms: 380,
      draw(fx, from, to) {
        for (const p of to) {
          const [root, at] = [off(fx, from, 0, CHEST + 0.15), off(fx, p, 0, BODY)];
          const way = Math.atan2(at.y - root.y, at.x - root.x);
          const flip = Math.cos(way) < 0;
          const out = easeOut(along(fx.ms, 0, JAB)) * (1 - along(fx.ms, 220, 340));
          if (out > 0)
            for (const s of [-1, 1]) {
              const side = { x: root.x - Math.sin(way) * s * 0.2 * fx.sq, y: root.y + Math.cos(way) * s * 0.2 * fx.sq };
              TUSK.play(fx, between(side, at, 0.15 + 0.3 * out), 0, 0.95, { loop: true, flip, turn: flip ? way - Math.PI : way });
            }
          const hit = along(fx.ms, JAB - 20, 380);
          if (hit > 0 && hit < 1) HIT.play(fx, at, 0, 0.6 + 0.7 * easeOut(hit), { loop: true, turn: hit, alpha: 1 - along(hit, 0.6, 1) });
        }
      },
    },
  },
  slam: {
    touch: {
      ms: 760,
      still: true,
      draw(fx, from, to) {
        const foot = off(fx, from, 0, FEET);
        for (const wait of [0, 150]) RING.play(fx, foot, fx.ms - wait, 1);
        // Earth thrown up round him and under each of them, as the shock gets there.
        const burst = (x: number, y: number, t: number, n: number, high: number): void => {
          if (t <= 0 || t >= 1) return;
          for (let i = 0; i < n; i++) {
            const a = chance(fx.seed + n, i + Math.round(x)) * Math.PI * 2;
            const r = 0.25 + 0.6 * t;
            CHUNK.play(fx, off(fx, { x, y }, Math.cos(a) * r, Math.sin(a) * r * 0.5 - high * Math.sin(t * Math.PI)), 0, 1.2 * (1 - 0.5 * t), { loop: true });
          }
        };
        burst(foot.x, foot.y, along(fx.ms, 0, 480), 9, 0.9);
        for (const p of to) {
          const wait = Math.min(260, (Math.hypot(p.x - from.x, p.y - from.y) / fx.sq) * 55);
          burst(p.x, p.y + FEET * fx.sq, along(fx.ms, wait, wait + 460), 4, 0.7);
          const hit = along(fx.ms, wait, wait + 240);
          if (hit > 0 && hit < 1) HIT.play(fx, off(fx, p, 0, 0.15), 0, 0.35 + 0.5 * easeOut(hit), { loop: true, alpha: 1 - along(hit, 0.6, 1) });
        }
      },
    },
  },
  "on:frozen": { worn: { draw: (fx, at, left) => STARS.play(fx, off(fx, at, 0, -0.42), fx.ms, 1.1, { loop: true, alpha: Math.min(1, left / 0.12) }) } },
};
/** His own moves for them. */
export const CAST = { passive: "tusksFuse", ult: "mammothSlam" };
