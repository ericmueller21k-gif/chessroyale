import { DurableObject } from "cloudflare:workers";
import { BOSS_ROSTER, CAPACITY, FRIENDS, FRONT_DOOR, HIDDEN_ROOM, bossInText, hiddenRoomSettings, pausedLine, type Activity, type ItemLook, type PawnColor } from "@chessroyale/core";
import { d1Sql, ensureSchema } from "./accounts.ts";
import { LiveBoard, gamesToday, pruneLive, typicalWait, writeLastSeen, type LiveCounts, type LiveHealth, type LobbySummary, type Presence } from "./live.ts";
import { countCall } from "./ops.ts";
import { GlobalChat, TEST_GLOBAL_CHAT, type GlobalChatSnapshot, type GlobalLine, type GlobalPost, type GlobalSender } from "./global-chat.ts";
import { TOWN_CHAT_ROOM, TownChat, type ChallengeNote, type TownLine, type TownPost, type TownSender, type TownSnapshot } from "./town-chat.ts";
import { pruneFriends, recentNews } from "./friends.ts";
import { TownHere, type HereBeat, type HereLimits } from "./town-here.ts";
import type { HereView } from "./town-here-api.ts";
import { TownTables, type TableClaim, type TableSeat } from "./town-tables.ts";
import { HiddenRooms, fightingText, type RoomBeat, type RoomLimits, type RoomStart, type RoomView } from "./hidden-room.ts";
import type { RoomAction } from "./hidden-room-api.ts";
import type { LobbyRecord, PartyLobby } from "./lobby.ts";
import { openLobbyCode } from "./codes.ts";
import { isPaused } from "./kill-switches.ts";
import type { Env } from "./index.ts";

/** The one live hub (its name). */
export const LIVE_HUB = "global";
export const liveHub = (env: Pick<Env, "LIVE">) => env.LIVE!.get(env.LIVE!.idFromName(LIVE_HUB));

/**
 * The live line in memory: who's online, which lobbies are running or filling, and so the overload limit's count.
 * Worker instances pass on who they've seen in batches (presence.ts), lobbies report changes (at most every 2 s),
 * and GET /api/live reads it (each Worker instance caches it for 3 s). D1 only gets `users.last_seen` once a minute
 * per account, in batches, and the typical wait is read from D1 once a minute.
 *
 * Lobby reports are also kept in this object's own storage, so a restart keeps the playing-now list; who's online is
 * seeded from D1's last minute. See DECISIONS.md, "Capacity: built".
 */
export class LiveHub extends DurableObject<Env> {
  private board = new LiveBoard();
  private waits: { at: number; value: LiveCounts["waits"] } | null = null;
  private prunedAt = 0;
  /** The home page's global chat (global-chat.ts), kept in this object's storage too ("chat", and its drawn icons). */
  private chat = new GlobalChat();
  /**
   * A test's own global chat (global-chat-api.ts `globalRoomOf`, under the test switches only): no bots and a small server-wide cap
   * (TEST_GLOBAL_CHAT), so an e2e can fill it; in memory only.
   */
  private chatTests = new Map<string, GlobalChat>();
  /**
   * The town square's typed chat (town-chat.ts), one room per key (town-chat-api.ts `chatRoomOf`): the town's own, and a test's own
   * under the test switches. In memory only, never in storage (a restart forgets it).
   */
  private towns = new Map<string, TownChat>();
  /** Who's in the town square now (town-here.ts): in memory only, from each device's beat; a restart forgets it. */
  private here = new TownHere();
  /**
   * The ranked games at the town's park tables (town-tables.ts), kept in this object's storage too ("town-match:CODE"): a game lasts
   * minutes and nothing beats it back after a restart, as the devices do their pawns.
   */
  private tables = new TownTables();
  /** The Hidden Boss's room in each town (hidden-room.ts): its people and its request; in memory only, a restart forgets it. */
  private hidden = new HiddenRooms();
  /** Each room's fight being made now (`hiddenFight` awaits the lobby's Durable Object): the room's next answers wait for it. */
  private hiddenMaking = new Map<string, Promise<void>>();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      const now = Date.now();
      this.chat.restore(await ctx.storage.get<GlobalChatSnapshot>("chat"));
      for (const [k, icon] of await ctx.storage.list<string>({ prefix: "chat-icon:" })) this.chat.rememberIcon(k.slice("chat-icon:".length), icon);
      const unused = this.chat.unusedIcons();
      if (unused.length) await ctx.storage.delete(unused.map((k) => `chat-icon:${k}`));
      for (const [, s] of await ctx.storage.list<LobbySummary & { updatedAt: number }>({ prefix: "lobby:" })) {
        this.board.report(s, s.updatedAt);
      }
      for (const [, c] of await ctx.storage.list<TableClaim>({ prefix: "town-match:" })) this.tables.restore(c);
      if (env.DB) {
        try {
          const sql = d1Sql(env.DB);
          await ensureSchema(sql, env.DB);
          this.board.restoreSeen(await sql.all<{ id: string; last_seen: number }>("SELECT id, last_seen FROM users WHERE last_seen > ?", now - FRONT_DOOR.onlineWindowMs));
          // (Friends' news from the last hour, so an invite sent just before a restart still reaches its app.)
          for (const n of await recentNews(sql, now)) this.board.notify([n.id], n.at);
        } catch (e) {
          console.log(`live hub: no D1 at start (${String(e)})`);
        }
      }
    });
  }

  private async keepAlarm() {
    if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(Date.now() + CAPACITY.presence.lastSeenWriteMs);
  }

  /**
   * Accounts a Worker instance has seen (each request from the app, the 30 s heartbeat), which of them said they're in a
   * match, and what they said they're doing. Answers with friends' news for any of them (FRIENDS: the instance passes it on
   * in their live line).
   */
  async seen(ids: string[], at: number, busy?: Record<string, boolean>, doing?: Record<string, Activity>): Promise<Record<string, number>> {
    countCall("hub.seen");
    this.board.markSeen(ids, Math.min(at, Date.now()), busy, doing);
    await this.keepAlarm();
    return this.board.newsFor(ids);
  }

  /**
   * Someone just arrived (their first request to a Worker instance in a minute): counted at once, and the numbers, with
   * their friends' news as `inbox` (the Worker takes it off before caching the numbers for everyone).
   */
  async arrive(id: string, at: number, busy?: boolean, doing?: Activity): Promise<LiveCounts & { inbox?: number }> {
    countCall("hub.arrive");
    this.board.markSeen([id], Math.min(at, Date.now()), busy === undefined ? undefined : { [id]: busy }, doing ? { [id]: doing } : undefined);
    await this.keepAlarm();
    const inbox = this.board.newsFor([id])[id];
    return inbox === undefined ? this.counts() : { ...(await this.counts()), inbox };
  }

  /** Something new for these accounts (a friend request, an invite, a request accepted). */
  async notify(ids: string[], at: number): Promise<void> {
    countCall("hub.notify");
    this.board.notify(ids, Math.min(at, Date.now()));
  }

  /** A friends list: who's online, who's in a match and what they're doing (one call per list, however long). */
  async presenceOf(ids: string[]): Promise<Record<string, Presence>> {
    countCall("hub.friends");
    const now = Date.now();
    const out: Record<string, Presence> = this.board.presenceOf(ids.slice(0, FRIENDS.max), now);
    // (In Chess Town: where, for a friend's Visit.)
    for (const [id, p] of Object.entries(out)) if (p.doing === "town") p.at = this.here.placeOf(id, now);
    return out;
  }

  /** A lobby's report (a change, or its once-a-minute "still running"). */
  async report(s: LobbySummary): Promise<void> {
    countCall("hub.report");
    const now = Date.now();
    if (this.board.report(s, now) === "dropped") await this.ctx.storage.delete(`lobby:${s.code}`);
    else await this.ctx.storage.put(`lobby:${s.code}`, this.board.lobby(s.code));
    await this.keepAlarm();
  }

  /** A lobby closed. */
  async forget(code: string): Promise<void> {
    this.board.forget(code);
    await this.ctx.storage.delete(`lobby:${code}`);
  }

  async counts(only?: string): Promise<LiveCounts> {
    const now = Date.now();
    if ((!this.waits || now - this.waits.at > 60_000) && this.env.DB) {
      const sql = d1Sql(this.env.DB);
      try {
        await ensureSchema(sql, this.env.DB);
        this.waits = { at: now, value: { crowd: await typicalWait(sql, "crowd", now), boss: await typicalWait(sql, "boss", now) } };
      } catch {
        this.waits = { at: now, value: this.waits?.value ?? { crowd: null, boss: null } };
      }
    }
    // (Home's "N games played today": D1 at most every GAMES_TODAY.refreshMinutes, kept in memory between: live.ts gamesToday.)
    const games = this.env.DB ? await gamesToday(d1Sql(this.env.DB), now).catch(() => null) : null;
    return { ...this.board.counts(now, this.waits?.value ?? { crowd: null, boss: null }, only), gamesToday: games };
  }

  /** The live line's numbers (each Worker instance asks at most every 3 s). `only`: the live window's match is that lobby's (a test switch). */
  async liveCounts(only?: string): Promise<LiveCounts> {
    countCall("hub.counts");
    return this.counts(only);
  }

  /** People in lobbies now (the overload limit). */
  async players(): Promise<number> {
    return this.board.players(Date.now());
  }

  /** The health view's live numbers (ops-admin.ts): who's online, people in lobbies, each mode's lobbies. */
  async health(): Promise<LiveHealth> {
    return this.board.health(Date.now());
  }

  /** For a profile: online now, and the latest time seen (fresher than D1's, which is written once a minute). */
  async presence(id: string): Promise<{ online: boolean; lastSeen: number | null }> {
    const now = Date.now();
    return { online: this.board.isOnline(id, now), lastSeen: this.board.lastSeen(id) };
  }

  /**
   * The global chat for someone who has it open (each Worker instance asks at most every 3 s while anyone on it does).
   * With bots on, this is also when a bot may speak: nothing runs while nobody has the chat open.
   */
  async chatRead(room?: string | null): Promise<GlobalChatSnapshot> {
    countCall("hub.chat");
    const now = Date.now();
    if (room) return this.chatTest(room).snapshot(now);
    if (this.chat.watch(now)) await this.saveChat();
    return this.chat.snapshot(now);
  }

  /**
   * Someone signed in says a preset line (`say`, or the id alone) or types (`text`); the Worker has checked their account. The chat as it is after
   * it (a line waiting in line isn't in it yet).
   */
  async chatPost(sender: GlobalSender, said: string | { say: string } | { text: string }, room?: string | null): Promise<{ post: GlobalPost; chat: GlobalChatSnapshot }> {
    countCall("hub.chatPost");
    const now = Date.now();
    const chat = room ? this.chatTest(room) : this.chat;
    const post = typeof said === "string" ? chat.post(sender, said, now) : "text" in said ? chat.postText(sender, said.text, now) : chat.post(sender, said.say, now);
    if (post.ok && !room) {
      if (post.line.iconKey && sender.icon) await this.ctx.storage.put(`chat-icon:${post.line.iconKey}`, sender.icon);
      await this.saveChat();
    }
    return { post, chat: chat.snapshot(now) };
  }

  /** A test's own global chat (made on first use; at most 50 kept, the oldest forgotten). */
  private chatTest(room: string): GlobalChat {
    let c = this.chatTests.get(room);
    if (!c) {
      if (this.chatTests.size >= 50) this.chatTests.delete(this.chatTests.keys().next().value!);
      this.chatTests.set(room, (c = new GlobalChat(TEST_GLOBAL_CHAT)));
    }
    return c;
  }

  /** What the hub holds about an account, for its download: its lines in the global chat. */
  async accountData(id: string): Promise<{ globalChat: GlobalLine[] }> {
    return { globalChat: this.chat.linesOf(id) };
  }

  /** A deleted account (account-data.ts): no longer online, and its lines leave the global chat and the town's. */
  async forgetAccount(id: string): Promise<void> {
    this.board.forgetSeen(id);
    for (const t of this.towns.values()) t.dropAccount(id, Date.now(), true);
    this.here.leave(id);
    if (this.chat.forgetAccount(id)) await this.saveChat();
  }

  /**
   * A moderator reset a player's name and icon (admin.ts): their lines leave the global chat, old name and all.
   * Nothing else about them changes (online, in a match, their friends' news, their wait to post again).
   */
  async dropChatLines(id: string): Promise<void> {
    for (const t of this.towns.values()) t.dropAccount(id, Date.now());
    if (this.chat.dropLines(id)) await this.saveChat();
  }

  /**
   * A moderator takes one of player `from`'s lines out of the global chat (fair play's review page, on their case: admin.ts): it leaves
   * the chat, and every reader's app drops it (its number in the chat's `gone`). Someone else's line stays (GlobalChat.remove).
   */
  async chatRemove(n: number, from: string, room?: string | null): Promise<"removed" | "gone" | "other"> {
    const chat = room ? this.chatTest(room) : this.chat;
    const r = chat.remove(n, from);
    if (r === "removed" && !room) await this.saveChat();
    return r;
  }

  /**
   * A chat report's lines (chat-report.ts): the reported account's typed lines this hub still holds from `since` on, in the global chat
   * (`global`: a test's own room, or the one chat) and the town's (`town`: its room's key). The server's copy, never the reporter's words.
   */
  async reportLines(target: string, since: number, rooms: { global?: string | null; town?: string | null } = {}): Promise<{ global: { n: number; at: number; text: string }[]; town: { at: number; text: string }[] }> {
    countCall("hub.reportLines");
    const now = Date.now();
    const chat = rooms.global ? this.chatTest(rooms.global) : this.chat;
    const global = chat.typedSince(target, since, now);
    const town = rooms.town === null ? [] : this.townIn(rooms.town ?? TOWN_CHAT_ROOM).snapshot(now).lines.filter((l) => l.from === target && !l.sys && l.at >= since).map((l) => ({ at: l.at, text: l.text }));
    return { global, town };
  }

  /** The chat room `room` (created on first use): the town's own, or a test's. */
  private townIn(room: string): TownChat {
    let t = this.towns.get(room);
    if (!t) this.towns.set(room, (t = new TownChat()));
    return t;
  }

  /** The town square's chat for a signed-in reader (each Worker instance asks at most every TOWN_CHAT.readCacheMs). */
  async townRead(room = TOWN_CHAT_ROOM): Promise<TownSnapshot> {
    countCall("hub.town");
    return this.townIn(room).snapshot(Date.now());
  }

  /** Someone signed in sends a message in the town (the Worker has checked their account); the room as it is after it. */
  async townPost(sender: TownSender, text: string, room = TOWN_CHAT_ROOM): Promise<{ post: TownPost; town: TownSnapshot }> {
    countCall("hub.townPost");
    const now = Date.now();
    const t = this.townIn(room);
    const post = t.post(sender, text, now);
    if (post.ok) await this.townAlarm();
    return { post, town: t.snapshot(now) };
  }

  /**
   * A Battle Tower party open to the town, its leader's (`by`; town-chat.ts `partyOpen`, Nov 20): its line's number (taken out again by
   * townRemoveParty), or how long before that account may open another (`retryMs`).
   */
  async townPartyOpen(by: string, text: string, code: string, room = TOWN_CHAT_ROOM): Promise<{ n: number } | { retryMs: number }> {
    countCall("hub.townPartyOpen");
    const r = this.townIn(room).partyOpen(by, text, code, Date.now());
    if (!r.ok) return { retryMs: r.retryMs };
    await this.townAlarm();
    return { n: r.line.n };
  }

  /** A party's line taken out by its party (town-chat.ts `removeParty`: only that party's own line). Whether it was. */
  async townRemoveParty(n: number, code: string, room = TOWN_CHAT_ROOM): Promise<boolean> {
    return this.townIn(room).removeParty(n, code, Date.now());
  }

  /** A boss challenged from the town: its battle started or finished (town-chat.ts `challenge`); the line it posted, or null. */
  async townChallenge(sender: Pick<TownSender, "id" | "name">, bossName: string, note: ChallengeNote): Promise<TownLine | null> {
    countCall("hub.townChallenge");
    const line = this.townIn(TOWN_CHAT_ROOM).challenge(sender, bossName, note, Date.now());
    if (line) await this.townAlarm();
    return line;
  }

  /** The alarm rings by the time the next line (or kept send) of any town room is `TOWN_CHAT.lineMs` (5 minutes) old, so it goes then, visitors or not. */
  private townNext(): number | null {
    let at: number | null = null;
    for (const t of this.towns.values()) {
      const e = t.nextExpiry();
      if (e !== null && (at === null || e < at)) at = e;
    }
    return at;
  }

  private async townAlarm() {
    const at = this.townNext();
    if (at === null) return;
    const cur = await this.ctx.storage.getAlarm();
    if (cur === null || cur > at) await this.ctx.storage.setAlarm(at);
  }

  /**
   * A device in the town square says where its player is (`beat`), or that it left (null). Answers everyone else in its room's
   * town square (not in a shop), each with their "zzz", after dropping every pawn past its limit (town-here.ts).
   */
  async townHere(id: string, name: string, room: string, beat: HereBeat | null, limits?: HereLimits, look?: ItemLook | null, pawn?: PawnColor): Promise<HereView> {
    countCall("hub.townHere");
    const now = Date.now();
    if (!beat) {
      this.here.leave(id);
      return { others: [], tables: [] };
    }
    const fresh = this.here.beat(id, name, room, beat, now, limits, look ?? null, pawn);
    // "Ann has entered the town." (Eric, Nov 12) in the chat room of the same name as this town (the town's own, or a test's).
    const chat = this.townIn(room);
    if (chat.arrive({ id, name }, now, fresh) || chat.holdsEntering) await this.townAlarm();
    return this.townView(room, now, id, true);
  }

  /**
   * A town's square as a device there sees it: everyone else walking (not those playing at its tables), and the games at its tables
   * (not one the device plays in). Matches past TOWN_TABLES.matchMaxMinutes are let go first.
   */
  private async townView(room: string, now: number, except: string | null, names: boolean): Promise<HereView> {
    const old = this.tables.sweep(now);
    if (old.length) await this.ctx.storage.delete(old.map((c) => `town-match:${c}`));
    const away = this.tables.size ? (uid: string) => this.tables.playing(uid, room) : undefined;
    return { others: this.here.view(room, now, except, undefined, names, away), tables: this.tables.view(room, except, names) };
  }

  /**
   * A pair the ranked queue found, at least one of them searching from a town's table (matchmaker.ts `seatDuel`; `order`: the one who
   * searched longer first): seated at a table (town-tables.ts `found`) where the town has one of them sitting. Whether it was.
   */
  async townMatch(code: string, order: [TableSeat, TableSeat]): Promise<boolean> {
    countCall("hub.townMatch");
    const now = Date.now();
    const c = this.tables.found(code, order, (uid) => this.here.seatOf(uid, now), now);
    if (c) await this.ctx.storage.put(`town-match:${code}`, c);
    return !!c;
  }

  /** A game found from a town's table is over (duel-do.ts `tellTown`): its table is free (and a late `townMatch` for it seats nothing). */
  async townMatchOver(code: string): Promise<void> {
    countCall("hub.townMatchOver");
    if (this.tables.over(code, Date.now())) await this.ctx.storage.delete(`town-match:${code}`);
  }

  /**
   * A device at the Hidden Boss's room (hidden-room-api.ts has checked the account; `admin` is the server's word). A request this makes
   * full (or the bots' joining does) gets its fight made here: a party battle's lobby for its four, each with their own pass, and the
   * town's chat line naming them. The view after it.
   */
  async hiddenRoom(a: { id: string; name: string; room: string; action: RoomAction; admin: boolean; beat?: RoomBeat; limits?: RoomLimits }): Promise<RoomView> {
    countCall("hub.hidden");
    // (Its four's fight being made: wait for it, so a cancel, a leave or a look racing the start answers with your pass. Review m1.)
    const making = this.hiddenMaking.get(a.room);
    if (making) await making.catch(() => undefined);
    const now = Date.now();
    const R = this.hidden;
    let view: RoomView;
    let start: RoomStart | null = null;
    switch (a.action) {
      case "enter":
        view = R.enter(a.id, a.name, a.room, now, a.beat, a.limits);
        break;
      case "challenge":
        ({ view, start } = R.challenge(a.id, a.room, now));
        break;
      case "cancel":
        R.cancel(a.id, now);
        view = R.look(a.id, a.room, now, a.beat);
        break;
      case "leave":
        R.leave(a.id, now);
        view = R.view(a.id, a.room, now);
        break;
      case "fill":
        view = R.fill(a.id, a.room, a.admin, now);
        break;
      default:
        view = R.look(a.id, a.room, now, a.beat);
    }
    const starts = [...(start ? [start] : []), ...R.due(now)];
    for (const s of starts) await this.hiddenStart(s);
    return starts.length ? { ...R.view(a.id, a.room, Date.now()), ...(view.message ? { message: view.message } : {}) } : view;
  }

  /** One game request at a time (Eric, Nov 12): a boss battle begun elsewhere ends this account's place in any room's request. */
  async hiddenDrop(id: string): Promise<void> {
    this.hidden.drop(id, Date.now());
  }

  /** `hiddenFight`, held in `hiddenMaking` while it runs (the room's other answers wait for it). */
  private hiddenStart(s: RoomStart): Promise<void> {
    const p = this.hiddenFight(s).finally(() => {
      if (this.hiddenMaking.get(s.room) === p) this.hiddenMaking.delete(s.room);
    });
    this.hiddenMaking.set(s.room, p);
    return p;
  }

  /**
   * The room's four into the Hidden Boss's fight (hiddenRoomSettings): a party battle's lobby (lobby.ts PartyLobby, `room`: no party
   * Durable Object to tell), each person's own pass into their own seat from their own account, the bots its bot members; then the
   * line in that town's chat. Not made (five codes refused): everyone in it reads "Couldn't start the fight." Resting (a raid's kill
   * switch, or his own): no fight, and everyone reads the rest's line, so no other boss is met under his name (review m2).
   */
  private async hiddenFight(s: RoomStart): Promise<void> {
    const rest = isPaused(this.env, "raid") ? "raid" : isPaused(this.env, `boss:${HIDDEN_ROOM.boss}`) ? (`boss:${HIDDEN_ROOM.boss}` as const) : null;
    if (rest) return this.hidden.started(s, null, {}, Date.now(), pausedLine(rest));
    const now = Date.now();
    const people = s.seats.map((x, seat) => ({ ...x, seat })).filter((x) => !x.bot);
    const passes: Record<string, string> = Object.fromEntries(people.map((p) => [p.id, randomPass()]));
    const party: PartyLobby = {
      admits: Object.fromEntries(people.map((p) => [passes[p.id]!, { seat: p.seat, member: p.id, userId: p.id }])),
      size: people.length,
      bots: s.seats.length - people.length,
      leaderSeat: 0,
      startBy: now + HIDDEN_ROOM.joinWaitSec * 1000,
      seats: {},
      partyCode: "",
      startId: 1,
      room: true,
    };
    const lobbies = this.env.LOBBIES;
    const lobby = lobbies ? await openLobbyCode(async (c) => (await lobbies.get(lobbies.idFromName(c)).create(c, JSON.parse(JSON.stringify(hiddenRoomSettings())) as NonNullable<LobbyRecord["overrides"]>, undefined, undefined, party)) !== false).catch(() => null) : null;
    this.hidden.started(s, lobby, passes, Date.now());
    if (!lobby) return;
    const him = BOSS_ROSTER.find((b) => b.id === HIDDEN_ROOM.boss);
    this.townIn(s.room).fighting(people.map((p) => p.id), fightingText(s.seats.map((x) => x.name), him ? bossInText(him.name) : "the boss"), Date.now());
    await this.townAlarm();
  }

  /** A guest watching the town square (no pawn of their own): everyone there, their looks and "zzz"s, no names. */
  async townWatch(room: string): Promise<HereView> {
    countCall("hub.townWatch");
    return this.townView(room, Date.now(), null, false);
  }

  /** One line still in the town's room (a report reads what was said from here). */
  async townLine(n: number, room = TOWN_CHAT_ROOM): Promise<TownLine | null> {
    return this.townIn(room).line(n, Date.now());
  }

  /** A moderator takes a line out of the town's chat; the room as it is after it. */
  async townRemove(n: number, room = TOWN_CHAT_ROOM): Promise<{ removed: boolean; town: TownSnapshot }> {
    const now = Date.now();
    const t = this.townIn(room);
    return { removed: t.remove(n, now), town: t.snapshot(now) };
  }

  /** A drawn icon on a line still in the chat (null for any other key). */
  async chatIcon(key: string): Promise<string | null> {
    return this.chat.icon(key) ?? null;
  }

  private async saveChat() {
    const unused = this.chat.unusedIcons();
    if (unused.length) await this.ctx.storage.delete(unused.map((k) => `chat-icon:${k}`));
    await this.ctx.storage.put("chat", this.chat.saved());
  }

  /** Once a minute while anyone's around: `last_seen` to D1 in batches, and old entries forgotten. */
  async alarm() {
    const now = Date.now();
    const due = this.board.lastSeenDue(now, CAPACITY.presence.lastSeenWriteMs);
    if (due.length && this.env.DB) {
      const sql = d1Sql(this.env.DB);
      try {
        await ensureSchema(sql, this.env.DB);
        await writeLastSeen(sql, due);
        if (now - this.prunedAt > 10 * 60_000) {
          this.prunedAt = now;
          await pruneLive(sql, now);
          await pruneFriends(sql, now);
        }
      } catch (e) {
        console.log(`live hub: last_seen not written (${String(e)})`);
      }
    }
    const gone = this.board.prune(now);
    if (gone.length) await this.ctx.storage.delete(gone.map((c) => `lobby:${c}`));
    // The town's chat: what's 5 minutes old goes now; the next ring is the sooner of the presence's and the town's.
    for (const t of this.towns.values()) t.sweep(now);
    const { seen, lobbies } = this.board.size;
    const next = Math.min(seen || lobbies ? now + CAPACITY.presence.lastSeenWriteMs : Infinity, this.townNext() ?? Infinity);
    if (next !== Infinity) await this.ctx.storage.setAlarm(Math.max(next, now + 1));
  }
}

/** A pass into a fight's seat: 24 hex digits from the platform's random source. */
function randomPass(): string {
  const b = new Uint8Array(12);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}
