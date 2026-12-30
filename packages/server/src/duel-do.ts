import { DurableObject } from "cloudflare:workers";
import { answerPings } from "./heartbeat.ts";
import { CHAT_MOD, TOWN_TABLES, WATCH_REFUSED, coinsPaid, pairWinShare, SERVER_LINES } from "@chessroyale/core";
import { DUEL_PROTOCOL, DUEL_UPDATE, type Color, type DuelClientMessage, type DuelOutcome, type DuelPlayerView } from "@chessroyale/chess/duel";
import { DuelCore, RECORD_RETRY_MS, newDuelRecord, type DuelRecord } from "./duel-room.ts";
import { accountOr503, isSignedIn, signInRequired, withSecrets } from "./api.ts";
import { d1Sql, ensureSchema, ownedItems, type Sql } from "./accounts.ts";
import { readTogether } from "./reads.ts";
import { chatBlock } from "./chat-mod.ts";
import { recordDuel, recordEventGame, type FinishedDuel } from "./ranked.ts";
import type { GameReport } from "./events.ts";
import { judgeAsks, judgeRequest } from "./fairplay-duel.ts";
import { recordTestLadder, type TestLadderMark } from "./test-ladder.ts";
import { grantXp } from "./xp.ts";
import { isPaused, RESIDENTS_PAUSED, residentsRefused } from "./kill-switches.ts";
import { grantWelcomeCrate } from "./welcome.ts";
import { countCall } from "./ops.ts";
import { serverError } from "./problems.ts";
import { liveHub } from "./live-hub.ts";
import type { Env } from "./index.ts";
import { socketAllows } from "./socket-limits.ts";
import { socketChatNo, socketRefusal } from "./typed-chat.ts";

/** What a socket carries: its player's side (null: not one of the two). */
interface Attached {
  color: Color | null;
  uid?: string;
  /**
   * Chat's sender marks (typed-chat.ts `ChatSocket`), set as the socket opens and never from a message: a signed-in account (sends,
   * and types once its chat is on). Without it: sends nothing.
   */
  typer?: boolean;
  /** A resident's (residents.ts): refused while PAUSE_RESIDENTS is on. */
  resident?: boolean;
  /** Watching (`?watch=1`, the town's spectator view, Nov 27): hears the game as both players do, says nothing to it. */
  watch?: true;
  /**
   * A watcher's one hello has been answered (any message after it closes its socket: `watcherMessage`); a player's socket has said hello
   * once (Dec 3, the ranked audit's issue 5: a hello again on it is answered from the room alone, with no reads and no write).
   */
  hello?: true;
}

/**
 * One ranked 1 v 1 game (duel-room.ts is its logic; docs/areas/ranked.md): two seats by account, over hibernating
 * WebSockets, its record stored under "game" after every change and its timing on alarms. A player is known by the
 * account they're signed in with, so a reload or another device of theirs comes straight back to their seat. The
 * finished game is recorded in D1 (ranked.ts: ranks, coins, the kept game), and each player hears what it did for
 * them. It closes RANKED_1V1.resultsKeepMinutes after the end, deleting everything it stored, so its code is free again.
 */
export class DuelGame extends DurableObject<Env> {
  private record: DuelRecord | null = null;
  /** A recording of the finished game is running (in memory only: a wake after an eviction or a deploy tries again). */
  private recording = false;
  /** Chat moderation: when each side's chat ban was last read (in memory: a wake reads it again). */
  private chatChecked = new Map<Color, number>();
  /** Each side's chat reads still out (`readChat`): what it says in chat waits for them. (In memory: a wake reads again as it next chats.) */
  private chatReading = new Map<Color, Promise<void>>();
  /** Telling the town its table is free is under way (`tellTown`; in memory: a wake tries again). */
  private townTelling = false;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    void ctx.blockConcurrencyWhile(async () => {
      this.record = (await ctx.storage.get<DuelRecord>("game")) ?? null;
    });
    answerPings(ctx);
  }

  private socketsOf(c: Color): WebSocket[] {
    return this.ctx.getWebSockets().filter((ws) => (ws.deserializeAttachment() as Attached | null)?.color === c);
  }

  /** Everyone watching (the town's spectator view). */
  private watchers(): WebSocket[] {
    return this.ctx.getWebSockets().filter((ws) => (ws.deserializeAttachment() as Attached | null)?.watch === true);
  }

  private core(skip?: WebSocket): DuelCore {
    const out = (to: WebSocket[], msg: object) => {
      if (!to.length) return;
      const text = JSON.stringify({ ...msg, now: Date.now() });
      for (const ws of to) {
        if (ws === skip) continue;
        try {
          ws.send(text);
        } catch {
          // Already closed.
        }
      }
    };
    return new DuelCore(this.record!, {
      now: () => Date.now(),
      send: (c, msg) => out(this.socketsOf(c), msg),
      watch: (msg) => out(this.watchers(), msg),
      connected: (c) => this.socketsOf(c).some((ws) => ws !== skip),
    });
  }

  /**
   * Stores the record and sets the alarm for whatever's next; a finished game whose recording is due (and none of
   * ours running) starts recording. While one runs, nothing is due sooner than RECORD_RETRY_MS from now (a recording
   * still running at its retry time or at closing never spins the alarm).
   */
  private async persist(core: DuelCore) {
    const finished = this.recording ? null : core.takeFinished();
    if (finished) this.recording = true;
    this.record = core.r;
    await this.ctx.storage.put("game", this.record);
    countCall("duel.persist");
    const at = core.nextAlarm;
    if (at !== null) await this.ctx.storage.setAlarm(this.recording ? Math.max(at, Date.now() + RECORD_RETRY_MS) : at);
    else await this.ctx.storage.deleteAlarm();
    if (finished) this.ctx.waitUntil(this.recordFinished(finished));
    this.tellTown(core);
  }

  /**
   * A game found from a town's park table (the queue's `town`), now over: the town hears it (live-hub.ts townMatchOver), so its table
   * is free and the two aren't shown seated there any more (Nov 27). Once; a call that fails is tried again at the next change, and as
   * the room closes (the hub lets a match go after TOWN_TABLES.matchMaxMinutes whatever happens).
   */
  private tellTown(core: DuelCore) {
    const r = this.record;
    if (!r?.town || r.townTold || this.townTelling || !core.end || !this.env.LIVE) return;
    this.townTelling = true;
    this.ctx.waitUntil(
      liveHub(this.env as Required<Pick<Env, "LIVE">>)
        .townMatchOver(r.code)
        .then(async () => {
          if (this.record !== r) return;
          r.townTold = true;
          await this.ctx.storage.put("game", r);
        })
        .catch(() => undefined)
        .finally(() => (this.townTelling = false)),
    );
  }

  /** Runs `fn` on the room and stores it only if it changed something (a sync, or a refused move, changes nothing). */
  private async change(core: DuelCore, fn: () => void) {
    const before = JSON.stringify(core.r);
    fn();
    if (JSON.stringify(core.r) !== before || (!this.recording && core.takeFinishedDue())) await this.persist(core);
  }

  /**
   * The finished game into D1 (ranks, coins, the kept game); each player then hears what it did for them. A game on a
   * test's clock where test switches are off (an admin's on the live game) is unranked: nothing recorded, no coins.
   * A try that fails is tried again on the alarm (takeFinished), for hours (RANKED_1V1.recordRetryHours).
   */
  private async recordFinished(finished: NonNullable<ReturnType<DuelCore["takeFinished"]>>) {
    try {
      let outcomes: Record<Color, DuelOutcome> | null = null;
      if (finished.event && this.env.DB) {
        await this.recordEvent(finished as FinishedDuel & { event: NonNullable<FinishedDuel["event"]> });
        return;
      }
      if (finished.testLadder && this.env.DB) {
        await this.recordTestLadder(finished as FinishedDuel & { testLadder: TestLadderMark });
        return;
      }
      if (finished.testSeconds && this.env.TEST_SWITCHES !== "1") {
        const unranked: DuelOutcome = { change: null, coins: 0, unranked: true };
        outcomes = { w: unranked, b: unranked };
      } else if (this.env.DB) {
        const sql = d1Sql(this.env.DB);
        await ensureSchema(sql, this.env.DB);
        // (A recording that got this far before: its answer, kept, never asked of recordDuel again (its replay answers no rank-point change).)
        const kept = this.record?.ranks ?? null;
        // (Ranked's leave rules, a dodge or a leave charged once: off while PAUSE_LEAVE_PENALTIES is on.)
        outcomes = kept ?? (await recordDuel(sql, finished, finished.endedAt, { penalties: !isPaused(this.env, "leave-penalties") }));
        const played = finished.result !== "aborted";
        // (Ops' counts, /admin/ops: dodges and leaves charged.)
        if (outcomes && !kept) for (const o of [outcomes.w, outcomes.b]) if (o.conduct) countCall(`ranked.${o.conduct.kind}`);
        // XP (Nov 9; server/xp.ts): each side's moves and the game's length as this room kept them; once, keyed by the game. Its coins
        // with it (Nov 25): a grant that still fails after withXp's tries throws, and recordDuel's answer is kept on the room's record
        // (`ranks`), so the next try (the alarm: RECORD_RETRY_MS, then every recordRetrySeconds, for recordRetryHours) goes on from it:
        // ranks are never recorded twice, and each grant is keyed by the game, so a side already granted pays nothing more and answers
        // as before. The players hear their outcome once it's all in, as when recordDuel itself fails (the review's M1).
        if (outcomes && played) {
          const ranks = outcomes;
          try {
            outcomes = await withXp(sql, finished, ranks, signInRequired(await withSecrets(this.env)), isPaused(this.env, "rewards"));
          } catch (e) {
            if (this.record && !this.record.ranks) {
              this.record.ranks = ranks;
              await this.ctx.storage.put("game", this.record);
            }
            throw e;
          }
        }
        // (A finished ranked game: maybe the Welcome Crate for either player, once ever: welcome.ts.)
        if (outcomes && played) for (const uid of [finished.players.w, finished.players.b]) await grantWelcomeCrate(sql, uid, Date.now()).catch(() => false);
        // (Fair play's check: both devices score the game's positions and post their numbers; fairplay-duel.ts.)
        const judge = outcomes && played ? await judgeAsks(sql, finished).catch(() => ({ w: judgeRequest(finished.id, finished.moves) ?? undefined, b: judgeRequest(finished.id, finished.moves) ?? undefined })) : null;
        if (outcomes && judge) outcomes = { w: judge.w ? { ...outcomes.w, judge: judge.w } : outcomes.w, b: judge.b ? { ...outcomes.b, judge: judge.b } : outcomes.b };
      }
      if (!this.record) return;
      const core = this.core();
      core.recorded(outcomes);
      await this.persist(core);
    } catch (e) {
      serverError(this.env, { kind: "DuelGame.record", route: "DuelGame.record", code: this.record?.code ?? null }, e, (p) => this.ctx.waitUntil(p));
    } finally {
      this.recording = false;
    }
  }

  /**
   * A finished Weekly Cup game (Dec 3; docs/areas/events.md): kept in ranked_1v1_games with its event and no rank points (fair play's
   * checks read it: ranked.ts recordEventGame), its result told to its event (event-do.ts gameOver; first, so a round never waits on a
   * slow XP grant), then XP and play coins as any counted game, the Welcome Crate's check and fair play's devices' check. A forfeit (a
   * first move that never came) is no game: nothing kept, nothing earned, only the result told. Each part is once, keyed by the game; a
   * try that fails is tried again on the alarm (as a ranked game's recording).
   */
  private async recordEvent(f: FinishedDuel & { event: NonNullable<FinishedDuel["event"]> }) {
    const sql = d1Sql(this.env.DB!);
    await ensureSchema(sql, this.env.DB!);
    const forfeit = f.reason === "no_first_move";
    if (!forfeit) await recordEventGame(sql, f);
    if (!this.record?.eventTold) {
      if (!this.env.EVENTS) throw new Error("DuelGame: no EVENTS binding for a Weekly Cup game");
      await this.env.EVENTS.get(this.env.EVENTS.idFromName(f.event.id)).gameOver(f.event.id, eventReport(this.record!, { result: f.result, reason: f.reason, at: f.endedAt }, forfeit ? null : f.id));
      if (this.record) {
        this.record.eventTold = true;
        await this.ctx.storage.put("game", this.record);
      }
    }
    const none: DuelOutcome = { change: null, coins: 0, unranked: true };
    let outcomes: Record<Color, DuelOutcome> = { w: none, b: none };
    // (XP and coins by the usual rules, a forfeit's too: too short for any, and the end screen says so.)
    outcomes = await withXp(sql, f, outcomes, signInRequired(await withSecrets(this.env)), isPaused(this.env, "rewards"));
    if (!forfeit) {
      for (const uid of [f.players.w, f.players.b]) await grantWelcomeCrate(sql, uid, Date.now()).catch(() => false);
      const judge = await judgeAsks(sql, f).catch(() => ({ w: judgeRequest(f.id, f.moves) ?? undefined, b: judgeRequest(f.id, f.moves) ?? undefined }));
      outcomes = { w: judge.w ? { ...outcomes.w, judge: judge.w } : outcomes.w, b: judge.b ? { ...outcomes.b, judge: judge.b } : outcomes.b };
    }
    if (!this.record) return;
    const core = this.core();
    core.recorded(outcomes);
    await this.persist(core);
  }

  /**
   * A finished test-ladder game (test-ladder.ts): the tester's rank only (recordTestLadder), then the tester's XP and play coins and the
   * Welcome Crate's check as any played game; nothing for the bot's seat (no account), and no fair-play judging asked of anyone. The same
   * retries and kept answer as a ranked game's (recordFinished).
   */
  private async recordTestLadder(f: FinishedDuel & { testLadder: TestLadderMark }) {
    const sql = d1Sql(this.env.DB!);
    await ensureSchema(sql, this.env.DB!);
    const t = f.testLadder.tester;
    const kept = this.record?.ranks ?? null;
    // (Its dodge or leave stays out of ops' counts, as the game stays out of gamesPlayed: the review's 5.)
    let outcomes = kept ?? (await recordTestLadder(sql, f, f.endedAt, { penalties: !isPaused(this.env, "leave-penalties") }));
    const played = f.result !== "aborted";
    if (outcomes && played) {
      const ranks = outcomes;
      try {
        outcomes = await withXp(sql, f, ranks, signInRequired(await withSecrets(this.env)), isPaused(this.env, "rewards"), [t]);
      } catch (e) {
        if (this.record && !this.record.ranks) {
          this.record.ranks = ranks;
          await this.ctx.storage.put("game", this.record);
        }
        throw e;
      }
      await grantWelcomeCrate(sql, f.players[t], Date.now()).catch(() => false);
    }
    if (!this.record) return;
    const core = this.core();
    core.recorded(outcomes);
    await this.persist(core);
  }

  private async closeIfDue(): Promise<boolean> {
    const r = this.record;
    if (!r || r.closeAt === null || r.closeAt > Date.now() || this.recording) return false;
    // A finished game not recorded yet (D1 failing): the room stays, trying again, up to RANKED_1V1.recordRetryHours (Nov 10).
    const core = this.core();
    if (core.toRecord()) return false;
    if (core.recordGivenUp()) {
      countCall("ranked.recordLost");
      serverError(this.env, { kind: "DuelGame.recordLost", route: "DuelGame.close", code: r.code }, new Error(`closing with the game never recorded (${r.recordTries} tries)`), (p) => this.ctx.waitUntil(p));
    }
    await this.ctx.blockConcurrencyWhile(async () => {
      const text = JSON.stringify({ t: "closed", reason: "ended", now: Date.now() });
      for (const ws of this.ctx.getWebSockets()) {
        try {
          ws.send(text);
          ws.close(4000, "Game closed");
        } catch {
          // Already gone.
        }
      }
      this.record = null;
      await this.ctx.storage.deleteAlarm();
      await this.ctx.storage.deleteAll();
    });
    // (The town not told yet that the game is over (`tellTown` failing): a last try, after the close, never awaited before it (#1027's
    // review, S3: a wait on the hub between the check and the close let this code's next game be made meanwhile, and the close then
    // wiped it; and every call to a closing room waited on a hung hub).)
    if (r.town && !r.townTold && this.env.LIVE) this.ctx.waitUntil(liveHub(this.env as Required<Pick<Env, "LIVE">>).townMatchOver(r.code).catch(() => undefined));
    return true;
  }

  /**
   * A new game under this code (false: the code is in use), between these two players (White first). Both must be
   * there: a seat without a player is refused (an error, never a game nobody can open).
   */
  async create(code: string, players: Record<Color, DuelPlayerView>, opts: { testSeconds?: number | null; event?: DuelRecord["event"]; testLadder?: TestLadderMark } = {}): Promise<boolean> {
    if (!validPlayer(players?.w) || !validPlayer(players?.b) || players.w.uid === players.b.uid) throw new Error("DuelGame.create: a seat without its player");
    if (this.record && !(await this.closeIfDue())) return false;
    this.record = newDuelRecord(code, Date.now(), players, opts);
    const core = this.core();
    // (A Weekly Cup game starts as it's made: no waiting for both players, no vote. duel-room.ts startEvent.)
    if (opts.event) core.startEvent();
    await this.persist(core);
    return true;
  }

  /**
   * A Weekly Cup game's end for its event (event-do.ts asks a game that's late reporting): the report, "playing" while it's on, or null
   * (no such game here, or another event's).
   */
  async eventEnd(eventId: string, round: number, board: number): Promise<GameReport | "playing" | null> {
    const r = this.record;
    if (!r?.event || r.event.id !== eventId || r.event.round !== round || r.event.board !== board) return null;
    const core = this.core();
    core.advance();
    const end = core.end;
    if (!end) return "playing";
    return eventReport(r, end);
  }

  /** The live window's look at a Weekly Cup board (the event's featured game): its position, last move, ply and result. */
  async glance(): Promise<{ fen: string; lastMove: string | null; ply: number; result: string | null } | null> {
    const g = this.record?.game;
    if (!this.record?.event || !g) return null;
    return { fen: g.fen, lastMove: g.moves[g.moves.length - 1] ?? null, ply: g.moves.length, result: g.end && g.end.result !== "aborted" ? g.end.result : null };
  }

  /**
   * A player who pressed the queue's Cancel after they were paired (the queue's cancel answered this game): their own Abort or
   * Resign (ranked's leave rules decide what it costs: DuelCore.cancelled), except for one who never connected to it, pressed
   * the moment it was found: called off, nobody's dodge. One who is in the game now, on another device: nothing. The other player hears it at once.
   */
  async abandon(uid: string): Promise<void> {
    if (!this.record || (await this.closeIfDue())) return;
    const c = this.record.players.w.uid === uid ? "w" : this.record.players.b.uid === uid ? "b" : null;
    if (!c) return;
    const core = this.core();
    await this.change(core, () => core.cancelled(c));
  }

  /**
   * The town seated this game at a park table (matchmaker.ts seatDuel, after the hub's townMatch said so; Dec 3): it becomes a town game
   * (watchers; the town told when it ends), and the players who searched from the town (`told`, their accounts) count as told of it
   * (#1195's review, S2). False: no such game any more (the caller frees the table).
   */
  async townSeated(told: readonly string[] = []): Promise<boolean> {
    if (!this.record || (await this.closeIfDue())) return false;
    const players = this.record.players;
    const core = this.core();
    await this.change(core, () => core.townSeated((["w", "b"] as const).filter((c) => told.includes(players[c].uid))));
    return true;
  }

  /** The queue handed this player the game's code (ranked's leave rules, L1: from then a no-show is their dodge). */
  async delivered(uid: string): Promise<void> {
    if (!this.record || (await this.closeIfDue())) return;
    const c = this.record.players.w.uid === uid ? "w" : this.record.players.b.uid === uid ? "b" : null;
    if (!c || this.record.delivered?.[c]) return;
    const core = this.core();
    await this.change(core, () => core.delivered(c));
  }

  async exists(): Promise<boolean> {
    return !!this.record && !(await this.closeIfDue());
  }

  /** A chat report's lines from this game (DuelCore.typedLinesFor; read only): none once it has closed. */
  async reportLines(target: string, reporter: string, since: number): Promise<{ at: number; text: string }[]> {
    if (!this.record || (await this.closeIfDue())) return [];
    return this.core().typedLinesFor(target, reporter, since);
  }

  /** Whether the game is open, and where it is (null: no such game, or it has closed). */
  async status(): Promise<{ phase: string } | null> {
    if (!this.record || (await this.closeIfDue())) return null;
    return { phase: this.core().phase() };
  }

  async fetch(request: Request): Promise<Response> {
    if (request.headers.get("Upgrade") !== "websocket") return new Response("Expected a WebSocket", { status: 426 });
    if (!this.record || (await this.closeIfDue())) return new Response("No such game", { status: 404 });
    // Watching (the town's spectator view, Nov 27): a game found from a town's table only (its players sat down in front of everyone),
    // an account with the code (the Worker turns a guest away, S6), at most TOWN_TABLES.watchersMax at once; it hears the game as both
    // players do and nothing it sends reaches the game (webSocketMessage answers only its one hello). Refused: the socket is opened and
    // closed at once with why (#1027's review, S5: a refused upgrade says nothing, and the app tried again for as long as the game lasted).
    const account = await accountOr503(request, this.env, (p) => this.ctx.waitUntil(p));
    if (account instanceof Response) return account;
    const players = this.record.players;
    const color: Color | null = account?.id === players.w.uid ? "w" : account?.id === players.b.uid ? "b" : null;
    if (new URL(request.url).searchParams.get("watch") === "1") {
      // (A Weekly Cup game too, Dec 3: every one can be watched from its event's page.)
      if (!this.record.town && !this.record.event) return refusedSocket(WATCH_REFUSED.notAllowed, SERVER_LINES.cantWatch);
      // (Never by its own players, Dec 3: the ranked audit's issue 2, a player reading their opponent before connecting.)
      if (color) return refusedSocket(WATCH_REFUSED.notAllowed, SERVER_LINES.ownGame);
      if (this.watchers().length >= TOWN_TABLES.watchersMax) return refusedSocket(WATCH_REFUSED.full, SERVER_LINES.manyWatching);
      const pair = new WebSocketPair();
      this.ctx.acceptWebSocket(pair[1]);
      pair[1].serializeAttachment({ color: null, watch: true } satisfies Attached);
      countCall("duel.watch");
      return new Response(null, { status: 101, webSocket: pair[0] });
    }
    if (!color) return new Response(JSON.stringify({ message: SERVER_LINES.othersGameHere }), { status: 403 });
    const pair = new WebSocketPair();
    const [client, server] = [pair[0], pair[1]];
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({
      color,
      uid: account!.id,
      ...(isSignedIn(account) ? { typer: true } : {}),
      ...(account!.resident === 1 ? { resident: true } : {}),
    } satisfies Attached);
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    // Each socket's size and rate (SOCKET_LIMITS), as the lobby's (a watcher's own limit is its one short hello: watcherMessage).
    if (!socketAllows(ws, raw, "duel")) return;
    const attached = ws.deserializeAttachment() as Attached | null;
    if (attached?.watch) return this.watcherMessage(ws, attached, raw);
    if (!this.record || (await this.closeIfDue())) return;
    let msg: DuelClientMessage;
    try {
      msg = JSON.parse(typeof raw === "string" ? raw : new TextDecoder().decode(raw));
    } catch {
      return;
    }
    if (!msg || typeof msg !== "object" || typeof msg.t !== "string") return;
    const color = attached?.color;
    if (!color) return;
    // The residents' switches (PAUSE_RESIDENTS, or RESIDENTS_PLAY "0"; residents.ts): a resident's hello is refused, and any other message of theirs closes
    // their socket, a disconnect as anyone's (their clock runs on, or the abort rule applies).
    if (attached.resident && residentsRefused(this.env)) return this.refuseResident(ws, color, msg.t !== "hello");
    const sql = this.env.DB && attached.uid ? d1Sql(this.env.DB) : null;
    const now = Date.now();
    // Who may send in chat is this socket's own mark, set as it opened (typed-chat.ts socketRefusal; the review of #1228, M1 and S1): one
    // without it sends nothing, typed or a quick line, whether or not this socket said hello and whatever the same account's other
    // sockets are. Refused here, before anything is read and before the room sees it, and answered on this socket alone.
    if (msg.t === "chat") {
      const no = socketRefusal(attached);
      if (no) {
        try {
          ws.send(JSON.stringify(socketChatNo(msg.say, no, now)));
        } catch {
          // Already gone.
        }
        return;
      }
    }
    if (msg.t === "hello") {
      // An app on another protocol: it reloads to get this one (DUEL_PROTOCOL).
      if (msg.v !== DUEL_PROTOCOL) {
        try {
          ws.send(JSON.stringify({ t: "error", message: DUEL_UPDATE, reload: true, now }));
        } catch {
          // Already gone.
        }
        return;
      }
      // A hello again on a socket that said one (a flood, or an app's double send): the game as it is, from the room alone; nothing read
      // and nothing stored unless it changed, so a flood costs the other player's clock nothing to speak of (Dec 3, the ranked audit's
      // issue 5; each socket's rate and size: SOCKET_LIMITS, with #1194).
      // (The flag read again here, with no await between this check and the write below: #1195's review, S4.)
      if ((ws.deserializeAttachment() as Attached | null)?.hello) {
        if (!this.record) return;
        const core = this.core();
        let welcome: object = {};
        await this.change(core, () => (welcome = core.rewelcome(color)));
        try {
          ws.send(JSON.stringify({ ...welcome, now: Date.now() }));
        } catch {
          // Already gone.
        }
        return;
      }
      // (The socket's hello flag first, before any await (#1195's review, S4): D1's reads don't hold the object's input gate, so hellos sent
      // together all arrived before a flag set after them, each taking this path's reads, write and presence message.)
      try {
        ws.serializeAttachment({ ...attached, hello: true } satisfies Attached);
      } catch {
        // Already gone.
      }
      // The game first (Dec 30: a slow D1 kept a player out of it as their clock ran), then what their chat needs, read as they connect.
      if (!this.record) return;
      const core = this.core();
      if (attached.typer) core.chatTyping(color, false);
      core.connect(color, !sql);
      const reading = sql && this.readChat(sql, color, attached);
      await this.persist(core);
      await reading;
      return;
    }
    if (msg.t === "chat" && sql) {
      // Nothing is said in chat before their ban and switch are read: a line waits for the reads, and asks again for ones that failed.
      await this.chatSettled(color);
      if (this.record?.chat.reads?.[color] !== "done") await this.readChat(sql, color, attached);
    }
    // A chatting player's chat ban, read again at most every CHAT_MOD.recheckMs.
    const recheck = msg.t === "chat" && sql && this.record?.chat.reads?.[color] === "done" && now - (this.chatChecked.get(color) ?? -Infinity) >= CHAT_MOD.recheckMs;
    const block = recheck ? await chatBlock(sql!, attached.uid!, now).catch(() => undefined) : undefined;
    if (!this.record) return;
    const core = this.core();
    const done = this.change(core, () => {
      if (block !== undefined) {
        this.chatChecked.set(color, now);
        core.chatStanding(color, block);
      }
      core.message(color, msg);
    });
    // Chat turned on during the game (its opt-in): may they type now? The account's switch, read again unless it's known to be on. (Asked
    // before anything is waited for, so a line typed right after waits for it.)
    const reading = msg.t === "chatPrefs" && msg.typed === true && attached.typer && sql && !core.r.chat.typed?.may?.[color] ? this.readChat(sql, color, attached) : null;
    await done;
    await reading;
  }

  /** Once none of this side's chat reads is out. */
  private async chatSettled(color: Color) {
    while (this.chatReading.has(color)) await this.chatReading.get(color);
  }

  /**
   * What a side's chat needs from D1, in one trip, each failing on its own: their chat packs (shop items), any chat ban, and whether the
   * account's chat is on (only with a `typer` socket of theirs here; without one it's left as it was: the review of #1228, S1). Read as they
   * connect, never per move, and again when a read failed. Newer reads take over from older ones, whichever of their sockets asked.
   */
  private readChat(sql: Sql, color: Color, { uid, typer: own }: Attached): Promise<void> {
    const typer = own || this.socketsOf(color).some((ws) => (ws.deserializeAttachment() as Attached | null)?.typer);
    const game = this.record;
    const now = Date.now();
    const reads = readTogether(sql);
    const run: Promise<void> = Promise.all([
      ownedItems(reads, uid!).catch(() => null),
      chatBlock(reads, uid!, now).catch(() => undefined),
      typer ? reads.first<{ chat_on: number | null }>("SELECT chat_on FROM users WHERE id = ?", uid!).then((r) => r?.chat_on === 1).catch(() => undefined) : false,
    ])
      .then(async ([owned, block, chatOn]) => {
        // (The game has closed meanwhile, or a newer read is out.)
        if (!game || this.record !== game || this.chatReading.get(color) !== run) return;
        const core = this.core();
        await this.change(core, () => {
          if (typer) core.chatTyping(color, chatOn === true);
          if (owned) core.chatOwned(color, owned);
          if (block !== undefined) {
            this.chatChecked.set(color, now);
            core.chatStanding(color, block);
          }
          core.chatIn(color, block !== undefined && chatOn !== undefined);
        });
      })
      .finally(() => {
        if (this.chatReading.get(color) === run) this.chatReading.delete(color);
      });
    this.chatReading.set(color, run);
    return run;
  }

  /**
   * A watcher's message (#1027's review, S1: anyone signed in can watch a town game, so nothing a watcher sends may cost the players'
   * clocks). Its one hello is answered with the game as it is now; anything else (a second hello, anything but a hello, a message
   * longer than TOWN_TABLES.watchMessageMax, left unread) closes its socket. Its app sends nothing but that hello (NetDuel's `watch`).
   */
  private async watcherMessage(ws: WebSocket, a: Attached, raw: string | ArrayBuffer) {
    const size = typeof raw === "string" ? raw.length : raw.byteLength;
    let msg: { t?: unknown; v?: unknown } | null = null;
    if (!a.hello && size <= TOWN_TABLES.watchMessageMax) {
      try {
        msg = JSON.parse(typeof raw === "string" ? raw : new TextDecoder().decode(raw));
      } catch {
        msg = null;
      }
    }
    if (!msg || typeof msg !== "object" || msg.t !== "hello") {
      try {
        ws.close(1008, SERVER_LINES.watchingOnly);
      } catch {
        // Already gone.
      }
      return;
    }
    ws.serializeAttachment({ ...a, hello: true } satisfies Attached);
    if (!this.record || (await this.closeIfDue())) return;
    const now = Date.now();
    try {
      ws.send(JSON.stringify(msg.v !== DUEL_PROTOCOL ? { t: "error", message: DUEL_UPDATE, reload: true, now } : { ...this.core().welcomeWatcher(), now }));
    } catch {
      // Already gone.
    }
  }

  /**
   * PAUSE_RESIDENTS (residents.ts): a resident's socket is told "Residents are paused." and closed; one that had said hello
   * (`connected`) disconnects as anyone's does, unless another of its sockets is still here. Its attachment loses its side first, so
   * its close does nothing more.
   */
  private async refuseResident(ws: WebSocket, color: Color, connected: boolean) {
    try {
      ws.send(JSON.stringify({ t: "error", message: RESIDENTS_PAUSED, now: Date.now() }));
    } catch {
      // Already gone.
    }
    ws.serializeAttachment({ color: null, resident: true } satisfies Attached);
    try {
      ws.close(1008, RESIDENTS_PAUSED);
    } catch {
      // Already gone.
    }
    if (!connected || !this.record || this.socketsOf(color).some((s) => s !== ws)) return;
    const core = this.core(ws);
    await this.change(core, () => core.disconnect(color));
  }

  async webSocketClose(ws: WebSocket) {
    const color = (ws.deserializeAttachment() as Attached | null)?.color;
    if (!color || !this.record) return;
    if (this.socketsOf(color).some((s) => s !== ws)) return;
    const core = this.core(ws);
    await this.change(core, () => core.disconnect(color));
  }

  async alarm() {
    if (!this.record || (await this.closeIfDue())) return;
    const core = this.core();
    core.alarm();
    // (Always stored: the alarm is set again for whatever's next, a recording due included.)
    await this.persist(core);
  }
}

/** A WebSocket opened and closed at once with `code` and `reason`: a refusal the app can read (a refused upgrade carries no reason). */
export function refusedSocket(code: number, reason: string): Response {
  const pair = new WebSocketPair();
  pair[1].accept();
  pair[1].close(code, reason);
  return new Response(null, { status: 101, webSocket: pair[0] });
}

/** A seat's player as the queue hands it over: their account and a name. */
function validPlayer(p: DuelPlayerView | undefined): p is DuelPlayerView {
  return !!p && typeof p.uid === "string" && !!p.uid && typeof p.name === "string";
}

/** How many times withXp tries a side's grant at once before it gives the try up to the room's retry. */
const XP_TRIES = 3;

/**
 * Each side's XP for a finished ranked game (server/xp.ts): your own moves (White the odd plies, Black the even), the game's length
 * by this room's clock, a win; a resign before the minimum says so; a test's clock earns none. Its play coins are paid with it (Nov 25):
 * a grant that fails is tried again at once, XP_TRIES times in all (it's keyed by the game, so it pays once); still failing, this
 * throws, and the room tries the recording again from its kept ranks (recordFinished; the review's M1).
 */
export async function withXp(sql: ReturnType<typeof d1Sql>, f: FinishedDuel, outcomes: Record<Color, DuelOutcome>, signedInOnly: boolean, paused = false, sides: readonly Color[] = ["w", "b"]): Promise<Record<Color, DuelOutcome>> {
  const out = { ...outcomes };
  const ms = f.endedAt - f.startedAt;
  // (`sides`: whose XP; a test-ladder game's tester alone, the bot's seat having no account.)
  for (const c of sides) {
    const won = f.result === (c === "w" ? "1-0" : "0-1");
    const lost = f.result === (c === "w" ? "0-1" : "1-0");
    // (Past the pair's ranked games of the day (recordDuel's `unranked`; never a Weekly Cup game, which is unranked by its kind), the win
    // bonus grows with the game's length: RANKED_1V1.pair.fullWinMinutes, Dec 23.)
    const share = outcomes[c].unranked && !f.event ? { winShare: pairWinShare(ms) } : {};
    const grant = () =>
      grantXp(sql, f.players[c], {
        key: `duel:${f.id}`,
        facts: { ms, ...share, moves: c === "w" ? Math.ceil(f.moves.length / 2) : Math.floor(f.moves.length / 2), won, resigned: f.reason === "resign" && lost, test: !!f.testSeconds },
        signedInOnly,
        // (The game's end, never this try's time, as a room's and Squads': one that ended before the day turned counts for its own day.)
        now: f.endedAt,
        paused,
        quest: "duel",
        // (Play coins, Nov 25: a draw's bonus; a win's comes from XP's own win.)
        coin: { draw: f.result === "1/2-1/2", ...share },
      });
    let xp: Awaited<ReturnType<typeof grantXp>> = null;
    for (let i = 1; ; i++) {
      try {
        xp = await grant();
        break;
      } catch (e) {
        console.log(`xp for duel ${f.id} (${c}), try ${i} of ${XP_TRIES}: ${String(e)}`);
        if (i >= XP_TRIES) throw e;
      }
    }
    // (The game's coins are its play coins and bonus, paid with its XP (PLAY_COINS since Nov 25; ranked's own coins are gone), and a
    // coin boost's extra (Nov 26).)
    if (xp) out[c] = { ...out[c], xp, coins: coinsPaid(xp.coins) };
  }
  return out;
}

/** A Weekly Cup game's result for its event (events.ts applyResult). `gameId`: its row in ranked_1v1_games (null: a forfeit). */
function eventReport(r: DuelRecord, end: { result: string; reason: string; at: number }, gameId: string | null = end.reason === "no_first_move" ? null : r.id): GameReport {
  return {
    round: r.event!.round,
    board: r.event!.board,
    code: r.code,
    result: end.result === "aborted" ? "1/2-1/2" : (end.result as GameReport["result"]),
    reason: end.reason,
    gameId,
    endedAt: end.at,
    seen: { w: !!r.seen?.w, b: !!r.seen?.b },
  };
}
