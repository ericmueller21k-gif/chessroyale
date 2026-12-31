import { countFunnel, funnelStmt } from "./funnel.ts";
import { capsuleShown, openCapsule } from "./champion-capsule.ts";
import { buyChampion, wearChampion } from "./champions.ts";
import { deleteLockerItems, equipLocker, lockerState, openCrate, NO_ADMINS, type AdminCheck, type BonusMode } from "./locker.ts";
import { buyForge, openForgeCrate, seenForgeCrate, useForge } from "./scoresheets.ts";
import { etchingsAdded, etchingsOf, trackersOpen } from "./scoresheets-store.ts";
import { liveCounts, pruneLive, type LiveCounts } from "./live.ts";
import { liveHub, type LiveHub } from "./live-hub.ts";
import { cachedUserId, endForgotten, firstSighting, forgetToken, forgetUser, inboxOf, markSeen, rememberInbox } from "./presence.ts";
import { REPORT_THANKS, evasionAccount, reportPlayer, signInBan } from "./fairplay.ts";
import { bossLevelOf, outcomeOf, recordBossBattle } from "./fairplay-bosses.ts";
import { banAnswer, banRedirect } from "./ban-gate.ts";
import { NAME_HELD, chatNoticeSeen } from "./chat-mod.ts";
import { pointsBackSeen } from "./rank-protection.ts";
import { isAdmin, playsAsAdmin, seenAsPlayer, testSwitchesOn, type AdminEnv } from "./admin.ts";
import { testLadderOn } from "./test-ladder.ts";
import { isPaused, pausedBosses, pausedResponse } from "./kill-switches.ts";
import { jsonBody } from "./body.ts";
import { battleToken, buyBossCrate, endSoloBattle, grantTestItems, openBossCrate, startSoloBattle } from "./boss-tokens.ts";
import { giveSnowmanTest } from "./snowman-quest.ts";
import { playClaw } from "./claw.ts";
import { grantWelcomeCrate, openWelcomeCrate, seenWelcomeNotice } from "./welcome.ts";
import { openWelcomeChest } from "./welcome-chest.ts";
import { openTutorialCrate } from "./tutorial-crate.ts";
import { requestId } from "./ledger.ts";
import { THROWAWAY_LINE, newThrowaway } from "./throwaway-emails.ts";
import { joinTester } from "./testers.ts";
import { pickBossCrate } from "./rewards.ts";
import { openBoostCrate } from "./coin-boost.ts";
import { ASK_WITHIN_MS, askWithin, SOLO_TESTED, abandonSoloGame, endSoloGame, forfeitSoloGame, gameXpOf, grantXp, markSoloGame, setTestXp, soloGameKey, soloGameOpen, soloModeOf, soloRealOf, soloStaleBefore, startSoloGame } from "./xp.ts";
import { accountRow, busyAnswer, orElse, overloaded } from "./reads.ts";
import { checkSoloLog, type SoloMode } from "@chessroyale/chess";
import { gameRankOf, modeRanksOn } from "./mode-ranks.ts";
import { questsAnswer, rerollQuest, setTestQuests } from "./quests.ts";
import { finishTutorial, isTutorialPart, startTutorial } from "./tutorial.ts";
import { towerResponse, type LobbyGone } from "./tower.ts";
import { dungeonResponse } from "./dungeon.ts";
import { grantWaiting } from "./santa-match.ts";
import { chatIconResponse, chatPostResponse, chatSlice, globalRoomOf } from "./global-chat-api.ts";
import { forgetLook, townHereResponse } from "./town-here-api.ts";
import { hiddenRoomResponse } from "./hidden-room-api.ts";
import { heldLines, matchLinesFrom, type ChatReportEnv } from "./chat-report.ts";
import { SIGN_IN_TO_TOWN_CHAT, chatRoomOf, mayTownChat, reportedLine, townChallengeNote, townPostResponse, townRemoveResponse, townSlice } from "./town-chat-api.ts";
import { accountDownload, deleteAccount } from "./account-data.ts";
import { guestProfile } from "./guest-profile.ts";
import { countCall } from "./ops.ts";
import { answerBand, buyHeadsUp, buyHeadsUpOff, buyStatus, chargebackNoticeSeen, closeForAge, closedSignIn, fakeCheckout, heldTap, openCheckouts, purchaseList, refundCoins, refundComment, returnItem, salesOpen } from "./purchases.ts";
import { ageClosed } from "./closings.ts";
import { callerNetwork } from "./limits.ts";
import { supportCode } from "./support-code.ts";
import { checkoutKind, returnCheck, salesFor, startCheckout, testMode } from "./checkout.ts";
import { expireSession, publishableKey, refundSender, stripeOf, StripeError } from "./stripe.ts";
import { AUTOCHESS_PVP, CHAMPION_LINES, TUTORIAL, TUTORIAL_CRATE_ID, tutorialPool, WELCOME_CHEST_ID, XP, SIGN_IN, SUPPORT_EMAIL, TRADE_LINES, FORGE_CRATE_ID, FORGE_LINES, crateBuyingHere, CONFIRM_EMAIL_LINES, GUEST, GUEST_LINES, HIDDEN_ROOM, BUY_LINES, PASSWORD, PLAYER_AGE, SIGN_UP_LINES, TOO_YOUNG, ageClosedLine, minAgeIn, noAccountLine, FAIRPLAY, REFUND_LINES, adminFirst, bossCrateDef, bossDef, cleanPawnColor, cleanCountry, isActivity, isBuyBand, isWelcomeCrate, soloQuestMode, tokenBossName, shopPrices, SERVER_LINES, type RankMode, CROWD_LOBBY_SIZE } from "@chessroyale/core";
import {
  checkName,
  buyItem,
  buyKey,
  buyShopCrates,
  cleanEmail,
  createGuest,
  createSession,
  passwordSession,
  stillSo,
  d1Sql,
  endAllSessions,
  endSession,
  ensureSchema,
  equipItem,
  setBoard,
  takeOffBoard,
  getUser,
  googleLink,
  googleVouches,
  sessionEnded,
  setEmailChoices,
  sha256,
  profile,
  publicProfile,
  randomToken,
  recordResult,
  setChatOn,
  setPuzzlesHidden,
  setFlag,
  setChatPicks,
  shopState,
  shownPrice,
  signInWithIdentity,
  spendEmailCode,
  stmt,
  touchSession,
  updateProfile,
  userOfRequest,
  verifyEmailCode,
  codeState,
  CODE_LINES,
  type MatchResult,
  type Sql,
  type User,
  type BuyRefused,
} from "./accounts.ts";
import { accountBanned } from "./fairplay.ts";
import { claimStatement, fillNameKeys, nameFree, opensByName, takeName } from "./names.ts";
import { couldBePassword, giveTryBack, knownMark, mayTry, passwordIs, passwordKeys, passwordProblem, passwordStatements, tryKeys } from "./passwords.ts";
import { claimByName, claimCapped, claimNone, claimOf, claimable, startClaim } from "./typed-emails.ts";
import { isSignedIn } from "./signed-in.ts";
import { bigCode, codeKey, mailCode } from "./code-mail.ts";
import { foldName } from "./text-filter.ts";
import { throwawayAddress } from "./throwaway-emails.ts";

/** What the account endpoints need from the Worker's environment (secrets are optional until set). */
export interface AccountEnv {
  DB?: D1Database;
  /** Stripe's secret key (sk_test_… or sk_live_…) and the webhook endpoint's signing secret (whsec_…): payments PR 8, stripe.ts. */
  STRIPE_SECRET_KEY?: string;
  STRIPE_WEBHOOK_SECRET?: string;
  /** Its publishable key (pk_…), public by design: the checkout is then a window over the game (Dec 30; stripe.ts publishableKey). */
  STRIPE_PUBLISHABLE_KEY?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  RESEND_API_KEY?: string;
  /** Sender for sign-in codes, e.g. "HunChess <login@hunchess.com>". */
  EMAIL_FROM?: string;
  /** Seconds a matchmade lobby waits for players before bots fill it (the live line shows it). */
  MATCH_FILL_SECONDS?: string;
  /** The live hub (live-hub.ts): presence and the live line in memory. Without it, both go through D1 as before. */
  LIVE?: DurableObjectNamespace<LiveHub>;
  /**
   * The key sign-in codes are hashed with (HMAC; accounts.ts codeHash), a Worker secret. Unset: RESEND_API_KEY, the secret every code's
   * email needs anyway. Never stored or sent anywhere. (The e2e's local server sets its own.)
   */
  SIGNIN_KEY?: string;
  /** The key every password is sealed with, and the one before it while accounts move over (passwords.ts). Without the first, no passwords. */
  PASSWORD_KEY?: string;
  PASSWORD_KEY_OLD?: string;
  /** Cloudflare's rate limit at the edge on sign-in codes per caller's address (wrangler.jsonc `ratelimits`; SIGN_IN.sendsPerIpMinute). */
  SIGNIN_LIMIT?: { limit(o: { key: string }): Promise<{ success: boolean }> };
  /** Turnstile on the emailed code's start (Dec 3): on only once both are set (Eric's Cloudflare account; DEPLOY.md, "Turnstile"). */
  TURNSTILE_SITE_KEY?: string;
  TURNSTILE_SECRET_KEY?: string;
}

/** Keeps background work (presence batches) running after the response: the Worker's or a Durable Object's. */
export type WaitUntil = (p: Promise<unknown>) => void;

/** How a request marks its account as seen: the live hub's batches where there is one, else D1 (userFromToken's default). */
export const presenceTouch = (env: AccountEnv, waitUntil?: WaitUntil) =>
  env.LIVE && waitUntil ? (userId: string) => markSeen(env as Required<Pick<AccountEnv, "LIVE">>, userId, Date.now(), waitUntil) : undefined;

/**
 * Values that may be a plain Worker variable or secret, or a binding to the account's Secrets Store: the sign-in
 * secrets, and fair play's admin emails and reviewer token (admin.ts).
 */
const SECRET_KEYS = [
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
  "RESEND_API_KEY",
  "EMAIL_FROM",
  "ADMIN_EMAILS",
  "FAIRPLAY_REVIEW_TOKEN",
  "SIGNIN_KEY",
  "PASSWORD_KEY",
  "PASSWORD_KEY_OLD",
  "TURNSTILE_SECRET_KEY",
  // (Stripe's secret key and the webhook's signing secret: payments PR 8, stripe.ts. Never logged or answered.)
  "STRIPE_SECRET_KEY",
  "STRIPE_WEBHOOK_SECRET",
  // (Its publishable key isn't secret, but may be kept beside them.)
  "STRIPE_PUBLISHABLE_KEY",
] as const;
let secretCache: { at: number; values: Partial<Record<(typeof SECRET_KEYS)[number], string>> } | null = null;
/** Forgets the cached secrets (tests that change them). */
export const forgetSecrets = () => void (secretCache = null);

/**
 * The secrets (SECRET_KEYS) as plain strings. Each can be a Worker variable or secret (already a string) or a binding
 * to the account's Secrets Store (read with `.get()`; see wrangler.jsonc). Store reads are cached for 5 minutes per
 * instance.
 */
export async function withSecrets<E extends object>(env: E): Promise<E & AccountEnv> {
  const now = Date.now();
  if (!secretCache || now - secretCache.at > 5 * 60_000) {
    const values: Partial<Record<(typeof SECRET_KEYS)[number], string>> = {};
    for (const k of SECRET_KEYS) {
      const v = (env as Record<string, unknown>)[k];
      if (typeof v === "string") values[k] = v;
      else if (v && typeof (v as { get?: unknown }).get === "function") {
        values[k] = await (v as { get(): Promise<string> }).get().catch(() => undefined);
      }
    }
    secretCache = { at: now, values };
  }
  return { ...env, ...secretCache.values };
}

export const SESSION_COOKIE = "hc_session";
/**
 * Fair play's coarse device marker: a random id in a cookie (not fingerprinting), recorded against the accounts that
 * play online from it, so a banned player's new account on the same device goes to review. Clearing cookies clears it.
 */
export const DEVICE_COOKIE = "hc_device";
const STATE_COOKIE = "hc_oauth";
const NEXT_COOKIE = "hc_next";
/**
 * The guest mark (Eric, Dec 14: "so we can see if guests are signing up or not"; funnel.ts): "1", set by the answer to "Play as a guest"
 * (POST /api/auth/guest-start) for GUEST.markDays, cleared by every sign-in (signInAs). A new account made while it's there also counts
 * `signupAfterGuest`, in the same batch as `signup` (accounts.ts signInOnce); an evasion account, banned as it's made, doesn't. It's an
 * unverified mark from the browser (anyone can set or clear it): it only feeds that count, never a reward, a limit or anything a player sees.
 * Never set or read where GUEST.markNotIn says (the EU, the EEA, the UK, Switzerland, or an unknown country): guestMarkHere.
 */
export const GUEST_COOKIE = "hc_guest";
/** Whether the guest mark may be set or read for this request: only where Cloudflare places it in a known country outside GUEST.markNotIn. */
export const guestMarkHere = (request: Request): boolean => {
  const c = countryOf(request);
  return c !== null && !GUEST.markNotIn.includes(c);
};
/** Whether a sign-in brings the guest mark (and may count it): guestMarkHere, and the cookie. */
const guestMarked = (request: Request): boolean => guestMarkHere(request) && readCookie(request, GUEST_COOKIE) === "1";

/** What a coin buy refused for its price says the prices are now: its own, and everything else's, so the page has them all right (Dec 24). */
const pricesNow = (r: { price?: number }) => (r.price === undefined ? {} : { price: r.price, prices: shopPrices() });
const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store", ...headers } });

/** A cookie's value, or null. One that can't be decoded (a hand-made "%E0%A4%A") is no cookie: never a thrown error (the Dec 3 audit's issue 5). */
export function readCookie(request: Request, name: string): string | null {
  const m = (request.headers.get("cookie") ?? "").match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  if (!m) return null;
  try {
    return decodeURIComponent(m[1]!);
  } catch {
    return null;
  }
}
const cookie = (name: string, value: string, maxAge: number) =>
  `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
export const sessionCookie = (token: string) => cookie(SESSION_COOKIE, token, 365 * 86_400);

/** Cookies of the age question sign-up asked until Dec 24, 2026: a browser that still has one is told to drop it at its next sign-in or profile. */
const OLD_COOKIES = ["hc_age", "hc_emails"] as const;
const dropOldCookies = (request: Request, headers: Headers) => {
  for (const name of OLD_COOKIES) if (readCookie(request, name) !== null) headers.append("set-cookie", cookie(name, "", 0));
};
/** The mark a browser gets as it signs in, so wrong passwords from elsewhere never lock it out (passwords.ts knownMark). HttpOnly. */
const KNOWN_COOKIE = "hc_known";
/** The browser asked which account gave the address it just proved (typed-emails.ts), for SIGN_IN.claimMinutes. HttpOnly. */
const CLAIM_COOKIE = "hc_claim";

/**
 * The mark a browser gets when its account is closed for the player's age (Dec 24): the age, for PLAYER_AGE.browserHours, in which it makes
 * no new account. Accounts there already sign in as ever. HttpOnly.
 */
const YOUNG_COOKIE = "hc_young";
const youngMark = (request: Request): number | null => Number(/^\d{2}$/.exec(readCookie(request, YOUNG_COOKIE) ?? "")?.[0] ?? 0) || null;

/** The code a closed or banned account's player emails support (support-code.ts), for PASSWORD.supportCode.showMinutes: the closed card and the ban screen read it, so it's the one cookie that isn't HttpOnly. */
const SUPPORT_COOKIE = "hc_support";
const supportCookie = (code: string) => `${SUPPORT_COOKIE}=${code}; Path=/; Secure; SameSite=Lax; Max-Age=${code ? PASSWORD.supportCode.showMinutes * 60 : 0}`;

/** Turnstile's site key where the check is on (both of its keys set), else null. */
export const turnstileSiteKey = (env: AccountEnv): string | null => (env.TURNSTILE_SITE_KEY && env.TURNSTILE_SECRET_KEY ? env.TURNSTILE_SITE_KEY : null);
export const TURNSTILE_LINE = SERVER_LINES.finishCheck;
/**
 * Whether Turnstile's token for this request passes (Cloudflare's siteverify; a token works once, for 5 minutes), and was solved on this
 * site (its `hostname`, as Cloudflare advises: a token solved on another site with our key is refused; the review of #1193, N3).
 */
async function turnstilePassed(env: AccountEnv, token: unknown, fetcher: typeof fetch, host: string): Promise<boolean> {
  if (typeof token !== "string" || !token || token.length > 4096) return false;
  const res = await fetcher("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ secret: env.TURNSTILE_SECRET_KEY, response: token }),
  }).catch(() => null);
  const body = res?.ok ? ((await res.json().catch(() => null)) as { success?: unknown; hostname?: unknown } | null) : null;
  return body?.success === true && body.hostname === host;
}
/** The email an account's owner gets when its password is set or changed. */
export const PASSWORD_SET = {
  subject: "Your HunChess password was set",
  text: `The password of your HunChess account was just set or changed, and every other device was signed out. If you did this, there's nothing to do. If you didn't, sign in with a code by email, set a new password in Settings, and email ${SUPPORT_EMAIL}.`,
} as const;
export const SENDS_FROM_HERE = SERVER_LINES.codesFromHere;
/** The email an account's owner gets when a Google account is added to it as a way to sign in (the Google callback, below). */
export const GOOGLE_ADDED = {
  subject: "A Google account can now sign in to your HunChess account",
  text: `A Google account was just added as a way to sign in to your HunChess account. If you did this, there's nothing to do. If you didn't, email ${SUPPORT_EMAIL} and we'll remove it.`,
} as const;
/**
 * A wrong code checked against a long one (the delta review of #1193, N2): it isn't recorded in the row (a wrong code never ends a long
 * one, so a stranger can't lock the owner out), so this is how ops sees guessing. Counted per Worker instance (ops.ts countCall, in the
 * load-test counters) and logged on the first and every `LONG_WRONG_LOG_EVERY`th (`{ops: "signin-long-wrong", n}`, in the Worker's logs).
 * Never the address. The real bound on guessing: docs/decisions/2026-12-03-long-codes.md.
 */
const LONG_WRONG_LOG_EVERY = 1000;
let longWrongs = 0;
export function longCodeRefused(): number {
  countCall("signin.longWrong");
  if (longWrongs++ % LONG_WRONG_LOG_EVERY === 0) console.log(JSON.stringify({ ops: "signin-long-wrong", n: longWrongs }));
  return longWrongs;
}
/**
 * Codes, sign-ups, passwords, changes to a way in and usernames for a proven address (`what`, each its own count) asked for by one caller, by their network (limits.ts), counted by Cloudflare's rate limit at the edge (SIGNIN_LIMIT, SIGN_IN.sendsPerIpMinute a
 * minute in each Cloudflare location): the address is its key there and never stored by us (the privacy page). Without the binding (tests,
 * a local server) or the address, nothing is counted; a binding that fails lets the request through (the per-address limits still hold).
 */
export async function callerMaySend(env: AccountEnv, request: Request, what: "code" | "signup" | "pass" | "change" | "claim" = "code"): Promise<boolean> {
  const ip = callerNetwork(request);
  if (!env.SIGNIN_LIMIT || !ip) return true;
  return (await env.SIGNIN_LIMIT.limit({ key: `${what}:${ip}` }).catch(() => ({ success: true }))).success;
}

/** Online play needs a signed-in account once a way to sign in is set up (guests can only play the bosses). */
export const signInRequired = (env: AccountEnv) => !!((env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) || env.RESEND_API_KEY);
export { isSignedIn };
export const SIGN_IN_TO_PLAY = "Sign in to play online. Guests can only play the bosses.";
/**
 * A refusal a guest's app answers with the sign-up prompt (`signUp`): the guest gate's (guest-gate.ts, Dec 14: a guest where sign-in is
 * set up reaches only the routes core's guestMayCall names).
 */
export const signUpFirst = (message: string) => json({ message, signUp: true }, 403);
/** A guest's answer from the quests' routes, where sign-in is set up (Nov 9, phase 3). */
export const SIGN_IN_FOR_QUESTS = "Sign in for quests.";

/** Where to go after signing in: a path on this site only. */
const safeNext = (next: string | null) => (next && /^\/(?!\/)[\w\-/]*$/.test(next) ? next : "/");

/** The account behind a request's session cookie (for the lobby server). */
export async function accountOf(request: Request, env: AccountEnv, waitUntil?: WaitUntil): Promise<User | null> {
  if (!env.DB) return null;
  const sql = d1Sql(env.DB);
  await ensureSchema(sql, env.DB);
  return userOfRequest(sql, request, readCookie(request, SESSION_COOKIE), Date.now(), presenceTouch(env, waitUntil));
}

/**
 * accountOf, where someone signed out is turned away or told so: null is nobody signed in, and a read that failed is a 503 to hand back,
 * never taken for "signed out" (Dec 22: one failed read as a player reconnected ended their Squads match). A room answers it before it
 * takes the socket, so the app asks the room's status, hears it's open and tries again (link.ts).
 */
export async function accountOr503(request: Request, env: AccountEnv, waitUntil?: WaitUntil): Promise<User | null | Response> {
  try {
    return await accountOf(request, env, waitUntil);
  } catch (e) {
    console.log(`account read: ${String(e)}`);
    if (overloaded(e)) return busyAnswer(); // (The app asks a read again by itself: account.ts `api`.)
    return json({ message: SERVER_LINES.accountCheck }, 503);
  }
}

/** The request's country as Cloudflare saw it (`request.cf.country`: two capital letters), or null where there's none (not on Cloudflare). */
export const countryOf = (request: Request): string | null => {
  const c = (request as { cf?: { country?: unknown } }).cf?.country;
  return typeof c === "string" && /^[A-Z0-9]{2}$/.test(c) ? c : null;
};

/** The request's region as Cloudflare gives it ("QC"; ISO 3166-2's second part), or null: not known. */
export const regionOf = (request: Request): string | null => {
  const r = (request as { cf?: { regionCode?: unknown } }).cf?.regionCode;
  return typeof r === "string" && /^[A-Z0-9]{1,3}$/.test(r) ? r : null;
};

/** A time as its day only (noon UTC that day), for a profile that hides when its player is online. */
export const dayOf = (at: number) => Math.floor(at / 86_400_000) * 86_400_000 + 43_200_000;

/** The live line's numbers, shared by every request to this Worker instance for a few seconds. */
let liveCache: { at: number; body: LiveCounts } | null = null;
let prunedAt = 0;
const LIVE_CACHE_MS = 3_000;
/** A boss result with no game id is written once per what it says in this long (and the span after): api.ts /api/results. */
const UNTIMED_MS = 600_000;

/** Handles /api/me, /api/results, /api/live, /api/profile/* and /api/auth/*; returns null for other paths. */
export async function handleAccountApi(request: Request, env: AccountEnv, fetcher: typeof fetch = fetch, waitUntil?: WaitUntil): Promise<Response | null> {
  const url = new URL(request.url);
  const path = url.pathname;
  if (
    !path.startsWith("/api/me") &&
    !path.startsWith("/api/auth/") &&
    path !== "/api/results" &&
    path !== "/api/live" &&
    path !== "/api/report" &&
    !path.startsWith("/api/profile/") &&
    !path.startsWith("/api/shop") &&
    path !== "/api/buy" &&
    !path.startsWith("/api/buy/") &&
    !path.startsWith("/api/locker") &&
    path !== "/api/scoresheets" &&
    path !== "/api/chat" &&
    path !== "/api/chat/notice" &&
    !path.startsWith("/api/chat/icon/") &&
    path !== "/api/town/chat" &&
    path !== "/api/town/chat/remove" &&
    path !== "/api/town/here" &&
    path !== "/api/town/hidden" &&
    path !== "/api/boss/solo/start" &&
    path !== "/api/boss/solo/finish" &&
    path !== "/api/boss/token" &&
    !path.startsWith("/api/xp") &&
    path !== "/api/quests" &&
    path !== "/api/tutorial/start" &&
    path !== "/api/tutorial/finish" &&
    !path.startsWith("/api/quests/") &&
    path !== "/api/dungeon/run" &&
    path !== "/api/tower" &&
    // (A Battle Tower party's own routes, /api/tower/party… and the open parties' /api/tower/parties, are the Worker's: index.ts.)
    (!path.startsWith("/api/tower/") || path.startsWith("/api/tower/party") || path === "/api/tower/parties")
  )
    return null;
  const google = !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
  const email = !!env.RESEND_API_KEY;
  // (`testSwitches`: TEST_SWITCHES is on here, so the app honors its test switches for everyone: local, e2e, staging.
  // `passwords`: usernames and passwords work here, as PASSWORD_KEY is set.)
  if (path === "/api/auth/config") {
    return json({
      accounts: !!env.DB,
      google,
      email,
      onlineNeedsSignIn: !!env.DB && signInRequired(env),
      ...((env as AdminEnv).TEST_SWITCHES === "1" ? { testSwitches: true } : {}),
      ...(passwordKeys(env) ? { passwords: true } : {}),
      // (The age the sign-up's line says: the rule where they are. player-age.ts.)
      minAge: minAgeIn(countryOf(request), regionOf(request)),
      // (Turnstile's site key, public: the emailed code's start shows its check while it's on.)
      ...(turnstileSiteKey(env) ? { turnstile: turnstileSiteKey(env) } : {}),
    });
  }
  if (!env.DB) return json({ message: SERVER_LINES.accountsOff }, 503);
  const sql: Sql = d1Sql(env.DB);
  await ensureSchema(sql, env.DB);
  const now = Date.now();
  const token = readCookie(request, SESSION_COOKIE);
  // Who's an admin (ADMIN_EMAILS): an admin owns one of every item, never stored (core/admin-copies.ts), so the profile,
  // shop and locker answers carry their admin copies, and others see the ones they wear.
  const admins: AdminCheck = (u) => isAdmin(env as AdminEnv, u);
  // Your own profile's: as `admins`, but your own account a player's from a device that sees the game as one (admin.ts playsAsAdmin).
  const adminsFor = (me: Pick<User, "email">): AdminCheck => (u) => (u.email === me.email ? playsAsAdmin(env as AdminEnv, me, request) : admins(u));
  // (Ranked's leave rules on the profile, L1: none while PAUSE_LEAVE_PENALTIES is on.)
  // (And 50 v 50's and Squads' ranks and leave rules on your own profile, R2: each only while that mode's rank is recorded.)
  const leaves = { leaves: !isPaused(env, "leave-penalties"), modes: { crowd: modeRanksOn(env, "crowd", now), squads: modeRanksOn(env, "squads", now) }, newFrom: TUTORIAL.newFrom ?? ((env as AdminEnv).TEST_SWITCHES === "1" ? 0 : null) };

  // GET /api/live: the live line (online, matches running, in queue, the playing-now list, typical waits). Polled by
  // the front door every few seconds and by matches every 30 s, so it also marks you as online.
  if (path === "/api/live" && request.method === "GET") {
    // ?busy=1: the app is in a match (friends lists show "In a match"). `inbox`: friends' news for you (presence.ts).
    const busy = url.searchParams.get("busy") === "1";
    // ?doing=town: what the app is doing (the friends page's "In Chess Town"; core's ACTIVITIES, anything else ignored).
    const doingAsked = url.searchParams.get("doing");
    const doing = isActivity(doingAsked) ? doingAsked : undefined;
    let inbox: number | undefined;
    if (env.LIVE && waitUntil) {
      // The live hub: presence in batches (the session lookup cached), the numbers from its memory.
      const uid = await cachedUserId(sql, token, now);
      if (uid && firstSighting(uid, now)) {
        // Just arrived: the hub hears at once, and its numbers (which include you) refresh this instance's.
        // (Typed as sent: RPC's types widen the votes' [SAN, count] pairs to plain arrays.)
        const counts = (await liveHub(env as Required<Pick<AccountEnv, "LIVE">>).arrive(uid, now, busy, doing).catch(() => null)) as (LiveCounts & { inbox?: number }) | null;
        if (counts) {
          const { inbox: news, ...numbers } = counts;
          if (news) rememberInbox(uid, news);
          liveCache = { at: now, body: numbers };
        }
      } else if (uid) markSeen(env as Required<Pick<AccountEnv, "LIVE">>, uid, now, waitUntil, busy, doing);
      if (uid) inbox = inboxOf(uid);
    } else await touchSession(sql, token, now);
    if (!liveCache || now - liveCache.at > LIVE_CACHE_MS) {
      if (env.LIVE) liveCache = { at: now, body: (await liveHub(env as Required<Pick<AccountEnv, "LIVE">>).liveCounts()) as LiveCounts };
      else {
        if (now - prunedAt > 10 * 60_000) {
          prunedAt = now;
          await pruneLive(sql, now);
        }
        liveCache = { at: now, body: await liveCounts(sql, now) };
      }
    }
    // ?chat=N (the home page's global chat is open): its lines after N ride along (global-chat-api.ts).
    const chatSince = url.searchParams.get("chat");
    const chat =
      chatSince !== null && env.LIVE
        ? await chatSlice(liveHub(env as Required<Pick<AccountEnv, "LIVE">>), Number(chatSince), now, {
            room: globalRoomOf(url.searchParams.get("chatroom"), (env as AdminEnv).TEST_SWITCHES === "1"),
          }).catch(() => null)
        : null;
    // ?town=N (the town square is open): the town chat's lines after N, for anyone (a guest reads it too: Eric, on #542, "they
    // should be able to see the chat. They just can't type in it"); while its switch is off, only that it's paused. Sending stays
    // signed-in (townPostResponse).
    const townSince = url.searchParams.get("town");
    let town: unknown = null;
    if (townSince !== null && env.LIVE) {
      town = isPaused(env, "town-chat", now)
        ? { paused: true }
        : await townSlice(liveHub(env as Required<Pick<AccountEnv, "LIVE">>), Number(townSince), now, url.searchParams.get("room"), waitUntil, chatRoomOf(url.searchParams.get("townroom"), (env as AdminEnv).TEST_SWITCHES === "1"))
            .catch(() => null);
    }
    // ?watch=CODE (a test switch): the live window shows that lobby's match alone, never another test's (live.ts `counts`).
    const watch = (env as AdminEnv).TEST_SWITCHES === "1" && env.LIVE ? url.searchParams.get("watch") : null;
    const featured = watch ? { featured: (await liveHub(env as Required<Pick<AccountEnv, "LIVE">>).liveCounts(watch)).featured } : {};
    return json({
      ...liveCache.body,
      ...featured,
      fillSeconds: Math.max(3, Math.min(600, Number(env.MATCH_FILL_SECONDS ?? 60) || 60)),
      ...(chat ? { chat } : {}),
      ...(town ? { town } : {}),
      ...(inbox ? { inbox } : {}),
    });
  }

  // POST /api/town/here: a device in the town square says where its player is (or that it left); the answer is everyone else
  // there, each with their "zzz" (town-here-api.ts; the away rule, TOWN_AFK). No session lookup past the cached ones.
  if (path === "/api/town/here" && request.method === "POST") {
    if (!env.LIVE) return json({ others: [] });
    // (Where sign-in is set up a guest never gets here: the guest gate refuses it, guest-gate.ts.)
    return townHereResponse(request, sql, liveHub(env as Required<Pick<AccountEnv, "LIVE">>), { token, testSwitches: (env as AdminEnv).TEST_SWITCHES === "1", admin: (email) => isAdmin(env as AdminEnv, { email }), asPlayer: seenAsPlayer(request) }, now);
  }

  // POST /api/town/hidden: a device at the Hidden Boss's room in the town (hidden-room-api.ts: the room's four, its request, the start
  // of his fight; "Fill with 3 bots" for admins only). No session lookup past the cached ones.
  if (path === "/api/town/hidden" && request.method === "POST") {
    if (!env.LIVE) return json({ message: SERVER_LINES.townOff }, 503);
    return hiddenRoomResponse(request, sql, liveHub(env as Required<Pick<AccountEnv, "LIVE">>), { token, device: readCookie(request, DEVICE_COOKIE), testSwitches: (env as AdminEnv).TEST_SWITCHES === "1", admin: (email) => isAdmin(env as AdminEnv, { email }), asPlayer: seenAsPlayer(request), paused: isPaused(env, "raid", now) ? "raid" : isPaused(env, `boss:${HIDDEN_ROOM.boss}`, now) ? `boss:${HIDDEN_ROOM.boss}` : null }, now);
  }

  // GET /api/chat/icon/KEY: a drawn icon on a line in the global chat (anyone may read the chat).
  if (path.startsWith("/api/chat/icon/") && request.method === "GET") {
    if (!env.LIVE) return json({ message: "No such icon." }, 404);
    return chatIconResponse(liveHub(env as Required<Pick<AccountEnv, "LIVE">>), path.slice("/api/chat/icon/".length));
  }

  // GET /api/profile/ID: anyone's public profile (what any player can see; nothing private).
  const pm = path.match(/^\/api\/profile\/([A-Za-z0-9_-]{1,64})$/);
  if (pm && request.method === "GET") {
    // (Your own, from a device that sees the game as a player: without an admin's copies, as you'd wear it. Everyone else sees what's worn.)
    const ownAsPlayer = seenAsPlayer(request) && (await cachedUserId(sql, token, now).catch(() => null)) === pm[1];
    const p = await publicProfile(sql, pm[1]!, now, ownAsPlayer ? NO_ADMINS : admins, { modeRanks: { crowd: modeRanksOn(env, "crowd", now), squads: modeRanksOn(env, "squads", now) } });
    if (!p) return json({ message: SERVER_LINES.noPlayer }, 404);
    // Hiding when you're online hides when you played too: others get each recent match's day, not its time (you get
    // yours exact: "See your result" finds a match by it). The session from this instance's cache, usually no D1 read.
    if (p.hidden && (await cachedUserId(sql, token, now).catch(() => null)) !== p.id) {
      for (const r of p.recent) r.playedAt = dayOf(r.playedAt);
    }
    // Online now, from the live hub (D1's last_seen is written once a minute); never for someone who hides it.
    if (env.LIVE && !p.hidden) {
      const live = await liveHub(env as Required<Pick<AccountEnv, "LIVE">>).presence(p.id).catch(() => null);
      if (live?.lastSeen && live.lastSeen > (p.lastSeen ?? 0)) Object.assign(p, { lastSeen: live.lastSeen, online: live.online });
    }
    return json(p);
  }

  const current = await userOfRequest(sql, request, token, now, presenceTouch(env, waitUntil));
  // (The account a sign-in may join or add a way in to: a signed-in one only. Nothing of a guest's carries to an account (Eric, Dec 14:
  // docs/decisions/2026-12-14-guests-bosses-only.md): a guest session, one made where sign-in wasn't set up or from before Dec 14, signs
  // in as if signed out; signInAs ends it, and its row is left to the idle guests' purge.)
  // An account takes a new way in from a browser that just signed in only (justSignedIn): elsewhere Settings asks for the password first, or
  // for a new sign-in (notTheirs), and signing in here goes to the address's or the Google account's own account.
  const justSignedIn = async () => {
    const made = token ? await sql.first<{ created_at: number }>("SELECT created_at FROM sessions WHERE token_hash = ?", await sha256(token)) : null;
    return !!made && now - made.created_at < PASSWORD.freshMinutes * 60_000;
  };
  const signedInHere = isSignedIn(current) ? current : null;
  const joiner = async () => (signedInHere && (await justSignedIn()) ? signedInHere : null);
  // Everything this request's account gets as an admin that a player doesn't: its copies, the crates' pools, what isn't open to players yet.
  // (Who may do something only an admin may, a grant or a line's Remove, asks `admins`: a device's view of the game never changes that.)
  const admin = playsAsAdmin(env as AdminEnv, current, request);

  /**
   * Whether a change to how an account is signed in to is its owner's: null, or the refusal. It takes a browser that just signed in, or
   * the password the account has (`given`); one with none signs in again. Wrong ones are counted like a sign-in's.
   */
  const notTheirs = async (user: User, given: unknown): Promise<Response | null> => {
    if (await justSignedIn()) return null;
    if (!user.pass_at) return json({ message: SIGN_UP_LINES.signAgain, signAgain: true }, 403);
    const keys = passwordKeys(env);
    if (!keys) return json({ message: SIGN_UP_LINES.off }, 503);
    if (!couldBePassword(given)) return json({ message: SIGN_UP_LINES.noNow, needsNow: true }, 400);
    const tries = await tryKeys(keys, user.id, null, readCookie(request, KNOWN_COOKIE));
    if ((await mayTry(sql, tries, now, PASSWORD.wrongPerHour)) !== "yes") return json({ message: SIGN_UP_LINES.tooMany }, 429);
    const right = await passwordIs(sql, keys, user.id, given, true);
    if (right === "no-key") return json({ message: SIGN_UP_LINES.off }, 503);
    if (!right) return json({ message: SIGN_UP_LINES.wrongNow, needsNow: true }, 400);
    await giveTryBack(sql, tries);
    return null;
  };

  /**
   * Switches the browser to `user` (a new session) and answers with their profile or a redirect. Every way in ends here.
   */
  const signInAs = async (user: User, redirect?: string, by?: { passAt: number | null }) => {
    const headers = new Headers({ "cache-control": "no-store" });
    // (`by`, a sign-in by password: only while the password it was checked against is still the account's.)
    const session = by ? await passwordSession(sql, user.id, by.passAt, now) : await createSession(sql, user.id, now);
    if (!session) return json({ message: SIGN_UP_LINES.wrong }, 400);
    dropOldCookies(request, headers);
    if (readCookie(request, CLAIM_COOKIE) !== null) headers.append("set-cookie", cookie(CLAIM_COOKIE, "", 0));
    const marks = passwordKeys(env);
    if (marks) headers.append("set-cookie", cookie(KNOWN_COOKIE, await knownMark(marks, user.id), 400 * 86_400));
    // A new session at every sign-in, whatever account it lands on (the Dec 3 audit's issue 1): a guest's token copied off a shared
    // computer before someone signs up there ends here, so it never becomes the account's. docs/decisions/2026-12-03-new-session-at-sign-in.md.
    if (token) {
      await endForgotten(() => forgetToken(token), () => endSession(sql, token));
    }
    headers.append("set-cookie", sessionCookie(session));
    // (A beta tester's mark and starting coins, before the profile is read: testers.ts. Whatever fails there never stops a sign-in: the
    // next one tries again.)
    await joinTester(sql, user, now).catch((e: unknown) => console.error(`beta tester's coins not given at sign-in: ${String(e)}`));
    // (The guest mark has done its job once the browser signs in, whatever account it lands on. Cleared in every country: one a browser
    // brought into the EU goes too.)
    if (readCookie(request, GUEST_COOKIE) !== null) headers.append("set-cookie", cookie(GUEST_COOKIE, "", 0));
    if (redirect) {
      // (Back from Google: this trip's cookies are done, as after a refusal.)
      for (const c of [STATE_COOKIE, NEXT_COOKIE]) headers.append("set-cookie", cookie(c, "", 0));
      headers.set("location", redirect);
      return new Response(null, { status: 302, headers });
    }
    headers.set("content-type", "application/json");
    return meOrBusy(yours(user), headers);
  };
  // An admin's own mark, and whether their 1 v 1 test ladder is on, as ranked itself asks (testLadderOn), for the line in Settings: read with the
  // profile's own reads. Nobody else's answer has either, and nothing is read for them.
  const adminMarks = (u: User) => {
    let ladder: Promise<boolean> | null = null;
    return {
      read: (reads: Sql) => void (admins(u) && (ladder = testLadderOn(reads, env as AdminEnv, u)).catch(() => undefined)),
      given: async () => (ladder ? { admin: true, testLadder: await ladder } : {}),
    };
  };
  /**
   * An account's own profile, as its app is given it after a sign-in or a change: with an admin's mark, and auto chess against people while
   * it's open to some only (as GET /api/me's below), so an app that takes this answer for its account keeps both (Dec 24).
   */
  const yours = async (u: User) => {
    let autochess: Promise<boolean> | null = null;
    const marks = adminMarks(u);
    const after = (reads: Sql) => {
      marks.read(reads);
      if (!AUTOCHESS_PVP.live) (autochess = accountRow(reads, u.id).then((a) => !!a.tester)).catch(() => undefined);
      return Promise.resolve();
    };
    const me = await profile(sql, u, adminsFor(u), { ...leaves, after });
    return { ...me, ...(await marks.given()), ...((await autochess) ? { autochessOpen: true } : {}) };
  };
  // A new session's first profile. An overload as it's read: "busy", with the session's cookie, so the app asks for the account again: a
  // sign-in never costs its code for nothing, and a guest just made is never made twice.
  const meOrBusy = async (me: Promise<unknown>, headers: Headers) => {
    const read = await me.catch((e: unknown) => {
      if (!overloaded(e)) throw e;
      return null;
    });
    return read ? new Response(JSON.stringify(read), { headers }) : busyAnswer(headers);
  };

  // GET /api/me: your profile (where sign-in isn't set up, a guest account is made the first time; where it is, a guest has none: below).
  // It also gives the device its marker. POST /api/me: the same, from
  // the app's load, which may also settle a solo game left (`settle=1`, below): a write, so never on a GET, which a link from any site
  // can send with your cookie (Dec 3, the accounts audit; a POST from another site is refused in index.ts).
  if (path === "/api/me" && (request.method === "GET" || request.method === "POST")) {
    const headers = new Headers({ "content-type": "application/json", "cache-control": "no-store" });
    if (!readCookie(request, DEVICE_COOKIE)) headers.append("set-cookie", cookie(DEVICE_COOKIE, randomToken(16), 400 * 86_400));
    dropOldCookies(request, headers);
    // (A solo game left after SOLO_ABANDON.minMoves goes on your record as a loss before your results are read (xp.ts): the app's load
    // asks for it (`settle=1`, when no tab of this device is still playing one); any read, once it began SOLO_ABANDON.staleHours ago.
    // Never `unsent`: a finished game whose result the device still has to send. Nor, at the load, `resume`: the game the device keeps
    // to resume (step 2), unless it began staleHours ago; the answer says whether it's still open (`soloOpen`), so a game recorded or
    // replaced meanwhile (another device's start) is never offered.)
    // A guest where sign-in is set up (Eric, Dec 14: "You don't need to worry about keeping guest shit on the books for anything"): the empty
    // guest profile, with no account, session or read (guest-profile.ts). A guest session from before Dec 14 ends here, its row left to the
    // idle guests' purge (account-data.ts purgeIdleGuests): nothing of it is shown, kept up or carried to an account.
    if (signInRequired(env) && !isSignedIn(current)) {
      if (token) {
        await endForgotten(() => forgetToken(token), () => endSession(sql, token));
        headers.append("set-cookie", cookie(SESSION_COOKIE, "", 0));
      }
      return new Response(JSON.stringify(await guestProfile()), { headers });
    }
    if (current) {
      const unsent = soloGameKey(url.searchParams.get("unsent"));
      const resume = soloGameKey(url.searchParams.get("resume"));
      const stale = soloStaleBefore(now);
      const settle = request.method === "POST" && url.searchParams.get("settle") === "1";
      const which = { ...(settle ? (resume ? { resumable: { game: resume, staleBefore: stale } } : {}) : { staleBefore: stale }), ...(unsent ? { except: unsent } : {}) };
      let open: Promise<boolean> | null = null;
      // (Auto chess against people, while it's open to some only: a beta tester's app is told it may show it, by the row profile() reads anyway. The server decides again: index.ts.)
      let autochess: Promise<boolean> | null = null;
      const marks = adminMarks(current);
      const after = (reads: Sql) => {
        marks.read(reads);
        if (!AUTOCHESS_PVP.live) (autochess = accountRow(reads, current.id).then((a) => !!a.tester)).catch(() => undefined);
        const settled = orElse(abandonSoloGame(reads, current.id, which), false, "solo game left");
        if (resume) (open = settled.then(() => soloGameOpen(reads, current.id, resume))).catch(() => undefined);
        return settled;
      };
      // (Admins, ADMIN_EMAILS as for the fair-play review, also see the boss battle's test trigger.)
      // (`country`: the request's, Cloudflare's, saved as the 1 v 1 flag's country the first time an account is seen: accounts.ts profile.)
      const me = await profile(sql, current, adminsFor(current), { ...leaves, after, country: countryOf(request) });
      return new Response(JSON.stringify({ ...me, ...(await marks.given()), ...(open ? { soloOpen: await open } : {}), ...((await autochess) ? { autochessOpen: true } : {}) }), { headers });
    }
    const g = await createGuest(sql, now, url.searchParams.get("name") ?? "Player");
    headers.append("set-cookie", sessionCookie(g.token));
    return meOrBusy(profile(sql, g.user, admins, { ...leaves, country: countryOf(request) }), headers);
  }
  // ---- Signing in: a username and a password, an emailed code, Google. These run without a session too (Nov 13): a browser the ban gate marked
  // banned never reaches them (the whole device is banned: ban-gate.ts). ----

  // A sign-in refused for a ban (Eric, Nov 13: signInBan) ends whatever session this browser carried (the whole device is banned).
  // A closed account (`users.closed_at`, the 2nd chargeback; payments PR 9, the design's section 4) is refused sign-in too, by email and
  // by Google (purchases.ts closedSignIn), with core's BUY_LINES.closed ("This account is closed. Questions: support@hunchess.com"), or, closed for the player's age, ageClosedLine. Its
  // sessions ended when it closed; nothing is made for it, and this browser keeps whatever it had (a guest), as the device isn't banned.

  // (`closed`: the app says it in a card of its own, with the code for support: supportFor.)
  const closedAnswer = async (closed: NonNullable<Awaited<ReturnType<typeof closedSignIn>>>) => {
    const age = ageClosed(closed, now);
    return supportFor(closed, json({ message: age ? ageClosedLine(age) : BUY_LINES.closed, closed: true }, 403));
  };
  /** Adds an account's support code to its closed or banned answer. Only for who just proved it's theirs: a password, a code, or Google. */
  const supportFor = async (who: { id: string; pass_at: number | null } | null, res: Response): Promise<Response> => {
    const code = who && (await supportCode(env, who, now));
    if (code || readCookie(request, SUPPORT_COOKIE) !== null) res.headers.append("set-cookie", supportCookie(code ?? ""));
    return res;
  };
  const bannedAnswer = async (id: string) => supportFor(await getUser(sql, id), await banAnswer(sql, token, id));

  /**
   * Emails a sign-in code to an address, by its limits (accounts.ts startEmailCode): what the page is told, the same whether or not an
   * account has the address.
   */
  const mailSignInCode = (address: string) =>
    mailCode(sql, env, fetcher, {
      to: address,
      row: address,
      now,
      words: (c) => ({
        subject: `${c.shown} is your HunChess code`,
        text: `Your HunChess sign-in code is ${c.shown}. It works for ${SIGN_IN.codeMinutes} minutes.${c.why} If you didn't ask for it, ignore this email.`,
        html: `<p>Your HunChess sign-in code is</p>${bigCode(c)}<p>It works for ${SIGN_IN.codeMinutes} minutes.${c.why} If you didn't ask for it, ignore this email.</p>`,
      }),
    });
  /** Tells an account's owner about a change to how it's signed in to, by email if it has one. Never in the way of the change. */
  const tellOwner = async (to: string | null | undefined, mail: { subject: string; text: string }) => {
    if (!to || !env.RESEND_API_KEY) return;
    const told = fetcher("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({ from: env.EMAIL_FROM ?? "HunChess <login@hunchess.com>", to: [to], subject: mail.subject, text: mail.text }),
    }).catch((e: unknown) => console.log(`the owner's email failed (${mail.subject}): ${String(e)}`));
    if (waitUntil) waitUntil(told);
    else await told;
  };
  const isJson = /^application\/json\b/i.test(request.headers.get("content-type") ?? "");

  // ---- A username and a password (Eric, Dec 24; docs/decisions/2026-12-24-sign-up.md; names.ts, passwords.ts). From this site's own page,
  // as JSON. Without PASSWORD_KEY both refuse, and the other ways in go on. ----

  // POST /api/auth/signup {name, password, email?, turnstile?}: makes the account and signs in to it. An address isn't the account's until
  // its code comes back (POST /api/me/email): the answer never says whether someone else has it, and it gets nobody in.
  if (path === "/api/auth/signup" && request.method === "POST") {
    if (!isJson) return json({ message: "Send JSON." }, 415);
    const keys = passwordKeys(env);
    if (!keys) return json({ message: SIGN_UP_LINES.off }, 503);
    if (isPaused(env, "signin", now)) return pausedResponse("signin");
    const young = youngMark(request);
    if (young) return json({ message: noAccountLine(young) }, 403);
    const b = (await jsonBody(request)) as { name?: unknown; password?: unknown; email?: unknown; turnstile?: unknown };
    const checked = checkName(typeof b.name === "string" ? b.name.slice(0, 64) : "");
    if ("message" in checked) return json({ message: checked.message, field: "name" }, 400);
    if (checked.name.includes("@")) return json({ message: SIGN_UP_LINES.noAt, field: "name" }, 400);
    const typedEmail = typeof b.email === "string" && b.email.trim() ? b.email : null;
    const address = typedEmail === null ? null : cleanEmail(typedEmail);
    if (typedEmail !== null && !address) return json({ message: SIGN_UP_LINES.badEmail, field: "email" }, 400);
    if (address && throwawayAddress(address)) return json({ message: THROWAWAY_LINE, field: "email" }, 400);
    const weak = passwordProblem(b.password, checked.name, address);
    if (weak) return json({ message: weak, field: "password" }, 400);
    // (Whether a name is taken is no secret, as the friends page's search finds players by name, so it's told before the caller's limit
    // counts: trying a few names never uses it up.)
    await fillNameKeys(sql, now, env.DB);
    if (!(await nameFree(sql, checked.name))) return json({ message: SIGN_UP_LINES.taken, field: "name" }, 409);
    if (!(await callerMaySend(env, request, "signup"))) return json({ message: SIGN_UP_LINES.fromHere }, 429);
    if (turnstileSiteKey(env) && !(await turnstilePassed(env, b.turnstile, fetcher, url.hostname))) return json({ message: TURNSTILE_LINE, turnstile: true }, 403);
    const id = randomToken(12);
    try {
      await sql.batch([
        claimStatement(checked.name, id, now),
        stmt("INSERT INTO users (id, name, pass_at, created_at, last_seen) VALUES (?, ?, ?, ?, ?)", id, checked.name, now, now, now),
        ...(await passwordStatements(keys, id, b.password as string, now)),
        // (The email typed: kept as not confirmed, until a code for it comes back. typed-emails.ts.)
        ...(address ? [stmt("INSERT INTO typed_emails (user_id, email, at) VALUES (?, ?, ?)", id, address, now)] : []),
        funnelStmt("signup", now),
        ...(guestMarked(request) ? [funnelStmt("signupAfterGuest", now)] : []),
      ]);
    } catch (e) {
      // (Someone took the name since it was read: nothing was made.)
      if (!(await nameFree(sql, checked.name))) return json({ message: SIGN_UP_LINES.taken, field: "name" }, 409);
      throw e;
    }
    // (The code goes out beside the sign-up, never in its way: one that couldn't be sent is asked for again from the app's card.)
    if (address && codeKey(env) && email) {
      const mailed = mailSignInCode(address).catch((e: unknown) => console.log(`sign-up: the code wasn't emailed: ${String(e)}`));
      if (waitUntil) waitUntil(mailed);
      else await mailed;
    }
    return signInAs((await getUser(sql, id))!);
  }

  // POST /api/auth/password {who, password}: signs in with a username, or a confirmed email, and its password. One answer for a wrong name
  // and a wrong password, after the same work.
  if (path === "/api/auth/password" && request.method === "POST") {
    if (!isJson) return json({ message: "Send JSON." }, 415);
    const keys = passwordKeys(env);
    if (!keys) return json({ message: SIGN_UP_LINES.off }, 503);
    if (isPaused(env, "signin", now)) return pausedResponse("signin");
    const b = (await jsonBody(request)) as { who?: unknown; password?: unknown; turnstile?: unknown };
    const who = typeof b.who === "string" ? b.who.trim().slice(0, 254) : "";
    if (!who) return json({ message: SIGN_UP_LINES.noWho }, 400);
    if (!b.password) return json({ message: SIGN_UP_LINES.noPassword }, 400);
    if (!couldBePassword(b.password)) return json({ message: SIGN_UP_LINES.wrong }, 400);
    if (!(await callerMaySend(env, request, "pass"))) return json({ message: SIGN_UP_LINES.fromHere }, 429);
    await fillNameKeys(sql, now, env.DB);
    const address = cleanEmail(who);
    const typed = address ?? foldName(who);
    const found = await sql.first<{ id: string; pass_at: number | null }>(
      address ? "SELECT id, pass_at FROM users WHERE email = ?" : "SELECT k.user_id AS id, u.pass_at FROM name_keys k LEFT JOIN users u ON u.id = k.user_id WHERE k.key = ?",
      typed,
    );
    // (Turnstile's check, where it's on, isn't needed to sign in: passed, it allows more tries an hour. Asked of every try that brings one,
    // so the time taken says nothing of the counts.)
    const checked = !!turnstileSiteKey(env) && !!b.turnstile && (await turnstilePassed(env, b.turnstile, fetcher, url.hostname));
    const tries = await tryKeys(keys, found?.id ?? null, typed, readCookie(request, KNOWN_COOKIE));
    const may = await mayTry(sql, tries, now, checked ? PASSWORD.wrongPerHourChecked : PASSWORD.wrongPerHour);
    if (may === "typed") return json({ message: SIGN_UP_LINES.tooMany }, 429);
    const matched = await passwordIs(sql, keys, found?.id ?? null, b.password, may === "yes");
    const right = may === "yes" ? matched : false;
    if (matched === "no-key") return json({ message: SIGN_UP_LINES.off }, 503);
    const user = right && found ? await getUser(sql, found.id) : null;
    if (!user) return json({ message: SIGN_UP_LINES.wrong }, 400);
    await giveTryBack(sql, tries);
    // (Whose account it is counts as shown by its password, as by a code: only now is a ban or a closed account told.)
    if (await accountBanned(sql, user, now)) return bannedAnswer(user.id);
    const closed = await closedSignIn(sql, "id", user.id);
    if (closed) return closedAnswer(closed);
    return signInAs(user, undefined, { passAt: found!.pass_at });
  }

  // POST /api/auth/claim {name} or {none: true}: the step a proven address starts when an account gave it at sign-up and never confirmed it
  // (typed-emails.ts): the account's username, which signs in to it and ends its old password and sessions, or a new account. One answer for
  // every wrong username, whether anyone has it or not.
  if (path === "/api/auth/claim" && request.method === "POST") {
    if (!isJson) return json({ message: "Send JSON." }, 415);
    if (isPaused(env, "signin", now)) return pausedResponse("signin");
    const over = () => json({ message: SIGN_UP_LINES.claimOver, over: true }, 409);
    const claim = await claimOf(sql, readCookie(request, CLAIM_COOKIE), now);
    if (!claim) return over();
    const b = (await jsonBody(request)) as { name?: unknown; none?: unknown };
    let user: User;
    if (b.none === true) {
      const [kind, value] = claim.google_sub ? (["google", claim.google_sub] as const) : (["email", claim.email] as const);
      const closed = await closedSignIn(sql, kind, value, claim.email);
      if (closed) return closedAnswer(closed);
      const young = youngMark(request);
      if (young && !(await sql.first("SELECT 1 AS x FROM users WHERE email = ? OR google_sub = ?", claim.email, claim.google_sub))) return json({ message: noAccountLine(young) }, 403);
      const go = await claimNone(sql, claim);
      if (!go) return over();
      user = await signInWithIdentity(sql, null, go.kind, go.value, { ...go.extra, afterGuest: guestMarked(request) }, now);
    } else {
      const name = typeof b.name === "string" ? b.name.trim().slice(0, 64) : "";
      if (!name) return json({ message: SIGN_UP_LINES.claimEmpty }, 400);
      if (!(await callerMaySend(env, request, "claim"))) return json({ message: SIGN_UP_LINES.fromHere }, 429);
      const got = await claimByName(sql, claim, name, now, env.DB);
      if (got === "over") return over();
      if (got === "capped") return json({ message: SIGN_UP_LINES.claimCapped, capped: true }, 429);
      if (got === "wrong") return json({ message: SIGN_UP_LINES.claimWrong }, 400);
      forgetUser(got.id);
      user = got;
    }
    if (await accountBanned(sql, user, now)) return bannedAnswer(user.id);
    return signInAs(user);
  }

  // ---- Email: an emailed code, 6 digits or a long one (accounts.ts startEmailCode): the way in for an account with an email, and the way
  // back for a forgotten password. From this site's own page, as JSON (the review of #687, minor 2). ----
  if (path === "/api/auth/email/start" && request.method === "POST") {
    if (!/^application\/json\b/i.test(request.headers.get("content-type") ?? "")) return json({ message: "Send JSON." }, 415);
    if (!email) return json({ message: SERVER_LINES.emailOff }, 503);
    // (PAUSE_SIGNIN, Dec 3: the kill switch for every way to sign in.)
    if (isPaused(env, "signin", now)) return pausedResponse("signin");
    const { email: raw, turnstile } = (await jsonBody(request)) as { email?: unknown; turnstile?: unknown };
    const address = cleanEmail(raw);
    if (!address) return json({ message: SERVER_LINES.notEmail }, 400);
    // (The accounts audit's issue 3, Dec 3: a cap on codes per caller, at the edge; then Turnstile where it's on; then the address's own
    // limits, which a stranger can't turn against its owner: accounts.ts startEmailCode. docs/decisions/2026-12-03-signin-codes.md.)
    if (!(await callerMaySend(env, request))) return json({ message: SENDS_FROM_HERE }, 429);
    if (turnstileSiteKey(env) && !(await turnstilePassed(env, turnstile, fetcher, url.hostname))) return json({ message: TURNSTILE_LINE, turnstile: true }, 403);
    // (A throwaway address no account has yet (Dec 17): no code, so no account or new way in by it. An account that has one keeps signing
    // in with it. After the caller's limit and Turnstile, so nobody can ask about addresses faster than they could ask for codes.
    // throwaway-emails.ts; docs/decisions/2026-12-17-throwaway-emails.md.)
    if (await newThrowaway(sql, address)) return json({ message: THROWAWAY_LINE }, 400);
    const r = await mailSignInCode(address);
    return json(r.body, r.status);
  }
  if (path === "/api/auth/email/verify" && request.method === "POST") {
    if (!/^application\/json\b/i.test(request.headers.get("content-type") ?? "")) return json({ message: "Send JSON." }, 415);
    const key = codeKey(env);
    if (!key) return json({ message: SERVER_LINES.emailOff }, 503);
    if (isPaused(env, "signin", now)) return pausedResponse("signin");
    const b = (await jsonBody(request)) as { email?: unknown; code?: unknown };
    const address = cleanEmail(b.email);
    if (!address || typeof b.code !== "string") return json({ message: SERVER_LINES.enterCode }, 400);
    if (!(await verifyEmailCode(sql, address, b.code, now, key))) {
      // (`long`: the live code is a long one, so the app's field takes that form; and the refusal is counted, as nothing else records a
      // wrong long code: longCodeRefused. The delta review of #1193, S1 and N2.)
      const state = await codeState(sql, address, now);
      if (state.long) longCodeRefused();
      return json({ message: state.ended ? CODE_LINES.wrongDay : SERVER_LINES.wrongCode, ...(state.long ? { long: true } : {}) }, 400);
    }
    // A ban means you can't sign in (Eric, Nov 13): once the code shows the address is theirs, a banned account (or ban evasion:
    // signInBan) gets the ban answer and nothing else: no session for it, this browser marked (ban-gate.ts), the code spent (so one
    // code can't be refused again and again). An address new to us that's a banned account's makes its own account, banned by evasion.
    const ban = await signInBan(sql, "email", address, {}, now);
    const refuse = async (id: string) => {
      await spendEmailCode(sql, address);
      return bannedAnswer(id);
    };
    if (ban && "banned" in ban) return refuse(ban.banned);
    const closed = await closedSignIn(sql, "email", address);
    if (closed) {
      await spendEmailCode(sql, address);
      return closedAnswer(closed);
    }
    const young = youngMark(request);
    const joining = await joiner();
    // (An account gave this address at sign-up: its username is asked for, on any browser. Making a new one is refused there: the claim's route.)
    const claiming = !joining && (await claimable(sql, address));
    if (young && !(joining && !joining.email) && !claiming && !(await sql.first("SELECT 1 AS x FROM users WHERE email = ?", address))) {
      await spendEmailCode(sql, address);
      return json({ message: noAccountLine(young) }, 403);
    }
    // (A throwaway address no account has, with a code sent before the start refused them (Dec 17): nothing is made, and the code is spent.)
    if (await newThrowaway(sql, address)) {
      await spendEmailCode(sql, address);
      return json({ message: THROWAWAY_LINE }, 400);
    }
    if (ban) return refuse(await evasionAccount(sql, "email", address, {}, ban, now));
    if (claiming) {
      await spendEmailCode(sql, address);
      const step = await startClaim(sql, address, null, now);
      return json({ claim: true, ...((await claimCapped(sql, address, now)) ? { capped: true } : {}) }, 200, { "set-cookie": cookie(CLAIM_COOKIE, step, SIGN_IN.claimMinutes * 60) });
    }
    const mark = { afterGuest: guestMarked(request) };
    return signInAs(await signInWithIdentity(sql, joining, "email", address, mark, now));
  }

  // ---- Google ----
  const redirectUri = `${url.origin}/api/auth/google/callback`;
  if (path === "/api/auth/google/start" && request.method === "GET") {
    if (!google) return json({ message: SERVER_LINES.googleOff }, 503);
    // (PAUSE_SIGNIN: back to the page, which shows the line, as Settings and the landing grey the ways in.)
    if (isPaused(env, "signin", now)) return Response.redirect(`${url.origin}${safeNext(url.searchParams.get("next"))}?signin=paused`, 302);
    const state = randomToken(16);
    const q = new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID!,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: "openid email profile",
      state,
      prompt: "select_account",
    });
    const headers = new Headers({ location: `https://accounts.google.com/o/oauth2/v2/auth?${q}`, "cache-control": "no-store" });
    headers.append("set-cookie", cookie(STATE_COOKIE, state, 600));
    headers.append("set-cookie", cookie(NEXT_COOKIE, safeNext(url.searchParams.get("next")), 600));
    return new Response(null, { status: 302, headers });
  }
  if (path === "/api/auth/google/callback" && request.method === "GET") {
    if (!google) return json({ message: SERVER_LINES.googleOff }, 503);
    const state = url.searchParams.get("state");
    const code = url.searchParams.get("code");
    if (!state || state !== readCookie(request, STATE_COOKIE) || !code) return Response.redirect(`${url.origin}/?signin=failed`, 302);
    if (isPaused(env, "signin", now)) return Response.redirect(`${url.origin}${safeNext(readCookie(request, NEXT_COOKIE))}?signin=paused`, 302);
    const res = await fetcher("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ code, client_id: env.GOOGLE_CLIENT_ID!, client_secret: env.GOOGLE_CLIENT_SECRET!, redirect_uri: redirectUri, grant_type: "authorization_code" }),
    });
    if (!res.ok) return Response.redirect(`${url.origin}/?signin=failed`, 302);
    const { id_token } = (await res.json()) as { id_token?: string };
    // The token came straight from Google over TLS, so its claims can be read without checking the signature.
    const claims = id_token ? (JSON.parse(atob(id_token.split(".")[1]!.replace(/-/g, "+").replace(/_/g, "/"))) as { sub?: string; email?: string; email_verified?: unknown; hd?: unknown; aud?: string }) : null;
    if (!claims?.sub || claims.aud !== env.GOOGLE_CLIENT_ID) return Response.redirect(`${url.origin}/?signin=failed`, 302);
    // (Verified only by a real `true`, never a string "false": the review of #1244, R3. It links to an account by its address only when
    // Google is that address's authority, a Gmail address or its Workspace domain's (`hd`): accounts.ts googleVouches, R2.)
    const email = claims.email_verified === true ? (claims.email ?? null) : null;
    const extra = { email, link: googleVouches(email, claims.hd) };
    const back = `${url.origin}${safeNext(readCookie(request, NEXT_COOKIE))}`;
    // A ban means you can't sign in (Eric, Nov 13): back to the page with no session for it, this browser marked; the app's first
    // request there shows the ban screen (ban-gate.ts). As for the emailed code: a Google account new to us that's a banned account's
    // (or brings its address) makes its own account, banned by evasion.
    // (An email account this Google account will be linked to by its verified address, for the owner's email below: accounts.ts
    // googleLink, the outside audit of Dec 4, finding 4.)
    const joining = await joiner();
    const linking = await googleLink(sql, joining, claims.sub, extra);
    const ban = await signInBan(sql, "google", claims.sub, extra, now, joining);
    // (The code for support only where Google proves the account is theirs: its own Google account, or an address Google vouches for.)
    const theirs = <T extends { google_sub: string | null }>(u: T | null) => (u && (u.google_sub === claims.sub || extra.link) ? u : null);
    const refuse = async (id: string) => {
      const refused = await supportFor(theirs(await getUser(sql, id)), await banRedirect(sql, token, id, `${back}?signin=banned`));
      refused.headers.append("set-cookie", cookie(STATE_COOKIE, "", 0));
      refused.headers.append("set-cookie", cookie(NEXT_COOKIE, "", 0));
      return refused;
    };
    if (ban && "banned" in ban) return refuse(ban.banned);
    const sentBack = (why: string) => {
      const headers = new Headers({ location: `${back}?${why}`, "cache-control": "no-store" });
      headers.append("set-cookie", cookie(STATE_COOKIE, "", 0));
      headers.append("set-cookie", cookie(NEXT_COOKIE, "", 0));
      return new Response(null, { status: 302, headers });
    };
    const closed = await closedSignIn(sql, "google", claims.sub, extra.email);
    if (closed) {
      const age = ageClosed(closed, now);
      return supportFor(theirs(closed), sentBack(age ? `signin=closed&age=${age.min}&days=${age.days}` : "signin=closed"));
    }
    const young = youngMark(request);
    const ours = !!(await sql.first("SELECT 1 AS x FROM users WHERE google_sub = ?", claims.sub));
    // (An account gave this address at sign-up and never confirmed it: asked for its username, as after an emailed code. Only a Google
    // account new to us, and only for an address Google vouches for today.)
    const proven = extra.link ? cleanEmail(email) : null;
    const claiming = !joining && !ours && proven !== null && (await claimable(sql, proven));
    if (young && !(joining && !joining.google_sub) && !linking && !ours && !claiming) return sentBack(`signin=young&age=${young}`);
    if (ban) return refuse(await evasionAccount(sql, "google", claims.sub, extra, ban, now));
    if (claiming) {
      const asked = sentBack(`signin=${(await claimCapped(sql, proven, now)) ? "claim-capped" : "claim"}`);
      asked.headers.append("set-cookie", cookie(CLAIM_COOKIE, await startClaim(sql, proven, claims.sub, now), SIGN_IN.claimMinutes * 60));
      return asked;
    }
    const marked = { ...extra, afterGuest: guestMarked(request) };
    const user = await signInWithIdentity(sql, joining, "google", claims.sub, marked, now);
    // A Google account just added to an account that signs in by email: its owner hears of it by email, so one added on a shared computer
    // they stayed signed in on doesn't go unnoticed (the review of #1193, S3: Sign out everywhere doesn't remove it; removing a way in from
    // Settings is the follow-up).
    // (Linked from a signed-out device or a guest by its verified address too: Dec 4.)
    const owner = current?.email && !current.google_sub && user.id === current.id ? current.email : linking?.email && user.id === linking.id ? linking.email : null;
    await tellOwner(owner, GOOGLE_ADDED);
    return signInAs(user, `${back}?signin=google`);
  }

  // POST /api/auth/guest-start (Eric, Dec 3): "Play as a guest" on the landing page, counted for the day (funnel.ts: a number, nothing about
  // who). Never from a signed-in account. (Since Dec 14 a guest has no session where sign-in is set up: its tap counts without one. The
  // one write a guest's device makes, and it's ours: the day's count.) Its answer leaves the guest mark (GUEST_COOKIE, Dec 14), so a sign-up
  // on this browser later counts as one after a guest trial; not where guestMarkHere says no (the EU, the EEA, the UK, Switzerland, unknown).
  if (path === "/api/auth/guest-start" && request.method === "POST") {
    if (isSignedIn(current)) return json({ ok: true });
    await countFunnel(sql, "guest", now);
    return json({ ok: true }, 200, guestMarkHere(request) ? { "set-cookie": cookie(GUEST_COOKIE, "1", GUEST.markDays * 86_400) } : {});
  }

  if (!current) return json({ message: SERVER_LINES.noAccount }, 401);

  // PATCH /api/me {name?, icon?, pawn?, chatOn?}. A signed-in account's name changes once (names.ts takeName). `pawn`: "white" or "black" (the default
  // pawn color, pawn-color.ts); the town's next look of you is read again then, not after its minute. `chatOn` (the chat's opt-in,
  // Nov 7) is kept for a signed-in account only: a guest's stays on its device.
  if (path === "/api/me" && request.method === "PATCH") {
    const body = (await jsonBody(request)) as { name?: unknown; icon?: unknown; pawn?: unknown; chatOn?: unknown; emails?: { updates?: unknown; offers?: unknown } };
    // (A moderator's reset holds the name and icon, Dec 3: the player can't change them until a moderator lets them.)
    if ((body.name !== undefined || body.icon !== undefined) && current.name_held) return json({ message: NAME_HELD }, 403);
    // (Before the name, so a refused request never uses the one name change.)
    if (body.pawn !== undefined && cleanPawnColor(body.pawn) === null) return json({ message: SERVER_LINES.pickColor }, 400);
    // (A name the list refuses, one with a character that doesn't show or turns the line around, or staff's words for anyone but an
    // admin: accounts.ts checkName, text-filter.ts. "HunChess" since Nov 27; the rest since Dec 3.)
    const staff = admins(current);
    if (typeof body.name === "string") {
      const c = checkName(body.name.slice(0, 64), staff);
      if ("message" in c) return json({ message: c.message }, 400);
      if (isSignedIn(current)) {
        if (c.name.includes("@") && c.name !== current.name) return json({ message: SIGN_UP_LINES.noAt }, 400);
        await fillNameKeys(sql, now, env.DB);
        const no = await takeName(sql, current.id, c.name, now);
        if (no) return json({ message: no }, 409);
        delete body.name;
      }
    }
    if (typeof body.chatOn === "boolean" && isSignedIn(current)) await setChatOn(sql, current.id, body.chatOn);
    // (The email choices, Dec 2: a signed-in account's, either or both.)
    const e = body.emails;
    if (e && isSignedIn(current)) await setEmailChoices(sql, current.id, { ...(typeof e.updates === "boolean" ? { updates: e.updates } : {}), ...(typeof e.offers === "boolean" ? { offers: e.offers } : {}) });
    const updated = await updateProfile(sql, current.id, body, staff);
    if (body.pawn !== undefined) forgetLook(current.id);
    return json(await yours(updated));
  }

  // POST /api/me/name {name}: the username of an account that has yet to pick one (a new one from Google or an emailed code, or after a
  // moderator's reset). It isn't its one name change.
  if (path === "/api/me/name" && request.method === "POST") {
    if (!isJson) return json({ message: "Send JSON." }, 415);
    if (!isSignedIn(current)) return json({ message: SIGN_IN_TO_PLAY }, 401);
    await fillNameKeys(sql, now, env.DB);
    // (Or one about to set its first password whose name wouldn't sign it in: POST /api/me/password asks for this.)
    if (current.pick_name !== 1 && (current.pass_at || (await opensByName(sql, current.name, current.id)))) return json(await yours(current));
    const b = (await jsonBody(request)) as { name?: unknown };
    const c = checkName(typeof b.name === "string" ? b.name.slice(0, 64) : "", admins(current));
    if ("message" in c) return json({ message: c.message }, 400);
    if (c.name.includes("@")) return json({ message: SIGN_UP_LINES.noAt }, 400);
    const no = await takeName(sql, current.id, c.name, now, true);
    if (no) return json({ message: no }, 409);
    return json(await yours((await getUser(sql, current.id))!));
  }

  // A request about the account is for the account the page shows: it says which (`user`, its id), and another's is a 409, nothing done. None is
  // a page from before it said so: told to reload, but for a sign-out and the download (`old`), which go on.
  const forAnother = (user: unknown, old = false): Response | null =>
    user === current.id || (old && user === undefined) ? null : json({ message: user === undefined ? SERVER_LINES.oldPage : SERVER_LINES.otherAccount }, 409);

  // POST /api/me/email {email, code, now?, user}: ties an address to the account you're on, with the code emailed to it (POST /api/auth/email/start),
  // and the password the account has, if any (`now`), unless this browser just signed in: an address is a way in, and a borrowed phone's holder
  // may not add theirs.
  // It never switches to another account: an address one has already is refused, which only someone reading that mailbox can learn.
  if (path === "/api/me/email" && request.method === "POST") {
    if (!isJson) return json({ message: "Send JSON." }, 415);
    const key = codeKey(env);
    if (!key) return json({ message: SERVER_LINES.emailOff }, 503);
    if (isPaused(env, "signin", now)) return pausedResponse("signin");
    if (!isSignedIn(current)) return json({ message: SIGN_IN_TO_PLAY }, 401);
    const b = (await jsonBody(request)) as { email?: unknown; code?: unknown; now?: unknown; user?: unknown };
    const no = forAnother(b.user);
    if (no) return no;
    if (current.email) return json({ message: CONFIRM_EMAIL_LINES.has }, 409);
    const address = cleanEmail(b.email);
    if (!address || typeof b.code !== "string") return json({ message: SERVER_LINES.enterCode }, 400);
    if (current.pass_at && !(await callerMaySend(env, request, "change"))) return json({ message: SIGN_UP_LINES.fromHere }, 429);
    const refused = await notTheirs(current, b.now);
    if (refused) return refused;
    if (!(await verifyEmailCode(sql, address, b.code, now, key))) {
      const state = await codeState(sql, address, now);
      if (state.long) longCodeRefused();
      return json({ message: state.ended ? CODE_LINES.wrongDay : "That code didn't work. Check it, or send a new one.", ...(state.long ? { long: true } : {}) }, 400);
    }
    if (await newThrowaway(sql, address)) return json({ message: THROWAWAY_LINE }, 400);
    const other = async () => {
      const owner = await sql.first<{ id: string }>("SELECT id FROM users WHERE email = ?", address);
      return !!owner && owner.id !== current.id;
    };
    if (await other()) return json({ message: CONFIRM_EMAIL_LINES.others }, 409);
    const user = await signInWithIdentity(sql, current, "email", address, {}, now);
    // (Another account got the address since: this one stays as it is.)
    if (user.id !== current.id) return json({ message: CONFIRM_EMAIL_LINES.others }, 409);
    // (A banned account's address: this account is banned by evasion now, as its next PLAY would have been.)
    if (await accountBanned(sql, user, now)) return banAnswer(sql, token, user.id);
    return json(await yours(user));
  }

  // POST /api/me/password {password, now?, user}: sets the account's password, or changes it, and signs out every other browser. Changing one
  // takes the password it has (`now`), unless this browser signed in within PASSWORD.freshMinutes: that's how a forgotten one is replaced,
  // after signing in with an emailed code. The owner hears of it by email, and trading pauses as after any new way in (trades.ts).
  if (path === "/api/me/password" && request.method === "POST") {
    if (!isJson) return json({ message: "Send JSON." }, 415);
    const keys = passwordKeys(env);
    if (!keys) return json({ message: SIGN_UP_LINES.off }, 503);
    if (isPaused(env, "signin", now)) return pausedResponse("signin");
    if (!isSignedIn(current) || !token) return json({ message: SIGN_IN_TO_PLAY }, 401);
    const b = (await jsonBody(request)) as { password?: unknown; now?: unknown; user?: unknown };
    const no = forAnother(b.user);
    if (no) return no;
    const weak = passwordProblem(b.password, current.name, current.email);
    if (weak) return json({ message: weak }, 400);
    // (The first password: a browser that just signed in, and the account's name has to be one it signs in by. Told before the caller's
    // limit counts, as neither costs a hash.)
    if (!current.pass_at) {
      const refused = await notTheirs(current, null);
      if (refused) return refused;
      await fillNameKeys(sql, now, env.DB);
      if (!(await opensByName(sql, current.name, current.id))) return current.name_held ? json({ message: NAME_HELD }, 403) : json({ message: SIGN_UP_LINES.pickFirst, pickName: true }, 409);
    }
    if (!(await callerMaySend(env, request, "change"))) return json({ message: SIGN_UP_LINES.fromHere }, 429);
    const session = await sha256(token);
    const refused = current.pass_at ? await notTheirs(current, b.now) : null;
    if (refused) return refused;
    const set = await passwordStatements(keys, current.id, b.password as string, now);
    // (Only while this browser is still signed in: its session can end between the check above and here, with the old password.)
    const still = "id = ? AND EXISTS (SELECT 1 FROM sessions WHERE token_hash = ?)";
    const ended = await endForgotten(
      () => forgetUser(current.id),
      () =>
        sql
          .batch([
            stillSo(still, current.id, session),
            stmt("UPDATE users SET pass_at = ?, way_in_at = ? WHERE id = ?", now, now, current.id),
            ...set,
            stmt("DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?", current.id, session),
          ])
          .then(sessionEnded),
    ).then(
      () => false,
      async (e: unknown) => {
        if (await sql.first("SELECT 1 AS x FROM sessions WHERE token_hash = ?", session)) throw e;
        return true;
      },
    );
    if (ended) return json({ message: SIGN_IN_TO_PLAY }, 401);
    await tellOwner(current.email, PASSWORD_SET);
    return json(await yours((await getUser(sql, current.id))!));
  }

  // POST /api/me/flag {show?, country?}: the 1 v 1 flag's settings (Settings, "1 V 1"; Dec 6, docs/decisions/2026-12-06-country-flags.md):
  // "Show my flag" and the country picked (one of core's COUNTRY_CODES). Any account's, a guest's too (its account is the device's). The answer is the flag as saved.
  if (path === "/api/me/flag" && request.method === "POST") {
    const b = (await jsonBody(request)) as { show?: unknown; country?: unknown } | null;
    const show = typeof b?.show === "boolean" ? b.show : undefined;
    const country = b?.country === undefined ? undefined : cleanCountry(b.country);
    if (country === null) return json({ message: SERVER_LINES.pickCountry }, 400);
    if (show === undefined && country === undefined) return json({ message: SERVER_LINES.nothingToChange }, 400);
    await setFlag(sql, current.id, { ...(show !== undefined ? { show } : {}), ...(country ? { country } : {}) });
    const row = await sql.first<{ country: string | null; flag_off: number | null }>("SELECT country, flag_off FROM users WHERE id = ?", current.id);
    return json({ flag: { country: cleanCountry(row?.country), show: row?.flag_off !== 1 } });
  }

  // POST /api/me/puzzles {hidden}: "Hide puzzles" / "Show puzzles" on the 1 v 1 search and Auto chess's start (Eric, Dec 26: "a switch on
  // your account"). Any account's, a guest's too.
  if (path === "/api/me/puzzles" && request.method === "POST") {
    const b = (await jsonBody(request)) as { hidden?: unknown } | null;
    if (typeof b?.hidden !== "boolean") return json({ message: SERVER_LINES.nothingToChange }, 400);
    await setPuzzlesHidden(sql, current.id, b.hidden);
    return json({ puzzlesHidden: b.hidden });
  }

  // POST /api/me/points-back {upTo}: the player read Rank Protection's notice (its OK): the give-backs paid by `upTo` (the notice's own)
  // are shown (rank-protection.ts), so one paid since still shows next time.
  if (path === "/api/me/points-back" && request.method === "POST") {
    const b = (await jsonBody(request)) as { upTo?: unknown };
    const upTo = Number(b?.upTo);
    if (!Number.isFinite(upTo)) return json({ message: "Which notice?" }, 400);
    await pointsBackSeen(sql, current.id, upTo, now);
    return json({ ok: true });
  }

  // GET /api/me/data?user=: "Download my data" (Settings), everything kept about your account as a JSON file, the global
  // chat's lines (the live hub's) included. See account-data.ts.
  if (path === "/api/me/data" && request.method === "GET") {
    const no = forAnother(url.searchParams.get("user") ?? undefined, true);
    if (no) return no;
    const hub = env.LIVE
      ? await liveHub(env as Required<Pick<AccountEnv, "LIVE">>)
          .accountData(current.id)
          .catch((e: unknown) => void console.error(`download: the live hub's part is missing (${String(e)})`))
      : null;
    const body = await accountDownload(sql, current, now, hub ? { globalChat: hub.globalChat } : {});
    return new Response(JSON.stringify(body, null, 2), {
      headers: {
        "content-type": "application/json",
        "cache-control": "no-store",
        "content-disposition": `attachment; filename="hunchess-data-${new Date(now).toISOString().slice(0, 10)}.json"`,
      },
    });
  }
  // POST /api/me/delete {confirm: "delete", user}: "Delete account" (Settings, after a confirmation). Everything personal goes
  // (account-data.ts), every session with it (signed out on every device), and the live hub forgets the account
  // (online now, its global chat lines). The app then starts afresh as a new guest.
  /** The live hub forgets an account that's gone: its chat lines and presence. */
  const forgetLive = async (id: string, what: "deleted" | "closed") => {
    if (!env.LIVE) return;
    await liveHub(env as Required<Pick<AccountEnv, "LIVE">>)
      .forgetAccount(id)
      .catch((e: unknown) => console.error(`account ${what}, but the live hub kept its chat lines and presence (${String(e)})`));
  };
  if (path === "/api/me/delete" && request.method === "POST") {
    // Only from this site's own page, as JSON (a form from anywhere else can't send it), and only confirmed.
    if (!/^application\/json\b/i.test(request.headers.get("content-type") ?? "")) return json({ message: "Send JSON." }, 415);
    const b = (await jsonBody(request)) as { confirm?: unknown; user?: unknown };
    if (b?.confirm !== "delete") return json({ message: SERVER_LINES.confirmDelete }, 400);
    const no = forAnother(b.user);
    if (no) return no;
    // (Its open checkouts closed at Stripe first (PR 8), so none is paid after it goes; one paid anyway is refunded at once: unclaimed.)
    const stripe = stripeOf(env, fetcher);
    if (stripe) for (const id of await openCheckouts(sql, current.id, now)) await expireSession(stripe, id).catch(() => undefined);
    await deleteAccount(sql, current, now);
    forgetUser(current.id);
    await forgetLive(current.id, "deleted");
    return json({ ok: true }, 200, { "set-cookie": cookie(SESSION_COOKIE, "", 0) });
  }

  // The shop. GET /api/shop: your coins, items and what's equipped. POST /api/shop/buy {item}, /api/shop/equip {item}.
  if (path === "/api/shop" && request.method === "GET") return json(await shopState(sql, current.id, admin));
  // (The shop resting, a kill switch: nothing new from it. Equipping what you have still works.)
  if (
    (path === "/api/shop/buy" ||
      path === "/api/shop/key" ||
      path === "/api/shop/crate" ||
      path === "/api/locker/open" ||
      path === "/api/locker/boost" ||
      path === "/api/shop/boss-crate" ||
      path === "/api/shop/claw" ||
      path === "/api/shop/forge" ||
      path === "/api/shop/champion" ||
      path === "/api/shop/capsule" ||
      path === "/api/locker/forge") &&
    request.method === "POST" &&
    isPaused(env, "shop")
  )
    return pausedResponse("shop");
  // POST /api/shop/forge {request, price}: buys a Forge from the walrus (Dec 17, scoresheets.ts buyForge): TRACKERS.forgePrice coins, earned first,
  // its tier rolled and stored with the buy, once per request id. Answers {forge, forges, coins}; short of coins, a 402 with the line; no
  // copy a forge can go on, a 409. Behind TRACKERS.enabled (off: admins only). Not where crates can't be bought with coins (Belgium:
  // a paid random reward, as crates are).
  if (path === "/api/shop/forge" && request.method === "POST") {
    if (!crateBuyingHere(countryOf(request))) return json({ message: FORGE_LINES.noCrateBuying }, 403);
    const b = (await jsonBody(request)) as { request?: unknown; price?: unknown } | null;
    const r = await buyForge(sql, current, requestId(b?.request), now, admin, undefined, shownPrice(b));
    return r.ok ? json({ forge: r.forge, forges: r.forges, coins: r.coins }) : json({ message: r.message, ...pricesNow(r) }, r.status);
  }
  // POST /api/locker/forge {forge, item, replace}: uses a forge of yours on a copy of yours (Dec 17, scoresheets.ts useForge), once per forge.
  // `replace`: the etchings on it you agreed to lose ([] for none). Answers {etching, item, etchings, forges}; refused, its line.
  if (path === "/api/locker/forge" && request.method === "POST") {
    const b = ((await jsonBody(request)) ?? {}) as { forge?: unknown; item?: unknown; replace?: unknown };
    const r = await useForge(sql, current, b, now, admin);
    return r.ok ? json({ etching: r.etching, item: r.item, etchings: r.etchings, forges: r.forges }) : json({ message: r.message }, r.status);
  }
  // POST /api/shop/claw {boss, request, seed?}: Boingo's claw machine (Nov 6; claw.ts, playClaw): one of the boss's tokens in, and a
  // chance (CLAW.winChance) at its Boss Crate, into your inventory unopened. The server rolls it now, in one transaction with the
  // token and the crate; `request` is the app's id for the play, so a retry answers the first play and spends nothing again.
  // Signed-in accounts only (a guest: refused, nothing spent). `seed` (the e2e's hook) only where TEST_SWITCHES is "1", never in
  // production and never an admin's. Answers {won, crate?, boss, again?, locker}.
  if (path === "/api/shop/claw" && request.method === "POST") {
    if (!isSignedIn(current)) return json({ message: SERVER_LINES.clawSignIn }, 403);
    const b = (await jsonBody(request)) as { boss?: unknown; request?: unknown; seed?: unknown };
    const seed = (env as AdminEnv).TEST_SWITCHES === "1" && typeof b?.seed === "number" && Number.isInteger(b.seed) ? b.seed : undefined;
    const r = await playClaw(sql, current.id, b?.boss, b?.request, now, { admin, ...(seed !== undefined ? { seed } : {}) });
    return r.ok ? json(r) : json({ message: r.message }, 400);
  }
  // POST /api/shop/boss-crate {crate, way, request}: buys a boss's crate inside its shop, with 3 of the boss's tokens ("tokens") or a
  // token and a crate key ("key"), into your inventory, unopened (Nov 2): one transaction (boss-tokens.ts, buyBossCrate). Answers
  // {crate, locker}. (The Crates tab opens it: /api/locker/open.) `request`: the app's id for the buy (a retry buys it once).
  if (path === "/api/shop/boss-crate" && request.method === "POST") {
    const b = (await jsonBody(request)) as { crate?: unknown; way?: unknown; request?: unknown };
    const r = await buyBossCrate(sql, current.id, b?.crate, b?.way, now, admin, requestId(b?.request));
    return r.ok ? json(r) : json({ message: r.message }, 400);
  }
  // (A refused coin buy: short of coins a 402, another price than the page showed a 409 with the prices now, anything else a 400.)
  const buyRefused = (r: BuyRefused) => json({ message: r.message, ...pricesNow(r) }, r.short ? 402 : r.price === undefined ? 400 : 409);
  // POST /api/shop/key {request, price}: buys a crate key for coins (Dec 3; accounts.ts buyKey): one transaction, once per request id. Answers
  // {shop, locker}; short of coins, a 402 with the line ("You need 100 coins. You have 40."), so the app can gray its Buy.
  // `price`: the one the page showed, in every buy for coins (accounts.ts otherPrice, shownPrice): another one, or none, is refused.
  if (path === "/api/shop/key" && request.method === "POST") {
    // (Not in a country of TRADES.noCrateBuying: Belgium, Dec 16, friend trades' legal call. Its line answers at once, nothing spent.)
    if (!crateBuyingHere(countryOf(request))) return json({ message: TRADE_LINES.noCrateBuying }, 403);
    const b = (await jsonBody(request)) as { request?: unknown; price?: unknown };
    const r = await buyKey(sql, current.id, requestId(b?.request), now, admin, shownPrice(b));
    return r.ok ? json({ shop: r.shop, locker: r.locker }) : buyRefused(r);
  }
  // POST /api/shop/crate {offer, request, price}: buys a crate card's crate ("boss", "gift", "beta") or the Crate + Key Bundle ("bundle") for
  // coins (Dec 13; accounts.ts buyShopCrates): one transaction, once per request id, anything random rolled once and stored with the buy.
  // Answers {shop, locker, bought: {crates, keys}}; short of coins, a 402 with the line, as a key's; a card with nothing to sell, a 400.
  if (path === "/api/shop/crate" && request.method === "POST") {
    // (Not in a country of TRADES.noCrateBuying, as a key's above.)
    if (!crateBuyingHere(countryOf(request))) return json({ message: TRADE_LINES.noCrateBuying }, 403);
    const b = (await jsonBody(request)) as { offer?: unknown; request?: unknown; price?: unknown };
    const r = await buyShopCrates(sql, current.id, b?.offer, requestId(b?.request), now, admin, undefined, shownPrice(b));
    return r.ok ? json({ shop: r.shop, locker: r.locker, bought: r.bought }) : buyRefused(r);
  }
  const testRollOf = (roll: unknown) =>
    (env as AdminEnv).TEST_SWITCHES === "1" && Array.isArray(roll) ? roll.filter((id): id is string => typeof id === "string" && /^[a-z-]{1,32}$/.test(id)) : undefined;
  // POST /api/shop/champion {request, price, champions}: buys a random champion in a random color for coins (Dec 21; champions.ts buyChampion): one
  // transaction, once per request id, rolled by the server and stored with the buy. Answers {shop, bought: {champion, chroma}}; short of
  // coins, a 402 with the line. Refused where a crate's buy is. `champions`: the ids the page's odds were worked out from; others than those on
  // sale, or none, is a 409 with PAGE_TOO_OLD, nothing charged. (`roll`: the e2e's own champions, only where TEST_SWITCHES is "1".)
  if (path === "/api/shop/champion" && request.method === "POST") {
    if (!crateBuyingHere(countryOf(request))) return json({ message: CHAMPION_LINES.noBuying }, 403);
    const b = (await jsonBody(request)) as { request?: unknown; roll?: unknown; price?: unknown; champions?: unknown };
    const testRoll = testRollOf(b?.roll);
    const r = await buyChampion(sql, current.id, requestId(b?.request), now, { admin, shown: shownPrice(b), champions: b?.champions ?? null, ...(testRoll ? { roll: testRoll } : {}) });
    return r.ok ? json({ shop: r.shop, bought: r.bought }) : buyRefused(r);
  }
  // POST /api/shop/capsule: opens your Welcome Champion Capsule (Dec 21; champion-capsule.ts openCapsule), once ever, from level 5; free, so
  // in every country, as the Welcome Crate. Answers {got, shop, locker}; again, the same champion. (`roll`: as a buy's above.)
  if (path === "/api/shop/capsule" && request.method === "POST") {
    const roll = testRollOf(((await jsonBody(request)) as { roll?: unknown })?.roll);
    const r = await openCapsule(sql, current.id, now, roll ? { roll } : {});
    if (!r.ok) return json({ message: r.message }, 400);
    const [shop, locker] = await Promise.all([shopState(sql, current.id, admin), lockerState(sql, current.id, admin)]);
    return json({ got: r.got, shop, locker });
  }
  // POST /api/shop/capsule/shown: its opening was watched to the end, so its card goes. Answers your locker.
  if (path === "/api/shop/capsule/shown" && request.method === "POST") {
    await capsuleShown(sql, current.id, now);
    return json(await lockerState(sql, current.id, admin));
  }
  // POST /api/shop/champion-on {champion, chroma, colors}: wears a champion you own (`champion` null: the God King). Answers your shop.
  if (path === "/api/shop/champion-on" && request.method === "POST") {
    const r = await wearChampion(sql, current.id, ((await jsonBody(request)) as { champion?: unknown; chroma?: unknown; colors?: unknown }) ?? {}, admin);
    return r.ok ? json(r.shop) : json({ message: r.message }, 400);
  }
  // (A board, Dec 12: short of coins is a 402 with its line, as a crate key's; a rank board not reached, a 400 with "Reach … to buy.".)
  if ((path === "/api/shop/buy" || path === "/api/shop/equip") && request.method === "POST") {
    const b = (await jsonBody(request)) as { item?: unknown; price?: unknown };
    if (path === "/api/shop/buy") {
      const r = await buyItem(sql, current.id, b?.item, now, admin, shownPrice(b));
      return r.ok ? json(r.shop) : buyRefused(r);
    }
    const r = await equipItem(sql, current.id, b?.item, admin);
    return r.ok ? json(r.shop) : json({ message: r.message }, 400);
  }
  // POST /api/shop/board {place: "w" | "b" | "both", item}: the board you play on as White, as Black, or both (Dec 30): a board keeper's
  // item, a crate board's copy, "random" ("?") or null (your device's free colors). Answers your shop.
  if (path === "/api/shop/board" && request.method === "POST") {
    const b = (await jsonBody(request)) as { place?: unknown; item?: unknown };
    const r = await setBoard(sql, current.id, b?.place, b?.item, admin);
    return r.ok ? json(r.shop) : json({ message: r.message }, 400);
  }
  // POST /api/shop/board-off: both places back to your device's free colors, you keep the board: an app from before Dec 30 (and its boards'
  // /api/shop/equip, which puts one in both).
  if (path === "/api/shop/board-off" && request.method === "POST") return json(await takeOffBoard(sql, current.id, admin));
  // ---- Who may buy coins (Nov 26, payments PR 6; purchases.ts; docs/areas/payments.md). Nothing is sold yet: PR 7's coin screen renders
  // these, PR 8's checkout refuses by the same rule (recordCheckout). The request's country is Cloudflare's (`request.cf.country`), and
  // PAUSE_PAYMENTS greys every Buy (PAUSE_SHOP doesn't: it rests the coin shop and crates, not buying coins). ----
  // GET /api/buy: may this account buy, and if not, each Buy's greyed line (core's BuyStatus: `line`, `askBand`, `held`, `leftCents`, `packs`).
  // Since PR 7 (Dec 2) with `headsUp`: the coin screen opens with its heads-up first (until "Don't show this again" is ticked).
  // Since PR 8 (Dec 13) with `checkout` (how this server takes payment: "stripe", the "stand-in", or "none") and `testMode` (packs on
  // sale here with Stripe's test key: "Test mode: no real money"). Packs are on sale to this account by checkout.ts salesFor: while
  // PAYMENTS.live is off, a test key sells to admins only.
  const onSale = salesFor(env as AdminEnv, admin);
  if (path === "/api/buy" && request.method === "GET") {
    const [status, headsUp] = await Promise.all([buyStatus(sql, current.id, countryOf(request), now, isPaused(env, "payments", now), onSale, regionOf(request)), buyHeadsUp(sql, current.id)]);
    const stripeKey = publishableKey(env);
    return json({ ...status, headsUp, checkout: checkoutKind(env as AdminEnv), testMode: testMode(env as AdminEnv, onSale), ...(stripeKey ? { stripeKey } : {}) });
  }
  // POST /api/buy/heads-up: the heads-up's "Don't show this again", ticked (stored on the account; a guest's on its guest account).
  if (path === "/api/buy/heads-up" && request.method === "POST") {
    await buyHeadsUpOff(sql, current.id);
    return json({ ok: true });
  }
  // GET /api/buy/purchases: the Purchases page and the profile's line: {coins, refundable, purchases} (purchases.ts purchaseList).
  if (path === "/api/buy/purchases" && request.method === "GET") return json(await purchaseList(sql, current.id, now));
  // POST /api/buy/fake {pack}: the stand-in checkout: made and paid at once, through the real rule and credit. Only where TEST_SWITCHES
  // is on and no Stripe key is set (local, the e2e; PR 8 kept it for the e2e's buying tests); anywhere else it isn't there. It sells only
  // while packs are on sale (salesOpen: PAYMENTS.live, or SALES_TEST on a test server), like any checkout. Answers {coins, first}; a
  // refusal, 409 with its line.
  if (path === "/api/buy/fake" && request.method === "POST") {
    if (checkoutKind(env as AdminEnv) !== "stand-in") return json({ message: "Not found" }, 404);
    const b = (await jsonBody(request)) as { pack?: unknown };
    const r = await fakeCheckout(sql, current, b?.pack, now, countryOf(request), isPaused(env, "payments", now), salesOpen(env as AdminEnv), regionOf(request));
    return r.ok ? json({ coins: r.coins, first: r.first }) : json({ message: r.message }, 409);
  }
  // POST /api/buy/band {band}: the band question's answer ("under-16", "16-17" or "18+": the device works it out from a birth month and
  // year, which never leave it), taken only when it's due. Answers the new BuyStatus. "too-young" (under BuyStatus's `minAge`, Dec 24) closes the
  // account (purchases.ts closeForAge): signed out everywhere, this browser marked, gone from the live hub, and {closed} says the age and the days. From this site's own page, as JSON. Not a band:
  // 400; refused (not due, or the account can't buy): 409 with why.
  if (path === "/api/buy/band" && request.method === "POST") {
    if (!/^application\/json\b/i.test(request.headers.get("content-type") ?? "")) return json({ message: "Send JSON." }, 415);
    const b = (await jsonBody(request)) as { band?: unknown };
    if (b?.band === TOO_YOUNG) {
      const stripe = stripeOf(env, fetcher);
      const open = stripe ? await openCheckouts(sql, current.id, now) : [];
      const c = await closeForAge(sql, current.id, { country: countryOf(request), region: regionOf(request) }, now, isPaused(env, "payments", now), onSale);
      if (!c.ok) return json({ message: c.message }, 409);
      sessionEnded();
      forgetUser(current.id);
      if (stripe) for (const id of open) await expireSession(stripe, id).catch(() => undefined);
      await forgetLive(current.id, "closed");
      const headers = new Headers({ "content-type": "application/json", "cache-control": "no-store" });
      headers.append("set-cookie", cookie(SESSION_COOKIE, "", 0));
      headers.append("set-cookie", cookie(KNOWN_COOKIE, "", 0));
      headers.append("set-cookie", cookie(YOUNG_COOKIE, String(c.closed.min), PLAYER_AGE.browserHours * 3600));
      return new Response(JSON.stringify({ closed: c.closed }), { headers });
    }
    if (!isBuyBand(b?.band)) return json({ message: BUY_LINES.answer }, 400);
    const r = await answerBand(sql, current.id, b.band, countryOf(request), now, isPaused(env, "payments", now), onSale, regionOf(request));
    return r.ok ? json(r.status) : json({ message: r.message }, 409);
  }
  // ---- Stripe (payments PR 8, Dec 13; checkout.ts, stripe.ts). From this site's own page, as JSON. ----
  // POST /api/buy/checkout {pack, cents, request, after}: Stripe's payment page for one pack (`cents`: the price on screen, which must be the
  // server's; `request`: the app's id for this Buy; `after`: the session it last sent the player to). Each press closes the checkout before
  // it and gets a page of its own. Answers {url, session}; refused, 409 with its line (`reload` when the price changed; `ended` when this Buy
  // is over, as when the checkout before it was paid); no Stripe here, 503; Stripe not answering, 502. PAUSE_PAYMENTS: refused before Stripe is asked.
  if (path === "/api/buy/checkout" && request.method === "POST") {
    if (!/^application\/json\b/i.test(request.headers.get("content-type") ?? "")) return json({ message: "Send JSON." }, 415);
    const stripe = stripeOf(env, fetcher);
    if (!stripe) return json({ message: BUY_LINES.noCheckout }, 503);
    const b = (await jsonBody(request)) as { pack?: unknown; cents?: unknown; request?: unknown; after?: unknown; embedded?: unknown };
    // (Our window only where the app has the key to open it with: publishableKey.)
    const embedded = b?.embedded === true && !!publishableKey(env);
    try {
      const r = await startCheckout(sql, stripe, current, b ?? {}, { country: countryOf(request), region: regionOf(request), paused: isPaused(env, "payments", now), onSale, origin: url.origin, now, embedded });
      return r.ok ? json("secret" in r ? { secret: r.secret, session: r.session } : { url: r.url, session: r.session }) : json({ message: r.message, ...(r.reload ? { reload: true } : {}), ...(r.ended ? { ended: true } : {}) }, r.status);
    } catch (e) {
      if (!(e instanceof StripeError)) throw e;
      console.error(`checkout: ${e.message}`);
      return json({ message: BUY_LINES.stripeDown }, 502);
    }
  }
  // POST /api/buy/paid {session}: back from Stripe's page (`/shop?paid=<session>`): the account's own checkout, credited from Stripe's
  // word if the webhook isn't in yet (checkout.ts returnCheck; never from the redirect's). Answers {status: "paid", coins, first},
  // {status: "pending", message} or {status: "ended", message}. Works while PAUSE_PAYMENTS is on (a session paid is still credited).
  if (path === "/api/buy/paid" && request.method === "POST") {
    if (!/^application\/json\b/i.test(request.headers.get("content-type") ?? "")) return json({ message: "Send JSON." }, 415);
    const b = (await jsonBody(request)) as { session?: unknown };
    try {
      return json(await returnCheck(sql, stripeOf(env, fetcher), current.id, b?.session, now));
    } catch (e) {
      if (!(e instanceof StripeError)) throw e;
      console.error(`return check: ${e.message}`);
      return json({ status: "pending", message: BUY_LINES.paidPending });
    }
  }
  // POST /api/buy/tap: a greyed Buy tapped while held (counted for the admins' Payments tab, at most once a minute), from this site's own
  // page. Answers {counted}.
  if (path === "/api/buy/tap" && request.method === "POST") {
    return json({ counted: await heldTap(sql, current.id, now) });
  }
  // ---- Refunds and item returns (Dec 2, payments PR 9; purchases.ts; docs/decisions/2026-12-02-refunds.md). From this site's own page,
  // as JSON, signed in (a guest has no purchases; where sign-in is set up the guest limits refused it above). Refunds work while
  // PAUSE_PAYMENTS is on and while the account is held (the hold stops buying only). ----
  if ((path === "/api/buy/refund" || path === "/api/buy/refund/comment" || path === "/api/buy/return" || path === "/api/buy/notice") && request.method === "POST") {
    if (!/^application\/json\b/i.test(request.headers.get("content-type") ?? "")) return json({ message: "Send JSON." }, 415);
    if (!isSignedIn(current)) return json({ message: REFUND_LINES.guest }, 403);
    const b = (await jsonBody(request)) as { order?: unknown; again?: unknown; comment?: unknown; item?: unknown };
    // POST /api/buy/refund {order, again?}: a purchase's unspent coins refunded (coins first, money second). Answers {coins, cents}; refused,
    // 409. `again`: pressed again after no answer, so one already made is answered as it was.
    if (path === "/api/buy/refund") {
      const r = await refundCoins(sql, current.id, b?.order, now, refundSender(env, fetcher), b?.again === true);
      return r.ok ? json({ coins: r.coins, cents: r.cents }) : json({ message: r.message }, 409);
    }
    // POST /api/buy/refund/comment {order, comment}: the refund message's optional comment, kept with that refund.
    if (path === "/api/buy/refund/comment") {
      const r = await refundComment(sql, current.id, b?.order, b?.comment);
      return r.ok ? json({ ok: true }) : json({ message: r.message }, 400);
    }
    // POST /api/buy/return {item, again?}: an item bought with coins returned for its coins (2 for life). Answers {coins}; refused, 409.
    // `again`: as a refund's.
    if (path === "/api/buy/return") {
      const r = await returnItem(sql, current.id, b?.item, now, b?.again === true);
      return r.ok ? json({ coins: r.coins }) : json({ message: r.message }, 409);
    }
    // POST /api/buy/notice: the chargeback message seen (it shows once).
    await chargebackNoticeSeen(sql, current.id);
    return json({ ok: true });
  }

  // POST /api/shop/chat {lines?, emoji?}: the quick chat lines and emoji you see in your games (your profile's
  // "Quick chat and emoji"), in your order; null puts one back to the defaults. Answers with your shop.
  if (path === "/api/shop/chat" && request.method === "POST") {
    const b = (await jsonBody(request)) as { lines?: unknown; emoji?: unknown };
    return json(await setChatPicks(sql, current.id, b && typeof b === "object" ? b : {}, admin));
  }

  // The locker. GET /api/locker; POST /api/locker/open {crate, request, fischer?, shiny?, bonus?} (`request`: the app's id for the open, so a
  // retry opens it once; answers {roll, item, opened?, locker}, `opened` its bonus crate opened on the spot, {crate, roll, item}, Dec 23; a series crate takes one you hold and
  // a crate key, for everyone (Nov 9); the test switches ?fischer and ?shiny
  // only where TEST_SWITCHES is "1", never an admin's elsewhere (Eric, Nov 9: no admin special ability); a boss crate is one you hold,
  // opened once, never with a test switch: openBossCrate); POST /api/locker/pick {crate, request} (a level's boss crate picked:
  // rewards.ts); POST /api/locker/equip {slot, item} (item null empties the slot); POST /api/locker/delete {items} (deletes your crate
  // items for good).
  if (path === "/api/locker" && request.method === "GET") return json(await lockerState(sql, current.id, admin));
  // GET /api/scoresheets (Dec 17): the etchings on your copies, by copy, counts as they stand now. `?game=` (Dec 30; an online game's code):
  // and what that game added to each, by etching id, with what's been added since (the end page's "+N" and its total). Empty where scoresheets aren't open to you (TRACKERS.enabled, or
  // an admin while off).
  if (path === "/api/scoresheets" && request.method === "GET") {
    if (!trackersOpen(admin)) return json({ etchings: {} });
    const game = url.searchParams.get("game");
    const [etchings, added] = await Promise.all([etchingsOf(sql, current.id), game === null ? null : etchingsAdded(sql, current.id, game, now - ASK_WITHIN_MS)]);
    return json({ etchings, ...(added ? { added } : {}) });
  }
  if (path === "/api/locker/open" && request.method === "POST") {
    const b = (await jsonBody(request)) as { crate?: unknown; fischer?: unknown; shiny?: unknown; request?: unknown; bonus?: unknown; etch?: unknown; earned?: unknown; seen?: unknown; roll?: unknown; part?: unknown; user?: unknown; from?: unknown };
    const testing = (env as AdminEnv).TEST_SWITCHES === "1";
    const force = testing ? { fischer: b.fischer === true, shiny: b.shiny === true } : {};
    // The bonus crate (Nov 24; core bonus-crate.ts): the server's roll on every opening. Where TEST_SWITCHES is "1" (local, e2e,
    // staging), only when the test asks (`bonus`: true, or a crate's id: ?bonus=1 / ?bonus=winter-1), so a test's counts stay what it set.
    // ("0", "1" and "" as strings: none, a rolled one, none; the review, Nov 25.)
    const bonus: BonusMode = !testing
      ? "roll"
      : b.bonus === true || b.bonus === "1"
        ? { force: true }
        : typeof b.bonus === "string" && b.bonus && b.bonus !== "0"
          ? { force: b.bonus }
          : "off";
    // (The Welcome Crate, Nov 6: yours once you've earned it, opened once, the server's roll only: welcome.ts.)
    if (isWelcomeCrate(b.crate)) {
      const w = await openWelcomeCrate(sql, current.id, now);
      return w.ok ? json({ ...w, locker: await lockerState(sql, current.id, admin) }) : json({ message: w.message }, 400);
    }
    // (The Welcome Chest, Dec 23: every tutorial finished, opened once, the server's roll: welcome-chest.ts. `earned`: a test's own word.)
    if (b.crate === WELCOME_CHEST_ID) {
      if (!TUTORIAL.live && !admin && !testing) return json({ message: "Not found" }, 404);
      // (`roll`: a test's own champions, as the capsule's.)
      const roll = testRollOf(b.roll);
      const w = await openWelcomeChest(sql, current.id, now, { seen: b.seen === true, earned: testing && b.earned === true, ...(roll ? { roll } : {}) });
      if (!w.ok) return json({ message: w.message }, 400);
      const [shop, locker] = await Promise.all([shopState(sql, current.id, admin), lockerState(sql, current.id, admin)]);
      return json({ items: w.items, champion: w.champion, again: w.again, shop, locker });
    }
    // (A finished tutorial's free crate, Dec 27: `part`'s, once ever, the server's roll: tutorial-crate.ts. `user`: whose, as the finish says.
    // `from`: a test's own crate.)
    if (b.crate === TUTORIAL_CRATE_ID) {
      if (!TUTORIAL.live && !admin && !testing) return json({ message: "Not found" }, 404);
      if (b.user !== current.id) return json({ message: SERVER_LINES.otherAccount }, 409);
      if (!isTutorialPart(b.part)) return json({ message: "Bad part" }, 400);
      const pool = testing ? tutorialPool().filter((c) => c.id === b.from) : [];
      const c = await openTutorialCrate(sql, current.id, b.part, now, pool.length ? { pool } : {});
      if (!c.ok) return json({ message: SERVER_LINES.noTutorialCrate }, 400);
      return json({ ...c, locker: await lockerState(sql, current.id, admin) });
    }
    const once = requestId(b.request);
    // Scoresheets (Dec 17): a forgeable item's own etching, TRACKERS.crateChance, where they're open to the account (TRACKERS.enabled, or an
    // admin while it's off) and it isn't a resident's; where TEST_SWITCHES is "1", only when the test asks (`etch: true`), as the bonus.
    const etch = trackersOpen(admin) && current.resident !== 1 && (!testing || b.etch === true);
    // (The Forge Crate, Dec 17: the Item Forger quest's, opened once, no spin, the server's roll; its copy never tradeable. scoresheets.ts.)
    if (b.crate === FORGE_CRATE_ID) {
      const f = await openForgeCrate(sql, current.id, now, admin, { etch });
      return f.ok ? json({ roll: f.roll, item: f.item, ...(f.etching ? { etching: f.etching } : {}), again: f.again, locker: await lockerState(sql, current.id, admin) }) : json({ message: f.message }, f.status);
    }
    const r =
      typeof b.crate === "string" && bossCrateDef(b.crate)
        ? await openBossCrate(sql, current.id, b.crate, now, admin, once, { bonus, etch })
        : await openCrate(sql, current.id, b.crate, force, now, admin, once, { bonus, etch });
    return r.ok ? json(r) : json({ message: r.message }, 400);
  }
  // POST /api/locker/boost {request}: opens a Coin Boost Crate you hold (Nov 26; coin-boost.ts openBoostCrate): free, no key, one crate
  // off and COIN_BOOST.minutes of boost on, once per request id. Answers {locker}. The shop's kill switch rests it, as every crate's open.
  if (path === "/api/locker/boost" && request.method === "POST") {
    const b = (await jsonBody(request)) as { request?: unknown };
    const r = await openBoostCrate(sql, current.id, requestId(b?.request), now);
    return r.ok ? json({ locker: await lockerState(sql, current.id, admin) }) : json({ message: r.message }, 400);
  }
  if (path === "/api/locker/pick" && request.method === "POST") {
    const b = (await jsonBody(request)) as { crate?: unknown; request?: unknown };
    const r = await pickBossCrate(sql, current.id, b?.crate, requestId(b?.request), now);
    return r.ok ? json({ crate: r.crate, locker: await lockerState(sql, current.id, admin) }) : json({ message: r.message }, 400);
  }
  // POST /api/locker/forge-crate/seen (Dec 17): the Item Forger's "Quest complete!" pop-up closed, for good (it shows once). Answers the locker.
  if (path === "/api/locker/forge-crate/seen" && request.method === "POST") {
    await seenForgeCrate(sql, current.id, now);
    return json(await lockerState(sql, current.id, admin));
  }
  // POST /api/locker/welcome/seen: the "You earned a Welcome Crate!" notice closed, for good (it shows once). Answers the locker.
  if (path === "/api/locker/welcome/seen" && request.method === "POST") {
    await seenWelcomeNotice(sql, current.id, now);
    return json(await lockerState(sql, current.id, admin));
  }
  if (path === "/api/locker/equip" && request.method === "POST") {
    const b = (await jsonBody(request)) as { slot?: unknown; item?: unknown };
    const r = await equipLocker(sql, current.id, b.slot, b.item ?? null, admin);
    return r.ok ? json(r.locker) : json({ message: r.message }, 400);
  }
  // POST /api/locker/grant {keys?, boss?, tokens?, crate?, crates?, boost?, crateBonus?, coins?, request}: an admin's test grant to their own account
  // (crate keys, up to BOSS_TOKENS.keysGrantMax (100) at once; a boss's tokens; crates; since Nov 26 Coin Boost Crates and Crate Bonuses; since Dec 22 coins;
  // once per request id); for anyone else it isn't there. Answers the locker.
  if (path === "/api/locker/grant" && request.method === "POST") {
    if (!admins(current)) return json({ message: "Not found" }, 404);
    const b = (await jsonBody(request)) as { keys?: unknown; boss?: unknown; tokens?: unknown; crate?: unknown; crates?: unknown; boost?: unknown; crateBonus?: unknown; coins?: unknown; request?: unknown };
    const r = await grantTestItems(sql, current.id, b && typeof b === "object" ? b : {}, now);
    return r.ok ? json(await lockerState(sql, current.id, admin)) : json({ message: r.message }, 400);
  }
  // POST /api/locker/grant/snowman: an admin's test grant of the Abominable Snowman as a champion to their own account, once (Dec 27;
  // snowman-quest.ts giveSnowmanTest); for anyone else it isn't there. Answers {got, shop}.
  if (path === "/api/locker/grant/snowman" && request.method === "POST") {
    if (!admins(current)) return json({ message: "Not found" }, 404);
    const got = await giveSnowmanTest(sql, current.id, now);
    return got ? json({ got, shop: await shopState(sql, current.id, admin) }) : json({ message: CHAMPION_LINES.all }, 400);
  }
  if (path === "/api/locker/delete" && request.method === "POST") {
    const b = (await jsonBody(request)) as { items?: unknown };
    const r = await deleteLockerItems(sql, current.id, b.items, admin, now);
    return r.ok ? json(r.locker) : json({ message: r.message }, 400);
  }

  // POST /api/report {target, reason, match?}: a report about a player (a profile's Report button; `match`: the lobby
  // code when made during a match). One per player per match (outside a match, one a day); see fairplay.ts.
  if (path === "/api/report" && request.method === "POST") {
    const b = (await jsonBody(request)) as { target?: unknown; reason?: unknown; match?: unknown; line?: unknown; townroom?: unknown; chatroom?: unknown };
    // A line of the town's chat (`line`: its number): the words are read from the room, never taken from the request; only
    // someone who may chat in the town can report a line of it (a guest reads it since Dec 3 and reports none of it, as it sends
    // none: the app greys its Report with why). A chat report (the profile sheet's typedReason) likewise: for someone who may
    // type, and its lines come from the rooms (chat-report.ts).
    const chatReport = b.reason === FAIRPLAY.reports.chatReason;
    const typedReport = b.reason === FAIRPLAY.reports.typedReason;
    if ((chatReport || typedReport) && !mayTownChat(current)) return json({ message: SIGN_IN_TO_TOWN_CHAT }, 403);
    const tests = (env as AdminEnv).TEST_SWITCHES === "1";
    const hub = env.LIVE ? liveHub(env as Required<Pick<AccountEnv, "LIVE">>) : null;
    const line = chatReport && hub ? await reportedLine(hub, b.line, b.target, chatRoomOf(b.townroom, tests)) : null;
    const code = typeof b.match === "string" && /^[A-Z2-9]{5}$/.test(b.match) ? b.match : null;
    const held =
      typedReport && typeof b.target === "string"
        ? () => heldLines({ hub, rooms: { global: globalRoomOf(b.chatroom, tests), town: chatRoomOf(b.townroom, tests) }, match: matchLinesFrom(env as AccountEnv & ChatReportEnv) }, b.target as string, current.id, code, now)
        : null;
    const r = await reportPlayer(sql, current, b.target, b.reason, b.match, now, line, held);
    if (!r.ok) return json({ message: r.message }, 400);
    const already = typeof b.match === "string" ? SERVER_LINES.reportedMatch : SERVER_LINES.reportedToday;
    return json({ ok: true, ...(r.already ? { already: true } : {}), message: r.already ? already : REPORT_THANKS });
  }

  // POST /api/chat/notice: the player has read the notice of a moderator's warning or chat ban (chat-mod.ts).
  if (path === "/api/chat/notice" && request.method === "POST") {
    await chatNoticeSeen(sql, current.id);
    return json({ ok: true });
  }

  // POST /api/chat {text | say}: a message in the global chat (signed in, chat on; guests read): global-chat-api.ts.
  if (path === "/api/chat" && request.method === "POST") {
    if (!env.LIVE) return json({ message: SERVER_LINES.chatOff }, 503);
    return chatPostResponse(request, sql, liveHub(env as Required<Pick<AccountEnv, "LIVE">>), { user: current, testSwitches: (env as AdminEnv).TEST_SWITCHES === "1" }, now);
  }

  // POST /api/town/chat {text}: a message in the town square's chat (town-chat-api.ts: signed in, not banned,
  // not paused; the room checks the rest). POST /api/town/chat/remove {n}: a moderator takes a line out.
  if ((path === "/api/town/chat" || path === "/api/town/chat/remove") && request.method === "POST") {
    if (!env.LIVE) return json({ message: SERVER_LINES.chatOff }, 503);
    const hub = liveHub(env as Required<Pick<AccountEnv, "LIVE">>);
    if (path === "/api/town/chat/remove") return townRemoveResponse(request, hub, admins(current), now, waitUntil, (env as AdminEnv).TEST_SWITCHES === "1");
    return townPostResponse(request, sql, hub, { user: current, paused: isPaused(env, "town-chat", now), testSwitches: (env as AdminEnv).TEST_SWITCHES === "1" }, now, waitUntil);
  }

  // Boss tokens (boss-tokens.ts). A solo boss battle: POST /api/boss/solo/start as it begins ({battle}: its id, or null when this
  // account can't earn tokens), POST /api/boss/solo/finish {battle, log} on its result screen ({counted, token}: counted by the
  // server's clock and its replay of the game, `log`, Dec 3). An online battle's match room counts it; GET /api/boss/token?battle=CODE answers the token it dropped
  // you ({token}: a boss's id, or null).
  // A boss challenged from the town (Nov 2): its start carries {town: boss}, its finish {outcome: "won" | "lost" | "drew"} (none for
  // a resign); the server's line in the town's chat goes out from here (town-chat-api.ts townChallengeNote: the no-spam rule). A
  // finish posts its line only when the server counted the battle (Dec 4, the town audit, M2: a start and a finish in a loop flooded
  // the chat with lines nobody could mute). One it didn't count still ends the challenge, with no line (the review of #1231, S-3).
  if ((path === "/api/boss/solo/start" || path === "/api/boss/solo/finish") && request.method === "POST") {
    const b = (await jsonBody(request)) as { battle?: unknown; town?: unknown; outcome?: unknown; moves?: unknown; log?: unknown };
    const asker = { user: current, paused: isPaused(env, "town-chat", now) };
    const note = (boss: string, n: Parameters<typeof townChallengeNote>[4]) =>
      env.LIVE ? townChallengeNote(sql, liveHub(env as Required<Pick<AccountEnv, "LIVE">>), asker, boss, n, now).catch(() => null) : null;
    if (path === "/api/boss/solo/start") {
      const battle = await startSoloBattle(sql, current.id, now, signInRequired(env));
      // (One game request at a time, Eric, Nov 12: a boss battle begun ends your place in the Hidden Boss's room's request. Off the
      // battle's critical path: after the answer, where the platform lets it run on; review m4.)
      if (env.LIVE) {
        const drop = liveHub(env as Required<Pick<AccountEnv, "LIVE">>).hiddenDrop(current.id).catch(() => undefined);
        if (waitUntil) waitUntil(drop);
        else await drop;
      }
      // (Not a boss in the game for admins first, Timber: everyone reads the town's chat, and only admins meet him. Nov 3.)
      if (typeof b?.town === "string" && bossDef(b.town) && !adminFirst(bossDef(b.town))) await note(b.town, { kind: "start", boss: b.town, battle });
      return json({ battle });
    }
    const done = await endSoloBattle(sql, current.id, b?.battle, now, { off: pausedBosses(env, now), signedInOnly: signInRequired(env) }, b?.log);
    // (The outcome and your moves are the device's word: a solo battle is played there. The token is the server's own drop.)
    const outcome = b?.outcome === "won" || b?.outcome === "lost" || b?.outcome === "drew" || b?.outcome === "surrendered" ? b.outcome : null;
    const moves = typeof b?.moves === "number" && Number.isInteger(b.moves) && b.moves >= 0 && b.moves <= 999 ? b.moves : null;
    if (done.ended && outcome) await note("", { kind: "finish", battle: b.battle as string, counted: done.counted, outcome, moves, token: done.token ? tokenBossName(done.token) : null });
    const { ended: _ended, ...answer } = done;
    return json(answer);
  }
  if (path === "/api/boss/token" && request.method === "GET") return json({ token: await battleToken(sql, current.id, url.searchParams.get("battle"), now) });

  // XP (Nov 9; xp.ts). POST /api/xp/solo/start {mode} as any solo game begins ({game}: its id; the server notes the time and the mode,
  // which its result must say too, Dec 3); its result's POST /api/results carries it back, and answers the game's XP. GET /api/xp?game=CODE: your XP from an online game, once its room has
  // written it ({xp}: null until then). POST /api/xp/test {xp} (test switches only): sets your XP, for tests and stills.
  if (path === "/api/xp/solo/start" && request.method === "POST") {
    // (`unsent`: the device's finished game whose result it still has to send, never recorded as left by this start: SOLO_ABANDON.)
    const b = (await jsonBody(request)) as { xpgame?: unknown; unsent?: unknown; mode?: unknown } | null;
    // (?xpgame=MINUTES counts the game that long only where TEST_SWITCHES is "1" (local, e2e, staging). Anywhere else, an admin's
    // included, it's a test switch like the others: the game is a test game, no XP (SOLO_TESTED). Review m1, Nov 9.)
    const asked = typeof b?.xpgame === "number" && Number.isFinite(b.xpgame) && testSwitchesOn(env as AdminEnv, current, request);
    const minutes = !asked ? null : (env as AdminEnv).TEST_SWITCHES === "1" ? Math.max(0, Math.min(XP.maxMinutes, Math.floor(b!.xpgame as number))) : SOLO_TESTED;
    return json({ game: await startSoloGame(sql, current.id, now, minutes, soloGameKey(b?.unsent), soloModeOf(b?.mode)) });
  }
  // POST /api/xp/solo/real {game, mode, players, team, bossId, bossElo}: sent once, at your SOLO_ABANDON.minMoves-th own move of a solo
  // game (never a Battle Tower floor's or a test game's): left from now on, the game is recorded as a loss (xp.ts markSoloGame). {ok}.
  if (path === "/api/xp/solo/real" && request.method === "POST") {
    const b = (await jsonBody(request)) as { game?: unknown } | null;
    const real = soloRealOf(b);
    if (!real) return json({ message: "Bad game" }, 400);
    return json({ ok: await markSoloGame(sql, current.id, b?.game, real, now) });
  }
  // POST /api/xp/solo/forfeit {game, real?}: the device's kept game given up from its card (step 2, Nov 22): past SOLO_ABANDON.minMoves
  // (`real`: its loss row's facts, as the mark's) a loss now, as a game left; under it nothing (xp.ts forfeitSoloGame). {lost}.
  if (path === "/api/xp/solo/forfeit" && request.method === "POST") {
    const b = (await jsonBody(request)) as { game?: unknown; real?: unknown } | null;
    return json({ lost: await forfeitSoloGame(sql, current.id, b?.game, b?.real ? soloRealOf(b.real) : null, now) });
  }
  if (path === "/api/xp" && request.method === "GET") {
    // (And a 50 v 50's or Squads' rank beside it, once the room has written the result: mode-ranks.ts gameRankOf; only while that
    // mode's rank is recorded.)
    const game = url.searchParams.get("game");
    const on = (mode: RankMode) => modeRanksOn(env, mode, now);
    const [xp, rank] = await Promise.all([gameXpOf(sql, current.id, game, now, askWithin(url.searchParams.get("ago"))), on("crowd") || on("squads") ? gameRankOf(sql, current.id, game, now - ASK_WITHIN_MS, now, on) : null]);
    return json({ xp, ...(rank ? { rank } : {}) });
  }
  if (path === "/api/xp/test" && request.method === "POST") {
    // (Only where TEST_SWITCHES is "1" (local, e2e, staging), never an admin's on production: a jump there would be owed real level
    // rewards, crates, keys and boss picks. Review of #574, M1, Nov 9.)
    if ((env as AdminEnv).TEST_SWITCHES !== "1") return json({ message: "Not allowed" }, 403);
    const b = (await jsonBody(request)) as { xp?: unknown } | null;
    const xp = await setTestXp(sql, current.id, b?.xp, now);
    return xp === null ? json({ message: "Bad XP" }, 400) : json({ xp });
  }

  // The tutorials (Dec 23; tutorial.ts). POST /api/tutorial/start {part, user}: a part starts, by the server's clock. POST /api/tutorial/finish {part, user}: it
  // was played to its end ({finished, waitMs?}). Admins and test servers only until TUTORIAL.live; a guest has none.
  if ((path === "/api/tutorial/start" || path === "/api/tutorial/finish") && request.method === "POST") {
    if (!isSignedIn(current)) return json({ message: SERVER_LINES.tutorialsSignIn }, 403);
    if (!TUTORIAL.live && !admin && (env as AdminEnv).TEST_SWITCHES !== "1") return json({ message: "Not found" }, 404);
    const { part, user } = ((await jsonBody(request)) ?? {}) as { part?: unknown; user?: unknown };
    // (Said for another account, signed in on this device as the part was played: never counted for this one.)
    if (user !== current.id) return json({ message: SERVER_LINES.otherAccount }, 409);
    if (!isTutorialPart(part)) return json({ message: "Bad part" }, 400);
    if (path === "/api/tutorial/finish") return json(await finishTutorial(sql, current.id, part, now));
    await startTutorial(sql, current.id, part, now);
    return json({ ok: true });
  }

  // Quests (Nov 9, phase 3; quests.ts). GET /api/quests: your quests (the day's dealt first, on the day's first read), the resets and
  // each daily's reroll. POST /api/quests/reroll {quest}: that daily's free reroll today ({ok, quests} or a refusal). POST /api/quests/test {quests}
  // (test servers only): your quests set, for tests and stills. A guest where sign-in is set up has none ("Sign in for quests.").
  if (path === "/api/quests" || path.startsWith("/api/quests/")) {
    if (signInRequired(env) && !isSignedIn(current)) return json({ message: SIGN_IN_FOR_QUESTS }, 403);
    const paused = isPaused(env, "rewards", now);
    // (The Item Forger, Dec 17: dealt where scoresheets are open to the account, TRACKERS.enabled or an admin while it's off.)
    if (path === "/api/quests" && request.method === "GET") return json(await questsAnswer(sql, current.id, now, paused, trackersOpen(admin)));
    if (path === "/api/quests/reroll" && request.method === "POST") {
      const b = (await jsonBody(request)) as { quest?: unknown } | null;
      const done = await rerollQuest(sql, current.id, b?.quest, now);
      return done.ok ? json({ ok: true, quests: await questsAnswer(sql, current.id, now, paused, trackersOpen(admin)) }) : json({ message: done.message }, 409);
    }
    if (path === "/api/quests/test" && request.method === "POST") {
      if ((env as AdminEnv).TEST_SWITCHES !== "1") return json({ message: "Not allowed" }, 403);
      const b = (await jsonBody(request)) as { quests?: unknown } | null;
      // (Held, Dec 17: a test's list stays as set whatever the day, so a game that ends after the XP day turns isn't dealt another quest.)
      return (await setTestQuests(sql, current.id, b?.quests, now, true)) ? json(await questsAnswer(sql, current.id, now, paused, trackersOpen(admin))) : json({ message: "Bad quests" }, 400);
    }
  }

  // The Battle Tower (Nov 19; tower.ts): GET /api/tower, POST /api/tower/run, /floor/start, /floor/finish, /stop. A guest's run is
  // saved as an account's. Solo resting (PAUSE_SOLO): no new run or floor; one under way still answers, finishes or stops. The bosses
  // resting are never dealt.
  if (path === "/api/tower" || path.startsWith("/api/tower/")) {
    // (A party copy played alone whose party floor's room has gone without its result: let go, free. The room is asked: tower.ts settleStale.)
    const lobbies = (env as { LOBBIES?: DurableObjectNamespace<import("./lobby-do.ts").Lobby> }).LOBBIES;
    const lobbyGone: LobbyGone | undefined = lobbies ? async (f) => (f.lobby ? !(await lobbies.get(lobbies.idFromName(f.lobby)).holdsTowerFloor(f.id)) : null) : undefined;
    const tower = await towerResponse(
      request,
      sql,
      current.id,
      {
        off: pausedBosses(env, now),
        soloPaused: isPaused(env, "solo", now),
        testSwitches: (env as AdminEnv).TEST_SWITCHES === "1",
        admin,
        staff: admins(current),
        ...(lobbyGone ? { lobbyGone } : {}),
        // (The seal's shop, Dec 5: tickets earned only by signed-in accounts where signing in is set up; nothing sold while the shop rests.)
        signedInOnly: signInRequired(env),
        shopPaused: isPaused(env, "shop", now),
      },
      now,
    );
    if (tower) return tower;
  }

  // The Holiday Dungeon's saving (Dec 18; dungeon.ts): GET /api/dungeon/run?dungeon=<id>, POST /api/dungeon/run. Progress only, written
  // at the device's checkpoints. The one prize that asks for a run too is Santa's, and a win of his may be waiting for this save
  // (santa-run.ts). A guest where sign-in is set up is refused here too, as the quests are: the guest gate lets a request through when its
  // own read fails.
  if (path === "/api/dungeon/run") {
    if (signInRequired(env) && !isSignedIn(current)) return signUpFirst(GUEST_LINES.account);
    const dungeon = await dungeonResponse(request, sql, current.id, () => grantWaiting(sql, current.id, Date.now()));
    if (dungeon) return dungeon;
  }

  // POST /api/results: a solo match's result, from the browser. Its XP (Nov 9) is the server's: the time between the game's start
  // and now by the server's clock (`game`: its id from /api/xp/solo/start); the moves, the win, a resign, leaving (`left`: removed
  // for idling) and a test switch are the device's word, so they can only lower it. A result the server never timed (no `game`, or
  // one already ended) earns no XP at all; a win needs XP.soloWinMinMinutes of the server's time and is capped (XP.soloWinsPerDay
  // a day), and the time too (XP.soloMinutesPerDay a day). Review M1 and M2, Nov 9. Since Dec 3 (the money review's issue 1,
  // SOLO_CHECK) it carries the game (`log`: chess's checkSoloLog) and pays only when the server's replay takes it, in the mode its
  // start named: your moves are those the replay ties to its boards, and a win one its boards show (never Classic's, which sends no
  // boards: the review of #1192). Else nothing ("No XP: we couldn't check this game."), and the result is kept with no moves (so it
  // counts for no Welcome Crate). Since Dec 3 (SOLO_PAY, Eric's option 2) it pays coins only from the day's SOLO_PAY.coinsPerDay (Dec 5) and leaves its level rewards owed for the next
  // game that earns coins; XP, the daily reward and quests as before. Answers {ok, xp}.
  if (path === "/api/results" && request.method === "POST") {
    const b = (await jsonBody(request)) as
      | (Partial<MatchResult> & { game?: unknown; won?: unknown; resigned?: unknown; left?: unknown; test?: unknown; tower?: unknown; party?: unknown; resent?: unknown; bossLevel?: unknown; log?: unknown })
      | null;
    // (Whole numbers a match can have: 1 to the biggest lobby's players, and a place among them.)
    const whole = (n: unknown, max: number): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= max;
    if (!b || !whole(b.players, CROWD_LOBBY_SIZE) || !whole(b.placement, b.players)) return json({ message: "Bad result" }, 400);
    const timed = await endSoloGame(sql, current.id, b.game, now);
    const mode: SoloMode = b.mode === "crowd" || b.mode === "boss" ? b.mode : "classic";
    // (An app from before XP sends no moves: NULL, as for every result from before.)
    const claimed = typeof b.moves === "number" && Number.isFinite(b.moves) ? Math.max(0, Math.min(10_000, Math.round(b.moves))) : null;
    const tested = timed?.testMinutes === SOLO_TESTED;
    const forced = tested ? null : (timed?.testMinutes ?? null);
    // (`resent`: a finished game's result the device kept and sends again (SOLO_ABANDON, Nov 22), the device's word, which can only
    // lower: the server's clock ran on after the game, so it pays no time, and so no win (XP.soloWinMinMinutes) nor the daily reward's
    // minutes. Airplane mode can't stretch a short game.)
    const ms = b.resent === true ? 0 : forced !== null ? forced * 60_000 : (timed?.ms ?? 0);
    // (The game itself, replayed (Dec 3, SOLO_CHECK): in the mode its start named, every move legal, the time the server's clock
    // allows, and the moves and the win it holds. A result sent again has no time of its own to check.)
    const check = timed ? checkSoloLog(b.log, { mode, won: b.won === true, ms: b.resent === true ? null : ms }) : null;
    const checked = check?.ok === true && timed?.mode === mode ? check : null;
    // (Your moves: what the device says, never more than the replay counted; none for a game the check didn't take. A test server's
    // ?xpgame game keeps what the device says, as it always counted "with enough moves" (TEST_SWITCHES only). Fair play's boss results
    // guard below keeps what the device said: a made-up result is what it looks for.)
    const moves = !timed || claimed === null ? claimed : !checked ? 0 : forced !== null ? claimed : Math.min(claimed, checked.turns);
    const xp = !timed
      ? null
      : await grantXp(sql, current.id, {
          key: `solo:${timed.id}`,
          facts: {
            ms,
            moves: forced !== null ? Math.max(moves ?? 0, XP.minMoves) : (moves ?? 0),
            won: !!checked?.won && ms >= XP.soloWinMinMinutes * 60_000,
            resigned: b.resigned === true,
            abandoned: b.left === true,
            test: tested || (forced === null && b.test === true),
            unchecked: !checked,
          },
          cap: "solo",
          // (The device reported it: SOLO_PAY (Eric's option 2, Dec 3), coins only from the day's SOLO_PAY.coinsPerDay, and its levels wait. A Battle Tower floor too, until its
          // floors are played in a room: `tower` is the device's word as much as the rest.)
          soloPay: "device",
          signedInOnly: signInRequired(env),
          now,
          paused: isPaused(env, "rewards", now),
          // (A solo Boss Battle moves the boss quests too, Nov 10: the device names the mode, as it does its moves and its win. A Battle
          // Tower floor never does, Nov 20: `tower`, the device's word too. Solo's party, its bots beside you, never the boss win's, Dec 17:
          // `party`.)
          quest: soloQuestMode(b.mode, b.tower, b.party),
        }).catch((e: unknown) => {
          console.log(`xp for a solo game: ${String(e)}`);
          return null;
        });
    const { game: _game, won: _won, resigned: _resigned, left: _left, test: _test, tower: _tower, party: _party, resent: _resent, bossLevel: _bossLevel, log: _log, ...result } = b;
    // (`playMs`: the server's time, as XP counted it (a test server's ?xpgame minutes included); none for a game it never timed. The
    // Welcome Crate counts a solo game only with WELCOME_GIFT.soloMinSeconds of it and XP.minMoves moves: Nov 10.)
    // (Once per game (SOLO_ABANDON, Nov 22): a game already recorded, as left after its minMoves-th move or by an earlier post, writes nothing.)
    const soloGame = soloGameKey(b.game);
    await recordResult(sql, current.id, { ...result, online: false, mode: b.mode === "crowd" || b.mode === "boss" ? b.mode : "classic", playMs: timed ? ms : null, moves, xp } as MatchResult, now, soloGame ? { soloGame } : undefined);
    // (Fair play's boss results guard (fairplay-bosses.ts): a solo boss battle, Boss alone (you alone) or a Solo raid (bots beside you,
    // recorded and never weighed). A tower floor's is the tower's routes' (tower.ts), never this post's. All the device's word but its
    // time, the server's clock (none for a game never timed or sent again). A test game, never. Keyed by its game; one with no game id
    // by what it says and its 10 minutes, so the same post sent again then or in the 10 minutes after writes nothing (#1088, N6).)
    if (b.mode === "boss" && b.tower !== true && b.test !== true && !tested) {
      const outcome = outcomeOf(typeof b.teamWon === "boolean" ? b.teamWon : null);
      const level = bossLevelOf(b.bossLevel);
      const said = `${typeof b.bossId === "string" && bossDef(b.bossId) ? b.bossId : "-"}:${level ?? "-"}:${outcome}:${claimed ?? "-"}:${b.players}`;
      const untimed = (k: number) => `solo:untimed:${said}:${Math.floor(now / UNTIMED_MS) - k}`;
      await recordBossBattle(
        sql,
        current.id,
        {
          kind: b.players === 1 ? "alone" : "raid",
          battle: soloGame ? `solo:${soloGame}` : untimed(0),
          ...(soloGame ? {} : { unless: untimed(1) }),
          boss: typeof b.bossId === "string" ? b.bossId : null,
          level,
          outcome,
          moves: claimed,
          ms: timed && b.resent !== true ? timed.ms : null,
        },
        now,
      );
    }
    // (A finished game: maybe the Welcome Crate, once ever. The app's next /api/me shows it.)
    await grantWelcomeCrate(sql, current.id, now).catch(() => false);
    return json({ ok: true, xp });
  }

  // POST /api/auth/logout: a fresh guest on this device (where sign-in is set up, the empty guest profile with no account or session, Dec 14;
  // elsewhere a guest account). POST /api/auth/logout/everywhere (Settings' "Sign out everywhere", Dec 3):
  // every session of a signed-in account ends (another device, a copied cookie), then the same. A guest has only this device's. Both take
  // {user}, the page's, as the delete does; a page from before it said so can still sign out.
  const everywhere = path === "/api/auth/logout/everywhere";
  if ((path === "/api/auth/logout" || everywhere) && request.method === "POST") {
    const said = (await jsonBody(request)).user;
    const no = forAnother(said, true);
    if (no) return no;
    if (everywhere && isSignedIn(current)) {
      await endForgotten(() => forgetUser(current.id), () => endAllSessions(sql, current.id));
    } else if (token) {
      await endForgotten(() => forgetToken(token), () => endSession(sql, token));
    }
    if (signInRequired(env)) return json(await guestProfile(), 200, { "set-cookie": cookie(SESSION_COOKIE, "", 0) });
    const g = await createGuest(sql, now, "Player");
    return json(await profile(sql, g.user, admins, leaves), 200, { "set-cookie": sessionCookie(g.token) });
  }

  return json({ message: "Not found" }, 404);
}
