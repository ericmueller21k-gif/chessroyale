import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Everything that takes a crate, a token or a pick (Dec 24): when its answer is lost on the way, the next tap asks under the same request
 * id, so the server answers the first one and takes nothing more (account.ts postKept). An Open whose answer never came used up a second
 * crate and key, and its first item was never shown; a claw play spent a second token. Each test loads account.ts afresh.
 */

const LOCKER = { items: [], equipped: {}, look: {}, crates: 0, keys: 0 };
const PROFILE = { user: { id: "u", name: "P", icon: "", signedIn: true, email: null, google: false }, stats: {}, rating: null, recent: [], locker: LOCKER };

type Answer = "lost" | "cut" | { status: number; message: string };

/** The server: does each request id once. `answers`: what each send gets in turn (`lost`, `cut`: done, but the phone never hears). */
function server(answers: Answer[]) {
  const done = new Set<string>();
  const sent: string[] = [];
  vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
    if (path.startsWith("/api/auth/config")) return Response.json({ accounts: true, google: false, email: false });
    if (path.startsWith("/api/me")) return Response.json(PROFILE);
    const { request } = JSON.parse(String(init?.body)) as { request: string };
    sent.push(request);
    const a = answers.shift();
    if (a && typeof a === "object") return Response.json({ message: a.message }, { status: a.status });
    done.add(request);
    if (a === "lost") throw new TypeError("Load failed");
    if (a === "cut") return new Response('{"roll":', { status: 200 });
    return Response.json({ roll: {}, item: {}, crate: "boss-boingo", boss: "boingo", won: false, locker: LOCKER });
  });
  return { done, sent };
}

let m: typeof import("../src/account.ts");
beforeEach(async () => {
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });
  vi.stubEnv("DEV", false);
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.resetModules();
  m = await import("../src/account.ts");
  server([]);
  await m.loadAccount();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const ACTIONS: [string, () => Promise<unknown>][] = [
  ["a crate opened", () => m.openCrate("beta-001")],
  ["a claw play", () => m.playClawOnServer("boingo")],
  ["a boss's crate bought with tokens", () => m.buyBossCrateOnServer("boss-boingo", "tokens")],
  ["a level's boss crate picked", () => m.pickBossCrate("boss-boingo")],
  ["a Coin Boost Crate opened", () => m.openBoostCrate()],
];

describe.each(ACTIONS)("%s", (_, act) => {
  it.each(["lost", "cut"] as const)("whose answers are %s: the next tap asks about the same one, and the one after is new", async (how) => {
    const s = server([how, how]);
    await expect(act()).rejects.toThrow();
    const id = s.sent[0]!;
    expect(s.sent).toEqual([id, id]);
    await act();
    expect(s.sent).toEqual([id, id, id]);
    expect(s.done.size, "done once").toBe(1);
    await act();
    expect(s.sent[3]).not.toBe(id);
  });

  it("refused by the server: the next tap is a new one", async () => {
    const s = server([{ status: 409, message: "No." }]);
    await expect(act()).rejects.toThrow("No.");
    await act();
    expect(s.sent).toHaveLength(2);
    expect(s.sent[1]).not.toBe(s.sent[0]);
  });
});

it("another crate opened after a lost answer is its own opening", async () => {
  const s = server(["lost", "lost"]);
  await expect(m.openCrate("beta-001")).rejects.toThrow();
  await m.openCrate("winter-1");
  expect(s.sent[2]).not.toBe(s.sent[0]);
  await m.openCrate("beta-001");
  expect(s.sent[3]).toBe(s.sent[0]);
});
