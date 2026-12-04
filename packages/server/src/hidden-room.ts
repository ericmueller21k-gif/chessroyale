import { HIDDEN_ROOM, HIDDEN_ROOM_LINES } from "@chessroyale/core";
import { HERE_LIMITS, TownHere, type HereLimits } from "./town-here.ts";

/**
 * The Hidden Boss's room challenge (Eric, Nov 12 and 13; docs/decisions/2026-11-13-hidden-boss-challenge.md), as pure logic: the live
 * hub keeps one, in memory only (a restart forgets it; each device in the room then finds itself out and goes back in).
 *
 * Per town instance (the town's `room`: production has one, "town"; each test its own):
 * - **The room** (the walk-up's top floor) holds at most HIDDEN_ROOM.players people at once: a device asks to `enter` on the stairs
 *   up, and a 5th is refused (ROOM_TAKEN: a team is in the room). Bots an admin filled in count. Each device in the room asks again every
 *   HIDDEN_ROOM.pollMs (`look`, with where it stands and whether its page is hidden); one silent for HIDDEN_ROOM.silentSec has gone (a
 *   disconnect), and one hidden past the town's away limits (TOWN_AFK, as town-here.ts drops a pawn) too: out of the room and its
 *   request. A player idle in the room is dropped by the town's own away rule (the app's watchAway runs in rooms too): it takes them
 *   out of the town, and out of the room with it (`leave`). The room keeps an idle clock of its own, by its own word (Dec 4, the town
 *   audit, M3: it took the device's `idleMs`): since the member's square last changed, or they were last in the request; past the
 *   town's limit they're out. It only frees the place of a device that has stopped saying where it stands: the app walks a dropped
 *   device back in while there's a place, so the app's away rule is the one that takes an idle player out (the review of #1231, N-1).
 * - **A full room doesn't keep a challenger waiting** (Dec 4, M3: one scripted account stood in it for good, so three real
 *   challengers never reached four). While the room holds HIDDEN_ROOM.players and someone waits on it (a request is open, or someone
 *   was turned away at its door within the last HIDDEN_ROOM.capSec), the time a member spends out of the request is counted on their
 *   account (`stood`). At HIDDEN_ROOM.capSec of it they're put out and can't come back for
 *   HIDDEN_ROOM.shutSec; their next try at the door says why and how long (HIDDEN_ROOM_LINES.putOut; Eric's answer on the review's
 *   S-2, Dec 4), which the app shows them as they're put out. The count is the account's and is kept HIDDEN_ROOM.shutSec after it last grew, so leaving and walking
 *   back in goes on from where it stopped, and a Challenge only pauses it (the review of #1231, M-1: each started a visit's clock
 *   again, so a script still held the place). It starts again only when a request they were in ends, at its cap or in a fight.
 *   Walking about doesn't count. A room with a place free, or one nobody waits on, keeps anyone. A knock at the door lapses (the
 *   review, S-1: one refused `enter` counted for as long as the room stayed full, and put out four who hadn't challenged yet though
 *   the knocker had left): it counts for HIDDEN_ROOM.capSec, so one alone never reaches the cap, and the door's line tells them to
 *   try again in a few minutes, which knocks again. A knock from someone the room put out doesn't count.
 * - **The request**: each Challenge adds its player ("1 of 4", "2 of 4"…); you're in one at a time (a request in another instance, a
 *   solo boss battle: `drop`). Leaving the room, a cancel or a disconnect takes you out. At HIDDEN_ROOM.players it's `starting`: the
 *   hub makes the fight (a party battle's lobby) and `started` gives each person their pass, read on their next look; then they're out
 *   of the room (the next four may come in). Not four by HIDDEN_ROOM.capSec: everyone in it reads "Sorry, not enough players."
 * - **The test bots** (admins only; the API and the hub check): `fill` puts HIDDEN_ROOM.bots bots in the room; they join a request as
 *   players would, one at a time, each on the admin's first look HIDDEN_ROOM.botJoinMs or more after the last (so the admin's own
 *   answers carry every count, "2 of 4", "3 of 4", however late a look comes; Nov 25), and play in the fight as its bot members. They
 *   leave with the admin who filled them.
 *
 * Everything ends: a room with nobody in it and nothing to read is forgotten at the next sweep; an outcome waits HIDDEN_ROOM.outcomeSec.
 */

/**
 * What a device in the room says on a look: where it stands (the room's squares) and whether its page is hidden. How long its player
 * has been idle is the room's own count (`touch`), never the device's word (the town audit, M3).
 */
export interface RoomBeat {
  c: number;
  r: number;
  hidden: boolean;
}

/** The numbers a room goes by (a test's own, shortened, where the test switches are on). */
export interface RoomLimits {
  capMs: number;
  silentMs: number;
  /** How long someone put out of a full room for standing by a request can't come back (HIDDEN_ROOM.shutSec). */
  shutMs: number;
  here: HereLimits;
}

export const ROOM_LIMITS: RoomLimits = { capMs: HIDDEN_ROOM.capSec * 1000, silentMs: HIDDEN_ROOM.silentSec * 1000, shutMs: HIDDEN_ROOM.shutSec * 1000, here: HERE_LIMITS };

/** Said to a 5th at the door of a full room (never of one with a place free). It was "The door is locked." until Dec 4. */
export const ROOM_TAKEN = HIDDEN_ROOM_LINES.full;
/** Said at the door to someone put out for standing by a request, until `until`: why, and the whole minutes left. */
export const putOutLine = (until: number, now: number): string => HIDDEN_ROOM_LINES.putOut(Math.max(1, Math.ceil((until - now) / 60_000)));
/** The 5-minute cap (Eric, Nov 12: "a small pop-up 'Sorry, not enough players.' with OK"). */
export const NOT_ENOUGH = "Sorry, not enough players.";
/** The fight couldn't be made (the lobby's Durable Object refused five codes). */
export const NO_FIGHT = "Couldn't start the fight. Try again.";
/** "Fill with 3 bots" for anyone but an admin. */
export const ADMINS_ONLY = "Admins only.";
export const ROOM_FULL = "The room is full.";

/** Someone in the room, as everyone else there sees them. */
export interface RoomPerson {
  id: string;
  name: string;
  /** Where they stand (the room's squares); a bot: null (the app stands it at the board's places). */
  c: number | null;
  r: number | null;
  bot?: true;
}

/**
 * How your request ended: into the fight (your pass into its lobby, your seat), or not. `n`: its own number (a device acts on each
 * once: it's told again on every look until it goes, so a lost answer never loses the fight).
 */
export type RoomOutcome = { n: number; kind: "fight"; lobby: string; pass: string; seat: number; names: string[] } | { n: number; kind: "ended"; message: string };

/** What a device in (or at the door of) the room is told. */
export interface RoomView {
  /** You're in the room. */
  in: boolean;
  /** People in the room (bots too), and the most there may be. */
  people: number;
  max: number;
  /** The request: how many are in it, and whether you are. */
  count: number;
  yours: boolean;
  /** Who's in it, in order. */
  names: string[];
  /** Everyone else in the room. */
  others: RoomPerson[];
  /** The admin's test bots are in the room. */
  bots: boolean;
  /** Your request's end (until you challenge again, come in again, or HIDDEN_ROOM.outcomeSec). */
  outcome?: RoomOutcome;
  /** Refused: why (ROOM_TAKEN, a put-out's line, "Admins only."…). */
  message?: string;
}

interface Member {
  id: string;
  name: string;
  c: number | null;
  r: number | null;
  bot: boolean;
  seenAt: number;
  /** When their square last changed, or they were last in the request (the server's clock: `touch`, `challenge`, `sweep`). */
  idleSince: number;
  hiddenSince: number | null;
}

interface Request {
  /** In order: the first challenger first (the leader's seat). */
  ids: string[];
  at: number;
  /** Bots on their way into it, in order: the next joins on the admin's first look from `nextAt`. */
  coming: string[];
  nextAt: number;
  /** Full: the fight is being made (nobody joins or leaves it now). */
  starting?: true;
}

interface Inst {
  key: string;
  members: Map<string, Member>;
  request: Request | null;
  /** Who filled the bots (they go with them). */
  botsBy: string | null;
  /** When someone was last turned away at the full room's door (null: nobody since it had a place free): a wait for `capMs` after it. */
  knockedAt: number | null;
  limits: RoomLimits;
}

/** A full request, for the hub to make its fight. */
export interface RoomStart {
  room: string;
  /** In seat order: the people (their account ids and names) and the bots (`bot`). */
  seats: { id: string; name: string; bot: boolean }[];
  at: number;
}

/** The most instances held (a guard: a test makes one per run). */
const ROOMS_MAX = 2000;
const OUTCOMES_MAX = 20_000;

export class HiddenRooms {
  private rooms = new Map<string, Inst>();
  /** Which instance's room each account is in. */
  private where = new Map<string, string>();
  /**
   * Each account's request's end, told on every answer until HIDDEN_ROOM.outcomeSec (`read`: some answer has carried it). A fight's is
   * kept through a cancel, and through a new visit until read (review m1): a seat in a starting request is kept.
   */
  private outcomes = new Map<string, { o: RoomOutcome; at: number; read?: true }>();
  /** Accounts put out of a full room for standing by while someone waited: until when they can't come back (`sweep`, `enter`). */
  private shut = new Map<string, number>();
  /**
   * How long each account has stood by in a full room someone waited on (`sweep` adds the time since the sweep before), and until when that's
   * remembered (HIDDEN_ROOM.shutSec after it last grew). The account's, whatever its visits and Challenges: the header.
   */
  private stood = new Map<string, { ms: number; until: number }>();
  /** The last sweep. Every call sweeps before it changes anything, so each room has been as it is since then. */
  private sweptAt: number | null = null;
  private serial = 0;

  get size(): number {
    return this.rooms.size;
  }

  private inst(key: string, limits: RoomLimits = ROOM_LIMITS): Inst | null {
    let i = this.rooms.get(key);
    if (!i) {
      if (this.rooms.size >= ROOMS_MAX) return null;
      this.rooms.set(key, (i = { key, members: new Map(), request: null, botsBy: null, knockedAt: null, limits }));
    }
    return i;
  }

  /** Into the room (the stairs up): refused at HIDDEN_ROOM.players people. In another instance's room: out of that one first. */
  enter(id: string, name: string, room: string, now: number, beat?: RoomBeat, limits?: RoomLimits): RoomView {
    this.sweep(now);
    const was = this.where.get(id);
    if (was === room) {
      this.touch(this.rooms.get(room)!.members.get(id)!, now, beat);
      return this.view(id, room, now);
    }
    // (Your fight was made and nobody has told you yet, say a disconnect's look raced the start: into it, not back into the room.)
    const o = this.outcomes.get(id);
    if (o?.o.kind === "fight" && !o.read) return this.view(id, room, now);
    if (was !== undefined) this.leave(id, now);
    // (Put out of a full room for standing by a request: not back in for a while, so the place they held is really free. Told why
    // and for how long.)
    const shut = this.shut.get(id) ?? 0;
    if (shut > now) return { ...this.view(id, room, now), message: putOutLine(shut, now) };
    const i = this.inst(room, limits);
    if (!i || i.members.size >= HIDDEN_ROOM.players) {
      // (Turned away: they wait on the full room for a while. Trying again, as the line says, knocks again.)
      if (i) i.knockedAt = now;
      return { ...this.view(id, room, now), message: ROOM_TAKEN };
    }
    if (limits) i.limits = limits;
    const m: Member = { id, name, c: null, r: null, bot: false, seenAt: now, idleSince: now, hiddenSince: null };
    this.touch(m, now, beat);
    i.members.set(id, m);
    this.where.set(id, room);
    // (A new visit: an old end is stale now.)
    this.outcomes.delete(id);
    return this.view(id, room, now);
  }

  /** A device in the room asks again: where it stands, its idle time. Not in the room (a disconnect dropped it): `in` false. */
  look(id: string, room: string, now: number, beat?: RoomBeat): RoomView {
    this.sweep(now);
    const i = this.where.get(id) === room ? this.rooms.get(room) : undefined;
    const m = i?.members.get(id);
    if (m) this.touch(m, now, beat);
    if (i && m) this.botJoins(i, id, now);
    return this.view(id, room, now);
  }

  /** A look's beat: the device is there, and where. A new square is input, by the room's own clock (never the device's idle time: M3). */
  private touch(m: Member, now: number, beat?: RoomBeat) {
    m.seenAt = now;
    if (!beat) return;
    if (beat.c !== m.c || beat.r !== m.r) m.idleSince = now;
    m.c = beat.c;
    m.r = beat.r;
    m.hiddenSince = beat.hidden ? (m.hiddenSince ?? now) : null;
  }

  /**
   * Your Challenge: into the room's request (it starts one if there's none, and the admin's bots, if any, join it one by one). Not in
   * the room, or the fight already being made: nothing. Full: the start, for the hub to make the fight (`starting` until `started`).
   */
  challenge(id: string, room: string, now: number): { view: RoomView; start: RoomStart | null } {
    this.sweep(now);
    const i = this.rooms.get(room);
    if (!i || this.where.get(id) !== room || i.request?.starting) return { view: this.view(id, room, now), start: null };
    if (!i.request) i.request = { ids: [], at: now, coming: this.botIds(i), nextAt: now + HIDDEN_ROOM.botJoinMs };
    if (!i.request.ids.includes(id)) i.request.ids.push(id);
    // (A Challenge is input.)
    const m = i.members.get(id);
    if (m) m.idleSince = now;
    this.outcomes.delete(id);
    return { view: this.view(id, room, now), start: this.full(i, now) };
  }

  private botIds(i: Inst): string[] {
    return [...i.members.values()].filter((m) => m.bot).map((m) => m.id);
  }

  /**
   * The admin's look (`id`, who filled the bots): the next bot joins if its time has come, one a look, so this look's answer carries the
   * new count. (Timed on their own, joins made by anyone's look stepped over a count a slow poll missed: "3 of 4" never shown, Nov 25.)
   */
  private botJoins(i: Inst, id: string, now: number) {
    const q = i.request;
    if (id !== i.botsBy || !q || q.starting) return;
    q.coming = q.coming.filter((b) => i.members.has(b) && !q.ids.includes(b));
    if (!q.coming.length || now < q.nextAt || q.ids.length >= HIDDEN_ROOM.players) return;
    q.ids.push(q.coming.shift()!);
    q.nextAt = now + HIDDEN_ROOM.botJoinMs;
  }

  /** At HIDDEN_ROOM.players the request is full: its start (once). */
  private full(i: Inst, now: number): RoomStart | null {
    const q = i.request;
    if (!q || q.starting) return null;
    if (q.ids.length < HIDDEN_ROOM.players) return null;
    q.starting = true;
    return { room: i.key, seats: q.ids.map((id) => ({ id, name: i.members.get(id)!.name, bot: i.members.get(id)!.bot })), at: now };
  }

  /**
   * Any request now full: its start (the hub calls it after every answer, so a request the bots fill, on the admin's look, starts
   * without anyone's tap).
   */
  due(now: number): RoomStart[] {
    const out: RoomStart[] = [];
    for (const i of this.rooms.values()) {
      const s = this.full(i, now);
      if (s) out.push(s);
    }
    return out;
  }

  /**
   * The fight for `start` is made (`lobby`, and each person's pass by account), or couldn't be (null; `why`: the words, NO_FIGHT or a
   * rest's line). Everyone in it reads their outcome on their next look, and is out of the room (the next four may come in); the bots
   * go with them.
   */
  started(start: RoomStart, lobby: string | null, passes: Record<string, string>, now: number, why: string = NO_FIGHT) {
    const i = this.rooms.get(start.room);
    const names = start.seats.map((s) => s.name);
    start.seats.forEach((s, seat) => {
      // (Their request has ended, made or not: each starts a new count of standing by.)
      this.stood.delete(s.id);
      if (s.bot) return;
      this.setOutcome(s.id, lobby && passes[s.id] ? { n: 0, kind: "fight", lobby, pass: passes[s.id]!, seat, names } : { n: 0, kind: "ended", message: why }, now);
    });
    if (!i) return;
    if (!lobby) {
      // (Not made: the request ends; everyone stays in the room, free to try again.)
      i.request = null;
      return;
    }
    for (const s of start.seats) this.out(i, s.id);
    if (i.botsBy && start.seats.some((s) => s.id === i.botsBy)) i.botsBy = null;
    i.request = null;
  }

  private setOutcome(id: string, o: RoomOutcome, now: number) {
    if (this.outcomes.size >= OUTCOMES_MAX) this.outcomes.delete(this.outcomes.keys().next().value!);
    this.outcomes.set(id, { o: { ...o, n: ++this.serial }, at: now });
  }

  /**
   * Your cancel: out of the request (you stay in the room). Only bots left in it: it ends. Too late, the four full (review m1): the
   * fight is being made for everyone, your seat in it too, and its outcome stays for this answer and the next.
   */
  cancel(id: string, now: number) {
    this.sweep(now);
    const room = this.where.get(id);
    const i = room === undefined ? null : this.rooms.get(room);
    if (i) this.unrequest(i, id);
    if (this.outcomes.get(id)?.o.kind !== "fight") this.outcomes.delete(id);
    this.sweep(now);
  }

  /** One request at a time (a solo boss battle began, Eric, Nov 12): out of any request (you stay in the room). */
  drop(id: string, now: number) {
    this.cancel(id, now);
  }

  /**
   * Out of the room (the stairs down, back, the town closed): out of its request too; the bots you filled go with you. Not out of a
   * request being made (its four are set): the answer carries your fight once it's made (review m1).
   */
  leave(id: string, now: number) {
    this.sweep(now);
    const room = this.where.get(id);
    const i = room === undefined ? undefined : this.rooms.get(room);
    if (i) this.out(i, id);
    this.where.delete(id);
    this.sweep(now);
  }

  private out(i: Inst, id: string) {
    this.unrequest(i, id);
    i.members.delete(id);
    this.where.delete(id);
    if (i.botsBy === id) {
      for (const m of [...i.members.values()]) if (m.bot) this.out(i, m.id);
      i.botsBy = null;
    }
  }

  private unrequest(i: Inst, id: string) {
    const q = i.request;
    // (A fight being made keeps its four: it's theirs now.)
    if (!q || q.starting) return;
    q.ids = q.ids.filter((x) => x !== id);
    q.coming = q.coming.filter((x) => x !== id);
    const people = q.ids.some((x) => !i.members.get(x)?.bot);
    if (!people) i.request = null;
  }

  /** "Fill with 3 bots" (`admin`: the server's word): HIDDEN_ROOM.bots bots stand in the room; refused for anyone else. */
  fill(id: string, room: string, admin: boolean, now: number): RoomView {
    this.sweep(now);
    const i = this.rooms.get(room);
    if (!admin) return { ...this.view(id, room, now), message: ADMINS_ONLY };
    if (!i || this.where.get(id) !== room) return this.view(id, room, now);
    if ([...i.members.values()].some((m) => m.bot)) return this.view(id, room, now);
    if (i.members.size + HIDDEN_ROOM.bots > HIDDEN_ROOM.players) return { ...this.view(id, room, now), message: ROOM_FULL };
    for (let k = 1; k <= HIDDEN_ROOM.bots; k++) {
      const bid = `bot:${room}:${k}`;
      i.members.set(bid, { id: bid, name: `Bot ${k}`, c: null, r: null, bot: true, seenAt: now, idleSince: now, hiddenSince: null });
    }
    i.botsBy = id;
    // (A request already on: they join it as players would.)
    if (i.request && !i.request.starting) Object.assign(i.request, { coming: this.botIds(i), nextAt: now + HIDDEN_ROOM.botJoinMs });
    return this.view(id, room, now);
  }

  /**
   * Whoever has gone (silent, hidden past the town's away limits, or idle past them while not in the request), whoever has stood by
   * in a full room someone waited on for the cap (then not back in for a while: the header), every request past its cap, every outcome nobody
   * read.
   */
  sweep(now: number) {
    // The time since the last sweep: every room has been as it is now for all of it.
    const dt = Math.max(0, now - (this.sweptAt ?? now));
    this.sweptAt = now;
    for (const [id, until] of this.shut) if (until <= now) this.shut.delete(id);
    for (const [id, s] of this.stood) if (s.until <= now) this.stood.delete(id);
    for (const i of [...this.rooms.values()]) {
      const L = i.limits;
      if (i.members.size < HIDDEN_ROOM.players) i.knockedAt = null;
      // A full room someone waits on (a request is open, or a knock at its door hasn't lapsed): whoever isn't in the request has stood
      // by for that time. (A lapsed knock gives nothing for the time since the last sweep, so one knock alone stays under the cap.)
      const knocked = i.knockedAt !== null && now - i.knockedAt < L.capMs;
      const waited = dt > 0 && i.members.size >= HIDDEN_ROOM.players && (!!i.request || knocked);
      for (const m of [...i.members.values()]) {
        if (m.bot) continue;
        const asked = !!i.request?.ids.includes(m.id);
        // (Someone in the request is waiting, not idle: the request's own cap ends their wait. A hidden page still counts.)
        if (asked) m.idleSince = now;
        const silent = now - m.seenAt >= L.silentMs;
        const away = TownHere.past({ idleSince: m.idleSince, hiddenSince: m.hiddenSince, beatAt: m.seenAt, limits: L.here }, now);
        // (Not the admin whose test bots fill the room: nobody's place is held by them.)
        const ms = waited && !asked && i.botsBy !== m.id ? (this.stood.get(m.id)?.ms ?? 0) + dt : 0;
        const stood = ms >= L.capMs;
        if (stood) this.shut.set(m.id, now + L.shutMs);
        if (stood) this.stood.delete(m.id);
        else if (ms) this.stood.set(m.id, { ms, until: now + L.shutMs });
        if (silent || away || stood) this.out(i, m.id);
      }
      const q = i.request;
      if (q && !q.starting && q.ids.length < HIDDEN_ROOM.players && now - q.at >= L.capMs) {
        for (const id of q.ids) {
          // (Their wait is over: each starts a new count of standing by.)
          this.stood.delete(id);
          if (!i.members.get(id)?.bot) this.setOutcome(id, { n: 0, kind: "ended", message: NOT_ENOUGH }, now);
        }
        i.request = null;
      }
      const people = [...i.members.values()].some((m) => !m.bot);
      // (Bots alone, their admin gone: they go too.)
      if (!people) for (const m of [...i.members.values()]) this.out(i, m.id);
      if (!i.members.size && !i.request) this.rooms.delete(i.key);
    }
    for (const [id, x] of this.outcomes) if (now - x.at >= HIDDEN_ROOM.outcomeSec * 1000) this.outcomes.delete(id);
  }

  /** Whether this account is in `room`'s room now. */
  has(id: string, room: string): boolean {
    return this.where.get(id) === room;
  }

  /** What `id` is told about `room` (its outcome too, if any): only ever `id`'s own answer (it marks the outcome told). */
  view(id: string, room: string, now: number): RoomView {
    void now;
    const i = this.rooms.get(room);
    const inRoom = this.where.get(id) === room;
    const q = i?.request ?? null;
    const outcome = this.outcomes.get(id);
    // (Told: a new visit may forget it now.)
    if (outcome) outcome.read = true;
    const members = i ? [...i.members.values()] : [];
    return {
      in: inRoom,
      people: members.length,
      max: HIDDEN_ROOM.players,
      count: q?.ids.length ?? 0,
      yours: !!q && q.ids.includes(id),
      names: q ? q.ids.map((x) => i!.members.get(x)?.name ?? "") : [],
      others: members.filter((m) => m.id !== id).map((m) => ({ id: m.id, name: m.name, c: m.c, r: m.r, ...(m.bot ? { bot: true as const } : {}) })),
      bots: members.some((m) => m.bot),
      ...(outcome ? { outcome: outcome.o } : {}),
    };
  }
}

/** "Ann, Bo, Cy and Di are fighting the Hidden Boss." (the server's line in the town's chat; `boss` as a sentence says it). */
export function fightingText(names: readonly string[], boss: string): string {
  const list = names.length <= 1 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
  return `${list} ${names.length === 1 ? "is" : "are"} fighting ${boss}.`;
}
