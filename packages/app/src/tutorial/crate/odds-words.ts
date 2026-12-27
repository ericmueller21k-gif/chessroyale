import { bossCrateDef, tutorialPool } from "@chessroyale/core";
import { t } from "../../i18n/index.ts";

/** The tutorial crates' odds in exact words (core's tutorialOddsLine: tutorial-crates.test.ts holds the two to each other). */
export function oddsWords(crates: number): string {
  return t(crates <= 0 ? "tutorials.oddsNone" : crates === 1 ? "tutorials.oddsOne" : "tutorials.odds", { n: crates });
}

/** Every crate it can be, a line a kind, by its short name ("Beta", "Puddles"), from the pool the server rolls. */
export function poolWords(pool = tutorialPool()): string[] {
  const names = (boss: boolean) => pool.filter((c) => !!bossCrateDef(c.id) === boss).map((c) => c.name.split(" · ")[0]!.replace(/('s?)?( Boss)? Crate$/, ""));
  return [t("tutorials.oddsSeries", { names: names(false).join(", ") }), t("tutorials.oddsBoss", { names: names(true).join(", ") })].filter((_, i) => names(i === 1).length > 0);
}
