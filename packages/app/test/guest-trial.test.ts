import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FRONT_DOOR, GUEST, GUEST_LINES, guestMayCall } from "@chessroyale/core";

/**
 * A guest where sign-in is set up (Eric, Dec 14; docs/decisions/2026-12-14-guests-bosses-only.md), on the device: its trial counted from
 * its first guest visit and kept across reloads, and an app that asks our server nothing but what core's guestMayCall names: a boss
 * battle's start, result and profile refresh, the engine server and every locked route are never sent (the server's guest gate would
 * refuse them anyway: server/test/guest-limits.test.ts).
 */

const CONFIG = { accounts: true, google: true, email: true, onlineNeedsSignIn: true };
const GUEST_PROFILE = { user: { id: "guest", name: "Guest", icon: "♟", signedIn: false, email: null, google: false, pawn: "white" }, stats: {}, rating: null, recent: [], locker: { look: {} } };

let store: Map<string, string>;
let asked: { method: string; path: string }[];

beforeEach(() => {
  vi.resetModules();
  store = new Map();
  asked = [];
  vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, String(v)), removeItem: (k: string) => void store.delete(k) });
  vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
    const method = init?.method ?? "GET";
    asked.push({ method, path: String(path).split("?")[0]! });
    if (String(path).startsWith("/api/auth/config")) return Response.json(CONFIG);
    if (String(path).startsWith("/api/me")) return Response.json(GUEST_PROFILE);
    return Response.json({ message: GUEST_LINES.account, signUp: true }, { status: 403 });
  });
  vi.stubEnv("DEV", false);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("a guest's trial (trial.ts)", () => {
  it("starts at the first guest visit, is kept on the device across reloads, and is over after GUEST.trialMinutes", async () => {
    const { trialStart, trialMinutes } = await import("../src/trial.ts");
    const { trialLeft } = await import("@chessroyale/core");
    const t0 = Date.UTC(2026, 11, 14, 12);
    expect(trialStart(t0)).toBe(t0);
    expect(store.get("brc.guestTrial")).toBe(String(t0));
    // (A reload: the same start, read back.)
    vi.resetModules();
    const again = await import("../src/trial.ts");
    expect(again.trialStart(t0 + 5 * 60_000)).toBe(t0);
    expect(trialMinutes()).toBe(GUEST.trialMinutes);
    expect(trialLeft(again.trialStart(t0 + 14 * 60_000), t0 + 14 * 60_000, trialMinutes())).toBe(60_000);
    expect(trialLeft(again.trialStart(t0 + 15 * 60_000), t0 + 15 * 60_000, trialMinutes())).toBe(0);
    // (Clearing the browser's data starts it again: Eric is fine with that.)
    store.clear();
    expect(again.trialStart(t0 + 20 * 60_000)).toBe(t0 + 20 * 60_000);
  });

  it("a stored start from the future (a clock moved back) is started again now, never a trial longer than the setting", async () => {
    const { trialStart } = await import("../src/trial.ts");
    store.set("brc.guestTrial", String(Date.UTC(2030, 0, 1)));
    const now = Date.UTC(2026, 11, 14, 12);
    expect(trialStart(now)).toBe(now);
  });
});

describe("a guest's app asks our server only what guestMayCall names", () => {
  it("a boss battle's start, its result, the profile refresh, the guest's own profile page and a locked route send nothing", async () => {
    const account = await import("../src/account.ts");
    account.guardGuestRequests();
    await account.loadAccount();
    expect(account.limitedGuest()).toBe(true);
    const before = asked.length;
    expect(await account.startSoloBossBattle()).toBeNull();
    expect(await account.startSoloGame({ mode: "boss" })).toBeNull();
    expect(await account.recordSoloResult({ mode: "boss", placement: 1, players: 1, evalBar: false, game: "g1", moves: 30, won: true })).toBeNull();
    expect(await account.markSoloGameReal("g1", { mode: "boss", players: 1, team: "w", bossId: "x", bossElo: 1500 })).toBe(true);
    expect(await account.finishSoloBossBattle("b1")).toEqual({ counted: false, token: null });
    await account.refreshProfile();
    expect((await account.fetchProfile("guest")).recent).toEqual([]);
    await expect(account.api("/api/shop")).rejects.toMatchObject({ status: 403, signUp: true });
    await expect(account.api("/api/results", { method: "POST", body: "{}" })).rejects.toMatchObject({ status: 403 });
    // (A module's own fetch, the tower's, friends', 1 v 1's: answered on the device, unsent.)
    expect((await fetch("/api/tower")).status).toBe(403);
    expect((await fetch("/api/friends/online", { credentials: "same-origin" })).status).toBe(403);
    expect(asked.slice(before), "nothing sent").toEqual([]);
    // (Nothing kept on the device to send later, so nothing reaches an account made afterwards.)
    expect([...store.keys()].filter((k) => k.includes("unsent") || k.includes("Unsent"))).toEqual([]);
    // Everything the load itself asked is a guest's.
    for (const r of asked) expect(guestMayCall(r.method, r.path), `${r.method} ${r.path}`).toBe(true);
  });

  it("before the profile is known, nothing is answered on the device (a signed-in player isn't taken for a guest; the review of #1415, L1)", async () => {
    // (The config answered, the profile not yet: as a signed-in player's load between its two answers.)
    let answer: (r: Response) => void = () => undefined;
    const stub = globalThis.fetch;
    vi.stubGlobal("fetch", (path: string, init?: RequestInit) =>
      String(path).startsWith("/api/me") ? (asked.push({ method: "GET", path: "/api/me" }), new Promise<Response>((r) => (answer = r))) : stub(path, init),
    );
    const account = await import("../src/account.ts");
    account.guardGuestRequests();
    const loading = account.loadAccount();
    for (let i = 0; i < 50 && !account.limitedGuest(); i++) await new Promise((r) => setTimeout(r, 0));
    expect(account.limitedGuest()).toBe(true);
    const before = asked.length;
    await fetch("/api/tower");
    expect(asked.slice(before)).toEqual([{ method: "GET", path: "/api/tower" }]);
    answer(Response.json(GUEST_PROFILE));
    await loading;
  });

  it("a report, feedback or idea: none sent, the sign-up prompt instead (the review of #1415, M1)", async () => {
    const account = await import("../src/account.ts");
    account.guardGuestRequests();
    await account.loadAccount();
    const prompted = vi.fn(() => true);
    vi.doMock("../src/signup-prompt.ts", async (orig) => ({ ...(await orig<typeof import("../src/signup-prompt.ts")>()), openSignUp: prompted }));
    try {
      const { openReport, reportLocked } = await import("../src/components/Problems.tsx");
      expect(reportLocked()).toBe(true);
      const before = asked.length;
      for (const kind of ["bug", "feedback", "idea"] as const) openReport(kind);
      expect(prompted).toHaveBeenCalledTimes(3);
      expect(asked.slice(before)).toEqual([]);
    } finally {
      vi.doUnmock("../src/signup-prompt.ts");
    }
  });

  it("no request to our API waits for good: one with no limit of its own is given up in FRONT_DOOR.apiTimeoutMs (Dec 24)", async () => {
    const inits: (RequestInit | undefined)[] = [];
    vi.stubGlobal("fetch", async (_path: string, init?: RequestInit) => (inits.push(init), Response.json({})));
    const limit = vi.spyOn(AbortSignal, "timeout");
    const account = await import("../src/account.ts");
    account.guardGuestRequests();
    const own = new AbortController().signal;
    await fetch("/api/play", { method: "POST" });
    await fetch("/api/live", { signal: own });
    await fetch("/api/admin/money");
    await fetch("/music/themes.json");
    expect(limit.mock.calls).toEqual([[FRONT_DOOR.apiTimeoutMs]]);
    expect(inits[0]).toMatchObject({ method: "POST", signal: limit.mock.results[0]!.value });
    expect(inits.slice(1).map((i) => i?.signal)).toEqual([own, undefined, undefined]);
    limit.mockRestore();
  });

  it("the engine server is never asked", async () => {
    const account = await import("../src/account.ts");
    account.guardGuestRequests();
    await account.loadAccount();
    const engine = await import("../src/engine.ts");
    const before = asked.length;
    engine.warmEngineServer();
    await new Promise((r) => setTimeout(r, 0));
    expect(asked.slice(before)).toEqual([]);
  });
});
