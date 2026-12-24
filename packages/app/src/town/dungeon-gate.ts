/**
 * The Holiday Dungeon's way in from Chess Town: the west gate (Eric's brief, Dec 17; docs/decisions/2026-12-17-holiday-dungeon-plan.md,
 * "The entrance in Chess Town"; docs/areas/dungeon-gate.md). While the dungeon is open (settings.ts `HOLIDAY_DUNGEON`'s dates in
 * Central time, wherever the dungeon's page is allowed (admins, the test switches), or the test switch `?dungeon=1|0`) the gate wears a holiday dress (wall.ts `dress`), a tap on it opens a card with its name, the days
 * left and Enter, and the minimap marks it. Decided once as the town loads: the gate's two pictures are both in the bake (bake.ts), so
 * the town picks one with no new build, and nothing here runs per frame.
 */
import { HOLIDAY_DUNGEON } from "@chessroyale/core";
import { centralDay } from "./snow.ts";
import { t } from "../i18n/index.ts";

/** The lot the dungeon's way in is (street-plan.json): "to the left of where the Colosseum is" (Eric's brief). */
export const DUNGEON_GATE = "The west gate";

/** A gate's dress: none, or the holidays' (a wreath, candy canes, a string of lights). */
export type GateDress = "holiday" | null;

type Days = { readonly from: string; readonly until: string };

/**
 * The dungeon open now: `asked` (the test switch `?dungeon=`, test-switches.ts `dungeonAsked`) "1" forces it open and "0" shut; otherwise
 * open wherever its page is allowed (`allowed`: admins and the test switches, App's `dungeonAllowed`; the director, Dec 19:
 * docs/decisions/2026-12-19-dungeon-gate-admins.md), and for everyone from `w.from` to `w.until`, both days included, by the date in
 * Central time; either date empty: shut.
 */
export function dungeonOpen(asked: string | null, now: Date, w: Days = HOLIDAY_DUNGEON, allowed = false): boolean {
  if (asked === "1") return true;
  if (asked === "0") return false;
  if (allowed) return true;
  if (!w.from || !w.until) return false;
  const d = centralDay(now);
  return d >= w.from && d <= w.until;
}

/** The west gate's dress as the town loads: the holidays' while the dungeon is open (for this visitor: `allowed`, as `dungeonOpen`). */
export const gateDress = (asked: string | null, now: Date, w: Days = HOLIDAY_DUNGEON, allowed = false): GateDress => (dungeonOpen(asked, now, w, allowed) ? "holiday" : null);

const dayNumber = (day: string): number => {
  const [y, m, d] = day.split("-").map(Number);
  return Math.round(Date.UTC(y!, m! - 1, d!) / 86_400_000);
};

/**
 * Whole days left to `w.until`, by the date in Central time: 0 on the last day; null with no last day set (the test switch alone holds
 * it open) or once it has passed.
 */
export function dungeonDaysLeft(now: Date, w: Days = HOLIDAY_DUNGEON): number | null {
  if (!w.until) return null;
  const n = dayNumber(w.until) - dayNumber(centralDay(now));
  return n < 0 ? null : n;
}

/** The card's line beside its clock: "42 days left", "1 day left", "Last day"; nothing with no last day. */
export const daysLeftLine = (n: number | null): string => (n === null ? "" : n === 0 ? t("town.lastDay") : t("town.daysLeft", { n }));
