import { CAPACITY, RANKED_1V1, RESIDENTS, pairUp, type PairingEntry } from "@chessroyale/core";

/**
 * The matchmaker's queue, as pure logic (the Durable Object in matchmaker.ts does the calls). See DECISIONS.md,
 * "Capacity: built".
 *
 * - A PLAY press is a ticket, held in memory. Tickets are placed in lobbies in batches: one seat reservation call per
 *   lobby per batch, not one call per player, and nothing waits on another object while holding the queue.
 * - Admission: at most `admitPerSecond` tickets a second (with a burst), and none while the servers hold more than
 *   `maxPlayers` people. The rest wait in line, in order, and are told about how long.
 * - Matching rules: `MatchRules.group` splits a batch into groups that must not share a lobby (ranked: skill bands).
 *   The default puts everyone together in the order they pressed PLAY.
 */

export interface Ticket {
  id: string;
  /** When PLAY was first pressed (a ticket keeps its place when its player asks again). */
  at: number;
  /** Last time its player asked (tickets nobody asks about expire). */
  seenAt: number;
  /** For matching rules (ranked): anything the rules want, e.g. a skill estimate. Unused by the default rules. */
  info?: Record<string, unknown>;
  /** The searches it's for: each tab's newest (SearchId). */
  searches?: Map<string, number>;
}

/** A group of tickets to seat together, in lobbies of their own (`key`: the group's lobby line, e.g. a skill band). */
export interface TicketGroup {
  key: string;
  tickets: Ticket[];
}

/**
 * The matching rules hook (the `ranked` delegate's): given the tickets admitted this batch, oldest first, and the
 * time, which go together. Tickets left out stay in line, in order, for the next batch (a window that widens with
 * waiting can hold a ticket back until it finds company).
 */
export interface MatchRules {
  group(tickets: Ticket[], now: number): TicketGroup[];
}

/** Unranked "Play now": everyone together, in the order they pressed PLAY. */
export const FILL_IN_ORDER: MatchRules = { group: (tickets) => (tickets.length ? [{ key: "all", tickets }] : []) };

/**
 * Ranked 1 v 1: pairs by the hidden rating (each ticket's `info.uid`, `info.rating`, `info.rd` and `info.device`, read
 * by the server), the range widening with the wait and the ratings' uncertainty (core's pairUp): each pair is a group
 * of its own (a game). Tickets without a partner yet stay in line, in order, for the next batch, and so do tickets in ranked's
 * delayed queue (`info.notBefore`, L1) until their wait is over. A ticket without its
 * player (`info.uid`, `info.player`) is never paired (the matchmaker never makes one: duelNext).
 */
export const PAIR_BY_RATING: MatchRules = {
  group(tickets, now) {
    const entries = tickets
      .filter(duelTicketComplete)
      // (Ranked's delayed queue, L1: a ticket waits until its `notBefore` before it can be paired.)
      .filter((t) => !(Number(t.info?.notBefore) > now))
      // (Fair play still reading their last game: `holdUntil`, set by the server from the account. Their wait counts on meanwhile, and no answer carries it.)
      .filter((t) => !(Number(t.info?.holdUntil) > now))
      // (A delayed ticket's wait counts from when its delay ends, Dec 3: the ranked audit's section 2. Counted from its first press, it
      // left its 2 to 5 minutes at the widest range, and the penalty landed on whoever met it.)
      .map((t) => ({ id: t.id, uid: t.info!.uid as string, rating: Number(t.info?.rating) || 1500, rd: Number(t.info?.rd) || 0, games: t.info?.resident === true ? undefined : ticketGames(t.info?.games), device: typeof t.info?.device === "string" ? t.info.device : null, at: Math.max(t.at, Number(t.info?.notBefore) || 0), pool: t.info?.pool === true, resident: t.info?.resident === true, t }));
    noteMet(entries, now);
    return pairUp(entries, now, RANKED_1V1, (a, b) => poolMayMeet(a, b) && residentMayJoin({ ...a, met: met.has(a.t), more: moreOf(a.t) }, { ...b, met: met.has(b.t), more: moreOf(b.t) }, now), residentTakes).map(([a, b]) => ({ key: `duel:${a.id}`, tickets: [a.t, b.t] }));
  },
};

/**
 * A ticket's rated games (Rank Protection's new accounts, core pairUp); a ticket from before Dec 2 has none: established. A resident's
 * counts none (a resident is established, whoever it meets). A pooled ticket keeps its games, so a pooled new account waits for a
 * resident as an honest new account does (the #1139 delta 2 review: counting none paired it at once, where an honest one waits
 * `crossAfterMs`, a tell), and `residentTakes` keeps a busy queue from stranding it.
 */
const ticketGames = (g: unknown): number | undefined => (typeof g === "number" && Number.isFinite(g) && g >= 0 ? g : undefined);

/**
 * HunChess AntiCheat's silent pool in ranked 1 v 1 (Eric, Dec 2): a pooled player (the ticket's `pool`, set by the server from the account
 * on every ask, never the browser) meets only another pooled player or a resident (`resident`): a resident in
 * range takes a pooled ticket as it would anyone's (residentMayJoin, then pairUp: the longest-waiting first, the closest rating; a new
 * account's `crossAfterMs` is over by then: residentTakes), and two pooled players in line meet as any two players
 * do. Any wait of the pool's own would be slower than an honest player's, a tell (the #1139 delta review's D3). Everyone else meets
 * everyone else, residents included.
 */
export function poolMayMeet(a: { pool: boolean; resident: boolean }, b: { pool: boolean; resident: boolean }): boolean {
  return a.pool === b.pool || (a.pool ? b.resident : a.resident);
}

/**
 * People first (Eric, Dec 29: "it should be a 1-minute idle until a bot"): a resident may take a person's game only once that person has
 * waited RESIDENTS.duel.joinAfterMs and their search's own `more` (moreOf), or once someone they'd have met has come (`met`, noteMet). Two people, or two residents, may meet at
 * once.
 */
export function residentMayJoin(a: { resident: boolean; at: number; met?: boolean; more?: number }, b: { resident: boolean; at: number; met?: boolean; more?: number }, now: number): boolean {
  if (a.resident === b.resident) return true;
  const person = a.resident ? b : a;
  return person.met === true || now - person.at >= RESIDENTS.duel.joinAfterMs + (person.more ?? 0);
}

/** Each search's own time past the minute (ms, up to RESIDENTS.duel.joinSpreadMs), drawn once. Never on the ticket, so no answer can carry it. */
const more = new WeakMap<Ticket, number>();
function moreOf(t: Ticket): number {
  const kept = more.get(t);
  if (kept !== undefined) return kept;
  const drawn = Math.random() * RESIDENTS.duel.joinSpreadMs;
  more.set(t, drawn);
  return drawn;
}

/** Tickets in line with a person they'd have been paired with but for the pool (noteMet). Never on the ticket, so no answer can carry it. */
const met = new WeakSet<Ticket>();

/** Notes each pooled ticket a person in line now would have been paired with (core pairUp, those two alone): its minute is over. */
function noteMet(entries: readonly (PairingEntry & { pool: boolean; resident: boolean; t: Ticket })[], now: number): void {
  const people = entries.filter((e) => !e.resident);
  for (const p of people)
    if (p.pool && !met.has(p.t) && people.some((h) => !h.pool && pairUp([p, h], now).length > 0)) met.add(p.t);
}

/**
 * A resident takes a pooled player across Rank Protection's kinds (a pooled new account, core pairUp) after `crossAfterMs` as it takes
 * an honest new account, but whatever else the resident could do: a pooled player meets nobody but the pooled and residents, so the
 * usual test (the resident has nobody of its own kind in range) would strand them in any busy queue (the #1139 delta 2 review).
 */
export const residentTakes = (a: { pool: boolean }, b: { resident: boolean }): boolean => a.pool && b.resident;

/** A ranked 1 v 1 ticket that carries its player (an account id and the player as the game shows them). */
export function duelTicketComplete(t: Ticket): boolean {
  const p = t.info?.player as { uid?: unknown } | undefined;
  return typeof t.info?.uid === "string" && !!t.info.uid && !!p && p.uid === t.info.uid;
}

/**
 * A friend's invite to Auto chess, on both players' tickets: its code and the other player. The one who accepts is let in line only while
 * the one who invited is (`QueueCore.inviterWaits`), so a late Accept never opens a game with someone who has left.
 */
export interface AcInvite {
  code: string;
  friend: string;
  accepts?: true;
}
/** A ticket's invite, if its search is for one. */
export const inviteOf = (t: Ticket | undefined): AcInvite | undefined => t?.info?.invite as AcInvite | undefined;

/**
 * Casual Auto Chess (docs/areas/autochess.md, "Two players"): the two who have waited longest play each other, whatever their skill. Never
 * one account against itself, nor two where one has blocked the other (`info.blocks`: the accounts on either side of a block with this one).
 * A friend's invite is for those two alone: the one who sent it and the one who accepted it, or two who have invited each other.
 */
export const PAIR_OLDEST: MatchRules = {
  group(tickets) {
    const left = tickets.filter(duelTicketComplete);
    const uid = (t: Ticket) => t.info!.uid as string;
    const blocks = (t: Ticket) => (Array.isArray(t.info!.blocks) ? (t.info!.blocks as unknown[]) : []);
    const invited = (a: Ticket, b: Ticket) => {
      const [x, y] = [inviteOf(a), inviteOf(b)];
      if (!x && !y) return true;
      return x?.friend === uid(b) && y?.friend === uid(a) && (x.code === y.code || (!x.accepts && !y.accepts));
    };
    const pairs: TicketGroup[] = [];
    while (left.length > 1) {
      const a = left.shift()!;
      const i = left.findIndex((b) => uid(b) !== uid(a) && !blocks(a).includes(uid(b)) && !blocks(b).includes(uid(a)) && invited(a, b));
      if (i >= 0) pairs.push({ key: `autochess:${a.id}`, tickets: [a, left.splice(i, 1)[0]!] });
    }
    return pairs;
  },
};

export interface QueueConfig {
  admitPerSecond: number;
  admitBurst: number;
  ticketTtlMs: number;
  placedKeepMs: number;
  retryMs: number;
  maxPlayers: number;
}

/**
 * A ticket still marked as being seated this long after its batch began is forgotten: a backstop only. Every seating
 * ends with its tickets placed or put back (the matchmaker's form() catches a seating that throws), and this is checked
 * only as a batch begins, never while one is running, so it can't cut a slow seating short. Kept at a minute: no call
 * a seating makes has a time limit, so a healthy one can't be bounded
 * (docs/decisions/2026-10-17-seating-throw-puts-back.md).
 */
const SEATING_KEEP_MS = 60_000;

/**
 * Ranked 1 v 1: an account's latest game is remembered this long from its seating (`playingOf`), so a first ask while it's still open is
 * refused (the matchmaker asks the game). Past it, no game is still running: the longest control's clocks run out well before.
 */
export const PLAYING_KEEP_MS = 3 * 3_600_000;

/** Ranked 1 v 1: a search whose ticket left the line without a Cancel goes on with its wait if it asks again within this long. */
export const WAITED_KEEP_MS = 60_000;

export const queueConfig = (): QueueConfig => ({ ...CAPACITY.queue, maxPlayers: CAPACITY.overload.maxPlayers });

/**
 * One search of an app (`info.search`; the app's duel.ts): `tab` is random for each time the app opens, `n` counts its searches. A search
 * begun again shares its account's ticket, so the canceled one's late cancel would end the new one's game (Dec 23): it names itself, and
 * a cancel for a search its own tab has replaced does nothing.
 */
export type SearchId = { tab: string; n: number };
/** What remembers its searches (a ticket, a placed one): each tab's newest, as a reload or a second tab joins the same ticket. */
type Searched = { searches?: Map<string, number> };
/** The tab's newest search here is older than this one (never when the tab has none here). */
const isNext = (at: Searched, s?: SearchId): boolean => !!s && (at.searches?.get(s.tab) ?? Infinity) < s.n;
/** That tab has begun another search here since this one. */
const isReplaced = (at: Searched | undefined, s?: SearchId): boolean => !!s && (at?.searches?.get(s.tab) ?? 0) > s.n;
const joins = (at: Searched, s?: SearchId): void => {
  if (s && !isReplaced(at, s)) (at.searches ??= new Map()).set(s.tab, s.n);
};

export class QueueCore {
  /** Waiting to be placed, oldest first. */
  private line: Ticket[] = [];
  private byId = new Map<string, Ticket>();
  /**
   * Tickets taken from the line and being seated now (their lobby or game being opened): known, so an ask in that
   * moment waits for the seat (the matchmaker's waiter) instead of starting afresh, until placed or put back (or, as
   * a backstop, forgotten after SEATING_KEEP_MS).
   */
  private seating = new Map<string, { t: Ticket; since: number }>();
  /**
   * Placed tickets: their lobby, until when it's remembered; ranked 1 v 1's also their account (`uid`) and whether an ask has
   * been answered with the code yet (`told`: ranked's leave rules charge a no-show only then).
   */
  private placed = new Map<string, { code: string; until: number; uid?: string; told?: boolean; searches?: Map<string, number> }>();
  /** Each account's latest game here and when it was seated (ranked 1 v 1: one game at a time, Dec 3). */
  private playing = new Map<string, { code: string; at: number }>();
  /** Friends' invites whose sender's ticket left the line unanswered (`takeEndedInvites`). */
  private endedInvites: { from: string; to: string; code: string }[] = [];
  /** Accounts whose latest game `expire` let go of (PLAYING_KEEP_MS old), for the matchmaker to delete its stored copy. */
  private forgottenPlaying: string[] = [];
  /**
   * A 1 v 1 account's ticket that left the line without a Cancel (its phone asleep, or restrict's), remembered WAITED_KEEP_MS, so the
   * very same search asking again goes on with its wait, as its screen's clock does. (The app opened again is a new search.)
   */
  private waited = new Map<string, { t: Ticket; until: number }>();
  private tokens: number;
  private refilledAt: number;
  /** Recent admissions per second (for the wait estimate when the player cap, not the rate, holds the line). */
  private admittedLog: { at: number; n: number }[] = [];

  constructor(
    readonly cfg: QueueConfig = queueConfig(),
    now = Date.now(),
    private newId: () => string = () => crypto.randomUUID(),
  ) {
    this.tokens = cfg.admitBurst;
    this.refilledAt = now;
  }

  /**
   * A PLAY press (or a player in line asking again with their ticket: it keeps its place). A press from an account
   * already in line or being seated (`info.uid`: every queue's signed-in ticket since Dec 17, a second tab or device) is that
   * account's ticket, so an account is in line once. A new search from the same tab begins afresh: the canceled one's ticket goes. So it
   * does when one is a friend's invite and the other isn't the same one, whichever tab: the newer stays, and the older's tab, asking
   * again, joins it.
   */
  enqueue(ticketId: string | null | undefined, now: number, info?: Record<string, unknown>): Ticket {
    const uid = typeof info?.uid === "string" ? info.uid : null;
    const known = (ticketId ? this.byId.get(ticketId) : undefined) ?? (uid ? this.line.find((t) => t.info?.uid === uid) : undefined);
    const search = info?.search as SearchId | undefined;
    // (A friend's invite in place of a search, or the other way round. Not from a search this ticket already counts: a tab whose own went.)
    const other = !!known && !!info && inviteOf(known)?.code !== (info.invite as AcInvite | undefined)?.code && !(search && (known.searches?.get(search.tab) ?? 0) >= search.n);
    const before = known?.searches;
    if (known && (other || isNext(known, search))) this.cancel(known.id);
    else if (known) {
      known.seenAt = now;
      joins(known, search);
      return known;
    }
    // Being seated this moment: the same ticket (not back in line), so its ask waits for the seat. So is the account's
    // (its other device): two tickets of one account could be paired into two games once a failed seating puts it back.
    const seating = (ticketId ? this.seating.get(ticketId)?.t : undefined) ?? (uid ? this.seatingOf(uid) : undefined);
    if (seating) {
      seating.seenAt = now;
      joins(seating, search);
      return seating;
    }
    if (ticketId && this.placed.has(ticketId)) return { id: ticketId, at: now, seenAt: now };
    const w = uid ? this.sameSearch(uid, ticketId, search, now) : null;
    // (A delay served counts as no wait, and a wait never begins later than now.)
    const at = w ? Math.min(now, Math.max(w.at, Number(w.info?.notBefore) || 0)) : now;
    const t: Ticket = { id: this.newId(), at, seenAt: now, ...(info ? { info } : {}), ...(before ? { searches: new Map(before) } : {}) };
    joins(t, search);
    if (w && info?.pool && met.has(w)) met.add(t);
    if (w) more.set(t, moreOf(w));
    this.line.push(t);
    this.byId.set(t.id, t);
    return t;
  }

  private keepWait(t: Ticket, now: number): void {
    if (duelTicketComplete(t)) this.waited.set(t.info!.uid as string, { t, until: now + WAITED_KEEP_MS });
  }

  /** The account's remembered ticket, if this ask is that very search's: its ticket, or its tab and number (read once). */
  private sameSearch(uid: string, ticketId: string | null | undefined, search: SearchId | undefined, now: number): Ticket | null {
    const w = this.waited.get(uid);
    this.waited.delete(uid);
    if (!w || w.until < now) return null;
    return (search ? w.t.searches?.get(search.tab) === search.n : w.t.id === ticketId) ? w.t : null;
  }

  /** Whether this queue knows the ticket: in line (even past its time, until it's dropped), being seated, or placed. */
  known(ticketId: string): boolean {
    return this.byId.has(ticketId) || this.seating.has(ticketId) || this.placed.has(ticketId);
  }

  /** The ticket while it waits in line (not being seated, nor placed). */
  inLine(ticketId: string): Ticket | undefined {
    return this.byId.get(ticketId);
  }

  /** Whether the one who sent this invite is still waiting for the one accepting it (`uid`), their app still asking. */
  inviterWaits(invite: AcInvite, uid: string, now: number): boolean {
    this.expire(now);
    return this.line.some((t) => t.info?.uid === invite.friend && inviteOf(t)?.code === invite.code && inviteOf(t)?.friend === uid);
  }

  /** The ticket this very search already has for its invite to `friend` (its answer was lost, so it asks again). */
  invitedBy(uid: string, friend: string, search: SearchId): Ticket | undefined {
    return this.line.find((t) => t.info?.uid === uid && inviteOf(t)?.friend === friend && !inviteOf(t)!.accepts && t.searches?.get(search.tab) === search.n);
  }

  /** The invites whose sender stopped waiting since the last call: canceled, gone quiet, or searching for something else. */
  takeEndedInvites(): { from: string; to: string; code: string }[] {
    return this.endedInvites.splice(0);
  }

  private inviteEnds(t: Ticket): void {
    const i = inviteOf(t);
    if (i && !i.accepts) this.endedInvites.push({ from: t.info!.uid as string, to: i.friend, code: i.code });
  }

  /** Whether this account's ticket is being seated this moment. */
  accountSeating(uid: string): boolean {
    return !!this.seatingOf(uid);
  }

  /** Whether this ticket is being seated this moment (taken from the line, its lobby or game being opened). */
  seatingNow(ticketId: string): boolean {
    return this.seating.has(ticketId);
  }

  /** The lobby a ticket was placed in (undefined while it waits). */
  placedIn(ticketId: string): string | undefined {
    return this.placed.get(ticketId)?.code;
  }

  get waiting(): number {
    return this.line.length;
  }

  /** 1 for the next ticket to be placed. */
  position(ticketId: string): number {
    const i = this.line.findIndex((t) => t.id === ticketId);
    return i < 0 ? 0 : i + 1;
  }

  private refill(now: number) {
    this.tokens = Math.min(this.cfg.admitBurst, this.tokens + ((now - this.refilledAt) / 1000) * this.cfg.admitPerSecond);
    this.refilledAt = now;
  }

  /**
   * Takes the tickets that may be placed now, oldest first: within the admission rate, and none while `players`
   * (people in lobbies now) is at the cap. Returns them grouped by the matching rules; tickets the rules leave out go
   * back to the front of the line.
   */
  admit(now: number, players: number, rules: MatchRules = FILL_IN_ORDER): TicketGroup[] {
    this.expire(now);
    this.refill(now);
    const room = Math.max(0, this.cfg.maxPlayers - players);
    const n = Math.min(this.line.length, Math.floor(this.tokens), room);
    if (n <= 0) return [];
    const taken = this.line.splice(0, n);
    const groups = rules.group(taken, now).filter((g) => g.tickets.length);
    const used = new Set(groups.flatMap((g) => g.tickets.map((t) => t.id)));
    const back = taken.filter((t) => !used.has(t.id));
    this.line.unshift(...back);
    this.tokens -= used.size;
    for (const t of taken)
      if (used.has(t.id)) {
        this.byId.delete(t.id);
        this.seating.set(t.id, { t, since: now });
      }
    if (used.size) this.admittedLog.push({ at: now, n: used.size });
    return groups;
  }

  /**
   * The player stopped looking (Cancel): their ticket leaves the line. Answers the lobby it was placed in, if it was. `search`: the one
   * canceled; nothing happens when the ticket is a newer one's.
   */
  cancel(ticketId: string, search?: SearchId): string | undefined {
    const t = this.byId.get(ticketId);
    if (isReplaced(t ?? this.placed.get(ticketId), search)) return undefined;
    for (const [uid, w] of this.waited) if (w.t.id === ticketId) this.waited.delete(uid);
    if (t) {
      this.line = this.line.filter((x) => x !== t);
      this.byId.delete(ticketId);
      this.inviteEnds(t);
    }
    return this.placedIn(ticketId);
  }

  /** These tickets have seats in `code`. */
  place(tickets: Ticket[], code: string, now: number) {
    for (const t of tickets) {
      this.seating.delete(t.id);
      const uid = typeof t.info?.uid === "string" ? t.info.uid : undefined;
      this.placed.set(t.id, { code, until: now + this.cfg.placedKeepMs, ...(uid ? { uid } : {}), ...(t.searches ? { searches: t.searches } : {}) });
      // (Ranked 1 v 1's one game at a time: its tickets carry their player. Other queues' carry the account only to be in line once.)
      if (uid && duelTicketComplete(t)) this.playing.set(uid, { code, at: now });
    }
  }

  /**
   * The account's latest game here (its code), if it was seated within PLAYING_KEEP_MS: ranked 1 v 1's one game at a time (Dec 3, the
   * ranked audit's issue 4). Whether it's still open is the game's to say (matchmaker.ts duelNext).
   */
  playingOf(uid: string): string | undefined {
    return this.playing.get(uid)?.code;
  }

  /** The ticket this very search was paired on into `code` (its answer was lost, so it asks again). */
  pairedBy(uid: string, code: string, search: SearchId): string | undefined {
    for (const [id, p] of this.placed) if (p.uid === uid && p.code === code && p.searches?.get(search.tab) === search.n) return id;
  }

  /** A new search answered with the account's open game: the game is that search's now, whatever the one before it cancels. */
  joinPlaying(uid: string, code: string, search?: SearchId): void {
    for (const p of this.placed.values()) if (p.uid === uid && p.code === code) joins(p, search);
  }

  /** An account's latest game as the matchmaker's storage kept it (restored as the object starts; #1195's review, S1). */
  rememberPlaying(uid: string, code: string, at: number): void {
    if ((this.playing.get(uid)?.at ?? -Infinity) < at) this.playing.set(uid, { code, at });
  }

  /** The accounts whose latest game `expire` has let go of since the last call. */
  takeForgottenPlaying(): string[] {
    return this.forgottenPlaying.splice(0);
  }

  /** That game is over (or gone): the account may be paired again. */
  forgetPlaying(uid: string, code: string): void {
    if (this.playing.get(uid)?.code === code) this.playing.delete(uid);
  }

  /**
   * An ask is being answered with this ticket's code: its placement, the first time only (null after, or if it isn't placed),
   * so the game can be told its player now knows of it (ranked's leave rules: a no-show is a dodge only then).
   */
  deliver(ticketId: string): { code: string; uid?: string } | null {
    const p = this.placed.get(ticketId);
    if (!p || p.told) return null;
    p.told = true;
    return { code: p.code, ...(p.uid ? { uid: p.uid } : {}) };
  }

  /**
   * Ranked's leave rules, read again as a ticket already in line asks (L1: it may have been made before a dodge elsewhere, a
   * second tab or device): `drop` takes it out of line (a lockout); `notBefore` holds it from pairing until then (the delayed
   * queue), set once: a later ask never pushes it further. `pool` (fair play's silent pool, read from the account on every ask): a
   * ticket made before the account was pooled or released is dropped, so the app's next ask makes one with the account as it is now.
   * Only the account's own ticket, and only while in line (one being seated or placed keeps its game). Answers whether it was dropped.
   */
  restrict(ticketId: string, uid: string, o: { drop: boolean; notBefore: number | null; pool?: boolean }, now = Date.now()): boolean {
    const t = this.byId.get(ticketId);
    if (!t || t.info?.uid !== uid) return false;
    if (o.drop || (o.pool !== undefined && (t.info.pool === true) !== o.pool)) {
      this.line = this.line.filter((x) => x !== t);
      this.byId.delete(ticketId);
      if (!o.drop) this.keepWait(t, now);
      return true;
    }
    if (o.notBefore !== null && t.info.notBefore === undefined) t.info = { ...t.info, notBefore: o.notBefore };
    return false;
  }

  private seatingOf(uid: string): Ticket | undefined {
    for (const s of this.seating.values()) if (s.t.info?.uid === uid) return s.t;
    return undefined;
  }

  /**
   * Couldn't seat these (a lobby couldn't be opened, or a call threw): those still being seated go back to the front of
   * the line, in order, with their rate back. One placed meanwhile keeps its seat (putting it back would seat it
   * twice), and one already back in line or dropped is left as it is.
   */
  putBack(tickets: Ticket[]) {
    const back = tickets.filter((t) => this.seating.has(t.id));
    this.line.unshift(...back);
    for (const t of back) {
      this.seating.delete(t.id);
      this.byId.set(t.id, t);
    }
    this.tokens += back.length;
  }

  /** Tickets taken to be seated that never will be (dropped): forgotten, so an ask with one starts afresh. */
  forget(tickets: Ticket[]) {
    for (const t of tickets) this.seating.delete(t.id);
  }

  /** Drops tickets whose players stopped asking, and placements old enough to forget. */
  expire(now: number) {
    if (this.line.some((t) => now - t.seenAt > this.cfg.ticketTtlMs)) {
      this.line = this.line.filter((t) => {
        const keep = now - t.seenAt <= this.cfg.ticketTtlMs;
        if (!keep) {
          this.byId.delete(t.id);
          this.inviteEnds(t);
          this.keepWait(t, now);
        }
        return keep;
      });
    }
    for (const [uid, w] of this.waited) if (w.until < now) this.waited.delete(uid);
    for (const [id, p] of this.placed) if (p.until < now) this.placed.delete(id);
    for (const [uid, p] of this.playing)
      if (now - p.at > PLAYING_KEEP_MS) {
        this.playing.delete(uid);
        this.forgottenPlaying.push(uid);
      }
    for (const [id, s] of this.seating) if (now - s.since > SEATING_KEEP_MS) this.seating.delete(id);
    this.admittedLog = this.admittedLog.filter((a) => now - a.at < 60_000);
  }

  /**
   * About how long until a ticket in line is placed (seconds, rounded up to 5): its place in line over the rate
   * tickets are let in (the admission rate, or the last minute's actual rate when the player cap holds the line).
   */
  estimateSeconds(ticketId: string, now: number, players: number): number {
    const pos = Math.max(1, this.position(ticketId));
    const capped = players >= this.cfg.maxPlayers;
    const recent = this.admittedLog.filter((a) => now - a.at < 60_000).reduce((s, a) => s + a.n, 0) / 60;
    const rate = capped ? Math.max(recent, 1 / 60) : this.cfg.admitPerSecond;
    return Math.min(600, Math.max(5, Math.ceil(pos / rate / 5) * 5));
  }
}

/**
 * Which matchmaker a PLAY press goes to: one per mode and matchmaking type ("crowd-default", "raid-botsoff"), so
 * Default and Bots off never share a lobby; a test's own pool (?pool=NAME); the engine pool's own (`engine`: an account fair play
 * pooled, set by the server from the account, never the browser: "crowd-default.engine", a name no test's pool can make); and, with
 * CAPACITY.queue.byRegion on, one per continent ("crowd-default@EU"), created near its players. Squads has its own ("squads-default":
 * parties and solo players, squads-lobby.ts), and so do ranked 1 v 1 ("ranked1v1-default": PAIR_BY_RATING, duel-room.ts) and casual Auto
 * Chess ("autochess-default": PAIR_OLDEST, autochess-room.ts).
 */
export function queueName(mode: "crowd" | "raid" | "squads" | "ranked1v1" | "autochess", type: "default" | "botsoff", pool?: string | null, region?: string | null, engine = false): string {
  const base = `${mode}-${type}${pool && /^[a-z0-9-]{1,24}$/.test(pool) ? `-${pool}` : ""}${engine ? ".engine" : ""}`;
  return region ? `${base}@${region}` : base;
}

/** The region a request's queue is in (its continent), or null while queues aren't split by region. */
export function regionOf(cf: { continent?: unknown } | undefined, byRegion: boolean = CAPACITY.queue.byRegion): string | null {
  if (!byRegion) return null;
  const c = typeof cf?.continent === "string" ? cf.continent : "";
  return /^(AF|AN|AS|EU|NA|OC|SA)$/.test(c) ? c : null;
}

/** Where to create a region's matchmaker (Durable Object location hints). */
export const REGION_HINT: Record<string, DurableObjectLocationHint> = { AF: "afr", AN: "oc", AS: "apac", EU: "weur", NA: "enam", OC: "oc", SA: "sam" };
