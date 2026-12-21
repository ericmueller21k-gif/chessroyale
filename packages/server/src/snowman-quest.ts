import { SNOWMAN_MATCH, SNOWMAN_PRIZE, WALL_NOT_BROKEN, WALL_SHORT, WALL_SIGN_IN, pickableBossCrates, snowmanMatchSettings, wallBosses, wallMissing } from "@chessroyale/core";
import type { Sql } from "./accounts.ts";
import { applyOp, cond, firstLeg, keyFor, leg, ledgerAccount, opKeys } from "./ledger.ts";
import { prizeOf, settleWin, startRefereedMatch, type PrizeKind, type RefereedMatch, type SantaFair, type SantaLimits, type SantaLobbyMaker } from "./santa-match.ts";

/**
 * The Abominable Snowman's side quest in the Holiday Dungeon, on the server (Eric, Dec 19: "He waits behind a wall ... Breaking the wall
 * takes one of each boss token ... So it'll actually cost you something to have to unlock him, but it'll be worth it if you beat him";
 * docs/areas/snowman-quest.md). Three parts, each the account's, each the server's word alone:
 *
 * - **His wall of ice** (breakSnowmanWall, POST /api/dungeon/snowman/wall): one token of each live boss (core wallBosses) spent in one
 *   ledger op, keyed by the account alone, so it's spent once ever and the op itself is the wall's state (snowmanWallBroken). The op's
 *   guard checks every token is there as its first leg goes in, in the same transaction as the spends: two taps, two devices or a buy
 *   beside it spend at most once, and a refused one spends nothing.
 * - **His refereed match** (startSnowmanMatch, POST /api/dungeon/snowman): Santa's match's route (santa-match.ts startRefereedMatch,
 *   its two limits in `snowman_matches`) with his settings (core SNOWMAN_MATCH: Maia 1800, 3 minutes and 2 seconds a move), refused
 *   until the account's wall is broken. The lobby referees it as Santa's (lobby.ts, "A refereed match").
 * - **The golden present behind him** (settleSnowmanWin, from the lobby's result writer): a refereed, clean win grants one boss crate of
 *   every live boss (core SNOWMAN_PRIZE, pickableBossCrates), once per account ever; a flagged win holds it for a person, as Santa's
 *   crate is held (santa-match.ts settleWin, `snowman_prize_holds`).
 */

/** The fair-play case log's `by` for a golden present held (an automatic source: fairplay.ts AUTOMATIC; santa-match.ts PRIZE_SOURCES). */
export const SNOWMAN_SOURCE = "snowman";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

// ---------------- His wall of ice ----------------

/** Whether the account's wall is broken: its ledger op is in (one read, never making a ledger id for an account without one). */
export async function snowmanWallBroken(sql: Sql, userId: string): Promise<boolean> {
  const prefix = keyFor(opKeys.snowmanWall, { user: userId, account: "" });
  return !!(await sql.first("SELECT 1 AS n FROM ledger_accounts a JOIN ledger l ON l.op_id = ? || a.account AND l.leg = 0 WHERE a.user_id = ?", prefix, userId));
}

/** The account's boss tokens held (boss id → count), the ones it has any of. */
async function tokensHeld(sql: Sql, userId: string): Promise<Record<string, number>> {
  const rows = await sql.all<{ boss: string; n: number }>("SELECT boss, n FROM boss_tokens WHERE user_id = ? AND n > 0", userId);
  return Object.fromEntries(rows.map((r) => [r.boss, r.n]));
}

/**
 * Breaks the account's wall: one token of each of the wall's bosses, in one ledger op, once ever. "broken": this call broke it;
 * "had": it was broken already (a retry, or another device first: nothing spent now); "short": a token is missing (`missing`: whose;
 * nothing spent); "gone": no such account.
 */
export async function breakSnowmanWall(sql: Sql, userId: string, now: number): Promise<{ wall: "broken" | "had" } | { wall: "short"; missing: string[] } | { wall: "gone" }> {
  const me = await ledgerAccount(sql, userId);
  if (!me) return { wall: "gone" };
  const bosses = wallBosses().map((b) => b.id);
  const op = keyFor(opKeys.snowmanWall, me);
  const done = await applyOp(sql, me, {
    id: op,
    reason: "snowman wall",
    now,
    when: cond(bosses.map(() => "EXISTS (SELECT 1 FROM boss_tokens WHERE user_id = ? AND boss = ? AND n >= 1)").join(" AND "), ...bosses.flatMap((b) => [userId, b])),
    legs: bosses.map((b) => leg.tokens(userId, b, -1, "snowman-wall")),
  });
  if (done === "applied") return { wall: "broken" };
  if (done === "replay") return { wall: "had" };
  return { wall: "short", missing: wallMissing(await tokensHeld(sql, userId)) };
}

/** POST /api/dungeon/snowman/wall: breaks the account's wall, answering { wall: "broken" }, or why not. An account is needed (401). */
export async function breakWallResponse(sql: Sql | null, userId: string | undefined, now = Date.now()): Promise<Response> {
  if (!sql || !userId) return json({ message: WALL_SIGN_IN }, 401);
  const r = await breakSnowmanWall(sql, userId, now).catch(() => null);
  if (!r || r.wall === "gone") return json({ message: WALL_NOT_BROKEN }, r ? 401 : 500);
  if (r.wall === "short") return json({ message: WALL_SHORT, missing: r.missing }, 409);
  return json({ wall: "broken" });
}

// ---------------- The golden present behind him ----------------

/** The golden present's boss crates' row ids for a match: unique, and naming the match, so a retried grant says which match won it. */
const presentRow = (matchId: string, slot: string) => `golden:${matchId}:${slot}`;

/**
 * Grants the golden present for `matchId`: one boss crate of every live boss (SNOWMAN_PRIZE.cratesPerBoss each), unopened, in one ledger
 * op keyed by the account alone, so once ever. `granted`: this match won it (a retry of its save answers true again), false: the
 * account had it from another match, or has no ledger account.
 */
export async function grantGoldenPresent(sql: Sql, userId: string, matchId: string, now: number): Promise<{ granted: boolean }> {
  const me = await ledgerAccount(sql, userId);
  if (!me) return { granted: false };
  const op = keyFor(opKeys.goldenPresent, me);
  const legs = pickableBossCrates().flatMap((c) => Array.from({ length: SNOWMAN_PRIZE.cratesPerBoss }, (_, i) => leg.bossCrateIn(userId, presentRow(matchId, `${c.id}:${i}`), c.id, now)));
  const done = await applyOp(sql, me, { id: op, reason: "golden present", now, legs });
  if (done !== "replay") return { granted: done === "applied" };
  return { granted: !!(await firstLeg(sql, op))?.source_id?.startsWith(presentRow(matchId, "")) };
}

/** Whether the account has won its golden present (the op is in), opened since or not. */
export async function goldenPresentWon(sql: Sql, userId: string): Promise<boolean> {
  const prefix = keyFor(opKeys.goldenPresent, { user: userId, account: "" });
  return !!(await sql.first("SELECT 1 AS n FROM ledger_accounts a JOIN ledger l ON l.op_id = ? || a.account AND l.leg = 0 WHERE a.user_id = ?", prefix, userId));
}

/** The golden present as a prize a person may hold (santa-match.ts PrizeKind): its holds, its log's lines, its grant. */
export const GOLDEN_PRESENT: PrizeKind = { table: "snowman_prize_holds", source: SNOWMAN_SOURCE, prize: "golden present", match: "the Abominable Snowman's match", grant: grantGoldenPresent, won: goldenPresentWon };

/** A won, vouched, refereed match against him (the lobby's result writer): the golden present, or its hold. Safe to run again. */
export const settleSnowmanWin = (sql: Sql, w: { userId: string; matchId: string; at: number; fair: SantaFair; powerSkips?: number }) => settleWin(GOLDEN_PRESENT, sql, w);

// ---------------- His refereed match ----------------

export const SIGN_IN_FOR_SNOWMAN = "Sign in to face the Abominable Snowman.";
export const SNOWMAN_WALL_FIRST = "Break the wall of ice before you face the Abominable Snowman.";

/** His match at its POST (santa-match.ts RefereedMatch): his settings, his limits' table and the POST's answers. */
export const SNOWMAN: RefereedMatch = {
  ...SNOWMAN_MATCH,
  table: "snowman_matches",
  settings: snowmanMatchSettings,
  signIn: SIGN_IN_FOR_SNOWMAN,
  on: "Your match against the Abominable Snowman is still going.",
  dayFull: `You can face the Abominable Snowman ${SNOWMAN_MATCH.perDay} times a day. Come back tomorrow.`,
  notStarted: "The Abominable Snowman's match couldn't start. Try again.",
};

/**
 * POST /api/dungeon/snowman: a new refereed match against him for this account, answered as {lobby, pass, seat}, as Santa's. Refused
 * (403, `wall: "standing"`) until the account's wall is broken: that is what the wall costs. An account is needed (401); the Worker
 * has already checked pauses, the guest gate and fair play's ban.
 */
export async function startSnowmanMatch(userId: string | undefined, make: SantaLobbyMaker, limits: SantaLimits | null, now = Date.now()): Promise<Response> {
  if (!userId || !limits) return json({ message: SIGN_IN_FOR_SNOWMAN }, 401);
  if (!(await snowmanWallBroken(limits.sql, userId))) return json({ message: SNOWMAN_WALL_FIRST, wall: "standing" }, 403);
  return startRefereedMatch(SNOWMAN, userId, make, limits, now);
}

/**
 * GET /api/dungeon/snowman: the account's quest for the maze: its wall ("broken" or "standing"), what the wall takes (`cost`: the live
 * bosses' ids) and the tokens held of them (`held`), and where the golden present is (`prize`). With no account: a standing wall and
 * nothing held.
 */
export async function snowmanQuestResponse(sql: Sql | null, userId: string | undefined): Promise<Response> {
  const cost = wallBosses().map((b) => b.id);
  if (!sql || !userId) return json({ wall: "standing", cost, held: {}, prize: "open", signedIn: false });
  const [broken, held, prize] = await Promise.all([snowmanWallBroken(sql, userId), tokensHeld(sql, userId), prizeOf(GOLDEN_PRESENT, sql, userId)]);
  const mine = Object.fromEntries(cost.filter((id) => held[id]).map((id) => [id, held[id]!]));
  return json({ wall: broken ? "broken" : "standing", cost, held: mine, prize, signedIn: true });
}
