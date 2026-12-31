/** A blow landing on a champion: a white star that bursts, and splinters of it flying off. */
import { along, chance, easeOut } from "./ease.ts";
import { cellOf, copy, drawsFor, type Cell } from "./sheet.ts";

export const BLOW_MS = 260;
/** Half its size, in the drawing's pixels, 40 to a square. */
const R = 13;
const star = (n: number): Cell => cellOf(`blow|${n}`, () => {
  const [out, inner] = [[8, 12, 9][n]!, [4, 5, 2][n]!];
  return Array.from({ length: R * 2 + 1 }, (_, y) => Array.from({ length: R * 2 + 1 }, (_, x) => {
    const [dx, dy] = [x - R, y - R];
    const r = Math.hypot(dx, dy);
    const spike = Math.abs((((Math.atan2(dy, dx) / Math.PI) * 4 + n * 0.5 + 8) % 1) - 0.5) * 2;
    const edge = inner + (out - inner) * spike ** 2;
    return r > edge ? "." : n === 2 && r < 3 ? "." : r > edge * 0.62 ? "y" : "w";
  }).join(""));
}, { k: "#7a2a10", y: "#ffd23e", w: "#ffffff" }, [R, R]);
const chip = (): Cell => cellOf("blow|chip", () => ["ww", "ww"], { k: "#7a2a10", w: "#fff3c4" }, [1, 1]);

/** Its pictures, one a step, for behind the loading screen. */
export const blowSteps = (): (() => void)[] => [() => (drawsFor(""), void [0, 1, 2].map(star), void chip())];
export function drawBlow(g: CanvasRenderingContext2D, ms: number, sq: number, x: number, y: number, seed: number): void {
  drawsFor("");
  const s = sq / 40;
  const smooth = g.imageSmoothingEnabled;
  g.imageSmoothingEnabled = false;
  if (ms < 150) copy(g, star(Math.floor(ms / 50)), x, y, s);
  const u = along(ms, 30, BLOW_MS);
  if (u > 0 && u < 1)
    for (let i = 0; i < 5; i++) {
      const a = (i / 5 + chance(seed, i) * 0.15) * Math.PI * 2;
      const r = (0.2 + 0.45 * easeOut(u)) * sq;
      copy(g, chip(), x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8 + u * u * 0.25 * sq, s * (1.2 - u * 0.7));
    }
  g.imageSmoothingEnabled = smooth;
}
