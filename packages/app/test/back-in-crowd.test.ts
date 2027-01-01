import { h, render } from "preact";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { START_FEN, applyMove, type NetBoard } from "@chessroyale/chess";
import { modeSettings } from "@chessroyale/core";
import type { GameView } from "../src/game.ts";
import { seenKey, useReplay } from "../src/hooks.ts";
import { NetMatch } from "../src/net.ts";
import { El, stubPage } from "./fake-page.ts";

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

  it("back during a reveal of a capture (a raid's banner reads them): the board before it doesn't have it taken yet", () => {
    const { m, tell } = reloaded();
    const took = (ply: number) => ({ ply, side: "w", from: "f3", to: "e5", piece: "p", color: "b" });
    tell({ ...reveal(9), board: { ...boardAt(9), captures: [took(3), took(9)] } });
    expect(m.phase.kind === "reveal" && m.phase.board.captures).toEqual([took(3)]);
  });

  it("back during a reveal after rounds it slept through: never on the older board it had", () => {
    const { m, tell } = reloaded();
    const now = Date.now();
    tell({ t: "round", key: "k", stage: 0, round: 3, startsAt: now, deadline: now + 9000, board: boardAt(3), standings: [standing("me", "w")], cutoff: 1, alive: true, botsDoneIn: {}, slots: [], watching: true, moveClock: 15, increment: 0 });
    tell(reveal(9));
    expect(m.phase.kind === "reveal" && m.phase.board.fen).toBe(boardAt(8).fen);
  });
});

describe("the replay as a board comes up", () => {
  let steps: number[];
  beforeEach(() => {
    vi.useFakeTimers();
    stubPage();
    steps = [];
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  /** The plies shown, one by one, as `board` comes up on a page that has never seen it, or last saw it at ply `seen`. */
  async function shown(board: NetBoard, settings: object, boss: object | null = null, seen?: number) {
    const match = { seen: new Map(seen === undefined ? [] : [[seenKey(board), seen]]), settings: { ...modeSettings("crowd"), ...settings }, boss } as unknown as GameView;
    const Shows = () => {
      const { fen } = useReplay(match, board, 0);
      const ply = [...Array(board.ply + 1).keys()].find((n) => boardAt(n).fen === fen)!;
      if (steps.at(-1) !== ply) steps.push(ply);
      return null;
    };
    render(h(Shows, {}), new El("div") as never);
    await vi.advanceTimersByTimeAsync(20_000);
    return steps;
  }

  it("a new game's opening plays out from its start", async () => {
    expect(await shown(boardAt(8), { openingMoves: 4 })).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  });
  it("a running game shows its last move alone", async () => {
    expect(await shown(boardAt(12), { openingMoves: 4 })).toEqual([11, 12]);
  });
  it("a boss battle you're back in shows its last move alone (a tower floor from 51 up, no loading card before your move)", async () => {
    expect(await shown(boardAt(12), { raid: true }, {})).toEqual([11, 12]);
  });
  it("in a boss battle you've been in all along, every move since you last saw the board still plays: two together, both", async () => {
    expect(await shown(boardAt(12), { raid: true }, {}, 10)).toEqual([10, 11, 12]);
  });
  it("with no opening, from its first move on", async () => {
    expect(await shown(boardAt(1), { openingMoves: 0 })).toEqual([0, 1]);
    steps = [];
    expect(await shown(boardAt(3), { openingMoves: 0 })).toEqual([2, 3]);
  });
  it("a new game during the match (Play on or start over?) plays its opening out too", async () => {
    expect(await shown(boardAt(8, 1), { openingMoves: 0, crowdStageFrom: { stage: 1, move: 4 } })).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  });
});
