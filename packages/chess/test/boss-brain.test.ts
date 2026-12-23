import { BOSS_BRAIN, BOSS_CHECK, BOSS_ROSTER, bossBrainFor, isPlayable, lossForRating, maiaRatingFor, mulberry32 } from "@chessroyale/core";
import { describe, expect, it } from "vitest";
import {
  bossMoveFrom,
  bossMoveFromScores,
  eloDrawT,
  giftedMaterial,
  isGift,
  brainGuard,
  brainLine,
  HumanUciEngine,
  humanBrainMove,
  parseHumanInfo,
  type BrainNote,
  type EngineLike,
  type HumanAnswer,
  type HumanEngineLike,
  type UciTransport,
} from "../src/index.ts";
import { START_FEN } from "../src/rules.ts";

/** The boss's top-8 search, scripted (expected scores for the mover). */
const TOP = [
  { move: "e2e4", expected: 0.55 },
  { move: "d2d4", expected: 0.54 },
  { move: "g1f3", expected: 0.52 },
  { move: "c2c4", expected: 0.47 },
  { move: "b1c3", expected: 0.4 },
  { move: "f2f3", expected: 0.33 },
  { move: "g2g4", expected: 0.25 },
  { move: "a2a4", expected: 0.2 },
];

const answer = (best: string | null, moves: [string, number][], ms = 90): HumanAnswer => ({ best, moves: moves.map(([move, p]) => ({ move, p })), ms });

/** A handover to test the rules with (BOSS_BRAIN's own numbers come from the calibration and may move). */
const TEST_BRAIN = {
  ...BOSS_BRAIN,
  maiaRating: [
    [1400, 1200],
    [2000, 1800],
    [2400, 2400],
  ] as const,
  maiaRatingMin: 600,
  crowdMargin: 150,
  bridgeFrom: 2600,
  bridgeStrictFrom: 2700,
  bridgeShareFrom: 2600,
  bridgeStockfishShare: 0.5,
  stockfishFrom: 2800,
};

describe("Maia's rating for a strength (BOSS_BRAIN.maiaRating)", () => {
  it("along the lines between the points; held at the last (Maia's ceiling)", () => {
    expect(maiaRatingFor(1400, TEST_BRAIN)).toBe(1200);
    expect(maiaRatingFor(1700, TEST_BRAIN)).toBe(1500);
    expect(maiaRatingFor(2200, TEST_BRAIN)).toBe(2100);
    expect(maiaRatingFor(2400, TEST_BRAIN)).toBe(2400);
    expect(maiaRatingFor(2700, TEST_BRAIN)).toBe(2400);
  });

  it("below the first point, along the first line, never under the floor", () => {
    expect(maiaRatingFor(1300, TEST_BRAIN)).toBe(1100);
    expect(maiaRatingFor(500, TEST_BRAIN)).toBe(600);
  });

  it("the shipped lines rise (never fall) with strength, within Maia's range", () => {
    let last = 0;
    for (let x = 600; x <= BOSS_BRAIN.stockfishFrom; x += 25) {
      const m = maiaRatingFor(x);
      expect(m).toBeGreaterThanOrEqual(last);
      expect(m).toBeGreaterThanOrEqual(BOSS_BRAIN.maiaRatingMin);
      expect(m).toBeLessThanOrEqual(3200);
      last = m;
    }
  });
});

describe("which brain a boss plays with (bossBrainFor)", () => {
  it("every playable boss is on Maia, no guard, by default (Eric, Oct 12), below the bridge", () => {
    for (const b of BOSS_ROSTER.filter(isPlayable)) expect(bossBrainFor(b.id, 1700, "", true, {}, TEST_BRAIN)).toEqual({ brain: "maia-raw", rating: 1500, stockfishShare: 0 });
    expect(BOSS_BRAIN.brain).toBe("maia-raw");
    expect(BOSS_BRAIN.byBoss).toEqual({});
  });

  it("a crowd (more than one picking its moves) meets Maia its margin higher; one player doesn't", () => {
    expect(bossBrainFor("clown", 1700, "", true, { crowd: true }, TEST_BRAIN).rating).toBe(maiaRatingFor(1850, TEST_BRAIN));
    expect(bossBrainFor("clown", 1700, "", true, { crowd: false }, TEST_BRAIN).rating).toBe(1500);
  });

  it("the bridge band: the light guard, then the strict one, a share of Stockfish growing to its top; Stockfish from 2800", () => {
    expect(bossBrainFor("grex", 2599, "", true, {}, TEST_BRAIN)).toMatchObject({ brain: "maia-raw", stockfishShare: 0 });
    expect(bossBrainFor("grex", 2600, "", true, {}, TEST_BRAIN)).toEqual({ brain: "maia-light", rating: 2400, stockfishShare: 0 });
    expect(bossBrainFor("grex", 2650, "", true, {}, TEST_BRAIN)).toEqual({ brain: "maia-light", rating: 2400, stockfishShare: 0.125 });
    expect(bossBrainFor("grex", 2700, "", true, {}, TEST_BRAIN)).toEqual({ brain: "maia-strict", rating: 2400, stockfishShare: 0.25 });
    expect(bossBrainFor("grex", 2799, "", true, {}, TEST_BRAIN)).toEqual({ brain: "maia-strict", rating: 2400, stockfishShare: 0.498 });
    expect(bossBrainFor("grex", 2800, "", true, {}, TEST_BRAIN)).toEqual({ brain: "stockfish", rating: null, stockfishShare: 0 });
    expect(bossBrainFor("grex", 3190, "", true, {}, TEST_BRAIN).brain).toBe("stockfish");
  });

  it("the guard follows the level (a crowd meets it sooner), Stockfish's share the strength", () => {
    // (A crowd at 2500: level 2650, the light guard already, but no share yet; one player at 2500: no guard.)
    expect(bossBrainFor("hollow", 2500, "", true, { crowd: true }, TEST_BRAIN)).toEqual({ brain: "maia-light", rating: 2400, stockfishShare: 0 });
    expect(bossBrainFor("hollow", 2500, "", true, {}, TEST_BRAIN)).toEqual({ brain: "maia-raw", rating: 2400, stockfishShare: 0 });
    expect(bossBrainFor("hollow", 2560, "", true, { crowd: true }, TEST_BRAIN).brain).toBe("maia-strict");
    expect(bossBrainFor("hollow", 2700, "", true, { crowd: true }, TEST_BRAIN)).toEqual({ brain: "maia-strict", rating: 2400, stockfishShare: 0.25 });
  });

  it("a boss of its own brain (byBoss): Stockfish stays Stockfish", () => {
    const s = { ...TEST_BRAIN, byBoss: { hollow: "stockfish" as const, clown: "maia-full" as const } };
    expect(bossBrainFor("hollow", 1700, "", true, {}, s).brain).toBe("stockfish");
    expect(bossBrainFor("clown", 1700, "", true, {}, s).brain).toBe("maia-full");
    expect(bossBrainFor("gingerbread", 1700, "", true, {}, s).brain).toBe("maia-raw");
  });

  it("a pick (the admins' Brain picker) wins over the default for any boss, without the bridge's share", () => {
    expect(bossBrainFor("gingerbread", 2300, "maia-full", true, {}, TEST_BRAIN)).toEqual({ brain: "maia-full", rating: 2250, stockfishShare: 0 });
    expect(bossBrainFor("sawyer", 2750, "maia-raw", true, {}, TEST_BRAIN)).toEqual({ brain: "maia-raw", rating: 2400, stockfishShare: 0 });
    expect(bossBrainFor("gingerbread", 2300, "stockfish", true, {}, TEST_BRAIN).brain).toBe("stockfish");
    expect(bossBrainFor("clown", 2300, "maia-strict", true, {}, TEST_BRAIN).brain).toBe("maia-strict");
  });

  it("Stockfish from 2800 whatever was picked, and wherever Maia isn't on offer (a player while it's off for them)", () => {
    expect(bossBrainFor("gingerbread", 2800, "maia-raw", true, {}, TEST_BRAIN).brain).toBe("stockfish");
    expect(bossBrainFor("gingerbread", 1500, "maia-raw", false, {}, TEST_BRAIN)).toEqual({ brain: "stockfish", rating: null, stockfishShare: 0 });
    expect(bossBrainFor("gingerbread", 1500, "", false)).toEqual({ brain: "stockfish", rating: null, stockfishShare: 0 });
  });

  it("players meet Maia too: it's switched on for them (one value: BOSS_BRAIN.forPlayers; Eric, Oct 14)", () => {
    expect(BOSS_BRAIN.forPlayers).toBe(true);
  });
});

describe("the brain's choice from Maia's candidates and the boss's top-8 (humanBrainMove)", () => {
  it("no guard: Maia's own draw, even a move Stockfish thinks is poor", () => {
    expect(humanBrainMove("maia-raw", answer("g2g4", [["e2e4", 0.5], ["g2g4", 0.1]]), TOP, null)).toEqual({ move: "g2g4", rank: 2, vetoed: 0 });
  });

  it("light guard (25 points): keeps a 15-point human move, turns down a 30-point one for Maia's next likely move", () => {
    expect(humanBrainMove("maia-light", answer("b1c3", [["b1c3", 0.4], ["e2e4", 0.3]]), TOP, null)).toEqual({ move: "b1c3", rank: 1, vetoed: 0 });
    expect(humanBrainMove("maia-light", answer("g2g4", [["g2g4", 0.4], ["c2c4", 0.3]]), TOP, null)).toEqual({ move: "c2c4", rank: 2, vetoed: 1 });
  });

  it("full guard (10 points, 1 logit): today's guard", () => {
    expect(humanBrainMove("maia-full", answer("c2c4", [["c2c4", 0.5], ["b1c3", 0.2], ["d2d4", 0.2]]), TOP, null)).toEqual({ move: "c2c4", rank: 1, vetoed: 0 });
    expect(humanBrainMove("maia-full", answer("b1c3", [["b1c3", 0.5], ["f2f3", 0.2], ["d2d4", 0.2]]), TOP, null)).toEqual({ move: "d2d4", rank: 3, vetoed: 2 });
  });

  it("strict guard (the bridge's top): only about 4 points", () => {
    expect(brainGuard("maia-strict")).toEqual(BOSS_BRAIN.strict);
    expect(brainGuard("maia-full")).toEqual(BOSS_BRAIN.full);
    expect(brainGuard("maia-light")).toEqual(BOSS_BRAIN.light);
    expect(brainGuard("maia-raw")).toBeNull();
    expect(humanBrainMove("maia-strict", answer("c2c4", [["c2c4", 0.5], ["g1f3", 0.3]]), TOP, null)).toEqual({ move: "g1f3", rank: 2, vetoed: 1 });
  });

  it("only candidates of at least 3%, at most 5 tried; none passing: Stockfish's best (null, the guard)", () => {
    const many = answer("a2a4", [["a2a4", 0.3], ["g2g4", 0.2], ["f2f3", 0.2], ["b1c3", 0.1], ["h2h3", 0.1], ["e2e4", 0.05], ["d2d4", 0.02]]);
    // (Tried: a2a4, g2g4, f2f3, b1c3 (all over 10 points) and h2h3 (outside the top 8). e2e4 would pass but is the sixth.)
    expect(humanBrainMove("maia-full", many, TOP, null)).toEqual({ move: null, vetoed: 5, why: "guard" });
    const rare = answer("g2g4", [["g2g4", 0.9], ["e2e4", 0.02]]);
    expect(humanBrainMove("maia-full", rare, TOP, null)).toEqual({ move: null, vetoed: 1, why: "guard" });
  });

  it("a move outside the top 8 is turned down (no extra search for it)", () => {
    expect(humanBrainMove("maia-light", answer("h2h3", [["h2h3", 0.6], ["e2e4", 0.3]]), TOP, null)).toEqual({ move: "e2e4", rank: 2, vetoed: 1 });
  });

  it("never a move a power forbids, even if Maia names it; none of its moves allowed: null (today's move)", () => {
    expect(humanBrainMove("maia-raw", answer("e2e4", [["e2e4", 0.6], ["d2d4", 0.3]]), TOP, ["d2d4", "g1f3"])).toEqual({ move: "d2d4", rank: 2, vetoed: 0 });
    expect(humanBrainMove("maia-full", answer("e2e4", [["e2e4", 0.6], ["d2d4", 0.3]]), TOP.filter((t) => t.move !== "e2e4"), ["d2d4", "g1f3"])).toEqual({ move: "d2d4", rank: 2, vetoed: 0 });
    expect(humanBrainMove("maia-raw", answer("e2e4", [["e2e4", 0.6]]), TOP, ["g1f3"])).toEqual({ move: null, vetoed: 0, why: "none allowed" });
    expect(humanBrainMove("maia-light", answer("e2e4", [["e2e4", 0.6]]), TOP, ["g1f3"])).toEqual({ move: null, vetoed: 0, why: "none allowed" });
  });

  it("the guard measures against the best score, not the first line", () => {
    const top = [{ move: "g1f3", expected: 0.5 }, { move: "e2e4", expected: 0.62 }];
    expect(humanBrainMove("maia-full", answer("g1f3", [["g1f3", 0.9]]), top, null)).toEqual({ move: null, vetoed: 1, why: "guard" });
  });
});

/** An engine whose top moves and limited-strength pick are scripted. */
function scripted(eloPick = "d2d4"): EngineLike & { searches: number } {
  const e = {
    searches: 0,
    topMoves: async (_f: string, n: number) => {
      e.searches++;
      return TOP.slice(0, n);
    },
    scoreMoves: async (_f: string, moves: readonly string[]) => {
      e.searches++;
      return moves.map((m) => ({ move: m, expected: TOP.find((t) => t.move === m)?.expected ?? 0.1 }));
    },
    playAtElo: async () => eloPick,
  };
  return e;
}

/** A pretend Maia: ready or not, an answer after `delay` ms. */
function fakeMaia(ans: HumanAnswer | null, ready = true, delay = 0): HumanEngineLike & { asked: { rating: number; allowed: readonly string[] | null }[] } {
  const asked: { rating: number; allowed: readonly string[] | null }[] = [];
  return {
    asked,
    ready: () => ready,
    candidates: async (_fen, rating, allowed) => {
      asked.push({ rating, allowed });
      await new Promise((r) => setTimeout(r, delay));
      return ans;
    },
  };
}

describe("the boss's move with a Maia brain (bossMoveFrom)", () => {
  const settings = { ...BOSS_BRAIN, timeoutMs: 80 };

  it("Maia's move, asked at its rating, with nothing more from Stockfish than the top-8 search", async () => {
    const maia = fakeMaia(answer("g2g4", [["e2e4", 0.5], ["g2g4", 0.2]]));
    const engine = scripted();
    let note: BrainNote | null = null;
    const move = await bossMoveFrom(engine, START_FEN, 1400, 1000, "elo", Math.random, [5, 15], undefined, null, { brain: "maia-raw", rating: 1100, engine: maia, settings, onNote: (n) => (note = n) });
    expect(move).toBe("g2g4");
    expect(maia.asked).toEqual([{ rating: 1100, allowed: null }]);
    expect(engine.searches).toBe(1);
    expect(note).toEqual({ brain: "maia-raw", rating: 1100, by: "maia", rank: 2, vetoed: 0, ms: 90 });
    expect(brainLine(note!)).toBe("Maia 1100 · no guard · Maia's #2 · 90 ms");
  });

  it("an online move's seed (BOSS_CHECK) goes to Maia's draw, and the rest of the move draws from the seeded source", async () => {
    const opts: { seed?: number }[] = [];
    const maia: HumanEngineLike = { ready: () => true, candidates: async (_f, _r, _a, o) => (opts.push(o), answer("g2g4", [["e2e4", 0.5], ["g2g4", 0.2]])) };
    const move = await bossMoveFrom(scripted(), START_FEN, 1400, 1000, "elo", mulberry32(77), [5, 15], undefined, null, { brain: "maia-raw", rating: 1100, engine: maia, settings, seed: 77 });
    expect(move).toBe("g2g4");
    expect(opts[0]!.seed).toBe(77);
    // (No seed, as before: none sent.)
    await bossMoveFrom(scripted(), START_FEN, 1400, 1000, "elo", Math.random, [5, 15], undefined, null, { brain: "maia-raw", rating: 1100, engine: maia, settings });
    expect(opts[1]!.seed).toBeUndefined();
    // Two devices with one seed: the same slip (the rest of the move's draws come from the seed too).
    const slip = async () => bossMoveFrom(scripted(), START_FEN, 1400, 1000, "stumble", mulberry32(5), [5, 15]);
    expect(await slip()).toBe(await slip());
  });

  it("an online move at a strength with a seed (BOSS_CHECK, the review's m1): drawn from the top moves with it, never UCI_LimitStrength's own draw; two devices agree, and the guard still holds", async () => {
    const seeded = (seed: number) => bossMoveFrom(scripted("a2a4"), START_FEN, 1400, 1000, "elo", mulberry32(seed), [5, 15], undefined, null, undefined, null, null, true);
    const counts = new Map<string, number>();
    for (let seed = 1; seed <= 200; seed++) {
      const move = await seeded(seed);
      expect(await seeded(seed)).toBe(move);
      counts.set(move, (counts.get(move) ?? 0) + 1);
    }
    // (Stockfish's own pick at a strength, a2a4 here, is never asked for; a draw past the guard, 10 points, gives way to a slip.)
    expect([...counts.keys()].sort()).toEqual(["c2c4", "d2d4", "e2e4", "g1f3"]);
    expect(counts.get("e2e4")).toBeGreaterThan(counts.get("c2c4")!);
    // (No seed: Stockfish at a strength, as before.)
    expect(await bossMoveFrom(scripted("d2d4"), START_FEN, 1400, 1000, "elo", Math.random, [5, 15])).toBe("d2d4");
  });

  it("the seeded draw's temperature follows BOSS_CHECK.eloDrawScale (straight between its points, held past its ends; reports/elo-draw.md, D5)", () => {
    const pts = BOSS_CHECK.eloDrawScale;
    for (const [elo, k] of pts) expect(eloDrawT(elo)).toBeCloseTo(lossForRating(elo) * k, 6);
    const [a, b] = [pts[0]!, pts[1]!];
    const mid = (a[0] + b[0]) / 2;
    expect(eloDrawT(mid)).toBeCloseTo((lossForRating(mid) * (a[1] + b[1])) / 2, 6);
    expect(eloDrawT(1200)).toBeCloseTo(lossForRating(1200) * a[1], 6);
    expect(eloDrawT(3100)).toBeCloseTo(lossForRating(3100) * pts[pts.length - 1]![1], 6);
  });

  it("the full guard turns Maia's blunder down for its next likely move", async () => {
    let note: BrainNote | null = null;
    const move = await bossMoveFrom(scripted(), START_FEN, 1400, 1000, "elo", Math.random, [5, 15], undefined, null, {
      brain: "maia-full",
      rating: 1100,
      engine: fakeMaia(answer("g2g4", [["g2g4", 0.5], ["g1f3", 0.2]])),
      settings,
      onNote: (n) => (note = n),
    });
    expect(move).toBe("g1f3");
    expect(brainLine(note!)).toBe("Maia 1100 · full guard · guard → Maia's #2 · 90 ms");
  });

  it("every candidate vetoed: Stockfish's best", async () => {
    let note: BrainNote | null = null;
    const move = await bossMoveFrom(scripted(), START_FEN, 1400, 1000, "elo", Math.random, [5, 15], undefined, null, { brain: "maia-full", rating: 1100, engine: fakeMaia(answer("g2g4", [["g2g4", 0.9]])), settings, onNote: (n) => (note = n) });
    expect(move).toBe("e2e4");
    expect(brainLine(note!)).toBe("Maia 1100 · full guard · guard → Stockfish · 90 ms");
  });

  it("Maia not loaded yet, or too slow: today's move, never waiting", async () => {
    const notes: BrainNote[] = [];
    const notReady = fakeMaia(answer("g2g4", [["g2g4", 0.9]]), false);
    expect(await bossMoveFrom(scripted("d2d4"), START_FEN, 2200, 1000, "elo", Math.random, [5, 15], undefined, null, { brain: "maia-raw", rating: 1820, engine: notReady, settings, onNote: (n) => notes.push(n) })).toBe("d2d4");
    expect(notReady.asked).toEqual([]);
    const t = performance.now();
    const slow = fakeMaia(answer("g2g4", [["g2g4", 0.9]]), true, 2000);
    expect(await bossMoveFrom(scripted("d2d4"), START_FEN, 2200, 1000, "elo", Math.random, [5, 15], undefined, null, { brain: "maia-raw", rating: 1820, engine: slow, settings, onNote: (n) => notes.push(n) })).toBe("d2d4");
    expect(performance.now() - t).toBeLessThan(1000);
    const broken = { ...fakeMaia(null, false), failed: () => true };
    expect(await bossMoveFrom(scripted("d2d4"), START_FEN, 2200, 1000, "elo", Math.random, [5, 15], undefined, null, { brain: "maia-raw", rating: 1820, engine: broken, settings, onNote: (n) => notes.push(n) })).toBe("d2d4");
    expect(notes.map(brainLine)).toEqual(["Maia 1820 · no guard · Stockfish (Maia loading)", "Maia 1820 · no guard · Stockfish (Maia too slow)", "Maia 1820 · no guard · Stockfish (Maia failed)"]);
  });

  it("the King's strike stays Stockfish's step back; Maia isn't asked", async () => {
    const maia = fakeMaia(answer("g2g4", [["g2g4", 0.9]]));
    const notes: BrainNote[] = [];
    const move = await bossMoveFrom(scripted(), START_FEN, 1400, 1000, "stagger", Math.random, [5, 15], undefined, null, { brain: "maia-raw", rating: 1100, engine: maia, settings, onNote: (n) => notes.push(n) });
    expect(maia.asked).toEqual([]);
    expect(["c2c4", "b1c3"]).toContain(move);
    expect(notes[0]!.why).toBe("strike");
  });

  it("the bridge's share of moves: today's Stockfish move, Maia not asked (drawn per move)", async () => {
    const maia = fakeMaia(answer("g2g4", [["g2g4", 0.9]]));
    const notes: BrainNote[] = [];
    const call = (roll: number) =>
      bossMoveFrom(scripted("d2d4"), START_FEN, 2750, 1000, "elo", () => roll, [5, 15], undefined, null, { brain: "maia-strict", rating: 2400, stockfishShare: 0.375, engine: maia, settings, onNote: (n) => notes.push(n) });
    expect(await call(0.2)).toBe("d2d4");
    expect(maia.asked).toEqual([]);
    // (Not drawn: Maia's move, here vetoed by the strict guard for Stockfish's best.)
    expect(await call(0.5)).toBe("e2e4");
    expect(maia.asked).toHaveLength(1);
    expect(notes.map(brainLine)).toEqual(["Maia 2400 · strict guard · 38% Stockfish · Stockfish (bridge share)", "Maia 2400 · strict guard · 38% Stockfish · guard → Stockfish · 90 ms"]);
  });

  it("none of Maia's moves allowed: today's Stockfish move", async () => {
    let note: BrainNote | null = null;
    const move = await bossMoveFrom(scripted("d2d4"), START_FEN, 1400, 1000, "elo", Math.random, [5, 15], undefined, ["d2d4", "g1f3"], { brain: "maia-raw", rating: 1100, engine: fakeMaia(answer("e2e4", [["e2e4", 0.9]])), settings, onNote: (n) => (note = n) });
    expect(move).toBe("d2d4");
    expect(brainLine(note!)).toBe("Maia 1100 · no guard · Stockfish (none of Maia's moves allowed) · 90 ms");
  });

  it("a slip's roll is Maia's own mistakes under Maia: its move is played", async () => {
    const move = await bossMoveFrom(scripted("d2d4"), START_FEN, 1400, 1000, "stumble", Math.random, [5, 15], undefined, null, { brain: "maia-raw", rating: 1100, engine: fakeMaia(answer("b1c3", [["b1c3", 0.9]])), settings });
    expect(move).toBe("b1c3");
  });

  it("a power's limits go to Maia (searchmoves) and the move stays within them", async () => {
    const maia = fakeMaia(answer("g1f3", [["g1f3", 0.7], ["b1c3", 0.3]]));
    const move = await bossMoveFrom(scripted(), START_FEN, 1400, 1000, "elo", Math.random, [5, 15], undefined, ["g1f3", "b1c3"], { brain: "maia-full", rating: 1100, engine: maia, settings });
    expect(move).toBe("g1f3");
    expect(maia.asked[0]!.allowed).toEqual(["g1f3", "b1c3"]);
  });
});

/** A transport to a pretend Maia worker: answers the way the Maia box does. */
function fakeWorker(reply: (cmd: string, say: (l: string) => void) => void): UciTransport & { sent: string[]; closed: boolean } {
  const listeners: ((l: string) => void)[] = [];
  const t = {
    sent: [] as string[],
    closed: false,
    send(c: string) {
      t.sent.push(c);
      queueMicrotask(() => reply(c, (l) => listeners.forEach((f) => f(l))));
    },
    onLine: (l: (line: string) => void) => void listeners.push(l),
    close() {
      t.closed = true;
    },
  };
  return t;
}

const maiaBox = (fail = false, far = false) =>
  fakeWorker((cmd, say) => {
    if (cmd === "uci") ["id name Maia-3", "option name UCI_Elo type spin default 1500 min 0 max 5000", "uciok"].forEach(say);
    if (cmd === "isready") {
      if (fail) say("info string error load failed: HTTP 404");
      say("readyok");
    }
    if (cmd.startsWith("go")) {
      say("info depth 1 multipv 1 time 84 p 0.6120 pv e2e4");
      say("info depth 1 multipv 2 time 84 p 0.2500 pv d2d4");
      say("info string something else");
      say(`bestmove ${far ? "a2a3 rank 14" : "d2d4"}`);
    }
  });

describe("speaking to the Maia box (HumanUciEngine)", () => {
  it("reads its candidate lines, wherever the p sits", () => {
    expect(parseHumanInfo("info depth 1 multipv 3 time 84 p 0.0321 pv g1f3")).toEqual({ rank: 3, move: "g1f3", p: 0.0321 });
    expect(parseHumanInfo("info depth 1 multipv 2 pv a7a8q p 0.5")).toEqual({ rank: 2, move: "a7a8q", p: 0.5 });
    expect(parseHumanInfo("info string loaded")).toBeNull();
    expect(parseHumanInfo("bestmove e2e4")).toBeNull();
  });

  it("a draw from past the listed moves keeps its place, for the debug line (Dec 23: Very easy's loose draw read \"Maia's\" with no number)", async () => {
    const e = new HumanUciEngine(maiaBox(false, true));
    await e.init();
    const a = (await e.candidates(START_FEN, 600, null, { temperature: 2.5, topP: 1, multipv: 2 }))!;
    expect(a).toMatchObject({ best: "a2a3", bestRank: 14 });
    expect(humanBrainMove("maia-raw", a, TOP, null)).toEqual({ move: "a2a3", rank: 14, vetoed: 0 });
  });

  it("the handshake loads the model; then each move is text in, text out", async () => {
    const t = maiaBox();
    const maia = new HumanUciEngine(t, () => 0);
    expect(maia.ready()).toBe(false);
    expect(await maia.candidates(START_FEN, 1200, null, { temperature: 0.8, topP: 0.9, multipv: 8 })).toBeNull();
    expect(await maia.init()).toBe(true);
    expect(maia.ready()).toBe(true);
    const a = await maia.candidates(START_FEN, 1234.4, ["e2e4", "d2d4"], { temperature: 0.8, topP: 0.9, multipv: 8 });
    expect(a).toEqual({ best: "d2d4", moves: [{ move: "e2e4", p: 0.612 }, { move: "d2d4", p: 0.25 }], ms: 0 });
    expect(t.sent.slice(2)).toEqual([
      "setoption name UCI_Elo value 1234",
      "setoption name Temperature value 0.8",
      "setoption name TopP value 0.9",
      "setoption name MultiPV value 8",
      // (No seed: the box's own random draw.)
      "setoption name Seed value 0",
      `position fen ${START_FEN}`,
      "go searchmoves e2e4 d2d4",
    ]);
    // An online boss move (BOSS_CHECK): the server's seed, for this draw alone, so two devices draw the same move.
    const before = t.sent.length;
    await maia.candidates(START_FEN, 1200, null, { temperature: 0.8, topP: 0.9, multipv: 8, seed: 123456789 });
    expect(t.sent.slice(before)).toContain("setoption name Seed value 123456789");
    maia.close();
    expect(t.closed).toBe(true);
    expect(t.sent.at(-1)).toBe("quit");
    expect(maia.ready()).toBe(false);
  });

  it("a failed load (or a broken worker) leaves it not ready: the boss plays Stockfish", async () => {
    const maia = new HumanUciEngine(maiaBox(true));
    expect(await maia.init()).toBe(false);
    expect(maia.status).toBe("failed");
    expect(maia.error).toBe("load failed: HTTP 404");
    const ok = new HumanUciEngine(maiaBox());
    await ok.init();
    // (Its hook: the app tells the lobby its Maia is no longer loaded, BOSS_CHECK's N1.)
    let told = 0;
    ok.onFail = () => told++;
    ok.fail("worker error");
    expect(ok.ready()).toBe(false);
    expect(ok.failed()).toBe(true);
    expect(told).toBe(1);
  });

  it("a load that never ends gives up after its time", async () => {
    const maia = new HumanUciEngine(fakeWorker((cmd, say) => cmd === "uci" && say("uciok")));
    expect(await maia.init(50)).toBe(false);
    expect(maia.error).toBe("load timed out");
  });
});

describe("his move at a strength from the engine server's numbers (bossMoveFromScores: the Hidden Boss's phase 1 move no device answered)", () => {
  // (Every legal move scored, in no order: the 8 best are TOP's, the rest far behind.)
  const ALL = [...TOP.slice(4), { move: "h2h3", expected: 0.05 }, { move: "a2a3", expected: 0.04 }, ...TOP.slice(0, 4), { move: "h2h4", expected: 0.03 }, { move: "b2b3", expected: 0.02 }];

  it("the same move as a device's seeded Stockfish from its top-8 search, from the same seed, at every strength and kind", async () => {
    for (const kind of ["elo", "stumble", "stagger", "best"] as const) {
      for (const elo of [1400, 2000, 2600]) {
        for (let seed = 1; seed <= 60; seed++) {
          const device = await bossMoveFrom(scripted(), START_FEN, elo, 1000, kind, mulberry32(seed), [5, 15], undefined, null, undefined, null, null, true);
          expect(bossMoveFromScores(ALL, kind, elo, mulberry32(seed), [5, 15]), `${kind} at ${elo}, seed ${seed}`).toBe(device);
        }
      }
    }
  });

  it("weaker plays worse: at 1400 his draws give away more than at 2600 (the guard keeps both within it)", () => {
    const loss = (elo: number) => {
      let sum = 0;
      for (let seed = 1; seed <= 300; seed++) sum += 0.55 - ALL.find((m) => m.move === bossMoveFromScores(ALL, "elo", elo, mulberry32(seed)))!.expected;
      return sum / 300;
    };
    expect(loss(1400)).toBeGreaterThan(loss(2600));
    for (let seed = 1; seed <= 300; seed++) expect(["e2e4", "d2d4", "g1f3", "c2c4"]).toContain(bossMoveFromScores(ALL, "elo", 1400, mulberry32(seed)));
  });

  it("only moves he may play (`allowed`), numbers that aren't numbers dropped; none he may play: null", () => {
    expect(bossMoveFromScores(ALL, "best", 2000, mulberry32(1), [5, 15], undefined, ["d2d4", "h2h3"])).toBe("d2d4");
    expect(bossMoveFromScores([{ move: "e2e4", expected: Number.NaN }, ...ALL.filter((m) => m.move !== "e2e4")], "best", 2000, mulberry32(1))).toBe("d2d4");
    expect(bossMoveFromScores(ALL, "elo", 2000, mulberry32(1), [5, 15], undefined, ["e7e5"])).toBeNull();
    expect(bossMoveFromScores([], "elo", 2000, mulberry32(1))).toBeNull();
  });
});

describe("never a gift on a Battle Tower floor (giftedMaterial, humanBrainMove's noGift; Eric, Nov 26: \"I don't want these bosses to [be] giving up your queen for nothing\")", () => {
  /** White to move, its queen on d1; Black's pawn on e5 takes on d4 and f4, its knight on b4 covers c2, d3 and d5. */
  const KNIGHT = "4k3/8/8/4p3/1n6/8/8/3QK3 w - - 0 1";

  it("a queen or rook moved where it's simply lost, net of what it took, is a gift; a fair trade, a bad trade for a rook, a free piece taken or another piece left hanging isn't", () => {
    const cases: [string, string, number][] = [
      // (The queen onto a pawn's square, nothing to take back: all 9.)
      ["4k3/8/8/4p3/8/8/8/3QK3 w - - 0 1", "d1d4", 9],
      ["4k3/8/8/4p3/8/8/8/3QK3 w - - 0 1", "d1d5", 0],
      // (Black too: the queen onto a pawn's square.)
      ["3qk3/8/8/8/4P3/8/8/4K3 b - - 0 1", "d8d5", 9],
      // (Queen for queen, the pawn taking back: even.)
      ["3qk3/8/8/8/8/2P5/8/3QK3 w - - 0 1", "d1d4", 0],
      // (A pawn taken where a pawn guards it: 9 less the pawn.)
      ["4k3/8/2p5/3p4/8/8/8/3QK3 w - - 0 1", "d1d5", 8],
      // (A free knight taken: nothing lost.)
      ["4k3/8/8/3n4/8/8/8/3QK3 w - - 0 1", "d1d5", 0],
      // (A rook for a bishop, the pawn taking back: 2, a bad trade, not a gift; with no pawn, the rook for nothing.)
      ["4k3/3b4/8/8/8/1P6/8/R3K3 w - - 0 1", "a1a4", 2],
      ["4k3/3b4/8/8/8/8/8/R3K3 w - - 0 1", "a1a4", 5],
      // (The pawn that would take is pinned to its king: legal moves only.)
      ["4k3/8/8/4p3/8/8/8/3QR1K1 w - - 0 1", "d1d4", 0],
      // (Next to the king: taken when nothing guards it; guarded by the c6 pawn, the king can't.)
      ["4k3/8/8/8/8/8/8/3QK3 w - - 0 1", "d1d7", 9],
      ["4k3/8/2P5/8/8/8/8/3QK3 w - - 0 1", "d1d7", 0],
      // (The queen already hanging, the king moving: a missed threat, allowed. A knight put where it's lost: not checked.)
      ["4k3/8/8/4p3/3Q4/8/8/4K3 w - - 0 1", "e1e2", 0],
      ["4k3/8/8/4p3/8/8/8/1N2K3 w - - 0 1", "b1c2", 0],
      ["4k3/8/8/4p3/8/8/8/2N1K3 w - - 0 1", "c1d3", 0],
      // (A mate is never a gift, nor a sacrifice that mates (the review of #991, nit 3): Qg8+ Rxg8 Nf7#.)
      ["r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4", "h5f7", 0],
      ["r6k/6pp/7N/8/2Q5/8/8/6K1 w - - 0 1", "c4g8", 0],
      // (The same queen onto g8 with no knight to mate: simply lost, a gift.)
      ["r6k/6pp/8/8/2Q5/8/8/6K1 w - - 0 1", "c4g8", 9],
      // (Only when every capture lets the mate in: Nxc4 allows Re8#, Rxc4 just wins the queen (the second review of #991).)
      ["6k1/5ppp/3n4/8/r7/8/2Q2PPP/4R1K1 w - - 0 1", "c2c4", 9],
    ];
    for (const [fen, move, lost] of cases) expect([fen, move, giftedMaterial(fen, move)]).toEqual([fen, move, lost]);
    expect(isGift("4k3/8/8/4p3/8/8/8/3QK3 w - - 0 1", "d1d4")).toBe(true);
    expect(isGift("4k3/3b4/8/8/8/1P6/8/R3K3 w - - 0 1", "a1a4")).toBe(false);
    // (A move chess.js can't play, or a position it can't read: never a gift, nothing thrown.)
    expect(giftedMaterial(KNIGHT, "d1h8")).toBe(0);
    expect(giftedMaterial("not a fen", "d1d4")).toBe(0);
  });

  it("Maia's gift is drawn again from its other listed moves, never a gift among them, from the move's random source (one seed, one move); off the tower, played as drawn", () => {
    const ans = answer("d1d4", [["d1d4", 0.4], ["d1d3", 0.3], ["d1f3", 0.2], ["e1e2", 0.1]]);
    const seen = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      const pick = humanBrainMove("maia-raw", ans, TOP, null, BOSS_BRAIN, { fen: KNIGHT, temperature: 1.6, rng: mulberry32(seed) });
      expect(pick.vetoed).toBe(1);
      expect(["d1f3", "e1e2"]).toContain(pick.move);
      seen.add(pick.move!);
      // (One seed, one move: the checker online draws the same.)
      expect(humanBrainMove("maia-raw", ans, TOP, null, BOSS_BRAIN, { fen: KNIGHT, temperature: 1.6, rng: mulberry32(seed) }).move).toBe(pick.move);
    }
    expect([...seen].sort()).toEqual(["d1f3", "e1e2"]);
    // (A move a power forbids is never the redraw either.)
    expect(humanBrainMove("maia-raw", ans, TOP, ["d1d4", "d1d3", "e1e2"], BOSS_BRAIN, { fen: KNIGHT, temperature: 1, rng: mulberry32(3) }).move).toBe("e1e2");
    // (Not a gift: Maia's own draw, untouched, and the random source not used.)
    let used = 0;
    const counted = () => (used++, 0.5);
    expect(humanBrainMove("maia-raw", answer("d1f3", [["d1d4", 0.5], ["d1f3", 0.3]]), TOP, null, BOSS_BRAIN, { fen: KNIGHT, temperature: 1.6, rng: counted })).toEqual({ move: "d1f3", rank: 2, vetoed: 0 });
    expect(used).toBe(0);
    // (Off the tower (no noGift): the gift is played, as before.)
    expect(humanBrainMove("maia-raw", ans, TOP, null).move).toBe("d1d4");
    // (Every listed move a gift: Stockfish's best, the guard.)
    expect(humanBrainMove("maia-raw", answer("d1d4", [["d1d4", 0.6], ["d1d3", 0.4]]), TOP, null, BOSS_BRAIN, { fen: KNIGHT, temperature: 1, rng: mulberry32(1) })).toEqual({ move: null, vetoed: 1, why: "guard" });
  });

  it("the boss's move on a tower floor (bossMoveFrom with the floor's draw): Maia asked at the floor's temperature and topP, its gift drawn again; the debug line says the guard stepped in", async () => {
    const opts: { temperature: number; topP: number }[] = [];
    const maia: HumanEngineLike = { ready: () => true, candidates: async (_f, _r, _a, o) => (opts.push(o), answer("d1d4", [["d1d4", 0.5], ["d1f3", 0.3], ["d1d3", 0.2]])) };
    let note: BrainNote | null = null;
    const draw = { temperature: 1.6, topP: 1, noGift: true as const };
    const move = await bossMoveFrom(scripted(), KNIGHT, 700, 1000, "elo", mulberry32(9), [5, 15], undefined, null, { brain: "maia-raw", rating: 700, engine: maia, draw, onNote: (n) => (note = n) });
    expect(move).toBe("d1f3");
    expect(opts[0]).toMatchObject({ temperature: 1.6, topP: 1 });
    expect(brainLine(note!)).toBe("Maia 700 · no guard · guard → Maia's #2 · 90 ms");
    // (No draw: BOSS_BRAIN's temperature and topP, and the gift played.)
    expect(await bossMoveFrom(scripted(), KNIGHT, 700, 1000, "elo", mulberry32(9), [5, 15], undefined, null, { brain: "maia-raw", rating: 700, engine: maia })).toBe("d1d4");
    expect(opts[1]).toMatchObject({ temperature: BOSS_BRAIN.temperature, topP: BOSS_BRAIN.topP });
  });
});
