import { describe, expect, it } from "vitest";
import { rankView } from "@chessroyale/core";
import type { Color, DuelPlayerView } from "@chessroyale/chess/duel";
import { DuelCore, newDuelRecord, type DuelIO } from "../src/duel-room.ts";

/**
 * Probe 2 (review/fable-ranked): a free dodge after seeing who the opponent is.
 *
 * 1. POST /api/1v1/play?town=1 marks the ticket `town` from the query alone (index.ts:616), so the game is a town game
 *    (matchmaker.ts:406, duel-room.ts:127).
 * 2. A town game takes watchers: any signed-in account, the game's own players included (index.ts:663, duel-do.ts:277-285).
 *    A watcher's hello is answered with the whole view: both players' names, ranks and ids (duel-room.ts:242).
 * 3. The player never says hello on a player socket, so they are never `seen`, and the game never begins.
 * 4. POST /api/1v1/cancel -> DuelGame.abandon -> DuelCore.cancelled: "never connected" is excused (duel-room.ts:411),
 *    so conduct is {} and nothing is recorded: no fee, no mark, no lockout, as often as they like.
 *
 * Run: copy to packages/server/test/ and `npx vitest run packages/server/test/free-dodge.probe.test.ts`. It FAILS today.
 */
const T0 = 1_800_000_000_000;
const player = (uid: string, name: string): DuelPlayerView => ({ uid, name, look: null, rank: rankView(null) });

describe("probe: Cancel after the code was delivered, having looked at the opponent, costs nothing", () => {
  it("a player who was told the game's code and read the game as a watcher is charged a dodge for cancelling", () => {
    let now = T0;
    const conn: Record<Color, boolean> = { w: false, b: false };
    const io: DuelIO = { now: () => now, send: () => undefined, connected: (c) => conn[c] };
    const record = newDuelRecord("ABCDE", now, { w: player("attacker", "Picky"), b: player("victim", "Strong Player") }, { town: true });
    const core = () => new DuelCore(record, io);

    // The queue answered the attacker's ask with the code (Matchmaker.told -> DuelGame.delivered).
    core().delivered("w");
    // The victim connects and waits on the versus stage.
    conn.b = true;
    core().connect("b");
    // The attacker opens /ws?watch=1 (allowed: record.town) and reads the opponent from the watcher's welcome.
    now += 2_000;
    expect(record.town).toBe(true);
    const seen = core().welcomeWatcher() as { game: { players: Record<Color, DuelPlayerView> } };
    expect(seen.game.players.b.name).toBe("Strong Player");
    // They don't like the pairing: the queue's Cancel.
    now += 1_000;
    core().cancelled("w");

    expect(core().end).toMatchObject({ result: "aborted", reason: "abort", by: "w" });
    // Today: excused, conduct {}, nothing to record. What should hold: it's their dodge.
    console.log("conduct:", JSON.stringify(record.conduct), "excused:", record.excused, "to record:", core().toRecord());
    expect(record.conduct).toEqual({ w: "dodge" });
    expect(core().toRecord()).toBe(true);
  });
});
