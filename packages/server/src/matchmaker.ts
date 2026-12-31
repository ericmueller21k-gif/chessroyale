import { DurableObject } from "cloudflare:workers";
import { CAPACITY, CROWD_PARTY_MAX, FRIENDS, DEFAULT_SETTINGS, MATCHMAKING, TOWN_TABLES, firstGetsWhite, pawnColorOf, type InviteEnd, type SeatColor } from "@chessroyale/core";
import type { LobbyRecord } from "./lobby.ts";
import { openLobbyCode } from "./codes.ts";
import type { Env } from "./index.ts";
import { countCall } from "./ops.ts";
import { serverError } from "./problems.ts";
import { d1Sql } from "./accounts.ts";
import { acInviteBetween, closedEarly, endAcInvite, takeAcInvite } from "./friends.ts";
import { FILL_IN_ORDER, PAIR_BY_RATING, PAIR_OLDEST, PLAYING_KEEP_MS, QueueCore, duelTicketComplete, inviteOf, type AcInvite, type MatchRules, type SearchId, type Ticket } from "./queue.ts";
import type { SeatAccounts } from "./party-seats.ts";
import type { AcPlayer } from "@chessroyale/chess/autochess";
import type { DuelPlayerView } from "@chessroyale/chess/duel";
import type { TableSeat } from "./town-tables.ts";

export { queueName } from "./queue.ts";
import { liveHub } from "./live-hub.ts";

/** What POST /api/play answers: a lobby, or "busy, you're in line" with the ticket to ask again with. */
export type PlayAnswer =
  | { code: string; ticket?: string }
  | { busy: true; ticket: string; position: number; waitSeconds: number; retryMs: number; message: string };

/**
 * Ranked 1 v 1's answer: a game, busy, or still looking for an opponent (ask again with the ticket at once: each ask
 * waits up to holdMs); or `expired`: the queue doesn't know that ticket (it went while the app was asleep, or it never
 * was one): ask again without it. `ended`: a friend's invite to Auto chess came to nothing.
 */
/** `delayMs`: ranked's delayed queue (L1): how long until this ticket can be paired (missing: it can be now). */
export type DuelPlayAnswer = PlayAnswer | { searching: true; ticket: string; waitedMs: number; delayMs?: number } | { expired: true } | { playing: string } | { ended: InviteEnd };

/** Ranked's leave rules read again as a ticket asks (L1; queue.ts restrict): the asking account, a lockout, the delayed queue's time. */
export type DuelRecheck = { uid: string; drop: boolean; notBefore: number | null; pool?: boolean };

export const busyMessage = (seconds: number) => `Servers are busy, you're in line: about ${seconds} s`;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** How a queue's lobbies start (the same for every press to one queue), and a switcher's wait so far. */
export interface PlayOptions {
  /** Bots off: people only (a raid may begin after the fill time with enough people; a 50 v 50 waits until full). */
  botsOff?: boolean;
  crowdWaitsForFull?: boolean;
  /** Bots off → Default: waiting since then, so bots fill a minute after that at the latest (never sooner than switchMinWaitMs). */
  since?: number;
  /**
   * Squads: this queue's lobbies are Squads lobbies (SquadsLobby objects, 32 seats in squads of 4). Each ticket is a
   * group, `info` { size, pass, accounts }: a party of `size` under its pass (a solo player: size 1, no pass), seated whole.
   */
  squads?: boolean;
  /**
   * Ranked 1 v 1: tickets are single players, `info` { uid, rating, rd, player, colors, testSeconds } (read by the
   * server), paired by rating (PAIR_BY_RATING); each pair gets a game of its own (a DuelGame object), White by their
   * colors in their last ranked games (core's firstGetsWhite).
   */
  duel?: boolean;
  /**
   * Casual Auto Chess: tickets are single players, `info` { uid, player, blocks, quick }, the two who waited longest paired (PAIR_OLDEST);
   * each pair gets a game of its own (an AutoChessGame object).
   */
  autochess?: boolean;
  /**
   * The engine pool's queue (an account fair play pooled: set by the Worker from the account, never the browser): its lobbies say so, and
   * seat no one else who has their code (lobby-do.ts, squads-do.ts). The #618 review, m4.
   */
  engine?: boolean;
}

/** By then every seat held in a lobby as it was left has lapsed or been taken: a hold's time, and a second for clocks apart. */
const LAPSED_MS = CAPACITY.queue.reservationMs + 1_000;
/** A lobby filled earlier has this long to answer: the players in line never wait for one that doesn't. */
const EARLIER_MS = 1_000;

/**
 * PLAY: one Durable Object per queue (mode and matchmaking type, and region when CAPACITY.queue.byRegion is on).
 * Default: players join the lobby that's filling until it's full or a minute has passed since it opened, then it
 * starts with bots in the empty seats and the next players get a new lobby. Bots off: it waits until full (a raid: see
 * MATCHMAKING). Solo never comes here. Unranked; ranked queues plug their rules into `rules` (queue.ts).
 *
 * Built for surges (DECISIONS.md, "Capacity: built"): PLAY presses are tickets in memory, seated in batches with one
 * seat reservation per lobby per batch, never one cross-object call per player inside a lock. A surge past the
 * admission rate, or past the overload limit, waits in line and is told about how long.
 */
export class Matchmaker extends DurableObject<Env> {
  protected q = new QueueCore();
  /** How long a PLAY request waits for a seat before "busy" (CAPACITY.queue.holdMs; tests shorten it). */
  protected holdMs: number = CAPACITY.queue.holdMs;
  /** Players whose request is waiting for a seat. */
  private waiters = new Map<string, (code: string) => void>();
  /** The lobby filling up, per group of the rules ("all" for unranked). */
  private current = new Map<string, string>();
  /**
   * The lobbies filled before it that may still be waiting, oldest first, each with when to ask it for a seat again: every seat was taken or
   * held as it was left, and a hold lapses when its player never connects (a phone that drops on the way). In memory only: if it's lost, they
   * start at their fill time.
   */
  private earlier = new Map<string, { code: string; askAt: number }[]>();
  private forming: Promise<void> | null = null;
  private again: ReturnType<typeof setTimeout> | null = null;
  private lobbyOptions: { overrides: LobbyRecord["overrides"]; fillMs: number; botsOff: boolean; crowdWaitsForFull: boolean; squads: boolean; duel: boolean; autochess: boolean; engine: boolean } = {
    overrides: {},
    fillMs: 60_000,
    botsOff: false,
    crowdWaitsForFull: false,
    squads: false,
    duel: false,
    autochess: false,
    engine: false,
  };
  private players: { at: number; n: number } = { at: 0, n: 0 };
  /** The matching rules (ranked replaces these). */
  protected rules: MatchRules = FILL_IN_ORDER;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    void ctx.blockConcurrencyWhile(async () => {
      const stored = await ctx.storage.get<Record<string, string> | string>("current");
      // (Before batches, one code was stored as a plain string.)
      if (typeof stored === "string") this.current.set("all", stored);
      else if (stored) for (const [k, v] of Object.entries(stored)) this.current.set(k, v);
      // Ranked 1 v 1's open games (one game at a time; #1195's review, S1): an idle object is evicted, and every deploy resets it, while
      // both players are busy in their game and nobody asks, so each account's latest game is kept in storage too, `playing:<uid>`
      // (written as it's seated, deleted once an ask finds it over or it's PLAYING_KEEP_MS old), and read back here before any ask.
      const now = Date.now();
      for (const [key, p] of await ctx.storage.list<{ code: string; at: number }>({ prefix: PLAYING_PREFIX })) {
        if (now - p.at <= PLAYING_KEEP_MS) this.q.rememberPlaying(key.slice(PLAYING_PREFIX.length), p.code, p.at);
        else await ctx.storage.delete(key);
      }
    });
  }

  /** PLAY (or a player in line asking again with their ticket). `info`: for matching rules (ranked). */
  async next(overrides: LobbyRecord["overrides"], fillMs: number, opts: PlayOptions = {}, ticketId?: string | null, info?: Record<string, unknown>): Promise<PlayAnswer> {
    return (await this.ask(overrides, fillMs, { ...opts, duel: false, autochess: false }, ticketId, info)) as PlayAnswer;
  }

  /**
   * Ranked 1 v 1's PLAY (or a player still looking asking again with their ticket): `info` as PlayOptions.duel says.
   * A ticket is only ever made with its player: an ask with a ticket this queue doesn't know is `expired` (never a new,
   * empty ticket), and a first ask without the player is refused.
   */
  async duelNext(ticketId: string | null, info?: Record<string, unknown>, recheck?: DuelRecheck): Promise<DuelPlayAnswer> {
    if (ticketId ? !this.q.known(ticketId) : !info || !duelTicketComplete({ id: "", at: 0, seenAt: 0, info })) return { expired: true };
    // (Ranked's leave rules read again for a ticket already in line, L1: a lockout takes it out; the delayed queue holds it.)
    if (ticketId && recheck && this.q.restrict(ticketId, recheck.uid, recheck)) return { expired: true };
    // One ranked game at a time (Dec 3, the ranked audit's issue 4): a first ask from an account whose last game here is still open (a
    // second tab or device) is answered `playing`, its code, and never put in line. The game says whether it's over; one that can't be
    // asked counts as over (the game's own writes stay safe).
    const uid = !ticketId && typeof info?.uid === "string" ? info.uid : null;
    // (Asked only when there's a game to ask about: no wait at all otherwise, so asks keep their order.)
    const open = uid && this.q.playingOf(uid) ? await this.duelOpenGame(uid) : null;
    if (open) {
      // (Unless it's the game this very search was paired into, its answer lost on the way: given again.)
      const mine = info!.search ? this.q.pairedBy(uid!, open, info!.search as SearchId) : undefined;
      if (mine) return { code: await this.told(mine, open, { duel: true }), ticket: mine };
      this.q.joinPlaying(uid!, open, info!.search as SearchId | undefined);
      await this.tellGame(uid!, open);
      return { playing: open };
    }
    return this.ask({}, 0, { duel: true }, ticketId, ticketId ? undefined : info);
  }

  /**
   * Casual Auto Chess's search (or a player still looking asking again with their ticket), answered as 1 v 1's: `expired` for a ticket
   * this queue doesn't know, and `playing` (its code) for an account whose last game is still open, so the app goes back to it. With
   * `info.invite` (queue.ts AcInvite) it's a friend's invite, and `ended` when that came to nothing. The one who invites is answered at
   * once the first time, so their app can cancel from the start.
   */
  async autochessNext(ticketId: string | null, info?: Record<string, unknown>): Promise<DuelPlayAnswer> {
    if (ticketId ? !this.q.known(ticketId) : !info || !duelTicketComplete({ id: "", at: 0, seenAt: 0, info })) return { expired: true };
    const uid = ticketId ? null : (info!.uid as string);
    const open = uid && this.q.playingOf(uid) ? await this.openGame(uid, this.env.AUTOCHESS!) : null;
    if (open) {
      this.q.joinPlaying(uid!, open, info!.search as SearchId | undefined);
      return { playing: open };
    }
    const invite = info?.invite as AcInvite | undefined;
    try {
      const ended = invite?.accepts ? (this.q.inviterWaits(invite, uid!, Date.now()) ? null : "ended") : ticketId ? await this.inviteEnded(ticketId) : null;
      if (ended) return { ended };
      if (invite && !invite.accepts) {
        const t = this.q.enqueue(null, Date.now(), info);
        // (The line runs from now, so an app that never asks again is noticed.)
        this.lobbyOptions = { ...this.lobbyOptions, autochess: true };
        this.kick();
        return { searching: true, ticket: t.id, waitedMs: 0 };
      }
      return await this.ask({}, 0, { autochess: true }, ticketId, ticketId ? undefined : info);
    } finally {
      this.endInvites();
    }
  }

  /**
   * What the account already has, asked before a friend is invited or an invite accepted: its open game (that search's now; one found this
   * moment counts), or the ticket of this same search's invite to `friend`. So a search whose answer was lost gets it again. Null: neither.
   */
  async autochessOpen(uid: string, search?: SearchId, friend?: string | null): Promise<DuelPlayAnswer | null> {
    while (this.forming && this.q.accountSeating(uid)) await Promise.race([this.forming, new Promise((r) => setTimeout(r, TOWN_TABLES.cancelPollMs))]);
    const open = this.q.playingOf(uid) ? await this.openGame(uid, this.env.AUTOCHESS!) : null;
    if (open) {
      this.q.joinPlaying(uid, open, search);
      return { playing: open };
    }
    const t = friend && search ? this.q.invitedBy(uid, friend, search) : undefined;
    return t ? { searching: true, ticket: this.q.enqueue(t.id, Date.now()).id, waitedMs: Math.max(0, Date.now() - t.at) } : null;
  }

  /**
   * Why a ticket in line for a friend's invite is over (it then leaves the line), or null. The stored invite is what says so for the one
   * who sent it: declining it closes it early, and a block either way deletes it. The one who accepted waits only for as long as the other does.
   */
  private async inviteEnded(ticketId: string): Promise<InviteEnd | null> {
    const t = this.q.inLine(ticketId);
    const invite = inviteOf(t);
    if (!t || !invite) return null;
    const uid = t.info!.uid as string;
    let why: InviteEnd | null = null;
    if (invite.accepts) why = this.q.inviterWaits(invite, uid, Date.now()) ? null : "ended";
    else {
      // (A read that fails ends nothing: the next ask looks again.)
      const row = await acInviteBetween(d1Sql(this.env.DB!), uid, invite.friend).catch(() => undefined);
      const now = Date.now();
      if (row === undefined || (row?.code === invite.code && row.expires_at > now)) return null;
      why = row && row.code !== invite.code ? "ended" : (row ? closedEarly(row) : now - t.at < FRIENDS.inviteMinutes * 60_000) ? "declined" : "unanswered";
      // (Paired while it was read.)
      if (!this.q.inLine(ticketId)) return null;
    }
    if (why) this.q.cancel(ticketId);
    return why;
  }

  /** Invites whose sender stopped waiting: closed in the friends' lists, and those friends' apps told, so the box goes. */
  private endInvites(): void {
    const now = Date.now();
    for (const i of this.q.takeEndedInvites())
      this.ctx.waitUntil(
        endAcInvite(d1Sql(this.env.DB!), i.from, i.to, i.code, now)
          .then(() => (this.env.LIVE ? liveHub(this.env).notify([i.to], now) : undefined))
          .catch(() => undefined),
      );
  }

  /**
   * The account's ranked 1 v 1 game here that's still open (its code), or null: duelNext's one game at a time, and the test ladder's
   * (test-ladder.ts seatTestLadder). The game says whether it's over; one that can't be asked counts as over.
   */
  duelOpenGame(uid: string): Promise<string | null> {
    return this.openGame(uid, this.env.DUELS);
  }

  private async openGame(uid: string, games: Env["DUELS"] | NonNullable<Env["AUTOCHESS"]>): Promise<string | null> {
    const open = this.q.playingOf(uid);
    if (!open) return null;
    const status = await (games as Env["DUELS"])
      .get(games.idFromName(open))
      .status()
      .catch(() => null);
    if (status && status.phase !== "over") return open;
    this.forgetPlaying(uid, open);
    // (Seated in a newer game while the old one was asked, from a ticket still in line on another device: that game, just made, is open.
    // #1195's delta review, nit 1.)
    return this.q.playingOf(uid) ?? null;
  }

  /**
   * A test-ladder game just opened for this account (test-ladder.ts seatTestLadder): kept as its latest game, in memory and in storage, as
   * a paired game is (seat), so its next first ask, a test's or a real one, is answered `playing` while it's open.
   */
  async duelSeated(uid: string, code: string): Promise<void> {
    for (const u of this.q.takeForgottenPlaying()) if (!this.q.playingOf(u)) await this.ctx.storage.delete(playingKey(u)).catch(() => undefined);
    const at = Date.now();
    this.q.rememberPlaying(uid, code, at);
    await this.ctx.storage.put(playingKey(uid), { code, at }).catch(() => countCall("mm.playingNotStored"));
  }

  /**
   * That game is over (or gone): forgotten in memory and in storage (#1195's review, S1), unless the account was seated in a newer one
   * while its status was asked (the newer one's key stays).
   */
  private forgetPlaying(uid: string, code: string): void {
    if (this.q.playingOf(uid) !== code) return;
    this.q.forgetPlaying(uid, code);
    void this.ctx.storage.delete(playingKey(uid)).catch(() => undefined);
  }

  private async ask(overrides: LobbyRecord["overrides"], fillMs: number, opts: PlayOptions, ticketId?: string | null, info?: Record<string, unknown>): Promise<DuelPlayAnswer> {
    countCall("mm.next");
    this.lobbyOptions = { overrides, fillMs, botsOff: !!opts.botsOff, crowdWaitsForFull: !!opts.crowdWaitsForFull, squads: !!opts.squads, duel: !!opts.duel, autochess: !!opts.autochess, engine: !!opts.engine };
    const now = Date.now();
    const t = this.q.enqueue(ticketId, now, opts.since !== undefined ? { ...info, since: opts.since } : info);
    const done = this.q.placedIn(t.id);
    if (done) return { code: await this.told(t.id, done, opts), ticket: t.id };
    let waiter: (code: string) => void = () => {};
    const seated = new Promise<string>((resolve) => this.waiters.set(t.id, (waiter = resolve)));
    this.kick();
    // (A search's first ask isn't held for an opponent, only for the pairing it began: until its app knows the ticket a Cancel can't be told,
    // and a canceled search still in line was paired with someone, whose game then ended at once.)
    const tried = !ticketId && (opts.duel || opts.autochess) && this.forming;
    const code = await Promise.race([seated, sleep(this.holdMs).then(() => null), ...(tried ? [tried.then(() => null)] : [])]);
    // (Its own only: another ask with this ticket, a second device's, may be waiting since.)
    if (this.waiters.get(t.id) === waiter) this.waiters.delete(t.id);
    if (code) return { code: await this.told(t.id, code, opts), ticket: t.id };
    // Placed just now, after the wait ran out?
    const late = this.q.placedIn(t.id);
    if (late) return { code: await this.told(t.id, late, opts), ticket: t.id };
    // Ranked 1 v 1: no opponent yet (unless the servers are full: then busy, as every queue).
    if ((opts.duel || opts.autochess) && this.players.n < this.q.cfg.maxPlayers && this.q.position(t.id) > 0) {
      const delayMs = Math.max(0, Number(t.info?.notBefore ?? 0) - Date.now());
      return { searching: true, ticket: t.id, waitedMs: Math.max(0, Date.now() - t.at), ...(delayMs > 0 ? { delayMs } : {}) };
    }
    countCall("mm.busy");
    const waitSeconds = this.q.estimateSeconds(t.id, Date.now(), this.players.n);
    return { busy: true, ticket: t.id, position: this.q.position(t.id), waitSeconds, retryMs: CAPACITY.queue.retryMs, message: busyMessage(waitSeconds) };
  }

  /**
   * An ask is answered with its game's code: ranked 1 v 1's game hears (once) that this player was told (ranked's leave rules,
   * L1: a no-show is a dodge only then). A call that fails leaves it untold: the player is never charged for the server's slip.
   */
  private async told(ticketId: string, code: string, opts: PlayOptions): Promise<string> {
    const d = opts.duel ? this.q.deliver(ticketId) : null;
    if (d?.uid) await this.tellGame(d.uid, d.code);
    return code;
  }

  private async tellGame(uid: string, code: string): Promise<void> {
    try {
      await this.env.DUELS.get(this.env.DUELS.idFromName(code)).delivered(uid);
    } catch {
      countCall("mm.toldFailed");
    }
  }

  /**
   * Ranked 1 v 1's Cancel: the ticket leaves the line. Answers its game if it was paired already (the app then leaves it). A ticket being
   * seated this moment (its game being opened, the town seating it) waits for its batch first (#1027's review, S4): placed, its game is
   * answered and the Worker calls it off for them (never connected: excused, nobody's dodge); put back, it leaves the line. Before, it
   * answered nothing, and the held ask was still handed the game: a no-show charged as a dodge for pressing Cancel. It waits for this
   * ticket's seating only, never the whole run (`forming` lasts while batches keep finding pairs: under load the answer came after the
   * game's join window, and the dodge was back; the re-review's R1), so it looks again every TOWN_TABLES.cancelPollMs. `search`: the search
   * canceled (queue.ts SearchId); an app from before Dec 23 names none.
   */
  async cancel(ticketId: string, search?: SearchId): Promise<{ code?: string }> {
    while (this.forming && this.q.seatingNow(ticketId)) await Promise.race([this.forming, new Promise((r) => setTimeout(r, TOWN_TABLES.cancelPollMs))]);
    const code = this.q.cancel(ticketId, search);
    this.endInvites();
    return code ? { code } : {};
  }

  /** Starts a batch now, unless one is running (it picks up whoever arrived meanwhile when it's done). */
  private kick() {
    if (this.forming) return;
    let held = false;
    this.forming = this.form()
      .then((h) => void (held = h))
      .catch((e: unknown) => {
        // (Anything that escapes a batch waits like one held back, never a retry at once: it can't spin.)
        held = true;
        this.formFailed(e);
      })
      .finally(() => {
        this.forming = null;
        if (!this.q.waiting) return;
        // Arrived as the batch finished: at once. Held back by the rate or the player cap: again shortly.
        if (!held) return this.kick();
        if (!this.again) {
          this.again = setTimeout(() => {
            this.again = null;
            this.kick();
          }, CAPACITY.queue.formEveryMs);
        }
      });
  }

  /** People in lobbies now (for the overload limit), from the live hub, at most every 2 s. */
  private async playersNow(now: number): Promise<number> {
    if (this.env.LIVE && now - this.players.at > 2_000) {
      this.players = { at: now, n: await liveHub(this.env).players().catch(() => this.players.n) };
    }
    return this.players.n;
  }

  /**
   * Seats everyone admissible, in batches, until the line is empty (false) or held back (true). A seating that fails
   * (a lobby or game that couldn't be opened, or a call that threw) stops the batch: everyone in it still being seated
   * goes back to the front of the line, in order (anyone placed already keeps their seat), and the next batch tries
   * again after formEveryMs, or sooner if someone asks (docs/decisions/2026-10-17-seating-throw-puts-back.md).
   */
  private async form(): Promise<boolean> {
    for (;;) {
      const now = Date.now();
      const groups = this.q.admit(now, await this.playersNow(now), this.lobbyOptions.duel ? PAIR_BY_RATING : this.lobbyOptions.autochess ? PAIR_OLDEST : this.rules);
      this.endInvites();
      if (!groups.length) return this.q.waiting > 0;
      countCall("mm.batch");
      // (One deadline for the whole batch's town seating (#1027's review, S2): a slow hub holds it up at most seatWaitMs, never that for
      // each town pair in it, with every pair behind them waiting too.)
      const townBy = Date.now() + TOWN_TABLES.seatWaitMs;
      for (const g of groups) {
        const seated = await this.seat(g.key, g.tickets, townBy).catch((e: unknown) => {
          countCall("mm.seatThrew");
          this.formFailed(e);
          return false;
        });
        if (!seated) {
          this.q.putBack(groups.flatMap((x) => x.tickets));
          return true;
        }
      }
    }
  }

  private formFailed(e: unknown) {
    serverError(this.env, { kind: "Matchmaker.form", route: "Matchmaker.form" }, e, (p) => this.ctx.waitUntil(p));
  }

  /**
   * Seats a group: the seats left in its filling lobby first, then new lobbies. False: not all of them (form puts the
   * rest back).
   */
  private async seat(key: string, tickets: Ticket[], townBy: number): Promise<boolean> {
    if (this.lobbyOptions.squads) return this.seatSquads(key, tickets);
    if (this.lobbyOptions.duel) return this.seatDuel(tickets, townBy);
    if (this.lobbyOptions.autochess) return this.seatAutoChess(tickets);
    // A 50 v 50 party's ticket is seated whole (seatParty); the players between parties as before, in the order they pressed.
    if (!tickets.some(crowdParty)) return this.seatSingles(key, tickets);
    let run: Ticket[] = [];
    for (const t of tickets) {
      if (!crowdParty(t)) {
        run.push(t);
        continue;
      }
      if (run.length && !(await this.seatSingles(key, run))) return false;
      run = [];
      if (!(await this.seatParty(key, t))) return false;
    }
    return run.length ? this.seatSingles(key, run) : true;
  }

  /**
   * A 50 v 50 party (docs/decisions/2026-11-16-crowd-party.md): all its seats in one lobby under its pass, so its members play on
   * one team: the filling lobby if they fit there (with every party in it still whole on a team), else a new one. False: not
   * seated (form puts it back in line).
   */
  private async seatParty(key: string, t: Ticket): Promise<boolean> {
    const party = crowdParty(t)!;
    const code = this.current.get(key);
    if (code) {
      countCall("mm.reserve");
      if (await this.lobby(code).reserveParty(party.size, party.pass, CAPACITY.queue.reservationMs, party.accounts).catch(() => false)) {
        this.placeAll([t], code);
        return true;
      }
    }
    const { overrides, fillMs, botsOff, crowdWaitsForFull, engine } = this.lobbyOptions;
    countCall("mm.create");
    const fillAt = botsOff && crowdWaitsForFull ? null : Date.now() + fillMs;
    const made = { held: false as boolean | number };
    const fresh = await openLobbyCode(async (c) => {
      made.held = await this.lobby(c).create(c, overrides, { fillAt, botsOff, party, reserveMs: CAPACITY.queue.reservationMs, ...(engine ? { engine } : {}) });
      return made.held !== false;
    });
    if (!fresh || made.held !== true) {
      countCall("mm.createFailed");
      return false;
    }
    // (Parties are never offered lapsed seats, but the lobbies that started are forgotten here too: the list never grows.)
    await this.stillWaiting(key);
    await this.fill(key, fresh);
    this.placeAll([t], fresh);
    return true;
  }

  /** `fresh` is the group's filling lobby now; the one before it is kept in `earlier`. */
  private async fill(key: string, fresh: string): Promise<void> {
    const before = this.current.get(key);
    if (before) this.earlier.set(key, [...(this.earlier.get(key) ?? []), { code: before, askAt: Date.now() + LAPSED_MS }]);
    this.current.set(key, fresh);
    await this.ctx.storage.put("current", Object.fromEntries(this.current));
  }

  /**
   * The lobbies filled earlier whose holds have lapsed and that still take players, oldest first: all asked at once. One that has started,
   * or gives no answer in EARLIER_MS, is forgotten.
   */
  private async stillWaiting(key: string): Promise<{ code: string; askAt: number }[]> {
    const now = Date.now();
    const due = (this.earlier.get(key) ?? []).filter((l) => l.askAt <= now);
    if (!due.length) return [];
    const waits = await Promise.all(due.map((l) => soon(this.lobby(l.code).joinable())));
    const gone = new Set(due.filter((_, i) => !waits[i]));
    this.earlier.set(key, this.earlier.get(key)!.filter((l) => !gone.has(l)));
    return due.filter((l) => !gone.has(l));
  }

  /**
   * Single players (a 50 v 50's or a raid's): seats that lapsed in the lobbies before first, then the group's filling lobby, then new ones.
   * A lobby answers how many of the tickets it took, from the first (lobby-do.ts reserveSeats); one whose account already holds a seat there
   * is taken holding nothing more, so that number can be more than the seats it held. No seats are counted here: the lobby alone knows its
   * room, and a new one opens only when it stops at a ticket it has no room for (or no longer takes players).
   */
  private async seatSingles(key: string, tickets: Ticket[]): Promise<boolean> {
    let rest = tickets;
    /** `got` of them, from the first, are in this lobby. */
    const placed = async (code: string, got: number) => {
      const those = rest.slice(0, got);
      // Someone switching from Bots off: bots fill a minute after they first joined, at the latest.
      const since = earliestSince(those);
      if (since !== undefined) await soon(this.lobby(code).hurry(since + this.lobbyOptions.fillMs));
      this.placeAll(those, code);
      rest = rest.slice(got);
    };
    // The lobbies left earlier first. A full one is asked again after another hold's time; one that doesn't answer is forgotten, and the rest
    // of them wait for the next batch (a hold it made all the same lapses).
    for (const l of await this.stillWaiting(key)) {
      if (!rest.length) break;
      countCall("mm.reserve");
      const got = await soon(this.lobby(l.code).reserve(rest.length, CAPACITY.queue.reservationMs, accountsOf(rest)));
      if (got === null) {
        this.earlier.set(key, this.earlier.get(key)!.filter((x) => x !== l));
        break;
      }
      if (got < rest.length) l.askAt = Date.now() + LAPSED_MS;
      if (got > 0) await placed(l.code, got);
    }
    const code = this.current.get(key);
    if (code && rest.length) {
      countCall("mm.reserve");
      const got = await this.lobby(code)
        .reserve(rest.length, CAPACITY.queue.reservationMs, accountsOf(rest))
        .catch(() => 0);
      if (got > 0) await placed(code, got);
    }
    while (rest.length) {
      const { overrides, fillMs, botsOff, crowdWaitsForFull, engine } = this.lobbyOptions;
      let granted: number | boolean = false;
      countCall("mm.create");
      const want = rest.length;
      // When bots fill (Default), or when a raid may begin with fewer (Bots off); a Bots off 50 v 50 waits until full.
      // A switcher among those it will seat brings the fill time forward (their wait counts).
      const now = Date.now();
      const since = earliestSince(rest.slice(0, Number(overrides?.lobbySize ?? DEFAULT_SETTINGS.lobbySize)));
      const fillAt = botsOff
        ? crowdWaitsForFull
          ? null
          : now + fillMs
        : since !== undefined
          ? Math.min(now + fillMs, Math.max(now + MATCHMAKING.switchMinWaitMs, since + fillMs))
          : now + fillMs;
      // A fresh code: one whose lobby is still open (a match, or its results) is never handed out.
      const fresh = await openLobbyCode(async (c) => {
        granted = await this.lobby(c).create(c, overrides, { fillAt, botsOff, reserve: want, reserveFor: accountsOf(rest), reserveMs: CAPACITY.queue.reservationMs, ...(engine ? { engine } : {}) });
        return granted !== false;
      });
      if (!fresh || !granted) {
        // Couldn't open one: they wait in line for the next batch.
        countCall("mm.createFailed");
        return false;
      }
      await this.fill(key, fresh);
      const n = granted === true ? want : granted;
      this.placeAll(rest.slice(0, n), fresh);
      rest = rest.slice(n);
    }
    return true;
  }

  /**
   * Squads: each ticket is a party (or one player) seated whole. The filling lobby takes the ones that still fit its
   * squads (one call for the batch); the rest open new lobbies. A solo player's account goes with its ticket: the lobby
   * holds one seat per account (squads-do.ts reserveGroups).
   */
  private async seatSquads(key: string, tickets: Ticket[]): Promise<boolean> {
    const groups = (ts: Ticket[]) => ts.map((t) => ({ size: Math.max(1, Math.round(Number(t.info?.size) || 1)), pass: typeof t.info?.pass === "string" ? t.info.pass : "", ...seatAccounts(t) }));
    let rest = tickets;
    const code = this.current.get(key);
    if (code) {
      countCall("mm.reserve");
      const took = new Set(await this.squadsLobby(code).reserve(groups(rest), CAPACITY.queue.reservationMs, accountsOf(rest)).catch(() => [] as number[]));
      if (took.size) {
        this.placeAll(rest.filter((_, i) => took.has(i)), code);
        rest = rest.filter((_, i) => !took.has(i));
      }
    }
    while (rest.length) {
      countCall("mm.create");
      const fillAt = Date.now() + this.lobbyOptions.fillMs;
      let took: number[] | false = false;
      const fresh = await openLobbyCode(async (c) => {
        took = await this.squadsLobby(c).create(c, { fillAt, reserve: groups(rest), reserveFor: accountsOf(rest), reserveMs: CAPACITY.queue.reservationMs, ...(this.lobbyOptions.engine ? { engine: true } : {}) });
        return took !== false;
      });
      const placed = fresh && took ? rest.filter((_, i) => (took as number[]).includes(i)) : [];
      if (!fresh || !placed.length) {
        countCall("mm.createFailed");
        return false;
      }
      this.current.set(key, fresh);
      await this.ctx.storage.put("current", Object.fromEntries(this.current));
      this.placeAll(placed, fresh);
      rest = rest.filter((t) => !placed.includes(t));
    }
    return true;
  }

  /**
   * Ranked 1 v 1: a pair gets a game of its own, White by each player's colors in their last ranked games, read with the
   * ticket (core's firstGetsWhite: never a third game in a row on one color when it can be helped, then whoever had Black
   * more, then whoever had Black last, then a coin flip). A game that couldn't be opened puts them back in line for the
   * next batch (form does). `townBy`: the batch's deadline for the town's seating (form).
   */
  private async seatDuel(tickets: Ticket[], townBy: number): Promise<boolean> {
    // (Never a game with a seat nobody can take: a ticket without its player is dropped, its partner back in line.)
    const whole = tickets.filter(duelTicketComplete);
    if (whole.length !== tickets.length) {
      this.q.forget(tickets.filter((t) => !whole.includes(t)));
      this.q.putBack(whole);
      return true;
    }
    if (tickets.length !== 2) return false;
    const view = (t: Ticket): DuelPlayerView => t.info?.player as DuelPlayerView;
    const coin = () => (crypto.getRandomValues(new Uint8Array(1))[0]! & 1) === 1;
    const [w, b] = firstGetsWhite(colorsOf(tickets[0]!), colorsOf(tickets[1]!), coin) ? [tickets[0]!, tickets[1]!] : [tickets[1]!, tickets[0]!];
    const testSeconds = [w, b].map((t) => Number(t.info?.testSeconds)).find((x) => Number.isFinite(x) && x > 0) ?? null;
    // (A search begun at a town's table, either of them, as the app says: only the town's own word makes it a town game, below.)
    const town = tickets.some((t) => t.info?.town === true);
    countCall("mm.duel");
    const code = await openLobbyCode(async (c) => this.env.DUELS.get(this.env.DUELS.idFromName(c)).create(c, { w: view(w), b: view(b) }, { testSeconds }));
    if (!code) {
      countCall("mm.createFailed");
      return false;
    }
    // Ranked at the park's tables (Eric, Nov 27): the town seats the pair at a table, the first's if they still sit there (live-hub.ts
    // townMatch, town-tables.ts found): the one who searched from the town (#1027's review, N1: never the table of a device left sitting
    // there while its player searched from home), then the one who searched longer. Before they hear the code: once they do, their towns
    // close and say they've left, and a table is seated only where the town still has one of them sitting. Until the batch's deadline at
    // most (`townBy`, TOWN_TABLES.seatWaitMs from its start): the game is theirs whatever the town says. The game is a town game only once
    // the town has seated it (Dec 3, the ranked audit's issue 2: `town=1` was the app's word alone, and a town game takes watchers): then
    // DuelGame.townSeated, even after the deadline; a game already gone frees its table at once.
    if (town && this.env.LIVE) {
      const hub = liveHub(this.env);
      const seat = (t: Ticket): TableSeat => ({ uid: view(t).uid, name: view(t).name, look: view(t).look ?? null, pawn: pawnColorOf(t.info?.pawn as string | undefined) });
      const fromTown = (t: Ticket) => (t.info?.town === true ? 0 : 1);
      const [first, second] = [...tickets].sort((x, y) => fromTown(x) - fromTown(y) || x.at - y.at);
      // (Only who searched from the town counts as told: the other still reads "Finding opponent…", #1195's review, S2. A townSeated that
      // fails, a deploy's reset say, frees the table as a game gone does: S3.)
      const fromTable = tickets.filter((t) => t.info?.town === true).map((t) => view(t).uid);
      const told = hub
        .townMatch(code, [seat(first!), seat(second!)])
        .then(async (seated) => {
          const game = this.env.DUELS.get(this.env.DUELS.idFromName(code));
          if (seated && !(await game.townSeated(fromTable).catch(() => false))) await hub.townMatchOver(code);
        })
        .catch(() => undefined);
      const left = townBy - Date.now();
      if (left > 0) await Promise.race([told, sleep(left)]);
    }
    await this.placePair(tickets, code);
    return true;
  }

  /**
   * A pair's game is made: kept as each account's latest game, then told to both. Stored before anyone hears the code, so a second device's
   * first ask finds it even after an eviction (#1195's review, S1). A failed write leaves the queue's memory alone to refuse it.
   */
  private async placePair(tickets: Ticket[], code: string): Promise<void> {
    // (First the keys of games seated PLAYING_KEEP_MS ago, which the queue's memory has let go of, so a key written now is never deleted.)
    for (const uid of this.q.takeForgottenPlaying()) if (!this.q.playingOf(uid)) await this.ctx.storage.delete(playingKey(uid)).catch(() => undefined);
    const at = Date.now();
    for (const t of tickets) await this.ctx.storage.put(playingKey(t.info!.uid as string), { code, at }).catch(() => countCall("mm.playingNotStored"));
    this.placeAll(tickets, code);
  }

  /** Casual Auto Chess: a pair gets a game of its own, White in round 1 by a coin flip (the colors turn every round). */
  private async seatAutoChess(tickets: Ticket[]): Promise<boolean> {
    if (tickets.length !== 2) return false;
    const [a, b] = (crypto.getRandomValues(new Uint8Array(1))[0]! & 1) === 1 ? [tickets[0]!, tickets[1]!] : [tickets[1]!, tickets[0]!];
    const player = (t: Ticket) => t.info!.player as AcPlayer;
    const games = this.env.AUTOCHESS!;
    countCall("mm.autochess");
    const code = await openLobbyCode(async (c) => games.get(games.idFromName(c)).create(c, { a: player(a), b: player(b) }, tickets.some((t) => t.info?.quick === true), !!inviteOf(a)));
    if (!code) {
      countCall("mm.createFailed");
      return false;
    }
    await this.placePair(tickets, code);
    for (const t of tickets) {
      const i = inviteOf(t);
      if (i && !i.accepts)
        this.ctx.waitUntil(
          takeAcInvite(d1Sql(this.env.DB!), t.info!.uid as string, i.friend, i.code)
            .then(() => (this.env.LIVE ? liveHub(this.env).notify([i.friend], Date.now()) : undefined))
            .catch(() => undefined),
        );
    }
    return true;
  }

  private squadsLobby(code: string) {
    return this.env.SQUADS.get(this.env.SQUADS.idFromName(code));
  }

  private placeAll(tickets: Ticket[], code: string) {
    this.q.place(tickets, code, Date.now());
    for (const t of tickets) this.waiters.get(t.id)?.(code);
  }

  private lobby(code: string) {
    return this.env.LOBBIES.get(this.env.LOBBIES.idFromName(code));
  }
}

/** The storage key of an account's latest ranked 1 v 1 game here (#1195's review, S1). */
const PLAYING_PREFIX = "playing:";
const playingKey = (uid: string) => PLAYING_PREFIX + uid;

/**
 * Each ticket's account (none: a party's ticket, one from before Dec 17, or a test's), in order: a lobby holds one seat per account
 * (lobby-do.ts reserveSeats; a Squads lobby: squads-do.ts reserveGroups).
 */
const accountsOf = (tickets: readonly Ticket[]): (string | null)[] => tickets.map((t) => (typeof t.info?.uid === "string" ? t.info.uid : null));

/** What a call to a lobby answers, or null: it threw, or took longer than EARLIER_MS. */
async function soon<T>(call: Promise<T>): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([call, new Promise<null>((r) => void (timer = setTimeout(() => r(null), EARLIER_MS)))]);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Whose a party's seats are, as its ticket says (party-seats.ts seatIsFor). */
const seatAccounts = (t: Ticket): { accounts?: SeatAccounts } => (Array.isArray(t.info?.accounts) ? { accounts: t.info.accounts as SeatAccounts } : {});

/** A 50 v 50 party's ticket (its Durable Object asks with `info` { size, pass, accounts }): its seats, their pass and whose they are, else null (one player). */
function crowdParty(t: Ticket): { size: number; pass: string; accounts?: SeatAccounts } | null {
  const pass = t.info?.pass;
  if (typeof pass !== "string" || !pass) return null;
  return { size: Math.max(1, Math.min(CROWD_PARTY_MAX, Math.round(Number(t.info?.size) || 1))), pass, ...seatAccounts(t) };
}

/** A ranked 1 v 1 ticket's colors in its player's last ranked games, newest first (none, or anything else: no history). */
function colorsOf(t: Ticket): SeatColor[] {
  const xs = t.info?.colors;
  return Array.isArray(xs) ? xs.filter((c): c is SeatColor => c === "w" || c === "b") : [];
}

/** The earliest Bots-off wait among these tickets (players switching to Default), if any. */
function earliestSince(tickets: Ticket[]): number | undefined {
  const xs = tickets.map((t) => t.info?.since).filter((x): x is number => typeof x === "number");
  return xs.length ? Math.min(...xs) : undefined;
}
