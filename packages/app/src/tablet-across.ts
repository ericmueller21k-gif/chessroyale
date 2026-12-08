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

/** This window's viewport, now (the meta tag's content). */
export function viewportNow(): string {
  const w = acrossWidth({ touchNoHover: matchMedia(TOUCH).matches, landscape: matchMedia(LANDSCAPE).matches, screenW: screen.width, screenH: screen.height });
  return w === null ? DEVICE_VIEWPORT : acrossViewport(w);
}

/** Sets the viewport now and whenever the tablet turns or its pointer changes (a keyboard with a trackpad). */
export function watchTabletAcross(): void {
  const meta = document.querySelector('meta[name="viewport"]');
  if (!meta || typeof matchMedia !== "function" || typeof screen === "undefined") return;
  const apply = () => {
    const v = viewportNow();
    if (meta.getAttribute("content") !== v) meta.setAttribute("content", v);
  };
  apply();
  for (const q of [TOUCH, LANDSCAPE]) matchMedia(q).addEventListener("change", apply);
}

// Before anything else is laid out (main.tsx imports this first).
if (typeof document !== "undefined") watchTabletAcross();
