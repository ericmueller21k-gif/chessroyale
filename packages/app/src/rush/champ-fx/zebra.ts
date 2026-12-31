/** Don Dough's looks in Rush: his lump of dough that rises, and the gold he plates a piece with. */
import { canvas, toGrid } from "../../characters/paint.ts";
import type { Anim } from "../../characters/sprite.ts";
import { ZEBRA_DOUGH } from "../../characters/zebra-dough.ts";
import { GOLD_FX } from "../../characters/zebra-gold.ts";
import { dice, easeOut, frameCell, part, put, RIM, rowsCell, SIDE } from "./stamps.ts";
import type { At, Fx, Look } from "./types.ts";

/** His own drawings are 32 pixels a square. */
const OWN = 32;
const GOLD = { k: "#4a2e06", w: "#ffffff", y: "#fff2b0", g: "#f6cf55", G: "#d99a1c", D: "#9a6410" };

/** The frame of an animation at `ms`, held on its last or going round; -1 once it's over. */
function at(a: Anim, ms: number): number {
  const long = a.frames.reduce((n, f) => n + f.ms, 0);
  let left = a.loop ? ms % long : ms;
  let i = 0;
  while (i < a.frames.length && left >= a.frames[i]!.ms) left -= a.frames[i++]!.ms;
  return i < a.frames.length ? i : -1;
}
function dough(fx: Fx, p: At, anim: string, i: number, size = 1): void {
  if (i >= 0) put(fx, frameCell(ZEBRA_DOUGH, anim, i, fx.side, [16, 27], /shadow/), p.x, p.y + 0.36 * fx.sq, { size: size * 1.1 }, OWN);
}
/** How far it has risen, round it in the side's color. */
const spot = (side: 0 | 1, n: number) => rowsCell(`rise|${side}|${n}`, () => {
  const cv = canvas(39, 21);
  for (let y = 0; y < 21; y++) for (let x = 0; x < 39; x++) {
    const d = Math.hypot((x - 19) / 1.8, y - 10);
    if (d > 10.4 || d < 7.9) continue;
    const turn = (Math.atan2(x - 19, 10 - y) / (Math.PI * 2) + 1) % 1;
    cv[y]![x] = turn * 12 < n ? (d > 9.6 ? "s" : "S") : d > 9.6 ? "D" : "h";
  }
  return toGrid(cv) as string[];
}, { ...SIDE[side], k: "#5a3818", D: "#c9a466", h: "#fff6e0" }, [19, 10], false);

const coin = (n: number) => rowsCell(`coin|${n}`, () => [[".gg.", "gyyG", "gygG", "gygG", ".GG."], [".g.", ".y.", ".g.", ".G."], ["w"], [".y.", "ywy", ".y."]][n]!, GOLD, [1, 2], n < 2);

/** The near half of a gold ring round a piece. */
const hoop = () => rowsCell("hoop", () => {
  const cv = canvas(47, 15);
  for (let y = 0; y < 15; y++) for (let x = 0; x < 47; x++) {
    const d = Math.hypot((x - 23) / 1.7, y);
    if (d <= 13.6 && d > 9.4) cv[y]![x] = d > 12.6 ? "G" : d > 11.6 ? "g" : d > 10.6 ? "w" : "y";
  }
  return toGrid(cv) as string[];
}, GOLD, [23, 8]);

/** Gold runs from him to the piece and sweeps up it. */
function gild(fx: Fx, from: At, to: readonly At[]): void {
  const { sq, ms } = fx;
  for (const p of to) {
    for (let i = 0; i < 12; i++) {
      const t = part(ms, i * 18, 240 + i * 18);
      if (t <= 0 || t >= 1) continue;
      const side = (dice(i, fx.seed) - 0.5) * 0.5 * Math.sin(t * Math.PI);
      put(fx, coin(i % 4), from.x + (p.x - from.x) * t + side * sq, from.y + (p.y - from.y) * t - Math.sin(t * Math.PI) * 0.7 * sq, { size: 1.3 });
    }
    // Two hoops of gold go up it, one after the other, then it sparkles.
    for (const start of [220, 360]) {
      const t = part(ms, start, start + 360);
      if (t > 0 && t < 1) put(fx, hoop(), p.x, p.y + (0.32 - 0.95 * t) * sq, { size: 1 - t * 0.35, alpha: 4 - 4 * t });
    }
    const i = ms < 560 ? -1 : at({ loop: false, frames: GOLD_FX.anims.shine!.frames.slice(4, 7) }, ms - 560);
    if (i >= 0) put(fx, frameCell(GOLD_FX, "shine", 4 + i, null, [16, 29]), p.x, p.y + 0.38 * sq, { size: 1.45 }, OWN);
  }
}
/** The plate while it's on: the near half of a gold ring round the piece's feet, edged in the side's color. */
const plate = (side: 0 | 1) => rowsCell(`plate|${side}`, () => {
  const cv = canvas(49, 15);
  for (let y = 0; y < 15; y++) for (let x = 0; x < 49; x++) {
    const d = Math.hypot((x - 24) / 1.75, y);
    if (d < 13.8 && d > 7.6) cv[y]![x] = d > 12.8 ? "G" : d > 11.4 ? "g" : d > 10.4 ? "w" : d > 9.4 ? "g" : d > 8.6 ? "D" : "S";
  }
  return toGrid(cv) as string[];
}, { ...GOLD, ...SIDE[side] }, [24, 2], true, RIM[side]);
const glint = () => rowsCell("glint", () => [".....G.....", "....GyG....", "....GwG....", "...GywyG...", ".GGywwwyGG.", "GywwwwwwwyG", ".GGywwwyGG.", "...GywyG...", "....GwG....", "....GyG....", ".....G....."], GOLD, [5, 5], false);
/** A round of its shine: a band of light runs up the piece, then two glints, one after the other. */
const SHINE_MS = 1100;

/** His own drawing's animations for each. */
export const CAST = { passive: "drop", ult: "goldPlate" };
/** The lump flies this long before it lands. */
const LOB = 220;
export const LOOKS: Record<string, Look> = {
  dough: {
    touch: {
      ms: LOB,
      draw(fx, from, to) {
        const t = fx.ms / LOB;
        for (const p of to) dough(fx, { x: from.x + (p.x - from.x) * t, y: from.y + (p.y - from.y) * t - (0.4 * (1 - t) + Math.sin(t * Math.PI) * 1.1) * fx.sq }, "p", 0, 0.8);
      },
    },
    field: {
      under: true,
      draw(fx, p, _, left) {
        const ms = fx.ms - LOB;
        if (ms < 0) return;
        put(fx, spot(fx.side, Math.round((1 - left) * 12)), p.x, p.y + 0.28 * fx.sq);
        const land = at(ZEBRA_DOUGH.anims.land!, ms);
        if (land >= 0) return dough(fx, p, "land", land);
        // Raw and breathing, then browning at the end (the first four frames of its rise).
        if (left > 0.2) dough(fx, p, "p", at(ZEBRA_DOUGH.anims.p!, ms), 0.85 + 0.25 * (1 - left));
        else dough(fx, p, "pRise", Math.min(3, Math.floor((0.2 - left) * 20)), 1.05);
      },
    },
    end: {
      ms: 600,
      draw(fx, p, why) {
        // Risen: it pops in flour, and the pawn is there. Stepped on: flat.
        if (why === "time") {
          const { frames } = ZEBRA_DOUGH.anims.pRise!;
          const pop = at({ loop: false, frames: frames.slice(4) }, fx.ms);
          if (pop >= 0) dough(fx, p, "pRise", 4 + pop, 1.6);
        } else dough(fx, p, "pSquash", at(ZEBRA_DOUGH.anims.pSquash!, fx.ms));
      },
    },
  },
  // The pawn it rose into, in a dusting of flour.
  send: {
    touch: {
      ms: 420,
      draw(fx, _, to) {
        const t = fx.ms / 420;
        for (const p of to) for (let i = 0; i < 9; i++) {
          const a = (i / 9) * Math.PI * 2 + dice(i, fx.seed);
          put(fx, coin(2), p.x + Math.cos(a) * 0.55 * easeOut(t) * fx.sq, p.y + (0.1 + Math.sin(a) * 0.35 * easeOut(t) + t * t * 0.2) * fx.sq, { size: 2 + (i % 3), alpha: 2 - 2 * t });
        }
      },
    },
  },
  gold: { touch: { ms: 1100, draw: gild } },
  "on:shielded": {
    worn: {
      look: "gold",
      draw(fx, p, left) {
        const { ms, sq } = fx;
        const alpha = left < 0.1 ? left * 10 : 1;
        put(fx, plate(fx.side), p.x, p.y + 0.2 * sq, { alpha, size: 0.6 + 0.4 * easeOut(part(ms, 0, 200)) });
        // (Its first round starts once the gold that brought it has gone by.)
        const round = ms - 700;
        if (round < 0) return;
        const t = round % SHINE_MS;
        const up = part(t, 0, 480);
        if (up < 1) put(fx, hoop(), p.x, p.y + (0.2 - 0.8 * up) * sq, { size: 0.95 - up * 0.3, alpha: alpha * Math.min(1, 3 - 3 * up) });
        for (const [x, y, from] of [[0.24, -0.5, 400], [-0.26, -0.12, 640]] as const) {
          const g = part(t, from, from + 360);
          if (g > 0 && g < 1) put(fx, glint(), p.x + x * sq, p.y + y * sq, { size: 2.2 * Math.sin(g * Math.PI), alpha });
        }
      },
    },
  },
};
