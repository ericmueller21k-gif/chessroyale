import { describe, expect, it } from "vitest";
import { FAIRPLAY } from "@chessroyale/core";
import { matchSignals, type FairMove } from "@chessroyale/anticheat";
import { createGuest, createSession, ensureSchema, signInWithIdentity, type Sql, type User } from "../src/accounts.ts";
import { deleteAccount } from "../src/account-data.ts";
import { caseDetail, fileCard, handleAdmin } from "../src/admin.ts";
import { caseOf, eligibleForRanked, raiseCase, reportPlayer, setCase } from "../src/fairplay.ts";
import { fileNow, fileOf, filesRun } from "../src/fairplay-file.ts";
import { memoryDb, sharedGame } from "./memory-db.ts";

/** The full file's server part (Jan 1, 2027; fairplay-file.ts): who gets one, that it changes nothing else, and the case page's card. */

const DAY = 86_400_000;
const HOUR = 3_600_000;
const F = FAIRPLAY.file;
const T = Date.UTC(2027, 0, 1, 12);

async function player(sql: Sql, name: string): Promise<User> {
  const g = await createGuest(sql, 1000, name);
  return signInWithIdentity(sql, g.user, "email", `${name.toLowerCase()}@example.com`, {}, 1000);
}
async function world() {
  const { sql, d1 } = memoryDb();
  await ensureSchema(sql);
  const [target, ann, bo, cy] = [await player(sql, "Target"), await player(sql, "Ann"), await player(sql, "Bo"), await player(sql, "Cy")];
  for (const p of [ann, bo, cy]) await sharedGame(sql, p.id, target.id);
  return { sql, d1, target, ann, bo, cy };
}
const picks = (n: number, engine: boolean): FairMove[] =>
  Array.from({ length: n }, (_, i) => ({ ply: 14 + 2 * i, fen: "8/8/8/8/8/8/8/K6k w - - 0 1", move: engine ? "a1a2" : "a1b1", best: "a1a2", loss: engine ? 0 : 12, bestExp: 0.55, near: 1, gap: 3, crowd: 40, crowdFound: engine ? 4 : 24, thinkMs: 5000, away: 0, legal: 27 }));
/** A stored match, written as it is: no detection runs, so no case opens by it. */
async function match(sql: Sql, id: string, at: number, engine: boolean, queued = 0) {
  const moves = picks(12, engine);
  const s = matchSignals(moves, 1500);
  await sql.run("INSERT INTO fairplay_matches (user_id, lobby, mode, played_at, counted, perf, score, level, summary, moves, deep_queued) VALUES (?, 'ABCDE', 'crowd', ?, ?, ?, ?, 'none', ?, ?, ?)", id, at, s.counted, s.perf, s.score, JSON.stringify(s), JSON.stringify(moves), queued);
}
/** Every table but the files' own, as it stands. */
async function everythingElse(sql: Sql) {
  const tables = await sql.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name <> 'fairplay_files' ORDER BY name");
  return Promise.all(tables.map(async (t) => [t.name, await sql.all(`SELECT * FROM ${t.name}`)]));
}
const asked = async (sql: Sql) => (await sql.all<{ user_id: string }>("SELECT user_id FROM fairplay_files ORDER BY user_id")).map((r) => r.user_id);

describe("who gets a full file", () => {
  it("a player two different people reported for cheating; one report, or two by one person, makes none", async () => {
    const { sql, target, ann, bo } = await world();
    await reportPlayer(sql, ann, target.id, "Cheating", "AAAAA", T);
    await reportPlayer(sql, ann, target.id, "Cheating", "BBBBB", T + 1);
    await filesRun(sql, T + 2);
    expect(await asked(sql)).toEqual([]);
    // (The second person buys no place in the deep check's queue while the first one's lasts, and counts all the same.)
    await reportPlayer(sql, bo, target.id, "Cheating", null, T + 3);
    expect(await filesRun(sql, T + 4)).toEqual({ built: 1 });
    expect(await fileOf(sql, target.id)).toMatchObject({ why: "reported for cheating by 2 people", builtAt: T + 4, file: { readings: [], sum: 0 } });
    expect(await caseOf(sql, target.id)).toBeNull();
  });

  it("only reports within the limits count: not a guest's, a stranger's, another reason's, an old one's, or a second account on one device", async () => {
    const { sql, target, ann, bo } = await world();
    await reportPlayer(sql, ann, target.id, "Cheating", null, T);
    const guest = (await createGuest(sql, 1000, "Guest")).user;
    await sharedGame(sql, guest.id, target.id);
    await reportPlayer(sql, guest, target.id, "Cheating", null, T);
    await reportPlayer(sql, await player(sql, "Stranger"), target.id, "Cheating", null, T);
    await reportPlayer(sql, bo, target.id, "Something else", null, T);
    await sql.run("DELETE FROM fairplay_cases");
    for (const p of [ann, bo]) await sql.run("INSERT INTO fairplay_devices (device, user_id, first_seen, last_seen) VALUES ('one', ?, ?, ?)", p.id, T, T);
    await reportPlayer(sql, bo, target.id, "Cheating", "CCCCC", T + 1);
    await filesRun(sql, T + 2);
    expect(await asked(sql)).toEqual([]);
    await sql.run("DELETE FROM fairplay_devices");
    await filesRun(sql, T + F.reportDays * DAY + 5);
    expect(await asked(sql)).toEqual([]);
    await filesRun(sql, T + 3);
    expect(await asked(sql)).toEqual([target.id]);
  });

  it("many reports cost one file: another only for two more people, a week or more later", async () => {
    const { sql, target, ann, bo, cy } = await world();
    for (const [i, p] of [ann, bo, cy].entries()) await reportPlayer(sql, p, target.id, "Cheating", null, T + i);
    await filesRun(sql, T + 10);
    for (const [i, p] of [ann, bo, cy].entries()) await reportPlayer(sql, p, target.id, "Cheating", "DDDDD", T + 20 + i);
    expect(await filesRun(sql, T + 30)).toEqual({ built: 0 });
    expect(await filesRun(sql, T + 10 + FAIRPLAY.reports.placeDays * DAY)).toEqual({ built: 1 });
    expect(await filesRun(sql, T + 20 + 2 * FAIRPLAY.reports.placeDays * DAY)).toEqual({ built: 0 });
  });

  it("a report past its reporter's limits never counts, not even once the week is over", async () => {
    const { sql, ann, bo } = await world();
    const n = FAIRPLAY.reports.placesPerReporter;
    for (let i = 0; i < 3 * n; i++) {
      const t = await player(sql, `T${i}`);
      for (const p of [ann, bo]) {
        await sharedGame(sql, p.id, t.id);
        await reportPlayer(sql, p, t.id, "Cheating", null, T + i);
      }
    }
    await filesRun(sql, T + DAY);
    expect(await asked(sql)).toHaveLength(n);
    await filesRun(sql, T + (FAIRPLAY.reports.placeDays + 1) * DAY);
    expect(await asked(sql)).toHaveLength(n);
  });

  it("a guest's report, which never counts, hides no signed-in reporter on the same device", async () => {
    const { sql, target, ann, bo } = await world();
    const guest = (await createGuest(sql, 1000, "Guest")).user;
    // (The guest's id first: the one the count would keep.)
    await sql.run("UPDATE users SET id = '0-guest' WHERE id = ?", guest.id);
    const first = { ...guest, id: "0-guest" };
    await sharedGame(sql, first.id, target.id);
    for (const p of [first, ann]) await sql.run("INSERT INTO fairplay_devices (device, user_id, first_seen, last_seen) VALUES ('one', ?, ?, ?)", p.id, T, T);
    for (const p of [first, ann, bo]) await reportPlayer(sql, p, target.id, "Cheating", null, T);
    await filesRun(sql, T + 1);
    expect(await asked(sql)).toEqual([target.id]);
  });

  it("a player sent to review gets one, and another when they're back there; never for a crowd watch, never a resident", async () => {
    const { sql, target, ann, bo } = await world();
    await raiseCase(sql, bo.id, "watch", "detection", "one match at 3", T);
    await raiseCase(sql, target.id, "review", "detection", "a run of matches", T);
    await sql.run("UPDATE users SET resident = 1 WHERE id = ?", ann.id);
    await setCase(sql, ann.id, "review", "admin:mod@example.com", "a look", T);
    expect(await filesRun(sql, T + 1)).toEqual({ built: 1 });
    expect(await asked(sql)).toEqual([target.id]);
    expect(await fileNow(sql, ann.id, T + 1)).toBeNull();
    expect(await fileOf(sql, ann.id)).toBeNull();
    await raiseCase(sql, target.id, "review", "detection", "another match", T + 2);
    expect(await filesRun(sql, T + 3)).toEqual({ built: 0 });
    await setCase(sql, target.id, "cleared", "admin:mod@example.com", "nothing there", T + 4);
    await raiseCase(sql, target.id, "review", "detection", "a new run", T + 5);
    expect(await filesRun(sql, T + 6)).toEqual({ built: 1 });
  });

  it("a player whose 1 v 1 games are at watch gets one, again only after againDays there, and none for what a person already decided on", async () => {
    const { sql, target, ann, bo } = await world();
    const atWatch = (id: string, at: number) => sql.run("INSERT OR REPLACE INTO fairplay_duel (user_id, level, score, verdict, at) VALUES (?, 'watch', 10, '{}', ?)", id, at);
    // (Their case already at watch by the crowd: the 1 v 1 level asks all the same.)
    await raiseCase(sql, target.id, "watch", "detection", "one match at 3", T);
    for (const p of [target, ann, bo]) await atWatch(p.id, T);
    await sql.run("UPDATE users SET resident = 1 WHERE id = ?", ann.id);
    await setCase(sql, bo.id, "cleared", "admin:mod@example.com", "nothing there", T + 1);
    expect(await filesRun(sql, T + 2)).toEqual({ built: 1 });
    expect(await fileOf(sql, target.id)).toMatchObject({ why: "their 1 v 1 games are at watch" });
    await atWatch(target.id, T + 3);
    expect(await filesRun(sql, T + F.againDays * DAY)).toEqual({ built: 0 });
    expect(await filesRun(sql, T + 2 + F.againDays * DAY)).toEqual({ built: 1 });
    expect(await asked(sql)).toEqual([target.id]);
  });
});

describe("a full file", () => {
  it("is logged only: building one changes no other table, whatever the games say", async () => {
    const { sql, target, ann, bo } = await world();
    for (let i = 0; i < 6; i++) await match(sql, target.id, T - i * HOUR, true);
    for (const p of [ann, bo]) await reportPlayer(sql, p, target.id, "Cheating", null, T);
    const before = await everythingElse(sql);
    await filesRun(sql, T + 1);
    await fileNow(sql, target.id, T + 2);
    expect((await fileOf(sql, target.id))!.file!.sum).toBeGreaterThan(5);
    expect(await everythingElse(sql)).toEqual(before);
    expect(await caseOf(sql, target.id)).toBeNull();
    expect(await eligibleForRanked(sql, target.id)).toBe(true);
  });

  it("is built again while something is still coming, every againHours and for againDays, then left", async () => {
    const { sql, target } = await world();
    await match(sql, target.id, T - HOUR, false, 1);
    await match(sql, target.id, T - 2 * HOUR, false);
    await raiseCase(sql, target.id, "review", "detection", "a run of matches", T);
    await sql.run("UPDATE fairplay_matches SET deep_queued = (played_at = ?)", T - HOUR);
    await filesRun(sql, T);
    expect((await fileOf(sql, target.id))!.file).toMatchObject({ waiting: 1, games: { crowd: 2 } });
    expect(await filesRun(sql, T + F.againHours * HOUR)).toEqual({ built: 0 });
    expect(await filesRun(sql, T + F.againHours * HOUR + 1)).toEqual({ built: 1 });
    expect(await filesRun(sql, T + F.againDays * DAY + 1)).toEqual({ built: 0 });
    await fileNow(sql, target.id, T + F.againDays * DAY);
    await sql.run("UPDATE fairplay_matches SET deep_queued = 0");
    expect(await filesRun(sql, T + (F.againDays + 1) * DAY)).toEqual({ built: 1 });
    expect(await filesRun(sql, T + (F.againDays + 2) * DAY)).toEqual({ built: 0 });
  });

  it("goes after keepDays with no open case, stays while one is open, and goes with the account", async () => {
    const { sql, target, ann, bo } = await world();
    await raiseCase(sql, ann.id, "watch", "judges", "a strike", T);
    for (const p of [target, ann, bo]) await fileNow(sql, p.id, T);
    await deleteAccount(sql, bo, T + 1);
    expect(await asked(sql)).toEqual([target.id, ann.id].sort());
    await filesRun(sql, T + F.keepDays * DAY + 1);
    expect(await asked(sql)).toEqual([ann.id]);
    expect(await fileNow(sql, "nobody", T)).toBeNull();
  });

  it("one that fails is passed on and holds up nobody else", async () => {
    const { sql, target, ann } = await world();
    for (const p of [target, ann]) await raiseCase(sql, p.id, "review", "detection", "a run of matches", T);
    const failing: Sql = { ...sql, all: ((q: string, ...p: unknown[]) => (q.includes("FROM fairplay_matches") && p[0] === target.id ? Promise.reject(new Error("no answer")) : sql.all(q, ...p))) as Sql["all"] };
    const errors: string[] = [];
    expect(await filesRun(failing, T, (e) => errors.push(e.message))).toEqual({ built: 1 });
    expect(errors).toEqual([expect.stringContaining(target.id)]);
    expect((await fileOf(sql, ann.id))!.file).not.toBeNull();
    expect(fileCard(await fileOf(sql, target.id))).toContain("The last try failed.");
    // A file already built keeps the day it was built, and the page says a try failed since.
    await fileNow(sql, target.id, T + DAY);
    await sql.run("UPDATE fairplay_files SET waiting = 1");
    await filesRun(failing, T + 2 * DAY, () => undefined);
    expect(await fileOf(sql, target.id)).toMatchObject({ builtAt: T + DAY, triedAt: T + 2 * DAY });
    expect(fileCard(await fileOf(sql, target.id))).toMatch(/built 2027-01-02.* a try 2027-01-03.* failed/);
  });

  it("the case page's button builds it and the card shows each check's sentence, the sum and what's missing; the reviewer's file has none of it", async () => {
    const { sql, d1, target, ann } = await world();
    for (let i = 0; i < 6; i++) await match(sql, target.id, T - i * HOUR, true);
    const cookie = `hc_session=${await createSession(sql, ann.id, Date.now())}`;
    const url = `https://hunchess.test/admin/fairplay/case/${target.id}`;
    const env = { DB: d1, ADMIN_EMAILS: "ann@example.com" } as never;
    const page = async () => (await handleAdmin(new Request(url, { headers: { cookie } }), env))!.text();
    expect(await page()).toContain("No file. One is made when 2 different people report");
    const posted = (await handleAdmin(new Request(url, { method: "POST", headers: { cookie, origin: "https://hunchess.test" }, body: new URLSearchParams({ action: "file" }) }), env))!;
    expect(decodeURIComponent(posted.headers.get("location")!)).toContain("Full file built: 1 reading.");
    const html = await page();
    expect(html).toContain("All together:");
    expect(html).toContain("Their 6 crowd matches are ");
    expect(html).toContain("No checked 1 v 1 games.");
    expect(html).toContain("an admin asked");
    expect(JSON.stringify(await caseDetail(sql, target.id))).not.toContain("likelier from an engine user");
  });
});
