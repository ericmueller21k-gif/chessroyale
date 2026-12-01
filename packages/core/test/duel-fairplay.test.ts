import { describe, expect, it } from "vitest";
import {
  FAIRPLAY,
  duelCheat,
  duelExpected,
  duelFastGame,
  duelFastStrength,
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
  it("over the games: never fewer than minGames solid ones (one game, or two, flag only through the fast path)", () => {
    // (The fast path out of the way: the games-over path alone.)
    const slow = { ...d, fast: { ...d.fast, one: 999, two: 999 } } as unknown as typeof d;
    expect(duelLevel([engineLike(0)], 1500, NOW, slow).level).toBe("none");
    expect(duelLevel([engineLike(0), engineLike(1)], 1500, NOW, slow).level).toBe("none");
    expect(duelLevel(Array.from({ length: 8 }, (_, k) => engineLike(k)), 1500, NOW, slow).level).toBe("review");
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

/** A long game (`n` counted moves), each at the given loss, hard positions or not; a settled account at `rating` unless said. */
const long = (k: number, n: number, loss: (i: number) => number, o: Partial<DuelGameInput> = {}, mv: Partial<DuelMove> = {}): DuelGameInput =>
  game(k, [], { rd: 60, ...o, moves: Array.from({ length: n }, (_, i) => move(8 + 2 * i, loss(i), mv)) });
/** An engine user's game: the best move every time, in hard positions. */
const engineGame = (k: number, n = 26, o: Partial<DuelGameInput> = {}) => long(k, n, () => 0, { id: `E${k}`, ...o }, { gap: d.hardGap });
/** A strong person's best game: 7 in 10 near the best, 2 good, 1 a small mistake. */
const strongGame = (k: number, o: Partial<DuelGameInput> = {}) => long(k, 24, (i) => [0, 0, 0, 3, 0, 0, 8, 0, 3, 0][i % 10]!, { rating: 2400, ...o });

describe("the fast path: one game, or two in a row (Eric, Dec 1: \"flagged in about 25 moves, not 10 games\")", () => {
  it("one game whose agreed moves read as an engine's beyond the bar: a review at once, saying which game and why", () => {
    const v = duelLevel([engineGame(0)], 1500, NOW);
    expect(v.level).toBe("review");
    expect(v.signals.fast).toMatchObject({ games: 1, counted: 26, bar: d.fast.one });
    expect(v.signals.fast!.evidence).toBeGreaterThanOrEqual(d.fast.one);
    expect(v.reasons[1]).toMatch(/^one game reads as an engine's: evidence [\d.]+ over 26 agreed counted moves \(the bar [\d.]+\), against an honest player of strength \d+ \(ended .* UTC\)$/);
  });

  it("a person's game of the same length doesn't cross", () => {
    const v = duelLevel([long(0, 26, (i) => [0, 0, 4, 0, 12, 0, 2, 0, 25, 3][i % 10]!)], 1500, NOW);
    expect(v.level).toBe("none");
    expect(v.signals.fast!.evidence).toBeLessThan(d.fast.one / 2);
  });

  it("rating-relative: a strong player's best game doesn't cross, and the same game is weaker evidence the stronger the rating", () => {
    expect(duelLevel([strongGame(0)], 2400, NOW).level).toBe("none");
    const at = (rating: number, rd = 60) => duelFastGame(strongGame(0, { rating, rd })).evidence;
    expect(at(2400)).toBeLessThan(at(1800));
    expect(at(1800)).toBeLessThan(at(1200));
    // (A new account's wide deviation: measured as a strong player, and never above strengthCap.)
    expect(duelFastStrength({ rating: 1500, rd: 350 })).toBeGreaterThan(duelFastStrength({ rating: 1500, rd: 60 }));
    expect(duelFastStrength({ rating: 4000, rd: 350 })).toBe(d.strengthCap);
    expect(at(1500, 350)).toBeLessThan(at(1500, 60));
  });

  it("a short game never flags alone, nor do forced, only, book or decided moves count", () => {
    expect(duelLevel([engineGame(0, d.fast.minCounted - 1)], 1500, NOW)).toMatchObject({ level: "none", signals: { fast: null } });
    for (const o of [{ legal: 1 }, { gap: FAIRPLAY.signals.onlyGap }, { bestExp: 0.99 }, { recapture: true }]) {
      const g = long(0, 30, () => 0, {}, o);
      expect(duelFastGame(g).counted).toBe(0);
      expect(duelLevel([g], 1500, NOW).level).toBe("none");
    }
  });

  it("two in a row: each under the one-game bar, together over the two-game bar", () => {
    // (A game of `best` engine moves and the rest good ones, its evidence under `one` but two of them over `two`.)
    const mixed = (k: number, n: number, best: number) => long(k, n, (i) => (i < best ? 0 : 3), { id: `M${k}` }, { gap: d.hardGap });
    let shape: [number, number] | null = null;
    for (let n = d.fast.minCounted; n <= 40 && !shape; n++)
      for (let b = 0; b <= n && !shape; b++) {
        const e = duelFastGame(mixed(0, n, b)).evidence;
        if (e < d.fast.one && 2 * e >= d.fast.two) shape = [n, b];
      }
    const g = (k: number) => mixed(k, shape![0], shape![1]);
    expect(duelFastGame(g(0)).evidence).toBeLessThan(d.fast.one);
    expect(2 * duelFastGame(g(0)).evidence).toBeGreaterThanOrEqual(d.fast.two);
    expect(duelLevel([g(0)], 1500, NOW).level).toBe("none");
    expect(duelLevel([g(0), g(1)], 1500, NOW)).toMatchObject({ level: "review", signals: { fast: { games: 2 } } });
  });

  it("moves one device sent alone never carry it, nor raise the level alone: the game goes to the engine server first (the delta review, S-a)", () => {
    const alone = engineGame(0);
    const g = { ...alone, moves: alone.moves.map((m) => ({ ...m, alone: true })) };
    const v = duelLevel([g], 1500, NOW);
    expect(v).toMatchObject({ level: "none", serverFirst: ["E0"] });
    // (The same game once the server has checked it: a review.)
    expect(duelLevel([alone], 1500, NOW).level).toBe("review");
  });

  it("plies nobody scored: a game whose scored part would cross with them goes to the engine server first", () => {
    const part = engineGame(0, d.fast.minCounted - 2, { missing: 20 });
    const v = duelLevel([part], 1500, NOW);
    expect(v).toMatchObject({ level: "none", serverFirst: ["E0"] });
    expect(duelLevel([engineGame(0, d.fast.minCounted - 2)], 1500, NOW).level).toBe("none");
  });
});

describe("moves one device sent alone, and disputes (the review of #1120, M1 and M2)", () => {
  it("an opponent's numbers alone never put anyone in review: at most watch, each game's at most aloneCap, the games to the server first", () => {
    const games = Array.from({ length: 10 }, (_, k) => {
      const g = engineLike(k, { id: `A${k}`, rd: 60 });
      return { ...g, moves: g.moves.map((m) => ({ ...m, alone: true })) };
    });
    const v = duelLevel(games, 1500, NOW);
    expect(v.level).toBe("watch");
    expect(v.signals.verified).toBe(0);
    expect(v.signals.evidence).toBeLessThanOrEqual(d.aloneCap * 10);
    expect(new Set(v.serverFirst)).toEqual(new Set(games.map((g) => g.id)));
    for (const g of games) expect(duelGameSignals(g, 1800).evidence).toBeLessThanOrEqual(d.aloneCap);
  });

  it("one forged game beside honest agreed ones: no review", () => {
    const forged = engineGame(9);
    const games = [...Array.from({ length: 9 }, (_, k) => humanLike(k, { rd: 60 })), { ...forged, moves: forged.moves.map((m) => ({ ...m, alone: true })) }];
    expect(duelLevel(games, 1500, NOW).level).not.toBe("review");
  });

  it("disputes in games against disputeWatch different opponents: watch; against one opponent, nothing; as the mover or as the scorer (D1)", () => {
    const disputed = (k: number, oppId: string) => humanLike(k, { disputed: 3, oppId });
    expect(duelLevel([disputed(0, "x"), disputed(1, "x"), humanLike(2)], 1500, NOW)).toMatchObject({ level: "none", signals: { disputes: 1 } });
    const v = duelLevel([disputed(0, "x"), disputed(1, "y"), humanLike(2)], 1500, NOW);
    expect(v).toMatchObject({ level: "watch", signals: { disputes: d.disputeWatch } });
    expect(v.reasons.join(" ")).toMatch(/disagreed on the numbers \(one of the two lied; the engine server's check says which\) in games against 2 different opponents/);
    // (Their device's numbers for the opponents' moves disputed: charged to them too, until the server says whose device lied.)
    expect(duelLevel([humanLike(0, { caused: 2, oppId: "x" }), humanLike(1, { caused: 1, oppId: "y" }), humanLike(2)], 1500, NOW)).toMatchObject({ level: "watch", signals: { disputes: 2 } });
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

  it("disputed games and a verdict's asks are tier 0 too (urgent), after reported ones; a player at watch's other games tier 1 (D2)", () => {
    expect(duelServerTier(c({ urgent: true }))).toBe(0);
    expect(duelServerTier(c({ watch: true }))).toBe(1);
    expect(duelServerOrder([c({ urgent: true, endedAt: 9 }), c({ reported: true, endedAt: 1 }), c({ won: true, opp: 2000, endedAt: 10 })]).map((x) => x.endedAt)).toEqual([1, 9, 10]);
  });

  it("within a tier: sides already started first, then the games whose evidence waits the oldest first, the rest the newest; failed sides last (D2, S-b)", () => {
    const order = duelServerOrder([
      c({ urgent: true, endedAt: 50 }),
      c({ urgent: true, endedAt: 10 }),
      c({ urgent: true, endedAt: 60, started: true }),
      c({ urgent: true, endedAt: 5, failedAt: 100 }),
      c({ urgent: true, endedAt: 4, failedAt: 90 }),
      c({ reported: true, endedAt: 70 }),
      c({ endedAt: 1 }),
      c({ endedAt: 3 }),
    ]);
    expect(order.map((x) => x.endedAt)).toEqual([60, 70, 10, 50, 4, 5, 3, 1]);
  });
});
