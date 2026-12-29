import { afterEach, describe, expect, it, vi } from "vitest";
import { BUY_LINES, PAYMENTS, PLAYER_AGE, RANKED_1V1, topPercent, towerPool } from "@chessroyale/core";
import { createGuest, createSession, ensureSchema, identityHashes, publicProfile, signInWithIdentity, type Sql, type User } from "../src/accounts.ts";
import { accountDownload, deleteAccount, eraseClosed } from "../src/account-data.ts";
import { esc, handleAdmin } from "../src/admin.ts";
import { decide } from "../src/fairplay.ts";
import { FRIEND_TEXT, block, friendsOnline, friendsState, searchPlayers, sendInvite, sendRequest } from "../src/friends.ts";
import { forgetLadderTops, ladderTop } from "../src/ladder.ts";
import { forgetTopPlaces, rankedSummary } from "../src/ranked-schema.ts";
import { rankedDownload } from "../src/ranked.ts";
import { PAY_LINES, eraseAccount, handlePaymentsAdmin, reopen } from "../src/payments-admin.ts";
import { chargeback, closedBefore, creditPurchase, orderNumber } from "../src/purchases.ts";
import { answerBand, buyStatus, recordCheckout } from "./buying.ts";
import { commitPartyFloor, preparePartyFloor, towerState } from "../src/tower.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * Closed accounts' last pieces (Dec 2; docs/decisions/2026-12-02-closed-accounts.md; docs/areas/payments.md): a closed account is erased
 * as "Delete account" erases it once its PAYMENTS.closed.keepDays days pass (the Worker's schedule); an admin can download or erase a
 * closed or banned account's data (the Payments tab and fair play's case page); and others see a closed account as a deleted one.
 */

// (The ops page and the Worker import the engine server's Container, which needs the Workers runtime.)
vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => null }));
// (Coin packs are on sale in these tests: PAYMENTS.live is the server's switch, off until the design's PR 12; purchases.ts salesOpen.)
vi.mock("@chessroyale/core", async (orig) => {
  const real = await orig<typeof import("@chessroyale/core")>();
  return { ...real, PAYMENTS: { ...real.PAYMENTS, live: true } };
});
afterEach(() => vi.useRealTimers());

const DAY = 86_400_000;
const KEEP = PAYMENTS.closed.keepDays * DAY;
const T0 = Date.UTC(2026, 11, 2, 12, 0);
const ERIC = "admin:eric@example.com";
const pack = (coins: number) => PAYMENTS.packs.find((p) => p.coins === coins)!;

async function world() {
  const { sql, db, d1 } = memoryDb();
  await ensureSchema(sql, d1);
  return { sql, db, d1 };
}
/** A signed-in account that may buy (its band answered 18+). */
async function signedIn(sql: Sql, email: string, now = T0) {
  const user = await signInWithIdentity(sql, (await createGuest(sql, now, email.split("@")[0]!)).user, "email", email, {}, now);
  expect(await answerBand(sql, user.id, "18+", "US", now)).toMatchObject({ ok: true });
  return user;
}
/** A pack bought and paid at `now`, as PR 8's checkout and webhook will. */
async function buy(sql: Sql, user: User, coins: number, session: string, now = T0): Promise<string> {
  expect(await recordCheckout(sql, user, pack(coins).id, session, now - 60_000, "US", false)).toMatchObject({ ok: true });
  const p = pack(coins);
  const paid = { id: session, paid: true, subtotalCents: p.cents, taxCents: 12, currency: "usd", paymentIntent: `pi_${session}`, cardCountry: "US" };
  expect(await creditPurchase(sql, paid, now)).toMatchObject({ ok: true, credited: "now", coins });
  return orderNumber(session);
}
/** An account closed by its 2nd chargeback at `at` (two purchases, each charged back), as PR 9 closes one. */
async function closed(sql: Sql, email: string, at = T0) {
  const u = await signedIn(sql, email, at - 10);
  const tag = email.split("@")[0]!;
  await buy(sql, u, 200, `cs_test_${tag}_1`, at - 5);
  await buy(sql, u, 200, `cs_test_${tag}_2`, at - 4);
  await chargeback(sql, { session: `cs_test_${tag}_1` }, at - 1, null, at - 1);
  expect(await chargeback(sql, { session: `cs_test_${tag}_2` }, at, null, at)).toMatchObject({ closed: true });
  return u;
}
const exists = async (sql: Sql, id: string) => !!(await sql.first("SELECT 1 AS ok FROM users WHERE id = ?", id));
const logRows = (sql: Sql, action: string) => sql.all<{ at: number; by: string; user_id: string; action: string; detail: string }>("SELECT at, by, user_id, action, detail FROM payments_log WHERE action = ? ORDER BY id", action);
const dayStart = (t: number) => t - (t % DAY);
const dayOf = (t: number) => new Date(t).toISOString().slice(0, 10);
/** Every table and column holding `id` exactly: what's left naming the account. */
async function rowsNaming(sql: Sql, id: string): Promise<string[]> {
  const out: string[] = [];
  for (const { name } of await sql.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")) {
    for (const c of await sql.all<{ name: string }>(`SELECT name FROM pragma_table_info('${name}')`)) {
      if ((await sql.first<{ n: number }>(`SELECT COUNT(*) AS n FROM "${name}" WHERE "${c.name}" = ?`, id))?.n) out.push(`${name}.${c.name}`);
    }
  }
  return out;
}
/** `sql`, with `then` run once just after the first read whose SQL has `marker` in it: a change landing between a read and its write. */
function afterRead(sql: Sql, marker: string, then: () => Promise<unknown>): Sql {
  let fired = false;
  const hook = async <T>(rows: T, q: string): Promise<T> => {
    if (!fired && q.includes(marker)) (fired = true), await then();
    return rows;
  };
  return {
    run: (q, ...p) => sql.run(q, ...p),
    batch: (s) => sql.batch(s),
    first: async <T>(q: string, ...p: unknown[]) => hook(await sql.first<T>(q, ...p), q),
    all: async <T>(q: string, ...p: unknown[]) => hook(await sql.all<T>(q, ...p), q),
  };
}
const CASE_READ = "FROM fairplay_cases WHERE user_id = ?";
/**
 * `sql`, whose batches naming one of `ids` (each one's erase) throw, as a D1 limit on a very long history might. `lost`: the batch is
 * applied first, and only its answer is lost.
 */
function erasesFail(sql: Sql, ids: Set<string>, lost = false): Sql {
  return {
    run: (q, ...p) => sql.run(q, ...p),
    first: (q, ...p) => sql.first(q, ...p),
    all: (q, ...p) => sql.all(q, ...p),
    batch: async (s) => {
      if (!s.some((x) => x.params.some((v) => typeof v === "string" && ids.has(v)))) return sql.batch(s);
      if (lost) await sql.batch(s);
      throw new Error("D1_ERROR: too many SQL variables");
    },
  };
}
const marks = (sql: Sql) => sql.all<{ user_id: string; by: string; action: string; op_id: string }>("SELECT user_id, by, action, op_id FROM payments_log WHERE action = 'erase failed' ORDER BY user_id");

describe("a closed account is erased once its 90 days pass (the Worker's schedule)", () => {
  it("day 90 to the millisecond, where Reopen stops: erased as Delete account erases it; the moment before, kept and Reopen still works", async () => {
    const { sql } = await world();
    const wes = await closed(sql, "wes@example.com");
    const forgot: string[] = [];
    const forget = async (id: string) => void forgot.push(id);
    // The moment before: kept (Reopen's window is still open).
    expect(await eraseClosed(sql, T0 + KEEP - 1, forget)).toEqual({ erased: 0, failed: 0 });
    expect(await exists(sql, wes.id)).toBe(true);
    // Day 90 exactly: Reopen is refused (its write's own guard), and the schedule erases it.
    expect(await reopen(sql, ERIC, wes.id, T0 + KEEP)).toBe(PAY_LINES.pastKeep(T0, 90));
    expect(await eraseClosed(sql, T0 + KEEP, forget)).toEqual({ erased: 1, failed: 0 });
    // Nothing anywhere names the account: as Delete account leaves it.
    expect(await rowsNaming(sql, wes.id)).toEqual([]);
    expect(forgot).toEqual([wes.id]);
    // Its sales records stay, as the shared deleted account's, without their ledger ref, their days only.
    const kept = await sql.all<{ user_id: string; ref: string | null; status: string }>("SELECT user_id, ref, status FROM purchases WHERE session_id LIKE 'cs_test_wes_%' ORDER BY session_id");
    expect(kept).toEqual([
      { user_id: "deleted", ref: null, status: "disputed" },
      { user_id: "deleted", ref: null, status: "disputed" },
    ]);
    expect(await sql.all("SELECT user_id, comment FROM refunds WHERE session_id LIKE 'cs_test_wes_%'")).toEqual([
      { user_id: "deleted", comment: null },
      { user_id: "deleted", comment: null },
    ]);
    // The erase logged by the schedule, as the deleted account's, with only its day.
    expect(await logRows(sql, "erase")).toEqual([{ at: dayStart(T0 + KEEP), by: "schedule", user_id: "deleted", action: "erase", detail: "90 days after its closing: erased as Delete account erases it" }]);
    // Run again: nothing more.
    expect(await eraseClosed(sql, T0 + KEEP + DAY, forget)).toEqual({ erased: 0, failed: 0 });
    expect(await logRows(sql, "erase")).toHaveLength(1);
  });

  it("the same as Delete account: the tables it leaves match a twin account deleted by its player", async () => {
    const { sql } = await world();
    const a = await closed(sql, "ann@example.com");
    const b = await closed(sql, "bob@example.com");
    const shape = async () =>
      Object.fromEntries(
        await Promise.all(
          (await sql.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")).map(
            async ({ name }) => [name, (await sql.first<{ n: number }>(`SELECT COUNT(*) AS n FROM "${name}"`))!.n] as const,
          ),
        ),
      );
    const before = await shape();
    // The player's own Delete account on one, the schedule's erase on the other: each takes the same rows away.
    const user = (await sql.first<User>("SELECT id, name, icon, email, google_sub, created_at, pawn_color, resident FROM users WHERE id = ?", b.id))!;
    await deleteAccount(sql, user, T0 + KEEP);
    const afterDelete = await shape();
    expect(await eraseClosed(sql, T0 + KEEP)).toEqual({ erased: 1, failed: 0 });
    const afterErase = await shape();
    const change = (x: Record<string, number>, y: Record<string, number>) => Object.fromEntries(Object.keys(y).map((k) => [k, y[k]! - x[k]!]).filter(([, d]) => d !== 0));
    // (The erase's own log row is the one difference.)
    expect(change(afterDelete, afterErase)).toEqual({ ...change(before, afterDelete), payments_log: 1 });
    expect(await rowsNaming(sql, a.id)).toEqual([]);
  });

  it("idempotent: two runs at once erase it once, with one log row", async () => {
    const { sql } = await world();
    const cy = await closed(sql, "cy@example.com");
    const runs = await Promise.all([eraseClosed(sql, T0 + KEEP), eraseClosed(sql, T0 + KEEP)]);
    expect(runs.reduce((n, r) => n + r.erased, 0)).toBe(1);
    expect(runs.reduce((n, r) => n + r.failed, 0)).toBe(0);
    expect(await exists(sql, cy.id)).toBe(false);
    expect(await logRows(sql, "erase")).toHaveLength(1);
  });

  it("reopened between the run's read and its batch (a Reopen whose clock read just before the 90 days): refused, nothing changes", async () => {
    const { sql } = await world();
    const di = await closed(sql, "di@example.com");
    // (The Reopen's write lands after the run read the account as due: its own guard passed on its own clock.)
    const racy = afterRead(sql, CASE_READ, () => sql.run("UPDATE users SET closed_at = NULL, closed_reason = NULL WHERE id = ?", di.id));
    expect(await eraseClosed(racy, T0 + KEEP)).toEqual({ erased: 0, failed: 0 });
    expect(await exists(sql, di.id)).toBe(true);
    expect(await sql.first("SELECT COUNT(*) AS n FROM purchases WHERE user_id = ?", di.id)).toEqual({ n: 2 });
    expect(await logRows(sql, "erase")).toEqual([]);
  });

  it("banned too: fair play's file stays while the ban stands, its log naming the schedule; a ban landing mid-erase is read again", async () => {
    const { sql } = await world();
    const ed = await closed(sql, "ed@example.com");
    expect(await decide(sql, ed.id, "ban", ERIC, "engine moves, 2 matches", T0 + DAY)).toEqual({ ok: true, status: "banned" });
    // Another, banned between the run's read of its case and its batch: the batch is refused, read again, and the file kept.
    const fay = await closed(sql, "fay@example.com", T0 + 1);
    const racy = afterRead(sql, CASE_READ, () => decide(sql, fay.id, "ban", ERIC, "engine moves, 3 matches", T0 + 2 * DAY));
    expect(await eraseClosed(sql, T0 + KEEP)).toEqual({ erased: 1, failed: 0 });
    expect(await eraseClosed(racy, T0 + KEEP + 1)).toEqual({ erased: 1, failed: 0 });
    for (const u of [ed, fay]) {
      expect(await exists(sql, u.id)).toBe(false);
      expect((await sql.first<{ status: string }>("SELECT status FROM fairplay_cases WHERE user_id = ?", u.id))?.status).toBe("banned");
      expect(await sql.all("SELECT kind FROM fairplay_identities WHERE user_id = ?", u.id)).toEqual([{ kind: "email" }]);
      expect(await sql.all("SELECT by, reason FROM fairplay_log WHERE user_id = ? AND action = 'account deleted'", u.id)).toEqual([
        { by: "schedule", reason: "erased 90 days after it was closed; its case, log, hashed identities and device markers are kept" },
      ]);
    }
  });

  it("at most PAYMENTS.closed.erasePerRun a run, the oldest closing first", async () => {
    const { sql } = await world();
    const per = PAYMENTS.closed.erasePerRun;
    const users = [];
    for (let i = 0; i < per + 2; i++) users.push(await closed(sql, `p${i}@example.com`, T0 + (per + 2 - i) * 1000));
    const now = T0 + KEEP + DAY;
    expect(await eraseClosed(sql, now)).toEqual({ erased: per, failed: 0 });
    // The two closed first (the last two made) and three more went; two of the newest are left.
    const left = await sql.all<{ id: string }>("SELECT id FROM users WHERE closed_at IS NOT NULL ORDER BY closed_at");
    expect(left.map((r) => r.id)).toEqual([users[1]!.id, users[0]!.id]);
    expect(await eraseClosed(sql, now)).toEqual({ erased: 2, failed: 0 });
  });

  it("every person's due account before any resident's, however long ago those closed and though its own erase failed before", async () => {
    const { sql } = await world();
    const per = PAYMENTS.closed.erasePerRun;
    const residents = [];
    for (let i = 0; i < per + 1; i++) {
      const u = await closed(sql, `r${i}@resident.hunchess`, T0 + i);
      await sql.run("UPDATE users SET resident = 1, closed_reason = 'retired' WHERE id = ?", u.id);
      residents.push(u);
    }
    // (Closed for its player's age, due the day the residents are.)
    const now = T0 + KEEP + DAY;
    const kid = await closed(sql, "kid@example.com", now - PLAYER_AGE.closedDays * DAY);
    await sql.run("UPDATE users SET closed_reason = 'under 13' WHERE id = ?", kid.id);
    expect(await eraseClosed(erasesFail(sql, new Set([kid.id])), now)).toEqual({ erased: per - 1, failed: 1 });
    expect(await exists(sql, kid.id)).toBe(true);
    // (Marked as failed, it still goes first.)
    const again = [];
    for (let i = 0; i < per; i++) {
      const u = await closed(sql, `q${i}@resident.hunchess`, T0);
      await sql.run("UPDATE users SET resident = 1, closed_reason = 'retired' WHERE id = ?", u.id);
      again.push(u);
    }
    expect(await eraseClosed(sql, now + 1)).toEqual({ erased: per, failed: 0 });
    expect(await exists(sql, kid.id)).toBe(false);
    expect((await Promise.all([...residents, ...again].map((u) => exists(sql, u.id)))).filter(Boolean)).toHaveLength(3);
  });

  it("erases that keep failing never hold up the rest: each failure is passed to `failed`, marked, and tried after every other one due (the review of #1154, S2)", async () => {
    const { sql } = await world();
    const per = PAYMENTS.closed.erasePerRun;
    // As many accounts as a run erases, closed first, whose erase always fails; then two more, closed later.
    const stuck = [];
    for (let i = 0; i < per; i++) stuck.push(await closed(sql, `s${i}@example.com`, T0 + i * 1000));
    const later = [await closed(sql, "la@example.com", T0 + DAY), await closed(sql, "lb@example.com", T0 + DAY + 1)];
    const broken = erasesFail(sql, new Set(stuck.map((u) => u.id)));
    const errors: unknown[] = [];
    const now = T0 + KEEP + 2 * DAY;
    // The first run tries the oldest: each fails twice (read again once), is counted, passed to `failed` and marked.
    expect(await eraseClosed(broken, now, undefined, (e) => errors.push(e))).toEqual({ erased: 0, failed: per });
    expect(errors.map(String)).toEqual(Array(per).fill("Error: D1_ERROR: too many SQL variables"));
    expect(await marks(sql)).toEqual(stuck.map((u) => ({ user_id: u.id, by: "schedule", action: "erase failed", op_id: `erasefail:${u.id}` })).sort((a, b) => (a.user_id < b.user_id ? -1 : 1)));
    // The next run: the two never tried go first, then the failed ones again (one mark each, moved to this run).
    expect(await eraseClosed(broken, now + 15 * 60_000)).toEqual({ erased: 2, failed: per - 2 });
    for (const u of later) expect(await exists(sql, u.id)).toBe(false);
    expect(await marks(sql)).toHaveLength(per);
    const at = await sql.all<{ user_id: string; at: number }>("SELECT user_id, at FROM payments_log WHERE action = 'erase failed' ORDER BY at, user_id");
    expect(at.filter((r) => r.at === now + 15 * 60_000).map((r) => r.user_id).sort()).toEqual(stuck.slice(0, per - 2).map((u) => u.id).sort());
    // Fixed: each erased in turn; its mark becomes the deleted account's, its day only, like its other log rows.
    expect(await eraseClosed(sql, now + 30 * 60_000)).toEqual({ erased: per, failed: 0 });
    expect(await marks(sql)).toEqual(Array(per).fill({ user_id: "deleted", by: "schedule", action: "erase failed", op_id: null }));
    for (const u of stuck) expect(await rowsNaming(sql, u.id)).toEqual([]);
  });

  it("an erase whose answer is lost (D1 applied it): the live hub forgets the account anyway; nothing is counted twice or marked (the review of #1154, nit 3)", async () => {
    const { sql } = await world();
    const gil = await closed(sql, "gil@example.com");
    const forgot: string[] = [];
    expect(await eraseClosed(erasesFail(sql, new Set([gil.id]), true), T0 + KEEP, async (id) => void forgot.push(id))).toEqual({ erased: 0, failed: 0 });
    expect(await exists(sql, gil.id)).toBe(false);
    expect(forgot).toEqual([gil.id]);
    expect(await logRows(sql, "erase")).toHaveLength(1);
    expect(await marks(sql)).toEqual([]);
  });

  it("wired in: the Worker's 15-minute schedule erases a closed account past its 90 days and leaves a younger one", async () => {
    vi.useFakeTimers();
    const { default: worker } = await import("../src/index.ts");
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql, d1);
    const now = Date.now();
    const old = await signedIn(sql, "old@example.com", now - KEEP - DAY);
    const young = await signedIn(sql, "young@example.com", now - KEEP - DAY);
    await sql.run("UPDATE users SET closed_at = ?, closed_reason = 'chargebacks' WHERE id = ?", now - KEEP - 1, old.id);
    await sql.run("UPDATE users SET closed_at = ?, closed_reason = 'chargebacks' WHERE id = ?", now - KEEP + DAY, young.id);
    const pending: Promise<unknown>[] = [];
    const ctx = { waitUntil: (p: Promise<unknown>) => void pending.push(p), passThroughOnException() {} } as unknown as ExecutionContext;
    const ASSETS = { fetch: async () => new Response("{}") } as unknown as Fetcher;
    const quiet = [vi.spyOn(console, "log").mockImplementation(() => undefined), vi.spyOn(console, "error").mockImplementation(() => undefined)];
    await worker.scheduled({ scheduledTime: now } as ScheduledController, { DB: d1, ASSETS, ENGINE: {} } as never, ctx);
    while (pending.length) {
      let done = false;
      void pending.shift()!.finally(() => (done = true));
      while (!done) await vi.advanceTimersByTimeAsync(1_000);
    }
    for (const q of quiet) q.mockRestore();
    expect(await exists(sql, old.id)).toBe(false);
    expect(await exists(sql, young.id)).toBe(true);
  });
});

describe("Download and Erase for a closed or banned account (the Payments tab and fair play's case page)", () => {
  async function site() {
    const w = await world();
    const eric = await signedIn(w.sql, "eric@example.com");
    const env = { DB: w.d1, ADMIN_EMAILS: "Eric@Example.com", FAIRPLAY_REVIEW_TOKEN: "test-review-token-0123456789" };
    const cookie = async (u: User) => `hc_session=${await createSession(w.sql, u.id, Date.now())}`;
    const call = (path: string, init: RequestInit & { cookie?: string } = {}) =>
      handlePaymentsAdmin(new Request(`https://hunchess.test${path}`, { ...init, headers: { ...(init.cookie ? { cookie: init.cookie } : {}), ...(init.headers ?? {}) } }), env);
    const post = (id: string, fields: Record<string, string>, c: string, origin = "https://hunchess.test") =>
      call(`/admin/payments/account/${id}`, { method: "POST", body: new URLSearchParams(fields), cookie: c, headers: { origin, "content-type": "application/x-www-form-urlencoded" } });
    const casePage = async (id: string, c: string) => (await handleAdmin(new Request(`https://hunchess.test/admin/fairplay/case/${id}`, { headers: { cookie: c } }), env))!;
    return { ...w, eric, env, call, post, casePage, ericCookie: await cookie(eric), cookie };
  }
  const noteOf = (r: Response) => new URL(r.headers.get("location")!).searchParams.get("note");
  const pathOf = (r: Response) => new URL(r.headers.get("location")!).pathname;

  it("shown beside Reopen on every account: greyed with why for an open one and a deleted one, live for a closed one, each asked first", async () => {
    const w = await site();
    const now = Date.now();
    const open = await signedIn(w.sql, "open@example.com", now);
    const shut = await closed(w.sql, "shut@example.com", now - DAY);
    const page = async (id: string) => (await (await w.call(`/admin/payments/account/${id}`, { cookie: w.ericCookie }))!.text()).replace(/\n/g, "");
    const openHtml = await page(open.id);
    expect(openHtml).toContain(`<button class="" disabled>Download data</button><span class="muted">${esc(PAY_LINES.dataOpen)}</span>`);
    expect(openHtml).toContain(`<button class="ban" disabled>Erase</button><span class="muted">${esc(PAY_LINES.dataOpen)}</span>`);
    // (After Reopen, in the Actions card.)
    expect(openHtml.indexOf("Download data")).toBeGreaterThan(openHtml.indexOf(">Reopen<"));
    const shutHtml = await page(shut.id);
    expect(shutHtml).toContain(
      `data-confirm="${esc("Download everything kept about shut? It's the file Download my data gives. Support emails it only to the account's verified owner. The download is logged with your name.")}"><input type="hidden" name="action" value="download"><input type="hidden" name="from" value="payments"><button class="">Download data</button>`,
    );
    expect(shutHtml).toContain(
      `data-confirm="${esc("Erase shut's account now? Everything is erased as Delete account erases it, and it can't be reopened. Sales records stay, naming nobody.")}"><input type="hidden" name="action" value="erase"><input type="hidden" name="from" value="payments"><button class="ban">Erase</button>`,
    );
    // A deleted account's kept sale: greyed, as there's nothing of it left.
    const sale = await buy(w.sql, await signedIn(w.sql, "gone@example.com", now), 200, "cs_test_gone_1", now);
    const gone = (await w.sql.first<{ id: string }>("SELECT id FROM users WHERE email = 'gone@example.com'"))!;
    await deleteAccount(w.sql, (await w.sql.first<User>("SELECT id, name, icon, email, google_sub, created_at, pawn_color, resident FROM users WHERE id = ?", gone.id))!, now);
    const keptHtml = (await (await w.call(`/admin/payments/account/deleted?order=${sale}`, { cookie: w.ericCookie }))!.text()).replace(/\n/g, "");
    expect(keptHtml).toContain(`<button class="ban" disabled>Erase</button><span class="muted">${esc(PAY_LINES.dataGone)}</span>`);
  });

  it("Download: the file Download my data gives, logged with the admin; an open account's refused with why, nothing logged", async () => {
    const w = await site();
    const now = Date.now();
    const shut = await closed(w.sql, "shut@example.com", now - DAY);
    const open = await signedIn(w.sql, "open@example.com", now);
    const r = (await w.post(shut.id, { action: "download", from: "payments" }, w.ericCookie))!;
    expect(r.status).toBe(200);
    expect(r.headers.get("content-disposition")).toBe(`attachment; filename="hunchess-data-${shut.id}-${dayOf(now)}.json"`);
    const file = (await r.json()) as Record<string, unknown>;
    const mine = await accountDownload(w.sql, (await w.sql.first<User>("SELECT id, name, icon, email, google_sub, created_at, pawn_color, resident FROM users WHERE id = ?", shut.id))!, now);
    // The same file as the player's own (its every part), with its account and purchases, and this download in the admins' log.
    expect(Object.keys(file)).toEqual(Object.keys(mine));
    expect(file.account).toMatchObject({ id: shut.id, email: "shut@example.com", chargebacks: 2, closed_reason: "chargebacks" });
    expect((file.purchases as { purchases: unknown[] }).purchases).toHaveLength(2);
    expect(await logRows(w.sql, "download")).toEqual([{ at: expect.any(Number), by: ERIC, user_id: shut.id, action: "download", detail: `the account's data (closed ${dayOf(now - DAY)}), for its owner` }]);
    // An open account: back to its page with why; nothing logged.
    const no = (await w.post(open.id, { action: "download", from: "payments" }, w.ericCookie))!;
    expect(no.status).toBe(303);
    expect([pathOf(no), noteOf(no)]).toEqual([`/admin/payments/account/${open.id}`, PAY_LINES.dataOpen]);
    expect(await logRows(w.sql, "download")).toHaveLength(1);
  });

  it("Erase a closed account at once (within its 90 days): erased as Delete account erases it, logged with the admin, the list says so", async () => {
    const w = await site();
    const now = Date.now();
    const shut = await closed(w.sql, "shut@example.com", now - DAY);
    const r = (await w.post(shut.id, { action: "erase", from: "payments" }, w.ericCookie))!;
    expect(r.status).toBe(303);
    // (The note leaves the name out: it's in the address, so the browser's history and the request logs.)
    expect([pathOf(r), noteOf(r)]).toEqual(["/admin/payments", "Erased the account, as Delete account erases it. Its sales records stay, naming nobody."]);
    expect(await rowsNaming(w.sql, shut.id)).toEqual([]);
    expect(await logRows(w.sql, "erase")).toEqual([
      { at: dayStart(now), by: ERIC, user_id: "deleted", action: "erase", detail: `closed ${dayOf(now - DAY)} (chargebacks): erased at once, as Delete account erases it` },
    ]);
    // Pressed again: nothing left to erase; back to the list with why.
    const again = (await w.post(shut.id, { action: "erase", from: "payments" }, w.ericCookie))!;
    expect([pathOf(again), noteOf(again)]).toEqual(["/admin/payments", PAY_LINES.dataGone]);
    expect(await logRows(w.sql, "erase")).toHaveLength(1);
  });

  it("Erase a banned account from fair play's case page: fair play's file stays while the ban stands, its log names the admin; back to the case", async () => {
    const w = await site();
    const now = Date.now();
    const cat = await signedIn(w.sql, "cat@example.com", now);
    expect(await decide(w.sql, cat.id, "ban", ERIC, "engine moves, 2 matches", now)).toEqual({ ok: true, status: "banned" });
    // The case page has the card, live (banned), posting to the Payments tab's route and back.
    const before = (await (await w.casePage(cat.id, w.ericCookie)).text()).replace(/\n/g, "");
    expect(before).toContain("<h2>Account data</h2>");
    expect(before).toContain(
      `<form class="row" method="post" action="/admin/payments/account/${cat.id}" data-confirm="${esc("Erase cat's account now? Everything is erased as Delete account erases it. Sales records stay, naming nobody. Fair play's file on it stays while the ban stands.")}"><input type="hidden" name="action" value="erase"><input type="hidden" name="from" value="fairplay"><button class="ban">Erase</button>`,
    );
    const r = (await w.post(cat.id, { action: "erase", from: "fairplay" }, w.ericCookie))!;
    expect([pathOf(r), noteOf(r)]).toEqual([
      `/admin/fairplay/case/${cat.id}`,
      "Erased the account, as Delete account erases it. Its sales records stay, naming nobody. Fair play's file on it stays (its case, log, hashed identities and device markers).",
    ]);
    expect(await exists(w.sql, cat.id)).toBe(false);
    expect((await w.sql.first<{ status: string }>("SELECT status FROM fairplay_cases WHERE user_id = ?", cat.id))?.status).toBe("banned");
    expect(await w.sql.all("SELECT by, reason FROM fairplay_log WHERE user_id = ? AND action = 'account deleted'", cat.id)).toEqual([
      { by: ERIC, reason: "an admin erased the account; its case, log, hashed identities and device markers are kept" },
    ]);
    expect(await logRows(w.sql, "erase")).toEqual([{ at: dayStart(now), by: ERIC, user_id: "deleted", action: "erase", detail: "banned: erased at once, as Delete account erases it" }]);
    // The case page now: the account deleted, its card greyed.
    const after = (await (await w.casePage(cat.id, w.ericCookie)).text()).replace(/\n/g, "");
    expect(after).toContain("the account was deleted; its fair-play file is kept");
    expect(after).toContain(`<button class="ban" disabled>Erase</button><span class="muted">${esc(PAY_LINES.dataGone)}</span>`);
  });

  it("refused when the account changed meanwhile (reopened, or the ban lifted), and for anyone but an admin or from another site", async () => {
    const w = await site();
    const now = Date.now();
    const dee = await closed(w.sql, "dee@example.com", now - DAY);
    const racy = afterRead(w.sql, CASE_READ, () => reopen(w.sql, "admin:other@example.com", dee.id, now));
    expect(await eraseAccount(racy, ERIC, dee.id, now)).toEqual({ erased: false, keptFairPlay: false, message: PAY_LINES.eraseChanged });
    expect(await exists(w.sql, dee.id)).toBe(true);
    expect(await logRows(w.sql, "erase")).toEqual([]);
    // A player's POST: not found; another site's: refused. Nothing erased either way.
    const eve = await closed(w.sql, "eve@example.com", now - DAY);
    const pat = await signedIn(w.sql, "pat@example.com", now);
    expect((await w.post(eve.id, { action: "erase" }, await w.cookie(pat)))!.status).toBe(404);
    // (A change from another site is refused before any route, by index.ts's one Origin check: accounts-audit.test.ts, Dec 3.)
    expect((await w.post(eve.id, { action: "download" }, await w.cookie(pat)))!.status).toBe(404);
    expect(await exists(w.sql, eve.id)).toBe(true);
    expect(await logRows(w.sql, "download")).toEqual([]);
  });
});

describe("an admin's Erase refused twice, or its answer lost (the review of #1154, nits 3 and 4)", () => {
  it("refused twice while still closed: no error page, it says it failed and nothing changed; a lost answer: the live hub forgets it anyway", async () => {
    const { sql } = await world();
    const now = Date.now();
    const fin = await closed(sql, "fin@example.com", now - DAY);
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await eraseAccount(erasesFail(sql, new Set([fin.id])), ERIC, fin.id, now)).toEqual({ erased: false, keptFairPlay: false, message: PAY_LINES.eraseFailed });
    expect(logged.mock.calls.map((c) => String(c[0]))).toEqual(["admin erase: refused twice, the account still closed or banned (Error: D1_ERROR: too many SQL variables)"]);
    logged.mockRestore();
    expect(await exists(sql, fin.id)).toBe(true);
    expect(await logRows(sql, "erase")).toEqual([]);
    // D1 applied the batch but its answer was lost: the next read finds it gone, so the live hub forgets it.
    const forgot: string[] = [];
    expect(await eraseAccount(erasesFail(sql, new Set([fin.id]), true), ERIC, fin.id, now, async (id) => void forgot.push(id))).toEqual({ erased: false, keptFairPlay: false, message: PAY_LINES.dataGone });
    expect(await exists(sql, fin.id)).toBe(false);
    expect(forgot).toEqual([fin.id]);
  });
});

describe("others see a closed account as a deleted one (the design's words): profiles, friends, leaderboards, match history", () => {
  /** Two players, Ann and the soon-closed Bo, who know each other every way: friends, a request each way, an invite, a block, a ranked game. */
  async function pair() {
    const w = await world();
    const ann = await signedIn(w.sql, "ann@example.com");
    const bo = await closedLater(w.sql, "bo@example.com");
    const cy = await signedIn(w.sql, "cy@example.com");
    const du = await signedIn(w.sql, "du@example.com");
    const ed = await signedIn(w.sql, "ed@example.com");
    // Ann and Bo friends (each asked the other); Bo asked Cy and invited her to a lobby; Ed asked Bo; Du blocked Bo.
    expect(await sendRequest(w.sql, ann.id, bo.id, false, T0)).toMatchObject({ ok: true });
    expect(await sendRequest(w.sql, bo.id, ann.id, false, T0 + 1)).toMatchObject({ ok: true });
    expect(await sendRequest(w.sql, bo.id, cy.id, false, T0 + 2)).toMatchObject({ ok: true });
    expect(await sendRequest(w.sql, ed.id, bo.id, false, T0 + 3)).toMatchObject({ ok: true });
    await w.sql.run("INSERT INTO invites (from_id, to_id, kind, code, at, expires_at) VALUES (?, ?, 'crowd', 'ABCDE', ?, ?)", bo.id, cy.id, T0, T0 + 30 * DAY);
    expect(await block(w.sql, du.id, bo.id, T0 + 5)).toMatchObject({ ok: true });
    // Ranked: both on the ladder, and a game between them.
    for (const [u, ladder] of [
      [ann, 1500],
      [bo, 1600],
    ] as const)
      await w.sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder) VALUES (?, 1500, 80, ?, 5, 5, 0, ?)", u.id, RANKED_1V1.placements.games + 5, ladder);
    await w.sql.run(
      "INSERT INTO ranked_1v1_games (id, white_id, black_id, control, result, reason, moves, times, started_at, ended_at, nonce, white_points, black_points) VALUES ('g1', ?, ?, '5+0', '1-0', 'mate', '', '', ?, ?, 'n', 12, -12)",
      ann.id,
      bo.id,
      T0,
      T0 + 60_000,
    );
    // A Battle Tower party climb: Ann and Bo, one floor begun together (each holds a copy naming the other).
    const read = await preparePartyFloor(w.sql, [ann.id, bo.id], T0, { pool: towerPool(), seed: 777 });
    if (!read.ok) throw new Error(`refused: ${JSON.stringify(read)}`);
    expect(await commitPartyFloor(w.sql, read.prep, { id: "f00000000000000001", startedAt: T0, lobby: "ROOMA" }, T0, new Set())).toBe(true);
    // Ratings for the profile's "Top N%" (shown from FRONT_DOOR.percentileMinPlayers, 10, with Bo left out too): Bo and Cy above Ann, eight below.
    const rated = [ann, bo, cy, du, ed];
    for (let i = 0; i < 6; i++) rated.push(await signedIn(w.sql, `x${i}@example.com`));
    for (const [i, u] of rated.entries()) await w.sql.run("UPDATE users SET rating = ? WHERE id = ?", [1500, 1600, 1550][i] ?? 1000, u.id);
    forgetLadderTops();
    forgetTopPlaces();
    return { ...w, ann, bo, cy, du, ed };
  }
  /** A signed-in account that will be closed (its two chargebacks come later: closeNow). */
  const closedLater = (sql: Sql, email: string) => signedIn(sql, email, T0 - 10);
  /** Closed now, as the 2nd chargeback closes it (the columns PR 9's batch sets). */
  const closeNow = (sql: Sql, id: string) => sql.run("UPDATE users SET chargebacks = 2, closed_at = ?, closed_reason = 'chargebacks' WHERE id = ?", T0 + DAY, id);
  /** Everything Ann, Cy and Du see of the others. */
  async function seen(w: Awaited<ReturnType<typeof pair>>) {
    forgetLadderTops();
    forgetTopPlaces();
    const strip = (f: Awaited<ReturnType<typeof friendsState>>) => ({ friends: f.friends.map((x) => x.name), requests: f.requests.map((x) => x.name), sent: f.sent.map((x) => x.name), invites: f.invites.map((x) => x.name), blocked: f.blocked.map((x) => x.name) });
    return {
      profile: (await publicProfile(w.sql, w.bo.id, T0 + 2 * DAY))?.name ?? null,
      ann: strip(await friendsState(w.sql, w.ann.id, T0 + 2 * DAY)),
      annOnline: Object.keys(await friendsOnline(w.sql, w.ann.id, T0 + 2 * DAY)),
      cy: strip(await friendsState(w.sql, w.cy.id, T0 + 2 * DAY)),
      du: strip(await friendsState(w.sql, w.du.id, T0 + 2 * DAY)),
      ed: strip(await friendsState(w.sql, w.ed.id, T0 + 2 * DAY)),
      search: (await searchPlayers(w.sql, w.cy.id, "bo", false)).map((p) => p.name),
      ladder: (await ladderTop(w.sql)).rows.map((r) => [r.name, r.place]),
      total: (await ladderTop(w.sql)).total,
      annGames: (await rankedSummary(w.sql, w.ann.id)).recent.map((g) => g.opponent),
      annDownload: ((await rankedDownload(w.sql, w.ann.id)) as { games: { opponent: string | null }[] }).games.map((g) => g.opponent),
      annTower: (await towerState(w.sql, w.ann.id, towerPool())).runs.party?.mates ?? null,
      annTop: (await publicProfile(w.sql, w.ann.id, T0 + 2 * DAY))?.topPercent ?? null,
    };
  }
  /** Each row naming Bo in the others' "Download my data" (friends, requests, blocks, invites): its name, by whose download and list. */
  async function boInDownloads(w: Awaited<ReturnType<typeof pair>>) {
    const out: Record<string, (string | null)[]> = {};
    for (const [who, u] of [["ann", w.ann], ["cy", w.cy], ["du", w.du], ["ed", w.ed]] as const) {
      const me = (await w.sql.first<User>("SELECT id, name, icon, email, google_sub, created_at, pawn_color, resident FROM users WHERE id = ?", u.id))!;
      const lists = (await accountDownload(w.sql, me, T0 + 2 * DAY)).friends as Record<string, { id?: string; name?: string | null }[]>;
      for (const [k, rows] of Object.entries(lists)) for (const r of rows) if (r.id === w.bo.id) (out[`${who}.${k}`] ??= []).push(r.name ?? null);
    }
    return out;
  }

  it("closed: everything a deleted account shows (no profile, out of every list and the search, off the ladder, 'Deleted account' in games); reopened: back", async () => {
    const w = await pair();
    const open = await seen(w);
    expect(open).toMatchObject({
      profile: "bo",
      ann: { friends: ["bo"], requests: [], sent: [] },
      annOnline: [w.bo.id],
      cy: { requests: ["bo"], invites: ["bo"] },
      du: { blocked: ["bo"] },
      ed: { sent: ["bo"] },
      search: ["bo"],
      ladder: [
        ["bo", 1],
        ["ann", 2],
      ],
      total: 2,
      annGames: [{ id: w.bo.id, name: "bo", look: {} }],
      annDownload: ["bo"],
      annTower: [{ uid: w.bo.id, name: "bo" }],
      annTop: topPercent(3, 11),
    });
    const named = { "ann.friends": ["bo"], "cy.requestsReceived": ["bo"], "cy.invitesReceived": ["bo"], "du.blocked": ["bo"], "ed.requestsSent": ["bo"] };
    expect(await boInDownloads(w)).toEqual(named);
    // Closed: as a deleted account would be. (A deleted Bo: its twin below.)
    await closeNow(w.sql, w.bo.id);
    const closedView = await seen(w);
    const gone = {
      profile: null,
      ann: { friends: [], requests: [], sent: [], invites: [], blocked: [] },
      annOnline: [],
      cy: { friends: [], requests: [], sent: [], invites: [], blocked: [] },
      du: { friends: [], requests: [], sent: [], invites: [], blocked: [] },
      ed: { friends: [], requests: [], sent: [], invites: [], blocked: [] },
      search: [],
      ladder: [["ann", 1]],
      total: 1,
      annGames: [{ id: "deleted", name: "Deleted account", look: null }],
      annDownload: [null],
      // (The Tower's party copy still holds Bo's id, for a Reopen; GET names no mate it can't find: the review of #1154, S1.)
      annTower: [],
      annTop: topPercent(2, 10),
    };
    expect(closedView).toEqual(gone);
    // The others' downloads keep their rows (still kept), without the closed account's name, as ranked's games give it (nit 5).
    expect(await boInDownloads(w)).toEqual(Object.fromEntries(Object.entries(named).map(([k, v]) => [k, v.map(() => null)])));
    // Nothing reaches it: a friend request, an invite or a block, each as to an account that's gone.
    expect(await sendRequest(w.sql, w.du.id, w.bo.id, false, T0 + 2 * DAY)).toEqual({ ok: false, message: FRIEND_TEXT.noPlayer, status: 404 });
    expect(await sendInvite(w.sql, w.ann.id, w.bo.id, "crowd", "FGHJK", false, T0 + 2 * DAY)).toMatchObject({ ok: false });
    expect(await block(w.sql, w.ann.id, w.bo.id, T0 + 2 * DAY)).toEqual({ ok: false, message: FRIEND_TEXT.noPlayer, status: 404 });
    // The same as when the account is deleted for real: the views match.
    const user = (await w.sql.first<User>("SELECT id, name, icon, email, google_sub, created_at, pawn_color, resident FROM users WHERE id = ?", w.bo.id))!;
    await reopen(w.sql, ERIC, w.bo.id, T0 + 2 * DAY);
    const reopened = await seen(w);
    expect(reopened).toEqual(open);
    expect(await boInDownloads(w)).toEqual(named);
    await deleteAccount(w.sql, user, T0 + 2 * DAY);
    expect(await seen(w)).toEqual(gone);
    expect(await boInDownloads(w)).toEqual({});
  });
});

describe("a closed account's email can't buy again (Eric, Dec 2; docs/decisions/2026-12-02-closed-email-cant-buy.md)", () => {
  const YEARS = PAYMENTS.closed.barYears * 365 * DAY;
  /** A new account signed in with `kind` (no band answered: the question is asked only of an account that could buy). */
  const fresh = async (sql: Sql, kind: "email" | "google", value: string, now: number, extra: { email?: string | null } = {}) =>
    signInWithIdentity(sql, (await createGuest(sql, now, "new")).user, kind, value, extra, now);
  const kept = (sql: Sql) => sql.all<Record<string, unknown>>("SELECT * FROM closed_identities ORDER BY kind");

  it("the schedule's erase keeps the email hashed with no account: a new account with it (any spelling of it) sees the hold's line and can't check out; another email can; gone after barYears", async () => {
    const { sql } = await world();
    const wes = await closed(sql, "wesley@gmail.com");
    // Kept from the closing (its 90 days are barred too: the next test), at the closing's time.
    expect(await kept(sql)).toMatchObject([{ kind: "email", at: T0 }]);
    const at = T0 + KEEP;
    expect(await eraseClosed(sql, at)).toEqual({ erased: 1, failed: 0 });
    // Only the hash and when (the erase's, refreshed): no account, no address.
    const rows = await kept(sql);
    expect(rows.map((r) => Object.keys(r).sort())).toEqual([["at", "hash", "kind"]]);
    expect(rows[0]).toMatchObject({ kind: "email", at });
    expect(JSON.stringify(rows)).not.toMatch(/wes|gmail|@/);
    expect(await rowsNaming(sql, wes.id)).toEqual([]);
    // Signs up again with the same address, written another way (Gmail's dots and a +tag, capitals): can't buy, with no reason or date.
    const later = at + DAY;
    const again = await fresh(sql, "email", "Wes.Ley+again@GMail.com", later);
    const status = await buyStatus(sql, again.id, "US", later);
    expect(status).toMatchObject({ line: BUY_LINES.held, askBand: false, held: true, leftCents: null });
    expect(status.packs.every((p) => p.line === BUY_LINES.held)).toBe(true);
    expect(await answerBand(sql, again.id, "18+", "US", later)).toEqual({ ok: false, message: BUY_LINES.held });
    expect(await recordCheckout(sql, again, pack(200).id, "cs_test_again_1", later, "US", false)).toEqual({ ok: false, message: BUY_LINES.held });
    expect(await sql.all("SELECT session_id FROM purchases WHERE user_id = ?", again.id)).toEqual([]);
    // Its own download says so (never which account it was).
    expect(((await accountDownload(sql, again, later)).purchases as { closedAccountBefore: boolean }).closedAccountBefore).toBe(true);
    // Another email buys as ever.
    const other = await signedIn(sql, "other@example.com", later);
    expect((await buyStatus(sql, other.id, "US", later)).line).toBeNull();
    await buy(sql, other, 200, "cs_test_other_1", later);
    expect(((await accountDownload(sql, other, later)).purchases as { closedAccountBefore: boolean }).closedAccountBefore).toBe(false);
    // barYears after the erase: the schedule deletes the row, and the same email may buy.
    expect(await closedBefore(sql, again, at + YEARS - 1)).toBe(true);
    await eraseClosed(sql, at + YEARS);
    expect(await kept(sql)).toEqual([]);
    expect((await buyStatus(sql, again.id, "US", at + YEARS)).askBand).toBe(true);
  });

  it("barred from the closing on, not only after the erase: a +tag or dotted spelling can't buy while the account sits closed; after a Reopen it can", async () => {
    const { sql } = await world();
    const wes = await closed(sql, "wesley@gmail.com");
    // Days after the 2nd chargeback, inside the 90 days: a new account with the same mailbox, two ways.
    const soon = T0 + 3 * DAY;
    for (const [i, email] of ["wesley+1@gmail.com", "wes.ley@gmail.com"].entries()) {
      const again = await fresh(sql, "email", email, soon);
      expect(await buyStatus(sql, again.id, "US", soon)).toMatchObject({ line: BUY_LINES.held, askBand: false });
      expect(await answerBand(sql, again.id, "18+", "US", soon)).toEqual({ ok: false, message: BUY_LINES.held });
      expect(await recordCheckout(sql, again, pack(200).id, `cs_test_soon_${i}`, soon, "US", false)).toEqual({ ok: false, message: BUY_LINES.held });
      expect(await sql.all("SELECT session_id FROM purchases WHERE user_id = ?", again.id)).toEqual([]);
    }
    // Reopened: the bar goes with the closing, and the +tag account may buy.
    expect(await reopen(sql, ERIC, wes.id, soon + DAY)).toMatch(/^Reopened/);
    expect(await kept(sql)).toEqual([]);
    const later = soon + 2 * DAY;
    const plus = await fresh(sql, "email", "wesley+2@gmail.com", later);
    expect((await buyStatus(sql, plus.id, "US", later)).askBand).toBe(true);
    expect(await answerBand(sql, plus.id, "18+", "US", later)).toMatchObject({ ok: true });
    await buy(sql, plus, 200, "cs_test_plus_1", later);
  });

  it("recordCheckout's statement refuses a barred account by itself (with the reads before it blind to the bar)", async () => {
    const { sql } = await world();
    const vic = await signedIn(sql, "vic@example.com");
    // Its email is a closed account's (as if that account's closing wrote it), and every read of the bar answers "not barred".
    for (const [kind, hash] of await identityHashes(vic)) await sql.run("INSERT INTO closed_identities (kind, hash, at) VALUES (?, ?, ?)", kind, hash, T0);
    const blind: Sql = { ...sql, first: <T>(q: string, ...p: unknown[]) => (q.includes("FROM closed_identities") ? Promise.resolve({ hit: 0 } as T) : sql.first<T>(q, ...p)) };
    expect((await buyStatus(blind, vic.id, "US", T0 + 1)).line).toBeNull();
    expect(await recordCheckout(blind, vic, pack(200).id, "cs_test_vic_1", T0 + 1, "US", false)).toMatchObject({ ok: false });
    expect(await sql.all("SELECT session_id FROM purchases WHERE user_id = ?", vic.id)).toEqual([]);
    // (Without the row, the same blind reads check out: the statement's bar was what refused.)
    await sql.run("DELETE FROM closed_identities");
    expect(await recordCheckout(blind, vic, pack(200).id, "cs_test_vic_2", T0 + 2, "US", false)).toMatchObject({ ok: true });
  });

  it("an admin's Erase keeps the Google id and the email too; a player's own Delete account of an open account keeps nothing", async () => {
    const { sql } = await world();
    // A Google account with an email, closed by its 2nd chargeback, erased by an admin within its 90 days.
    const g = await fresh(sql, "google", "google-sub-77", T0 - 20, { email: "gee@example.com" });
    expect(await answerBand(sql, g.id, "18+", "US", T0 - 20)).toMatchObject({ ok: true });
    await buy(sql, g, 200, "cs_test_gee_1", T0 - 5);
    await buy(sql, g, 200, "cs_test_gee_2", T0 - 4);
    await chargeback(sql, { session: "cs_test_gee_1" }, T0 - 1, null, T0 - 1);
    expect(await chargeback(sql, { session: "cs_test_gee_2" }, T0, null, T0)).toMatchObject({ closed: true });
    expect(await eraseAccount(sql, ERIC, g.id, T0 + DAY)).toMatchObject({ erased: true });
    expect((await kept(sql)).map((r) => r.kind)).toEqual(["email", "google"]);
    // The same Google account, or the email alone, signs up again: can't buy.
    for (const [kind, value] of [["google", "google-sub-77"], ["email", "gee@example.com"]] as const) {
      const back = await fresh(sql, kind, value, T0 + 2 * DAY);
      expect((await buyStatus(sql, back.id, "US", T0 + 2 * DAY)).line).toBe(BUY_LINES.held);
      await deleteAccount(sql, back, T0 + 2 * DAY);
    }
    // An open account deleted by its player (never closed) leaves nothing here.
    const open = await signedIn(sql, "open@example.com", T0);
    await deleteAccount(sql, open, T0 + DAY);
    expect((await kept(sql)).map((r) => r.kind)).toEqual(["email", "google"]);
    const back = await signedIn(sql, "open@example.com", T0 + 2 * DAY);
    expect((await buyStatus(sql, back.id, "US", T0 + 2 * DAY)).line).toBeNull();
  });
});
