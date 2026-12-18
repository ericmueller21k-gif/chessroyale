import { beforeAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS, MATCHMAKING, RAID_SETTINGS, botSkillForRating, modeSettings, soloPartySettings, type Settings } from "@chessroyale/core";
import { loadOpenings, SoloMatch } from "../src/solo.ts";
import { partyMayMeet } from "../src/solo-party.ts";

// (The opening library is its own chunk, loaded on first use: solo.ts.)
beforeAll(() => loadOpenings());

/**
 * Solo (Matchmaking → Solo): the queue screen fills with the match's own bots, a few at a time, then the match begins.
 * A Solo raid has bots in its crowd; Boss alone is you against the boss.
 */

const crowd: Settings = { ...DEFAULT_SETTINGS, ...modeSettings("crowd", { augments: true }) };

describe("Solo's fill", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // (Starting a match wakes the engine server: nothing to wake here.)
    vi.stubGlobal("fetch", () => Promise.reject(new Error("offline")));
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("you first, then the bots who'll play pop in over the fill time, never backwards; full for a moment; then the match", () => {
    const m = new SoloMatch([], "Ann", crowd);
    const counts: number[] = [];
    m.subscribe(() => counts.push(m.players.length));
    m.fill();
    expect(m.phase.kind).toBe("lobby");
    expect(m.queueType).toBe("solo");
    expect(m.players.map((p) => p.id)).toEqual(["you"]);
    vi.advanceTimersByTime(MATCHMAKING.soloFillMs / 2);
    const half = m.players.length;
    expect(half).toBeGreaterThan(20);
    expect(half).toBeLessThan(80);
    vi.advanceTimersByTime(MATCHMAKING.soloFillMs / 2 + 100);
    // All 100 seats: you and the 99 bots of the match itself (same ids and names).
    expect(m.players).toHaveLength(100);
    expect(m.filledAt).not.toBeNull();
    const bots = m.runner.state.players.filter((p) => p.isBot);
    expect(m.players.slice(1).map((p) => [p.id, p.name])).toEqual(bots.map((p) => [p.id, p.name]));
    expect(m.players.slice(1).every((p) => p.isBot)).toBe(true);
    // The count only ever climbs, a few at a time (each pop has its moment).
    for (let i = 1; i < counts.length; i++) expect(counts[i]!).toBeGreaterThanOrEqual(counts[i - 1]!);
    expect(new Set(counts).size).toBeGreaterThan(15);
    // Still the full queue screen for the hold, then the pre-game vote.
    expect(m.phase.kind).toBe("lobby");
    vi.advanceTimersByTime(MATCHMAKING.soloHoldMs);
    expect(m.phase.kind).toBe("vote");
    expect(m.ranked).toBe(false);
    m.dispose();
  });

  it("a Solo raid: you and 49 bots in the crowd; Boss alone: just you", () => {
    const raid = { ...DEFAULT_SETTINGS, ...RAID_SETTINGS, bossFixedElo: 1600 } as Settings;
    const solo = new SoloMatch([], "Ann", raid, false, true);
    solo.fill();
    vi.advanceTimersByTime(MATCHMAKING.soloFillMs + 100);
    expect(solo.players).toHaveLength(50);
    expect(solo.runner.state.players.filter((p) => p.isBot)).toHaveLength(49);
    solo.dispose();
    const alone = new SoloMatch([], "Ann", raid);
    alone.start();
    expect(alone.runner.state.players).toHaveLength(1);
    alone.dispose();
  });

  it("solo's party (Eric, Dec 17): just you and the bots you brought, each at its slider's rating, in its seat behind you; a party's rules", () => {
    const raid = { ...DEFAULT_SETTINGS, ...RAID_SETTINGS, bossFixedElo: 1600 } as Settings;
    const m = new SoloMatch([], "Ann", { ...raid, ...soloPartySettings([{ name: "Queenie", rating: 700 }, { name: "Gambit Gus", rating: 2450 }], raid) }, false, true);
    m.start();
    // (A rating past the slider's range lands at its end: 2400.)
    expect(m.runner.state.players.map((p) => [p.id, p.name, p.isBot, p.isBot ? p.skill : null])).toEqual([
      ["you", "Ann", false, null],
      ["bot0", "Queenie", true, botSkillForRating(700)],
      ["bot1", "Gambit Gus", true, botSkillForRating(2400)],
    ]);
    expect(m.party).toEqual({ seats: { you: 0, bot0: 1, bot1: 2 }, leader: "you" });
    expect(m.settings.drawRuleByStage).toEqual(["party"]);
    expect([m.settings.kingAnyCall, m.settings.bossNoStrikes, m.settings.bossClock]).toEqual([true, true, true]);
    m.dispose();
  });

  it("solo's party never meets the Hidden Boss (his fight is Boss alone's): START goes alone (partyMayMeet)", () => {
    expect(partyMayMeet("recluse")).toBe(false);
    expect([partyMayMeet("folio"), partyMayMeet(""), partyMayMeet(undefined)]).toEqual([true, true, true]);
  });

  it("Cancel while it fills: nothing more happens", () => {
    const m = new SoloMatch([], "Ann", crowd);
    m.fill();
    vi.advanceTimersByTime(500);
    m.dispose();
    const n = m.players.length;
    vi.advanceTimersByTime(10_000);
    expect(m.players.length).toBe(n);
    expect(m.phase.kind).toBe("lobby");
  });
});
