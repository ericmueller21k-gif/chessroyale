import { TABLET_ACROSS } from "@chessroyale/core";
import { tabletScreen } from "./device-class.ts";

/**
 * A tablet held sideways shows the laptop's layout, scaled to fit (Eric, Dec 7, at 1024 × 768: "look at how small the bosses are. That's
 * just no good", and "we can reuse the same dimensions that we do for a normal laptop"; docs/decisions/2026-12-08-tablet-across-laptop.md).
 *
 * The one place that decides it. A touch screen with no hover (`pointer: coarse`, `hover: none`), on its side (`orientation: landscape`),
 * that is a tablet (its screen's short side at least BOSS_CHECK.tabletSide, so a phone held sideways is never one) and narrower than the
 * laptop (TABLET_ACROSS.width) gets the viewport `width=TABLET_ACROSS.width`: the browser lays the page out that wide and scales it down
 * to the screen, so every stylesheet, media query and size the code reads sees a laptop-wide window. The rest of the app doesn't know.
 * Upright, the same tablet goes back to `width=device-width` (src/media.ts makes it a phone there); phones and computers never change.
 * The screen's sides are read as long and short (an iPad's `screen` stays upright when turned; an Android one turns); scaling keeps the
 * window's shape, so `orientation` reads the same before and after.
 */

/** index.html's viewport: the device's own width. */
export const DEVICE_VIEWPORT = "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover";

/** A sideways tablet's viewport: `width` CSS px wide, scaled to the screen. */
export const acrossViewport = (width: number): string => `width=${width}, user-scalable=no, viewport-fit=cover`;

/** The width a window lays its page out at, or null for the device's own width. */
export function acrossWidth(d: { touchNoHover: boolean; landscape: boolean; screenW: number; screenH: number }, width: number = TABLET_ACROSS.width): number | null {
  if (!d.touchNoHover || !d.landscape || !tabletScreen(true, d.screenW, d.screenH)) return null;
  return Math.max(d.screenW, d.screenH) < width ? width : null;
}

const TOUCH = "(pointer: coarse) and (hover: none)";
const LANDSCAPE = "(orientation: landscape)";
/** The page really is laid out that wide: a computer's browser ignores the viewport tag, and keeps its window's own. */
const LAID_OUT = `(min-width: ${TABLET_ACROSS.width}px)`;

/** This window's viewport, now (the meta tag's content). */
export function viewportNow(): string {
  const w = acrossWidth({ touchNoHover: matchMedia(TOUCH).matches, landscape: matchMedia(LANDSCAPE).matches, screenW: screen.width, screenH: screen.height });
  return w === null ? DEVICE_VIEWPORT : acrossViewport(w);
}

/**
 * The class on `<html>` while the page is laid out as the laptop's (Eric, Dec 13: "the laptop's screen exactly, with bars above and below"):
 * the page is TABLET_ACROSS.height px tall too, centered, black bars above and below (styles.css, `.tablet-across`). The browser can only
 * scale the page to the screen's shape (1366 × 1024 at 1024 × 768), so the height is the page's own: the app's height (`--app-h`) is the
 * laptop's, and the page's box is the containing block of everything fixed (its pop-ups, its scrims), so they stay inside it.
 */
export const ACROSS_CLASS = "tablet-across";

/**
 * Sets the viewport now and whenever the tablet turns, its pointer changes (a keyboard with a trackpad) or its screen changes size without
 * turning (a foldable opened; a test's window made another device's): the class goes with the viewport, so a window that stops being a
 * sideways tablet never keeps the laptop's frame (Dec 13: a 2000 px window kept it, and its full-window panels were held to the frame).
 * Changing the viewport fires a resize too, which finds the same viewport: nothing loops. The class waits for the page to be that wide
 * (LAID_OUT, asked again as it changes): a computer with touch and no mouse (a Windows tablet without its keyboard)
 * keeps its window's width, so the 768 px frame cut its page (Dec 23). A touch laptop's trackpad is a mouse: it never gets here.
 */
export function watchTabletAcross(): void {
  const meta = document.querySelector('meta[name="viewport"]');
  if (!meta || typeof matchMedia !== "function" || typeof screen === "undefined") return;
  const apply = () => {
    const v = viewportNow();
    if (meta.getAttribute("content") !== v) meta.setAttribute("content", v);
    const across = v !== DEVICE_VIEWPORT && matchMedia(LAID_OUT).matches;
    document.documentElement.classList.toggle(ACROSS_CLASS, across);
    // (How much bigger a size has to be here to be drawn as asked: a silly champion's subtitle.)
    if (!across) document.documentElement.style.removeProperty("--across");
    else document.documentElement.style.setProperty("--across", String(TABLET_ACROSS.width / Math.max(screen.width, screen.height)));
  };
  apply();
  for (const q of [TOUCH, LANDSCAPE, LAID_OUT]) matchMedia(q).addEventListener("change", apply);
  addEventListener("resize", apply);
}

// Before anything else is laid out (main.tsx imports this first).
if (typeof document !== "undefined") watchTabletAcross();
