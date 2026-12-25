import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WEEKLY_CUP, type CupList, type CupSummary } from "@chessroyale/core";
import { loadAccount } from "../src/account.ts";
import { EVENTS_QUIET_KEY, clockTime, currentEvent, eventsTrouble, fetchEventPage, markPopSeen, nextAsk, popDue, pullNow, refreshEvents, roundStartLine, unseenEvent, yourLiveGame } from "../src/events.ts";

/**
 * The Weekly Cup's pop-up (Eric, Dec 3; docs/areas/events.md): it opens by itself once per event's week, on a signed-in account's
 * first home visit once sign-up is open, and never again on this device for that account and event (Dec 17: nor once you've tapped it
 * open), at most once a week; never for a guest, an account already in, a paused week, or with the tests' switch on.
 */

const store = new Map<string, string>();
let signedIn = true;
let uid = "u1";

beforeEach(async () => {
  store.clear();
  signedIn = true;
  uid = "u1";
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
  });
  vi.stubEnv("DEV", false);
  await signIn();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function signIn() {
  vi.stubGlobal("fetch", async (path: string) => {
    if (path.startsWith("/api/auth/config")) return Response.json({ accounts: true, google: false, email: true });
    return Response.json({ user: { id: uid, name: "P", icon: "", signedIn, email: null, google: false }, stats: {}, rating: null, recent: [] });
  });
  await loadAccount();
}

const NOW = Date.UTC(2026, 11, 3, 12);
const DAY = 86_400_000;

function week(id: string, startsAt: number, over: Partial<CupSummary> = {}): CupSummary {
  return { id, name: WEEKLY_CUP.name, startsAt, status: "scheduled", round: 0, rounds: null, entrants: 0, signUpAt: startsAt - 6 * DAY, checkInAt: startsAt - 15 * 60_000, note: null, prizes: WEEKLY_CUP.prizes, paid: null, ...over };
}

function list(events: CupSummary[], over: Partial<CupList> = {}): CupList {
  return { now: NOW, events, you: {}, refusal: null, prizes: [], chest: "none", paused: false, ...over };
}

describe("the Events pages when the server can't answer (Dec 24)", () => {
  const answers = (body: unknown, status = 200) => vi.stubGlobal("fetch", async () => Response.json(body, { status }));
  it("the list not loading is said, never Loading for good; an answer that isn't a list is the same", async () => {
    answers({}, 500);
    await refreshEvents();
    expect(eventsTrouble()).toBe("server");
    vi.stubGlobal("fetch", async () => Promise.reject(new TypeError("Failed to fetch")));
    await refreshEvents();
    expect(eventsTrouble()).toBe("offline");
    answers({});
    await refreshEvents();
    expect(eventsTrouble()).toBe("server");
    answers(list([]));
    await refreshEvents();
    expect(eventsTrouble()).toBeNull();
  });
  it("an event there isn't (an old or mistyped link) is said, and never drawn: it took the whole app down", async () => {
    for (const status of [404, 200]) {
      answers({ message: "No such event." }, status);
      await expect(fetchEventPage("wc-2020-01-05")).rejects.toMatchObject({ message: "No such event.", status: 404 });
    }
  });
});

describe("the Weekly Cup pop-up: once a week", () => {
  const thisWeek = week("wc-2026-12-05", NOW + 2 * DAY);
  const nextWeek = week("wc-2026-12-12", NOW + 9 * DAY, { signUpAt: NOW + 3 * DAY });

  it("opens on the first home visit of the week, then not again for that week on this device", () => {
    const l = list([thisWeek, nextWeek]);
    expect(currentEvent(l)?.id).toBe("wc-2026-12-05");
    expect(popDue(l, NOW)).toBe("wc-2026-12-05");
    markPopSeen("wc-2026-12-05", true, NOW);
    expect(popDue(l, NOW)).toBeNull();
    expect(popDue(l, NOW + DAY)).toBeNull();
    // (Never again for that event, however long: Eric, Dec 17.)
    expect(popDue(l, NOW + 8 * DAY)).toBeNull();
  });

  it("opens again for the next week's event, a week after it last opened by itself (Eric, Dec 17: \"once a week on its own\")", () => {
    markPopSeen("wc-2026-12-05", true, NOW);
    const after = list([{ ...nextWeek }], { now: NOW + 4 * DAY });
    expect(WEEKLY_CUP.popGapDays).toBe(7);
    expect(popDue(after, NOW + 4 * DAY)).toBeNull();
    expect(popDue(after, NOW + 7 * DAY - 1)).toBeNull();
    expect(popDue(after, NOW + 7 * DAY)).toBe("wc-2026-12-12");
    // (A clock set back before the last opening doesn't hold it.)
    expect(popDue(list([{ ...nextWeek, signUpAt: NOW - 2 * DAY }]), NOW - DAY)).toBe("wc-2026-12-12");
  });

  it("a tap marks the event seen (no opening by itself for it, the card's dot goes) without starting the week", () => {
    const l = list([thisWeek]);
    expect(unseenEvent(l, NOW)).toBe("wc-2026-12-05");
    markPopSeen("wc-2026-12-05", false, NOW);
    expect(unseenEvent(l, NOW)).toBeNull();
    expect(popDue(l, NOW)).toBeNull();
    expect(popDue(list([nextWeek]), NOW + 4 * DAY)).toBe("wc-2026-12-12");
  });

  it("reads the old record (the event id alone) as seen, never opened by itself", () => {
    store.set("hunchess.events.seen", JSON.stringify({ u1: "wc-2026-12-05" }));
    expect(popDue(list([thisWeek]), NOW)).toBeNull();
    expect(popDue(list([nextWeek]), NOW + 4 * DAY)).toBe("wc-2026-12-12");
  });

  it("remembers per account: another account on the same device still gets it", async () => {
    markPopSeen("wc-2026-12-05", true, NOW);
    uid = "u2";
    await signIn();
    expect(popDue(list([thisWeek]), NOW)).toBe("wc-2026-12-05");
  });

  it("not before sign-up opens, not when you're in, not when you can't enter, not for a guest, not while events are paused, and not with the tests' switch", async () => {
    expect(popDue(list([week("wc-2026-12-05", NOW + 2 * DAY, { signUpAt: NOW + DAY })]), NOW)).toBeNull();
    expect(popDue(list([thisWeek], { you: { [thisWeek.id]: { registered: true, checkedIn: false, paused: false, withdrawn: false, points: 0, place: null, game: null, bye: false } } }), NOW)).toBeNull();
    expect(popDue(list([thisWeek], { paused: true }), NOW)).toBeNull();
    // (An account that can't enter (too new, too few rated games): never by itself, Dec 3.)
    expect(popDue(list([thisWeek], { refusal: "Your account needs to be 7 days old." }), NOW)).toBeNull();
    expect(popDue(list([week("wc-2026-11-28", NOW - 4 * DAY, { status: "cancelled", note: "Called off" })]), NOW)).toBeNull();
    store.set(EVENTS_QUIET_KEY, "1");
    expect(popDue(list([thisWeek]), NOW)).toBeNull();
    store.delete(EVENTS_QUIET_KEY);
    signedIn = false;
    await signIn();
    expect(popDue(list([thisWeek]), NOW)).toBeNull();
  });

  it("a live event you're not in: it opens (to watch), once", () => {
    const live = list([{ ...thisWeek, status: "running", round: 2, rounds: 7 }]);
    expect(popDue(live, NOW)).toBe("wc-2026-12-05");
    markPopSeen("wc-2026-12-05", true, NOW);
    expect(popDue(live, NOW)).toBeNull();
  });
});

describe("how often the app asks", () => {
  const you = { registered: true, checkedIn: true, paused: false, withdrawn: false, points: 0, place: null, game: null, bye: false };

  it("an entrant asks every few seconds from 2 minutes before the start (round 1's pull), and while it runs", () => {
    const start = NOW + 60_000;
    expect(nextAsk(list([week("wc-2026-12-05", start)], { you: { "wc-2026-12-05": you } }), NOW)).toBe(WEEKLY_CUP.pollLiveMs);
    expect(nextAsk(list([week("wc-2026-12-05", NOW - 5_000)], { you: { "wc-2026-12-05": you } }), NOW)).toBe(WEEKLY_CUP.pollLiveMs);
    expect(nextAsk(list([week("wc-2026-12-05", NOW, { status: "running", round: 1, rounds: 7 })], { you: { "wc-2026-12-05": you } }), NOW)).toBe(WEEKLY_CUP.pollLiveMs);
  });

  it("anyone else: less often in the last hour, rarely before", () => {
    expect(nextAsk(list([week("wc-2026-12-05", NOW + 60_000)]), NOW)).toBe(WEEKLY_CUP.pollLiveMs * 4);
    expect(nextAsk(list([week("wc-2026-12-05", NOW + 2 * DAY)], { you: { "wc-2026-12-05": you } }), NOW)).toBe(WEEKLY_CUP.pollIdleMs);
  });

  it("anyone, in the last seconds before the start: every few seconds, so 0:00 turns into Live (Dec 24)", () => {
    expect(nextAsk(list([week("wc-2026-12-05", NOW + 10_000)]), NOW)).toBe(WEEKLY_CUP.pollLiveMs);
    expect(nextAsk(list([week("wc-2026-12-05", NOW - 5_000)]), NOW)).toBe(WEEKLY_CUP.pollLiveMs);
  });
});

describe("your game: what pulls you in", () => {
  const entry = { registered: true, checkedIn: true, paused: false, withdrawn: false, points: 0, place: null, bye: false };
  const game = { code: "ABCD", round: 1, board: 3, color: "w" as const, opponent: { uid: "o", name: "O" }, over: false };

  it("from any event you're in, not only the first listed (two running at once: an admin's moved week, or two tests)", () => {
    const a = week("wc-2026-12-05", NOW - 60_000, { status: "running", round: 1, rounds: 7 });
    const b = week("wc-2026-12-12", NOW - 30_000, { status: "running", round: 1, rounds: 7 });
    const l = list([a, b], { you: { [b.id]: { ...entry, game } } });
    expect(currentEvent(l)?.id).toBe(a.id);
    expect(yourLiveGame(l)?.code).toBe("ABCD");
    expect(nextAsk(l, NOW)).toBe(WEEKLY_CUP.pollLiveMs);
  });

  it("none once your game is over, or when you're in nothing", () => {
    const a = week("wc-2026-12-05", NOW - 60_000, { status: "running", round: 1, rounds: 7 });
    expect(yourLiveGame(list([a], { you: { [a.id]: { ...entry, game: { ...game, over: true } } } }))).toBeNull();
    expect(yourLiveGame(list([a]))).toBeNull();
  });
});

describe("pulled into your Cup game (the audit's issue 2)", () => {
  const g = { code: "CUP1", round: 2, board: 3, color: "w" as const, opponent: { uid: "o", name: "Opp" }, over: false };
  it("pulls you in from anywhere but another game being played; never twice; never out of a ranked or bot game still on", () => {
    expect(pullNow(g, new Set(), false, null)).toBe(true);
    expect(pullNow(g, new Set(["CUP1"]), false, null)).toBe(false);
    expect(pullNow({ ...g, over: true }, new Set(), false, null)).toBe(false);
    expect(pullNow(g, new Set(), true, null)).toBe(false);
    // (Already in it.)
    expect(pullNow(g, new Set(), false, { code: "CUP1", phase: "play" })).toBe(false);
    // (A ranked game being played, at any phase before its end: never ended by the pull. A bot game too.)
    for (const phase of ["waiting", "versus", "vote", "overlay", "play"]) expect(pullNow(g, new Set(), false, { code: "RANKED", phase })).toBe(false);
    expect(pullNow(g, new Set(), false, { code: null, phase: "play" })).toBe(false);
    // (Over: its end screen gives way.)
    expect(pullNow(g, new Set(), false, { code: "RANKED", phase: "over" })).toBe(true);
  });
});

describe("a round's start shown in advance (the audit's issue 4)", () => {
  it("says when the round being played starts until it has, then nothing", () => {
    const at = Date.UTC(2026, 11, 5, 19, 47);
    expect(roundStartLine({ round: 3, roundStartsAt: at }, at - 90_000)).toBe(`Round 3 starts at ${clockTime(at)}.`);
    expect(clockTime(at)).toMatch(/^\d{1,2}:47 (AM|PM)$/);
    expect(roundStartLine({ round: 3, roundStartsAt: at }, at)).toBeNull();
    expect(roundStartLine({ round: 0, roundStartsAt: null }, at)).toBeNull();
  });
});
