import { describe, expect, it } from "vitest";
import { RANKED_1V1, rankView } from "@chessroyale/core";
import { endsGame, type DuelEnd } from "@chessroyale/chess/duel";
import { DuelCues, lowTimeMs, tabWords } from "../src/duel-cues.ts";
import type { DuelSnapshot } from "../src/duel.ts";

/** What a 1 v 1 tells you besides the board (Dec 30): its three sounds, and the tab's title. */

const T0 = 1_800_000_000_000;
const side = { uid: "u", name: "Ann", look: null, rank: rankView(null) };
/** White to move (you), both first moves made, `left` s on your clock. */
const game = (left: number, over: Partial<DuelSnapshot> = {}): DuelSnapshot => ({
  code: "ABCDE", bot: false, you: "w", phase: "play", players: { w: side, b: side }, versusAt: T0, voteAt: T0, voteEndsAt: T0, picks: { w: null, b: null },
  control: "bullet", clock: { baseSeconds: 60, incrementSeconds: 1 }, startsAt: T0, fen: "", moves: ["e2e4", "e7e5"], sans: [], lastMove: null,
  clocks: { w: left * 1000, b: 60_000 }, turnAt: T0, running: true, firstMoveBy: null, drawOffer: null, canOffer: { w: true, b: true }, connected: { w: true, b: true }, end: null, outcome: null, gone: null, ...over,
});
const draw: DuelEnd = { result: "1/2-1/2", reason: "stalemate", by: null, at: T0 };

it("a check is known once, by whose move gave it, as it's played; not mate, not one there before the screen (Eric, Dec 30)", () => {
  const cues = new DuelCues();
  const at = (sans: string[], over: Partial<DuelSnapshot> = {}) => (cues.step(game(60, { sans, moves: sans.map(() => "a2a3"), ...over }), T0), cues.check);
  expect(at(["e4", "e5", "Qh5", "Nc6", "Qxf7+"])).toBeNull();
  expect(at(["e4", "e5", "Qh5", "Nc6", "Qxf7+", "Kxf7"])).toBeNull();
  expect(at(["e4", "e5", "Qh5", "Nc6", "Qxf7+", "Kxf7", "Bc4+"])).toBe("w");
  expect(at(["e4", "e5", "Qh5", "Nc6", "Qxf7+", "Kxf7", "Bc4+"])).toBeNull();
  expect(at(["e4", "e5", "Qh5", "Nc6", "Qxf7+", "Kxf7", "Bc4+", "Qe7+"])).toBe("b");
  expect(at(["e4", "e5", "Qh5", "Nc6", "Qxf7+", "Kxf7", "Bc4+", "Qe7+", "Qf7#"], { phase: "over", end: draw })).toBeNull();
});

describe("your clock running low", () => {
  it("sounds once a game as it passes 10 s in Bullet and 20 s in the longer games, and never again as the increments carry it back over", () => {
    expect(lowTimeMs("bullet")).toBe(10_000);
    for (const id of ["blitz", "blitz-rapid", "rapid-7-2", "rapid-10-0"]) expect(lowTimeMs(id), id).toBe(20_000);
    const c = new DuelCues();
    expect(c.step(game(12), T0)).toEqual([]);
    expect(c.step(game(12), T0 + 1900)).toEqual([]);
    expect(c.step(game(12), T0 + 2000)).toEqual(["duelLow"]);
    expect(c.step(game(12), T0 + 2100)).toEqual([]);
    expect(c.step(game(11), T0)).toEqual([]);
    expect(c.step(game(11), T0 + 1500)).toEqual([]);
  });
  it("is quiet for the other player's clock, and for a game first seen already low (a reload)", () => {
    const theirs = new DuelCues();
    const s = game(60, { you: "b", clocks: { w: 11_000, b: 60_000 } });
    for (const ms of [0, 2000, 9000]) expect(theirs.step(s, T0 + ms)).toEqual([]);
    const back = new DuelCues();
    for (const ms of [0, 500, 3000]) expect(back.step(game(8), T0 + ms)).toEqual([]);
  });
});

describe("draws", () => {
  it("an offer to you sounds once as it comes; your own, and one already there after a reload, don't", () => {
    const c = new DuelCues();
    expect(c.step(game(60), T0)).toEqual([]);
    expect(c.step(game(60, { drawOffer: "w" }), T0)).toEqual([]);
    expect(c.step(game(60, { drawOffer: "b" }), T0)).toEqual(["duelOffer"]);
    expect(c.step(game(60, { drawOffer: "b" }), T0)).toEqual([]);
    expect(c.step(game(60), T0)).toEqual([]);
    expect(c.step(game(60, { drawOffer: "b" }), T0)).toEqual(["duelOffer"]);
    expect(new DuelCues().step(game(60, { drawOffer: "b" }), T0)).toEqual([]);
  });
  it("a game you saw drawn sounds once, a move's result a moment behind it too; one opened after its end, or won, doesn't", () => {
    const c = new DuelCues();
    c.step(game(60), T0);
    expect(c.step(game(60, { phase: "over" }), T0)).toEqual([]);
    expect(c.step(game(60, { phase: "over", end: draw }), T0)).toEqual(["duelDraw"]);
    expect(c.step(game(60, { phase: "over", end: draw }), T0)).toEqual([]);
    expect(new DuelCues().step(game(60, { phase: "over", end: draw }), T0)).toEqual([]);
    const won = new DuelCues();
    won.step(game(60), T0);
    expect(won.step(game(60, { phase: "over", end: { ...draw, result: "1-0", reason: "checkmate" } }), T0)).toEqual([]);
  });
});

describe("the tab's title in another tab", () => {
  it("the game found until you've looked, then your move and only then", () => {
    for (const phase of ["waiting", "versus", "vote", "overlay"] as const) {
      expect(tabWords(game(60, { phase, moves: [] }), false), phase).toBe("duel.tabFound");
      expect(tabWords(game(60, { phase, moves: [] }), true), phase).toBeNull();
    }
    expect(tabWords(game(60, { moves: [] }), false)).toBe("duel.yourMove");
    expect(tabWords(game(60, { moves: [], you: "b" }), false)).toBe("duel.tabFound");
    expect(tabWords(game(60), true)).toBe("duel.yourMove");
    expect(tabWords(game(60, { pending: { move: "g1f3", at: T0 } }), true)).toBeNull();
    expect(tabWords(game(60, { moves: ["e2e4"] }), true)).toBeNull();
  });
  it("the page's own title once it's over, for a bot's game, and for a game opened by its link that hasn't let you in (a guest)", () => {
    expect(tabWords(game(60, { phase: "over", end: draw }), false)).toBeNull();
    expect(tabWords(game(60, { phase: "over" }), false)).toBeNull();
    expect(tabWords(game(60, { code: null, bot: true }), false)).toBeNull();
    expect(tabWords(game(60, { phase: "waiting", moves: [], back: true }), false)).toBeNull();
    expect(tabWords(game(60, { gone: "That game has ended." }), false)).toBeNull();
  });
});

it("a move that ends the game by itself is known at once (no \"Your move\" after a stalemate)", () => {
  const start = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
  expect(endsGame(start, [])).toBe(false);
  expect(endsGame("7k/5Q2/6K1/8/8/8/8/8 b - - 1 60", [])).toBe(true);
  expect(endsGame("7k/8/6K1/8/8/8/8/8 b - - 0 60", [])).toBe(true);
  expect(endsGame("7k/8/6K1/8/8/8/8/R7 b - - 100 90", [])).toBe(true);
  const dance = ["g1f3", "g8f6", "f3g1", "f6g8"];
  expect(endsGame("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 4 3", dance)).toBe(false);
  expect(endsGame("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 8 5", [...dance, ...dance])).toBe(true);
  // (It remembers the last game it walked: a third time a few moves on, another game's moves, and the first again.)
  const other = ["b1c3", "b8c6", "c3b1", "c6b8"];
  const start8 = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 8 5";
  const after9 = "rnbqkbnr/pppppppp/8/8/8/5N2/PPPPPPPP/RNBQKB1R b KQkq - 9 5";
  expect(endsGame(after9, [...dance, ...dance, "g1f3"])).toBe(true);
  expect(endsGame(after9, [...other, ...other, "g1f3"])).toBe(false);
  expect(endsGame(start8, [...dance, ...other])).toBe(true);
  expect(endsGame(after9, [...dance, ...other, "g1f3"])).toBe(false);
  expect(RANKED_1V1.drawHoldMs).toBeLessThan(2000);
});
