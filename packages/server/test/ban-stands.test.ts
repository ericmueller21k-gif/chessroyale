import { describe, expect, it, vi } from "vitest";
import { mulberry32 } from "@chessroyale/core";
import { createGuest, ensureSchema, getUser, signInWithIdentity, type Sql } from "../src/accounts.ts";
import { deleteAccount } from "../src/account-data.ts";
import { caseOf, decide, raiseCase, setCase } from "../src/fairplay.ts";
import { memoryDb } from "./memory-db.ts";

/** A ban stands whatever arrives at the same moment (Dec 24): two writes to one case at once, their database calls in random orders. */
vi.setConfig({ testTimeout: 60_000 });

const T0 = Date.UTC(2026, 11, 24, 12);
const DAY = 86_400_000;
const ORDERS = Number(process.env.BAN_ORDERS ?? 60);

/** Runs these at once, one database call at a time, whichever `rand` picks next. */
async function inOrder<T extends readonly ((sql: Sql) => Promise<unknown>)[]>(sql: Sql, rand: () => number, jobs: T) {
  let held: (() => void)[] = [];
  const turn = () => new Promise<void>((go) => held.push(go));
  const gate: Sql = {
    run: async (q, ...p) => (await turn(), sql.run(q, ...p)),
    first: async (q, ...p) => (await turn(), sql.first(q, ...p)) as never,
    all: async (q, ...p) => (await turn(), sql.all(q, ...p)) as never,
    batch: async (list) => (await turn(), sql.batch(list)),
  };
  let left = jobs.length;
  const all = Promise.allSettled(jobs.map((j) => j(gate).finally(() => left--)));
  while (left > 0) {
    await new Promise((r) => setImmediate(r));
    await new Promise((r) => setImmediate(r));
    if (held.length) held.splice(Math.floor(rand() * held.length), 1)[0]!();
  }
  return (await all).map((r) => (r.status === "fulfilled" ? r.value : `threw: ${String(r.reason)}`));
}

type Before = "none" | "watch" | "review" | "pool" | "cleared";
async function world(before: Before) {
  const m = memoryDb();
  await ensureSchema(m.sql);
  const player = async (name: string) => {
    const g = await createGuest(m.sql, T0 - 30 * DAY, name);
    return signInWithIdentity(m.sql, g.user, "email", `${name.toLowerCase()}@example.com`, {}, T0 - 30 * DAY);
  };
  const [ann, bob] = [await player("Ann"), await player("Bob")];
  for (let i = 0; i < 3; i++)
    await m.sql.run("INSERT INTO results (user_id, mode, online, placement, players, avg_score, rating, played_at) VALUES (?, 'crowd', 1, 1, 100, 80, 1500, ?)", ann.id, T0 - (i ? i : 200) * DAY);
  await m.sql.run("UPDATE users SET rating = 1500 WHERE id = ?", ann.id);
  await m.sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder) VALUES (?, 1500, 60, 12, 0, 0, 0, 500)", ann.id);
  if (before === "cleared") await setCase(m.sql, ann.id, "watch", "detection", "first", T0 - 3 * DAY);
  if (before !== "none") await setCase(m.sql, ann.id, before, before === "cleared" ? "admin:x" : "detection", "earlier", T0 - 2 * DAY, null, before === "pool" ? "crowd" : null);
  // A ranked game an opponent lost to them (a ban owes its points back), and an appeal waiting for a person: both the ban's to keep.
  await m.sql.run(
    "INSERT INTO ranked_1v1_games (id, white_id, black_id, control, result, reason, moves, times, started_at, ended_at, nonce, white_points, black_points) VALUES ('g1', ?, ?, '5+0', '1-0', 'mate', '', '', ?, ?, 'n', 12, -12)",
    ann.id,
    bob.id,
    T0 - 5 * DAY,
    T0 - 5 * DAY,
  );
  await m.sql.run("INSERT INTO fairplay_appeals (user_id, at, text, status) VALUES (?, ?, 'please', 'open')", ann.id, T0 - DAY);
  return { m, ann };
}
/** The tables a case's write can touch, put back as they were: a new database for every order would take most of the test's time. */
function restorer({ m: { db } }: { m: ReturnType<typeof memoryDb> }): () => void {
  const tables = (db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND (name GLOB 'fairplay_*' OR name GLOB 'anticheat_*' OR name IN ('results', 'users', 'ranked_1v1', 'rank_protection'))").all() as { name: string }[]).map((t) => t.name);
  const rows = tables.map((t) => db.prepare(`SELECT * FROM ${t}`).all() as Record<string, never>[]);
  return () =>
    tables.forEach((t, i) => {
      db.exec(`DELETE FROM ${t}`);
      for (const r of rows[i]!) db.prepare(`INSERT INTO ${t} (${Object.keys(r).join()}) VALUES (${Object.keys(r).map(() => "?").join()})`).run(...Object.values(r));
    });
}
type World = Awaited<ReturnType<typeof world>>;
const ban = (w: World) => (sql: Sql) => decide(sql, w.ann.id, "ban", "admin:x", "a person is sure", T0);

/** What a ban leaves. */
const banned = ({ m: { db }, ann }: World) => ({
  case: db.prepare("SELECT status, reason, decided_by FROM fairplay_cases WHERE user_id = ?").get(ann.id),
  held: db.prepare("SELECT held FROM results WHERE user_id = ? ORDER BY id").all(ann.id),
  rating: db.prepare("SELECT rating FROM users WHERE id = ?").get(ann.id),
  identities: db.prepare("SELECT COUNT(*) AS n FROM fairplay_identities WHERE user_id = ?").get(ann.id),
  owed: db.prepare("SELECT match, points FROM rank_protection WHERE cheater = ?").all(ann.id),
  appeal: db.prepare("SELECT status, reply FROM fairplay_appeals WHERE user_id = ?").all(ann.id),
  pool: db.prepare("SELECT COUNT(*) AS n FROM anticheat_pool WHERE user_id = ?").get(ann.id),
});

/** What can arrive beside it, from each case it can meet. */
const ARRIVES: [name: string, before: Before[], run: (sql: Sql, id: string) => Promise<unknown>][] = [
  ["a watch", ["none", "watch", "cleared"], (sql, id) => raiseCase(sql, id, "watch", "reports", "reported", T0)],
  ["a review", ["none", "watch", "review", "cleared"], (sql, id) => raiseCase(sql, id, "review", "detection", "why", T0)],
  ["the pool", ["none", "watch", "review"], (sql, id) => setCase(sql, id, "pool", "detection", "why", T0, null, "crowd")],
  ["a release", ["pool"], (sql, id) => setCase(sql, id, "watch", "anticheat", "looks human now", T0)],
  ["a closing", ["watch"], (sql, id) => setCase(sql, id, "closed", "auto", "nothing new", T0)],
  ["a clear", ["watch", "review"], (sql, id) => decide(sql, id, "clear", "reviewer", "nothing in it", T0)],
];

describe("a ban stands whatever arrives at the same moment", () => {
  it.each(ARRIVES.flatMap(([name, from, run]) => from.map((b) => [name, b, run] as const)))("%s, the case %s before", async (name, before, run) => {
    const alone = await world(before);
    expect(await ban(alone)(alone.m.sql)).toEqual({ ok: true, status: "banned" });
    const wanted = { ...banned(alone), ...(name === "a clear" ? { appeal: [] } : {}) };
    const wrong: Record<string, number> = {};
    const w = await world(before);
    // (The reviewer decides nothing while an appeal waits.)
    if (name === "a clear") await w.m.sql.run("DELETE FROM fairplay_appeals");
    const putBack = restorer(w);
    for (let seed = 0; seed < ORDERS; seed++) {
      putBack();
      const answers = await inOrder(w.m.sql, mulberry32(seed), [ban(w), (sql) => run(sql, w.ann.id)]);
      const got = banned(w);
      const off = Object.keys(wanted).filter((k) => JSON.stringify(got[k as keyof typeof got]) !== JSON.stringify(wanted[k as keyof typeof wanted]));
      for (const a of answers) if (String(a).startsWith("threw")) off.push(String(a));
      for (const k of off) wrong[k] = (wrong[k] ?? 0) + 1;
    }
    expect(wrong).toEqual({});
  });

  it("a review isn't lowered by a watch at the same moment", async () => {
    const ended: Record<string, number> = {};
    const worlds = [await world("none"), await world("watch")].map((w) => ({ ...w, putBack: restorer(w) }));
    for (let seed = 0; seed < ORDERS; seed++) {
      const { m, ann, putBack } = worlds[seed % 2]!;
      putBack();
      await inOrder(m.sql, mulberry32(seed), [(sql) => raiseCase(sql, ann.id, "review", "detection", "why", T0), (sql) => raiseCase(sql, ann.id, "watch", "reports", "reported", T0)]);
      const s = (await caseOf(m.sql, ann.id))!.status;
      ended[s] = (ended[s] ?? 0) + 1;
    }
    expect(ended).toEqual({ review: ORDERS });
  });
});

describe("a ban and Delete account at the same moment", () => {
  it("the ban's file is kept, or there's no such player and no email", async () => {
    const answers = new Set<number>();
    for (let seed = 0; seed < 20; seed++) {
      const { m, ann } = await world(seed % 2 ? "none" : "watch");
      const user = (await getUser(m.sql, ann.id))!;
      const sent: string[] = [];
      const [r] = await inOrder(m.sql, mulberry32(seed), [
        (sql) => decide(sql, ann.id, "ban", "admin:x", "a person is sure", T0, { mail: async (_u, kind) => void sent.push(kind) }),
        (sql) => deleteAccount(sql, user, T0),
      ]);
      expect(m.db.prepare("SELECT 1 FROM users WHERE id = ?").get(ann.id)).toBeUndefined();
      const now = await caseOf(m.sql, ann.id);
      answers.add(now ? 200 : 404);
      if (now) expect([r, now.status, sent]).toEqual([{ ok: true, status: "banned" }, "banned", ["banned"]]);
      else expect([r, sent]).toEqual([{ ok: false, status: 404, message: "no such player" }, []]);
    }
    expect([...answers].sort()).toEqual([200, 404]);
  });
});
