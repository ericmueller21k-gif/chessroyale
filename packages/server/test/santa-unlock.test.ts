import { describe, expect, it } from "vitest";
import { FAIRPLAY, canPick, bossDef } from "@chessroyale/core";
import { createGuest, ensureSchema, type Sql } from "../src/accounts.ts";
import { deleteAccount } from "../src/account-data.ts";
import { STALE_ADMIN } from "../src/admin.ts";
import { grantClausCrate } from "../src/locker.ts";
import { releaseClausHold, settleSantaWin, voidClausHold } from "../src/santa-match.ts";
import { SANTA_UNLOCK_BACKFILL } from "../src/santa-schema.ts";
import { handleSantaUnlock } from "../src/santa-unlock.ts";
import { pendingFarewells, towerUnlocks, unlockBoss } from "../src/tower.ts";
import { lobbyOptions } from "../src/lobby-options.ts";
import { bossPartyOverrides } from "../src/boss-party.ts";
import type { FairRecord } from "../src/fairplay.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * Santa in Boss Battle once he's beaten (Dec 21; docs/areas/santa-match.md, "Santa in Boss Battle"): the settle that grants his Claus
 * Crate unlocks him too (one `boss_unlocks` row, written once), a held win only once a person releases it, the accounts that won the crate
 * before by the schema's backfill, and an admin's test switch for their own account.
 */

const T0 = 1_800_000_000_000;
const ADMIN = "boss@example.test";
const clean: FairRecord = { summary: { score: 0, counted: 30, perf: 1500 } as FairRecord["summary"], verdict: { level: "none", reasons: [] } as FairRecord["verdict"], acted: "none" };
const flagged: FairRecord = { ...clean, summary: { ...clean.summary, score: FAIRPLAY.levels.watch } };

async function world() {
  const { sql, d1 } = memoryDb();
  await ensureSchema(sql);
  const { user, token } = await createGuest(sql, T0, "Maya");
  return { sql, d1, user, token };
}
const unlocked = async (sql: Sql, id: string) => (await towerUnlocks(sql, id)).includes("santa");
const rows = async (sql: Sql, id: string) => (await sql.all<{ boss: string }>("SELECT boss FROM boss_unlocks WHERE user_id = ?", id)).map((r) => r.boss);

describe("Santa unlocked in Boss Battle by the win that grants his Claus Crate", () => {
  it("a clean win: one row, written once; a retried save and a second win add nothing; the raid's and party's pick then let him in", async () => {
    const { sql, user } = await world();
    expect(await unlocked(sql, user.id)).toBe(false);
    expect(await settleSantaWin(sql, { userId: user.id, matchId: "lobby:AAAAA:1", at: T0, fair: clean })).toBe("granted");
    expect(await settleSantaWin(sql, { userId: user.id, matchId: "lobby:AAAAA:1", at: T0 + 1, fair: clean })).toBe("granted");
    expect(await settleSantaWin(sql, { userId: user.id, matchId: "lobby:BBBBB:2", at: T0 + 2, fair: clean })).toBe("had");
    expect(await rows(sql, user.id)).toEqual(["santa"]);
    expect(await sql.first("SELECT at FROM boss_unlocks WHERE user_id = ?", user.id)).toEqual({ at: T0 });
    expect(canPick(bossDef("santa"), await towerUnlocks(sql, user.id))).toBe(true);
    // (He has no farewell in a floor room: GET /api/tower never names him as one pending.)
    expect(pendingFarewells(await rows(sql, user.id))).toEqual([]);
    expect(pendingFarewells(["stranger", "santa"])).toEqual(["stranger"]);
  });

  it("a held win unlocks nothing until a person releases it; a hold closed without the crate unlocks nothing", async () => {
    const a = await world();
    expect(await settleSantaWin(a.sql, { userId: a.user.id, matchId: "lobby:AAAAA:1", at: T0, fair: flagged })).toBe("held");
    expect(await unlocked(a.sql, a.user.id)).toBe(false);
    expect(await releaseClausHold(a.sql, a.user.id, "admin:a@example.com", "Looked at it: a clean win.", T0 + 5)).toEqual({ ok: true, granted: true });
    expect(await unlocked(a.sql, a.user.id)).toBe(true);
    const b = await world();
    await settleSantaWin(b.sql, { userId: b.user.id, matchId: "lobby:AAAAA:1", at: T0, fair: flagged });
    expect(await voidClausHold(b.sql, b.user.id, "admin:a@example.com", "The engine's moves, every one.", T0 + 5)).toEqual({ ok: true });
    expect(await unlocked(b.sql, b.user.id)).toBe(false);
  });

  it("an account that had the crate already: any later win, clean or flagged, unlocks him", async () => {
    for (const fair of [clean, flagged]) {
      const { sql, user } = await world();
      // (The crate from before Dec 21's settle, which granted it alone.)
      expect(await grantClausCrate(sql, user.id, "lobby:OLD:1", T0)).toEqual({ granted: true });
      expect(await unlocked(sql, user.id)).toBe(false);
      expect(await settleSantaWin(sql, { userId: user.id, matchId: "lobby:NEW:2", at: T0 + 10, fair })).toBe("had");
      expect(await unlocked(sql, user.id)).toBe(true);
    }
  });

  it("the schema's backfill unlocks him for every account that won the crate before, once, and for nobody else or a deleted account", async () => {
    const { sql, user } = await world();
    const other = (await createGuest(sql, T0, "Other")).user;
    const gone = (await createGuest(sql, T0, "Gone")).user;
    await grantClausCrate(sql, user.id, "lobby:OLD:1", T0 + 3);
    await grantClausCrate(sql, gone.id, "lobby:OLD:2", T0 + 4);
    await deleteAccount(sql, gone, T0 + 5);
    await sql.run(SANTA_UNLOCK_BACKFILL);
    await sql.run(SANTA_UNLOCK_BACKFILL);
    expect(await sql.all("SELECT user_id, boss, at FROM boss_unlocks ORDER BY user_id")).toEqual([{ user_id: user.id, boss: "santa", at: T0 + 3 }]);
    expect(await unlocked(sql, other.id)).toBe(false);
  });
  it("a deleted account is never unlocked: the write needs the account to exist (the review's N1, a deletion mid-settle)", async () => {
    const { sql, user } = await world();
    await deleteAccount(sql, user, T0 + 1);
    await unlockBoss(sql, user.id, "santa", T0 + 2);
    expect(await sql.all("SELECT 1 FROM boss_unlocks WHERE user_id = ?", user.id)).toEqual([]);
  });
});

describe("Santa online: the server's pick gates, as the Stranger's (the review's N8)", () => {
  it("a raid's ?boss=santa meets him for a creator who unlocked him, on production and a test's server alike; never without the unlock", () => {
    const raid = new URLSearchParams("mode=raid&boss=santa");
    for (const test of [false, true]) {
      expect(lobbyOptions(raid, false, test, []).overrides.bossId).toBeUndefined();
      expect(lobbyOptions(raid, false, test, ["stranger"]).overrides.bossId).toBeUndefined();
      expect(lobbyOptions(raid, false, test, ["santa"]).overrides).toMatchObject({ bossId: "santa", bossPicked: "santa" });
    }
  });

  it("a Boss Battle party's pick: the same, on the leader's unlock", () => {
    const start = { boss: "santa", difficulty: "normal" as const };
    for (const test of [false, true]) {
      expect(bossPartyOverrides(start, [], test).bossId).toBeUndefined();
      expect(bossPartyOverrides(start, ["stranger"], test).bossId).toBeUndefined();
      expect(bossPartyOverrides(start, ["santa"], test)).toMatchObject({ bossId: "santa", bossPicked: "santa" });
    }
  });
});

describe("the admins' test switch (Settings, Testing): Santa unlocked or locked for their own account", () => {
  const env = (db: unknown) => ({ DB: db as D1Database, ADMIN_EMAILS: ADMIN });
  const ask = (token: string, body?: unknown) =>
    new Request("https://hunchess.test/api/admin/santa-unlock", { method: body === undefined ? "GET" : "POST", headers: { cookie: `hc_session=${token}`, "content-type": "application/json" }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });

  it("an admin turns it on and off for their own account; anyone else is answered Not found; a stale admin session, sign in again", async () => {
    const { sql, d1, user, token } = await world();
    await sql.run("UPDATE users SET email = ? WHERE id = ?", ADMIN, user.id);
    const other = await createGuest(sql, T0, "Other");
    const e = env(d1);
    expect((await handleSantaUnlock(new Request("https://hunchess.test/api/admin/test-ladder"), e))).toBeNull();
    expect((await handleSantaUnlock(ask(other.token, { on: true }), e, { now: T0 }))?.status).toBe(404);
    expect(await unlocked(sql, other.user.id)).toBe(false);
    expect(await (await handleSantaUnlock(ask(token), e, { now: T0 }))?.json()).toEqual({ on: false });
    expect(await (await handleSantaUnlock(ask(token, { on: true }), e, { now: T0 }))?.json()).toEqual({ on: true });
    expect(await unlocked(sql, user.id)).toBe(true);
    expect(await (await handleSantaUnlock(ask(token), e, { now: T0 }))?.json()).toEqual({ on: true });
    expect((await handleSantaUnlock(ask(token, { on: "yes" }), e, { now: T0 }))?.status).toBe(400);
    expect(await (await handleSantaUnlock(ask(token, { on: false }), e, { now: T0 }))?.json()).toEqual({ on: false });
    expect(await unlocked(sql, user.id)).toBe(false);
    // (It never touches the crate: only a win grants that.)
    expect(await sql.all("SELECT 1 FROM claus_crate_holds")).toEqual([]);
    const stale = await handleSantaUnlock(ask(token, { on: true }), e, { now: T0 + 400 * 3_600_000 });
    expect([stale?.status, await stale?.json()]).toEqual([401, { message: STALE_ADMIN }]);
    expect(await unlocked(sql, user.id)).toBe(false);
  });
});
