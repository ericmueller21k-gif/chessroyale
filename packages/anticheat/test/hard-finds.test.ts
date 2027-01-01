import { describe, expect, it } from "vitest";
import { mulberry32 } from "@chessroyale/core";
import { hardFindsEvidence, levelShift, type FoundMove } from "../src/hard-finds.ts";

const honest = { carry: 0.6, spread: 0.2 };
/** Made-up moves: each found at the person's chance (moved by `gift` in log odds), or by an engine on a `share` of them. */
function moves(n: number, chance: number, seed: number, { gift = 0, share = 0 } = {}): FoundMove[] {
  const rnd = mulberry32(seed);
  return Array.from({ length: n }, () => {
    const q = 1 / (1 + Math.exp(-(Math.log(chance / (1 - chance)) + gift)));
    return { person: chance, engine: 0.7, found: rnd() < (rnd() < share ? 0.7 : q) };
  });
}
const over = (bar: number, xs: number[]) => xs.filter((x) => x > bar).length;
const runs = (f: (seed: number) => number) => Array.from({ length: 200 }, (_, i) => f(i + 1));

describe("hard finds over many games", () => {
  it("says nothing without a hard move, and speaks for somebody who finds what their level finds", () => {
    expect(hardFindsEvidence([], moves(50, 0.6, 1), honest)).toBe(0);
    const person = runs((s) => hardFindsEvidence(moves(150, 0.1, s), moves(500, 0.6, s + 1000), honest));
    expect(person.sort((a, b) => a - b)[100]).toBeLessThan(0);
    expect(over(3, person)).toBeLessThanOrEqual(4);
  });
  it("finds a steady fifth of engine moves, sooner with more games", () => {
    const at = (n: number) => over(3, runs((s) => hardFindsEvidence(moves(n, 0.1, s, { share: 0.2 }), moves(n * 3, 0.6, s + 1000, { share: 0.2 }), honest)));
    expect(at(150)).toBeGreaterThan(at(40));
    expect(at(150)).toBeGreaterThan(100);
  });
  it("doesn't turn a small lasting gift for hard moves into an engine, however many games", () => {
    const gifted = (spread: number) => over(3, runs((s) => hardFindsEvidence(moves(1000, 0.1, s, { gift: 0.3 }), moves(2000, 0.6, s + 1000), { carry: 0.6, spread })));
    expect(gifted(0.2)).toBeLessThan(gifted(0.01) / 2);
  });
  it("reads how far above their level somebody plays", () => {
    expect(levelShift(moves(3000, 0.5, 5, { gift: 0.5 }))).toBeGreaterThan(0.35);
    expect(Math.abs(levelShift(moves(3000, 0.5, 5)))).toBeLessThan(0.12);
  });
});
