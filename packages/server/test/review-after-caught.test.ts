import { describe, expect, it } from "vitest";
import { cupId, startOnOrAfter } from "@chessroyale/core";
import { limitedAmong, limitsOf } from "../src/account-limits.ts";
import { createGuest, ensureSchema, publicProfile, recordResult, signInWithIdentity, type Sql, type User } from "../src/accounts.ts";
import { ensureEvents, entriesOf, eventRow, finishEvent, register } from "../src/events.ts";
import { caseOf, decide, setCase } from "../src/fairplay.ts";
import { lockPool } from "../src/fairplay-pool.ts";
import { answerRequest, sendRequest } from "../src/friends.ts";
import { applyOp, ledgerAccount, leg, ledgerMismatches } from "../src/ledger.ts";
import { confirmTrade, openTrade, setOffer, setReady, type TradeCtx } from "../src/trades.ts";
import { memoryDb } from "./memory-db.ts";

// A reviewer's own checks of claude/after-caught (never merged).
const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 3, 12);
const ADMIN = "admin:eric@example.com";
const ctx: TradeCtx = { now: NOW, sessionAt: NOW - 7 * DAY, isAdmin: () => true };

async function db() {
  const m = memoryDb();
  await ensureSchema(m.sql, m.d1);
  return m.sql;
}
async function player(sql: Sql, name: string, at = NOW - 30 * DAY): Promise<User> {
  const g = await createGuest(sql, at, name);
  return signInWithIdentity(sql, g.user, "email", `${name.toLowerCase()}@example.com`, {}, at);
}
const pool = (sql: Sql, id: string) => setCase(sql, id, "pool", "detection", "test", NOW);
const owner = async (sql: Sql, id: string) => (await sql.first<{ user_id: string }>("SELECT user_id FROM items WHERE id = ?", id))?.user_id;
const copies = (sql: Sql) => sql.all("SELECT id, user_id FROM items WHERE id IN ('hat-a', 'hat-b') ORDER BY id");

/** Ann (pooled) and Bo, an item each way, both Ready, Bo confirmed: one confirmation from done. */
async function almostDone() {
  const sql = await db();
  const [ann, bo] = [await player(sql, "Ann"), await player(sql, "Bo")];
  await sendRequest(sql, ann.id, bo.id, false, NOW);
  await answerRequest(sql, bo.id, ann.id, true, NOW);
  for (const [u, id] of [[ann, "hat-a"], [bo, "hat-b"]] as const)
    await applyOp(sql, (await ledgerAccount(sql, u.id))!, { id: `test-item:${id}`, reason: "test", now: NOW, legs: [leg.item(u.id, { id, def: "santa-hat", color: "red", blemish: 10, seed: 3, fischer: false }, "winter-1", NOW - 20 * DAY)] });
  await pool(sql, ann.id);
  const open = await openTrade(sql, ann.id, bo.id, ctx);
  if (!open.ok) throw new Error(open.message);
  const offer = await setOffer(sql, ann.id, open.trade.id, { version: open.trade.version, give: ["hat-a"], get: ["hat-b"] }, ctx);
  if (!offer.ok) throw new Error(offer.message);
  const [id, version] = [open.trade.id, offer.trade.version];
  for (const u of [ann, bo]) expect(await setReady(sql, u.id, id, { version, ready: true }, ctx)).toMatchObject({ ok: true });
  expect(await confirmTrade(sql, bo.id, id, { version }, ctx)).toMatchObject({ ok: true });
  return { sql, ann, bo, id, version, status: async () => (await sql.first<{ status: string }>("SELECT status FROM trades WHERE id = ?", id))!.status };
}

describe("items at the lock", () => {
  it("the control: with no lock the last confirmation moves both", async () => {
    const W = await almostDone();
    expect(await confirmTrade(W.sql, W.ann.id, W.id, { version: W.version }, ctx)).toMatchObject({ ok: true, done: true });
    expect([await owner(W.sql, "hat-a"), await owner(W.sql, "hat-b")]).toEqual([W.bo.id, W.ann.id]);
  });
  for (const ends of [true, false])
    it(`the lock lands between the last confirmation's reads and its move (the open trades' end ${ends ? "written" : "failing"}): nothing moves, a retry too`, async () => {
      const W = await almostDone();
      const was = await copies(W.sql);
      let hit = false;
      const racing: Sql = {
        ...W.sql,
        batch: async (writes) => {
          if (!hit) {
            hit = true;
            const sql: Sql = ends ? W.sql : { ...W.sql, batch: async () => { throw new Error("D1_ERROR: overloaded"); } };
            expect(await lockPool(sql, W.ann.id, NOW)).toBe(true);
          }
          return W.sql.batch(writes);
        },
      };
      expect(await confirmTrade(racing, W.ann.id, W.id, { version: W.version }, ctx)).toMatchObject({ ok: false });
      expect(hit).toBe(true);
      expect(await copies(W.sql)).toEqual(was);
      for (const u of [W.ann, W.bo]) expect(await confirmTrade(W.sql, u.id, W.id, { version: W.version }, ctx)).toMatchObject({ ok: false });
      expect(await copies(W.sql)).toEqual(was);
      expect(await W.status()).toBe(ends ? "canceled" : "open");
      for (const u of [W.ann, W.bo]) expect(await ledgerMismatches(W.sql, u.id)).toEqual([]);
    });
  it("the move first, then the lock: done stays done, nothing taken back; a second lock changes nothing", async () => {
    const W = await almostDone();
    await confirmTrade(W.sql, W.ann.id, W.id, { version: W.version }, ctx);
    const was = await copies(W.sql);
    expect(await lockPool(W.sql, W.ann.id, NOW)).toBe(true);
    expect(await lockPool(W.sql, W.ann.id, NOW + 5)).toBe(false);
    expect(await copies(W.sql)).toEqual(was);
    expect(await W.status()).toBe("done");
  });
});

describe("every way out of the pool ends the limits", () => {
  for (const how of ["release", "clear", "watch", "review", "ban"] as const)
    it(how, async () => {
      const sql = await db();
      const ann = await player(sql, "Ann");
      await pool(sql, ann.id);
      await lockPool(sql, ann.id, NOW);
      expect(await limitedAmong(sql, [ann.id])).toEqual([ann.id]);
      expect(await decide(sql, ann.id, how, ADMIN, "a reason", NOW + 1)).toMatchObject({ ok: true });
      expect(await limitedAmong(sql, [ann.id])).toEqual([]);
      expect(await limitsOf(sql, ann.id)).toBeNull();
      if (how === "ban") {
        await decide(sql, ann.id, "clear", ADMIN, "a mistake", NOW + 2);
        expect(await limitedAmong(sql, [ann.id])).toEqual([]);
      }
      // (Pooled again: not limited, nothing counted from before.)
      await setCase(sql, ann.id, "pool", "detection", "again", NOW + 3);
      expect(await limitedAmong(sql, [ann.id])).toEqual([]);
      expect(await sql.first("SELECT locked_at, no_trade, no_party FROM anticheat_pool WHERE user_id = ?", ann.id)).toEqual({ locked_at: null, no_trade: null, no_party: null });
    });
});

describe("what an open review holds comes back once", () => {
  const online = (rating: number, held = false) => ({ mode: "crowd" as const, online: true, placement: 1, players: 100, rating, ranked: true, ...(held ? { held: true } : {}) });
  for (const to of ["cleared", "watch", "pool", "closed"] as const)
    it(`a review from before, closed as ${to}`, async () => {
      const sql = await db();
      const p = await player(sql, "Pat");
      await recordResult(sql, p.id, online(1500), NOW - 20 * DAY);
      await recordResult(sql, p.id, online(1700), NOW - DAY);
      await setCase(sql, p.id, "review", "detection", "test", NOW);
      // (As the code before left it.)
      await sql.run("UPDATE results SET held = 1 WHERE user_id = ? AND rating = 1700", p.id);
      await sql.run("UPDATE users SET rating = 1500 WHERE id = ?", p.id);
      await recordResult(sql, p.id, online(1520), NOW + 1000);
      expect(await publicProfile(sql, p.id, NOW + 1500)).toMatchObject({ rating: 1520, ratingHistory: [1500, 1520] });
      for (const n of [1, 2]) {
        await setCase(sql, p.id, to, ADMIN, `try ${n}`, NOW + 2000 + n);
        expect(await publicProfile(sql, p.id, NOW + 3000)).toMatchObject({ rating: 1520, ratingHistory: [1500, 1700, 1520] });
      }
      expect(await sql.first("SELECT COUNT(*) AS n FROM results WHERE user_id = ? AND held = 1", p.id)).toEqual({ n: 0 });
    });
  it("a ban from review holds them all with no rating; lifted, they all count", async () => {
    const sql = await db();
    const p = await player(sql, "Pat");
    await recordResult(sql, p.id, online(1500), NOW - DAY);
    await setCase(sql, p.id, "review", "detection", "test", NOW);
    await setCase(sql, p.id, "banned", ADMIN, "test", NOW + 1);
    expect(await publicProfile(sql, p.id, NOW + 2)).toMatchObject({ rating: null, ratingHistory: [] });
    await setCase(sql, p.id, "review", ADMIN, "look again", NOW + 3);
    expect(await publicProfile(sql, p.id, NOW + 4)).toMatchObject({ rating: 1500, ratingHistory: [1500] });
    expect((await caseOf(sql, p.id))!.status).toBe("review");
  });
});

describe("the cup and a lift", () => {
  const START = startOnOrAfter(NOW);
  const ID = cupId(START);
  it("struck at the finish, then released before the sign-off: what stays", async () => {
    const sql = await db();
    await ensureEvents(sql, NOW);
    const ps: User[] = [];
    for (let i = 0; i < 8; i++) {
      const p = await player(sql, `P${i}`);
      await sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder) VALUES (?, ?, 60, 12, 6, 6, 0, 500)", p.id, 1800 - i);
      expect(await register(sql, p, ID, "US", START - 5 * 60_000)).toEqual({ ok: true });
      ps.push(p);
    }
    await pool(sql, ps[0]!.id);
    await sql.run("UPDATE events SET status = 'running', rounds = 3, checked_in = 8 WHERE id = ?", ID);
    await lockPool(sql, ps[0]!.id, START + 1);
    await finishEvent(sql, (await eventRow(sql, ID))!, START + 3_600_000);
    const struck = async () => (await entriesOf(sql, ID)).filter((e) => e.struck).map((e) => e.name);
    expect(await struck()).toEqual(["P0"]);
    await decide(sql, ps[0]!.id, "release", ADMIN, "honest", START + 3_700_000);
    // (Still struck after the lift, until a person's Undo.)
    expect(await struck()).toEqual(["P0"]);
  });
});
