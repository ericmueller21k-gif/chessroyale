import { describe, expect, it } from "vitest";
import { START_FEN, applyMove, type NetBoard } from "@chessroyale/chess";
import { NetMatch } from "../src/net.ts";

// Back in a running 50 v 50 after a reload (Dec 31): the page knows what the votes changed, a reveal under way shows, and your clock isn't
// spent watching the whole game again.

const MOVES = ["e2e4", "e7e5", "g1f3", "b8c6", "f1b5", "a7a6", "b5a4", "g8f6", "e1g1", "f8e7", "f1e1", "b7b5"];
/** The board after `ply` of those moves. */
function boardAt(ply: number, generation = 0): NetBoard {
  const history = MOVES.slice(0, ply);
  const recent = history.slice(-5);
  const at = (n: number) => history.slice(0, n).reduce((f, m) => applyMove(f, m), START_FEN);
  return { id: 0, fen: at(ply), lastMove: history.at(-1) ?? null, openingName: "", generation, ply, recent, recentFrom: at(ply - recent.length), history };
}
const standing = (id: string, team: "w" | "b") => ({ id, name: id, team, out: false, points: 0, stageScore: 0, avg: 0, bankMs: 60_000, avgThinkMs: 0, rating: null, powerUps: 0, powerUpsUsed: 0, practice: false, isBot: false, placement: null });

/** The app's match, its page just loaded: nothing known but the seat. */
function reloaded() {
  const m = new NetMatch("TEST", "Ann", async () => []);
  const tell = (msg: object) => (m as unknown as { onMessage(x: object): void }).onMessage({ now: Date.now(), ...msg });
  tell({ t: "welcome", playerId: "me", token: "t", code: "TEST" });
  return { m, tell };
}
const reveal = (ply: number) => ({
  t: "reveal", key: `r${ply}`, stage: 0, roundsPlayed: ply, board: boardAt(ply), fenBefore: boardAt(ply - 1).fen, bestMove: MOVES[ply - 1], playedMove: MOVES[ply - 1], picks: [], drawRule: "random",
  judged: true, expectedAfter: {}, bestExpected: null, standings: [standing("me", "w")], cutoff: 1, until: Date.now() + 3000, slots: [],
});

describe("a page back in a 50 v 50, by its messages", () => {
  it("takes what the votes changed from the lobby's message", () => {
    const { m, tell } = reloaded();
    tell({ t: "lobby", players: [], hostId: null, started: true, lobbySize: 100, voted: { openingMoves: 4, crowdPick: "chaos", crowdStageFrom: { stage: 1, move: 4 } } });
    expect(m.settings).toMatchObject({ openingMoves: 4, crowdPick: "chaos", crowdStageFrom: { stage: 1, move: 4 } });
  });

  it("back during a reveal: shows it, on the board the move was played on", () => {
    const { m, tell } = reloaded();
    tell(reveal(9));
    const { recentFrom, ...before } = boardAt(8);
    expect(m.phase).toMatchObject({ kind: "reveal", board: { ...before, recent: MOVES.slice(4, 8) } });
  });

  it("back during a reveal after rounds it slept through: never on the older board it had", () => {
    const { m, tell } = reloaded();
    const now = Date.now();
    tell({ t: "round", key: "k", stage: 0, round: 3, startsAt: now, deadline: now + 9000, board: boardAt(3), standings: [standing("me", "w")], cutoff: 1, alive: true, botsDoneIn: {}, slots: [], watching: true, moveClock: 15, increment: 0 });
    tell(reveal(9));
    expect(m.phase.kind === "reveal" && m.phase.board.fen).toBe(boardAt(8).fen);
  });
});
