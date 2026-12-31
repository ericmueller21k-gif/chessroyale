import { describe, expect, it } from "vitest";
import { FAIRPLAY } from "@chessroyale/core";
import { createGuest, createSession, ensureSchema, type Sql } from "../src/accounts.ts";
import { handleAdmin } from "../src/admin.ts";
import { oneSidedPairs } from "../src/fairplay-pairs.ts";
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

describe("one-sided pairs on the review page", () => {
  it("lists the one who won them all, from either color, with what the ratings said; an even pair isn't there; nothing is stored", async () => {
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql);
    const [ann, bob, cat, dan] = (await people(sql, "Ann", "Bob", "Cat", "Dan")) as [string, string, string, string];
    await play(sql, ann, bob, 33, () => bob);
    await play(sql, cat, dan, 30, (i) => (i % 4 < 2 ? cat : dan));
    const found = await oneSidedPairs(sql, NOW);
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
    const eric = (await createGuest(sql, now, "Eric")).user;
    await sql.run("UPDATE users SET email = 'eric@example.com' WHERE id = ?", eric.id);
    const cookie = `hc_session=${await createSession(sql, eric.id, now)}`;
    const open = async (at: string) => (await handleAdmin(new Request(`https://hunchess.test${at}`, { headers: { cookie } }), { DB: d1, ADMIN_EMAILS: "eric@example.com" }))!.text();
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
    expect(await oneSidedPairs(sql, NOW)).toHaveLength(1);
    expect(await oneSidedPairs(sql, NOW + 25 * DAY)).toEqual([]);
    for (const set of ["unrated = 1", "event = 'cup'", "test_ladder = 1", "pre = NULL"]) {
      const column = set.split(" ")[0]!;
      const kept = await sql.all<{ id: string; v: unknown }>(`SELECT id, ${column} AS v FROM ranked_1v1_games`);
      await sql.run(`UPDATE ranked_1v1_games SET ${set}`);
      expect(await oneSidedPairs(sql, NOW), set).toEqual([]);
      for (const k of kept) await sql.run(`UPDATE ranked_1v1_games SET ${column} = ? WHERE id = ?`, k.v as string | null, k.id);
    }
    for (const column of ["resident", "test"]) {
      await sql.run(`UPDATE users SET ${column} = 1 WHERE id = ?`, ann);
      expect(await oneSidedPairs(sql, NOW), column).toEqual([]);
      await sql.run(`UPDATE users SET ${column} = NULL WHERE id = ?`, ann);
    }
    expect(await oneSidedPairs(sql, NOW)).toHaveLength(1);
    await sql.run("DELETE FROM users WHERE id = ?", ann);
    expect(await oneSidedPairs(sql, NOW)).toEqual([]);
  });
});
