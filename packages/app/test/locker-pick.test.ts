import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { account, equipLockerItem, loadAccount, withPicks, type Locker } from "../src/account.ts";

/**
 * A locker tap shows at once (Nov 30, Eric: "I'd rather the tap is immediate"; account.ts equipLockerItem): the pick before the server
 * answers, "saving" meanwhile; the saves one at a time, so the last tap wins; a failed save puts back the look the server last answered.
 */

const item = (id: string, def: string) => ({ id, def, color: "red", blemish: 10, seed: 3 });
const LOCKER: Locker = { items: [item("a", "beanie"), item("b", "party-hat"), item("c", "candy-cane")], equipped: {}, look: {}, crates: 0, keys: 0 };
const PROFILE = { user: { id: "u", name: "P", icon: "", signedIn: true, email: null, google: false }, stats: {}, rating: null, recent: [], locker: LOCKER };

/** The server: the profile, then each equip held until let go (or failed), answering the locker as stored. */
function server() {
  const stored: Locker = structuredClone(LOCKER);
  const sent: { slot: string; item: string | null }[] = [];
  const keep: (boolean | undefined)[] = [];
  const waiting: { go: (ok: boolean) => void }[] = [];
  vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
    if (path.startsWith("/api/auth/config")) return Response.json({ accounts: true, google: false, email: false });
    if (path.startsWith("/api/me")) return Response.json(PROFILE);
    const b = JSON.parse(String(init?.body)) as { slot: "head" | "weapon"; item: string | null };
    sent.push(b);
    keep.push(init?.keepalive);
    const ok = await new Promise<boolean>((go) => waiting.push({ go }));
    if (!ok) return Response.json({ message: "nope" }, { status: 500 });
    Object.assign(stored, withPicks(stored, { [b.slot]: b.item }));
    return Response.json(structuredClone(stored));
  });
  const next = async (ok = true) => {
    await vi.waitFor(() => expect(waiting.length).toBeGreaterThan(0));
    waiting.shift()!.go(ok);
  };
  return { sent, keep, next };
}

beforeEach(() => {
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });
  vi.stubEnv("DEV", false);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("a locker pick", () => {
  it("shows at once, saving meanwhile; a second tap while one saves wins, sent after it; then the server's answer stands", async () => {
    const s = server();
    await loadAccount();
    const done = equipLockerItem("head", "a");
    expect(account().profile?.locker?.equipped.head).toBe("a");
    expect(account().profile?.locker?.look.head?.def).toBe("beanie");
    expect(account().lookSave).toBe("saving");
    void equipLockerItem("head", "b");
    expect(account().profile?.locker?.equipped.head).toBe("b");
    await s.next();
    // (The first's answer, "a", doesn't flick the pick back.)
    await vi.waitFor(() => expect(s.sent).toHaveLength(2));
    expect(account().profile?.locker?.equipped.head).toBe("b");
    expect(account().lookSave).toBe("saving");
    await s.next();
    await done;
    expect(s.sent).toEqual([
      { slot: "head", item: "a" },
      { slot: "head", item: "b" },
    ]);
    expect(account().profile?.locker?.equipped.head).toBe("b");
    expect(account().lookSave).toBeNull();
    // (Each save outlives a page reloaded or left as it goes, Dec 5.)
    expect(s.keep).toEqual([true, true]);
  });

  it("a failed save puts back the look the server last answered, and says so", async () => {
    const s = server();
    await loadAccount();
    const first = equipLockerItem("weapon", "c");
    await s.next();
    await first;
    const failed = equipLockerItem("weapon", null).catch(() => "failed");
    expect(account().profile?.locker?.equipped.weapon).toBeUndefined();
    await s.next(false);
    expect(await failed).toBe("failed");
    expect(account().profile?.locker?.equipped.weapon).toBe("c");
    expect(account().profile?.locker?.look.weapon?.def).toBe("candy-cane");
    expect(account().lookSave).toBe("failed");
  });
});
