import { describe, expect, it } from "vitest";
import { FAIRPLAY, RANKED_1V1 } from "@chessroyale/core";
import { duelAnchor, duelAnchorLevel, duelAboveBar, duelAboveDrift, duelCheat, duelClocks, duelDeepOrder, duelDeepTier, duelFastGame, duelFinds, duelFullTop, duelGameAbove, duelGameAnchored, duelGameLevel, duelGameSignals, duelHonest, duelHumanClasses, duelKeep, duelLaterAgrees, duelLevel, duelMistakes, duelRatios, duelMixture, duelMoveRatio, duelOutcome, duelReviewTop, duelSecondChances, duelSecondRatio, duelSkip, duelSlowTotal, duelSpeedOf, duelTiming, mixtureFit, type DuelDeepCandidate, type DuelGameInput, type DuelMove, type DuelSettings } from "../src/index.ts";

/**
 * Ranked 1 v 1's fair play (Eric, Dec 1; FAIRPLAY.duel; docs/decisions/2026-12-01-duel-detection.md and -v2.md): each game's checked moves
 * read by the human-move check (Maia's chances for a person at the level they were, against a share of an engine's), a player's recent
 * games a level, and the deep check's order. Pure, read by the server (fairplay-duel.ts) and the simulation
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
/** A person's game with the engine's move, where a person almost never finds it, on `rare` of its moves (the last ones: a game's first moves alone never make a review, `guard`). */
const mixGame = (k: number, rareMoves: number, n = 24, o: Partial<DuelGameInput> = {}): DuelGameInput => {
  const g = humanGame(k, n, { id: `M${k}`, ...o });
  return { ...g, moves: g.moves.map((m, i) => (i >= n - rareMoves ? { ...m, loss: 0, rank: 1, best: m.move, ...rare } : m)) };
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
    expect(v.signals).toMatchObject({ games: 8, solid: 8, counted: 192, finds: 192, priced: 192, level: 1620, read: "devices", deep: 0 });
    expect(v.signals.p).toBeGreaterThan(0.9);
    expect(v.reasons[0]).toMatch(/^1 v 1: 8 games \(8 with 8\+ moves read\), evidence [\d.]+ over the newest \d+ games against a person at 1620, an engine's on \d+% of moves/);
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

  it("the evidence alone decides (Dec 1, simplified): a watch from levels.watch, a review from levels.review; results, accuracy and the climb are facts", () => {
    // Ten wins against players 300 above and a climb from 1200 to 2300, with a person's moves: facts, never a level.
    const climb = Array.from({ length: 10 }, (_, k) => humanGame(k, 24, { rating: 1500 + 80 * k, opp: 1800 + 80 * k, score: 1, anchor: 1200, level: 1500 + 80 * k + 120 }));
    const none = duelLevel(climb, 2300, NOW);
    expect(none.level).toBe("none");
    expect(none.signals.z).toBeGreaterThan(3);
    expect(none.signals.unexplained).toBeGreaterThan(500);
    expect("parts" in none).toBe(false);
    // Part-time games: the evidence over the run against the two bars, and nothing else.
    const games = Array.from({ length: 10 }, (_, k) => partGame(k, 3, 24, { score: 1, opp: 1500 }));
    const base = duelLevel(games, 1500, NOW, slow);
    const e = base.signals.evidence;
    expect(base.score).toBe(e);
    // (Hard finds off here: these games' engine moves are all rare finds, which make a watch of their own: Dec 2.)
    const at = (watch: number, review: number) => duelLevel(games, 1500, NOW, { ...slow, levels: { watch, review }, finds: { ...d.finds, watch: 999 } } as unknown as typeof d).level;
    expect(at(e + 0.01, e + 1)).toBe("none");
    expect(at(e, e + 1)).toBe("watch");
    expect(at(e - 1, e)).toBe("review");
    // (The facts go on the case page beside the reasons.)
    expect(base.reasons.at(-1)).toMatch(/^facts for a person, never scored: strength \d+ against \d+ for their rating; results 10 of 10 against 5 expected \(z [\d.]+\); rating .* over their last 50 games; \d+ mistakes against [\d.]+ a person at their level makes \(z -?[\d.]+\); 0 page switches while moving$/);
  });

  it("back from a break, a game isn't anchored by its widened deviation alone (the final delta review's B1)", () => {
    const r = RANKED_1V1.rating;
    const level = Math.min(1500 + d.human.anchor.rdTimes * r.minRd, d.human.levelMax);
    expect(duelGameAnchored({ rating: 1500, rd: 150, level })).toBe(false);
    expect(duelGameAnchored({ rating: 1500, rd: r.minRd, level })).toBe(false);
    expect(duelGameAnchored({ rating: 1700, rd: 150, level: 1500 })).toBe(true);
  });

  it("a game anchored below who they are now, not yet priced at the top of their rating, counts toward a watch only, one game or many (the director's call, Dec 1)", () => {
    // (`top`: the review level the game kept as it settled, where our program is asked to price it.)
    const anchored = (k: number) => engineGame(k, 24, { rating: 1800, rd: 60, level: 1600, top: 1920 });
    const one = duelLevel([anchored(0)], 1800, NOW);
    expect(one.level).toBe("watch");
    // (Its strongest reason is the path that put them there, the anchored game over the fast path's bar: the #1155 delta review's nit.)
    expect(one.signals.strongest).toMatchObject({ by: "one game", bar: d.fast.one });
    expect(one.signals.strongest!.evidence).toBeGreaterThanOrEqual(d.fast.one);
    const many = duelLevel(Array.from({ length: 8 }, (_, k) => anchored(k)), 1800, NOW);
    expect(many.level).toBe("watch");
    expect(many.signals).toMatchObject({ anchoredGames: 8, reviewEvidence: 0, anchored: true });
    expect(many.reasons.join(" ")).toMatch(/8 of these games are read below the top of their rating for a watch, held down by their rating 50 games before \(an honest improver's rating trails them\)\. A review reads them at the top of their rating, as everyone's games are read; 8 not priced there yet\./);
    expect(duelLevel([engineGame(0, 24, { rating: 1800, rd: 60, level: 1800 + 2 * 60 })], 1800, NOW).level).toBe("review");
    // (A game settled before the second pricing kept no review level and is never priced there: not counted as waiting. The #1157 review's N1.)
    const old = duelLevel(Array.from({ length: 8 }, (_, k) => ({ ...anchored(k), top: undefined })), 1800, NOW);
    expect(old.level).toBe("watch");
    expect(old.reasons.join(" ")).toMatch(/A review reads them at the top of their rating, as everyone's games are read\./);
    expect(old.reasons.join(" ")).not.toMatch(/not priced there yet/);
  });

  describe("an anchored game's review at the top of their rating (Fable's point 5, Dec 2)", () => {
    // (Rated 1700, settled, their rating 50 games before 1500: read at 1500 + 2 × 60 + 150 = 1770 for a watch, at 1700 + 2 × 60 = 1820
    // for a review. A person at 1770 near the engine's best `near` of the time, at 1820 a little more.)
    const at = { rating: 1700, rd: 60, anchor: 1500, level: 1770 };
    const priced = (near: number, i: number) => ({ human: [near, 0.3] as const, humanTop: [Math.min(0.69, near + 0.03), 0.3] as const, humanPlayed: 0.2 + 0.01 * (i % 5) });
    /** Fable's probe (1.2): ten games of nothing but the judge's best move, every move where a person at their level finds it about half the time. */
    const best = (k: number, o: Partial<DuelGameInput> = {}) => {
      const g = game(k, Array.from({ length: 24 }, () => 0), { id: `F${k}`, ...at, ...o });
      return { ...g, moves: g.moves.map((m, i) => ({ ...m, ...priced(0.4 + 0.02 * (i % 6), i) })) };
    };
    const unpriced = (g: DuelGameInput): DuelGameInput => ({ ...g, moves: g.moves.map(({ humanTop: _t, ...m }) => m) });

    it("a climb of 200 then the judge's best on every move: a watch before, a review now (the probe: fails without the change)", () => {
      const games = Array.from({ length: 10 }, (_, k) => best(k));
      expect(games.every((g) => duelGameAnchored(g))).toBe(true);
      expect(duelReviewTop(games[0]!)).toEqual({ level: 1820, above: false });
      // (Before: read at 1770 for a watch only, nothing for a review, however strong.)
      const before = duelLevel(games.map(unpriced), 1700, NOW);
      expect(before.level).toBe("watch");
      expect(before.signals.evidence).toBeGreaterThan(5 * d.levels.review);
      expect(before.signals.reviewEvidence).toBe(0);
      // (Now: a review reads them at 1820, as it reads a settled 1700's games.)
      const v = duelLevel(games, 1700, NOW);
      expect(v.level).toBe("review");
      expect(v.signals.reviewEvidence).toBeGreaterThanOrEqual(d.levels.review);
      expect(v.signals.fast).toMatchObject({ level: 1820 });
      expect(v.signals.fast!.evidence).toBeGreaterThanOrEqual(d.fast.one);
      // (One game is enough, as for anyone: the fast path at 1820.)
      expect(duelLevel([games[0]!], 1700, NOW)).toMatchObject({ level: "review", signals: { strongest: { by: "one game", bar: d.fast.one } } });
      // (The same games with no climb, read at 1820 for both: a review, the same evidence as the anchored games' review read.)
      const settled = duelLevel(games.map((g) => ({ ...g, level: 1820, anchor: 1700, moves: g.moves.map((m) => ({ ...m, human: m.humanTop })) })), 1700, NOW);
      expect(settled.level).toBe("review");
      expect(settled.signals.reviewEvidence).toBe(v.signals.reviewEvidence);
    });

    it("the deep check's read too: where it read an anchored game, its moves priced at the top read it for a review", () => {
      const games = Array.from({ length: 3 }, (_, k) => best(k));
      const read = games.map((g) => ({ ...unpriced(g), deep: g.moves }));
      expect(duelLevel(read, 1700, NOW).level).toBe("review");
      expect(duelLevel(read.map((g) => ({ ...g, deep: g.deep.map(({ humanTop: _t, ...m }) => m) })), 1700, NOW).level).toBe("watch");
    });

    it("an honest improver is unchanged: a person's moves read at the top of their rating are no more an engine's than at the anchored level", () => {
      // (Real-style: near the engine's best where a person at their level often is, good moves and mistakes as a person makes them, Maia's
      // chances varying move by move; their rating 50 games before 1450 to 1550.)
      const person = (k: number) => {
        const g = humanGame(k, 24, { id: `P${k}`, ...at, anchor: 1450 + 10 * k, level: 1720 + 10 * k });
        return { ...g, moves: g.moves.map((m, i) => ({ ...m, ...priced(0.35 + 0.05 * (i % 5), i) })) };
      };
      const games = Array.from({ length: 10 }, (_, k) => person(k));
      expect(games.every((g) => duelGameAnchored(g))).toBe(true);
      const before = duelLevel(games.map(unpriced), 1700, NOW);
      const v = duelLevel(games, 1700, NOW);
      expect(before.level).toBe("none");
      expect(v.level).toBe("none");
      expect(v.signals.evidence).toBe(before.signals.evidence);
      expect(v.signals.reviewEvidence).toBeLessThanOrEqual(v.signals.evidence);
      expect(v.signals.second.reviewEvidence).toBeLessThanOrEqual(v.signals.second.evidence);
    });

    it("past Maia's range at the top: an anchored game is read there by its own bars for a review, its watch within the range", () => {
      // (Rated 2450, their rating 50 games before 2100: read at 2370 for a watch, at 2500 and past the range for a review.)
      const high = { rating: 2450, rd: 60, anchor: 2100, level: 2370 };
      const games = Array.from({ length: 10 }, (_, k) => {
        const g = engineGame(k, 24, { id: `T${k}`, ...high });
        return { ...g, moves: g.moves.map((m) => ({ ...m, humanTop: rare.human })) };
      });
      expect(duelReviewTop(games[0]!)).toEqual({ level: d.human.levelMax, above: true });
      const v = duelLevel(games, 2450, NOW);
      expect(v.level).toBe("review");
      expect(v.signals.aboveRun!.evidence).toBeGreaterThanOrEqual(v.signals.aboveRun!.bar);
      expect(v.signals.reviewEvidence).toBe(0);
      expect(duelLevel(games.map(unpriced), 2450, NOW).level).toBe("watch");
    });

    it("the review level is read with a settled deviation: the level where the game stops being anchored (the #1157 review's S3)", () => {
      // (Back from a break of about 8 weeks: rated 1700, deviation 150. Climbed 200 since 50 games before: read at 1770 for a watch.)
      const now = { r: 1700, rd: 150 };
      const far = duelAnchor(now, { r: 1500, rd: 60 });
      expect(far).toEqual({ level: 1770, above: false });
      expect(duelGameAnchored({ rating: now.r, rd: now.rd, level: far.level })).toBe(true);
      // (A review reads it at 1700 + 2 × 60, as a settled 1700's game: not at 1700 + 2 × 150 = 2000.)
      expect(duelReviewTop({ rating: now.r, rd: now.rd, level: far.level })).toEqual({ level: 1820, above: false });
      // (Climbed 140: not anchored, read at 1830 for both. The bigger climb is never read more leniently for a review than the smaller.)
      const near = duelAnchor(now, { r: 1560, rd: 60 });
      expect(near.level).toBe(1830);
      expect(duelGameAnchored({ rating: now.r, rd: now.rd, level: near.level })).toBe(false);
      expect(duelReviewTop({ rating: now.r, rd: now.rd, level: far.level })!.level).toBeLessThanOrEqual(near.level);
      // (Past Maia's range the same way: a wide deviation alone never puts the review level there.)
      expect(duelReviewTop({ rating: 2300, rd: 150, level: 2200 })).toEqual({ level: 2420, above: false });
    });

    it("two anchored games in a row, each under the one-game bar at the top of their rating, together over the two-game bar: a review (the #1157 review's S5)", () => {
      // (The engine's move where a person almost never finds it on the first `r` moves of each game, at both levels; a person's the rest.)
      const part = (k: number, r: number) => {
        const g = mixGame(k, r, 24, { ...at });
        return { ...g, moves: g.moves.map((m, i) => ({ ...m, humanTop: i < r ? rare.human : plain.human })) };
      };
      let r = 1;
      while (r < 24 && duelLevel([part(0, r), part(1, r)], 1700, NOW).level !== "review") r++;
      const games = [part(0, r), part(1, r)];
      expect(games.every((g) => duelGameAnchored(g))).toBe(true);
      for (const g of games) expect(duelFastGame(g).evidence).toBeLessThan(d.fast.one);
      expect(duelLevel([games[0]!], 1700, NOW).level).not.toBe("review");
      const v = duelLevel(games, 1700, NOW);
      expect(v).toMatchObject({ level: "review", signals: { fast: { games: 2, bar: d.fast.two, level: 1820 }, strongest: { by: "two games" } } });
      expect(v.signals.fast!.evidence).toBeGreaterThanOrEqual(d.fast.two);
      // (Not priced at the top: nothing a review reads in either.)
      expect(duelLevel(games.map(unpriced), 1700, NOW).level).not.toBe("review");
    });

    it("a pool game is anchored against their record when pooled, not their live rating (the #1157 review's S2)", () => {
      // (Pooled at 1800, settled, with no climb before: their pool games are read at 1920, the top of that record. Their rating rises in
      // the pool; the game's own rating says 1950.)
      const record = { r: 1800, rd: 60 };
      const pool = (k: number) => engineGame(k, 24, { rating: 1950 + 10 * k, rd: 60, level: 1920, record });
      expect(duelGameAnchored(pool(0))).toBe(false);
      expect(duelReviewTop(pool(0))).toBeNull();
      // (Against the live rating it read as anchored: nothing for a review, until priced a second time.)
      const live = (k: number) => ({ ...pool(k), record: undefined });
      expect(duelGameAnchored(live(0))).toBe(true);
      expect(duelLevel([pool(0), pool(1)], 1800, NOW).level).toBe("review");
      expect(duelLevel([live(0), live(1)], 1800, NOW).level).toBe("watch");
      // (Pooled while anchored by a climb: the review level is the top of the pooled record, whatever the live rating.)
      const climbed = engineGame(0, 24, { rating: 2100, rd: 60, level: 1770, record });
      expect(duelGameAnchored(climbed)).toBe(true);
      expect(duelReviewTop(climbed)).toEqual({ level: 1920, above: false });
      // (Past Maia's range the drift reads the record too, as the pool sim does.)
      expect(duelAboveDrift({ rating: 2900, rd: 60, record: { r: 2500, rd: 60 } }, 1)).toBe(duelAboveDrift({ rating: 2500, rd: 60 }, 1));
    });

    it("an engine's 2nd or 3rd choice: an anchored game counts toward that review too, at the top of their rating", () => {
      const H = [0, 4, 12, 0, 2, 25, 0, 3, 8, 0];
      const games = Array.from({ length: 10 }, (_, k) =>
        game(k, Array.from({ length: 24 }, (_, i) => (i % 2 ? H[i % 10]! : 3)), { id: `S${k}`, rating: 1900 }, { sound: 5, near: 1, ...plain, humanTop: [0.52, 0.3] }),
      );
      expect(duelGameAnchored(games[0]!)).toBe(true);
      const v = duelLevel(games, 1900, NOW);
      expect(v.signals.second.reviewEvidence).toBeGreaterThanOrEqual(d.second.review);
      expect(v).toMatchObject({ level: "review", signals: { strongest: { by: "2nd/3rd choice" } } });
      expect(duelLevel(games.map(unpriced), 1900, NOW).level).toBe("watch");
    });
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

  it("a device's numbers that differ from ours are never a watch while disputeWatch is off (the #1127 review's S1); on, against that many opponents", () => {
    const lied = (k: number, oppId: string) => humanGame(k, 24, { disputed: 3, oppId });
    expect(d.disputeWatch).toBeNull();
    expect(duelLevel([lied(0, "x"), lied(1, "x"), humanGame(2)], 1500, NOW)).toMatchObject({ level: "none", signals: { disputes: 1 } });
    expect(duelLevel([lied(0, "x"), lied(1, "y"), humanGame(2)], 1500, NOW)).toMatchObject({ level: "none", signals: { disputes: 2 } });
    expect(duelLevel([humanGame(0, 24, { caused: 2, oppId: "x" }), humanGame(1, 24, { caused: 1, oppId: "y" }), humanGame(2)], 1500, NOW)).toMatchObject({ level: "none", signals: { disputes: 2 } });
    // (The switch still works, for when real phones' logs show no honest mismatch.)
    const on = { ...d, disputeWatch: 2 };
    expect(duelLevel([lied(0, "x"), lied(1, "x"), humanGame(2)], 1500, NOW, on)).toMatchObject({ level: "none", signals: { disputes: 1 } });
    const v = duelLevel([lied(0, "x"), lied(1, "y"), humanGame(2)], 1500, NOW, on);
    expect(v).toMatchObject({ level: "watch", signals: { disputes: 2 } });
    expect(v.reasons.join(" ")).toMatch(/their device's numbers differed from our program's on the same build in games against 2 different opponents/);
    expect(duelLevel([humanGame(0, 24, { caused: 2, oppId: "x" }), humanGame(1, 24, { caused: 1, oppId: "y" }), humanGame(2)], 1500, NOW, on)).toMatchObject({ level: "watch", signals: { disputes: 2 } });
  });
});

describe("past Maia's range: their own bars, a start and a step per game (Dec 1, simplified)", () => {
  const A = d.above;
  const up = { above: true, rating: 2450, level: 2500 };
  /** A game past the range whose evidence (over every priced move) falls in [lo, hi): the rare moves and the length searched. */
  const between = (lo: number, hi: number, k = 0, o: Partial<DuelGameInput> = {}): DuelGameInput => {
    for (let n = 8; n <= 36; n++)
      for (let r = 0; r <= n; r++) {
        const g = mixGame(k, r, n, { ...up, ...o });
        const e = duelFastGame(g).all;
        if (e >= lo && e < hi) return g;
      }
    throw new Error(`no game between ${lo} and ${hi}`);
  };

  it("one game over the review bar: a review; never the games' bars, nor the fast path", () => {
    const g = engineGame(0, 24, up);
    expect(duelFastGame(g).all).toBeGreaterThanOrEqual(duelAboveBar(A.review, 1));
    const one = duelLevel([g], 2600, NOW);
    expect(one.level).toBe("review");
    expect(one.signals.aboveRun).toMatchObject({ games: 1, bar: duelAboveBar(A.review, 1), deep: false });
    expect(one.signals.fast).toBeNull();
    expect(one.reasons.join(" ")).toMatch(/1 of these games is read past the top of Maia's range \(2500\): measured against a weaker person than they are, they count only toward their own bars/);
    expect(one.reasons.join(" ")).toMatch(/one game past Maia's range reads as an engine's: evidence [\d.]+ over 24 counted moves \(the bar [\d.]+\)/);
  });

  it("a bar for every number of games in a row, the start plus a step per game: a run of 4 is read (the table had none)", () => {
    expect(duelAboveBar({ start: 10, step: 2 }, 1)).toBe(10);
    expect(duelAboveBar({ start: 10, step: 2 }, 4)).toBe(16);
    // Four games of the same evidence e: over bar(4) together, while any 3 of them, 2, or 1 fall short.
    const b = (k: number) => duelAboveBar(A.review, k);
    const lo = b(4) / 4;
    const hi = Math.min(b(3) / 3, b(2) / 2, b(1));
    const g = between(lo, hi);
    const four = Array.from({ length: 4 }, (_, k) => ({ ...g, id: `R${k}`, at: NOW - (20 - k) * HOUR }));
    expect(duelLevel(four.slice(0, 3), 2600, NOW).level).not.toBe("review");
    expect(duelLevel(four, 2600, NOW)).toMatchObject({ level: "review", signals: { aboveRun: { games: 4 } } });
  });

  it("a short game between two others is passed over, never a break in the run; part-time over many games adds up", () => {
    const pair = [mixGame(1, 6, 24, up), mixGame(0, 8, 24, up)];
    const gap = duelLevel([pair[0]!, engineGame(0.5, 6, { ...up, id: "SHORT" }), pair[1]!], 2600, NOW);
    expect(gap.signals.aboveRun).toMatchObject({ counted: 48 });
    const parts = Array.from({ length: 10 }, (_, k) => partGame(k, 5));
    expect(Math.max(...parts.map((x) => duelFastGame({ ...x, ...up }).all))).toBeLessThan(duelAboveBar(A.watch, 1));
    const past = duelLevel(parts.map((x) => ({ ...x, ...up })), 2600, NOW);
    expect(past).toMatchObject({ level: "review", signals: { above: 10, solid: 0, evidence: 0 } });
    expect(past.signals.aboveRun!.games).toBeGreaterThan(2);
  });

  it("a strong person's near-best surplus (65% near the best where Maia expects 50%) stays under every bar over 10 games (the #1126 review's N3)", () => {
    // 24 moves a game, Maia at [0.5, 0.3]: 65% near the best, 25% good, 10% mistakes.
    const surplus = (k: number) => game(k, Array.from({ length: 24 }, (_, i) => (i % 20 < 13 ? 0 : i % 20 < 18 ? 3 : 12)), { ...up, id: `S${k}` }, plain);
    const v = duelLevel(Array.from({ length: 10 }, (_, k) => surplus(k)), 2600, NOW);
    expect(v.level).toBe("none");
    // (The same moves read by the deep check: one engine model for both reads, so the same evidence. `cheatServer` read it higher.)
    expect(duelGameSignals({ ...surplus(0), deepRead: true }).evidence).toBe(duelGameSignals(surplus(0)).evidence);
  });

  it("each bar allows for their strength: per100 a game for each 100 the top of their rating is past drift.from (an honest player's evidence grows with it)", () => {
    const dr = A.drift;
    const top = (r: number) => r + d.human.anchor.rdTimes * 60;
    expect(duelAboveDrift({ rating: dr.from - 2 * 60, rd: 60 }, 5)).toBe(0);
    expect(duelAboveDrift({ rating: 2800, rd: 60 }, 5)).toBeCloseTo((5 * dr.per100 * (top(2800) - dr.from)) / 100, 2);
    // (A wide deviation is read settled, as `above` is.)
    expect(duelAboveDrift({ rating: 2800, rd: 300 }, 1)).toBe(duelAboveDrift({ rating: 2800, rd: RANKED_1V1.rating.minRd }, 1));
    // The same game: a review for a player at 2450, none for one at 2900, whose honest evidence a game is higher.
    let r = 1;
    while (duelFastGame(mixGame(0, r, 24, up)).all < duelAboveBar(A.review, 1)) r++;
    const g = mixGame(0, r, 24, up);
    expect(duelLevel([g], 2450, NOW).level).toBe("review");
    const strong = duelLevel([{ ...g, rating: 2900 }], 2900, NOW);
    expect(strong.level).not.toBe("review");
    expect(strong.signals.aboveRun!.bar).toBeCloseTo(duelAboveBar(A.review, 1) + duelAboveDrift({ rating: 2900, rd: 60 }, 1), 2);
  });

  it("a new account seeded at 1900 isn't past it (N1): its game reviews at fast.one", () => {
    const seeded = engineGame(0, 24, { level: null, rating: 1900, rd: RANKED_1V1.rating.startRd });
    expect(duelLevel([seeded], 1900, NOW)).toMatchObject({ level: "review", signals: { above: 0 } });
  });
});

describe("the deep check's read beside the devices' (Dec 1, simplified; the #1126 review's S4, S5)", () => {
  const A = d.above;
  const up = { above: true, rating: 2450, level: 2500 };

  it("a game the deep check read is read twice, and the higher level stands: the devices' read still counts", () => {
    // The devices read an engine user's game past the range over the review bar; the deep check reads it lower: still a review.
    const g = engineGame(0, 24, up);
    const person = humanGame(0, 24, up);
    const v = duelLevel([{ ...g, deep: person.moves }], 2600, NOW);
    expect(v).toMatchObject({ level: "review", signals: { read: "devices", deep: 1 } });
  });

  it("S2 (the #1127 review): within the range the deep read replaces the devices' for the games it read; past it the higher read stands", () => {
    // An engine user's game in range on the devices' numbers, a person's on the deep check's: no longer a review (main's server check did
    // the same); with `deep.inRange` "higher", what #1127 first did, the devices' read still made it one.
    const g = { ...engineGame(0), deep: humanGame(0).moves };
    expect(duelLevel([{ ...engineGame(0) }], 1500, NOW).level).toBe("review");
    expect(d.deep.inRange).toBe("replace");
    expect(duelLevel([g], 1500, NOW)).toMatchObject({ level: "none", signals: { read: "deep", deep: 1 } });
    expect(duelLevel([g], 1500, NOW, { ...d, deep: { ...d.deep, inRange: "higher" } })).toMatchObject({ level: "review", signals: { read: "devices" } });
    // (A game in range it didn't read keeps the devices' numbers beside one it did.)
    const two = duelLevel([g, { ...engineGame(1), at: g.at - HOUR }], 1500, NOW);
    expect(two.level).toBe("review");
  });

  it("the deep check's read can make the review the devices' can't: past the range against its own (lower) bars, and within the range", () => {
    let r = 1;
    while (duelFastGame(mixGame(0, r, 24, up)).all < duelAboveBar(A.deep, 1)) r++;
    const mid = mixGame(0, r, 24, { ...up, id: "MID" });
    expect(duelFastGame(mid).all).toBeLessThan(duelAboveBar(A.review, 1));
    expect(duelLevel([{ ...mid, deep: mid.moves }], 2600, NOW)).toMatchObject({ level: "review", signals: { read: "deep", aboveRun: { deep: true, bar: duelAboveBar(A.deep, 1) } } });
    // (A run mixing games the deep check read with games it didn't reads the devices' bars.)
    const pair = duelLevel([{ ...mid, deep: mid.moves }, { ...mid, id: "MID2", at: mid.at - HOUR }], 2600, NOW);
    expect(pair.signals.aboveRun!.deep).toBe(pair.signals.aboveRun!.games === 1);
    // Within the range: a person's game on the devices' numbers, an engine's on the deep check's.
    const g = { ...humanGame(0), deep: engineGame(0).moves };
    expect(duelLevel([g], 1500, NOW)).toMatchObject({ level: "review", signals: { read: "deep" } });
  });

  it("at watch past the range: the newest game there the deep check hasn't read goes to it at tier 1, once a watch", () => {
    const watchOnly = { ...d, above: { ...A, review: { start: 999, step: 0 }, deep: { start: 999, step: 0 } } } as unknown as typeof d;
    const games = [engineGame(1, 24, { ...up, id: "NEW" }), engineGame(0, 24, { ...up, id: "OLD" })];
    const v = duelLevel(games, 2600, NOW, watchOnly);
    expect(v).toMatchObject({ level: "watch", deepFirst: ["NEW", "OLD"] });
    expect(v.reasons.join(" ")).toMatch(/their newest game past Maia's range goes to the deep check/);
    // (One of them read already: none asked again while it's in the window.)
    expect(duelLevel([games[0]!, { ...games[1]!, deep: games[1]!.moves }], 2600, NOW, watchOnly).deepFirst).toEqual([]);
    // (Its tier: 1, below reported games and a watched player's new games.)
    const c: DuelDeepCandidate = { reported: false, asked: 1, won: false, rating: 2600, opp: 2600, games: 50, rise: 0, endedAt: 0 };
    expect(duelDeepTier(c)).toBe(1);
    expect(duelDeepTier({ ...c, reported: true })).toBe(0);
  });
});

describe("unscored moves (Fable's point 7): the plies whose judge's top moves are all sound", () => {
  it("marked when the top 8 are all near the best or good and there are more legal moves (our program scores Maia's other moves there); read as any", () => {
    const full = { sound: d.human.fullTop, legal: 30 };
    expect(duelFullTop(full)).toBe(true);
    expect(duelFullTop({ sound: d.human.fullTop - 1, legal: 30 })).toBe(false);
    expect(duelFullTop({ sound: d.human.fullTop, legal: d.human.fullTop })).toBe(false);
    expect(duelFullTop({ legal: 30 })).toBe(false);
    const g = game(0, Array.from({ length: 24 }, () => 0), {}, { ...rare, ...full });
    expect(duelGameSignals(g)).toMatchObject({ counted: 24, priced: 24 });
  });
});

describe("mistakes against those a person at their level makes, and page switches (Fable's point 8): facts", () => {
  it("a person's mistakes about match Maia's; the engine's second choice every move makes almost none", () => {
    const person = duelRatios(humanGame(0));
    const m = duelMistakes(person);
    expect(m.made).toBe(person.filter((r) => r.outcome === 2).length);
    expect(m.expected).toBeCloseTo(person.reduce((t, r) => t + r.mistake, 0), 1);
    // (Second choices: good every move, where Maia's people go wrong a third of the time.)
    const second = duelRatios(game(0, Array.from({ length: 24 }, () => 3), {}, { human: [0.3, 0.35] }));
    expect(duelMistakes(second).made).toBe(0);
    expect(duelMistakes(second).z!).toBeLessThan(-3);
  });

  it("page switches per move are kept and summed for the case page; never scored", () => {
    const g = game(0, Array.from({ length: 24 }, () => 4), {}, { ...plain, away: 1 });
    expect(duelGameSignals(g).away).toBe(24);
    const v = duelLevel([g, { ...humanGame(1) }], 1500, NOW);
    expect(v.signals.away).toBe(24);
    expect(v.level).toBe("none");
  });
});

describe("the fast path: one game, or two in a row (Eric, Dec 1: \"flagged in about 25 moves, not 10 games\")", () => {
  it("one game whose moves read as an engine's beyond the bar: a review at once, saying which game and why", () => {
    const v = duelLevel([engineGame(0)], 1500, NOW);
    expect(v.level).toBe("review");
    expect(v.signals.fast).toMatchObject({ games: 1, counted: 24, bar: d.fast.one, level: 1620 });
    expect(v.signals.fast!.evidence).toBeGreaterThanOrEqual(d.fast.one);
    expect(v.reasons[1]).toMatch(/^one game reads as an engine's: evidence [\d.]+ over 24 counted moves \(the bar [\d.]+\), against a person at 1620, an engine's on \d+% of moves \(ended .* UTC\)$/);
  });

  it("a person's game of the same length doesn't cross; nor does the best move where people play it anyway", () => {
    const v = duelLevel([humanGame(0)], 1500, NOW);
    expect(v.level).toBe("none");
    expect(v.signals.fast!.evidence).toBeLessThan(1);
    // (Dec 2: 16 such moves. With the bar at 8 from real games, 24 best moves in a row where people find it half the time read 9.9,
    // which no real clean game came near: the highest of 1,834 was 5.8. reports/anticheat-real.md.)
    const plainBest = game(0, Array.from({ length: 16 }, () => 0), {}, plain);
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
});

describe("the slow total (Fable's 1.1, Dec 2): the run over the games going on past the window", () => {
  // (Without it: the run stops at the window, as before Dec 2.)
  const off = { ...d, slow: { ...d.slow, games: d.windowGames } } as DuelSettings;
  /** `n` games an hour apart, the newest last: `make(k)` is game k. */
  const career = (n: number, make: (k: number) => DuelGameInput) => Array.from({ length: n }, (_, k) => ({ ...make(k), id: `C${k}`, at: NOW - (n - k) * HOUR }));
  /** The engine's move where a person almost never finds it once every other game, a person's moves the rest: too little for ten games' bars. */
  const part = (k: number) => (k % 2 ? humanGame(k) : mixGame(k, 1));

  it("the total: within the window the moves' evidence alone; past it, less the allowance for each game past the window", () => {
    expect(d.slow.games).toBeGreaterThan(d.windowGames);
    expect(duelSlowTotal(9, d.windowGames)).toBe(9);
    expect(duelSlowTotal(9, d.minRun)).toBe(9);
    expect(duelSlowTotal(9, d.windowGames + 4)).toBeCloseTo(9 - 4 * d.slow.step, 5);
    expect(duelSlowTotal(0, d.slow.games)).toBeCloseTo(-(d.slow.games - d.windowGames) * d.slow.step, 5);
  });

  it("engine help on a move every other game adds up past the window: not a review over the newest ten, a review over the slow total's games (fails without it)", () => {
    const games = career(d.slow.games, part);
    const before = duelLevel(games, 1500, NOW, off);
    expect(before.level).not.toBe("review");
    expect(before.signals.slow).toBeNull();
    const v = duelLevel(games, 1500, NOW);
    expect(v.level).toBe("review");
    expect(v.signals.slow!.games).toBeGreaterThan(d.windowGames);
    expect(v.signals.reviewEvidence).toBeGreaterThanOrEqual(d.levels.review);
    // (The total is the moves' evidence less what the run allows; the reason says so.)
    expect(v.signals.slow!.total).toBe(v.signals.reviewEvidence);
    expect(v.signals.reviewEvidence).toBeCloseTo(v.signals.slow!.moves - v.signals.slow!.allowed, 1);
    expect(v.signals.slow!.allowed).toBeCloseTo(d.slow.step * (v.signals.slow!.games - d.windowGames), 5);
    expect(v.signals.strongest).toMatchObject({ by: "games", bar: d.levels.review });
    expect(v.reasons.join(" ")).toMatch(/the slow total: over their newest \d+ games \(\d+ past the newest 10\) the moves read [\d.]+, less [\d.]+ allowed/);
    // (The same games as ten: nothing. It needs the older games.)
    expect(duelLevel(games.slice(-d.windowGames), 1500, NOW).level).toBe(before.level);
  });

  it("a person's games stay at none however many, whatever their results: thirty wins in a row against stronger players", () => {
    const games = career(d.slow.games, (k) => humanGame(k, 24, { score: 1, rating: 1500, opp: 1700 }));
    const v = duelLevel(games, 1500, NOW);
    expect(v.level).toBe("none");
    expect(v.signals.reviewEvidence).toBeLessThan(d.levels.watch);
    expect(v.signals.z).toBeGreaterThan(3);
  });

  it("an honest player's small surplus doesn't add up: evidence that is under the watch over ten games stays under a review over thirty", () => {
    // (About a third of the engine user's dose above: one such move every sixth game.)
    const games = career(d.slow.games, (k) => (k % 6 ? humanGame(k) : mixGame(k, 1)));
    expect(duelLevel(games, 1500, NOW).level).not.toBe("review");
  });

  it("only the newest `slow.games` of the last `slow.days` are read, and up to the window's size only the window's games, as before", () => {
    const old = career(d.slow.games, part).map((g) => ({ ...g, at: g.at - (d.slow.days + 1) * 24 * HOUR }));
    const fresh = career(10, (k) => humanGame(k));
    // (Older than `slow.days`: not read.)
    expect(duelLevel([...old, ...fresh], 1500, NOW).level).toBe("none");
    // (More than `slow.games`: the oldest aren't read, so the engine's games before them never count.)
    const long = [...career(20, (k) => engineGame(k)).map((g) => ({ ...g, at: g.at - 60 * HOUR })), ...career(d.slow.games, (k) => humanGame(k))];
    expect(duelLevel(long, 1500, NOW).level).toBe("none");
    // (Games past the window never join a run of the window's size or under: two fresh games don't borrow eight older ones.)
    const engines = career(8, (k) => engineGame(k)).map((g) => ({ ...g, at: g.at - (d.windowDays + 1) * 24 * HOUR }));
    const two = career(2, (k) => humanGame(k));
    const v = duelLevel([...engines, ...two], 1500, NOW);
    expect(v.signals.games).toBe(2);
    expect(v.level).toBe(duelLevel(two, 1500, NOW, off).level);
  });

  describe("a cleared game, read from what was kept of it (duelKeep)", () => {
    /** The game with its moves cleared. */
    const cleared = (g: DuelGameInput): DuelGameInput => ({ id: g.id!, at: g.at, moves: [], source: "devices", score: null, rating: null, opp: null, kept: JSON.parse(JSON.stringify(duelKeep(g))) });
    /** The same games, all but the newest ten cleared. */
    const older = (games: DuelGameInput[]) => games.map((g, i) => (i < games.length - d.windowGames ? cleared(g) : g));
    const same = (games: DuelGameInput[], rating = 1500) => {
      const whole = duelLevel(games, rating, NOW);
      const kept = duelLevel(older(games), rating, NOW);
      expect(kept.level).toBe(whole.level);
      expect(kept.signals.evidence).toBeCloseTo(whole.signals.evidence, 1);
      expect(kept.signals.reviewEvidence).toBeCloseTo(whole.signals.reviewEvidence, 1);
      expect(kept.signals.slow?.games).toBe(whole.signals.slow?.games);
      // (The reason says how many were read from their summaries.)
      if (kept.signals.slow) {
        const n = games.length - d.windowGames;
        expect(kept.signals.slow).toMatchObject({ older: n, summaries: n });
        expect(kept.reasons.join(" ")).toContain(`(${n} past the newest ${d.windowGames}, ${n} of them cleared and read from their summaries) the moves read`);
        expect(whole.signals.slow!.summaries).toBe(0);
        expect(whole.reasons.join(" ")).not.toMatch(/summaries/);
      }
      return whole;
    };

    it("the slow total reads the same from it as from the whole games", () => {
      expect(same(career(d.slow.games, part)).level).toBe("review");
      expect(same(career(d.slow.games, (k) => humanGame(k))).level).toBe("none");
      // (A game the deep check read is kept on its numbers, as the run reads it.)
      const deep = career(d.slow.games, (k) => ({ ...humanGame(k), deep: part(k).moves }));
      expect(same(deep).level).toBe("review");
    });

    it("an anchored game keeps both reads: a watch's at its level, a review's at the top of their rating", () => {
      const anchored = (k: number) => {
        const g = part(k);
        return { ...g, rating: 1800, rd: 60, level: 1600, top: 1920, moves: g.moves.map((m, i) => ({ ...m, humanTop: i % 2 ? m.human! : ([0.5, 0.3] as const) })) };
      };
      const games = career(d.slow.games, anchored);
      const k = duelKeep(games[0]!);
      expect(k.r).toBeDefined();
      expect(k.r).not.toEqual(k.a);
      const v = same(games, 1800);
      expect(v.signals.evidence).not.toBe(v.signals.reviewEvidence);
      expect(duelKeep(part(0)).r).toBeUndefined();
    });

    it("holds one weight for each counted, priced move within Maia's range, largest first, and nothing else", () => {
      const g = mixGame(0, 3);
      const k = duelKeep({ ...g, moves: [...g.moves, move(60, 0, { legal: 1, ...plain }), move(62, 0)] });
      expect(Object.keys(k)).toEqual(["a"]);
      expect(k.a.flat()).toHaveLength(g.moves.length);
      expect(k.a[1]).toHaveLength(3);
      for (const list of k.a) expect(list).toEqual([...list].sort((a, b) => b - a));
      expect(duelKeep({ ...g, above: true }).a).toEqual([[], []]);
    });

    it("is never one of the window's games, and is read for `slow.days` only", () => {
      const games = career(d.slow.games, (k) => engineGame(k));
      const v = duelLevel(games.map(cleared), 1500, NOW);
      expect(v.signals.games).toBe(0);
      expect(v.level).toBe("none");
      const old = career(d.slow.games - d.windowGames, (k) => engineGame(k)).map((g) => cleared({ ...g, at: g.at - (d.slow.days + 1) * 24 * HOUR }));
      expect(duelLevel([...old, ...career(d.windowGames, (k) => humanGame(k))], 1500, NOW).level).toBe("none");
    });
  });
});

describe("a game's first moves alone never make a review (`guard`, Jan 1)", () => {
  /** A person's game with the engine's move, where a person almost never finds it, from its `from`th counted move to before its `to`th. */
  const between = (k: number, from: number, to: number, o: Partial<DuelGameInput> = {}): DuelGameInput => {
    const g = humanGame(k, 24, o);
    return { ...g, moves: g.moves.map((m, i) => (i >= from && i < to ? { ...m, loss: 0, rank: 1, best: m.move, ...rare } : m)) };
  };
  const games = (from: number, to: number, o?: Partial<DuelGameInput>) => Array.from({ length: 10 }, (_, k) => between(k, from, to, o));
  const off = { ...d, guard: { ...d.guard, evidence: 0 } } as unknown as typeof d;

  it("a prepared opening in every game: a watch, however long it goes on; without the guard, a review", () => {
    const v = duelLevel(games(0, d.guard.after), 1500, NOW);
    expect(v.level).toBe("watch");
    expect(v.signals.reviewEvidence).toBeGreaterThanOrEqual(d.levels.review);
    expect(v.reasons.join("\n")).toMatch(/not enough on the later moves alone/);
    expect(duelLevel(games(0, d.guard.after), 1500, NOW, off).level).toBe("review");
  });

  it("the same moves a little later, or an engine all game: a review as before", () => {
    const later = games(d.guard.after, 2 * d.guard.after);
    expect(duelLevel(later, 1500, NOW).level).toBe("review");
    expect(duelLevel(later, 1500, NOW).signals.reviewEvidence).toBe(duelLevel(later, 1500, NOW, off).signals.reviewEvidence);
    expect(duelLevel([engineGame(1)], 1500, NOW).level).toBe("review");
  });

  it("the later moves are read as a review reads them: an anchored game's at the top of their rating, and not at all until priced there", () => {
    const up = { rating: 1800, rd: 60, level: 1600, top: 1920 };
    expect(duelLaterAgrees([engineGame(0, 24, up)])).toBe(false);
    const priced = engineGame(0, 24, up);
    expect(duelLaterAgrees([{ ...priced, moves: priced.moves.map((m) => ({ ...m, humanTop: [0.06, 0.24] as const })) }])).toBe(true);
  });

  it("the deep check's read that made the review has to agree by itself", () => {
    // (The devices read an engine's later moves; the deep check reads only the prepared ones as one. Its read is the one that counts.)
    const g = games(0, d.guard.after).map((x) => ({ ...x, deep: x.moves, moves: engineGame(0).moves }));
    expect(duelLevel(g, 1500, NOW).level).toBe("watch");
  });
});

describe("the deep check's order", () => {
  const c = (o: Partial<DuelDeepCandidate>): DuelDeepCandidate => ({ reported: false, won: false, rating: 1500, opp: 1500, games: 50, rise: 0, endedAt: 0, ...o });
  it("reported games, a linked account's and a watched player's new games, then a watched player's others and upsets, then new or fast-rising accounts; the rest never", () => {
    expect(duelDeepTier(c({ reported: true }))).toBe(0);
    expect(duelDeepTier(c({ asked: 0 }))).toBe(0);
    // (An account linked to a pooled one, at watch (Fable 1.4): every game of theirs first, as a reported one.)
    expect(duelDeepTier(c({ linked: true, watch: true }))).toBe(0);
    expect(duelDeepTier(c({ watch: true }))).toBe(1);
    expect(duelDeepTier(c({ won: true, opp: 1500 + d.deep.upsetGap }))).toBe(1);
    expect(duelDeepTier(c({ won: false, opp: 1500 + d.deep.upsetGap }))).toBe(3);
    expect(duelDeepTier(c({ games: d.deep.newGames - 1 }))).toBe(2);
    expect(duelDeepTier(c({ rise: d.deep.riseGap }))).toBe(2);
    expect(duelDeepTier(c({}))).toBe(3);
  });

  it("within a tier: reported first, then the newest; sides it failed on last, the oldest failure first", () => {
    const order = duelDeepOrder([
      c({ asked: 0, endedAt: 50 }),
      c({ asked: 0, endedAt: 10 }),
      c({ asked: 0, endedAt: 5, failedAt: 100 }),
      c({ asked: 0, endedAt: 4, failedAt: 90 }),
      c({ reported: true, endedAt: 1 }),
      c({ games: 1, endedAt: 3 }),
      c({ won: true, opp: 2000, endedAt: 2 }),
    ]);
    expect(order.map((x) => x.endedAt)).toEqual([1, 50, 10, 4, 5, 2, 3]);
  });
});

describe("an engine's 2nd or 3rd choice (Dec 2, real games; Fable's idea 3)", () => {
  const person = [0.5, 0.3, 0.2] as const;
  it("the outcome of the judge's 2nd and 3rd best moves from the check's own counts, half each, mixed with the person's chances", () => {
    // (Two moves near the best, five sound: the 2nd is near the best, the 3rd good.)
    const q = duelSecondChances({ near: 2, sound: 5, legal: 30 }, person)!;
    const w = d.second.mix;
    expect(q[0]).toBeCloseTo(w * 0.5 + (1 - w) * 0.5);
    expect(q[1]).toBeCloseTo(w * 0.5 + (1 - w) * 0.3);
    expect(q[2]).toBeCloseTo((1 - w) * 0.2);
    // (Only one sound move: both are mistakes.)
    expect(duelSecondChances({ near: 1, sound: 1, legal: 30 }, person)![2]).toBeCloseTo(w + (1 - w) * 0.2);
    // (Two legal moves: only the 2nd exists.)
    expect(duelSecondChances({ near: 1, sound: 2, legal: 2 }, person)![1]).toBeCloseTo(w + (1 - w) * 0.3);
  });

  it("not known for a pick from before the classes were kept, nor without Maia's prices", () => {
    expect(duelSecondChances({ near: 1, legal: 30 }, person)).toBeNull();
    expect(duelSecondRatio(move(20, 3, { sound: 5 }), 1620)).toBeNull();
  });

  it("a good-but-not-best move where the 2nd and 3rd choices are good reads toward it; the best where they aren't reads away", () => {
    expect(duelSecondRatio(move(20, 3, { sound: 5, near: 1, ...plain }), 1620)!).toBeGreaterThan(1);
    expect(duelSecondRatio(move(20, 0, { sound: 5, near: 1, ...plain }), 1620)!).toBeLessThan(1);
  });

  // (Every other move good where the engine's 2nd and 3rd choices are good and only its best is near; a person's moves the rest: the main
  // check reads nothing, the 2nd/3rd check its evidence. The #1155 review's failing cases.)
  const H = [0, 4, 12, 0, 2, 25, 0, 3, 8, 0];
  const second = (k: number, o: Partial<DuelGameInput> = {}, mv: Partial<DuelMove> = {}) => game(k, Array.from({ length: 24 }, (_, i) => (i % 2 ? H[i % 10]! : 3)), { id: `S${k}`, ...o }, { sound: 5, near: 1, ...plain, ...mv });

  it("a review at `second.review` over `minGames` solid games, its strongest reason named; a watch just under it (the #1155 review's S6)", () => {
    const games = [0, 1, 2, 3, 4].map((k) => second(k));
    const v = duelLevel(games, 1500, NOW);
    expect(v.signals.evidence).toBe(0);
    const at = v.signals.second.reviewEvidence;
    expect(at).toBeGreaterThanOrEqual(d.second.review);
    expect(v).toMatchObject({ level: "review", signals: { strongest: { by: "2nd/3rd choice", evidence: at, bar: d.second.review } }, reasons: expect.arrayContaining([expect.stringMatching(/^their moves read as an engine's 2nd or 3rd choice/)]) });
    const bar = (review: number) => duelLevel(games, 1500, NOW, { ...d, second: { ...d.second, review } } as unknown as typeof d).level;
    expect(bar(at)).toBe("review");
    expect(bar(at + 0.01)).toBe("watch");
  });

  it("never with fewer than `minGames` solid games, however strong (the #1155 review's S6)", () => {
    const every = (k: number) => game(k, Array.from({ length: 24 }, () => 3), { id: `A${k}` }, { sound: 5, near: 1, ...plain });
    const few = Array.from({ length: d.minGames - 1 }, (_, k) => every(k));
    expect(duelLevel(few, 1500, NOW).signals.second.evidence).toBeGreaterThan(d.second.review * 2);
    expect(duelLevel(few, 1500, NOW).level).toBe("none");
    expect(duelLevel([...few, every(d.minGames - 1)], 1500, NOW).level).toBe("review");
  });

  it("an anchored game counts toward its watch only, as the main check's (the #1155 review's M2)", () => {
    // (Rated 1900, read at 1620: their rating 50 games before held them down, as an honest improver's does.)
    const games = Array.from({ length: 10 }, (_, k) => second(k, { rating: 1900 }));
    expect(duelGameAnchored(games[0]!)).toBe(true);
    const v = duelLevel(games, 1900, NOW);
    expect(v.signals.second.evidence).toBeGreaterThan(d.second.review * 2);
    expect(v.signals.second.reviewEvidence).toBe(0);
    expect(v).toMatchObject({ level: "watch", signals: { strongest: { by: "2nd/3rd choice" } } });
    // (The same games not anchored: a review.)
    expect(duelLevel(games.map((g) => ({ ...g, rating: 1500 })), 1500, NOW).level).toBe("review");
  });

  it("a review needs `minGames` solid games not anchored: two not anchored and one anchored is a watch (the #1155 delta review's should 3)", () => {
    // (Every move the engine's 2nd or 3rd choice. Counting the anchored game toward the review's games made this a review on two games.)
    const every = (k: number, rating: number) => game(k, Array.from({ length: 24 }, () => 3), { id: `B${k}`, rating }, { sound: 5, near: 1, ...plain });
    const games = [every(0, 1500), every(1, 1900), every(2, 1500)];
    expect(games.map((g) => duelGameAnchored(g))).toEqual([false, true, false]);
    const v = duelLevel(games, 1500, NOW, { ...d, minGames: 3 });
    expect(v.signals.second.reviewEvidence).toBeGreaterThan(d.second.review);
    expect(v.level).toBe("watch");
  });

  it("within Maia's range it reads the deep check's numbers where it read a game, so the deep check can lower it (the #1155 review's S3)", () => {
    // (The deep check finds only the best sound where the devices said five: their good moves aren't the 2nd/3rd choice.)
    const games = [0, 1, 2, 3, 4].map((k) => second(k));
    expect(duelLevel(games, 1500, NOW).level).toBe("review");
    const read = games.map((g) => ({ ...g, deep: g.moves.map((m) => ({ ...m, sound: 1 })) }));
    const v = duelLevel(read, 1500, NOW);
    expect(v.signals.second.evidence).toBe(0);
    expect(v.level).toBe("none");
  });
});

describe("timing: time against quality, each player their own control (Dec 2, real games; Fable's idea 1)", () => {
  /** A game of n moves past move 8 with time to think: think time and loss per move from `f(i)`. */
  const timed = (n: number, f: (i: number) => { t: number; loss: number; recapture?: boolean }): DuelGameInput =>
    game(0, [], {
      speed: "blitz",
      moves: Array.from({ length: n }, (_, i) => {
        const x = f(i);
        return move(16 + 2 * i, x.loss, { thinkMs: x.t * 1000, clockMs: 120_000, ...(x.recapture ? { recapture: true, best: "a2a3" } : {}) });
      }),
    });
  it("a person: long thinks end worse (rho > 0), quick recaptures, some instant moves", () => {
    const g = timed(120, (i) => ({ t: i % 10 === 0 ? 0.5 : 2 + (i % 7) * 3, loss: (i % 7) * 2, recapture: i % 15 === 0 }));
    const t = duelTiming([g]);
    expect(t.moves).toBe(120);
    expect(t.rho!).toBeGreaterThan(0.5);
    expect(t.longMinusShort!).toBeGreaterThan(0);
    expect(t.fast!).toBeCloseTo(0.1, 1);
    expect(t.recap!).toBeLessThan(1);
  });

  it("a relay: the same time on every move whatever it is, the slow ones no worse", () => {
    const g = timed(120, (i) => ({ t: 6 + (i % 3), loss: (i * 7) % 5, recapture: i % 15 === 0 }));
    const t = duelTiming([g]);
    expect(Math.abs(t.rho!)).toBeLessThan(0.3);
    expect(t.fast).toBe(0);
  });

  it("moves in time trouble or before move 9 aren't read, and too few moves leave a part unread", () => {
    const g = timed(80, (i) => ({ t: 3, loss: i % 4 }));
    const short = { ...g, moves: g.moves.map((m) => ({ ...m, clockMs: 5_000 })) };
    expect(duelTiming([short]).moves).toBe(0);
    expect(duelTiming([{ ...g, moves: g.moves.slice(0, 20) }])).toMatchObject({ moves: 20, rho: null, cv: null, score: 0 });
  });

  it("a game with no think time on any move (stored without times, or simulated) has no timing to read", () => {
    const g = timed(120, () => ({ t: 0, loss: 1 }));
    expect(duelTiming([g])).toMatchObject({ moves: 0, score: 0 });
  });

  it("never flags while its bar is null, however high the score (it has no ceiling: the #1155 review's S2)", () => {
    // (One rapid game: 80 moves at 0.3 s and 8 recaptures at 299 s.)
    const g = game(0, [], { speed: "rapid", moves: [...Array.from({ length: 80 }, (_, i) => move(16 + 2 * i, 1, { thinkMs: 300, clockMs: 500_000 })), ...Array.from({ length: 8 }, (_, i) => move(200 + 2 * i, 0, { thinkMs: 299_000, clockMs: 500_000, recapture: true, best: "a2a3" }))] });
    expect(d.timing.watch).toBeNull();
    expect(duelTiming([g]).score).toBeGreaterThan(999);
    expect(duelLevel([g], 1500, NOW).level).toBe("none");
    expect(duelLevel([g], 1500, NOW, { ...d, timing: { ...d.timing, watch: 999 } } as unknown as typeof d).level).toBe("watch");
  });

  it("a window of mixed speeds reads only the games at the newest game's speed (each player their own control)", () => {
    const blitz = { ...timed(70, (i) => ({ t: 2 + (i % 5), loss: i % 3 })), id: "B", at: NOW - HOUR };
    const rapid = { ...timed(50, (i) => ({ t: 2 + (i % 5), loss: i % 3 })), id: "R", at: NOW - 2 * HOUR, speed: "rapid" as const };
    expect(duelTiming([blitz, rapid]).moves).toBe(70);
    expect(duelTiming([rapid, blitz]).moves).toBe(50);
  });
});

describe("a game's speed and each move's clock (timing's inputs, from the game's control and think times)", () => {
  it("speeds by Lichess's estimated duration; HunChess's 1+1 is bullet, 3+2 and 5+3 blitz, 7+2 and 10+0 rapid (and the old 2+1 bullet, 10+5 rapid)", () => {
    expect([duelSpeedOf(60, 1), duelSpeedOf(120, 1), duelSpeedOf(180, 2), duelSpeedOf(300, 3), duelSpeedOf(600, 5), duelSpeedOf(420, 2), duelSpeedOf(600, 0)]).toEqual(["bullet", "bullet", "blitz", "blitz", "rapid", "rapid", "rapid"]);
  });
  it("the mover's bank before each ply: the first moves untimed, then less their earlier thinks (held at 0), plus an increment for each earlier timed move", () => {
    // (The clocks start after Black's first move (duel/rules.ts clocksRun): the outside audit of Dec 4, finding 8.)
    expect(duelClocks(180_000, 2_000, [20_000, 25_000, 10_000, 4_000, 5_000])).toEqual([180_000, 180_000, 180_000, 180_000, 172_000]);
    // (A think longer than the bank: the bank at 0 before the increment, as the rules hold it.)
    expect(duelClocks(10_000, 1_000, [0, 0, 15_000, 0, 0])).toEqual([10_000, 10_000, 10_000, 10_000, 1_000]);
  });
});

describe("hard finds (Dec 2, real games; Eric's idea): moves near the engine's best where a person at the level rarely finds one", () => {
  /** A game: a person's moves before move 15, then `finds` of the engine's best in rare positions and `misses` good moves there. */
  const findsGame = (k: number, finds: number, misses = 0) => {
    const g = humanGame(k, 8);
    const late = Array.from({ length: finds + misses }, (_, i) => move(30 + 2 * i, i < finds ? 0 : 3, { ...rare, ...(i < finds ? { best: "a2a3" } : {}) }));
    return { ...g, moves: [...g.moves, ...late] };
  };
  // (The level's other paths off, and a bar for hard finds: off in the settings since Dec 2, where it caught no one the level didn't.)
  const quiet = { ...d, fast: { ...d.fast, one: 999, two: 999 }, levels: { watch: 999, review: 999 }, finds: { ...d.finds, watch: 3.2 } } as unknown as typeof d;
  it("counted past ply finds.from, against what a person at the level would find there", () => {
    const f = duelFinds([findsGame(0, 4, 4)]);
    expect(f.moves).toBe(8);
    expect(f.finds).toBe(4);
    expect(f.expected).toBeGreaterThan(0.5);
    expect(f.expected).toBeLessThan(1.5);
    expect(f.z!).toBeGreaterThan(2);
  });
  it("off as a flag in the settings; with a bar, a watch once enough hard positions were played and never on a short lucky stretch", () => {
    const lucky = [0, 1, 2].map((k) => findsGame(k, 1));
    // (Null: never a flag, however high the z (the #1155 review's S2: a finite "never" can be reached).)
    expect(d.finds.watch).toBeNull();
    expect(duelLevel([0, 1, 2].map((k) => findsGame(k, 6)), 1500, NOW, { ...quiet, finds: d.finds } as unknown as typeof d).level).toBe("none");
    expect(duelFinds(lucky).expected).toBeLessThan(d.finds.minExpected);
    expect(duelLevel(lucky, 1500, NOW, quiet).level).toBe("none");
    const steady = [0, 1, 2].map((k) => findsGame(k, 6));
    expect(duelFinds(steady).expected).toBeGreaterThanOrEqual(d.finds.minExpected);
    expect(duelLevel(steady, 1500, NOW, quiet)).toMatchObject({ level: "watch", reasons: expect.arrayContaining([expect.stringMatching(/^past move 15 they found 18 moves near the engine's best/)]) });
  });
});
