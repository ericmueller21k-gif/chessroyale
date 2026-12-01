import { describe, expect, it } from "vitest";
import {
  FAIRPLAY,
  duelCheat,
  duelExpected,
  duelGameSignals,
  duelHonest,
  duelLevel,
  duelMoveEvidence,
  duelOutcome,
  duelServerOrder,
  duelServerTier,
  duelSkip,
  duelStrengths,
  type DuelGameInput,
  type DuelMove,
  type DuelServerCandidate,
} from "../src/index.ts";

/**
 * Ranked 1 v 1's fair play (Eric, Dec 1; FAIRPLAY.duel; docs/decisions/2026-12-01-duel-detection.md): each game's checked moves become
 * signals, a player's recent games a level, and the engine server's order when its budget is short. Pure, read by the server
 * (fairplay-duel.ts) and the simulation (reports/fairplay-duel.md).
 */

const d = FAIRPLAY.duel;
const HOUR = 3_600_000;
const NOW = 100 * HOUR;
/** A counted position (past the book, open, neither only nor decided) and a pick in it. */
const move = (ply: number, loss: number, o: Partial<DuelMove> = {}): DuelMove => ({ ply, move: "a2a3", best: loss === 0 ? "a2a3" : "b2b3", loss, rank: loss === 0 ? 1 : 2, bestExp: 0.55, gap: 3, near: 1, legal: 30, thinkMs: 4000, ...o });
/** A game of `n` counted moves, each at the given loss. */
const game = (k: number, losses: number[], o: Partial<DuelGameInput> = {}): DuelGameInput => ({ at: NOW - (20 - k) * HOUR, moves: losses.map((l, i) => move(8 + 2 * i, l)), source: "devices", score: 1, rating: 1500, opp: 1500, ...o });
const engineLike = (k: number, o: Partial<DuelGameInput> = {}) => game(k, Array.from({ length: 20 }, (_, i) => (i % 10 === 9 ? 3 : 0)), o);
/** A human's spread: near the best about half the time, some good moves, some mistakes. */
const humanLike = (k: number, o: Partial<DuelGameInput> = {}) => game(k, Array.from({ length: 20 }, (_, i) => [0, 0, 4, 0, 12, 0, 2, 0, 25, 3][i % 10]!), o);

describe("which 1 v 1 moves count, and their outcome", () => {
  it("the crowd's rules with no crowd: the book, forced, decided, only moves and recaptures don't count", () => {
    expect(duelSkip(move(8, 0))).toBeNull();
    expect(duelSkip(move(6, 0))).toBe("book");
    expect(duelSkip(move(8, 0, { legal: 1 }))).toBe("forced");
    expect(duelSkip(move(8, 0, { bestExp: 0.99 }))).toBe("decided");
    expect(duelSkip(move(8, 0, { gap: FAIRPLAY.signals.onlyGap }))).toBe("only");
    expect(duelSkip(move(8, 0, { recapture: true }))).toBe("recapture");
  });

  it("near the engine's best (its best, or within deep.nearBestLoss), good (within goodLoss), a mistake", () => {
    expect(duelOutcome(move(8, 0))).toBe(0);
    expect(duelOutcome(move(8, FAIRPLAY.deep.nearBestLoss))).toBe(0);
    expect(duelOutcome(move(8, d.goodLoss))).toBe(1);
    expect(duelOutcome(move(8, d.goodLoss + 0.1))).toBe(2);
  });

  it("an honest player's chances rise with strength; an engine user's best move is evidence, a mistake evidence the other way", () => {
    const weak = duelHonest(move(8, 0), 1500);
    const strong = duelHonest(move(8, 0), 2700);
    expect(strong[0]).toBeGreaterThan(weak[0]);
    for (const p of [weak, strong, duelCheat(move(8, 0))]) expect(p[0] + p[1] + p[2]).toBeCloseTo(1, 6);
    expect(duelMoveEvidence(move(8, 0), 1500).evidence).toBeGreaterThan(0);
    expect(duelMoveEvidence(move(8, 25), 1500).evidence).toBeLessThan(-1);
    // (Against a stronger honest player, the same best move is weaker evidence.)
    expect(duelMoveEvidence(move(8, 0), 2700).evidence).toBeLessThan(duelMoveEvidence(move(8, 0), 1500).evidence);
  });
});

describe("a game's signals and the strength they're measured against", () => {
  it("counts near-best picks, mistakes and hard finds; the evidence is the sum over counted moves", () => {
    const g = game(0, [0, 0, 3, 12], { moves: [move(8, 0, { gap: d.hardGap }), move(10, 0), move(12, 3), move(14, 12), move(2, 0)] });
    const s = duelGameSignals(g, 1800);
    expect(s).toMatchObject({ moves: 5, counted: 4, best: 2, good: 1, mistakes: 1, hard: 1, hardFinds: 1, strength: 1800 });
    const sum = g.moves.filter((m) => duelSkip(m) === null).reduce((t, m) => t + duelMoveEvidence(m, 1800).evidence, 0);
    expect(s.evidence).toBeCloseTo(sum, 1);
  });

  it("each game is measured against the player's other games (never its own), at least what their rating shows, at most strengthCap", () => {
    const games = [humanLike(0), humanLike(1), engineLike(2)];
    const st = duelStrengths(games);
    // (The engine-like game is measured against the human games' strength, not its own.)
    expect(st[2]).toBeLessThan(st[0]!);
    expect(Math.min(...st)).toBeGreaterThanOrEqual(Math.round(duelExpected(1500)));
    expect(Math.max(...duelStrengths([engineLike(0), engineLike(1), engineLike(2)]))).toBeLessThanOrEqual(d.strengthCap);
    expect(duelStrengths([humanLike(0, { rating: 2600 })])[0]).toBe(Math.round(duelExpected(2600)));
  });
});

describe("a player's 1 v 1 level", () => {
  it("never from one game, nor fewer than minGames solid ones", () => {
    expect(duelLevel([engineLike(0)], 1500, NOW).level).toBe("none");
    expect(duelLevel([engineLike(0), engineLike(1)], 1500, NOW).level).toBe("none");
  });

  it("engine-like games add up to a review, with the reasons and numbers a person reads", () => {
    const games = Array.from({ length: 8 }, (_, k) => engineLike(k));
    const v = duelLevel(games, 1900, NOW);
    expect(v.level).toBe("review");
    expect(v.signals.evidence).toBeGreaterThanOrEqual(d.levels.evidenceMin);
    expect(v.signals).toMatchObject({ games: 8, solid: 8, counted: 160 });
    expect(v.reasons[0]).toMatch(/^1 v 1: 8 games \(8 with 8\+ counted moves\), score [\d.]+: evidence [\d.]+ over the newest \d+ games/);
  });

  it("human-like games stay at none, however many and whatever their results", () => {
    const games = Array.from({ length: 10 }, (_, k) => humanLike(k));
    const v = duelLevel(games, 1500, NOW);
    expect(v.level).toBe("none");
    expect(v.signals.evidence).toBeLessThan(0);
    expect(v.reasons).toEqual([]);
  });

  it("results and a rise never flag alone: they add points only beside evidence", () => {
    // Ten wins against players 300 above, rated 1500 to 2300: results far beyond the rating, a rise, human-like moves.
    const games = Array.from({ length: 10 }, (_, k) => humanLike(k, { rating: 1500 + 80 * k, opp: 1800 + 80 * k, score: 1 }));
    const v = duelLevel(games, 2300, NOW);
    expect(v.parts.results).toBeGreaterThan(0);
    expect(v.level).toBe("none");
  });

  it("an account that starts copying an engine is read from when it started (the strongest run of the newest minRun games or more)", () => {
    const before = Array.from({ length: 5 }, (_, k) => humanLike(k));
    const after = Array.from({ length: 7 }, (_, k) => engineLike(5 + k));
    const v = duelLevel([...before, ...after], 1500, NOW);
    expect(v.signals.runGames).toBeGreaterThanOrEqual(d.minRun);
    expect(v.signals.runGames).toBeLessThanOrEqual(7);
    expect(v.level).toBe("review");
  });

  it("only games within windowDays, at most windowGames of the newest", () => {
    const old = Array.from({ length: 8 }, (_, k) => ({ ...engineLike(k), at: NOW - (d.windowDays + 1) * 24 * HOUR }));
    expect(duelLevel(old, 1500, NOW)).toMatchObject({ level: "none", signals: { games: 0 } });
    const many = Array.from({ length: 15 }, (_, k) => humanLike(k));
    expect(duelLevel(many, 1500, NOW).signals.games).toBe(d.windowGames);
  });

  it("results: points against Elo's expectation from the hidden ratings before each game", () => {
    const games = Array.from({ length: 4 }, (_, k) => humanLike(k, { rating: 1500, opp: 1500, score: k % 2 }));
    const v = duelLevel(games, 1500, NOW);
    expect(v.signals).toMatchObject({ rated: 4, points: 2, expectedPoints: 2, z: 0 });
  });
});

describe("the engine server's order when its budget is short", () => {
  const c = (o: Partial<DuelServerCandidate>): DuelServerCandidate => ({ reported: false, won: false, rating: 1500, opp: 1500, games: 50, rise: 0, endedAt: 0, ...o });
  it("reported games, then upsets, then new or fast-rising accounts, then the rest; the newest first within each", () => {
    expect(duelServerTier(c({ reported: true }))).toBe(0);
    expect(duelServerTier(c({ won: true, opp: 1500 + d.server.upsetGap }))).toBe(1);
    expect(duelServerTier(c({ won: false, opp: 1500 + d.server.upsetGap }))).toBe(3);
    expect(duelServerTier(c({ games: d.server.newGames - 1 }))).toBe(2);
    expect(duelServerTier(c({ rise: d.server.riseGap }))).toBe(2);
    expect(duelServerTier(c({}))).toBe(3);
    const order = duelServerOrder([c({ endedAt: 5 }), c({ games: 1, endedAt: 1 }), c({ reported: true, endedAt: 2 }), c({ won: true, opp: 2000, endedAt: 3 }), c({ endedAt: 9 })]);
    expect(order.map((x) => x.endedAt)).toEqual([2, 3, 1, 9, 5]);
  });
});
