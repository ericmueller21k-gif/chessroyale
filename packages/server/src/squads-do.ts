import { DurableObject } from "cloudflare:workers";
import { answerPings } from "./heartbeat.ts";
import { MATCH_SAVE, SQUADS, SQUADS_LOBBY, emptyStats, gameEtchings, withResult, modeSettings, partyLockedLine, pausedLine, squadsRankOf as squadsRankOfPlayer, type RankMode, type SquadEntrant, SERVER_LINES } from "@chessroyale/core";
import { type FairMove } from "@chessroyale/anticheat";
import type { LobbyCloseReason, Opening } from "@chessroyale/chess";
import type { PartyClientMessage, PlayerBadge, SquadsClientMessage } from "@chessroyale/chess/squads";
import openings from "@chessroyale/chess/data/openings.json";
import { SQUADS_STARTED, SquadsCore, newSquadsRecord, squadsEntrantsOf, squadsRankedLobby, squadsClosing, squadsLiveKey, squadsLiveSummary, type LiveMatch, type SeatGroup, type SquadsRecord, type SquadsReward, type SquadsServerRequest } from "./squads-lobby.ts";
import { CROWD_PARTY_LINES, KICKED, PartyCore, TOWER_PARTY_LINES, needsCrowdInvite, newPartyRecord, partyClosing, towerPlanKey, type BossStart, type PartyRecord, type TowerPartyPlan } from "./squads-party.ts";
import { countRefused, limitedAmong } from "./account-limits.ts";
import { crowdInviteOpen, dropPartyInvites } from "./friends.ts";
import { bossPartyOverrides, partyLobby } from "./boss-party.ts";
import { openLobbyCode } from "./codes.ts";
import { DEVICE_COOKIE, SIGN_IN_TO_PLAY, accountOr503, isSignedIn, readCookie, signInRequired, withSecrets } from "./api.ts";
import { d1Sql, ensureSchema, grantReward, recordResult, type ResultEtch, type Sql } from "./accounts.ts";
import { cond, opKeys, type Cond, type Outcome } from "./ledger.ts";
import { grantXp } from "./xp.ts";
import { rankOf } from "./ranked-schema.ts";
import { LOBBY_CODE, endRankWait, modeRanksOn, modeRecordOf, modeRefusal, modeSeatOf, recordModeRank, squadsSettled, type ModeSeat } from "./mode-ranks.ts";
import { grantWelcomeCrate } from "./welcome.ts";
import { BANNED_MESSAGE, anyPooled, banCheck, eligibleForRanked, recordFairPlay, recordJudgeStrikes, type CaseMailer } from "./fairplay.ts";
import { caseMailer } from "./fairplay-mail.ts";
import { isAdmin, seenAsPlayer } from "./admin.ts";
import { serverJudgeAt } from "./engine.ts";
import { countCall } from "./ops.ts";
import { LiveReporter } from "./live.ts";
import { liveHub } from "./live-hub.ts";
import { isPaused, pausedBosses, RESIDENTS_PAUSED, residentsRefused } from "./kill-switches.ts";
import { TOWER_LINES, commitPartyFloor, preparePartyFloor, towerUnlocks, type LobbyGone, type PartyFloorPrep, type PartyRefusal } from "./tower.ts";
import { partyOpenText } from "./town-chat.ts";
import { chatRoomOf, townPartyPoster } from "./town-chat-api.ts";
import { bossDef, livesLeft, towerPool } from "@chessroyale/core";
import type { Env } from "./index.ts";
import { socketAllows } from "./socket-limits.ts";
import { wornLook } from "./locker.ts";

const library = openings as unknown as Opening[];

/** The record as stored under "lobby": without fair play's picks, which have their own key ("fair"). */
const lobbyValue = ({ fair: _, ...rest }: SquadsRecord): Omit<SquadsRecord, "fair"> => rest;

/**
 * A Battle Tower party's plan as the party keeps it (TowerPartyPlan), from a floor ready to begin (tower.ts preparePartyFloor); climbing on
 * together, its lives left (Nov 20: the fewest any copy holds there), so a change of them changes the plan (everyone readies again).
 */
const planOf = (prep: PartyFloorPrep): TowerPartyPlan["plan"] =>
  prep.plan.kind === "continue"
    ? { kind: "continue", floor: prep.floor, back: prep.plan.back, lives: livesLeft(prep.run) }
    : prep.plan.kind === "host"
      ? { kind: "host", uid: prep.plan.uid, floor: prep.floor, lives: livesLeft(prep.run), ...(prep.plan.turns ? { turns: true as const } : {}) }
      : prep.plan;

/** What a socket carries: who it is once they've said hello, and what the request said about them. */
interface Attached {
  playerId?: string;
  /** A party's socket: when it came in, when it last pressed READY or START, and the START whose room another of its member's tabs went to (SquadsParty.oneTabEach). */
  cameAt?: number;
  pressedAt?: number;
  notTo?: number;
  userId?: string;
  /** The account's name as it connected: a seat's name (so a name a moderator reset stays reset whatever the device sends). */
  name?: string;
  guest?: boolean;
  banned?: boolean;
  /** In fair play's engine pool (null: not known, the read failed; false for no account). */
  pooled?: boolean | null;
  /** May use the test controls (an admin, or SQUADS_TEST on). */
  test?: boolean;
  /** Plays as an admin (ADMIN_EMAILS, and not as a player: admin.ts playsAsAdmin; seated, as the seat was taken: playsAs): fair play never records their Squads picks (their Cheat lines never reach the server). */
  admin?: boolean;
  /** An admin's account, whichever way it plays. */
  staff?: boolean;
  /** A resident's (residents.ts): refused while PAUSE_RESIDENTS is on. */
  resident?: boolean;
  /** Their badge in the turn order (a lobby's sockets only). */
  badge?: PlayerBadge;
}

/**
 * A signed-in person's badge for the turn order (Eric, Nov 7): their 1 v 1 tier's emblem (rankOf, as on profiles) and
 * their rating ("Rating 1612" on profiles). One read as they connect; none for a guest, or without the database. An admin's 1 v 1 rank
 * while their test ladder is on (a climb against the server's bot, test-ladder.ts) reads as none: the review's 3.
 */
export async function badgeOf(env: Pick<Env, "DB">, userId: string | undefined): Promise<PlayerBadge | undefined> {
  if (!userId || !env.DB) return undefined;
  const sql = d1Sql(env.DB);
  const row = await sql.first<{ rating: number | null; games: number | null; ladder: number | null }>(
    "SELECT u.rating, r.games, r.ladder FROM users u LEFT JOIN ranked_1v1 r ON r.user_id = u.id AND u.test_ladder IS NULL WHERE u.id = ?",
    userId,
  );
  if (!row) return undefined;
  const rank = await rankOf(sql, row.games === null ? null : { games: row.games, ladder: row.ladder });
  return { emblem: rank.emblem, rating: typeof row.rating === "number" ? Math.round(row.rating) : null };
}

/**
 * Who is asking (from the session cookie): their account and its name; refused as a guest where sign-in is set up, or banned; an admin. A
 * 503 to answer instead when the account can't be read.
 */
async function whoIsAsking(request: Request, env: Env, waitUntil: (p: Promise<unknown>) => void, seated: (userId: string) => boolean): Promise<Attached | Response> {
  const account = await accountOr503(request, env, waitUntil);
  if (account instanceof Response) return account;
  const secrets = await withSecrets(env);
  const guest = !!env.DB && signInRequired(secrets) && !isSignedIn(account);
  const check = !guest && !!account && !seated(account.id) && !!env.DB ? await banCheck(d1Sql(env.DB), account, readCookie(request, DEVICE_COOKIE), Date.now()).catch(() => null) : null;
  const banned = !!check?.banned;
  const pooled = account ? (check ? !!check.pooled : null) : false;
  const staff = !guest && isAdmin(secrets, account);
  const admin = staff && !seenAsPlayer(request);
  const test = admin || (!guest && env.SQUADS_TEST === "1");
  return {
    userId: account?.id,
    ...(account?.name ? { name: account.name } : {}),
    guest,
    banned,
    pooled,
    ...(test ? { test: true } : {}),
    ...(admin ? { admin: true } : {}),
    ...(staff ? { staff: true } : {}),
    ...(account?.resident === 1 ? { resident: true } : {}),
  };
}

/**
 * PAUSE_RESIDENTS (residents.ts): a resident's socket is told "Residents are paused." and closed. Seated (`playerId`: it had said
 * hello), it then disconnects as anyone's does (`gone`), unless another of its sockets is still here. Its attachment loses its seat
 * first, so its close does nothing more.
 */
function refuseResident(ws: WebSocket, attached: Attached, others: (playerId: string) => WebSocket[], gone: (playerId: string) => Promise<void>): Promise<void> {
  try {
    ws.send(JSON.stringify({ t: "error", message: RESIDENTS_PAUSED, now: Date.now() }));
  } catch {
    // Already gone.
  }
  ws.serializeAttachment({ resident: true } satisfies Attached);
  try {
    ws.close(1008, RESIDENTS_PAUSED);
  } catch {
    // Already gone.
  }
  const id = attached.playerId;
  return id && !others(id).some((s) => s !== ws) ? gone(id) : Promise.resolve();
}

/**
 * One Squads lobby (squads-lobby.ts is its logic): 32 seats, the votes, the bracket and every match, over hibernating
 * WebSockets. The record is stored under "lobby", fair play's picks under "fair" (when they changed), and each match under "m:<key>"
 * (only the ones that changed), and
 * timing uses alarms. Results and rewards go to D1 as placements are decided, at least once: each stays in the stored record until
 * it's written (writeRewards), and a write again pays nothing more (its ledger key, its result's once). It closes itself as Crowd's
 * lobbies do (squadsClosing): everything it stored is deleted and its code is free again.
 */
export class SquadsLobby extends DurableObject<Env> {
  private record: SquadsRecord | null = null;
  private matches: Record<string, LiveMatch> = {};
  private serverQueue: SquadsServerRequest[] = [];
  /** When this lobby last told the live hub about itself (live.ts). */
  private live = new LiveReporter();
  /** The rewards being written now (one write at a time), and whether more came meanwhile. */
  private writing: Promise<boolean> | null = null;
  private writeAgain = false;
  /** Fair play's picks (the record's `fair`) as last stored, by its count (`fairV`). */
  private fairStored = 0;
  /**
   * The matchmaker's solo seats held here, by account, until when (reserveGroups): one each. In memory only, so the stored record's
   * `solos` stay plain times. An object the runtime put to sleep (no call for about 10 s) wakes without them and holds for the next
   * ticket as it did before: an account can then hold two for a moment, never one per press.
   */
  private soloHolds = new Map<string, number>();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    answerPings(ctx);
    void ctx.blockConcurrencyWhile(async () => {
      this.record = (await ctx.storage.get<SquadsRecord>("lobby")) ?? null;
      if (!this.record) return;
      const fair = await ctx.storage.get<SquadsRecord["fair"]>("fair");
      if (fair) {
        this.record.fair = fair;
        this.fairStored = this.record.fairV ?? 0;
      }
      const stored = await ctx.storage.get<LiveMatch>(this.record.matchKeys.map((k) => `m:${k}`));
      for (const [k, v] of stored) this.matches[k.slice(2)] = v;
    });
  }

  private socketsOf(playerId: string): WebSocket[] {
    return this.ctx.getWebSockets().filter((ws) => (ws.deserializeAttachment() as Attached | null)?.playerId === playerId);
  }

  private core(): SquadsCore {
    return new SquadsCore(
      this.record!,
      this.matches,
      {
        now: () => Date.now(),
        send: (playerId, msg) => {
          const text = JSON.stringify({ ...msg, now: Date.now() });
          for (const ws of this.socketsOf(playerId)) {
            try {
              ws.send(text);
            } catch {
              // Already closed.
            }
          }
        },
        serverEngine: !!this.env.ENGINE && this.env.ENGINE_OFF !== "1",
        serverTop: (req) => void this.serverQueue.push(req),
        close: (playerId) => {
          for (const ws of this.socketsOf(playerId)) {
            try {
              ws.close(4001, "Left");
            } catch {
              // Already closed.
            }
          }
        },
      },
      library,
    );
  }

  private connectedNow(except?: WebSocket): boolean {
    return this.ctx.getWebSockets().some((ws) => ws !== except && !!(ws.deserializeAttachment() as Attached | null)?.playerId);
  }

  private async persist(core: SquadsCore, closing?: WebSocket) {
    const { record, matches } = core.save();
    this.record = record;
    Object.assign(this.matches, matches);
    // (Nowhere to write them without D1: they go, as nothing would ever take them. A lone party's failed samples' notes too.)
    if (!this.env.DB) {
      core.takeRewards();
      delete record.loneWhy;
    }
    // The rewards due are stored with the record before they're written, and taken out only once they are. (Fair play's picks only when
    // a board's were recorded: a pick or a vote never rewrites them.)
    const fairChanged = (record.fairV ?? 0) !== this.fairStored;
    await this.ctx.storage.put({ lobby: lobbyValue(record), ...(fairChanged ? { fair: record.fair ?? {} } : {}), ...Object.fromEntries(Object.entries(matches).map(([k, v]) => [`m:${k}`, v])) });
    if (fairChanged) this.fairStored = record.fairV ?? 0;
    countCall("squads.persist");
    const close = squadsClosing(record, this.connectedNow(closing));
    // (Rewards waiting, or a lone party's failed samples' notes: a wake to try again if this write fails, and when a reward held for fair
    // play's picks may go anyway.)
    const owed = record.rewardQueue.length > 0 || loneStrikesWaiting(record);
    const retry = owed ? Date.now() + SQUADS_LOBBY.rewardRetrySeconds * 1000 : null;
    const times = [core.nextAlarm, close?.at, retry, heldUntil(record, Date.now())].filter((t): t is number => typeof t === "number");
    if (times.length) await this.ctx.storage.setAlarm(Math.min(...times));
    else await this.ctx.storage.deleteAlarm();
    if (owed) this.ctx.waitUntil(this.writeRewards());
    for (const req of this.serverQueue.splice(0)) this.ctx.waitUntil(this.serve(req));
    // The live hub hears about it in the background (it never holds up the match).
    void this.reportLive().catch(() => undefined);
  }

  /**
   * Tells the live hub about this lobby when its phase or the people connected change (or a minute on), at most every
   * CAPACITY.presence.lobbyReportMs: Squads counts for the overload limit and the health view, not the home page's line.
   */
  private async reportLive(again = false) {
    const rec = this.record;
    if (!rec || !this.env.LIVE) return;
    const s = squadsLiveSummary(rec);
    const due = this.live.next(`${s.phase}:${s.humans}`, s.phase === "over", Date.now(), again);
    if (due === null) return;
    if (due !== "now") {
      this.ctx.waitUntil(new Promise((r) => setTimeout(r, due)).then(() => this.reportLive(true).catch(() => undefined)));
      return;
    }
    countCall("live.report");
    await liveHub(this.env).report(s);
  }

  /**
   * Placements on profiles (unranked) and rewards in wallets: each reward waiting in the record, in order, taken out (and the record
   * stored) only once it's written; a failed one and those after it wait for the next try (the next alarm or wake). One write at a
   * time: a call during a pass has it go again once it ends (rewards queued meanwhile, or a rank now comparable), unless it failed,
   * whatever still waits (the review of #1116, S2). A lone party's failed samples' notes go in the same pass (writeLoneStrikes). True:
   * none left, written or waiting.
   */
  private writeRewards(): Promise<boolean> {
    if (this.writing) {
      this.writeAgain = true;
      return this.writing;
    }
    this.writing = (async () => {
      let pass: { failed: boolean; waiting: boolean };
      do {
        this.writeAgain = false;
        pass = await this.writePending();
      } while (!pass.failed && this.writeAgain);
      return !pass.failed && !pass.waiting;
    })().finally(() => (this.writing = null));
    return this.writing;
  }

  /**
   * One pass over the rewards waiting (writeRewardQueue). `failed`: a write failed (it and those after it wait for the next try).
   * `waiting`: some are still in the queue without having failed: held a moment for fair play's picks, or a rank whose place can't be
   * compared yet (not done, so the lobby doesn't close on them: closeIfDue). A lone party's failed samples' notes are written first, on
   * their own (writeLoneStrikes): a failure of theirs never holds a reward up, and counts as `failed`, so they're tried again too.
   */
  private async writePending(): Promise<{ failed: boolean; waiting: boolean }> {
    const rec = this.record;
    if (!rec || !this.env.DB || (!rec.rewardQueue.length && !loneStrikesWaiting(rec))) return { failed: false, waiting: false };
    const sql = d1Sql(this.env.DB);
    let done: Awaited<ReturnType<typeof writeRewardQueue>> = { written: 0, refused: [], failure: null };
    let strikes = 0;
    let strikesFailed = false;
    if (loneStrikesWaiting(rec)) {
      try {
        await ensureSchema(sql, this.env.DB);
        strikes = await writeLoneStrikes(sql, rec, Date.now());
      } catch (e) {
        strikesFailed = true;
        console.log(`squads ${rec.code}: a lone party's failed samples not on its fair-play record yet, kept to try again (${String(e)})`);
        countCall("squads.loneStrikesFailed");
      }
    }
    try {
      if (rec.rewardQueue.length) {
        await ensureSchema(sql, this.env.DB);
        const signedInOnly = signInRequired(await withSecrets(this.env));
        // (A reward waits while its person has picks still with fair play's judge, a while: SquadsCore.fairOpen.)
        const open = (playerId: string) => this.record === rec && this.core().fairOpen(playerId);
        done = await writeRewardQueue(sql, rec, signedInOnly, isPaused(this.env, "rewards"), caseMailer(this.env), open, {
          on: modeRanksOn(this.env, "squads"),
          penalties: !isPaused(this.env, "leave-penalties"),
        });
      }
    } catch (e) {
      done.failure = e;
    }
    // (The daily cap took it: kept with the lobby, so a reconnect is told too (m7), and they're told now, in place of the coins.)
    for (const id of done.refused) {
      (rec.capped ??= {})[id] = true;
      if (this.record === rec) this.core().rewardCapped(id);
    }
    if (done.failure) console.log(`squads ${rec.code}: ${rec.rewardQueue.length} rewards not written yet, kept to try again (${String(done.failure)})`);
    // (Not once the lobby has closed, or a new one has its code. A store that fails: written again next time, paying nothing more. A
    // failure is stored too: the reward that failed keeps when it first did, its `failedAt`.)
    // (Fair play's picks too, once a written reward took its person's out of the record. And a lone party's notes once they're written.)
    if ((done.written || done.failure || strikes) && this.record === rec) {
      const fairChanged = (rec.fairV ?? 0) !== this.fairStored;
      const stored = await this.ctx.storage
        .put({ lobby: lobbyValue(rec), ...(fairChanged ? { fair: rec.fair ?? {} } : {}) })
        .then(() => true)
        .catch(() => false);
      if (stored && fairChanged) this.fairStored = rec.fairV ?? 0;
    }
    return { failed: !!done.failure || strikesFailed, waiting: !done.failure && rec.rewardQueue.length > 0 };
  }

  /**
   * The engine server's verdict on bot work two devices disagreed about, or its numbers for a lone party's answer sampled (more than the
   * container's 8 moves: searched in groups that share the first, the answer's best, and merged: engine.ts serverJudgeAt). A check of one
   * party's word counts on Squads' checks' own row of the day (squadsPool): that row spent, the check goes unanswered and the answer
   * stands (counted: `squads.checksSpent`).
   */
  private async serve(req: SquadsServerRequest) {
    const t = Date.now();
    let spent = false;
    const moves = await serverJudgeAt(this.env, req.fen, req.moves, req.nodes, squadsPool(req.id), () => void (spent = true)).catch(() => null);
    if (spent) countCall("squads.checksSpent");
    console.log(`squads engine verdict: ${req.id} ${moves ? `${moves.length} moves` : spent ? "not asked, the day's searches for it spent" : "no answer"} in ${Date.now() - t} ms`);
    if (!this.record) return;
    const core = this.core();
    core.serverAnswered(req.id, moves);
    await this.persist(core);
  }

  private async closeIfDue(): Promise<boolean> {
    if (!this.record) return false;
    const close = squadsClosing(this.record, this.connectedNow());
    if (!close || close.at > Date.now()) return false;
    // Rewards not written yet (D1 failing, or one held a moment for fair play's picks): it stays until they are, trying again, up to
    // SQUADS_LOBBY.rewardRetryHours.
    const written = await this.writeRewards();
    const now = Date.now();
    const held = this.record ? heldUntil(this.record, now) : null;
    if ((!written || held !== null) && now < close.at + SQUADS_LOBBY.rewardRetryHours * 3_600_000) {
      await this.ctx.storage.setAlarm(Math.min(now + SQUADS_LOBBY.rewardRetrySeconds * 1000, held ?? Infinity));
      return false;
    }
    await this.close(close.reason);
    return true;
  }

  private async close(reason: LobbyCloseReason) {
    await this.ctx.blockConcurrencyWhile(async () => {
      const rec = this.record;
      if (!rec) return;
      if (rec.rewardQueue.length) console.error(`squads ${rec.code}: closing with ${rec.rewardQueue.length} rewards never written (D1 failed for ${SQUADS_LOBBY.rewardRetryHours} hours)`);
      if (loneStrikesWaiting(rec)) console.error(`squads ${rec.code}: closing with a lone party's failed samples never written to its fair-play record (${Object.keys(rec.loneWhy ?? {}).length} accounts)`);
      const text = JSON.stringify({ t: "closed", reason, now: Date.now() });
      for (const ws of this.ctx.getWebSockets()) {
        try {
          ws.send(text);
          ws.close(4000, "Match closed");
        } catch {
          // Already gone.
        }
      }
      if (this.env.LIVE) await liveHub(this.env).forget(squadsLiveKey(rec.code)).catch(() => undefined);
      this.record = null;
      this.matches = {};
      this.fairStored = 0;
      this.live = new LiveReporter();
      await this.ctx.storage.deleteAlarm();
      await this.ctx.storage.deleteAll();
      console.log(`squads lobby ${rec.code} closed (${reason})`);
    });
  }

  async exists(): Promise<boolean> {
    return !!this.record && !(await this.closeIfDue());
  }

  /** Whether the lobby is open, and where it is (null: no such lobby, or it has closed). */
  async status(): Promise<{ phase: SquadsRecord["phase"] } | null> {
    if (!this.record || (await this.closeIfDue())) return null;
    return { phase: this.record.phase };
  }

  /** Where the game of the party that came in with `pass` is (SquadsCore.partyState): over, in a lobby that has closed. */
  async partyState(pass: string): Promise<{ is: "on" | "over"; at?: number }> {
    if (!this.record || (await this.closeIfDue())) return { is: "over" };
    return this.core().partyState(pass);
  }

  /**
   * A new lobby under this code (false: the code is in use). Matchmade: bots fill at `fillAt`, and `reserve` holds
   * seats for the groups on their way (the answer: which it took; `reserveFor`: each one's account, reserveGroups). A test lobby: `test`.
   */
  async create(
    code: string,
    opts: { fillAt: number | null; reserve?: SeatGroup[]; reserveFor?: readonly (string | null)[]; reserveMs?: number; test?: SquadsRecord["test"]; keepMs?: number; engine?: boolean },
  ): Promise<false | number[]> {
    if (this.record && !(await this.closeIfDue())) return false;
    const seed = crypto.getRandomValues(new Uint32Array(1))[0]!;
    this.record = newSquadsRecord(code, Date.now(), seed, { auto: !opts.test, fillAt: opts.fillAt, test: opts.test, keepMs: opts.keepMs });
    if (opts.engine) this.record.engine = true;
    this.matches = {};
    this.fairStored = 0;
    this.soloHolds.clear();
    const core = this.core();
    const took = opts.reserve?.length ? this.reserveGroups(core, opts.reserve, opts.reserveMs ?? 20_000, opts.reserveFor).took : [];
    await this.persist(core);
    return took;
  }

  /**
   * The matchmaker's seats for groups on their way: which it took (none once it no longer takes players). `accounts`: each one's
   * account, in order (reserveGroups).
   */
  async reserve(groups: SeatGroup[], ms: number, accounts: readonly (string | null)[] = []): Promise<number[]> {
    if (!this.record || (await this.closeIfDue())) return [];
    const core = this.core();
    const { took, held } = this.reserveGroups(core, groups, ms, accounts);
    if (held) await this.persist(core);
    return took;
  }

  /**
   * Seats for the groups on their way (SquadsCore.reserve), one per account for solo players (Dec 17, Neon round 1 on #1454). A solo
   * player (size 1, no pass) whose account already holds a seat here, or sits here, is taken with nothing more held, since a second tab
   * takes over that seat. Before, every PLAY of an account after its last one was placed held another seat for `ms`, so one account
   * pressing over and over could hold every seat of the filling lobby and send everyone else to new ones. `accounts[i]` null (a party,
   * or a ticket with no account): held as before. Which groups it took, and whether it held any seat (the record changed).
   */
  private reserveGroups(core: SquadsCore, groups: readonly SeatGroup[], ms: number, accounts: readonly (string | null)[] = []): { took: number[]; held: boolean } {
    if (!core.joinable()) return { took: [], held: false };
    const now = Date.now();
    for (const [uid, until] of this.soloHolds) if (until <= now) this.soloHolds.delete(uid);
    const seated = new Set(Object.values(core.record.accounts));
    const took: number[] = [];
    let held = false;
    groups.forEach((g, i) => {
      const uid = !g.pass && Math.round(g.size) === 1 ? (accounts[i] ?? null) : null;
      if (uid && (seated.has(uid) || this.soloHolds.has(uid))) return void took.push(i);
      if (!core.reserve([g], ms).length) return;
      held = true;
      if (uid) this.soloHolds.set(uid, now + ms);
      took.push(i);
    });
    return { took, held };
  }

  /** Whether a socket plays as an admin, with the test controls: as an admin's seat here was taken, whatever this device says, or as its device says for a new one. */
  private playsAs(a: Attached): { admin: boolean; test: boolean } {
    const seat = a.staff && a.userId ? this.record?.humans.find((h) => this.record!.accounts[h.id] === a.userId) : undefined;
    return { admin: !!(seat ?? a).admin, test: !!(seat ?? a).test };
  }

  /**
   * A person's Squads record for the mode ranks (mode-ranks.ts modeRecordOf), as they take a seat: only in a ranked lobby while the ranks
   * are recorded (squadsRankedLobby, modeRanksOn), while it's still waiting (new seats are taken only then), and only for an account with
   * no seat here yet (a second tab takes over that seat: SquadsCore.connect, which keeps the record only on a new seat, one per account).
   */
  private async readModeSeat(userId: string): Promise<ModeSeat | null> {
    const rec = this.record;
    if (!rec || rec.phase !== "waiting" || !this.env.DB || !squadsRankedLobby(rec) || !modeRanksOn(this.env, "squads")) return null;
    if (Object.values(rec.accounts).includes(userId)) return null;
    try {
      const read = await modeRecordOf(d1Sql(this.env.DB), userId, "squads");
      return read ? modeSeatOf(read.record) : null;
    } catch (e) {
      console.log(`squads ${rec.code}: ${userId}'s Squads record couldn't be read (${String(e)}): unranked in this lobby`);
      countCall("squads.modeSeatFailed");
      return null;
    }
  }

  async fetch(request: Request): Promise<Response> {
    if (request.headers.get("Upgrade") !== "websocket") return new Response("Expected a WebSocket", { status: 426 });
    if (!this.record || (await this.closeIfDue())) return new Response("No such lobby", { status: 404 });
    const pair = new WebSocketPair();
    const [client, server] = [pair[0], pair[1]];
    const who = await whoIsAsking(request, this.env, (p) => this.ctx.waitUntil(p), (id) => Object.values(this.record?.accounts ?? {}).includes(id));
    if (who instanceof Response) return who;
    const badge = who.guest || who.banned ? undefined : await badgeOf(this.env, who.userId).catch(() => undefined);
    if (!this.record) return new Response("No such lobby", { status: 404 });
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment(badge ? { ...who, badge } : who);
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    // Each socket's size and rate (SOCKET_LIMITS): the excess dropped unread, a socket that keeps flooding closed.
    if (!socketAllows(ws, raw, "squads")) return;
    if (!this.record || (await this.closeIfDue())) return;
    let msg: SquadsClientMessage;
    try {
      msg = JSON.parse(typeof raw === "string" ? raw : new TextDecoder().decode(raw));
    } catch {
      return;
    }
    if (!msg || typeof msg !== "object" || typeof msg.t !== "string") return;
    const attached = (ws.deserializeAttachment() as Attached | null) ?? {};
    // The residents' switches (PAUSE_RESIDENTS, or RESIDENTS_PLAY "0"; residents.ts): a resident's hello is refused, and any other message of theirs closes
    // their socket (their seat goes on as anyone's who leaves).
    if (attached.resident && residentsRefused(this.env))
      return refuseResident(ws, attached, (id) => this.socketsOf(id), async (id) => {
        const core = this.core();
        core.disconnect(id);
        await this.persist(core, ws);
      });
    const refuse = (message: string, extra: Record<string, unknown> = {}) => {
      ws.send(JSON.stringify({ t: "error", message, ...extra, now: Date.now() }));
      ws.close(1008, message.slice(0, 100));
    };
    const rec = this.record;
    if (msg.t === "hello") {
      if (attached.guest) return refuse(SIGN_IN_TO_PLAY);
      if (attached.banned) return refuse(BANNED_MESSAGE, { banned: true });
      // (Attached first, so what connect() sends reaches this socket.)
      const token = typeof msg.token === "string" ? msg.token : undefined;
      const known = token ? this.record.humans.find((h) => h.token === token) : undefined;
      // A matchmade lobby seats newcomers from its own side of fair play's engine pool only, whoever has the code; a party's members come in
      // by its pass, as their party queued (a failed read lets them in, as a ban's does). The #618 review, m4. A party's seats are for its
      // members' accounts (SquadsCore.partySeats).
      const member = !!this.core().partySeats(msg.party, attached.userId);
      if (!known && this.record.auto && !member && attached.pooled !== undefined && attached.pooled !== null && attached.pooled !== !!this.record.engine) return refuse(SQUADS_STARTED);
      // The mode ranks (PR 4): their Squads record, read as they take a new seat in a ranked lobby while the ranks are recorded (once: not
      // again when they come back to it). A read that fails leaves them out of everyone's rank in this lobby, theirs too (logged).
      // What they wear: their locker's, read at the same time, never the app's `look` (audit job D, Dec 6: locker.ts wornLook).
      // Someone taking a seat of their own: PLAY's own lock check (modeRefusal). A party's member had it as their party asked.
      const alone = !known && !member && rec.phase === "waiting" && squadsRankedLobby(rec) && !Object.values(rec.accounts).includes(attached.userId ?? "");
      const readAs = this.playsAs(attached);
      const [locked, modeSeat, read] = await Promise.all([alone ? modeRefusal(this.env, attached.userId, "squads") : null, !known && attached.userId ? this.readModeSeat(attached.userId) : null, wornLook(this.env.DB ? d1Sql(this.env.DB) : null, attached.userId, readAs.admin)]);
      // (Closed, or another lobby under this code, while that was being read.)
      if (this.record !== rec) return;
      if (locked) return refuse(locked.message);
      // (Asked again now: another device of theirs may have taken the seat meanwhile. Its look then stands, unread here.)
      const as = this.playsAs(attached);
      const look = as.admin === readAs.admin ? read : undefined;
      const me: Attached = { ...attached, ...as };
      if (known) ws.serializeAttachment({ ...me, playerId: known.id });
      const core = this.core();
      const result = core.connect(token, {
        name: attached.name ?? (typeof msg.name === "string" ? msg.name : undefined),
        device: msg.device === "phone" ? "phone" : "computer",
        party: typeof msg.party === "string" ? msg.party : undefined,
        look,
        userId: attached.userId,
        ...as,
        v: msg.v,
        ...(attached.badge ? { badge: attached.badge } : {}),
        modeSeat,
      });
      if (!result.ok) {
        // (Not that seat's socket: closing this one mustn't mark its player gone.)
        if (known) ws.serializeAttachment(attached);
        await this.persist(core);
        return refuse(result.message, { ...(result.ended ? { ended: true } : {}), ...(result.left ? { left: result.left } : {}) });
      }
      if (!known) {
        ws.serializeAttachment({ ...me, playerId: result.playerId });
        // connect() sent the welcome before this socket was attached: once more, now it can be found.
        core.resendTo(result.playerId);
      }
      // (Seated: the hold kept under their account has done its work; a new seat took a promised one, SquadsCore.connect.)
      if (attached.userId) this.soloHolds.delete(attached.userId);
      await this.persist(core);
      return;
    }
    const playerId = attached.playerId;
    if (!playerId) return;
    const core = this.core();
    core.message(playerId, msg);
    await this.persist(core);
  }

  async webSocketClose(ws: WebSocket) {
    const playerId = (ws.deserializeAttachment() as Attached | null)?.playerId;
    if (!playerId || !this.record) return;
    if (this.socketsOf(playerId).some((s) => s !== ws)) return;
    const core = this.core();
    core.disconnect(playerId);
    await this.persist(core, ws);
  }

  async alarm() {
    if (!this.record || (await this.closeIfDue())) return;
    const core = this.core();
    core.alarm();
    await this.persist(core);
  }
}

/**
 * One Squads party (squads-party.ts is its logic): up to 4 friends under a code, over hibernating WebSockets. When the
 * leader queues, it asks the Squads matchmaker for seats (again every SQUADS_LOBBY.partyRetryMs while the servers
 * are busy) and tells everyone the lobby and its pass. It closes after a while with nobody in it.
 */
export class SquadsParty extends DurableObject<Env> {
  private record: (PartyRecord & { queueName: string; fillMs: number; poolName?: string }) | null = null;
  private asking = false;
  /** A Boss Battle party's START is making its battle (one at a time: makeBattle). */
  private making = false;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    void ctx.blockConcurrencyWhile(async () => {
      this.record = (await ctx.storage.get<PartyRecord & { queueName: string; fillMs: number; poolName?: string }>("party")) ?? null;
    });
    answerPings(ctx);
  }

  private socketsOf(memberId: string): WebSocket[] {
    return this.ctx.getWebSockets().filter((ws) => (ws.deserializeAttachment() as Attached | null)?.playerId === memberId);
  }

  /**
   * START `start`'s room is ready: of a member's tabs or devices, only the one that pressed READY or START goes there (else
   * the last one in; Dec 30: both went, into one seat); the others stay in the party. Marked on their sockets before everyone's told.
   */
  private oneTabEach(start: number) {
    const seats = new Map<string, WebSocket[]>();
    for (const ws of this.ctx.getWebSockets()) {
      const id = (ws.deserializeAttachment() as Attached | null)?.playerId;
      if (id) seats.set(id, [...(seats.get(id) ?? []), ws]);
    }
    // (Only a press since the last game: `placed` is still that one's here.)
    const since = this.record?.placed?.at ?? 0;
    const at = (ws: WebSocket) => {
      const { pressedAt = 0, cameAt = 0 } = ws.deserializeAttachment() as Attached;
      return [pressedAt > since ? pressedAt : 0, cameAt] as const;
    };
    const later = (a: WebSocket, b: WebSocket) => (at(b)[0] - at(a)[0] || at(b)[1] - at(a)[1]) >= 0;
    for (const tabs of seats.values()) {
      const going = tabs.reduce((a, b) => (later(a, b) ? b : a));
      for (const ws of tabs) if (ws !== going) ws.serializeAttachment({ ...(ws.deserializeAttachment() as Attached), notTo: start });
    }
  }

  private core(): PartyCore {
    const record = this.record!;
    return new PartyCore(record, {
      now: () => Date.now(),
      send: (memberId, msg) => {
        const text = JSON.stringify({ ...msg, now: Date.now() });
        const placed = msg.t === "party" && (record.kind === "boss" || record.kind === "tower") && msg.party.placed?.pass ? msg.party.placed : null;
        for (const ws of this.socketsOf(memberId)) {
          try {
            const other = placed && msg.t === "party" && (ws.deserializeAttachment() as Attached).notTo === record.placedStart;
            ws.send(other ? JSON.stringify({ ...msg, party: { ...msg.party, placed: { ...placed, pass: "" } }, now: Date.now() }) : text);
          } catch {
            // Already closed.
          }
        }
      },
      close: (memberId) => {
        for (const ws of this.socketsOf(memberId)) {
          try {
            ws.close(4003, "Removed from the party");
          } catch {
            // Already closed.
          }
        }
      },
    });
  }

  private connectedNow(except?: WebSocket): boolean {
    return this.ctx.getWebSockets().some((ws) => ws !== except && !!(ws.deserializeAttachment() as Attached | null)?.playerId);
  }

  private async persist(core: PartyCore, closing?: WebSocket) {
    this.record = { ...this.record!, ...core.record };
    await this.ctx.storage.put("party", this.record);
    const close = partyClosing(this.record, this.connectedNow(closing));
    const times = [core.nextAlarm, close?.at].filter((t): t is number => typeof t === "number");
    if (times.length) await this.ctx.storage.setAlarm(Math.min(...times));
    else await this.ctx.storage.deleteAlarm();
  }

  private async closeIfDue(): Promise<boolean> {
    if (!this.record) return false;
    const close = partyClosing(this.record, this.connectedNow());
    if (!close || close.at > Date.now()) return false;
    await this.ctx.blockConcurrencyWhile(async () => {
      for (const ws of this.ctx.getWebSockets()) {
        try {
          ws.send(JSON.stringify({ t: "closed", reason: close.reason, now: Date.now() }));
          ws.close(4000, "Party closed");
        } catch {
          // Already gone.
        }
      }
      this.record = null;
      await this.ctx.storage.deleteAlarm();
      await this.ctx.storage.deleteAll();
    });
    return true;
  }

  /**
   * A new party under this code (false: the code is in use), queueing on `queueName` (lobbies fill after `fillMs`), or on
   * `poolName` when a member is in fair play's engine pool (read from their accounts as it queues). A Boss Battle party (`kind`
   * "boss", boss-party.ts) has no queue: its START makes the battle. A 50 v 50 party ("crowd", Nov 16) queues into the public
   * 50 v 50 matchmaking; `owner` (its maker's account) is the only one in without an invite.
   */
  async create(code: string, queueName: string, fillMs: number, kind?: "boss" | "crowd" | "tower", poolName?: string, owner?: string, towerWin = false): Promise<boolean> {
    if (this.record && !(await this.closeIfDue())) return false;
    this.record = { ...newPartyRecord(code, Date.now(), kind, owner), queueName, fillMs, ...(poolName ? { poolName } : {}) };
    // (A Battle Tower party's test switch: its floors open where Qxf7 mates the boss, index.ts.)
    if (towerWin && this.record.tower) this.record.tower.win = true;
    await this.persist(this.core());
    return true;
  }

  async status(): Promise<{ members: number; state: PartyRecord["state"]; kind?: "boss" | "crowd" | "tower" } | null> {
    if (!this.record || (await this.closeIfDue())) return null;
    return { members: this.record.members.length, state: this.record.state, ...(this.record.kind ? { kind: this.record.kind } : {}) };
  }

  /**
   * A 50 v 50 party's invites (friends-api.ts): whether member `from` may invite `to` now (asked before the invite is stored), that
   * it went out (their seat shows "…"), and that they declined it. CROWD_PARTY_LINES are the refusals.
   */
  async crowdMayInvite(from: string, to: string): Promise<{ ok: true } | { ok: false; message: string }> {
    if (!this.record || (await this.closeIfDue())) return { ok: false, message: SERVER_LINES.partyClosed };
    return this.core().mayInvite(from, to);
  }
  async crowdInvited(from: string, to: string, name: string, expiresAt: number): Promise<void> {
    if (!this.record || (await this.closeIfDue())) return;
    const core = this.core();
    core.invited(from, to, name, expiresAt);
    await this.persist(core);
  }
  async crowdUninvited(to: string): Promise<void> {
    if (!this.record || (await this.closeIfDue())) return;
    const core = this.core();
    core.uninvited(to);
    await this.persist(core);
  }

  async fetch(request: Request): Promise<Response> {
    if (request.headers.get("Upgrade") !== "websocket") return new Response("Expected a WebSocket", { status: 426 });
    if (!this.record || (await this.closeIfDue())) return new Response("No such party", { status: 404 });
    const pair = new WebSocketPair();
    const [client, server] = [pair[0], pair[1]];
    const who = await whoIsAsking(request, this.env, (p) => this.ctx.waitUntil(p), () => false);
    if (who instanceof Response) return who;
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment(who);
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    // Each socket's size and rate (SOCKET_LIMITS), as the lobby's.
    if (!socketAllows(ws, raw, "party")) return;
    if (!this.record || (await this.closeIfDue())) return;
    let msg: PartyClientMessage;
    try {
      msg = JSON.parse(typeof raw === "string" ? raw : new TextDecoder().decode(raw));
    } catch {
      return;
    }
    if (!msg || typeof msg !== "object" || typeof msg.t !== "string") return;
    const attached = (ws.deserializeAttachment() as Attached | null) ?? {};
    // The residents' switches (PAUSE_RESIDENTS, or RESIDENTS_PLAY "0"; residents.ts), as the lobby's above.
    if (attached.resident && residentsRefused(this.env))
      return refuseResident(ws, attached, (id) => this.socketsOf(id), async (id) => {
        const core = this.core();
        core.disconnect(id);
        await this.persist(core, ws);
        await this.towerUpkeep();
      });
    if (msg.t === "hello") {
      const refuse = (message: string, extra: Record<string, unknown> = {}) => {
        ws.send(JSON.stringify({ t: "error", message, ...extra, now: Date.now() }));
        ws.close(1008, message.slice(0, 100));
      };
      if (attached.guest) return refuse(SIGN_IN_TO_PLAY);
      if (attached.banned) return refuse(BANNED_MESSAGE, { banned: true });
      const limited = await this.limitedLeave(attached.userId);
      if (!this.record) return;
      if (limited) return refuse(SERVER_LINES.noJoinNow, { ended: true });
      const crowd = this.record.kind === "crowd";
      // A 50 v 50 party's newcomer: the invite that lets them in must still stand in the database (a block, the invite declined
      // with no other left, or their Do Not Disturb takes it back: the fix round of #747, L2). A failed read: the party's own list.
      if (crowd && attached.userId && this.env.DB && needsCrowdInvite(this.record, attached.userId)) {
        const open = await crowdInviteOpen(d1Sql(this.env.DB), attached.userId, this.record.code, Date.now(), true).catch(() => true);
        if (!this.record) return;
        if (!open) return refuse(CROWD_PARTY_LINES.invitedOnly);
      }
      // What they wear: their locker's, never the app's `look` (audit job D, Dec 6: locker.ts wornLook). Read before the party is touched.
      // (A Squads party shows no looks, so it reads none.)
      const look = !this.record.kind ? undefined : await wornLook(this.env.DB ? d1Sql(this.env.DB) : null, attached.userId, !!attached.admin);
      if (!this.record) return;
      const core = this.core();
      const token = typeof msg.token === "string" ? msg.token : undefined;
      // (A 50 v 50 party's seat is the account's, never a token a shared device kept for someone else: L4.)
      const known = token && !crowd ? this.record.members.find((m) => m.token === token) : undefined;
      if (known) ws.serializeAttachment({ ...attached, playerId: known.id, cameAt: Date.now() });
      const result = core.connect(token, { name: attached.name ?? (typeof msg.name === "string" ? msg.name : undefined), device: msg.device === "phone" ? "phone" : "computer", v: msg.v, look, ...(attached.userId ? { userId: attached.userId } : {}) });
      // (Kicked while away: told it's over for good, so the device forgets the party instead of trying again at every visit.)
      if (!result.ok) return refuse(result.message, result.message === KICKED ? { ended: true } : {});
      if (!known) {
        ws.serializeAttachment({ ...attached, playerId: result.memberId, cameAt: Date.now() });
        core.resendTo(result.memberId);
      }
      await this.persist(core);
      await this.towerUpkeep();
      return;
    }
    const memberId = attached.playerId;
    if (!memberId) return;
    // A "look" message is dropped: what you wear is read from your locker at each hello, never taken from the app (audit job D's
    // review, m2; the app sends none). A change of clothes shows at the next hello, as in lobbies.
    if (msg.t === "look") return;
    if (msg.t === "queue" || msg.t === "start" || (msg.t === "ready" && msg.on)) await this.limitedLeave();
    if (!this.record) return;
    const was = this.record.state;
    const core = this.core();
    if ((msg.t === "ready" && msg.on) || msg.t === "start") ws.serializeAttachment({ ...attached, pressedAt: Date.now() });
    // (A Battle Tower party's Open party: its line goes in the town's chat room the app is in, the town's own but where the test switches are on.)
    if (msg.t === "open") msg = { ...msg, room: chatRoomOf(msg.room, this.env.TEST_SWITCHES === "1") };
    core.message(memberId, msg, { test: !!attached.test });
    if (msg.t === "leave") ws.close(4001, "Left the party");
    await this.persist(core, msg.t === "leave" ? ws : undefined);
    // (A 50 v 50 party's Find match drops its invites still out: off the friends' lists too.)
    if (this.record?.kind === "crowd" && was !== "queueing" && this.record.state === "queueing") this.ctx.waitUntil(this.dropInvites());
    if (this.record.kind === "boss" || this.record.kind === "tower") {
      await this.revokeInBattle();
      await this.towerUpkeep();
      return this.makeBattle();
    }
    await this.askMatchmaker();
    await this.cancelTickets();
  }

  /**
   * A Boss Battle party's START: its battle, a private lobby only its members may join (boss-party.ts). One at a time
   * (`making`): a message while the lobby is being made never makes a second, and the placement is tied to its START.
   */
  private async makeBattle() {
    if (this.making || !this.record) return;
    const want = this.core().takeStart();
    if (!want) return;
    this.making = true;
    try {
      if (this.record.kind === "tower") return await this.makeTowerFloor(want);
      const code = this.record.code;
      // (A boss unlocked by a win, the Stranger: the leader's unlocks, read from the server's tower best.)
      const leader = want.members.find((m) => m.seat === want.leaderSeat)?.userId;
      const unlocked = bossDef(want.boss)?.unlock && leader && this.env.DB ? await towerUnlocks(d1Sql(this.env.DB), leader).catch(() => []) : [];
      const overrides = bossPartyOverrides(want, unlocked, this.env.TEST_SWITCHES === "1");
      const lobby = await openLobbyCode(async (c) => (await this.env.LOBBIES.get(this.env.LOBBIES.idFromName(c)).create(c, overrides, undefined, undefined, partyLobby(want, code, Date.now()))) !== false).catch(() => null);
      if (!this.record) return;
      const core = this.core();
      this.oneTabEach(want.id);
      core.placedIn(lobby ?? null, want.id);
      await this.persist(core);
    } finally {
      this.making = false;
    }
    // (Kicked while it was being made: revoked in it now.)
    await this.revokeInBattle();
  }

  /** Members kicked after START: their passes into the battle revoked there (and out of it, if in). */
  private async revokeInBattle() {
    if (!this.record || this.making) return;
    const core = this.core();
    const r = core.takeRevokes();
    if (!r) return;
    await this.persist(core);
    if (!r.lobby) return;
    const battle = this.env.LOBBIES.get(this.env.LOBBIES.idFromName(r.lobby));
    const party = { code: this.record.code, start: r.start };
    for (const m of r.members) await battle.revokePartyMember(m, party).catch((e: unknown) => console.log(`party ${party.code}: revoke ${m}: ${String(e)}`));
  }

  /** Its battle kicked someone (the AFK kick): out of the party too, never back in (by member id). */
  async kickMember(id: string): Promise<void> {
    if (!this.record || (this.record.kind !== "boss" && this.record.kind !== "tower")) return;
    const core = this.core();
    core.kickMember(id);
    await this.persist(core);
  }

  /** Its battle from START `id` is over: that battle's passes go. */
  async battleOver(id: number): Promise<void> {
    if (!this.record || (this.record.kind !== "boss" && this.record.kind !== "tower")) return;
    const core = this.core();
    core.battleOver(id);
    await this.persist(core);
    await this.limitedLeave();
    await this.towerUpkeep();
  }

  /**
   * Members limited since they joined (account-limits.ts) leave, once the party's game is over: asked as someone comes in, before a search or
   * a start, and as a battle ends. `asking`: whoever is coming in: true when they may not (counted for their case page); a member
   * coming back to a game that's on may. A failed read changes nothing.
   */
  private async limitedLeave(asking?: string): Promise<boolean> {
    if (!this.env.DB || !this.record) return false;
    const sql = d1Sql(this.env.DB);
    const uids = this.record.members.flatMap((m) => (m.userId && !m.bot ? [m.userId] : []));
    const limited: string[] = await limitedAmong(sql, [...new Set([...uids, ...(asking ? [asking] : [])])]).catch(() => []);
    if (!limited.length || !this.record) return false;
    const core = this.core();
    if (core.takeOut(limited, SERVER_LINES.noJoinNow)) await this.persist(core);
    if (!asking || !limited.includes(asking) || !this.record || this.record.members.some((m) => m.userId === asking)) return false;
    await countRefused(sql, asking, "party").catch(() => undefined);
    return true;
  }

  /** A Battle Tower party as the clerk's list of open parties shows it, or null: it isn't open to newcomers (PartyCore.towerListing). */
  async towerListing(): Promise<{ leader: string; members: number; max: number } | null> {
    if (!this.record || this.record.kind !== "tower" || (await this.closeIfDue())) return null;
    return this.core().towerListing();
  }

  /** A party floor's match room, asked whether it still holds the floor (tower.ts settleStale). */
  private lobbyGone: LobbyGone = async (f) => (f.lobby ? !(await this.env.LOBBIES.get(this.env.LOBBIES.idFromName(f.lobby)).holdsTowerFloor(f.id)) : null);

  /**
   * A Battle Tower party's upkeep after anything changes (docs/decisions/2026-11-20-tower-party.md): its plan read again from everyone's
   * copies when its people changed (or a floor ended), its Open party line posted in the town's chat, and taken out again once it
   * lapses (full, started, or its leader gone).
   */
  private async towerUpkeep() {
    if (!this.record || this.record.kind !== "tower") return;
    for (let tries = 0; tries < 3 && this.record?.kind === "tower" && this.core().towerPlanStale(); tries++) {
      const was = this.core();
      const [people, host, key] = [was.towerPeople(), was.towerHost(), was.towerKey()];
      // (Two seats or more, bots counted (Dec 4), with at least one person.)
      const plan = !people.length || was.towerSeats() < 2 ? { kind: "wait" as const, message: TOWER_PARTY_LINES.needTwo } : await this.readTowerPlan(people, host);
      if (!this.record) return;
      const core = this.core();
      const recheck = plan.kind === "wait" && "recheck" in plan;
      core.towerRecheck(recheck ? Date.now() + 3000 : null);
      core.setTowerPlan({ key, plan: plan.kind === "wait" ? { kind: "wait", message: plan.message } : plan });
      await this.persist(core);
    }
    const hub = this.env.LIVE ? liveHub(this.env) : null;
    const code = this.record.code;
    const core = this.core();
    const lapsed = core.takeLapsedOpen();
    const post = core.takeOpen();
    if (!lapsed && !post) return;
    await this.persist(core);
    // (Only this party's own line: the town's numbers start again after a restart (the review of #835, finding 4).)
    if (lapsed && hub) await hub.townRemoveParty(lapsed.line, code, lapsed.room).catch(() => undefined);
    if (post) {
      const put = hub ? await this.postOpenLine(post, code).catch(() => null) : null;
      if (!this.record) return;
      const after = this.core();
      if (put && "message" in put) after.openRefused(put.message);
      else after.openPosted(put ? put.n : null);
      // (It lapsed while it went up: out again at once.)
      const gone = after.takeLapsedOpen();
      await this.persist(after);
      if (gone && hub) await hub.townRemoveParty(gone.line, code, gone.room).catch(() => undefined);
    }
  }

  /**
   * The leader's Open party line, into the town's chat (the review of #835, finding 2): the town chat's checks for the leader first (a
   * ban, a moderator's chat ban, the chat paused: townPartyPoster), their account's name on it, and the room's one line an account and
   * its wait between them (TownChat.partyOpen). Its number there, or the words to tell the leader why not.
   */
  private async postOpenLine(post: { uid: string; name: string; free: number; room: string }, code: string): Promise<{ n: number } | { message: string }> {
    const now = Date.now();
    const may = this.env.DB ? await (async () => {
      const sql = d1Sql(this.env.DB!);
      await ensureSchema(sql, this.env.DB);
      return townPartyPoster(sql, post.uid, now, isPaused(this.env, "town-chat", now));
    })() : { ok: true as const, name: post.name };
    if (!may.ok) return { message: may.message };
    const put = (await liveHub(this.env).townPartyOpen(post.uid, partyOpenText(may.name, post.free), code, post.room)) as { n: number } | { retryMs: number };
    return "n" in put ? put : { message: TOWER_PARTY_LINES.openWait(put.retryMs) };
  }

  /**
   * The tower's pool now: the kill switches applied; where TEST_SWITCHES is on, a boss of his own floors (the Stranger) met as the solo
   * routes and the floor room's writes deal him (core towerPool's `unfinished`: the review of #1000). Never an admin's pool: a party has
   * players who aren't, so while he's admins first a party's floors deal as if he weren't there.
   */
  private towerPoolNow(): string[] {
    return towerPool(pausedBosses(this.env), undefined, { unfinished: this.env.TEST_SWITCHES === "1" });
  }

  /** A member's name here, by account (a plan's words). */
  private nameOf(uid: string): string {
    return this.record?.members.find((m) => m.userId === uid)?.name ?? "A member";
  }

  /** The plan for these people, from their copies (tower.ts preparePartyFloor); while one's floor is under way, why it waits (and a recheck soon). */
  private async readTowerPlan(people: string[], host: string | null): Promise<TowerPartyPlan["plan"] | { kind: "wait"; message: string; recheck: true }> {
    if (!this.env.DB) return { kind: "wait", message: TOWER_LINES.noRun };
    const sql = d1Sql(this.env.DB);
    const read = await (async () => {
      await ensureSchema(sql, this.env.DB);
      return preparePartyFloor(sql, people, Date.now(), { pool: this.towerPoolNow(), lobbyGone: this.lobbyGone, host });
    })().catch(() => null);
    if (!read) return { kind: "wait", message: TOWER_PARTY_LINES.reading, recheck: true };
    if (read.ok) return planOf(read.prep);
    // (A deleted member's seat holds the plan until they're kicked or leave, and both read it again: no recheck meanwhile (the delta
    // review of #835, finding 9). Everything else that refuses passes on its own: asked again in a moment.)
    return "gone" in read ? { kind: "wait", message: this.refusalLine(read) } : { kind: "wait", message: this.refusalLine(read), recheck: true };
  }

  /** Why a party floor can't begin, in words (preparePartyFloor's refusal). */
  private refusalLine(read: PartyRefusal): string {
    if ("busy" in read) return read.party ? TOWER_LINES.saving(this.nameOf(read.busy)) : TOWER_LINES.busy(this.nameOf(read.busy));
    if ("gone" in read) return TOWER_LINES.gone(this.nameOf(read.gone));
    return "resting" in read ? TOWER_LINES.resting : TOWER_LINES.noRun;
  }

  /**
   * A Battle Tower party's START (docs/decisions/2026-11-20-tower-party.md): the plan read again from everyone's copies (it must be the
   * one they readied for: else it's shown afresh, everyone un-readied), the floor's match room made (towerPartySettings: the party rule,
   * ties to the engine's best; its floor and bosses from the run), then the floor begun on every copy at once (commitPartyFloor: all or
   * nothing), then everyone placed in it. Anything refused on the way: nobody is placed, and they're told why.
   */
  private async makeTowerFloor(want: BossStart) {
    if (!this.record) return;
    const fail = async (message: string, reread = false) => {
      if (!this.record) return;
      const core = this.core();
      if (reread) core.towerReread();
      core.placedIn(null, want.id, message);
      await this.persist(core);
      if (reread) await this.towerUpkeep();
    };
    if (!this.env.DB) return fail(TOWER_LINES.noRun);
    // (Online boss battles resting, a kill switch: no party floor begins; its copies stay as they are.)
    if (isPaused(this.env, "raid")) return fail(pausedLine("raid"));
    const sql = d1Sql(this.env.DB);
    const uids = [...want.members].sort((a, b) => a.seat - b.seat).flatMap((m) => (m.userId ? [m.userId] : []));
    // (Its leader, the host whose solo climb it may play: Dec 4.)
    const host = want.members.find((m) => m.seat === want.leaderSeat)?.userId ?? null;
    const read = await (async () => {
      await ensureSchema(sql, this.env.DB);
      return preparePartyFloor(sql, uids, Date.now(), { pool: this.towerPoolNow(), lobbyGone: this.lobbyGone, host });
    })().catch(() => null);
    if (!this.record) return;
    if (!read) return fail(SERVER_LINES.towerReach);
    if (!read.ok) return fail(this.refusalLine(read), true);
    const prep: PartyFloorPrep = read.prep;
    const shown = this.record.tower?.plan;
    const now = planOf(prep);
    if (!shown || shown.key !== towerPlanKey(uids, host, uids.length + want.bots) || JSON.stringify(shown.plan) !== JSON.stringify(now)) return fail(TOWER_LINES.changed, true);
    const code = this.record.code;
    const fight = Array.from(crypto.getRandomValues(new Uint8Array(9)), (b) => b.toString(16).padStart(2, "0")).join("");
    const overrides = JSON.parse(JSON.stringify({ ...prep.settings, ...(this.record.tower?.win ? { bossWinTest: true } : {}) })) as NonNullable<Parameters<ReturnType<Env["LOBBIES"]["get"]>["create"]>[1]>;
    const lobby = await openLobbyCode(async (c) => (await this.env.LOBBIES.get(this.env.LOBBIES.idFromName(c)).create(c, overrides, undefined, undefined, partyLobby(want, code, Date.now(), { fight }))) !== false).catch(() => null);
    if (!this.record) return;
    if (!lobby) return fail(SERVER_LINES.floorFailed);
    const ends = new Set(prep.plan.kind === "new" ? prep.plan.ends.map((e) => e.uid) : []);
    const started = Date.now();
    const ok = await commitPartyFloor(sql, prep, { id: fight, startedAt: started, lobby }, started, ends).catch((e: unknown) => {
      console.log(`party ${code}: the floor's copies not begun (${String(e)})`);
      return false;
    });
    if (!this.record) return;
    if (!ok) return fail(TOWER_LINES.changed, true);
    const core = this.core();
    // (The floor as begun, for those whose own climb it isn't: a host's friends, Dec 4.)
    const lost = prep.run.lost;
    core.setTowerAt({
      lobby,
      floor: prep.floor,
      bosses: prep.bosses,
      beaten: prep.run.floors.slice(0, prep.floor - 1).filter((_, i) => !lost.includes(i + 1)).map((f) => [...f]),
      lives: livesLeft(prep.run),
      ...(prep.plan.kind === "host" ? { hostUid: prep.plan.uid } : {}),
    });
    this.oneTabEach(want.id);
    core.placedIn(lobby, want.id);
    await this.persist(core);
    await this.towerUpkeep();
  }

  async webSocketClose(ws: WebSocket) {
    const memberId = (ws.deserializeAttachment() as Attached | null)?.playerId;
    if (!memberId || !this.record) return;
    if (this.socketsOf(memberId).some((s) => s !== ws)) return;
    const core = this.core();
    core.disconnect(memberId);
    await this.persist(core, ws);
    await this.towerUpkeep();
  }

  async alarm() {
    if (!this.record || (await this.closeIfDue())) return;
    // (A Battle Tower party: a member's last floor was still being written: its plan read again.)
    if (this.record.kind === "tower") {
      const core = this.core();
      if ((this.record.tower?.recheckAt ?? Infinity) <= Date.now()) {
        core.towerRecheck(null);
        core.towerReread();
        await this.persist(core);
      }
      // (Its floor still showing under way: its room asked whether it's over, should the room's own word never have come.)
      const check = core.takeFloorCheck();
      if (check) {
        const done = await this.env.LOBBIES.get(this.env.LOBBIES.idFromName(check.lobby))
          .partyBattleDone(this.record.code, check.start)
          .catch(() => null);
        if (!this.record) return;
        const after = this.core();
        if (done) after.battleOver(check.start);
        else if (done === null) after.gameMissed(check.at);
        else after.gameStillOn(check.at);
      }
      await this.tickLead();
      return this.towerUpkeep();
    }
    await this.checkGame();
    if (!this.record) return;
    // (An away leader's hold ends, and a 50 v 50 party's search with nobody here stops.)
    this.core().tick();
    await this.askMatchmaker();
    if (!this.record) return;
    await this.persist(this.core());
    await this.cancelTickets();
  }

  /** An away leader's hold on the lead ends: it passes on (PartyCore.tick). */
  private async tickLead() {
    if (!this.record) return;
    const core = this.core();
    core.tick();
    await this.persist(core);
  }

  /**
   * A party whose leader isn't back from its game: whether the game is over, asked of its room (takeGameCheck). Nothing is saved here: the
   * alarm saves once, at its end (one cut off is run again by the platform).
   */
  private async checkGame() {
    const ask = this.core().takeGameCheck();
    if (!ask) return;
    const kind = this.record!.kind;
    const lobbies = () => this.env.LOBBIES.get(this.env.LOBBIES.idFromName(ask.lobby));
    const state: { is: "filling" | "on" | "over"; at?: number } | null = await (kind === "crowd"
      ? lobbies().crowdState(this.record!.members.find((m) => m.id === this.record!.leaderId)?.userId)
      : kind === "boss"
        ? lobbies().partyBattleDone(this.record!.code, ask.start).then((over) => ({ is: over ? ("over" as const) : ("on" as const) }))
        : this.env.SQUADS.get(this.env.SQUADS.idFromName(ask.lobby)).partyState(ask.pass)
    ).catch(() => null);
    if (!this.record) return;
    const core = this.core();
    if (!state) core.gameMissed(ask.at);
    else if (state.is === "filling") core.gameFilling(ask.at);
    else if (state.is === "over") core.gameOver(ask.at, state.at);
    else core.gameStillOn(ask.at);
  }

  /** A 50 v 50 party's search stopped with a ticket in the matchmaker's line: canceled there, in both queues (L5). */
  private async cancelTickets() {
    if (!this.record) return;
    const core = this.core();
    const tickets = core.takeDropTickets();
    if (!tickets.length) return;
    await this.persist(core);
    const queues = [this.record.queueName, this.record.poolName].filter((q): q is string => !!q);
    for (const t of tickets) for (const q of queues) await this.env.MATCHMAKER.get(this.env.MATCHMAKER.idFromName(q)).cancel(t).catch(() => undefined);
  }

  /** A 50 v 50 party's open invites in the database (its Find match dropped them). Best effort: they lapse anyway. */
  private async dropInvites() {
    if (!this.env.DB || !this.record) return;
    await dropPartyInvites(d1Sql(this.env.DB), this.record.code, Date.now()).catch(() => undefined);
  }

  /** In line: ask the Squads matchmaker for seats for the party (its answer: a lobby, or busy and when to ask again). */
  private async askMatchmaker() {
    if (this.asking || !this.record) return;
    const asking = this.core();
    const want = asking.takeQueue();
    if (!want) return;
    // (Who is checked below: the members as the seats' accounts were taken from them, whatever changes while it's read.)
    const asked = this.record.members.flatMap((m) => (m.userId && !m.bot ? [{ uid: m.userId, name: m.name }] : []));
    this.asking = true;
    try {
      await this.persist(asking);
      // A member in fair play's engine pool: the whole party queues in the pool's own queue (the server's record, never a browser's).
      const pooled = !!this.record.poolName && !!this.env.DB && (await anyPooled(d1Sql(this.env.DB), asked.map((m) => m.uid)).catch(() => false));
      if (!this.record) return;
      const queue = pooled ? this.record.poolName! : this.record.queueName;
      // Squads resting (a kill switch): the party waits in line with its line, asking again each minute, and goes in
      // once it's back. (A 50 v 50 party: 50 v 50's kill switch, the same way.)
      const part = this.record.kind === "crowd" ? "crowd" : "squads";
      const mm = this.env.MATCHMAKER.get(this.env.MATCHMAKER.idFromName(queue));
      const info = { size: want.size, pass: want.pass, ...(want.accounts ? { accounts: want.accounts } : {}) };
      // Ranked's leave rules (Dec 5): a member locked out of the mode (mode-ranks.ts modeLockOf: too many leaves among their last matches
      // in it) holds the party the same way, with its line, until the lock ends or they leave the party: a party never takes a locked
      // player in. Read before the party holds a ticket in line, as the solo queue's PLAY is.
      const locked = !want.ticket && !isPaused(this.env, part) ? await this.lockedMember(asked, part) : null;
      if (!this.record) return;
      // (A 50 v 50 party asks exactly as PLAY does, /api/play's Default: the same lobbies, the party's seats held whole under its pass.)
      const answer = isPaused(this.env, part)
        ? { busy: true as const, ticket: want.ticket ?? "", position: 0, waitSeconds: 60, retryMs: 60_000, message: pausedLine(part) }
        : locked !== null
          ? { busy: true as const, ticket: "", position: 0, waitSeconds: 60, retryMs: 60_000, message: partyLockedLine(locked) }
          : await (part === "crowd"
              ? mm.next(JSON.parse(JSON.stringify(modeSettings("crowd", { augments: true }))), this.record.fillMs, { botsOff: false, crowdWaitsForFull: true, ...(pooled ? { engine: true } : {}) }, want.ticket, info)
              : mm.next({}, this.record.fillMs, { squads: true, ...(pooled ? { engine: true } : {}) }, want.ticket, info)
            ).catch(() => null);
      if (!this.record) return;
      const core = this.core();
      core.answered(want.pass, answer);
      await this.persist(core);
    } finally {
      this.asking = false;
    }
  }

  /** The name of the first of these members locked out of the party's mode now (mode-ranks.ts modeRefusal); null: none. */
  private async lockedMember(members: readonly { uid: string; name: string }[], mode: RankMode): Promise<string | null> {
    const locks = await Promise.all(members.map((m) => modeRefusal(this.env, m.uid, mode)));
    return members[locks.findIndex((l) => l !== null)]?.name ?? null;
  }
}

/**
 * Whose search a request of the Squads lobby's is (engine.ts EnginePool): a check of one party's word (`~lone` a sample, `~spot` a spot
 * check) on Squads' checks' own slice of the day (ENGINE_SERVER.squadsShare), never the 50 v 50 judges' audits' (the outside review of Dec
 * 17: on the audits' row, about 34 lone lobbies spent every match's audits for the day) and never the match row that verdicts and
 * re-checks need; anything else (a verdict on two devices' dispute, a late answer's) a match's.
 */
export const squadsPool = (id: string): "squads" | "match" => (/~(lone|spot)$/.test(id) ? "squads" : "match");

/** A lone party's failed samples' notes still to go on their accounts' fair-play records (SquadsRecord.loneWhy; writeLoneStrikes). */
export const loneStrikesWaiting = (rec: Pick<SquadsRecord, "loneWhy">): boolean => Object.keys(rec.loneWhy ?? {}).length > 0;

/**
 * A lone party's failed samples (SquadsCore loneVerdict: `loneWhy`, by account), each on its account's fair-play record: a watch case by
 * "judges", so a person looks, as a 50 v 50 judge's strikes (recordJudgeStrikes: once per lobby and reason, so a write again adds
 * nothing). On their own, never with a reward's row (the outside review of Dec 17: the device's owner may have resigned, their row
 * written long before the sample answered). An account's notes leave the record once written (one added meanwhile stays for the next
 * pass); a write that fails throws, its notes and those after it kept for the next try. Answers how many accounts were written.
 */
export async function writeLoneStrikes(sql: Sql, rec: Pick<SquadsRecord, "code" | "createdAt" | "loneWhy">, now: number): Promise<number> {
  let written = 0;
  for (const [account, notes] of Object.entries(rec.loneWhy ?? {})) {
    const why = [...notes];
    if (why.length) await recordJudgeStrikes(sql, account, `${rec.code}:${rec.createdAt}`, why, now);
    const left = (rec.loneWhy?.[account] ?? []).filter((n) => !why.includes(n));
    if (left.length) rec.loneWhy![account] = left;
    else if (rec.loneWhy) delete rec.loneWhy[account];
    written++;
  }
  return written;
}

/** When the first reward held for fair play's picks may go anyway (writeRewardQueue), if one may still be held at `now`. */
export function heldUntil(rec: Pick<SquadsRecord, "rewardQueue">, now: number): number | null {
  const at = rec.rewardQueue.flatMap((r) => (!r.rankOnly && r.queuedAt !== undefined && r.queuedAt + SQUADS_LOBBY.fairHoldMs > now ? [r.queuedAt + SQUADS_LOBBY.fairHoldMs] : []));
  return at.length ? Math.min(...at) : null;
}

/**
 * The lobby's rewards waiting (`rewardQueue`), written in order, each taken out once written. At the first that fails, it and those
 * after it wait for the next try, each marked (its `failedAt`, the first time: one window for the queue), but those waiting anyway (the
 * review of #1116, N3). Answers how many went, the players the daily cap refused, and the failure (null: none failed; some may still
 * wait). Each goes with its person's fair play (the record's `fair`, as recorded by then; `mail`: fair play's emails), taken out of the
 * record once written (the review's m5). One whose person still has picks with the judge (`open`) waits for them, up to
 * SQUADS_LOBBY.fairHoldMs after it was queued (the known gap).
 *
 * The mode ranks (PR 4; the review of #1116, S1: only the rank waits): a reward that carries a Squads rank (squadsRankOf) goes in at
 * once, its XP, coins, crates and results row, the row waiting for its rank; the rank is written next, in the same pass when its place
 * can be compared with every other squad's (squadsSettled), else the entry stays queued for its rank alone (`rankOnly`) until it can.
 */
export async function writeRewardQueue(
  sql: Sql,
  rec: Pick<SquadsRecord, "code" | "createdAt" | "rewardQueue" | "unvouched" | "fair" | "fairV"> &
    Partial<Pick<SquadsRecord, "auto" | "test" | "testUsed" | "phase" | "squads" | "modes" | "placed" | "bracket" | "humans" | "etch" | "loneChecks">>,
  signedInOnly: boolean,
  paused: boolean,
  mail?: CaseMailer,
  open?: (playerId: string) => boolean,
  ranks: SquadsRanks = { on: false, penalties: true },
): Promise<{ written: number; refused: string[]; failure: unknown }> {
  let written = 0;
  const refused: string[] = [];
  // (Waiting this pass: a rank whose place can't be compared yet, or a reward held a moment for fair play's picks.)
  // (Or, the same moment at most, while the engine server checks a lone party's answer its squad rested on: its crates ride on it.)
  const sampled = (r: SquadsReward) => Object.values(rec.loneChecks ?? {}).some((c) => c.squads.includes(r.squadId));
  const waits = (r: SquadsReward, rank: SquadsRankWork | null, now: number) =>
    r.rankOnly ? !!rank && !rank.settled : r.queuedAt !== undefined && now < r.queuedAt + SQUADS_LOBBY.fairHoldMs && (!!open?.(r.playerId) || sampled(r));
  const done = (r: SquadsReward) => {
    const i = rec.rewardQueue.indexOf(r);
    if (i >= 0) rec.rewardQueue.splice(i, 1);
  };
  for (const r of [...rec.rewardQueue]) {
    const now = Date.now();
    const rank = squadsRankOf(rec, r, ranks);
    if (waits(r, rank, now)) continue;
    const whole = !r.rankOnly;
    try {
      if (whole) {
        // (Its rank's time is its row's: kept with it.)
        if (rank) r.queuedAt ??= now;
        const out = await writeReward(sql, rec.code, rec.createdAt, r, now, signedInOnly, paused, !!rec.unvouched?.[r.squadId], { moves: rec.fair?.[r.playerId] ?? [], mail }, rank, squadsEtch(rec, r));
        if (rec.fair?.[r.playerId]) {
          delete rec.fair[r.playerId];
          rec.fairV = (rec.fairV ?? 0) + 1;
        }
        written++;
        if (out === "refused") refused.push(r.playerId);
        if (!rank) {
          done(r);
          continue;
        }
        // Written but for its rank: queued for that alone (a failure of the reward's own write no longer counts against it).
        r.rankOnly = true;
        delete r.failedAt;
        if (!rank.settled) continue;
      }
      // Its rank (none: the ranks paused or turned off meanwhile, so the row stops waiting, unranked).
      await writeRank(sql, rec.code, rec.createdAt, r, Date.now(), rank);
      done(r);
      if (!whole) written++;
    } catch (e) {
      // (Every reward still in the queue, not only this one: the queue shares one window, so a lasting fault ends within one
      // MATCH_SAVE.strictMinutes, not one after another; the delta review's N2. But not one waiting anyway: its window starts when it
      // first fails itself, the review of #1116's N3.)
      for (const w of rec.rewardQueue) if (w === r || !waits(w, squadsRankOf(rec, w, ranks), now)) w.failedAt ??= now;
      return { written, refused, failure: e };
    }
  }
  return { written, refused, failure: null };
}

/** Whether Squads' rank is recorded now (mode-ranks.ts modeRanksOn) and ranked's leave rules apply (not PAUSE_LEAVE_PENALTIES). */
export interface SquadsRanks {
  on: boolean;
  penalties: boolean;
}

/**
 * What a reward's Squads rank needs (mode-ranks.ts recordModeRank): the lobby's squads, how they left, and whether its place can be
 * compared with every other squad's yet (`settled`: squadsSettled).
 */
export interface SquadsRankWork {
  entrants: SquadEntrant[];
  leave: boolean;
  penalties: boolean;
  settled: boolean;
}

/**
 * A reward's rank (the mode ranks, PR 4): null when it carries none (the ranks off, not a ranked lobby, no results row, a person whose
 * record wasn't read as they took their seat, or their squad's own match rested on its own party's devices: squadsEntrantsOf); else
 * the work for its write, `settled` once their place can be compared with every other squad's (squadsSettled).
 */
export function squadsRankOf(rec: Partial<Pick<SquadsRecord, "code" | "auto" | "test" | "testUsed" | "phase" | "squads" | "modes" | "placed" | "bracket" | "humans" | "unvouched">>, r: SquadsReward, ranks: SquadsRanks): SquadsRankWork | null {
  if (!ranks.on || !r.userId || !r.recorded || !rec.modes?.[r.playerId] || !rec.squads || !rec.placed || !rec.humans || !rec.phase) return null;
  // (A code that couldn't key its rank never carries one: every lobby's passes, mode-ranks.ts LOBBY_CODE.)
  if (!squadsRankedLobby({ auto: !!rec.auto, test: rec.test, testUsed: rec.testUsed }) || !LOBBY_CODE.test(rec.code ?? "")) return null;
  const entrants = squadsEntrantsOf({ squads: rec.squads, modes: rec.modes, placed: rec.placed, bracket: rec.bracket ?? null, humans: rec.humans, unvouched: rec.unvouched });
  if (!entrants.some((q) => q.people.some((p) => p.id === r.playerId))) return null;
  return { entrants, leave: !!r.resigned, penalties: ranks.penalties, settled: squadsSettled({ phase: rec.phase, placed: rec.placed }, entrants, r.squadId, r.placement) };
}

/**
 * Scoresheets (Dec 17; docs/areas/scoresheets.md): one reward's counts, or undefined when it doesn't count: a lobby that may count
 * (squadsRankedLobby: matchmade, no test), its squad's match not resting on its own party's devices (`unvouched`), another squad with a
 * person in it, and a results row to go with (`recorded`). Their own moves (SquadsRecord.etch) and a win (1st). Keyed by the lobby and
 * when it was made, as its results.
 */
export function squadsEtch(rec: Partial<Pick<SquadsRecord, "code" | "createdAt" | "auto" | "test" | "testUsed" | "squads" | "unvouched" | "etch">>, r: SquadsReward): ResultEtch | undefined {
  if (!r.recorded || !squadsRankedLobby({ auto: !!rec.auto, test: rec.test, testUsed: rec.testUsed }) || rec.unvouched?.[r.squadId]) return undefined;
  // (A person: a seat with a party (a bot's has none), not handed to a bot.)
  const others = (rec.squads ?? []).some((sq) => sq.id !== r.squadId && sq.players.some((p) => p.partyId !== null && !p.replacedByBot));
  if (!others) return undefined;
  const counts = gameEtchings(withResult(rec.etch?.[r.playerId] ?? emptyStats(), { won: r.placement === 1 && !r.resigned && !r.abandoned }));
  return Object.keys(counts).length ? { game: `${rec.code}:${rec.createdAt}`, counts } : undefined;
}

/** A reward's row counts for its rank (the profile's "Ranked", not "Casual"): another squad with a person to compare with. */
const countsFor = (rank: SquadsRankWork, r: SquadsReward) => rank.entrants.some((q) => q.id !== String(r.squadId) && q.people.length > 0);

/**
 * One reward, written so that writing it again changes nothing: its XP and play coins (keyed by the lobby: server/xp.ts; the
 * placement's bonus, PLAY_COINS.bonus.squads, for someone still in their seat who played half of its turns), its results row only if this account has none from
 * this lobby yet (code and creation), the Welcome Crate (once ever), and the crates as a ledger op keyed `squads:<code>:<created>:<ledger
 * id>` (Squads' own placement coins are gone since Nov 25: a reward queued before then pays its crates only). Throws if D1 fails, so the
 * lobby keeps it to try again; its XP and coins (one grant) too, until MATCH_SAVE.strictMinutes after its first failed try (`failedAt`):
 * then it's written without them (logged), as a 50 v 50 result's are (lobby-do.ts writeResult), so a lasting fault in them never costs
 * the placement, and a minute or two of D1 trouble never costs the coins (the review's M1). `unvouched`: this squad's bots only its own
 * party's devices moved (SquadsRecord.unvouched): its coins by the solo rule, no placement bonus (the review's m2). `fair`: their
 * judged picks in this lobby, recorded first as a 50 v 50 result's are (lobby-do.ts writeResult; once a lobby: recordFairPlay's `since`),
 * held to the same window as the XP. Its time is the result's (`queuedAt`: when the placement was decided, or the leave taken), never
 * this try's: the row's, the XP's day and the daily cap's. `rank`: it carries a Squads rank, so its row waits for it (results.rank_wait;
 * writeRank writes it).
 */
export async function writeReward(
  sql: Sql,
  code: string,
  created: number,
  r: SquadsReward,
  now: number,
  signedInOnly: boolean,
  paused = false,
  unvouched = false,
  fair: { moves: readonly FairMove[]; mail?: CaseMailer } = { moves: [] },
  rank: SquadsRankWork | null = null,
  etch?: ResultEtch,
): Promise<Outcome | null> {
  if (!r.userId) return null;
  const at = r.queuedAt ?? now;
  if (r.recorded) {
    const lenient = r.failedAt !== undefined && now - r.failedAt >= MATCH_SAVE.strictMinutes * 60_000;
    // Fair play (docs/decisions/2026-12-02-squads-fairplay.md): their picks, judged as a 50 v 50's, with Squads' own skips.
    if (fair.moves.length)
      await recordFairPlay(sql, r.userId, { lobby: code, mode: "squads", moves: fair.moves, since: created }, now, fair.mail).catch((e: unknown) => {
        if (!lenient) throw e;
        console.log(`fair play for squads ${code}: ${String(e)}`);
        countCall("squads.fairPlayFailed");
        return null;
      });
    // XP (Nov 9): your moves and time as this lobby counted them; a win is your squad winning the lobby (1st). Once: keyed by this
    // lobby (code and creation).
    const xp = await grantXp(sql, r.userId, {
      key: `squads:${code}:${created}`,
      facts: { ms: r.playMs ?? 0, moves: r.moves ?? 0, won: r.placement === 1, resigned: !!r.resigned, abandoned: !!r.abandoned },
      signedInOnly,
      now: at,
      paused,
      quest: "squads",
      // (Play coins, Nov 25: the placement's bonus for someone still in their seat when it was decided; one who resigned or left gets
      // none, and a squad on its own devices' word none either: its coins as solo's.)
      // (Under half of their seat's turns: no placement's bonus, as no crate, and not a win's in its place. Dec 24.)
      ...(r.resigned || r.abandoned ? {} : { coin: r.underHalf ? { winShare: 0 } : { squads: r.placement } }),
      ...(unvouched ? { soloCoins: true } : {}),
    }).catch((e: unknown) => {
      if (!lenient) throw e;
      console.log(`xp for squads ${code}: ${String(e)}`);
      countCall("squads.xpFailed");
      return null;
    });
    const result = { mode: "squads" as const, online: true, placement: r.placement, players: SQUADS.squadCount, teamWon: r.placement === 1, ranked: false, lobby: code, playMs: r.playMs ?? null, moves: r.moves ?? null, xp };
    if (rank) {
      // The Squads rank (PR 4; the review of #1116, S1): the row goes in now, waiting for its rank (rp null), labeled as it should end
      // ("Ranked" when another squad with a person is there to compare with and fair play doesn't hold them) and marked held as theirs is.
      const held = !(await eligibleForRanked(sql, r.userId));
      await recordResult(sql, r.userId, { ...result, ranked: countsFor(rank, r) && !held, held }, at, { since: created }, { pre: [], rp: null, waits: true }, etch);
    } else await recordResult(sql, r.userId, result, at, { since: created }, undefined, etch);
    // (A finished game: maybe the Welcome Crate, once ever: welcome.ts.)
    await grantWelcomeCrate(sql, r.userId, now).catch(() => false);
  }
  return grantReward(sql, r.userId, 0, r.crates, opKeys.squadsReward(code, created), at, squadsDailyCap(at));
}

/**
 * A reward's Squads rank, after its row (mode-ranks.ts recordModeRank: in one batch, the rank's compare-and-set from their own row
 * read fresh, a leave's mark, and the row's rank points and label, guarded on the row still waiting, so a retry never counts twice),
 * everyone else from the lobby's record (squadsRankOf), at the row's time. `rank` null: none any more (the ranks paused or turned off
 * meanwhile): the row stops waiting, unranked. Throws if D1 fails, so the lobby keeps it to try again; once lenient (MATCH_SAVE.
 * strictMinutes after its first failed try), a rank that still fails is logged and counted and the row stops waiting, unranked, so
 * nothing waits for good (as a 50 v 50 result's rank: lobby-do.ts writeResult).
 */
export async function writeRank(sql: Sql, code: string, created: number, r: SquadsReward, now: number, rank: SquadsRankWork | null): Promise<void> {
  if (!r.userId) return;
  const userId = r.userId;
  if (!rank) {
    await endRankWait(sql, userId, code, created);
    return;
  }
  const at = r.queuedAt ?? now;
  const lenient = r.failedAt !== undefined && now - r.failedAt >= MATCH_SAVE.strictMinutes * 60_000;
  try {
    const held = !(await eligibleForRanked(sql, userId));
    await recordModeRank(sql, userId, "squads", code, at, created, countsFor(rank, r) && !held, {
      rankOf: (fresh) => squadsRankOfPlayer(r.playerId, fresh, rank.entrants, at),
      leave: rank.leave,
      penalties: rank.penalties,
      held,
    });
  } catch (e) {
    if (!lenient) throw e;
    console.log(`squads rank for ${code}: ${String(e)}`);
    countCall("squads.modeRankFailed");
    await endRankWait(sql, userId, code, created);
  }
}

/**
 * Squads' daily cap (SQUADS_LOBBY.rewardsPerDay): fewer than that many Squads placement rewards (crates) in the account's ledger
 * since the UTC day began, checked in the same statement as this one goes in (two lobbies ending at once can't both pass it).
 */
export const squadsDailyCap =
  (now: number) =>
  (account: string): Cond =>
    cond(
      "(SELECT COUNT(*) FROM ledger WHERE account = ? AND reason = 'reward' AND leg = 0 AND op_id LIKE 'squads:%' AND created_at >= ?) < ?",
      account,
      Math.floor(now / 86_400_000) * 86_400_000,
      SQUADS_LOBBY.rewardsPerDay,
    );
