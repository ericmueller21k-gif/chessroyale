/**
 * Pixel art drawn sharp (Eric, Dec 9; docs/rules/eric.md): a boss's, a keeper's or a sidekick's picture is drawn nearest, each of its
 * pixels whole, down to half its pixels on the screen's own; only smaller than that, where nearest would drop most of them, is it
 * smoothed. One rule for every drawer: the rooms and the old renderer through `smoothDown`, the street's engine through `SHARP_DOWN` in its
 * figures' shader (world/engine.ts).
 *
 * Your pawn isn't drawn by this rule since Dec 22: it's smooth shapes, and no way of stretching a picture of them is sharp (filtered it
 * blurs, nearest its outlines go ragged). It's made at the size it shows: sharp-you.ts.
 */
/** Drawn at less than this many device pixels a picture pixel, a figure is smoothed; at it or more, nearest. */
export const SHARP_DOWN = 0.5;
export const smoothDown = (cssPxAPixel: number, dpr: number): boolean => cssPxAPixel * dpr < SHARP_DOWN;
