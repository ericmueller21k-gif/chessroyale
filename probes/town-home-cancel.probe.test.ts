import { describe, expect, it } from "vitest";
import { rankView } from "@chessroyale/core";
import type { Color, DuelPlayerView } from "@chessroyale/chess/duel";
import { DuelCore, newDuelRecord, type DuelIO } from "../src/duel-room.ts";

/**
 * Review of PR 1195, probe B (issue 2): DuelGame.townSeated marks BOTH players told of the game. The player who searched from home (not
 * from the town) has seen nothing: their stage still says "Finding opponent…" while the hub seats the pair (up to TOWN_TABLES.seatWaitMs,
 * 1.5 s; a Cancel pressed then waits for the seating and is handed to the game: duel-queue.test.ts "S4"). #1027's review (S4) made that
 * Cancel never a dodge; now it is: -5 RP and a dodge mark (the lockout ladder) for a player who never saw the pairing.
 */
const T0 = 1_800_000_000_000;
const player = (uid: string, name: string): DuelPlayerView => ({ uid, name, look: null, rank: rankView(null) });

function game() {
  const now = T0;
  const conn: Record<Color, boolean> = { w: false, b: false };
  const io: DuelIO = { now: () => now, send: () => undefined, connected: (c) => conn[c] };
  // White searched from a town table; Black from home. Neither has the code yet, neither connected.
  const record = newDuelRecord("TOWN1", now, { w: player("townie", "At the table"), b: player("home", "At home") }, {});
  return { record, core: () => new DuelCore(record, io) };
}

describe("probe B: the town's seating charges the home player's Cancel", () => {
  it("before the seating: the home player's Cancel is called off, nobody's dodge", () => {
    const { record, core } = game();
    core().cancelled("b");
    expect(record.excused).toBe(true);
    expect(record.conduct).toEqual({});
  });

  it("after the town seated the pair (the home player still searching, never given the code, never connected): their Cancel is their dodge", () => {
    const { record, core } = game();
    core().townSeated();
    core().cancelled("b");
    expect(record.excused).toBeUndefined();
    // Shown: the home player, who saw nothing, is charged.
    expect(record.conduct).toEqual({ b: "dodge" });
  });
});
