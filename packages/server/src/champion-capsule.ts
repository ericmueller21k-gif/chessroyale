import { CAPSULE_TEXT, CHAMPION_LINES, WELCOME_OPEN_XP, capsuleRoll, isChroma, mulberry32, rollChampion, type CapsuleState, type ChampionCopy, type Rng } from "@chessroyale/core";
import type { Sql } from "./accounts.ts";
import { championsOf } from "./champions-schema.ts";
import { applyOp, cond, keyFor, leg, ledgerAccount, opKeys } from "./ledger.ts";
import { signedInSql } from "./signed-in.ts";

/**
 * The Welcome Champion Capsule on the server (Dec 21; core champion-capsule.ts says what it is), built as the Welcome Crate is (welcome.ts):
 * given and opened here only, each once per account ever, each one ledger op whose key is the account's alone. (Only types come from
 * accounts.ts: it imports this file's schema while it loads.)
 *
 * `champion_capsules`: one row per account that got one. `opened_at`, `champion`, `chroma`: when it was opened and what it gave (NULL: not
 * yet). `shown_at`: when its owner had watched the opening to its end, and the card went (NULL: the card still shows).
 */
export const CAPSULE_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS champion_capsules (
    user_id TEXT PRIMARY KEY,
    granted_at INTEGER NOT NULL,
    opened_at INTEGER,
    champion TEXT,
    chroma TEXT,
    shown_at INTEGER
  )`,
];

/** An account that gets one, in SQL (`?`: its id): signed in with an email or Google, and no resident. (A bot has no account.) */
const GETS_ONE = `EXISTS (SELECT 1 FROM users WHERE id = ? AND ${signedInSql()} AND COALESCE(resident, 0) <> 1)`;

/**
 * Gives the account its capsule if it's due one: on every profile load, as the Welcome Crate, so accounts from before get theirs on their
 * next visit (profile() asks only for an account that can get one; the op checks it again). None while its list is empty. Answers whether this call gave it.
 */
export async function grantCapsule(sql: Sql, userId: string, now: number, roll: readonly string[] = capsuleRoll()): Promise<boolean> {
  if ((await rowOf(sql, userId)) || !roll.length) return false;
  const me = await ledgerAccount(sql, userId);
  if (!me) return false;
  const done = await applyOp(sql, me, {
    id: keyFor(opKeys.capsule, me),
    reason: "champion capsule",
    now,
    when: cond(`${GETS_ONE} AND NOT EXISTS (SELECT 1 FROM champion_capsules WHERE user_id = ?)`, userId, userId),
    legs: [leg.capsuleIn(userId, now)],
  });
  return done === "applied";
}

const rowOf = (sql: Sql, userId: string) =>
  sql.first<{ opened_at: number | null; champion: string | null; chroma: string | null; shown_at: number | null; xp: number }>(
    "SELECT opened_at, champion, chroma, shown_at, COALESCE((SELECT xp FROM wallets WHERE user_id = ?1), 0) AS xp FROM champion_capsules WHERE user_id = ?1",
    userId,
  );
const gaveOf = (r: { champion: string | null; chroma: string | null } | null | undefined): ChampionCopy | undefined =>
  r?.champion && isChroma(r.chroma) ? { champion: r.champion, chroma: r.chroma, noTrade: true } : undefined;

/**
 * The account's capsule while there's one to show (undefined: none, or opened and seen, or closed while no champion is in the roll,
 * or opened to a color this server doesn't know: a newer one's, rolled back).
 */
export async function capsuleState(sql: Sql, userId: string, roll: readonly string[] = capsuleRoll()): Promise<CapsuleState | undefined> {
  const r = await rowOf(sql, userId);
  if (!r || r.shown_at !== null) return undefined;
  if (r.opened_at === null) return roll.length ? {} : undefined;
  const got = gaveOf(r);
  return got && { got };
}

/** How often an opening rolls again when a buy at the same moment took what it rolled. */
const ROLLS = 5;

/**
 * Opens the account's capsule: the shop's own roll (never a champion and color it has), the champion in and marked never tradeable, in one
 * transaction with the capsule's end. Refused below WELCOME_GIFT.openLevel. A second open, a retry or a second tab gives nothing new: it
 * answers the same champion. (Every champion in every color owned already: refused, and the capsule waits for the next champion.)
 */
export async function openCapsule(
  sql: Sql,
  userId: string,
  now: number,
  opts: { rng?: Rng; roll?: readonly string[] } = {},
): Promise<{ ok: true; got: ChampionCopy; again: boolean } | { ok: false; message: string }> {
  const roll = opts.roll ?? capsuleRoll();
  const rng = opts.rng ?? mulberry32(crypto.getRandomValues(new Uint32Array(1))[0]!);
  for (let i = 0; i < ROLLS; i++) {
    const r = await rowOf(sql, userId);
    const before = gaveOf(r);
    if (before) return { ok: true, got: before, again: true };
    if (r && r.opened_at !== null) return { ok: false, message: CAPSULE_TEXT.reload };
    const me = r && (await ledgerAccount(sql, userId));
    if (!r || !me) return { ok: false, message: CAPSULE_TEXT.none };
    if (r.xp < WELCOME_OPEN_XP) return { ok: false, message: CAPSULE_TEXT.tooLow };
    if (!roll.length) return { ok: false, message: CHAMPION_LINES.soon };
    const rolled = rollChampion(rng, (await championsOf(sql, userId)).owned, roll);
    if (!rolled) return { ok: false, message: CHAMPION_LINES.all };
    const got: ChampionCopy = { ...rolled, noTrade: true };
    const done = await applyOp(sql, me, {
      id: keyFor(opKeys.capsuleOpen, me),
      reason: "champion capsule open",
      now,
      when: cond(
        `EXISTS (SELECT 1 FROM champion_capsules WHERE user_id = ? AND opened_at IS NULL)
         AND NOT EXISTS (SELECT 1 FROM champions WHERE user_id = ? AND champion = ? AND chroma = ?)
         AND COALESCE((SELECT xp FROM wallets WHERE user_id = ?), 0) >= ?`,
        userId,
        userId,
        got.champion,
        got.chroma,
        userId,
        WELCOME_OPEN_XP,
      ),
      legs: [leg.capsuleOut(userId, got, now), leg.champion(userId, got, now)],
    });
    if (done === "applied") return { ok: true, got, again: false };
    // (Not applied: another open took the capsule, and the next turn answers its champion; or a buy took this pair, and it rolls again.)
  }
  return { ok: false, message: CAPSULE_TEXT.busy };
}

/** The opening watched to its end: the card goes for good. */
export async function capsuleShown(sql: Sql, userId: string, now: number): Promise<void> {
  await sql.run("UPDATE champion_capsules SET shown_at = ? WHERE user_id = ? AND opened_at IS NOT NULL AND shown_at IS NULL", now, userId);
}
