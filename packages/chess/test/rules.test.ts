import { describe, expect, it } from "vitest";
import { mulberry32 } from "@chessroyale/core";
import { readFileSync } from "node:fs";
import { Chess } from "chess.js";
import { applyMove, blunderCost, fenAfter, gameEnd, inCheck, keptEnPassant, legalMoves, pickOpenings, pieceAt, sanLineToUci, sideToMove, START_FEN, startsInCheck, toSan, usableAt, type Opening } from "../src/index.ts";

describe("rules", () => {
  it("lists legal moves in UCI and applies them", () => {
    expect(legalMoves(START_FEN)).toHaveLength(20);
    const fen = applyMove(START_FEN, "e2e4");
    expect(sideToMove(fen)).toBe("b");
    expect(toSan(START_FEN, "g1f3")).toBe("Nf3");
  });

  it("detects mate and repetition", () => {
    expect(gameEnd(START_FEN, sanLineToUci(["f3", "e5", "g4", "Qh4#"]))).toBe("checkmate");
    expect(gameEnd(START_FEN, sanLineToUci(["Nf3", "Nf6", "Ng1", "Ng8", "Nf3", "Nf6", "Ng1", "Ng8"]))).toBe("repetition");
    expect(gameEnd(START_FEN, ["e2e4"])).toBeNull();
  });

  it("handles promotion moves", () => {
    const fen = "8/P7/8/8/8/8/8/k6K w - - 0 1";
    expect(legalMoves(fen)).toContain("a7a8q");
    expect(legalMoves(fen)).toContain("a7a8n");
    expect(fenAfter(["a7a8n"], fen).startsWith("N7")).toBe(true);
  });

  it("legal moves from chess.js's internal generator: the same moves, in the same order, as its public API (the guard on its internals)", () => {
    const publicMoves = (fen: string) => new Chess(fen).moves({ verbose: true }).map((m) => m.from + m.to + (m.promotion ?? ""));
    // (Castling both ways and through check, en passant, promotions with and without a capture, a check to answer.)
    const fixed = [
      "r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1",
      "r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 0 1",
      "r3k2r/8/8/8/2b5/8/8/R3K2R w KQkq - 0 1",
      "4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2",
      "1n2k3/P1P5/8/8/8/8/5p1p/K5N1 w - - 0 1",
      "1n2k3/P1P5/8/8/8/8/5p1p/K5N1 b - - 0 1",
      "4k3/8/8/8/8/8/3q4/4K3 w - - 0 1",
    ];
    let compared = 0;
    for (const fen of fixed) {
      expect(legalMoves(fen), fen).toEqual(publicMoves(fen));
      compared++;
    }
    const rng = mulberry32(7);
    for (let game = 0; game < 10; game++) {
      let fen = START_FEN;
      for (let ply = 0; ply < 100; ply++) {
        const legal = legalMoves(fen);
        expect(legal, fen).toEqual(publicMoves(fen));
        compared++;
        if (!legal.length) break;
        fen = applyMove(fen, legal[Math.floor(rng() * legal.length)]!);
      }
    }
    expect(compared).toBeGreaterThan(500);
  });
});

describe("the en passant square the engine keeps (keptEnPassant; the Battle Tower's audit 1, finding 1)", () => {
  // (Black's f7-f5 past White's e5 pawn: en passant on f6.)
  const live = "4k3/8/8/4Pp2/8/8/8/4K3 w - f6 0 2";
  const ep = (fen: string) => keptEnPassant(fen).split(" ")[3];

  it("kept while it and the square behind it are empty, the pawn there and a capture legal", () => {
    expect(keptEnPassant(live)).toBe(live);
    expect(legalMoves(live)).toContain("e5f6");
    // (Black to move: White's d2-d4 past Black's e4 pawn.)
    expect(ep("4k3/8/8/8/3Pp3/8/8/4K3 b - d3 0 1")).toBe("d3");
    expect(keptEnPassant(START_FEN)).toBe(START_FEN);
  });

  it("dropped for a piece on the square behind it: chess.js would still list the capture, Stockfish doesn't (the audit's case)", () => {
    const behind = "4k3/5n2/8/4Pp2/8/8/8/4K3 w - f6 0 2";
    expect(legalMoves(behind)).toContain("e5f6");
    expect(keptEnPassant(behind)).toBe(behind.replace(" f6 ", " - "));
    expect(legalMoves(keptEnPassant(behind))).not.toContain("e5f6");
    expect(ep("4k3/8/8/8/3Pp3/8/3N4/4K3 b - d3 0 1")).toBe("-");
  });

  it("dropped for a piece on it, the pawn gone, no pawn beside it, a capture that isn't legal, or the wrong rank", () => {
    expect(ep("4k3/8/5n2/4Pp2/8/8/8/4K3 w - f6 0 2")).toBe("-");
    expect(ep("4k3/8/8/4P3/8/8/8/4K3 w - f6 0 2")).toBe("-");
    expect(ep("4k3/8/8/5p2/8/8/8/4K3 w - f6 0 2")).toBe("-");
    // (exf6 would open the fifth rank to Black's rook on h5: White's king on a5 in check.)
    expect(ep("4k3/8/8/K3Pp1r/8/8/8/8 w - f6 0 2")).toBe("-");
    expect(ep("4k3/8/8/4Pp2/8/8/8/4K3 w - f3 0 2")).toBe("-");
  });
});

describe("pickOpenings", () => {
  const make = (i: number, family: string, unusual: boolean, e = 0.5): Opening => ({
    id: `o${i}`,
    eco: "C00",
    name: family,
    family,
    unusual,
    moves: Array.from({ length: 21 }, (_, k) => ["g1f3", "g8f6", "f3g1", "f6g8"][k % 4]!),
    namedPlies: 21,
    expected: { 20: e, 21: e },
  });
  const lib = [
    ...Array.from({ length: 20 }, (_, i) => make(i, `F${i % 10}`, false)),
    ...Array.from({ length: 4 }, (_, i) => make(100 + i, `U${i}`, true)),
    make(200, "Lopsided", false, 0.8),
  ];

  it("picks classic and unusual lines from different families, inside the balance window", () => {
    const picks = pickOpenings(mulberry32(1), lib, { classic: 7, unusual: 1 }, 20, [0.4, 0.6]);
    expect(picks).toHaveLength(8);
    expect(picks.filter((p) => p.unusual)).toHaveLength(1);
    expect(new Set(picks.map((p) => p.family)).size).toBe(8);
    expect(picks.some((p) => p.family === "Lopsided")).toBe(false);
  });

  it("never picks a line that leaves the side to move in check, in any mode (Eric, Nov 26: the Steinitz Gambit's 4...Qh4+)", () => {
    const library = JSON.parse(readFileSync(new URL("../data/openings.json", import.meta.url), "utf8")) as Opening[];
    const steinitz = library.find((o) => o.name.includes("Steinitz Gambit") && startsInCheck(o, 8))!;
    expect(steinitz).toBeTruthy();
    expect(usableAt(steinitz, 8, [0, 1])).toBe(false);
    for (const plies of [8, 9, 10, 11, 12]) {
      for (const o of library) if (usableAt(o, plies, [0, 1])) expect(inCheck(fenAfter(o.moves.slice(0, plies))), `${o.name} at ${plies}`).toBe(false);
      for (let seed = 1; seed <= 20; seed++)
        for (const o of pickOpenings(mulberry32(seed), library, { classic: 8, unusual: 1 }, plies, [0.3, 0.7])) expect(startsInCheck(o, plies)).toBe(false);
    }
  });
});

describe("what a blunder costs (the God King's Last Stand names it)", () => {
  const after = (sans: string[]) => fenAfter(sanLineToUci(sans));
  it("a piece the boss's reply wins outright: loses your knight, your queen", () => {
    // QGD Exchange: Ne4?? and dxe4 takes the knight; nothing takes back.
    const qgd = after(["d4", "d5", "c4", "e6", "Nc3", "Nf6", "cxd5", "exd5", "Bg5", "c6"]);
    expect(blunderCost(qgd, "c3e4", "d5e4")).toEqual({ kind: "piece", piece: "n" });
    // Open Sicilian: Qg4?? and Bxg4 takes the queen.
    const sic = after(["e4", "c5", "Nf3", "d6", "d4", "cxd4", "Nxd4", "Nf6", "Nc3", "Nc6"]);
    expect(blunderCost(sic, "d1g4", "c8g4")).toEqual({ kind: "piece", piece: "q" });
    // Taken by a bishop that can be taken back: still a queen for a bishop.
    expect(blunderCost("4k3/8/8/2b5/8/8/3Q1P2/3RK3 w - - 0 1", "d2e3", "c5e3")).toEqual({ kind: "piece", piece: "q" });
  });

  it("an even trade isn't a lost piece; a pawn isn't named either: the chances say it", () => {
    // Qd4 is guarded by the knight: Qxd4 Nxd4 is a queen trade.
    expect(blunderCost("4k3/8/8/3q4/3Q4/8/2N5/4K3 w - - 0 1", "e1f1", "d5d4")).toEqual({ kind: "chances" });
    // The reply takes a pawn.
    expect(blunderCost(after(["e4", "d5"]), "a2a3", "d5e4")).toEqual({ kind: "chances" });
    expect(blunderCost(after(["e4", "e5", "Nf3", "Nc6", "Bc4", "Nd4"]), "f3e5", "d8g5")).toEqual({ kind: "chances" });
  });

  it("a forced mate: a quick one first, a long one after a lost piece", () => {
    const fool = after(["f3", "e5"]);
    expect(blunderCost(fool, "g2g4", "d8h4", 1)).toEqual({ kind: "mate", in: 1 });
    const qgd = after(["d4", "d5", "c4", "e6", "Nc3", "Nf6", "cxd5", "exd5", "Bg5", "c6"]);
    expect(blunderCost(qgd, "c3e4", "d5e4", 3)).toEqual({ kind: "mate", in: 3 });
    expect(blunderCost(qgd, "c3e4", "d5e4", 9)).toEqual({ kind: "piece", piece: "n" });
    expect(blunderCost(qgd, "a2a3", "h7h6", 9)).toEqual({ kind: "mate", in: 9 });
  });

  it("no reply, or one that isn't legal there: the chances", () => {
    const qgd = after(["d4", "d5", "c4", "e6", "Nc3", "Nf6", "cxd5", "exd5", "Bg5", "c6"]);
    expect(blunderCost(qgd, "c3e4")).toEqual({ kind: "chances" });
    expect(blunderCost(qgd, "c3e4", "e2e4")).toEqual({ kind: "chances" });
  });
});

describe("pieceAt reads a drawn position, not a game (Nov 28)", () => {
  it("a board drawn without a king (a moment's piece in the air) is read, never thrown on", () => {
    // (The Stranger's Storm threw the white king off e1 for a moment: chess.js's "missing white king" took the screen down.)
    const kingless = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQ1BNR w kq - 0 1";
    expect(() => pieceAt(kingless, "e1")).not.toThrow();
    expect(pieceAt(kingless, "e1")).toBeNull();
    expect(pieceAt(kingless, "d1")).toEqual({ color: "w", type: "q" });
    expect(pieceAt("8/8/8/8/8/8/8/8 w - - 0 1", "a1")).toBeNull();
  });
});
