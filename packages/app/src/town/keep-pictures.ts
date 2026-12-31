/** How the build's baked town's files are laid out (`packPictures`: scripts/bake-town.ts packs each district's pictures with it). */
import { ATLAS } from "./paint.ts";

/** A picture on a page of its own, at its top left. */
const bigPic = (w: number, h: number) => w > ATLAS.big || h > ATLAS.big;

/**
 * Pictures of these sizes packed onto pages (`ATLAS`, Nov 25): `ATLAS.page` px square, shelves, tallest
 * first, each picture with `ATLAS.pad` clear pixels round it; one bigger than `ATLAS.big` either way alone on a page its size. Each
 * picture's page, x and y (its top left), and each page's size (as tall as it's filled).
 */
export function packPictures(sizes: readonly (readonly [number, number])[]): { at: [number, number, number][]; pages: [number, number][] } {
  const { page: side, pad } = ATLAS;
  const at: [number, number, number][] = sizes.map(() => [0, 0, 0]);
  const pages: { w: number; h: number; own: boolean; shelves: { y: number; h: number; x: number }[] }[] = [];
  const order = sizes.map((_, i) => i).sort((a, b) => sizes[b]![1] - sizes[a]![1] || sizes[b]![0] - sizes[a]![0]);
  for (const i of order) {
    const [w, h] = sizes[i]!;
    if (bigPic(w, h)) {
      at[i] = [pages.length, 0, 0];
      pages.push({ w, h, own: true, shelves: [] });
      continue;
    }
    const W = w + 2 * pad;
    const H = h + 2 * pad;
    let placed = false;
    for (let p = 0; p < pages.length && !placed; p++) {
      const pg = pages[p]!;
      if (pg.own) continue;
      let s = pg.shelves.find((sh) => sh.h >= H && side - sh.x >= W);
      if (!s && pg.h + H <= side) pg.shelves.push((s = { y: pg.h, h: H, x: 0 })), (pg.h += H);
      if (s) {
        at[i] = [p, s.x + pad, s.y + pad];
        s.x += W;
        placed = true;
      }
    }
    if (!placed) {
      at[i] = [pages.length, pad, pad];
      pages.push({ w: side, h: H, own: false, shelves: [{ y: 0, h: H, x: W }] });
    }
  }
  return { at, pages: pages.map((p) => [p.w, Math.max(1, p.h)]) };
}
