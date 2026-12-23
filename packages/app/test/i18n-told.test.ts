import { beforeAll, describe, expect, it } from "vitest";
import { bossFinalOption, BOSS_ROSTER, CROWD_SETTINGS, CROWD_VOTES, DEFAULT_SETTINGS, midgameVote, PREGAME_VOTES, type PregameVote, type Settings } from "@chessroyale/core";
import { cutCountdown, nextCutValue, shortCountdown } from "../src/game.ts";
import { heardAs, loadAllWords, type Area } from "../src/i18n/index.ts";

/**
 * Texts made outside the app's words (`told`): each has its English in its area, so a translation finds it. A line reworded in core fails
 * here until its key's English is reworded too.
 */
const known = (areas: readonly Area[], texts: readonly string[]) => {
  for (const text of texts) expect(heardAs(areas, text), `no words for "${text}" in ${areas.join()}`).toBe(text);
};
const wordsOf = (v: PregameVote) => [v.title, ...v.options.flatMap((o) => [...(BOSS_ROSTER.some((b) => b.name === o.label) ? [] : [o.label]), o.blurb])];

describe("texts from outside the app's words", () => {
  beforeAll(() => loadAllWords());
  const s: Settings = { ...DEFAULT_SETTINGS, ...CROWD_SETTINGS };

  it("the 50 v 50's votes", () => {
    const votes = [...CROWD_VOTES, ...PREGAME_VOTES, midgameVote("restart", s), midgameVote("restart", { ...s, crowdStart: "freestyle" }), midgameVote("time", s)];
    known(["vote"], votes.flatMap(wordsOf));
    known(["vote"], [bossFinalOption([]).label, bossFinalOption([]).blurb]);
  });

  it("the 50 v 50's countdown to the next cut, long and short", () => {
    const long = s.crowdCuts!.flatMap((_, stage) => Array.from({ length: 12 }, (_, i) => cutCountdown(s, stage, i, 20)!));
    known(["match"], [...long, ...long.map(shortCountdown), ...long.map((w) => nextCutValue(w, 0)), "1 v 1", "1v1", nextCutValue(null, 4), nextCutValue(null, 1)]);
  });
});
