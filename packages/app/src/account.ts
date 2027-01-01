import { CAPACITY, CAPSULE_TEXT, CHAT_MOD, SERVER_LINES, FORGE_CRATE_ID, TUTORIAL_CRATE_ID, WELCOME_CHEST_ID, FRONT_DOOR, GUEST_LINES, LOCKER_SAVE, SHOP, SOLO_ABANDON, TRACKERS, BOARD_SKINS, CRATE_BOARDS, RANDOM_BOARD, boardItemId, boardOfItem, crateBoardOf, guestMayCall, pawnColorOf, shopItem, shopPrice, shopPrices, type BoardPicks, type BoardSide, type ChampionCopy, type CrateOffer, type PriceId, type ShopOffer, type ChampionWorn, type ChatPicks, type PawnColor, type ShopState, type TutorialPartId } from "@chessroyale/core";
import { supportCode } from "./support-code.ts";
import { pageLocation } from "./fit/page.ts";
import { partingsSaid, whileHere } from "./link.ts";
import { playerView, toolsShown } from "./admin-view.ts";
import { keepDrawing } from "./drawing-switches.ts";
import { testSwitchesFor } from "./test-switches.ts";
import { t, type Key } from "./i18n/index.ts";
import { fromServer } from "./i18n/server-line.ts";
import { BOARD_SIDES, devicePawnColor, parseBoardColors, searchPuzzlesHidden, setAccountBoards, setBoardColors, setDevicePawnColor, showAccountBoard, type AccountBoards } from "./prefs.ts";
import { loadStep } from "./loadbar.ts";
import { KEPT_KEY, askForfeit, claimKeptSolo, clearKeptSolo, keptFightLost, keptReal, keptSoloFor, keptStale, loadKeptSolo, type KeptSolo } from "./solo-kept.ts";
import { chunk } from "./stale.ts";
import { deviceNow } from "./device-time.ts";
import { gateAnswered, noteSiteReached, noteSiteSignedOut, onSiteGate, siteSignedOut } from "./site-gate.ts";
import { askAgain } from "./ask-again.ts";
import { sayWhy } from "./said.ts";
import type { CapsuleState, CrateRoll, EtchCounts, EtchTier, ForgeBlock, ItemInstance, ItemLook, ItemSlot, LockerCopy, WornSlot, QuestsAnswer, ModeRankResult, ModeSummary, RankedLeaves, RankedSummary, XpGrant } from "@chessroyale/core";
import type { ChatBlock, SoloLog } from "@chessroyale/chess";
import { clearKeptPair, keptPairGame } from "./two-boards-kept.ts";

/**
 * Your account, as the screens see it: a guest account made the first time
 * you open the site, which signing in with Google or an emailed code turns
 * into a profile that follows you across devices. Talks to /api/me and
 * /api/auth/*; if the server has no accounts (local dev), it stays hidden.
 */

export interface ModeStats {
  matches: number;
  wins: number;
  finals: number;
  avgPlacement: number | null;
  best: number | null;
  teamWins: number;
}

/** A player's ranked 1 v 1 (core's RankedSummary: the rank, the record, the peak, the streak and the recent games). */
export type { RankedSummary };

export interface Profile {
  /** `nameHeld`: a moderator reset the name and icon and holds them (Dec 3): the edit sheet shows them greyed, with why. */
  /**
   * `nameHeld` above. `email`: a confirmed one. `password`: the account has one. `typedEmail`: typed at sign-up and not confirmed yet. `pickName`: it hasn't picked its username yet (made with
   * Google or a code, or its name was reset): PickName's step. `nameUsed`: its one name change is used (Dec 24).
   */
  user: { id: string; name: string; icon: string; signedIn: boolean; email: string | null; google: boolean; pawn?: PawnColor; nameHeld?: true; password?: true; typedEmail?: string; pickName?: true; nameUsed?: true };
  /** The shop: coins, items owned and what's equipped (missing from an older server). */
  shop?: ShopState;
  /** Crate items you own, what you wear, and your crates and keys. */
  locker?: Locker;
  stats: { all: ModeStats; classic: ModeStats; crowd: ModeStats; boss?: ModeStats };
  rating: number | null;
  /** Ranked 1 v 1: the rank ("Gold II – 45", "Placement 2/5") and the record (missing from an older server). */
  ranked1v1?: RankedSummary;
  /**
   * Ranked's leave rules (L1, Nov 9; the server's own reckoning): a lockout, the delayed queue, what a dodge would cost now, and
   * home's note after a dodge. Null while PAUSE_LEAVE_PENALTIES is on; missing from an older server.
   */
  leaves?: RankedLeaves | null;
  /** 50 v 50's and Squads' ranks (R2, Dec 5): each null while that mode's rank isn't recorded; missing from an older server. */
  crowdRank?: ModeSummary | null;
  squadsRank?: ModeSummary | null;
  /** Each mode's leave rules (its own marks lock it alone): null while its rank isn't recorded or the rules rest; missing from an older server. */
  modeLeaves?: { crowd: RankedLeaves | null; squads: RankedLeaves | null };
  /** The server's time as it answered, with a lockout only: onThisClock reads it once and takes it off. */
  now?: number;
  recent: { mode: string; online: boolean; placement: number; players: number; teamWon: boolean | null; playedAt: number }[];
  /** An admin (ADMIN_EMAILS, as for the fair-play review): sees the boss battle's test trigger, may use the test switches. */
  admin?: boolean;
  /** An admin's own 1 v 1 test ladder is on, as ranked itself asks: for the line under "See the game as a player" alone, so it stays in the player's view. */
  testLadder?: boolean;
  /** Auto chess against people is open to this account before it is to everyone (the server decides, and again at each search). */
  autochessOpen?: boolean;
  /** Your chat ban in force, and a moderator's warning or chat ban you haven't seen yet (chat-mod.ts). */
  chatMod?: { block?: ChatBlock; notice?: ChatNotice };
  /** Rank Protection (the server's rank-protection.ts): rank points given back since you last looked, by mode; shown once (PointsBackNotice). */
  pointsBack?: PointsBack;
  /** Chat is on for this account (its opt-in, off by default; a guest's is on the device: chat-on.ts). */
  chatOn?: boolean;
  /** Your XP (Nov 9): your level and its ring come from it (core's levelOf). Missing from an older server. */
  xp?: number;
  /** The day streak (Dec 3; core's StreakView, read with readStreak): today's and the longest. Missing from an older server. */
  streak?: unknown;
  /** Only when the read named the game this device keeps (`resume`, step 2): whether it's still your open solo game. */
  soloOpen?: boolean;
  /** A signed-in account's email choices (Dec 2; Settings shows them): account, fair play and game updates; events, sponsors and offers. */
  emails?: EmailChoices;
  /** A chargeback's one-time message is due (payments PR 9; screens/Coins.tsx ChargebackNotice). */
  chargebackNotice?: true;
  /**
   * Your 1 v 1 flag (Dec 6; Settings' "1 V 1"): your country (null: none known yet) and whether "Show my flag" is on. A guest's too, on
   * its account (the device's). Missing from an older server.
   */
  flag?: Flag;
  /** The search screens' puzzles hidden (Dec 26; components/SearchPuzzle.tsx). Missing: never chosen (or an older server), so the device's own choice stands. */
  puzzlesHidden?: boolean;
  /** You've beaten Santa in the Holiday Dungeon (Dec 19: your Claus Crate granted): the board keeper sells you his winter boards. Missing from an older server. */
  beatSanta?: boolean;
  /** The tutorials finished, of the five (Dec 23; tutorial/progress.ts). Missing from an older server. */
  tutorials?: TutorialPartId[];
  /** A new account's: the tutorials it's still to be taken into by itself (tutorial/progress.ts takeIn). */
  tutorialsWaiting?: TutorialPartId[];
  /** The tower's tutorial was started, on this device or another: its door doesn't open it again (tutorial/progress.ts doorAsks). */
  towerTutorialBegun?: true;
}

/** Your 1 v 1 flag's settings (users.country, flag_off). */
export interface Flag {
  country: string | null;
  show: boolean;
}

/** The two email boxes (Dec 2; docs/decisions/2026-12-02-email-choices.md): account, fair play and game updates; events, sponsors and offers. */
export interface EmailChoices {
  updates: boolean;
  offers: boolean;
}

/** A moderator's warning or chat ban, shown to you once (components/ChatNotice.tsx). */
export interface ChatNotice {
  id: number;
  kind: "warn" | "ban";
  at: number;
  /** A chat ban's end (server time); null: no end. */
  until: number | null;
  /** The moderator's words to you, if any. */
  note: string | null;
}

/** Rank points given back to you because an opponent was banned for unfair play, by mode (components/ChatNotice.tsx PointsBackNotice). */
export interface PointsBack {
  modes: { mode: "1v1" | "crowd" | "squads"; points: number }[];
  /** The newest give-back in it: "seen" marks up to it, so one given back since still shows next time. */
  upTo: number;
}

const MODE_NAMES = { "1v1": "common.duel", crowd: "common.crowd", squads: "common.squads" } as const;

/**
 * Rank Protection's notice (Eric, Dec 1: "they'll get a message that just says a recent player was flagged for unfair play, and you've
 * been rewarded back some points. We won't tell them who"): the points summed, by mode when there's more than one.
 */
export function pointsBackLine(back: PointsBack): string {
  const n = (p: number) => t("notices.points", { n: p });
  const parts = back.modes.map((m, i) => t("notices.pointsIn", { points: i === 0 ? n(m.points) : m.points, mode: t(MODE_NAMES[m.mode]) }));
  const given = back.modes.length === 1 ? n(back.modes[0]!.points) : t("notices.and", { list: parts.slice(0, -1).join(", "), last: parts[parts.length - 1]! });
  return t("notices.pointsBack", { given });
}

export interface AccountState {
  /**
   * Sign-in options the server has set up (null until known; accounts false = no accounts here). `testSwitches`: the
   * server has TEST_SWITCHES on (local, e2e, staging), so the address's test switches work for everyone (test-switches.ts). `passwords`:
   * usernames with a password work here (their fields are greyed where they don't). `minAge`: the age for an account where you are.
   */
  config: { accounts: boolean; google: boolean; email: boolean; onlineNeedsSignIn?: boolean; testSwitches?: boolean; turnstile?: string; passwords?: boolean; minAge?: number } | null;
  profile: Profile | null;
  /** An admin's, seeing the game as a player: `profile` is as a player's would be (admin-tools.ts). */
  asPlayer?: true;
  /** A sign-in by email went through but the busy servers couldn't read its account yet: it's asked for by itself, and the box says so. */
  inLine?: boolean;
  /** An address waiting for its code (askForEmailCode): the card that takes it is open over the page. `sent`: the code is on its way. */
  confirming: { address: string; sent: boolean } | null;
  /**
   * The address just proven (a code, or Google) was given to an account at sign-up and never confirmed: the sign-in box asks for that
   * account's username (SignIn.tsx, the view "claim"). `capped`: the day's wrong ones are used. Null: nothing asked.
   */
  claiming: { capped: boolean } | null;
  /** The card that sets a password is open (components/PasswordCard.tsx). "fresh": just signed in with a code, so the old one isn't asked for. */
  passwording: "settings" | "fresh" | null;
  /** An account closed for its player's age (components/ClosedCard.tsx). `out`: it was the one signed in here, so the app starts afresh after. */
  closedNote: { line: string; out: boolean; code: string | null } | null;
  /**
   * Why your account didn't load (null: it loaded, or it's loading): Profile and Settings say why, with Try again (Nov 20: Profile sat
   * on "Loading…" for good). The app plays on without an account meanwhile (`config.accounts` false).
   */
  failed: AccountFailure | null;
  /**
   * The solo boss battle this device keeps for this account, still open on the server as the load checked it (step 2, Nov 22): its card
   * offers Resume or Forfeit (components/GameInProgress.tsx). Null: none, another account's, stale, played in another tab, or answered.
   */
  soloKept: KeptSolo | null;
  /**
   * The locker's look being saved (Nov 30, Eric: "make the tap immediate then maybe a quick 'updating loadout'"): "saving" while a
   * pick is on its way (it shows at once: lookWanted), "failed" for a while after one wasn't saved (the old look back), else null.
   */
  lookSave?: "saving" | "failed" | null;
}

/**
 * Why the account's load failed: no answer reached us ("offline": no connection, or none in time), our server's own failure ("server"),
 * or the site's gate before launch, signed out of it ("gate": site-gate.ts).
 */
export type AccountFailure = "offline" | "server" | "gate";

/** What a failed request's error was (api()'s errors): the gate's answer, no answer at all, or the server's. */
export function failureOf(e: unknown): AccountFailure {
  const err = e as { gate?: boolean; status?: number };
  if (err?.gate) return "gate";
  return err?.status === undefined ? "offline" : "server";
}

let state: AccountState = { config: null, profile: null, failed: null, soloKept: null, confirming: null, claiming: null, passwording: null, closedNote: null };
const listeners = new Set<() => void>();
/**
 * The chat switch's value while its save is on its way (updateChatOn), else null. Any profile answer meanwhile (an earlier tap's save,
 * a profile read sent before the tap) keeps it: off then on 180 ms apart, the off's answer landed last on a slow CI runner and chat
 * showed off for good (main ec5b415, global-chat.spec.ts, Nov 27).
 */
let chatWanted: { user: string; on: boolean } | null = null;
/**
 * The locker's picks still being saved (equipLockerItem), by slot (null: taken off), else null. As chatWanted: they show at once and
 * any locker answer meanwhile keeps them (an earlier tap's save, a crate opened), so a tap never flicks back; `base` is the last locker
 * the server answered, put back if a save fails.
 */
let lookWanted: { user: string; picks: Partial<Record<WornSlot, string | null>>; base: Locker } | null = null;
/** Lockers made here with the picks on (not the server's: a profile passed on as it is shows one), so `set` never takes one for an answer. */
const picked = new WeakSet<Locker>();
const showPicks = (w: NonNullable<typeof lookWanted>) => {
  const l = withPicks(w.base, w.picks);
  picked.add(l);
  return l;
};
/** A profile just answered, its lockouts' ends on this device's clock: a phone set ahead opened PLAY early, one behind counted too long (Dec 24). */
function onThisClock({ now, ...p }: Profile): Profile {
  if (now === undefined) return p;
  const ahead = deviceNow() - now;
  const here = (l: RankedLeaves | null | undefined) => (l?.lockedUntil ? { ...l, lockedUntil: l.lockedUntil + ahead } : (l ?? null));
  return { ...p, leaves: here(p.leaves), ...(p.modeLeaves ? { modeLeaves: { crowd: here(p.modeLeaves.crowd), squads: here(p.modeLeaves.squads) } } : {}) };
}
const set = (patch: Partial<AccountState>) => {
  if (patch.profile?.now !== undefined) patch = { ...patch, profile: onThisClock(patch.profile) };
  if (patch.profile && chatWanted && patch.profile.user?.id === chatWanted.user) patch = { ...patch, profile: { ...patch.profile, chatOn: chatWanted.on } };
  if (patch.profile?.locker && lookWanted && patch.profile.user?.id === lookWanted.user && !picked.has(patch.profile.locker)) {
    lookWanted.base = patch.profile.locker;
    patch = { ...patch, profile: { ...patch.profile, locker: showPicks(lookWanted) } };
  }
  state = { ...state, ...patch };
  if (state.config && state.profile) keepDrawing(testSwitchesFor(import.meta.env.DEV, account()));
  listeners.forEach((l) => l());
};

/** The account as every screen reads it: an admin's seeing the game as a player is a player's, marked `asPlayer` (admin-tools.ts). Made once per answer. */
let seen: { of: AccountState; as: AccountState } | null = null;
export const account = (): AccountState => {
  if (!state.profile?.admin || toolsShown()) return state;
  if (seen?.of !== state) seen = { of: state, as: { ...state, profile: playerView(state.profile), asPlayer: true } };
  return seen.as;
};
export function onAccountChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/**
 * A request to our API, its answer read: an error with the server's words and its status when it isn't ok, the site's gate read as
 * being signed out of the site, and an answer that can't be read a failure (never `{}`). Exported for the season ladder (ladder.ts).
 */
export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  for (let n = 0; ; n++) {
    try {
      return await ask<T>(path, init);
    } catch (e) {
      // (The servers busy: a read is asked again by itself, CAPACITY.overload.retry; an action, or a caller with its own time limit, isn't.)
      if (!isBusy(e) || init?.signal || (init?.method ?? "GET") !== "GET" || n + 1 >= CAPACITY.overload.retry.tries) throw e;
      await busyWait(n);
    }
  }
}
/** The server's "busy": its database was overloaded, so nothing was read (server reads.ts busyAnswer, Dec 21). */
export const isBusy = (e: unknown): boolean => (e as { busy?: boolean })?.busy === true;
/** The wait before asking busy servers again (`n`: busy answers before this one): longer each time, and random, so it isn't everyone at once. */
export const busyWait = (n: number) => new Promise((r) => setTimeout(r, Math.min(CAPACITY.overload.retry.maxMs, CAPACITY.overload.retry.firstMs * 2 ** n) * (0.5 + Math.random())));

/** `api` once. */
async function ask<T>(path: string, init?: RequestInit): Promise<T> {
  // (A time limit, FRONT_DOOR.apiTimeoutMs, unless the caller gives its own `signal`: a request with no answer is given up as no answer at
  // all ("offline"), never waited on for good. Dec 3, the app audit: on a silent connection most buttons waited with no end.)
  const signal = init?.signal ?? (typeof AbortSignal.timeout === "function" ? AbortSignal.timeout(FRONT_DOOR.apiTimeoutMs) : undefined);
  // (`redirect: "manual"`: our API never redirects a script's request, so a redirect is the site's gate, read as such: followed, its
  // login page on another origin failed like being offline, and nothing knew why. site-gate.ts.)
  let res: Response;
  try {
    res = await fetch(path, { credentials: "same-origin", redirect: "manual", ...init, signal, headers: { "content-type": "application/json", ...init?.headers } });
  } catch (e) {
    throw gaveUp(e, signal);
  }
  if (gateAnswered(res)) {
    noteSiteSignedOut();
    throw Object.assign(new Error(t("notices.siteSignedOut")), { status: 0, gate: true });
  }
  noteSiteReached();
  const read = (await res.json().catch((e: unknown) => {
    // (The answer's body stopped coming in time: no answer, as above.)
    if (signal?.aborted) throw gaveUp(e, signal);
    return null;
  })) as (T & { message?: string }) | null;
  if (!res.ok) {
    const body: { message?: string } = read ?? {};
    // (`long`: a refused code check whose address's live code is a long one, so the code field takes that form: SignIn.tsx.)
    throw Object.assign(new Error(fromServer(body.message) ?? t("common.wrong")), {
      status: res.status,
      ...((body as { busy?: boolean }).busy === true ? { busy: true } : {}),
      ...((body as { long?: boolean }).long === true ? { long: true } : {}),
      // (`needsNow`: a new password needs the one the account has: components/PasswordCard.tsx.)
      ...((body as { needsNow?: boolean }).needsNow === true ? { needsNow: true } : {}),
      // (`signAgain`, `pickName`: it needs a new sign-in, or a username that signs the account in, first.)
      ...((body as { signAgain?: boolean }).signAgain === true ? { signAgain: true } : {}),
      ...((body as { pickName?: boolean }).pickName === true ? { pickName: true } : {}),
      // (`over`, `capped`: the step that asks for a username has ended, or its wrong ones for the day are used: claimAccount.)
      ...((body as { over?: boolean }).over === true ? { over: true } : {}),
      ...((body as { capped?: boolean }).capped === true ? { capped: true } : {}),
      // (`closed`: the account is closed for its player's age, said in its own card: components/ClosedCard.tsx.)
      ...((body as { closed?: boolean }).closed === true ? { closed: true } : {}),
      // (`reload`: a coin pack's price changed while the coin pop-up was open, so it reads the packs again: payments PR 8.)
      ...((body as { reload?: boolean }).reload === true ? { reload: true } : {}),
      // (`ended`: the checkout before this Buy was paid, so the next press is a new Buy: payments.ts startStripeCheckout, Dec 23.)
      ...((body as { ended?: boolean }).ended === true ? { ended: true } : {}),
      // (`price`: what the thing costs now, where this page showed another; `prices`: everything else's (core shopPrices). priceNow below.)
      ...(typeof (body as { price?: unknown }).price === "number" ? { price: (body as { price: number }).price } : {}),
      ...((body as { prices?: unknown }).prices ? { prices: (body as { prices: object }).prices } : {}),
      // (`signUp`: a guest's refusal, the guest gate's or guardGuestRequests' below: the caller may open the sign-up prompt.)
      ...((body as { signUp?: boolean }).signUp === true ? { signUp: true } : {}),
      // (`limit`: which of an account's limits refused it, where a route has more than one behind a status: Santa's match, whose 429
      // the play rate limit also answers. dungeon/holiday/santa-match-net.ts.)
      ...(typeof (body as { limit?: unknown }).limit === "string" ? { limit: (body as { limit: string }).limit } : {}),
    });
  }
  // An answer that couldn't be read (cut off on the way, or not an object): a failure like the server's own (asked again where a
  // server error is), never `{}` taken for the answer. A profile with no `user` threw on every screen that reads it (Nov 11,
  // timber.spec on main: "Cannot read properties of undefined (reading 'signedIn')").
  if (!read || typeof read !== "object") throw badAnswer();
  return read;
}

export const badAnswer = () => Object.assign(new Error(t("notices.badAnswer")), { status: 502 });
/**
 * An answer with what the screen is about to read, or a failure like the server's own (Dec 24: an answer without it broke the whole app,
 * on home and a player's profile, and again at every reload). `key`: a part every such answer has.
 */
export function having<T extends object>(answer: T, key: keyof T): T {
  if (answer[key] === undefined || answer[key] === null) throw badAnswer();
  return answer;
}

/**
 * A POST whose answer the caller reads whole, refusals too (PLAY, a new lobby). No answer, or one that isn't ours (a bare 500's page), says
 * the app couldn't be reached, never the browser's own words for it (Dec 24).
 */
export async function postFor<T extends object>(path: string): Promise<{ res: Response; body: T }> {
  try {
    const res = await fetch(path, { method: "POST" });
    const body: unknown = await res.json();
    if (body && typeof body === "object") return { res, body: body as T };
  } catch {
    // Said below.
  }
  throw new Error(t("notices.offline"));
}

/**
 * A guest where sign-in is set up asks our server only what core's guestMayCall names (Eric, Dec 14: "I don't want anything wasting our
 * server resources for them"). Installed once as the app starts (main.tsx), around `fetch` itself, so every caller is covered, the ones
 * that fetch on their own too (the tower, friends, Squads, 1 v 1): a request to any other `/api/` route is answered here, unsent, as the
 * server's guest gate would answer it (403, the sign-up line, `signUp`). Anyone else's requests go as ever. (A lobby's WebSocket isn't a
 * fetch: only the locked ways to play open one, and the gate refuses it.)
 *
 * And no request to our API is waited on for good (Dec 24): one whose caller set no limit is given up after FRONT_DOOR.apiTimeoutMs, as no
 * answer. `api()` had its own, but PLAY, parties, the tower and the chats ask on their own. (An admin's page may take longer.)
 */
export function guardGuestRequests(): void {
  const real = globalThis.fetch.bind(globalThis);
  globalThis.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    // (Once the profile is known: before it, a signed-in player isn't taken for a guest, and the server's gate refuses a guest's early
    // request anyway. The review of #1415, L1.)
    if (state.profile && limitedGuest()) {
      const here = globalThis.location?.href ?? "http://localhost/";
      const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url, here);
      const method = init?.method ?? (typeof input === "object" && "method" in input ? input.method : "GET");
      if (url.origin === new URL(here).origin && url.pathname.startsWith("/api/") && !guestMayCall(method, url.pathname))
        return Promise.resolve(new Response(JSON.stringify({ message: GUEST_LINES.account, signUp: true }), { status: 403, headers: { "content-type": "application/json" } }));
    }
    const ours = typeof input === "string" && input.startsWith("/api/") && !input.startsWith("/api/admin/");
    return real(input, ours && !init?.signal && typeof AbortSignal.timeout === "function" ? { ...init, signal: AbortSignal.timeout(FRONT_DOOR.apiTimeoutMs) } : init);
  };
}

/** The line a request with no answer shows, given up for time or the connection gone (no status: read as "offline", failureOf). */
export const NO_ANSWER: Key = "notices.noAnswer";
/**
 * A request that failed on the way: NO_ANSWER's error, never the browser's own words ("Failed to fetch", "signal timed out"; Dec 23, the
 * payments audit). One its caller called off (its own `signal`, not a time limit) keeps its error.
 */
function gaveUp(e: unknown, signal: AbortSignal | undefined): unknown {
  return signal?.aborted && (e as { name?: string })?.name !== "TimeoutError" ? e : new Error(t(NO_ANSWER), { cause: e });
}

/** One action's id (a boss crate's buy, an open, an admin's grant): the server applies an action once per id (server/ledger.ts). */
export function newRequestId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * One action, POSTed with its own request id and asked a second time after a moment, with the same id, when the first try fails on
 * the way (no answer, or the server's own error): the server applies it once and answers the retry with what the first try did. A
 * refusal (a 4xx) or a resting switch (503) isn't asked again. `request`: the caller's own id (the key buy's, kept across a lost
 * answer so the next tap asks about the same buy); a new one by default.
 */
async function postOnce<T>(path: string, body: object, request = newRequestId()): Promise<T> {
  const init = { method: "POST", body: JSON.stringify({ ...body, request }) };
  try {
    return await api<T>(path, init);
  } catch (e) {
    const status = (e as { status?: number }).status;
    if (status !== undefined && (status < 500 || status === 503)) throw e;
    await new Promise((r) => setTimeout(r, ACTION_RETRY_MS));
    return api<T>(path, init);
  }
}
const ACTION_RETRY_MS = 800;

/**
 * Whether an action's answer never came (none, the site's gate, the server's own error, one cut off on the way): it may have gone through.
 * Only our server's refusal, a 4xx, says nothing did.
 */
export const answerLost = (e: unknown): boolean => {
  const { status } = e as { status?: number };
  return status === undefined || status < 400 || status >= 500;
};
/**
 * postOnce for an action that takes something of yours (a crate opened, a token played), its id kept in `asked` for `what` while its
 * answer is lost, as a coin buy's is (sendBuy): the next tap asks about the same one and shows what it gave, never spending another.
 */
async function postKept<T>(what: string, path: string, body: object): Promise<T> {
  const request = asked.get(what) ?? newRequestId();
  asked.set(what, request);
  try {
    const r = await postOnce<T>(path, body, request);
    asked.delete(what);
    return r;
  } catch (e) {
    if (!answerLost(e)) asked.delete(what);
    throw e;
  }
}

/**
 * Your profile, asked a second time after a moment when the first try fails on the way (no answer, or the server's own
 * error): one hiccup shouldn't cost the page its account. A refusal (a 4xx) isn't asked again. While the servers are busy
 * it's asked again and again, for CAPACITY.overload.retry.accountMs; `waiting` is told at each busy answer and as it's asked again, and
 * answers false to stop (a newer load is out). `request` is worked out for each ask: what the first one said may not be true any more.
 */
async function profileFrom(request: () => { path: string; method: "GET" | "POST" }, waiting: () => boolean): Promise<Profile> {
  const until = Date.now() + CAPACITY.overload.retry.accountMs;
  let failed = false;
  for (let busy = 0; ; ) {
    try {
      const { path, method } = request();
      return having(await ask<Profile>(path, { ...inTime(), method }), "user");
    } catch (e) {
      if (isBusy(e)) {
        if (Date.now() >= until || !waiting()) throw e;
        await busyWait(busy++);
        if (!waiting()) throw e;
        continue;
      }
      const status = (e as { status?: number }).status;
      if (failed || (status !== undefined && status < 500)) throw e;
      failed = true;
      await new Promise((r) => setTimeout(r, PROFILE_RETRY_MS));
    }
  }
}
/** A load request given up after FRONT_DOOR.accountTimeoutMs (an error with no status: "offline"), so no screen waits on it for good. */
const inTime = (): RequestInit => (typeof AbortSignal.timeout === "function" ? { signal: AbortSignal.timeout(FRONT_DOOR.accountTimeoutMs) } : {});
const PROFILE_RETRY_MS = 400;

/**
 * Loads the sign-in options and your profile (making a guest account the first time). Answers write in load order: a success unless a
 * later load has already succeeded, a failure only from the latest load with nothing loaded since it began. A load that stops (Try
 * again, back online or the site's gate started a later one) returns a promise that waits on the latest one's.
 */
export function loadAccount(name?: string): Promise<void> {
  return (latestLoad = runLoad(name));
}
let latestLoad: Promise<void> = Promise.resolve();
/**
 * The load's ask for your profile, as this device stands now: worked out again each time busy servers are asked (Dec 21), so a game
 * another tab began meanwhile is never settled as left.
 */
function meRequest(name?: string) {
  // (A solo game left after SOLO_ABANDON.minMoves goes on your record as a loss as the profile is read (`settle`), unless a tab of
  // this device is still playing it or a finished one's result is still to be sent, whose game is named (`unsent`): server/xp.ts.)
  const unsent = unsentResult();
  const q = new URLSearchParams();
  if (name) q.set("name", name);
  if (!unsent && !soloLiveOnDevice()) q.set("settle", "1");
  // (A solo boss battle this device keeps (step 2): named, so the settle leaves it be unless stale, and the answer says if it's open.)
  const kept = loadKeptSolo();
  // (Or a two-board match's: the maze picks it up itself, so it has no card.)
  const open = kept && !keptStale(kept) ? kept : keptPairGame();
  if (open) q.set("resume", open.game);
  // (A POST when it settles: a write, never on a GET, which a link from another site can send with the cookie. Server api.ts, Dec 3.)
  return { path: meUrl(q), method: q.has("settle") ? ("POST" as const) : ("GET" as const), unsent, kept };
}
function dropOldAgeAnswer(): void {
  try {
    localStorage.removeItem("brc.tooYoung");
  } catch {
    // No storage: nothing kept.
  }
}
/** `byItself`: asked again after a failure with nobody waiting on it (`comeBack`): busy servers are asked once, not stood in line for. */
async function runLoad(name?: string, byItself = false): Promise<void> {
  lastName = name;
  retryOnReturn();
  let config: NonNullable<AccountState["config"]> | null = null;
  // (The age question's old answer, asked of nobody at sign-up since Dec 24: forgotten.)
  dropOldAgeAnswer();
  // Your profile is asked for beside the options, not after them (Nov 10: home waits on it, and each request is a round trip).
  // (The card of a solo boss battle this device keeps, once offered, follows what other tabs do.)
  followOtherTabs();
  let asked = meRequest(name);
  const load = ++loads;
  loadsOut++;
  // (The servers busy: the splash stays up and its line says so, until the account is in; never home without it.)
  let busy = false;
  const waiting = () => {
    if (load !== loads || byItself) return false;
    busy = true;
    loadStep("busy");
    return true;
  };
  const me = profileFrom(() => (asked = meRequest(name)), waiting);
  me.catch(() => undefined);
  // The splash waits FRONT_DOOR.splashWaitMs for this load, then shows home as offline (`failed`, with Try again where the account shows),
  // while the load goes on to its own limit and fills the account in if it answers (Dec 3, the app audit: a silent connection held the
  // splash for 20 s). (Only the page's first load holds the splash: a Try again, or a load with the account already shown, doesn't.)
  const splash = setTimeout(() => {
    if (busy || load !== loads || !(state.config === null || (state.config.accounts && !state.profile))) return;
    splashGaveUp = true;
    set({ config: { accounts: false, google: false, email: false, ...(state.config?.testSwitches ? { testSwitches: true } : {}) }, failed: "offline" });
    loadStep("last");
  }, FRONT_DOOR.splashWaitMs);
  try {
    config = having(await api<NonNullable<AccountState["config"]>>("/api/auth/config", inTime()), "accounts");
    // (Answers write in load order: a success unless a later load has already succeeded, a failure only from the latest load with
    // nothing loaded since it began. Audit pass 3, item 29: a stale first load's failure once put "offline" over a sign-in that had
    // loaded since. A stale load's success still fills the account in while a Try again is out.)
    if (load < loadedBy) return latestLoad;
    // (The splash gave up meanwhile, or this is a load after one that failed: the options go up with the profile below, so home doesn't go
    // back to the splash until it's in.)
    const gaveUpOnIt = !!state.failed && state.config?.accounts === false;
    if (!gaveUpOnIt) set({ config });
    if (!config.accounts) return void ((loadedBy = load), (splashGaveUp = false), comeBack?.(), (comeBack = null), set({ config, failed: null }), loadStep("last"));
    if (!busy) loadStep("account");
    const { soloOpen, ...profile } = await me;
    if (load < loadedBy) return latestLoad;
    loadedBy = load;
    splashGaveUp = false;
    comeBack?.();
    comeBack = null;
    // (`config` again: the splash's give-up may have put the offline one in its place.)
    set({ config, profile, failed: null, soloKept: keptOnLoad(asked.kept, profile.user.id, soloOpen) });
    // (A board picked while it loaded: saved now. A failure shows the account's board again: saveBoard.)
    void sendBoard().catch(() => undefined);
    loadStep("last");
    if (asked.unsent) void sendUnsentResult(true);
  } catch (e) {
    // No server (local dev) or offline: play on without an account, and say why where the account shows (`failed`). A server that did
    // answer keeps its test switch when only your profile failed (Oct 25: a CI run lost its ?boss= link that way, the switch going with
    // the profile).
    if (load !== loads || loadedBy >= load) return latestLoad;
    splashGaveUp = false;
    set({ config: { accounts: false, google: false, email: false, ...(config?.testSwitches ? { testSwitches: true } : {}) }, failed: failureOf(e) });
    loadStep("last");
    // (Asked again by itself until it loads: the shop and home had no account for good. Not past the site's gate, which needs its sign-in,
    // nor while another load is out: a Try again waiting in line would lose its place.)
    comeBack ??= askAgain(() => (!loadsOut && state.failed && state.failed !== "gate" ? (latestLoad = runLoad(lastName, true)) : undefined));
  } finally {
    loadsOut--;
    clearTimeout(splash);
  }
}
let lastName: string | undefined;
/** Stops the asking again after a load that failed (null: none on). */
let comeBack: (() => void) | null = null;
/** Account loads started (loadAccount): the splash's give-up is only its own load's. */
let loads = 0;
/** How many of them are still out. */
let loadsOut = 0;
/** The newest load that succeeded: an older load's answer never writes over it (audit pass 3, item 29). */
let loadedBy = 0;
/** The splash has given up on the first load, which is still out (or the Try again after it): `failed` says offline, and the account may yet come. */
let splashGaveUp = false;

/**
 * The kept solo battle as the load found it (step 2): this account's, not stale and still open on the server (`soloOpen`): offered on its
 * card, even while another tab's live note names it (the delta review of #885, D3: a page the phone killed without `pagehide` leaves
 * its note behind, and its own reload read it as another tab's; a Resume's claim makes a takeover safe: solo-kept.ts SoloKeep). A stale
 * one (the server records it as left) or this account's that isn't open (recorded, finished, or replaced by another device's start) is
 * dropped. Another account's stays on the device, never offered.
 */
function keptOnLoad(kept: KeptSolo | null, user: string, open: boolean | undefined): KeptSolo | null {
  if (!kept) return null;
  // (Its result kept unsent: the game has ended (I4), and the load sends that result.)
  if (keptStale(kept) || (kept.user === user && open === false) || unsentGame() === kept.game) {
    clearKeptSolo(kept.game);
    return null;
  }
  return kept.user === user && open === true ? kept : null;
}

/**
 * `k`'s game has ended: its result is kept on this device, unsent (the review of #885, I4: a battle played to its end once stayed kept,
 * and a Forfeit then posted a loss over a win still to be sent). Never offered, resumed or forfeited: dropped, and its result sent (not
 * over a post still on its way: sendUnsentResult's wait).
 */
function keptEnded(k: Pick<KeptSolo, "game">): boolean {
  if (unsentGame() !== k.game) return false;
  dropKept(k.game);
  void sendUnsentResult(true);
  return true;
}
/** The kept game dropped from this device, a two-board match's too. */
function dropKept(game: string): void {
  clearKeptSolo(game);
  clearKeptPair(game);
}
/** The kept game for this account (keptSoloFor: not stale), unless its game has ended (keptEnded). */
function keptNow(user: string | null | undefined): KeptSolo | null {
  const k = keptSoloFor(user);
  return k && !keptEnded(k) ? k : null;
}
/** The same, or the kept two-board match (one game on the server too, so another's start would record it as left). */
function keptAny(user: string | null | undefined): KeptSolo | null {
  const pair = keptPairGame();
  return keptNow(user) ?? (pair && pair.user === user && !keptEnded(pair) ? pair : null);
}

/**
 * Before another solo game starts on this device (any solo mode, a Battle Tower floor): the kept game for this account, if any and not
 * ended, asks first, "Forfeit your game in progress?" (solo-kept.ts askForfeit). True: none, or Forfeit; false: Cancel.
 */
export const askForfeitFirst = (user: string | null | undefined): Promise<boolean> => askForfeit(keptAny(user));

/** The kept solo battle answered (Resume or Forfeit) or offered again (Boss Battle opened: `k`): its card shows while this is set. */
export function offerKeptSolo(k: KeptSolo | null): void {
  if (state.soloKept !== k) set({ soloKept: k });
}
/**
 * A card on screen follows what another tab of this device does (the review of #885, I1): played on there (its move number), ended or
 * forfeited: offered again as it is now, or taken off.
 */
let followingTabs = false;
function followOtherTabs(): void {
  if (followingTabs || typeof addEventListener !== "function") return;
  followingTabs = true;
  addEventListener("storage", (e: StorageEvent) => {
    if (state.soloKept && (e.key === null || e.key === KEPT_KEY || e.key === UNSENT_KEY)) reofferKeptSolo();
  });
}

/** Why a Resume or Forfeit from the card is refused (shown on home: solo-kept.ts keptNote). */
export const KEPT_ENDED: Key = "notices.keptEnded";
/** A Forfeit whose code didn't load: the game is still there, and the start that asked doesn't go on. */
export const KEPT_NOT_LOADED: Key = "notices.keptNotLoaded";
/** A tab whose kept game another tab took over, ended or replaced, as it stops (App.tsx lostToTab). */
export const KEPT_ELSEWHERE: Key = "notices.keptElsewhere";
/**
 * Resume's tap (the review of #885, I1): the kept game as it is now, not the card's copy (another tab may have played on, ended or
 * taken it since the card came): still this game, not ended (its result kept unsent: then sent, keptEnded), and claimed for this tab,
 * so a tab that plays it on stops at its next keep. Not refused while another tab's live note names it (the delta review, D3: one tab's
 * page killed without `pagehide` locked its own reload out for SOLO_ABANDON.liveMinutes; the claim already makes a takeover safe). The
 * entry to play, or why not.
 */
export function takeKeptSolo(card: KeptSolo): KeptSolo | Key {
  if (keptEnded(card)) return KEPT_ENDED;
  const k = keptNow(card.user);
  if (!k || k.game !== card.game) return KEPT_ENDED;
  claimKeptSolo(k);
  return k;
}

/** Boss Battle opened with no match on (step 2): the kept game for this account offered again, as at the load. Resume checks it with the server. */
export function reofferKeptSolo(): void {
  offerKeptSolo(keptNow(state.profile?.user.id));
}

/**
 * Resume's check (step 2): the kept game is still your open game on the server (a profile read naming it): another device's start since
 * the load records or replaces it. No answer (offline): yes, played on here (its result goes when it can).
 */
export async function keptSoloOpen(k: KeptSolo): Promise<boolean> {
  if (keptEnded(k)) return false;
  try {
    const p = await readMe(new URLSearchParams({ resume: k.game }));
    const { soloOpen, ...profile } = p;
    set({ profile });
    if (soloOpen === false) dropKept(k.game);
    return soloOpen !== false;
  } catch {
    return true;
  }
}

/**
 * Forfeit (step 2): the kept game given up, as it is now (the card's copy may be old: takeKeptSolo's checks, I1). Past
 * SOLO_ABANDON.minMoves it's recorded as a loss now (POST /api/xp/solo/forfeit, with its facts in case its 10-move mark never landed);
 * under it, just dropped, nothing recorded. Dropped on the device at once either way: a forfeit that gets no answer leaves a real game on
 * the server, recorded as left at the next load or start. A tab still playing it stops at its next keep (a Forfeit is an explicit loss:
 * never refused for another tab's live note, D3). Null: done; else why not (ended, its result sent instead, never a forfeit over it: I4).
 *
 * A dungeon minion's fight past the mark also costs its life (Dec 22; dungeon-tokens/forfeit.ts), taken in the same step as the game is
 * dropped, so a page closed at any moment has both or neither. The maze's code won't load: nothing is forfeited, and the card stays.
 */
export function forfeitKeptSolo(card: KeptSolo): Promise<Key | null> {
  // (A second tap while the maze's code loads is the same Forfeit.)
  if (forfeiting?.game === card.game) return forfeiting.done;
  const mine = { game: card.game, done: forfeit(card).finally(() => void (forfeiting === mine && (forfeiting = null))) };
  forfeiting = mine;
  return mine.done;
}
let forfeiting: { game: string; done: Promise<Key | null> } | null = null;
async function forfeit(card: KeptSolo): Promise<Key | null> {
  const asked = keptAny(card.user);
  const maze = asked?.dungeon && keptReal(asked) ? await chunk(import("./dungeon-tokens/forfeit.ts")).catch(() => null) : undefined;
  if (maze === null) return KEPT_NOT_LOADED;
  // (From here to its request, one step: the card, the life and the kept game go together.)
  if (state.soloKept?.game === card.game) set({ soloKept: null });
  if (keptEnded(card)) return KEPT_ENDED;
  const k = keptAny(card.user);
  if (!k || k.game !== card.game) return KEPT_ENDED;
  if (k.dungeon) maze?.loseFight(k.dungeon.minion, k.user);
  dropKept(k.game);
  if (!keptReal(k)) return null;
  if (k.dungeon) keptFightLost(k.dungeon.minion);
  try {
    await api("/api/xp/solo/forfeit", { method: "POST", body: JSON.stringify({ game: k.game, real: k.facts }) });
    if (state.profile) set({ profile: await readMe() });
  } catch {
    // (Recorded as left at the next load or start instead.)
  }
  return null;
}

/** Try again (Profile's and Settings' button, and back online after failing offline): the account's load once more. */
export function retryAccount(): Promise<void> {
  return loadAccount(lastName);
}
let watching = false;
/** (Back online after failing offline, or let in by the site's gate again, from another tab, say: the account loads by itself.) */
function retryOnReturn() {
  if (watching) return;
  watching = true;
  if (typeof addEventListener === "function") addEventListener("online", () => void (state.failed === "offline" && retryAccount()));
  onSiteGate(() => void (!siteSignedOut() && state.failed === "gate" && retryAccount()));
}

/**
 * You've read a moderator's notice (a warning, a chat ban): it goes from your profile here, and on the server.
 * (`keepalive`, on this and on every "seen" the app sends as something closes: a reload right after dropped the request, and the notice was
 * back. Dec 30.)
 */
export async function chatNoticeSeen(): Promise<void> {
  const p = state.profile;
  if (p?.chatMod?.notice) {
    const { notice: _seen, ...rest } = p.chatMod;
    set({ profile: { ...p, chatMod: rest.block ? rest : undefined } });
  }
  await fetch("/api/chat/notice", { method: "POST", credentials: "same-origin", keepalive: true }).catch(() => undefined);
}

/** You've read Rank Protection's notice (its OK): it goes from your profile here, and on the server up to the give-backs it showed. */
export async function pointsBackSeen(): Promise<void> {
  const p = state.profile;
  if (!p?.pointsBack) return;
  const { upTo } = p.pointsBack;
  set({ profile: { ...p, pointsBack: undefined } });
  await fetch("/api/me/points-back", { method: "POST", credentials: "same-origin", keepalive: true, headers: { "content-type": "application/json" }, body: JSON.stringify({ upTo }) }).catch(() => undefined);
}

let chatReadAt = -Infinity;
/**
 * Your chat ban as the server has it now: your profile again, at most every CHAT_MOD.recheckMs. A chat panel showing a
 * ban asks as it opens, so one a moderator lifted goes without a reload.
 */
export async function refreshChatStanding(now = Date.now()): Promise<void> {
  if (!state.profile || now - chatReadAt < CHAT_MOD.recheckMs) return;
  chatReadAt = now;
  try {
    set({ profile: await readMe() });
  } catch {
    // Offline: as it was.
  }
}

export async function updateProfile(patch: { name?: string; icon?: string }): Promise<void> {
  if (!state.profile) return;
  set({ profile: await api<Profile>("/api/me", { method: "PATCH", body: JSON.stringify(patch) }) });
}

/** Your default pawn color (pawn-color.ts): the account's when signed in, this device's for a guest. */
export function myPawnColor(): PawnColor {
  const p = state.profile;
  return p?.user.signedIn ? pawnColorOf(p.user.pawn) : devicePawnColor();
}

/**
 * Picks your default pawn color (the locker's W or B): saved on your account when signed in, on this device otherwise. It shows
 * at once; a save the server refuses puts the color back and throws.
 */
export async function setPawnColor(c: PawnColor): Promise<void> {
  const p = state.profile;
  if (!p?.user.signedIn) {
    setDevicePawnColor(c);
    set({ profile: p });
    return;
  }
  set({ profile: { ...p, user: { ...p.user, pawn: c } } });
  try {
    set({ profile: await api<Profile>("/api/me", { method: "PATCH", body: JSON.stringify({ pawn: c }) }) });
  } catch (e) {
    set({ profile: p });
    lookFailed();
    throw e;
  }
}

/** The chat's opt-in, kept on a signed-in account (chat-on.ts): the profile as it is after it. */
// (Its saves one at a time, in the order tapped: two at once could reach the server's database in either order.)
let chatSaves: Promise<unknown> = Promise.resolve();
let chatAsked = 0;
/** While saves are in flight: how many, and the switch as the server last had it (as saveFlag's). */
let chatPending = 0;
let chatStored: boolean | undefined;
export async function updateChatOn(on: boolean): Promise<void> {
  const p = state.profile;
  const n = ++chatAsked;
  if (!chatPending++) chatStored = p?.chatOn;
  // (Shown at once and kept until its save is answered: chatWanted; the server's answer to the last tap then stands.)
  if (p) {
    chatWanted = { user: p.user.id, on };
    set({ profile: { ...p, chatOn: on } });
  }
  const save = chatSaves.then(() => api<Profile>("/api/me", { method: "PATCH", body: JSON.stringify({ chatOn: on }), keepalive: true }));
  chatSaves = save.catch(() => undefined);
  try {
    const answer = await save;
    chatStored = answer.chatOn;
    if (n === chatAsked) chatWanted = null;
    set({ profile: answer });
  } catch (e) {
    if (n === chatAsked) {
      chatWanted = null;
      // (Not saved: back to what the server has. Until Dec 24 the switch stayed on, and every message was refused.)
      if (p && state.profile?.user.id === p.user.id) set({ profile: { ...state.profile, chatOn: chatStored } });
    }
    throw e;
  } finally {
    chatPending--;
  }
}

/**
 * Puts one part of a shop answer on your profile: only what the request changed (`part`), as another request may have answered since this
 * one was sent (a buy during a slow save: the save's answer took the coins and the buy back on screen; #1605's review). `user`: whose it was.
 */
function takeShop(user: string, answer: ShopState, part: (a: ShopState, now: ShopState) => Partial<ShopState>): void {
  const p = state.profile;
  if (p?.user.id === user) set({ profile: { ...p, shop: p.shop ? { ...p.shop, ...part(answer, p.shop) } : answer } });
}

/**
 * What a buy's answer changes: all but what you wear and use, so a pick saved while the buy waited stays. (A chat pack's buy alone changes
 * your quick chat: its lines go in the empty places, so buyShopItem takes the answer's.)
 */
const BOUGHT = (a: ShopState, now: ShopState): Partial<ShopState> => ({
  ...a,
  equipped: now.equipped,
  chat: now.chat,
  board: now.board,
  boards: now.boards,
  champions: a.champions && { ...a.champions, on: now.champions?.on ?? null },
});
/**
 * Every buy for coins, one at a time in the order tapped, so the last answer has the coins and items of them all (two at once: the one
 * answered last put the other's coins back on screen; #1605's second review). One still waiting as you sign out isn't sent: it was the
 * other account's.
 */
let coinBuys: Promise<unknown> = Promise.resolve();
function inTurn<T>(buy: (user: string | undefined) => Promise<T>): Promise<T> {
  const by = state.profile?.user.id;
  const mine = coinBuys.then(() => {
    if (state.profile?.user.id !== by) throw new Error(SIGNED_OUT_LINE);
    return buy(by);
  });
  coinBuys = mine.then(
    () => void landed++,
    () => undefined,
  );
  return mine;
}
/** How many coin buys have gone through on this page. */
let landed = 0;
/** Your account again after a buy that got no answer, or was short of coins: asked again if another went through meanwhile. */
async function readAfterBuy(): Promise<void> {
  const [n, by] = [landed, state.profile?.user.id];
  const profile = await readMe();
  if (by !== state.profile?.user.id) return;
  if (n !== landed) return readAfterBuy();
  set({ profile });
}

/** Gets a shop item (free while SHOP_FREE is on, else paid in coins). */
export async function buyShopItem(item: string): Promise<void> {
  if (!state.profile) return;
  const part = shopItem(item)?.slot === "chat" ? (a: ShopState, now: ShopState) => ({ ...BOUGHT(a, now), chat: a.chat }) : BOUGHT;
  await buyItemNow(item, part);
}
/** An item's or a board's buy: once per account (its op is the item's), at the price shown (itemPrice), as buyInShop's are. */
function buyItemNow(item: string, part: typeof BOUGHT): Promise<void> {
  const price = itemPrice(item);
  return inTurn(async (by) => {
    try {
      takeShop(by!, await api<ShopState>("/api/shop/buy", { method: "POST", body: JSON.stringify({ item, price }) }), part);
    } catch (e) {
      notePrice(`item:${item}`, e);
      throw e;
    }
  });
}

/**
 * Quick chat: the lines and/or emoji you see in your games, in your order (your profile's "Quick chat and emoji");
 * null puts one back to the defaults. The server cleans them (owned lines only, at most the caps) and answers.
 */
export async function saveChatPicks(picks: { [K in keyof ChatPicks]?: ChatPicks[K] | null }): Promise<ChatPicks> {
  if (!state.profile) throw new Error("Quick chat needs your account.");
  const by = state.profile.user.id;
  const shop = await api<ShopState>("/api/shop/chat", { method: "POST", body: JSON.stringify(picks) });
  takeShop(by, shop, (a) => ({ chat: a.chat }));
  return shop.chat;
}

/**
 * The board keeper's boards (the town shop, Dec 12). Buys one (its price the server's own; short of coins, a 402 with its line), puts a
 * board you own on your boards (a board keeper's item id, or since Dec 19 a crate board's copy id: the locker's Boards tab), or takes it
 * off (null: back to your device's free colors). Each answers the shop as it now is.
 */
export async function buyBoard(item: string): Promise<void> {
  if (!state.profile) throw new Error(NEEDS_ACCOUNT_LINE);
  await buyItemNow(item, BOUGHT);
}
/**
 * Your latest board picks until their own saves are answered (else null), one for each place (Dec 30: White's, Black's): boardsOn shows
 * them, so a pick always wins over a profile that lands meanwhile, and the saves go one at a time with the latest pick sent last (as the
 * locker's look: equipLockerItem). A board picked while your account is still loading (the locker opens before it answers, #1592) is sent
 * once it loads: before, its load put the account's board back (the board-colors flake, Dec 21).
 */
let boardWanted: { by: string | null; picks: Partial<BoardPicks> } | null = null;
let boardSaving: Promise<void> | null = null;
/** The places a shop answer says. A server from before Dec 30 has one board, on both. */
const placesOf = (s: ShopState | null | undefined): BoardPicks => s?.boards ?? { w: s?.board ?? null, b: s?.board ?? null };
/** Your account on its way: no profile yet, and none failed (Shop.tsx's `loadingAccount`). */
export const accountLoading = () => !state.profile && !state.failed && (!state.config || state.config.accounts);
/** Nobody can say yet whose account this is: on its way, or still out after the splash gave up on it (chat-on.ts). */
export const accountUnknown = () => accountLoading() || (splashGaveUp && !state.profile);
/** Puts a board in `sides` (both unless said): a board keeper's item, a crate board's copy, RANDOM_BOARD, or null, this device's free pick. */
export function putOnBoard(item: string | null, sides: readonly BoardSide[] = BOARD_SIDES): Promise<void> {
  if (!state.profile && !accountLoading()) return Promise.resolve();
  // (`by`: whose picks they are; null while the account loads, and that account's once it has: sendBoard.)
  const by = state.profile?.user.id ?? null;
  const before = boardWanted && (!boardWanted.by || boardWanted.by === by) ? boardWanted.picks : {};
  boardWanted = { by, picks: { ...before, ...Object.fromEntries(sides.map((s) => [s, item])) } };
  set({});
  return sendBoard();
}
function sendBoard(): Promise<void> {
  if (!boardWanted || !state.profile) return Promise.resolve();
  boardWanted.by ??= state.profile.user.id;
  // (Signed out, or in as another, since: never sent as this account's.)
  if (boardWanted.by !== state.profile.user.id) return Promise.resolve(void (boardWanted = null));
  // (Nothing out, and the picks are what the account has: nothing to save.)
  const has = placesOf(state.profile.shop);
  if (!boardSaving && BOARD_SIDES.every((s) => boardWanted!.picks[s] === undefined || boardWanted!.picks[s] === has[s])) return Promise.resolve(void (boardWanted = null));
  return (boardSaving ??= saveBoard());
}
/** One save: both places in one request when they're the same (as an app from before Dec 30 sends it, so any server takes it), else one place's. */
const saveBoardIn = (item: string | null, sides: readonly BoardSide[]) => {
  const post = (path: string, body?: object) => api<ShopState>(path, { method: "POST", ...(body ? { body: JSON.stringify(body) } : {}), keepalive: true });
  if (sides.length < 2 || item === RANDOM_BOARD) return post("/api/shop/board", { place: sides.length < 2 ? sides[0] : "both", item });
  return item ? post("/api/shop/equip", { item }) : post("/api/shop/board-off");
};
async function saveBoard(): Promise<void> {
  const mine = () => (boardWanted?.by && boardWanted.by === state.profile?.user.id ? boardWanted : null);
  /** The picks of `sides` still `item` are done with; a newer one stays, and goes next. */
  const settle = (item: string | null, sides: readonly BoardSide[]) => {
    const w = mine();
    const left = w ? BOARD_SIDES.filter((s) => w.picks[s] !== undefined && !(sides.includes(s) && w.picks[s] === item)) : [];
    const newer = sides.some((s) => left.includes(s));
    if (w) boardWanted = left.length ? { by: w.by, picks: Object.fromEntries(left.map((s) => [s, w.picks[s]])) } : null;
    return newer;
  };
  let failed: { why: unknown } | null = null;
  try {
    for (let w = mine(); w; w = mine()) {
      const by = w.by!;
      const sides = BOARD_SIDES.filter((s) => w!.picks[s] !== undefined);
      const item = w.picks[sides[0]!]!;
      const now = sides.length === 2 && w.picks.w === w.picks.b ? sides : [sides[0]!];
      try {
        const shop = await saveBoardIn(item, now);
        settle(item, now);
        takeShop(by, shop, (a) => ({ board: a.board, boards: a.boards }));
      } catch (e) {
        // (Not saved: the board the server last answered shows again, or a newer pick is sent.)
        if (!settle(item, now)) failed = { why: e };
        set({});
      }
    }
    if (failed) throw failed.why;
  } finally {
    boardSaving = null;
    // (Signed out or in as another meanwhile: the last one's pick is let go.)
    if (boardWanted?.by !== state.profile?.user.id) boardWanted = null;
  }
}
/**
 * What each place holds now: a board keeper's board (its item id, while you own it), a crate board (Dec 19: its copy's id, while it's in
 * your locker), RANDOM_BOARD, or null: your device's free colors. Your latest picks while they're saving (boardWanted).
 */
export const boardsOn = (): BoardPicks => {
  const s = account().profile?.shop;
  const wanted = boardWanted && (!boardWanted.by || boardWanted.by === state.profile?.user.id) ? boardWanted.picks : {};
  const now = { ...placesOf(s), ...wanted };
  const yours = (item: string | null): string | null => (s && item && (item === RANDOM_BOARD || s.owned.includes(item) || crateBoardCopy(item)) ? item : null);
  return { w: yours(now.w), b: yours(now.b) };
};
const crateBoardCopy = (id: string) => crateBoardOf(account().profile?.locker?.items.find((i) => i.id === id)?.def);
/** The same as the colors they give (prefs.ts setAccountBoards: "walnut", "christmas"), with every board the account owns, for "?". */
export const accountBoards = (): AccountBoards => {
  const on = boardsOn();
  const colors = (item: string | null) => (item === RANDOM_BOARD ? item : item ? (boardOfItem(item)?.id ?? crateBoardCopy(item)?.id ?? null) : null);
  const crate = CRATE_BOARDS.filter((b) => account().profile?.locker?.items.some((i) => i.def === b.def));
  return { w: colors(on.w), b: colors(on.b), owned: [...BOARD_SKINS.filter((b) => account().profile?.shop?.owned.includes(boardItemId(b.id))), ...crate].map((b) => b.id) };
};
/** The account's boards on every board, as it loads and changes (main.tsx). Not while it's unknown: what this device last knew stays (prefs.ts). */
export function followBoards(): void {
  if (state.profile) setAccountBoards(accountBoards());
  else if (!accountUnknown() && !state.failed) {
    // (Random picked while the account loaded, and there is none: this device's pick.)
    if (boardWanted && !boardWanted.by) setBoardColors(RANDOM_BOARD, BOARD_SIDES.filter((s) => boardWanted!.picks[s] === RANDOM_BOARD));
    boardWanted = null;
    setAccountBoards(null);
  }
}
/**
 * A board picked for `sides`, wherever it's picked (the locker, the board keeper): it shows at once, and is saved on your account. `colors`:
 * its colors' id; `item`: as putOnBoard's. A free board is this device's pick, saved on it; "?" is only where there's no account, as an
 * account's holds it (else another device couldn't turn it off here). One that isn't saved throws, and the account's boards show again.
 */
export function pickBoard(colors: string, item: string | null, sides: readonly BoardSide[] = BOARD_SIDES): Promise<void> {
  if (item === null || (item === RANDOM_BOARD && !state.profile && !accountUnknown())) setBoardColors(parseBoardColors(colors), sides);
  showAccountBoard(item === null ? null : colors, sides);
  return putOnBoard(item, sides).catch((e: unknown) => {
    followBoards();
    throw e;
  });
}
/**
 * The champion you wear in the God King's place (Dec 21; server champions.ts), or null: the God King. Your latest pick while it's saving
 * (championWanted), saved as a board's is: one at a time, the latest last; one that fails puts back what the account has. (Tapped through
 * champion-shop/wear.ts.)
 */
let championWanted: { by: string; on: ChampionWorn | null } | null = null;
let championSaving: Promise<void> | null = null;
// (By account: signed out, or in as another, the last one's pick is gone at once.)
export const championWorn = (): ChampionWorn | null => (championWanted && championWanted.by === state.profile?.user.id ? championWanted.on : (state.profile?.shop?.champions?.on ?? null));
export const championsOwned = (): ChampionCopy[] => state.profile?.shop?.champions?.owned ?? [];
export function wearChampion(on: ChampionWorn | null): Promise<void> {
  if (!state.profile) return Promise.resolve();
  championWanted = { by: state.profile.user.id, on };
  set({});
  return (championSaving ??= saveChampion());
}
async function saveChampion(): Promise<void> {
  try {
    while (championWanted && championWanted.by === state.profile?.user.id) {
      const want = championWanted;
      try {
        const shop = await api<ShopState>("/api/shop/champion-on", { method: "POST", body: JSON.stringify(want.on ?? { champion: null }), keepalive: true });
        if (championWanted === want) championWanted = null;
        takeShop(want.by, shop, (a, now) => ({ champions: { owned: now.champions?.owned ?? a.champions?.owned ?? [], on: a.champions?.on ?? null } }));
      } catch (e) {
        if (championWanted !== want) continue;
        championWanted = null;
        set({});
        throw e;
      }
    }
  } finally {
    championSaving = null;
    // (Signed out or in as another meanwhile: the last one's pick is let go.)
    if (championWanted?.by !== state.profile?.user.id) championWanted = null;
  }
}
/** The tier of your best rank ever in ranked 1 v 1 ("Sublime"; your profile's peak), or null: never ranked. */
export const peakTierOf = (): string | null => {
  const peak = state.profile?.ranked1v1?.peak;
  return peak && !peak.placement ? peak.tier : null;
};
/** Whether you've beaten Santa (your profile's `beatSanta`: the board keeper's winter boards are for sale to you). */
export const beatSantaOf = (): boolean => !!state.profile?.beatSanta;

/** Equips a shop item you own (a God King effect). */
export async function equipShopItem(item: string): Promise<void> {
  if (!state.profile) return;
  const by = state.profile.user.id;
  const shop = await api<ShopState>("/api/shop/equip", { method: "POST", body: JSON.stringify({ item }), keepalive: true });
  takeShop(by, shop, (a) => ({ equipped: a.equipped }));
}

export interface Locker {
  /** Your copies; each that never trades has `noTrade` (core LockerCopy; missing from an older server). */
  items: LockerCopy[];
  equipped: Partial<Record<WornSlot, string>>;
  look: ItemLook;
  /** Series crates you hold, all series together (Nov 9: each opens with a crate key; an older server: null). */
  crates: number | null;
  /** Series crates you hold by crate id ("winter-1"; only those you have some of; missing from an older server). */
  seriesCrates?: Record<string, number>;
  /** Crate keys (an older server: null). */
  keys: number | null;
  /** Boss crates to pick (every XP.bossCrateEvery-th level's, Nov 9; missing from an older server). */
  bossPicks?: number;
  /** Coin Boost Crates you hold, unopened (Nov 26: a daily quest's drop; missing from an older server). */
  boostCrates?: number;
  /** The coin boost's minutes of play left (an opened Coin Boost Crate's; missing from an older server). */
  boostMinutes?: number;
  /** The Crate Bonus's paying level-ups left (a daily quest's drop; missing from an older server). */
  crateBonus?: number;
  /** Boss tokens you have, by boss id (only those you have some of; missing from an older server). */
  tokens?: Record<string, number>;
  /** Boss crates you bought and haven't opened, by crate id ("boss-tiger"; only those you have some of; missing from an older server). */
  bossCrates?: Record<string, number>;
  /**
   * How many of the crates above (series and boss) are bonus ones, by crate id (Nov 24: an opening's bonus crate; it opens after the
   * ordinary ones of its kind and never gives a bonus itself; missing from an older server).
   */
  bonusCrates?: Record<string, number>;
  /**
   * The HunChess Welcome Crates (Nov 6; since Nov 27 the first on the first visit, the second at 25 finished games; server/welcome.ts): the finished games so far, the next milestone
   * not earned yet (null: both are), how many wait to be opened, "ready" (one waits), "opened" (all earned are) or "locked" (none
   * earned yet), whether a one-time notice is due, and the latest one's ride. Missing from an older server.
   */
  welcome?: { games: number; next?: number | null; unopened?: number; status: "locked" | "ready" | "opened"; notice: boolean; item?: string; /** The Welcome Champion Capsule (Dec 21), while there's one to show. */ capsule?: CapsuleState };
  /** The Welcome Chest (Dec 23; server welcome-chest.ts): it waits to be opened, or it has been. Missing: not every tutorial is finished. */
  chest?: "ready" | "opened";
  /** The tutorials' free crates opened so far, the first first: the part and the copy it gave (Dec 27; server tutorial-crate.ts). Missing: none here. */
  tutorialCrates?: { part: TutorialPartId; item: string }[];
  /**
   * Scoresheets (Dec 17; server locker.ts), only where they're open to you (TRACKERS.enabled, or an admin while it's off): the etchings on
   * your copies by copy (only copies with one), your unused forges, and why each of your stored copies can't take a forge (only those that
   * can't; an admin copy is never listed). `crate` (Dec 17, part 4): the Item Forger quest's Forge Crate once it's yours (waiting to be
   * opened, or opened; its "Quest complete!" pop-up still due), missing until then.
   */
  scoresheets?: { etchings: Record<string, EtchingView[]>; forges: ForgeView[]; blocks: Record<string, ForgeBlock>; crate?: ForgeCrateView };
}

/** The Item Forger quest's Forge Crate (server scoresheets-store.ts ForgeCrateView). */
export interface ForgeCrateView {
  status: "ready" | "opened";
  notice: boolean;
  item?: string;
}

/** One etching on a copy (server scoresheets-store.ts EtchingView): which, its tier, its slot (0 the crate's own) and its counts. */
export interface EtchingView {
  id: string;
  etching: string;
  tier: EtchTier;
  slot: number;
  count: number;
  moves: number;
  checks: number;
  madeAt: number;
}
/** A Forge you hold, unused (server ForgeView). */
export interface ForgeView {
  id: string;
  tier: EtchTier;
  gotAt: number;
}

/** Your locker's scoresheets with these changes (a forge bought or used), shown at once. */
function setScoresheets(change: (s: NonNullable<Locker["scoresheets"]>) => NonNullable<Locker["scoresheets"]>): void {
  const p = state.profile;
  const now = p?.locker?.scoresheets;
  if (p?.locker && now) set({ profile: { ...p, locker: { ...p.locker, scoresheets: change(now) } } });
}

/**
 * Buys a Forge from the walrus (Dec 17; server scoresheets.ts buyForge): once per request id, kept for a buy whose answer never came, as the
 * Shop's buys are (buyInShop). Answers the forge (its tier); your coins and forges are yours at once. Throws the server's line.
 */
export const buyForge = (): Promise<ForgeView> => {
  const price = priceNow("forge");
  return inTurn(() => sendForgeBuy(price));
};
async function sendForgeBuy(price: number): Promise<ForgeView> {
  const request = asked.get("forge") ?? newRequestId();
  asked.set("forge", request);
  try {
    const r = await postOnce<{ forge: ForgeView; forges: ForgeView[]; coins: number }>("/api/shop/forge", { price }, request);
    asked.delete("forge");
    const p = state.profile;
    if (p?.shop) set({ profile: { ...p, shop: { ...p.shop, coins: r.coins } } });
    setScoresheets((s) => ({ ...s, forges: r.forges }));
    return r.forge;
  } catch (e) {
    const status = (e as { status?: number }).status;
    const lost = answerLost(e);
    // (Another price keeps its id, as sendBuy's does.)
    if (!lost && !notePrice("forge", e)) asked.delete("forge");
    if (lost || status === 402) void readAfterBuy().catch(() => undefined);
    throw lost && status !== 0 && status !== 503 ? Object.assign(new Error(KEY_LOST_LINE), { lost: true }) : e;
  }
}

/**
 * Uses a forge of yours on a copy of yours (Dec 17; server scoresheets.ts useForge): `replace`, the etchings on it you agreed to lose ([]
 * for none). A retry answers the same etching (the server's, as stored). Answers the new etching; the copy's etchings and your forges are
 * yours at once, and the copy it's on: the one asked for, or, asked again after a lost answer, the one it went on then. Throws the server's line.
 */
export async function forgeItem(forge: string, item: string, replace: readonly string[]): Promise<{ made: EtchingView; item: string }> {
  const r = await postOnce<{ etching: EtchingView; item: string; etchings: EtchingView[]; forges: ForgeView[] }>("/api/locker/forge", { forge, item, replace });
  setScoresheets((s) => ({ ...s, etchings: { ...s.etchings, [r.item]: r.etchings }, forges: r.forges }));
  return { made: r.etching, item: r.item };
}

/** Your copies' etchings as just read (the end page's read): your locker has them at once. */
export function noteEtchings(etchings: Record<string, EtchingView[]>): void {
  setScoresheets((s) => ({ ...s, etchings }));
}

/**
 * The etchings on your copies as they stand now (Dec 17; GET /api/scoresheets: one read), by copy, and what an online game (its code) added
 * to each, by etching id, as the server recorded it (Dec 30), with what later games have added since: the end page's "+N" and its total.
 */
export async function fetchEtchings(game: string): Promise<{ etchings: Record<string, EtchingView[]>; added: Record<string, { plus: EtchCounts; later: EtchCounts }> }> {
  const r = await api<{ etchings?: Record<string, EtchingView[]>; added?: Record<string, { plus: EtchCounts; later: EtchCounts }> }>(`/api/scoresheets?game=${encodeURIComponent(game)}`);
  return { etchings: r.etchings ?? {}, added: r.added ?? {} };
}

/** What opening the Forge Crate answers: its one copy (as stored), and its own etching if the opening rolled one. */
export interface ForgeCrateOpened {
  item: ItemInstance;
  etching?: { etching: string; tier: EtchTier };
}
/**
 * Opens the Forge Crate (Dec 17; the Item Forger quest's; server scoresheets.ts openForgeCrate): once, no spin; a retry answers the same copy.
 * Your locker is the server's answer at once. `etch` (test switches only): may the opening roll its own etching. Throws the server's line.
 */
export async function openForgeCrate(etch = false): Promise<ForgeCrateOpened> {
  const r = await api<{ item: ItemInstance; etching?: ForgeCrateOpened["etching"]; locker: Locker }>("/api/locker/open", {
    method: "POST",
    body: JSON.stringify({ crate: FORGE_CRATE_ID, ...(etch ? { etch: true } : {}) }),
  });
  if (state.profile) set({ profile: { ...state.profile, locker: r.locker } });
  return { item: r.item, ...(r.etching ? { etching: r.etching } : {}) };
}

/**
 * Opens the Welcome Chest (Dec 23; server welcome-chest.ts): once ever; a retry answers the same items. `seen`: the locker walk asking for
 * them again, which never opens one. `earned` (test servers only): as if every tutorial were finished; `roll`: as a champion buy's. Throws
 * the server's line. In turn with the coin buys, whose answers carry your champions too. `champion`: none if you had them all.
 */
export const openWelcomeChest = (ask: { seen?: true; earned?: true; roll?: readonly string[] } = {}): Promise<{ items: LockerCopy[]; champion?: ChampionCopy }> =>
  inTurn(async (by) => {
    const r = await api<{ items: ItemInstance[]; champion?: ChampionCopy; shop: ShopState; locker: Locker }>("/api/locker/open", { method: "POST", body: JSON.stringify({ crate: WELCOME_CHEST_ID, ...ask }) });
    if (by) takeShop(by, r.shop, BOUGHT);
    if (state.profile && state.profile.user.id === by) set({ profile: { ...state.profile, locker: r.locker } });
    return { items: r.items.map((i) => ({ ...i, noTrade: true })), ...(r.champion ? { champion: r.champion } : {}) };
  });

/** A tutorial's free crate, opened: the crate it was, and its item. */
export type TutorialCrateGot = Opened & { crate: string };
/**
 * Opens a finished part's free crate (Dec 27; server tutorial-crate.ts): once ever; a retry answers the same item. Null: it was opened before
 * and the item is gone from the locker. `from` (test servers only): the crate it is. Throws the server's line.
 */
export async function openTutorialCrate(part: TutorialPartId, from: string | null = null): Promise<TutorialCrateGot | null> {
  const user = state.profile?.user.id;
  const r = await api<{ crate: string; roll: Opened["roll"]; item: ItemInstance | null; locker: Locker }>("/api/locker/open", { method: "POST", body: JSON.stringify({ crate: TUTORIAL_CRATE_ID, part, user, ...(from ? { from } : {}) }) });
  if (state.profile && state.profile.user.id === user) {
    // (A test server's player who isn't an admin isn't told which are opened: noted here, so its list goes on as an admin's.)
    const was = (state.profile.locker?.tutorialCrates ?? []).filter((c) => c.part !== part);
    const locker = r.locker.tutorialCrates ? r.locker : { ...r.locker, tutorialCrates: [...was, { part, item: r.item?.id ?? "" }] };
    set({ profile: { ...state.profile, locker } });
  }
  return r.item && { crate: r.crate, roll: r.roll, item: r.item };
}

/** Closes the Item Forger's "Quest complete!" pop-up for good (Dec 17; the server keeps that it was seen). */
export async function forgerNoticeSeen(): Promise<void> {
  const l = state.profile?.locker;
  // (Closed here at once; the server's answer follows.)
  if (state.profile && l?.scoresheets?.crate) set({ profile: { ...state.profile, locker: { ...l, scoresheets: { ...l.scoresheets, crate: { ...l.scoresheets.crate, notice: false } } } } });
  try {
    const locker = await api<Locker>("/api/locker/forge-crate/seen", { method: "POST", body: "{}", keepalive: true });
    if (state.profile) set({ profile: { ...state.profile, locker } });
  } catch {
    // Not important enough to bother the player: it shows again next time.
  }
}

/** Closes the "You earned a Welcome Crate!" notice for good (the server keeps that it was seen). */
export async function welcomeNoticeSeen(): Promise<void> {
  const l = state.profile?.locker;
  // (Closed here at once; the server's answer follows.)
  if (state.profile && l?.welcome) set({ profile: { ...state.profile, locker: { ...l, welcome: { ...l.welcome, notice: false } } } });
  try {
    const locker = await api<Locker>("/api/locker/welcome/seen", { method: "POST", body: "{}", keepalive: true });
    if (state.profile) set({ profile: { ...state.profile, locker } });
  } catch {
    // Not important enough to bother the player: it shows again next time.
  }
}

/** Your crate keys and one boss's tokens, as your locker has them now. */
export const tokenCount = (boss: string): { tokens: number; keys: number } => {
  const l = state.profile?.locker;
  return { tokens: l?.tokens?.[boss] ?? 0, keys: l?.keys ?? 0 };
};

/**
 * Buys a boss's crate inside its shop (`way`: 3 of its tokens, or a token and a crate key) into your inventory, unopened (Nov 2: the
 * Crates tab opens it, `openCrate`), on the server, in one transaction (server/boss-tokens.ts), once (postKept). Your locker comes back
 * with it. Throws the server's message (not enough, the shop resting).
 */
export async function buyBossCrateOnServer(crate: string, way: "tokens" | "key"): Promise<void> {
  const r = await postKept<{ crate: string; locker: Locker }>(`boss-crate:${crate}:${way}`, "/api/shop/boss-crate", { crate, way });
  if (state.profile) set({ profile: { ...state.profile, locker: r.locker } });
}

/** The claw machine's answer (server/claw.ts): won or not, the crate it won (a BOSS_CRATES id), the boss, and whether it repeats a play. */
export interface ClawAnswer {
  won: boolean;
  crate?: string;
  boss: string;
  again?: boolean;
}

/**
 * Boingo's claw machine (Nov 6): one of `boss`'s tokens in, and the server decides at once whether it won that boss's crate (one
 * transaction: server/claw.ts), once (postKept: after an answer that never came, the boss's next coin answers the same play and never spends
 * a second token). Your locker comes back with it. `seed`: the e2e's hook
 * (`?clawSeed=`), which the server honors only where TEST_SWITCHES is on. Throws the server's message (no token, a guest, resting).
 */
export async function playClawOnServer(boss: string, seed?: number): Promise<ClawAnswer> {
  const r = await postKept<ClawAnswer & { locker: Locker }>(`claw:${boss}`, "/api/shop/claw", { boss, ...(seed !== undefined ? { seed } : {}) });
  if (state.profile) set({ profile: { ...state.profile, locker: r.locker } });
  return { won: r.won === true, ...(r.won === true && r.crate ? { crate: r.crate } : {}), boss: r.boss, ...(r.again ? { again: true } : {}) };
}

/**
 * A buy whose answer never came (the delta review of #1218, D1), by what it buys ("key", or a crate offer: "boss", "gift", "beta",
 * "bundle"), and an open's, a claw play's and the like (postKept): its request id, kept here rather than in the pop-up, so the next buy of the same thing asks about the same one after a
 * close, a reopen or leaving the Shop, and the server answers it without buying another. Cleared once the server answers, bought or
 * refused; a refusal for another price keeps it (sendBuy). Each thing keeps its own, so a lost Winter Crate buy is never answered as a Beta Crate tap. The ops are `key:<ledger id>:
 * <request>`, `crate:…` and `bundle:…`, so a kept id can't touch another account after a sign-out.
 */
const asked = new Map<string, string>();

/** What the server charges now, by what's bought, where it told this page its own prices are out of date. */
const told = new Map<string, number>();
/** The price the Shop shows and sends with a buy: this page's own, or the newer one the server refused a buy with (Dec 22). */
export const priceNow = (what: PriceId): number => told.get(what) ?? shopPrices()[what] ?? 0;
/** The same for a shop item: a God King effect or a chat pack (free while SHOP_FREE is on), or a board, always at its price (Dec 23). */
export const itemPrice = (id: string): number => priceNow(`item:${id}`);
/** Whether an offer's price is this page's own discount, so it's struck through under a ribbon: never a price that changed since the page opened. */
export const discounted = (offer: ShopOffer): boolean => priceNow(offer) < SHOP.prices[offer] && priceNow(offer) === shopPrice(SHOP.prices[offer]);
/**
 * Keeps the price a refused buy says is charged now, and every other price that came with it (Dec 24: the crate's own moved, and its window
 * still added up the key's old one), so the page shows and sends them from then on. Was there one?
 */
function notePrice(what: PriceId, e: unknown): boolean {
  const { price, prices = {} } = e as { price?: number; prices?: Record<string, unknown> };
  if (price === undefined) return false;
  for (const [id, now] of Object.entries(prices)) if (typeof now === "number") told.set(id, now);
  told.set(what, price);
  set({});
  return true;
}

/**
 * One coin buy in the Shop, once per request id (postOnce: a retry after a failure on the way sends the same id, and the server buys it
 * once). The id is `asked`'s for `what`: a buy whose answer never came is asked about again by the next buy of it, wherever it's tapped
 * (PR #1218's reviews, M1 and D1). Your coins and locker come back with it. Throws the server's line: short of coins (status 402, "You
 * need 100 coins. You have 40.", and your coins are read again so the count matches it), the shop resting, or "That didn't go through.
 * Try again.". An answer that never came (no answer, the site's gate, the server's own error, or an answer cut off on the way; it may
 * have bought it) throws with `lost` and reads your coins again; its line is KEY_LOST_LINE, in place of the browser's or a bare error's
 * words, except the gate's and the resting shop's own (the review's N1). It sends the price shown (priceNow); where the server's is another,
 * nothing is charged, the error has the prices now, and priceNow gives them from then on.
 */
const buyInShop = <T extends { shop: ShopState; locker?: Locker }>(what: ShopOffer | "champion", path: string, body: object): Promise<T> => {
  const price = priceNow(what);
  return inTurn((by) => sendBuy<T>(by, what, path, { ...body, price }));
};
async function sendBuy<T extends { shop: ShopState; locker?: Locker }>(by: string | undefined, what: ShopOffer | "champion", path: string, body: object): Promise<T> {
  const request = asked.get(what) ?? newRequestId();
  asked.set(what, request);
  try {
    const r = await postOnce<T>(path, body, request);
    asked.delete(what);
    if (by) takeShop(by, r.shop, BOUGHT);
    if (by && r.locker && state.profile?.user.id === by) set({ profile: { ...state.profile, locker: r.locker } });
    return r;
  } catch (e) {
    const status = (e as { status?: number }).status;
    // (Only a refusal from our server, a 4xx, says nothing was bought: nothing is recorded under its id, so the next buy is a new id.
    // The shop resting (503, pausedLine) counts as lost, so its id is kept: nothing is recorded under it either, and the next tap buys
    // once. Keep it that way: a new id there gains nothing. So does another price: this buy's first try may still be running on the version
    // before, at the price shown, and the next Buy is then answered as that one, never charged again.)
    const lost = answerLost(e);
    if (!notePrice(what, e) && !lost) asked.delete(what);
    if (lost || status === 402) void readAfterBuy().catch(() => undefined);
    if (!lost) throw e;
    const own = status === 0 || status === 503;
    throw Object.assign(own ? (e as Error) : new Error(KEY_LOST_LINE), { lost: true, ...(status !== undefined ? { status } : {}) });
  }
}

/** Buys one crate key for coins (Dec 3, the Shop's Crate Key card; server accounts.ts buyKey), as buyInShop says. */
export async function buyCrateKey(): Promise<void> {
  await buyInShop("key", "/api/shop/key", {});
}

/** What a crate buy gave (server accounts.ts CratesBought): its crates by id, and its crate keys (the bundle's). */
export interface CratesBought {
  crates: string[];
  keys: number;
}

/**
 * Buys a crate card's crate ("boss", "gift", "beta") or the Crate + Key Bundle ("bundle") for coins (Dec 13; server accounts.ts
 * buyShopCrates), as buyInShop says: once per request id, each offer keeping its own after a lost answer. Answers what it gave, as the
 * server stored it (a retry answers the first buy's crates).
 */
export async function buyShopCrate(offer: CrateOffer): Promise<CratesBought> {
  const r = await buyInShop<{ shop: ShopState; locker: Locker; bought: CratesBought }>(offer, "/api/shop/crate", { offer });
  return { crates: Array.isArray(r.bought?.crates) ? r.bought.crates : [], keys: typeof r.bought?.keys === "number" ? r.bought.keys : 0 };
}
/**
 * Buys a random champion in a random color (Dec 21; server champions.ts buyChampion), as buyInShop says. Answers what the server rolled;
 * a retry answers the first buy's. `champions`: the ones the page's odds are worked out from (wear.ts championRoll); the server refuses
 * others than those on sale. `roll`: a test's own champions, which only a test server takes. (Tapped through champion-shop/wear.ts.)
 */
export async function buyRandomChampion(champions: readonly string[], roll?: readonly string[]): Promise<ChampionCopy> {
  return (await buyInShop<{ shop: ShopState; bought: ChampionCopy }>("champion", "/api/shop/champion", { champions, ...(roll ? { roll } : {}) })).bought;
}
/**
 * Opens your Welcome Champion Capsule (Dec 21; server champion-capsule.ts), in turn with the coin buys, whose answers carry your champions
 * too: what it gave; asked again, the same. An answer that never came says to tap Open again. `roll`: as a buy's.
 */
export const openCapsule = (roll?: readonly string[]): Promise<ChampionCopy> =>
  inTurn(async (by) => {
    try {
      const r = await postOnce<{ got: ChampionCopy; shop: ShopState; locker: Locker }>("/api/shop/capsule", roll ? { roll } : {});
      if (by) takeShop(by, r.shop, BOUGHT);
      if (state.profile && state.profile.user.id === by) set({ profile: { ...state.profile, locker: r.locker } });
      return r.got;
    } catch (e) {
      const status = (e as { status?: number }).status;
      // (Our server's refusal, the site's gate and the shop resting say it themselves, as a buy's do.)
      throw status !== undefined && (status < 500 || status === 503) ? e : new Error(CAPSULE_TEXT.lost);
    }
  });
/** Its opening watched to the end: its card goes at once, and the server keeps that it did. */
export async function capsuleShown(): Promise<void> {
  const by = state.profile?.user.id;
  const l = state.profile?.locker;
  if (state.profile && l?.welcome) set({ profile: { ...state.profile, locker: { ...l, welcome: { ...l.welcome, capsule: undefined } } } });
  try {
    const locker = await api<Locker>("/api/shop/capsule/shown", { method: "POST", body: "{}", keepalive: true });
    if (state.profile && state.profile.user.id === by) set({ profile: { ...state.profile, locker } });
  } catch {
    // Not important enough to bother the player: the card shows again next time, and opens on the same champion.
  }
}
/** The key pop-up's line when a buy's answer never came: tapping Buy again is safe, as it asks about the same buy. */
export const KEY_LOST_LINE = "We couldn't reach the server. Tap Buy to try again.";
/** A buy stopped before it was sent: signed out meanwhile, or no account. (Shown in the language on screen: i18n/shop-parts.tsx `wordsOf`.) */
export const SIGNED_OUT_LINE = "You signed out before this was bought, so no coins were spent.";
export const NEEDS_ACCOUNT_LINE = "Make a free account to buy.";

/** How many of a boss crate ("boss-tiger") you hold, unopened, as your locker has it now. */
export const bossCrateCount = (crate: string): number => state.profile?.locker?.bossCrates?.[crate] ?? 0;

/**
 * An admin's test grant to themselves: crate keys, a boss's tokens, crates, Coin Boost Crates and Crate Bonuses (Nov 26), coins (Dec 22)
 * (once: postOnce). Your locker comes back with it; your coins are read again.
 */
export async function grantTestItems(body: { keys?: number; boss?: string; tokens?: number; crate?: string; crates?: number; boost?: number; crateBonus?: number; coins?: number }): Promise<void> {
  const locker = await postOnce<Locker>("/api/locker/grant", body);
  if (state.profile) set({ profile: { ...state.profile, locker } });
  // (Only the count: a read that fails says nothing of the grant, which is in.)
  if (body.coins) await refreshProfile().catch(() => undefined);
}

/** An admin's test grant of the Abominable Snowman as a champion (Dec 27), once an account: what it gave; asked again, the same. */
export const grantSnowman = (): Promise<ChampionCopy> =>
  inTurn(async (by) => {
    const r = await postOnce<{ got: ChampionCopy; shop: ShopState }>("/api/locker/grant/snowman", {});
    if (by) takeShop(by, r.shop, BOUGHT);
    return r.got;
  });

/**
 * A solo boss battle begins: the server notes when (its id; null when this account earns no tokens, or there's no server). `town`:
 * the boss challenged from the town (Nov 2), whose start the server announces in the town's chat ("Ann challenged Alfil!").
 */
export async function startSoloBossBattle(town?: string): Promise<string | null> {
  // (A limited guest's battle is the device's alone, Dec 14: nothing asked or kept.)
  if (!hasAccount()) return null;
  // (Asked again as a finish is: a start lost on the way earned no token and, from the town, said nothing in its chat. A second
  // start replaces the first on the server, one open battle an account, and the chat's line goes out once: the CI flake of Nov 10.)
  return (await askTwice(() => api<{ battle: string | null }>("/api/boss/solo/start", { method: "POST", body: JSON.stringify(town ? { town } : {}) }))).battle;
}

/** Asks, and once more after a moment when the first try fails on the way or on the server (a refusal, a 4xx, isn't asked again). */
async function askTwice<T>(ask: () => Promise<T>): Promise<T> {
  try {
    return await ask();
  } catch (e) {
    const status = (e as { status?: number }).status;
    if (status !== undefined && status < 500) throw e;
    await new Promise((r) => setTimeout(r, 1000));
    return ask();
  }
}

/**
 * A solo boss battle's result screen: whether it counted (by the server's clock) and the token it dropped, if any. Asked a second
 * time after a moment when the first try fails on the way or on the server (a hiccup shouldn't cost a token): the server takes the
 * battle off in one statement, so it's never counted twice.
 */
export async function finishSoloBossBattle(
  battle: string,
  end: { outcome: "won" | "lost" | "drew" | "surrendered"; moves: number } | null = null,
  log: SoloLog | null = null,
): Promise<{ counted: boolean; token: string | null }> {
  if (!hasAccount()) return { counted: false, token: null };
  // (`end`: how it ended and your moves, for the town's chat when it was a challenge from the town: "Ann beat Alfil in 34 moves!".
  // `log`: the game, which the server replays before it counts (Dec 3, SoloMatch.soloLog).)
  return askTwice(() => api<{ counted: boolean; token: string | null }>("/api/boss/solo/finish", { method: "POST", body: JSON.stringify({ battle, ...(end ?? {}), ...(log ? { log } : {}) }) }));
}

/** The token an online boss battle (its lobby code) dropped you, if the server has counted it yet. */
export async function onlineBattleToken(code: string): Promise<string | null> {
  return (await api<{ token: string | null }>(`/api/boss/token?battle=${encodeURIComponent(code)}`)).token;
}

/** Your profile again (after a token dropped: its count in your locker). */
export async function refreshProfile(): Promise<void> {
  if (hasAccount()) set({ profile: await readMe() });
}

/** What a crate's opening can be asked for in a test (the test switches): Fischer Random, a shiny, a bonus crate (any, or that one). */
export type OpenForce = { fischer?: boolean; shiny?: boolean; bonus?: true | string };
/** What one crate gave. */
export type OpenedCrate = { roll: CrateRoll; item: ItemInstance; etching?: OpenedEtching; noTrade?: true };
/** A crate's opening, as the server answers it: its item, and (Dec 23) its bonus crate, opened on the spot: which crate, and its item. */
export type Opened = OpenedCrate & { opened?: OpenedCrate & { crate: string } };
/** A crate opening's etching (Dec 17, scoresheets: the item's own, its crate slot): which, and its tier. */
export type OpenedEtching = { etching: string; tier: EtchTier };

/**
 * Opens a crate on the server, once (postKept: a retry, or the next Open after a lost answer, answers the same items). `force`: the test switches (?fischer=1,
 * ?shiny=1, ?bonus=1 or ?bonus=<crate>), honored only for those allowed them (test-switches.ts; the server checks too). The locker it
 * answers (both items in it, with a bonus crate) is yours at once.
 */
export async function openCrate(crate: string, force: OpenForce = {}): Promise<Opened> {
  const r = await postKept<Opened & { locker: Locker }>(`open:${crate}`, "/api/locker/open", { crate, ...force });
  if (state.profile) set({ profile: { ...state.profile, locker: r.locker } });
  return { roll: r.roll, item: r.item, ...(r.opened ? { opened: r.opened } : {}), ...(r.etching ? { etching: r.etching } : {}), ...(r.noTrade ? { noTrade: true } : {}) };
}

/** Opens a Coin Boost Crate you hold (Nov 26; free, no key: COIN_BOOST.minutes of boost on), once (postKept). Your locker comes back. */
export async function openBoostCrate(): Promise<void> {
  const r = await postKept<{ locker: Locker }>("boost", "/api/locker/boost", {});
  if (state.profile) set({ profile: { ...state.profile, locker: r.locker } });
}

/** Picks a level's boss crate (Nov 9): into your boss crates, unopened. Answers the crate's id. */
export async function pickBossCrate(crate: string): Promise<string> {
  const r = await postKept<{ crate: string; locker: Locker }>(`pick:${crate}`, "/api/locker/pick", { crate });
  if (state.profile) set({ profile: { ...state.profile, locker: r.locker } });
  return r.crate;
}

/** Wears a crate item in its slot (null empties the slot). */
/**
 * A locker with picks applied (equipLockerItem's, shown before the server answers): each slot worn with that item of yours (its look
 * as the server would give it) or emptied. A pick of an item no longer there (deleted meanwhile) is left out.
 */
export function withPicks(locker: Locker, picks: Partial<Record<WornSlot, string | null>>): Locker {
  const equipped = { ...locker.equipped };
  const look: ItemLook = { ...locker.look };
  for (const [slot, id] of Object.entries(picks) as [WornSlot, string | null][]) {
    if (id === null) {
      delete equipped[slot];
      delete look[slot];
      continue;
    }
    const it = locker.items.find((i) => i.id === id);
    if (!it) continue;
    equipped[slot] = it.id;
    look[slot] = { def: it.def, color: it.color, blemish: it.blemish, seed: it.seed, ...(it.color2 ? { color2: it.color2 } : {}) };
  }
  return { ...locker, equipped, look };
}

/** Picks not sent yet (the last tap per slot), the save under way, and the timer that clears a failure's line. */
let lookUnsent: Partial<Record<WornSlot, string | null>> = {};
let lookSaving: Promise<void> | null = null;
let lookFailClear: ReturnType<typeof setTimeout> | undefined;

/**
 * Wears an item you own in its slot, or (null) empties it. It shows at once (Nov 30, Eric: "I'd rather the tap is immediate"), with
 * `lookSave` "saving" until the server has it. The saves go one at a time, so a second tap while one is saving wins (two at once could
 * reach the database in either order); a failed save puts back the look the server last answered, `lookSave` "failed" for
 * LOCKER_SAVE.failNoteMs. The promise settles with the whole run of saves it joined (rejected if one failed).
 */
export function equipLockerItem(slot: WornSlot, item: string | null): Promise<void> {
  const p = state.profile;
  if (!p?.locker) return Promise.resolve();
  if (!lookWanted || lookWanted.user !== p.user.id) lookWanted = { user: p.user.id, picks: {}, base: p.locker };
  lookWanted.picks = { ...lookWanted.picks, [slot]: item };
  lookUnsent = { ...lookUnsent, [slot]: item };
  clearTimeout(lookFailClear);
  set({ profile: { ...p, locker: showPicks(lookWanted) }, lookSave: "saving" });
  return (lookSaving ??= saveLook(p.user.id).finally(() => (lookSaving = null)));
}

/** The locker's line says the last pick wasn't saved, for LOCKER_SAVE.failNoteMs. */
function lookFailed(): void {
  clearTimeout(lookFailClear);
  set({ lookSave: "failed" });
  lookFailClear = setTimeout(() => state.lookSave === "failed" && set({ lookSave: null }), LOCKER_SAVE.failNoteMs);
}

async function saveLook(user: string): Promise<void> {
  try {
    for (let next = Object.keys(lookUnsent)[0] as WornSlot | undefined; next; next = Object.keys(lookUnsent)[0] as WornSlot | undefined) {
      const item = lookUnsent[next]!;
      delete lookUnsent[next];
      // (`keepalive`: a save outlives a page reloaded or left as it goes, Dec 5; its body is a few dozen bytes, far under the 64 KB cap.)
      const locker = await api<Locker>("/api/locker/equip", { method: "POST", body: JSON.stringify({ slot: next, item }), keepalive: true });
      // (Saved: this slot's pick stands as the server's, unless it was tapped again meanwhile.)
      if (lookWanted && !(next in lookUnsent)) delete lookWanted.picks[next];
      if (state.profile?.user.id === user) set({ profile: { ...state.profile, locker } });
    }
    lookWanted = null;
    set({ lookSave: null });
  } catch (e) {
    const base = lookWanted?.base;
    lookWanted = null;
    lookUnsent = {};
    if (state.profile?.user.id === user && base) set({ profile: { ...state.profile, locker: base } });
    lookFailed();
    throw e;
  }
}

/** Deletes crate items you own, for good. */
export async function deleteLockerItems(items: string[]): Promise<void> {
  if (!state.profile) return;
  const locker = await api<Locker>("/api/locker/delete", { method: "POST", body: JSON.stringify({ items }) });
  set({ profile: { ...state.profile, locker } });
}

/**
 * Off to Google; it sends you back to `next` (this page by default). (A finished game's result still to be sent goes first, outliving
 * the page: a guest's open game is recorded as left as it joins an account, SOLO_ABANDON.)
 */
export const signInWithGoogle = (next = location.pathname) => {
  void sendUnsentResult();
  pageLocation().href = `/api/auth/google/start?next=${encodeURIComponent(next)}`;
};

/** Online play needs signing in (once sign-in is set up). */
export function mustSignInToPlayOnline(): boolean {
  return !!state.config?.onlineNeedsSignIn && !state.profile?.user.signedIn;
}
/**
 * A guest where sign-in is set up (Eric, Dec 14; core guest.ts): the first few bosses on this device alone, for a trial (trial.ts); the
 * rest shows greyed and opens the sign-up prompt (signup-prompt.ts), and nothing is asked of our server but what guestMayCall names (`api`).
 * The same rule as mustSignInToPlayOnline, named for what it limits.
 */
export function limitedGuest(): boolean {
  return mustSignInToPlayOnline();
}
/** Signed in with no confirmed email, which ranked 1 v 1 needs (Eric, Dec 24; Google's counts; server signed-in.ts hasConfirmedEmail). */
export function needsEmailForRanked(): boolean {
  const u = state.profile?.user;
  return !!state.config?.onlineNeedsSignIn && !!u?.signedIn && !u.email && !u.google;
}
/** An account the server keeps things for: signed in, or a guest account where sign-in isn't set up. Never a limited guest's. */
const hasAccount = () => !!state.profile && !limitedGuest();
/**
 * Settings' "1 V 1" rows (Dec 6): "Show my flag" and the country, either. Shown at once; saved one at a time in the order changed, and
 * the server's answer to the last stands. Not saved (offline, an error): the rows go back to what's stored.
 */
let flagSaves: Promise<unknown> = Promise.resolve();
let flagAsked = 0;
/** While saves are in flight: how many, and the flag as the server last had it (its last answer, or the rows before the first change). */
let flagPending = 0;
let flagStored: Flag | null = null;
export async function saveFlag(patch: { show?: boolean; country?: string }): Promise<void> {
  const p = state.profile;
  if (!p?.flag) return;
  if (!flagPending++) flagStored = p.flag;
  const n = ++flagAsked;
  set({ profile: { ...p, flag: { ...p.flag, ...patch } } });
  const save = flagSaves.then(() => api<{ flag: Flag }>("/api/me/flag", { method: "POST", body: JSON.stringify(patch) }));
  flagSaves = save.catch(() => undefined);
  const flag = await save
    .then((a) => a.flag)
    .catch((e: unknown) => (sayWhy(e), null));
  flagPending--;
  if (flag) flagStored = flag;
  const now = state.profile;
  if (n !== flagAsked || !now || now.user.id !== p.user.id) return;
  // (Two quick changes that both failed go back to before the first, never to the first's unsaved state: #1290's review.)
  set({ profile: { ...now, flag: flag ?? flagStored ?? p.flag } });
}

/**
 * "Hide puzzles" and "Show puzzles" on the search screens (Eric, Dec 26: "it should stay there forever … a switch on your account"): shown
 * at once and saved, one at a time. Not saved (offline, an error): it goes back to what's stored, and says why.
 */
let puzzleSaves: Promise<unknown> = Promise.resolve();
let puzzlesAsked = 0;
/** While saves are in flight: how many, and the choice as the server last had it (as saveFlag's). */
let puzzlesPending = 0;
let puzzlesStored = false;
export async function savePuzzlesHidden(hidden: boolean): Promise<void> {
  const p = state.profile;
  if (!p || !hasAccount()) return;
  // (Never chosen on the account: what this device had stands, so a first change that isn't saved goes back too.)
  if (!puzzlesPending++) puzzlesStored = p.puzzlesHidden ?? searchPuzzlesHidden();
  const n = ++puzzlesAsked;
  set({ profile: { ...p, puzzlesHidden: hidden } });
  const save = puzzleSaves.then(() => api("/api/me/puzzles", { method: "POST", body: JSON.stringify({ hidden }) }));
  puzzleSaves = save.catch(() => undefined);
  await save.then(() => (puzzlesStored = hidden), sayWhy);
  puzzlesPending--;
  const now = state.profile;
  if (n === puzzlesAsked && now?.user.id === p.user.id) set({ profile: { ...now, puzzlesHidden: puzzlesStored } });
}

/** Settings' email rows (Dec 2): a signed-in account's choices, either or both. Not saved (offline, an error): the rows show what's stored. */
export async function saveEmailChoices(c: Partial<EmailChoices>): Promise<void> {
  const p = state.profile;
  if (!p?.user.signedIn) return;
  try {
    set({ profile: await api<Profile>("/api/me", { method: "PATCH", body: JSON.stringify({ emails: c }) }) });
  } catch (e) {
    if (state.profile === p) set({ profile: { ...p } });
    sayWhy(e);
  }
}

/**
 * Emails a sign-in code (`turnstile`: the check's token, where Turnstile is on). Answers the server's line when it sent nothing new
 * because the newest code it emailed still works (Dec 3, the accounts audit: server accounts.ts startEmailCode); null when it sent one.
 */
export async function sendEmailCode(email: string, turnstile?: string | null): Promise<{ kept: string | null; long: boolean }> {
  const r = await api<{ sent?: boolean; message?: string; long?: boolean }>("/api/auth/email/start", { method: "POST", body: JSON.stringify({ email, ...(turnstile ? { turnstile } : {}) }) });
  // (`long`: the code is a long one, as the server makes past the address's wrong codes for the day: docs/decisions/2026-12-03-long-codes.md.)
  return { kept: r.sent === false ? (fromServer(r.message) ?? null) : null, long: r.long === true };
}

/**
 * A way in's request (`path`, `body`), answered with the account it signed in to. Busy: signed in, and only the account wasn't read
 * (server api.ts meOrBusy), so it's asked for as at a load, in line.
 */
async function enter(path: string, body: object): Promise<void> {
  // (A finished game's result still to be sent goes first: the next account's device would drop it as another's.)
  await sendUnsentResult();
  try {
    const r = await api<Profile | { claim: true; capped?: true }>(path, { method: "POST", body: JSON.stringify(body) });
    if ("claim" in r) return set({ claiming: { capped: !!r.capped } });
    set({ profile: r, claiming: null });
  } catch (e) {
    if (!isBusy(e)) throw e;
    set({ claiming: null });
    set({ inLine: true });
    await loadAccount();
    // (`failed`: the wait ran out, so a profile still here is the one from before. A signed-in one is another account's, and this browser
    // is no longer signed in to it: it goes, and the account shows as not loaded, with Try again.)
    const loaded = !state.failed && !!state.profile?.user.signedIn;
    set({ inLine: false, ...(!loaded && state.profile?.user.signedIn ? { profile: null } : {}) });
    if (!loaded) throw e;
  }
}

/** Signs in with an emailed code, or makes the account of an address new to us (it picks its username next: PickName). */
export async function verifyEmailCode(email: string, code: string): Promise<void> {
  await enter("/api/auth/email/verify", { email, code });
  // (An account with a password signed in without it: a forgotten one can be replaced now.)
  if (state.profile?.user.password) askForPassword("fresh");
}

/** Asks for the username of the account that gave the address just proven (`from`), as Google's way back does, or stops asking (null). */
export const askWhose = (from: AccountState["claiming"]): void => set({ claiming: from });

/**
 * That username, typed: signed in, with its old password and sessions ended, so a new password is asked for. Null: a new account instead,
 * which picks its username next.
 */
export async function claimAccount(name: string | null): Promise<void> {
  try {
    await enter("/api/auth/claim", name === null ? { none: true } : { name });
  } catch (e) {
    if ((e as { over?: boolean }).over) set({ claiming: null });
    if ((e as { capped?: boolean }).capped) set({ claiming: { capped: true } });
    throw e;
  }
  if (name !== null) askForPassword("fresh");
}

/** Signs in with a username or an email, and its password. (`turnstile`: the check's token, if it has passed: it allows more tries an hour.) */
export const signInWithPassword = (who: string, password: string, turnstile?: string | null): Promise<void> => enter("/api/auth/password", { who, password, ...(turnstile ? { turnstile } : {}) });

/**
 * Makes an account with a username and a password (Eric, Dec 24). An `email` typed isn't the account's until a code confirms it: the
 * server emails the code as it makes the account, and the app asks for it over home (components/ConfirmEmail.tsx), never in the way.
 */
export async function signUp(b: { name: string; password: string; email: string | null; turnstile?: string | null }): Promise<void> {
  if (b.email) askForEmailCode(b.email);
  try {
    await enter("/api/auth/signup", b);
  } catch (e) {
    askForEmailCode(null);
    throw e;
  }
}

/** The address a sign-up or Settings wants confirmed: the card that takes its code is open (components/ConfirmEmail.tsx). "": none typed yet. */
export const askForEmailCode = (address: string | null, sent = address !== null && address !== ""): void => set({ confirming: address === null ? null : { address, sent } });

/** Opens (or closes, null) the card that sets a password. */
export const askForPassword = (from: AccountState["passwording"]): void => set({ passwording: from });

/** Shows why an account is closed (components/ClosedCard.tsx), and its OK. */
export const showClosed = (line: string, out = false): void => set({ closedNote: { line, out, code: out ? null : supportCode() } });
export function closedNoteRead(): void {
  if (state.closedNote?.out) pageLocation().replace("/");
  else set({ closedNote: null });
}

/** Refused as this browser's session isn't that account's: over (401), or another's (409). */
const notShown = (e: unknown): boolean => [401, 409].includes((e as { status?: number }).status ?? 0);
/**
 * A request about the account is for the account the page shows: it says which (`user`, its id), and the server refuses it for any other. The
 * page then reads its account again.
 */
async function ofShown<T>(path: string, body: object, user: string | undefined, init: RequestInit = {}): Promise<T> {
  try {
    return await api<T>(path, { method: "POST", ...init, body: JSON.stringify({ ...body, user }) });
  } catch (e) {
    if (notShown(e)) await refreshProfile().catch(() => undefined);
    throw e;
  }
}

/** Ties an address to the account you're on (`user`, as the card opened), with the code sent to it. */
export const confirmEmail = async (user: string | undefined, email: string, code: string, now: string | null): Promise<void> =>
  set({ profile: await ofShown<Profile>("/api/me/email", { email, code, ...(now === null ? {} : { now }) }, user) });

/**
 * Sets or changes the password of the account the card opened for (`user`; `now`: the one it has, if any). Every other browser is signed out. An account whose name wouldn't
 * sign it in picks a username first (PickName), and the card is there again after.
 */
export async function savePassword(user: string | undefined, password: string, now: string | null): Promise<void> {
  try {
    set({ profile: await ofShown<Profile>("/api/me/password", { password, ...(now === null ? {} : { now }) }, user) });
  } catch (e) {
    const p = state.profile;
    if ((e as { pickName?: boolean }).pickName && p) set({ profile: { ...p, user: { ...p.user, pickName: true } } });
    throw e;
  }
}

/** A new account's username, picked before it goes in (screens/PickName.tsx). */
export const pickName = async (name: string): Promise<void> => set({ profile: await api<Profile>("/api/me/name", { method: "POST", body: JSON.stringify({ name }) }) });

/** What this device leaves before its account goes, signed out or deleted: its parties (squads.ts) and the game it's in or waits for (App.tsx). */
const leavings = new Set<() => void>();
export const beforeSignOut = (fn: () => void): (() => void) => (leavings.add(fn), () => void leavings.delete(fn));
/**
 * Leaves them all, then ends the session (or the account) of the account this page shows, once it has read that it's still the one signed in:
 * otherwise nothing is left or forgotten. It waits till the servers have been told of the leaving: a seat this page only remembers is left on
 * a socket of its own, and one that comes in once the account has gone is refused, the seat kept and the match begun without its player
 * (Dec 30). Then it leaves once more, for a game gone into during that wait. `keepalive`: sent though the page closes. Null: that account's
 * session is over already, so there's nothing to end.
 */
async function leaveAndEnd<T>(path: () => string, body: object = {}): Promise<T | null> {
  const id = state.profile?.user.id;
  const shown = () => state.profile?.user.id === id;
  const leave = () => leavings.forEach((fn) => fn());
  // (A page that closes cuts its request off, which looks like a failure here though the server does it.)
  let closed = false;
  const closing = () => void (closed = true);
  globalThis.addEventListener?.("pagehide", closing);
  try {
    // (Asked once. Servers that can't say, any 5xx: on with it, as the request names its account and is refused for another. An answer that
    // comes once this has gone on, the page hidden, is dropped: it would show the account signed in again.)
    let reading = true;
    const read = async () => {
      try {
        const profile = having(await ask<Profile>(meUrl()), "user");
        if (reading) set({ profile });
      } catch (e) {
        if (!((e as { status?: number }).status! >= 500)) throw e;
      }
    };
    let here = !hasAccount() || (await whileHere(read()));
    reading = false;
    if (!shown()) {
      if (state.profile?.user.signedIn) throw new Error(fromServer(SERVER_LINES.otherAccount));
      return null;
    }
    leave();
    const putBack = forgetPlaces();
    const waited = new Set<Promise<unknown>>();
    here &&= await partingsSaid(waited);
    if (!shown()) return null;
    leave();
    if (here) await partingsSaid(waited);
    if (!shown()) return null;
    try {
      return await ofShown<T>(path(), body, id, { keepalive: true });
    } catch (e) {
      if (!shown() && !state.profile?.user.signedIn) return null;
      // (Still signed in, a game already begun is still theirs to go back to.)
      if (!closed && !notShown(e)) putBack();
      throw e;
    }
  } finally {
    globalThis.removeEventListener?.("pagehide", closing);
  }
}

/**
 * Forgets this account's parties (squads.ts's keys: the next account on this device doesn't come back to them, or see who was in them) and
 * the lobby home goes back to (App.tsx, squads.ts: it opened on "That seat belongs to another account."). Answers how to put them back.
 */
function forgetPlaces(): () => void {
  const were: [string, string][] = [];
  forgetKept((k) => {
    const place = /^brc\.((party|crowdparty|bossparty|towerparty)\.|(squads\.)?current$)/.test(k);
    if (place) were.push([k, localStorage.getItem(k) ?? ""]);
    return place;
  });
  return () => {
    try {
      for (const [k, v] of were) if (localStorage.getItem(k) === null) localStorage.setItem(k, v);
    } catch {
      // No storage.
    }
  };
}

/** The sign-out under way: asked again meanwhile, it's the same one, everywhere if either asked for that. */
let signingOut: Promise<void> | null = null;
let outEverywhere = false;
export function signOut(everywhere = false): Promise<void> {
  outEverywhere ||= everywhere;
  return (signingOut ??= endSession().finally(() => {
    signingOut = null;
    outEverywhere = false;
  }));
}

async function endSession(): Promise<void> {
  // (A finished game's result still to be sent goes first: the next account's device would drop it as another's, and the game would
  // then be recorded as left.)
  await sendUnsentResult();
  // (Everywhere: Settings' "Sign out everywhere", Dec 3: every device signed in to this account is signed out, this one too.)
  const profile = await leaveAndEnd<Profile>(() => (outEverywhere ? "/api/auth/logout/everywhere" : "/api/auth/logout"));
  if (profile || !state.profile?.user.signedIn) forgetPlaces();
  if (profile) set({ profile });
}

/** Drops what this device keeps under the keys that pass `which`. */
function forgetKept(which: (key: string) => boolean): void {
  try {
    for (const k of Object.keys(localStorage)) if (which(k)) localStorage.removeItem(k);
  } catch {
    // No storage to clear.
  }
}

/** "Download my data" (Settings): everything the server keeps about your account, as a JSON file. */
export const accountDataUrl = (): string => `/api/me/data?user=${encodeURIComponent(state.profile?.user.id ?? "")}`;

/**
 * Deletes your account for good (Settings → Delete account, after its confirmation): the server deletes everything
 * personal and signs you out on every device. Then this device forgets you too (everything the app keeps in its
 * storage, settings included) and the app starts afresh, as a new visitor. Throws the server's message on failure.
 */
export async function deleteMyAccount(): Promise<void> {
  if (!(await leaveAndEnd(() => "/api/me/delete", { confirm: "delete" }))) throw new Error("not this account");
  // (`hunchess.` too, Dec 21: the maze's run and its record, the quests', events' and crates' notes and the rest were left behind.)
  forgetKept((k) => k.startsWith("brc.") || k.startsWith("hunchess-") || k.startsWith("hunchess."));
  pageLocation().replace("/");
}

/** A solo match's result, onto your profile (online matches are saved by the server). */
export async function recordSoloResult(r: {
  mode: "classic" | "crowd" | "boss";
  placement: number;
  players: number;
  team?: "w" | "b" | null;
  teamWon?: boolean | null;
  avgScore?: number | null;
  rating?: number | null;
  /** The profile's stats: brilliant moves, the best move, cuts and strikes faced and survived, the boss. */
  brilliant?: number | null;
  bestMove?: string | null;
  cuts?: number | null;
  cutsSurvived?: number | null;
  strikes?: number | null;
  strikesSurvived?: number | null;
  survived?: boolean | null;
  lastStand?: boolean | null;
  bossElo?: number | null;
  /** Whether the eval bar was on (testers only since Oct 15), so we can see later who played without it. */
  evalBar: boolean;
  /**
   * XP (Nov 9): the game's id from startSoloGame (the server times it by its own clock), your moves, whether you won or resigned,
   * and whether a test switch was on: the device's word, which can only lower the XP (server/xp.ts).
   */
  game?: string | null;
  moves?: number;
  won?: boolean;
  resigned?: boolean;
  /** Removed for idling (the server answers "No XP: you were removed from the match."). */
  left?: boolean;
  test?: boolean;
  /** A Battle Tower floor: XP and the profile as any boss battle, never the boss quests (Eric, Nov 20; core soloQuestMode). */
  tower?: boolean;
  /** Solo's party (bots beside you, Dec 17): the boss quests' "play", never their win (core soloQuestMode). */
  party?: boolean;
  /** The game, for the server's replay before it pays anything (Dec 3; SoloMatch.soloLog, chess's checkSoloLog). */
  log?: SoloLog;
}): Promise<XpGrant | null> {
  // (A limited guest's game is never sent or kept to send later, Dec 14: nothing of a guest's reaches the server or an account made later.)
  if (!hasAccount()) return null;
  // (A game you finished is never recorded as left (SOLO_ABANDON): its result is kept on the device before it's posted, so a page closed
  // or reloaded mid-post still has it, and taken off only once the server has answered; sent again before your next solo game and at
  // the next load (sendUnsentResult). `keepalive`: the post itself outlives a page that goes.)
  if (r.game) {
    sendOtherFirst(r.game);
    keepUnsent({ user: state.profile!.user.id, result: r, at: Date.now() });
  }
  let answer: { xp?: XpGrant | null };
  try {
    answer = await api<{ xp?: XpGrant | null }>("/api/results", { method: "POST", body: JSON.stringify(r), keepalive: true });
  } catch (e) {
    // (Not important enough to bother the player.)
    if (r.game) answered(r.game, !sendAgain(e));
    return null;
  }
  if (r.game) answered(r.game, true);
  try {
    set({ profile: await readMe() });
  } catch {
    // The profile as it was.
  }
  return answer.xp ?? null;
}

/**
 * A post that may not have reached the server's record, to send again: no answer (offline, the page gone, the site's gate), a server
 * error (any 5xx, 502 "couldn't be read" included) or too many requests (429). Any other answer (a 2xx, a 4xx refusal) is final.
 */
const sendAgain = (e: unknown): boolean => {
  const status = (e as { status?: number } | null)?.status;
  return !status || status === 429 || status >= 500;
};

/**
 * A solo game begins (XP, Nov 9): the server notes when, by its own clock, and its mode (Dec 3: its result must name the same); its id
 * goes back with the result. Null: no account yet.
 */
export async function startSoloGame(body: { xpgame?: number; mode: "classic" | "crowd" | "boss" }): Promise<string | null> {
  if (!hasAccount()) return null;
  // (A start records the open game as left if it's real (SOLO_ABANDON): a finished game's result that couldn't be sent goes first, and
  // if it still can't be, the start names it (`unsent`) so its game is never recorded as left.)
  await sendUnsentResult(true);
  const unsent = unsentGame();
  return (await api<{ game: string | null }>("/api/xp/solo/start", { method: "POST", body: JSON.stringify({ ...body, ...(unsent ? { unsent } : {}) }) })).game;
}

/** What a solo game's loss would record if it's left after SOLO_ABANDON.minMoves (the server checks it: server/xp.ts SoloReal). */
export interface SoloRealFacts {
  mode: "classic" | "crowd" | "boss";
  players: number;
  team: "w" | "b" | null;
  bossId: string | null;
  bossElo: number | null;
  /** How strong the boss plays (Boss alone's Maia, else his rating): fair play's boss results guard weighs a left game's loss with it. */
  bossLevel?: number | null;
}

/**
 * Your SOLO_ABANDON.minMoves-th own move in a solo game: the server is told that it's real (left now, a loss). True once it answered
 * (a refusal too: the game isn't open any more); false: try again at your next move (no answer, a server error, too many requests).
 */
export async function markSoloGameReal(game: string, facts: SoloRealFacts): Promise<boolean> {
  if (!hasAccount()) return true;
  try {
    await api("/api/xp/solo/real", { method: "POST", body: JSON.stringify({ game, ...facts }) });
    return true;
  } catch (e) {
    return !sendAgain(e);
  }
}

/**
 * A tab of this device playing a real solo game (SOLO_ABANDON): the game's id and its last turn, kept on the device so the app's load in
 * another tab doesn't record it as left while it's played (`liveMinutes`). This tab's own game is `liveHere`. Taken off as it ends
 * and as the page goes (a reload: then the load records it as left).
 */
const SOLO_LIVE_KEY = "brc.soloLive";
let liveHere: string | null = null;
let hideWatched = false;
export function keepSoloLive(game: string): void {
  liveHere = game;
  if (!hideWatched && typeof addEventListener === "function") {
    hideWatched = true;
    addEventListener("pagehide", () => void (liveHere && endSoloLive(liveHere)));
  }
  try {
    localStorage.setItem(SOLO_LIVE_KEY, JSON.stringify({ game, at: Date.now() }));
  } catch {
    // No storage: this tab still knows.
  }
}
export function endSoloLive(game: string): void {
  if (liveHere === game) liveHere = null;
  try {
    if ((JSON.parse(localStorage.getItem(SOLO_LIVE_KEY) ?? "null") as { game?: string } | null)?.game === game) localStorage.removeItem(SOLO_LIVE_KEY);
  } catch {
    // No storage.
  }
}
/**
 * This tab no longer plays `game`: another tab took it over (solo-kept.ts SoloKeep's `lost`). Its live note is that tab's now: left on
 * the device (this tab's `pagehide` doesn't take it off).
 */
export function leftSoloLive(game: string): void {
  if (liveHere === game) liveHere = null;
}
/** A real solo game is being played on this device: in this tab, or in another whose last turn was under SOLO_ABANDON.liveMinutes ago. */
export function soloLiveOnDevice(now = Date.now()): boolean {
  if (liveHere) return true;
  try {
    const kept = JSON.parse(localStorage.getItem(SOLO_LIVE_KEY) ?? "null") as { at?: unknown } | null;
    return typeof kept?.at === "number" && now - kept.at < SOLO_ABANDON.liveMinutes * 60_000;
  } catch {
    return false;
  }
}

/**
 * A finished solo game's result not yet answered by the server, with the account it's for: kept as the game was decided, on its way,
 * or it couldn't be sent. `at`: when its post went (one may still be on its way, from this tab, another or a page since gone); none
 * while no post is (kept as the game was decided, or its post failed).
 */
const UNSENT_KEY = "brc.soloUnsent";
type Unsent = { user: string; result: Record<string, unknown>; at?: number };
function keepUnsent(u: Unsent | null): void {
  try {
    if (u) localStorage.setItem(UNSENT_KEY, JSON.stringify(u));
    else localStorage.removeItem(UNSENT_KEY);
  } catch {
    // No storage: the result is lost, as before.
  }
}
/**
 * The post of `game`'s result answered: taken off (`final`: a 2xx or a refusal), or kept with no post on its way (a failure to send
 * again: sendAgain). Unless another game's result has been kept since.
 */
function answered(game: unknown, final: boolean): void {
  const u = unsentResult();
  if (u && u.result.game === game) keepUnsent(final ? null : { user: u.user, result: u.result });
}
function unsentResult(): Unsent | null {
  try {
    const u = JSON.parse(localStorage.getItem(UNSENT_KEY) ?? "null") as Unsent | null;
    return u && typeof u.user === "string" && u.result && typeof u.result === "object" ? u : null;
  } catch {
    return null;
  }
}
/**
 * A real solo game's result the moment it's decided (xp.ts, SOLO_ABANDON), before any end moment plays: kept on the device with no post
 * on its way yet. The result screen's post then takes it over (recordSoloResult); a page gone first has it sent at the next load.
 */
export function keepSoloResult(game: string, result: Record<string, unknown>): void {
  if (!state.profile || !hasAccount()) return;
  sendOtherFirst(game);
  keepUnsent({ user: state.profile.user.id, result: { ...result, game } });
}
/**
 * A new game's result is about to take the one slot: another game's kept there is sent first, else it would be overwritten and that game
 * left with no result at all (the second delta review, N2). Whatever its `at`: by now its post has long had time to land, and a result
 * sent twice is recorded once. Its post starts here, before the slot changes (sendUnsentResult reads it and posts at once), and its
 * answer leaves the new one be (`answered` checks the game).
 */
function sendOtherFirst(game: string): void {
  const other = unsentGame();
  if (other && other !== game) void sendUnsentResult();
}
/** The game of a result still to be sent, which the server then never records as left (`unsent`, server/xp.ts). */
function unsentGame(): string | null {
  const game = unsentResult()?.result.game;
  return typeof game === "string" ? game : null;
}
/** GET /api/me, naming the game of a result still to be sent: a profile read never records it as left (SOLO_ABANDON.staleHours). */
function meUrl(q = new URLSearchParams()): string {
  const unsent = unsentGame();
  if (unsent) q.set("unsent", unsent);
  return `/api/me${q.size ? `?${q}` : ""}`;
}
/** Your profile read again (after a buy, a game's end): thrown, never shown, when the answer has no account in it. */
const readMe = async (q?: URLSearchParams) => having(await api<Profile>(meUrl(q)), "user");
/**
 * Sends a kept result again (`resent`: no time XP for it, as the server's clock ran on after the game: server api.ts); its game's row
 * is then taken off as usual, and a game recorded already writes nothing. Kept again on the same failures as the first post
 * (sendAgain). Another account's (signed out since, a guest merged into an account) is dropped: never sent as this one's.
 * `waitPosted` (the load's and a start's): not while a post of it may still be on its way (`at`, under SOLO_ABANDON.resendAfterMs ago:
 * a re-send overtaking it would take its game, and the game's XP); reads and starts name its game meanwhile (`unsent`). A sign-in or
 * out sends it whatever: the account changes after.
 */
async function sendUnsentResult(waitPosted = false): Promise<void> {
  const u = unsentResult();
  if (!u || !state.profile) return;
  if (u.user !== state.profile.user.id) return keepUnsent(null);
  const now = Date.now();
  if (waitPosted && u.at !== undefined && now - u.at >= 0 && now - u.at < SOLO_ABANDON.resendAfterMs) return;
  keepUnsent({ ...u, at: now });
  try {
    await api("/api/results", { method: "POST", body: JSON.stringify({ ...u.result, resent: true }), keepalive: true });
    answered(u.result.game, true);
  } catch (e) {
    answered(u.result.game, !sendAgain(e));
  }
}

/**
 * Your XP from an online game (its lobby's code), once its room has written it (null until then), and a 50 v 50's or Squads' rank
 * beside it (missing: none, or not written yet).
 */
export async function onlineGameXp(code: string, ago?: number): Promise<{ xp: XpGrant | null; rank?: ModeRankResult }> {
  return api<{ xp: XpGrant | null; rank?: ModeRankResult }>(`/api/xp?game=${encodeURIComponent(code)}${ago === undefined ? "" : `&ago=${ago}`}`);
}

/** The test switch ?xp=<n> (test servers only, since Nov 9: review of #574 M1): sets your XP, then your profile again. */
export async function setTestXp(xp: number): Promise<void> {
  await api("/api/xp/test", { method: "POST", body: JSON.stringify({ xp }) });
  set({ profile: await readMe() });
}

/** A tutorial a new account has been taken into: none of it waits any more. */
export function noteTutorialTaken(part: TutorialPartId): void {
  const p = state.profile;
  if (p) set({ profile: { ...p, tutorialsWaiting: p.tutorialsWaiting?.filter((w) => w !== part) } });
}
/** The tutorials the server says you've finished (tutorial/progress.ts). */
export function noteTutorials(tutorials: TutorialPartId[]): void {
  if (state.profile) set({ profile: { ...state.profile, tutorials } });
}

/** Without the Item Forger's, which the server deals an admin until the Forge is open to players, when they see the game as one. */
const seenQuests = (a: QuestsAnswer): QuestsAnswer => (TRACKERS.enabled || !account().asPlayer ? a : { ...a, quests: a.quests.filter((q) => q.period !== "once") });

/** Your quests (Nov 9, phase 3; the server deals the day's on the day's first read: server/quests.ts). */
export async function fetchQuests(): Promise<QuestsAnswer> {
  return seenQuests(having(await api<QuestsAnswer>("/api/quests"), "quests"));
}

/** Today's free reroll of a daily quest: your quests after it (a refusal throws its message). */
export async function rerollQuestNow(quest: string): Promise<QuestsAnswer> {
  const { quests } = having(await api<{ quests: QuestsAnswer }>("/api/quests/reroll", { method: "POST", body: JSON.stringify({ quest }) }), "quests");
  return having(quests, "quests");
}

/** The test switch ?quests=<kind>[:<progress>[:<drop>]],… (test servers only): your quests set to these (the drop: none | boost | bonus). */
export async function setTestQuests(quests: { kind: string; progress: number; drop?: string }[]): Promise<QuestsAnswer> {
  return api<QuestsAnswer>("/api/quests/test", { method: "POST", body: JSON.stringify({ quests }) });
}

/** The name you play under: your profile's, else this device's, else "Player". */
export function playerName(): string {
  const n = state.profile?.user.name;
  if (n) return n;
  try {
    return localStorage.getItem("brc.name") || "Player";
  } catch {
    return "Player";
  }
}

/** Anyone's profile, as anyone sees it (GET /api/profile/ID): nothing private. See the server's accounts.ts. */
export interface PublicProfile {
  id: string;
  name: string;
  /** Their icon: a drawing (a PNG data URL), an older account's emoji, or the default pawn "♟" (missing from an older server). */
  icon?: string;
  look: ItemLook;
  /** The etchings on what they wear, by slot (Dec 17, scoresheets: only slots with any; missing where they aren't open, or none). */
  etchings?: Partial<Record<ItemSlot, EtchingView[]>>;
  /** Their default pawn color (missing from an older server: white). */
  pawn?: PawnColor;
  joinedAt: number;
  lastSeen: number | null;
  online: boolean;
  /** They hide when they're online (Settings → Friends): `online` false and `lastSeen` null. */
  hidden?: boolean;
  /** Their level (Nov 9: from their XP). Missing from an older server. */
  level?: number;
  rating: number | null;
  topPercent: number | null;
  /** Banned for fair play (the profile says so; nothing else about fair play is shown). */
  banned?: boolean;
  /** Ranked 1 v 1: the rank shown everywhere, the record, the peak, the streak and the recent games (null when banned; missing from an older server). */
  ranked1v1?: RankedSummary | null;
  /** 50 v 50's rank (R2): the rank, counted matches, 1st places and the peak; null when banned or while its rank isn't recorded; missing from an older server. */
  crowdRank?: ModeSummary | null;
  /** Squads' rank, as `crowdRank`. */
  squadsRank?: ModeSummary | null;
  crowd: { games: number; wins: number; avgPlace: number | null; best: number | null; cutsSurvivedPct: number | null; brilliant: number | null };
  boss: { raids: number; bossesBeaten: number; strikesSurvived: number | null; lastStands: number | null; survivedPct: number | null; brilliant: number | null };
  ratingHistory: number[];
  bossesBeaten: number[];
  /**
   * Their best Battle Tower floors won (Dec 4: solo climbs and squad climbs apart; docs/decisions/2026-12-04-tower-squad-climbs.md), each
   * null for none; the whole null when hidden (banned or boss-flagged); missing from an older server.
   */
  towerBests?: { solo: number | null; squad: number | null } | null;
  /** Their longest day streak (Dec 3): 0 for none; missing from an older server. */
  bestStreak?: number | null;
  recent: {
    mode: string;
    online: boolean;
    placement: number;
    players: number;
    team: "w" | "b" | null;
    won: boolean | null;
    survived: boolean | null;
    bestMove: string | null;
    bossElo: number | null;
    bossId?: string | null;
    /** The Hidden Boss's fight: how many of his three forms it beat (3: won); null or missing for every other row and his older ones. */
    formsBeaten?: number | null;
    playedAt: number;
    /** It counted for ranking (false: under 30% real players, solo or practice; null: from before the rule). */
    ranked?: boolean | null;
    /** A 50 v 50's or Squads' rank points (null: none moved, or that mode's rank isn't shown); missing from an older server. */
    rp?: number | null;
  }[];
}

/**
 * Reports a player (a profile's Report button; `match`: the lobby's code when it's made during a match; `line`: the
 * number of their line in the town square's chat, whose words the server reads from its room; `townroom`, `chatroom`: a test's
 * own town and global chat, where the test switches count). Answers with what to tell the reporter ("Thanks, we'll look into
 * it.", or that they already reported them). A chat report's words are never sent: the server reads them from its rooms.
 */
export async function reportPlayer(target: string, reason: string, match?: string, line?: number, townroom?: string, chatroom?: string): Promise<string> {
  const r = await api<{ message?: string }>("/api/report", {
    method: "POST",
    body: JSON.stringify({ target, reason, ...(match ? { match } : {}), ...(line ? { line } : {}), ...(townroom ? { townroom } : {}), ...(chatroom ? { chatroom } : {}) }),
  });
  return fromServer(r.message) ?? t("notices.reported");
}

export async function fetchProfile(id: string): Promise<PublicProfile> {
  // (A guest's own page where sign-in is set up, Dec 14: made here, with nothing asked. A guest has nothing stored to show.)
  if (limitedGuest() && state.profile && id === state.profile.user.id) return guestPublicProfile(state.profile);
  return having(await api<PublicProfile>(`/api/profile/${encodeURIComponent(id)}`), "id");
}

/** A guest's own profile page: the empty one every new account starts with (no games, no rank, level 1), in this device's look. */
function guestPublicProfile(me: Profile): PublicProfile {
  const none = { brilliant: null };
  return {
    id: me.user.id,
    name: me.user.name,
    icon: me.user.icon,
    look: me.locker?.look ?? {},
    pawn: me.user.pawn,
    joinedAt: Date.now(),
    lastSeen: null,
    online: false,
    level: 1,
    rating: null,
    topPercent: null,
    ranked1v1: null,
    crowdRank: null,
    squadsRank: null,
    crowd: { games: 0, wins: 0, avgPlace: null, best: null, cutsSurvivedPct: null, ...none },
    boss: { raids: 0, bossesBeaten: 0, strikesSurvived: null, lastStands: null, survivedPct: null, ...none },
    ratingHistory: [],
    bossesBeaten: [],
    towerBests: null,
    bestStreak: 0,
    recent: [],
  };
}
