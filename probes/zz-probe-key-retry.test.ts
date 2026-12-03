import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { account, buyCrateKey, loadAccount } from "../src/account.ts";

// Review probe for PR #1218: the app's key buy when the server's answer is lost twice (the buy went through, the phone never heard).
const PROFILE = { user: { id: "u", name: "P", icon: "", signedIn: true, email: null, google: false }, stats: {}, rating: null, recent: [], shop: { coins: 300 }, locker: { items: [], equipped: {}, look: {}, crates: 0, keys: 0 } };

beforeEach(() => {
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });
  vi.stubEnv("DEV", false);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("a key buy whose answers are lost", () => {
  it("the app shows the browser's own words, re-reads nothing, and the next Buy tap is a second buy under a new id", async () => {
    // The server: buys once per request id; the first two answers are lost on the way (as on a phone in a tunnel).
    const bought = new Set<string>();
    let coins = 300;
    let lost = 2;
    const meCalls: string[] = [];
    vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
      if (path.startsWith("/api/auth/config")) return Response.json({ accounts: true, google: false, email: false });
      if (path.startsWith("/api/me")) return meCalls.push(path), Response.json({ ...PROFILE, shop: { coins }, locker: { ...PROFILE.locker, keys: bought.size } });
      const { request } = JSON.parse(String(init?.body)) as { request: string };
      if (!bought.has(request)) (bought.add(request), (coins -= 100));
      if (lost > 0) {
        lost--;
        throw new TypeError("Load failed");
      }
      return Response.json({ shop: { coins }, locker: { ...PROFILE.locker, keys: bought.size } });
    });
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await loadAccount();
    const before = meCalls.length;
    // First tap: tried twice under one id, both answers lost: the pop-up would show "Load failed".
    await expect(buyCrateKey()).rejects.toThrow("Load failed");
    expect(bought.size).toBe(1);
    // Nothing re-read: the coin count on screen still says 300 (the server holds 200).
    expect(meCalls.length).toBe(before);
    expect(account().profile?.shop?.coins).toBe(300);
    // The player taps Buy again: a new id, a second key and 100 more coins.
    await buyCrateKey();
    expect(bought.size).toBe(2);
    expect(coins).toBe(100);
    vi.useRealTimers();
  });
});
