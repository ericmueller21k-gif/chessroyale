import { describe, expect, it } from "vitest";
import { FAIRPLAY } from "@chessroyale/core";
import { deleteAccount } from "../src/account-data.ts";
import { createGuest, ensureSchema, getUser, type Sql } from "../src/accounts.ts";
import { gainsFromMany, manyBars, oneSided, pairRead } from "@chessroyale/anticheat";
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
    const [old] = (await oneSidedPairs(sql, NOW)).many;
    await lookedAt(sql, "many", main, old!.from.map((p) => p.loser.id), old!.lastAt, BY, NOW);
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
    await lookedAt(sql, "many", main, row!.from.map((p) => p.loser.id), row!.lastAt, BY, NOW);
    for (const o of others) await feed(sql, main, o, 6, NOW - DAY);
    // Twelve games each, all won, and no admin ever saw a row naming them.
    expect((await oneSidedPairs(sql, NOW)).many.map((m) => m.from.length)).toEqual([5]);
  });

  it("a look at a pair leaves the account's row, and a look at the loser leaves it too", async () => {
    const { sql, who } = await fresh();
    const main = await who("Main");
    const alts = [await who("A"), await who("B"), await who("C")];
    for (const a of alts) await feed(sql, main, a, 20, NOW - DAY);
    await lookedAt(sql, "pair", main, [alts[0]!], NOW - DAY, BY, NOW);
    await lookedAt(sql, "many", alts[1]!, [main], NOW - DAY, BY, NOW);
    const r = await oneSidedPairs(sql, NOW);
    expect([r.pairs.length, r.many.map((m) => m.from.length)]).toEqual([2, [3]]);
  });

  it("a banned account's deletion takes its looks; no case or log line from a look", async () => {
    const { sql, who } = await fresh();
    const [a, b] = [await who("A"), await who("B")];
    await lookedAt(sql, "pair", a, [b], NOW - DAY, BY, NOW);
    await lookedAt(sql, "many", b, [a], NOW - DAY, BY, NOW);
    expect([await sql.all("SELECT * FROM fairplay_cases"), await sql.all("SELECT * FROM fairplay_log")]).toEqual([[], []]);
    await sql.run("INSERT INTO fairplay_cases (user_id, status, opened_at, updated_at) VALUES (?, 'banned', ?, ?)", a, NOW, NOW);
    await deleteAccount(sql, (await getUser(sql, a))!, NOW);
    expect(await sql.all("SELECT * FROM fairplay_looked")).toEqual([]);
    expect((await sql.all("SELECT * FROM fairplay_cases")).length).toBe(1);
  });

  it("odd presses store nothing", async () => {
    const { sql, who } = await fresh();
    const [a, b] = [await who("A"), await who("B")];
    for (const [list, id, others, at] of [["many", "", [b], 5], ["many", a, [""], 5], ["many", a, [a], 5], ["many", a, [], 5], ["pair", a, ["x"], 5], ["pair", a, [b, b], 5], ["pair", a, [b], NaN], ["pair", a, [b], 1e300], ["pair", a, [b], 0]] as const)
      expect(await lookedAt(sql, list, id, others, at, BY, NOW), `${list} ${id} ${others} ${at}`).toBe(false);
    expect(await lookedAt(sql, "many", a, [b, b, "x"], NOW + 400 * DAY, BY, NOW)).toBe(true);
    expect(await sql.all("SELECT list, a, b, at FROM fairplay_looked")).toEqual([{ list: "many", a, b, at: NOW }]);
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

describe("against a plain count of every pair, with no narrowing in SQL", () => {
  it.each([1, 2, 3, 4, 5, 6])("random months with looks, seed %i: the same two lists", async (seed) => {
    const { sql, who } = await fresh();
    const s = FAIRPLAY.duel.pairs;
    let x = seed * 7919;
    const rnd = () => { x = (x + 0x6d2b79f5) | 0; let y = Math.imul(x ^ (x >>> 15), 1 | x); y = (y + Math.imul(y ^ (y >>> 7), 61 | y)) ^ y; return ((y ^ (y >>> 14)) >>> 0) / 4294967296; };
    const ids: string[] = [];
    for (let i = 0; i < 14; i++) ids.push(await who(`P${i}`));
    const games: { w: string; l: string; at: number }[] = [];
    // Each pair has its own slant, which turns around halfway for some of them, as a look's newer games may.
    for (let i = 0; i < ids.length; i++)
      for (let j = i + 1; j < ids.length; j++) {
        const k = Math.floor(rnd() * 36), p = rnd() < 0.4 ? 0.95 : 0.5, turns = rnd() < 0.3;
        for (let g = 0; g < k; g++) {
          const at = NOW - Math.floor(rnd() * 33 * DAY) - 1;
          const win = rnd() < (turns && at > NOW - 12 * DAY ? 1 - p : p);
          const [w, l] = win ? [ids[i]!, ids[j]!] : [ids[j]!, ids[i]!];
          games.push({ w, l, at });
          await game(sql, w, l, at);
        }
      }
    const looks = new Map<string, number>();
    const plain = () => {
      const since = NOW - s.days * DAY;
      const of = (a: string, b: string, after: number) => games.filter((g) => g.at > Math.max(since, after) && ((g.w === a && g.l === b) || (g.w === b && g.l === a)));
      const read = (a: string, b: string, after: number) => pairRead(of(a, b, after).map((g) => ({ me: { rating: 1500, rd: 60 }, opp: { rating: 1500, rd: 60 }, score: (g.w === a ? 1 : 0) as 0 | 1 })));
      const pairs: string[] = [], many: string[] = [];
      for (const a of ids) {
        const up = ids.filter((b) => { const r = b === a ? null : read(a, b, looks.get(`many ${a} ${b}`) ?? 0); return r && r.games > 0 && r.z > 0 && oneSided(r, manyBars(s)); });
        const regulars = ids.filter((b) => b !== a && of(a, b, 0).length >= s.many.minGames).length;
        if (gainsFromMany(up.length, regulars, s)) many.push(`${a}: ${up.sort().join(" ")}`);
        for (const b of ids) if (b !== a) { const [lo, hi] = a < b ? [a, b] : [b, a]; const r = read(a, b, looks.get(`pair ${lo} ${hi}`) ?? 0); if (r.games > 0 && r.z > 0 && oneSided(r, s)) pairs.push(`${a} ${b}`); }
      }
      return { pairs: pairs.sort(), many: many.sort() };
    };
    const real = async () => { const r = await oneSidedPairs(sql, NOW); return { pairs: r.pairs.map((p) => `${p.winner.id} ${p.loser.id}`).sort(), many: r.many.map((m) => `${m.winner.id}: ${m.from.map((p) => p.loser.id).sort().join(" ")}`).sort() }; };
    const first = plain();
    expect(first.pairs.length + first.many.length).toBeGreaterThan(3);
    expect(await real()).toEqual(first);
    // Looks at half of what was shown, as an admin made them 14 days ago.
    const at = NOW - 14 * DAY;
    for (const m of first.many) if (rnd() < 0.5) { const [a, rest] = m.split(": ") as [string, string]; const o = rest.split(" "); await lookedAt(sql, "many", a, o, at, BY, NOW); for (const b of o) looks.set(`many ${a} ${b}`, at); }
    for (const p of first.pairs) if (rnd() < 0.5) { const [a, b] = p.split(" ") as [string, string]; await lookedAt(sql, "pair", a, [b], at, BY, NOW); looks.set(`pair ${[a, b].sort().join(" ")}`, at); }
    const after = plain();
    console.log(`RESULT seed ${seed}: before ${first.pairs.length}/${first.many.length}, after ${after.pairs.length}/${after.many.length}, looks ${looks.size}`);
    expect(await real()).toEqual(after);
  });
});
