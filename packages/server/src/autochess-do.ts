import { DurableObject } from "cloudflare:workers";
import { SERVER_LINES } from "@chessroyale/core";
import { AC_PROTOCOL, AC_UPDATE, type AcClientMessage, type AcPlayer, type AcServerMessage } from "@chessroyale/chess/autochess";
import { d1Sql } from "./accounts.ts";
import { accountOr503, ageAnswer, isSignedIn } from "./api.ts";
import { workOutFight } from "./autochess-fight.ts";
import { AcRoom, SEATS, newAcRecord, type AcRecord, type Seat } from "./autochess-room.ts";
import { chatBlock } from "./chat-mod.ts";
import { answerPings } from "./heartbeat.ts";
import type { Env } from "./index.ts";
import { countCall } from "./ops.ts";
import { serverError } from "./problems.ts";
import { socketAllows } from "./socket-limits.ts";
import { socketRefusal, type ChatSocket } from "./typed-chat.ts";

/** What a socket carries: its player's seat, and chat's sender marks (typed-chat.ts), set as it opens and never from a message. */
interface Attached extends ChatSocket {
  seat: Seat;
  uid: string;
  /** Its app has said hello: only then is it sent the game. */
  hello?: true;
}

/**
 * One casual game of Auto Chess between two people (autochess-room.ts is its logic; docs/areas/autochess.md, "Two players"): two seats by
 * account over hibernating WebSockets, its record stored under "game" after every change, its steps timed by alarms. It works out each
 * round's fight itself, so the result is beyond either player's reach. Nothing is kept once it closes, keepMinutes after its end.
 */
export class AutoChessGame extends DurableObject<Env> {
  private room: AcRoom | null = null;
  private stored = "";
  private alarmAt: number | null = null;
  /** A fight is being worked out (in memory only: a wake after an eviction or a deploy starts it again, and it comes out the same). */
  private fighting = false;

  /** What an error in here is logged with (problems.ts guardEntries: the game's code). */
  get record(): AcRecord | null {
    return this.room?.r ?? null;
  }

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    void ctx.blockConcurrencyWhile(async () => {
      const record = await ctx.storage.get<AcRecord>("game");
      if (record) this.room = this.roomOf(record);
    });
    answerPings(ctx);
  }

  private roomOf(record: AcRecord): AcRoom {
    return new AcRoom(record, {
      now: () => Date.now(),
      random: () => crypto.getRandomValues(new Uint32Array(1))[0]!,
      connected: (s) => this.socketsOf(s).length > 0,
      send: (s, msg) => {
        for (const ws of this.socketsOf(s)) this.sendTo(ws, msg);
      },
    });
  }

  private socketsOf(s: Seat): WebSocket[] {
    return this.ctx.getWebSockets().filter((ws) => {
      const a = ws.deserializeAttachment() as Attached | null;
      // (1: open. One that is closing no longer counts.)
      return a?.seat === s && !!a.hello && ws.readyState === 1;
    });
  }

  private sendTo(ws: WebSocket, msg: AcServerMessage) {
    try {
      ws.send(JSON.stringify({ ...msg, now: Date.now() }));
    } catch {
      // Already gone.
    }
  }

  /** Stores the game if it changed, sets the alarm for whatever is next, and starts on a fight that is wanted. */
  private async keep(room: AcRoom) {
    const text = JSON.stringify(room.r);
    if (text !== this.stored) {
      this.stored = text;
      await this.ctx.storage.put("game", room.r);
      countCall("autochess.persist");
    }
    const at = room.nextAlarm;
    if (at !== this.alarmAt) {
      this.alarmAt = at;
      await this.ctx.storage.setAlarm(at);
    }
    if (room.fightWanted && !this.fighting) this.ctx.waitUntil(this.fight(room));
  }

  /** Works out the round's fight, a few moves at a time, so messages are read in between and the moves go out as they come. */
  private async fight(room: AcRoom) {
    this.fighting = true;
    try {
      const done = await workOutFight(room.r.fight!.fen, room.cfg, {
        onMoves: (moves) => room.fightMoves(moves),
        pause: () => new Promise((r) => setTimeout(r, 0)),
        cancelled: () => this.room !== room || !room.fightWanted,
      });
      if (done) room.fightDone(done.result, done.ms);
    } catch (e) {
      // (The alarm tries again: fightRetrySeconds.)
      this.failed("AutoChessGame.fight", e);
    } finally {
      this.fighting = false;
    }
    if (this.room === room && !room.fightWanted) await this.keep(room);
  }

  private failed(kind: string, e: unknown) {
    serverError(this.env, { kind, route: kind, code: this.room?.r.code ?? null }, e, (p) => this.ctx.waitUntil(p));
  }

  /** A finished game past its time closes, and its code is free again. */
  private async closeIfDue(): Promise<boolean> {
    const at = this.room?.closeAt;
    if (at == null || at > Date.now()) return false;
    await this.ctx.blockConcurrencyWhile(async () => {
      for (const ws of this.ctx.getWebSockets()) {
        this.sendTo(ws, { t: "closed" });
        try {
          ws.close(4000, "Game closed");
        } catch {
          // Already gone.
        }
      }
      this.room = null;
      this.stored = "";
      this.alarmAt = null;
      await this.ctx.storage.deleteAlarm();
      await this.ctx.storage.deleteAll();
    });
    return true;
  }

  /** The room, unless there is none or it just closed. */
  private async open(): Promise<AcRoom | null> {
    return this.room && !(await this.closeIfDue()) ? this.room : null;
  }

  /** A new game under this code between these two (false: the code is in use). */
  async create(code: string, players: Record<Seat, AcPlayer>, quick = false, invited = false): Promise<boolean> {
    if (!players?.a?.uid || !players.b?.uid || players.a.uid === players.b.uid) throw new Error("AutoChessGame.create: a seat without its player");
    if (await this.open()) return false;
    this.room = this.roomOf(newAcRecord(code, Date.now(), players, quick, invited));
    await this.keep(this.room);
    return true;
  }

  /** Whether the game is open, where it is, and whether this account plays in it (null: no such game, or it has closed). */
  async status(uid?: string): Promise<{ phase: string; yours: boolean } | null> {
    const room = await this.open();
    if (!room) return null;
    room.advance();
    return { phase: room.r.phase, yours: !!this.seatOf(room, uid) };
  }

  /** A player who canceled the search just as they were paired: they've left. */
  async abandon(uid: string): Promise<void> {
    const room = await this.open();
    const seat = room && this.seatOf(room, uid);
    if (!room || !seat) return;
    room.message(seat, { t: "leave" });
    await this.keep(room);
  }

  private seatOf(room: AcRoom, uid: string | undefined): Seat | null {
    return SEATS.find((s) => room.r.players[s].uid === uid) ?? null;
  }

  async fetch(request: Request): Promise<Response> {
    if (request.headers.get("Upgrade") !== "websocket") return new Response("Expected a WebSocket", { status: 426 });
    const account = await accountOr503(request, this.env, (p) => this.ctx.waitUntil(p));
    if (account instanceof Response) return account;
    const room = await this.open();
    if (!room) return new Response("No such game", { status: 404 });
    const seat = this.seatOf(room, account?.id);
    if (!seat) return new Response(JSON.stringify({ message: SERVER_LINES.othersGameHere }), { status: 403 });
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1]);
    const young = ageAnswer(request) === "under";
    pair[1].serializeAttachment({ seat, uid: account!.id, ...(young ? { young } : isSignedIn(account) ? { typer: true } : {}) } satisfies Attached);
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    if (!socketAllows(ws, raw, "autochess")) return;
    const attached = ws.deserializeAttachment() as Attached | null;
    let msg: AcClientMessage | null = null;
    try {
      msg = JSON.parse(typeof raw === "string" ? raw : new TextDecoder().decode(raw));
    } catch {
      return;
    }
    if (!attached || !msg || typeof msg !== "object" || typeof msg.t !== "string") return;
    // (Outside the meeting the room ignores a line, so nothing is read for it.)
    if (msg.t === "say" && this.room?.r.phase === "meet") {
      const no = await this.sayRefused(attached);
      if (no) return this.sendTo(ws, no);
    }
    const room = await this.open();
    if (!room) return;
    if (msg.t === "hello") {
      if (msg.v !== AC_PROTOCOL) return this.sendTo(ws, { t: "error", message: AC_UPDATE, reload: true });
      ws.serializeAttachment({ ...attached, hello: true } satisfies Attached);
      room.connect(attached.seat);
    } else if (attached.hello) room.message(attached.seat, msg);
    await this.keep(room);
  }

  /**
   * Why this socket's line can't go, or null: the game's chat rules (docs/areas/chat.md). A guest or a device too young sends nothing
   * (typed-chat.ts socketRefusal), and nor does an account with a chat ban (one that can't be read stops nobody, as in a 1 v 1).
   */
  private async sayRefused(a: Attached): Promise<AcServerMessage | null> {
    const now = Date.now();
    const message = socketRefusal(a);
    if (message) return { t: "sayNo", reason: "signin", retryAt: now, message };
    const block = this.env.DB ? await chatBlock(d1Sql(this.env.DB), a.uid, now).catch(() => null) : null;
    return block ? { t: "sayNo", reason: "mod", retryAt: block.until ?? now, block } : null;
  }

  async webSocketClose(ws: WebSocket) {
    try {
      ws.close();
    } catch {
      // Already closed.
    }
    const room = await this.open();
    if (!room) return;
    room.disconnect();
    await this.keep(room);
  }

  async alarm() {
    this.alarmAt = null;
    const room = await this.open();
    if (!room) return;
    room.alarm();
    await this.keep(room);
  }
}
