import { DurableObject } from "cloudflare:workers";
import { answerPings } from "./heartbeat.ts";
import type { ClientMessage, LobbyCloseReason, Opening, ServerMessage } from "@chessroyale/chess";
import openings from "@chessroyale/chess/data/openings.json";
import { LobbyCore, MATCH_STARTED, atTheDoor, crowdEntrantsOf, crowdPartyFor, crowdRankedLobby, etchLobby, hostBoardOk, lobbyClosing, messageTexts, newLobbyRecord, outOfMatchSince, residentsOnly, unauditedFor, type LobbyRecord, type PartyLobby, type PendingResult, type ServerScoreRequest, type XpSpan } from "./lobby.ts";
import { DEVICE_COOKIE, SIGN_IN_TO_PLAY, accountOr503, isSignedIn, readCookie, signInRequired, withSecrets } from "./api.ts";
import { ICONS, d1Sql, ensureSchema, grantReward, isPixelIcon, ownedItems, recordResult, type ResultEtch } from "./accounts.ts";
import { partyFloorWrite, towerCrateKey } from "./tower.ts";
import { payTickets, useTowerItem } from "./tower-shop.ts";
import { bossBattleStmt, outcomeOf, type BossRecord } from "./fairplay-bosses.ts";
import { grantWelcomeCrate } from "./welcome.ts";
import { forgetLobby, recordWait, reportLobby, type LiveMode } from "./live.ts";
import type { Env } from "./index.ts";
import { countCall } from "./ops.ts";
import { liveHub } from "./live-hub.ts";
import { countRecluseNoResult, serverAllMovesAt, serverJudgeAt, serverRecheck, warmEngine } from "./engine.ts";
import { serveNodes } from "./judges.ts";
import { queueReplay, type JudgeReplay } from "./judge-replays.ts";
import { CAPACITY, CHAT_MOD, DEFAULT_SETTINGS, JUDGES, MATCH_SAVE, RECLUSE_ONLINE, SANTA_MATCH, SNOWMAN_MATCH, XP, battleCounts, crowdApart, emptyStats, gameEtchings, isTowerItem, towerPool, withResult, type ItemLook } from "@chessroyale/core";
import type { ChatBlock } from "@chessroyale/chess";
import { chatBlock } from "./chat-mod.ts";
import { BANNED_MESSAGE, banCheck, eligibleForRanked, recordFairPlay, recordJudgeStrikes } from "./fairplay.ts";
import { santaMatchId, settleSantaWin, type SantaFair } from "./santa-match.ts";
import { spendRun } from "./santa-run.ts";
import { settleSnowmanWin } from "./snowman-quest.ts";
import { skipReason } from "@chessroyale/anticheat";
import { caseMailer } from "./fairplay-mail.ts";
import { isAdmin, seenAsPlayer } from "./admin.ts";
import { isPaused, pausedBosses, RESIDENTS_PAUSED, residentsRefused } from "./kill-switches.ts";
import { countBossBattle } from "./boss-tokens.ts";
import { opKeys } from "./ledger.ts";
import { grantXp, type XpGame } from "./xp.ts";
import { hisTryOut, phase2Unvouched, type Phase2SearchRequest } from "./bosses/recluse.ts";
import { writeFight } from "./recluse-stats.ts";
import { serverError } from "./problems.ts";
import type { Sql } from "./accounts.ts";
import { readTogether } from "./reads.ts";
import { socketAllows } from "./socket-limits.ts";
import { wornLook } from "./locker.ts";
import { socketChatNo, socketRefusal } from "./typed-chat.ts";
import { modeRanksOn, modeRecordOf, modeRefusal, modeSeatOf, recordCrowdResult, sharedDeviceAccounts, type ModeSeat } from "./mode-ranks.ts";
import type { SeatAccounts } from "./party-seats.ts";

const library = openings as unknown as Opening[];

/**
 * How long a person's fair-play numbers in the Hidden Boss's phase 2 may take on fair play's instance of the engine server, all its
 * groups together (a cold instance boots in that time; a deep re-check running there finishes first). Not urgent: never his queue.
 */
const PHASE2_FAIR_MS = 60_000;

/** What one store added to fair play's picks: for each person it changed, their picks from number `from` on (everything after it replaced). */
type FairMoves = NonNullable<LobbyRecord["fair"]>;
type FairPart = Record<string, { from: number; moves: FairMoves[string] }>;
/** Each person's picks past the `stored` count. Fewer than were stored (the Hidden Boss's phase 2 taken out, noResult): cut there, none added. */
const fairPart = (fair: FairMoves, stored: ReadonlyMap<string, number>): FairPart =>
  Object.fromEntries(
    Object.entries(fair)
      .filter(([id, moves]) => moves.length !== stored.get(id))
      .map(([id, moves]) => {
        const from = Math.min(stored.get(id) ?? 0, moves.length);
        return [id, { from, moves: moves.slice(from) }];
      }),
  );
const countsOf = (fair: FairMoves) => new Map(Object.entries(fair).map(([id, moves]) => [id, moves.length]));

/**
 * One Durable Object per lobby. Holds the clock, the groups, the picks and the
 * draw; scoring comes from the host's browser. Uses WebSocket hibernation, so
 * the object can sleep between messages: state lives in storage, and timing
 * uses alarms.
 *
 * It closes itself (lobbyClosing: its results have been up long enough, it never started, or it was abandoned):
 * results are on profiles and the live line has forgotten it, anyone still connected is told and disconnected, and
 * everything it stored is deleted, which frees its code.
 */
export class Lobby extends DurableObject<Env> {
  private record: LobbyRecord | null = null;
  /** The engine server answered its wake-up ping (only then does the host skip its own re-check). */
  private engineUp = false;
  /** What this lobby last told the live line, and when (it reports changes, and at least once a minute). */
  private reported: { key: string; at: number } | null = null;
  /** Quick chat: each person's pixel icon (stored apart from the lobby record, as "icon:<player id>"). */
  private icons = new Map<string, string>();
  /**
   * Each person's last phase message (the record's `last`, re-sent on reconnect) as last stored, under its own key
   * "last" and only when one changes: it's half the stored record (with 100 people, 77 of 157 KB), and most messages
   * (a pick, a vote, a chat line) change none of it. One value, so the standings the messages share are stored once.
   */
  private lastStored = new Map<string, unknown>();
  /**
   * Matchmaking: seats promised to players on their way (until when, and whose account: one each, reserveSeats), so a surge never
   * overfills the lobby.
   */
  private reservations: { until: number; uid?: string }[] = [];
  /** A live-line report held back by the 2 s limit is on its way. */
  private reportQueued = false;
  /** Many judges: deep searches the lobby asked of the engine server, sent once the lobby is stored. */
  private serverQueue: ServerScoreRequest[] = [];
  /** The Hidden Boss's phase 2: positions to score on the engine server (every legal move), sent in the background like the judges'. */
  private phase2Queue: Phase2SearchRequest[] = [];
  /**
   * Those searches sent and not yet handled (their ids), in this object's memory: one asked before it restarted (a deploy) isn't here, so
   * the lobby knows that try of his is lost and tries again at once (LobbyIO.phase2Searching; bosses/recluse.ts lost). Dec 7.
   */
  private phase2Flying = new Set<string>();
  /**
   * Fair play: the record's `fair` (each person's picks with their signals) as last stored, by its count, and how many of each person's
   * picks that was. Each round's new picks are a value of their own ("fair:<count>", never written again), so none grows with the match
   * (Jan 2; docs/decisions/2027-01-02-lobby-save-size.md).
   */
  private fairStored = 0;
  private fairCounts = new Map<string, number>();
  /** Scoresheets: the record's `etch` (each person's counted picks) as last stored, by its count (`etchV`); stored as `fair` is. */
  private etchStored = 0;
  /** Everyone's own judged moves (the record's `moves`) as last stored, by its count (`movesV`); stored as `fair` is. */
  private movesStored = 0;
  /** Chat moderation: when each account's chat standing was last read (in memory: a wake reads it again). */
  private chatChecked = new Map<string, number>();
  /** Results being written now (writeResults), and when to try again after a failed write (0: no failure). */
  private writing: Promise<boolean> | null = null;
  private saveRetryAt = 0;
  /**
   * Every core built here, with the number of stores made before it (`stores`). A core restores its own MatchRunner from the record, so
   * one held across a wait that isn't storage (D1, KV, a fetch: other events run meanwhile, each on its own core) holds a stale board, and
   * storing it rolled the match back (the outside review of Dec 3, issue 1). persist() stores no core built before the last store.
   */
  private built = new WeakMap<LobbyCore, number>();
  private stores = 0;
  /**
   * Every player's sockets, listed once an event for what the lobby sends (searching them all for each person was 10,000 reads a message
   * in a full 50 v 50). Null: listed again at the next send, as after every new core and whenever a socket's player changes (`attach`).
   * Only for sending: who's still connected is always read from the sockets themselves (socketsOf).
   */
  private sendList: Map<string, WebSocket[]> | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    answerPings(ctx);
    ctx.blockConcurrencyWhile(async () => {
      this.record = (await ctx.storage.get<LobbyRecord>("lobby")) ?? null;
      for (const [key, icon] of await ctx.storage.list<string>({ prefix: "icon:" })) this.icons.set(key.slice(5), icon);
      // (A record from before "last" had its own key keeps its own; the next store moves it out.)
      const last = await ctx.storage.get<LobbyRecord["last"]>("last");
      if (this.record && last && !Object.keys(this.record.last ?? {}).length) {
        this.record.last = last;
        this.lastStored = new Map(Object.entries(last));
      }
      // (One value, "fair", from before Jan 2: the parts stored since go on from it.)
      const fair = (await ctx.storage.get<LobbyRecord["fair"]>("fair")) ?? {};
      for (const part of (await ctx.storage.list<FairPart>({ prefix: "fair:" })).values()) {
        for (const [id, { from, moves }] of Object.entries(part)) fair[id] = [...(fair[id] ?? []).slice(0, from), ...moves];
      }
      if (this.record && Object.keys(fair).length) {
        this.record.fair = fair;
        this.fairStored = this.record.fairV ?? 0;
        this.fairCounts = countsOf(fair);
      }
      const etch = await ctx.storage.get<LobbyRecord["etch"]>("etch");
      if (this.record && etch) {
        this.record.etch = etch;
        this.etchStored = this.record.etchV ?? 0;
      }
      const moves = await ctx.storage.get<LobbyRecord["moves"]>("moves");
      if (this.record && moves) {
        this.record.moves = moves;
        this.movesStored = this.record.movesV ?? 0;
      }
      // (A try of the Hidden Boss's was out as the object stopped (a deploy): its answer went with it, so the lobby wakes now and tries
      // again (bosses/recluse.ts hisTryOut, lost), rather than at the try's 20 s worst case. Dec 7.)
      const out = this.record && hisTryOut(this.record);
      if (out && this.record!.timer?.kind === out) {
        const now = Date.now();
        this.record!.timer.at = Math.min(this.record!.timer.at, now);
        await ctx.storage.setAlarm(now);
      }
    });
  }

  /** Whether a socket plays as an admin: as an admin's seat here was taken, whatever this device says, or as its device says for a new one. */
  private playsAs(a: { userId?: string; staff?: boolean; admin?: boolean } | null): boolean {
    const seat = a?.userId ? this.record?.humans.find((h) => this.record!.accounts?.[h.id] === a.userId) : undefined;
    return !!(a?.staff && seat ? seat : a)?.admin;
  }

  /**
   * Someone joining, from their account: their icon and the shop items they own (quick chat's packs, null: unread), and
   * the rating stored on it (`users.rating`, a raid boss's strength; null: none yet). Read once, on joining, never per
   * move, in one trip (Dec 23). The reads fail apart (but on an overload), so a failed shop read never costs the rating (the raid's boss would meet the prior).
   * Also their name (the seat's, so a name a moderator reset stays reset whatever the device sends; null: unread), any
   * chat ban (chat moderation; undefined: unread) and what they wear (their locker's, never the device's: wornLook; undefined: unread).
   */
  private async joiningProfileOf(userId: string, admin: boolean): Promise<{ name: string | null; icon: string | null; owned: string[] | null; rating: number | null; block: ChatBlock | null | undefined; chatOn: boolean; look: ItemLook | undefined }> {
    const sql = readTogether(d1Sql(this.env.DB!));
    const now = Date.now();
    const [row, owned, block, look] = await Promise.all([
      sql.first<{ name: string; icon: string; rating: number | null; chat_on: number | null }>("SELECT name, icon, rating, chat_on FROM users WHERE id = ?", userId).catch(() => null),
      ownedItems(sql, userId).catch(() => null),
      chatBlock(sql, userId, now).catch(() => undefined),
      wornLook(sql, userId, admin),
    ]);
    if (block !== undefined) this.chatChecked.set(userId, now);
    const icon = row && (isPixelIcon(row.icon) || (ICONS as readonly string[]).includes(row.icon)) ? row.icon : null;
    const rating = typeof row?.rating === "number" && Number.isFinite(row.rating) ? row.rating : null;
    return { name: typeof row?.name === "string" ? row.name : null, icon, owned, rating, block, chatOn: row?.chat_on === 1, look };
  }

  /**
   * A person's 50 v 50 record for the mode ranks (mode-ranks.ts modeRecordOf), as they take their seat: only in a public 50 v 50 while
   * the ranks are recorded (crowdRankedLobby, modeRanksOn), before its match begins (a seat taken after is unranked: none are), and only
   * on their first seat in it (their account has none kept yet).
   */
  private async readModeSeat(userId: string): Promise<ModeSeat | null> {
    const rec = this.record;
    if (!rec || rec.phase !== "lobby" || !this.env.DB || !crowdRankedLobby(rec) || !modeRanksOn(this.env, "crowd")) return null;
    if (Object.entries(rec.accounts ?? {}).some(([pid, uid]) => uid === userId && rec.modes?.[pid])) return null;
    try {
      const sql = d1Sql(this.env.DB);
      // (Who they share a device with: a read that fails leaves nobody out, and their rank counts as ever.)
      const [read, shares] = await Promise.all([modeRecordOf(sql, userId, "crowd"), sharedDeviceAccounts(sql, userId, Date.now()).catch(() => [])]);
      return read ? { ...modeSeatOf(read.record), ...(shares.length ? { shares } : {}) } : null;
    } catch (e) {
      console.log(`lobby ${rec.code}: ${userId}'s 50 v 50 record couldn't be read (${String(e)}): unranked in this match`);
      countCall("lobby.modeSeatFailed");
      return null;
    }
  }

  private core(code: string): LobbyCore {
    this.record ??= newLobbyRecord(code, Date.now());
    this.sendList = null;
    const textOf = messageTexts();
    const core = new LobbyCore(this.record, {
      now: () => Date.now(),
      serverEngine: this.engineUp,
      // (Set up here, whether or not it answered as the match began: a public match's audits are due, and one it can't make fails closed.)
      serverSetUp: !!this.env.ENGINE && this.env.ENGINE_OFF !== "1",
      icon: (playerId) => this.icons.get(playerId),
      serverScore: (req) => void this.serverQueue.push(req),
      // (Verify after, Dec 4: a check the day's budget refused goes on the residents' host's queue (judge-replays.ts), in the background;
      // a write that fails is counted, and the job's numbers have scored it either way. No database: no queue, so it fails closed.)
      ...(this.env.DB ? { replay: (r: JudgeReplay) => this.ctx.waitUntil(this.queueReplay(r)) } : {}),
      // (Only where the engine server is set up (engine.ts engineOn, as squads-do.ts checks it): with none (local runs, the e2e suite,
      // staging), phase 2 knows it has none.)
      ...(this.env.ENGINE && this.env.ENGINE_OFF !== "1" ? { phase2Search: (req: Phase2SearchRequest) => void this.phase2Queue.push(req) } : {}),
      // (Whether a search of his is still waiting here: queued for the engine server, or sent and not yet handled.)
      phase2Searching: (id) => this.phase2Flying.has(id) || this.phase2Queue.some((r) => r.id === id),
      // (The Hidden Boss's phase 2 is coming: the engine server boots during his fall and phase change, before his first search.)
      warmEngine: () => this.ctx.waitUntil(warmEngine(this.env).then((up) => void (this.engineUp = up))),
      // (His phase 2 ended with no result: the health view counts them, the review of #683, M2.)
      phase2NoResult: () => this.ctx.waitUntil(countRecluseNoResult(this.env)),
      send: (playerId, msg) => {
        const text = textOf(msg, Date.now());
        for (const ws of (this.sendList ??= this.socketsByPlayer()).get(playerId) ?? []) {
          try {
            ws.send(text);
          } catch {
            // Socket already closed.
          }
        }
      },
      // They've left the match (resigned): their sockets close (their app doesn't reconnect).
      close: (playerId) => {
        for (const ws of this.socketsOf(playerId)) {
          try {
            ws.close(4001, "Left the match");
          } catch {
            // Already gone.
          }
        }
      },
    }, library, undefined, { ...DEFAULT_SETTINGS, bossesOff: pausedBosses(this.env), ...cutsceneHold(this.env) });
    this.built.set(core, this.stores);
    return core;
  }

  /** A judges' check put on the replay queue (verify after; judge-replays.ts). Never throws: a write that fails is counted. */
  private async queueReplay(r: JudgeReplay): Promise<void> {
    try {
      const sql = d1Sql(this.env.DB!);
      await ensureSchema(sql, this.env.DB!);
      await queueReplay(sql, r, Date.now());
      countCall("judges.replayQueued");
    } catch (e) {
      console.log(`lobby ${r.match}: a judges' replay (${r.id}) couldn't be queued: ${String(e)}`);
      countCall("judges.replayLost");
    }
  }

  /** Re-checks each board's close calls on the engine server (the host's numbers stand where it can't: `failed`). */
  private async recheckOnServer(boards: Extract<ClientMessage, { t: "scores" }>["boards"], failed: (refused: boolean) => void) {
    const jobs = this.record?.scoreRequest?.jobs ?? [];
    return Promise.all(
      boards.map(async (b) => {
        const job = jobs.find((j) => j.boardId === b.boardId);
        // Only where a person picked (a group of bots affects nobody real), and scores that hold together (the lobby
        // scores any other board as nobody could).
        if (!job || !Object.values(job.humanPicks).some((m) => !!m) || !hostBoardOk(job, b)) return b;
        const picks = [...Object.values(job.humanPicks), ...Object.values(b.botPicks ?? {})];
        const t = Date.now();
        // (Sawyer's Saw Swap: the host's look past the job's moves, as the runner will take it: on the final numbers, never sent.)
        const swapped = Object.fromEntries(Object.entries(b.swapped ?? {}).filter(([m, e]) => !!job.swap && Object.hasOwn(job.swap, m) && typeof e === "number" && Number.isFinite(e) && e >= 0 && e <= 1));
        const out = await serverRecheck(this.env, job.fen, { bestMove: b.bestMove, bestExpected: b.bestExpected, expectedAfter: b.expectedAfter }, picks, DEFAULT_SETTINGS, jobs.length, job.priority, swapped, failed);
        const changed = Object.keys(out.expectedAfter).filter((m) => out.expectedAfter[m] !== b.expectedAfter[m]);
        if (changed.length) console.log(`engine re-check: ${changed.length} moves in ${Date.now() - t} ms`);
        return { ...b, ...out };
      }),
    );
  }

  /** Sockets belonging to a player (identified after "hello" via the socket's attachment). */
  private socketsOf(playerId: string): WebSocket[] {
    return this.ctx.getWebSockets().filter((ws) => (ws.deserializeAttachment() as { playerId?: string } | null)?.playerId === playerId);
  }

  private socketsByPlayer(): Map<string, WebSocket[]> {
    const by = new Map<string, WebSocket[]>();
    for (const ws of this.ctx.getWebSockets()) {
      const id = (ws.deserializeAttachment() as { playerId?: string } | null)?.playerId;
      if (!id) continue;
      const mine = by.get(id);
      if (mine) mine.push(ws);
      else by.set(id, [ws]);
    }
    return by;
  }

  /** Writes a socket's attachment: the only way here, so the list the sends use is never behind it. */
  private attach(ws: WebSocket, attachment: object) {
    ws.serializeAttachment(attachment);
    this.sendList = null;
  }

  /**
   * Results go on signed-in players' profiles (once), with the lobby's code for "See your result": everyone's when the
   * match is over, and anyone who left mid-match (resigned, or gone too long) as they leave, a loss. Queued in the record
   * (`saveQueue`, stored before anything is written) with what the room counted for each, and written by writeResults.
   */
  private queueResults(core: LobbyCore, rec: LobbyRecord) {
    if (!this.env.DB) return;
    // (A Battle Tower party's floor: each member's copy told how it ended for them, in order, beside their result: tower.ts.)
    const fight = rec.party?.tower?.fight;
    // (Each member's item that has landed, first: used from their tower_items once, whatever the floor's end. Dec 5.)
    if (fight) for (const use of core.takeItemUses()) (rec.towerQueue ??= []).push({ fight, use });
    if (fight) for (const end of core.takeTowerEnds()) (rec.towerQueue ??= []).push({ fight, end });
    const left = core.takeLeftResults();
    const over = rec.phase === "results" && !rec.resultsSaved;
    if (!left.length && !over) return;
    if (over) {
      rec.resultsSaved = true;
      // (The Hidden Boss's measuring stick: his fight's row, written beside the results: recluse-stats.ts. A row that can't be built is
      // counted and left out: it never stops the results. The review of #1414, L1.)
      try {
        const fight = core.recluseFight();
        if (fight) rec.recluseRow = fight;
      } catch (e) {
        countCall("lobby.recluseRowFailed");
        console.log(`lobby ${rec.code}: the Hidden Boss's fight row failed: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
    const at = Date.now();
    for (const r of [...left, ...(over ? core.humanResults() : [])]) {
      // (The ops page: a player whose result pays as a solo game because a job they judged went unchecked; the review of #1194, S3.)
      if (unauditedFor(rec, r.playerId)) countCall("lobby.unaudited");
      const userId = rec.accounts?.[r.playerId];
      // (Someone who deleted their account mid-match gets nothing recorded: recordFairPlay and recordResult skip them.)
      if (!userId) continue;
      (rec.saveQueue ??= []).push({
        playerId: r.playerId,
        userId,
        result: r,
        at,
        span: core.xpSpan(r.playerId) ?? { moves: 0, ms: 0 },
        // (Only a friends' lobby caps the win by opponent: lobbyXpGame.)
        opponents: rec.auto ? [] : core.xpOpponents(r.playerId),
        battle: core.bossBattleSpan(r.playerId),
        // (Play coins' 50 v 50 bonus: a place among the first of their team's scoreboard at the end; Nov 25.)
        ...(over && core.crowdTeamTop(r.playerId) ? { crowdTop: true as const } : {}),
      });
    }
  }

  /**
   * Writes the results waiting (MATCH_SAVE.perWake of them, oldest first: the next ones on a wake a second later), each taken out
   * of the record, and the record stored, only once it's written. Every write is keyed (writeResult), so a write the room stopped
   * after, before storing that it did, writes nothing twice when it's tried again. One that fails goes to the back of the queue (so
   * one that keeps failing never holds up the others), and the ops page hears of it; when none of a wake's went in (D1 down), the
   * next try is MATCH_SAVE.retrySeconds on. One at a time. True: none failed.
   */
  private writeResults(): Promise<boolean> {
    if (!this.writing) this.writing = this.writeSome().finally(() => (this.writing = null));
    return this.writing;
  }

  private async writeSome(): Promise<boolean> {
    const rec = this.record;
    if (!rec || !waitingWrites(rec) || !this.env.DB) return true;
    let written = 0;
    let failure: unknown = null;
    const take = (p: PendingResult) => {
      const i = rec.saveQueue!.indexOf(p);
      if (i >= 0) rec.saveQueue!.splice(i, 1);
    };
    try {
      const sql = d1Sql(this.env.DB);
      await ensureSchema(sql, this.env.DB);
      const env = await withSecrets(this.env);
      const how: SaveContext = {
        sql,
        mode: this.mode(),
        mail: caseMailer(env),
        signedInOnly: signInRequired(env),
        paused: isPaused(this.env, "rewards"),
        off: pausedBosses(this.env),
        testSwitches: this.env.TEST_SWITCHES === "1",
        modeRanks: modeRanksOn(this.env, "crowd"),
        penalties: !isPaused(this.env, "leave-penalties"),
      };
      // A Battle Tower party's floor's ends, first (writeTowerEnds).
      const tower = await writeTowerEnds(how, rec);
      written += tower.written;
      if (tower.failure !== null) failure = tower.failure;
      // The Hidden Boss's fight's row (writeRecluseRow).
      const fight = await writeRecluseRow(sql, rec);
      written += fight.written;
      if (fight.failure !== null) failure = fight.failure;
      for (const p of (rec.saveQueue ?? []).slice(0, MATCH_SAVE.perWake)) {
        try {
          await writeResult(how, rec, p);
          take(p);
          written++;
        } catch (e) {
          failure = e;
          p.failedAt ??= Date.now();
          take(p);
          rec.saveQueue!.push(p);
        }
      }
    } catch (e) {
      failure = e;
    }
    if (failure !== null) {
      countCall("lobby.saveFailed");
      console.log(`lobby ${rec.code}: ${rec.saveQueue?.length ?? 0} results not written yet, kept to try again (${String(failure)})`);
      serverError(this.env, { kind: "Lobby.saveResults", route: "Lobby.saveResults", code: rec.code }, failure, (p) => this.ctx.waitUntil(p));
    }
    this.saveRetryAt = failure !== null && !written ? Date.now() + MATCH_SAVE.retrySeconds * 1000 : 0;
    // (Not once the lobby has closed, or a new one has its code. A store that fails: written again next time, writing nothing more.)
    if ((written || failure !== null) && this.record === rec) await this.store(rec).catch(() => undefined);
    return failure === null;
  }

  /** Anyone connected right now: an open socket that has said hello (leaving out one that's closing). */
  private connectedNow(except?: WebSocket): boolean {
    return this.ctx.getWebSockets().some((ws) => ws !== except && !!(ws.deserializeAttachment() as { playerId?: string } | null)?.playerId);
  }

  /** `closing`: a socket that's closing (it no longer counts as someone connected). */
  private async persist(core: LobbyCore, closing?: WebSocket) {
    if (this.built.get(core) !== this.stores) {
      // A core built before the last store (held across a wait that isn't storage): its board is stale, so it's never stored. What it
      // changed in the record itself stays (the record is shared); the ops page and the problems list hear of it.
      countCall("lobby.staleCore");
      serverError(this.env, { kind: "Lobby.staleCore", route: "Lobby.persist", code: this.record?.code ?? null }, new Error("a lobby core was held across a wait that isn't storage: its board was not stored"), (p) => this.ctx.waitUntil(p));
      if (!this.record) return;
    } else this.record = core.save();
    this.built.set(core, ++this.stores);
    // Results due go in the record first, stored with it, then are written (a few at a time: writeResults).
    this.queueResults(core, this.record);
    await this.store(this.record);
    // The alarm: the match's next event, or when the lobby closes, whichever comes first; with results waiting, their next try.
    await this.armAlarm(core, closing);
    // The live line hears about it in the background (it never holds up the match).
    void this.reportLive(core).catch(() => undefined);
    // Many judges: the engine server's searches run in the background; each answer is a new event for the lobby.
    for (const req of this.serverQueue.splice(0)) this.ctx.waitUntil(this.serve(req));
    for (const req of this.phase2Queue.splice(0)) this.ctx.waitUntil(this.servePhase2(req));
    // The results, written in the background too: a slow D1 never holds up the match's next event (the review of #610, m2). The alarm
    // just armed is already their next try (a second on), which finds the write done, or still running and shares it.
    if (waitingWrites(this.record) && Date.now() >= this.saveRetryAt) this.ctx.waitUntil(this.writeResults());
  }

  /**
   * The alarm: the match's next event, or when the lobby closes, whichever comes first. Results waiting to be written: their next try
   * (a second on, or MATCH_SAVE.retrySeconds after a failure), and the closing no sooner (it waits for them: closeIfDue).
   */
  private async armAlarm(core: LobbyCore, closing?: WebSocket) {
    const rec = this.record;
    if (!rec) return;
    const close = lobbyClosing(rec, this.connectedNow(closing));
    const retry = waitingWrites(rec) ? Math.max(Date.now() + 1000, this.saveRetryAt) : null;
    const closeAt = close ? (retry !== null ? Math.max(close.at, retry) : close.at) : null;
    const times = [core.nextAlarm, closeAt, retry].filter((t): t is number => typeof t === "number");
    if (times.length) await this.ctx.storage.setAlarm(Math.min(...times));
    else await this.ctx.storage.deleteAlarm();
  }

  /**
   * One deep search for the judges (a verdict, a re-check, an audit, a check after the fact); its answer goes back to the lobby. An audit
   * on the judges' checks' own slice of the day's searches (engine.ts checksCap). Over ENGINE_SERVER.movesMax moves, in groups the
   * container takes (serverJudgeAt; the delta review 3 of #1194, M1). `rejected`: the container will never search it (its 400).
   */
  private async serve(req: ServerScoreRequest) {
    const nodes = serveNodes(req.boards);
    const t = Date.now();
    let refused = false;
    let rejected = false;
    const moves = await serverJudgeAt(this.env, req.fen, req.moves, nodes, req.audit ? "audit" : "match", () => void (refused = true), () => void (rejected = true), req.extra).catch(() => null);
    const why = refused ? "refused (the day's budget spent)" : rejected ? "rejected (the container won't search it)" : "no answer";
    console.log(`engine server for judges: ${req.id.split(":")[0]} ${moves ? `${moves.length} moves` : why} in ${Date.now() - t} ms (${new Set([...req.moves, ...(req.extra ?? [])]).size} asked)`);
    // (The ops page: a check refused for the day's budget, where an audit then fails closed; the review of #1194, S3.)
    if (refused && req.audit) countCall("judges.auditRefused");
    // (One the container will never search: none should come now its requests are split; counted so one would show.)
    if (rejected && !moves) countCall("judges.rejected");
    if (!this.record) return;
    const core = this.core(this.record.code);
    core.serverScored(req.id, moves, refused, !moves && rejected);
    await this.persist(core);
  }

  /**
   * One position of the Hidden Boss's scored on the engine server (every legal move: phase 2's, and his phase 1 move no device
   * answered); its answer goes back to the lobby. His moves (`boss`) on his own row of the day, never refused (each position counted
   * once: not `again`; the count never waited on, finished in the background: the delta review of #683, m1); a try takes at most
   * RECLUSE_ONLINE.searchMs, so none goes out while an earlier one could still be running. A person's fair-play numbers (`fair`) on
   * fair play's own instance, never in his queue; they're not urgent, so they may wait for it (PHASE2_FAIR_MS). The review of #683,
   * M1 and M2. Each of his searches is logged with its time, to measure his answers on production.
   */
  private async servePhase2(req: Phase2SearchRequest) {
    const t = Date.now();
    this.phase2Flying.add(req.id);
    try {
      const moves = await serverAllMovesAt(
        this.env,
        req.fen,
        // (His phase 2 move at his strength's nodes (RECLUSE_ONLINE.strength); the rest at groupNodes.)
        req.nodes ?? RECLUSE_ONLINE.groupNodes,
        req.fair ? { instance: "fairplay-1", withinMs: PHASE2_FAIR_MS } : { pool: req.boss ? "recluse" : req.referee ? "referee" : "match", withinMs: req.withinMs ?? RECLUSE_ONLINE.searchMs, uncounted: !!req.again, background: (p) => this.ctx.waitUntil(p) },
      ).catch(() => null);
      if (req.boss) console.log(`engine server for the Hidden Boss: ${req.id}${req.board !== undefined ? ` board ${req.board}` : ""} ${moves ? `${moves.length} moves` : "no answer"} in ${Date.now() - t} ms`);
      if (!this.record) return;
      const core = this.core(this.record.code);
      core.phase2Searched(req.id, moves);
      await this.persist(core);
    } finally {
      this.phase2Flying.delete(req.id);
    }
  }

  /**
   * Stores the record: everything but `last`, `fair`, `etch` and `moves` under "lobby", `last` under "last" when any of it changed,
   * what a round added to `fair` under a key of its own (fairPart), and `etch` (scoresheets' counted picks) under "etch" and
   * `moves` (everyone's own judged moves) under "moves" the same.
   */
  private async store(rec: LobbyRecord) {
    const { last, fair, etch, moves, ...rest } = rec;
    const entries = Object.entries(last ?? {});
    const changed = entries.length !== this.lastStored.size || entries.some(([id, msg]) => this.lastStored.get(id) !== msg);
    const fairChanged = (rec.fairV ?? 0) !== this.fairStored;
    const etchChanged = (rec.etchV ?? 0) !== this.etchStored;
    const movesChanged = !!moves && (rec.movesV ?? 0) !== this.movesStored;
    await this.ctx.storage.put({
      lobby: { ...rest, last: {} },
      ...(changed ? { last: last ?? {} } : {}),
      ...(fairChanged ? { [`fair:${String(rec.fairV).padStart(6, "0")}`]: fairPart(fair ?? {}, this.fairCounts) } : {}),
      ...(etchChanged ? { etch: etch ?? {} } : {}),
      ...(movesChanged ? { moves } : {}),
    });
    if (changed) this.lastStored = new Map(entries);
    if (fairChanged) {
      this.fairStored = rec.fairV ?? 0;
      this.fairCounts = countsOf(fair ?? {});
    }
    if (etchChanged) this.etchStored = rec.etchV ?? 0;
    if (movesChanged) this.movesStored = rec.movesV ?? 0;
    countCall(changed ? "lobby.persistWithLast" : "lobby.persist");
  }

  /**
   * The record as store() writes it under "lobby", to tell whether an event changed it: `last`, `fair`, `etch` and `moves` are compared apart, and
   * `activeAt` (when anyone last sent anything) is left out, since every message moves it. It stays current in memory and is stored
   * with the next change; the closing alarm reads it from memory and sets itself again (lobbyClosing).
   */
  private shape(rec: LobbyRecord): string {
    const { last: _last, fair: _fair, etch: _etch, moves: _moves, activeAt: _activeAt, ...rest } = rec;
    return JSON.stringify(rest);
  }

  /**
   * Whether an event left the lobby as it was stored (`before`: its shape then): the record, each phase message kept for a reconnect
   * (`last`, by identity, as store() compares it) and fair play's picks the same, and nothing waiting to go to the engine server.
   */
  private unchanged(core: LobbyCore, before: string): boolean {
    if (this.serverQueue.length || this.phase2Queue.length || this.built.get(core) !== this.stores) return false;
    const rec = core.save();
    if ((rec.fairV ?? 0) !== this.fairStored || (rec.etchV ?? 0) !== this.etchStored || (rec.movesV ?? 0) !== this.movesStored) return false;
    const last = Object.entries(rec.last ?? {});
    if (last.length !== this.lastStored.size || last.some(([id, m]) => this.lastStored.get(id) !== m)) return false;
    return this.shape(rec) === before;
  }

  /** Closes the lobby now if its time has come (its alarm hasn't run yet, or it's from before lobbies closed). */
  private async closeIfDue(): Promise<boolean> {
    if (!this.record) return false;
    const close = lobbyClosing(this.record, this.connectedNow());
    if (!close || close.at > Date.now()) return false;
    // Results not written yet (D1 failing): it stays until they are, written on its alarms, up to MATCH_SAVE.retryHours.
    if (waitingWrites(this.record) && Date.now() < close.at + MATCH_SAVE.retryHours * 3_600_000) return false;
    await this.close(close.reason);
    return true;
  }

  /**
   * Closes the lobby: results saved and the live line told first, then anyone still connected is told ("closed")
   * and disconnected, then everything stored (the lobby, the icons, the alarm) is deleted. Nothing else runs here
   * meanwhile, so a new lobby can't take the code halfway through.
   */
  private async close(reason: LobbyCloseReason) {
    await this.ctx.blockConcurrencyWhile(async () => {
      const rec = this.record;
      if (!rec) return;
      if (this.env.DB) {
        const sql = d1Sql(this.env.DB);
        try {
          await ensureSchema(sql, this.env.DB);
          // (Anyone's result not queued yet, and a last try for any waiting.)
          this.queueResults(this.core(rec.code), rec);
          if (waitingWrites(rec)) await this.writeResults();
          if (this.env.LIVE) await liveHub(this.env).forget(rec.code);
          else await forgetLobby(sql, rec.code);
        } catch (e) {
          console.log(`lobby ${rec.code}: closing without D1 (${String(e)})`);
        }
      }
      if (rec.saveQueue?.length) {
        countCall("lobby.resultsLost", rec.saveQueue.length);
        serverError(this.env, { kind: "Lobby.resultsLost", route: "Lobby.close", code: rec.code }, new Error(`closing with ${rec.saveQueue.length} results never written`), (p) => this.ctx.waitUntil(p));
      }
      this.saveRetryAt = 0;
      const text = JSON.stringify({ t: "closed", reason, now: Date.now() } as ServerMessage);
      for (const ws of this.ctx.getWebSockets()) {
        try {
          ws.send(text);
          ws.close(4000, "Match closed");
        } catch {
          // Already gone.
        }
      }
      this.record = null;
      this.icons.clear();
      this.lastStored.clear();
      this.fairStored = 0;
      this.fairCounts.clear();
      this.etchStored = 0;
      this.movesStored = 0;
      this.reservations = [];
      this.reported = null;
      await this.ctx.storage.deleteAlarm();
      await this.ctx.storage.deleteAll();
      console.log(`lobby ${rec.code} closed (${reason})`);
    });
  }

  private mode(): LiveMode {
    return this.record?.overrides?.raid ? "boss" : this.record?.overrides?.mode === "crowd" ? "crowd" : "classic";
  }

  /**
   * Tells the live line about this lobby when something it shows changed, or a minute has passed: the live hub (at
   * most every CAPACITY.presence.lobbyReportMs, the latest state following when that's up), or D1 without one.
   */
  private async reportLive(core: LobbyCore) {
    const rec = this.record;
    if (!rec || !this.env.DB) return;
    const s = core.liveSummary();
    const kind = rec.auto ? "queue" : "private";
    // (With the live hub, a matchmade match's every new position too: the home page's live window can show its board.
    // At most every 2 s.)
    const key = `${s.phase}:${s.humans}:${s.alive}${this.env.LIVE && rec.auto && s.board ? `:${s.board.ply}:${s.board.votes.length}` : ""}`;
    const now = Date.now();
    // (The typical wait under PLAY is Default's: a Bots off wait would skew it.)
    const waitDue = rec.auto?.filledAt && !rec.auto.waitSaved && !rec.auto.botsOff;
    if (!waitDue && this.reported?.key === key && (s.phase === "over" || now - this.reported.at < 60_000)) return;
    if (s.phase === "waiting" && kind === "private" && !this.reported) return;
    const gap = CAPACITY.presence.lobbyReportMs;
    if (this.env.LIVE && this.reported && now - this.reported.at < gap && s.phase !== "over" && !waitDue) {
      // Too soon after the last: the state as it is then follows (the object stays up for it).
      if (!this.reportQueued) {
        this.reportQueued = true;
        this.ctx.waitUntil(
          new Promise((r) => setTimeout(r, gap - (now - this.reported!.at))).then(() => {
            this.reportQueued = false;
            if (this.record) return this.reportLive(this.core(this.record.code)).catch(() => undefined);
          }),
        );
      }
      return;
    }
    this.reported = { key, at: now };
    countCall("live.report");
    const sql = d1Sql(this.env.DB);
    await ensureSchema(sql, this.env.DB);
    if (this.env.LIVE) await liveHub(this.env).report({ code: rec.code, mode: this.mode(), kind, ...s });
    else await reportLobby(sql, { code: rec.code, mode: this.mode(), kind, ...s }, now);
    // (Not once the lobby has closed, or a new one has its code, while the hub or D1 answered: that store would put this one back.)
    if (waitDue && rec.auto && this.record === rec) {
      rec.auto.waitSaved = true;
      await this.store(rec);
      await recordWait(sql, this.mode(), rec.auto.waiters ?? 0, rec.auto.waitMs ?? 0, now);
    }
  }

  async exists(): Promise<boolean> {
    if (!this.record || (await this.closeIfDue())) return false;
    return true;
  }

  /** A chat report's lines from this match (LobbyCore.typedLinesFor; read only, nothing stored): none once it has closed. */
  async reportLines(target: string, reporter: string, since: number): Promise<{ at: number; text: string }[]> {
    if (!this.record || (await this.closeIfDue())) return [];
    return this.core(this.record.code).typedLinesFor(target, reporter, since);
  }

  /**
   * Whether this room still holds a Battle Tower party's floor `fight` (its result written or waiting to be): false once it has closed,
   * or its code is another room's now (tower.ts settleStale lets such a floor go, free).
   */
  async holdsTowerFloor(fight: string): Promise<boolean> {
    return !!this.record && this.record.party?.tower?.fight === fight;
  }

  /**
   * Whether party `code`'s battle from its START `start` is over here (a Battle Tower party asks while its floor still shows under way: the
   * delta review of #835, finding 2): this room has closed (it never started, nobody having come), it's another battle's room now, or its
   * battle has reached its results (the call that tells the party may have failed).
   */
  async partyBattleDone(code: string, start: number): Promise<boolean> {
    if (!this.record || (await this.closeIfDue())) return true;
    const pl = this.record.party;
    return !pl || pl.partyCode !== code || pl.startId !== start || this.record.phase === "results";
  }

  /**
   * Whether this room holds a refereed match of this account's that isn't over (santa-match.ts: an account's matches at once). False
   * once it has closed or reached its results, and for another lobby that has taken the code since.
   */
  async refereeing(userId: string): Promise<boolean> {
    if (!this.record || (await this.closeIfDue())) return false;
    const pl = this.record.party;
    return !!pl?.referee && this.record.phase !== "results" && Object.values(pl.admits).some((a) => a.userId === userId);
  }

  /**
   * Where a 50 v 50 match is, for a party of its people whose leader isn't back (squads-do.ts checkGame): over, once closed, or once the
   * leader (`leader`: their account) is out of it (outOfMatchSince): the others don't wait on them for the rest of it.
   */
  async crowdState(leader?: string): Promise<{ is: "filling" | "on" | "over"; at?: number }> {
    const s = await this.status();
    if (!s || !this.record) return { is: "over" };
    const out = leader ? outOfMatchSince(this.record, leader, Date.now()) : null;
    return s.phase === "waiting" ? { is: "filling" } : s.phase === "over" ? { is: "over", ...(this.record.endedAt ? { at: this.record.endedAt } : {}) } : out !== null ? { is: "over", at: out } : { is: "on" };
  }

  /** Whether the lobby is open, and where its match is (null: no such lobby, or it has closed). */
  /** Whether it's open and where it's at; `matchmade` (PLAY's queue, not a code's lobby) and `mode` for friends' invites. */
  /** `parties` (the e2e's test hook, where the test switches are on): each 50 v 50 party's group here, by its members' accounts. */
  async status(parties = false): Promise<{ phase: "waiting" | "playing" | "over"; matchmade: boolean; mode: "crowd" | "raid" | "classic"; parties?: string[][] } | null> {
    if (!this.record || (await this.closeIfDue())) return null;
    const r = this.record;
    const o = r.overrides ?? {};
    return {
      phase: r.phase === "results" ? "over" : r.phase === "lobby" && !r.auto?.filledAt ? "waiting" : "playing",
      matchmade: !!r.auto,
      mode: o.raid ? "raid" : o.mode === "crowd" ? "crowd" : "classic",
      ...(parties ? { parties: Object.values(r.crowdParties ?? {}).map((p) => p.ids.map((id) => r.accounts?.[id] ?? id)) } : {}),
    };
  }

  /**
   * A new lobby under this code: false if the code is in use (a lobby that hasn't closed), so the caller tries
   * another. `keepMs`: how long its results stay up (playtests).
   */
  async create(
    code: string,
    overrides?: LobbyRecord["overrides"],
    auto?: { fillAt: number | null; botsOff?: boolean; reserve?: number; reserveFor?: readonly (string | null)[]; reserveMs?: number; engine?: boolean; party?: { size: number; pass: string; accounts?: SeatAccounts } },
    keepMs?: number,
    party?: PartyLobby,
  ): Promise<boolean | number> {
    if (this.record && !(await this.closeIfDue())) return false;
    this.record = newLobbyRecord(code, Date.now(), overrides, party);
    if (auto?.engine) this.record.engine = true;
    this.lastStored.clear();
    this.fairStored = 0;
    this.etchStored = 0;
    this.movesStored = 0;
    this.reservations = [];
    if (keepMs) this.record.keepMs = keepMs;
    const core = this.core(code);
    // Matchmade: it starts by itself at fillAt with bots (or when full; Bots off: see LobbyCore.setAuto).
    if (auto) core.setAuto(auto.fillAt, !!auto.botsOff);
    // (Stored with its alarm: the fill time, or when it closes if nobody ever starts it.)
    await this.persist(core);
    // Matchmaking in batches: seats for the players on their way (how many it could give), or a 50 v 50 party's, whole.
    if (auto?.party) {
      const held = core.reserveParty(auto.party.size, auto.party.pass, auto.reserveMs ?? CAPACITY.queue.reservationMs, 0, true, auto.party.accounts);
      if (held) await this.persist(core);
      // (Not held, never so in a new lobby: 0, not false, so the matchmaker doesn't take it for a code in use.)
      return held ? true : 0;
    }
    if (auto?.reserve) return this.reserveSeats(core, auto.reserve, auto.reserveMs ?? CAPACITY.queue.reservationMs, auto.reserveFor);
    return true;
  }

  /**
   * Matchmaking: a 50 v 50 party's seats, all of them under its pass (held `ms` for its members to connect), or none: false when
   * they won't fit (with the seats held for others, and every party here whole on one team: LobbyCore.reserveParty).
   */
  async reserveParty(size: number, pass: string, ms: number, accounts?: SeatAccounts): Promise<boolean> {
    if (!this.record || (await this.closeIfDue())) return false;
    const core = this.core(this.record.code);
    const now = Date.now();
    this.reservations = this.reservations.filter((r) => r.until > now);
    const held = core.reserveParty(size, pass, ms, this.reservations.length, false, accounts);
    if (held) await this.persist(core);
    return held;
  }

  /** Matchmaking: still taking players. */
  async joinable(): Promise<boolean> {
    if (!this.record || (await this.closeIfDue())) return false;
    return this.core(this.record.code).joinable();
  }

  /**
   * Matchmaking: up to `n` seats for players on their way (each held `ms` for them to connect); how many it gave.
   * None once it no longer takes players. `accounts`: each one's account, in order (reserveSeats).
   */
  async reserve(n: number, ms: number, accounts: readonly (string | null)[] = []): Promise<number> {
    if (!this.record || (await this.closeIfDue())) return 0;
    return this.reserveSeats(this.core(this.record.code), n, ms, accounts);
  }

  /**
   * Seats held for the first of `n` players on their way, in order, while there's room; how many it took (always the first ones). One
   * per account (ROADMAP, "Launch readiness" 7; PR #601's review, minor 8): a player whose account already holds one here, or a seat,
   * is taken with nothing more held, since a second tab takes over that seat. Before, an account that queued twice held two, and the
   * one never claimed kept a seat from others until it lapsed (a bot took it at the fill). `accounts[i]` null: a seat held as before.
   * None once it no longer takes players (about to fill, playing, its results up), a ticket of someone seated here included: their
   * PLAY after the match gets a new lobby (Dec 17, Neon round 1: it was taken here, holding nothing, and led them back into this one).
   */
  private reserveSeats(core: LobbyCore, n: number, ms: number, accounts: readonly (string | null)[] = []): number {
    if (!core.joinable()) return 0;
    const now = Date.now();
    this.reservations = this.reservations.filter((r) => r.until > now);
    const seated = new Set(Object.values(this.record?.accounts ?? {}));
    let room = core.seatsLeft() - this.reservations.length;
    let took = 0;
    for (; took < n; took++) {
      const uid = accounts[took] ?? null;
      if (uid && (seated.has(uid) || this.reservations.some((r) => r.uid === uid))) continue;
      if (room <= 0) break;
      room--;
      this.reservations.push({ until: now + ms, ...(uid ? { uid } : {}) });
    }
    return took;
  }

  /** Bots off → Default: this seat leaves (see LobbyCore.release); when its person first joined, or null. */
  async release(token: string): Promise<{ joinedAt: number } | null> {
    if (!this.record || (await this.closeIfDue())) return null;
    const core = this.core(this.record.code);
    const out = core.release(token);
    if (out) await this.persist(core);
    return out;
  }

  /** Someone who has already waited joins: bots fill by `at` (see LobbyCore.hurry). */
  async hurry(at: number): Promise<void> {
    if (!this.record || (await this.closeIfDue())) return;
    const core = this.core(this.record.code);
    core.hurry(at);
    await this.persist(core);
  }

  async fetch(request: Request): Promise<Response> {
    if (request.headers.get("Upgrade") !== "websocket") return new Response("Expected a WebSocket", { status: 426 });
    if (!this.record || (await this.closeIfDue())) return new Response("No such lobby", { status: 404 });
    // The player id is attached to the socket after "hello"; the account (from the session cookie) now.
    const account = await accountOr503(request, this.env, (p) => this.ctx.waitUntil(p));
    if (account instanceof Response) return account;
    // Online play needs a signed-in account (once sign-in is set up); a guest is told so on "hello". So is a player
    // banned for fair play (only someone new to this lobby: a seat already taken stays, the ban counts from the next).
    // (Where sign-in is set up a guest's socket never gets here: the guest gate refuses it first, guest-gate.ts.)
    const secrets = await withSecrets(this.env);
    // (Each await lets another event in, and one may close the lobby (`close`: the record gone): read again after each, and the socket
    // accepted only once nothing more is awaited, so a lobby that closed meanwhile answers 404 with no socket left open (the outside audit
    // of Dec 4, finding 9).)
    if (!this.record) return new Response("No such lobby", { status: 404 });
    const guest = !!this.env.DB && signInRequired(secrets) && !isSignedIn(account);
    const seated = !!account && Object.values(this.record.accounts ?? {}).includes(account.id);
    const check = !guest && !seated && !!account && !!this.env.DB ? await banCheck(d1Sql(this.env.DB), account, readCookie(request, DEVICE_COOKIE), Date.now()).catch(() => null) : null;
    if (!this.record) return new Response("No such lobby", { status: 404 });
    const banned = !!check?.banned;
    // A matchmade lobby seats newcomers from its own side of fair play's engine pool only, whoever has the code (a seat already taken stays;
    // a failed read lets them in, as a ban's does). Private lobbies and invites: anyone. The #618 review, m4.
    const pooled = account ? (check ? !!check.pooled : null) : false;
    const apart = !guest && !seated && !!this.record.auto && pooled !== null && pooled !== !!this.record.engine;
    // (Admins, ADMIN_EMAILS as for the fair-play review: the boss battle's test trigger. Not from a device that sees the game as a player:
    // its word for a seat it takes. One already taken keeps the way it was taken: playsAs, at the hello.)
    const staff = !guest && isAdmin(secrets, account);
    const admin = staff && !seenAsPlayer(request);
    // Chat's sender marks (typed-chat.ts ChatSocket), set here and never from a message: a signed-in account sends (and types once its
    // chat is on). A socket with no `typer` mark sends nothing.
    const typer = isSignedIn(account);
    // (A resident (residents.ts): its sockets are refused while PAUSE_RESIDENTS is on, and its hello never wakes the engine server.)
    const resident = account?.resident === 1;
    const pair = new WebSocketPair();
    const [client, server] = [pair[0], pair[1]];
    this.ctx.acceptWebSocket(server);
    this.attach(server, { userId: account?.id, guest, banned, ...(apart ? { apart } : {}), ...(admin ? { admin } : {}), ...(staff ? { staff } : {}), ...(typer ? { typer } : {}), ...(resident ? { resident } : {}) });
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    // Each socket's size and rate (SOCKET_LIMITS): the excess dropped unread, a socket that keeps flooding closed.
    if (!socketAllows(ws, raw, "lobby")) return;
    if (!this.record || (await this.closeIfDue())) return;
    let msg: ClientMessage;
    try {
      msg = JSON.parse(typeof raw === "string" ? raw : new TextDecoder().decode(raw));
    } catch {
      return;
    }
    if (!atTheDoor(msg)) return;
    const attached = ws.deserializeAttachment() as { playerId?: string; userId?: string; guest?: boolean; banned?: boolean; apart?: boolean; admin?: boolean; staff?: boolean; typer?: boolean; resident?: boolean } | null;
    // The residents' switches (PAUSE_RESIDENTS, or RESIDENTS_PLAY "0"; residents.ts): a resident's hello is refused, and any other message of theirs
    // closes their socket (their seat goes to a bot by LEAVING.awayMs, as anyone's who leaves).
    if (attached?.resident && residentsRefused(this.env)) return this.refuseResident(ws, attached.playerId);
    // Who may send in chat is this socket's own mark, set as it opened (typed-chat.ts socketRefusal; the review of #1228, M1 and S1): a
    // guest's socket sends nothing, typed or a quick line, whether or not it said hello and whatever the same
    // seat's other sockets are. Refused here, before anything is read and before the lobby sees it, and answered on this socket alone.
    if (msg.t === "chat") {
      const no = socketRefusal(attached);
      if (no) {
        try {
          ws.send(JSON.stringify(socketChatNo(msg.say, no, Date.now())));
        } catch {
          // Already gone.
        }
        return;
      }
    }
    // The host's scores: the engine server re-checks the close calls first (before the lobby is touched, so
    // nothing changes under it while it waits), and its numbers are the ones used. (Not those of a host told to re-check them itself.)
    let unchecked: "refused" | "silent" | null = null;
    if (msg.t === "scores" && this.engineUp && !residentsOnly(this.record!) && this.record?.scoreRequest?.key === msg.key && this.record.scoreRequest.serverRecheck && attached?.playerId === this.record.hostId && !this.record.judges?.tasks) {
      msg = { ...msg, boards: await this.recheckOnServer(msg.boards, (refused) => void (unchecked = refused ? "refused" : "silent")) };
    }
    // Who's joining (their name, icon, chat packs, stored rating, any chat ban and what they wear), read before the lobby is touched, as above.
    const readAs = this.playsAs(attached);
    const joining = msg.t === "hello" && this.env.DB && attached?.userId && !attached.guest ? await this.joiningProfileOf(attached.userId, readAs) : null;
    // The mode ranks (PR 3): their 50 v 50 record, read as they take a seat in a public 50 v 50 while the ranks are recorded (once: not
    // again when they come back to it). A read that fails leaves them out of everyone's rank in this match, theirs too (logged).
    // Someone taking a seat of their own there gets PLAY's own lock check too. A party's member had it as their party asked, so they're
    // never refused for one, however late they come.
    const rec = this.record;
    const newcomer = msg.t === "hello" && attached?.userId && !attached.guest && !attached.banned && !Object.values(rec?.accounts ?? {}).includes(attached.userId) ? attached.userId : null;
    const alone = newcomer && msg.t === "hello" && rec?.phase === "lobby" && !rec.auto?.filledAt && crowdRankedLobby(rec) && !crowdPartyFor(rec, msg.party, newcomer);
    const [modeSeat, locked] = await Promise.all([
      joining && attached?.userId ? this.readModeSeat(attached.userId) : null,
      alone ? modeRefusal(this.env, newcomer, "crowd") : null,
    ]);
    // Chat moderation: a chatting player's chat ban, read again at most every CHAT_MOD.recheckMs, as above.
    const uid = attached?.userId;
    const recheck = msg.t === "chat" && this.env.DB && uid && Date.now() - (this.chatChecked.get(uid) ?? -Infinity) >= CHAT_MOD.recheckMs;
    const block = recheck ? await chatBlock(d1Sql(this.env.DB!), uid, Date.now()).catch(() => undefined) : undefined;
    if (uid && block !== undefined) this.chatChecked.set(uid, Date.now());
    // Chat turned on during the match (its opt-in): may they type now? The account's switch, read again, as above (the outside review of
    // Dec 3, issue 1: read after the core was built, a slow read let the match go on meanwhile, and its store then rolled the board back).
    const typed = msg.t === "chatPrefs" && msg.typed === true && attached?.typer && uid && this.env.DB ? (await d1Sql(this.env.DB).first<{ chat_on: number | null }>("SELECT chat_on FROM users WHERE id = ?", uid).catch(() => null))?.chat_on === 1 : null;
    // (Closed while that was being read.)
    if (!this.record) return;
    // (What the record holds before the message, to skip the store when it changed nothing: not for a hello, which always stores.)
    const before = msg.t === "hello" ? null : this.shape(this.record);
    // Nothing from here to persist() waits on anything but storage: a core held across D1, KV or a fetch would store its stale board over
    // the match's (persist refuses one: staleCore).
    const core = this.core(this.record.code);
    // (The engine server couldn't re-check the host's close calls: this round stands on its numbers, and its own re-check starts next round.)
    if (unchecked) core.hostUnchecked(unchecked === "refused");
    if (msg.t === "hello") {
      if (attached?.guest) {
        ws.send(JSON.stringify({ t: "error", message: SIGN_IN_TO_PLAY, now: Date.now() }));
        ws.close(1008, "Sign in to play online");
        return;
      }
      if (attached?.banned) {
        ws.send(JSON.stringify({ t: "error", message: BANNED_MESSAGE, banned: true, now: Date.now() }));
        ws.close(1008, "Banned");
        return;
      }
      // (The other side of the engine pool: told what anyone is told once a match has begun. Not a 50 v 50 party's member with
      // its pass, which is for its members' accounts: one pooled member takes the whole party to the pool's queue, so the server sent them
      // here. The fix round of #747, H1. Then a lock: `locked`, read above.)
      const no = attached?.apart && !core.crowdPassOpen(msg.party, attached.userId) ? MATCH_STARTED : locked?.message;
      if (no) {
        ws.send(JSON.stringify({ t: "error", message: no, now: Date.now() }));
        ws.close(1008, no.slice(0, 100));
        return;
      }
      const before = this.record.humans.length;
      // Practice mode (unlimited power-ups) is for testers only (an admin, or a test server: Eric, Oct 15). A player's
      // request is ignored, so nobody plays a ranked or fair-played match with the engine's moves on tap.
      // (Asked again now: another device of theirs may have taken the seat while the profile was read. Its look then stands, unread here.)
      const admin = this.playsAs(attached);
      if (joining && admin !== readAs) joining.look = undefined;
      const practice = !!msg.practice && (this.env.TEST_SWITCHES === "1" || admin);
      // Their rating is the one stored on their account, never the app's word: a low one claimed would meet a weaker raid
      // boss. None yet, or no account: null, the prior (docs/decisions/2026-10-16-server-side-rating.md). A resident's seat is marked
      // from its session as it's taken (residents.ts): the host rule passes over it while a real person is here, and a lobby of
      // residents alone never asks the engine server (lobby.ts). What they wear is their locker's, never the app's word (`msg.look`, a
      // modified app's, would show everyone an item it doesn't own: audit job D, Dec 6); none read leaves a held seat's look as it was.
      const result = core.connect(msg.token, joining?.name ?? msg.name, msg.device, practice, joining?.rating ?? null, joining?.look, attached?.userId, typeof msg.lastBoss === "string" ? msg.lastBoss : null, typeof msg.evalBar === "boolean" ? msg.evalBar : null, admin || this.env.MAIA_TEST === "1", { pass: msg.party, seat: msg.seat }, msg.seeded === true, !!attached?.resident, msg.steps === true, msg.firstGames === true, msg.awake === true, !!attached?.staff);
      // A new player took a seat: the one held for their account, else the oldest held for the players on their way. (A party's member
      // had their own.) Their account's hold goes once they're seated anyway (a second tab: reserveSeats held nothing more for it).
      if (result.ok && !core.inCrowdParty(result.playerId)) {
        const mine = attached?.userId ? this.reservations.findIndex((r) => r.uid === attached.userId) : -1;
        if (mine >= 0) this.reservations.splice(mine, 1);
        else if (this.record.humans.length > before) this.reservations.shift();
      }
      if (!result.ok) {
        ws.send(JSON.stringify({ t: "error", message: result.message, ...("ended" in result ? { ended: true } : {}), ...("left" in result ? { left: result.left } : {}), now: Date.now() }));
        ws.close(1008, result.message);
        return;
      }
      // Someone took their seat: wake the engine server so it's up by the first re-check. Only now, past the guest, ban and seat checks
      // (the outside review of Dec 3: a signed-out socket's hellos in a loop kept the container up). (Not for a resident: a lobby of
      // residents alone never asks it, lobby.ts residentsOnly; a real person's hello wakes it.)
      if (!attached?.resident) this.ctx.waitUntil(warmEngine(this.env).then((up) => void (this.engineUp = up)));
      this.attach(ws, { playerId: result.playerId, userId: attached?.userId, ...(admin ? { admin: true } : {}), ...(attached?.staff ? { staff: true } : {}), ...(attached?.typer ? { typer: true } : {}), ...(attached?.resident ? { resident: true } : {}) });
      core.keepModeSeat(result.playerId, modeSeat);
      // (Is the account's chat on: read from a `typer` socket only. Another socket's hello leaves it as it was: the review of
      // #1228, S1.)
      if (attached?.typer) core.chatTyping(result.playerId, !!joining?.chatOn);
      if (joining) {
        if (joining.owned) core.chatOwned(result.playerId, joining.owned);
        if (joining.block !== undefined) core.chatStanding(attached!.userId!, joining.block);
        if (joining.icon && this.icons.get(result.playerId) !== joining.icon) {
          this.icons.set(result.playerId, joining.icon);
          await this.ctx.storage.put(`icon:${result.playerId}`, joining.icon);
        }
      }
      // connect() sent the welcome before the socket was attached; send it again now it can be found.
      core.resendTo(result.playerId);
      await this.persist(core);
      return;
    }
    const playerId = attached?.playerId;
    if (!playerId) return;
    if (uid && block !== undefined) core.chatStanding(uid, block);
    if (typed !== null) core.chatTyping(playerId, typed);
    if (msg.t === "ultimate") core.ultimateTrigger(playerId, !!attached?.admin);
    else if (msg.t === "winForm") core.winFormTrigger(playerId, !!attached?.admin);
    else core.message(playerId, msg);
    // A message that changed nothing (one the lobby has no use for, a pick for a round gone by) stores nothing, as DuelGame.change
    // (the outside review of Dec 3, issue 4: each one wrote the whole record).
    if (before === null || !this.unchanged(core, before)) await this.persist(core);
    await this.tellParty(core);
  }

  /**
   * A Boss Battle party's battle tells its party: an AFK kick (out of the party too), and, once, that the battle is over
   * (its passes go, so a later kick at the stage revokes nothing here). boss-party.ts.
   */
  private async tellParty(core: LobbyCore) {
    const kicks = core.takePartyKicks();
    const over = core.takePartyOver();
    if (!kicks && !over) return;
    await this.persist(core);
    const code = (kicks ?? over)!.party;
    const party = this.env.PARTIES.get(this.env.PARTIES.idFromName(code));
    for (const m of kicks?.members ?? []) await party.kickMember(m).catch((e: unknown) => console.log(`party ${code}: kick ${m}: ${String(e)}`));
    if (over) await party.battleOver(over.start).catch((e: unknown) => console.log(`party ${code}: battle over: ${String(e)}`));
  }

  /**
   * Its party kicked `member` at the stage after START `start`: their pass no longer gets in (and they're out if in).
   * For another party's or another START's battle (a reused code), or one that's over: nothing.
   */
  async revokePartyMember(member: string, party?: { code: string; start: number }): Promise<void> {
    if (!this.record || (await this.closeIfDue())) return;
    const core = this.core(this.record.code);
    core.revokePartyMember(member, party);
    await this.persist(core);
    await this.tellParty(core);
  }

  /**
   * PAUSE_RESIDENTS (residents.ts): a resident's socket is told "Residents are paused." and closed. Seated, it leaves its seat as a
   * disconnect does (bots take it by LEAVING.awayMs); its attachment loses the seat first, so its close does nothing more.
   */
  private async refuseResident(ws: WebSocket, playerId: string | undefined) {
    try {
      ws.send(JSON.stringify({ t: "error", message: RESIDENTS_PAUSED, now: Date.now() }));
    } catch {
      // Socket already closed.
    }
    this.attach(ws, { resident: true });
    try {
      ws.close(1008, RESIDENTS_PAUSED);
    } catch {
      // Already gone.
    }
    if (!playerId || !this.record || this.socketsOf(playerId).some((s) => s !== ws)) return;
    const core = this.core(this.record.code);
    core.disconnect(playerId);
    await this.persist(core, ws);
  }

  async webSocketClose(ws: WebSocket) {
    const playerId = (ws.deserializeAttachment() as { playerId?: string } | null)?.playerId;
    if (!playerId || !this.record) return;
    const others = this.socketsOf(playerId).filter((s) => s !== ws);
    if (others.length) return;
    const core = this.core(this.record.code);
    core.disconnect(playerId);
    await this.persist(core, ws);
  }

  async alarm() {
    if (!this.record || (await this.closeIfDue())) return;
    const core = this.core(this.record.code);
    core.alarm();
    await this.persist(core);
    await this.tellParty(core);
  }
}

/**
 * One player's XP game for a match room's match (server/xp.ts): their moves and time as the room counted them (`span`: xpSpan); a
 * win is 1st in Classic, their team's (or the crowd's against the boss) otherwise; nothing for leaving (abandoned), practice or a
 * lobby a test switch made (except ?xpgame=MINUTES: that long, with enough moves). Cut from a 50 v 50 counts as finishing it for someone
 * who answered at least half of the turns they had (core gameXp, Dec 30). A friends' lobby (not matchmade) pays the win
 * once an XP day per set of opponents (`opponents`: player ids, xpOpponents; only those with accounts count). A match where one
 * device's word stood alone (`unvouched`) pays as a solo game, and so does a judge's whose job went unchecked (unauditedFor). A Boss
 * Battle party's, a tower party floor's, the Hidden Boss's room's and a one-person raid's pay by SOLO_PAY too (soloPayRoom: coins only from the day's SOLO_PAY.coinsPerDay, its
 * levels wait). Keyed by the match (its code and start).
 */
export function lobbyXpGame(
  rec: LobbyRecord,
  r: { playerId: string; placement: number; teamWon: boolean | null; abandoned?: true },
  userId: string,
  span: XpSpan,
  mode: string,
  opponents: readonly string[],
  signedInOnly: boolean,
  now: number,
): XpGame {
  const o = rec.overrides ?? {};
  const left = rec.left?.find((l) => l.id === r.playerId);
  const practice = !!(rec.humans.find((h) => h.id === r.playerId)?.practice || left?.practice);
  const forced = typeof o.xpGame === "number" ? o.xpGame : null;
  const vs = rec.auto ? null : { vs: [...new Set(opponents.flatMap((id) => (rec.accounts?.[id] && rec.accounts[id] !== userId ? [rec.accounts[id]!] : [])))] };
  return {
    key: `lobby:${rec.code}:${rec.startedAt ?? rec.createdAt}`,
    facts: {
      ms: forced !== null ? forced * 60_000 : span.ms,
      moves: forced !== null ? Math.max(span.moves, XP.minMoves) : span.moves,
      ...(span.cutTurns !== undefined ? { cutTurns: span.cutTurns } : {}),
      ...(span.pastMin ? { pastMin: true } : {}),
      won: mode === "classic" ? r.placement === 1 : r.teamWon === true,
      resigned: left?.how === "resigned",
      abandoned: !!r.abandoned,
      test: forced === null && (!!o.tested || practice),
    },
    // (One device's word stood alone somewhere in the match (LobbyRecord.unvouched): it pays as a solo game does, under solo's
    // daily caps on wins and minutes; the outside review of Nov 10, finding 5. Or a job they judged that the engine server couldn't check
    // (unauditedFor: it fails closed for its judges; the review of #1194, S3, and its delta review, S1). Or a move of the Hidden Boss's in
    // a phase 2 they played a board of: phase2Unvouched, theirs alone; the review of #677, M2.)
    cap: rec.unvouched || unauditedFor(rec, r.playerId) || phase2Unvouched(rec, r.playerId) ? "solo" : vs,
    // (A room with nobody to check the boss, ever: a Boss Battle party, a tower party's floor, the Hidden Boss's room, a raid with one
    // person in it. SOLO_PAY, the director's call 1 on Eric's option 2, Dec 3, and the outside audit of Dec 4: the same farm as a device's
    // result with a second account.)
    ...(soloPayRoom(rec) ? { soloPay: soloPayRoom(rec)! } : {}),
    ...(rec.party?.referee ? { refereed: true } : {}),
    signedInOnly,
    now,
    // (Quests, phase 3: a raid is "boss", Crowd "crowd" (50 v 50), the rest "classic". A Battle Tower party's floor "tower": never the
    // boss quests, as a solo floor's (Eric, Nov 20).)
    quest: o.towerFloor ? "tower" : mode === "boss" ? "boss" : mode === "crowd" ? "crowd" : "classic",
  };
}

/**
 * A room whose pay rests on one device's word with nobody who could ever check the boss (SOLO_PAY; the director's call 1 on Eric's option
 * 2, Dec 3): a Boss Battle party (`party`: only its friends, and no checker is drawn from a party), a Battle Tower party's floor
 * (`tower`) and the Hidden Boss's room (`room`: his first phase; a refereed match's too, Santa's or the Abominable
 * Snowman's, played alone), and a boss raid everyone who took a seat in is one person (`alone`: one
 * account, or one device for a guest; bots beside them). The tower's floors and his room were left out on Dec 3 because our server was to
 * play their bosses (the design's PR 3); until it does, their bosses' moves are the host's alone, the same farm as a Boss Battle party's
 * (the outside audit of Dec 4, finding 1). Its results pay coins only from the day's SOLO_PAY.coinsPerDay and drop no boss token, and the levels they reach wait (xp.ts
 * grantXp). Keyed to the room's kind, never to `unvouched` in general: an honest room that lost its checker to a blip keeps XP's "solo"
 * cap. A seat that left before move 1 (`early`) doesn't count, as in `ranked()`: it never checked a boss move, so a second account that
 * resigns at the start can't make a raid two people's (the review of #1204, S1). One that leaves after move 1 still counts: it looks the
 * same as an honest checker who dropped. Null: neither.
 */
export function soloPayRoom(rec: LobbyRecord): "party" | "alone" | "room" | "tower" | null {
  if (rec.party) return rec.party.room || rec.party.referee ? "room" : rec.party.tower ? "tower" : "party";
  if (!rec.overrides?.raid) return null;
  const sat = [...rec.humans.map((h) => h.id), ...(rec.left ?? []).filter((l) => l.how !== "early").map((l) => l.id)];
  const owners = new Set(sat.map((id) => rec.accounts?.[id] ?? id));
  return owners.size <= 1 ? "alone" : null;
}

/**
 * Scoresheets (Dec 17; docs/areas/scoresheets.md): one person's counts for a lobby's match, or undefined when it doesn't count: a lobby
 * that may count (lobby.ts etchLobby: matchmade, no party, no test switch), not resting on one device's word (`unvouched`), with another
 * account in it (a person alone with bots, a raid on your own: soloPayRoom's rule), and no result for nobody (the Hidden Boss's phase 2).
 * Their picks the crowd played (LobbyRecord.etch), their win (their team's, or Classic's first place, as lobbyXpGame's: a draw has none), and a raid
 * won is a boss beaten too. Keyed by the lobby and when it was made, as its results.
 */
export function lobbyEtch(rec: LobbyRecord, p: Pick<PendingResult, "playerId" | "result">): ResultEtch | undefined {
  if (!etchLobby(rec) || rec.unvouched || p.result.noResult || soloPayRoom(rec)) return undefined;
  const sat = [...rec.humans.map((h) => h.id), ...(rec.left ?? []).filter((l) => l.how !== "early").map((l) => l.id)];
  if (new Set(sat.map((id) => rec.accounts?.[id] ?? id)).size < 2) return undefined;
  const classic = rec.overrides?.mode !== "crowd" && !rec.overrides?.raid;
  const won = !p.result.abandoned && (classic ? p.result.placement === 1 : p.result.teamWon === true);
  const counts = gameEtchings(withResult(rec.etch?.[p.playerId] ?? emptyStats(), { won, bossBeaten: won && !!rec.overrides?.raid }));
  return Object.keys(counts).length ? { game: `${rec.code}:${rec.createdAt}`, counts } : undefined;
}

/** What writing a lobby's results needs besides the record (Lobby.writeSome). */
export interface SaveContext {
  sql: Sql;
  mode: LiveMode;
  mail: ReturnType<typeof caseMailer>;
  signedInOnly: boolean;
  /** The kill switches PAUSE_REWARDS and the bosses resting. */
  paused: boolean;
  off: ReturnType<typeof pausedBosses>;
  /** TEST_SWITCHES is "1" here: the tower's pool meets a boss of his own floors as an admin would (core towerPool's `unfinished`). */
  testSwitches?: boolean;
  /** The 50 v 50 rank is recorded now (mode-ranks.ts modeRanksOn: MODE_RANKS_LIVE or a test server, and not PAUSE_MODE_RANKS). */
  modeRanks?: boolean;
  /** Ranked's leave rules apply (not PAUSE_LEAVE_PENALTIES): a ranked 50 v 50 leaver's fee and mark. */
  penalties?: boolean;
}

/**
 * One player's result, written (the outside review of Nov 10, finding 9): fair play first (its signals and their level, which may put
 * them in review), then their XP, then the result row with its rating (one batch), the Welcome Crate and a boss battle's token.
 * Every write is keyed to this lobby (its code and creation), so writing it again (a retry, a restart) adds nothing: fair play's row
 * and the result once per lobby (`since`), XP and rewards by their ledger keys. A failure throws (the caller keeps it to try again),
 * except that fair play, XP, the Welcome Crate and the token stop holding the result up MATCH_SAVE.strictMinutes after its first failed
 * try (then logged): a lasting bug in one of them never costs the result, and a minute or two of D1 trouble never costs them.
 */
/**
 * A Battle Tower party floor's ends still to write (`towerQueue`), each taken out once written (written again, it changes nothing: tower.ts
 * partyFloorWrite). Each member has at most one end a floor (LobbyCore.takeTowerEnds' `told`), so one that fails is passed over, not
 * waited for: it's tried again on the next wake, and the others are written now (the review of #835, finding 7). A crate floor's crate
 * failing holds its end up for MATCH_SAVE.strictMinutes after its first failed try, as writeResult's rewards: then the floor is written
 * without its crate (logged), so a lasting fault in the ledger never costs the party's floor. `crate`: the grant (tests stand one in).
 */
export async function writeTowerEnds(
  c: Pick<SaveContext, "sql" | "paused" | "off" | "testSwitches"> & { signedInOnly?: boolean },
  rec: LobbyRecord,
  now = Date.now(),
  crate: (sql: Sql, uid: string, floor: number) => Promise<unknown> = (sql, uid, floor) => grantReward(sql, uid, 0, 1, towerCrateKey(floor), now),
): Promise<{ written: number; failure: unknown }> {
  let written = 0;
  let failure: unknown = null;
  // (A member's item uses still unwritten after this pass's try, by floor and account: their end waits for them (the delta review of #1316,
  // n1: a guest's end lets them sell, so it never goes before a use of theirs), for MATCH_SAVE.strictMinutes after the use first failed.)
  const usesOwed = new Map<string, number>();
  for (const t of (rec.towerQueue ?? []).slice()) {
    const lenient = t.failedAt !== undefined && now - t.failedAt >= MATCH_SAVE.strictMinutes * 60_000;
    const owed = "end" in t ? usesOwed.get(`${t.fight}:${t.end.uid}`) : undefined;
    if (owed !== undefined && now - owed < MATCH_SAVE.strictMinutes * 60_000) continue;
    const pay = (uid: string, floor: number) =>
      crate(c.sql, uid, floor).catch((e: unknown) => {
        if (!lenient) throw e;
        console.log(`towerCrate for ${rec.code}: floor ${floor} written without its crate (${String(e)})`);
        countCall("lobby.towerCrateFailed");
      });
    // (A won floor's tickets (Dec 5), as its crate: held up by a failure for MATCH_SAVE.strictMinutes, then the floor written without them.)
    const tickets = (uid: string, fight: string, floor: number, best?: number, stack?: number[], won?: boolean) =>
      payTickets(c.sql, uid, { fight, floor, now, best, stack, won, ...(c.signedInOnly ? { signedInOnly: true } : {}) }).catch((e: unknown) => {
        if (!lenient) throw e;
        console.log(`towerTickets for ${rec.code}: floor ${floor} written without its tickets (${String(e)})`);
        countCall("lobby.towerTicketsFailed");
      });
    try {
      // (A member's item that landed (Dec 5): used from their tower_items, once by the floor's id; none held, nothing.)
      if ("use" in t) {
        if (isTowerItem(t.use.item)) await useTowerItem(c.sql, t.use.uid, t.fight, t.use.item, now);
      } else await partyFloorWrite(c.sql, now, t.fight, t.end, { pool: towerPool(c.off, undefined, { unfinished: !!c.testSwitches }), ...(c.paused ? {} : { crate: pay }), tickets });
      rec.towerQueue!.splice(rec.towerQueue!.indexOf(t), 1);
      written++;
    } catch (e) {
      failure = e;
      t.failedAt ??= now;
      if ("use" in t) usesOwed.set(`${t.fight}:${t.use.uid}`, Math.min(t.failedAt, usesOwed.get(`${t.fight}:${t.use.uid}`) ?? Infinity));
    }
  }
  return { written, failure };
}

/** Results (and a Battle Tower party floor's ends) still to write. */
const waitingWrites = (rec: LobbyRecord): number => (rec.saveQueue?.length ?? 0) + (rec.towerQueue?.length ?? 0) + (rec.recluseRow ? 1 : 0);

/**
 * The Hidden Boss's fight's row waiting in the record (recluse-stats.ts), written (keyed: a retry adds nothing) and taken out once it's
 * in. Numbers for tuning him, nobody's result: one still failing MATCH_SAVE.strictMinutes after its first failed try is dropped, logged
 * and counted for the ops page, so a lasting bug in it never holds the lobby open (its failures before that are the wake's, tried again).
 */
export async function writeRecluseRow(sql: Sql, rec: LobbyRecord, now = Date.now()): Promise<{ written: number; failure: unknown }> {
  const row = rec.recluseRow;
  if (!row) return { written: 0, failure: null };
  try {
    const { failedAt: _failed, ...fight } = row;
    await writeFight(sql, fight);
    rec.recluseRow = undefined;
    return { written: 1, failure: null };
  } catch (e) {
    row.failedAt ??= now;
    if (now - row.failedAt < MATCH_SAVE.strictMinutes * 60_000) return { written: 0, failure: e };
    rec.recluseRow = undefined;
    countCall("lobby.recluseRowDropped");
    console.log(`lobby ${rec.code}: the Hidden Boss's fight ${row.id} not written, dropped after ${MATCH_SAVE.strictMinutes} minutes (${String(e)})`);
    return { written: 0, failure: null };
  }
}

export async function writeResult(c: SaveContext, rec: LobbyRecord, p: PendingResult): Promise<void> {
  const since = rec.createdAt;
  const lenient = p.failedAt !== undefined && Date.now() - p.failedAt >= MATCH_SAVE.strictMinutes * 60_000;
  const soft = <T>(what: string, run: Promise<T>, fallback: T): Promise<T> =>
    run.catch((e: unknown) => {
      if (!lenient) throw e;
      console.log(`${what} for ${rec.code}: ${String(e)}`);
      countCall(`lobby.${what}Failed`);
      return fallback;
    });
  // (A match that rested on one device's word (unvouched) builds no fair-play case: its numbers are that device's alone.)
  const moves = rec.unvouched ? [] : (rec.fair?.[p.playerId] ?? []);
  // (Its record is kept for Santa's prize, below: "failed" when the check couldn't run, so a crate is never granted on trust.)
  const fair: SantaFair = moves.length ? ((await soft("fairPlay", recordFairPlay(c.sql, p.userId, { lobby: rec.code, mode: c.mode, moves, since }, p.at, c.mail), null)) ?? "failed") : "none";
  // Their strikes as a judge (a failed audit, an answer alone far off the engine server's, …) on their fair-play record: a watch case
  // (the outside review of Dec 3, issue 3). Once per match.
  // (And, as a host passed over for scores that didn't hold together, those rounds: LobbyRecord.hostFaults, JUDGES.hostFaultRounds.)
  const faults = rec.hostFaults?.[p.playerId] ?? [];
  const strikes = [...(rec.judges?.devices[p.playerId]?.why ?? []), ...(faults.length >= JUDGES.hostFaultRounds ? faults : [])];
  if (strikes.length) await soft("judgeStrikes", recordJudgeStrikes(c.sql, p.userId, `${rec.code}:${since}`, strikes, p.at), undefined);
  // (No result (the Hidden Boss's phase 2 couldn't go on: his move never came from the engine server): fair play from before it, and
  // nothing else: no XP, no result row (no win or loss, no rank), no Welcome Crate, no token. Eric, Nov 13: "nothing counts".)
  if (p.result.noResult) return;
  // (A player in review, or banned, has their results held off ranking until they're cleared.)
  const held = !(await eligibleForRanked(c.sql, p.userId));
  // XP (Nov 9): decided from this room's own count and clock, granted once (keyed by this match), kept on the result row for the result
  // screen to ask for (server/xp.ts).
  // (Play coins (Nov 25) are paid with it, in the same batch: the 50 v 50 top places' bonus as the room saw it at the end.)
  const xp = await soft(
    "xp",
    grantXp(c.sql, p.userId, { ...lobbyXpGame(rec, p.result, p.userId, p.span, c.mode, p.opponents, c.signedInOnly, p.at), paused: c.paused, ...(p.crowdTop ? { coin: { crowdTop: true } } : {}) }),
    null,
  );
  const row = { ...p.result, mode: c.mode, online: true, lobby: rec.code, held, playMs: p.span.ms, moves: p.span.moves, xp };
  // The 50 v 50 rank (PR 3; mode-ranks.ts): in a public 50 v 50 whose people's records were read as they took their seats, the rank
  // moves in the result row's own batch, from their own row read fresh; not for a match resting on one device's word (unvouched), nor
  // for a judge whose job went unchecked (unauditedFor).
  const entrants = c.modeRanks && c.mode === "crowd" && crowdRankedLobby(rec) && !rec.unvouched && !unauditedFor(rec, p.playerId) && rec.modes?.[p.playerId] ? crowdEntrantsOf(rec) : null;
  const me = entrants?.find((e) => e.id === p.playerId);
  // (Who a shared device kept out of their field, as accounts: kept on the result for Rank Protection.)
  const apart = entrants && me ? crowdApart(me, entrants).flatMap((id) => rec.accounts?.[id] ?? []) : [];
  // (A rank that still can't be written once the result is lenient (failing past MATCH_SAVE.strictMinutes): logged and counted, and the
  // result row goes in alone, rp null, so the player keeps their result. No double count: a landed rank write put its result row in
  // the same batch, and the plain insert then writes nothing. The review of #1111, S1.)
  // Scoresheets (Dec 17): what their picks the crowd played added to their worn etchings, in the result's own batch (lobbyEtch).
  const etch = lobbyEtch(rec, p);
  const ranked =
    entrants && me
      ? await soft("modeRank", recordCrowdResult(c.sql, p.userId, row, p.at, since, { playerId: p.playerId, entrants, apart, leave: me.left, penalties: c.penalties !== false, held, ...(etch ? { etch } : {}) }).then(() => true), false)
      : false;
  if (!ranked) await recordResult(c.sql, p.userId, row, p.at, { since }, undefined, etch);
  // Fair play's boss results guard (fairplay-bosses.ts): a boss battle's result, who hosted him and whether his moves were checked.
  if (p.battle) {
    const b = bossBattleStmt(p.userId, onlineBossBattle(rec, p), p.at);
    await soft("bossBattle", c.sql.run(b.sql, ...b.params), undefined);
  }
  // The Welcome Crate (Nov 6): a finished game may earn it, once ever (welcome.ts; an abandoned one isn't counted).
  await soft("welcome", grantWelcomeCrate(c.sql, p.userId, p.at), []);
  // Boss tokens: a boss battle counts once it reached 10 of their own moves or 5 minutes (this room's count and clock), win or lose;
  // then maybe a token (boss-tokens.ts), once: keyed by this match (its code and start) and the account. Not in a room whose pay rests
  // on one device's word (soloPayRoom; SOLO_PAY.tokensPerDay 0, Dec 3).
  if (p.battle && battleCounts(p.battle) && !soloPayRoom(rec)) {
    const op = opKeys.onlineDrop(rec.code, rec.startedAt ?? rec.createdAt);
    await soft("bossToken", countBossBattle(c.sql, p.userId, p.at, { battle: rec.code, op, off: c.off, signedInOnly: c.signedInOnly }), undefined);
  }
  // Santa's prize (Dec 18; santa-match.ts): a won match the server refereed to its end (never one that fell back to the device's word:
  // unvouched) grants the Claus Crate, once per account ever, or holds it for a person when fair play found something.
  // (Strict even when the save has turned lenient: a failed step holds nothing, and it's safe to run again, so the save retries it.)
  // (How many of their turns went unjudged for his powers: the prize's own check, santa-match.ts TOO_MANY_UNCOUNTED.)
  if (santaWin(rec, p)) await settleSantaWin(c.sql, { userId: p.userId, matchId: santaMatchId(rec), at: p.at, fair, powerSkips: moves.filter((m) => skipReason(m) === "bossPower").length, ...(rec.party?.santaRun ? { run: rec.party.santaRun } : {}) });
  // (Lost, the life of the maze's run it was played on is spent, so a run gives one match a life: santa-run.ts. A win spends none: his crate is
  // given once anyway, and a win closed on its result must not reach the maze as a loss. Never by an admin's test.)
  if (rec.party?.santaRun && !p.result.teamWon && !rec.overrides?.tested) await soft("santaRun", spendRun(c.sql, p.userId, rec.party.santaRun), undefined);
  // The Abominable Snowman's golden present (Dec 21; snowman-quest.ts), the same way: a refereed, vouched win against him grants it once
  // per account ever, or holds it for a person. (His frozen turns are his powers' skips, as Santa's hat rule's are.)
  if (refereedWin(rec, p, SNOWMAN_MATCH.boss)) await settleSnowmanWin(c.sql, { userId: p.userId, matchId: santaMatchId(rec), at: p.at, fair, powerSkips: moves.filter((m) => skipReason(m) === "bossPower").length });
}

/**
 * Whether this result is a win of a refereed match against Santa that the server vouches for: played to its end, never left; Santa asked
 * for and Santa played (the result's own boss: the review of #1542, B1); and never one an admin's test trigger touched (`tested`).
 */
export function santaWin(rec: LobbyRecord, p: PendingResult): boolean {
  return refereedWin(rec, p, SANTA_MATCH.boss);
}

/** As santaWin, for any dungeon boss's refereed match (`boss`: the one asked for and played; the Abominable Snowman's too, Dec 21). */
export function refereedWin(rec: LobbyRecord, p: PendingResult, boss: string): boolean {
  if (!rec.party?.referee || rec.unvouched || rec.overrides?.tested) return false;
  if (p.result.teamWon !== true || p.result.abandoned) return false;
  return rec.overrides?.bossId === boss && p.result.bossId === boss;
}

/**
 * An online boss battle (a raid, a Boss Battle party, a tower party's floor) for fair play's boss results guard (fairplay-bosses.ts): the
 * boss's strength as his moves were played (the battle's brain, else his tier), the room's count of the player's moves and its clock, the
 * account hosting his moves at the end, and whether anything in the match stood on one device's word (LobbyRecord.unvouched, its first
 * reason; a phase 2 of the player's boards on one device's word too): then his moves weren't all checked by a second device.
 */
export function onlineBossBattle(rec: LobbyRecord, p: PendingResult): BossRecord {
  const floor = typeof rec.overrides?.towerFloor === "number" ? rec.overrides.towerFloor : null;
  const why = rec.unvouched ?? (phase2Unvouched(rec, p.playerId) ? "phase 2's moves stood on one device's word" : null);
  return {
    kind: floor ? "party" : "raid",
    battle: `lobby:${rec.code}:${rec.startedAt ?? rec.createdAt}`,
    boss: p.result.bossId ?? null,
    level: rec.bossBrain?.rating ?? p.result.bossElo ?? null,
    floor,
    outcome: outcomeOf(p.result.teamWon),
    moves: p.battle?.moves ?? p.span.moves,
    ms: p.battle?.ms ?? p.span.ms,
    host: rec.hostId ? (rec.accounts?.[rec.hostId] ?? null) : null,
    checked: !why,
    why,
    ...(p.battle?.items?.length ? { item: p.battle.items[0]!, items: p.battle.items } : {}),
    ...(p.battle?.helps ? { helps: p.battle.helps } : {}),
  };
}

/** The cutscene's hold for a test server (CUTSCENE_HOLD_MS, only with TEST_SWITCHES on): 1 s to 120 s, else the setting's own. */
function cutsceneHold(env: Pick<Env, "TEST_SWITCHES" | "CUTSCENE_HOLD_MS">): { cutsceneHoldMs?: number } {
  const ms = Number(env.CUTSCENE_HOLD_MS);
  return env.TEST_SWITCHES === "1" && Number.isFinite(ms) && ms >= 1000 && ms <= 120_000 ? { cutsceneHoldMs: Math.round(ms) } : {};
}

