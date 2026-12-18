import { gameEtchings, gameStats, type EtchMove } from "@chessroyale/core";
import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import { START_FEN, etchMove, etchMoves, etchPlies, applyMove } from "../src/index.ts";

/** A PGN's moves as UCI, from its start (or a FEN). */
function uciOf(pgn: string, fen?: string): string[] {
  const c = fen ? new Chess(fen) : new Chess();
  for (const san of pgn.replace(/\d+\.(\.\.)?/g, " ").split(/\s+/).filter((t) => t && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t))) c.move(san);
  return c.history({ verbose: true }).map((m) => m.from + m.to + (m.promotion ?? ""));
}
/** One side's read moves. */
const side = (start: string, ucis: string[], color: "w" | "b"): EtchMove[] => etchMoves(start, ucis).filter((m) => m.color === color).map((m) => m.move);

describe("etchMoves on real games (Scoresheets' counting, Dec 17)", () => {
  // Morphy vs the Duke of Brunswick and Count Isouard, Paris 1858 (the Opera Game).
  const opera = uciOf(
    "1.e4 e5 2.Nf3 d6 3.d4 Bg4 4.dxe5 Bxf3 5.Qxf3 dxe5 6.Bc4 Nf6 7.Qb3 Qe7 8.Nc3 c6 9.Bg5 b5 10.Nxb5 cxb5 11.Bxb5+ Nbd7 12.O-O-O Rd8 13.Rxd7 Rxd7 14.Rd1 Qe6 15.Bxd7+ Nxd7 16.Qb8+ Nxb8 17.Rd8# 1-0",
  );
  it("the Opera Game, White: what was taken and by what, moves and checks by piece, the mate", () => {
    const s = gameStats(side(START_FEN, opera, "w"), { won: true });
    expect(s.taken).toEqual({ pawn: 3, knight: 1, bishop: 1, rook: 1, queen: 0 });
    expect(s.by).toEqual({ pawn: 1, knight: 1, bishop: 2, rook: 1, queen: 1, king: 0 });
    expect(s.moves).toEqual({ pawn: 3, knight: 3, bishop: 4, rook: 4, queen: 3, king: 1 });
    expect(s.checks).toEqual({ pawn: 0, knight: 0, bishop: 2, rook: 1, queen: 1, king: 0 });
    expect([s.mates, s.wins, s.promotions, s.enPassant]).toEqual([1, 1, 0, 0]);
    const add = gameEtchings(s);
    expect(add["pieces"]?.count).toBe(6);
    expect(add["rooks-by-bishop"]?.count).toBe(1);
    expect(add["bishops-by-queen"]?.count).toBe(1);
    expect(add["knights-by-rook"]?.count).toBe(1);
    expect(add["rooks-rampart"]).toEqual({ count: 1, moves: 4, checks: 1 });
    expect(add["bishops-mitre"]).toEqual({ count: 2, moves: 4, checks: 2 });
  });
  it("the Opera Game, Black: a queen taken with a knight (16...Nxb8)", () => {
    const s = gameStats(side(START_FEN, opera, "b"));
    expect(s.taken).toEqual({ pawn: 1, knight: 2, bishop: 1, rook: 1, queen: 1 });
    expect(gameEtchings(s)["queens-by-knight"]?.count).toBe(1);
    expect(s.mates + s.wins).toBe(0);
  });
  // Teed vs Delmar, New York 1896.
  it("Teed vs Delmar: the queen's sacrifice with check, taken by a rook, then a bishop's mate", () => {
    const g = uciOf("1.d4 f5 2.Bg5 h6 3.Bf4 g5 4.Bg3 f4 5.e3 h5 6.Bd3 Rh6 7.Qxh5+ Rxh5 8.Bg6# 1-0");
    const w = gameStats(side(START_FEN, g, "w"));
    expect(w.checks).toEqual({ pawn: 0, knight: 0, bishop: 1, rook: 0, queen: 1, king: 0 });
    expect(w.mates).toBe(1);
    expect(gameEtchings(w)["pawns-by-queen"]?.count).toBe(1);
    expect(gameEtchings(gameStats(side(START_FEN, g, "b")))["queens-by-rook"]?.count).toBe(1);
  });
  // The Saavedra position (1895): Black's rook checks four times, then 6.c8=R!, the underpromotion.
  it("the Saavedra study: an underpromotion to a rook, and checks by Black's rook", () => {
    const fen = "8/8/1KP5/3r4/8/8/8/k7 w - - 0 1";
    const g = uciOf("1.c7 Rd6+ 2.Kb5 Rd5+ 3.Kb4 Rd4+ 4.Kb3 Rd3+ 5.Kc2 Rd4 6.c8=R Ra4 7.Kb3", fen);
    const w = gameStats(side(fen, g, "w"));
    expect([w.promotions, w.underpromotions]).toEqual([1, 1]);
    expect(gameEtchings(w)["underpromotions"]?.count).toBe(1);
    const b = gameStats(side(fen, g, "b"));
    expect(b.checks.rook).toBe(4);
    expect(b.moves.rook).toBe(6);
  });
});

describe("etchMove's edge cases", () => {
  it("en passant: a pawn taken by a pawn on an empty square", () => {
    const g = uciOf("1.e4 a6 2.e5 d5 3.exd6");
    const w = etchMoves(START_FEN, g).filter((m) => m.color === "w");
    expect(w[2]!.move).toEqual({ piece: "p", captured: "p", enPassant: true });
    expect(gameEtchings(gameStats(w.map((m) => m.move)))["en-passant"]?.count).toBe(1);
  });
  it("a promotion with a capture is a pawn capture and a promotion, and its check is the new queen's", () => {
    const r = etchMove("r3k3/1P6/8/8/8/8/8/4K3 w - - 0 1", "b7a8q");
    expect(r!.move).toEqual({ piece: "p", captured: "r", promotion: "q", checkers: ["q"] });
  });
  it("a king capture", () => {
    expect(etchMove("8/8/8/4k3/4P3/8/8/4K3 b - - 0 1", "e5e4")!.move).toEqual({ piece: "k", captured: "p" });
  });
  it("a discovered check counts the piece giving it; a double check counts both", () => {
    // The knight on d4 steps away, the bishop on b2 checks the king on g7.
    expect(etchMove("8/6k1/8/8/3N4/8/1B6/4K3 w - - 0 1", "d4b5")!.move).toEqual({ piece: "n", checkers: ["b"] });
    // The knight moves to f5, checking the king on g7 and opening the bishop's line too.
    expect(etchMove("8/6k1/8/8/3N4/8/1B6/4K3 w - - 0 1", "d4f5")!.move.checkers!.slice().sort()).toEqual(["b", "n"]);
  });
  it("castling moves the king and its rook and takes nothing (Chess960's king-onto-rook too)", () => {
    expect(etchMove("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1", "e1g1")!.move).toEqual({ piece: "k", castle: true });
    const c960 = "bbnrk1rq/pp2p1pp/2ppn3/5p2/8/3NNP1P/PPPPP1P1/BB1RK1RQ w GDgd - 0 1";
    const r = etchMove(c960, "e1g1");
    expect(r!.move.castle).toBe(true);
    expect(r!.move.captured).toBeUndefined();
  });
  it("a move that isn't the position's stops the reading there, never a made-up capture", () => {
    expect(etchMoves(START_FEN, ["e2e4", "e2e4", "d7d5"])).toHaveLength(1);
    expect(etchMove(START_FEN, "e4e5")).toBeNull();
  });
  it("etchPlies reads chosen plies of a history from their own positions", () => {
    const g = uciOf("1.e4 d5 2.exd5 Qxd5");
    const got = etchPlies(g, [3, 2, 9]);
    expect(got.map((x) => [x.ply, x.color, x.move.piece, x.move.captured])).toEqual([
      [2, "w", "p", "p"],
      [3, "b", "q", "p"],
    ]);
    expect(applyMove(START_FEN, g[0]!)).toContain("4P3");
  });
});
