import { questDef, QUESTS, type QuestView } from "@chessroyale/core";
import { t, type Key } from "./i18n/index.ts";

/**
 * A quest's words in the language shown. The server sends its English name and goal, and the quest is found by its name (its id there is
 * this deal's own); one this app doesn't know shows as it was sent. The English is core's (QUESTS): the i18n test holds the two together.
 */
const byName = new Map([...QUESTS.daily, ...QUESTS.weekly, QUESTS.forger].map((q) => [q.name, q.id]));
export const questName = (q: { name: string }): string => (byName.has(q.name) ? t(`quests.name.${byName.get(q.name)}` as Key) : q.name);
export function questGoal(q: Pick<QuestView, "name" | "goal">): string {
  const id = byName.get(q.name);
  return id && questDef(id)?.goal === q.goal ? t(`quests.goal.${id}` as Key) : q.goal;
}

/** A countdown in a word, as core's `questCountdown`: "4d", "12h", "35m" (at least "1m"). */
export function timeLeft(ms: number): string {
  const m = Math.max(1, Math.ceil(ms / 60_000));
  if (m >= 48 * 60) return t("common.daysShort", { n: Math.floor(m / (24 * 60)) });
  if (m >= 60) return t("common.hoursShort", { n: Math.floor(m / 60) });
  return t("common.minutesShort", { n: m });
}
