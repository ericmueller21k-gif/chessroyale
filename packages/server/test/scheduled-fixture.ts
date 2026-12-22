import { FAIRPLAY, GUEST, PAYMENTS, RANKED_1V1, RANK_PROTECTION, WEEKLY_CUP } from "@chessroyale/core";
import { matchSignals, type FairMove } from "@chessroyale/anticheat";
import { START_FEN, applyMove, legalMoves } from "@chessroyale/chess";
import { createGuest, ensureSchema, signInWithIdentity, type Sql, type User } from "../src/accounts.ts";
import { setCase } from "../src/fairplay.ts";
import type { DeepSearch } from "../src/fairplay-deep.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * The 15-minute scheduled run at its worst (index.ts `scheduled`): every job with as much waiting as one run takes, and D1's queries
 * counted as Cloudflare counts them: each statement asked alone is one, a batch is one, whatever it holds (Cloudflare's D1 limits, "Batch limits").
 */
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
/** The ledger check's run, also in the deep re-check's off-peak hours. */
export const NOW = Date.UTC(2026, 11, 28, 9, 0);

/** The jobs, by the function each one's queries are made in (the first found in the call's stack; the ledger check's reads go together through reads.ts). */
const JOBS = [
  "checkAlerts", "eventsCron", "ledgerCheck", "coinsDay", "purgeIdleGuests", "eraseClosed", "purgeDuelGames", "purgeReplays", "retryRefunds", "stuckRefunds", "sweepCheckouts",
  "eraseOldSales", "payPointsBackNow", "bossGuardRun", "deepCheckRun", "duelRun", "pruneProblems", "purgeEmailCodes", "purgeSessions", "pruneChatMod", "pruneTrades",
  "pruneMatches", "foldEtchings", "purgeConduct", "purgeTokenDrops", "ensureSchema",
];

/** D1 over the test's database, its queries counted, in all and by job; `fail` may refuse one (true), or fail it with an error of its own words. */
export function countingD1(d1: D1Database) {
  const n = { queries: 0, statements: 0, by: {} as Record<string, number>, fail: null as ((job: string, q: string, params: unknown[]) => boolean | string) | null };
  type S = { sql: string; params: unknown[]; bind(...p: unknown[]): S; run(): Promise<unknown>; first(): Promise<unknown>; all(): Promise<unknown> };
  const ask = (ss: S[]) => {
    const depth = Error.stackTraceLimit;
    Error.stackTraceLimit = 60;
    const stack = new Error().stack ?? "";
    Error.stackTraceLimit = depth;
    const job = JOBS.find((j) => new RegExp(`\\b${j}\\b`).test(stack)) ?? (/reads\.ts/.test(stack) ? "ledgerCheck" : /problems\.ts/.test(stack) ? "errors" : "other");
    n.queries++;
    n.statements += ss.length;
    n.by[job] = (n.by[job] ?? 0) + 1;
    const no = ss.map((s) => n.fail?.(job, s.sql, s.params)).find(Boolean);
    if (no) throw new Error(typeof no === "string" ? no : "D1_ERROR: refused by the test: SQLITE_AUTH");
  };
  const inner = new WeakMap<S, S>();
  const wrap = (s: S): S => {
    const out: S = { sql: s.sql, params: s.params, bind: (...p) => wrap(s.bind(...p)), run: async () => (ask([s]), s.run()), first: async () => (ask([s]), s.first()), all: async () => (ask([s]), s.all()) };
    inner.set(out, s);
    return out;
  };
  const real = d1 as unknown as { prepare(q: string): S; batch(s: unknown[]): Promise<unknown> };
  const db = { prepare: (q: string) => wrap(real.prepare(q)), batch: async (ss: S[]) => (ask(ss), real.batch(ss.map((s) => inner.get(s)!))) } as unknown as D1Database;
  return { db, n };
}

/** A legal game, the same for a seed. */
export function line(seed: number, plies = 12): string[] {
  let x = seed;
  let fen = START_FEN;
  return Array.from({ length: plies }, () => {
    const legal = legalMoves(fen);
    x = (x * 1103515245 + 12345) % 2147483648;
    const m = legal[x % legal.length]!;
    fen = applyMove(fen, m);
    return m;
  });
}

/** An engine user's match of 20 counted moves, the first `read` of them deep-checked already. */
export const engineMatch = (read = 0): FairMove[] =>
  Array.from({ length: 20 }, (_, i) => ({
    ply: 14 + 2 * i, fen: "8/8/8/8/8/8/8/K6k w - - 0 1", move: "a1a2", best: "a1a2", loss: 0, bestExp: 0.55, near: 1, gap: 3, crowd: 40, crowdFound: i % 4 === 0 ? 2 : 24, thinkMs: 3500, away: 0, legal: 3,
    top: ["a1a2", "a1b1", "a1b2"], ...(i < read ? { deep: { best: "a1a2", rank: 1, loss: 0, top: ["a1a2", "a1b1", "a1b2"] } } : {}),
  }));
export const engineSearch: DeepSearch = async (_fen, moves) => moves.map((m) => ({ move: m, expected: m === "a1a2" ? 0.55 : 0.5 }));

export async function world() {
  const m = memoryDb();
  await ensureSchema(m.sql, m.d1);
  const { sql } = m;
  let n = 0;
  const guest = async (at = NOW - 40 * DAY) => (await createGuest(sql, at, `P${++n}`)).user;
  const player = async (at = NOW - 40 * DAY): Promise<User> => signInWithIdentity(sql, await guest(at), "email", `p${n}@example.com`, {}, at);
  return { ...m, guest, player };
}
type World = Awaited<ReturnType<typeof world>>;

/** `count` players with a boss battle the guard hasn't read, the first waiting longest. */
export async function bossBattles({ sql, guest }: World, count: number) {
  const ids: string[] = [];
  for (let i = 0; i < count; i++) {
    ids.push((await guest()).id);
    await sql.run("INSERT INTO fairplay_bosses (user_id, at, kind, battle, level, floor, outcome, moves, ms) VALUES (?, ?, 'tower', ?, 1200, 3, 'won', 30, 240000)", ids[i], NOW - DAY + i, `t${i}`);
  }
  return ids;
}

/** `count` players in review, each with a match of `left` positions the deep re-check hasn't read, whose reading pools them. */
export async function deepMatches({ sql, player }: World, count: number, left: number) {
  const ids: string[] = [];
  for (let i = 0; i < count; i++) {
    const u = await player();
    ids.push(u.id);
    const moves = engineMatch(20 - left);
    const s = matchSignals(moves, null);
    for (const queued of [0, 1])
      await sql.run(
        "INSERT INTO fairplay_matches (user_id, lobby, mode, played_at, counted, perf, score, level, summary, moves, keep_until, deep_done, deep_queued) VALUES (?, ?, 'crowd', ?, ?, ?, ?, 'review', ?, ?, ?, ?, ?)",
        u.id, `M${queued}`, NOW - DAY + i * MIN + queued, s.counted, s.perf, s.score, JSON.stringify(matchSignals(queued ? moves : engineMatch(20), null)), JSON.stringify(moves), NOW + 20 * DAY, 1 - queued, queued,
      );
    await sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, peak) VALUES (?, 1700, 60, 20, 10, 10, 0, 500, 500)", u.id);
    await sql.run("INSERT INTO fairplay_cases (user_id, status, reason, opened_at, updated_at) VALUES (?, 'review', 'a match scored 14', ?, ?)", u.id, NOW - DAY, NOW - DAY);
  }
  return ids;
}

const GAME = `INSERT INTO ranked_1v1_games (id, white_id, black_id, control, result, reason, moves, times, started_at, ended_at, nonce, pre, checked, fair_at, event)
  VALUES (?, ?, ?, 'blitz', '1-0', 'resign', ?, ?, ?, ?, 'x', ?, ?, ?, ?)`;
const PRE = JSON.stringify({ w: { r: 1500, rd: 200, g: 0 }, b: { r: 1500, rd: 200, g: 0 } });
/** `count` ranked games nobody scored in time, the oldest first, each between two players of its own. */
export async function lateGames({ sql, player }: World, count: number) {
  const ids: string[] = [];
  for (let i = 0; i < count; i++) {
    const [w, b] = [await player(), await player()];
    for (const u of [w, b]) await sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws) VALUES (?, 1500, 200, 1, 1, 0, 0)", u.id);
    const moves = line(100 + i);
    const at = NOW - (FAIRPLAY.duel.programWaitHours + 10) * HOUR + i * MIN;
    ids.push(`L${"ABCDEFGHJK"[i % 10]}${"ABCDEFGHJK"[Math.floor(i / 10) % 10]}AA-${at}`);
    await sql.run(GAME, ids[i], w.id, b.id, moves.join(" "), moves.map(() => 3000).join(","), at - 5 * MIN, at, PRE, null, null, null);
  }
  return ids;
}

/** Every other job's most: what the short jobs of one run can find waiting. */
export async function shortJobs(w: World) {
  const { sql, player, guest } = w;
  // Alerts: chat reports, replays waiting too long, a Cup clock failing (each a post).
  const a = await player();
  const b = await player();
  await sql.run("INSERT INTO meta (key, value) VALUES ('schedule-test', '1')");
  await sql.run("INSERT INTO reports (reporter, target, match, reason, at) VALUES (?, ?, 'day', ?, ?)", a.id, b.id, FAIRPLAY.reports.chatReason, NOW - HOUR);
  await sql.run("INSERT INTO event_log (at, event_id, by, action, detail) VALUES (?, 'wc-1', 'clock', 'step failed', 'x')", NOW - MIN);
  // The judges' checks past their keep; friend trades past theirs.
  await sql.run("INSERT INTO judge_replays (id, kind, match, accounts, fen, moves, nodes, job, board, created_at) VALUES ('r', 'lone', 'm', '[]', 'x', '[]', 1, '{}', '{}', ?)", NOW - 30 * DAY);
  await sql.run("INSERT INTO trades (id, a, b, status, version, nonce, created_at, updated_at) VALUES ('t', ?, ?, 'done', 1, 'x', 1, 1)", a.id, b.id);
  // Guests unused too long, closed accounts past their days.
  for (let i = 0; i < GUEST.purgePerRun + 5; i++) await guest(NOW - (GUEST.idleDays + 10) * DAY);
  for (let i = 0; i < PAYMENTS.closed.erasePerRun + 1; i++) await sql.run("UPDATE users SET closed_at = ?, closed_reason = 'chargebacks' WHERE id = ?", NOW - (PAYMENTS.closed.keepDays + 1) * DAY, (await player()).id);
  // Ranked games past keeping: more than a run clears.
  const { atOnce, rounds } = RANKED_1V1.gamesClear;
  await sql.run(
    `INSERT INTO ranked_1v1_games (id, white_id, black_id, control, result, reason, moves, times, started_at, ended_at, nonce, checked, fair_at)
     SELECT 'OLD' || value, ?1, ?2, 'blitz', '1-0', 'resign', 'e2e4 e7e5', '1,1', ?3, ?3 + value, 'x', '{}', 1 FROM (WITH RECURSIVE k(value) AS (SELECT 1 UNION ALL SELECT value + 1 FROM k WHERE value < ?4) SELECT value FROM k)`,
    a.id, b.id, NOW - (RANKED_1V1.gamesKeepDays + 2) * DAY, atOnce * rounds + 10,
  );
  // Refunds whose money failed; checkouts paid with a card we don't take, whose events never came.
  for (let i = 0; i < 25; i++) {
    const at = NOW - HOUR;
    await sql.run("INSERT INTO purchases (session_id, ref, user_id, pack, coins, cents, status, payment_intent, created_at, paid_at) VALUES (?, ?, ?, 'p', 500, 499, 'refunded', 'pi', ?, ?)", `fake_${i}`, `f${i}`, a.id, at, at);
    await sql.run("INSERT INTO refunds (op_id, session_id, user_id, kind, cents, status, created_at) VALUES (?, ?, ?, 'coins', 499, 'pending', ?)", `op${i}`, `fake_${i}`, a.id, at);
    await sql.run("INSERT INTO purchases (session_id, ref, user_id, pack, coins, cents, status, created_at) VALUES (?, ?, ?, 'p', 500, 499, 'pending', ?)", `cs_test_${i}`, `c${i}`, a.id, NOW - 5 * HOUR);
  }
  // Accounts whose balances and ledger disagree.
  for (let i = 0; i < 25; i++) await sql.run("INSERT INTO wallets (user_id, coins) VALUES (?, 7) ON CONFLICT (user_id) DO UPDATE SET coins = coins + 7", (await player()).id);
  // Points back owed after a person's ban.
  const cheat = await player();
  await setCase(sql, cheat.id, "banned", "admin:e@example.com", "engine", NOW - HOUR);
  for (let i = 0; i < RANK_PROTECTION.payBatch + 5; i++) {
    const v = await player();
    await sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, peak) VALUES (?, 1500, 60, 20, 10, 10, 0, 500, 500)", v.id);
    await sql.run("INSERT INTO rank_protection (user_id, mode, match, cheater, points, listed_at) VALUES (?, '1v1', ?, ?, 10, ?)", v.id, `m${i}`, cheat.id, NOW - HOUR);
  }
  // A Weekly Cup just over: its prizes' games, and those just below, asked of the deep check for the first time.
  await sql.run("INSERT INTO events (id, kind, starts_at, status, rounds, round, paid, checked_in, ended_at, updated_at) VALUES ('wc-2026-12-26', 'weekly', ?, 'checking', 7, 7, ?, 64, ?, ?)", NOW - 40 * HOUR, WEEKLY_CUP.prizes.length, NOW - 38 * HOUR, NOW);
  const settled = JSON.stringify({ w: { done: true, src: "devices", at: 1, m: [] }, b: { done: true, src: "devices", at: 1, m: [] } });
  for (let p = 1; p <= WEEKLY_CUP.checkTop; p++) {
    const u = await player();
    const foe = await player();
    await sql.run("INSERT INTO event_entries (event_id, user_id, name, seed, registered_at, checked_in_at, place) VALUES ('wc-2026-12-26', ?, 'x', 1500, 1, 1, ?)", u.id, p);
    if (p <= WEEKLY_CUP.prizes.length) await sql.run("INSERT INTO event_payouts (event_id, user_id, place, coins, status) VALUES ('wc-2026-12-26', ?, ?, 100, 'held')", u.id, p);
    for (let r = 1; r <= 7; r++) {
      await sql.run(GAME, `W${p}-${r}`, u.id, foe.id, "e2e4 e7e5", "1,1", NOW - 39 * HOUR, NOW - 39 * HOUR, PRE, settled, NOW - 38 * HOUR, "wc-2026-12-26");
      await sql.run("INSERT INTO event_games (event_id, round, board, white_id, black_id, game_id, result, started_at) VALUES ('wc-2026-12-26', ?, ?, ?, ?, ?, '1-0', 1)", r, p, u.id, foe.id, `W${p}-${r}`);
    }
  }
}

/** Stripe answering that every checkout asked about was paid, with a card from a country we don't sell in; Discord taking every post. */
export const outside = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(String(input instanceof Request ? input.url : input));
  const json = (b: unknown) => new Response(JSON.stringify(b), { headers: { "content-type": "application/json" } });
  if (url.hostname !== "api.stripe.com") return new Response(null, { status: 204 });
  if (url.pathname === "/v1/refunds") return json(init?.method === "POST" ? { id: "re_1", amount: 499, status: "succeeded", created: 1, payment_intent: "pi_1" } : { data: [] });
  return json({ id: url.pathname.split("/")[4], status: "complete", payment_status: "paid", amount_subtotal: 499, currency: "usd", total_details: { amount_tax: 0 }, payment_intent: { id: "pi_1", latest_charge: { payment_method_details: { card: { country: "KP" } } } } });
}) as typeof fetch;
