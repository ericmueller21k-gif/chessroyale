import { describe, expect, it } from "vitest";
import { PAIR_BY_RATING, QueueCore, queueConfig } from "../src/queue.ts";

/**
 * Probe 3 (review/fable-ranked): one account in two ranked games at once.
 *
 * QueueCore.enqueue keeps one ticket per account only while it is in line or being seated (queue.ts:150, 157). Once the
 * ticket is placed (the game is running), a first ask from the same account, from a second tab or device, makes a new
 * ticket (queue.ts:163), and nothing in /api/1v1/play asks whether the account already has a game open (index.ts:593-620).
 *
 * Run: copy to packages/server/test/ and `npx vitest run packages/server/test/two-games.probe.test.ts`. It FAILS today.
 */
const T0 = 1_800_000_000_000;
const info = (uid: string, rating = 1500) => ({ uid, rating, rd: 60, games: 50, player: { uid, name: uid, look: null, rank: null }, device: null });

describe("probe: an account already in a ranked game can queue for a second", () => {
  it("a first ask from an account whose ticket was placed moments ago is not put in line again", () => {
    const q = new QueueCore(queueConfig(), T0);
    const a = q.enqueue(null, T0, info("ann"));
    q.enqueue(null, T0, info("bob"));
    const [pair] = q.admit(T0 + 100, 0, PAIR_BY_RATING);
    expect(pair!.tickets).toHaveLength(2);
    q.place(pair!.tickets, "GAME1", T0 + 200);
    expect(q.placedIn(a.id)).toBe("GAME1");

    // Ann's second device presses PLAY five seconds into GAME1 (no ticket: a first ask), and so does Cy.
    const again = q.enqueue(null, T0 + 5_000, info("ann"));
    q.enqueue(null, T0 + 5_000, info("cy"));
    const second = q.admit(T0 + 5_100, 0, PAIR_BY_RATING);
    console.log("ann's second ticket:", again.id !== a.id ? "a new one" : "the same", "| paired again:", second.length === 1);
    // What should hold: Ann has a game; she isn't paired into another. Today: she is.
    expect(second).toHaveLength(0);
  });
});
