import { t } from "../../i18n/index.ts";

/** The tutorial crates' odds in exact words (core's tutorialOddsLine: tutorial-crates.test.ts holds the two to each other). */
export function oddsWords(crates: number): string {
  return t(crates <= 0 ? "tutorials.oddsNone" : crates === 1 ? "tutorials.oddsOne" : "tutorials.odds", { n: crates });
}
