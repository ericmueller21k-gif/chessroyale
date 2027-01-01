import { TOWN_AFK, pawnColorOf, type ItemLook, type PawnColor } from "@chessroyale/core";
import type { HereSeat } from "./town-tables.ts";

/**
 * Who's in the town square now, as pure logic (the live hub keeps one, in memory only: a restart forgets it, and each device's
 * next beat brings it back). Each signed-in device in the town sends a beat (POST /api/town/here) every TOWN_AFK.beatSec while
 * its page is visible, at once when something changes, and one as its page goes to the background: its square, how long since
 * its player's last input, and whether it's hidden. Others in the same room get each player's square and whether they're away
 * (the "zzz": Eric, Nov 7).
 *
 * The server drops a pawn by the same numbers the app boots by (TOWN_AFK), so it never depends on the device: a hidden phone
 * runs no timers and sends nothing. No input for `bootAfterSec`, or in the background for `hiddenBootAfterSec`, and it's gone
 * for everyone; a device that stops beating counts as in the background from its last beat (`silentAfterSec`). A beat from a
 * dropped device (back in time, or busy in a challenge) brings its pawn back.
 */

/** What a device says on a beat. */
export interface HereBeat {
  c: number;
  r: number;
  /** How long since its player's last input (0 while a challenge or the claw machine has them busy). */
  idleMs: number;
  hidden: boolean;
  /** Inside a shop: its home's id (others in the town don't see them). */
  shop: string | null;
  /**
   * Back from a Battle Tower floor's match (Eric, Nov 22: "it never says anything in the chat when you're going in and out of the
   * different floors"): the town left for the floor and came back, the same visit, never an arrival (`beat`). The device's word, sent
   * until a beat is answered: it can only keep its own "entered" line out of the chat.
   */
  floor?: boolean;
  /**
   * Sitting at a park table (Nov 27): which, and on which stool. Others see the pawn seated there; a ranked search begun at that table
   * is seated at it once found (town-tables.ts `found`). The device's word: it can only place its own pawn.
   */
  seat?: HereSeat;
}

/** The numbers a pawn is dropped by (a test's own, shortened, where the test switches are on). */
export interface HereLimits {
  zzzMs: number;
  bootMs: number;
  hiddenBootMs: number;
  silentMs: number;
}

export const HERE_LIMITS: HereLimits = {
  zzzMs: TOWN_AFK.zzzAfterSec * 1000,
  bootMs: TOWN_AFK.bootAfterSec * 1000,
  hiddenBootMs: TOWN_AFK.hiddenBootAfterSec * 1000,
  silentMs: TOWN_AFK.silentAfterSec * 1000,
};

/** Another player as a device in the town sees them. */
export interface HereOther {
  id: string;
  name: string;
  c: number;
  r: number;
  /** Away (no input for TOWN_AFK.zzzAfterSec): a "zzz" over their pawn. */
  zzz: boolean;
  /** What they wear (their equipped items, as every other screen draws them: Eric, on #542); absent: nothing on. */
  look?: ItemLook;
  /** Their default pawn color (white unless they chose black; pawn-color.ts). */
  pawn: PawnColor;
  /** Seated at a park table (on the stool their square is). */
  sit?: true;
}

interface Entry {
  id: string;
  name: string;
  room: string;
  c: number;
  r: number;
  shop: string | null;
  idleSince: number;
  hiddenSince: number | null;
  beatAt: number;
  limits: HereLimits;
  look: ItemLook | null;
  pawn: PawnColor;
  seat: HereSeat | null;
}

/** The most rooms' worth of players held (a guard: a test makes a room per run). */
const HOLD_MAX = 5000;

export class TownHere {
  private here = new Map<string, Entry>();

  get size(): number {
    return this.here.size;
  }

  /**
   * A device's beat: where its player is now. Whether their pawn has just come into `room` (it wasn't there: new, past its limit, or
   * in another room), for the town chat's "Ann has entered the town." (town-chat.ts `arrive`, which skips a quick reconnect). A pawn
   * back from a tower floor (`floor`) never has: it went out to the floor from this town and is back in it.
   */
  beat(id: string, name: string, room: string, b: HereBeat, now: number, limits: HereLimits = HERE_LIMITS, look: ItemLook | null = null, pawn?: PawnColor): boolean {
    const was = this.here.get(id);
    const fresh = !b.floor && (!was || was.room !== room || TownHere.past(was, now));
    const hiddenSince = b.hidden ? (was?.hiddenSince ?? now) : null;
    if (!was && this.here.size >= HOLD_MAX) this.sweep(now);
    if (!was && this.here.size >= HOLD_MAX) return false;
    // (Taken out first, so the map's order is the beats': the newest beat last, which `view` reads from for a viewer with no pawn.)
    this.here.delete(id);
    this.here.set(id, { id, name, room, c: b.c, r: b.r, shop: b.shop, idleSince: now - Math.max(0, b.idleMs), hiddenSince, beatAt: now, limits, look, pawn: pawnColorOf(pawn), seat: b.seat ?? null });
    return fresh;
  }

  /** A device left the town (back home, out to a game, the page closed). */
  leave(id: string): void {
    this.here.delete(id);
  }

  /**
   * Whether a pawn is past its limit now: no input for `bootMs`, or in the background for `hiddenBootMs`. A device that stopped
   * beating counts as in the background from its last beat (a phone that hid without a word goes when one that said so would).
   */
  static past(e: Pick<Entry, "idleSince" | "hiddenSince" | "beatAt" | "limits">, now: number): boolean {
    const L = e.limits;
    if (now - e.idleSince >= L.bootMs) return true;
    const awayFrom = e.hiddenSince ?? (now - e.beatAt >= L.silentMs ? e.beatAt : null);
    return awayFrom !== null && now - awayFrom >= L.hiddenBootMs;
  }

  /** Drops every pawn past its limit; answers their ids. */
  sweep(now: number): string[] {
    const gone: string[] = [];
    for (const e of this.here.values()) if (TownHere.past(e, now)) gone.push(e.id);
    for (const id of gone) this.here.delete(id);
    return gone;
  }

  /** Whether this account's pawn is in the town now (after a sweep). */
  has(id: string): boolean {
    return this.here.has(id);
  }

  /** The square this account's pawn is on now (in a shop: its door's), or undefined: not in the town, or past its limit. */
  placeOf(id: string, now: number): { c: number; r: number } | undefined {
    const e = this.here.get(id);
    return e && !TownHere.past(e, now) ? { c: e.c, r: e.r } : undefined;
  }

  /** Where this account sits in the town now (a park table and its stool, and which town), or null: not there, past its limit, or standing. */
  seatOf(id: string, now: number): (HereSeat & { room: string }) | null {
    const e = this.here.get(id);
    return e && e.seat && !e.shop && !TownHere.past(e, now) ? { ...e.seat, room: e.room } : null;
  }

  /**
   * Everyone else in the town square of `room` (not in a shop), after the sweep: at most TOWN_AFK.maxShown. When there are more, a
   * device gets those nearest its own pawn's square (`except`: the asking account), counted as the app counts near: the larger of the
   * columns and the rows apart. So another account takes a place in your view only by standing nearer to you than the player it
   * hides (the review of #1231, S-5: it was the newest beats, and 100 accounts beating once a second emptied the town for everyone;
   * before Dec 4 the first 100 to have come in, the town audit's S1). A viewer with no pawn there (a guest watching) gets those whose
   * beat is newest. `names` false (a guest watching: Eric, on #542, "maybe nothing" over their heads): no names, their looks still.
   * `away`: those not shown walking (playing at a table: town-tables.ts, where they're shown seated instead).
   */
  view(room: string, now: number, except: string | null, max: number = TOWN_AFK.maxShown, names = true, away?: (id: string) => boolean): HereOther[] {
    this.sweep(now);
    const shown: Entry[] = [];
    for (const e of this.here.values()) if (e.room === room && e.id !== except && !e.shop && !away?.(e.id)) shown.push(e);
    const me = except === null ? undefined : this.here.get(except);
    if (me?.room === room && shown.length > max) {
      const far = (e: Entry) => Math.max(Math.abs(e.c - me.c), Math.abs(e.r - me.r));
      shown.sort((a, b) => far(a) - far(b));
      shown.length = max;
    }
    // (The map is in the beats' order, the oldest first: with no square to count from, the last `max` of those who show.)
    return shown.slice(-max).map((e) => ({ id: e.id, name: names ? e.name : "", c: e.c, r: e.r, zzz: now - e.idleSince >= e.limits.zzzMs, pawn: e.pawn, ...(e.look ? { look: e.look } : {}), ...(e.seat ? { sit: true as const } : {}) }));
  }
}
