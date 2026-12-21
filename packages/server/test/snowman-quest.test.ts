import { describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS, FAIRPLAY, SNOWMAN_MATCH, WALL_SHORT, WALL_SIGN_IN, mulberry32, pickableBossCrates, snowmanMatchSettings, wallBosses, type BossDef, type Settings } from "@chessroyale/core";
import { legalMoves, type MatchRunner, type MoveScore, type ServerMessage } from "@chessroyale/chess";
import { LobbyCore, newLobbyRecord } from "../src/lobby.ts";
import type { Phase2SearchRequest } from "../src/bosses/recluse.ts";
import { library } from "./lobby-fixture.ts";
import { createGuest, ensureSchema, type Sql } from "../src/accounts.ts";
import { accountDownload, deleteAccount } from "../src/account-data.ts";
import { grantTestItems } from "../src/boss-tokens.ts";
import { caseOf, type FairRecord } from "../src/fairplay.ts";
import { ledgerMismatches } from "../src/ledger.ts";
import { lockerState } from "../src/locker.ts";
import { holdOf, prizeOf, refereedParty, releaseHold, voidHold, type SantaLimits } from "../src/santa-match.ts";
import { GOLDEN_PRESENT, SNOWMAN, SNOWMAN_WALL_FIRST, breakSnowmanWall, breakWallResponse, grantGoldenPresent, settleSnowmanWin, snowmanQuestResponse, snowmanWallBroken, startSnowmanMatch } from "../src/snowman-quest.ts";
import { memoryDb } from "./memory-db.ts";

// (The engine server is a Container, which needs the Workers runtime: the match rooms import it. As santa-match.test.ts.)
vi.mock("../src/engine.ts", () => ({ SERVER_RECHECK_NODES: 2_000_000, serverRecheck: async () => null, serverScoreAt: async () => null, serverAllMovesAt: async () => null, warmEngine: async () => false }));
const { refereedWin, santaWin } = await import("../src/lobby-do.ts");

/**
 * The Abominable Snowman's side quest on the server (snowman-quest.ts; docs/areas/snowman-quest.md): his wall of ice (one token of each
 * live boss spent once, atomically, never short), his refereed match's start (only past a broken wall, his 3-minute settings, Santa's
 * two limits), and the golden present (a boss crate of every live boss, granted once on a clean refereed win, else held for a person).
 */

const T0 = 1_800_000_000_000;

async function world() {
  const { sql } = memoryDb();
  await ensureSchema(sql);
  const { user } = await createGuest(sql, T0, "Maya");
  return { sql, user };
}
const tokens = async (sql: Sql, id: string): Promise<Record<string, number>> =>
  Object.fromEntries((await sql.all<{ boss: string; n: number }>("SELECT boss, n FROM boss_tokens WHERE user_id = ?", id)).map((r) => [r.boss, r.n]));
/** `n` tokens of each of `bosses` (an admin's test grant: up to 10 at once). */
async function give(sql: Sql, id: string, bosses: readonly BossDef[], n = 1) {
  for (const b of bosses) expect(await grantTestItems(sql, id, { boss: b.id, tokens: n })).toEqual({ ok: true });
}
const body = async (r: Response) => (await r.json()) as Record<string, unknown>;
const presentCrates = async (sql: Sql, id: string) => (await lockerState(sql, id)).bossCrates;
const clean: FairRecord = { summary: { score: 0, counted: 30, perf: 1500 } as FairRecord["summary"], verdict: { level: "none", reasons: [] } as FairRecord["verdict"], acted: "none" };
const flagged: FairRecord = { ...clean, summary: { ...clean.summary, score: FAIRPLAY.levels.watch } };

describe("his wall: one token of each live boss, spent once", () => {
  it("costs one token of every live boss, the same list the inventory shows players", () => {
    const ids = wallBosses().map((b) => b.id);
    expect(ids.length).toBeGreaterThan(10);
    expect(ids).not.toContain("abominable-snowman");
    expect(ids).not.toContain("santa");
    expect(ids).not.toContain("recluse");
  });

  it("refuses with a token missing, spending nothing, and names the bosses missing", async () => {
    const { sql, user } = await world();
    expect(await breakSnowmanWall(sql, user.id, T0)).toEqual({ wall: "short", missing: wallBosses().map((b) => b.id) });
    const all = wallBosses();
    await give(sql, user.id, all.slice(1), 2);
    const before = await tokens(sql, user.id);
    expect(await breakSnowmanWall(sql, user.id, T0)).toEqual({ wall: "short", missing: [all[0]!.id] });
    expect(await tokens(sql, user.id)).toEqual(before);
    expect(await snowmanWallBroken(sql, user.id)).toBe(false);
    expect(await ledgerMismatches(sql, user.id)).toEqual([]);
  });

  it("with every token, breaks it: exactly one of each spent, the ledger agreeing, and broken for good", async () => {
    const { sql, user } = await world();
    const all = wallBosses();
    await give(sql, user.id, all, 2);
    // (Tokens of a boss not on the wall are never touched: an admin's grant of Santa's isn't possible, so one of a live boss counts here.)
    expect(await breakSnowmanWall(sql, user.id, T0)).toEqual({ wall: "broken" });
    expect(await tokens(sql, user.id)).toEqual(Object.fromEntries(all.map((b) => [b.id, 1])));
    expect(await snowmanWallBroken(sql, user.id)).toBe(true);
    expect(await ledgerMismatches(sql, user.id)).toEqual([]);
    // Again (a retry, another device): nothing more is spent.
    expect(await breakSnowmanWall(sql, user.id, T0 + 1)).toEqual({ wall: "had" });
    expect(await tokens(sql, user.id)).toEqual(Object.fromEntries(all.map((b) => [b.id, 1])));
  });

  it("two taps at once spend once", async () => {
    const { sql, user } = await world();
    await give(sql, user.id, wallBosses(), 1);
    const both = await Promise.all([breakSnowmanWall(sql, user.id, T0), breakSnowmanWall(sql, user.id, T0)]);
    expect(both.map((r) => r.wall).sort()).toEqual(["broken", "had"]);
    expect(Object.values(await tokens(sql, user.id)).every((n) => n === 0)).toBe(true);
    expect(await ledgerMismatches(sql, user.id)).toEqual([]);
  });

  it("its route: an account needed, the missing named, then broken", async () => {
    const { sql, user } = await world();
    expect((await breakWallResponse(sql, undefined, T0)).status).toBe(401);
    expect(await body(await breakWallResponse(null, user.id, T0))).toEqual({ message: WALL_SIGN_IN });
    const short = await breakWallResponse(sql, user.id, T0);
    expect(short.status).toBe(409);
    expect(await body(short)).toMatchObject({ message: WALL_SHORT, missing: wallBosses().map((b) => b.id) });
    await give(sql, user.id, wallBosses(), 1);
    const ok = await breakWallResponse(sql, user.id, T0);
    expect(ok.status).toBe(200);
    expect(await body(ok)).toEqual({ wall: "broken" });
  });

  it("GET says the wall, what it takes, the tokens held of it, and where the golden present is", async () => {
    const { sql, user } = await world();
    const cost = wallBosses().map((b) => b.id);
    expect(await body(await snowmanQuestResponse(null, undefined))).toEqual({ wall: "standing", cost, held: {}, prize: "open", signedIn: false });
    await give(sql, user.id, wallBosses().slice(0, 2), 3);
    expect(await body(await snowmanQuestResponse(sql, user.id))).toEqual({ wall: "standing", cost, held: { [cost[0]!]: 3, [cost[1]!]: 3 }, prize: "open", signedIn: true });
    await give(sql, user.id, wallBosses(), 1);
    await breakSnowmanWall(sql, user.id, T0);
    expect(await body(await snowmanQuestResponse(sql, user.id))).toMatchObject({ wall: "broken", prize: "open" });
  });
});

describe("his refereed match: only past a broken wall, on his 3-minute clock", () => {
  it("is his own settings: him at Maia 1800, a 3-minute bank with 2 seconds a move", () => {
    const s = snowmanMatchSettings();
    expect([s.bossId, s.bossAloneMaia, s.timeBankSeconds, s.timeIncrementSeconds, s.bossClock, s.lobbySize]).toEqual([SNOWMAN_MATCH.boss, 1800, 180, 2, true, 1]);
  });

  it("refuses with no account, and with the wall standing; starts a refereed lobby of one past it", async () => {
    const { sql, user } = await world();
    const made: { overrides: Record<string, unknown>; party: Record<string, unknown> }[] = [];
    const make = async (_code: string, overrides: unknown, party: unknown) => (made.push({ overrides: overrides as Record<string, unknown>, party: party as Record<string, unknown> }), true);
    const limits: SantaLimits = { sql, live: async () => true };
    expect((await startSnowmanMatch(undefined, make, limits, T0)).status).toBe(401);
    const standing = await startSnowmanMatch(user.id, make, limits, T0);
    expect(standing.status).toBe(403);
    expect(await body(standing)).toEqual({ message: SNOWMAN_WALL_FIRST, wall: "standing" });
    expect(made).toEqual([]);
    await give(sql, user.id, wallBosses(), 1);
    await breakSnowmanWall(sql, user.id, T0);
    const r = await startSnowmanMatch(user.id, make, limits, T0 + 10);
    expect(r.status).toBe(200);
    expect(await body(r)).toMatchObject({ seat: 0 });
    expect(made[0]!.overrides).toMatchObject({ bossId: SNOWMAN_MATCH.boss, timeBankSeconds: 180 });
    expect(made[0]!.party).toMatchObject({ referee: true, size: 1 });
    // (One at a time: his own table's limit, as Santa's.)
    const again = await startSnowmanMatch(user.id, make, limits, T0 + 20);
    expect(again.status).toBe(409);
    expect(await body(again)).toMatchObject({ message: SNOWMAN.on, limit: "on" });
    expect((await sql.all("SELECT lobby FROM snowman_matches WHERE user_id = ?", user.id)).length).toBe(1);
    expect((await sql.all("SELECT lobby FROM santa_matches WHERE user_id = ?", user.id)).length).toBe(0);
  });

  it("only a vouched, refereed win against him, asked for and played, reaches his prize", () => {
    const rec = { party: { referee: true }, overrides: { bossId: SNOWMAN_MATCH.boss } } as unknown as Parameters<typeof refereedWin>[0];
    const won = { result: { teamWon: true, bossId: SNOWMAN_MATCH.boss } } as unknown as Parameters<typeof refereedWin>[1];
    expect(refereedWin(rec, won, SNOWMAN_MATCH.boss)).toBe(true);
    expect(santaWin(rec, won)).toBe(false);
    expect(refereedWin({ ...rec, unvouched: "no engine server here" } as typeof rec, won, SNOWMAN_MATCH.boss)).toBe(false);
    expect(refereedWin({ ...rec, overrides: { ...rec.overrides, tested: true } } as typeof rec, won, SNOWMAN_MATCH.boss)).toBe(false);
    expect(refereedWin(rec, { result: { teamWon: true, bossId: "gingerbread" } } as typeof won, SNOWMAN_MATCH.boss)).toBe(false);
    expect(refereedWin(rec, { result: { teamWon: true, abandoned: true, bossId: SNOWMAN_MATCH.boss } } as typeof won, SNOWMAN_MATCH.boss)).toBe(false);
  });
});

describe("the golden present: a boss crate of every live boss, once, or a hold for a person", () => {
  const every = () => Object.fromEntries(pickableBossCrates().map((c) => [c.id, 1]));

  it("grants one crate of every live boss once per account ever: a retried save answers the same, a second win grants nothing", async () => {
    const { sql, user } = await world();
    expect(await prizeOf(GOLDEN_PRESENT, sql, user.id)).toBe("open");
    expect(await settleSnowmanWin(sql, { userId: user.id, matchId: "lobby:AAAAA:1", at: T0, fair: clean })).toBe("granted");
    expect(await settleSnowmanWin(sql, { userId: user.id, matchId: "lobby:AAAAA:1", at: T0 + 1, fair: clean })).toBe("granted");
    expect(await settleSnowmanWin(sql, { userId: user.id, matchId: "lobby:BBBBB:2", at: T0 + 2, fair: clean })).toBe("had");
    expect(await presentCrates(sql, user.id)).toEqual(every());
    expect(await prizeOf(GOLDEN_PRESENT, sql, user.id)).toBe("granted");
    expect(await grantGoldenPresent(sql, user.id, "lobby:BBBBB:2", T0 + 3)).toEqual({ granted: false });
    expect(await ledgerMismatches(sql, user.id)).toEqual([]);
  });

  it("holds a flagged win for a person, with a watch case by its own source; a person releases it once", async () => {
    const { sql, user } = await world();
    expect(await settleSnowmanWin(sql, { userId: user.id, matchId: "lobby:AAAAA:1", at: T0, fair: flagged })).toBe("held");
    expect(await presentCrates(sql, user.id)).toEqual({});
    expect(await holdOf(GOLDEN_PRESENT, sql, user.id)).toMatchObject({ match_id: "lobby:AAAAA:1", status: "held" });
    expect(await prizeOf(GOLDEN_PRESENT, sql, user.id)).toBe("held");
    expect((await caseOf(sql, user.id))?.status).toBe("watch");
    const log = await sql.all<{ by: string; reason: string }>("SELECT by, reason FROM fairplay_log WHERE user_id = ?", user.id);
    expect(log.some((l) => l.by === "snowman" && /^Golden present held \(the Abominable Snowman's match lobby:AAAAA:1\)/.test(l.reason))).toBe(true);
    expect(await releaseHold(GOLDEN_PRESENT, sql, user.id, "admin:a@example.com", "Looked at the match: a clean win.", T0 + 5)).toEqual({ ok: true, granted: true });
    expect(await presentCrates(sql, user.id)).toEqual(every());
    expect(await releaseHold(GOLDEN_PRESENT, sql, user.id, "admin:a@example.com", "Again, by mistake.", T0 + 6)).toMatchObject({ ok: false });
    expect(await presentCrates(sql, user.id)).toEqual(every());
  });

  it("a hold closed without it grants nothing; its own watch alone doesn't hold a later clean win", async () => {
    const { sql, user } = await world();
    await settleSnowmanWin(sql, { userId: user.id, matchId: "lobby:AAAAA:1", at: T0, fair: flagged });
    expect(await voidHold(GOLDEN_PRESENT, sql, user.id, "admin:a@example.com", "The engine's moves, every one.", T0 + 5)).toEqual({ ok: true });
    expect(await presentCrates(sql, user.id)).toEqual({});
    expect(await prizeOf(GOLDEN_PRESENT, sql, user.id)).toBe("open");
    expect(await settleSnowmanWin(sql, { userId: user.id, matchId: "lobby:BBBBB:2", at: T0 + 10, fair: clean })).toBe("granted");
    expect(await presentCrates(sql, user.id)).toEqual(every());
  });

  it("is in the account's download and goes with the account", async () => {
    const { sql, user } = await world();
    await settleSnowmanWin(sql, { userId: user.id, matchId: "lobby:AAAAA:1", at: T0, fair: flagged });
    const data = (await accountDownload(sql, user, T0 + 20)) as { snowmanQuest: { goldenPresentHold: Record<string, unknown>; snowmanMatches: Record<string, unknown>[] } };
    expect(data.snowmanQuest.goldenPresentHold).toEqual({ match_id: "lobby:AAAAA:1", held_at: new Date(T0).toISOString(), status: "held", decided_at: null });
    await give(sql, user.id, wallBosses(), 1);
    await breakSnowmanWall(sql, user.id, T0 + 5);
    expect((await startSnowmanMatch(user.id, async () => true, { sql, live: async () => true }, T0 + 10)).status).toBe(200);
    const d2 = (await accountDownload(sql, user, T0 + 20)) as typeof data;
    expect(d2.snowmanQuest.snowmanMatches).toMatchObject([{ started_at: new Date(T0 + 10).toISOString(), over_at: null }]);
    await deleteAccount(sql, user, T0 + 40);
    expect(await sql.all("SELECT * FROM snowman_prize_holds")).toEqual([]);
    expect(await sql.all("SELECT * FROM snowman_matches")).toEqual([]);
    expect(await settleSnowmanWin(sql, { userId: user.id, matchId: "lobby:BBBBB:2", at: T0 + 50, fair: clean })).toBe("gone");
  });
});

describe("his match on the server: refereed as Santa's, his powers at work, the device asked nothing", () => {
  /** His refereed lobby (as santa-match.test.ts's harness), every search answered at once by a stand-in engine server. */
  function snowmanMatch() {
    let now = 1_000_000;
    const inbox: ServerMessage[] = [];
    const searches: Phase2SearchRequest[] = [];
    const asked: Phase2SearchRequest[] = [];
    const overrides = JSON.parse(JSON.stringify(snowmanMatchSettings()));
    const core = new LobbyCore(
      newLobbyRecord("SNOWY", now, overrides, refereedParty(SNOWMAN, "u0", "pass0", now)),
      {
        now: () => now,
        send: (id, msg) => void (id === "p1" && inbox.push({ ...msg, now } as ServerMessage)),
        phase2Search: (req: Phase2SearchRequest) => void (searches.push(req), asked.push(req)),
        warmEngine: () => {},
        phase2NoResult: () => {},
      },
      library,
      mulberry32(11),
      { ...DEFAULT_SETTINGS, ...overrides, boardIntroSeconds: 0 } as Settings,
    );
    const answer = (q: Phase2SearchRequest) => core.phase2Searched(q.id, legalMoves(q.fen).map((m, i): MoveScore => ({ move: m, expected: i === 0 ? 0.6 : 0.4 })));
    const advance = (ms: number) => {
      const to = now + ms;
      const drain = () => {
        for (let i = 0; i < 20 && searches.length; i++) for (const q of searches.splice(0)) answer(q);
      };
      drain();
      while (core.nextAlarm !== null && core.nextAlarm <= to) {
        now = Math.max(now, core.nextAlarm);
        core.alarm();
        drain();
      }
      now = to;
    };
    expect(core.connect(undefined, "Maya", "computer", false, 1500, undefined, "u0", null, null, false, { pass: "pass0", seat: 0 })).toMatchObject({ ok: true });
    const runner = () => (core as unknown as { runner: MatchRunner }).runner;
    const fen = () => runner().boards.get(runner().state.boards[0]!)!.fen;
    const toTurn = () => {
      for (let i = 0; i < 200 && !(core.record.phase === "play" && core.record.round && !core.record.round.picks["p1"]); i++) advance(500);
      return core.record.phase === "play";
    };
    return { core, inbox, asked, advance, runner, fen, toTurn };
  }

  it("plays his moves and scores your turns from the engine server's searches alone, freezes your pieces, and stays the server's word", () => {
    const m = snowmanMatch();
    expect(m.toTurn()).toBe(true);
    expect(m.runner().boss?.id).toBe(SNOWMAN_MATCH.boss);
    expect([m.core.record.overrides?.timeBankSeconds, m.core.record.overrides?.timeIncrementSeconds]).toEqual([180, 2]);
    const kinds = new Set<string>();
    let frozenTurns = 0;
    for (let t = 0; t < 16 && m.toTurn(); t++) {
      const boss = m.runner().boss!;
      for (const e of boss.powers?.events ?? []) kinds.add(e.kind);
      const allowed = m.runner().crowdAllowed() ?? legalMoves(m.fen());
      if (allowed.length < legalMoves(m.fen()).length) frozenTurns++;
      m.advance(2000);
      m.core.message("p1", { t: "pick", key: m.core.record.round!.key, move: [...allowed].sort()[0]! });
      m.advance(3000);
    }
    // (His Snowball came, and its turns left your frozen piece's moves out.)
    expect(kinds.has("snowball")).toBe(true);
    expect(frozenTurns).toBeGreaterThan(0);
    // (Every search the referee's, and nothing asked of a device.)
    expect(m.asked.length).toBeGreaterThan(10);
    expect(m.asked.every((q) => q.referee === true && !q.boss)).toBe(true);
    for (const t of ["scoreRequest", "bossBrain", "prefetch", "bossRequest"]) expect(m.inbox.filter((x) => x.t === t), t).toEqual([]);
    expect(m.core.record.unvouched).toBeUndefined();
    // (Your turns' fair record, the frozen turns among them as his powers' skips.)
    expect(m.core.record.fair!["p1"]!.length).toBeGreaterThan(5);
  });
});
