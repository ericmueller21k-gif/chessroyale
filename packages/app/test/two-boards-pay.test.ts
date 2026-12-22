import { afterEach, expect, it, vi } from "vitest";
import { ownMoves } from "@chessroyale/core";
import { createGuest, createSession, signInWithIdentity } from "../../server/src/accounts.ts";
import { handleAccountApi } from "../../server/src/api.ts";
import { setTestQuests } from "../../server/src/quests.ts";
import { memoryDb } from "../../server/test/memory-db.ts";
import { soloLog } from "../../server/test/solo-log.ts";
import { pairResult } from "../src/two-boards-xp.ts";
import type { TwoBoardMatch } from "../src/two-boards.ts";

/**
 * A two-board match won by mate on both boards, on the server (Eric, Dec 22: "same xp"): its result, replayed there as any solo game's is
 * (SOLO_CHECK), pays what one minion's fight won pays, the win's bonus once.
 */
const T0 = Date.UTC(2026, 11, 22, 12, 0);
afterEach(() => void vi.useRealTimers());

it("won by mate on both boards: one minion's win, its bonus and its quest once, and nothing for the same result again", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(T0);
  const { sql, d1 } = memoryDb();
  const call = async (path: string, cookie: string, body: unknown) =>
    (await (await handleAccountApi(new Request(`https://hunchess.com${path}`, { method: "POST", body: JSON.stringify(body), headers: { cookie } }), { DB: d1 } as never, fetch, () => {}))!.json()) as Record<string, any>;
  await call("/api/me?name=Player", "", {});
  /** A game of 12 minutes by the server's clock, and its result sent twice. */
  const pays = async (email: string, result: object) => {
    vi.setSystemTime(T0);
    const u = await signInWithIdentity(sql, (await createGuest(sql, T0, "Player")).user, "email", email, {}, T0);
    const cookie = `hc_session=${await createSession(sql, u.id, T0)}`;
    // (The same quest for both, one win of a boss: the day deals each account its own.)
    expect(await setTestQuests(sql, u.id, [{ kind: "boss-hunter" }], T0)).toBe(true);
    const { game } = await call("/api/xp/solo/start", cookie, { mode: "boss" });
    vi.setSystemTime(T0 + 12 * 60_000);
    const first = await call("/api/results", cookie, { ...result, game });
    expect((await call("/api/results", cookie, { ...result, game })).xp, "sent again").toBeNull();
    return first.xp;
  };
  /** A board's game won by mate after `turns` of your moves, and its result as App.tsx soloResult gives it. */
  const board = (turns: number) => ({ log: soloLog(turns, "boss", true), moves: Array.from({ length: turns }, () => ({ move: "e2e4" })) });
  const of = (m: ReturnType<typeof board>) => ({ mode: "boss", placement: 1, players: 1, teamWon: true, won: true, moves: ownMoves(m.moves as never), log: m.log });
  const games = [board(18), board(25)];
  const tb = { result: { won: true, end: "won", board: null, boards: ["won", "won"] }, outcomes: ["won", "won"], boards: games.map((view) => ({ view, decided: { bossResult: "crowd" } })) } as unknown as TwoBoardMatch;

  const pair = await pays("pair@example.com", pairResult(tb, { result: (m) => of(m as never) })!);
  expect(pair.parts.filter((p: { label: string }) => p.label === "Win")).toHaveLength(1);
  expect(pair.rewards.quests.map((q: { quest: string }) => q.quest)).toEqual(["boss-hunter"]);
  expect(pair).toEqual(await pays("one@example.com", of(games[1]!)));
});
