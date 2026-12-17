// The headline's pixel type ("Press Start 2P", styles.css), centered on its letters (Eric, Dec 10).

/** The pixel type's blank columns, in eighths of its em (measured Dec 10): most letters leave one after them and none before. */
const PIXEL_BEFORE: Readonly<Record<string, number>> = { "1": 1, I: 1, L: 1, T: 1, Y: 1, f: 1, i: 1, j: 1, l: 1, r: 1, t: 1, v: 1, "×": 1, "+": 1, "!": 2, ".": 2, "·": 2, ":": 2 };
const PIXEL_AFTER: Readonly<Record<string, number>> = { j: 2, "×": 2, "!": 3, ".": 4, "·": 4, ":": 4 };
/**
 * A line in the pixel type ("Press Start 2P") centered on its letters' ink (Eric, Dec 10: "Victory!" sat about 4 px left; the type leaves
 * blank columns after its last letter, three after "!"): the blank's difference as padding on the side with less, so the box is centered
 * and the ink with it. `ls`: the line's letter spacing (px), which adds one more blank after the last letter.
 */
export function pixelCentered(text: string, ls = 0): { paddingLeft?: string; paddingRight?: string } {
  const last = text.at(-1) ?? "";
  const d = ((PIXEL_AFTER[last] ?? 1) - (PIXEL_BEFORE[text[0] ?? ""] ?? 0)) / 8;
  if (!d && !ls) return {};
  const pad = `calc(${Math.abs(d)}em + ${ls}px)`;
  return d >= 0 ? { paddingLeft: pad } : { paddingRight: `calc(${-d}em - ${ls}px)` };
}
