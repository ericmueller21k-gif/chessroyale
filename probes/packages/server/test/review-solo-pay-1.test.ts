import { describe, expect, it, vi } from "vitest";
import { XP, levelOf, waitLine } from "@chessroyale/core";
import { createGuest, ensureSchema, signInWithIdentity, type Sql } from "../src/accounts.ts";
import { lockerState } from "../src/locker.ts";
import { newLobbyRecord, type LobbyRecord } from "../src/lobby.ts";
import { grantXp, setTestXp, type XpGame } from "../src/xp.ts";
import { memoryDb } from "./memory-db.ts";

// (The engine server is a Container, which needs the Workers runtime: the match rooms import it.)
vi.mock("../src/engine.ts", () => ({ SERVER_RECHECK_NODES: 2_000_000, serverRecheck: async () => null, serverScoreAt: async () => null, warmEngine: async () => false }));
import { lobbyXpGame, soloPayRoom } from "../src/lobby-do.ts";

/**
 * The independent review of PR #1204 ("Solo pays little"): probes. Each `probe` test fails on the PR's branch where review.md names a
 * bug; the `measure` test passes and prints the size of a limit the review asks the director to weigh. Copy this file to
 * packages/server/test/ on the PR's branch and run `npx vitest run packages/server/test/review-solo-pay-1.test.ts`.
 */

const T0 = Date.UTC(2026, 11, 3, 12, 0);
const MIN = 60_000;
const DAY = 86_400_000;

async function world() {
  const { sql, db } = memoryDb();
  await ensureSchema(sql);
  return { sql, db };
}
const signedIn = async (sql: Sql, email: string, now = T0) => signInWithIdentity(sql, (await createGuest(sql, now, "Player")).user, "email", email, {}, now);
const holdings = (sql: Sql, id: string) => lockerState(sql, id).then((l) => ({ crates: l.seriesCrates["winter-1"] ?? 0, keys: l.keys, picks: l.bossPicks }));

/** A device's game (POST /api/results' grant): `min` minutes by the server's clock, `moves` own moves, maybe a win. */
const device = (key: string, now: number, min = 30, won = false): XpGame => ({
  key,
  facts: { ms: min * MIN, moves: 30, won },
  cap: "solo",
  soloPay: "device",
  signedInOnly: true,
  now,
});
/** A room's game that earns coins (no SOLO_PAY): 12 minutes, 20 own moves. */
const room = (key: string, now: number): XpGame => ({ key, facts: { ms: 12 * MIN + 30_000, moves: 20, won: false }, signedInOnly: true, now });

const human = (id: string) => ({ id, name: id, token: `t${id}`, connected: true, device: "phone" as const });
function raid(...ids: string[]): LobbyRecord {
  const rec = newLobbyRecord("ABCDE", T0);
  rec.startedAt = T0;
  rec.overrides = { raid: true };
  rec.humans = ids.map(human);
  rec.accounts = Object.fromEntries(ids.map((id) => [id, `u-${id}`]));
  return rec;
}

describe("review of #1204, S1: a raid whose only other seat left before move 1 is still one person's", () => {
  it("probe S1: a second account that joins a private raid and leaves before the match begins (`early`) doesn't make it two people's", () => {
    // Ann's raid; Bo (another account, the farmer's second) is in it at START and resigns before move 1: LobbyCore records him as
    // `early` (lobby.ts leaveMatch: `!this.begun()`). Nobody but Ann's device ever played or could check the boss.
    const rec = raid("p1");
    rec.left = [{ id: "p2", name: "Bo", token: "t", how: "early", at: T0, result: null }];
    rec.accounts = { p1: "u-ann", p2: "u-bo" };
    // Fails on the PR: null, so Ann's result pays today's rule (solo-capped coins, a boss token, her levels at once). The PR's own
    // ledger-do.test.ts ("an online boss battle's token drop") gets Ann her token exactly this way since this PR.
    expect(soloPayRoom(rec)).toBe("alone");
    expect(lobbyXpGame(rec, { playerId: "p1", placement: 1, teamWon: true }, "u-ann", { moves: 12, ms: 9 * MIN }, "boss", [], true, T0).soloPay).toBe("alone");
  });
});

describe("review of #1204, N1: the reward card's promise when more than XP.levelsPerGame levels wait", () => {
  it("probe N1: the level a device game's card says comes with your next game that earns coins is paid by that game", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    // Weeks of device play, never a room game: 45 levels' XP (22 paying levels owed, the device games paid none of them).
    await setTestXp(sql, ann.id, 44 * XP.perLevel - 10, T0);
    // Her next device game reaches level 46: its card's line.
    const dev = await grantXp(sql, ann.id, device("solo:wk", T0, 30, true));
    expect(dev?.levelAfter).toBe(46);
    expect(dev?.rewards?.wait?.levels).toEqual([46]);
    expect(waitLine(dev?.rewards?.wait)).toBe("The crate and key from leveling up come with your next game that earns coins.");
    // Her next game that earns coins: fails on the PR. It pays the lowest 20 owed (2 to 40); level 46's crate and key come a game later.
    const next = await grantXp(sql, ann.id, room("lobby:ROOMA:1", T0 + 2 * 60 * MIN));
    expect(next?.coins?.play).toBeGreaterThan(0);
    expect(next?.rewards?.levels).toContain(46);
  });
});

describe("review of #1204, S2 (a measurement, passes): what a device-only script still collects in level rewards", () => {
  it("measure S2: 12 XP days of device games at the solo caps, then one room game, pays 20 crates, 20 keys and 2 boss crate picks at once", async () => {
    const { sql } = await world();
    const bot = await signedIn(sql, "farm@example.com");
    // Each XP day: four 30-minute device games and a fifth, all wins (the solo caps: 120 minutes, 5 wins), plus the daily reward.
    let waited = 0;
    for (let d = 0; d < 12; d++) {
      const day = T0 + d * DAY;
      for (let g = 0; g < 5; g++) waited += (await grantXp(sql, bot.id, device(`solo:${d}:${g}`, day + g * 31 * MIN, 30, true)))?.rewards?.wait?.levels.length ?? 0;
    }
    const before = await holdings(sql, bot.id);
    const xpNow = (await sql.first<{ xp: number }>("SELECT xp FROM wallets WHERE user_id = ?", bot.id))!.xp;
    // One room game of 12 minutes.
    const r = await grantXp(sql, bot.id, room("lobby:CASH1:1", T0 + 12 * DAY + 60 * MIN));
    const after = await holdings(sql, bot.id);
    const paid = { crates: after.crates - before.crates, keys: after.keys - before.keys, picks: after.picks - before.picks };
    console.log(`measure S2: ${xpNow} device XP in 12 days (level ${levelOf(xpNow)}), ${waited} paying levels told as waiting, one room game paid ${JSON.stringify(paid)} (its own daily crate included); the room game's own coins ${r?.coins?.play}`);
    expect(xpNow).toBe(12 * (XP.soloMinutesPerDay * XP.perMinute + XP.soloWinsPerDay * XP.win + XP.dailyBonus));
    expect(waited).toBe(20);
    // The level rewards alone (the room game's daily crate aside): every one the 12 device days reached, in one game.
    expect(r?.rewards).toMatchObject({ levels: Array.from({ length: 20 }, (_, i) => 2 * (i + 1)), crates: 20 * XP.levelCrates, keys: 20 * XP.levelKeys, bossPicks: 2 });
    expect(paid).toEqual({ crates: 20 * XP.levelCrates + XP.dailyCrates, keys: 20 * XP.levelKeys, picks: 2 });
  });
});
