/**
 * Snow in the town (Eric, Nov 30: "draw snow around the town, and then have a light snowfall, and then snow on the ground, and like
 * snow on the roofs"): whether it's on (`snowOn`: settings.ts `SNOW`'s dates in Central time, or `?snow=1|0`). The engine draws it.
 */
import { SNOW } from "@chessroyale/core";

const DAY = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit" });
/** The date in Central time, "YYYY-MM-DD". */
export const centralDay = (now: Date): string => DAY.format(now);

/**
 * Snow on now: `asked` (`?snow=`) "1" forces it on and "0" off; otherwise on from `w.from` to `w.until`, both days included, by the
 * date in Central time; either date empty: off.
 */
export function snowOn(asked: string | null, now: Date, w: { readonly from: string; readonly until: string } = SNOW): boolean {
  if (asked === "1") return true;
  if (asked === "0") return false;
  if (!w.from || !w.until) return false;
  const d = centralDay(now);
  return d >= w.from && d <= w.until;
}
