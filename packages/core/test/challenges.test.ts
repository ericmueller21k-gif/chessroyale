import { describe, expect, it } from "vitest";
import { CHALLENGE_IDS, MATCH_CHALLENGES, challengeById, challengeProgress, challengeProgressOn, challengeResult, challengeResultOn, matchChallengeList, pickChallenges, type ChallengeId, type ChallengeMove } from "../src/index.ts";

type P = ChallengeMove["piece"];
/** A move: side, piece, from-to, and its extras. */
const mv = (color: "w" | "b", piece: P, ft: string, x: Partial<ChallengeMove> = {}): ChallengeMove => ({ color, piece, from: ft.slice(0, 2), to: ft.slice(2, 4), flags: x.captured ? "c" : "n", ...x });
const W = (piece: P, ft: string, x?: Partial<ChallengeMove>) => mv("w", piece, ft, x);
const B = (piece: P, ft: string, x?: Partial<ChallengeMove>) => mv("b", piece, ft, x);
const quiet = (n: number): ChallengeMove[] => Array.from({ length: n }, (_, i) => [W("n", i % 2 ? "f3g1" : "g1f3"), B("n", i % 2 ? "f6g8" : "g8f6")]).flat();

const done = (id: ChallengeId, moves: ChallengeMove[], won = false, you: "w" | "b" = "w") => challengeProgress(challengeById(id), moves, you, won).done;

/** Every challenge: a short list that meets it, and one that doesn't (you play White; the second checks the side matters too). */
const CASES: Record<ChallengeId, { meets: ChallengeMove[]; misses: ChallengeMove[]; atWin?: boolean }> = {
  "lose-piece": { meets: [W("p", "e2e4"), B("p", "d7d5"), W("p", "a2a3"), B("p", "d5e4", { captured: "p" })], misses: [W("p", "e2e4"), B("p", "d7d5"), W("p", "e4d5", { captured: "p" })] },
  castle: { meets: [W("k", "e1g1", { flags: "k" })], misses: [B("k", "e8g8", { flags: "k" }), W("k", "e1f1")] },
  "same-piece-2": { meets: [W("n", "g1f3"), B("p", "e7e5"), W("n", "f3e5", { captured: "p" })], misses: [W("n", "g1f3"), B("p", "e7e5"), W("n", "b1c3"), B("n", "g8f6"), B("n", "f6g4")] },
  checks: { meets: [W("q", "d1h5", { check: true }), B("k", "e8e7"), W("q", "h5e5", { check: true }), B("k", "e7f7"), W("q", "e5f5", { check: true })], misses: [W("q", "d1h5", { check: true }), B("q", "d8h4", { check: true }), B("q", "h4e1", { check: true }), W("q", "h5e5", { check: true })] },
  "pawn-captures": { meets: [W("p", "e4d5", { captured: "p" }), B("n", "g8f6"), W("p", "d5c6", { captured: "n" })], misses: [W("p", "e4d5", { captured: "p" }), B("p", "e6d5", { captured: "p" }), W("n", "c3d5", { captured: "p" })] },
  "capture-pawns": { meets: ["a", "b", "c", "d", "e", "f"].flatMap((f) => [W("q", `${f}1${f}7`, { captured: "p" }), B("k", "e8d8")]), misses: ["a", "b", "c", "d", "e"].flatMap((f) => [W("q", `${f}1${f}7`, { captured: "p" }), B("q", "d8d2", { captured: "p" })]) },
  "capture-rooks": { meets: [W("q", "d1a8", { captured: "r" }), B("k", "e8e7"), W("q", "a8h8", { captured: "r" })], misses: [W("q", "d1a8", { captured: "r" }), B("q", "d8a1", { captured: "r" }), B("q", "a1h1", { captured: "r" })] },
  "capture-bishops": { meets: [W("q", "d1c8", { captured: "b" }), B("k", "e8e7"), W("q", "c8f8", { captured: "b" })], misses: [W("q", "d1c8", { captured: "b" }), B("q", "d8c1", { captured: "b" })] },
  "capture-knights": { meets: [W("q", "d1b8", { captured: "n" }), B("k", "e8e7"), W("q", "b8g8", { captured: "n" })], misses: [W("q", "d1b8", { captured: "n" }), B("q", "d8g1", { captured: "n" })] },
  "capture-queen": { meets: [W("b", "c4f7"), B("q", "d8h4"), W("n", "f3h4", { captured: "q" })], misses: [W("q", "d1h5"), B("n", "f6h5", { captured: "q" })] },
  "same-piece-3": { meets: [W("n", "g1f3"), B("p", "e7e5"), W("n", "f3g5"), B("p", "d7d6"), W("n", "g5f7", { captured: "p" })], misses: [W("n", "g1f3"), B("p", "e7e5"), W("n", "f3g5"), B("p", "d7d6"), W("n", "b1c3")] },
  promote: { meets: [W("p", "b7b8", { flags: "np", promotion: "q" })], misses: [B("p", "b2b1", { flags: "np", promotion: "q" }), W("p", "b6b7")] },
  "en-passant": { meets: [B("p", "d7d5", { flags: "b" }), W("p", "e5d6", { flags: "e", captured: "p" })], misses: [B("p", "d7d5", { flags: "b" }), W("p", "e4d5", { captured: "p" })] },
  "queen-stays": { meets: [W("p", "e2e4"), B("p", "e7e5"), W("p", "g7g8", { promotion: "q", flags: "p" }), B("k", "e8e7"), W("q", "g8g7")], misses: [W("p", "e2e4"), B("p", "e7e5"), W("q", "d1h5")], atWin: true },
  "quick-win": { meets: quiet(MATCH_CHALLENGES.optional["quick-win"].goal), misses: quiet(MATCH_CHALLENGES.optional["quick-win"].goal + 1), atWin: true },
  "lose-queen": { meets: [W("q", "d1h5"), B("n", "f6h5", { captured: "q" })], misses: [W("b", "c4f7"), B("q", "d8h4"), W("n", "f3h4", { captured: "q" })] },
};

describe("match challenges (Eric, Dec 18)", () => {
  for (const id of CHALLENGE_IDS) {
    const c = CASES[id];
    it(`${id}: "${challengeById(id).words}" met by its moves and not by the others`, () => {
      expect(done(id, c.meets, true)).toBe(true);
      expect(done(id, c.misses, true)).toBe(false);
      // (Met at the win only: never done before the end.)
      if (c.atWin) expect(done(id, c.meets, false)).toBe(false);
      else expect(done(id, c.meets, false)).toBe(true);
    });
  }

  it("a challenge counts the side you play: Black meets what White's moves mirror", () => {
    const asBlack = (ms: ChallengeMove[]) => ms.map((m) => ({ ...m, color: m.color === "w" ? ("b" as const) : ("w" as const) }));
    expect(done("capture-rooks", asBlack(CASES["capture-rooks"].meets), true, "b")).toBe(true);
    expect(done("capture-rooks", CASES["capture-rooks"].meets, true, "b")).toBe(false);
  });

  it("progress counts up to the goal and stays there; the win-only ones fail on the way", () => {
    const pawns = challengeById("capture-pawns");
    expect(pawns.counted).toBe(true);
    const four = CASES["capture-pawns"].meets.slice(0, 8);
    expect(challengeProgress(pawns, four, "w")).toMatchObject({ count: 4, goal: 6, done: false });
    expect(challengeProgress(pawns, [...CASES["capture-pawns"].meets, W("q", "h7h6", { captured: "p" })], "w")).toMatchObject({ count: 6, done: true });
    expect(challengeProgress(challengeById("queen-stays"), CASES["queen-stays"].misses, "w")).toMatchObject({ failed: true, done: false });
    expect(challengeById("quick-win").counted).toBe(false);
  });

  it("every challenge has plain words and a reward from the settings", () => {
    for (const id of CHALLENGE_IDS) {
      const c = challengeById(id);
      expect(c.words).toMatch(/^[A-Z].*\.$/);
      expect(c.words).not.toMatch(/undefined|NaN/);
      expect(c.reward.count).toBeGreaterThan(0);
    }
  });

  it("the pick: one mandatory then two optional, never a clash, the same for the same seed", () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 300; seed++) {
      const three = pickChallenges(seed);
      expect(three.map((c) => c.mandatory)).toEqual([true, false, false]);
      expect(new Set(three.map((c) => c.id)).size).toBe(3);
      const ids = three.map((c) => c.id);
      expect(ids.includes("queen-stays") && ids.includes("lose-queen")).toBe(false);
      expect(pickChallenges(seed).map((c) => c.id)).toEqual(ids);
      ids.forEach((id) => seen.add(id));
    }
    // (Every challenge comes up.)
    expect(seen.size).toBe(CHALLENGE_IDS.length);
    expect(matchChallengeList({ ids: ["castle", "promote", "en-passant"] }).map((c) => c.id)).toEqual(["castle", "promote", "en-passant"]);
    expect(matchChallengeList({ seed: 7 }).map((c) => c.id)).toEqual(pickChallenges(7).map((c) => c.id));
  });

  it("the result: cleared only by a win with the mandatory one done; rewards only when cleared, merged by piece", () => {
    const list = matchChallengeList({ ids: ["castle", "capture-pawns", "en-passant"] });
    const moves = [W("k", "e1g1", { flags: "k" }), B("p", "d7d5", { flags: "b" }), W("p", "e5d6", { flags: "e", captured: "p" })];
    const won = challengeResult(list, moves, "w", true);
    expect(won.cleared).toBe(true);
    expect(won.challenges).toEqual([
      { id: "castle", done: true },
      { id: "capture-pawns", done: false },
      { id: "en-passant", done: true },
    ]);
    expect(won.rewards).toEqual([{ piece: "p", count: MATCH_CHALLENGES.mandatory.castle.reward.count + MATCH_CHALLENGES.optional["en-passant"].reward.count }]);
    const lost = challengeResult(list, moves, "w", false);
    expect(lost).toMatchObject({ cleared: false, rewards: [] });
    // (A win without the mandatory one: not cleared, nothing paid.)
    const noCastle = challengeResult(list, moves.slice(1), "w", true);
    expect(noCastle).toMatchObject({ cleared: false, rewards: [] });
  });
});

describe("over two boards (the two-board match, Dec 18)", () => {
  const on = (id: ChallengeId, boards: ChallengeMove[][], won = false) => challengeProgressOn(challengeById(id), boards.map((moves) => ({ moves, you: "w" as const })), won);

  it("a count adds up both boards' moves: 3 pawns on each is 6", () => {
    const three = ["a", "b", "c"].flatMap((f) => [W("q", `${f}1${f}7`, { captured: "p" }), B("k", "e8d8")]);
    expect(on("capture-pawns", [three, []])).toMatchObject({ count: 3, done: false });
    expect(on("capture-pawns", [three, three])).toMatchObject({ count: 6, done: true });
    // (One check on the top board and two on the bottom: three.)
    expect(on("checks", [[W("q", "d1h5", { check: true })], [W("q", "d1h5", { check: true }), B("k", "e8e7"), W("q", "h5e5", { check: true })]]).done).toBe(true);
  });

  it("a run in a row is one board's: a move on each board never joins one", () => {
    // (Each board: the knight once, then another piece; the bottom board's first move starts where the top's knight ended.)
    const top = [W("n", "g1f3"), B("p", "e7e5"), W("p", "a2a3")];
    const bottom = [W("n", "f3g5"), B("p", "e7e5"), W("p", "a2a3")];
    expect(on("same-piece-2", [top, bottom])).toMatchObject({ count: 1, done: false });
    expect(on("same-piece-2", [top, CASES["same-piece-2"].meets]).done).toBe(true);
  });

  it("a win-only one: the queen kept on both boards, the moves of both under the limit", () => {
    const goal = MATCH_CHALLENGES.optional["quick-win"].goal;
    expect(on("queen-stays", [[W("p", "e2e4")], [W("p", "d2d4")]], true).done).toBe(true);
    expect(on("queen-stays", [[W("p", "e2e4")], [W("q", "d1h5")]], true)).toMatchObject({ done: false, failed: true });
    const half = quiet(Math.floor(goal / 2));
    expect(on("quick-win", [half, half], true).done).toBe(true);
    expect(on("quick-win", [half, quiet(goal - Math.floor(goal / 2) + 1)], true)).toMatchObject({ done: false, failed: true });
  });

  it("the result: one board's moves as challengeResult's, and both boards' together", () => {
    const list = matchChallengeList({ ids: ["castle", "capture-pawns", "promote"] });
    const castle = [W("k", "e1g1", { flags: "k" })];
    expect(challengeResultOn(list, [{ moves: castle, you: "w" }], true)).toEqual(challengeResult(list, castle, "w", true));
    const r = challengeResultOn(list, [{ moves: castle, you: "w" }, { moves: CASES.promote.meets, you: "w" }], true);
    expect(r.challenges.map((c) => c.done)).toEqual([true, false, true]);
    expect(r.cleared).toBe(true);
  });
});
