import { describe, expect, it } from "vitest";
import { LEAVES, RANKED_1V1, leaveStanding, rankView, type ModeRankResult, type RankedLeaves } from "@chessroyale/core";
import { abortNote, crowdOthersReal, squadsOthersReal, leavesLine, leavesNote, modeLeaveCost, modeLeavesLine, modeLeavesNote, modeRankChange, modeRankLine, modeRankParts, rankedLockedUntil, resignNote, untilShown } from "../src/ranked.ts";

/** Ranked's leave rules on screen (L1): home's line and note, and the match menu's confirms, from the server's standing. */

const NOW = 1_800_000_000_000;
const M = 60_000;
const clean: RankedLeaves = { ...leaveStanding([], 10, NOW), dodged: null };

describe("home's line above PLAY (1 v 1)", () => {
  it("nothing on a clean record, or with the rules paused (no standing)", () => {
    expect(leavesLine(clean, NOW)).toBeNull();
    expect(leavesLine(null, NOW)).toBeNull();
  });
  it("a dodge's lockout counts down, then nothing", () => {
    const l: RankedLeaves = { ...clean, level: 2, lock: "dodge", lockedUntil: NOW + 4 * M + 31_000 };
    expect(leavesLine(l, NOW)).toBe("You left early: 1 v 1 opens in 4:31");
    expect(rankedLockedUntil(l, NOW)).toBe(NOW + 4 * M + 31_000);
    expect(leavesLine(l, NOW + 5 * M)).toBeNull();
    expect(rankedLockedUntil(l, NOW + 5 * M)).toBeNull();
  });
  it("too many leaves: the 24-hour lock in hours", () => {
    expect(leavesLine({ ...clean, marks: 8, lock: "leaves", lockedUntil: NOW + 24 * 60 * M }, NOW)).toBe("Too many leaves: 1 v 1 opens in 24:00:00");
  });
  it("the delayed queue: how many and the extra wait (PLAY stays: the wait starts with the search)", () => {
    const l: RankedLeaves = { ...clean, marks: 3, delaySec: 120 };
    expect(leavesLine(l, NOW)).toBe("3 leaves in your last 20: +2 min queue");
    expect(rankedLockedUntil(l, NOW)).toBeNull();
  });
  it("countdowns: m:ss under an hour, h:mm:ss from it, rounded up", () => {
    expect(untilShown(59_001)).toBe("1:00");
    expect(untilShown(3_600_000)).toBe("1:00:00");
    expect(untilShown(3_600_001)).toBe("1:00:01");
  });
});

describe("home's note", () => {
  it("after a dodge: what it cost (none in placements)", () => {
    expect(leavesNote({ ...clean, dodged: { at: NOW, rp: 5 } })).toBe("You left before the game started: −5 RP");
    expect(leavesNote({ ...clean, dodged: { at: NOW, rp: 0 } })).toBe("You left before the game started");
  });
  it("from 5 marks: finish games to clear it", () => {
    expect(leavesNote({ ...clean, marks: 5, delaySec: 300 })).toBe("Finish ranked games to clear your leaves.");
    expect(leavesNote({ ...clean, marks: 4, delaySec: 120 })).toBeNull();
  });
});

describe("the match menu's confirms in a ranked 1 v 1", () => {
  it("Abort: what a dodge now costs; with the rules paused (or a bot's game), as before", () => {
    expect(abortNote(clean)).toBe("The game is called off. Leaving before it starts costs 5 RP.");
    expect(abortNote({ ...clean, nextDodge: { rp: 10, lockoutMin: 30 } })).toBe("The game is called off. Leaving before it starts costs 10 RP and a 30-minute wait before your next 1 v 1.");
    expect(abortNote({ ...clean, nextDodge: { rp: 10, lockoutMin: 120 } })).toBe("The game is called off. Leaving before it starts costs 10 RP and a 2-hour wait before your next 1 v 1.");
    expect(abortNote({ ...clean, nextDodge: { rp: 0, lockoutMin: 5 } })).toBe("The game is called off. Leaving before it starts costs a 5-minute wait before your next 1 v 1.");
    expect(abortNote({ ...clean, nextDodge: { rp: 0, lockoutMin: 0 } })).toBe("The game is called off. Leaving before it starts goes on your record.");
    expect(abortNote(null)).toBe("The game is called off: no result, and no rank change.");
  });
  it("Resign: before your 3rd move, a leave; from it, a plain loss", () => {
    expect(resignNote(clean, 2, true)).toBe("It counts as a loss, and resigning this early costs 10 RP more.");
    expect(resignNote(clean, 0, false)).toBe("It counts as a loss, and resigning this early goes on your record.");
    expect(resignNote(clean, 3, true)).toBe("It counts as a loss.");
    expect(resignNote(null, 1, true)).toBe("It counts as a loss.");
  });
});

describe("the match menu's Resign confirm in a ranked 50 v 50 or Squads lobby (#1258's review, M1)", () => {
  it("what leaving costs the rank, in the Handbook's words; nothing with no leave rules to go by", () => {
    expect(modeLeaveCost("crowd", clean, true)).toBe(`Leaving puts you in the lowest place still open and costs ${LEAVES.leaveRp} RP more.`);
    expect(modeLeaveCost("crowd", clean, false)).toBe("Leaving puts you in the lowest place still open and goes on your record.");
    expect(modeLeaveCost("squads", clean, true)).toBe(`Leaving counts as the lowest place your squad could still finish and costs ${LEAVES.leaveRp} RP more.`);
    expect(modeLeaveCost("squads", clean, false)).toBe("Leaving counts as the lowest place your squad could still finish and goes on your record.");
    expect(modeLeaveCost("crowd", null, true)).toBeNull();
  });
});

describe("the cost line only where the server counts the match (#1263's review B1)", () => {
  it("50 v 50: another person on the standings; bots alone don't count", () => {
    expect(crowdOthersReal([{ isYou: true, isBot: false }, { isBot: true }, { isBot: true }])).toBe(false);
    expect(crowdOthersReal([{ isYou: true, isBot: false }, { isBot: true }, { isBot: false }])).toBe(true);
  });
  it("Squads: another squad with a person in it; bot squads alone don't count, nor a person in your own squad", () => {
    const players = [
      { id: "me", isBot: false },
      { id: "mate", isBot: false },
      { id: "b1", isBot: true },
      { id: "b2", isBot: true },
      { id: "p2", isBot: false },
    ];
    const bots = { squads: [{ id: 1, seats: ["me", "mate"] }, { id: 2, seats: ["b1", "b2"] }], players };
    expect(squadsOthersReal(bots, 1)).toBe(false);
    expect(squadsOthersReal({ squads: [...bots.squads, { id: 3, seats: ["p2"] }], players }, 1)).toBe(true);
    expect(squadsOthersReal(null, 1)).toBe(false);
  });
});

describe("50 v 50's and Squads' leaves on home (Dec 5: each mode's own marks; no delayed queue)", () => {
  it("nothing below LEAVES.noteAt marks; from it, how many more lock the mode; a lock counts down", () => {
    expect(modeLeavesLine("crowd", clean, NOW)).toBeNull();
    expect(modeLeavesLine("crowd", null, NOW)).toBeNull();
    expect(modeLeavesLine("crowd", { ...clean, marks: LEAVES.noteAt - 1, delaySec: 120 }, NOW)).toBeNull();
    expect(modeLeavesLine("crowd", { ...clean, marks: LEAVES.lockAt - 2 }, NOW)).toBe(`2 more leaves lock 50 v 50 for ${LEAVES.lockHours} h`);
    expect(modeLeavesLine("squads", { ...clean, marks: LEAVES.lockAt - 1 }, NOW)).toBe(`1 more leave locks Squads for ${LEAVES.lockHours} h`);
    expect(modeLeavesLine("squads", { ...clean, marks: 8, lock: "leaves", lockedUntil: NOW + 24 * 60 * M }, NOW)).toBe("Too many leaves: Squads opens in 24:00:00");
  });
  it("home's note from LEAVES.noteAt marks", () => {
    expect(modeLeavesNote("crowd", { ...clean, marks: LEAVES.noteAt - 1 })).toBeNull();
    expect(modeLeavesNote("crowd", { ...clean, marks: LEAVES.noteAt })).toBe("Finish 50 v 50 matches to clear your leaves.");
    expect(modeLeavesNote("squads", { ...clean, marks: LEAVES.noteAt })).toBe("Finish Squads matches to clear your leaves.");
  });
});

describe("a 50 v 50's or Squads' result's rank (R2)", () => {
  const gold = rankView({ games: 10, ladder: (2 * RANKED_1V1.divisions + 3) * RANKED_1V1.pointsPerDivision + 45 }, RANKED_1V1);
  const placing = rankView({ games: 2, ladder: null }, { ...RANKED_1V1, placements: { ...RANKED_1V1.placements, games: 3 } });
  const r = (patch: Partial<ModeRankResult>): ModeRankResult => ({ mode: "50v50", counted: true, rp: 18, rank: gold, ...patch });
  it("the change over the rank, in the podium's box", () => {
    expect(gold.label).toBe("Gold II – 45");
    expect(modeRankParts(r({}), true)).toEqual({ big: "+18 RP", small: "Gold II – 45", tone: "gain" });
    expect(modeRankParts(r({ rp: -6 }), true)).toMatchObject({ big: "−6 RP", tone: "loss" });
    expect(modeRankParts(r({ rp: null, rank: placing }), true)).toMatchObject({ big: "Placement", small: "2 of 3" });
    expect(modeRankParts(r({ rp: null }), true)).toMatchObject({ big: "Placed", small: "Gold II – 45" });
    expect(modeRankParts(r({ counted: false, rp: null }), false)).toMatchObject({ big: "No change", small: "Only bots" });
    expect(modeRankParts(r({ counted: false, rp: null }), true)).toMatchObject({ big: "No change", small: "Gold II – 45" });
    expect(modeRankParts(undefined, true)).toMatchObject({ small: "Updating…", tone: "wait" });
    expect(modeRankParts(null, true)).toMatchObject({ big: "— RP", small: "Unranked" });
    // (Zero reads "+0 RP", as 1 v 1's "(+0)": #1258's review, N3.)
    expect(modeRankParts(r({ rp: 0 }), true)).toMatchObject({ big: "+0 RP", tone: "none" });
  });
  it("in one line, as 1 v 1's result says it", () => {
    expect(modeRankLine(r({}), true)).toBe("Gold II – 45 (+18)");
    expect(modeRankLine(r({ rp: -6 }), true)).toBe("Gold II – 45 (−6)");
    expect(modeRankLine(r({ rp: null, rank: placing }), true)).toBe("Placement 2/3");
    expect(modeRankLine(r({ rp: null }), true)).toBe("Placed: Gold II – 45");
    expect(modeRankLine(r({ counted: false, rp: null }), false)).toBe("No rank change: no other players");
    // (Others were real but it didn't count: the rank, then "(no change)" in the counted line's form. #1258's review, M5.)
    expect(modeRankLine(r({ counted: false, rp: null }), true)).toBe("Gold II – 45 (no change)");
    expect(modeRankLine(r({ mode: "squads", counted: false, rp: null }), false)).toBe("No rank change: only bot squads");
    expect(modeRankLine(r({ mode: "squads", rp: null, waiting: true }), true)).toBe("Rank updates when every squad is placed");
    expect(modeRankLine(null, true)).toBe("Unranked match");
    // (A Squads wait past its deadline: it stops promising an update. #1258's review, M2.)
    expect(modeRankLine({ ...r({ mode: "squads", rp: null, counted: false }), late: true }, true)).toBe("Your rank will show on your profile");
  });
  it("as the end page's rank row counts it (mockup B on every end page, Dec 13): from where you were to the rank now", () => {
    // (+18 to Gold II – 45: from Gold II – 27, the same ladder less 18; −6 from Gold II – 51; a leave's fee is in the points.)
    expect(modeRankChange(r({}))).toEqual({ before: rankView({ games: 10, ladder: gold.ladder! - 18 }, RANKED_1V1), after: gold, points: 18, placed: false });
    expect(modeRankChange(r({ rp: -6 }))!.before.points).toBe(51);
    // (A placement game stands at its count; the game that places you, "Placed!" at the new rank.)
    expect(modeRankChange(r({ rp: null, rank: placing }))).toEqual({ before: placing, after: placing, points: null, placed: false });
    expect(modeRankChange(r({ rp: null }))).toMatchObject({ after: gold, points: null, placed: true });
    // (Nothing to count: still coming, unranked, only bots, or a Squads rank waiting on the other squads.)
    expect(modeRankChange(undefined)).toBeUndefined();
    expect(modeRankChange(null)).toBeNull();
    expect(modeRankChange(r({ counted: false, rp: null }))).toBeNull();
    expect(modeRankChange(r({ mode: "squads", counted: false, rp: null, waiting: true }))).toBeNull();
  });
});
