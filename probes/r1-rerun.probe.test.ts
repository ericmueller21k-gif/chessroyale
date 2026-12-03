import { describe, expect, it } from "vitest";
import { rankView } from "@chessroyale/core";
import type { Color, DuelPlayerView } from "@chessroyale/chess/duel";
import { DuelCore, newDuelRecord, type DuelIO } from "../src/duel-room.ts";
import { Matchmaker, type DuelPlayAnswer } from "../src/matchmaker.ts";

/**
 * Delta review of PR 1195: the first review's probes A and B, adapted to the new head (the storage mock gains `list` and `delete`, which
 * the Matchmaker's constructor now calls; townSeated takes the sides that searched from the town). Both now show the fix.
 * Run: cp probes/r1-rerun.probe.test.ts packages/server/test/ && npx vitest run packages/server/test/r1-rerun.probe.test.ts
 */
const T0 = 1_800_000_000_000;
const view = (uid: string, name = uid): DuelPlayerView => ({ uid, name, look: null, rank: rankView(null) });
const info = (uid: string, rating: number) => ({ uid, rating, player: view(uid) });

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
function storage() {
  const store = new Map<string, unknown>();
  return {
    store,
    storage: {
      get: async (k: string) => store.get(k),
      put: async (k: string, v: unknown) => void store.set(k, v),
      delete: async (k: string) => store.delete(k),
      list: async ({ prefix }: { prefix: string }) => new Map([...store].filter(([k]) => k.startsWith(prefix))),
    },
    blockConcurrencyWhile: <T>(fn: () => Promise<T>) => fn(),
  };
}
const ticketOf = (a: DuelPlayAnswer) => ("ticket" in a ? a.ticket! : "");

describe("probe A again: one game at a time after an eviction", () => {
  it("a new instance over the same storage refuses the second device while the game is on, and lets it in once the game is over", async () => {
    const D = duels();
    const ctx = storage();
    const mm = new TestMatchmaker(ctx as unknown as DurableObjectState, { DUELS: D.ns } as never);
    const ann = await mm.duelNext(null, info("ann", 1500));
    const bob = await mm.duelNext(null, info("bob", 1500));
    const first = "code" in bob ? bob.code : "";
    await mm.duelNext(ticketOf(ann));
    await new Promise((r) => setTimeout(r, 0));
    const again = new TestMatchmaker(ctx as unknown as DurableObjectState, { DUELS: D.ns } as never);
    await new Promise((r) => setTimeout(r, 0));
    expect(await again.duelNext(null, info("ann", 1500))).toEqual({ playing: first });
    // The game ends; the next first ask lets her in and deletes the key, so a later eviction doesn't bring it back.
    D.over.add(first);
    expect("playing" in (await again.duelNext(null, info("ann", 1500)))).toBe(false);
    await new Promise((r) => setTimeout(r, 0));
    expect(ctx.store.has("playing:ann")).toBe(false);
  });
});

describe("probe B again: the home player's Cancel during a town seating", () => {
  function game() {
    const conn: Record<Color, boolean> = { w: false, b: false };
    const io: DuelIO = { now: () => T0, send: () => undefined, connected: (c) => conn[c] };
    const record = newDuelRecord("TOWN1", T0, { w: view("townie", "At the table"), b: view("home", "At home") }, {});
    return { record, core: () => new DuelCore(record, io) };
  }
  it("seated with only White told (White searched from the town): Black's Cancel is called off, nobody's dodge", () => {
    const { record, core } = game();
    core().townSeated(["w"]);
    core().cancelled("b");
    expect(record.excused).toBe(true);
    expect(record.conduct).toEqual({});
  });
  it("White's Cancel after the seating is still White's dodge", () => {
    const { record, core } = game();
    core().townSeated(["w"]);
    core().cancelled("w");
    expect(record.conduct).toEqual({ w: "dodge" });
  });
});
