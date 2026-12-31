/** Chub & Chirp's looks: the bounce of their leapfrog, and the carrots they plant. */
import { CARROT_FLY, CARROT_PATCH } from "../../characters/effects/hopper.ts";
import { between, disc, drawn, film, off } from "./film.ts";
import { along, chance, easeOut } from "./ease.ts";
import { BODY, CHEST, type Look } from "./types.ts";

const BONK = { w: "#ffffff", y: "#ffd451", Y: "#e09a1c", d: "#d9c3a0", D: "#b0926a" };
const STAR = drawn("hopper", "star", BONK, { w: 26, h: 26 }, (dot) =>
  disc(dot, 12.5, 12.5, 11, (_, x, y) => {
    const point = Math.abs(((((Math.atan2(y, x) / Math.PI) * 2.5 + 0.75) % 1) + 1) % 1 - 0.5) * 2;
    const r = Math.hypot(x, y);
    return r > 4.5 + 6.5 * point ** 1.6 ? null : r > 3 + 4 * point ** 1.6 ? "y" : "w";
  }));
const DUST = drawn("hopper", "dust", BONK, { w: 11, h: 11, outline: false, plain: true }, (dot) => disc(dot, 5, 5, 4, (_, x, y) => (x + y < 1 ? "d" : "D")));
const FLY = film("hopper", CARROT_FLY, "fly");
const bed = { foot: [16, 18] as const };
const PLANT = film("hopper", CARROT_PATCH, "plant", bed);
const PLANTED = film("hopper", CARROT_PATCH, "planted", bed);
const PULL = [film("hopper", CARROT_PATCH, "pullW", bed), film("hopper", CARROT_PATCH, "pullB", bed)] as const;

/** They're in the air this long, there and then back (`hops`, stage.ts). */
const OUT = 240;
const THROWN = 260;
export const LOOKS: Record<string, Look> = {
  leap: {
    touch: {
      ms: 620,
      still: true,
      hops: { out: OUT, back: 300 },
      draw(fx, _, to) {
        for (const p of to) {
          const t = along(fx.ms, OUT - 20, 620);
          if (t <= 0 || t >= 1) continue;
          for (let i = 0; i < 5; i++) {
            const a = (i / 5) * Math.PI * 2 + 0.6;
            const r = 0.2 + 0.55 * easeOut(t);
            STAR.play(fx, off(fx, p, Math.cos(a) * r, BODY - 0.15 + Math.sin(a) * r * 0.7), 0, 0.75 * (1 - t), { loop: true, turn: t * 3 + i });
            DUST.play(fx, off(fx, p, (i - 2) * 0.32 * easeOut(t), 0.36 - 0.12 * t * chance(fx.seed, i)), 0, 1.2 * (1 - t), { loop: true });
          }
        }
      },
    },
  },
  carrot: {
    touch: {
      ms: THROWN,
      still: true,
      draw: (fx, from, to) => to.forEach((p) => { const t = fx.ms / THROWN; FLY.play(fx, off(fx, between(off(fx, from, 0, CHEST), p, t), 0, -1.1 * Math.sin(t * Math.PI)), fx.ms, 1.1, { loop: true }); }),
    },
    field: {
      under: true,
      draw(fx, at, _, left) {
        const t = fx.ms - THROWN;
        if (t < 0) return;
        // (It sinks as its time runs out.)
        if (t < PLANT.ms) PLANT.play(fx, at, t, 1.15);
        else PLANTED.play(fx, at, t, 1.15, { loop: true, tall: Math.min(1, left / 0.04) });
      },
    },
    end: { ms: 440, draw: (fx, at, why) => { if (why === "used") PULL[fx.side].play(fx, at, fx.ms, 1.15); } },
  },
};
/** His own moves for them. */
export const CAST = { passive: "leapfrog", ult: "carrotPatch" };
