import { isShiny, isSparkle, purity, secondColor, showsPurity, type ItemSlot } from "@chessroyale/core";
import { t } from "./i18n/index.ts";
import { colorWord, percent, slotWord } from "./i18n/shop-parts.tsx";

/**
 * A worn item's details on a profile's Wearing row (ProfileParts.tsx): its slot, its color (both, for a two-color item), its purity
 * and "Shiny" at 90%+ ("Sparkle" at 80% to 89.9%). A HunChess ride (the Welcome Crate's, Nov 6) lists no purity and no shine (Eric: "Purity isn't listed for
 * these"): its slot, "HunChess gold & black" and "Not tradeable". Pure, so a test reads it.
 */
export function wornDetails(slot: ItemSlot, it: { def: string; color: string; color2?: string | null; blemish: number; seed: number }): string[] {
  if (!showsPurity(it.def)) return [slotWord(slot), t("locker.hunchessFinish"), t("locker.notTradeable")];
  const c2 = secondColor(it);
  const color = c2 ? t("locker.twoColors", { a: colorWord(it.color), b: colorWord(c2) }) : colorWord(it.color);
  return [slotWord(slot), color, t("locker.pure", { purity: percent(purity(it.blemish)) }), ...(isShiny(it.blemish) ? [t("locker.shiny")] : isSparkle(it.blemish) ? [t("locker.sparkle")] : [])];
}
