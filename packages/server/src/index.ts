import { stockfishRefuses } from "@chessroyale/chess";
import { AUTOCHESS_PVP, GUEST_LINES, LEAVES, OPS, PAYMENTS, RAID_SETTINGS, RANKED_EMAIL_LINE, SANTA_MATCH, WATCH_GUEST, WATCH_REFUSED, WEEKLY_CUP_TEXT, bossDef, bossIdFromLink, isGameCode, modeSettings, pawnColorOf, SERVER_LINES } from "@chessroyale/core";
import { Lobby } from "./lobby-do.ts";
import { SquadsLobby, SquadsParty } from "./squads-do.ts";
import { squadsTestAllowed, testLobbyOptions } from "./squads-lobby.ts";
import { Matchmaker, type DuelPlayAnswer } from "./matchmaker.ts";
import type { AcPlayer } from "@chessroyale/chess/autochess";
import { AutoChessGame } from "./autochess-do.ts";
import { acInviteBetween, acInviteFrom, areFriends, blocksOf, endAcInvite, mayInvite, sendInvite } from "./friends.ts";
import { wornLook } from "./locker.ts";
import { seatName } from "./text-filter.ts";
import { DuelGame, refusedSocket } from "./duel-do.ts";
import { EventRoom } from "./event-do.ts";
import { forgetKept, handleEventsApi } from "./events-api.ts";
import { eventsCron } from "./events-cron.ts";
import { inCupPlay } from "./events.ts";
import { LiveHub, liveHub } from "./live-hub.ts";
import { appFile, secured } from "./security-headers.ts";
import { handleSoundtrack } from "./soundtrack.ts";
import { cachedUserId } from "./presence.ts";
import { TOWER_PARTY_LINES } from "./squads-party.ts";
import { openLobbyCode, randomCode } from "./codes.ts";
import { pruneMatches, pruneSantaMatches, santaPrizeResponse, startSantaMatch } from "./santa-match.ts";
import { askedRun } from "./santa-run.ts";
import { SNOWMAN, breakWallResponse, championShownResponse, snowmanQuestResponse, startSnowmanMatch } from "./snowman-quest.ts";
import { MATCH_ENDED } from "./lobby.ts";
import { towerUnlocks } from "./tower.ts";
import { d1Sql, ensureSchema, lobbyResult, purgeEmailCodes, purgeSessions, sha256, type Sql, type User, flagsOf, getUser, userFromToken } from "./accounts.ts";
import { guestGate } from "./guest-gate.ts";
import { purgeTokenDrops } from "./boss-tokens.ts";
import { eraseClosed, purgeIdleGuests } from "./account-data.ts";
import { purgeReplays } from "./judge-replays.ts";
import { eraseOldSales, retryRefunds, stuckRefunds } from "./purchases.ts";
import { handleStripeWebhook, sweepCheckouts } from "./checkout.ts";
import { disputeAsker, refundSender, stripeOf } from "./stripe.ts";
import { coinsDay, ledgerCheck, ledgerCheckDue } from "./ledger.ts";
import { duelEntrant, duelPgnOf, purgeConduct, purgeDuelGames, rankedLeaves } from "./ranked.ts";
import { handleTestLadder, seatTestLadder, testLadderCode, testLadderOn, testLadderTicket } from "./test-ladder.ts";
import { handleSantaUnlock } from "./santa-unlock.ts";
import { lockRefusal, modeRefusal, type ModeRefusal } from "./mode-ranks.ts";
import { payPointsBackNow } from "./rank-protection.ts";
import { orElse, overloadAnswer, overloaded, readTogether } from "./reads.ts";
import { DEVICE_COOKIE, SESSION_COOKIE, SIGN_IN_TO_PLAY, accountOf, accountOr503, handleAccountApi, isSignedIn, readCookie, signInRequired, withSecrets, type AccountEnv, type WaitUntil } from "./api.ts";
import { banCheck, letGoOld, placeWaiting } from "./fairplay.ts";
import { BAN_COOKIE, BAN_HEADER, UNMARK, banAnswer, banGate } from "./ban-gate.ts";
import { caseMailer } from "./fairplay-mail.ts";
import { handleContact, pruneContact } from "./contact.ts";
import { handleNeedsAdmin } from "./needs-admin.ts";
import { handleAdmin, isAdmin, playsAsAdmin, testSwitchesOn, type AdminEnv } from "./admin.ts";
import { handleTestAccounts } from "./test-accounts.ts";
import { handleResidents, residentGate } from "./residents.ts";
import { residentsHostTick, type ResidentsHostEnv } from "./residents-host.ts";
import { handleFriendBots } from "./friend-bots.ts";
import { asksTestSwitches, lobbyOptions } from "./lobby-options.ts";
import { deepCheckRun } from "./fairplay-deep.ts";
import { filesRun } from "./fairplay-file.ts";
import { bossGuardRun } from "./fairplay-bosses.ts";
import { containerSearch } from "./fairplay-engine.ts";
import { JUDGE_BODY_MAX, acceptJudging, duelRun, noticedHold } from "./fairplay-duel.ts";
import { readCapped, readJson } from "./body.ts";
import { REGION_HINT, queueName, regionOf, type AcInvite, type SearchId } from "./queue.ts";
import { TOO_MANY, callerNetwork, rateLimited } from "./limits.ts";
import { chatRoomOf, expireTownCache, signedInReader, townOpenParties } from "./town-chat-api.ts";
import { friendsOn, handleFriendsApi } from "./friends-api.ts";
import { hasConfirmedEmail } from "./signed-in.ts";
import { handleTradesApi } from "./trades-api.ts";
import { pruneTrades } from "./trades.ts";
import { foldEtchings } from "./scoresheets-store.ts";
import { handleLadder } from "./ladder.ts";
import { countCall, countRoute, opsStats, routeOf } from "./ops.ts";
import { counted } from "./query-count.ts";
import { codeInPath, guardEntries, handleProblems, pruneProblems, serverError } from "./problems.ts";
import { handleOpsAdmin } from "./ops-admin.ts";
import { handlePaymentsAdmin } from "./payments-admin.ts";
import { controlFront, handleControl, isControlPath, onControlHost } from "./control.ts";
import type { ControlEnv } from "./control-call.ts";
import { isTester } from "./testers.ts";
import { handleTestersAdmin } from "./testers-admin.ts";
import { checkAlerts, type AlertEnv } from "./alerts.ts";
import { pruneChatMod } from "./chat-mod.ts";
import { e2eSql, e2eWorker, type E2eSqlEnv } from "./e2e-sql.ts";
import type { AccessEnv } from "./access.ts";
import { SERVER_RECHECK_NODES, serverScoreAt, warmEngine, type EngineEnv } from "./engine.ts";
import { takeEngineCall } from "./engine-calls.ts";
import { isPaused, pausedResponse, switchStatus, type KillSwitchEnv } from "./kill-switches.ts";
import { purgePasswordTries } from "./passwords.ts";
import { purgeClaims } from "./typed-emails.ts";

/** The most POST /api/engine/score reads (bytes): a position and up to 8 moves fit in far less; the container itself takes at most 4,096. */
const ENGINE_SCORE_BODY_MAX = 4_096;

export { Lobby, SquadsLobby, SquadsParty, Matchmaker, LiveHub, DuelGame, AutoChessGame };
export { EventRoom };
export { EngineServer } from "./engine.ts";
export { ResidentsHost } from "./residents-host.ts";

// The Durable Objects' entry points (their fetch, WebSocket handlers, alarm and the methods the Worker calls): an
// error in one is logged and counted (problems.ts), then thrown on as before.
guardEntries(Lobby, "Lobby", ["fetch", "webSocketMessage", "webSocketClose", "alarm", "exists", "status", "create", "joinable", "reserve", "reserveParty", "release", "hurry", "reportLines"]);
guardEntries(SquadsLobby, "SquadsLobby", ["fetch", "webSocketMessage", "webSocketClose", "alarm", "exists", "status", "create", "reserve"]);
guardEntries(SquadsParty, "SquadsParty", ["fetch", "webSocketMessage", "webSocketClose", "alarm", "create", "status", "crowdMayInvite", "crowdInvited", "crowdUninvited"]);
guardEntries(Matchmaker, "Matchmaker", ["next", "duelNext", "autochessNext", "cancel"]);
guardEntries(DuelGame, "DuelGame", ["fetch", "webSocketMessage", "webSocketClose", "alarm", "exists", "status", "create", "abandon", "reportLines"]);
guardEntries(AutoChessGame, "AutoChessGame", ["fetch", "webSocketMessage", "webSocketClose", "alarm", "status", "create", "abandon"]);
guardEntries(LiveHub, "LiveHub", ["seen", "arrive", "report", "forget", "liveCounts", "players", "health", "presence", "chatRead", "chatPost", "chatIcon", "chatRemove", "reportLines", "alarm"]);

export interface Env extends AccountEnv, EngineEnv, AdminEnv, AccessEnv, KillSwitchEnv, E2eSqlEnv, AlertEnv, ResidentsHostEnv {
  LOBBIES: DurableObjectNamespace<Lobby>;
  /** Squads: one object per lobby, and one per party (squads-do.ts). */
  SQUADS: DurableObjectNamespace<SquadsLobby>;
  PARTIES: DurableObjectNamespace<SquadsParty>;
  /** Ranked 1 v 1: one object per game (duel-do.ts). */
  DUELS: DurableObjectNamespace<DuelGame>;
  /** Casual Auto Chess between two people: one object per game (autochess-do.ts). Optional: a server without it has none. */
  AUTOCHESS?: DurableObjectNamespace<AutoChessGame>;
  /** The Weekly Cup: one object per week's event, its clock (event-do.ts). Optional: a server without it has no events. */
  EVENTS?: DurableObjectNamespace<EventRoom>;
  /** "1" (local and e2e only, never production): anyone may use Squads' test controls (else admins only). */
  SQUADS_TEST?: string;
  /**
   * "1" (local and e2e only, never production): everyone in a lobby counts as an admin for the Maia boss (BOSS_BRAIN:
   * a lobby of admins only meets it while it's off for players), so a test can play an online battle on Maia. Only a
   * device that may run Maia (an admin's, in the app) loads it; the rest play Stockfish's move as host.
   */
  MAIA_TEST?: string;
  MATCHMAKER: DurableObjectNamespace<Matchmaker>;
  LIVE?: DurableObjectNamespace<LiveHub>;
  ASSETS: Fetcher;
  /** Seconds a matchmade lobby waits for players before bots fill it (default 60; shorter for local tests). */
  MATCH_FILL_SECONDS?: string;
  /**
   * Milliseconds of the Hidden Boss's cutscene's hold (RECLUSE_CUTSCENE.holdMs, about 104 s), only where TEST_SWITCHES is "1" (the
   * e2e: the scene plays sped up to fit it, fitCutscene); ignored elsewhere.
   */
  CUTSCENE_HOLD_MS?: string;
  /** Load-test counters at /api/ops/stats, for requests with this as their x-ops-key (unset in production). */
  OPS_STATS?: string;
  /** "1" on staging for load tests from one machine: the per-address rate limit is off (never in production). */
  LOAD_TEST?: string;
  /** "1": friends and invites switched off for everyone (a kill switch, kill-switches.ts, as every PAUSE_ variable). */
  PAUSE_FRIENDS?: string;
}

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store", ...headers } });

export default {
  /**
   * Every request: an error anywhere in it is logged and counted (problems.ts), and the answer is a plain 500, or "busy" when the
   * database was overloaded (reads.ts overloadAnswer, Dec 21). Every answer but a socket's
   * carries the security headers (security-headers.ts `secured`; Dec 17).
   */
  async fetch(request: Request, rawEnv: Env, ctx: ExecutionContext): Promise<Response> {
    let res: Response;
    try {
      res = await handle(request, rawEnv, ctx);
    } catch (e) {
      const url = new URL(request.url);
      serverError(rawEnv, { kind: "fetch", route: routeOf(request.method, url.pathname), code: codeInPath(url.pathname) }, e, (p) => ctx.waitUntil(p));
      res = overloaded(e) ? overloadAnswer(request.method, url) : json({ message: SERVER_LINES.wentWrong }, 500);
    }
    return res.status === 101 || res.webSocket ? res : secured(res);
  },

  /**
   * The Worker's schedule (wrangler.jsonc, every 15 minutes): the jobs below, each `step` apart: one that throws is logged and counted like
   * any other error, and the ones after it still run. Every job's D1 queries count on one counter (query-count.ts), as D1 counts a run's:
   * the short jobs first, each bounded by its own limits, then idle guests and fair play's three share what's left of OPS.schedule.queries.
   * Each of those takes the ones waiting longest (or its own order) and goes on at the next run, and what one doesn't need goes to the next.
   */
  async scheduled(event: ScheduledController, rawEnv: Env, ctx: ExecutionContext): Promise<void> {
    if (!rawEnv.DB) return;
    const db = rawEnv.DB;
    const run = counted(d1Sql(db));
    const by: Record<string, number> = {};
    const failed = (route: string) => (e: unknown) => serverError(rawEnv, { kind: "cron", route }, e, (p) => ctx.waitUntil(p));
    /** One job, its queries counted; one that throws is logged and answers undefined. */
    const step = async <T>(route: string, job: (sql: Sql) => Promise<T> | T): Promise<T | undefined> => {
      const own = counted(run.sql);
      try {
        return await job(own.sql);
      } catch (e) {
        failed(route)(e);
        return undefined;
      } finally {
        if (own.used()) by[route] = own.used();
      }
    };
    /** What a job may spend when `jobs` of them, itself included, share what's left of the run's queries. */
    const share = (jobs: number) => Math.max(0, Math.floor((OPS.schedule.queries - run.used()) / jobs));

    // Alerts to Discord (alerts.ts): apart from the jobs below, so a database that doesn't answer still pages.
    ctx.waitUntil(step("alerts", (sql) => checkAlerts(rawEnv, sql, Date.now())));
    // The Weekly Cup (events-cron.ts): this week's and next week's rows, the event's clock woken from half an hour before its start, and
    // the prizes moved on (fair play's checks, then paid or to a person). Apart, so a slow step never holds up the jobs below.
    ctx.waitUntil(step("events", (sql) => eventsCron(rawEnv, sql, Date.now())));
    // The residents' host (residents-host.ts): kept up while RESIDENTS_HOST_ON is "1", stopped while off or paused. Apart too.
    ctx.waitUntil(
      step("residents-host", async () => {
        const did = await residentsHostTick(rawEnv);
        if (did) console.log(`residents host: ${did}`);
      }),
    );
    const jobs = async () => {
      // (The tables every job reads: without them none can run, so this alone stops the rest.)
      await ensureSchema(run.sql, db);
      await step("prune", (sql) => pruneProblems(sql, Date.now()));
      // Messages sent from /contact, once their time after our answer is over (contact.ts; the privacy policy says how long).
      await step("contact", (sql) => pruneContact(sql, Date.now()));
      // Sign-in code records an hour old, or a day once a wrong code was tried (the privacy policy says so).
      await step("codes", (sql) => purgeEmailCodes(sql, Date.now()));
      // Wrong passwords' counts, once their hour is over (passwords.ts).
      await step("password-tries", (sql) => purgePasswordTries(sql, Date.now()));
      // The step that asks for a username, once its minutes are over, and its wrong usernames' counts after a day (typed-emails.ts).
      await step("email-claims", (sql) => purgeClaims(sql, Date.now()));
      // Expired sessions (accounts.ts; the privacy policy says how long they're kept).
      await step("sessions", (sql) => purgeSessions(sql, Date.now()));
      // (Dec 2's guest 50 v 50 claims went on Dec 14 with the game they counted: the table is dropped by the schema, accounts.ts.)
      // The judges' checks waiting for the residents' host past JUDGE_REPLAY.keepHours: deleted unreplayed, striking no one (judge-replays.ts).
      await step("replays", async (sql) => {
        const n = await purgeReplays(sql, Date.now());
        if (n) console.log(`judges: ${n} replays past their keep deleted unreplayed`);
      });
      // Chat moderation's decisions past keeping (chat-mod.ts).
      await step("chat", (sql) => pruneChatMod(sql, Date.now()));
      // Friend trades: open ones nobody changed in TRADES.openHours end, records past TRADES.keepDays go (trades.ts).
      await step("trades", (sql) => pruneTrades(sql, Date.now()));
      // Santa's matches past the day their limit counts them (santa-match.ts), and the Abominable Snowman's (snowman-quest.ts).
      await step("santa", (sql) => pruneSantaMatches(sql, Date.now()));
      await step("snowman", (sql) => pruneMatches(sql, Date.now(), SNOWMAN.table));
      // Scoresheets: games listed past TRACKERS.voidDays folded into their etchings' counts (scoresheets-store.ts).
      await step("etchings", (sql) => foldEtchings(sql, Date.now()));
      // Ranked 1 v 1's games past keeping, slimmed to who, when and the points (ranked.ts: RANKED_1V1.gamesKeepDays, longer for a
      // player in a fair-play review).
      await step("duels", (sql) => purgeDuelGames(sql, Date.now()));
      // Marks for leaving ranked games early past keeping (ranked.ts: LEAVES.keepDays).
      await step("conduct", (sql) => purgeConduct(sql, Date.now()));
      // Boss token drops past keeping (boss-tokens.ts: DROPS_KEEP_DAYS; the window needs one day).
      await step("tokens", (sql) => purgeTokenDrops(sql, Date.now()));
      // Closed accounts past their days (closings.ts), erased as Delete account erases them (account-data.ts eraseClosed), the
      // live hub forgetting each as Delete account's route has it do.
      await step("closed", async (sql) => {
        const forget = rawEnv.LIVE ? (id: string) => liveHub(rawEnv).forgetAccount(id) : undefined;
        const { erased } = await eraseClosed(sql, Date.now(), forget, failed("closed"));
        if (erased) console.log(`closed accounts: ${erased} erased after their days`);
      });
      // (Without the secrets nothing is sent: refunds, checkouts and fair play's mail wait for the next run.)
      const secrets = await step("secrets", () => withSecrets(rawEnv));
      // Refunds whose money failed to send, sent again (purchases.ts retryRefunds, Dec 3) through Stripe where a key is set (PR 8:
      // stripe.ts refundSender lists the payment's refunds first, so a retry never refunds twice); ones past the retry hours alert ops.
      if (secrets)
        await step("refunds", async (sql) => {
          const n = await retryRefunds(sql, Date.now(), refundSender(secrets), failed("refunds"));
          if (n) console.log(`refunds: ${n} sent on a retry`);
        });
      await step("refunds-stuck", async (sql) => {
        const n = await stuckRefunds(sql, Date.now());
        if (n) failed("refunds")(new Error(`refunds: ${n} still pending past ${PAYMENTS.refundRetryHours} hours: check each payment's refunds in Stripe, then send what's still owed by hand in its Dashboard, which settles ours`));
      });
      // Checkouts past their minutes whose Stripe events never came (PR 8, the review's m2): asked of Stripe, expired or credited.
      if (secrets)
        await step("checkouts", async (sql) => {
          const stripe = stripeOf(secrets);
          const n = stripe ? await sweepCheckouts(sql, stripe, Date.now(), failed("checkouts")) : 0;
          if (n) console.log(`checkouts: ${n} settled by the sweep`);
        });
      // A deleted account's sales records past PAYMENTS.salesKeepYears (the privacy policy's years), erased (purchases.ts eraseOldSales).
      await step("sales", (sql) => eraseOldSales(sql, Date.now()));
      // The item ledger's daily check (ledger.ts): every account whose balances and ledger disagree, logged with what differs, and
      // one error for /admin/ops saying how many.
      if (ledgerCheckDue(event.scheduledTime)) {
        // The day's coins, one line (Dec 3, the money review: coins made by reason and coins taken away, from the ledger).
        await step("coins", async (sql) => console.log({ ops: "coins", ...(await coinsDay(sql, Date.now())) }));
        await step("ledger", async (sql) => {
          const off = await ledgerCheck(sql, OPS.ledgerCheck.accounts);
          for (const d of off) console.error({ ops: "ledger", user: d.user, account: d.account, mismatches: d.mismatches });
          if (off.length) throw new Error(`ledger check: ${off.length >= OPS.ledgerCheck.accounts ? "at least " : ""}${off.length} accounts' balances and ledger disagree`);
        });
      }
      // Rank Protection's points back (rank-protection.ts): what the last day's bans owe, listed again (a game or result written after
      // the ban), then what isn't paid yet (its own try failed, or PAUSE_POINTS_BACK held it).
      await step("points-back", (sql) => payPointsBackNow(sql, rawEnv, Date.now(), { relist: true }));

      // ---- The jobs that share what's left, each going on at the next run ----
      // Guests unused for GUEST.idleDays erased as Delete account erases them (Dec 3, the accounts audit's issue 4: account-data.ts
      // purgeIdleGuests; the privacy policy says how long each is kept).
      await step("guests", async (sql) => {
        const r = await purgeIdleGuests(sql, Date.now(), failed("guests"), share(4));
        if (r.erased) console.log(`idle guests: ${r.erased} erased${r.kept ? `, ${r.kept} kept (back meanwhile, or failed)` : ""}`);
      });
      // Fair play's boss results guard (fairplay-bosses.ts): players with boss battles it hasn't weighed yet, flagged when their wins are
      // improbable for their online strength (never a ban, never the pool); then old battles go.
      await step("boss-guard", async (sql) => {
        const r = await bossGuardRun(sql, Date.now(), { queries: share(3) });
        if (r.flagged) console.log(`boss results guard: ${r.players} players weighed, ${r.flagged} flagged`);
        // (A player's weigh that failed: the run went on without them; /admin/ops hears of it.)
        if (r.failed) throw new Error(`boss results guard: ${r.failed} of ${r.players} players' weighs failed`);
      });
      // Fair play: cheating reports made during a match that has ended since ask for the deep check, and cases that rest only on the rules
      // that ended on Dec 31 are read again (fairplay.ts).
      await step("fairplay-reports", (sql) => placeWaiting(sql, Date.now()));
      await step("fairplay-old-cases", (sql) => letGoOld(sql, Date.now()));
      // Fair play's full files (fairplay-file.ts): every check on the stored games of a player two people reported, sent to review or the pool, or
      // at 1 v 1's watch, for a person to look at. Bounded by its own limits; nothing acts on them.
      await step("fairplay-files", async (sql) => {
        const r = await filesRun(sql, Date.now(), failed("fairplay-files"));
        if (r.built) console.log(`fair play full files: ${r.built} built`);
      });
      // Fair play's deep re-check of flagged players' moves on the engine server (cases in review at once, the rest off-peak).
      const mail = secrets && caseMailer(secrets);
      await step("fairplay-deep", async (sql) => {
        const search = containerSearch(rawEnv);
        if (!search) return;
        const r = await deepCheckRun(sql, search, Date.now(), { mail, queries: share(2), failed: failed("fairplay-deep") });
        if (r.searches) console.log(`fair play deep re-check: ${r.searches} searches, ${r.matches} matches done`);
      });
      // Ranked 1 v 1's checks (fairplay-duel.ts): games our residents' program didn't score in time settle with what came (its deep
      // check runs on its own host: residents.ts).
      await step("fairplay-duel", async (sql) => {
        const r = await duelRun(sql, Date.now(), { queries: share(1) });
        if (r.settled) console.log(`fair play 1 v 1: ${r.settled} games settled`);
        if (r.failed) throw new Error(`fair play 1 v 1: ${r.failed} games failed to settle`);
      });
      console.log({ ops: "schedule", queries: run.used(), by });
    };
    ctx.waitUntil(jobs().catch(failed("scheduled")));
  },
} satisfies ExportedHandler<Env>;

/**
 * The soundtrack (soundtrack.ts), for an account only: guests cost the server nothing (Eric, Dec 14). No session: 401, with nothing read;
 * a session with no account behind it: the same answer. The account is read once, for both questions: is there one, does it play as an admin's
 * (admin.ts playsAsAdmin). `?as=player`: the app's own word for the same. Where sign-in isn't set up (local, the e2e), a guest's account will do, as everywhere.
 */
async function soundtrackRoute(request: Request, rawEnv: Env, url: URL, waitUntil: WaitUntil): Promise<Response> {
  const env = await withSecrets(rawEnv);
  const who = readCookie(request, SESSION_COOKIE) ? await accountOr503(request, env, waitUntil) : null;
  if (who instanceof Response) return who;
  if (!who || (signInRequired(env) && !isSignedIn(who))) return json({ message: GUEST_LINES.account, signUp: true }, 401, { "cache-control": "no-store" });
  return handleSoundtrack(request, url.pathname, rawEnv.ASSETS, url.searchParams.get("as") !== "player" && playsAsAdmin(env, who, request), Date.now());
}

async function handle(request: Request, rawEnv: Env, ctx: ExecutionContext): Promise<Response> {
  const url = new URL(request.url);
  // (The admin pages, fair play's, payments' and ops', are the Worker's own; everything else outside /api is the app. Every /admin/* path
  // reaches the Worker first (wrangler.jsonc's run_worker_first), so this list alone decides: a new admin page goes here.)
  const admin = /^\/admin\/(needs|fairplay|payments|ops|events|testers)(\/|$)/.test(url.pathname);
  // (The soundtrack's songs: through the same gates as the API's requests, then `soundtrackRoute`.)
  const tracks = url.pathname.startsWith("/tracks/");
  // The Control Room's own address (control.ts, docs/areas/control-room.md): its pages and actions, and today's admin pages behind its locks,
  // nothing else. On the game's address none of it exists, its built files included.
  const control = onControlHost(rawEnv as ControlEnv, url);
  if (control ? !admin && !isControlPath(url.pathname) : isControlPath(url.pathname)) return json({ message: "Not found" }, 404);
  // (The app's page, handed on under the app's own headers: security-headers.ts `appFile`, never the API's policy, which would blank it.)
  if (!url.pathname.startsWith("/api/") && !admin && !tracks && !control) return appFile(rawEnv.ASSETS, request);
  // One Origin check for every request that changes something, the API's and the admin pages' (Dec 3, the accounts audit; it replaces the
  // copies each route had): a browser sends Origin with every request that isn't a GET, so one from another site (or "null") is refused
  // here, before any route runs. A request with no Origin is no browser's (a script: the residents program, the e2e's own requests, a
  // service token through Access), so it carries no player's cookie unasked, and goes on to its route's own checks.
  // docs/decisions/2026-12-03-one-origin-check.md.
  if (crossOrigin(request, url)) return json({ message: "Not from here." }, 403);
  // Load-test counters (OPS_STATS set, and the matching key): see ops.ts.
  if (url.pathname === "/api/ops/stats" && rawEnv.OPS_STATS && request.headers.get("x-ops-key") === rawEnv.OPS_STATS) {
    return json(opsStats(url.searchParams.get("reset") === "1"));
  }
  const t = Date.now();
  // (This instance's copy of the town's chat goes once it's a moment old: town-chat-api.ts.)
  expireTownCache(t);
  // Rate limits (limits.ts): a friendly 429 with when to try again.
  const wait = rateLimited(
    {
      ip: callerNetwork(request),
      session: readCookie(request, SESSION_COOKIE),
      play: request.method === "POST" && (url.pathname === "/api/play" || url.pathname === "/api/lobby" || url.pathname === "/api/1v1/play" || url.pathname === "/api/autochess/play" || /^\/api\/squads\/(play|party|lobby)$/.test(url.pathname) || url.pathname === "/api/boss/party" || url.pathname === "/api/crowd/party" || url.pathname === "/api/tower/party" || url.pathname === "/api/dungeon/santa" || url.pathname === "/api/dungeon/snowman"),
      friends: request.method === "POST" && url.pathname.startsWith("/api/friends/"),
      search: request.method === "GET" && url.pathname === "/api/friends/search",
      trades: request.method !== "GET" && (url.pathname === "/api/trades" || url.pathname.startsWith("/api/trades/")),
      dungeonSaves: request.method === "POST" && url.pathname === "/api/dungeon/run",
      tracks,
    },
    t,
    rawEnv.LOAD_TEST === "1",
  );
  if (wait !== null) {
    countRoute("429", 0);
    return json({ message: TOO_MANY, retryMs: wait }, 429, { "retry-after": String(Math.ceil(wait / 1000)) });
  }
  if (control) {
    const opts = { now: t, waitUntil: (p: Promise<unknown>) => ctx.waitUntil(p) };
    const env = (await withSecrets(rawEnv)) as ControlEnv;
    if (!admin) return (await handleControl(request, env, opts)) ?? json({ message: "Not found" }, 404);
    const on = await controlFront(request, env, opts);
    if (on instanceof Response) return on;
    request = on;
  }
  // A ban means you can't sign in (Eric, Nov 13; ban-gate.ts): a banned session, or a browser marked banned with no live session, gets
  // the ban answer on every /api/* route (the lobbies' WebSockets too), before the route runs. Not the admin pages (only admins see them,
  // and an admin's browser that met a ban can still lift it: the review of #687, M1), nor the e2e's own database route.
  const gate = !admin && rawEnv.DB && !(rawEnv.E2E_SQL && url.pathname === "/api/e2e/sql") ? await banGate(d1Sql(rawEnv.DB), rawEnv.DB, request, t) : null;
  if (gate && "refused" in gate) {
    countRoute("banned", Date.now() - t);
    return gate.refused;
  }
  // The residents' switches (PAUSE_RESIDENTS, or RESIDENTS_PLAY "0"; residents.ts): a resident's session gets 503 on every /api/* route
  // (the rooms' WebSockets too). It reads nothing the ban gate didn't.
  const residentRefused = !admin && !(rawEnv.E2E_SQL && url.pathname === "/api/e2e/sql") ? await residentGate(rawEnv, request, t) : null;
  if (residentRefused) {
    countRoute("residents-paused", Date.now() - t);
    return residentRefused;
  }
  // Guests where sign-in is set up (Eric, Dec 14: "I don't want anything wasting our server resources for them"; guest-gate.ts): a request
  // with no signed-in session reaches only the few routes a guest's device needs (core's guestMayCall) and the machines' own; every other
  // route answers the sign-up line, before it runs. Its session's read is the ban gate's, kept. Where sign-in isn't set up, nothing.
  // (The soundtrack asks for an account itself, below.)
  // (The sign-in secrets from the Secrets Store decide whether sign-in is set up: withSecrets, kept 5 minutes.)
  const guestRefused = !admin && !tracks && rawEnv.DB ? await guestGate(d1Sql(rawEnv.DB), await withSecrets(rawEnv), request, url, t) : null;
  if (guestRefused) {
    countRoute("guest", Date.now() - t);
    return guestRefused;
  }
  const res = await (tracks ? soundtrackRoute : route)(request, rawEnv, url, (p) => ctx.waitUntil(p));
  const ms = Date.now() - t;
  countRoute(tracks ? "GET /tracks" : routeOf(request.method, url.pathname), ms);
  // How long the Worker took (the load test reads it; browsers show it in their network panel).
  if (res.status === 101 || res.webSocket) return res;
  const out = new Response(res.body, res);
  out.headers.append("server-timing", `app;dur=${ms}`);
  // (A browser's ban mark whose account isn't banned any more: taken away. The browser is a guest again, free to sign in. Not when the
  // route itself gave the ban answer, a mark of its own: a refused sign-in, PLAY's evasion check. The review of #687, minor 1.)
  if (gate && !res.headers.has(BAN_HEADER) && !res.headers.getSetCookie().some((c) => c.startsWith(`${BAN_COOKIE}=`))) out.headers.append("set-cookie", UNMARK);
  return out;
}

/** A request that changes something (not a GET or HEAD) sent by a page on another site: its Origin is there and isn't this site's. */
export const crossOrigin = (request: Request, url: URL): boolean => {
  if (request.method === "GET" || request.method === "HEAD") return false;
  const origin = request.headers.get("origin");
  return origin !== null && origin !== url.origin;
};

async function route(request: Request, rawEnv: Env, url: URL, waitUntil: WaitUntil): Promise<Response> {
  // POST /api/e2e/sql: the e2e tests' writes to the local database, on its one writer (e2e-sql.ts; the e2e's local server only).
  // (And GET /api/e2e/sw.js: the next deploy's service worker, for a test of a tab left open across a deploy.)
  if (rawEnv.E2E_SQL) {
    const sql = await e2eSql(request, url, rawEnv);
    // (The test's write is seen at once: the Weekly Cup's copies kept a few seconds are dropped, events-api.ts forgetKept.)
    if (sql) forgetKept();
    const res = sql ?? (await e2eWorker(url, rawEnv));
    if (res) return res;
  }
  // GET /api/status → { paused, banner }: the kill switches that are off and the maintenance banner (kill-switches.ts).
  if (url.pathname === "/api/status" && request.method === "GET") return json(switchStatus(rawEnv));
  {
    // POST /api/problems: errors a device caught, or the feedback sheet's report (a bug, feedback, an idea: problems.ts).
    // (With the sign-in secrets: a guest's device sends only its errors where sign-in is set up.)
    if (url.pathname === "/api/problems") return handleProblems(request, await withSecrets(rawEnv), waitUntil);
    // POST /api/contact: a message to us from the form at /contact, signed in or not (contact.ts).
    if (url.pathname === "/api/contact") return handleContact(request, rawEnv);
    // (The sign-in secrets may live in the Secrets Store: read them as strings.)
    const env = await withSecrets(rawEnv);
    // POST /api/stripe/webhook: Stripe's events (payments PR 8, checkout.ts): its signature checked first, no session or cookie. A
    // handler that fails answers 500 (and /admin/ops hears of it), so Stripe sends the event again.
    if (url.pathname === "/api/stripe/webhook" && request.method === "POST") {
      const sql = rawEnv.DB ? d1Sql(rawEnv.DB) : null;
      if (sql && rawEnv.DB) await ensureSchema(sql, rawEnv.DB);
      try {
        return await handleStripeWebhook(request, env, {
          sql,
          forget: rawEnv.LIVE ? (id) => liveHub(rawEnv).forgetAccount(id) : undefined,
          alert: (message) => serverError(rawEnv, { kind: "stripe", route: "/api/stripe/webhook" }, new Error(message), waitUntil),
        });
      } catch (e) {
        serverError(rawEnv, { kind: "stripe", route: "/api/stripe/webhook" }, e, waitUntil);
        return json({ message: SERVER_LINES.didntGo }, 500);
      }
    }
    // Test accounts (admins, a script through Access, the e2e's key: test-accounts.ts): made, listed and deleted.
    const tests = await handleTestAccounts(request, env);
    if (tests) return tests;
    // Residents (admins, the residents program through Access, the e2e's key: residents.ts): made and signed in, listed, its heartbeat.
    const residents = await handleResidents(request, env);
    if (residents) return residents;
    // Friend bots on an admin's own friends list (admins, the e2e's key with a session: friend-bots.ts).
    const bots = await handleFriendBots(request, env);
    if (bots) return bots;
    // Ranked 1 v 1's test ladder, an admin's own switch (test-ladder.ts): on, off, reset.
    const testLadder = await handleTestLadder(request, env);
    if (testLadder) return testLadder;
    // Santa unlocked in Boss Battle for testing, an admin's own switch (santa-unlock.ts): on, off.
    const santaUnlock = await handleSantaUnlock(request, env);
    if (santaUnlock) return santaUnlock;
    // Fair play's review page and the automated reviewer's API (admins and the reviewer's token only).
    const review = await handleAdmin(request, env, caseMailer(env), waitUntil, containerSearch(env));
    if (review) return review;
    // The Payments tab beside it (admins only): refunds, chargebacks, holds, closures, an account's payments and its actions.
    const payments = await handlePaymentsAdmin(request, env, refundSender(env), disputeAsker(env));
    if (payments) return payments;
    // "Needs you" (admins only): what waits for a person, and the messages sent from /contact (needs-admin.ts).
    const needs = await handleNeedsAdmin(request, env);
    if (needs) return needs;
    // The Testers tab (admins only): beta testers added by email, their starting coins (testers.ts).
    const testers = await handleTestersAdmin(request, env);
    if (testers) return testers;
    // The ops page and the health view (admins only; the health view's JSON also for scripts through Access).
    const ops = await handleOpsAdmin(request, env);
    if (ops) return ops;
    // Accounts: /api/me, /api/results, /api/auth/*
    const account = await handleAccountApi(request, env, fetch, waitUntil);
    if (account) return account;
    // Friends and invites: /api/friends (friends-api.ts).
    const friends = await handleFriendsApi(request, env, waitUntil);
    if (friends) return friends;
    // Friend trades: /api/trades (trades-api.ts, Dec 16).
    const trades = await handleTradesApi(request, env, waitUntil);
    if (trades) return trades;
    // GET /api/ladder?mode=1v1: the season ladder's top 200 and your place (ladder.ts; the rows kept a minute in this Worker).
    const ladder = await handleLadder(request, env);
    if (ladder) return ladder;
    // POST /api/engine/score {fen, moves} → {moves}: the engine server's deeper look at a few moves (solo games'
    // re-checks); 503 when there's no server or today's budget is spent (the device then re-checks itself). A position
    // Stockfish refuses is a bad request, turned away before the budget (it would end the server's Stockfish: engine.ts).
    // Only for an account, at most ENGINE_SERVER.perAccountDaily calls a day, within solo's share of the day's budget (the outside
    // review of Nov 10, finding 4): 401 or 429, and the device re-checks itself, as for a 503.
    if (url.pathname === "/api/engine/score" && request.method === "POST") {
      // (Read within ENGINE_SCORE_BODY_MAX, as the container takes no more: a bigger body is never held whole, from anyone. The outside
      // audit of Dec 4, pass 2a, finding 6.)
      const read = await readJson(request, ENGINE_SCORE_BODY_MAX);
      if (read === null) return json({ message: "Too large" }, 413);
      const body = read as { fen?: unknown; moves?: unknown; boards?: unknown };
      const moves = Array.isArray(body?.moves) ? body.moves.filter((m): m is string => typeof m === "string").slice(0, 8) : [];
      if (typeof body?.fen !== "string" || !moves.length || stockfishRefuses(body.fen)) return json({ message: "Bad request" }, 400);
      const refused = await engineCaller(request, env, waitUntil);
      if (refused) return refused;
      // Several boards re-checked at once (Classic) share the budget, so the round still takes a few seconds.
      const boards = Math.max(1, Math.min(8, Math.round(Number(body.boards) || 1)));
      const out = await serverScoreAt(env, body.fen, moves, Math.max(400_000, Math.round(SERVER_RECHECK_NODES / boards)), "solo");
      return out ? json({ moves: out }) : json({ message: "Engine server unavailable" }, 503);
    }
    // POST /api/engine/ping: wakes the engine server (a solo game is starting). The same account rules as above. (A POST since Dec 3: it
    // spends one of the account's daily calls, and a GET is what a link from any site sends with your cookie. The accounts audit.)
    if (url.pathname === "/api/engine/ping" && request.method === "POST") {
      const refused = await engineCaller(request, env, waitUntil);
      return refused ?? json({ ok: await warmEngine(env) });
    }
    // POST /api/play?mode=crowd|raid&type=default|botsoff → { code }: PLAY, the queue for a mode and matchmaking type
    // (one queue each). Default: the lobby that's filling up, bots in the empty seats at the fill time. Bots off: people
    // only, waiting until it's full (a raid: or a minute with enough people). (Solo is played in the browser.)
    // &from=CODE with { seat }: Bots off → Default, keeping your wait: you leave that lobby and bots fill a minute after
    // you first joined it at the latest. 409 if that lobby has started meanwhile (stay in it).
    if (url.pathname === "/api/play" && request.method === "POST") {
      const raid = url.searchParams.get("mode") === "raid";
      // (A mode resting, a kill switch: no new matches. The bosses resting are never met: the lobby's object sees to it.)
      if (isPaused(rawEnv, raid ? "raid" : "crowd")) return pausedResponse(raid ? "raid" : "crowd");
      const may = await mayPlay(request, env, waitUntil);
      if (may instanceof Response) return may;
      // (Ranked's leave rules in 50 v 50, Dec 5: too many leaves among its own last matches lock its queue, refused as 1 v 1's lockout
      // is. Read on every ask, a ticket or not: the matchmaker starts a new search for a ticket it never issued, and a lock can begin
      // while the player is in line (#1252's review, F1). A raid is never ranked.)
      if (!raid && may.uid && env.DB) {
        const locked = await modeRefusal(env, may.uid, "crowd");
        if (locked) return lockedAnswer(locked, "ranked.locked.crowd");
      }
      const fill = Math.max(3, Math.min(600, Number(env.MATCH_FILL_SECONDS ?? 60) || 60));
      const type = url.searchParams.get("type") === "botsoff" ? "botsoff" : "default";
      // ?pool=NAME: a queue of its own (a test switch: tests run several queues at once without meeting). Split by
      // region when that's on (queue.ts). ?ticket=ID: a player in line asking again (they keep their place). An account in
      // the engine pool: the pool's own queue (from the account, never the browser: mayPlay).
      const region = regionOf(request.cf as { continent?: unknown } | undefined);
      const pool = await testPool(request, env, url, waitUntil);
      const name = queueName(raid ? "raid" : "crowd", type, pool, region, may.pooled);
      // (With a test's pool, ?afk=0: its 50 v 50 misses as before Nov 4, CrowdMisses off, for a test that idles on purpose.)
      const overrides = raid ? RAID_SETTINGS : { ...modeSettings("crowd", { augments: true }), ...(pool && url.searchParams.get("afk") === "0" ? { crowdMisses: null, tested: true } : {}) };
      const mm = env.MATCHMAKER.get(env.MATCHMAKER.idFromName(name), region ? { locationHint: REGION_HINT[region] } : undefined);
      const ticket = url.searchParams.get("ticket");
      let since: number | undefined;
      const from = url.searchParams.get("from")?.toUpperCase();
      if (from && type === "default") {
        const body = (await request.json().catch(() => null)) as { seat?: unknown } | null;
        const released = /^[A-Z2-9]{5}$/.test(from) && typeof body?.seat === "string" ? await env.LOBBIES.get(env.LOBBIES.idFromName(from)).release(body.seat) : null;
        if (!released) return json({ message: SERVER_LINES.lobbyStarted }, 409);
        since = released.joinedAt;
      }
      try {
        // A code, or "Servers are busy, you're in line: about N s" (busy, with the ticket to ask again with).
        // (`engine`: the pool's queue makes the pool's lobbies, which seat no one else who has the code: lobby-do.ts.)
        const opts = { botsOff: type === "botsoff", crowdWaitsForFull: !raid, since, ...(may.pooled ? { engine: true } : {}) };
        // (The account rides on the ticket, so it's in line, being seated and held a seat once, however many tabs press PLAY: queue.ts
        // enqueue, lobby-do.ts reserveSeats. ROADMAP, "Launch readiness" 7.)
        return json(await mm.next(JSON.parse(JSON.stringify(overrides)), fill * 1000, opts, ticket && /^[\w-]{8,64}$/.test(ticket) ? ticket : null, may.uid ? { uid: may.uid } : undefined));
      } catch {
        return json({ message: SERVER_LINES.noMatch }, 500);
      }
    }
    // Santa's match, refereed here (Dec 18; santa-match.ts): POST { run } → { lobby, pass, seat } (a one-seat lobby only this account can sit
    // in) or { left } (the maze's run missed a loss to him), GET → { prize } (where the account's Claus Crate is). Resting with boss battles or with Santa himself.
    if (url.pathname === "/api/dungeon/santa" && (request.method === "POST" || request.method === "GET")) {
      if (request.method === "GET") {
        const me = await accountOr503(request, env, waitUntil);
        if (me instanceof Response) return me;
        return santaPrizeResponse(env.DB ? d1Sql(env.DB) : null, me?.id);
      }
      if (isPaused(rawEnv, "raid")) return pausedResponse("raid");
      if (isPaused(rawEnv, `boss:${SANTA_MATCH.boss}`)) return pausedResponse(`boss:${SANTA_MATCH.boss}`);
      const may = await mayPlay(request, env, waitUntil);
      if (may instanceof Response) return may;
      // (An account's two limits, SANTA_MATCH.atOnce and perDay: counted in the database, a lobby asked whether its match is still on.)
      const limits = env.DB ? { sql: d1Sql(env.DB), live: (c: string, uid: string) => env.LOBBIES.get(env.LOBBIES.idFromName(c)).refereeing(uid) } : null;
      return startSantaMatch(may.uid, async (c, overrides, party) => (await env.LOBBIES.get(env.LOBBIES.idFromName(c)).create(c, overrides, undefined, undefined, party)) !== false, limits, Date.now(), askedRun(await readJson(request, 1024)));
    }
    // The Abominable Snowman's side quest (Dec 21; snowman-quest.ts): GET → his wall, what it costs and the boss tokens held, and where
    // the golden present is; POST → his refereed match as Santa's (a one-seat lobby only this account can sit in), once his wall is broken;
    // POST /shown → the opening of the champion the present gave was watched;
    // POST /wall → his wall broken with 5 boss tokens picked at random, once. His match rests with boss battles or with him; the wall needs an
    // account alone.
    if (url.pathname === "/api/dungeon/snowman/wall" && request.method === "POST") {
      const me = await accountOr503(request, env, waitUntil);
      if (me instanceof Response) return me;
      return breakWallResponse(env.DB ? d1Sql(env.DB) : null, me?.id);
    }
    if (url.pathname === "/api/dungeon/snowman/shown" && request.method === "POST") {
      const me = await accountOr503(request, env, waitUntil);
      if (me instanceof Response) return me;
      return championShownResponse(env.DB ? d1Sql(env.DB) : null, me?.id);
    }
    if (url.pathname === "/api/dungeon/snowman" && (request.method === "POST" || request.method === "GET")) {
      if (request.method === "GET") {
        const me = await accountOr503(request, env, waitUntil);
        if (me instanceof Response) return me;
        return snowmanQuestResponse(env.DB ? d1Sql(env.DB) : null, me?.id);
      }
      if (isPaused(rawEnv, "raid")) return pausedResponse("raid");
      if (isPaused(rawEnv, `boss:${SNOWMAN.boss}`)) return pausedResponse(`boss:${SNOWMAN.boss}`);
      const may = await mayPlay(request, env, waitUntil);
      if (may instanceof Response) return may;
      const limits = env.DB ? { sql: d1Sql(env.DB), live: (c: string, uid: string) => env.LOBBIES.get(env.LOBBIES.idFromName(c)).refereeing(uid) } : null;
      // (Testing, ?snowclock=N: his clock N seconds long, where the test switches are on.)
      const testClock = url.searchParams.has("snowclock") && (await testSwitches(request, env, waitUntil)) ? Number(url.searchParams.get("snowclock")) : null;
      return startSnowmanMatch(may.uid, async (c, overrides, party) => (await env.LOBBIES.get(env.LOBBIES.idFromName(c)).create(c, overrides, undefined, undefined, party)) !== false, limits, Date.now(), testClock);
    }
    // POST /api/lobby → { code }: the creator's choices, and the test switches for those allowed them (lobby-options.ts).
    if (url.pathname === "/api/lobby" && request.method === "POST") {
      // (A mode resting, or the boss picked, a kill switch: no new lobby. The bosses resting are never met: the lobby's
      // object sees to it.)
      const part = url.searchParams.get("mode") === "raid" ? "raid" : url.searchParams.get("mode") === "crowd" ? "crowd" : "classic";
      const picked = bossIdFromLink(url.searchParams.get("boss"));
      if (isPaused(rawEnv, part)) return pausedResponse(part);
      if (picked && isPaused(rawEnv, `boss:${picked}`)) return pausedResponse(`boss:${picked}`);
      const refused = await mayPlay(request, env, waitUntil);
      if (refused instanceof Response) return refused;
      const test = asksTestSwitches(url.searchParams) && (await testSwitches(request, env, waitUntil));
      // (A boss unlocked by a win, the Stranger: the creator's unlocks, read from the server's tower best, never the device's word.)
      const unlocked = picked && bossDef(picked)?.unlock && env.DB && refused.uid ? await towerUnlocks(d1Sql(env.DB), refused.uid).catch(() => []) : [];
      const { overrides, keepMs } = lobbyOptions(url.searchParams, test, env.TEST_SWITCHES === "1", unlocked);
      const code = await openLobbyCode(async (c) => (await env.LOBBIES.get(env.LOBBIES.idFromName(c)).create(c, overrides, undefined, keepMs)) !== false);
      return code ? json({ code }) : json({ message: SERVER_LINES.noLobby }, 500);
    }
    // Boss Battle's party (boss-party.ts; docs/decisions/2026-10-30-boss-party.md): POST /api/boss/party → { code } (the
    // invite link is /boss/party/CODE); GET /api/boss/party/CODE → { open, members, state } | 404; …/ws: its WebSocket.
    // One Durable Object per party, Squads' (PARTIES, SquadsParty) with kind "boss". Online: a raid's kill switch rests it.
    if (url.pathname === "/api/boss/party" && request.method === "POST") {
      if (isPaused(rawEnv, "raid")) return pausedResponse("raid");
      const refused = await mayPlay(request, env, waitUntil);
      if (refused instanceof Response) return refused;
      const code = await openLobbyCode(async (c) => env.PARTIES.get(env.PARTIES.idFromName(c)).create(c, "", 0, "boss"));
      return code ? json({ code }) : json({ message: SERVER_LINES.noParty }, 500);
    }
    // 50 v 50's party (Nov 16; docs/decisions/2026-11-16-crowd-party.md): POST /api/crowd/party[?pool=] → { code }: a new party,
    // its maker the first member. No link: friends get in only by a member's invite (friends-api.ts). GET /api/crowd/party/CODE →
    // { open, members, state } | 404; …/ws: its WebSocket. Squads' object (PARTIES) with kind "crowd"; its Find match queues as
    // PLAY's Default does (a pooled member: the engine pool's queue). 50 v 50's kill switch rests it, and so does friends'.
    if (url.pathname === "/api/crowd/party" && request.method === "POST") {
      if (isPaused(rawEnv, "crowd")) return pausedResponse("crowd");
      if (isPaused(rawEnv, "friends")) return pausedResponse("friends");
      const may = await mayPlay(request, env, waitUntil);
      if (may instanceof Response) return may;
      // (`?fill=SECONDS`, a test switch: this party's lobbies fill that long after they open, so a test can reload inside one.)
      const asked = Number(url.searchParams.get("fill"));
      const seconds = asked > 0 && (await testSwitches(request, env, waitUntil)) ? asked : Number(env.MATCH_FILL_SECONDS ?? 60) || 60;
      const fill = Math.max(3, Math.min(600, seconds));
      const region = regionOf(request.cf as { continent?: unknown } | undefined);
      const pool = await testPool(request, env, url, waitUntil);
      const [name, pooled] = [queueName("crowd", "default", pool, region), queueName("crowd", "default", pool, region, true)];
      const code = await openLobbyCode(async (c) => env.PARTIES.get(env.PARTIES.idFromName(c)).create(c, name, fill * 1000, "crowd", pooled, may.uid));
      return code ? json({ code }) : json({ message: SERVER_LINES.noParty }, 500);
    }
    // The Battle Tower's party (Nov 20; docs/decisions/2026-11-20-tower-party.md): POST /api/tower/party → { code }: a new party, its
    // maker the first member (the clerk's Invite friends or Open party); in by its code (a friend's invite, the town's Join);
    // GET /api/tower/party/CODE → { open, members, state } | 404; …/ws: its WebSocket. Squads' object (PARTIES) with kind "tower": its
    // START makes each floor's match room and begins the floor on every member's copy (tower.ts). Solo's kill switch rests it, as the
    // tower's solo floors.
    if (url.pathname === "/api/tower/party" && request.method === "POST") {
      if (isPaused(rawEnv, "solo")) return pausedResponse("solo");
      const may = await mayPlay(request, env, waitUntil);
      if (may instanceof Response) return may;
      // (`?win=1`, a test switch: its floors open where Qxf7 mates the boss, as a solo floor's ?win=1; e2e/tower-party.spec.ts. Only where
      // TEST_SWITCHES is on, never an admin's on the live site: a party floor pays everyone in it (the review of #835, finding 9).)
      const win = url.searchParams.get("win") === "1" && env.TEST_SWITCHES === "1";
      const code = await openLobbyCode(async (c) => env.PARTIES.get(env.PARTIES.idFromName(c)).create(c, "", 0, "tower", undefined, undefined, win));
      return code ? json({ code }) : json({ message: SERVER_LINES.noParty }, 500);
    }
    // GET /api/tower/parties[?townroom=] → { parties: [{ code, leader, members, max }], message? }: the Battle Tower parties a newcomer can
    // join now (the clerk's list, Eric, Nov 20): those whose Open party line stands in the town's chat, each able to take someone new (room
    // in it, no floor under way, not a run's own members climbing on). Newest first, TOWER_PARTY.listMax at most. Made once per Worker
    // instance every TOWER_PARTY.listCacheMs from its copy of the town's room, never per reader (town-chat-api.ts `townOpenParties`: the
    // delta review of #835, finding 1). Only for whoever could join one (an account, signed in where signing in is set up; else none, with
    // the words why), and none where the town shows no party lines (finding 4): while the town's chat is
    // paused. Joining keeps the party's own checks (accounts only, full refused with its words).
    if (url.pathname === "/api/tower/parties" && request.method === "GET") {
      const none = (message?: string) => json({ parties: [], ...(message ? { message } : {}) });
      if (!env.LIVE || !env.DB || isPaused(rawEnv, "town-chat")) return none();
      const sql = d1Sql(env.DB);
      await ensureSchema(sql, env.DB);
      const now = Date.now();
      const token = readCookie(request, SESSION_COOKIE);
      if (!(signInRequired(env) ? await signedInReader(sql, token, now) : await cachedUserId(sql, token, now))) return none(TOWER_PARTY_LINES.signIn);
      const listing = (code: string) => env.PARTIES.get(env.PARTIES.idFromName(code)).towerListing();
      const parties = await townOpenParties(liveHub(env), listing, now, waitUntil, chatRoomOf(url.searchParams.get("townroom"), env.TEST_SWITCHES === "1")).catch(() => []);
      return json({ parties });
    }
    const bp = url.pathname.match(/^\/api\/(boss|crowd|tower)\/party\/([A-Z2-9]{5})(\/ws)?$/i);
    if (bp) {
      const stub = env.PARTIES.get(env.PARTIES.idFromName(bp[2]!.toUpperCase()));
      // (Only a party of the path's own kind: a Boss Battle party's code never opens as a 50 v 50 party's, or the other way.)
      const status = await stub.status();
      const mine = status?.kind === bp[1]!.toLowerCase() ? status : null;
      if (bp[3]) return mine ? stub.fetch(request) : json({ message: SERVER_LINES.findParty }, 404);
      return mine && request.method === "GET" ? json({ open: true, ...mine }) : json({ open: false, message: SERVER_LINES.partyClosed }, 404);
    }
    // The Weekly Cup (docs/areas/events.md): its list, pages, sign-up, the live window's board, the chest, and the admins' /admin/events.
    const events = await handleEventsApi(request, env, url, waitUntil);
    if (events) return events;
    // Squads (docs/areas/squads.md, "The server"): its queue, parties and lobbies, and the test lobby.
    const squads = await squadsRoute(request, env, url, waitUntil);
    if (squads) return squads;
    // Ranked 1 v 1 (docs/areas/ranked.md): its queue and its games.
    const duel = await duelRoute(request, env, url, waitUntil);
    if (duel) return duel;
    // Casual Auto Chess between two people (docs/areas/autochess.md, "Two players"): its queue and its games.
    const autochess = await autochessRoute(request, env, url, waitUntil);
    if (autochess) return autochess;
    // GET /api/lobby/CODE → { open: true, phase } | 404 { open: false, message }: whether a lobby (an invite link, a
    // stale tab) is still open. Once its match is over, also your result in it, for "See your result".
    const st = url.pathname.match(/^\/api\/lobby\/([A-Z2-9]{5})$/i);
    if (st && request.method === "GET") {
      const code = st[1]!.toUpperCase();
      // (`?parties`, where the test switches are on: each 50 v 50 party's group, by account: the e2e reads one team from it.)
      const status = await env.LOBBIES.get(env.LOBBIES.idFromName(code)).status(env.TEST_SWITCHES === "1" && url.searchParams.has("parties"));
      let result = null;
      if ((!status || status.phase === "over") && env.DB) {
        const me = await accountOf(request, env, waitUntil).catch(() => null);
        if (me) result = await lobbyResult(d1Sql(env.DB), me.id, code).catch(() => null);
      }
      if (!status) return json({ open: false, message: MATCH_ENDED, ...(result ? { result } : {}) }, 404);
      return json({ open: true, phase: status.phase, ...(result ? { result } : {}), ...(status.parties ? { parties: status.parties } : {}) });
    }
    // GET /api/lobby/CODE/ws → WebSocket to that lobby's Durable Object
    const m = url.pathname.match(/^\/api\/lobby\/([A-Z2-9]{5})\/ws$/i);
    if (m) {
      const stub = env.LOBBIES.get(env.LOBBIES.idFromName(m[1]!.toUpperCase()));
      if (!(await stub.exists())) return json({ message: SERVER_LINES.findLobby }, 404);
      return stub.fetch(request);
    }
    return json({ message: "Not found" }, 404);
  }
}

/**
 * Squads (nothing links here until its screens ship, phase 3):
 *   POST /api/squads/play[?pool=&ticket=] → { code } | busy: the Squads queue, one player (a party queues from its own
 *     object). Lobbies fill with bots after MATCH_FILL_SECONDS.
 *   POST /api/squads/party → { code }: a new party (the invite link is /squads/party/CODE).
 *   GET /api/squads/party/CODE → { open, members, state } | 404; /api/squads/party/CODE/ws: its WebSocket.
 *   GET /api/squads/lobby/CODE → { open, phase } | 404; /api/squads/lobby/CODE/ws: its WebSocket.
 *   POST /api/squads/lobby?start=votes|relay|pairs|final&clock=BANK,TOPUP,FREE,INC&keep=S → { code }: a test lobby
 *     (test controls: admins, or anyone where SQUADS_TEST is "1"; else 404). It fills with bots SQUADS_LOBBY.testFillSeconds
 *     after it opens (start=votes: as soon as its opener connects, at the first vote), and records and rewards nothing.
 */
async function squadsRoute(request: Request, env: Env, url: URL, waitUntil: WaitUntil): Promise<Response | null> {
  if (!url.pathname.startsWith("/api/squads/")) return null;
  const fill = Math.max(3, Math.min(600, Number(env.MATCH_FILL_SECONDS ?? 60) || 60));
  const region = regionOf(request.cf as { continent?: unknown } | undefined);
  const queue = async (engine = false) => queueName("squads", "default", await testPool(request, env, url, waitUntil), region, engine);
  // (Squads resting, a kill switch: no new queue or party. Its test lobbies, admins only, still open.)
  if ((url.pathname === "/api/squads/play" || url.pathname === "/api/squads/party") && request.method === "POST" && isPaused(env, "squads")) return pausedResponse("squads");
  if (url.pathname === "/api/squads/play" && request.method === "POST") {
    const may = await mayPlay(request, env, waitUntil);
    if (may instanceof Response) return may;
    // (Ranked's leave rules in Squads, Dec 5: as 50 v 50's, from Squads' own marks; read on every ask, a ticket or not, as 50 v 50's.)
    if (may.uid && env.DB) {
      const locked = await modeRefusal(env, may.uid, "squads");
      if (locked) return lockedAnswer(locked, "ranked.locked.squads");
    }
    const mm = env.MATCHMAKER.get(env.MATCHMAKER.idFromName(await queue(may.pooled)), region ? { locationHint: REGION_HINT[region] } : undefined);
    const ticket = url.searchParams.get("ticket");
    try {
      return json(await mm.next({}, fill * 1000, { squads: true, ...(may.pooled ? { engine: true } : {}) }, ticket && /^[\w-]{8,64}$/.test(ticket) ? ticket : null, { size: 1, pass: "", ...(may.uid ? { uid: may.uid } : {}) }));
    } catch {
      return json({ message: SERVER_LINES.noMatch }, 500);
    }
  }
  if (url.pathname === "/api/squads/party" && request.method === "POST") {
    const refused = await mayPlay(request, env, waitUntil);
    if (refused instanceof Response) return refused;
    // (The party queues in the engine pool's own queue when any member is pooled, read from their accounts as it queues: squads-do.ts.)
    const [name, pooled] = [await queue(), await queue(true)];
    const code = await openLobbyCode(async (c) => env.PARTIES.get(env.PARTIES.idFromName(c)).create(c, name, fill * 1000, undefined, pooled));
    return code ? json({ code }) : json({ message: SERVER_LINES.noParty }, 500);
  }
  if (url.pathname === "/api/squads/lobby" && request.method === "POST") {
    const me = await accountOf(request, env, waitUntil).catch(() => null);
    if (!squadsTestAllowed(env.SQUADS_TEST, playsAsAdmin(env, me, request))) return json({ message: "Not found" }, 404);
    const opts = testLobbyOptions(url.searchParams, Date.now());
    const code = await openLobbyCode(async (c) => (await env.SQUADS.get(env.SQUADS.idFromName(c)).create(c, opts)) !== false);
    return code ? json({ code }) : json({ message: SERVER_LINES.noLobby }, 500);
  }
  const m = url.pathname.match(/^\/api\/squads\/(party|lobby)\/([A-Z2-9]{5})(\/ws)?$/i);
  if (!m) return json({ message: "Not found" }, 404);
  const code = m[2]!.toUpperCase();
  if (m[1] === "party") {
    const stub = env.PARTIES.get(env.PARTIES.idFromName(code));
    if (m[3]) return (await stub.status()) ? stub.fetch(request) : json({ message: SERVER_LINES.findParty }, 404);
    const status = request.method === "GET" ? await stub.status() : null;
    return status ? json({ open: true, ...status }) : json({ open: false, message: SERVER_LINES.partyClosed }, 404);
  }
  const stub = env.SQUADS.get(env.SQUADS.idFromName(code));
  if (m[3]) return (await stub.exists()) ? stub.fetch(request) : json({ message: SERVER_LINES.findLobby }, 404);
  const status = request.method === "GET" ? await stub.status() : null;
  return status ? json({ open: true, phase: status.phase }) : json({ open: false, message: MATCH_ENDED }, 404);
}

/**
 * Ranked 1 v 1 (docs/areas/ranked.md):
 *   POST /api/1v1/play[?ticket=&pool=&clock=&town=1] → { code } | { searching, ticket, waitedMs } | { expired } | busy: the
 *     queue. The first ask reads the player from their account (name, look, rank, hidden rating: ranked.ts) and makes
 *     a ticket; the app asks again with it at once (each ask waits up to CAPACITY.queue.holdMs) until it's paired. A
 *     ticket the queue doesn't know (gone while the app slept) is `expired`: the app asks afresh. Signed in where
 *     sign-in is set up, not banned (mayPlay), as every mode; refused while PAUSE_RANKED1V1 rests the mode.
 *     Test switches: `pool` (a queue of its own), `clock=SECONDS` (each side's clock, no increment). Ranked's leave rules
 *     (L1): a player locked out (a dodge's lockout, or too many marks) is refused, 403 { message, lockedUntil, lock }; one in
 *     the delayed queue gets a ticket that can't be paired before its wait is over (`notBefore`; the answers' `delayMs`).
 *     Read again on every ask that carries a ticket (a dodge in another tab meanwhile): a lockout takes the ticket out of
 *     line (the same 403), the delayed queue holds it. An ask answered with the game's code tells the game (a no-show is
 *     a dodge only once told: Matchmaker.told).
 *   POST /api/1v1/cancel?ticket= → {}: Cancel. A ticket paired already: that game ends for its player as their own Abort
 *     or Resign (ranked's leave rules decide what it costs), unless they never connected to it (pressed the moment it was
 *     found: called off, no dodge). The other player hears it at once.
 *     `town=1`: a search begun at a town's park table (Nov 27): the pair is seated at a table there once found (live-hub.ts townMatch).
 *   GET /api/1v1/game/CODE → { open, phase } | 404; /api/1v1/game/CODE/ws: its WebSocket (the two players; `?watch=1`: anyone's,
 *     watching only, the town's spectator view: an account's; a guest's, a full game's or a game not from the town is opened and closed at
 *     once with why, WATCH_REFUSED).
 */
async function duelRoute(request: Request, env: Env, url: URL, waitUntil: WaitUntil): Promise<Response | null> {
  if (!url.pathname.startsWith("/api/1v1/")) return null;
  const region = regionOf(request.cf as { continent?: unknown } | undefined);
  // (One queue, Dec 2: an account in fair play's silent pool is marked on its ticket, read from the account on every ask (mayPlay), and
  // paired only with another pooled player or a resident (queue.ts poolMayMeet). `engine`: the pool's old queue, which
  // only Cancel still asks, for a ticket made there before.)
  const queue = async (engine: boolean) => env.MATCHMAKER.get(env.MATCHMAKER.idFromName(queueName("ranked1v1", "default", await testPool(request, env, url, waitUntil), region, engine)), region ? { locationHint: REGION_HINT[region] } : undefined);
  const ticket = ((t) => (t && /^[\w-]{8,64}$/.test(t) ? t : null))(url.searchParams.get("ticket"));
  if (url.pathname === "/api/1v1/play" && request.method === "POST") {
    if (isPaused(env, "ranked1v1")) return pausedResponse("ranked1v1");
    const may = await mayPlay(request, env, waitUntil);
    if (may instanceof Response) return may;
    if (!env.DB) return json({ message: SERVER_LINES.rankedOff }, 503);
    try {
      if (ticket) {
        // Ranked's leave rules read again on each ask (L1): a ticket made before a dodge elsewhere (a second tab or device) is
        // taken out of line by a lockout and held by the delayed queue. A read that fails changes nothing.
        // (The Weekly Cup read again too: a search begun before check-in or a round is dropped as a lockout's is, so a ranked game never
        // runs into a Cup round. The review's S2. A read that fails changes nothing.)
        const [uid, reads] = [may.uid, readTogether(d1Sql(env.DB))];
        const [leaves, cup] = await Promise.all([
          uid && !isPaused(env, "leave-penalties") ? rankedLeaves(reads, uid, Date.now()).catch(() => null) : null,
          uid ? inCupPlay(reads, uid, Date.now()).catch(() => false) : false,
        ]);
        // (The silent pool read again too: a ticket made before the account was pooled or released is dropped, and the app asks afresh.)
        const recheck = uid ? { uid, drop: !!leaves?.lockedUntil || cup, notBefore: leaves?.delaySec ? Date.now() + leaves.delaySec * 1000 : null, pool: may.pooled } : undefined;
        const answer = await (await queue(false)).duelNext(ticket, undefined, recheck);
        if (leaves?.lockedUntil && !("code" in answer)) return lockedAnswer(lockRefusal(leaves, "1v1"), "ranked.locked");
        if (cup && !("code" in answer)) return json({ message: WEEKLY_CUP_TEXT.inCup }, 409);
        return json(answer);
      }
      const me = may.me;
      if (!me) return json({ message: SIGN_IN_TO_PLAY }, 401);
      // (Ranked needs a confirmed email, Dec 24: the app greys it with the same line. Nothing else asks for one.)
      if (signInRequired(env) && !hasConfirmedEmail(me)) return json({ message: RANKED_EMAIL_LINE, confirmEmail: true }, 403);
      const sql = d1Sql(env.DB);
      // (What's asked in the same moment is one trip to the database.)
      const reads = readTogether(sql);
      const now = Date.now();
      // Ranked's leave rules (L1): a lockout refuses the search (until when, and why); the delayed queue holds the ticket from
      // pairing for its wait. The server's own record, never the app's word; none while PAUSE_LEAVE_PENALTIES is on.
      // (A Weekly Cup entrant playing in a running event: no ranked search, so neither game ever ends the other. The audit's issue 2.)
      const [leaves, cup, hold] = await Promise.all([
        isPaused(env, "leave-penalties") ? null : rankedLeaves(reads, me.id, now),
        inCupPlay(reads, me.id, now).catch(() => false),
        // (Fair play's read of their last game, fairplay-duel.ts: a read that fails holds nobody.)
        noticedHold(reads, me.id, now).catch(() => null),
      ]);
      if (leaves?.lockedUntil) return lockedAnswer(lockRefusal(leaves, "1v1"), "ranked.locked");
      if (cup) return json({ message: WEEKLY_CUP_TEXT.inCup }, 409);
      if (leaves?.delaySec) countCall("ranked.delayed");
      const delay = leaves?.delaySec ? { notBefore: now + leaves.delaySec * 1000 } : {};
      // (The test ladder, an admin's own switch: the server's bot sits down after a short wait, and the game is a test's. test-ladder.ts.
      // Asked before the entrant is read: a former admin's switch is turned off here, its rank back to the start, before it's read.)
      const testing = await testLadderOn(reads, env, me);
      const { player, rating, rd, games, colors } = await duelEntrant(reads, me, now, playsAsAdmin(env, me, request));
      if (testing) {
        // (One game at a time, as the queue's: the account's open game, a test's or a real one, is in the same queue's memory.)
        const mm = await queue(false);
        const seat = await seatTestLadder(sql, { player, rating, colors }, (c, players, opts) => env.DUELS.get(env.DUELS.idFromName(c)).create(c, players, opts), {
          open: () => mm.duelOpenGame(me.id),
          seated: (code) => mm.duelSeated(me.id, code),
        });
        if (seat && "playing" in seat) return json(backInto(seat.playing));
        return seat ? json({ code: seat.code, ticket: testLadderTicket(seat.code), botRating: Math.round(rating) }) : json({ message: SERVER_LINES.noMatch }, 500);
      }
      const clock = Number(url.searchParams.get("clock"));
      const testSeconds = url.searchParams.has("clock") && Number.isFinite(clock) && clock > 0 && (await testSwitches(request, env, waitUntil)) ? Math.min(3600, Math.round(clock)) : null;
      // (The first answer also carries the hidden rating, rounded: the bot a player may choose meets them there.)
      // (The device's marker, hashed: two accounts on one device never meet. Fair play's device cookie.)
      const deviceCookie = readCookie(request, DEVICE_COOKIE);
      const device = deviceCookie ? (await sha256(`1v1:${deviceCookie}`)).slice(0, 24) : null;
      // (A search begun at a town's park table, `town=1`: once paired the town seats the pair there, live-hub.ts townMatch. The pawn color
      // is for the town to draw them by.)
      const town = url.searchParams.get("town") === "1" ? { town: true } : {};
      // (Fair play's silent pool and residents, from the account: queue.ts poolMayMeet. Never sent to the app.)
      const pool = may.pooled ? { pool: true } : {};
      const resident = me.resident === 1 ? { resident: true } : {};
      const first = await (await queue(false)).duelNext(null, { uid: me.id, search: searchOf(url), rating, rd, games, player, device, colors, pawn: pawnColorOf(me.pawn_color), ...town, ...delay, ...(hold ? { holdUntil: hold } : {}), ...pool, ...resident, ...(testSeconds ? { testSeconds } : {}) });
      // (One game at a time, Dec 3: the account's last game is still open, from another tab or device, so PLAY goes back into it, Dec 24.)
      if ("playing" in first) return json(backInto(first.playing));
      return json({ ...first, botRating: Math.round(rating) });
    } catch (e) {
      if (overloaded(e)) throw e; // ("Busy": the search goes on, reads.ts overloadAnswer.)
      return json({ message: SERVER_LINES.noMatch }, 500);
    }
  }
  // One of your games as PGN (the match history's Download PGN, Dec 13): yours only, while its moves are kept (ranked.ts duelPgnOf).
  const pgnOf = /^\/api\/1v1\/games\/([\w-]{4,64})\.pgn$/.exec(url.pathname);
  if (pgnOf && request.method === "GET") {
    if (!env.DB) return json({ message: SERVER_LINES.notHere }, 503);
    const me = await accountOf(request, env, waitUntil);
    if (!me) return json({ message: SERVER_LINES.gamesSignIn }, 401);
    const sql = d1Sql(env.DB);
    await ensureSchema(sql, env.DB);
    const pgn = await duelPgnOf(sql, me.id, pgnOf[1]!);
    if (!pgn) return json({ message: SERVER_LINES.movesGone }, 404);
    return new Response(pgn.text, { headers: { "content-type": "application/x-chess-pgn; charset=utf-8", "content-disposition": `attachment; filename="${pgn.name}"`, "cache-control": "no-store" } });
  }
  // Fair play's check of a finished game (fairplay-duel.ts): a player's device posts its numbers for the plies its outcome named.
  if (url.pathname === "/api/1v1/judge" && request.method === "POST") {
    if (!env.DB) return json({ message: SERVER_LINES.notHere }, 503);
    const me = await accountOf(request, env, waitUntil);
    if (!me) return json({ message: SIGN_IN_TO_PLAY }, 401);
    // (Read within the cap, never held whole first: the outside audit of Dec 4, pass 2a, finding 6.)
    const text = await readCapped(request, JUDGE_BODY_MAX);
    if (text === null) return json({ message: "Too large" }, 413);
    let body: unknown = null;
    try {
      body = JSON.parse(text);
    } catch {
      return json({ message: "Bad request" }, 400);
    }
    const sql = d1Sql(env.DB);
    await ensureSchema(sql, env.DB);
    const r = await acceptJudging(sql, me, body, Date.now());
    // (Only that they came: whether the game has settled is fair play's own, never the app's.)
    return r.ok ? json({ ok: true }) : json({ message: r.message }, r.status);
  }
  if (url.pathname === "/api/1v1/cancel" && request.method === "POST") {
    if (!ticket) return json({});
    // (A test-ladder game's ticket names its game: the tester's Cancel ends it for them as the queue's would. test-ladder.ts.)
    const tl = testLadderCode(ticket);
    if (tl) {
      const me = await accountOf(request, env, waitUntil).catch(() => null);
      if (me) await env.DUELS.get(env.DUELS.idFromName(tl)).abandon(me.id).catch(() => undefined);
      return json({});
    }
    // (Both queues, the usual one and the engine pool's: a ticket made before a Release, or before the pool, is in the other one. The #618
    // review, m3.)
    for (const engine of [false, true]) {
      const placed: { code?: string } = await (await queue(engine)).cancel(ticket, searchOf(url)).catch(() => ({}));
      if (placed.code) {
        const me = await accountOf(request, env, waitUntil).catch(() => null);
        if (me) await env.DUELS.get(env.DUELS.idFromName(placed.code)).abandon(me.id).catch(() => undefined);
      }
    }
    return json({});
  }
  const m = url.pathname.match(/^\/api\/1v1\/game\/([A-Z2-9]{5})(\/ws)?$/i);
  if (!m) return json({ message: "Not found" }, 404);
  // (A socket's address asked without an upgrade: refused here, before any refusal below answers with a socket, which the runtime throws
  // on: the re-review's R2.)
  if (m[2] && request.headers.get("Upgrade") !== "websocket") return new Response("Expected a WebSocket", { status: 426 });
  // (Watching needs an account, the director's call on #1027's review, S6: a guest's socket is opened and closed at once with why.)
  if (m[2] && url.searchParams.get("watch") === "1") {
    const me = await accountOr503(request, env, waitUntil);
    if (me instanceof Response) return me;
    if (!isSignedIn(me)) return refusedSocket(WATCH_REFUSED.notAllowed, WATCH_GUEST);
  }
  const stub = env.DUELS.get(env.DUELS.idFromName(m[1]!.toUpperCase()));
  if (m[2]) return (await stub.exists()) ? stub.fetch(request) : json({ message: SERVER_LINES.gameEnded }, 404);
  const status = request.method === "GET" ? await stub.status() : null;
  return status ? json({ open: true, phase: status.phase }) : json({ open: false, message: SERVER_LINES.gameEnded }, 404);
}

/** PLAY's answer to an account whose game is still on (another tab or device): back into it. */
const backInto = (code: string) => ({ code, back: true });

/** Which of the app's searches this is (`?search=<tab>-<n>`: queue.ts SearchId). */
const searchOf = (url: URL): SearchId | undefined => {
  const m = /^(\w{8,32})-(\d{1,6})$/.exec(url.searchParams.get("search") ?? "");
  return m ? { tab: m[1]!, n: Number(m[2]) } : undefined;
};

/** Auto Chess against people isn't open to this account (AUTOCHESS_PVP.live). */
const AUTOCHESS_CLOSED = SERVER_LINES.autochessClosed;
/** Every refusal of a friend's invite to it, in the same words: which one it was would say who is a beta tester, or who has blocked you. */
const AUTOCHESS_NO_INVITE = SERVER_LINES.noInvite;

/**
 * Casual Auto Chess between two people (autochess-room.ts, autochess-do.ts):
 *   POST /api/autochess/play[?ticket=&pool=&quick=1] → { code } | { searching, ticket, waitedMs } | { expired } | busy, as 1 v 1's: the
 *     two who have waited longest play each other. An account whose last game is still open gets that game's code (`back`).
 *     &friend=ID: invites that friend instead of searching (or takes up their open invite to you); &invite=CODE: accepts an invite. Both
 *     are a search only the two of them can enter, answered { ended } (core's InviteEnd) when the invite comes to nothing.
 *   POST /api/autochess/cancel?ticket= → {}: Cancel (a game made for that ticket already ends for its player as if they left).
 *   GET /api/autochess/open → { open }: whether this account may play it now.
 *   GET /api/autochess/game/CODE → { open, phase } | 403 (not one of its two players) | 404; /api/autochess/game/CODE/ws: its WebSocket, for them.
 * While AUTOCHESS_PVP.live is false: admins and beta testers (testers.ts), or anyone on a server with test switches on.
 */
async function autochessRoute(request: Request, env: Env, url: URL, waitUntil: WaitUntil): Promise<Response | null> {
  if (!url.pathname.startsWith("/api/autochess/")) return null;
  const mayOpen = async (read?: User | null) => {
    if (AUTOCHESS_PVP.live || env.TEST_SWITCHES === "1") return true;
    const me = read === undefined ? await accountOf(request, env, waitUntil) : read;
    if (testSwitchesOn(env, me, request)) return true;
    return !!me && isTester(d1Sql(env.DB!), me.id);
  };
  if (url.pathname === "/api/autochess/open" && request.method === "GET") return json({ open: !!env.AUTOCHESS && !!env.DB && (await mayOpen()) });
  const games = env.AUTOCHESS;
  if (!games || !env.DB) return json({ message: SERVER_LINES.autochessOff }, 503);
  const ticket = ((t) => (t && /^[\w-]{8,64}$/.test(t) ? t : null))(url.searchParams.get("ticket"));
  // (One queue for the whole world, never one a region: friends may be anywhere, and it's what keeps an account to one game.)
  const queue = async () => env.MATCHMAKER.get(env.MATCHMAKER.idFromName(queueName("autochess", "default", await testPool(request, env, url, waitUntil))));
  if (url.pathname === "/api/autochess/play" && request.method === "POST") {
    if (isPaused(env, "autochess")) return pausedResponse("autochess");
    const may = await mayPlay(request, env, waitUntil);
    if (may instanceof Response) return may;
    if (!(await mayOpen(may.me))) return json({ message: AUTOCHESS_CLOSED }, 403);
    try {
      if (ticket) return json(await (await queue()).autochessNext(ticket));
      const me = may.me;
      if (!me) return json({ message: SIGN_IN_TO_PLAY }, 401);
      const sql = d1Sql(env.DB);
      const reads = readTogether(sql);
      const [look, flag, blocks] = await Promise.all([
        wornLook(reads, me.id, playsAsAdmin(env, me, request)).then((l) => l ?? null),
        flagsOf(reads, [me.id]).then((f) => f.get(me.id) ?? null).catch(() => null),
        // (Not caught: a search that can't read its blocks isn't made, so nobody meets someone they blocked.)
        blocksOf(reads, me.id),
      ]);
      const player: AcPlayer = { uid: me.id, name: seatName(me.name, "Player"), look, ...(flag ? { flag } : {}) };
      const quick = url.searchParams.get("quick") === "1" && (await testSwitches(request, env, waitUntil));
      const search = searchOf(url);
      const q = await queue();
      const answer = (a: DuelPlayAnswer) => ("playing" in a ? backInto(a.playing) : a);
      const next = async (invite?: AcInvite) => answer(await q.autochessNext(null, { uid: me.id, search, player, blocks, ...(quick ? { quick } : {}), ...(invite ? { invite } : {}) }));
      /** Whether Auto chess against people is open to this account too. */
      const open = async (uid: string) => AUTOCHESS_PVP.live || env.TEST_SWITCHES === "1" || (await Promise.all([isTester(sql, uid), getUser(sql, uid).then((u) => isAdmin(env, u))])).includes(true);
      const accept = async (code: string, from: string) =>
        (await Promise.all([open(from), areFriends(sql, me.id, from)])).includes(false) ? { ended: "ended" as const } : next({ code, friend: from, accepts: true });
      const now = Date.now();
      const [code, friend] = [url.searchParams.get("invite"), url.searchParams.get("friend")];
      if (code === null && friend === null) return json(await next());
      // (Asked first: it's about your own game and search, so it says nothing about them, and a lost answer is given again.)
      const had = await q.autochessOpen(me.id, search, code === null ? friend : null);
      if (had) return json(answer(had));
      if (code !== null || friend === null) {
        const from = code !== null && isGameCode(code) ? await acInviteFrom(sql, me.id, code, now) : null;
        return json(from ? await accept(code!, from) : { ended: "ended" });
      }
      // Everything about them is read whatever each says, and a refusal waits, so neither its words nor its speed say why.
      const [theirs, taking, friends, theyMay] = await Promise.all([acInviteBetween(sql, friend, me.id), mayInvite(sql, me.id, friend, signInRequired(env), now), areFriends(sql, me.id, friend), open(friend)]);
      const refused = async () => {
        await new Promise((r) => setTimeout(r, Math.max(0, now + AUTOCHESS_PVP.inviteRefuseMs - Date.now())));
        return json({ message: AUTOCHESS_NO_INVITE }, 409);
      };
      if (theirs && theirs.expires_at > now) {
        const first = await accept(theirs.code, friend);
        if (!("ended" in first)) return json(first);
      }
      if (!taking.ok || !friends || !theyMay || !friendsOn(env)) return refused();
      const invite = randomCode();
      if (!(await sendInvite(sql, me.id, friend, "autochess", invite, signInRequired(env), now)).ok) return refused();
      const first = await next({ code: invite, friend });
      // (In a game with someone else already, by another device's search: nobody waits for them.)
      if (!("searching" in first)) await endAcInvite(sql, me.id, friend, invite, Date.now());
      if (env.LIVE) waitUntil(liveHub(env).notify([friend], now).catch(() => undefined));
      return json(first);
    } catch (e) {
      if (overloaded(e)) throw e; // ("Busy": the search goes on, reads.ts overloadAnswer.)
      return json({ message: SERVER_LINES.noMatch }, 500);
    }
  }
  if (url.pathname === "/api/autochess/cancel" && request.method === "POST") {
    if (!ticket) return json({});
    const placed: { code?: string } = await (await queue()).cancel(ticket, searchOf(url)).catch(() => ({}));
    const me = placed.code ? await accountOf(request, env, waitUntil).catch(() => null) : null;
    if (me) await games.get(games.idFromName(placed.code!)).abandon(me.id).catch(() => undefined);
    return json({});
  }
  const m = url.pathname.match(/^\/api\/autochess\/game\/([A-Z2-9]{5})(\/ws)?$/i);
  if (!m) return json({ message: "Not found" }, 404);
  const game = games.get(games.idFromName(m[1]!.toUpperCase()));
  if (m[2]) return game.fetch(request);
  const status = request.method === "GET" ? await game.status((await accountOf(request, env, waitUntil))?.id) : null;
  if (!status) return json({ open: false, message: SERVER_LINES.gameEnded }, 404);
  return status.yours ? json({ open: true, phase: status.phase }) : json({ open: false, message: SERVER_LINES.othersGame }, 403);
}

/** PLAY's refusal while a mode's leave rules lock it (403 { message, lockedUntil, lock }; the app shows the message), counted per mode (1 v 1's as `ranked.locked`). */
function lockedAnswer(locked: ModeRefusal, count: string): Response {
  countCall(count);
  return json(locked, 403);
}

/**
 * Whether this request may use the test switches (testSwitchesOn in admin.ts): TEST_SWITCHES on here, or an admin's.
 * Asked only when a request carries one, so other requests never look up who's asking for it.
 */
async function testSwitches(request: Request, env: Env, waitUntil: WaitUntil): Promise<boolean> {
  if (env.TEST_SWITCHES === "1") return true;
  return testSwitchesOn(env, await accountOf(request, env, waitUntil).catch(() => null), request);
}

/** ?pool=NAME, a queue of its own: a test switch (else the usual queue). */
async function testPool(request: Request, env: Env, url: URL, waitUntil: WaitUntil): Promise<string | null> {
  const pool = url.searchParams.get("pool");
  return pool && (await testSwitches(request, env, waitUntil)) ? pool : null;
}

/**
 * Who may call the engine server's open routes: an account (signed in, where sign-in is set up), within its calls for the day
 * (ENGINE_SERVER.perAccountDaily, engine-calls.ts). Null if so, else the answer: 401, or 429 for the day.
 */
async function engineCaller(request: Request, env: Env, waitUntil: WaitUntil): Promise<Response | null> {
  const me: User | null = env.DB ? await accountOf(request, env, waitUntil).catch(() => null) : null;
  if (!me || (signInRequired(env) && !isSignedIn(me))) return json({ message: "Sign in to use the engine server." }, 401);
  if (!(await takeEngineCall(d1Sql(env.DB!), me.id, Date.now()))) return json({ message: "Today's engine server checks are used up." }, 429);
  return null;
}

/**
 * Whether this request may start online play (PLAY, a new lobby): signed in where sign-in is set up (401 otherwise),
 * and not banned for fair play (an evasion ban banCheck finds now: the ban answer, ban-gate.ts, as the gate gives a banned session).
 * Else go ahead, with the account it read (`me`, so the route needn't read it again) and whether it is in fair play's engine pool (its
 * queues are the pool's own; nothing in the answer says so).
 * (A guest where sign-in is set up never gets here: the guest gate refuses every play route first, guest-gate.ts. This refusal stays for a
 * session that ended meanwhile.)
 */
async function mayPlay(request: Request, env: Env, waitUntil: WaitUntil): Promise<Response | { pooled: boolean; uid?: string; me: User | null }> {
  if (!env.DB) return { pooled: false, me: null };
  const me: User | null = await accountOf(request, env, waitUntil);
  if (signInRequired(env) && !isSignedIn(me)) return json({ message: SIGN_IN_TO_PLAY }, 401);
  const ban: { banned: boolean; pooled?: boolean } = await orElse(banCheck(d1Sql(env.DB), me, readCookie(request, DEVICE_COOKIE), Date.now()), { banned: false });
  if (ban.banned && me) return banAnswer(d1Sql(env.DB), readCookie(request, SESSION_COOKIE), me.id);
  return { pooled: !!ban.pooled, ...(me ? { uid: me.id } : {}), me };
}
