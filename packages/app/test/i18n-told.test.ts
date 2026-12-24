import { beforeAll, describe, expect, it } from "vitest";
import { COACH_MARKS } from "../src/move-replay.ts";
import { rankShown } from "../src/rank-words.ts";
import { CAPTURE_SOUNDS, MOVE_SOUNDS } from "../src/piece-sounds.ts";
import { REEL_VOICES } from "../src/sound.ts";
import { vibrationGreyed } from "../src/haptics.ts";
import {
  AUTOCHESS,
  BOOST_CRATE_NAME,
  bossFinalOption,
  BOSS_ROSTER,
  CHALLENGE_IDS,
  challengeById,
  COIN_NONE_LINES,
  CRATE_BONUS_NAME,
  CROWD_SETTINGS,
  CROWD_VOTES,
  coinParts,
  coinStripView,
  DEFAULT_SETTINGS,
  midgameVote,
  PLAY_COINS,
  PREGAME_VOTES,
  SQUADS,
  questPartLabel,
  rewardLines,
  SOLO_COIN_LINES,
  soloCoinInfo,
  streakLine,
  waitLine,
  XP_DAILY,
  XP_NONE_LINES,
  XP_SOLO_LIMIT,
  type PregameVote,
  type Settings,
  type SoloPay,
  type XpGrant,
  rankView,
} from "@chessroyale/core";
import { QUICK_CHAT as AC_CHAT, adjustWords, buyWords, freezeWords, heldWords, rerollWords, undoWords, xpWords } from "@chessroyale/chess/autochess";
import { matchClockLine, squadsVotes } from "@chessroyale/chess/squads";
import { cutCountdown, nextCutValue, shortCountdown } from "../src/game.ts";
import { rewardWords, streakWords, waitWords } from "../src/reward-words.ts";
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

  it("Squads' votes and its clock line", () => {
    known(["vote", "squads"], [squadsVotes(), squadsVotes(SQUADS, true)].flat().flatMap((v) => [...wordsOf(v), ...v.options.flatMap((o) => (o.detail ? [o.detail] : []))]));
    known(["squads"], SQUADS.clocks.map(matchClockLine));
  });

  it("a side with no rank (a bot's, or a town game's) shows its label, never a key", () => {
    const side = (tier: string, label: string) => ({ ...rankView(null), placement: null, tier, label });
    expect([side("Bot", "Unranked"), side("Bot", "1200"), side("Casual", "Casual")].map(rankShown)).toEqual(["Unranked", "1200", "Casual"]);
    expect(rankShown(rankView(null))).toBe(rankView(null).label);
  });

  it("the first Relay's tips", () => known(["match"], COACH_MARKS.map((c) => c.text)));

  it("a boss battle's challenges", () => known(["boss"], CHALLENGE_IDS.map((id) => challengeById(id).words)));

  it("Settings' piece and reveal sounds, and why vibration is greyed", () => {
    known(["settings"], [...MOVE_SOUNDS, ...CAPTURE_SOUNDS].flatMap((o) => [o.label, o.note]));
    known(["settings"], Object.values(REEL_VOICES).flatMap((v) => [v.label, v.blurb]));
    known(["settings"], [vibrationGreyed("ios")!, vibrationGreyed(null)!]);
  });

  it("Auto chess's refused taps and its meeting's lines", () => {
    const place = ["half", "king", "taken", "limit", "backrank", "file"] as const;
    const buys = (["starup", "gold", "limit", "bench", "taken", "queen", "pawns", "extras"] as const).map((b) => buyWords(b, { kind: "q", square: "d2" }, 3));
    const two = { ...AUTOCHESS, queenLimit: 2, adjustMoves: 2 };
    known(["autochess"], [
      ...buys.flatMap((w) => [w.short, w.line]),
      buyWords("queen", { kind: "q", square: "d2" }, 3, two).line,
      ...place.map((b) => heldWords(b, "d2")),
      ...[...place, "used", "none", "kingfixed", "notpicked", "nomove", "illegal", "plain"].map((b) => adjustWords(b as Parameters<typeof adjustWords>[0])),
      adjustWords("used", two),
      ...(["none", "needed"] as const).map(undoWords),
      ...(["max", "gold"] as const).map((b) => xpWords(b, 1)),
      freezeWords("locked_in"),
      freezeWords("time"),
      rerollWords(0, 3),
      ...AC_CHAT,
    ]);
  });

  it("the 50 v 50's countdown to the next cut, long and short", () => {
    const long = s.crowdCuts!.flatMap((_, stage) => Array.from({ length: 12 }, (_, i) => cutCountdown(s, stage, i, 20)!));
    known(["match"], [...long, ...long.map(shortCountdown), ...long.map((w) => nextCutValue(w, 0)), "1 v 1", "1v1", nextCutValue(null, 4), nextCutValue(null, 1)]);
  });

  it("the end page's XP and coin lines", () => {
    known(["results"], [...Object.values(XP_NONE_LINES), ...Object.values(COIN_NONE_LINES), ...Object.values(SOLO_COIN_LINES).flatMap((l) => [l.earn, l.full])]);
    const kinds = Object.keys(SOLO_COIN_LINES) as SoloPay[];
    known(["results"], kinds.flatMap((k) => [soloCoinInfo(k), soloCoinInfo(k, { coinsPerDay: 0 })]).flatMap((c) => [c.title, c.body]));
    const parts = [...([1, 2, 3, 5] as const).map((squads) => ({ squads })), { won: true, crowdTop: true }, { draw: true }].flatMap((r) => coinParts(r as Parameters<typeof coinParts>[0]));
    known(["results"], [...parts.map((p) => p.label), "Play", "Boost", XP_DAILY, XP_SOLO_LIMIT, questPartLabel(1), questPartLabel(2), "Win", "Win (paid once today)"]);
    const paid = (play: number, day: number, soloPay?: SoloPay) =>
      coinStripView({ before: 0, after: 0, levelBefore: 1, levelAfter: 1, parts: [], coins: { play, bonus: 0, parts: [], today: { play: day, bonus: 0, solo: 0 }, ...(soloPay ? { soloPay } : {}) } } as unknown as XpGrant);
    known(["results"], [paid(5, 5).today, paid(5, PLAY_COINS.perDay).today, paid(0, PLAY_COINS.perDay).why!, paid(0, 5).why!, paid(0, 0, "device").why!, coinStripView(null).why!]);
  });

  it("the reward card's lines, and the ones it makes itself word for word as core's", () => {
    const quest = (more: object) => ({ quest: "q", name: "Regular", xp: 300, crates: 0, keys: 0, ...more });
    const base = { crate: "", daily: 2, crates: 2, keys: 1, bossPicks: 1, levels: [2], dailyKeys: 1 };
    const quests = [quest({ crates: 1, keys: 1, forges: 1, forgeCrates: 2, boost: 1, crateBonus: 5 })];
    for (const r of [{ ...base, quests }, { ...base, doubled: 1, bossPicks: 2, keys: 2, quests: [quest({ boost: 2 })] }]) {
      const l = rewardLines(r, "Winter Crate");
      known(["results"], [l.daily!, l.level!, ...l.quests.map((q) => q.replace(/ \+[\d,]+\u00a0XP/, ""))].flatMap((x) => x.split(" · ")));
      known(["results"], [l.pick!, ...l.drops]);
      expect(rewardWords(l.level!)).toBe(l.level);
    }
    known(["results"], [BOOST_CRATE_NAME, CRATE_BONUS_NAME]);
    for (const crates of [0, 1, 2])
      for (const keys of [0, 1, 2])
        for (const bossPicks of [0, 1, 2])
          for (const n of [undefined, 1, 3]) {
            const w = { levels: [2], crates, keys, bossPicks, games: n };
            expect(waitWords(w)).toBe(waitLine(w));
            for (const days of [[3], [3, 7], [3, 7, 10]]) expect(streakWords({ days, keys, bossPicks, wait: n })).toBe(streakLine({ days, keys, bossPicks, wait: n }));
          }
    expect(waitWords(undefined)).toBeNull();
    expect(streakWords(undefined)).toBeNull();
  });
});
