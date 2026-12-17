import { describe, expect, it } from "vitest";
import {
  CROWD_CUTS,
  CROWD_MIDGAME,
  CROWD_SETTINGS,
  DEFAULT_SETTINGS,
  RAID_SETTINGS,
  crowdStageRounds,
  extraTimeAt,
  heldVotes,
  midgameVote,
  midgameVoteAfter,
  modeSettings,
  restartMinutes,
  roundsInStage,
  type Settings,
} from "../src/index.ts";

// Crowd 50 v 50's two votes during the game (Eric, Dec 3; docs/decisions/2026-12-03-crowd-midgame-votes.md).
const crowd = (patch: Partial<Settings> = {}): Settings => ({ ...DEFAULT_SETTINGS, ...CROWD_SETTINGS, augments: true, ...patch });

describe("the 50 v 50's votes during the game (CROWD_MIDGAME, Eric, Dec 3)", () => {
  it("come after the first cut (34 a side) and the cut that leaves 4 a side, only in a 50 v 50 with its votes on", () => {
    const s = crowd();
    expect(CROWD_CUTS[CROWD_MIDGAME.restartAfterCut - 1]).toEqual({ after: 14, keep: 34 });
    expect(CROWD_CUTS[CROWD_MIDGAME.timeAfterCut - 1]).toEqual({ after: 33, keep: 4 });
    expect([1, 2, 3, 4, 5, 6, 7, 8].map((cut) => midgameVoteAfter(s, cut))).toEqual(["restart", null, null, null, null, "time", null, null]);
    // (No votes: ?augments=0, a raid, Classic.)
    expect(midgameVoteAfter(crowd({ augments: false }), 1)).toBeNull();
    expect(midgameVoteAfter({ ...DEFAULT_SETTINGS, ...RAID_SETTINGS, augments: true }, 1)).toBeNull();
    expect(midgameVoteAfter({ ...DEFAULT_SETTINGS, augments: true }, 1)).toBeNull();
  });

  it("'Play on or start over?': Continue on the left (nobody votes: Continue); the restarts say how much longer, by the clock", () => {
    const blitz = midgameVote("restart", crowd({ moveClockSeconds: 15 }));
    expect(blitz.title).toBe("Play on or start over?");
    expect(blitz.options.map((o) => o.label)).toEqual(["Continue", "Random opening", "Restart"]);
    expect(blitz.options[blitz.defaultOption]!.id).toBe("continue");
    // A move of both sides about 2 x (0.75 of the limit + 4.5 s): Blitz's 15 s, 31.5 s a move; 10 moves 5 min, 14 moves 7.
    expect(blitz.options[1]!.blurb).toBe("Start over from a random opening, about 5 min longer");
    expect(blitz.options[2]!.blurb).toBe("Start over from the beginning, about 7 min longer");
    expect([10, 15, 20].map((cap) => [restartMinutes(crowd({ moveClockSeconds: cap }), 4), restartMinutes(crowd({ moveClockSeconds: cap }), 0)])).toEqual([
      [4, 6],
      [5, 7],
      [7, 9],
    ]);
    // A game that began with a Random opening goes back to it: 10 moves again.
    expect(midgameVote("restart", crowd({ moveClockSeconds: 15, crowdStart: "random", openingMoves: 4 })).options[2]!.blurb).toContain("about 5 min");
    // Freestyle stays Freestyle: a new shuffle in the middle.
    const fs = midgameVote("restart", crowd({ moveClockSeconds: 15, crowdStart: "freestyle" }));
    expect(fs.options.map((o) => [o.id, o.label])).toEqual([
      ["continue", "Continue"],
      ["random", "New shuffle"],
      ["restart", "Restart"],
    ]);
  });

  it("'How much time from here?': Same time, Double time, Extra time, from the clock's own numbers; nobody votes: Same time", () => {
    const v = midgameVote("time", crowd({ moveClockSeconds: 15 }));
    expect(v.title).toBe("How much time from here?");
    expect(v.options.map((o) => [o.label, o.blurb])).toEqual([
      ["Same time", "Keep up to 15 s a move"],
      ["Double time", "Up to 30 s a move instead of 15"],
      ["Extra time", "Two extra 30 s each, for when your time runs out"],
    ]);
    expect(v.options[v.defaultOption]!.id).toBe("same");
  });

  it("a vote message is found by its id (heldVotes), in the words for the app's settings", () => {
    const s = crowd({ moveClockSeconds: 10 });
    expect(heldVotes({ index: 0, id: "time" }, s)[0]!.options[1]!.blurb).toBe("Up to 20 s a move instead of 10");
    expect(heldVotes({ index: 0, id: "restart" }, s)[0]!.id).toBe("restart");
    expect(heldVotes({ index: 0, id: "pick" }, s)[0]!.id).toBe("pick");
  });

  it("after a restart the cuts stay at their move numbers on the new game's board: its stage counts from the new game's start", () => {
    const s = crowd();
    // Today: moves 15-18 (8 plies) between the first two cuts.
    expect(crowdStageRounds(s, 1)).toBe(8);
    // Restart from the start: moves 1-18 of the new game; a random opening's: 5-18. The stages after are as they were.
    const restart = { ...s, crowdStageFrom: { stage: 1, move: 0 } };
    const random = { ...s, crowdStageFrom: { stage: 1, move: 4 } };
    expect([crowdStageRounds(restart, 1), roundsInStage(restart, 1)]).toEqual([36, 36]);
    expect(crowdStageRounds(random, 1)).toBe(28);
    for (const stage of [0, 2, 3, 4, 5, 6, 7]) expect(crowdStageRounds(restart, stage)).toBe(crowdStageRounds(s, stage));
  });

  it("extra time starts when a move's time runs out with no pick, one after the other while there are any (both may go on one move)", () => {
    const ms = CROWD_MIDGAME.extraSeconds * 1000;
    expect(extraTimeAt(10_000, 2, 9_999, ms)).toEqual({ used: 0, until: 10_000 });
    expect(extraTimeAt(10_000, 2, 10_000, ms)).toEqual({ used: 1, until: 40_000 });
    expect(extraTimeAt(10_000, 2, 39_999, ms)).toEqual({ used: 1, until: 40_000 });
    expect(extraTimeAt(10_000, 2, 40_000, ms)).toEqual({ used: 2, until: 70_000 });
    expect(extraTimeAt(10_000, 2, 99_000, ms)).toEqual({ used: 2, until: 70_000 });
    expect(extraTimeAt(10_000, 1, 50_000, ms)).toEqual({ used: 1, until: 40_000 });
    expect(extraTimeAt(10_000, 0, 50_000, ms)).toEqual({ used: 0, until: 10_000 });
  });
});
