import type { Page } from "@playwright/test";
import sharp from "sharp";

/** Something above or below the board: `at`, its selector (every one on the page is measured); `box`: a box whose own edge is what's seen. */
export interface EdgePart {
  what: string;
  at: string;
  box?: boolean;
}

/** A game screen's board. */
export const BOARD = ".board-area .hb-container";

/**
 * How far each part is drawn from the board, above it or below, in the page's px: the nearest row with any ink in it, read off the pixels
 * (a `box`: its edge). `board`: the board's own box; `rim`: a line drawn round it, outside that box (Auto Chess's frame). The clock bars at
 * its edges must be hidden first: they'd be the nearest ink.
 */
export async function inkGaps(page: Page, parts: readonly EdgePart[], { board = BOARD, rim = 0 }: { board?: string; rim?: number } = {}): Promise<{ what: string; px: number }[]> {
  const at = await page.evaluate(({ parts, board: at, rim }) => {
    const box = (e: Element) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; };
    const b = box(document.querySelector(at)!);
    const board = { l: b.l - rim, r: b.r + rim, t: b.t - rim, b: b.b + rim };
    return {
      wide: innerWidth,
      board,
      parts: parts.flatMap(({ what, at, box: isBox }) =>
        [...document.querySelectorAll(at)].map(box).filter((r) => r.r > r.l && r.b > r.t).map((r) => ({ what, isBox, below: r.t + r.b > board.t + board.b, ...r })),
      ),
    };
  }, { parts, board, rim });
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

/**
 * Puts the board `colors` on the page's board (`board`: its box) and says how far its frame reaches, how many pixels of anything else were
 * drawn there before it was on (the clock bars and speech must be hidden first), and how much of its thinnest-drawn side shows (0 to 1).
 */
export async function inkUnderFrame(page: Page, colors: string, board = BOARD): Promise<{ top: number; side: number; ink: number; shown: number }> {
  const bare = await page.screenshot({ animations: "disabled" });
  const at = await page.evaluate(({ colors, board }) => {
    const wrap = document.querySelector(board)!.closest(".board-wrap")!;
    wrap.setAttribute("data-board-colors", colors);
    const { left, top, right, bottom } = wrap.querySelector(".hb-container")!.getBoundingClientRect();
    const [over, side] = getComputedStyle(wrap.querySelector(".hb-board")!, "::after").borderImageOutset.split(" ").map(parseFloat);
    return { wide: innerWidth, l: left, t: top, r: right, b: bottom, top: over!, side: side ?? over! };
  }, { colors, board });
  const { data, info } = await sharp(bare).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const k = info.width / at.wide;
  const px = (x: number, y: number) => [0, 1, 2].map((c) => data[(y * info.width + x) * 3 + c]!);
  const paper = px(Math.floor(((at.l + at.r) / 2) * k), Math.floor((at.t - 3) * k));
  let ink = 0;
  for (let y = Math.ceil((at.t - at.top) * k); y < Math.floor((at.b + at.top) * k); y++)
    for (let x = Math.ceil((at.l - at.side) * k); x < Math.floor((at.r + at.side) * k); x++) {
      // (The squares, and the pixel at their edge.)
      if (x > at.l * k - 2 && x < at.r * k + 1 && y > at.t * k - 2 && y < at.b * k + 1) continue;
      if (px(x, y).reduce((sum, v, c) => sum + Math.abs(v - paper[c]!), 0) > 150) ink++;
    }
  // (Along the middle of each side's strip: how much of it changed as the frame came on.)
  const on = (await sharp(await page.screenshot({ animations: "disabled" })).removeAlpha().raw().toBuffer());
  const changed = (x: number, y: number) => { const i = (Math.floor(y * k) * info.width + Math.floor(x * k)) * 3; return [0, 1, 2].reduce((sum, c) => sum + Math.abs(on[i + c]! - data[i + c]!), 0) > 20; };
  const along = (from: number, to: number, spot: (v: number) => [number, number]) => {
    let n = 0;
    let of = 0;
    for (let v = from; v < to; v += 1 / k, of++) if (changed(...spot(v))) n++;
    return n / of;
  };
  const shown = Math.min(
    along(at.l, at.r, (x) => [x, at.t - at.top / 2]),
    along(at.l, at.r, (x) => [x, at.b + at.top / 2]),
    along(at.t, at.b, (y) => [at.l - at.side / 2, y]),
    along(at.t, at.b, (y) => [at.r + at.side / 2, y]),
  );
  return { top: at.top, side: at.side, ink, shown };
}
