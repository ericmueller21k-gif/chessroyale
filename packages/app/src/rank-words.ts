import { romanDivision, type RankView } from "@chessroyale/core";
import { t, type Key } from "./i18n/index.ts";

/**
 * A rank's words in the language shown (core's `rankView` gives the numbers and, for the server, the English). A tier is named by core's
 * name for it, "Gold" → `common.tier.gold`.
 */
export const tierShown = (tier: string): string => t(`common.tier.${tier.toLowerCase()}` as Key);

/** The tier and division: "Gold III", "Transcendent" (a top tier has no division), "Placement" (in placements). */
export const divisionShown = (v: Pick<RankView, "tier" | "division">): string => (v.division === null ? tierShown(v.tier) : `${tierShown(v.tier)} ${romanDivision(v.division)}`);

/** What follows it: " – 45", or " 2/5" in placements. */
export const rankTail = (v: RankView): string => (v.placement ? ` ${v.placement.played}/${v.placement.of}` : ` – ${v.points}`);

/** A bot game's or a town game's side has no rank (duel.ts gives it the tier "Bot" or "Casual"): its label is the word to show, or the bot's rating. Null: a real rank. */
export const noRankShown = (v: RankView): string | null =>
  v.tier !== "Bot" && v.tier !== "Casual" ? null : v.label === "Unranked" ? t("common.unranked") : v.label === "Casual" ? t("common.casual") : v.label;

/** The whole rank: "Gold II – 45", "Transcendent – 120", "Placement 2/5". */
export const rankShown = (v: RankView): string => noRankShown(v) ?? divisionShown(v) + rankTail(v);
