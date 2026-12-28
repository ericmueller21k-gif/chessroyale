/**
 * Ranked 1 v 1's test ladder (Eric, Dec 11: "I just want to be able to queue 1v1, bots sit and join ... I just like have a button that
 * just says like win ... we don't want to flag anything that shouldn't be flagged ... I want to like climb the ladder, see how everything
 * feels"; docs/decisions/2026-12-12-test-ladder.md; docs/areas/ranked.md, "The test ladder"). Every number is in TEST_LADDER (core).
 *
 * **The gate, in one place** (`testLadderOn`): an admin (ADMIN_EMAILS, admin.ts isAdmin) whose own account has the test ladder switched on
 * (`users.test_ladder` = 1). Only an admin can switch it, and only for their own account (`handleTestLadder`: an admin's session from the
 * last ADMIN.sessionHours, admin.ts adminSession; the e2e's key with a session on its local server). No email or account id is in the code.
 *
 * With it on, ranked 1 v 1's queue (index.ts duelRoute) seats the tester against the server's own bot after a short wait (`seatTestLadder`):
 * the game is a normal ranked 1 v 1 (DuelGame) whose second seat the room plays itself (duel-room.ts, `testLadder`), and the tester's match
 * menu has Win and Lose. What it does:
 *   - only the tester's rank moves (`recordTestLadder`), against an opponent at their own level (`testBotRecord`), with XP and play coins as
 *     any game (duel-do.ts); the bot has no account, so nothing of anyone else is touched;
 *   - the game is kept marked (`ranked_1v1_games.test_ladder` = 1) with nothing fair play reads (no `pre`, settled at once: `fair_at`), and
 *     nobody's device is asked to judge it;
 *   - the account is left out of the ladder, its counts and places (ranked-schema.ts LEFT_OUT) and its public profile shows no 1 v 1 rank,
 *     from the moment it's switched on until it's switched off, which puts its rank back to the start (`setTestLadder`).
 * Logged with the account id only.
 */
import { Chess } from "chess.js";
import { LEAVES, RANKED_1V1, TEST_LADDER, botChampion, firstGetsWhite, ladderAfterFee, placeLadder, rankedGame, type RankChange, type RankedRecord, type SeatColor } from "@chessroyale/core";
import { other, type Color, type DuelOutcome, type DuelPlayerView, type DuelResult } from "@chessroyale/chess/duel";
import { d1Sql, ensureSchema, flagsOf, randomToken, stmt, userFromToken, type Sql, type User } from "./accounts.ts";
import { openLobbyCode } from "./codes.ts";
import { adminSession, isAdmin, staleAdmin, type AdminEnv } from "./admin.ts";
import { SESSION_COOKIE, readCookie } from "./api.ts";
import { e2eSqlAllowed, type E2eSqlEnv } from "./e2e-sql.ts";
import { lockerState } from "./locker.ts";
import { markOf, peakAfter, rankedRecordOf, recordDodges, streakAfter, type FinishedDuel } from "./ranked.ts";
import { rankOf } from "./ranked-schema.ts";
import { seatName } from "./text-filter.ts";

/** A test-ladder game's mark on its room and its finished game: the tester's side, and the bot's hidden rating for the rank math. */
export interface TestLadderMark {
  tester: Color;
  botRating: number;
}

// ---------------- The gate ----------------

/** Whether the account's switch is on (`users.test_ladder` = 1), read fresh. */
async function switchedOn(sql: Sql, userId: string): Promise<boolean> {
  return (await sql.first<{ test_ladder: number | null }>("SELECT test_ladder FROM users WHERE id = ?", userId))?.test_ladder === 1;
}

/**
 * Whether this account plays the test ladder: an admin (ADMIN_EMAILS) whose own account has it switched on. Anyone else: false. Asked as
 * ranked 1 v 1's first ask begins (index.ts duelRoute), before the entrant is read: an account with the switch on that's no longer an
 * admin (its address left ADMIN_EMAILS) is switched off here, its rank back to the start, so a rank climbed against the bot never meets a
 * real player (the review's 4).
 */
export async function testLadderOn(sql: Sql, env: AdminEnv, user: Pick<User, "id" | "email"> | null): Promise<boolean> {
  if (!user || !(await switchedOn(sql, user.id))) return false;
  if (isAdmin(env, user)) return true;
  await setTestLadder(sql, user.id, false);
  console.log(`test ladder: off for ${user.id} (no longer an admin)`);
  return false;
}

/**
 * The switch: on marks the account (left out of the public ladder from now: LEFT_OUT), its rank kept as it is; off puts its 1 v 1 rank
 * back to the start (`resetTestLadder`) and clears the mark, so a rank climbed against the bot never meets a real player. Off on an
 * account whose switch is already off changes nothing (each reset statement needs the mark), so a real rank is never wiped.
 */
export async function setTestLadder(sql: Sql, userId: string, on: boolean): Promise<void> {
  if (on) await sql.run("UPDATE users SET test_ladder = 1 WHERE id = ?", userId);
  else await sql.batch([...resetStatements(userId), stmt("UPDATE users SET test_ladder = NULL WHERE id = ?", userId)]);
}

/** Its 1 v 1 rank back to the start (only while the switch is on): no rank row (the placements again), no leave marks, none of its test games kept. */
export async function resetTestLadder(sql: Sql, userId: string): Promise<void> {
  await sql.batch(resetStatements(userId));
}

/** (Each only while the account's switch is on, read in the same batch.) */
const ON = "EXISTS (SELECT 1 FROM users WHERE id = ?1 AND test_ladder = 1)";
const resetStatements = (userId: string) => [
  stmt(`DELETE FROM ranked_1v1 WHERE user_id = ?1 AND ${ON}`, userId),
  stmt(`DELETE FROM ranked_conduct WHERE user_id = ?1 AND mode = '1v1' AND ${ON}`, userId),
  stmt(`DELETE FROM ranked_1v1_games WHERE test_ladder = 1 AND (white_id = ?1 OR black_id = ?1) AND ${ON}`, userId),
];

// ---------------- The bot ----------------

/** A number in [0, 1) from a game's id and what it's for: the bot's waits and picks, the same on every try (FNV-1a). */
export function botChance(id: string, what: string): number {
  let h = 0x811c9dc5;
  for (const ch of `${id}:${what}`) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h / 0x1_0000_0000;
}

/** A value in [lo, hi] from a chance. */
export const between = ([lo, hi]: readonly [number, number], x: number) => Math.round(lo + (hi - lo) * x);

/** The bot's hidden rating for one game: the tester's own as it stands now (`rating`), give or take TEST_LADDER.ratingSpread. */
export function testBotRating(rating: number, x: number): number {
  return Math.round(rating + (x * 2 - 1) * TEST_LADDER.ratingSpread);
}

/** The bot as an opponent in the rank math: a settled, established player at `rating`, on the ladder where that rating places. */
export function testBotRecord(rating: number, now: number): RankedRecord {
  const half = Math.floor(TEST_LADDER.botGames / 2);
  return { rating, rd: TEST_LADDER.botRd, games: TEST_LADDER.botGames, wins: half, losses: half, draws: 0, ladder: placeLadder(rating), lastAt: now };
}

/** The values of the pieces a capture takes (a king is never taken). */
const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 };

/**
 * The bot's move: a mate if it has one, else its biggest capture, else any legal move (`x` picks among equals). The test ladder is about
 * the rank and the screens, so the bot plays legal chess and no more: the tester ends the game with Win or Lose when they like.
 */
export function testBotMove(fen: string, x: number): string | null {
  const chess = new Chess(fen);
  const moves = chess.moves({ verbose: true });
  if (!moves.length) return null;
  const uci = (m: (typeof moves)[number]) => m.from + m.to + (m.promotion ?? "");
  const mate = moves.find((m) => m.san.endsWith("#"));
  if (mate) return uci(mate);
  const best = Math.max(...moves.map((m) => (m.captured ? (VALUE[m.captured] ?? 0) : 0)));
  const pool = moves.filter((m) => (m.captured ? (VALUE[m.captured] ?? 0) : 0) === best);
  return uci(pool[Math.min(pool.length - 1, Math.floor(x * pool.length))]!);
}

/**
 * The bot's seat as the tester sees it: a resident's name, look, flag and champion (read only, picked at random, nothing of it written), at the rank
 * its rating places (`botRating`); TEST_LADDER.fallbackName on a server with no residents. Its seat id is TEST_LADDER.botId, which no
 * account has, so no one can ever connect to it.
 */
export async function testBotView(sql: Sql, botRating: number): Promise<DuelPlayerView> {
  const start = randomToken(6);
  // (The residents' own index, users_resident: never a scan of the users. A start past the last id wraps to the first.)
  const pickFrom = (q: string, ...p: unknown[]) => sql.first<{ id: string; name: string }>(q, ...p).catch(() => null);
  const res =
    (await pickFrom("SELECT id, name FROM users WHERE resident = 1 AND closed_at IS NULL AND id >= ? ORDER BY id LIMIT 1", start)) ??
    (await pickFrom("SELECT id, name FROM users WHERE resident = 1 AND closed_at IS NULL ORDER BY id LIMIT 1"));
  const look = res ? await lockerState(sql, res.id).then((l) => l.look, () => null) : null;
  const flag = res ? await flagsOf(sql, [res.id]).then((f) => f.get(res.id) ?? null, () => null) : null;
  const rank = await rankOf(sql, { games: TEST_LADDER.botGames, ladder: placeLadder(botRating) });
  const champion = res ? botChampion(res.id) : null;
  return { uid: TEST_LADDER.botId, name: res ? seatName(res.name, TEST_LADDER.fallbackName) : TEST_LADDER.fallbackName, look, rank, ...(flag ? { flag } : {}), ...(champion ? { champion } : {}) };
}

// ---------------- The queue ----------------

/**
 * The ranked queue's one game at a time (matchmaker.ts duelOpenGame and duelSeated, the same memory a paired game is kept in): the
 * account's game still open there, and the test game just opened for it, kept as its latest.
 */
export interface OneGameAtATime {
  open(): Promise<string | null>;
  seated(code: string): Promise<unknown>;
}

/**
 * The tester's search (index.ts duelRoute's first ask, the gate passed): one game at a time, as the ranked queue's (`games`: an open game,
 * a test's or a real one, is answered `playing`, its code), then after a short wait (TEST_LADDER.waitMs, as a busy queue takes), a game
 * against the bot at about their level (testBotRating), colors as the queue gives them (core firstGetsWhite from the tester's last games).
 * `create` opens the game under a code (DuelGame.create), then the queue keeps it as the account's latest game. Answers the code, or null
 * when no code could be opened.
 */
export async function seatTestLadder(
  sql: Sql,
  entrant: { player: DuelPlayerView; rating: number; colors: SeatColor[] },
  create: (code: string, players: Record<Color, DuelPlayerView>, opts: { testLadder: TestLadderMark }) => Promise<boolean>,
  games: OneGameAtATime,
  rand: () => number = Math.random,
  wait: (ms: number) => Promise<unknown> = (ms) => new Promise((r) => setTimeout(r, ms)),
): Promise<{ code: string } | { playing: string } | null> {
  const open = await games.open();
  if (open) return { playing: open };
  await wait(between(TEST_LADDER.waitMs, rand()));
  const botRating = testBotRating(entrant.rating, rand());
  const bot = await testBotView(sql, botRating);
  const tester: Color = firstGetsWhite(entrant.colors, [], () => rand() < 0.5) ? "w" : "b";
  // (Scoresheets, part 3: a test-ladder game never counts, so the tester's etchings aren't shown in it: no pops, no tap view.)
  const { etchings: _uncounted, ...seat } = entrant.player;
  const players = tester === "w" ? { w: seat, b: bot } : { w: bot, b: seat };
  const code = await openLobbyCode((c) => create(c, players, { testLadder: { tester, botRating } }));
  if (!code) return null;
  // (A failed write leaves the game open all the same: the tester plays it, only a second tab isn't refused meanwhile.)
  await games.seated(code).catch(() => undefined);
  console.log(`test ladder: game ${code} for ${entrant.player.uid}`);
  return { code };
}

/** The queue's ticket for a test-ladder game (its Cancel finds the game by it): `tl-` and the code. */
export const testLadderTicket = (code: string) => `tl-${code}`;
export const testLadderCode = (ticket: string | null): string | null => (ticket && /^tl-[A-Z2-9]{5}$/.test(ticket) ? ticket.slice(3) : null);

// ---------------- Recording ----------------

const scoreFor = (result: DuelResult, c: Color): number => (result === "1/2-1/2" ? 0.5 : (result === "1-0") === (c === "w") ? 1 : 0);

/**
 * A finished test-ladder game, recorded once (the room's retries are safe: a nonce, as recordDuel's), moving only the tester's rank, and
 * only while the tester's switch is still on (switched off during the game, or the account deleted: nothing at all, no rank, no mark, no
 * game row; null, never a throw, so the room doesn't try again for hours; the review's 2):
 *   - aborted: the tester's dodge, if it was theirs (ranked's leave rules, as any game: recordDodges); nothing else;
 *   - played: the tester's rank against the bot at its rating (`testBotRecord`; no pair or new-account caps: no other account is in it),
 *     a leave's fee as recordDuel's, and the game's row marked `test_ladder` = 1, with no `pre` and settled (`fair_at`), so no fair-play
 *     check ever reads it. The bot's seat in it is TEST_LADDER.botId; its outcome is no change.
 * The tester's row and the game's go in one batch, the rank only with this recording's game row (its nonce), the game's row only if the
 * tester's record is as read (another of their games ending meanwhile: read again) and the switch is on as it's written.
 */
export async function recordTestLadder(sql: Sql, g: FinishedDuel & { testLadder: TestLadderMark }, now = g.endedAt, { penalties = true }: { penalties?: boolean } = {}): Promise<Record<Color, DuelOutcome> | null> {
  const t = g.testLadder.tester;
  const uid = g.players[t];
  const none: DuelOutcome = { change: null, coins: 0 };
  const off = async () => {
    if (await switchedOn(sql, uid)) return false;
    console.log(`test ladder: game ${g.id} not recorded for ${uid} (switched off)`);
    return true;
  };
  if (await off()) return null;
  // (The tester's own leave marks only: the bot never leaves.)
  const conduct = g.conduct?.[t] ? { [t]: g.conduct[t] } : {};
  if (g.result === "aborted") return penalties && conduct[t] === "dodge" ? recordDodges(sql, { ...g, conduct }) : null;
  const white = t === "w";
  for (let attempt = 0; attempt < 4; attempt++) {
    if (attempt > 0 && (await off())) return null;
    const before = await rankedRecordOf(sql, uid);
    const me = before.record;
    const nonce = randomToken(9);
    const score = scoreFor(g.result, t);
    const r = rankedGame(me, testBotRecord(g.testLadder.botRating, now), score, now, RANKED_1V1);
    let change: RankChange = r.change;
    let n = r.next;
    const leaving = penalties && conduct[t] === "leave";
    let fee = 0;
    if (leaving && n.ladder !== null && !change.placed) {
      // (A leave's fee as recordDuel charges it: LEAVES.leaveRp, never below Wood 5 0.)
      const ladder = ladderAfterFee(n.ladder, LEAVES.leaveRp)!;
      fee = n.ladder - ladder;
      n = { ...n, ladder };
      if (change.points !== null) change = { ...change, points: change.points - fee };
    }
    const shown = await rankOf(sql, me);
    const mine = "EXISTS (SELECT 1 FROM ranked_1v1_games WHERE id = ? AND nonce = ?)";
    await sql.batch([
      stmt(
        `INSERT OR IGNORE INTO ranked_1v1_games (id, white_id, black_id, control, result, reason, moves, times, away, started_at, ended_at, nonce, white_points, black_points, pre, fair_at, test_ladder)
         SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, 1
         WHERE COALESCE((SELECT games FROM ranked_1v1 WHERE user_id = ?), 0) = ? AND (SELECT ladder FROM ranked_1v1 WHERE user_id = ?) IS ?
           AND EXISTS (SELECT 1 FROM users WHERE id = ? AND test_ladder = 1)`,
        g.id,
        white ? uid : TEST_LADDER.botId,
        white ? TEST_LADDER.botId : uid,
        g.control,
        g.result,
        g.reason,
        g.moves.join(" "),
        g.times.map((x) => Math.round(x)).join(","),
        g.away?.some((x) => x > 0) ? g.away.join(",") : null,
        g.startedAt,
        g.endedAt,
        nonce,
        white ? change.points : null,
        white ? null : change.points,
        g.endedAt,
        uid,
        me.games,
        uid,
        me.ladder,
        uid,
      ),
      stmt(
        `INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, last_game, last_at, peak, streak)
         SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE ${mine}
         ON CONFLICT (user_id) DO UPDATE SET rating = excluded.rating, rd = excluded.rd, games = excluded.games, wins = excluded.wins,
           losses = excluded.losses, draws = excluded.draws, ladder = excluded.ladder, last_game = excluded.last_game, last_at = excluded.last_at,
           peak = excluded.peak, streak = excluded.streak`,
        uid,
        n.rating,
        n.rd,
        n.games,
        n.wins,
        n.losses,
        n.draws,
        n.ladder,
        g.id,
        n.lastAt,
        peakAfter(before.peak, n.ladder),
        streakAfter(before.streak, score),
        g.id,
        nonce,
      ),
      ...(leaving
        ? [
            stmt(
              `INSERT OR IGNORE INTO ranked_conduct (user_id, match_id, at, mode, kind, games, rp, nonce) SELECT ?, ?, ?, '1v1', 'leave', ?, ?, ? WHERE ${mine}`,
              uid,
              g.id,
              g.endedAt,
              n.games,
              fee,
              nonce,
              g.id,
              nonce,
            ),
          ]
        : []),
    ]);
    const row = await sql.first<{ nonce: string; white_points: number | null; black_points: number | null }>("SELECT nonce, white_points, black_points FROM ranked_1v1_games WHERE id = ?", g.id);
    if (row?.nonce === nonce) {
      console.log(`test ladder: game ${g.id} recorded for ${uid} (${change.points ?? "placement"})`);
      const mineOut: DuelOutcome = { change: { ...change, before: shown, after: await rankOf(sql, n) }, coins: 0, ...(leaving ? { conduct: { kind: "leave" as const, rp: fee } } : {}) };
      return t === "w" ? { w: mineOut, b: none } : { w: none, b: mineOut };
    }
    // Recorded before (a try whose answer was lost): the tester's rank as it stands, its points from the game's own row while it's still
    // their last game (as recordDuel's replay).
    if (row) {
      const rec = (await rankedRecordOf(sql, uid)).record;
      const v = await rankOf(sql, rec);
      const mark = await markOf(sql, uid, g.id);
      const last = await sql.first<{ last_game: string | null }>("SELECT last_game FROM ranked_1v1 WHERE user_id = ?", uid);
      let again: RankChange = { before: v, after: v, points: null, placed: false };
      if (last?.last_game === g.id && rec.games >= 1) {
        const points = white ? row.white_points : row.black_points;
        const placed = points === null && rec.ladder !== null && rec.games === RANKED_1V1.placements.games;
        const ladder = rec.ladder === null || placed ? null : rec.ladder - (points ?? 0);
        again = { before: await rankOf(sql, { games: rec.games - 1, ladder }), after: v, points, placed };
      }
      const mineOut: DuelOutcome = { change: again, coins: 0, ...(mark ? { conduct: mark } : {}) };
      return t === "w" ? { w: mineOut, b: none } : { w: none, b: mineOut };
    }
  }
  throw new Error(`test ladder: game ${g.id} couldn't be recorded (the tester's record kept changing)`);
}

// ---------------- Routes ----------------

export type TestLadderEnv = AdminEnv & E2eSqlEnv;

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

/**
 * The asker, if they may switch the test ladder: an admin's own account, by a session from the last ADMIN.sessionHours (adminSession), or
 * on the e2e's local server its key with an admin's session. `stale`: an admin whose session is older than that (answered as every admin
 * route answers it, staleAdmin's 401 and its "sign in again" line, which Settings shows under the greyed switch; until Dec 13 it was
 * "Not found", so the switch greyed with no word why). Null for anyone else (answered "Not found", as every admin route).
 */
export async function asker(request: Request, env: TestLadderEnv, sql: Sql, now: number): Promise<User | "stale" | null> {
  if (e2eSqlAllowed(env.E2E_SQL, request.headers.get("x-e2e-sql"))) {
    const user = await userFromToken(sql, readCookie(request, SESSION_COOKIE), now);
    return user && isAdmin(env, user) ? user : null;
  }
  const session = await adminSession(sql, env, request, now);
  return session ? ("stale" in session ? "stale" : session.user) : null;
}

/**
 * The test ladder's switch, for an admin's own account (Settings, "Testing"); anyone else: "Not found".
 *   GET  /api/admin/test-ladder        → { on }
 *   POST /api/admin/test-ladder {on}   → { on }: on, or off (its 1 v 1 rank back to the start)
 *   POST /api/admin/test-ladder/reset  → { on, reset: true }: its 1 v 1 rank back to the start, the switch left on (only while it's on)
 */
export async function handleTestLadder(request: Request, env: TestLadderEnv, opts: { now?: number } = {}): Promise<Response | null> {
  const url = new URL(request.url);
  if (url.pathname !== "/api/admin/test-ladder" && url.pathname !== "/api/admin/test-ladder/reset") return null;
  if (!env.DB) return json({ message: "Not found" }, 404);
  const sql = d1Sql(env.DB);
  await ensureSchema(sql, env.DB);
  const now = opts.now ?? Date.now();
  const me = await asker(request, env, sql, now);
  if (me === "stale") return staleAdmin(request);
  if (!me) return json({ message: "Not found" }, 404);
  const on = () => switchedOn(sql, me.id);
  if (request.method === "GET" && url.pathname === "/api/admin/test-ladder") return json({ on: await on() });
  if (request.method !== "POST") return json({ message: "GET or POST" }, 405);
  if (url.pathname === "/api/admin/test-ladder/reset") {
    if (!(await on())) return json({ message: "Turn the test ladder on first." }, 409);
    await resetTestLadder(sql, me.id);
    console.log(`test ladder: reset for ${me.id}`);
    return json({ on: true, reset: true });
  }
  const body = (await request.json().catch(() => null)) as { on?: unknown } | null;
  if (typeof body?.on !== "boolean") return json({ message: "Send {on: true} or {on: false}." }, 400);
  await setTestLadder(sql, me.id, body.on);
  console.log(`test ladder: ${body.on ? "on" : "off"} for ${me.id}`);
  return json({ on: body.on });
}
