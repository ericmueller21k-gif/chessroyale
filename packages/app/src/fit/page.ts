import { FIT_WINDOWS } from "../../../core/src/settings.ts";
import { opensAsIs } from "./fit-size.ts";

/**
 * A computer window that isn't a real size shows one of them in a frame (Eric, Dec 29 and 30; docs/areas/screen-containers.md, "Any other
 * window"): which window opens one, and what the game asks to know it's in one. The frame itself: open.ts.
 */

/** The frame's id: how the game inside knows it (window.frameElement; index.html's Try again reads it too). */
export const FRAME_ID = "fit";
/** What the e2e sets on this device to have its windows fitted (e2e/fit.spec.ts): only builds made with FIT_ASKED=1 read it. */
export const FIT_TEST_KEY = "hunchess.test.fit";
/** Set in a tab whose browser refused the frame: its pages open as they are (open.ts; index.html's Try again sets it too). */
export const NO_FIT_KEY = "hunchess.noFit";
const refusedHere = (): boolean => {
  try {
    return !!sessionStorage.getItem(NO_FIT_KEY);
  } catch {
    return false;
  }
};
declare const __FIT_ASKED__: boolean | undefined;

/** This window is the game inside the frame. */
export const inFrame = (): boolean => typeof window !== "undefined" && window.frameElement?.id === FRAME_ID;

/** The page's own window: the one whose address, history and focus the player sees. In the frame, the window that holds it. */
export const pageWindow = (): Window => (inFrame() ? window.parent : window);

/** The pixel ratio that pixel art picks its size by: the screen's own, not the frame's, so a fitted picture keeps the real size's place. */
export const artRatio = (): number => pageWindow().devicePixelRatio || 1;

/**
 * The pixel ratio the board steps by (board/logic.ts `boardSize`): in the frame a plain screen's, as its box there does (`.in-fit`), so it's
 * exactly the real size's board, scaled with everything else.
 */
export const boardRatio = (): number => (inFrame() ? 1 : window.devicePixelRatio || 1);

/**
 * The page's own address. Everything that leaves or reloads the page goes through it (a unit test checks): Google's sign-in and Stripe's
 * Checkout may not be framed, and a reload has to load the page round the frame again too, or a deploy would leave the old one there.
 */
export const pageLocation = (): Location => (inFrame() ? window.parent.location : location);

/**
 * This window opens in the frame: a computer's (a mouse: phones and tablets never), the page itself (not a frame of the sizes page), no
 * admin page, and not a size that's drawn as it is. Asked once, as the page opens: moving a running game into a frame would load it again.
 */
export function framesHere(): boolean {
  if (!FIT_WINDOWS.on || typeof window === "undefined" || window !== window.top || typeof matchMedia !== "function") return false;
  if (typeof __FIT_ASKED__ !== "undefined" && __FIT_ASKED__ && !localStorage.getItem(FIT_TEST_KEY)) return false;
  if (refusedHere()) return false;
  if (/^\/(sizes|admin)(\/|$)/.test(location.pathname)) return false;
  // (No size at all: a window still opening out of sight.)
  return matchMedia("(hover: hover) and (pointer: fine)").matches && innerWidth > 0 && innerHeight > 0 && !opensAsIs(innerWidth, innerHeight);
}
