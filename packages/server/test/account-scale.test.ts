import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FRONT_DOOR, towerPool } from "@chessroyale/core";
import { createGuest, ensureSchema, profile, publicProfile, signInWithIdentity, userFromToken, type Sql } from "../src/accounts.ts";
import { purgeIdleGuests } from "../src/account-data.ts";
import { endStaleWaits } from "../src/fairplay-duel.ts";
import { cond, ledgerMismatches, moveCopiesStatements } from "../src/ledger.ts";
import { newTowerRun } from "../src/tower.ts";
import { memoryDb } from "./memory-db.ts";

/** The account database with years behind it (Dec 24): the first schema brought up to today's, and no job or page that reads everyone's rows. */

type Db = ReturnType<typeof memoryDb>;
const T0 = Date.UTC(2026, 11, 24, 12);

/** What a database holds: each table's columns (in any order), its indexes and its triggers. */
function shapeOf({ db }: Db): Record<string, unknown> {
  const parts = db.prepare("SELECT type, name, sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%'").all() as { type: string; name: string; sql: string }[];
  return Object.fromEntries(
    parts.map((p) => [
      `${p.type} ${p.name}`,
      p.type === "table"
        ? (db.prepare(`PRAGMA table_info(${p.name})`).all() as Record<string, unknown>[]).map((c) => `${c.name} ${c.type} ${c.notnull} ${c.dflt_value} ${c.pk}`).sort()
        : p.sql.replace(/\s+/g, " "),
    ]),
  );
}

/** Every statement sent, with how SQLite would run it. */
function watched(m: Db): { sql: Sql; plans: string[] } {
  const plans: string[] = [];
  const see = (q: string) => plans.push(`${(m.db.prepare(`EXPLAIN QUERY PLAN ${q}`).all() as { detail: string }[]).map((r) => r.detail).join(" | ")} <= ${q.replace(/\s+/g, " ")}`);
  const sql: Sql = {
    run: (q, ...p) => (see(q), m.sql.run(q, ...p)),
    first: (q, ...p) => (see(q), m.sql.first(q, ...p)) as never,
    all: (q, ...p) => (see(q), m.sql.all(q, ...p)) as never,
    batch: (list) => (list.forEach((s) => see(s.sql)), m.sql.batch(list)),
  };
  return { sql, plans };
}

describe("a database from the first day (its schema of Oct 4)", () => {
  it("comes up to today's: the same tables, columns, indexes and triggers as a new one, every row kept, and its players still signed in", async () => {
    const m = memoryDb();
    const first = JSON.parse(readFileSync(new URL("./fixtures/schema-2026-10-04.json", import.meta.url), "utf8")) as { sql: string }[];
    for (const s of first) m.db.exec(s.sql);
    const old = T0 - 80 * 86_400_000;
    const { createHash } = await import("node:crypto");
    m.db.exec(`INSERT INTO users (id, name, icon, email, google_sub, created_at, last_seen) VALUES ('ann', 'Ann', '♟', 'ann@example.com', NULL, ${old}, ${old}), ('bo', 'Bo', '♟', NULL, 'g-1', ${old}, ${old}), ('guest', 'Player', '♟', NULL, NULL, ${old}, ${old})`);
    m.db.prepare("INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, 'ann', ?, ?)").run(createHash("sha256").update("token").digest("hex"), old, T0 + 86_400_000);
    for (let i = 0; i < 3; i++)
      m.db.exec(`INSERT INTO results (user_id, mode, online, placement, players, team, team_won, avg_score, rating, played_at) VALUES ('ann', 'crowd', 1, ${i + 1}, 100, NULL, NULL, 80, ${1500 + i}, ${old + i})`);

    await ensureSchema(m.sql, m.d1);
    const fresh = memoryDb();
    await ensureSchema(fresh.sql, fresh.d1);
    expect(shapeOf(m)).toEqual(shapeOf(fresh));

    expect((await userFromToken(m.sql, "token", T0))?.id).toBe("ann");
    expect(await publicProfile(m.sql, "ann", T0)).toMatchObject({ name: "Ann", rating: 1502 });
    expect(await profile(m.sql, (await userFromToken(m.sql, "token", T0))!)).toBeTruthy();
    expect((await signInWithIdentity(m.sql, null, "google", "g-1", {}, T0)).id).toBe("bo");
    for (const id of ["ann", "bo", "guest"]) expect(await ledgerMismatches(m.sql, id)).toEqual([]);
    expect((m.db.prepare("SELECT (SELECT COUNT(*) FROM users) AS users, (SELECT COUNT(*) FROM results) AS results").get() as object)).toMatchObject({ users: 3, results: 3 });
  });
});

describe("no job or page reads everyone's rows", () => {
  it("the idle guests' purge and the 1 v 1 waits' clean-up each read their own index; a trade takes off the givers' worn copies by their keys", async () => {
    const m = memoryDb();
    await ensureSchema(m.sql, m.d1);
    const { sql, plans } = watched(m);
    await purgeIdleGuests(sql, T0);
    await endStaleWaits(sql, T0);
    expect(plans.find((p) => /<= SELECT id, name.* FROM users/.test(p))).toMatch(/^SEARCH users USING INDEX users_guest_seen/);
    expect(plans.find((p) => /<= UPDATE ranked_1v1_games .*SET server_wait/.test(p))).toMatch(/^SEARCH ranked_1v1_games USING INDEX ranked_1v1_games_wait/);
    const accounts = [{ user: "ann", account: "a" }, { user: "bo", account: "b" }];
    await sql.batch(moveCopiesStatements({ id: "t", reason: "trade", source: "t", now: T0, when: cond("1") }, accounts, [{ item: "hat", from: "ann", to: "bo" }], "n")).catch(() => undefined);
    const off = plans.find((p) => /<= DELETE FROM equipped_items/.test(p));
    expect(off).toMatch(/SEARCH equipped_items USING INDEX sqlite_autoindex_equipped_items_1 \(user_id=\?\)/);
    expect(plans.filter((p) => /^SCAN (users|ranked_1v1_games|equipped_items)\b/.test(p))).toEqual([]);
  });

  it("a profile's Top N%: with many rated players, everyone's ratings are read once and kept a while; the number is the same", async () => {
    const m = memoryDb();
    await ensureSchema(m.sql, m.d1);
    const add = (from: number, n: number) =>
      m.db.exec(`WITH RECURSIVE s(n) AS (SELECT ${from} UNION ALL SELECT n + 1 FROM s WHERE n < ${from + n - 1}) INSERT INTO users (id, name, icon, email, created_at, last_seen, rating) SELECT 'u' || n, 'P', '♟', 'p' || n || '@example.com', 1, 1, 1000 + n FROM s`);
    add(1, FRONT_DOOR.percentileKeepFrom);
    const { sql, plans } = watched(m);
    const reads = () => plans.filter((p) => /FROM users WHERE rating/.test(p)).length;
    // (The best of 1,000: 1st. The 900th from the bottom: 101st, the top 11%.)
    expect((await publicProfile(sql, `u${FRONT_DOOR.percentileKeepFrom}`, T0))!.topPercent).toBe(1);
    expect((await publicProfile(sql, "u900", T0 + 1000))!.topPercent).toBe(11);
    expect(reads()).toBe(1);
    // As many again above them: counted once the kept ratings are old.
    add(5001, FRONT_DOOR.percentileKeepFrom);
    expect((await publicProfile(sql, "u900", T0 + FRONT_DOOR.percentileKeepMs))!.topPercent).toBe(56);
    expect(reads()).toBe(2);
  });
});

describe("a Battle Tower climb started as the account is deleted", () => {
  it("answers that there's no run, not an error, though another start had just taken the place", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const { user } = await createGuest(sql, T0);
    const start = (over: Sql) => newTowerRun(over, user.id, T0, { confirm: false, pool: towerPool(), seed: 7 });
    const crossed: Sql = {
      ...sql,
      batch: async (list) => {
        expect((await start(sql)).status).toBe(200);
        try {
          await sql.batch(list);
        } finally {
          await sql.run("DELETE FROM tower_runs WHERE user_id = ?", user.id);
          await sql.run("DELETE FROM users WHERE id = ?", user.id);
        }
      },
    };
    expect((await start(crossed)).status).toBe(404);
    expect(await sql.all("SELECT id FROM tower_runs")).toEqual([]);
  });
});
