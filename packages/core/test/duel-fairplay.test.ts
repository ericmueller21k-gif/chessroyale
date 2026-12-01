import { describe, expect, it } from "vitest";
import {
  FAIRPLAY,
  RANKED_1V1,
  duelAnchor,
  duelAnchorLevel,
  duelCheat,
  duelCheatServer,
  duelFastGame,
  duelGameAbove,
  duelGameAnchored,
  duelGameLevel,
  duelGameSignals,
  duelHonest,
  duelHumanClasses,
  duelLevel,
  duelMixture,
  duelMoveRatio,
  duelOutcome,
  duelServerOrder,
  duelServerTier,
  duelSkip,
  mixtureFit,
  type DuelGameInput,
  type DuelMove,
  type DuelServerCandidate,
} from "../src/index.ts";

/**
 * Ranked 1 v 1's fair play (Eric, Dec 1; FAIRPLAY.duel; docs/decisions/2026-12-01-duel-detection.md and -v2.md): each game's checked moves
 * read by the human-move check (Maia's chances for a person at the level they were, against a share of an engine's), a player's recent
 * games a level, and the engine server's order when its budget is short. Pure, read by the server (fairplay-duel.ts) and the simulation
 * (reports/fairplay-duel.md). Every bar is read from the settings, so a retune doesn't touch these.
 */

const d = FAIRPLAY.duel;
const HOUR = 3_600_000;
const NOW = 100 * HOUR;
/** A counted position (past the book, open, neither only nor decided) and a pick in it. */
const move = (ply: number, loss: number, o: Partial<DuelMove> = {}): DuelMove => ({ ply, move: "a2a3", best: loss === 0 ? "a2a3" : "b2b3", loss, rank: loss === 0 ? 1 : 2, bestExp: 0.55, gap: 3, near: 1, legal: 30, thinkMs: 4000, ...o });
/** Maia's chances in a position: a person at the level finds the best `near` of the time, a good move `good`. */
const rare = { human: [0.06, 0.24] as const };
const plain = { human: [0.5, 0.3] as const };
/** A game of counted moves, each at the given loss and priced as given; a settled account at 1500 unless said. */
const game = (k: number, losses: number[], o: Partial<DuelGameInput> = {}, mv: Partial<DuelMove> = {}): DuelGameInput => ({
  id: `G${k}`,
  at: NOW - (20 - k) * HOUR,
  moves: losses.map((l, i) => move(8 + 2 * i, l, mv)),
  source: "devices",
  score: 1,
  rating: 1500,
  opp: 1500,
  rd: 60,
  level: 1620,
  ...o,
});
/** An engine user's game: the best move every time where a person at their level finds it 6% of the time. */
const engineGame = (k: number, n = 24, o: Partial<DuelGameInput> = {}) => game(k, Array.from({ length: n }, () => 0), { id: `E${k}`, ...o }, rare);
/** A person's game: near the best, good and mistakes about as often as a person at their level plays them. */
const humanGame = (k: number, n = 24, o: Partial<DuelGameInput> = {}) => game(k, Array.from({ length: n }, (_, i) => [0, 4, 12, 0, 2, 25, 0, 3, 8, 0][i % 10]!), o, plain);
/** A person's game with the engine's move, where a person almost never finds it, on `rare` of its moves (the first ones). */
const mixGame = (k: number, rareMoves: number, n = 24, o: Partial<DuelGameInput> = {}): DuelGameInput => {
  const g = humanGame(k, n, { id: `M${k}`, ...o });
  return { ...g, moves: g.moves.map((m, i) => (i < rareMoves ? { ...m, loss: 0, rank: 1, best: m.move, ...rare } : m)) };
};
/** Part-time: the engine's move in the rare positions on every `every`th move, a person's moves the rest. */
const partGame = (k: number, every: number, n = 24, o: Partial<DuelGameInput> = {}): DuelGameInput => {
  const g = humanGame(k, n, o);
  return { ...g, moves: g.moves.map((m, i) => (i % every === 0 ? { ...m, loss: 0, rank: 1, best: m.move, ...rare } : m)) };
};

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
});

describe("the human-move check, move by move", () => {
  it("a person's chances: Maia's (blended with v1's fitted ones, `human.blend`), else v1's; each at least `human.floor`; they sum to 1", () => {
    const priced = duelHumanClasses(move(8, 0, rare), 1500);
    const fit = duelHonest(move(8, 0), 1500 + 0); // (v1's at a strength, for the shape only)
    expect(priced.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
    expect(priced[0]).toBeLessThan(0.06 * (1 - d.human.blend) + d.human.blend + 1e-9);
    expect(Math.min(...priced)).toBeGreaterThanOrEqual(d.human.floor - 1e-9);
    // (Not priced yet: v1's fitted chances at the strength the level shows.)
    expect(duelHumanClasses(move(8, 0), 1500)[0]).not.toBe(priced[0]);
    expect(fit[0] + fit[1] + fit[2]).toBeCloseTo(1, 6);
    for (const p of [duelCheat(move(8, 0))]) expect(p[0] + p[1] + p[2]).toBeCloseTo(1, 6);
  });

  it("a move a person almost never finds is strong evidence; one people play anyway is little; a mistake points away", () => {
    const found = duelMoveRatio(move(8, 0, rare), 1500);
    const common = duelMoveRatio(move(8, 0, plain), 1500);
    const mistake = duelMoveRatio(move(8, 25, plain), 1500);
    expect(found.ratio).toBeGreaterThan(2 * common.ratio);
    expect(common.ratio).toBeGreaterThanOrEqual(1);
    expect(mistake.ratio).toBeLessThan(1);
    expect(found).toMatchObject({ find: true, crit: true, priced: true });
    expect(common).toMatchObject({ find: false, crit: false });
  });

  it("the mixture: zero for a person's moves, every move's evidence for an engine's, and the share in between", () => {
    expect(mixtureFit([0.5, 0.8, 1, 0.3])).toEqual({ evidence: 0, p: 0 });
    const all = mixtureFit([5, 5, 5, 5]);
    expect(all.p).toBe(1);
    expect(all.evidence).toBeCloseTo(4 * Math.log(5), 6);
    // A share: the maximum over p, checked against a fine grid; never negative.
    const rs = [8, 8, 0.4, 0.4, 0.4, 0.4, 0.4, 0.4, 1.2, 0.3];
    const fit = mixtureFit(rs);
    let best = 0;
    for (let p = 0; p <= 1; p += 0.0005) best = Math.max(best, rs.reduce((t, r) => t + Math.log(1 + p * (r - 1)), 0));
    expect(fit.evidence).toBeCloseTo(best, 3);
    expect(fit.p).toBeGreaterThan(0.05);
    expect(fit.p).toBeLessThan(0.6);
  });

  it("critical moments have their own share: the engine switched on only there is read in full, not diluted by the quiet moves", () => {
    const quiet = Array.from({ length: 18 }, (_, i) => duelMoveRatio(move(8 + 2 * i, [0, 4, 12][i % 3]!, plain), 1500));
    const crit = Array.from({ length: 6 }, (_, i) => duelMoveRatio(move(50 + 2 * i, 0, rare), 1500));
    const split = duelMixture([...quiet, ...crit]);
    const one = mixtureFit([...quiet, ...crit].map((r) => r.ratio));
    expect(split.pCrit).toBe(1);
    expect(split.evidence).toBeGreaterThan(one.evidence);
    expect(split).toMatchObject({ moves: 24, crit: 6, finds: 6 });
  });
});

describe("the level a game is read against: who they were going in", () => {
  const a = d.human.anchor;
  it("a new account: the top of its rating (as v1's fast path read it), within Maia's range", () => {
    const r = RANKED_1V1.rating;
    expect(duelAnchorLevel({ r: r.start, rd: r.startRd }, null)).toBe(Math.min(d.human.levelMax, r.start + a.rdTimes * r.startRd));
    expect(duelAnchorLevel({ r: 600, rd: 60 }, null)).toBe(d.human.levelMin);
    expect(duelAnchorLevel({ r: 3000, rd: 60 }, null)).toBe(d.human.levelMax);
  });

  it("the lower of now and `anchor.games` games ago plus `anchor.growth`: a climb stays read as the player they were", () => {
    expect(duelAnchorLevel({ r: 2000, rd: 60 }, { r: 1200, rd: 60 })).toBe(1200 + a.rdTimes * 60 + a.growth);
    // (A real player improving within the growth is read at the top of their rating now.)
    expect(duelAnchorLevel({ r: 1300, rd: 60 }, { r: 1250, rd: 60 })).toBe(1300 + a.rdTimes * 60);
    // (A drop: read at their rating now.)
    expect(duelAnchorLevel({ r: 1300, rd: 60 }, { r: 1800, rd: 60 })).toBe(1300 + a.rdTimes * 60);
  });

  it("after a person's decision the level is never below the top of their rating then (the v2 review's S2): a cleared improver isn't read as who they were", () => {
    // Rating 1300 fifty games ago, 1800 now; cleared at 1750 ± 50: read at 1850, not 1550.
    expect(duelAnchorLevel({ r: 1800, rd: 50 }, { r: 1300, rd: 50 })).toBe(1300 + a.rdTimes * 50 + a.growth);
    expect(duelAnchorLevel({ r: 1800, rd: 50 }, { r: 1300, rd: 50 }, d, 1750 + a.rdTimes * 50)).toBe(1750 + a.rdTimes * 50);
    // (A floor below the anchor changes nothing.)
    expect(duelAnchorLevel({ r: 1800, rd: 50 }, { r: 1300, rd: 50 }, d, 1200)).toBe(1300 + a.rdTimes * 50 + a.growth);
    // (Never above the top of their rating now: cleared at 2000, down to 1400 since, read at 1400's top, not 2000's. The delta review's N4.)
    expect(duelAnchorLevel({ r: 1400, rd: 60 }, { r: 1500, rd: 60 }, d, 2000 + a.rdTimes * 60)).toBe(1400 + a.rdTimes * 60);
    expect(duelAnchorLevel({ r: 1400, rd: 60 }, null, d, 2000 + a.rdTimes * 60)).toBe(1400 + a.rdTimes * 60);
  });

  it("past Maia's range (V2): the rating's top past levelMax, unless a climb anchors them within it", () => {
    expect(duelAnchor({ r: d.human.levelMax - a.rdTimes * 60 + 20, rd: 60 }, null)).toEqual({ level: d.human.levelMax, above: true });
    expect(duelAnchor({ r: d.human.levelMax - a.rdTimes * 60 - 20, rd: 60 }, null)).toEqual({ level: d.human.levelMax - 20, above: false });
    // (A climber from 2000 to 2700 is read as who they were: within the range, its games anchored, so a watch, not past the range.)
    expect(duelAnchor({ r: 2700, rd: 50 }, { r: 2000, rd: 50 })).toEqual({ level: 2000 + a.rdTimes * 50 + a.growth, above: false });
    // (A new account seeded at 1900 from other modes: read at the top of the range with its wide deviation, but not past it, which is read
    // with a settled one. The delta review's N1: from its first game it was out of a review's reach.)
    const r = RANKED_1V1.rating;
    expect(duelAnchor({ r: 1900, rd: r.startRd }, null)).toEqual({ level: d.human.levelMax, above: false });
    expect(duelGameAbove({ rating: 1900, rd: r.startRd })).toBe(false);
    expect(duelAnchor({ r: d.human.levelMax - a.rdTimes * r.minRd + 20, rd: r.startRd }, null)).toEqual({ level: d.human.levelMax, above: true });
    // (A game stored without it: from its rating alone.)
    expect(duelGameAbove({ rating: 2450, rd: 60 })).toBe(true);
    expect(duelGameAbove({ rating: 2450, rd: 60, level: 2500 })).toBe(false);
    expect(duelGameAbove({ rating: 2450, rd: 60, level: 2500, above: true })).toBe(true);
  });

  it("a game's level is the stored one, else its rating's alone (a game from before the check)", () => {
    expect(duelGameLevel({ level: 1400, rating: 2000, rd: 60 })).toBe(1400);
    expect(duelGameLevel({ level: null, rating: 1500, rd: 60 })).toBe(1500 + a.rdTimes * 60);
  });

  it("the same chances read weaker against a stronger level (the blend's fitted part rises with it); unpriced moves aren't read at all", () => {
    const at = (level: number) => duelGameSignals(game(0, Array.from({ length: 24 }, () => 0), { level }, rare)).evidence;
    expect(at(2400)).toBeLessThan(at(1500));
    expect(duelGameSignals(game(0, Array.from({ length: 24 }, () => 0)))).toMatchObject({ counted: 24, priced: 0, evidence: 0 });
  });
});

describe("a game's signals", () => {
  it("counts near-best picks, mistakes, hard finds, critical moments and moves a person almost never finds; the evidence is the mixture's", () => {
    const g = game(0, [], { moves: [move(8, 0, { gap: d.hardGap, ...rare }), move(10, 0, plain), move(12, 3, plain), move(14, 12, plain), move(2, 0)] });
    const s = duelGameSignals(g);
    expect(s).toMatchObject({ moves: 5, counted: 4, best: 2, good: 1, mistakes: 1, hard: 1, hardFinds: 1, finds: 1, priced: 4, level: 1620 });
    const counted = g.moves.filter((m) => duelSkip(m) === null).map((m) => duelMoveRatio(m, 1620));
    expect(s.evidence).toBeCloseTo(duelMixture(counted).evidence, 2);
  });
});

describe("a player's 1 v 1 level", () => {
  const slow = { ...d, fast: { ...d.fast, one: 999, two: 999 } } as unknown as typeof d;

  it("over the games: never fewer than minGames solid ones (one game, or two, flag only through the fast path)", () => {
    expect(duelLevel([engineGame(0)], 1500, NOW, slow).level).toBe("none");
    expect(duelLevel([engineGame(0), engineGame(1)], 1500, NOW, slow).level).toBe("none");
    expect(duelLevel(Array.from({ length: 8 }, (_, k) => engineGame(k)), 1500, NOW, slow).level).toBe("review");
  });

  it("engine-like games add up to a review, with the reasons and numbers a person reads", () => {
    const v = duelLevel(Array.from({ length: 8 }, (_, k) => engineGame(k)), 1500, NOW);
    expect(v.level).toBe("review");
    expect(v.signals).toMatchObject({ games: 8, solid: 8, counted: 192, finds: 192, priced: 192, level: 1620 });
    expect(v.signals.p).toBeGreaterThan(0.9);
    expect(v.reasons[0]).toMatch(/^1 v 1: 8 games \(8 with 8\+ counted moves\), score [\d.]+: evidence [\d.]+ over the newest \d+ games \(192 counted moves in all\) against a person at 1620, an engine's on \d+% of moves/);
  });

  it("a person's games stay at none, however many and whatever their results", () => {
    const v = duelLevel(Array.from({ length: 10 }, (_, k) => humanGame(k)), 1500, NOW);
    expect(v.level).toBe("none");
    expect(v.signals.evidence).toBeLessThan(1);
    expect(v.reasons).toEqual([]);
  });

  it("part-time use (a third of their moves where a person almost never finds them) adds up over the games", () => {
    const v = duelLevel(Array.from({ length: 10 }, (_, k) => partGame(k, 3)), 1500, NOW, slow);
    expect(v.level).toBe("review");
    expect(v.signals.p).toBeGreaterThan(0.15);
    expect(v.signals.pCrit).toBeGreaterThan(0.9);
  });

  it("results and a climb never flag alone: they add points only beside evidence", () => {
    // Ten wins against players 300 above, a rating from 1500 to 2300: results far beyond the rating, a climb, a person's moves.
    const games = Array.from({ length: 10 }, (_, k) => humanGame(k, 24, { rating: 1500 + 80 * k, opp: 1800 + 80 * k, score: 1, anchor: 1500, level: 1500 + 80 * k + 120 }));
    const v = duelLevel(games, 2300, NOW);
    expect(v.parts.results).toBeGreaterThan(0);
    expect(v.parts.rise).toBe(0);
    expect(v.level).toBe("none");
  });

  it("the climb: a rise past what a person improves, while their moves read as the player they were with an engine share, adds points", () => {
    const games = Array.from({ length: 10 }, (_, k) => partGame(k, 3, 24, { anchor: 1200, rating: 1500 }));
    const v = duelLevel(games, 1200 + d.human.anchor.growth + d.human.climb.from + 200, NOW);
    expect(v.signals.unexplained).toBe(d.human.climb.from + 200);
    expect(v.parts.rise).toBeCloseTo(Math.min(d.human.climb.max, 1 + 200 / d.human.climb.per), 2);
    expect(v.reasons.join(" ")).toMatch(/past what a person improves, while their moves read as a 1620 player's/);
  });

  it("the climb's points raise a watch, never a review on their own (the v2 review's V1)", () => {
    const games = Array.from({ length: 10 }, (_, k) => partGame(k, 3, 24, { anchor: 1200, rating: 1500, score: 0.5 }));
    const rating = 1200 + d.human.anchor.growth + d.human.climb.from + 200;
    // (Only evidence and the climb count here.)
    const only = { ...slow, score: { ...slow.score, evidenceMax: 999, accFrom: 9999 } } as unknown as typeof d;
    const base = duelLevel(games, rating, NOW, only);
    expect(base.parts).toMatchObject({ accuracy: 0, results: 0 });
    expect(base.parts.rise).toBeGreaterThan(1);
    // (Bars where the evidence alone falls short of a review and the climb's points would carry it.)
    const bars = { ...only, levels: { ...only.levels, review: base.parts.evidence + 1, evidenceMin: base.parts.evidence - 1, watch: base.parts.evidence - 1, watchEvidence: base.parts.evidence - 1 } } as unknown as typeof d;
    const v = duelLevel(games, rating, NOW, bars);
    expect(v.score).toBeGreaterThanOrEqual(bars.levels.review);
    expect(v.level).toBe("watch");
  });

  it("accuracy and results raise a watch, never a review: a review rests on the evidence's points alone (the director's call, Dec 1)", () => {
    // Ten wins against equals (z about 3.2), with accuracy points on: an improver or a returning player wins and plays above their rating.
    const games = Array.from({ length: 10 }, (_, k) => partGame(k, 3, 24, { score: 1, opp: 1500 }));
    const only = { ...slow, score: { ...slow.score, evidenceMax: 999, accFrom: -2000 } } as unknown as typeof d;
    const base = duelLevel(games, 1500, NOW, only);
    expect(base.parts.results).toBeGreaterThan(1);
    expect(base.parts.accuracy).toBeGreaterThan(1);
    expect(base.parts.rise).toBe(0);
    // (Bars where the evidence alone falls short of a review and accuracy and results would carry it.)
    const bars = { ...only, levels: { ...only.levels, review: base.parts.evidence + 1, evidenceMin: base.parts.evidence - 1, watch: base.parts.evidence - 1, watchEvidence: base.parts.evidence - 1 } } as unknown as typeof d;
    const v = duelLevel(games, 1500, NOW, bars);
    expect(v.score).toBeGreaterThanOrEqual(bars.levels.review);
    expect(v.level).toBe("watch");
  });

  it("back from a break, a game isn't anchored by its widened deviation alone (the final delta review's B1)", () => {
    const r = RANKED_1V1.rating;
    // (Settled at 1500, back after a break: its deviation 150, its rating and its level unchanged. Read with a settled deviation, it's not
    // anchored, so a review can follow; with the widened one it read as anchored and counted toward a watch only.)
    const level = Math.min(1500 + d.human.anchor.rdTimes * r.minRd, d.human.levelMax);
    expect(duelGameAnchored({ rating: 1500, rd: 150, level })).toBe(false);
    expect(duelGameAnchored({ rating: 1500, rd: r.minRd, level })).toBe(false);
    // (A real climb still anchors: their level held 200 below their rating now.)
    expect(duelGameAnchored({ rating: 1700, rd: 150, level: 1500 })).toBe(true);
  });

  it("a game anchored below who they are now counts toward a watch only, one game or many (the director's call, Dec 1)", () => {
    // Rated 1800 ± 60 and read at 1600 (their rating 50 games before plus growth): an honest improver's rating trails them.
    const anchored = (k: number) => engineGame(k, 24, { rating: 1800, rd: 60, level: 1600 });
    expect(duelLevel([anchored(0)], 1800, NOW).level).toBe("watch");
    const many = duelLevel(Array.from({ length: 8 }, (_, k) => anchored(k)), 1800, NOW);
    expect(many.level).toBe("watch");
    expect(many.signals).toMatchObject({ anchoredGames: 8, verified: 0, anchored: true });
    expect(many.serverFirst).toEqual([]);
    expect(many.reasons.join(" ")).toMatch(/8 of these games are read below the top of their rating, held down by their rating 50 games before: they count toward a watch only/);
    // (Read at the top of their rating instead: a review from one game.)
    expect(duelLevel([engineGame(0, 24, { rating: 1800, rd: 60, level: 1800 + 2 * 60 })], 1800, NOW).level).toBe("review");
  });

  it("anchored below who they are now: no rise or results points, the anchor already reads the climb (the v2 review's S5)", () => {
    // A climb from 1200 to 2000, every game won against players 300 above, read against who they were (1550, below their rating's top).
    const games = Array.from({ length: 10 }, (_, k) => partGame(k, 3, 24, { anchor: 1200, rating: 1800 + 20 * k, rd: 50, opp: 2100 + 20 * k, score: 1, level: 1550 }));
    const v = duelLevel(games, 2000, NOW, slow);
    expect(v.signals).toMatchObject({ anchored: true });
    expect(v.signals.unexplained).toBeGreaterThanOrEqual(d.human.climb.from);
    expect(v.signals.z).toBeGreaterThan(d.score.zFrom);
    expect(v.parts).toMatchObject({ rise: 0, results: 0 });
    // (Read at the top of their rating instead: both count.)
    const free = duelLevel(games.map((g) => ({ ...g, level: g.rating! + 100 })), 2000, NOW, slow);
    expect(free.signals.anchored).toBe(false);
    expect(free.parts.results).toBeGreaterThan(0);
  });

  it("past Maia's range: their own bars, a run of the newest games there for each number of games, never the games' bars (V2; Dec 1)", () => {
    const A = d.above;
    const bar = (t: typeof A.review, k: number) => t.find(([n]) => n === k)![1];
    const up = { above: true, rating: 2600, level: 2500 };
    const g = engineGame(0, 24, up);
    expect(duelFastGame(g).agreed).toBeGreaterThanOrEqual(bar(A.review, 1));
    const one = duelLevel([g], 2600, NOW);
    expect(one.level).toBe("review");
    expect(one.signals.aboveRun).toMatchObject({ games: 1, bar: bar(A.review, 1), server: false });
    expect(one.signals.fast).toBeNull();
    expect(one.reasons.join(" ")).toMatch(/1 of these games is read past the top of Maia's range \(2500\): measured against a weaker person than they are, they count only toward their own bars/);
    expect(one.reasons.join(" ")).toMatch(/one game past Maia's range reads as an engine's: evidence [\d.]+ over 24 agreed counted moves \(the bar 17\)/);
    // One game between the watch bar and the review bar: a watch, and the game to the engine server first (deepFirst).
    const mid = mixGame(0, 10, 24, { ...up, id: "MID" });
    expect(duelFastGame(mid).agreed).toBeGreaterThanOrEqual(bar(A.watch, 1));
    expect(duelFastGame(mid).agreed).toBeLessThan(bar(A.review, 1));
    const watched = duelLevel([mid], 2600, NOW);
    expect(watched).toMatchObject({ level: "watch", deepFirst: ["MID"], serverFirst: [] });
    expect(watched.reasons.join(" ")).toMatch(/1 of their games past Maia's range goes to the engine server first/);
    // Checked by the engine server, the same moves read against its own bars (lower: its full-depth search tells an engine's moves from
    // a strong player's far better), and with the engine user's chances against it (cheatServer).
    const checked = { ...mid, source: "server" as const };
    expect(duelFastGame(checked).agreed).toBeGreaterThanOrEqual(bar(A.server, 1));
    expect(duelLevel([checked], 2600, NOW)).toMatchObject({ level: "review", deepFirst: [], signals: { aboveRun: { games: 1, bar: bar(A.server, 1), server: true } } });
    // A run mixing the server's games with the devices' reads the devices' bars.
    const pair = [mixGame(1, 6, 24, { ...up, source: "server" }), mixGame(0, 8, 24, up)];
    expect(duelFastGame(pair[0]!).agreed).toBeLessThan(bar(A.server, 1));
    expect(duelFastGame(pair[1]!).agreed).toBeLessThan(bar(A.watch, 1));
    const two = duelLevel(pair, 2600, NOW);
    expect(two).toMatchObject({ level: "review", signals: { aboveRun: { games: 2, bar: bar(A.review, 2), server: false } } });
    // (A short game between them is passed over, never a break in the run.)
    const gap = duelLevel([pair[0]!, engineGame(0.5, 6, { ...up, id: "SHORT" }), pair[1]!], 2600, NOW);
    expect(gap.signals.aboveRun).toMatchObject({ games: 2, counted: 48 });
    // (Under the review bars, over the watch bar: a watch. Games stored without `above`, from a rating past the range: the same.)
    const high = { ...d, above: { ...A, review: A.review.map(([k]) => [k, 999] as const), server: A.server.map(([k]) => [k, 999] as const) } } as unknown as typeof d;
    expect(duelLevel([g], 2600, NOW, high).level).toBe("watch");
    expect(duelLevel([engineGame(0, 24, { level: null, rating: 2450, rd: 60 })], 2450, NOW, high)).toMatchObject({ level: "watch", deepFirst: ["E0"] });
    // Part-time over many games, each under the one-game bars: within the range the games' bars flag it; past it, a longer run of its own.
    const parts = Array.from({ length: 10 }, (_, k) => partGame(k, 5));
    expect(Math.max(...parts.map((x) => duelFastGame(x).agreed))).toBeLessThan(d.fast.one);
    expect(duelLevel(parts, 1500, NOW).level).not.toBe("none");
    const past = duelLevel(parts.map((x) => ({ ...x, ...up })), 2600, NOW);
    expect(Math.max(...parts.map((x) => duelFastGame({ ...x, ...up }).agreed))).toBeLessThan(bar(A.watch, 1));
    expect(past).toMatchObject({ level: "review", signals: { above: 10, solid: 0, evidence: 0 } });
    expect(past.signals.aboveRun!.games).toBeGreaterThan(2);
    // A person's games past the range, however many: nothing.
    expect(duelLevel(Array.from({ length: 10 }, (_, k) => humanGame(k, 24, up)), 2600, NOW).level).toBe("none");
    // (A new account seeded at 1900 isn't past it (N1): its game reviews at fast.one, where the stored above would have held it.)
    const seeded = engineGame(0, 24, { level: null, rating: 1900, rd: RANKED_1V1.rating.startRd });
    expect(duelLevel([seeded], 1900, NOW, high).level).toBe("review");
  });

  it("the engine server's check is read with the engine user's chances against it (cheatServer): a person's moves read further from an engine's", () => {
    const m = move(8, 4, plain);
    const dev = duelMoveRatio(m, 1620);
    const srv = duelMoveRatio(m, 1620, d, true);
    expect(dev.server).toBe(false);
    expect(srv.server).toBe(true);
    // A good move short of the best: an engine user against the server's full depth plays fewer of them, so it points away from one more.
    expect(srv.ratio).toBeLessThan(dev.ratio);
    expect(duelCheatServer(m)[0]).toBeGreaterThan(duelCheat(m)[0]);
    const hg = humanGame(0);
    expect(duelGameSignals({ ...hg, source: "server" }).evidence).toBeLessThanOrEqual(duelGameSignals(hg).evidence);
  });

  it("an account that starts copying an engine is read from when it started (the strongest run of the newest minRun games or more)", () => {
    const before = Array.from({ length: 5 }, (_, k) => humanGame(k));
    const after = Array.from({ length: 7 }, (_, k) => engineGame(5 + k));
    const v = duelLevel([...before, ...after], 1500, NOW);
    expect(v.signals.runGames).toBeGreaterThanOrEqual(d.minRun);
    expect(v.signals.runGames).toBeLessThanOrEqual(7);
    expect(v.level).toBe("review");
  });

  it("only games within windowDays, at most windowGames of the newest", () => {
    const old = Array.from({ length: 8 }, (_, k) => ({ ...engineGame(k), at: NOW - (d.windowDays + 1) * 24 * HOUR }));
    expect(duelLevel(old, 1500, NOW)).toMatchObject({ level: "none", signals: { games: 0 } });
    expect(duelLevel(Array.from({ length: 15 }, (_, k) => humanGame(k)), 1500, NOW).signals.games).toBe(d.windowGames);
  });

  it("results: points against Elo's expectation from the hidden ratings before each game", () => {
    const games = Array.from({ length: 4 }, (_, k) => humanGame(k, 24, { rating: 1500, opp: 1500, score: k % 2 }));
    expect(duelLevel(games, 1500, NOW).signals).toMatchObject({ rated: 4, points: 2, expectedPoints: 2, z: 0 });
  });
});

describe("the look-back: their earlier games against who they were before them", () => {
  const part = (k: number, level: number) => partGame(k, 4, 24, { level, at: NOW - (40 - k) * HOUR });
  it("a climb read as an engine's: what measuring against who they were adds is a watch and on the case page, never a review alone (V1)", () => {
    // Earlier games read against their own rising levels (Maia's chances there: the engine's moves more often found)...
    const own = Array.from({ length: 30 }, (_, k) => {
      const g = part(k, 1800);
      return { ...g, moves: g.moves.map((m) => (m.human === rare.human ? { ...m, human: [0.35, 0.3] as const } : m)) };
    });
    // ...and the same games against who they were before them (the engine's moves almost never found by that person).
    const back = Array.from({ length: 30 }, (_, k) => part(k, 1300));
    const window = Array.from({ length: 10 }, (_, k) => humanGame(30 + k, 24, { at: NOW - (10 - k) * HOUR }));
    const v = duelLevel(window, 1900, NOW, d, { games: back, own });
    expect(v.signals.back!.climb).toBeGreaterThanOrEqual(d.human.back.evidence);
    expect(v.level).toBe("watch");
    expect(v.reasons.join(" ")).toMatch(/their climb reads as an engine's \(a watch, for a person to weigh: never a review alone\)/);
  });

  it("a steady player's earlier games add nothing: the same level, the same evidence", () => {
    const games = Array.from({ length: 30 }, (_, k) => part(k, 1620));
    const window = Array.from({ length: 10 }, (_, k) => humanGame(30 + k, 24, { at: NOW - (10 - k) * HOUR }));
    const v = duelLevel(window, 1500, NOW, d, { games, own: games });
    expect(v.signals.back!.climb).toBe(0);
    expect(v.level).toBe("none");
  });
});

describe("the fast path: one game, or two in a row (Eric, Dec 1: \"flagged in about 25 moves, not 10 games\")", () => {
  it("one game whose agreed moves read as an engine's beyond the bar: a review at once, saying which game and why", () => {
    const v = duelLevel([engineGame(0)], 1500, NOW);
    expect(v.level).toBe("review");
    expect(v.signals.fast).toMatchObject({ games: 1, counted: 24, bar: d.fast.one, level: 1620 });
    expect(v.signals.fast!.evidence).toBeGreaterThanOrEqual(d.fast.one);
    expect(v.reasons[1]).toMatch(/^one game reads as an engine's: evidence [\d.]+ over 24 agreed counted moves \(the bar [\d.]+\), against a person at 1620, an engine's on \d+% of moves \(ended .* UTC\)$/);
  });

  it("a person's game of the same length doesn't cross; nor does the best move where people play it anyway", () => {
    const v = duelLevel([humanGame(0)], 1500, NOW);
    expect(v.level).toBe("none");
    expect(v.signals.fast!.evidence).toBeLessThan(1);
    const plainBest = game(0, Array.from({ length: 24 }, () => 0), {}, plain);
    expect(duelFastGame(plainBest).evidence).toBeLessThan(d.fast.one);
  });

  it("a short game never flags alone, nor do forced, only, book or decided moves count", () => {
    expect(duelLevel([engineGame(0, d.fast.minCounted - 1)], 1500, NOW)).toMatchObject({ level: "none", signals: { fast: null } });
    for (const o of [{ legal: 1 }, { gap: FAIRPLAY.signals.onlyGap }, { bestExp: 0.99 }, { recapture: true }]) {
      const g = game(0, Array.from({ length: 30 }, () => 0), {}, { ...rare, ...o });
      expect(duelFastGame(g).counted).toBe(0);
      expect(duelLevel([g], 1500, NOW).level).toBe("none");
    }
  });

  it("two in a row: each under the one-game bar, together over the two-game bar", () => {
    let r = 1;
    while (r < 24 && duelLevel([mixGame(0, r), mixGame(1, r)], 1500, NOW).signals.fast!.games !== 2) r++;
    while (r < 24 && !(duelLevel([mixGame(0, r), mixGame(1, r)], 1500, NOW).level === "review")) r++;
    const g = (k: number) => mixGame(k, r);
    expect(duelFastGame(g(0)).evidence).toBeLessThan(d.fast.one);
    expect(duelLevel([g(0)], 1500, NOW).level).toBe("none");
    expect(duelLevel([g(0), g(1)], 1500, NOW)).toMatchObject({ level: "review", signals: { fast: { games: 2 } } });
  });

  it("moves one device sent alone never carry it, nor raise the level alone: the game goes to the engine server first (the delta review, S-a)", () => {
    const alone = engineGame(0);
    const g = { ...alone, moves: alone.moves.map((m) => ({ ...m, alone: true })) };
    expect(duelLevel([g], 1500, NOW)).toMatchObject({ level: "none", serverFirst: ["E0"] });
    // (The same game once the server has checked it: a review.)
    expect(duelLevel([alone], 1500, NOW).level).toBe("review");
  });

  it("plies nobody scored: a game whose scored part would cross with them goes to the engine server first", () => {
    let n = d.fast.minCounted;
    while (duelFastGame(engineGame(0, n)).evidence >= d.fast.one / 2 && n > 1) n--;
    const part = engineGame(0, n, { missing: 60 });
    expect(duelLevel([part], 1500, NOW)).toMatchObject({ level: "none", serverFirst: ["E0"] });
    expect(duelLevel([engineGame(0, n)], 1500, NOW).serverFirst).toEqual([]);
  });
});

describe("moves one device sent alone, and disputes (the review of #1120, M1 and M2)", () => {
  it("an opponent's numbers alone never put anyone in review: at most watch, each game's at most aloneCap, the games to the server first", () => {
    const games = Array.from({ length: 10 }, (_, k) => {
      const g = engineGame(k, 20, { id: `A${k}` });
      return { ...g, moves: g.moves.map((m) => ({ ...m, alone: true })) };
    });
    const v = duelLevel(games, 1500, NOW);
    expect(v.level).toBe("watch");
    expect(v.signals.verified).toBe(0);
    expect(v.signals.evidence).toBeLessThanOrEqual(d.aloneCap * 10);
    expect(new Set(v.serverFirst)).toEqual(new Set(games.map((g) => g.id)));
    for (const g of games) expect(duelGameSignals(g).evidence).toBeLessThanOrEqual(d.aloneCap);
  });

  it("one forged game beside honest agreed ones: no review", () => {
    const forged = engineGame(9);
    const games = [...Array.from({ length: 9 }, (_, k) => humanGame(k)), { ...forged, moves: forged.moves.map((m) => ({ ...m, alone: true })) }];
    expect(duelLevel(games, 1500, NOW).level).not.toBe("review");
  });

  it("disputes in games against disputeWatch different opponents: watch; against one opponent, nothing; as the mover or as the scorer (D1)", () => {
    const disputed = (k: number, oppId: string) => humanGame(k, 24, { disputed: 3, oppId });
    expect(duelLevel([disputed(0, "x"), disputed(1, "x"), humanGame(2)], 1500, NOW)).toMatchObject({ level: "none", signals: { disputes: 1 } });
    const v = duelLevel([disputed(0, "x"), disputed(1, "y"), humanGame(2)], 1500, NOW);
    expect(v).toMatchObject({ level: "watch", signals: { disputes: d.disputeWatch } });
    expect(v.reasons.join(" ")).toMatch(/disagreed on the numbers \(one of the two lied; the engine server's check says which\) in games against 2 different opponents/);
    // (Their device's numbers for the opponents' moves disputed: charged to them too, until the server says whose device lied.)
    expect(duelLevel([humanGame(0, 24, { caused: 2, oppId: "x" }), humanGame(1, 24, { caused: 1, oppId: "y" }), humanGame(2)], 1500, NOW)).toMatchObject({ level: "watch", signals: { disputes: 2 } });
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
