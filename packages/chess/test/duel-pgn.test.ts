import { describe, expect, it } from "vitest";
import { Chess } from "chess.js";
import { gamePgn, pgnFileName, sanMoves } from "../src/duel/index.ts";

// A 1 v 1's moves as PGN (Eric, Dec 13: "download the move list ... however normal chess sites read chess"). The text a chess site reads.
describe("a 1 v 1 game as PGN", () => {
  const at = Date.UTC(2026, 11, 13, 22, 5);
  const mate = ["f2f3", "e7e5", "g2g4", "d8h4"];

  it("the seven tags, the clock and how it ended, then the moves in SAN with their numbers and the result", () => {
    const pgn = gamePgn({ white: "Ann", black: 'Bo "the Bold"', result: "0-1", reason: "checkmate", moves: mate, at, control: { baseSeconds: 180, incrementSeconds: 2 } });
    expect(pgn).toBe(
      [
        '[Event "HunChess ranked 1 v 1"]',
        '[Site "HunChess"]',
        '[Date "2026.12.13"]',
        '[Round "-"]',
        '[White "Ann"]',
        "[Black \"Bo 'the Bold'\"]",
        '[Result "0-1"]',
        '[TimeControl "180+2"]',
        '[Termination "Normal"]',
        "",
        "1. f3 e5 2. g4 Qh4# 0-1",
        "",
      ].join("\n"),
    );
    // (chess.js, as a chess site, reads it back: the same moves, the same tags.)
    const c = new Chess();
    c.loadPgn(pgn);
    expect(c.history()).toEqual(["f3", "e5", "g4", "Qh4#"]);
    expect(c.getHeaders()).toMatchObject({ White: "Ann", Result: "0-1", TimeControl: "180+2" });
  });

  it("the clock with no increment (Rapid 10+0) is written 600+0, which every chess site reads", () => {
    expect(gamePgn({ white: "A", black: "B", result: "1-0", reason: "timeout", moves: ["e2e4"], at, control: { baseSeconds: 600, incrementSeconds: 0 } })).toContain('[TimeControl "600+0"]');
  });

  it("a promotion, castling, a flag and an aborted game", () => {
    expect(sanMoves(["e2e4", "d7d5", "e4d5", "g8f6", "f1b5", "c7c6", "g1f3", "c6b5", "e1g1"])).toEqual(["1. e4", "d5", "2. exd5", "Nf6", "3. Bb5+", "c6", "4. Nf3", "cxb5", "5. O-O"]);
    const promo = ["a2a4", "b7b5", "a4b5", "a7a6", "b5a6", "c8b7", "a6b7", "b8c6", "b7a8q"];
    expect(sanMoves(promo).at(-1)).toBe("5. bxa8=Q");
    expect(gamePgn({ white: "A", black: "B", result: "1-0", reason: "timeout", moves: ["e2e4"], at })).toContain('[Termination "Time forfeit"]');
    const aborted = gamePgn({ white: "A", black: "B", result: "aborted", reason: "abort", moves: [], at });
    expect(aborted).toContain('[Result "*"]');
    expect(aborted.trimEnd().endsWith("\n\n*")).toBe(true);
  });

  it("long games wrap at 80 characters a line, and the file's name is plain", () => {
    const c = new Chess();
    const moves: string[] = [];
    // (A long game: knights out and back, never a repetition's end in the record's eyes: chess.js plays on.)
    for (let i = 0; i < 40; i++) {
      const m = c.moves({ verbose: true })[0]!;
      c.move(m);
      moves.push(m.from + m.to + (m.promotion ?? ""));
      if (c.isGameOver()) break;
    }
    const body = gamePgn({ white: "A", black: "B", result: "1/2-1/2", moves, at }).split("\n\n")[1]!;
    for (const line of body.trimEnd().split("\n")) expect(line.length).toBeLessThanOrEqual(80);
    expect(pgnFileName({ white: "Ann Duel!", black: "Bo", at })).toBe("hunchess-ann-duel-vs-bo-2026-12-13.pgn");
  });
});
