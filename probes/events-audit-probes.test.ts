import { afterEach, describe, expect, it, vi } from "vitest";
import { cupId, startOnOrAfter } from "@chessroyale/core";
import { createGuest, createSession, ensureSchema, getUser, signInWithIdentity, type Sql, type User } from "../src/accounts.ts";
import { handleEventsApi } from "../src/events-api.ts";
import type { Env } from "../src/index.ts";
import {
  advancePayouts,
  applyResult,
  checkIn,
  disqualify,
  ensureEvents,
  entriesOf,
  eventRow,
  finishEvent,
  gamesOf,
  inCupPlay,
  pagePublic,
  planRound,
  register,
  signOff,
  signOffFacts,
  startRound,
  undoDisqualify,
  type DeepCheck,
} from "../src/events.ts";
import { setCase } from "../src/fairplay.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * Probes from the review of PR #1202 (the Weekly Cup audit's fixes), review/events-audit-fixes: review.md. Copy to packages/server/test/
 * and run `npx vitest run packages/server/test/events-audit-probes.test.ts` from the repo root. Each test fails on the PR's branch
 * (3415612d) where the review found a bug, and passes once it's fixed. None changes the code under review.
 */

const DAY = 86_400_000;
const START = startOnOrAfter(Date.UTC(2026, 11, 3));
const ID = cupId(START);
const BEFORE = START - 2 * 60 * 60_000;
const readDeep: DeepCheck = async () => "read";

async function player(sql: Sql, name: string, rating: number): Promise<User> {
  const made = START - 30 * DAY;
  const g = await createGuest(sql, made, name);
  const u = await signInWithIdentity(sql, g.user, "email", `${name.toLowerCase()}@example.com`, {}, made);
  await sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder) VALUES (?, ?, 60, 12, 0, 0, 0, 500)", u.id, rating);
  return (await getUser(sql, u.id))!;
}

/** A field of `n` played through `rounds` rounds (the higher seed always wins, every game over the board), finished at START + 1 h. */
async function played(n: number, rounds: number) {
  const { sql, d1 } = memoryDb();
  await ensureSchema(sql);
  await ensureEvents(sql, BEFORE);
  const ps: User[] = [];
  for (let i = 0; i < n; i++) {
    const u = await player(sql, `P${i + 1}`, 2000 - i * 50);
    expect((await register(sql, u, ID, "US", START - 5 * 60_000)).ok).toBe(true);
    ps.push(u);
  }
  await sql.run("UPDATE events SET status = 'running', rounds = ?, checked_in = ? WHERE id = ?", rounds, n, ID);
  const rank = (id: string) => ps.findIndex((p) => p.id === id);
  for (let r = 1; r <= rounds; r++) {
    const plan = planRound(await entriesOf(sql, ID), await gamesOf(sql, ID))!;
    const boards = plan.pairs.map((p, i) => ({ board: i + 1, white: p.white, black: p.black, code: `C${r}-${i}` }));
    const at = START + (r - 1) * 600_000;
    expect(await startRound(sql, ID, r, boards, plan.bye, at)).toBe(true);
    for (const b of boards)
      await applyResult(sql, ID, { round: r, board: b.board, code: b.code, result: rank(b.white) < rank(b.black) ? "1-0" : "0-1", reason: "checkmate", gameId: null, endedAt: at + 1000, seen: { w: true, b: true } });
  }
  await finishEvent(sql, (await eventRow(sql, ID))!, START + 3_600_000);
  return { sql, d1, ps };
}

const coinsOf = async (sql: Sql, id: string) => (await sql.first<{ coins: number }>("SELECT coins FROM wallets WHERE user_id = ?", id))?.coins ?? 0;
const paidIds = async (sql: Sql) => (await sql.all<{ user_id: string }>("SELECT user_id FROM event_payouts WHERE event_id = ? AND paid_at IS NOT NULL", ID)).map((r) => r.user_id);

describe("probes: the review of PR #1202", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("S1: the sign-off pays only the prizes on the card the person signed off (a ban and the cron between the page and the tap)", async () => {
    vi.setSystemTime(START + 4 * 3_600_000);
    const { sql, d1 } = await played(16, 4);
    await advancePayouts(sql, START + 3_700_000, readDeep);
    // The person opens /admin/events: the card lists these prizes, and its Sign off form is what they'll tap.
    const eric = await signInWithIdentity(sql, (await createGuest(sql, START, "Eric")).user, "email", "eric@example.com", {}, START);
    const env = { DB: d1, ADMIN_EMAILS: "eric@example.com" } as unknown as Env;
    const cookie = `hc_session=${await createSession(sql, eric.id, START)}`;
    const call = (path: string, init: RequestInit = {}) => {
      const url = new URL(`https://hunchess.test${path}`);
      return handleEventsApi(new Request(url, { ...init, headers: { cookie, ...(init.headers ?? {}) } }), env, url, () => undefined);
    };
    const html = await (await call("/admin/events"))!.text();
    const seen = (await signOffFacts(sql, (await eventRow(sql, ID))!, START + 3_750_000)).prizes.map((x) => x.p.user_id);
    expect(seen).toHaveLength(4);
    const form = html.match(new RegExp(`<form[^>]*action="/admin/events/${ID}/signoff"[^>]*>([\\s\\S]*?)</form>`))![1]!;
    const fields = Object.fromEntries([...form.matchAll(/<input type="hidden" name="([^"]+)" value="([^"]*)"/g)].map((m) => [m[1]!, m[2]!.replace(/&quot;/g, '"').replace(/&amp;/g, "&")]));
    // Meanwhile fair play bans 2nd (an evasion ban is automatic), and the next cron checks whoever moved into the paid places.
    await setCase(sql, seen[1]!, "banned", "evasion", "probe", START + 3_800_000);
    await advancePayouts(sql, START + 3_900_000, readDeep);
    const waiting = (await sql.all<{ user_id: string }>("SELECT user_id FROM event_payouts WHERE event_id = ? AND status = 'checked'", ID)).map((r) => r.user_id);
    // (Precondition: a player who wasn't on the card is now waiting to be paid.)
    expect(waiting.filter((id) => !seen.includes(id)).length).toBeGreaterThan(0);
    // The person taps Sign off on the card they read.
    await call(`/admin/events/${ID}/signoff`, { method: "POST", body: new URLSearchParams(fields), headers: { "content-type": "application/x-www-form-urlencoded" } });
    // Nobody is paid whom the person never saw on the card they signed off.
    const unseen = (await paidIds(sql)).filter((id) => !seen.includes(id));
    expect(unseen).toEqual([]);
  });

  it("M1a: a disqualification that lands during a sign-off never pays the struck player", async () => {
    const { sql, ps } = await played(8, 3);
    await advancePayouts(sql, START + 3_700_000, readDeep);
    // Admin A disqualifies 1st (or fair play bans them) while admin B's Sign off runs: B's sign-off runs between the strike and the
    // places being worked out again.
    let interleaved = false;
    const a: Sql = {
      ...sql,
      first: async (q, ...p) => {
        const r = await sql.first(q, ...p);
        if (!interleaved && /^UPDATE event_entries SET struck = 1/.test(q.trim())) {
          interleaved = true;
          await signOff(sql, ID, "admin:b@x", START + 3_800_000);
        }
        return r as never;
      },
    } as Sql;
    expect((await disqualify(a, ID, ps[0]!.id, "admin:a@x", START + 3_800_000, "engine")).ok).toBe(true);
    expect(interleaved).toBe(true);
    expect((await entriesOf(sql, ID)).find((e) => e.user_id === ps[0]!.id)!.struck).toBe(1);
    // The struck player got nothing: no coins, no chest.
    expect(await coinsOf(sql, ps[0]!.id)).toBe(0);
    expect(await sql.first("SELECT 1 AS x FROM event_chests WHERE user_id = ?", ps[0]!.id)).toBeNull();
  });

  it("M1b: two disqualifications at once never leave a struck player with a prize to pay", async () => {
    const { sql, ps } = await played(8, 3);
    await advancePayouts(sql, START + 3_700_000, readDeep);
    // Admin A disqualifies 1st while fair play bans 2nd: B's whole disqualification lands between A's reading the event and A's writing
    // the places and prizes worked out from that read.
    let interleaved = false;
    const a: Sql = {
      ...sql,
      batch: async (statements) => {
        if (!interleaved && statements.some((s) => /INSERT INTO event_payouts/.test(s.sql))) {
          interleaved = true;
          await disqualify(sql, ID, ps[1]!.id, "fairplay:detection", START + 3_800_000, "banned by fair play");
        }
        return sql.batch(statements);
      },
    } as Sql;
    expect((await disqualify(a, ID, ps[0]!.id, "admin:a@x", START + 3_800_000, "engine")).ok).toBe(true);
    expect(interleaved).toBe(true);
    const struck = (await entriesOf(sql, ID)).filter((e) => e.struck).map((e) => e.user_id);
    expect(struck.sort()).toEqual([ps[0]!.id, ps[1]!.id].sort());
    // No struck player holds a prize that a sign-off would pay, and none is paid.
    expect(await sql.all("SELECT user_id, status FROM event_payouts WHERE event_id = ? AND status != 'void' AND user_id IN (?, ?)", ID, ps[0]!.id, ps[1]!.id)).toEqual([]);
    await advancePayouts(sql, START + 3_900_000, readDeep);
    await signOff(sql, ID, "admin:e@x", START + 4_000_000);
    expect([await coinsOf(sql, ps[0]!.id), await coinsOf(sql, ps[1]!.id)]).toEqual([0, 0]);
  });

  it("S2: a checked-in entrant can't start a ranked search in the check-in minutes, when a ranked game would run into round 1", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    await ensureEvents(sql, BEFORE);
    const u = await player(sql, "Ann", 1500);
    expect((await register(sql, u, ID, "US", BEFORE)).ok).toBe(true);
    expect((await checkIn(sql, u.id, ID, START - 5 * 60_000)).ok).toBe(true);
    expect((await eventRow(sql, ID))!.status).toBe("scheduled");
    // (Five minutes before the start: a ranked Blitz game begun now is still on when round 1's clocks start, and its 30 s first move
    // then loses the Cup game and pauses them.)
    expect(await inCupPlay(sql, u.id)).toBe(true);
  });

  it("N1: after the sign-off nobody is paid more, also while a cleared player's own sign-off is pending (the event back in checking)", async () => {
    const { sql } = await played(16, 4);
    const seen = (await signOffFacts(sql, (await eventRow(sql, ID))!, START + 3_650_000)).prizes.map((x) => x.p.user_id);
    // 2nd is disqualified before the sign-off; the event is signed off; 2nd is cleared after it (owed their prize: the event checks again).
    const x = seen[1]!;
    await disqualify(sql, ID, x, "admin:e@x", START + 3_660_000);
    await advancePayouts(sql, START + 3_700_000, readDeep);
    expect((await signOff(sql, ID, "admin:e@x", START + 3_800_000)).ok).toBe(true);
    const firstPaid = await paidIds(sql);
    expect((await undoDisqualify(sql, ID, x, "admin:e@x", START + 2 * DAY)).ok).toBe(true);
    expect((await eventRow(sql, ID))!.status).toBe("checking");
    // While it waits for that sign-off, two paid players are banned (the rules: once paid, the prizes stay as they were paid).
    const paidOthers = firstPaid.filter((id) => id !== x);
    for (const id of paidOthers.slice(0, 2)) await setCase(sql, id, "banned", "evasion", "probe", START + 2 * DAY + 1000);
    await advancePayouts(sql, START + 2 * DAY + 2000, readDeep);
    await signOff(sql, ID, "admin:e@x", START + 2 * DAY + 3000);
    // Only the cleared player is paid now; nobody else is paid more after the event was signed off.
    const newlyPaid = (await paidIds(sql)).filter((id) => !firstPaid.includes(id));
    expect(newlyPaid).toEqual([x]);
  });

  it("Reference (passes): a struck paid winner's notice and payout show nowhere", async () => {
    const { sql, ps } = await played(8, 3);
    await advancePayouts(sql, START + 3_700_000, readDeep);
    await signOff(sql, ID, "admin:e@x", START + 3_800_000);
    await disqualify(sql, ID, ps[0]!.id, "admin:e@x", START + 4_000_000);
    const page = await pagePublic(sql, (await eventRow(sql, ID))!, START + 4_000_001);
    expect(page.payouts!.map((p) => p.uid)).not.toContain(ps[0]!.id);
  });
});
