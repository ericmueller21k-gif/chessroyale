/**
 * Where the champions' looks keep their pictures: each painted once onto a shared sheet, then only copied (`copy`). Every helper that stamps
 * (stamp.ts, stamps.ts, film.ts) is on this. A picture's `id` holds who asked for it, so a champion's go when he does (`dropCells`).
 */
import { renderFrame } from "../../characters/sprite.ts";
import { copy, type Cell } from "../figures/figure.ts";

export { copy, type Cell };

const PAGE = 512;
let page: { g: CanvasRenderingContext2D; x: number; y: number; row: number } | null = null;
const cells = new Map<string, Cell>();

const sheet = (w: number, h: number): CanvasRenderingContext2D => {
  const c = document.createElement("canvas");
  [c.width, c.height] = [w, h];
  return c.getContext("2d")!;
};
/** Lets go of every picture. */
export function dropCells(): void {
  cells.clear();
  page = null;
}
export const cellCount = (): number => cells.size;

interface Pixels { w: number; h: number; data: Uint8ClampedArray; foot?: readonly [number, number] }
/** Puts a picture on a sheet, only the part of it that's drawn, once per `id`. `foot`: the pixel of it that `copy` puts at (x, y). */
export function keep(id: string, foot: readonly [number, number], make: () => Pixels): Cell {
  const had = cells.get(id);
  if (had) return had;
  const pic = make();
  const [fx, fy] = pic.foot ?? foot;
  let [x0, y0, x1, y1] = [pic.w, pic.h, 0, 0];
  for (let y = 0; y < pic.h; y++)
    for (let x = 0; x < pic.w; x++)
      if (pic.data[(y * pic.w + x) * 4 + 3]) (x0 = Math.min(x0, x)), (y0 = Math.min(y0, y)), (x1 = Math.max(x1, x + 1)), (y1 = Math.max(y1, y + 1));
  if (x1 <= x0) [x0, y0, x1, y1] = [0, 0, 1, 1];
  const [w, h] = [x1 - x0, y1 - y0];
  let at: { g: CanvasRenderingContext2D; x: number; y: number };
  if (w > PAGE / 2 || h > PAGE / 2) at = { g: sheet(w, h), x: 0, y: 0 };
  else {
    if (page && page.x + w > PAGE) page = { ...page, x: 0, y: page.y + page.row + 1, row: 0 };
    if (!page || page.y + h > PAGE) page = { g: sheet(PAGE, PAGE), x: 0, y: 0, row: 0 };
    at = { ...page };
    page.x += w + 1;
    page.row = Math.max(page.row, h);
  }
  const cut = new ImageData(w, h);
  for (let y = 0; y < h; y++) cut.data.set(pic.data.subarray(((y + y0) * pic.w + x0) * 4, ((y + y0) * pic.w + x1) * 4), y * w * 4);
  at.g.putImageData(cut, at.x, at.y);
  const cell: Cell = { page: at.g.canvas, x: at.x, y: at.y, w, h, left: x0 - fx, top: y0 - fy };
  cells.set(id, cell);
  return cell;
}
/** One painted as rows of keys, with an outline round it and, with `halo`, a rim round that. */
export function cellOf(id: string, rows: () => readonly string[], palette: Record<string, string>, foot: readonly [number, number], outline = true, halo?: string): Cell {
  return cells.get(id) ?? keep(id, [foot[0] + 2, foot[1] + 2], () => {
    const grid = rows();
    const [w, h] = [Math.max(1, ...grid.map((r) => r.length)) + 4, grid.length + 4];
    return renderFrame({ id: "rush", name: "", w, h, foot, palette, halo, parts: { it: { grid, outline } }, anims: {} }, { ms: 0, layers: [{ part: "it", x: 2, y: 2 }] });
  });
}
