/**
 * Passwords (Eric, Dec 24; docs/decisions/2026-12-24-sign-up.md, "How a password is stored").
 *
 * `passwords` holds one row an account: a slow salted hash with its settings beside it, sealed with a key that's never in the database
 * (PASSWORD_KEY, a Worker secret). A copy of the database alone can't be guessed against, and with the key each guess still costs the slow
 * hash. The row is read here and nowhere else: never with the account (users has only `pass_at`, when it was set), never logged, answered,
 * downloaded or shown to an admin (password-leaks.test.ts).
 *
 * Without the key nothing here works, and nothing falls back to an unsealed hash: `passwordKeys` answers null, and the routes say so.
 */
import { PASSWORD, SIGN_UP_LINES, passwordLength, passwordLengthProblem } from "@chessroyale/core";
import { hex, hmac, stmt, type Sql, type Stmt } from "./accounts.ts";
import { COMMON_PASSWORDS } from "./common-passwords.ts";
import { foldName, rot13 } from "./text-filter.ts";

const HOUR = 3_600_000;

// ---- The key.

export interface PasswordKeys {
  /** Seals every password set from now on. */
  now: string;
  /** The one before it (PASSWORD_KEY_OLD), while accounts sealed with it move over: each does at its next sign-in with its password. */
  old: string | null;
}
/** A key shorter than this is a mistake, so it counts as none. */
const KEY_MIN = 32;
export function passwordKeys(env: { PASSWORD_KEY?: string; PASSWORD_KEY_OLD?: string }): PasswordKeys | null {
  const now = env.PASSWORD_KEY;
  if (typeof now !== "string" || now.length < KEY_MIN) return null;
  const old = env.PASSWORD_KEY_OLD;
  return { now, old: typeof old === "string" && old.length >= KEY_MIN && old !== now ? old : null };
}
/** A key's version as rows keep it: worked out from the key, so nobody numbers keys by hand and a wrong one is never taken for the right one. */
const keyId = async (key: string) => hex(await hmac(key, "password-key-id")).slice(0, 12);

// ---- The hash.

interface Work {
  iterations: number;
  rounds: number;
}
const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

/** `rounds` runs of PBKDF2-HMAC-SHA-256, each over the one before (PASSWORD says why). The same letters typed on any keyboard are one password (NFKC). */
async function slowHash(password: string, salt: Uint8Array, work: Work): Promise<Uint8Array> {
  let block: Uint8Array = new TextEncoder().encode(password.normalize("NFKC"));
  for (let i = 0; i < work.rounds; i++) {
    // (A round holds up everything else this instance does until it ends: the others' requests go between two.)
    if (i) await new Promise((go) => setTimeout(go, 0));
    const key = await crypto.subtle.importKey("raw", block, "PBKDF2", false, ["deriveBits"]);
    block = new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: work.iterations }, key, 256));
  }
  return block;
}
/** The slow hash sealed with the key, for this account only: a row copied onto another account opens nothing. */
const seal = async (key: string, userId: string, slow: Uint8Array) => hmac(key, `password:${userId}:${hex(slow)}`);

const written = (work: Work, salt: Uint8Array, sealed: Uint8Array) => `pbkdf2-sha256+hmac$${work.iterations}x${work.rounds}$${b64(salt)}$${b64(sealed)}`;
function parsed(hash: string): { work: Work; salt: Uint8Array; sealed: Uint8Array } | null {
  const m = /^pbkdf2-sha256\+hmac\$(\d{1,7})x(\d{1,3})\$([A-Za-z0-9+/=]+)\$([A-Za-z0-9+/=]+)$/.exec(hash);
  return m ? { work: { iterations: Number(m[1]), rounds: Number(m[2]) }, salt: unb64(m[3]!), sealed: unb64(m[4]!) } : null;
}
/** Whether two hashes are the same, in a time that says nothing about where they differ. */
function same(a: Uint8Array, b: Uint8Array): boolean {
  let diff = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) diff |= a[i]! ^ (b[i] ?? 0);
  return diff === 0;
}

/** The statements that keep `password` as the account's (for a batch). */
export async function passwordStatements(keys: PasswordKeys, userId: string, password: string, now: number): Promise<Stmt[]> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const sealed = await seal(keys.now, userId, await slowHash(password, salt, PASSWORD));
  return [
    stmt(
      "INSERT INTO passwords (user_id, hash, key_id, set_at) VALUES (?, ?, ?, ?) ON CONFLICT (user_id) DO UPDATE SET hash = excluded.hash, key_id = excluded.key_id, set_at = excluded.set_at",
      userId,
      written(PASSWORD, salt, sealed),
      await keyId(keys.now),
      now,
    ),
  ];
}

/**
 * Whether `password` is the account's. No account, or one without a password, costs the same work and is a no. "no-key": the row was sealed
 * with a key the Worker doesn't have (PASSWORD_KEY changed without PASSWORD_KEY_OLD), so nobody can tell. A right one sealed with the old
 * key, or hashed with less work than today's, is kept again as a new one would be (`renew`: as it signs in).
 */
export async function passwordIs(sql: Sql, keys: PasswordKeys, userId: string | null, password: string, renew: boolean): Promise<boolean | "no-key"> {
  const row = await sql.first<{ hash: string; key_id: string; set_at: number }>("SELECT hash, key_id, set_at FROM passwords WHERE user_id = ?", userId ?? "");
  const kept = row && parsed(row.hash);
  if (!row || !kept) {
    await seal(keys.now, "", await slowHash(password, new Uint8Array(16), PASSWORD));
    return false;
  }
  const [nowId, oldId] = await Promise.all([keyId(keys.now), keys.old ? keyId(keys.old) : null]);
  const key = row.key_id === nowId ? keys.now : row.key_id === oldId ? keys.old! : null;
  if (!key) {
    console.error("a password was sealed with a key this Worker doesn't have (PASSWORD_KEY changed without PASSWORD_KEY_OLD)");
    return "no-key";
  }
  if (!same(await seal(key, userId!, await slowHash(password, kept.salt, kept.work)), kept.sealed)) return false;
  if (!renew) return true;
  if (key !== keys.now || kept.work.iterations * kept.work.rounds < PASSWORD.iterations * PASSWORD.rounds) {
    // (Only over the row just checked: a password changed meanwhile stays.)
    const [again] = await passwordStatements(keys, userId!, password, row.set_at);
    const [, hash, id] = again!.params as [string, string, string];
    await sql.run("UPDATE passwords SET hash = ?, key_id = ? WHERE user_id = ? AND hash = ?", hash, id, userId!, row.hash).catch((e: unknown) => console.log(`password not kept again: ${String(e)}`));
  }
  return true;
}

// ---- What a new password may be.

let common: Set<string> | null = null;
/** Words of our own the list doesn't have. */
const OURS = ["hunchess", "chessroyale", "battleroyalechess"];
/** Why a new password can't be this one, or null: its length, one of the most used, or the username or email it goes with. */
export function passwordProblem(password: unknown, name: string, email: string | null): string | null {
  if (typeof password !== "string" || !password) return SIGN_UP_LINES.short;
  const length = passwordLengthProblem(password);
  if (length) return length;
  const p = password.normalize("NFKC").toLowerCase();
  if (foldName(p) === foldName(name) || (email && (p === email || p === email.split("@")[0]))) return SIGN_UP_LINES.sameAsName;
  common ??= new Set([...rot13(COMMON_PASSWORDS).split("\n"), ...OURS]);
  // (One character over and over, however long, is as common as they come.)
  return common.has(p) || new Set(p).size === 1 ? SIGN_UP_LINES.common : null;
}
/** Whether a typed password could be anyone's: checked before any work is spent on it. */
export const couldBePassword = (p: unknown): p is string => typeof p === "string" && p.length > 0 && passwordLength(p) <= PASSWORD.max;

// ---- Guessing.

/**
 * The browser that signed in: a mark in a cookie (api.ts KNOWN_COOKIE), a random part and the key's signature over it and the account, so
 * nobody can make one for an account they can't sign in to. Wrong passwords from a browser with the account's mark have their own count, so
 * a stranger who uses up the account's never locks out its owner's browsers.
 */
export async function knownMark(keys: PasswordKeys, userId: string): Promise<string> {
  const mark = hex(crypto.getRandomValues(new Uint8Array(12)));
  return `${mark}.${hex(await hmac(keys.now, `known:${mark}:${userId}`)).slice(0, 32)}`;
}
async function markOf(keys: PasswordKeys, cookie: string | null, userId: string): Promise<string | null> {
  const [mark, signed] = (cookie ?? "").split(".");
  if (!mark || !signed || !/^[0-9a-f]{24}$/.test(mark)) return null;
  const right = new TextEncoder().encode(hex(await hmac(keys.now, `known:${mark}:${userId}`)).slice(0, 32));
  return same(right, new TextEncoder().encode(signed)) ? mark : null;
}
/**
 * The counts a try goes on. A browser with the account's mark has its own. Any other's go on the account's one count, whichever of its names
 * or its email was typed, and on what was typed (`typed`: an address, or a name folded; null: signed in, changing it). A name or an address
 * nobody has gets two as well, so the work is the same.
 */
export async function tryKeys(keys: PasswordKeys, userId: string | null, typed: string | null, cookie: string | null): Promise<{ account: string; typed: string | null }> {
  const key = async (of: string) => hex(await hmac(keys.now, `tries:${of}`));
  const mark = userId ? await markOf(keys, cookie, userId) : null;
  if (mark) return { account: await key(`known:${userId}:${mark}`), typed: null };
  return { account: await key(userId ? `account:${userId}` : `nobody:${typed}`), typed: typed === null ? null : await key(`typed:${typed}`) };
}
/**
 * Counts a try before it's checked: "yes", or no more this hour. "typed": what was typed is used up, which may be said. "account": only the
 * account's count is, and saying so would tell that a name and an address are one account's, so the caller answers as for a wrong password.
 */
export async function mayTry(sql: Sql, who: { account: string; typed: string | null }, now: number, max: number): Promise<"yes" | "typed" | "account"> {
  if (who.typed && !(await countTry(sql, who.typed, now, max))) return "typed";
  if (await countTry(sql, who.account, now, max)) return "yes";
  return who.typed ? "account" : "typed";
}
/** One count's try, in one statement, so tries at once can't share one. False: its `max` are used. */
async function countTry(sql: Sql, who: string, now: number, max: number): Promise<boolean> {
  const row = await sql.first<{ n: number }>(
    `INSERT INTO password_tries (who, n, since) VALUES (?1, 1, ?2)
     ON CONFLICT (who) DO UPDATE SET n = CASE WHEN ?2 - since >= ?3 THEN 1 ELSE n + 1 END, since = CASE WHEN ?2 - since >= ?3 THEN ?2 ELSE since END
     WHERE ?2 - since >= ?3 OR n < ?4 RETURNING n`,
    who,
    now,
    HOUR,
    max,
  );
  return !!row;
}
/** A right password's try is given back: only wrong ones count. */
export const giveTryBack = (sql: Sql, who: { account: string; typed: string | null }): Promise<void> => sql.run("UPDATE password_tries SET n = n - 1 WHERE who IN (?, ?) AND n > 0", who.account, who.typed);
/** Counts whose hour is over go (the Worker's 15-minute schedule, index.ts). */
export const purgePasswordTries = (sql: Sql, now: number): Promise<void> => sql.run("DELETE FROM password_tries WHERE since < ?", now - HOUR);
