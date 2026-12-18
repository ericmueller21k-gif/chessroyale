import { describe, expect, it } from "vitest";
import { RANKED_1V1 } from "@chessroyale/core";
import { botTakesDraw } from "../src/duel/index.ts";

/** The bot's answer to your draw offer (RANKED_1V1.bot.draw; docs/decisions/2026-12-02-bot-draw-offer.md). */
const S = RANKED_1V1.bot.draw;
const START = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";
/** Rooks and pawns: two pieces besides kings and pawns. */
const ROOKS = "r3k3/pp3ppp/8/8/8/8/PP3PPP/4K2R w - - 0 30";
/** White a queen up, the middlegame. */
const QUEEN_UP = "r1b1kb1r/pppp1ppp/2n2n2/4p3/4P3/2N2N2/PPPPQPPP/R1B1KB1R w KQkq - 0 6";

describe("a bot's answer to your draw offer", () => {
  it("in the opening it plays on when about level, whatever its look says", () => {
    for (const expected of [0.5 - S.behind + 0.01, 0.5, 0.5 + S.level, 0.7]) expect(botTakesDraw({ fen: START, bot: "b", ply: 1, expected })).toBe(false);
  });

  it("clearly worse, it takes the draw at any point", () => {
    expect(botTakesDraw({ fen: START, bot: "b", ply: 1, expected: 0.5 - S.behind - 0.01 })).toBe(true);
    expect(botTakesDraw({ fen: START, bot: "w", ply: 60, expected: 0.1 })).toBe(true);
  });

  it(`past the opening (${S.fromPly} plies), level or worse it takes it; better, it declines`, () => {
    expect(botTakesDraw({ fen: START, bot: "b", ply: S.fromPly, expected: 0.5 })).toBe(true);
    expect(botTakesDraw({ fen: START, bot: "b", ply: S.fromPly, expected: 0.5 + S.level - 0.01 })).toBe(true);
    expect(botTakesDraw({ fen: START, bot: "b", ply: S.fromPly, expected: 0.5 + S.level + 0.01 })).toBe(false);
    expect(botTakesDraw({ fen: START, bot: "b", ply: S.fromPly - 1, expected: 0.5 })).toBe(false);
  });

  it(`with ${S.fewPieces} or fewer pieces besides kings and pawns, about level is enough at any ply`, () => {
    expect(botTakesDraw({ fen: ROOKS, bot: "w", ply: 10, expected: 0.5 + S.fewLevel - 0.01 })).toBe(true);
    expect(botTakesDraw({ fen: ROOKS, bot: "w", ply: 10, expected: 0.5 + S.fewLevel + 0.01 })).toBe(false);
  });

  it("with no look in time, the material decides: a queen down takes it, a queen up declines; level takes it only late with few pieces", () => {
    expect(botTakesDraw({ fen: QUEEN_UP, bot: "b", ply: 10, expected: null })).toBe(true);
    expect(botTakesDraw({ fen: QUEEN_UP, bot: "w", ply: 10, expected: null })).toBe(false);
    expect(botTakesDraw({ fen: START, bot: "b", ply: 1, expected: null })).toBe(false);
    expect(botTakesDraw({ fen: ROOKS, bot: "w", ply: S.fromPly, expected: null })).toBe(true);
    expect(botTakesDraw({ fen: ROOKS, bot: "w", ply: S.fromPly - 1, expected: null })).toBe(false);
    // (A look that came back broken counts as none.)
    expect(botTakesDraw({ fen: QUEEN_UP, bot: "w", ply: 10, expected: Number.NaN })).toBe(false);
  });
});
