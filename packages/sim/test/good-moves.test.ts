import { describe, expect, it } from "vitest";
import { mulberry32 } from "@chessroyale/core";
import { goodMovesEvidence, type FoundMove } from "../scripts/anticheat-hard-finds/good-moves.ts";

/** Made-up games: a quarter of the moves hard (a person finds 1 in 10), the rest easier; each found by the person (`gift`: better than their level, in log odds) or by an engine on a `share`. */
function moves(n: number, seed: number, { gift = 0, share = 0 } = {}): FoundMove[] {
  const rnd = mulberry32(seed);
  return Array.from({ length: n }, (_, i) => {
    const person = i % 4 ? 0.55 : 0.1;
    const q = 1 / (1 + ((1 - person) / person) * Math.exp(-gift));
    return { person, engine: 0.75, found: rnd() < (rnd() < share ? 0.75 : q) };
  });
}
/** How many of 120 made-up players read past 20 to 1. */
const over = (f: (seed: number) => number) => Array.from({ length: 120 }, (_, i) => f(i + 1)).filter((x) => x > 3).length;

describe("good moves over many games", () => {
  it("speaks for a person who plays as their level does", () => {
    expect(goodMovesEvidence([])).toBe(0);
    expect(goodMovesEvidence(moves(600, 1))).toBeLessThan(0);
    expect(over((s) => goodMovesEvidence(moves(300, s)))).toBeLessThanOrEqual(3);
  });
  it("finds an engine on a quarter of the moves, sooner with more games", () => {
    const at = (n: number) => over((s) => goodMovesEvidence(moves(n, s, { share: 0.25 })));
    expect(at(600)).toBeGreaterThan(at(100));
    expect(at(600)).toBeGreaterThan(90);
  });
  it("doesn't turn a person a little better than their level into an engine, however many games", () => {
    const flagged = (spread: number) => over((s) => goodMovesEvidence(moves(1500, s, { gift: 0.3 }), spread));
    expect(flagged(0.22)).toBeLessThan(flagged(0.01) / 2);
  });
  it("weighs a hard move found more than an easy one", () => {
    const one = (person: number) => goodMovesEvidence([{ person, engine: 0.75, found: true }]);
    expect(one(0.05)).toBeGreaterThan(one(0.3));
  });
});
