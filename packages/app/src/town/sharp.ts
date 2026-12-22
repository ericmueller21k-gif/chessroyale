/**
 * Figures drawn sharp (Eric, Dec 9: "the pawn should always be sharp"; docs/rules/eric.md). A figure's picture (another player's pawn and
 * ride, a boss, a keeper, a sidekick; yours, since Dec 22, is made big and only shrunk: you-figure.ts `yourPx`) is drawn nearest, each of its pixels whole, down to half its pixels on the screen's own; only smaller than
 * that is it smoothed. One rule for every drawer: the rooms and the old renderer through `smoothDown`, the street's engine through
 * `SHARP_DOWN` in its figures' shader (world/engine.ts).
 *
 * Until Dec 9 the rooms smoothed one drawn up to 1.5 times its size in CSS pixels. From Dec 9 to Dec 17 a figure was smoothed as soon
 * as it was drawn smaller than its pixels (and the street's GPU filtered it there on its own), and Eric's 2000 px window, zoomed out on
 * the street, drew his pawn 0.94 to 1.0 times its pixels: smoothed at nearly its own size, it blurred (Dec 17). Smoothed just under its
 * size, a picture is only softened; it needs smoothing only once nearest would drop most of its pixels.
 */
/** Drawn at less than this many device pixels a picture pixel, a figure is smoothed; at it or more, nearest. */
export const SHARP_DOWN = 0.5;
export const smoothDown = (cssPxAPixel: number, dpr: number): boolean => cssPxAPixel * dpr < SHARP_DOWN;
