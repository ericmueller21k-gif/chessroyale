import { describe, expect, it } from "vitest";
import { CRYSTAL_BALL } from "@chessroyale/core";
import { bossOnScreen, type BossView, type Phase } from "../src/game.ts";

/** His move is held back until his moments have played: nothing beside the board reads it before (2026-12-28-held-move.md). */
describe("the boss's move while it's held back", () => {
  const view = (history: string[], more: object = {}, powers: object = {}, fen = history.join(" ")) =>
    ({ board: { history, fen }, powers: { turn: 3, ultNext: false, ...powers }, ...more }) as unknown as BossView;
  const thinks = (boss: BossView, thinking = true) => ({ kind: "boss", boss, until: 0, ...(thinking ? { thinking } : {}) }) as Phase;
  const shown = view(["e2e4"]);

  it("his move not in the game yet: the battle as it is, so what you do meanwhile shows at once", () => {
    const live = view(["e2e4"], {}, { ultNext: true });
    expect(bossOnScreen(thinks(shown), live)).toBe(live);
  });

  it("his move in and not on screen: the position his screen shows, until it plays", () => {
    const live = view(["e2e4", "e7e5"], { result: "boss" }, { ultNext: true });
    expect(bossOnScreen(thinks(shown), live)).toEqual(shown);
    expect(bossOnScreen(thinks(shown, false), live)).toBe(live);
    expect(bossOnScreen({ kind: "play" } as unknown as Phase, live)).toBe(live);
  });

  it("a step of his that changes the board with no move, or a history cut short, is held the same", () => {
    expect(bossOnScreen(thinks(shown), view(["e2e4"], {}, {}, "hopped"))).toEqual(shown);
    expect(bossOnScreen(thinks(view(["e2e4", "e7e5", "g1f3"])), view(["e2e4"]))!.board.history).toHaveLength(3);
  });

  it("held, what you did while he thought still shows: the trigger pressed this turn, and your Crystal Ball", () => {
    const live = view(["e2e4", "e7e5"]);
    expect(bossOnScreen(thinks(shown), live, 3)!.powers!.ultNext).toBe(true);
    expect(bossOnScreen(thinks(shown), live, 2)!.powers!.ultNext).toBe(false);
    const [ball, pair] = [{ item: CRYSTAL_BALL, holder: "you" }, { item: "pawn-pair", holder: "you" }];
    const used = { ...ball, used: { at: 1, by: "you" } };
    const held = bossOnScreen(thinks(view(["e2e4"], { towerItems: [ball, pair] })), view(["e2e4", "e7e5"], { towerItems: [used, { ...pair, landed: { square: "a2", piece: "p", at: 1 } }] }))!;
    expect(held.towerItems).toEqual([used, pair]);
    expect(held.board.history).toHaveLength(1);
  });
});
