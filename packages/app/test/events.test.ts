import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WEEKLY_CUP, type CupList, type CupSummary } from "@chessroyale/core";
import { loadAccount } from "../src/account.ts";
import { EVENTS_NO_POP_KEY, currentEvent, markPopSeen, nextAsk, popDue } from "../src/events.ts";

/**
 * The Weekly Cup's pop-up (Eric, Dec 3; docs/areas/events.md): it opens by itself once per event's week, on a signed-in account's
 * first home visit once sign-up is open, and never again on this device for that account and week; never for a guest, an account
 * already in, a paused week, or with the tests' switch on.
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

describe("the Weekly Cup pop-up: once a week", () => {
  const thisWeek = week("wc-2026-12-05", NOW + 2 * DAY);
  const nextWeek = week("wc-2026-12-12", NOW + 9 * DAY, { signUpAt: NOW + 3 * DAY });

  it("opens on the first home visit of the week, then not again for that week on this device", () => {
    const l = list([thisWeek, nextWeek]);
    expect(currentEvent(l)?.id).toBe("wc-2026-12-05");
    expect(popDue(l, NOW)).toBe("wc-2026-12-05");
    markPopSeen("wc-2026-12-05");
    expect(popDue(l, NOW)).toBeNull();
    expect(popDue(l, NOW + DAY)).toBeNull();
  });

  it("opens again for the next week's event", () => {
    markPopSeen("wc-2026-12-05");
    const after = list([{ ...nextWeek }], { now: NOW + 4 * DAY });
    expect(popDue(after, NOW + 4 * DAY)).toBe("wc-2026-12-12");
  });

  it("remembers per account: another account on the same device still gets it", async () => {
    markPopSeen("wc-2026-12-05");
    uid = "u2";
    await signIn();
    expect(popDue(list([thisWeek]), NOW)).toBe("wc-2026-12-05");
  });

  it("not before sign-up opens, not when you're in, not for a guest, not while events are paused, and not with the tests' switch", async () => {
    expect(popDue(list([week("wc-2026-12-05", NOW + 2 * DAY, { signUpAt: NOW + DAY })]), NOW)).toBeNull();
    expect(popDue(list([thisWeek], { you: { [thisWeek.id]: { registered: true, checkedIn: false, paused: false, withdrawn: false, points: 0, place: null, game: null, bye: false } } }), NOW)).toBeNull();
    expect(popDue(list([thisWeek], { paused: true }), NOW)).toBeNull();
    expect(popDue(list([week("wc-2026-11-28", NOW - 4 * DAY, { status: "cancelled", note: "Called off" })]), NOW)).toBeNull();
    store.set(EVENTS_NO_POP_KEY, "1");
    expect(popDue(list([thisWeek]), NOW)).toBeNull();
    store.delete(EVENTS_NO_POP_KEY);
    signedIn = false;
    await signIn();
    expect(popDue(list([thisWeek]), NOW)).toBeNull();
  });

  it("a live event you're not in: it opens (to watch), once", () => {
    const live = list([{ ...thisWeek, status: "running", round: 2, rounds: 7 }]);
    expect(popDue(live, NOW)).toBe("wc-2026-12-05");
    markPopSeen("wc-2026-12-05");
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
});
