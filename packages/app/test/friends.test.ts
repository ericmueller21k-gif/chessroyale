import { describe, expect, it, vi } from "vitest";
import { CAPACITY, ACTIVITIES, ACTIVITY_LINES, FRIENDS, type Activity, type FriendsState } from "@chessroyale/core";
import type { NetChatLine } from "@chessroyale/chess";
import { loadAccount } from "../src/account.ts";
import { friendToast, onFriendsChange, friendsTrouble, friendsBadge, friendsState, friendsStatus, saveFriendSettings, hideToast, inviteMode, invitePlayer, inviteToast, isBlocked, joinInvite, loadFriends, openInvites, relationTo, setInviteHost, visitFriend, toastOnScreen } from "../src/friends.ts";
import { GlobalChatStore } from "../src/global-chat.ts";
import { MatchChat } from "../src/chat.ts";

vi.mock("../src/sound.ts", () => ({ play: vi.fn() }));

const NOW = Date.now();
const friend = (id: string, name: string, online = true) => ({ id, name, since: NOW - 1000, online, busy: false, hidden: false, doing: undefined as Activity | undefined });
let friends: FriendsState = {
  friends: [friend("f1", "Fay"), friend("f2", "Gus", false)],
  requests: [{ id: "r1", name: "Rae", at: NOW - 500 }],
  sent: [{ id: "s1", name: "Sol", at: NOW - 400 }],
  invites: [
    { from: "f1", name: "Fay", kind: "crowd", code: "ABCDE", at: NOW - 100, expiresAt: NOW + FRIENDS.inviteMinutes * 60_000 },
    { from: "f2", name: "Gus", kind: "squads", code: "PQRST", at: NOW - 20 * 60_000, expiresAt: NOW - 1 },
  ],
  blocked: [{ id: "x1", name: "Xan" }],
  settings: { invites: "everyone", showOnline: true },
};
const posted: { path: string; body: Record<string, unknown> }[] = [];
/** "invite" answers: refused (they take no invites) or fine. */
let refuseInvites = false;
/** Holds the next list load until released, answering with the list as it was when asked (a slow load still out). */
let holdLoad: Promise<void> | null = null;
/** The account /api/me answers with, and how many of the next list loads fail with the server's error. */
let meId = "me";
let failLoads = 0;
/** The servers' "busy" for every list load, and how many were asked. */
let busyLoads = false;
let busyAsks = 0;
/** Who's online now, as the light refresh is told (what the list said may be older). */
let online: Record<string, { online: boolean; busy: boolean; doing?: Activity; at?: { c: number; r: number } }> = {};
/** The server's time in its next answers (none: an older server's, which sends none). */
let serverNow: number | undefined;
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
  const path = String(url);
  if (init?.method === "POST") posted.push({ path, body: JSON.parse(String(init.body ?? "{}")) });
  if (path === "/api/auth/config") return json({ accounts: true, google: false, email: false });
  if (path.startsWith("/api/me")) return json({ user: { id: meId, name: "Me", icon: "♟", signedIn: false, email: null, google: false }, stats: {}, rating: null, recent: [] });
  if (path === "/api/friends/invite" && refuseInvites) return json({ message: "This player isn't taking invites right now." }, 403);
  if (path === "/api/friends/settings") friends = { ...friends, settings: { ...friends.settings, ...(JSON.parse(String(init?.body)) as object) } };
  if (path === "/api/friends/online") return json({ online });
  if (path === "/api/friends" && busyLoads) {
    busyAsks++;
    return json({ busy: true, message: "Servers are busy. Try again in a moment." }, 503);
  }
  if (path === "/api/friends" && failLoads > 0) {
    failLoads--;
    return json({ message: "down" }, 500);
  }
  if (path === "/api/friends" && holdLoad) {
    const was = friends;
    const wait = holdLoad;
    holdLoad = null;
    await wait;
    return json({ state: was });
  }
  return json({ state: friends, ...(serverNow === undefined ? {} : { now: serverNow }) });
});

describe("friends in the app", () => {
  it("loads with your account: where you stand with each player, the badge, who's blocked, the new invite's toast", async () => {
    await loadAccount();
    await vi.waitFor(() => expect(friendsStatus()).toBe("on"));
    expect(["me", "f1", "r1", "s1", "x1", "zz"].map(relationTo)).toEqual(["self", "friend", "received", "sent", "blocked", "none"]);
    expect([isBlocked("x1"), isBlocked("f1"), isBlocked(undefined)]).toEqual([true, false, false]);
    // One request and one open invite (the other has expired).
    expect(openInvites().map((i) => i.from)).toEqual(["f1"]);
    expect(friendsBadge()).toBe(2);
    expect(inviteToast()?.from).toBe("f1");
    // Shown once: a refresh doesn't bring it back after it's gone; a new invite does.
    hideToast();
    await loadFriends();
    expect(inviteToast()).toBeNull();
    friends = { ...friends, invites: [{ ...friends.invites[0]!, at: NOW }, ...friends.invites] };
    await loadFriends();
    expect(inviteToast()?.at).toBe(NOW);
    // It waits for a page that can show it (in a match or the queue none can): no clock runs until it's on screen...
    vi.useFakeTimers();
    vi.advanceTimersByTime(3 * FRIENDS.toastMs);
    expect(inviteToast()?.at).toBe(NOW);
    // ...then it goes after FRIENDS.toastMs.
    toastOnScreen(friendToast()!);
    vi.advanceTimersByTime(FRIENDS.toastMs - 1);
    expect(inviteToast()?.at).toBe(NOW);
    vi.advanceTimersByTime(1);
    expect(inviteToast()).toBeNull();
    // The friend request waiting takes its place in the same toast (Eric, Dec 17: one look for both), with the same clock.
    expect(friendToast()).toEqual({ kind: "request", req: friends.requests[0] });
    toastOnScreen(friendToast()!);
    // A new invite takes a showing request's place at once (an invite expires; the request stays in the list).
    friends = { ...friends, invites: [{ ...friends.invites[0]!, at: NOW + 1 }, ...friends.invites] };
    await loadFriends();
    expect(inviteToast()?.at).toBe(NOW + 1);
    toastOnScreen(friendToast()!);
    vi.advanceTimersByTime(FRIENDS.toastMs);
    expect(friendToast()).toBeNull();
    vi.useRealTimers();
  });

  it("an invite that runs out before any page could show it goes by itself, and whoever listens is told (Dec 23)", async () => {
    await vi.waitFor(() => expect(friendsStatus()).toBe("on"));
    vi.useFakeTimers();
    const was = friends.invites;
    const inv = { ...was[0]!, at: Date.now() + 2, expiresAt: Date.now() + 60_000 };
    friends = { ...friends, invites: [inv] };
    await loadFriends();
    expect(inviteToast()?.at).toBe(inv.at);
    const told = vi.fn(() => inviteToast());
    const off = onFriendsChange(told);
    vi.advanceTimersByTime(59_000);
    expect(told).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1100);
    expect(told).toHaveLastReturnedWith(null);
    expect(friendToast()).toBeNull();
    off();
    friends = { ...friends, invites: was };
    vi.useRealTimers();
  });

  it("a phone's clock set ahead or behind: an invite still shows, for the minutes it has left (Dec 24)", async () => {
    await vi.waitFor(() => expect(friendsStatus()).toBe("on"));
    const was = friends.invites;
    const M = 60_000;
    for (const [i, off] of [2 * 60 * M, -2 * 60 * M].entries()) {
      // (The server's own time is `off` behind this device's.)
      serverNow = Date.now() - off;
      friends = { ...friends, invites: [{ ...was[0]!, at: serverNow + i, expiresAt: serverNow + 9 * M }] };
      await loadFriends();
      expect(openInvites().length).toBe(1);
      expect(Math.abs(openInvites()[0]!.expiresAt - Date.now() - 9 * M)).toBeLessThan(M / 10);
      expect(openInvites(Date.now() + 9 * M + 1000)).toEqual([]);
      hideToast();
    }
    serverNow = undefined;
    friends = { ...friends, invites: was };
    await loadFriends();
  });

  it("a list load already out when a setting is saved doesn't turn the setting back (Dec 17, friends.spec's 'No one')", async () => {
    await vi.waitFor(() => expect(friendsStatus()).toBe("on"));
    let release!: () => void;
    holdLoad = new Promise<void>((r) => (release = r));
    const load = loadFriends();
    await saveFriendSettings({ invites: "none" });
    expect(friendsState()?.settings.invites).toBe("none");
    release();
    await load;
    await vi.waitFor(() => expect(friendsState()?.settings.invites).toBe("none"));
    await saveFriendSettings({ invites: "everyone" });
  });

  it("your request accepted shows in the same toast, after any invite or request, once; a list with them already friends shows none (Dec 18)", async () => {
    await vi.waitFor(() => expect(friendsStatus()).toBe("on"));
    // (Nothing else waiting: the earlier tests' invites and request were shown.)
    expect(friendToast()).toBeNull();
    // Sol accepts: the next list has Sol among the friends and no longer in sent.
    const sol = friends.sent[0]!;
    friends = { ...friends, sent: [], friends: [...friends.friends, friend(sol.id, "Sol")] };
    await loadFriends();
    const n = friendToast();
    expect(n?.kind === "accepted" && n.friend).toMatchObject({ id: "s1", name: "Sol" });
    vi.useFakeTimers();
    toastOnScreen(n!);
    vi.advanceTimersByTime(FRIENDS.toastMs);
    expect(friendToast()).toBeNull();
    vi.useRealTimers();
    // Shown once: the next load doesn't bring it back, and a friend who was never your sent request shows none.
    friends = { ...friends, friends: [...friends.friends, friend("n1", "Neo")] };
    await loadFriends();
    expect(friendToast()).toBeNull();
    // An invite comes first: it takes an accepted one's place at once, and the accepted one waits behind it.
    friends = { ...friends, sent: [{ id: "s2", name: "Tam", at: NOW }] };
    await loadFriends();
    friends = { ...friends, sent: [], friends: [...friends.friends, friend("s2", "Tam")] };
    await loadFriends();
    expect(friendToast()?.kind).toBe("accepted");
    toastOnScreen(friendToast()!);
    friends = { ...friends, invites: [{ ...friends.invites[0]!, at: NOW + 5 }, ...friends.invites] };
    await loadFriends();
    expect(inviteToast()?.at).toBe(NOW + 5);
    hideToast();
    // (Tam's was already on screen, so it counts as shown and doesn't come back.)
    expect(friendToast()).toBeNull();
    // Unfriended before it showed: it never shows.
    friends = { ...friends, sent: [{ id: "s3", name: "Uma", at: NOW }] };
    await loadFriends();
    friends = { ...friends, sent: [], friends: [...friends.friends, friend("s3", "Uma")] };
    friends = { ...friends, invites: [{ ...friends.invites[0]!, at: NOW + 6 }, ...friends.invites] };
    await loadFriends();
    expect(friendToast()?.kind).toBe("invite");
    friends = { ...friends, friends: friends.friends.filter((f) => f.id !== "s3") };
    await loadFriends();
    hideToast();
    expect(friendToast()).toBeNull();
  });

  it("hides a blocked account's lines: the global chat by account, quick chat in a match by the seat's account", () => {
    const g = new GlobalChatStore();
    const at = NOW;
    g.take({ n: 2, lines: [{ n: 1, at, from: "x1", name: "Xan", rating: null, icon: "♟", say: "gg" }, { n: 2, at, from: "f1", name: "Fay", rating: null, icon: "♟", say: "gg" }] });
    expect(g.lines().map((l) => l.from)).toEqual(["f1"]);
    const seats: Record<string, string> = { p2: "x1", p3: "f1" };
    const chat = new MatchChat({ code: () => "ABCDE", me: () => "p1", send: () => undefined, emit: () => undefined, local: (t) => t, teams: () => false, picks: () => null, uidOf: (id) => seats[id] });
    const line = (n: number, from: string): NetChatLine => ({ n, from, say: "gg", to: "all", team: null, at: Date.now() - 10 });
    chat.onLog([line(1, "p2"), line(2, "p3"), line(3, "bot1")], []);
    expect(chat.lines().map((l) => l.from)).toEqual(["p3", "bot1"]);
    expect([chat.hidden("p2"), chat.isMuted("p2")]).toEqual([true, false]);
  });

  it("inviting from the front door asks first, then makes a game and invites into it; joining an invite takes it off the list", async () => {
    const made: string[] = [];
    const joined: string[] = [];
    let target: { kind: "crowd"; code: string } | null = null;
    setInviteHost({
      target: () => target,
      canCreate: () => true,
      create: async () => {
        made.push("lobby");
        target = { kind: "crowd", code: "LOBBY" };
        return target;
      },
      join: (kind, code, taken) => {
        joined.push(`${kind}:${code}`);
        taken();
      },
    });
    expect(inviteMode()).toBe("new");
    // Refused: no game is made for it.
    refuseInvites = true;
    posted.length = 0;
    await expect(invitePlayer("f2")).rejects.toThrow("isn't taking invites");
    expect(made).toEqual([]);
    expect(posted.map((p) => p.body)).toEqual([{ id: "f2", check: true }]);
    // Fine: ask, make the lobby, invite into it. Then the next invite goes straight into it.
    refuseInvites = false;
    posted.length = 0;
    expect(await invitePlayer("f2")).toEqual({ kind: "crowd", code: "LOBBY" });
    expect(made).toEqual(["lobby"]);
    expect(posted.map((p) => p.body)).toEqual([{ id: "f2", check: true }, { id: "f2", kind: "crowd", code: "LOBBY" }]);
    expect(inviteMode()).toBe("game");
    posted.length = 0;
    await invitePlayer("f1");
    expect(posted.map((p) => p.body)).toEqual([{ id: "f1", kind: "crowd", code: "LOBBY" }]);
    // Join: the host goes there, and the invite is dismissed.
    posted.length = 0;
    joinInvite(friends.invites[0]!);
    expect(joined).toEqual(["crowd:ABCDE"]);
    await vi.waitFor(() => expect(posted).toEqual([{ path: "/api/friends/dismiss", body: { id: "f1", joined: true } }]));
    expect(inviteToast()).toBeNull();
  });

  it("Visit asks where your friend is as you tap, a list load on its way or not (Jan 2): gone home since, it says so and you stay", async () => {
    const was = friends;
    const visited: unknown[] = [];
    setInviteHost({ target: () => null, canCreate: () => false, canVisit: () => true, visit: (at: unknown) => void visited.push(at) } as unknown as Parameters<typeof setInviteHost>[0]);
    friends = { ...friends, friends: [{ ...friend("f1", "Fay"), doing: "town", at: { c: 3, r: 4 } } as FriendsState["friends"][number], friend("f2", "Gus", false)] };
    await loadFriends();
    // (The list asked for while Fay was still in the town, its answer slow.)
    let release = () => {};
    holdLoad = new Promise<void>((r) => (release = r));
    const slow = loadFriends();
    online = { f1: { online: true, busy: false, doing: "home" } };
    await expect(visitFriend("f1")).rejects.toThrow("Fay isn't in Chess Town anymore.");
    expect(visited).toEqual([]);
    online = { f1: { online: true, busy: false, doing: "town", at: { c: 9, r: 8 } } };
    await visitFriend("f1");
    expect(visited).toEqual([{ c: 9, r: 8 }]);
    release();
    await slow;
    friends = was;
    await loadFriends();
    setInviteHost(null);
  });

  it("in Chess Town, Stay at 'Leave Chess Town?' (Eric, Nov 13): an invite's Join keeps the invite; a Challenge makes nothing and sends nothing", async () => {
    const asked: string[] = [];
    setInviteHost({
      target: () => null,
      canCreate: () => true,
      create: async () => "stayed",
      // (The town's question, answered Stay: the host never goes, so never calls taken.)
      join: (kind, code) => void asked.push(`${kind}:${code}`),
    });
    refuseInvites = false;
    posted.length = 0;
    expect(await invitePlayer("f2")).toBeNull();
    expect(posted.map((p) => p.body)).toEqual([{ id: "f2", check: true }]);
    posted.length = 0;
    const inv = openInvites()[0]!;
    joinInvite(inv);
    expect(asked).toEqual([`${inv.kind}:${inv.code}`]);
    await new Promise((ok) => setTimeout(ok, 20));
    expect(posted).toEqual([]);
    expect(openInvites().map((i) => i.from)).toContain(inv.from);
  });
});

describe("an account's first list failing (Dec 21: the friends page stayed on \"Loading…\" for good, friends.spec on main 910c4be8)", () => {
  it("one failed request is asked again by itself", async () => {
    meId = "me2";
    failLoads = 1;
    await loadAccount();
    await vi.waitFor(() => expect(friendsStatus()).toBe("on"));
    expect([failLoads, friendsTrouble()]).toEqual([0, null]);
  });
  it("both tries failed: it says why, and the next load (Try again's) brings the list; a later failure keeps it", async () => {
    meId = "me3";
    failLoads = 2;
    await loadAccount();
    await vi.waitFor(() => expect(friendsTrouble()).toBe("server"));
    expect([friendsStatus(), friendsState()]).toEqual(["unknown", null]);
    await loadFriends();
    expect([friendsStatus(), friendsTrouble()]).toEqual(["on", null]);
    failLoads = 1;
    await loadFriends();
    expect([friendsStatus(), friendsTrouble(), failLoads]).toEqual(["on", null, 0]);
    expect(friendsState()?.friends.length).toBeGreaterThan(0);
  });
  it("busy servers are asked the usual few times, spaced out, and not all over again right after", async () => {
    const retry = CAPACITY.overload.retry as { firstMs: number };
    const was = retry.firstMs;
    retry.firstMs = 5;
    meId = "me4";
    busyLoads = true;
    await loadAccount();
    await vi.waitFor(() => expect(friendsTrouble()).toBe("server"));
    await new Promise((r) => setTimeout(r, 600));
    expect(busyAsks).toBe(CAPACITY.overload.retry.tries);
    busyLoads = false;
    retry.firstMs = was;
    await loadFriends();
    expect(friendsStatus()).toBe("on");
  });
});

describe("a friends button with no server (Dec 24)", () => {
  it("says so in our words, never the browser's, and an answer that isn't ours never reads as signed out", async () => {
    const { addFriend, findPlayers, friendsStatus } = await import("../src/friends.ts");
    const real = globalThis.fetch;
    const status = friendsStatus();
    try {
      vi.stubGlobal("fetch", async () => Promise.reject(new TypeError("Failed to fetch")));
      await expect(addFriend("p1")).rejects.toThrow("HunChess didn't answer. Check your connection and try again.");
      await expect(findPlayers("ann")).rejects.toThrow("HunChess didn't answer. Check your connection and try again.");
      vi.stubGlobal("fetch", async () => new Response("<h1>Error</h1>", { status: 500 }));
      await expect(findPlayers("ann")).rejects.toThrow(/^Something went wrong\.$/);
      vi.stubGlobal("fetch", async () => json({}));
      await expect(addFriend("p1")).rejects.toThrow("Something went wrong");
      expect(friendsStatus()).toBe(status);
    } finally {
      vi.stubGlobal("fetch", real);
    }
  });
});

describe("the friends overlay's words (Nov 9)", async () => {
  const { friendStatus } = await import("../src/components/Friends.tsx");
  const f = (o: Partial<ReturnType<typeof friend>> & { lastSeen?: number | null }) => ({ ...friend("f9", "Ivy"), ...o });
  it("a friend's line: online, in a match, last online when (the profile's words), offline without a time, hidden", () => {
    expect(friendStatus(f({}), NOW)).toBe("Online");
    expect(friendStatus(f({ busy: true }), NOW)).toBe("In a match");
    expect(friendStatus(f({ online: false, lastSeen: NOW - 2 * 3_600_000 }), NOW)).toBe("Last online 2h ago");
    expect(friendStatus(f({ online: false, lastSeen: NOW - 5 * 60_000 }), NOW)).toBe("Last online 5m ago");
    expect(friendStatus(f({ online: false, lastSeen: null }), NOW)).toBe("Offline");
    expect(friendStatus(f({ online: false }), NOW)).toBe("Offline");
    expect(friendStatus(f({ online: false, hidden: true, lastSeen: null }), NOW)).toBe("Online status hidden");
  });
  it("online, what they're doing (the friends page, Eric, Nov 11): each activity's line; offline or hidden, never", () => {
    expect(friendStatus(f({ doing: "town" }), NOW)).toBe("In Chess Town");
    expect(friendStatus(f({ doing: "crowd", busy: true }), NOW)).toBe("In a 50 v 50");
    expect(friendStatus(f({ doing: "boss", busy: true }), NOW)).toBe("In a boss battle");
    expect(friendStatus(f({ doing: "queue" }), NOW)).toBe("In a queue");
    expect(friendStatus(f({ doing: "home" }), NOW)).toBe("On the home screen");
    for (const a of ACTIVITIES) expect(friendStatus(f({ doing: a }), NOW)).toBe(ACTIVITY_LINES[a]);
    expect(friendStatus(f({ online: false, doing: "town", lastSeen: NOW - 60_000 }), NOW)).toBe("Last online 1m ago");
    expect(friendStatus(f({ hidden: true, doing: "town" }), NOW)).toBe("Online status hidden");
  });
  it("the page's groups: Online is online and showing it; Offline the rest, hiding it included", async () => {
    const { friendGroups } = await import("../src/screens/Friends.tsx");
    const g = friendGroups([f({ id: "a" }), f({ id: "b", online: false }), f({ id: "c", online: false, hidden: true }), f({ id: "d", busy: true, doing: "crowd" })]);
    expect(g.online.map((x) => x.id)).toEqual(["a", "d"]);
    expect(g.offline.map((x) => x.id)).toEqual(["b", "c"]);
  });
});
