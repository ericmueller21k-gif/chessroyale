import { describe, expect, it } from "vitest";
import { rankView } from "@chessroyale/core";
import type { DuelPlayerView } from "@chessroyale/chess/duel";
import { Matchmaker, type DuelPlayAnswer } from "../src/matchmaker.ts";

/**
 * Review of PR 1195, probe D (issue 2's seating): the town seated the pair, then DuelGame.townSeated throws (a deploy's "Durable Object
 * reset", the very error duel-queue.test.ts simulates for create). The game never becomes a town game, so it never tells the town it's over
 * (tellTown needs `town`), and the matchmaker's catch swallows the error: nothing frees the table. Before the PR `town` was set at create,
 * so the game always freed it. The hub lets it go only after TOWN_TABLES.matchMaxMinutes (90).
 */
const info = (uid: string, rating: number) => ({ uid, rating, player: { uid, name: uid, look: null, rank: rankView(null) } satisfies DuelPlayerView });

class TestMatchmaker extends Matchmaker {
  constructor(ctx: DurableObjectState, env: never) {
    super(ctx, env);
    this.holdMs = 60;
  }
}
const ticketOf = (a: DuelPlayAnswer) => ("ticket" in a ? a.ticket! : "");

describe("probe D: a townSeated that throws leaves the table taken", () => {
  it("the hub seats the pair; the game's townSeated throws: the town is never told the table is free", async () => {
    const made = new Set<string>();
    const freed: string[] = [];
    const DUELS = {
      idFromName: (n: string) => n,
      get: (code: string) => ({
        async delivered() {},
        async status() {
          return made.has(code) ? { phase: "play" } : null;
        },
        async create(c: string) {
          if (made.has(c)) return false;
          made.add(c);
          return true;
        },
        async townSeated(): Promise<boolean> {
          throw new Error("Durable Object reset because its code was updated.");
        },
      }),
    };
    const LIVE = { idFromName: (n: string) => n, get: () => ({ players: async () => 2, townMatch: async () => true, townMatchOver: async (code: string) => void freed.push(code) }) };
    const store = new Map<string, unknown>();
    const ctx = { storage: { get: async (k: string) => store.get(k), put: async (k: string, v: unknown) => void store.set(k, v) }, blockConcurrencyWhile: <T>(fn: () => Promise<T>) => fn() };
    const mm = new TestMatchmaker(ctx as unknown as DurableObjectState, { DUELS, LIVE } as never);
    const ann = await mm.duelNext(null, { ...info("ann", 1500), town: true });
    const bob = await mm.duelNext(null, info("bob", 1500));
    expect("code" in bob).toBe(true);
    await mm.duelNext(ticketOf(ann));
    await new Promise((r) => setTimeout(r, 50));
    // Shown: nothing frees the table (with `seated` false the PR calls townMatchOver; a throw skips it).
    expect(freed).toEqual([]);
  });
});
