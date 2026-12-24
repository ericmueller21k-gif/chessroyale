import { streakLine, waitLine, type LevelsWaiting, type StreakPrizes } from "@chessroyale/core";
import { t, told, type Key } from "./i18n/index.ts";

/** A core reward line's texts in the language shown, one by one ("+1 Winter Crate · +1 crate key"). */
export const rewardWords = (line: string): string =>
  line
    .split(" · ")
    .map((bit) => told("results", bit))
    .join(" · ");

const listed = (xs: readonly string[]) => (xs.length < 2 ? (xs[0] ?? "") : t("results.and", { a: xs.slice(0, -1).join(", "), b: xs.at(-1)! }));
const counted = (n: number, one: Key, many: Key) => (n ? [n === 1 ? t(one) : t(many, { n })] : []);

/** Core's `waitLine` (its rules and its English) from the words. */
export function waitWords(w: LevelsWaiting | undefined): string | null {
  if (!w || !waitLine(w)) return null;
  const things = listed([
    ...counted(w.crates, "results.thingCrate", "results.thingCrates"),
    ...counted(w.keys, "results.thingKey", "results.thingKeys"),
    ...counted(w.bossPicks, "results.thingBoss", "results.thingBosses"),
  ]);
  const one = w.crates + w.keys + w.bossPicks === 1;
  const n = w.games ?? 1;
  return n > 1 ? t(one ? "results.waitOneIn" : "results.waitManyIn", { things, n }) : t(one ? "results.waitOne" : "results.waitMany", { things });
}

/** Core's `streakLine` (its rules and its English) from the words. */
export function streakWords(s: StreakPrizes | undefined): string | null {
  if (!s || !streakLine(s)) return null;
  const which = t(s.days.length === 1 ? "results.streakDay" : "results.streakDays", { days: listed(s.days.map(String)) });
  if (!s.wait) {
    const paid = [s.keys ? t("results.gotKeys", { n: s.keys }) : "", s.bossPicks ? t("results.gotBosses", { n: s.bossPicks }) : ""];
    return `${which}: ${paid.filter(Boolean).join(" · ")}`;
  }
  const things = listed([...counted(s.keys, "results.thingCrateKey", "results.thingCrateKeys"), ...counted(s.bossPicks, "results.thingBoss", "results.thingBosses")]);
  const one = s.keys + s.bossPicks === 1;
  return s.wait > 1
    ? t(one ? "results.streakOneIn" : "results.streakManyIn", { which, things, n: s.wait })
    : t(one ? "results.streakOne" : "results.streakMany", { which, things });
}
