/** Chandy's looks: his rifle's cyan rounds, the lock-on brackets of his Rapid Fire, and his bubble shield as a wall. */
import { SCATTER_BURST, SHIELD } from "../../characters/effects/chandy.ts";
import { chance, drawn, film, mix, type Dot } from "./film.ts";
import type { At, Fx, Look } from "./types.ts";

const CYAN = { q: "#0a5470", F: "#129cc3", O: "#58e6ff", Q: "#e4ffff", w: "#ffffff" };
const round = (dot: Dot, c: number, r: number, hot: string) => {
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + 0.5) dot(c + x, c + y, x * x + y * y < r * r * 0.4 ? hot : "O");
};
/** The round, big and small, and the bits of its streak, hot to cool. */
const HEAD = drawn("chandy-round", CYAN, { w: 13, h: 13, n: 1, each: 1000 }, (dot) => round(dot, 6, 3, "w"));
const BIG = drawn("chandy-round-big", CYAN, { w: 17, h: 17, n: 1, each: 1000 }, (dot) => round(dot, 8, 5, "w"));
const STREAK = ([["Q", 3], ["O", 3], ["O", 2], ["F", 2], ["F", 1], ["q", 1]] as const).map(([k, r], i) =>
  drawn(`chandy-streak-${i}`, CYAN, { w: 9, h: 9, n: 1, each: 1000, outline: false }, (dot) => { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (Math.abs(x) + Math.abs(y) <= r) dot(4 + x, 4 + y, k); }));
const SPLASH = film(SCATTER_BURST, "burst");
/** His lock-on: four brackets that snap in round the piece. */
const LOCK = drawn("chandy-lock", { O: "#58e6ff" }, { w: 44, h: 44, n: 5, each: 50, edge: "e" }, (dot, u, i) => {
  const a = Math.round(4 + 6 * Math.min(1, u * 2));
  for (let n = 0; n < 8; n++) for (let d = 0; d < 3; d++) for (const [x, y] of [[a + n, a + d], [a + d, a + n]] as const) for (const X of [x, 43 - x]) for (const Y of [y, 43 - y]) dot(X, Y, d === 2 || i > 3 ? "O" : "e");
});
const BUBBLE = film(SHIELD, "held", { edge: "O" });
const POP = film(SHIELD, "pop", { edge: "O" });
const UP = film(SHIELD, "up", { edge: "O" });

const FLY = 130;
/** One round from his rifle to a piece: it flies in a straight line and bursts there. */
function fire(fx: Fx, from: At, to: At, big: number): void {
  const { ms, sq, up } = fx;
  // (From the rifle's end: at his chest, a third of a square the way he faces.)
  const gun = { x: from.x + (to.x < from.x ? -0.3 : 0.3) * sq, y: from.y - 0.35 * sq - 0.1 * up * sq };
  const t = ms / FLY;
  const head = big > 1 ? BIG : HEAD;
  if (ms < 60) SPLASH.play(fx, gun, ms, 0.6 * big);
  if (t < 1) {
    const gap = (0.13 * big * sq) / Math.max(1, Math.hypot(to.x - gun.x, to.y - gun.y));
    for (let i = STREAK.length; i >= 1; i--) if (t - i * gap > 0) STREAK[i - 1]!.play(fx, mix(gun, to, t - i * gap), 0, big);
    head.play(fx, mix(gun, to, t), 0, big > 1 ? 1.3 : 1.1);
  } else SPLASH.play(fx, to, ms - FLY, 0.8 * big);
}

export const LOOKS: Record<string, Look> = {
  shot: { touch: { ms: 300, draw: (fx, from, to) => to.forEach((p) => fire(fx, from, p, 1)) } },
  rapid: {
    touch: {
      ms: 340,
      draw(fx, from, to) {
        for (const p of to) {
          LOCK.play(fx, p, fx.ms, 1);
          // (A dozen rounds spread about the piece.)
          const at = { x: p.x + (chance(fx.seed, 1) - 0.5) * 0.4 * fx.sq, y: p.y + (chance(fx.seed, 2) - 0.5) * 0.4 * fx.sq };
          fire(fx, from, at, 1.35);
        }
      },
    },
  },
  shield: {
    wall(fx, at, width, life) {
      const mid = { x: at.x + width / 2, y: at.y };
      if (fx.ms < UP.ms) UP.play(fx, mid, fx.ms, 1.05);
      else BUBBLE.play(fx, mid, fx.ms, 1.05, { loop: true, alpha: 0.55 + 0.45 * life });
    },
    end: { ms: POP.ms, draw: (fx, at) => POP.play(fx, at, fx.ms, 1.05) },
  },
};
/** His own moves for them. */
export const CAST = { passive: "fire", ult: "fire" };
export const STEPS = [HEAD, BIG, ...STREAK, SPLASH, LOCK, BUBBLE, POP, UP].flatMap((f) => f.steps);
