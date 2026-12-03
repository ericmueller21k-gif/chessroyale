import { describe, expect, it } from "vitest";
import { rankView } from "@chessroyale/core";
import type { DuelPlayerView } from "@chessroyale/chess/duel";
import { Matchmaker, type DuelPlayAnswer } from "../src/matchmaker.ts";

/**
 * Review of PR 1195, probe A (issue 4, "one game at a time"): the account's open game is remembered only in the Matchmaker's memory
 * (QueueCore.playing). A Durable Object is evicted after a short idle spell (no asks while both players are in their game, normal in a
 * quiet queue) and on every deploy; the instance that answers next has forgotten the game, so a second device is put in line and paired.
 * This probe builds the Matchmaker again over the SAME storage and the SAME games (an eviction), and asks with the second device.
 */
const info = (uid: string, rating: number) => ({ uid, rating, player: { uid, name: uid, look: null, rank: rankView(null) } satisfies DuelPlayerView });

function duels() {
  const made = new Map<string, unknown>();
  const over = new Set<string>();
  return {
    made,
    over,
    ns: {
      idFromName: (name: string) => name,
      get: (code: string) => ({
        async delivered() {},
        async townSeated() {
          return made.has(code);
        },
        async status() {
          return made.has(code) ? { phase: over.has(code) ? "over" : "play" } : null;
        },
        async create(c: string, players: unknown) {
          if (made.has(c)) return false;
          made.set(c, players);
          return true;
        },
      }),
    },
  };
}

class TestMatchmaker extends Matchmaker {
  constructor(ctx: DurableObjectState, env: never) {
    super(ctx, env);
    this.holdMs = 60;
  }
}

/** One Durable Object's storage, kept across instances (as Cloudflare keeps it across an eviction). */
function storage() {
  const store = new Map<string, unknown>();
  return {
    storage: { get: async (k: string) => store.get(k), put: async (k: string, v: unknown) => void store.set(k, v), delete: async (k: string) => store.delete(k) },
    blockConcurrencyWhile: <T>(fn: () => Promise<T>) => fn(),
  };
}

const ticketOf = (a: DuelPlayAnswer) => ("ticket" in a ? a.ticket! : "");

describe("probe A: one game at a time survives only while the Matchmaker stays in memory", () => {
  it("same instance: the second device is refused (the PR's own test)", async () => {
    const D = duels();
    const ctx = storage();
    const mm = new TestMatchmaker(ctx as unknown as DurableObjectState, { DUELS: D.ns } as never);
    const ann = await mm.duelNext(null, info("ann", 1500));
    await mm.duelNext(null, info("bob", 1500));
    await mm.duelNext(ticketOf(ann));
    expect("playing" in (await mm.duelNext(null, info("ann", 1500)))).toBe(true);
  });

  it("after an eviction (a new instance over the same storage, the game still in play): the second device is put in line and paired into a second game", async () => {
    const D = duels();
    const ctx = storage();
    const mm = new TestMatchmaker(ctx as unknown as DurableObjectState, { DUELS: D.ns } as never);
    const ann = await mm.duelNext(null, info("ann", 1500));
    const bob = await mm.duelNext(null, info("bob", 1500));
    const first = "code" in bob ? bob.code : "";
    await mm.duelNext(ticketOf(ann));
    expect(D.made.size).toBe(1);
    // Two quiet minutes later the object was evicted (or a deploy came); the game is still being played.
    const again = new TestMatchmaker(ctx as unknown as DurableObjectState, { DUELS: D.ns } as never);
    const second = await again.duelNext(null, info("ann", 1500));
    // Shown to fail the fix: Ann's second device isn't refused...
    expect("playing" in second).toBe(false);
    // ...and with anyone else searching she is in two ranked games at once.
    await again.duelNext(null, info("cy", 1500));
    expect(D.made.size).toBe(2);
    expect(D.over.has(first)).toBe(false);
  });
});
