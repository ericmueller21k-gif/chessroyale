import { SNOWMAN_MATCH, SNOWMAN_PRIZE, WALL_NOT_BROKEN, WALL_SHORT, WALL_SIGN_IN, pickWallTokens, pickableBossCrates, snowmanClockSeconds, snowmanMatchSettings, championOfAsset, rollChampion, wallCost, wallHave, type ChampionCopy } from "@chessroyale/core";
import type { Sql } from "./accounts.ts";
import { championsOf } from "./champions-schema.ts";
import { applyOp, cond, firstLeg, keyFor, leg, ledgerAccount, opKeys, type LedgerAccount, type OpKey, type Leg } from "./ledger.ts";
import { serverRandom } from "./boss-tokens.ts";
import { prizeOf, settleWin, startRefereedMatch, type PrizeKind, type RefereedMatch, type SantaFair, type SantaLimits, type SantaLobbyMaker } from "./santa-match.ts";

/**
 * The Abominable Snowman's side quest in the Holiday Dungeon, on the server (Eric, Dec 19: "He waits behind a wall ... So it'll actually
 * cost you something to have to unlock him, but it'll be worth it if you beat him"; Dec 21: "Make the cost to fight him actually 5 random
 * boss tokens"; docs/areas/snowman-quest.md). Three parts, each the account's, each the server's word alone:
 *
 * - **His wall of ice** (breakSnowmanWall, POST /api/dungeon/snowman/wall): SNOWMAN_WALL.tokens of the account's boss tokens, picked at
 *   random here (core pickWallTokens; Eric, Dec 21: "5 random boss tokens"), spent in one ledger op keyed by the account alone, so it's
 *   spent once ever and the op itself is the wall's state (snowmanWallBroken) and says which tokens it took (wallTaken). The op's guard
 *   checks every picked token is there as its first leg goes in, in the same transaction as the spends: two taps, two devices or a buy
 *   beside it spend at most once, and a refused one spends nothing.
 * - **His refereed match** (startSnowmanMatch, POST /api/dungeon/snowman): Santa's match's route (santa-match.ts startRefereedMatch,
 *   its two limits in `snowman_matches`) with his settings (core SNOWMAN_MATCH: Maia 1800, one 3-minute clock for the whole match that
 *   never stops), refused until the account's wall is broken. The lobby referees it as Santa's (lobby.ts, "A refereed match") and keeps
 *   his clock by its own (lobby.ts, "The battle's one clock").
 * - **The golden present behind him** (settleSnowmanWin, from the lobby's result writer): a refereed, clean win grants one boss crate of
 *   every live boss (core SNOWMAN_PRIZE, pickableBossCrates) and him as a champion in a random color (Eric, Dec 27), all in one ledger op,
 *   once per account ever; a flagged win holds it all for a person, as Santa's crate is held (santa-match.ts settleWin, `snowman_prize_holds`).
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

/** The tokens breaking the account's wall took (one boss id per token, in the roster's order, as picked), or null: not broken. */
export async function wallTaken(sql: Sql, userId: string): Promise<string[] | null> {
  const prefix = keyFor(opKeys.snowmanWall, { user: userId, account: "" });
  const rows = await sql.all<{ asset_id: string; delta: number }>(
    "SELECT l.asset_id, l.delta FROM ledger_accounts a JOIN ledger l ON l.op_id = ? || a.account WHERE a.user_id = ? ORDER BY l.leg",
    prefix,
    userId,
  );
  return rows.length ? rows.flatMap((r) => Array.from({ length: Math.max(0, -r.delta) }, () => r.asset_id)) : null;
}

/** How many times a break picks again when the tokens it picked went (spent beside it) between its look and its spend. */
const WALL_TRIES = 3;

/**
 * Breaks the account's wall: SNOWMAN_WALL.tokens of its boss tokens, picked at random (`random`, the server's), in one ledger op, once
 * ever: one leg per boss picked, its count spent. "broken": this call broke it; "had": it was broken already (a retry, or another device
 * first: nothing spent now). Either way `taken` is what the break took. "short": fewer tokens than it costs (`have`: how many; nothing
 * spent); "gone": no such account.
 */
export async function breakSnowmanWall(
  sql: Sql,
  userId: string,
  now: number,
  random: () => number = serverRandom,
): Promise<{ wall: "broken" | "had"; taken: string[] } | { wall: "short"; have: number } | { wall: "gone" }> {
  // (Broken already: what it took, read alone, with no ledger write. The review of #1587, N5.)
  const before = await wallTaken(sql, userId);
  if (before) return { wall: "had", taken: before };
  const me = await ledgerAccount(sql, userId);
  if (!me) return { wall: "gone" };
  const op = keyFor(opKeys.snowmanWall, me);
  for (let i = 0; i < WALL_TRIES; i++) {
    const held = await tokensHeld(sql, userId);
    const taken = pickWallTokens(held, random);
    if (!taken) {
      // (Broken already, by another device or a tap before: what it took then. Else short, by the count held now.)
      const had = await wallTaken(sql, userId);
      return had ? { wall: "had", taken: had } : { wall: "short", have: wallHave(held) };
    }
    const counts = [...taken.reduce((m, id) => m.set(id, (m.get(id) ?? 0) + 1), new Map<string, number>())];
    const done = await applyOp(sql, me, {
      id: op,
      reason: "snowman wall",
      now,
      when: cond(counts.map(() => "EXISTS (SELECT 1 FROM boss_tokens WHERE user_id = ? AND boss = ? AND n >= ?)").join(" AND "), ...counts.flatMap(([b, n]) => [userId, b, n])),
      legs: counts.map(([b, n]) => leg.tokens(userId, b, -n, "snowman-wall")),
    });
    if (done === "applied") return { wall: "broken", taken };
    if (done === "replay") return { wall: "had", taken: (await wallTaken(sql, userId)) ?? [] };
    // (Refused: a token it picked went between the look and the spend. It looks again and picks from what's there now.)
  }
  // (Its tokens kept going as it spent them: nothing spent; the route says try again.)
  throw new Error("snowman wall: the tokens it picked kept going");
}

/**
 * POST /api/dungeon/snowman/wall: breaks the account's wall, answering { wall: "broken", taken } (taken: the tokens it took), or why not:
 * 409 with `have` (how many boss tokens the account holds) when they're fewer than it costs. An account is needed (401).
 */
export async function breakWallResponse(sql: Sql | null, userId: string | undefined, now = Date.now(), random?: () => number): Promise<Response> {
  if (!sql || !userId) return json({ message: WALL_SIGN_IN }, 401);
  const r = await breakSnowmanWall(sql, userId, now, random).catch(() => null);
  if (!r || r.wall === "gone") return json({ message: WALL_NOT_BROKEN }, r ? 401 : 500);
  if (r.wall === "short") return json({ message: WALL_SHORT, have: r.have, cost: wallCost() }, 409);
  return json({ wall: "broken", taken: r.taken });
}

// ---------------- The golden present behind him ----------------

/** The golden present's boss crates' row ids for a match: unique, and naming the match, so a retried grant says which match won it. */
const presentRow = (matchId: string, slot: string) => `golden:${matchId}:${slot}`;

/** How often a grant rolls his color again when another grant at the same moment gave the account the one it rolled. */
const CHAMPION_TRIES = 5;

/**
 * One op that gives him as a champion after `legs`: in a random color by the free capsule's own roll (core rollChampion, `random` the
 * server's), never one the account has, and never tradeable. With all his colors owned already, `legs` alone.
 */
async function applyWithHim(sql: Sql, me: LedgerAccount, key: OpKey, reason: string, legs: readonly Leg[], now: number, random: () => number): Promise<"applied" | "replay" | "refused"> {
  for (let i = 0; i < CHAMPION_TRIES; i++) {
    const him = rollChampion(random, (await championsOf(sql, me.user)).owned, [SNOWMAN_PRIZE.champion]);
    if (!him && !legs.length) return "refused";
    const done = await applyOp(sql, me, {
      id: keyFor(key, me),
      reason,
      now,
      legs: [...legs, ...(him ? [leg.champion(me.user, { ...him, noTrade: true }, now)] : [])],
      ...(him ? { when: cond("NOT EXISTS (SELECT 1 FROM champions WHERE user_id = ? AND champion = ? AND chroma = ?)", me.user, him.champion, him.chroma) } : {}),
    });
    if (done !== "refused") return done;
  }
  return "refused";
}
/** The champion the op `id` gave, as stored (null: none). */
async function championBy(sql: Sql, id: string): Promise<ChampionCopy | null> {
  const row = await sql.first<{ asset_id: string }>("SELECT asset_id FROM ledger WHERE op_id = ? AND asset_kind = 'champion'", id);
  const c = row && championOfAsset(row.asset_id);
  return c ? { ...c, noTrade: true } : null;
}

/**
 * Grants the golden present for `matchId`: one boss crate of every live boss (SNOWMAN_PRIZE.cratesPerBoss each), unopened, and him as a
 * champion, in one ledger op keyed by the account alone, so all of it or none, once ever. `granted`: this match won it (a retry of its save
 * answers true again), false: the account had it from another match, or has no ledger account. (Refused each time: it throws, and the
 * save's retry tries again.)
 */
export async function grantGoldenPresent(sql: Sql, userId: string, matchId: string, now: number, random: () => number = serverRandom): Promise<{ granted: boolean }> {
  const me = await ledgerAccount(sql, userId);
  if (!me) return { granted: false };
  // (The crates' legs first: the first one says which match won it.)
  const legs = pickableBossCrates().flatMap((c) => Array.from({ length: SNOWMAN_PRIZE.cratesPerBoss }, (_, i) => leg.bossCrateIn(userId, presentRow(matchId, `${c.id}:${i}`), c.id, now)));
  const done = await applyWithHim(sql, me, opKeys.goldenPresent, "golden present", legs, now, random);
  if (done === "applied") return { granted: true };
  // (Refused with the account deleted meanwhile: nothing to give. Else its colors kept going: said, so it's tried again.)
  if (done === "refused") {
    if (!(await sql.first("SELECT 1 AS n FROM users WHERE id = ?", userId))) return { granted: false };
    throw new Error("golden present: the champion's color kept going");
  }
  return { granted: !!(await firstLeg(sql, keyFor(opKeys.goldenPresent, me)))?.source_id?.startsWith(presentRow(matchId, "")) };
}

/**
 * The champion the account's golden present gave, while its owner hasn't watched his opening (championShownResponse): the maze plays it. Null: not
 * won yet, watched, or a present from before he came with it (Dec 27).
 */
export async function presentChampion(sql: Sql, userId: string): Promise<ChampionCopy | null> {
  if (await sql.first("SELECT 1 AS n FROM snowman_champion_shown WHERE user_id = ?", userId)) return null;
  const a = await sql.first<{ account: string }>("SELECT account FROM ledger_accounts WHERE user_id = ?", userId);
  return a && championBy(sql, keyFor(opKeys.goldenPresent, { user: userId, account: a.account }));
}

/** POST /api/dungeon/snowman/shown: his opening was watched to its end, so it doesn't play again. Written only for an account whose present gave him. */
export async function championShownResponse(sql: Sql | null, userId: string | undefined, now = Date.now()): Promise<Response> {
  if (!sql || !userId) return json({ message: SIGN_IN_FOR_SNOWMAN }, 401);
  if (await presentChampion(sql, userId)) await sql.run("INSERT INTO snowman_champion_shown (user_id, shown_at) SELECT id, ? FROM users WHERE id = ? ON CONFLICT (user_id) DO NOTHING", now, userId);
  return json({ ok: true });
}

/**
 * An admin's test grant (the API checks it's an admin): him as a champion to their own account, once: a second ask answers the same one.
 * Null: no such account, or every color of his is theirs. His match's prize is apart: it gives him in another color.
 */
export async function giveSnowmanTest(sql: Sql, userId: string, now: number, random: () => number = serverRandom): Promise<ChampionCopy | null> {
  const me = await ledgerAccount(sql, userId);
  if (!me) return null;
  await applyWithHim(sql, me, opKeys.snowmanTest, "admin grant", [], now, random);
  return championBy(sql, keyFor(opKeys.snowmanTest, me));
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
  settings: () => snowmanMatchSettings(),
  signIn: SIGN_IN_FOR_SNOWMAN,
  on: "Your match against the Abominable Snowman is still going.",
  dayFull: `You can face the Abominable Snowman ${SNOWMAN_MATCH.perDay} times a day. Come back tomorrow.`,
  notStarted: "The Abominable Snowman's match couldn't start. Try again.",
};

/**
 * POST /api/dungeon/snowman: a new refereed match against him for this account, answered as {lobby, pass, seat}, as Santa's. Refused
 * (403, `wall: "standing"`) until the account's wall is broken: that is what the wall costs. An account is needed (401); the Worker
 * has already checked pauses, the guest gate and fair play's ban. `testClock`: a test switch's shorter clock (`?snowclock=`, seconds),
 * which the Worker passes only where the test switches are on.
 */
export async function startSnowmanMatch(userId: string | undefined, make: SantaLobbyMaker, limits: SantaLimits | null, now = Date.now(), testClock?: number | null): Promise<Response> {
  if (!userId || !limits) return json({ message: SIGN_IN_FOR_SNOWMAN }, 401);
  if (!(await snowmanWallBroken(limits.sql, userId))) return json({ message: SNOWMAN_WALL_FIRST, wall: "standing" }, 403);
  return startRefereedMatch(testClock ? { ...SNOWMAN, settings: () => snowmanMatchSettings(snowmanClockSeconds(testClock)) } : SNOWMAN, userId, make, limits, now);
}

/**
 * GET /api/dungeon/snowman: the account's quest for the maze: its wall ("broken" or "standing"), what the wall costs (`cost`: how many boss
 * tokens) and how many the account has (`have`), the tokens breaking it took once it's broken (`taken`), and where the golden present is
 * (`prize`), with the champion it gave (`champion`) until his opening has been watched. With no account: a standing wall and none held.
 */
export async function snowmanQuestResponse(sql: Sql | null, userId: string | undefined): Promise<Response> {
  const cost = wallCost();
  if (!sql || !userId) return json({ wall: "standing", cost, have: 0, prize: "open", signedIn: false });
  const [taken, held, prize] = await Promise.all([wallTaken(sql, userId), tokensHeld(sql, userId), prizeOf(GOLDEN_PRESENT, sql, userId)]);
  const champion = prize === "granted" ? await presentChampion(sql, userId) : null;
  return json({ wall: taken ? "broken" : "standing", cost, have: wallHave(held), ...(taken ? { taken } : {}), prize, ...(champion ? { champion } : {}), signedIn: true });
}
