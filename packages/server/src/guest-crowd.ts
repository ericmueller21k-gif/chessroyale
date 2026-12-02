import { GUEST, xpDayStart } from "@chessroyale/core";
import type { Sql, Stmt } from "./accounts.ts";

/**
 * A guest's one public 50 v 50 a day (Eric, Dec 2; docs/decisions/2026-12-02-guest-limits.md), where sign-in is set up. The day is
 * the XP day (core's xpDayStart, UTC). A guest uses it by taking a seat in a matchmade 50 v 50 lobby: the lobby claims the day for
 * the device (fair play's device marker, the `hc_device` cookie) and for the guest account, both at once, naming the lobby. Coming
 * back to that lobby (a reload, another tab) is the same game; any other lobby that day is refused. Leaving the lobby before its
 * match begins gives the day back. Signed-in accounts never pass through here.
 *
 * One row per device or account and day, so a second claim can't slip in beside the first. (Only types come from accounts.ts: it
 * imports this file's schema while it loads.)
 */
export const GUEST_CROWD_SCHEMA = [
  // One row per day (xpDayStart, ms) and who: "d:<device marker>" or "u:<guest account id>"; the lobby that used it, and when.
  `CREATE TABLE IF NOT EXISTS guest_crowd (
    day INTEGER NOT NULL,
    who TEXT NOT NULL,
    code TEXT NOT NULL,
    at INTEGER NOT NULL,
    PRIMARY KEY (day, who)
  )`,
];

const stmt = (q: string, ...params: unknown[]): Stmt => ({ sql: q, params });

/** The guest and the device a claim is for (no device marker yet: the account alone). */
export interface GuestCrowdKey {
  uid: string;
  device?: string | null;
}

const keysOf = (k: GuestCrowdKey): string[] => [`u:${k.uid}`, ...(k.device ? [`d:${k.device}`] : [])];

/**
 * Claims today's 50 v 50 for this guest and device in lobby `code`: "new" (claimed now), "again" (already this lobby's: a reload), or
 * null if the device or the account played another lobby today. All or nothing: a key is written only while neither key names another
 * lobby today, in one batch (one transaction), so two tabs claiming two lobbies at once get one of them.
 */
export async function claimGuestCrowd(sql: Sql, key: GuestCrowdKey, code: string, now: number): Promise<"new" | "again" | null> {
  const day = xpDayStart(now);
  const keys = keysOf(key);
  const marks = keys.map(() => "?").join(", ");
  const before = await sql.first<{ n: number }>(`SELECT COUNT(*) AS n FROM guest_crowd WHERE day = ? AND who IN (${marks}) AND code = ?`, day, ...keys, code);
  await sql.batch(
    keys.map((who) =>
      stmt(
        `INSERT OR IGNORE INTO guest_crowd (day, who, code, at) SELECT ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM guest_crowd WHERE day = ? AND who IN (${marks}) AND code <> ?)`,
        day,
        who,
        code,
        now,
        day,
        ...keys,
        code,
      ),
    ),
  );
  const rows = await sql.all<{ code: string }>(`SELECT code FROM guest_crowd WHERE day = ? AND who IN (${marks})`, day, ...keys);
  if (!rows.length || rows.some((r) => r.code !== code)) return null;
  return (before?.n ?? 0) > 0 ? "again" : "new";
}

/**
 * Whether this guest or device has played today's 50 v 50 already (in any lobby but `except`, the one a Bots off → Default switch is
 * leaving): home greys PLAY's Solo queue, PLAY refuses.
 */
export async function guestCrowdPlayed(sql: Sql, key: GuestCrowdKey, now: number, except?: string): Promise<boolean> {
  const keys = keysOf(key);
  const row = await sql.first<{ n: number }>(`SELECT COUNT(*) AS n FROM guest_crowd WHERE day = ? AND who IN (${keys.map(() => "?").join(", ")}) AND code <> ?`, xpDayStart(now), ...keys, except ?? "");
  return (row?.n ?? 0) > 0;
}

/** Gives today's game back: the guest left lobby `code` before its match began (only that lobby's claim goes). */
export async function releaseGuestCrowd(sql: Sql, key: GuestCrowdKey, code: string, now: number): Promise<void> {
  const keys = keysOf(key);
  await sql.run(`DELETE FROM guest_crowd WHERE day = ? AND code = ? AND who IN (${keys.map(() => "?").join(", ")})`, xpDayStart(now), code, ...keys);
}

/** Claims past GUEST.keepDays, for the Worker's schedule. */
export async function purgeGuestCrowd(sql: Sql, now: number): Promise<void> {
  await sql.run("DELETE FROM guest_crowd WHERE day < ?", xpDayStart(now) - GUEST.keepDays * 86_400_000);
}

/** A guest's claims, for the download (the account's own rows; never the device marker). */
export const guestCrowdDownload = (sql: Sql, uid: string) => sql.all<{ day: number; code: string; at: number }>("SELECT day, code, at FROM guest_crowd WHERE who = ? ORDER BY day", `u:${uid}`);

/**
 * Deleting the account: its claims, and the device's claims of the same games (nothing left that ties the device to the account). A
 * guest joining an account (`merge`): its own claims only, as nothing may stay under the guest's id; the device's day stays used.
 */
export const guestCrowdDeletes = (uid: string, merge = false): Stmt[] => [
  ...(merge ? [] : [stmt("DELETE FROM guest_crowd WHERE who LIKE 'd:%' AND (day, code) IN (SELECT day, code FROM guest_crowd WHERE who = ?)", `u:${uid}`)]),
  stmt("DELETE FROM guest_crowd WHERE who = ?", `u:${uid}`),
];
