import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { account, buyCrateKey, KEY_LOST_LINE, loadAccount, newRequestId } from "../src/account.ts";

/**
 * A crate key bought for coins (Dec 3, the Shop's Crate Key card; account.ts buyCrateKey, Shop.tsx KeyPop). A buy whose answers are lost
 * on the way (the buy went through, the phone never heard) says so in a plain line, reads the coins again, and the next tap with the
 * pop-up's same request id is answered as the first buy, charging nothing more (PR #1218's review, M1: the next tap was a second buy).
 */

const PROFILE = { user: { id: "u", name: "P", icon: "", signedIn: true, email: null, google: false }, stats: {}, rating: null, recent: [], shop: { coins: 300 }, locker: { items: [], equipped: {}, look: {}, crates: 0, keys: 0 } };

/** The server: buys a key once per request id (the price 100); `lose` answers are lost on the way after the buy went through. */
function server(lose: number, refuse?: { status: number; message: string }) {
  const bought = new Set<string>();
  const sent: string[] = [];
  const me: string[] = [];
  let coins = 300;
  vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
    const profile = () => Response.json({ ...PROFILE, shop: { coins }, locker: { ...PROFILE.locker, keys: bought.size } });
    if (path.startsWith("/api/auth/config")) return Response.json({ accounts: true, google: false, email: false });
    if (path.startsWith("/api/me")) return me.push(path), profile();
    const { request } = JSON.parse(String(init?.body)) as { request: string };
    sent.push(request);
    if (refuse) return Response.json({ message: refuse.message }, { status: refuse.status });
    if (!bought.has(request)) (bought.add(request), (coins -= 100));
    if (lose > 0) {
      lose--;
      throw new TypeError("Load failed");
    }
    return Response.json({ shop: { coins }, locker: { ...PROFILE.locker, keys: bought.size } });
  });
  return { bought, sent, me, coins: () => coins };
}

beforeEach(() => {
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });
  vi.stubEnv("DEV", false);
  vi.useFakeTimers({ shouldAdvanceTime: true });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("a crate key buy", () => {
  it("whose answers are both lost: a plain line, the coins read again, and the same id's retry answers the first buy without a second", async () => {
    const s = server(2);
    await loadAccount();
    const request = newRequestId();
    // First tap: tried twice under one id, both answers lost. The line is ours, not the browser's "Load failed".
    const first = await buyCrateKey(request).catch((e: Error & { lost?: boolean }) => e);
    expect(first).toBeInstanceOf(Error);
    expect((first as Error).message).toBe(KEY_LOST_LINE);
    expect((first as { lost?: boolean }).lost).toBe(true);
    expect(s.sent).toEqual([request, request]);
    expect(s.bought.size).toBe(1);
    // The coins are read again: the count on screen matches the server's (300 - 100).
    await vi.waitFor(() => expect(account().profile?.shop?.coins).toBe(200));
    expect(account().profile?.locker?.keys).toBe(1);
    // The player taps Buy again: the pop-up's same id, so the server answers the first buy and charges nothing more.
    await buyCrateKey(request);
    expect(s.sent).toEqual([request, request, request]);
    expect(s.bought.size).toBe(1);
    expect(s.coins()).toBe(200);
    expect(account().profile?.shop?.coins).toBe(200);
    expect(account().profile?.locker?.keys).toBe(1);
    // A buy after that answer is a new buy, under a new id (the pop-up makes one once it's answered).
    await buyCrateKey(newRequestId());
    expect(s.bought.size).toBe(2);
    expect(account().profile?.shop?.coins).toBe(100);
    expect(account().profile?.locker?.keys).toBe(2);
  });

  it("refused by the server: its own line, no `lost` (the pop-up's next tap is a new id); short of coins reads them again", async () => {
    const s = server(0, { status: 402, message: "You need 100 coins. You have 40." });
    await loadAccount();
    const before = s.me.length;
    const e = (await buyCrateKey(newRequestId()).catch((x: unknown) => x)) as Error & { status?: number; lost?: boolean };
    expect(e.message).toBe("You need 100 coins. You have 40.");
    expect(e.status).toBe(402);
    expect(e.lost).toBeUndefined();
    // (A refusal isn't asked again.)
    expect(s.sent).toHaveLength(1);
    await vi.waitFor(() => expect(s.me.length).toBe(before + 1));
  });

  it("the server's own error twice: its line stays, marked `lost` (it may have bought), and the coins are read again", async () => {
    const s = server(0, { status: 500, message: "Something went wrong. Try again." });
    await loadAccount();
    const before = s.me.length;
    const request = newRequestId();
    const e = (await buyCrateKey(request).catch((x: unknown) => x)) as Error & { status?: number; lost?: boolean };
    expect(e.message).toBe("Something went wrong. Try again.");
    expect(e.status).toBe(500);
    expect(e.lost).toBe(true);
    expect(s.sent).toEqual([request, request]);
    await vi.waitFor(() => expect(s.me.length).toBe(before + 1));
  });
});
