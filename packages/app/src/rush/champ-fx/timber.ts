/** Timber's looks in Rush: his dam of logs, and his big front teeth biting. */
import { canvas, toGrid } from "../../characters/paint.ts";
import { ART, barrier, dice, easeOut, part, put, RIM, rowsCell, SIDE } from "./stamps.ts";
import type { At, Fx, Look } from "./types.ts";

const PALETTE = {
  k: "#1f120a", a: "#4a2a15", b: "#6d4123", c: "#8f5a30", d: "#b57a43", // bark
  e: "#c9924e", f: "#f0cd8c", g: "#fae6b6", // cut wood
  w: "#fff6dc", W: "#ffffff", v: "#d9c79a", // teeth
  m: "#c8505c", M: "#e98088", // gums
};
const colors = (side: 0 | 1) => ({ ...PALETTE, ...SIDE[side] });
const H = 33;

/** One file of the dam: three logs lying on each other, tied with a rope in the side's color. */
function logs(worn: number, left: boolean, right: boolean): string[] {
  const cv = canvas(ART, H);
  for (let n = 0; n < 3; n++) {
    const top = 1 + n * 10;
    // (Broken into, the top log has a gap bitten out of it, and the middle one is splintered.)
    const gap = (x: number, y: number) => worn > 1 && n < 2 && Math.abs(x - (n ? 28 : 15)) < (n ? 5 : 10) - Math.abs(((x * 7 + y * 3) % 5) - 2);
    for (let i = 0; i < 10; i++)
      for (let x = 0; x < ART; x++) {
        if (gap(x, i)) continue;
        const grain = dice(Math.floor((x + n * 13) / 6), i + n * 20) < 0.22;
        const body = "dccbbbaa"[i - 1] ?? "k";
        cv[top + i]![x] = i === 0 || i === 9 ? "k" : grain ? (body === "a" ? "k" : "a") : body;
      }
    for (const [is, x0] of [[left, 0], [right, ART - 9]] as const)
      if (is) for (let i = 0; i < 10; i++) for (let x = 0; x < 9; x++) {
        const d = Math.hypot(x - 4, i - 4.5);
        cv[top + i]![x0 + x] = d > 4.9 ? "." : d > 4 ? "k" : d > 3 ? "e" : d > 2.1 ? "g" : d > 1.2 ? "e" : "f";
      }
    if (worn && !gap(8 + n * 9, 5)) for (let i = 1; i < 9; i++) cv[top + i]![8 + n * 9 + ((i * 3) % 4)] = "k";
  }
  // The rope: round all three, its knot in the middle.
  const r = worn > 1 ? 11 : 1;
  for (let y = r; y < H - 2; y++) for (let x = 19; x < 24; x++) if (cv[y]![x] !== ".") cv[y]![x] = x === 19 || x === 23 ? "k" : (x + y) % 4 < 2 ? "S" : "t";
  if (!worn) for (const [x, y] of [[17, 14], [18, 13], [18, 14], [18, 15], [17, 15], [24, 13], [25, 14], [24, 14], [24, 15], [25, 13]] as const) cv[y]![x] = "S";
  return toGrid(cv) as string[];
}
const splinter = (n: number) => rowsCell(`splinter|${n}`, () => [["f....", "gfe..", ".efec", "..cbc"], ["dcccb", "cbbba"], [".ff.", "feef", "eccb"]][n]!, PALETTE, [2, 2]);

const dam = barrier({ cell: (side, worn, left, right) => rowsCell(`logs|${side}|${worn}|${+left}${+right}`, () => logs(worn, left, right), colors(side), [ART / 2, H], false), half: 0.4, bits: [0, 1, 2].map((n) => () => splinter(n)) });

/** Upper or lower jaw: gums, two big teeth and a small one at each side. */
const jaw = (side: 0 | 1, upper: boolean) => rowsCell(`jaw|${side}|${upper}`, () => {
  const [w, h] = [32, upper ? 17 : 12];
  const cv = canvas(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const d = Math.abs(x - 15.5);
    if (y < 6 && (d < 14 || y > 1) && d < 15.5) cv[y]![x] = y < 2 ? "M" : "m";
    if (y >= 4) {
      const big = d < 9;
      if (y < (big ? h - 1 : h - 6) && d < 14 && d > 0.6 && Math.abs(d - 9) > 0.8) cv[y]![x] = y > (big ? h - 4 : h - 8) || x % 9 === 6 ? "v" : x % 9 < 2 ? "W" : "w";
      else if (y < h - 5 && d < 14) cv[y]![x] = "k";
    }
  }
  return toGrid(upper ? cv : cv.reverse()) as string[];
}, PALETTE, [16, upper ? 17 : 0], true, RIM[side]);

/** The teeth close on the piece and chips fly. */
function bite(fx: Fx, _: At, to: readonly At[]): void {
  const { sq, ms, side } = fx;
  const shut = part(ms, 40, 130) ** 2;
  const open = part(ms, 230, 330);
  for (const p of to) {
    const gap = (0.52 * (1 - shut) + 0.5 * open) * sq;
    const alpha = 1 - part(ms, 250, 340);
    put(fx, jaw(side, false), p.x, p.y + gap, { alpha });
    put(fx, jaw(side, true), p.x, p.y + 0.06 * sq - gap, { alpha });
    const t = part(ms, 130, 420);
    if (t > 0 && t < 1) for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + dice(i, fx.seed);
      put(fx, splinter(i % 3), p.x + Math.cos(a) * (0.2 + 0.5 * easeOut(t)) * sq, p.y + (Math.sin(a) * 0.45 * easeOut(t) + t * t * 0.3) * sq, { alpha: 2 - 2 * t });
    }
  }
}

/** His own drawing's animations for each. */
export const CAST = { passive: "gnaw", ult: "build" };
export const LOOKS: Record<string, Look> = { logs: dam, bite: { touch: { ms: 420, draw: bite } } };
