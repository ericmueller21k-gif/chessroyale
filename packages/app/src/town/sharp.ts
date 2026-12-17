/**
 * Figures drawn sharp (Eric, Dec 9: "the pawn should always be sharp"; docs/rules/eric.md). A figure's picture (your pawn, its ride, a
 * boss, a keeper, a sidekick) is smoothed only where it's drawn smaller than its own pixels on the screen's own pixels; at its size or
 * bigger, nearest, each of its pixels whole. Until Dec 9 the rooms smoothed one drawn up to 1.5 times its size in CSS pixels, so on a
 * computer at a pixel ratio of 1 or 1.25 (Eric's PC, the tower's lobby) your pawn and its ride were blurred, scaled up by 1.0 to 1.5.
 */
export const smoothDown = (cssPxAPixel: number, dpr: number): boolean => cssPxAPixel * dpr < 1;
