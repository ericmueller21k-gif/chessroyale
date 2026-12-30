import type { Page } from "@playwright/test";
import sharp from "sharp";

/** Something above or below the board: `at`, its selector (every one on the page is measured); `box`: a box whose own edge is what's seen. */
export interface EdgePart {
  what: string;
  at: string;
  box?: boolean;
}

/**
 * How far each part is drawn from the board, above it or below, in the page's px: the nearest row with any ink in it, read off the pixels
 * (a `box`: its edge). The board is the one in `.board-area`. The clock bars at its edges must be hidden first: they'd be the nearest ink.
 */
export async function inkGaps(page: Page, parts: readonly EdgePart[]): Promise<{ what: string; px: number }[]> {
  const at = await page.evaluate((parts) => {
    const box = (e: Element) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; };
    const board = box(document.querySelector(".board-area .hb-container")!);
    return {
      wide: innerWidth,
      board,
      parts: parts.flatMap(({ what, at, box: isBox }) =>
        [...document.querySelectorAll(at)].map(box).filter((r) => r.r > r.l && r.b > r.t).map((r) => ({ what, isBox, below: r.t + r.b > board.t + board.b, ...r })),
      ),
    };
  }, parts);
  const { data, info } = await sharp(await page.screenshot()).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const k = info.width / at.wide;
  const px = (x: number, y: number) => [0, 1, 2].map((c) => data[(y * info.width + x) * 3 + c]!);
  const paper = px(Math.floor(((at.board.l + at.board.r) / 2) * k), Math.floor((at.board.t - 3) * k));
  const ink = (x0: number, x1: number, y: number) => {
    for (let x = Math.floor(x0 * k); x < Math.ceil(x1 * k); x++) if (px(x, y).reduce((sum, v, c) => sum + Math.abs(v - paper[c]!), 0) > 150) return true;
    return false;
  };
  return at.parts.map(({ what, isBox, below, l, r, t, b }) => {
    const name = `${what} ${below ? "below" : "above"}`;
    if (isBox) return { what: name, px: below ? t - at.board.b : at.board.t - b };
    // (From the board's edge outward, a pixel off it.)
    const edge = below ? Math.ceil(at.board.b * k) + 1 : Math.floor(at.board.t * k) - 2;
    let n = 0;
    while (n < 30 * k && !ink(l, r, below ? edge + n : edge - n)) n++;
    return { what: name, px: below ? (edge + n) / k - at.board.b : at.board.t - (edge - n + 1) / k };
  });
}
