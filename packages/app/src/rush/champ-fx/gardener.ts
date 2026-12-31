/** Puddles' looks: the sprout that waits, the snapping plant that holds whoever steps on it, and his can that makes them bloom. */
import { GARDEN_PLANT } from "../../characters/effects/gardener.ts";
import { between, disc, drawn, film, off } from "./film.ts";
import { along, chance, easeOut } from "./ease.ts";
import { CHEST, type At, type Fx, type Look } from "./types.ts";

const GREEN = { e: "#000000", g: "#2f8a3b", G: "#1c5a2a", l: "#7ddc6a", t: "#fff6da", r: "#e2566a", p: "#ff9ec4", P: "#e2628f", y: "#ffd451", b: "#4fb8ff", B: "#1f78c8", w: "#ffffff" };
const plant = (anim: string) => film("gardener", GARDEN_PLANT, anim, { foot: [16, 20] });
const SPROUT = plant("sprout");
const GROW = plant("grow");
const WILT = plant("gone");
const SNAP = plant("kill");
/** A ring on the ground in the side's color, so a small sprout is seen and whose it is. */
const BED = drawn("gardener", "bed", { ...GREEN, d: "#6b4226", D: "#8d5a35" }, { w: 30, h: 20, outline: false, edge: "e" }, (dot) => disc(dot, 14.5, 9.5, 13.5, (d, x, y) => (d > 0.88 ? "e" : (x * 3 + y * 5) % 7 === 0 ? "D" : "d"), 0.62));
/** The near half of its jaws, shut round a piece's feet, teeth up. */
const JAWS = drawn("gardener", "jaws", GREEN, { w: 40, h: 26, n: 2, each: 260 }, (dot, _, i) => {
  disc(dot, 19.5, 8, 16 - i, (d, x, y) => (y < 0 ? null : d > 0.8 ? "G" : d > 0.55 ? "g" : x + y < 4 ? "l" : "g"), 0.95);
  for (let n = -3; n <= 3; n++) for (let h = 0; h < 6; h++) for (let w = 0; w < (h < 3 ? 3 : 1); w++) dot(18.5 + n * 4.6 + w + (h < 3 ? 0 : 1), 7 - h + Math.abs(n) * 0.4 + i, "t");
});
const DROP = drawn("gardener", "water", GREEN, { w: 6, h: 8 }, (dot) => { dot(2, 1, "w"); dot(3, 1, "b"); for (let y = 2; y < 6; y++) for (let x = 1; x < 5; x++) if (!((x === 1 || x === 4) && y === 5)) dot(x, y, x < 3 && y < 4 ? "w" : x < 4 ? "b" : "B"); });
const PETALS = ["p", "P", "y", "l"].map((k, i) => drawn("gardener", `petal${i}`, GREEN, { w: 6, h: 5, outline: false, plain: true }, (dot) => { for (const [x, y] of [[2, 1], [3, 1], [1, 2], [2, 2], [3, 2], [4, 2], [2, 3], [3, 3]] as const) dot(x, y, k); }));
const FLOWER = drawn("gardener", "flower", GREEN, { w: 48, h: 48 }, (dot) => {
  for (let n = 0; n < 8; n++) disc(dot, 23.5 + Math.cos((n / 8) * Math.PI * 2) * 13, 23.5 + Math.sin((n / 8) * Math.PI * 2) * 13, 7.5, (d, x, y) => (x + y < -3 ? "w" : d > 0.75 ? "P" : "p"));
  disc(dot, 23.5, 23.5, 8, (d) => (d > 0.7 ? "P" : "y"));
});

function petals(fx: Fx, at: At, t: number, n: number, wide: number): void {
  if (t <= 0 || t >= 1) return;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + chance(fx.seed, i);
    const r = wide * (0.5 + 0.5 * chance(fx.seed, i + 9)) * easeOut(t);
    PETALS[i % 4]!.play(fx, off(fx, at, Math.cos(a) * r, Math.sin(a) * r * 0.7 - 0.5 * t + 0.9 * t * t), 0, 1.4 * (1 - t * t), { turn: t * 5 + i });
  }
}

export const LOOKS: Record<string, Look> = {
  seed: {
    field: {
      under: true,
      draw(fx, at) {
        BED.play(fx, off(fx, at, 0, 0.18), 0, 1, { loop: true });
        if (fx.ms < SPROUT.ms) SPROUT.play(fx, at, fx.ms, 1.15);
        else GROW.play(fx, at, Math.min(fx.ms - SPROUT.ms, GROW.ms - 1), 1.05 + 0.03 * Math.sin(fx.ms / 260));
      },
    },
    end: {
      ms: 560,
      draw(fx, at, why) {
        if (why === "time") WILT.play(fx, at, fx.ms, 1.05);
        else petals(fx, off(fx, at, 0, -0.1), fx.ms / 560, 7, 0.7);
      },
    },
  },
  "on:stuck": {
    worn: {
      draw(fx, at, left) {
        // It rises and snaps shut, then holds on by the feet, and sinks as it lets go.
        const shut = 210;
        if (fx.ms < shut) SNAP.play(fx, off(fx, at, 0, 0.12), fx.ms, 1.25);
        else JAWS.play(fx, off(fx, at, Math.sin(fx.ms / 60) * 0.02, 0.24 + 0.25 * along(1 - left, 0.8, 1)), fx.ms, 1, { loop: true, tall: 1 - 0.8 * along(1 - left, 0.8, 1) });
      },
    },
  },
  send: {
    touch: {
      ms: 760,
      still: true,
      draw(fx, from, to) {
        const can = off(fx, from, 0.35, CHEST - 0.15);
        to.forEach((p, i) => {
          // A splash to each, a flower bursts open there, and as it goes a pawn is standing in it.
          for (let n = 0; n < 9; n++) {
            const t = along(fx.ms, n * 22, n * 22 + 150);
            if (t > 0 && t < 1) DROP.play(fx, off(fx, between(can, p, t), 0, -Math.sin(t * Math.PI) * 0.8), 0, 1.2);
          }
          const b = fx.ms - i * 60;
          if (b > 0) {
            FLOWER.play(fx, off(fx, p, 0, 0.1), 0, 0.45 + 0.5 * easeOut(along(b, 0, 160)), { loop: true, tall: 0.75, alpha: 1 - along(b, 300, 430), turn: b / 900 });
            petals(fx, p, along(b, 240, 640), 8, 0.95);
          }
        });
      },
    },
  },
};
/** His own moves for them. */
export const CAST = { passive: "plant", ult: "water" };
