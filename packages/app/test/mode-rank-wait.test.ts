import { afterEach, describe, expect, it, vi } from "vitest";
import { MODE_RANK_WAIT, RANKED_1V1, SQUADS_LOBBY, XP, rankView, type ModeRankResult } from "@chessroyale/core";

/**
 * A Squads rank that waits on the other squads' places (xp.ts waitForRank; the review of #1258, M2 and M3): it asks while something shows
 * the rank, rests when nothing does and asks again when a screen shows it, at its deadline stops promising an update, and ends at an
 * answer with no rank.
 */

const gold = rankView({ games: 10, ladder: (2 * RANKED_1V1.divisions + 3) * RANKED_1V1.pointsPerDivision + 45 }, RANKED_1V1);
const waiting: ModeRankResult = { mode: "squads", counted: false, rp: null, rank: gold, waiting: true };
let answer: ModeRankResult | undefined = waiting;
let asks = 0;
/** When the server has the game written (ms): its XP is null before. */
let writtenAt = 0;
vi.mock("../src/account.ts", () => ({
  onlineGameXp: async () => (asks++, Date.now() < writtenAt ? { xp: null } : { xp: { none: true }, rank: answer }),
  refreshProfile: async () => undefined,
}));
vi.mock("../src/boss-tokens.ts", () => ({ accountReady: async () => true }));
vi.mock("../src/test-switches.ts", () => ({ testParams: () => new URLSearchParams() }));

const { followGameRank, gameXp } = await import("../src/xp.ts");

/** Runs the clock on by `ms`, letting each ask's answer land. */
const run = (ms: number) => vi.advanceTimersByTimeAsync(ms);

afterEach(() => {
  vi.useRealTimers();
  answer = waiting;
  asks = 0;
  writtenAt = 0;
});

describe("a Squads reward's wait", () => {
  it("one held the whole SQUADS_LOBBY.fairHoldMs, and written 10 s after it, still reaches the page", async () => {
    // (Everyone's held rewards go at the hold's end, one after another, so the last can take some seconds more.)
    vi.useFakeTimers();
    writtenAt = Date.now() + SQUADS_LOBBY.fairHoldMs + 10_000;
    let xp: unknown;
    void gameXp({}, { code: "HELD2" }).then((x) => (xp = x));
    await run(60_000);
    expect(xp).toEqual({ none: true });
  });
});

describe("a Squads rank's wait", () => {
  it("rests while nothing shows the rank, asks again when a screen does, and takes the rank when it comes", async () => {
    vi.useFakeTimers();
    const m = {};
    const seen: unknown[] = [];
    const stop = followGameRank(m, (r) => seen.push(r));
    void gameXp(m, { code: "ABCD" });
    await run(XP.asksMs[0]!);
    expect(seen.at(-1)).toMatchObject({ waiting: true });
    const first = asks;
    stop();
    await run(MODE_RANK_WAIT.waitAskMs * 4);
    expect(asks).toBe(first);
    answer = { ...waiting, waiting: undefined, counted: true, rp: 18 };
    const again: unknown[] = [];
    followGameRank(m, (r) => again.push(r));
    await run(MODE_RANK_WAIT.waitAskMs);
    expect(asks).toBe(first + 1);
    expect(again.at(-1)).toMatchObject({ counted: true, rp: 18 });
  });

  it("at its deadline, stops promising an update", async () => {
    vi.useFakeTimers();
    const m = {};
    const seen: unknown[] = [];
    followGameRank(m, (r) => seen.push(r));
    void gameXp(m, { code: "EFGH" });
    await run(XP.asksMs[0]! + MODE_RANK_WAIT.waitMinutes * 60_000 + MODE_RANK_WAIT.waitAskMs);
    expect(seen.at(-1)).toMatchObject({ late: true, counted: false, rp: null });
    expect((seen.at(-1) as ModeRankResult).waiting).toBeUndefined();
  });

  it("ends at an answer with its XP and no rank (ranks paused meanwhile): unranked, and no more asks (#1263's review, N1)", async () => {
    vi.useFakeTimers();
    const m = {};
    const seen: unknown[] = [];
    followGameRank(m, (r) => seen.push(r));
    void gameXp(m, { code: "IJKL" });
    await run(XP.asksMs[0]!);
    expect(seen.at(-1)).toMatchObject({ waiting: true });
    answer = undefined;
    await run(MODE_RANK_WAIT.waitAskMs);
    expect(seen.at(-1)).toBeNull();
    const after = asks;
    await run(MODE_RANK_WAIT.waitAskMs * 4);
    expect(asks).toBe(after);
  });
});
