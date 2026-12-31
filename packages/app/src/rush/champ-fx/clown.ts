/** Boingo's looks: his cream pie, the cream a pied piece is stuck in, and the Funhouse's crooked mirrors. */
import { PIE_FACE, PIE_FLY, PIE_FREEZE } from "../../characters/effects/boingo.ts";
import { chance, drawn, film, mix, popUp } from "./film.ts";
import type { At, Fx, Look } from "./types.ts";

const FLY = film(PIE_FLY, "fly");
const FACE = [film(PIE_FACE, "hitHL"), film(PIE_FACE, "hitHR")] as const;
const HEAP = film(PIE_FREEZE, "heap");
const STUCK = film(PIE_FREEZE, "buried");
const SLIDE = film(PIE_FREEZE, "slide");

/** A funhouse mirror, 34 by 46 on its foot: a wavy gold frame with bulbs that chase round it, and a swirl turning in the glass. */
const GLASS = { a: "#8f7fc0", c: "#f3eeff", g: "#a86a12", y: "#f2c14e", Y: "#ffe9a0", r: "#e2343b", w: "#ffffff", p: "#7d3b93" };
const MIRROR = drawn("clown-mirror", GLASS, { w: 38, h: 50, n: 6, each: 80, foot: [19, 47], per: 40 }, (dot, u) => {
  const half = (y: number) => 13 + 2.6 * Math.sin((y / 40) * Math.PI * 3);
  for (let y = 0; y < 42; y++) {
    const v = (y - 21) / 21;
    const w = half(y) * Math.sqrt(Math.max(0, 1 - v ** 6));
    for (let x = -Math.floor(w); x <= w; x++) {
      const rim = w - Math.abs(x) < 3.2 || y < 3 || y > 38;
      const [dx, dy] = [x, (y - 21) * 0.72];
      const turn = Math.atan2(dy, dx) / (Math.PI * 2) + Math.hypot(dx, dy) / 11 - u;
      dot(19 + x, 3 + y, rim ? (x + y < 8 ? "y" : "g") : ((turn % 1) + 1) % 1 < 0.5 ? "c" : Math.hypot(dx, dy) > 9 ? "a" : "p");
    }
  }
  // Its feet.
  for (const x of [-9, 9]) for (let y = 0; y < 3; y++) for (let a = -2; a <= 2; a++) dot(19 + x + a, 45 + y - 1, "g");
  // The bulbs.
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const y = 21 + Math.sin(a) * 19.4;
    const x = Math.cos(a) * (half(y) - 1.4);
    const lit = (i + Math.floor(u * 6)) % 3 === 0;
    for (let q = 0; q < 2; q++) for (let p = 0; p < 2; p++) dot(18.5 + x + p, 2.6 + y + q, lit ? "w" : "r");
  }
});
const BITS = ["#e2343b", "#f2c14e", "#4aa3ff", "#62d06a"].map((c, i) => drawn(`clown-bit-${i}`, { c }, { w: 4, h: 5, n: 2, each: 90, outline: false }, (dot, _, n) => { for (let y = 0; y < (n ? 2 : 4); y++) for (let x = 0; x < 3; x++) dot(x, y + n, "c"); }));

const PIE_MS = 300;
/** Half a square under the middle of a piece: its feet, and the bottom of a square of his art. */
const heapAt = (fx: Fx, at: At): At => ({ x: at.x, y: at.y - 0.1 * fx.sq });

const MIRROR_MS = 1050;
/** It springs up right in a piece's way, and folds down again once the piece has seen itself. */
function mirror(fx: Fx, p: At, i: number): void {
  const { ms, sq, up } = fx;
  const t = ms - Math.min(i, 5) * 45;
  if (t < 0) return;
  const foot = { x: p.x, y: p.y + (up > 0 ? 1.15 : -0.25) * sq };
  const tall = t < 200 ? Math.max(0.05, popUp(t / 200)) : t > 680 ? Math.max(0, 1 - (t - 680) / 120) : 1;
  if (tall > 0) MIRROR.play(fx, foot, t, 1.05, { loop: true, tall });
  // Confetti as it goes.
  const c = (t - 660) / 340;
  if (c > 0 && c < 1)
    for (let n = 0; n < 7; n++) {
      const a = (n / 7) * Math.PI * 2 + chance(fx.seed + i, n);
      const r = (0.25 + 0.5 * (1 - (1 - c) ** 2)) * sq;
      BITS[n % 4]!.play(fx, { x: foot.x + Math.cos(a) * r, y: foot.y - 0.45 * sq + Math.sin(a) * r * 0.7 + c * c * 0.4 * sq }, ms + n * 40, 1, { loop: true });
    }
}

export const LOOKS: Record<string, Look> = {
  pie: {
    touch: {
      ms: PIE_MS + 200,
      draw(fx, from, to) {
        for (const p of to) {
          const hand = { x: from.x, y: from.y - 0.7 * fx.sq };
          const face = { x: p.x, y: p.y - 0.2 * fx.sq };
          const t = fx.ms / PIE_MS;
          if (t < 1) {
            const at = mix(hand, face, t);
            FLY.play(fx, { x: at.x, y: at.y - Math.sin(t * Math.PI) * 0.9 * fx.sq }, fx.ms, 1.5 + 0.4 * Math.sin(t * Math.PI), { loop: true });
          } else FACE[hand.x <= face.x ? 0 : 1].play(fx, { x: p.x, y: p.y + 0.05 * fx.sq }, fx.ms - PIE_MS, 1.3);
        }
      },
    },
  },
  "on:stuck": {
    worn: {
      draw(fx, at, left) {
        const t = fx.ms - PIE_MS;
        if (t < 0) return;
        const here = heapAt(fx, at);
        if (t < HEAP.ms) HEAP.play(fx, here, t);
        else if (left < 0.2) SLIDE.play(fx, here, (1 - left / 0.2) * SLIDE.ms);
        else STUCK.play(fx, here, t, 1, { loop: true });
      },
    },
  },
  funhouse: { touch: { ms: MIRROR_MS + 220, draw: (fx, _, to) => to.forEach((p, i) => mirror(fx, p, i)) } },
};
/** His own moves for them. */
export const CAST = { passive: "pieThrow", ult: "funhouse" };
export const STEPS = [FLY, ...FACE, HEAP, STUCK, SLIDE, MIRROR, ...BITS].flatMap((f) => f.steps);
