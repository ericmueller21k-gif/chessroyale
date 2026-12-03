import { afterEach, describe, expect, it, vi } from "vitest";
import { WEEKLY_CUP, cupId, startOnOrAfter } from "@chessroyale/core";
import { createGuest, createSession, ensureSchema, getUser, signInWithIdentity, type Sql, type User } from "../src/accounts.ts";
import { handleEventsApi } from "../src/events-api.ts";
import type { Env } from "../src/index.ts";
import {
  advancePayouts,
  applyResult,
  disqualify,
  ensureEvents,
  entriesOf,
  eventRow,
  finishEvent,
  gamesOf,
  pagePublic,
  planRound,
  register,
  signOff,
  signOffFacts,
  cardOf,
  startRound,
  undoDisqualify,
  type DeepCheck,
} from "../src/events.ts";
import { ledgerMismatches } from "../src/ledger.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * Probes for the delta 3415612d..b8c895ac of PR #1202 (review/events-audit-fixes-delta, REVIEW.md). Copy to packages/server/test/ and
 * run `npx vitest run packages/server/test/events-delta-probes.test.ts` from the repo root.
 *
 * - "sound:" probes check a promise the fixes make and pass on b8c895ac.
 * - "F<n>:" probes show a finding: each asserts the behavior the fix should give, so it FAILS on b8c895ac.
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

/** A field of `n` played through `rounds` rounds (the higher seed always wins over the board); not finished yet. */
async function playedUnfinished(n: number, rounds: number) {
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
  return { sql, d1, ps };
}

async function played(n: number, rounds: number) {
  const out = await playedUnfinished(n, rounds);
  await finishEvent(out.sql, (await eventRow(out.sql, ID))!, START + 3_600_000);
  return out;
}

const coinsOf = async (sql: Sql, id: string) => (await sql.first<{ coins: number }>("SELECT coins FROM wallets WHERE user_id = ?", id))?.coins ?? 0;
const ledgerOps = async (sql: Sql, id: string) =>
  (await sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM ledger l JOIN ledger_accounts k ON k.account = l.account WHERE k.user_id = ? AND l.op_id LIKE 'event:%' AND l.leg = 0", id))?.n ?? 0;

describe("PR #1202 delta probes (3415612d..b8c895ac)", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("sound: a sign-off that dies halfway (the Worker gone mid-loop), then a fresh look and sign-off: each prize paid once, exactly the card's coins", async () => {
    const { sql, ps } = await played(16, 4);
    await advancePayouts(sql, START + 3_700_000, readDeep);
    const card = cardOf(await sql.all("SELECT * FROM event_payouts WHERE event_id = ?", ID));
    const shown = await sql.all<{ user_id: string; coins: number }>("SELECT user_id, coins FROM event_payouts WHERE event_id = ? AND status = 'checked'", ID);
    expect(shown.length).toBe(4);
    // The 3rd payment's batch commits, then the Worker dies (its promise never settles): the loop never reaches the 4th prize.
    let payments = 0;
    const dying: Sql = {
      ...sql,
      batch: async (s) => {
        const isPay = s.some((x) => /INSERT INTO ledger/.test(x.sql));
        await sql.batch(s);
        if (isPay && ++payments === 3) await new Promise(() => undefined);
      },
    } as Sql;
    void signOff(dying, ID, "admin:a@x", START + 3_800_000, card);
    await new Promise((r) => setTimeout(r, 50));
    expect(payments).toBe(3);
    expect((await eventRow(sql, ID))!.status).toBe("checking");
    // The stale card is refused (it lists the paid ones); the fresh card lists only what's left and pays it.
    expect((await signOff(sql, ID, "admin:b@x", START + 3_900_000, card)).ok).toBe(false);
    const fresh = cardOf(await sql.all("SELECT * FROM event_payouts WHERE event_id = ?", ID));
    expect(await signOff(sql, ID, "admin:b@x", START + 3_900_001, fresh)).toEqual({ ok: true, paid: 1 });
    for (const r of shown) {
      expect(await coinsOf(sql, r.user_id)).toBe(r.coins);
      expect(await ledgerOps(sql, r.user_id)).toBe(1);
    }
    for (const p of ps) expect(await ledgerMismatches(sql, p.id)).toEqual([]);
  });

  it("sound: a cleared player struck again and cleared again, across two sign-offs: their prize paid once; nobody struck is ever paid", async () => {
    const { sql, ps } = await played(16, 4);
    const x = ps[1]!.id;
    await disqualify(sql, ID, x, "admin:e@x", START + 3_650_000);
    await advancePayouts(sql, START + 3_700_000, readDeep);
    const card1 = cardOf(await sql.all("SELECT * FROM event_payouts WHERE event_id = ?", ID));
    expect((await signOff(sql, ID, "admin:e@x", START + 3_800_000, card1)).ok).toBe(true);
    await undoDisqualify(sql, ID, x, "admin:e@x", START + DAY);
    await disqualify(sql, ID, x, "admin:e@x", START + DAY + 1);
    await undoDisqualify(sql, ID, x, "admin:e@x", START + DAY + 2);
    await advancePayouts(sql, START + DAY + 3, readDeep);
    const card2 = cardOf(await sql.all("SELECT * FROM event_payouts WHERE event_id = ?", ID));
    expect(card2.startsWith(`${x}:`)).toBe(true);
    // Two sign-offs of that card at once.
    const both = await Promise.all([signOff(sql, ID, "admin:a@x", START + DAY + 4, card2), signOff(sql, ID, "admin:b@x", START + DAY + 5, card2)]);
    expect(both.reduce((a, r) => a + r.paid, 0)).toBe(1);
    expect(await ledgerOps(sql, x)).toBe(1);
    // Undo and strike again after it's paid: still one op, and no prize row of a struck player is left unpaid-and-live.
    await disqualify(sql, ID, x, "admin:e@x", START + DAY + 6);
    await undoDisqualify(sql, ID, x, "admin:e@x", START + DAY + 7);
    expect((await eventRow(sql, ID))!.status).toBe("done");
    expect(await ledgerOps(sql, x)).toBe(1);
    for (const p of ps) expect(await ledgerMismatches(sql, p.id)).toEqual([]);
  });

  it("sound: the card's hidden field and the confirm agree with what the sign-off pays, in a reopened event (paid rows left out)", async () => {
    vi.setSystemTime(START + 8 * DAY);
    const { sql, d1, ps } = await played(16, 4);
    const x = ps[0]!.id;
    await disqualify(sql, ID, x, "admin:e@x", START + 3_650_000);
    await advancePayouts(sql, START + 3_700_000, readDeep);
    expect((await signOff(sql, ID, "admin:e@x", START + 3_800_000, cardOf(await sql.all("SELECT * FROM event_payouts WHERE event_id = ?", ID)))).ok).toBe(true);
    await undoDisqualify(sql, ID, x, "admin:e@x", START + 7 * DAY);
    await advancePayouts(sql, START + 7 * DAY + 1, readDeep);
    const eric = await signInWithIdentity(sql, (await createGuest(sql, START, "Eric")).user, "email", "eric@example.com", {}, START);
    const env = { DB: d1, ADMIN_EMAILS: "eric@example.com" } as unknown as Env;
    const cookie = `hc_session=${await createSession(sql, eric.id, START + 8 * DAY - 1000)}`;
    const url = new URL("https://hunchess.test/admin/events");
    const html = await (await handleEventsApi(new Request(url, { headers: { cookie } }), env, url, () => undefined))!.text();
    const form = html.match(new RegExp(`<form[^>]*action="/admin/events/${ID}/signoff"[^>]*>`))![0];
    expect(form).toContain("pay 1 prizes (24,000 coins)");
    const hidden = html.match(/name="prizes" value="([^"]*)"/)![1]!;
    expect(hidden).toBe(`${x}:24000:1`);
  });

  it("F1: a disqualification that lands while the event finishes never leaves the struck player with a prize or on the page", async () => {
    const { sql, ps } = await playedUnfinished(8, 3);
    const x = ps[0]!.id;
    // The clock's finishEvent has read the entries and games; a person (or fair play's ban) disqualifies 1st before its batch lands. The
    // event is still `running`, so disqualify's rework does nothing (the standings read `struck` as they go).
    let struck = false;
    const clock: Sql = {
      ...sql,
      batch: async (s) => {
        if (!struck && s.some((x) => /INSERT OR IGNORE INTO event_payouts/.test(x.sql))) {
          struck = true;
          expect((await disqualify(sql, ID, x, "fairplay:detection", START + 3_599_000, "banned by fair play")).ok).toBe(true);
        }
        return sql.batch(s);
      },
    } as Sql;
    await finishEvent(clock, (await eventRow(sql, ID))!, START + 3_600_000);
    expect(struck).toBe(true);
    // The promise (events.md: "every statement that pays or gives a prize refuses one"; "never listed as a winner"):
    const row = await sql.first<{ status: string }>("SELECT status FROM event_payouts WHERE event_id = ? AND user_id = ?", ID, x);
    const page = await pagePublic(sql, (await eventRow(sql, ID))!, START + 3_600_001);
    const card = await signOffFacts(sql, (await eventRow(sql, ID))!, START + 3_600_001);
    expect({
      prizeRow: row?.status ?? "none",
      onPage: page.payouts?.some((p) => p.uid === x) ?? false,
      onCard: card.prizes.some((p) => p.p.user_id === x),
      place: (await entriesOf(sql, ID)).find((e) => e.user_id === x)!.place,
    }).toEqual({ prizeRow: "none", onPage: false, onCard: false, place: null });
  });

  it("sound (F1's limit): the struck player's prize from that race is never paid: the first sign-off tap works the places out again", async () => {
    const { sql, ps } = await playedUnfinished(8, 3);
    const x = ps[0]!.id;
    let struck = false;
    const clock: Sql = {
      ...sql,
      batch: async (s) => {
        if (!struck && s.some((q) => /INSERT OR IGNORE INTO event_payouts/.test(q.sql))) {
          struck = true;
          await disqualify(sql, ID, x, "fairplay:detection", START + 3_599_000, "banned by fair play");
        }
        return sql.batch(s);
      },
    } as Sql;
    await finishEvent(clock, (await eventRow(sql, ID))!, START + 3_600_000);
    await advancePayouts(sql, START + 3_700_000, readDeep);
    const card = cardOf(await sql.all("SELECT * FROM event_payouts WHERE event_id = ?", ID));
    expect(card).toContain(`${x}:24000:1`);
    expect(await signOff(sql, ID, "admin:e@x", START + 3_800_000, card)).toEqual({ ok: false, message: "The prizes changed since you opened the page. Look again.", paid: 0 });
    await advancePayouts(sql, START + 3_900_000, readDeep);
    const again = cardOf(await sql.all("SELECT * FROM event_payouts WHERE event_id = ?", ID));
    expect((await signOff(sql, ID, "admin:e@x", START + 4_000_000, again)).ok).toBe(true);
    expect(await coinsOf(sql, x)).toBe(0);
    const raced = await sql.all("SELECT user_id, place, coins, chest, status FROM event_payouts WHERE event_id = ? AND status = 'paid' ORDER BY place", ID);
    for (const p of ps) expect(await ledgerMismatches(sql, p.id)).toEqual([]);
    // (The same as a disqualification that lands after the finish: the places worked out again, the same prizes paid.)
    const ref = await played(8, 3);
    const names = new Map(ps.map((p, i) => [p.id, i]));
    await disqualify(ref.sql, ID, ref.ps[0]!.id, "fairplay:detection", START + 3_650_000, "banned by fair play");
    await advancePayouts(ref.sql, START + 3_700_000, readDeep);
    expect((await signOff(ref.sql, ID, "admin:e@x", START + 3_800_000, cardOf(await ref.sql.all("SELECT * FROM event_payouts WHERE event_id = ?", ID)))).ok).toBe(true);
    const refNames = new Map(ref.ps.map((p, i) => [p.id, i]));
    const clean = await ref.sql.all<{ user_id: string }>("SELECT user_id, place, coins, chest, status FROM event_payouts WHERE event_id = ? AND status = 'paid' ORDER BY place", ID);
    expect((raced as { user_id: string }[]).map((r) => ({ ...r, user_id: names.get(r.user_id) }))).toEqual(clean.map((r) => ({ ...r, user_id: refNames.get(r.user_id) })));
  });

  it("F2: a player cleared long after the end whose first check throws once (a D1 hiccup) still gets the whole hold", async () => {
    const { sql, ps } = await played(16, 4);
    const x = ps[1]!.id;
    await disqualify(sql, ID, x, "admin:e@x", START + 3_660_000);
    await advancePayouts(sql, START + 3_700_000, readDeep);
    expect((await signOff(sql, ID, "admin:e@x", START + 3_800_000, cardOf(await sql.all("SELECT * FROM event_payouts WHERE event_id = ?", ID)))).ok).toBe(true);
    const late = START + 5 * DAY;
    await undoDisqualify(sql, ID, x, "admin:e@x", late);
    const hiccup: DeepCheck = async () => {
      throw new Error("D1 hiccup");
    };
    await advancePayouts(sql, late + 60_000, hiccup);
    // The N2 promise: the hold counts from the first ask, so one failed try 1 minute in leaves it held and tried again.
    expect(await sql.first("SELECT status, why FROM event_payouts WHERE event_id = ? AND user_id = ?", ID, x)).toEqual({ status: "held", why: null });
  });

  it("F3: rework whose batch applied isn't counted as a miss because a payment landed after it (5 such and the disqualification throws)", async () => {
    const { sql, ps } = await played(16, 4);
    await advancePayouts(sql, START + 3_700_000, readDeep);
    // Each time rework's own batch commits, one payment of a sign-off running at the same time lands before rework reads the version
    // back (each payment bumps it: payPrize's `also`). Every one of rework's batches applied.
    let bumps = 0;
    const busy: Sql = {
      ...sql,
      batch: async (s) => {
        await sql.batch(s);
        if (s.some((x) => /UPDATE events SET version = \?, updated_at = \? WHERE id = \? AND version IS \?/.test(x.sql))) {
          bumps++;
          await sql.run("UPDATE events SET version = ? WHERE id = ?", `payment-${bumps}`, ID);
        }
      },
    } as Sql;
    let thrown: unknown = null;
    await disqualify(busy, ID, ps[1]!.id, "fairplay:detection", START + 3_800_000, "banned by fair play").catch((e) => (thrown = e));
    expect({ thrown: thrown ? String(thrown) : null, batches: bumps }).toEqual({ thrown: null, batches: 1 });
  });

  it("F4: the sign-off card of a reopened event doesn't call a paid prize 'checked'", async () => {
    vi.setSystemTime(START + 8 * DAY);
    const { sql, d1, ps } = await played(16, 4);
    const x = ps[0]!.id;
    await disqualify(sql, ID, x, "admin:e@x", START + 3_650_000);
    await advancePayouts(sql, START + 3_700_000, readDeep);
    expect((await signOff(sql, ID, "admin:e@x", START + 3_800_000, cardOf(await sql.all("SELECT * FROM event_payouts WHERE event_id = ?", ID)))).ok).toBe(true);
    await undoDisqualify(sql, ID, x, "admin:e@x", START + 7 * DAY);
    await advancePayouts(sql, START + 7 * DAY + 1, readDeep);
    const eric = await signInWithIdentity(sql, (await createGuest(sql, START, "Eric")).user, "email", "eric@example.com", {}, START);
    const env = { DB: d1, ADMIN_EMAILS: "eric@example.com" } as unknown as Env;
    const cookie = `hc_session=${await createSession(sql, eric.id, START + 8 * DAY - 1000)}`;
    const url = new URL("https://hunchess.test/admin/events");
    const html = await (await handleEventsApi(new Request(url, { headers: { cookie } }), env, url, () => undefined))!.text();
    const paid = await sql.all<{ user_id: string }>("SELECT user_id FROM event_payouts WHERE event_id = ? AND status = 'paid'", ID);
    expect(paid.length).toBe(4);
    // Each paid row's checks cell: it says "checked", the same as the one row the tap will pay.
    const cells = paid.map((p) => {
      const row = html.split("<tr><td>").find((r) => r.includes(p.user_id))!;
      return row.match(/<td class="wrap">([^<]*)<\/td>/)![1];
    });
    expect(cells.every((c) => c !== "checked")).toBe(true);
  });
});

void WEEKLY_CUP;
