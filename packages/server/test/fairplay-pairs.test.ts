import { describe, expect, it } from "vitest";
import { FAIRPLAY } from "@chessroyale/core";
import { deleteAccount } from "../src/account-data.ts";
import { createGuest, createSession, ensureSchema, getUser, type Sql } from "../src/accounts.ts";
import { handleAdmin } from "../src/admin.ts";
import { lookedAt, oneSidedPairs } from "../src/fairplay-pairs.ts";
import { recordDuel } from "../src/ranked.ts";
import { memoryDb } from "./memory-db.ts";

/** The review page's pairs tab: one-sided pairs from the stored 1 v 1 games (fairplay-pairs.ts). */
const DAY = 86_400_000;
const NOW = 1_800_000_000_000;
let count = 0;

async function people(sql: Sql, ...names: string[]) {
  const out = [];
  for (const name of names) {
    const id = (await createGuest(sql, NOW - 90 * DAY, name)).user.id;
    await sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, last_at) VALUES (?, 1500, 60, 100, 50, 50, 0, 1225, ?)", id, NOW - 14 * DAY);
    out.push(id);
  }
  return out;
}
/** `n` games, 10 hours apart up to `last` (within the pair's 3 rated games a day), colors taking turns; `winner` gives each game's winner. */
async function play(sql: Sql, a: string, b: string, n: number, winner: (i: number) => string, last = NOW - DAY) {
  for (let i = 0; i < n; i++) {
    const [w, k] = i % 2 ? [a, b] : [b, a];
    const endedAt = last - (n - 1 - i) * 10 * 3_600_000;
    await recordDuel(sql, { id: `P${count++}`, players: { w, b: k }, control: "blitz", result: winner(i) === w ? "1-0" : "0-1", reason: "resign", moves: ["e2e4", "e7e5"], times: [1000, 1000], startedAt: endedAt - 60_000, endedAt });
  }
}

/** Everyone's rating back where it began, as their games against other people would keep it. */
const settle = (sql: Sql) => sql.run("UPDATE ranked_1v1 SET rating = 1500, rd = 60, ladder = 1225");
const pairsAt = async (sql: Sql, now = NOW) => (await oneSidedPairs(sql, now)).pairs;
const manyAt = async (sql: Sql, now = NOW) => (await oneSidedPairs(sql, now)).many;
/** The admin's page: a tab opened, and a press of a button on it. */
async function adminPages(sql: Sql, d1: ReturnType<typeof memoryDb>["d1"], now: number) {
  const eric = (await createGuest(sql, now, "Eric")).user;
  await sql.run("UPDATE users SET email = 'eric@example.com' WHERE id = ?", eric.id);
  const cookie = `hc_session=${await createSession(sql, eric.id, now)}`;
  const env = { DB: d1, ADMIN_EMAILS: "eric@example.com" };
  const open = async (at: string) => (await handleAdmin(new Request(`https://hunchess.test${at}`, { headers: { cookie } }), env))!.text();
  const press = async (fields: Record<string, string>, as = cookie) =>
    (await handleAdmin(new Request("https://hunchess.test/admin/fairplay/looked", { method: "POST", headers: { cookie: as, origin: "https://hunchess.test" }, body: new URLSearchParams(fields) }), env))!;
  return { open, press };
}

describe("one-sided pairs on the review page", () => {
  it("lists the one who won them all, from either color, with what the ratings said; an even pair isn't there; nothing is stored", async () => {
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql);
    const [ann, bob, cat, dan] = (await people(sql, "Ann", "Bob", "Cat", "Dan")) as [string, string, string, string];
    await play(sql, ann, bob, 33, () => bob);
    await play(sql, cat, dan, 30, (i) => (i % 4 < 2 ? cat : dan));
    const found = await pairsAt(sql);
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ winner: { id: bob, name: "Bob" }, loser: { id: ann, name: "Ann" }, games: 33, score: 33, lastAt: NOW - DAY });
    expect(found[0]!.expected).toBeGreaterThan(15);
    expect(found[0]!.z).toBeGreaterThan(FAIRPLAY.duel.pairs.bar);
    const gained = await sql.first<{ n: number }>("SELECT SUM(CASE WHEN white_id = ?1 THEN white_points ELSE black_points END) AS n FROM ranked_1v1_games WHERE white_id = ?1 OR black_id = ?1", bob);
    expect(found[0]!.points).toBe(gained!.n);
    expect(await sql.all("SELECT * FROM fairplay_cases")).toEqual([]);
    expect(await sql.all("SELECT * FROM fairplay_log")).toEqual([]);
  });

  it("the page has the tab; empty, it says so; its row names both players and links to their pages", async () => {
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql);
    const now = Date.now();
    const [ann, bob] = (await people(sql, "Ann", "<b>Bob")) as [string, string];
    await sql.run("UPDATE ranked_1v1 SET last_at = ?", now - 14 * DAY);
    const { open } = await adminPages(sql, d1, now);
    expect(await open("/admin/fairplay")).toContain('<a href="/admin/fairplay?status=pairs">pairs</a>');
    expect(await open("/admin/fairplay?status=pairs")).toContain("No pairs to show.");
    await play(sql, ann, bob, 33, () => bob, now - DAY);
    const page = await open("/admin/fairplay?status=pairs");
    expect(page).toMatch(new RegExp(`<tr><td><a href="/admin/fairplay/case/${bob}">[^<]*Bob</a></td><td><a href="/admin/fairplay/case/${ann}">Ann</a></td><td>33</td><td>33</td>`));
    expect(page).not.toContain("<b>Bob");
  });

  it("leaves out games past the window, unrated and Weekly Cup games, residents, test accounts and deleted players", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const [ann, bob] = (await people(sql, "Ann", "Bob")) as [string, string];
    await play(sql, ann, bob, 33, () => bob);
    expect(await pairsAt(sql)).toHaveLength(1);
    expect(await pairsAt(sql, NOW + 25 * DAY)).toEqual([]);
    for (const set of ["unrated = 1", "event = 'cup'", "test_ladder = 1", "pre = NULL"]) {
      const column = set.split(" ")[0]!;
      const kept = await sql.all<{ id: string; v: unknown }>(`SELECT id, ${column} AS v FROM ranked_1v1_games`);
      await sql.run(`UPDATE ranked_1v1_games SET ${set}`);
      expect(await pairsAt(sql), set).toEqual([]);
      for (const k of kept) await sql.run(`UPDATE ranked_1v1_games SET ${column} = ? WHERE id = ?`, k.v as string | null, k.id);
    }
    for (const column of ["resident", "test"]) {
      await sql.run(`UPDATE users SET ${column} = 1 WHERE id = ?`, ann);
      expect(await pairsAt(sql), column).toEqual([]);
      await sql.run(`UPDATE users SET ${column} = NULL WHERE id = ?`, ann);
    }
    expect(await pairsAt(sql)).toHaveLength(1);
    await sql.run("DELETE FROM users WHERE id = ?", ann);
    expect(await pairsAt(sql)).toEqual([]);
  });
});

describe("one account that gains from several (Jan 1)", () => {
  const { accounts, minGames } = FAIRPLAY.duel.pairs.many;
  /** Main wins every game against each of `n` others, `each` games with each, all over the same days; the ids, Main first. */
  async function fed(sql: Sql, n: number, each: number, last = NOW - DAY) {
    const [main, ...others] = (await people(sql, "Main", ...Array.from({ length: n }, (_, i) => `Alt ${i}`))) as [string, ...string[]];
    for (const [i, o] of others.entries()) {
      await play(sql, main, o, each, () => main, last - i * 3_600_000);
      await settle(sql);
    }
    return { main, others };
  }

  it("is listed with each of the others and their sums, though no pair alone is; its honest games with someone else aren't counted", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const { main, others } = await fed(sql, accounts, FAIRPLAY.duel.pairs.minGames - 1);
    const [pal] = (await people(sql, "Pal")) as [string];
    await play(sql, main, pal, 12, (i) => (i % 4 < 2 ? main : pal), NOW - 2 * DAY);
    expect(await pairsAt(sql)).toEqual([]);
    const many = await manyAt(sql);
    expect(many).toHaveLength(1);
    const games = accounts * (FAIRPLAY.duel.pairs.minGames - 1);
    expect(many[0]).toMatchObject({ winner: { id: main, name: "Main" }, games, score: games, lastAt: NOW - DAY });
    expect(new Set(many[0]!.from.map((p) => p.loser.id))).toEqual(new Set(others));
    const gained = await sql.first<{ n: number }>("SELECT SUM(CASE WHEN white_id = ?1 THEN white_points ELSE black_points END) AS n FROM ranked_1v1_games WHERE (white_id = ?1 OR black_id = ?1) AND ?2 NOT IN (white_id, black_id)", main, pal);
    expect(many[0]!.points).toBe(gained!.n);
    expect(await sql.all("SELECT * FROM fairplay_cases")).toEqual([]);
  });

  it("isn't listed with one account too few, with too few games with each, or for the accounts that lose to many", async () => {
    for (const [n, each] of [[accounts - 1, 14], [accounts + 2, minGames - 1]] as const) {
      const { sql } = memoryDb();
      await ensureSchema(sql);
      await fed(sql, n, each);
      expect(await manyAt(sql), `${n} accounts, ${each} games`).toEqual([]);
    }
  });

  it("isn't listed when they're a small part of everyone it plays that often", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    // (Enough games for a pair's own list too: those pairs stay listed, and the account isn't.)
    const { main, others } = await fed(sql, accounts, 14);
    for (const o of others) {
      await play(sql, main, o, 14, () => main, NOW - 9 * DAY);
      await settle(sql);
    }
    const regulars = await people(sql, ...Array.from({ length: accounts / FAIRPLAY.duel.pairs.many.ofRegulars - accounts }, (_, i) => `Regular ${i}`));
    for (const r of regulars) await play(sql, main, r, 8, (i) => (i % 4 < 2 ? main : r));
    expect(await manyAt(sql)).toHaveLength(1);
    const [more] = (await people(sql, "One more")) as [string];
    await play(sql, main, more, 8, (i) => (i % 4 < 2 ? main : more));
    expect(await pairsAt(sql)).toHaveLength(accounts);
    expect(await manyAt(sql)).toEqual([]);
  });

  it("each list reads up to its own most: longer pairs don't crowd the several out, nor they the pairs; a list that had more says so", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const { main } = await fed(sql, accounts, minGames);
    // (Two one-sided pairs, and strong players beating regulars far weaker than they are, as their ratings say: longer pairs, nothing to list.)
    const [ann, bob, cal, dee] = (await people(sql, "Ann", "Bob", "Cal", "Dee")) as [string, string, string, string];
    await play(sql, ann, bob, 30, () => bob);
    await play(sql, cal, dee, 25, () => dee);
    for (let i = 0; i < 4; i++) {
      const [strong, weak] = (await people(sql, `Strong ${i}`, `Weak ${i}`)) as [string, string];
      await sql.run("UPDATE ranked_1v1 SET rating = 2400 WHERE user_id = ?", strong);
      await sql.run("UPDATE ranked_1v1 SET rating = 900 WHERE user_id = ?", weak);
      await play(sql, strong, weak, FAIRPLAY.duel.pairs.minGames + 1, () => strong);
    }
    const s = FAIRPLAY.duel.pairs;
    const read = async (pairs: number, many: number) => {
      const r = await oneSidedPairs(sql, NOW, { ...s, read: pairs, many: { ...s.many, read: many } } as unknown as typeof s);
      return [r.pairs.map((p) => p.winner.id), r.many.map((m) => m.winner.id), r.cut.pairs, r.cut.many];
    };
    expect(await read(6, accounts)).toEqual([[bob, dee], [main], false, false]);
    expect(await read(1, accounts)).toEqual([[bob], [main], true, false]);
    expect(await read(6, accounts - 1)).toEqual([[bob, dee], [], false, true]);
  });

  it("leaves out residents, however many people they beat", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const { main } = await fed(sql, accounts, 14);
    await sql.run("UPDATE users SET resident = 1 WHERE id = ?", main);
    expect(await manyAt(sql)).toEqual([]);
  });
});

describe("looked at (Jan 1)", () => {
  it("a pair goes off the list, and comes back only once the games after that are one-sided by themselves", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const [ann, bob] = (await people(sql, "Ann", "Bob")) as [string, string];
    await play(sql, ann, bob, 20, () => bob, NOW - 12 * DAY);
    expect(await pairsAt(sql)).toHaveLength(1);
    // (Whichever of the two is named first, and a game played while the page was open is newer than what it showed.)
    expect(await lookedAt(sql, "pair", bob, [ann], NOW - 12 * DAY, "admin:eric@example.com", NOW)).toBe(true);
    expect(await pairsAt(sql)).toEqual([]);
    await settle(sql);
    await play(sql, ann, bob, 14, () => bob, NOW - 6 * DAY);
    expect(await pairsAt(sql)).toEqual([]);
    await settle(sql);
    await play(sql, ann, bob, 10, () => bob, NOW - DAY);
    expect((await pairsAt(sql)).map((p) => p.games)).toEqual([24]);
    // An older page's press never puts the look back.
    await lookedAt(sql, "pair", ann, [bob], NOW - DAY, "admin:eric@example.com", NOW);
    await lookedAt(sql, "pair", ann, [bob], NOW - 12 * DAY, "admin:eric@example.com", NOW);
    expect(await pairsAt(sql)).toEqual([]);
  });

  it("newer games that are one-sided show, though all the pair's games together aren't", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const [ann, bob] = (await people(sql, "Ann", "Bob")) as [string, string];
    await play(sql, ann, bob, 30, () => ann, NOW - 14 * DAY);
    await lookedAt(sql, "pair", ann, [bob], NOW - 14 * DAY, "admin:eric@example.com", NOW);
    await play(sql, ann, bob, 25, () => bob, NOW - DAY);
    expect((await pairsAt(sql)).map((p) => [p.winner.id, p.games])).toEqual([[bob, 25]]);
  });

  // (From the reviewer's probes, Jan 1.)
  it("a look at an account: what its row named stays read, a group it didn't name keeps every game, and a new group shows", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const [main, ...rest] = (await people(sql, "Main", ...Array.from({ length: 8 }, (_, i) => `Alt ${i}`))) as [string, ...string[]];
    const [named, unseen] = [rest.slice(0, 3), rest.slice(3)];
    const feed = async (from: string[], n: number, last: number) => {
      for (const o of from) {
        await play(sql, main, o, n, () => main, last);
        await settle(sql);
      }
    };
    await feed(named, 10, NOW - 20 * DAY);
    await feed(unseen, 6, NOW - 20 * DAY);
    const [row] = await manyAt(sql);
    expect(new Set(row!.from.map((p) => p.loser.id))).toEqual(new Set(named));
    await lookedAt(sql, "many", main, named, row!.lastAt, "admin:eric@example.com", NOW - 19 * DAY);
    expect(await manyAt(sql)).toEqual([]);
    // A few more games don't bring back what was read, also once the oldest of those have left the 30 days.
    await feed(named, 3, NOW - 5 * DAY);
    for (const later of [0, 4, 7]) expect(await manyAt(sql, NOW + later * DAY), `${later} days later`).toEqual([]);
    await feed(unseen, 6, NOW - DAY);
    const [shown] = await manyAt(sql);
    expect([new Set(shown!.from.map((p) => p.loser.id)), shown!.games]).toEqual([new Set(unseen), 12 * unseen.length]);
  });

  it("the buttons: each row's own; one account's look leaves its pairs; a player's press, and a made-up account's, change nothing; no line in fair play's log", async () => {
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql);
    const now = Date.now();
    const [main, ...others] = (await people(sql, "Main", "Alt 1", "Alt 2", "Alt 3")) as [string, ...string[]];
    await sql.run("UPDATE ranked_1v1 SET last_at = ?", now - 20 * DAY);
    // (The first of them twice as many: enough for a pair's own list too.)
    for (const [o, days] of [[others[0]!, 8], [others[0]!, 1], [others[1]!, 1], [others[2]!, 1]] as const) {
      await play(sql, main, o, 14, () => main, now - days * DAY - others.indexOf(o) * 3_600_000);
      await settle(sql);
    }
    const { open, press } = await adminPages(sql, d1, now);
    const rows = async () => {
      const page = await open("/admin/fairplay?status=pairs");
      return [page.includes("One account that gains from several (1)"), page.includes("One-sided pairs (1)")];
    };
    expect(await rows()).toEqual([true, true]);
    expect(await open("/admin/fairplay?status=pairs")).not.toContain("Some may be missing");
    const at = String(now - DAY);
    // (Another site's press never gets this far: index.ts's one Origin check, accounts-audit.test.ts.)
    expect((await press({ list: "many", id: main, others: others.join(" "), up_to: at }, `hc_session=${await createSession(sql, main, now)}`)).status).toBe(404);
    await press({ list: "many", id: "nobody", others: others.join(" "), up_to: at });
    await press({ list: "many", id: main, others: others.join(" "), up_to: "soon" });
    await press({ list: "x", id: main, others: others.join(" "), up_to: at });
    await press({ list: "pair", id: main, others: others.join(" "), up_to: at });
    expect(await sql.all("SELECT * FROM fairplay_looked")).toEqual([]);
    const done = await press({ list: "many", id: main, others: others.join(" "), up_to: at });
    expect([done.status, done.headers.get("location")]).toEqual([303, "https://hunchess.test/admin/fairplay?status=pairs"]);
    expect(await rows()).toEqual([false, true]);
    await press({ list: "pair", id: others[0]!, others: main, up_to: at });
    expect(await rows()).toEqual([false, false]);
    expect((await sql.all<{ by: string }>("SELECT by FROM fairplay_looked")).map((r) => r.by)).toEqual(Array(4).fill("admin:eric@example.com"));
    expect(await sql.all("SELECT * FROM fairplay_log")).toEqual([]);
    // Deleting either account forgets its looks.
    await deleteAccount(sql, (await getUser(sql, others[0]!))!, now);
    expect(new Set((await sql.all<{ b: string }>("SELECT b FROM fairplay_looked")).map((r) => r.b))).toEqual(new Set(others.slice(1)));
  });
});
