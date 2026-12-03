import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, modeSettings, mulberry32, type Settings } from "@chessroyale/core";
import { chess960Fen } from "../src/chess960.ts";
import { MatchRunner, legalMoves, exchangeNet, timeoutChoices, type EngineLike, type Opening, type ScoredMove } from "../src/index.ts";

const sc = (top: number, ...xs: [string, number][]): ScoredMove[] => xs.map(([move, loss]) => ({ move, loss, expected: top - loss / 100 }));

describe("probe", () => {
  it("chess960 without numbers", () => {
    const fen = chess960Fen(100);
    console.log("960", fen);
    let r: unknown;
    try { r = timeoutChoices(fen, null, []); } catch (e) { r = "THREW " + (e as Error).message; }
    console.log("960 no numbers:", r);
    const lm = legalMoves(fen);
    const s = lm.map((m, i) => ({ move: m, expected: 0.55 - 0.01 * i, loss: i }));
    try { r = timeoutChoices(fen, null, s); } catch (e) { r = "THREW " + (e as Error).message; }
    console.log("960 numbers:", r);
  });
  it("squads no numbers skips a needed recapture", () => {
    // Ruy exchange: 4.Bxc6, black to move, needs to recapture.
    const fen = "r1bqkbnr/1ppp1ppp/p1B5/4p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 0 4";
    const c = timeoutChoices(fen, null, []);
    console.log("recapture options in pool:", c.filter((m) => m.endsWith("c6")), "of", c.length);
  });
  it("winning to level", () => {
    // generic: best 0.95; moves below top lose 50 points (0.45): keeps? threshold min(0.95,0.5)-0.1 = 0.4
    const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    console.log("win->level:", timeoutChoices(START, null, sc(0.95, ["e2e4", 0], ["d2d4", 1], ["g1f3", 2], ["c2c4", 50], ["b1c3", 55])));
  });
});

const ranked = (fen: string) => legalMoves(fen).map((move, i) => ({ move, expected: 0.55 - 0.01 * i }));
const tight: EngineLike = { topMoves: async (fen, n) => ranked(fen).slice(0, n), scoreMoves: async (fen, moves) => ranked(fen).filter((m) => moves.includes(m.move)) };
const humans = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `h${i}`, name: `H${i}`, isBot: false }));
describe("probe runner 960", () => {
  it("50 v 50 freestyle start, nobody picks", async () => {
    const settings: Settings = { ...DEFAULT_SETTINGS, ...modeSettings("crowd"), lobbySize: 6, groupSize: 6, crowdStart: "freestyle" } as Settings;
    const library: Opening[] = [{ id: "start", eco: "", name: "Starting position", family: "Starting position", unusual: false, moves: ["e2e4"], namedPlies: 1, expected: { 0: 0.5, 1: 0.5 } }];
    const runner = new MatchRunner({ settings, rng: mulberry32(3), engines: [tight], library, entrants: humans(6) });
    runner.deal();
    let out: unknown;
    try { const b = (await runner.score(new Map())).boards[0]!; out = [b.fenBefore, b.result.playedMove]; } catch (e) { out = "THREW " + (e as Error).message; }
    console.log("runner 960:", out);
  });
});
