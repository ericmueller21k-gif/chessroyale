import { describe, expect, it, vi } from "vitest";
import { FAIRPLAY, mulberry32 } from "@chessroyale/core";
import { createGuest, ensureSchema, getUser, signInWithIdentity, type Sql } from "../src/accounts.ts";
import { deleteAccount } from "../src/account-data.ts";
import { claimByName, claimOf, startClaim } from "../src/typed-emails.ts";
import { caseOf, decide, purgeEvidence, raiseCase, setCase } from "../src/fairplay.ts";
import { inOrder, oneAfterTheOther, restorer } from "./at-once-lib.ts";
import { memoryDb } from "./memory-db.ts";

/** A ban stands whatever arrives at the same moment (Dec 24): two writes to one case at once, their database calls in random orders. */
vi.setConfig({ testTimeout: 60_000 });

const T0 = Date.UTC(2026, 11, 24, 12);
const DAY = 86_400_000;
const ORDERS = Number(process.env.BAN_ORDERS ?? 60);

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
    const putBack = restorer(w.m.db);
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
    const worlds = [await world("none"), await world("watch")].map((w) => ({ ...w, putBack: restorer(w.m.db) }));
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

describe("two writes to one case at the same moment end as one after the other", () => {
  it.each([["review"], ["watch"]] as const)("a quiet watch closing, and a %s", async (to) => {
    const { m, ann } = await world("watch");
    await m.sql.run("UPDATE fairplay_cases SET updated_at = ? WHERE user_id = ?", T0 - (FAIRPLAY.evidenceDays + 1) * DAY, ann.id);
    await oneAfterTheOther(m, ann.id, [to], [(sql) => purgeEvidence(sql, T0, true), (sql) => raiseCase(sql, ann.id, to, "detection", "why", T0)], ORDERS);
  });

  it("the reviewer's Clear, and the pool", async () => {
    for (const before of ["watch", "review"] as const) {
      const { m, ann } = await world(before);
      await m.sql.run("DELETE FROM fairplay_appeals");
      const answers = await oneAfterTheOther(m, ann.id, ["pool"], [(sql) => decide(sql, ann.id, "clear", "reviewer", "nothing in it", T0), (sql) => setCase(sql, ann.id, "pool", "detection", "why", T0, null, "crowd")], ORDERS);
      for (const [r] of answers) if (!(r as { ok: boolean }).ok) expect(r).toMatchObject({ status: 409 });
    }
  });

  it("a person's Release, and another person's Ban", async () => {
    const { m, ann } = await world("pool");
    await oneAfterTheOther(m, ann.id, ["banned"], [(sql) => decide(sql, ann.id, "release", "admin:y", "", T0), (sql) => decide(sql, ann.id, "ban", "admin:x", "a person is sure", T0)], ORDERS);
  });
});

describe("a sign-in added at the same moment as a ban or the pool", () => {
  it.each([["ban", "watch"], ["ban", "review"], ["pool", "watch"]] as const)("a %s, the case %s before: every sign-in is kept", async (to, before) => {
    const w = await world(before);
    const user = (await getUser(w.m.sql, w.ann.id))!;
    const putBack = restorer(w.m.db);
    const keep = (sql: Sql) => (to === "ban" ? setCase(sql, w.ann.id, "banned", "admin:x", "a person is sure", T0) : setCase(sql, w.ann.id, "pool", "detection", "why", T0, null, "crowd"));
    const signIn = (sql: Sql) => signInWithIdentity(sql, user, "google", "g-ann", {}, T0);
    const kept = async () => (await w.m.sql.all<{ kind: string }>("SELECT kind FROM fairplay_identities WHERE user_id = ? ORDER BY kind", w.ann.id)).map((r) => r.kind);
    // (Just before the case is written, then in random orders.)
    let added: Promise<unknown> | undefined;
    await keep({ ...w.m.sql, batch: async (list) => (await (added ??= signIn(w.m.sql)), w.m.sql.batch(list)) });
    expect(await kept()).toEqual(["email", "google"]);
    let missed = 0;
    for (let seed = 0; seed < ORDERS; seed++) {
      putBack();
      const answers = await inOrder(w.m.sql, mulberry32(seed), [keep, signIn]);
      expect(answers.filter((a) => typeof a === "string" && a.startsWith("threw"))).toEqual([]);
      if ((await kept()).join() !== "email,google") missed++;
    }
    expect(missed).toBe(0);
  });
});

describe("the way back in by an email typed at sign-up, at the same moment as a ban", () => {
  it("the ban stands, and keeps the email if the account took it", async () => {
    const w = await world("review");
    const { sql, db } = w.m;
    await sql.run("UPDATE users SET email = NULL, pass_at = 1 WHERE id = ?", w.ann.id);
    await sql.run("INSERT INTO typed_emails (user_id, email, at) VALUES (?, 'ann2@example.com', 1)", w.ann.id);
    const putBack = restorer(db);
    const seen = new Set<string>();
    for (let seed = 0; seed < ORDERS; seed++) {
      putBack();
      db.exec("DELETE FROM email_claims; DELETE FROM claim_tries; DELETE FROM typed_emails; DELETE FROM meta WHERE key = 'sign-in-guard'");
      await sql.run("INSERT INTO typed_emails (user_id, email, at) VALUES (?, 'ann2@example.com', 1)", w.ann.id);
      const claim = (await claimOf(sql, await startClaim(sql, "ann2@example.com", null, T0), T0))!;
      const [r, back] = await inOrder(sql, mulberry32(seed), [ban(w), (s) => claimByName(s, claim, "Ann", T0)]);
      expect(r).toEqual({ ok: true, status: "banned" });
      const took = typeof back === "object";
      seen.add(took ? "took it" : String(back));
      expect([(await caseOf(sql, w.ann.id))?.status, (await getUser(sql, w.ann.id))?.email, (banned(w).identities as { n: number }).n]).toEqual(["banned", took ? "ann2@example.com" : null, took ? 1 : 0]);
    }
    expect([...seen].sort()).toEqual(["took it", "wrong"]);
  });
});

describe("a ban and Delete account at the same moment", () => {
  it("the case changing twice as the account is deleted: deleted all the same", async () => {
    const { m, ann } = await world("review");
    const user = (await getUser(m.sql, ann.id))!;
    // (Out of review as the deletion is about to be written, and back in before it reads the case again.)
    let batches = 0;
    const between: Sql = {
      ...m.sql,
      batch: async (list) => {
        const first = !batches++;
        if (first) await setCase(m.sql, ann.id, "watch", "admin:x", "nothing in it", T0);
        await m.sql.batch(list).finally(() => (first ? setCase(m.sql, ann.id, "review", "admin:x", "a closer look", T0 + 1) : undefined));
      },
    };
    expect(await deleteAccount(between, user, T0 + 2)).toEqual({ keptFairPlay: true });
    expect([await getUser(m.sql, ann.id), (await caseOf(m.sql, ann.id))?.status]).toEqual([null, "review"]);
  });

  it("the ban's file is kept, or there's no such player and no email", async () => {
    /** Plays both on a new account, as `play` orders them: what the ban answered (each outcome checked whole). */
    const outcome = async (before: Before, play: (sql: Sql, ban: (sql: Sql) => Promise<unknown>, gone: (sql: Sql) => Promise<unknown>) => Promise<unknown>) => {
      const { m, ann } = await world(before);
      const user = (await getUser(m.sql, ann.id))!;
      const sent: string[] = [];
      const r = await play(
        m.sql,
        (sql) => decide(sql, ann.id, "ban", "admin:x", "a person is sure", T0, { mail: async (_u, kind) => void sent.push(kind) }),
        (sql) => deleteAccount(sql, user, T0),
      );
      expect(await getUser(m.sql, ann.id)).toBeNull();
      const now = await caseOf(m.sql, ann.id);
      if (now) expect([r, now.status, sent]).toEqual([{ ok: true, status: "banned" }, "banned", ["banned"]]);
      else expect([r, sent]).toEqual([{ ok: false, status: 404, message: "no such player" }, []]);
      return now ? 200 : 404;
    };
    for (const before of ["none", "watch"] as const) {
      // (Each lands just before the other is written, then in random orders.)
      const just = (sql: Sql, first: () => Promise<unknown>): Sql => {
        let done: Promise<unknown> | undefined;
        return { ...sql, batch: async (list) => (await (done ??= first()), sql.batch(list)) };
      };
      expect(await outcome(before, (sql, ban, gone) => ban(just(sql, () => gone(sql))))).toBe(404);
      expect(
        await outcome(before, async (sql, ban, gone) => {
          let r: unknown;
          await gone(just(sql, async () => void (r = await ban(sql))));
          return r;
        }),
      ).toBe(200);
      for (let seed = 0; seed < 10; seed++) await outcome(before, async (sql, ban, gone) => (await inOrder(sql, mulberry32(seed), [ban, gone]))[0]);
    }
  });
});
