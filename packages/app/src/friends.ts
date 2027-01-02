import { t } from "./i18n/index.ts";
import { fromServer } from "./i18n/server-line.ts";
import { deviceNow } from "./device-time.ts";
import { useLayoutEffect, useState } from "preact/hooks";
import { FRIENDS, type Activity, type FriendEntry, type FriendRequestEntry, type FriendsAnswer, type FriendsState, type InviteEntry, type InviteKind, type PlayerSearchEntry } from "@chessroyale/core";
import { account, api, badAnswer, failureOf, isBusy, mustSignInToPlayOnline, onAccountChange, type AccountFailure } from "./account.ts";
import { liveNow, onLive } from "./live.ts";
import { onTradesChange, tradesWaiting } from "./trades.ts";

/**
 * Friends and invites, app side (docs/decisions/2026-10-15-friends-and-invites.md): your friends list as the server keeps it
 * (GET /api/friends), the actions (each answers with the list as it is after it), the toast for a new invite or request, and
 * who's blocked (the chats hide their lines). The list is fetched when your account is known, when the live line says
 * something new arrived for you (`inbox`: no extra polling), and every FRIENDS.refreshMs while a list is on screen.
 */

/** "on": the list is here; "off": switched off for now; "signIn": a guest where signing in is set up. */
export type FriendsStatus = "unknown" | "on" | "off" | "signIn";

let state: FriendsState | null = null;
let status: FriendsStatus = "unknown";
let blockedIds = new Set<string>();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const friendsState = () => state;
export const friendsStatus = () => status;
/** You have a friends list and it hasn't come yet. */
export const friendsLoading = () => !!forAccount && status === "unknown";
/**
 * The list's first load for this account: "waiting" until its answer (none to wait for where a guest must sign in), "failed" when none
 * came (offline, a server error; the list stays as it was), else "done". Settings' `data-settled` waits on it: FriendSettings is
 * greyed until the list is here, so a capture taken before would show it so (e2e/languages.spec.ts on main ffeb4d3c, Dec 19).
 */
export type FriendsLoad = "waiting" | "failed" | "done";
let load: FriendsLoad = "waiting";
export const friendsLoad = () => load;
/** Why the first load failed (its second try too), until a list comes: the friends page says so, with Try again (null: no failure). */
let trouble: AccountFailure | null = null;
export const friendsTrouble = () => trouble;

/** Hears every change to the friends lists (a block among them: the town's chat drops that player's lines). */
export function onFriendsChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

/** Whether you've blocked this account (their chat lines are hidden: global chat, and quick chat in matches). */
export const isBlocked = (uid: string | null | undefined) => !!uid && blockedIds.has(uid);

/** Open invites to you (the server's list, less any that have expired since). */
export const openInvites = (now = Date.now()) => (state?.invites ?? []).filter((i) => i.expiresAt > now);

/** Requests, open invites and trades waiting for you (trades.ts, Dec 16): the badge. */
export const friendsBadge = () => (state?.requests.length ?? 0) + openInvites().length + tradesWaiting();

export type Relation = "self" | "friend" | "sent" | "received" | "blocked" | "none";
export function relationTo(uid: string): Relation {
  if (uid === account().profile?.user.id) return "self";
  if (!state) return "none";
  if (blockedIds.has(uid)) return "blocked";
  if (state.friends.some((f) => f.id === uid)) return "friend";
  if (state.requests.some((r) => r.id === uid)) return "received";
  if (state.sent.some((r) => r.id === uid)) return "sent";
  return "none";
}

// ---------------- The toast: a new invite or friend request ----------------

/**
 * What the toast shows: an invite to a game, a friend request (Eric, Dec 17: one look for both), or your request accepted (Dec 18: the
 * notice the 17th left open). `at` on an accepted one is when this app saw it happen.
 */
export type FriendNotice =
  | { kind: "invite"; inv: InviteEntry }
  | { kind: "request"; req: FriendRequestEntry }
  | { kind: "accepted"; friend: { id: string; name: string; at: number } };

/**
 * The toast: the newest open invite not shown yet, or with none, the newest friend request not shown yet. It waits for a page that can
 * show it (a front-door page: never over a match or the queue), and only once it's on screen does it count as shown and go after
 * FRIENDS.toastMs (FriendToast calls `toastOnScreen`). It stays in the list until it's answered (or expires) either way.
 */
let toast: FriendNotice | null = null;
let toastTimer: ReturnType<typeof setTimeout> | null = null;
/** Invites and requests already shown as a toast (this visit). */
const toasted = new Set<string>();
const inviteKey = (i: InviteEntry) => `${i.from}:${i.at}`;
const requestKey = (r: FriendRequestEntry) => `r:${r.id}:${r.at}`;
const acceptedKey = (a: { id: string; at: number }) => `a:${a.id}:${a.at}`;
export const noticeKey = (n: FriendNotice) => (n.kind === "invite" ? inviteKey(n.inv) : n.kind === "request" ? requestKey(n.req) : acceptedKey(n.friend));
/**
 * Your requests accepted while this app was open (a request you'd sent is now a friend), oldest first. Only this app sees the change
 * happen, so one accepted while it was closed shows only in the list; nothing is stored for it.
 */
let accepted: { id: string; name: string; at: number }[] = [];
const isFriend = (id: string) => (state?.friends ?? []).some((f) => f.id === id);
/** Whether the notice is still open (the invite unexpired and on your list, the request unanswered, the new friend still one). */
const stillOpen = (n: FriendNotice) =>
  n.kind === "invite"
    ? openInvites().some((i) => inviteKey(i) === inviteKey(n.inv))
    : n.kind === "request"
      ? (state?.requests ?? []).some((r) => requestKey(r) === requestKey(n.req))
      : isFriend(n.friend.id);

export const friendToast = () => toast;
/** The toast's invite, if it shows one, or one is waiting for a page that shows it. */
export const inviteToast = () => (toast?.kind === "invite" && toast.inv.expiresAt > deviceNow() ? toast.inv : null);
/** An invite that runs out before any page could show it goes then, as a shown one does in its time (else it held the next notice back). */
let expiry: ReturnType<typeof setTimeout> | null = null;
listeners.add(() => {
  if (expiry) clearTimeout(expiry);
  const n = toast;
  expiry = n?.kind === "invite" && !toastTimer ? setTimeout(() => toast === n && !toastTimer && hideToast(), Math.max(0, n.inv.expiresAt - deviceNow()) + 50) : null;
});

/** The toast is on screen showing `n`: it counts as shown (with any older one of its kind), and goes in FRIENDS.toastMs. */
export function toastOnScreen(n: FriendNotice) {
  if (toasted.has(noticeKey(n))) return;
  if (n.kind === "invite") for (const i of openInvites()) if (i.at <= n.inv.at) toasted.add(inviteKey(i));
  if (n.kind === "request") for (const r of state?.requests ?? []) if (r.at <= n.req.at) toasted.add(requestKey(r));
  if (n.kind === "accepted") for (const a of accepted) if (a.at <= n.friend.at) toasted.add(acceptedKey(a));
  toasted.add(noticeKey(n));
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, FRIENDS.toastMs);
}

/** The toast goes (its time is up, or it was answered): the next notice waiting, if any, takes its place. */
export function hideToast() {
  if (toast) toasted.add(noticeKey(toast));
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = null;
  toast = nextNotice();
  emit();
}

/**
 * The friends page is open: every open invite and request is in its list with its buttons, so none shows as a toast there and each
 * counts as seen (Eric's director, Dec 17: the toast covered the page's search box on a phone).
 */
export function noticesSeen() {
  for (const i of openInvites()) toasted.add(inviteKey(i));
  for (const r of state?.requests ?? []) toasted.add(requestKey(r));
  for (const a of accepted) toasted.add(acceptedKey(a));
  if (!toast) return;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = null;
  toast = null;
  emit();
}

/** The next notice to show: an open invite first (it expires), then a friend request, then a request of yours accepted. */
function nextNotice(): FriendNotice | null {
  const inv = openInvites().find((i) => !toasted.has(inviteKey(i)));
  if (inv) return { kind: "invite", inv };
  const req = (state?.requests ?? []).find((r) => !toasted.has(requestKey(r)));
  if (req) return { kind: "request", req };
  const friend = accepted.find((a) => !toasted.has(acceptedKey(a)) && isFriend(a.id));
  return friend ? { kind: "accepted", friend } : null;
}

function apply(next: FriendsState) {
  // (A request you'd sent that's now a friend: they accepted it. Only from a list this app already had, for this account.)
  if (state) {
    const now = deviceNow();
    for (const r of state.sent) {
      const f = next.friends.find((x) => x.id === r.id);
      if (f && !accepted.some((a) => a.id === f.id && !toasted.has(acceptedKey(a)))) accepted.push({ id: f.id, name: f.name, at: now });
    }
    // (Shown ones go; unshown ones stay while they're still friends.)
    accepted = accepted.filter((a) => !toasted.has(acceptedKey(a)) && next.friends.some((f) => f.id === a.id));
  }
  state = next;
  status = "on";
  blockedIds = new Set(next.blocked.map((b) => b.id));
  // The newest notice not shown yet (the rest wait in the list); the one on screen stays while it's open, but a new invite takes a
  // request's or an accepted one's place at once (an invite expires; the others are on the friends page).
  const newInvite = openInvites().some((i) => !toasted.has(inviteKey(i)));
  const showing = toast && toastTimer && stillOpen(toast) && !(toast.kind !== "invite" && newInvite);
  if (!showing) {
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = null;
    toast = nextNotice();
  }
  emit();
}

/** An answer that's none of the three is a failure like the server's own, never "sign in". */
function known(a: FriendsAnswer): FriendsAnswer {
  if ("state" in a || "off" in a || "signIn" in a) return a;
  throw badAnswer();
}

function takeAnswer(a: FriendsAnswer) {
  if ("state" in a) {
    // (The invites' ends on this device's clock: on a phone set 10 minutes ahead no invite ever showed, Dec 24.)
    const ahead = a.now === undefined ? 0 : deviceNow() - a.now;
    return apply(ahead ? { ...a.state, invites: a.state.invites.map((i) => ({ ...i, expiresAt: i.expiresAt + ahead })) } : a.state);
  }
  state = null;
  blockedIds = new Set();
  status = "off" in a ? "off" : "signIn";
  emit();
}

// ---------------- Loading ----------------

let forAccount: string | null = null;
let inFlight = false;
let again = false;
/** When the list last came back (a list opening again soon after doesn't fetch it again). */
let loadedAt = 0;
/**
 * Actions sent (a setting saved, a request answered): a list asked for before one of them may come back after its answer, older
 * than it, so it's dropped and asked for again (Dec 17: Settings' "No one" turned back to "Everyone" by a load that was already out).
 */
let acted = 0;

/**
 * Fetches the list now (once at a time: a call while one is out asks again when it's back). The account's first list is asked for a
 * second time after a moment when the first try fails on the way (no answer, or the server's own error), as the profile is: one dropped
 * request left the friends page on "Loading…" for good (e2e/friends.spec.ts on main 910c4be8, Dec 21).
 */
export async function loadFriends(): Promise<void> {
  if (!forAccount) return;
  if (inFlight) {
    again = true;
    return;
  }
  inFlight = true;
  const asked = forAccount;
  const since = acted;
  try {
    const ask = () => api<FriendsAnswer>("/api/friends").then(known);
    const answer = await ask().catch(async (e: { status?: number }) => {
      // (Busy servers were already asked a few times, spaced out, by `api`: never again right after.)
      if (status !== "unknown" || isBusy(e) || (e.status !== undefined && e.status < 500)) throw e;
      await new Promise((r) => setTimeout(r, FIRST_RETRY_MS));
      return ask();
    });
    if (since !== acted) again = true;
    else if (asked === forAccount) {
      load = "done";
      trouble = null;
      takeAnswer(answer);
      loadedAt = deviceNow();
    }
  } catch (e) {
    // Offline, no server (local dev), or the server's error: the list stays as it was.
    if (since !== acted) again = true;
    else if (asked === forAccount) failedLoad(e);
  } finally {
    inFlight = false;
    if (again) {
      again = false;
      void loadFriends();
    }
  }
}
const FIRST_RETRY_MS = 400;

/** A load that brought no list: with none here yet, why (a later one's failure keeps the list it had). */
function failedLoad(e: unknown) {
  if (status !== "unknown") return;
  load = "failed";
  trouble = failureOf(e);
  emit();
}

/** A list on screen, refreshed: who's online in it, or the whole list where its load failed. */
function refresh() {
  if (status === "on") void refreshOnline();
  else if (trouble) void loadFriends();
}

/**
 * Who's online among your friends, into the list (its refresh while it's on screen: lighter than the whole list). Skipped while the whole
 * list is on its way, but for a tap that needs to know now (Visit): that one may have been asked before your friend moved on.
 */
async function refreshOnline(tapped = false): Promise<void> {
  // (Nobody to ask about: no friends, or all of them hide it.)
  if (!state || (inFlight && !tapped) || !state.friends.some((f) => !f.hidden)) return;
  try {
    const res = await fetch("/api/friends/online", { credentials: "same-origin" });
    const body = res.ok ? ((await res.json()) as { online?: Record<string, { online: boolean; busy: boolean; doing?: Activity; at?: TownSquare }> }) : null;
    if (!body?.online || !state) return;
    const live = body.online;
    const now = deviceNow();
    const friends = state.friends.map(({ doing: _was, at: _at, ...f }) => {
      // (What they're doing is the latest answer's alone: none in it, none now.)
      const next = { ...f, ...(live[f.id] ?? { online: false, busy: false }) };
      // (Online at the last look and not now: they left about now, which beats D1's last-seen from the list's load.)
      if (f.online && !next.online && !f.hidden) next.lastSeen = now;
      return next;
    });
    const rank = (f: { online: boolean; busy: boolean }) => (f.online ? (f.busy ? 1 : 0) : 2);
    // (The server's order: online, then in a match, then the rest, each by name.)
    friends.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, "en", { sensitivity: "base" }));
    state = { ...state, friends };
    loadedAt = deviceNow();
    emit();
  } catch {
    // Offline: as it was.
  }
}

/** A new account on this device (or signed in or out): a fresh list. */
function syncAccount() {
  const { config, profile } = account();
  const key = config?.accounts && profile ? `${profile.user.id}:${profile.user.signedIn}` : null;
  if (key === forAccount) return;
  forAccount = key;
  state = null;
  blockedIds = new Set();
  toast = null;
  accepted = [];
  status = key && mustSignInToPlayOnline() ? "signIn" : "unknown";
  load = key && status === "signIn" ? "done" : "waiting";
  trouble = null;
  emit();
  if (key && status === "unknown") void loadFriends();
}
onAccountChange(syncAccount);
syncAccount();
// (A trade waiting for you counts in the badge: every list on screen draws again when your trades change.)
onTradesChange(emit);

/** The live line's `inbox` grew: something new for you (a request, an invite, a request accepted). */
let lastInbox = 0;
onLive(() => {
  const n = liveNow()?.inbox;
  if (!n || n <= lastInbox) return;
  lastInbox = n;
  if (status === "on" || status === "unknown") void loadFriends();
});

// ---------------- Actions ----------------

async function act(action: string, body: object): Promise<void> {
  acted++;
  takeAnswer(known(await api<FriendsAnswer>(`/api/friends/${action}`, { method: "POST", body: JSON.stringify(body) })));
}

export const addFriend = (id: string) => act("request", { id });
export const answerFriend = (id: string, accept: boolean) => act("answer", { id, accept });
export const cancelFriendRequest = (id: string) => act("cancel", { id });
export const removeFriend = (id: string) => act("remove", { id });
export const blockPlayer = (id: string) => act("block", { id });
export const unblockPlayer = (id: string) => act("unblock", { id });
export const saveFriendSettings = (patch: { invites?: FriendsState["settings"]["invites"]; showOnline?: boolean; dnd?: boolean }) => act("settings", patch);
/** Declines an invite to you, or takes one you `joined` off your list (and the toast). */
export function dismissInvite(inv: InviteEntry, joined = false) {
  if (toast?.kind === "invite" && inviteKey(toast.inv) === inviteKey(inv)) hideToast();
  return act("dismiss", { id: inv.from, ...(joined ? { joined } : {}) });
}

// ---------------- Finding players by name ----------------

/** What the friends page's search box last held (kept while a profile opened from it is on screen, so Back finds it as it was). */
let searchKept = "";
export const keptSearch = () => searchKept;
export const keepSearch = (q: string) => void (searchKept = q);

/**
 * Players whose name starts with `q` (GET /api/friends/search: public fields only, at most FRIENDS.searchMax). Throws with the
 * server's line when it refuses (too many searches, signed out, friends off).
 */
export async function findPlayers(q: string, signal?: AbortSignal): Promise<PlayerSearchEntry[]> {
  const body = await api<{ players?: PlayerSearchEntry[]; off?: true; signIn?: true }>(`/api/friends/search?q=${encodeURIComponent(q)}`, { signal });
  if (body.players) return body.players;
  throw new Error(t(body.signIn ? "friends.findSignIn" : "friends.searchOff"));
}

// ---------------- Inviting, and joining an invite ----------------

export interface InviteTarget {
  kind: InviteKind;
  code: string;
}

/** What the app (App.tsx) can do about invites: the game you're in, making one, and joining someone's. */
export interface InviteHost {
  /** Your game others can be invited to right now (a private lobby still waiting, or your Squads party), or null. */
  target(): InviteTarget | null;
  /** Whether a game can be made to invite into (at the front door, not in a match). */
  canCreate(): boolean;
  /** Makes one in the home screen's mode (a private lobby, or with Squads picked a party) and goes there. "stayed": you were in
   * Chess Town and chose Stay at "Leave Chess Town?", so nothing is made. */
  create(): Promise<InviteTarget | null | "stayed">;
  /** Joins an invite's lobby, party or game (`from`: who sent it); `taken` once it goes (in Chess Town only after "Leave": Stay keeps the invite). */
  join(kind: InviteKind, code: string, taken: () => void, from: string): void;
  /** Whether you're free to go to a friend in Chess Town (no game, search or party, not in the dungeon). */
  canVisit(): boolean;
  /** Into Chess Town beside the friend on this square. */
  visit(at: TownSquare): void;
}
/** A square of Chess Town. */
type TownSquare = { c: number; r: number };
let host: InviteHost | null = null;
export function setInviteHost(h: InviteHost | null) {
  host = h;
}

/** Whether you can invite someone now, and to what: your game, a new one, or nothing (in a match). */
export function inviteMode(): "game" | "new" | null {
  if (!host || status !== "on") return null;
  if (host.target()) return "game";
  return host.canCreate() ? "new" : null;
}

/** Whether Visit takes you to this friend now: they're in Chess Town, and you're free to go (at the front door or in the town). */
export const canVisit = (f: FriendEntry): boolean => !!host?.canVisit() && f.online && f.doing === "town";

/** To a friend in Chess Town (Eric, Jan 1: "you should be able to go to the town they're in"): where they are now, asked as you tap. */
export async function visitFriend(uid: string): Promise<void> {
  await refreshOnline(true);
  const f = state?.friends.find((x) => x.id === uid);
  if (!f?.at) throw new Error(t("friends.leftTown", { name: f?.name ?? "" }));
  if (host?.canVisit()) host.visit(f.at);
}

/** Invites a player to your game, making one first at the front door. Null: you stayed in Chess Town, and nothing was sent. */
export async function invitePlayer(uid: string): Promise<InviteTarget | null> {
  if (!host) throw new Error(t("friends.invitesOff"));
  let game = host.target();
  if (!game && host.canCreate()) {
    // (Whether they'd take it, before making a lobby or party for them.)
    await act("invite", { id: uid, check: true });
    const made = await host.create();
    if (made === "stayed") return null;
    game = made;
  }
  if (!game) throw new Error(t("friends.inMatch"));
  await act("invite", { id: uid, kind: game.kind, code: game.code });
  return game;
}

/** Joins an invite (its lobby or party), and takes it off your list. */
export function joinInvite(inv: InviteEntry) {
  host?.join(
    inv.kind,
    inv.code,
    () => {
      hideToast();
      // (An Auto chess game's queue takes the invite itself, once the two are in: dismissing it here would decline it.)
      if (inv.kind !== "autochess") return void dismissInvite(inv, true).catch(() => undefined);
      if (state) state = { ...state, invites: state.invites.filter((i) => i !== inv) };
      emit();
    },
    inv.name,
  );
}

// ---------------- For screens ----------------

let watchers = 0;
let refreshTimer: ReturnType<typeof setInterval> | null = null;

/**
 * The friends list for a screen: rerenders on every change. `watch`: the list is on screen, so who's online in it
 * refreshes every FRIENDS.refreshMs while the tab is visible (anything else new comes with the live line's `inbox`).
 */
export function useFriends(watch = false): { state: FriendsState | null; status: FriendsStatus } {
  const [, set] = useState(0);
  // (A layout effect, so it listens from the moment the screen is drawn. `useEffect` runs after the paint, and a list that came in between
  // was never drawn: the friends page stayed on "Loading…" with the list here, Dec 23.)
  useLayoutEffect(() => {
    const fn = () => set((n) => n + 1);
    listeners.add(fn);
    if (watch) {
      watchers++;
      // (The computer's live panel mounts with every front-door page: a list fresher than 15 s will do.)
      if (deviceNow() - loadedAt > 15_000) refresh();
      refreshTimer ??= setInterval(() => {
        if (watchers > 0 && document.visibilityState !== "hidden") refresh();
      }, FRIENDS.refreshMs);
    }
    return () => {
      listeners.delete(fn);
      if (watch && --watchers === 0 && refreshTimer) {
        clearInterval(refreshTimer);
        refreshTimer = null;
      }
    };
  }, [watch]);
  return { state, status };
}
