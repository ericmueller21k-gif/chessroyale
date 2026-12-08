/**
 * An upright tablet works like the phone, only bigger (Eric, Dec 2: "why wouldn't we just make this be like the function the same as
 * mobile?"; docs/decisions/2026-12-02-tablet-portrait.md).
 *
 * The computer's layouts start at a window 900 px wide (side columns, a board sized by the window's height). A touch screen held
 * upright that wide (a 12.9-inch iPad at 1024 × 1366, a big Android tablet) took them too, and they're sized for a short, wide window:
 * a small board in the top corner and the bottom half empty. Narrower tablets were already phones (under 900 px).
 *
 * The rule, in one place for every stylesheet (vite.config.ts runs `media` over each `@media` as it builds) and every query the code
 * asks (`useMedia`, `matchMedia(media(…))`): a window that is a touch screen (`pointer: coarse`) and taller than wide
 * (`orientation: portrait`) is never a computer, whatever its width.
 * - A query that needs at least COMPUTER_FROM px of width (`min-width: 900px`, `1024px`, `1100px`, …) also needs the window to be
 *   on its side or to have a mouse. A query that already asks for a mouse (`pointer: fine`) is left as it is.
 * - A query that holds below that width (`max-width: 899px`, `1023px`) also holds on an upright touch screen of any width.
 * Phones (always under 900 px), computers (a mouse) and a tablet on its side (wider than tall) match exactly what they did.
 *
 * A tablet on its side takes the laptop's layout (Eric, Dec 7; docs/decisions/2026-12-08-tablet-across-laptop.md): tablet-across.ts lays
 * its page out TABLET_ACROSS.width px wide, and here a query that needs a computer's width and a mouse (`(hover: hover) and
 * (pointer: fine)`: the side menu, the game frame, the boss's sides) also holds on a touch screen on its side at least that wide.
 * What only a real mouse gets (the live window and the wide home built around it, Dec 8) asks for REAL_MOUSE and is left as written.
 */
import { TABLET_ACROSS } from "../../core/src/settings.ts";

/** The narrowest window a computer's layout is drawn for (the widest phone layout is one pixel less). */
export const COMPUTER_FROM = 900;

/** An upright touch screen: the phone's layout at any width. */
export const UPRIGHT_TOUCH = "(orientation: portrait) and (pointer: coarse)";

/**
 * A real mouse (some pointer that hovers; a touch-only tablet has none). A query that asks for it is left as written: the sideways
 * tablet takes the laptop's layout, but not the live window, which stays a computer's (Eric, Oct 12), nor the home's room for it.
 */
export const REAL_MOUSE = "(any-hover: hover)";

const px = (q: string, side: "min" | "max"): number => {
  let most = -1;
  for (const m of q.matchAll(new RegExp(`\\(\\s*${side}-width\\s*:\\s*(\\d+(?:\\.\\d+)?)px\\s*\\)`, "g"))) most = Math.max(most, Number(m[1]));
  return most;
};

/** A touch screen on its side at least the laptop's width (a tablet laid out that wide: tablet-across.ts). */
export const ACROSS_TOUCH = `(pointer: coarse) and (orientation: landscape) and (min-width: ${TABLET_ACROSS.width}px)`;

/** A mouse query's computer layout for a sideways tablet: its mouse parts swapped for ACROSS_TOUCH. */
const across = (q: string): string =>
  [...q.split(/\s+and\s+/).filter((p) => !/^\(\s*(hover\s*:\s*hover|pointer\s*:\s*fine)\s*\)$/.test(p.trim())), ACROSS_TOUCH].join(" and ");

/** One query of a list, rewritten for the rule (one query may become two, joined by a comma: either matches). */
function one(q: string): string {
  const query = q.trim();
  if (/orientation\s*:/.test(query) || /^not\b/i.test(query) || /\(\s*any-hover\s*:\s*hover\s*\)/.test(query)) return query;
  if (px(query, "min") >= COMPUTER_FROM) {
    if (/\(\s*pointer\s*:\s*fine\s*\)/.test(query)) return `${query}, ${across(query)}`;
    return `${query} and (orientation: landscape), ${query} and (pointer: fine)`;
  }
  const max = px(query, "max");
  if (max >= COMPUTER_FROM - 1) {
    const upright = query.replace(new RegExp(`\\(\\s*max-width\\s*:\\s*${max}px\\s*\\)`), UPRIGHT_TOUCH);
    return `${query}, ${upright}`;
  }
  return query;
}

/** A media query list with the upright-tablet rule applied (anything else comes back as it was). */
export function media(list: string): string {
  return list
    .split(",")
    .map(one)
    .join(", ");
}
