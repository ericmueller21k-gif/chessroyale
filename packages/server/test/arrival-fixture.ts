import { vi } from "vitest";
import { createSession } from "../src/accounts.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * Accounts as they arrive (the home page's first requests), for arrival.test.ts: a fresh one, one with a bit of everything, and an
 * admin with the same. Every id and time is fixed, so an answer can be compared letter for letter.
 */
export const NOW = Date.UTC(2026, 11, 21, 20, 30);
const DAY = 86_400_000;
const MIN = 60_000;
export const ADMIN = "boss@example.com";

type Db = ReturnType<typeof memoryDb>;
/** One row, its columns by name. */
export function put(db: Db, table: string, row: Record<string, string | number | null>): void {
  const cols = Object.keys(row);
  db.db.prepare(`INSERT INTO ${table} (${cols.join(", ")}) VALUES (${cols.map(() => "?").join(", ")})`).run(...Object.values(row));
}

/** A signed-in account and its session cookie. */
export async function signedIn(db: Db, id: string, name: string, email: string | null): Promise<string> {
  put(db, "users", { id, name, email, created_at: NOW - 90 * DAY, last_seen: NOW - DAY, age_ok_at: NOW - 90 * DAY });
  put(db, "ledger_accounts", { user_id: id, account: `acct-${id}` });
  return `hc_session=${await createSession(db.sql, id, NOW - DAY)}`;
}

/** A bit of everything `/api/me` answers with, for `id`. */
export function everything(db: Db, id: string): void {
  db.db.prepare("UPDATE users SET pawn_color = 'black', chat_on = 1, email_updates = 1, country = 'CA', chargebacks = 1, chargeback_seen = 0 WHERE id = ?").run(id);
  // (Old crates with no series, moved into Winter Crates as the locker is read: a write in the middle of the reads.)
  put(db, "wallets", { user_id: id, coins: 1234, crates: 2, crate_keys: 3, xp: 5678, boss_picks: 1, boost_crates: 2, boost_minutes: 45, crate_bonus: 1, tickets: 9 });
  const modes = ["crowd", "classic", "boss", "crowd", "squads"];
  for (let i = 0; i < 25; i++)
    put(db, "results", {
      user_id: id, mode: modes[i % 5]!, online: i % 6 ? 1 : 0, placement: 1 + (i % 7), players: 100, team_won: i % 3 === 0 ? null : i % 2, rating: i % 4 ? 1500 + i : null,
      played_at: NOW - (30 - Math.floor(i / 2)) * DAY, ranked: i % 5 === 1 ? 0 : 1, held: i === 24 ? 1 : 0, abandoned: i % 9 === 0 ? 1 : 0, play_ms: i * 5000, moves: i,
    });
  put(db, "ranked_1v1", { user_id: id, rating: 2300, rd: 60, games: 30, wins: 20, losses: 9, draws: 1, ladder: 2350, last_at: NOW - 3 * MIN, peak: 2400, streak: 4 });
  put(db, "users", { id: `rival-${id}`, name: "Rival", created_at: 1, last_seen: 1 });
  for (let i = 0; i < 7; i++)
    put(db, "ranked_1v1_games", { id: `g${i}-${id}`, white_id: i % 2 ? id : `rival-${id}`, black_id: i % 2 ? `rival-${id}` : id, control: "5+0", result: i % 3 ? "1-0" : "1/2-1/2", reason: "mate", moves: i % 2 ? "e2e4" : "", times: "", started_at: 1, ended_at: 10 + i, nonce: "n", white_points: i, black_points: -i });
  put(db, "ranked_modes", { user_id: id, mode: "crowd", rating: 1500, rd: 90, games: 12, wins: 2, ladder: 640, peak: 700, last_at: NOW - 20 * MIN });
  put(db, "ranked_modes", { user_id: id, mode: "squads", rating: 1500, rd: 90, games: 1, wins: 0, ladder: null, peak: null, last_at: NOW - DAY });
  // (More marks in one mode than are read, so the others' must still be found; two at one time, in the order they were written.)
  for (let i = 0; i < 230; i++) put(db, "ranked_conduct", { user_id: id, match_id: `c${i}`, at: NOW - i * MIN, mode: "crowd", kind: i % 3 ? "leave" : "dodge", games: 12 - (i % 12), rp: -i, nonce: "n" });
  put(db, "ranked_conduct", { user_id: id, match_id: "s1", at: NOW - 300 * MIN, mode: "squads", kind: "dodge", games: 1, rp: -5, nonce: "n" });
  put(db, "ranked_conduct", { user_id: id, match_id: "d1", at: NOW - 2 * MIN, mode: "1v1", kind: "leave", games: 30, rp: -11, nonce: "n" });
  put(db, "ranked_conduct", { user_id: id, match_id: "d2", at: NOW - 2 * MIN, mode: "1v1", kind: "dodge", games: 30, rp: -7, nonce: "n" });
  put(db, "chat_mod_log", { user_id: id, at: NOW - 3 * DAY, action: "ban", until: NOW + DAY, by: "admin", note: "Be kind.", seen: 1 });
  put(db, "chat_mod_log", { user_id: id, at: NOW - 2 * DAY, action: "warn", by: "admin", note: "Last warning.", seen: 0 });
  put(db, "rank_protection", { user_id: id, mode: "squads", match: "m1", points: 12, listed_at: 1, paid_at: NOW - DAY });
  put(db, "rank_protection", { user_id: id, mode: "1v1", match: "m2", points: 8, listed_at: 1, paid_at: NOW - 2 * DAY });
  const op = (op_id: string, reason: string) => put(db, "ledger", { op_id, leg: 0, account: `acct-${id}`, asset_kind: "xp", asset_id: "", delta: 1, reason, created_at: NOW - DAY, nonce: op_id });
  const day0 = Date.UTC(2026, 11, 21, 6);
  for (const d of [0, 1, 2, 5, 6]) op(`daily:${day0 - d * DAY}:acct-${id}`, "daily");
  op(`claus-crate:acct-${id}`, "claus crate");
  for (const [crate, n] of [["winter-1", 2], ["beta-001", 1], ["bonus:winter-1", 1], ["gone", 0]] as const) put(db, "series_crates", { user_id: id, crate, n });
  for (const [boss, n] of [["tiger", 4], ["babur", 1], ["pig", 0]] as const) put(db, "boss_tokens", { user_id: id, boss, n });
  ["boss-tiger", "boss-babur", "boss-tiger", "bonus:boss-pig"].forEach((crate, i) => put(db, "boss_crates", { id: `bc${i}-${id}`, user_id: id, crate, bought_at: i }));
  put(db, "welcome_crates", { user_id: id, milestone: 5, granted_at: 1, games: 5, seen_at: 2, opened_at: 3, item_id: `it1-${id}`, def: "x" });
  ["beanie", "candy-cane", "santa-hat", "christmas-board"].forEach((def, i) => put(db, "items", { id: `it${i}-${id}`, user_id: id, def, color: "#ab12cd", color2: i ? "#010203" : null, blemish: 0.1234567890123456 / (i + 1), seed: 77 + i, crate: "winter-1", fischer: i % 2, created_at: 5 + i, no_trade: i === 2 ? 1 : null }));
  put(db, "equipped_items", { user_id: id, slot: "weapon", item_id: `it1-${id}` });
  put(db, "equipped_items", { user_id: id, slot: "head", item_id: `it0-${id}` });
  for (const item_id of ["king-void", "king-storm", "board-gold-board"]) put(db, "inventory", { user_id: id, item_id, acquired_at: 1 });
  put(db, "equipped", { user_id: id, slot: "king", item_id: "king-storm" });
  put(db, "equipped", { user_id: id, slot: "board", item_id: `it3-${id}` });
  put(db, "chat_picks", { user_id: id, lines: '["good-luck"]', emoji: null });
}

/** The clock held at NOW (Date only: timers run). */
export const holdClock = () => vi.useFakeTimers({ toFake: ["Date"], now: NOW });

/** D1 over the test's database, each statement and round trip (a statement alone, or a batch) counted; `fail` may refuse a trip, `hold` keep a write waiting. */
export function counting(d1: D1Database) {
  const n = { statements: 0, trips: 0, fail: null as ((trip: number, sqls: string[]) => string | null) | null, hold: null as ((sql: string) => Promise<unknown> | null) | null };
  type S = { sql: string; bind(...p: unknown[]): S; run(): Promise<unknown>; first(): Promise<unknown>; all(): Promise<unknown> };
  const ask = (sqls: string[]) => {
    n.trips++;
    n.statements += sqls.length;
    const refused = n.fail?.(n.trips, sqls);
    if (refused) throw new Error(refused);
  };
  const inner = new WeakMap<S, S>();
  const wrap = (s: S): S => {
    const out: S = { sql: s.sql, bind: (...p) => wrap(s.bind(...p)), run: async () => (ask([s.sql]), await n.hold?.(s.sql), s.run()), first: async () => (ask([s.sql]), s.first()), all: async () => (ask([s.sql]), s.all()) };
    inner.set(out, s);
    return out;
  };
  const real = d1 as unknown as { prepare(q: string): S; batch(s: unknown[]): Promise<unknown> };
  const db = { prepare: (q: string) => wrap(real.prepare(q)), batch: async (ss: S[]) => (ask(ss.map((s) => s.sql)), real.batch(ss.map((s) => inner.get(s)!))) } as unknown as D1Database;
  return { db, n };
}
