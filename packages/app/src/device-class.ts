import { BOSS_CHECK } from "@chessroyale/core";

/**
 * A tablet (Eric, Nov 30: tablets check Maia too): a touchscreen whose screen's short side is at least BOSS_CHECK.tabletSide CSS px.
 * Told to the lobby with the speed report (`tablet`); the hello's `device` stays "phone".
 */
export const tabletScreen = (coarse: boolean, width: number, height: number): boolean => coarse && Math.min(width, height) >= BOSS_CHECK.tabletSide;

/**
 * A tablet fast enough to check his Maia moves like a computer: its speed check reached BOSS_CHECK.tabletNps (the lobby's rule,
 * `computerLike`, on the same number rounded as it keeps it). A slow tablet is a phone: it loads Maia to check only if it's saved.
 */
export const fastTablet = (tablet: boolean, nps: number): boolean => tablet && Math.round(nps) >= BOSS_CHECK.tabletNps;

/** This device is a tablet (tabletScreen). */
export function thisTablet(): boolean {
  if (typeof matchMedia === "undefined" || typeof screen === "undefined") return false;
  return tabletScreen(matchMedia("(pointer: coarse)").matches, screen.width, screen.height);
}
