import { describe, expect, it } from "vitest";
import { FAIRPLAY } from "@chessroyale/core";
import { deleteAccount } from "../src/account-data.ts";
import { createGuest, ensureSchema, getUser, type Sql } from "../src/accounts.ts";
import { lookedAt, oneSidedPairs } from "../src/fairplay-pairs.ts";
import { memoryDb } from "./memory-db.ts";

/** The reviewer's probes for "one account that gains from several" and "Looked at" (made-up players). */
const DAY = 86_400_000;
const NOW = Date.UTC(2027, 0, 1, 12);
const BY = "admin:eric@example.com";
let n = 0;
async function game(sql: Sql, winner: string, loser: string, at: number, rw = 1500, rl = 1500) {
  const white = n++ % 2 === 0;
  const pre = JSON.stringify(white ? { w: { r: rw, rd: 60 }, b: { r: rl, rd: 60 } } : { w: { r: rl, rd: 60 }, b: { r: rw, rd: 60 } });
  await sql.run(
    "INSERT INTO ranked_1v1_games (id, white_id, black_id, control, result, reason, moves, times, started_at, ended_at, pre, white_points, black_points, nonce) VALUES (?, ?, ?, 'blitz', ?, 'resign', '', '', ?, ?, ?, ?, ?, 'n')",
    `g${n}`, white ? winner : loser, white ? loser : winner, white ? "1-0" : "0-1", at - 60_000, at, pre, white ? 12 : -12, white ? -12 : 12,
  );
}
async function fresh() {
  const db = memoryDb();
  await ensureSchema(db.sql);
  const who = async (name: string) => (await createGuest(db.sql, NOW - 90 * DAY, name)).user.id;
  return { ...db, who };
}
const feed = async (sql: Sql, main: string, alt: string, games: number, last: number) => {
  for (let i = 0; i < games; i++) await game(sql, main, alt, last - i * 3_600_000);
};

describe("looked at", () => {
  it("a look at the account doesn't hide a new group that starts after it", async () => {
    const { sql, who } = await fresh();
    const main = await who("Main");
    for (let i = 0; i < 3; i++) await feed(sql, main, await who(`Old ${i}`), 8, NOW - 15 * DAY);
    await lookedAt(sql, main, null, (await oneSidedPairs(sql, NOW)).many[0]!.lastAt, BY, NOW);
    expect((await oneSidedPairs(sql, NOW)).many).toEqual([]);
    for (let i = 0; i < 3; i++) await feed(sql, main, await who(`New ${i}`), 8, NOW - DAY);
    expect((await oneSidedPairs(sql, NOW)).many.map((m) => m.from.length)).toEqual([3]);
  });

  it("a group the row never showed keeps the games it had before the look", async () => {
    const { sql, who } = await fresh();
    const main = await who("Main");
    for (let i = 0; i < 3; i++) await feed(sql, main, await who(`Old ${i}`), 8, NOW - 10 * DAY);
    const others = [];
    for (let i = 0; i < 5; i++) others.push(await who(`Unseen ${i}`));
    for (const o of others) await feed(sql, main, o, 6, NOW - 11 * DAY);
    const [row] = (await oneSidedPairs(sql, NOW)).many;
    expect(row!.from).toHaveLength(3);
    await lookedAt(sql, main, null, row!.lastAt, BY, NOW);
    for (const o of others) await feed(sql, main, o, 6, NOW - DAY);
    // Twelve games each, all won, and no admin ever saw a row naming them.
    expect((await oneSidedPairs(sql, NOW)).many.map((m) => m.from.length)).toEqual([5]);
  });

  it("a look at a pair leaves the account's row, and a look at the loser leaves it too", async () => {
    const { sql, who } = await fresh();
    const main = await who("Main");
    const alts = [await who("A"), await who("B"), await who("C")];
    for (const a of alts) await feed(sql, main, a, 20, NOW - DAY);
    await lookedAt(sql, main, alts[0]!, NOW - DAY, BY, NOW);
    await lookedAt(sql, alts[1]!, null, NOW - DAY, BY, NOW);
    const r = await oneSidedPairs(sql, NOW);
    expect([r.pairs.length, r.many.map((m) => m.from.length)]).toEqual([2, [3]]);
  });

  it("a banned account's deletion takes its looks; no case or log line from a look", async () => {
    const { sql, who } = await fresh();
    const [a, b] = [await who("A"), await who("B")];
    await lookedAt(sql, a, b, NOW - DAY, BY, NOW);
    await lookedAt(sql, a, null, NOW - DAY, BY, NOW);
    expect([await sql.all("SELECT * FROM fairplay_cases"), await sql.all("SELECT * FROM fairplay_log")]).toEqual([[], []]);
    await sql.run("INSERT INTO fairplay_cases (user_id, status, opened_at, updated_at) VALUES (?, 'banned', ?, ?)", a, NOW, NOW);
    await deleteAccount(sql, (await getUser(sql, a))!, NOW);
    expect(await sql.all("SELECT * FROM fairplay_looked")).toEqual([]);
    expect((await sql.all("SELECT * FROM fairplay_cases")).length).toBe(1);
  });

  it("odd presses store nothing", async () => {
    const { sql, who } = await fresh();
    const a = await who("A");
    for (const [id, other, at] of [["", null, 5], [a, "", 5], [a, a, 5], [a, "x", 5], [a, null, NaN], [a, null, 1e300], [a, null, 0]] as const) expect(await lookedAt(sql, id, other, at, BY, NOW), `${id} ${other} ${at}`).toBe(false);
    expect(await lookedAt(sql, a, null, NOW + 400 * DAY, BY, NOW)).toBe(true);
    expect(await sql.all("SELECT at FROM fairplay_looked")).toEqual([{ at: NOW }]);
  });
});

describe("the read's cap", () => {
  it("accounts that gain from several are still listed when a thousand pairs of strong players lead by more", async () => {
    const { sql, who } = await fresh();
    const main = await who("Main");
    for (let i = 0; i < 5; i++) await feed(sql, main, await who(`Alt ${i}`), 7, NOW - DAY);
    expect((await oneSidedPairs(sql, NOW)).many).toHaveLength(1);
    // Strong players who beat weaker regulars 8 to 0, as their ratings say they should: nothing to list.
    const weak = [];
    for (let i = 0; i < 50; i++) weak.push(await who(`Weak ${i}`));
    for (let s = 0; s < FAIRPLAY.duel.pairs.read / 50; s++) {
      const strong = await who(`Strong ${s}`);
      for (const w of weak) for (let g = 0; g < 8; g++) await game(sql, strong, w, NOW - DAY * (1 + g), 2400, 1000);
    }
    expect((await oneSidedPairs(sql, NOW)).many.map((m) => m.winner.id)).toEqual([main]);
  }, 60_000);
});
