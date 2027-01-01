import { describe, expect, it } from "vitest";
import type { DuelMove } from "../src/duel-fairplay.ts";
import { plainAnswers } from "../src/plain-answers.ts";

/** A game of 20 moves past the opening: every fourth a recapture. `t`: the time of an ordinary move and of taking back (s), given a number that varies. */
const game = (at: number, t: (plain: boolean, i: number) => number) => ({
  at,
  speed: "blitz" as const,
  moves: Array.from({ length: 20 }, (_, i) => {
    const plain = i % 4 === 0;
    return { ply: 12 + 2 * i, move: "e4d5", best: "e4d5", loss: 0, rank: 1, bestExp: 0.5, gap: 5, near: 1, legal: 30, ...(plain ? { recapture: true } : {}), thinkMs: Math.round(1000 * t(plain, at + i)), clockMs: 120_000 } satisfies DuelMove;
  }),
});
const games = (n: number, t: (plain: boolean, i: number) => number) => Array.from({ length: n }, (_, k) => game(k + 1, t));
/** 0 to 1, spread evenly. */
const vary = (i: number) => ((i * 7) % 20) / 20;
const person = (plain: boolean, i: number) => (plain ? 0.8 + vary(i) : 1 + 9 * vary(i) ** 2);
const byHand = (_: boolean, i: number) => 2.8 + 2.8 * vary(i);

describe("plain answers (log only)", () => {
  it("says nothing from a game or two", () => expect(plainAnswers(games(1, person))).toBeNull());
  it("speaks for a person who takes back at once, and against the same few seconds for everything", () => {
    expect(plainAnswers(games(30, person))!.evidence).toBeLessThan(0);
    expect(plainAnswers(games(30, byHand))!.evidence).toBeGreaterThan(3);
  });
  it("reads a slow line as no line at all: every move a second later changes nothing", () => {
    const late = plainAnswers(games(30, (p, i) => person(p, i) + 1))!;
    expect(late.evidence).toBe(plainAnswers(games(30, person))!.evidence);
  });
  it("leaves out premoves, time trouble and taking back where something else was best", () => {
    const g = games(30, byHand);
    const change = (f: (m: DuelMove) => Partial<DuelMove>) => plainAnswers(g.map((x) => ({ ...x, moves: x.moves.map((m) => ({ ...m, ...(m.recapture ? f(m) : {}) })) })));
    expect(change(() => ({ thinkMs: 0 }))).toBeNull();
    expect(change(() => ({ clockMs: 9000 }))).toBeNull();
    expect(change(() => ({ best: "a2a3" }))).toBeNull();
  });
});
