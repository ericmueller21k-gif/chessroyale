import { describe, expect, it } from "vitest";
import { heldBoss, type BossView, type Phase } from "../src/game.ts";

/** His move is held back until his moments have played: nothing beside the board reads it before (2026-12-28-held-move.md). */
describe("the boss's move while it's held back", () => {
  const shown = { board: { history: ["e2e4"] } } as unknown as BossView;
  it("shows the position on his screen while he thinks, and the battle as it is at every other time", () => {
    expect(heldBoss({ kind: "boss", boss: shown, until: 0, thinking: true })).toBe(shown);
    expect(heldBoss({ kind: "boss", boss: shown, until: 0 })).toBeNull();
    expect(heldBoss({ kind: "play" } as unknown as Phase)).toBeNull();
  });
});
