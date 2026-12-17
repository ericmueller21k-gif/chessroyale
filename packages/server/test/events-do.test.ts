import { describe, expect, it } from "vitest";
import { WEEKLY_CUP, WEEKLY_CUP_TEXT, cupId, startOnOrAfter } from "@chessroyale/core";
import { createGuest, ensureSchema, getUser, signInWithIdentity, type Sql } from "../src/accounts.ts";
import { eventStep } from "../src/event-do.ts";
import { BOARD_STUCK, NO_ANSWER, applyResult, disqualify, ensureEvents, entriesOf, eventRow, gamesOf, register } from "../src/events.ts";
import type { Env } from "../src/index.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * The Weekly Cup's clock (event-do.ts eventStep): it waits for the start, calls off a week with too few checked in, starts with the rest
 * (rounds by the field), opens each round's games (a fake 1 v 1 namespace here records them), pairs the next round only once every game is
 * in and the break has passed, asks a game that's late, and finishes after the last round.
 */

const DAY = 86_400_000;
const START = startOnOrAfter(Date.UTC(2026, 11, 3));
const ID = cupId(START);

function fakeEnv() {
  const made: { code: string; event: { round: number; board: number; startsAt?: number } }[] = [];
  const ends = new Map<string, unknown>();
  const env = {
    DUELS: {
      idFromName: (c: string) => c,
      get: (c: string) => ({
        create: async (code: string, _p: unknown, opts: { event: { round: number; board: number; startsAt?: number } }) => {
          made.push({ code, event: opts.event });
          return true;
        },
        eventEnd: async () => {
          const v = ends.get(c);
          if (v instanceof Error) throw v;
          return v ?? "playing";
        },
      }),
    },
  } as unknown as Env;
  return { env, made, ends };
}

async function field(sql: Sql, n: number) {
  for (let i = 0; i < n; i++) {
    const g = await createGuest(sql, START - 30 * DAY, `P${i}`);
    const u = await signInWithIdentity(sql, g.user, "email", `p${i}@example.com`, {}, START - 30 * DAY);
    await sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder) VALUES (?, ?, 60, 12, 0, 0, 0, 500)", u.id, 2000 - i * 40);
    expect((await register(sql, (await getUser(sql, u.id))!, ID, "US", START - 5 * 60_000)).ok).toBe(true);
  }
}

async function setup(n: number) {
  const { sql } = memoryDb();
  await ensureSchema(sql);
  await ensureEvents(sql, START - DAY);
  await field(sql, n);
  return sql;
}

describe("the Weekly Cup's clock", () => {
  it("before the start: it waits for it", async () => {
    const sql = await setup(8);
    const { env } = fakeEnv();
    expect(await eventStep(env, sql, ID, START - 60_000)).toBe(START);
  });
  it("too few checked in: called off with its line", async () => {
    const sql = await setup(WEEKLY_CUP.minEntrants - 1);
    const { env, made } = fakeEnv();
    expect(await eventStep(env, sql, ID, START)).toBeNull();
    expect(await eventRow(sql, ID)).toMatchObject({ status: "called_off", note: WEEKLY_CUP_TEXT.calledOff });
    expect(made).toEqual([]);
  });
  it("Events paused at the start: that week is cancelled", async () => {
    const sql = await setup(8);
    const { env } = fakeEnv();
    (env as unknown as Record<string, string>).PAUSE_EVENTS = "1";
    expect(await eventStep(env, sql, ID, START)).toBeNull();
    expect((await eventRow(sql, ID))!.status).toBe("cancelled");
  });
  it("plays through: round 1's games opened, the next round only after every result and the break, then the finish", async () => {
    const sql = await setup(9);
    const { env, made, ends } = fakeEnv();
    let now = START;
    await eventStep(env, sql, ID, now);
    let ev = (await eventRow(sql, ID))!;
    expect(ev).toMatchObject({ status: "running", rounds: 7, round: 1, checked_in: 9 });
    expect(made).toHaveLength(4);
    // (Nine players: one has the bye, a point.)
    expect((await gamesOf(sql, ID)).filter((g) => g.black_id === null)).toHaveLength(1);
    // Nothing reported: it waits, and asks a game that's late (here still playing).
    expect(await eventStep(env, sql, ID, (now += 1000))).toBe(now + 60_000);
    for (let round = 1; round <= 7; round++) {
      const games = (await gamesOf(sql, ID)).filter((g) => g.round === round && g.black_id !== null);
      // (The round starts on a whole minute at least WEEKLY_CUP.roundStartSeconds after it's paired; its games end after that.)
      const startsAt = (await eventRow(sql, ID))!.round_starts_at!;
      expect(startsAt % 60_000).toBe(0);
      expect(startsAt - (await eventRow(sql, ID))!.round_at!).toBeGreaterThanOrEqual(WEEKLY_CUP.roundStartSeconds * 1000);
      expect(games.every((g) => g.started_at === startsAt)).toBe(true);
      now = startsAt + 5 * 60_000;
      for (const g of games) await applyResult(sql, ID, { round, board: g.board, code: g.code!, result: "1/2-1/2", reason: "agreement", gameId: null, endedAt: now, seen: { w: true, b: true } });
      // (Every result in: the next round waits for the break.)
      if (round < 7) {
        expect(await eventStep(env, sql, ID, now + 1)).toBe(now + WEEKLY_CUP.breakMs);
        await eventStep(env, sql, ID, (now += WEEKLY_CUP.breakMs));
        ev = (await eventRow(sql, ID))!;
        expect(ev.round).toBe(round + 1);
      }
    }
    expect(await eventStep(env, sql, ID, (now += WEEKLY_CUP.breakMs))).toBeNull();
    ev = (await eventRow(sql, ID))!;
    expect(ev.status).toBe("checking");
    // 9 checked in: 2 paid places; everyone drew, so 1st is shared by the tiebreaks.
    expect(ev.paid).toBe(2);
    expect(made.length).toBe(28);
    void ends;
  });
  it("never a rematch: two left who have met end the event, its rounds the rounds played (review M4)", async () => {
    const sql = await setup(8);
    const { env } = fakeEnv();
    let now = START;
    await eventStep(env, sql, ID, now);
    const games = (await gamesOf(sql, ID)).filter((g) => g.round === 1);
    now = (await eventRow(sql, ID))!.round_starts_at! + 60_000;
    for (const g of games) await applyResult(sql, ID, { round: 1, board: g.board, code: g.code!, result: "1-0", reason: "resign", gameId: null, endedAt: now, seen: { w: true, b: true } });
    // (Everyone but board 1's two withdraws.)
    const b1 = games.find((g) => g.board === 1)!;
    await sql.run("UPDATE event_entries SET withdrawn_at = ? WHERE event_id = ? AND user_id NOT IN (?, ?)", now, ID, b1.white_id, b1.black_id);
    expect(await eventStep(env, sql, ID, (now += WEEKLY_CUP.breakMs))).toBeNull();
    expect(await eventRow(sql, ID)).toMatchObject({ status: "checking", round: 1, rounds: 1 });
    expect((await gamesOf(sql, ID)).filter((g) => g.round === 2)).toEqual([]);
  });
  it("a disqualification landing while it finishes: nothing written, and the next step finishes it without the struck player (the delta review's F1)", async () => {
    const sql = await setup(8);
    const { env } = fakeEnv();
    let now = START;
    await eventStep(env, sql, ID, now);
    await sql.run("UPDATE events SET rounds = 1 WHERE id = ?", ID);
    const games = (await gamesOf(sql, ID)).filter((g) => g.round === 1);
    now = (await eventRow(sql, ID))!.round_starts_at! + 60_000;
    for (const g of games) await applyResult(sql, ID, { round: 1, board: g.board, code: g.code!, result: "1-0", reason: "resign", gameId: null, endedAt: now, seen: { w: true, b: true } });
    // (The finish has read the entries and games; a person disqualifies a winner before its writes go in.)
    const x = games[0]!.white_id;
    let struck = false;
    const racing: Sql = {
      ...sql,
      batch: async (s) => {
        if (!struck && s.some((q) => /SET status = 'checking'/.test(q.sql))) {
          struck = true;
          expect((await disqualify(sql, ID, x, "admin:e@x", now)).ok).toBe(true);
        }
        return sql.batch(s);
      },
    } as Sql;
    now += WEEKLY_CUP.breakMs;
    expect(await eventStep(env, racing, ID, now)).toBe(now + 60_000);
    expect(struck).toBe(true);
    expect((await eventRow(sql, ID))!.status).toBe("running");
    expect(await sql.all("SELECT user_id FROM event_payouts WHERE event_id = ?", ID)).toEqual([]);
    expect(await eventStep(env, sql, ID, now + 60_000)).toBeNull();
    expect((await eventRow(sql, ID))!.status).toBe("checking");
    expect((await entriesOf(sql, ID)).find((e) => e.user_id === x)).toMatchObject({ struck: 1, place: null });
    expect(await sql.all("SELECT user_id FROM event_payouts WHERE event_id = ? AND user_id = ?", ID, x)).toEqual([]);
    expect((await sql.all("SELECT user_id FROM event_payouts WHERE event_id = ?", ID)).length).toBeGreaterThan(0);
  });
  it("8 checked in over 7 rounds, the higher seed always winning: everyone meets everyone once (review M4)", async () => {
    const sql = await setup(8);
    const { env } = fakeEnv();
    let now = START;
    await eventStep(env, sql, ID, now);
    const seed = new Map((await sql.all<{ user_id: string; seed: number }>("SELECT user_id, seed FROM event_entries WHERE event_id = ?", ID)).map((e) => [e.user_id, e.seed]));
    for (let round = 1; round <= 7; round++) {
      const games = (await gamesOf(sql, ID)).filter((g) => g.round === round);
      expect(games).toHaveLength(4);
      now = (await eventRow(sql, ID))!.round_starts_at! + 60_000;
      for (const g of games)
        await applyResult(sql, ID, { round, board: g.board, code: g.code!, result: seed.get(g.white_id)! > seed.get(g.black_id!)! ? "1-0" : "0-1", reason: "resign", gameId: null, endedAt: now, seen: { w: true, b: true } });
      await eventStep(env, sql, ID, (now += WEEKLY_CUP.breakMs));
    }
    expect(await eventRow(sql, ID)).toMatchObject({ status: "checking", round: 7, rounds: 7 });
    const met = new Set((await gamesOf(sql, ID)).map((g) => [g.white_id, g.black_id].sort().join()));
    expect(met.size).toBe(28);
  });
  it("a game late to report: asked, and its answer written", async () => {
    const sql = await setup(8);
    const { env, made, ends } = fakeEnv();
    await eventStep(env, sql, ID, START);
    const g = made[0]!;
    const at = (await eventRow(sql, ID))!.round_starts_at!;
    ends.set(g.code, { round: 1, board: g.event.board, code: g.code, result: "1-0", reason: "resign", gameId: "x", endedAt: at + 5000, seen: { w: true, b: true } });
    // (Not asked until WEEKLY_CUP.gameCheckMs after the round's start.)
    await eventStep(env, sql, ID, at + WEEKLY_CUP.gameCheckMs - 1);
    expect((await gamesOf(sql, ID)).find((x) => x.code === g.code)?.result).toBeNull();
    await eventStep(env, sql, ID, at + WEEKLY_CUP.gameCheckMs + 1);
    expect((await gamesOf(sql, ID)).find((x) => x.code === g.code)?.result).toBe("1-0");
  });
  it("a stuck game object that only errors: one line in the log for the alerts at its check, and 2 hours on both lose it, neither paused (the audit's issue 6, the review's N6)", async () => {
    const sql = await setup(8);
    const { env, made, ends } = fakeEnv();
    await eventStep(env, sql, ID, START);
    const g = made[0]!;
    const at = (await eventRow(sql, ID))!.round_starts_at!;
    ends.set(g.code, new Error("Durable Object reset"));
    const lines = () => sql.all("SELECT by, action, detail FROM event_log WHERE event_id = ?", ID);
    await eventStep(env, sql, ID, at + WEEKLY_CUP.gameCheckMs + 1);
    expect((await gamesOf(sql, ID)).find((x) => x.code === g.code)?.result).toBeNull();
    expect(await lines()).toEqual([{ by: "clock", action: BOARD_STUCK, detail: `Round 1, board ${g.event.board}` }]);
    // (Asked again each minute: still one line.)
    await eventStep(env, sql, ID, at + WEEKLY_CUP.gameCheckMs + 60_001);
    expect(await lines()).toHaveLength(1);
    await eventStep(env, sql, ID, at + 2 * 3_600_000);
    const row = (await gamesOf(sql, ID)).find((x) => x.code === g.code)!;
    expect(row).toMatchObject({ result: "0-0", forfeit: 1, reason: NO_ANSWER });
    // (Neither missed a move: neither is paused, so both are paired in the next round.)
    expect(await sql.all("SELECT user_id FROM event_entries WHERE event_id = ? AND paused = 1", ID)).toEqual([]);
    expect(await lines()).toHaveLength(1);
  });
});
