import { describe, expect, it } from "vitest";
import { NetMatch } from "../src/net.ts";

// Back in a running 50 v 50 after a reload (Dec 31): the page knows what the votes changed, a reveal under way shows, and your clock isn't
// spent watching the whole game again.

/** The app's match, its page just loaded: nothing known but the seat. */
function reloaded() {
  const m = new NetMatch("TEST", "Ann", async () => []);
  const tell = (msg: object) => (m as unknown as { onMessage(x: object): void }).onMessage({ now: Date.now(), ...msg });
  tell({ t: "welcome", playerId: "me", token: "t", code: "TEST" });
  return { m, tell };
}

describe("a page back in a 50 v 50, by its messages", () => {
  it("takes what the votes changed from the lobby's message", () => {
    const { m, tell } = reloaded();
    tell({ t: "lobby", players: [], hostId: null, started: true, lobbySize: 100, voted: { openingMoves: 4, crowdPick: "chaos", crowdStageFrom: { stage: 1, move: 4 } } });
    expect(m.settings).toMatchObject({ openingMoves: 4, crowdPick: "chaos", crowdStageFrom: { stage: 1, move: 4 } });
  });
});
