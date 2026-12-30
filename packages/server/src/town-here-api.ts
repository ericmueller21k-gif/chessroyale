import { TOWN_MAP, TOWN_TABLES, pawnColorOf, stoolSquare, type ItemLook, type PawnColor } from "@chessroyale/core";
import type { Sql } from "./accounts.ts";
import { looksOf } from "./locker.ts";
import { readJson } from "./body.ts";
import { isBlockedText } from "./text-filter.ts";
import { signedInReader } from "./town-chat-api.ts";
import { HERE_LIMITS, type HereBeat, type HereLimits, type HereOther } from "./town-here.ts";
import type { HereSeat, TableMatch } from "./town-tables.ts";

/**
 * POST /api/town/here {c, r, idleMs, hidden, shop?, seat?, leave?} (town-here.ts): a device in the town square says where its player
 * is (`seat`: sitting at a park table, [table, stool]), or that it left; the answer is everyone else in the town (`others`), each with
 * what they wear, and the ranked games being played at its tables (`tables`: town-tables.ts). Only signed-in players
 * have a pawn there; the name and the look come from the account (read at most once a
 * minute). A guest (Eric, on #542) watches: they see everyone, dressed, with no names, and are in nobody's town themselves.
 *
 * Where the test switches are on (TEST_SWITCHES: local, e2e, staging) a device's town is the `room` it names (a test's own), or
 * one of its own (nobody else's tests walk in it), and `limits` (seconds) shortens the numbers for a test; never for players.
 */

/** What a device in the town is told: everyone else there, and the games at its tables. */
export type HereView = { others: HereOther[]; tables: TableMatch[] };

type HereHub = {
  townHere(id: string, name: string, room: string, beat: HereBeat | null, limits?: HereLimits, look?: ItemLook | null, pawn?: PawnColor): Promise<HereView>;
  townWatch(room: string): Promise<HereView>;
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

/** The biggest body read. */
const BODY_MAX = 1024;
/** A player's name and look are read again after this long (a change of clothes shows within it). */
const SEEN_MS = 60_000;
const SEEN_MAX = 20_000;
const seen = new Map<string, { name: string; look: ItemLook | null; pawn: PawnColor; until: number }>();

/** An admin's look from a device that sees the game as a player: kept apart from their own with its copies. */
const asPlayerKey = (id: string) => `${id}|player`;

/** Reads a player's name, look and pawn color again on their next beat (after a change of pawn color: PATCH /api/me). */
export function forgetLook(id: string): void {
  seen.delete(id);
  seen.delete(asPlayerKey(id));
}

/** A player's name, what they wear (an admin's own copies included, as `looksOf` reads them) and pawn color, from this instance's cache or D1. */
async function profileOf(sql: Sql, id: string, now: number, admin: (email: string | null) => boolean, asPlayer: boolean): Promise<{ name: string; look: ItemLook | null; pawn: PawnColor }> {
  const key = asPlayer ? asPlayerKey(id) : id;
  const hit = seen.get(key);
  if (hit && hit.until > now) return hit;
  const row = await sql.first<{ name: string; email: string | null; pawn_color: string | null }>("SELECT name, email, pawn_color FROM users WHERE id = ?", id);
  const name = row?.name && !isBlockedText(row.name) ? row.name : "Player";
  const look = (await looksOf(sql, [id], !asPlayer && admin(row?.email ?? null) ? new Set([id]) : new Set())).get(id) ?? null;
  if (seen.size >= SEEN_MAX) seen.delete(seen.keys().next().value!);
  const p = { name, look, pawn: pawnColorOf(row?.pawn_color), until: now + SEEN_MS };
  seen.set(key, p);
  return p;
}

const int = (v: unknown, lo: number, hi: number): number | null => (typeof v === "number" && Number.isInteger(v) && v >= lo && v <= hi ? v : null);

/**
 * A beat's fields, checked (null: not a beat). Its square is one of the map's (TOWN_MAP; `cols`: the map's width, twice it where the
 * test switches allow the doubled test town), and its seat is kept only when its stool is that square (the town audit, S1: a square
 * off the map held one of the places every device is sent and none could draw, and a seat was the device's word alone).
 */
export function readBeat(b: Record<string, unknown>, cols: number = TOWN_MAP.cols): HereBeat | null {
  const c = int(b.c, 0, cols - 1);
  const r = int(b.r, 0, TOWN_MAP.rows - 1);
  if (c === null || r === null) return null;
  const idle = typeof b.idleMs === "number" && Number.isFinite(b.idleMs) ? Math.min(Math.max(0, b.idleMs), 86_400_000) : 0;
  const shop = typeof b.shop === "string" && /^[a-z0-9-]{1,24}$/.test(b.shop) ? b.shop : null;
  const seat = readSeat(b.seat);
  const stool = seat && stoolSquare(seat.table, seat.stool);
  const sits = !!stool && !shop && stool.c === c && stool.r === r;
  return { c, r, idleMs: idle, hidden: b.hidden === true, shop, ...(b.floor === true ? { floor: true } : {}), ...(seat && sits ? { seat } : {}) };
}

/** A beat's seat at a park table ([table, stool]), checked (null: none). */
export function readSeat(v: unknown): HereSeat | null {
  if (!Array.isArray(v) || v.length !== 2) return null;
  const table = int(v[0], 0, TOWN_TABLES.parkTables - 1);
  return table !== null && (v[1] === 0 || v[1] === 1) ? { table, stool: v[1] } : null;
}

/** A test's shortened numbers (seconds, each 1 to 3600), where the test switches are on; else the real ones. */
export function readLimits(v: unknown): HereLimits | undefined {
  if (!v || typeof v !== "object") return undefined;
  const o = v as Record<string, unknown>;
  const sec = (x: unknown, d: number) => (typeof x === "number" && x >= 1 && x <= 3600 ? x * 1000 : d);
  return { zzzMs: sec(o.zzz, HERE_LIMITS.zzzMs), bootMs: sec(o.boot, HERE_LIMITS.bootMs), hiddenBootMs: sec(o.hidden, HERE_LIMITS.hiddenBootMs), silentMs: sec(o.silent, HERE_LIMITS.silentMs) };
}

export async function townHereResponse(
  request: Request,
  sql: Sql,
  hub: HereHub,
  a: { token: string | null; testSwitches: boolean; admin: (email: string | null) => boolean; asPlayer?: boolean },
  now: number,
): Promise<Response> {
  // (Read within the cap, body.ts: a bigger one is never held.)
  const body = await readJson(request, BODY_MAX);
  if (!body) return json({ message: "Too big." }, 413);
  const id = await signedInReader(sql, a.token, now);
  const room = !a.testSwitches ? "town" : typeof body.room === "string" && /^[\w-]{1,40}$/.test(body.room) ? `test:${body.room}` : `alone:${id ?? "guest"}`;
  // A guest watches (no pawn, no names) where sign-in isn't set up; where it is, a guest never gets here (the guest gate, guest-gate.ts).
  if (!id) return json(body.leave === true ? { others: [], tables: [] } : await hub.townWatch(room));
  if (body.leave === true) {
    await hub.townHere(id, "", room, null);
    return json({ others: [], tables: [] });
  }
  // (The doubled test town, `?towndouble`, is the plan twice side by side: only where the test switches are on.)
  const beat = readBeat(body, a.testSwitches ? 2 * TOWN_MAP.cols : TOWN_MAP.cols);
  if (!beat) return json({ message: "Not a beat." }, 400);
  const me = await profileOf(sql, id, now, a.admin, !!a.asPlayer);
  return json(await hub.townHere(id, me.name, room, beat, a.testSwitches ? readLimits(body.limits) : undefined, me.look, me.pawn));
}
