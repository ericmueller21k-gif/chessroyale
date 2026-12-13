import { describe, expect, it } from "vitest";
import { BOSS_ALONE_SCORING, BOSS_POWERS, DEFAULT_SETTINGS, RAID_SETTINGS, mulberry32, type BossState, type Settings } from "@chessroyale/core";
import {
  LIGHTS_OUT,
  MatchRunner,
  START_FEN,
  applyMove,
  botLightsFound,
  botLightsMisses,
  blockSquares,
  bulbsAt,
  bossIntroTimeline,
  chooseDark,
  chooseLightsOut,
  coversAfter,
  darkAttempt,
  extraMoveCandidates,
  extraMoveFrom,
  fenAtPly,
  inCheck,
  initPowers,
  lightsHeld,
  lightsRate,
  lightsTally,
  passTurn,
  pickExtraMove,
  sideToMove,
  judgeTaps,
  legalMoves,
  lightsOutDue,
  lightsOutTimeline,
  lightsDeadline,
  lightsRoundEnd,
  onStartSquare,
  moveSquares,
  pieceAt,
  powerTurn,
  prepareTurn,
  rageOf,
  sanLineToUci,
  touchesDark,
  triggerUltimate,
  type EngineLike,
  type Opening,
} from "../src/index.ts";
import { hollowBattle } from "../src/bosses/hollow.ts";
import { battleOf, dueKind, landDue, playDue, startLightsOut } from "./steps-lib.ts";

/**
 * Hollow, the Darkness boss: the dark (a square covered after his first move and every 3rd after it, for 10 crowd
 * turns; its piece hidden; a move attempt touching it judged unchecked, -5 a wrong one, the 5th a missed move, a turn
 * never below a missed move's score) and Lights out (a memory test in 3 rounds at the start of his turn, -10 a piece
 * not found, bots from the seed). See DECISIONS.md, "Hollow, the Darkness boss".
 */

const hash = (s: string) => {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0) / 4294967296;
};
function fakeEngine(): EngineLike {
  const score = (fen: string, m: string) => 0.3 + 0.4 * hash(fen + m);
  return {
    topMoves: async (fen, n) =>
      legalMoves(fen)
        .map((move) => ({ move, expected: score(fen, move) }))
        .sort((a, b) => b.expected - a.expected)
        .slice(0, n),
    scoreMoves: async (fen, moves) => [...new Set(moves)].sort().map((move) => ({ move, expected: score(fen, move) })),
    playAtElo: async (fen) => legalMoves(fen).sort()[0]!,
  };
}
const LINE = sanLineToUci(["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6", "O-O", "Be7", "Re1", "b5"]);
const opening = (moves: string[]): Opening => ({ id: "o", eco: "", name: "Test", family: "Test", unusual: false, moves, namedPlies: moves.length, expected: { 10: 0.52, 11: 0.48, 12: 0.52 } });

/** A raid against Hollow: you alone (or with bots), from the starting position. */
function raid(opts: { side?: "b"; bots?: number; patch?: Partial<Settings>; seed?: number } = {}) {
  const settings = { ...DEFAULT_SETTINGS, ...RAID_SETTINGS, bossFixedElo: 2000, bossId: "hollow", lastStandFrom: 999, ...opts.patch } as Settings;
  const bots = Array.from({ length: opts.bots ?? 0 }, (_, i) => ({ id: `b${i}`, name: `Bot ${i}`, isBot: true, skill: 2 }));
  return new MatchRunner({
    settings,
    rng: mulberry32(opts.seed ?? 5),
    engines: [fakeEngine()],
    library: [opening(LINE)],
    entrants: [{ id: "h0", name: "H", isBot: false }, ...bots],
    ...(opts.side ? { raidSide: opts.side } : {}),
  });
}
const fenOf = (r: MatchRunner) => r.boards.get(0)!.fen;
/** One crowd turn: you play `move` (or the first legal move), then the boss replies. */
async function turn(r: MatchRunner, move?: string) {
  r.deal();
  await r.score(new Map([["h0", { move: move ?? legalMoves(fenOf(r)).sort()[0]!, thinkMs: 1000 }]]));
  if (r.isOver() || r.stageComplete()) return;
  if (dueKind(r) === "lightsout") {
    startLightsOut(r);
    landDue(r, "lightsout", {});
  }
  await r.playBoss();
}

describe("Hollow: who he is and where he starts", () => {
  it("plays Black from the starting position (no opening moves), with the dark and Lights out", () => {
    const r = raid();
    expect(r.boss!.id).toBe("hollow");
    expect(r.boss!.crowdSide).toBe("w");
    expect(fenOf(r)).toBe(START_FEN);
    expect(r.boards.get(0)!.history).toEqual([]);
    expect(r.bossView()!.openingName).toBeNull();
    expect(r.bossView()!.startMove).toBe(1);
    expect(r.bossView()!.powers).toMatchObject({ passive: "dark", ultimate: "lightsout", dark: [], bulbs: 1 });
    expect(r.bossView()!.powers!.claimed).toBeUndefined();
  });

  it("when the usual pick would have made the crowd Black, he claims the dark side before move 1 (the crowd is White all the same)", () => {
    const r = raid({ side: "b" });
    expect(r.boss!.crowdSide).toBe("w");
    expect(fenOf(r)).toBe(START_FEN);
    expect(r.bossView()!.powers!.claimed).toBe(true);
    // The intro makes room for his claim before "START!".
    expect(bossIntroTimeline(0, true).bannerAt - bossIntroTimeline(0).bannerAt).toBeGreaterThan(2000);
  });
});

describe("Hollow's dark", () => {
  it("covers after his 1st move and every 3rd after it (4, 7, 10…); the bulbs count his moves to the next", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter((n) => coversAfter(n))).toEqual([1, 4, 7, 10]);
    // As crowd turns 1..9 begin: 1 bulb before his first move, then 3, 2, 1, 3, 2, 1…
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9].map((t) => bulbsAt(t))).toEqual([1, 3, 2, 1, 3, 2, 1, 3, 2]);
  });

  it("first covers the square of the piece he just moved; then a random occupied square, never a king's, never one already dark", () => {
    const fen = applyMove(START_FEN, "e2e4");
    const after = applyMove(fen, "g8f6");
    expect(chooseDark(after, "w", 3, 2, [], "f6")).toBe("f6");
    // (A king's square is never covered, even as the piece he moved.)
    expect(chooseDark(after, "w", 3, 2, [], "e8")).not.toBe("e8");
    const sides = { w: 0, b: 0 };
    for (let seed = 0; seed < 400; seed++) {
      const dark = [{ square: "d2", at: 2, until: 11 }];
      const sq = chooseDark(after, "w", seed, 5, dark)!;
      const pc = pieceAt(after, sq)!;
      expect(pc.type).not.toBe("k");
      expect(sq).not.toBe("d2");
      sides[pc.color]++;
      // The same from the same seed, everywhere.
      expect(chooseDark(after, "w", seed, 5, dark)).toBe(sq);
    }
    // His or the crowd's, roughly half each.
    expect(sides.w).toBeGreaterThan(150);
    expect(sides.b).toBeGreaterThan(150);
  });

  it("in a battle: each dark square lasts as long as the longest cover over it (10 turns for a single square, 4 for a 2 x 2 block, 2 for the 3 x 3), on its square, never two on one; the rage meter's warning never shows", async () => {
    const r = raid({ patch: { bossMaxMoves: 40 } });
    const seen = new Map<string, { at: number; until: number }>();
    // (Each square's end as its covers set it: a single cover's darkTurns, a block's its own; overlapping, the later.)
    const ends = new Map<string, number>();
    const blocks: number[] = [];
    let first: string | null = null;
    for (let t = 1; t <= 24 && !r.isOver() && !r.stageComplete(); t++) {
      await turn(r);
      const v = r.bossView()!;
      const p = v.powers!;
      const turnNow = p.turn;
      for (const [sq, until] of ends) if (until < turnNow) ends.delete(sq);
      for (const e of p.events) {
        if (e.kind === "dark") ends.set(e.square!, turnNow + BOSS_POWERS.darkTurns - 1);
        if (e.kind === "darkBlock") {
          blocks.push(e.size!);
          const len = e.size === 3 ? BOSS_POWERS.darkBigTurns : BOSS_POWERS.darkBlockTurns;
          for (const sq of blockSquares(e.square!, e.size!)) ends.set(sq, Math.max(ends.get(sq) ?? 0, turnNow + len - 1));
        }
      }
      for (const d of p.dark!) {
        if (!seen.has(d.square + d.at)) seen.set(d.square + d.at, d);
        expect(d.until).toBe(ends.get(d.square));
        expect(turnNow).toBeLessThanOrEqual(d.until);
      }
      expect(p.dark!.map((d) => d.square).sort()).toEqual([...ends.keys()].sort());
      expect(new Set(p.dark!.map((d) => d.square)).size).toBe(p.dark!.length);
      for (const e of p.events) {
        expect(e.kind).not.toBe("warn");
        if (e.kind === "dark") {
          expect(e.turn).toBe(turnNow);
          // His moves so far: turn - 1. A cover after his 1st, 4th, 7th...
          expect(coversAfter(turnNow - 1)).toBe(true);
          if (turnNow === 2) {
            expect(e.first).toBe(true);
            first = e.square!;
            // The piece he just moved.
            expect(r.boards.get(0)!.lastMove!.slice(2, 4)).toBe(e.square);
          } else expect(e.first).toBeUndefined();
        }
      }
      expect(p.bulbs).toBe(bulbsAt(turnNow));
      // About 4 single squares at once, at most, and the blocks' squares.
      expect(p.dark!.length).toBeLessThanOrEqual(Math.ceil(BOSS_POWERS.darkTurns / BOSS_POWERS.darkEvery) + 4 + 9);
      // The dark doesn't make a turn a power turn for fair play (forgetting is never cheat-like).
      expect(powerTurn(r.boss)).toBe(false);
    }
    expect(first).not.toBeNull();
    expect(seen.size).toBeGreaterThanOrEqual(6);
  });

  it("knows what a move attempt touches: where it starts and lands, every square it slides over, a castling king's way to his rook", () => {
    expect(moveSquares("a1a8").sort()).toEqual(["a1", "a2", "a3", "a4", "a5", "a6", "a7", "a8"]);
    expect(moveSquares("c1h6").sort()).toEqual(["c1", "d2", "e3", "f4", "g5", "h6"]);
    expect(moveSquares("e2e4").sort()).toEqual(["e2", "e3", "e4"]);
    expect(moveSquares("g1f3").sort()).toEqual(["f3", "g1"]);
    const castle = "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1";
    expect(moveSquares("e1g1", castle).sort()).toEqual(["e1", "f1", "g1", "h1"]);
    expect(moveSquares("e1c1", castle).sort()).toEqual(["a1", "b1", "c1", "d1", "e1"]);
    expect(touchesDark("a1a8", ["a4"])).toBe(true);
    expect(touchesDark("g1f3", ["g2"])).toBe(false);
    expect(touchesDark("e1c1", ["b1"], castle)).toBe(true);
    expect(touchesDark("e2e4", [])).toBe(false);
    // From the dark, a pawn's move to the last rank without a piece is a queen's.
    expect(darkAttempt("8/P6k/8/8/8/8/8/K7 w - - 0 1", "a7a8")).toBe("a7a8q");
    expect(darkAttempt(START_FEN, "e2e5")).toBeNull();
  });

  it("an attempt into the dark: a legal one is the pick; an illegal one costs -5 and the player tries again; the 5th ends the turn as a miss; anything else is refused", async () => {
    const r = raid();
    await turn(r, "e2e4");
    const dark = r.darkSquares();
    expect(dark).toHaveLength(1);
    r.deal();
    const sq = dark[0]!;
    const fen = fenOf(r);
    const hisPiece = pieceAt(fen, sq)!;
    expect(hisPiece.color).toBe("b");
    // A move from the dark square isn't yours to make: wrong, -5.
    const tries: unknown[] = [];
    for (let i = 0; i < 4; i++) tries.push(r.darkTry("h0", `${sq}a3`));
    expect(tries).toEqual([1, 2, 3, 4].map((n) => ({ kind: "wrong", tries: n, out: false })));
    // Not touching the dark: refused, free.
    expect(r.darkTry("h0", "e4e6")).toEqual({ kind: "refused" });
    expect(r.darkTries()).toEqual({ h0: 4 });
    // The 5th: out of tries.
    expect(r.darkTry("h0", `${sq}a3`)).toEqual({ kind: "wrong", tries: 5, out: true });
    // A legal attempt is the pick, as played.
    const legal = legalMoves(fen).find((m) => touchesDark(m, dark, fen));
    if (legal) expect(r.darkTry("h0", legal)).toEqual({ kind: "move", move: legal });
  });

  it("a turn's score loses 5 a wrong attempt, but never below a missed move's; out of tries, it is a missed move", async () => {
    const run = async (wrong: number, miss = false) => {
      const r = raid({ bots: 3 });
      await turn(r, "e2e4");
      r.deal();
      const sq = r.darkSquares()[0]!;
      for (let i = 0; i < wrong; i++) r.darkTry("h0", `${sq}a3`);
      const before = r.player("h0").stageScore;
      const report = await r.score(new Map([["h0", { move: miss ? null : "d2d4", thinkMs: 1000 }]]));
      const me = report.boards[0]!.result.players.find((p) => p.playerId === "h0")!;
      // (Bots never try: their scores are the plain ones.)
      expect(r.darkTries()).toEqual({});
      return { me, delta: r.player("h0").stageScore - before };
    };
    const plain = await run(0);
    const two = await run(2);
    expect(two.me.move).toBe("d2d4");
    expect(two.me.roundScore).toBeCloseTo(Math.max(DEFAULT_SETTINGS.missedMoveScore, plain.me.roundScore - 2 * BOSS_POWERS.darkTryCost), 6);
    const four = await run(4);
    expect(four.me.roundScore).toBeGreaterThanOrEqual(DEFAULT_SETTINGS.missedMoveScore);
    expect(four.me.roundScore).toBeCloseTo(Math.max(DEFAULT_SETTINGS.missedMoveScore, plain.me.roundScore - 4 * BOSS_POWERS.darkTryCost), 6);
    const out = await run(5, true);
    expect(out.me.move).toBeNull();
    expect(out.me.roundScore).toBe(DEFAULT_SETTINGS.missedMoveScore);
    expect(out.delta).toBe(DEFAULT_SETTINGS.missedMoveScore);
  });
});

describe("Hollow's Lights out", () => {
  // Black after some play: Kg8 (castled), Qb6, Nc6 and Nf6, Bd6 (the c8 bishop at home), Rf8 (the a8 rook at home),
  // pawns a7 b7 f7 g7 h7 at home, d5 and e6 moved, alone on their files.
  const MID = "r1b2rk1/pp3ppp/1qnbpn2/3p4/3P4/2NBPN2/PP3PPP/R1BQ1RK1 w - - 0 10";
  const key = (t: { type: string; file?: string }) => `${t.type}${t.file ?? ""}`;

  it("names 1, 2, then 3 pieces that have left their starting squares (Eric, Oct 9), none twice, pieces before pawns", () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 40; seed++) {
      const rounds = chooseLightsOut(MID, "b", seed);
      expect(rounds.map((r) => r.pieces.length)).toEqual([1, 2, 3]);
      expect(rounds.map((r) => r.ms)).toEqual([3000, 4000, 5000]);
      const all = rounds.flatMap((r) => r.targets!);
      // Nothing named twice in the test.
      expect(new Set(all.map(key)).size).toBe(6);
      // The pieces that have all moved (king, queen, knights) come first, then the moved pawns alone on their files
      // (d, e); only then, as a last resort, a type with a piece still at home (a rook, or a bishop).
      expect(new Set([...rounds[0]!.targets!, ...rounds[1]!.targets!].map(key))).toEqual(new Set(["k", "q", "n"]));
      expect(rounds[2]!.targets!.filter((t) => t.type === "p").map((t) => t.file)).toEqual(["d", "e"]);
      const last = rounds[2]!.targets!.find((t) => t.type !== "p")!;
      expect(["r", "b"]).toContain(last.type);
      // Several of a type: any counts ("one of my knights"), and every one of them answers it.
      const n = all.find((t) => t.type === "n")!;
      expect(n.several).toBe(true);
      const withN = rounds.find((r) => r.targets!.includes(n))!;
      expect(withN.answers).toEqual(expect.arrayContaining(["c6", "f6"]));
      seen.add(key(rounds[0]!.targets![0]!));
      expect(chooseLightsOut(MID, "b", seed)).toEqual(rounds);
    }
    // Variety: the first piece named changes with the seed.
    expect(seen.size).toBe(3);
  });

  it("never names a type with a piece still at home, nor a pawn on its starting square, while there are others; falls back when it must", () => {
    // After 1...Nf6 2...e5: one knight moved (the other at home), one pawn moved.
    const early = "rnbqkb1r/pppp1ppp/5n2/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3";
    for (let seed = 0; seed < 20; seed++) {
      const r = chooseLightsOut(early, "b", seed);
      // The only fair one first: the e-pawn ("my pawn on the e-file"); the knights aren't (b8 would give them away).
      expect(r[0]!.targets).toEqual([{ type: "p", file: "e" }]);
      // Then the last resort: the types (all with a piece at home), then pawns at home, never twice.
      expect(new Set(r.flatMap((x) => x.targets!).map(key)).size).toBe(6);
    }
    // The starting position (a test game): only the last resort, types first.
    const start = chooseLightsOut(START_FEN, "b", 4);
    expect(start.flatMap((r) => r.targets!).filter((t) => t.type !== "p")).toHaveLength(5);
    // A doubled pawn is named by its file as "one of my pawns" (any of them), only when nothing else is left; and a
    // round with nothing left to name is dropped.
    const bare = chooseLightsOut("6k1/2p5/2p5/8/8/8/8/4K3 w - - 0 1", "b", 1);
    expect(bare.map((r) => r.targets)).toEqual([[{ type: "k" }], [{ type: "p", file: "c", several: true }]]);
    expect(bare[1]!.answers).toEqual(["c6", "c7"]);
    expect(onStartSquare("n", "g8", "b")).toBe(true);
    expect(onStartSquare("n", "f6", "b")).toBe(false);
    expect(onStartSquare("p", "e2", "w")).toBe(true);
  });

  it("judges taps in order: every tap is a try (one per piece); a target still to find is found, one found again changes nothing, the rest are wrong", () => {
    // One of his knights: either counts; the other then just uses a try (but there's only the one).
    expect(judgeTaps({ pieces: ["n"], targets: [{ type: "n", several: true }] }, MID, "b", ["f6", "c6"])).toEqual({ found: ["f6"], wrong: [], used: 1, missed: 0, done: true });
    // A pawn by its file: another pawn of his is wrong.
    expect(judgeTaps({ pieces: ["q", "p"], targets: [{ type: "q" }, { type: "p", file: "d" }] }, MID, "b", ["e6", "b6"])).toEqual({ found: ["b6"], wrong: ["e6"], used: 2, missed: 1, done: true });
    // Two targets of a type (an older round): both squares needed; the same square twice counts once.
    expect(judgeTaps({ pieces: ["r", "r"] }, START_FEN, "b", ["a8", "a8", "h8"])).toEqual({ found: ["a8", "h8"], wrong: [], used: 2, missed: 0, done: true });
    // A second square of a type already found uses a try but isn't wrong.
    expect(judgeTaps({ pieces: ["n", "q"], targets: [{ type: "n", several: true }, { type: "q" }] }, MID, "b", ["c6", "f6"])).toEqual({ found: ["c6"], wrong: [], used: 2, missed: 1, done: true });
    // The crowd's own pieces are never his.
    expect(judgeTaps({ pieces: ["q"] }, START_FEN, "b", ["d1"]).wrong).toEqual(["d1"]);
  });

  it("each tap gives that player a second more; the round is over when everyone has used their tries or their time", () => {
    const tl = lightsOutTimeline(BOSS_POWERS.lightsOutRounds, 300);
    const r = tl.rounds[2]!; // 3 pieces, 5 s
    expect(BOSS_POWERS.lightsOutTapMs).toBe(1000);
    expect(lightsDeadline(r, 0)).toBe(r.until);
    expect(lightsDeadline(r, 2)).toBe(r.until + 2000);
    // Nobody tapping: its seconds and the grace.
    expect(lightsRoundEnd(r, 3, [], 300)).toBe(r.until + 300);
    // One player done by their tries (at their 3rd tap), another with two taps: the second's time, two seconds more.
    const quick = [r.at + 500, r.at + 900, r.at + 1200];
    expect(lightsRoundEnd(r, 3, [quick], 300)).toBe(r.at + 1200);
    expect(lightsRoundEnd(r, 3, [quick, [r.at + 4000, r.at + 5500]], 300)).toBe(r.until + 2000 + 300);
    // At most a second a piece: tries are the pieces, so taps can't buy more.
    expect(lightsRoundEnd(r, 3, [[1, 2, 3, 4, 5]], 300)).toBe(3);
    // Once a round is over (when, from the server), the next follows its answers.
    const ended = lightsOutTimeline(BOSS_POWERS.lightsOutRounds.map((x, i) => ({ ...x, endedAt: i === 0 ? tl.rounds[0]!.at + 1500 : undefined })), 300);
    expect(ended.rounds[0]).toMatchObject({ over: true, answersAt: tl.rounds[0]!.at + 1500 });
    expect(ended.rounds[1]!.at).toBe(tl.rounds[0]!.at + 1500 + LIGHTS_OUT.answerMs);
    expect(ended.rounds[1]!.over).toBe(false);
  });

  it("bots find each piece at their round's rate, from the seed", () => {
    const rounds = chooseLightsOut(START_FEN, "b", 3);
    let missed = 0;
    for (let i = 0; i < 400; i++) missed += botLightsMisses(11, `bot${i}`, rounds);
    const expected = rounds.reduce((n, r, i) => n + r.pieces.length * (1 - BOSS_POWERS.lightsOutBotHit[i]!), 0) * 400;
    expect(Math.abs(missed - expected) / expected).toBeLessThan(0.12);
    expect(botLightsMisses(11, "bot1", rounds)).toBe(botLightsMisses(11, "bot1", rounds));
  });

  it("its beats: the drop, then each round's seconds with the late grace and its answers, then the lights back", () => {
    const tl = lightsOutTimeline(BOSS_POWERS.lightsOutRounds, 300);
    expect(tl.rounds.map((r) => r.until - r.at)).toEqual([3000, 4000, 5000]);
    expect(tl.rounds[0]!.at).toBe(LIGHTS_OUT.dropAt + LIGHTS_OUT.dropMs + LIGHTS_OUT.gapMs);
    for (const r of tl.rounds) expect(r.answersAt).toBe(r.until + 300);
    expect(tl.total).toBe(tl.backAt + LIGHTS_OUT.backMs);
  });

  it("begun at a screen (startStep): nextStep and playStep pass it by, begunStep finds it again, and its verdict lands with applyStep (the one way for every driver that starts one: the review of #1083, N5)", async () => {
    const r = raid({ patch: { bossPowerTest: "lightsout" } });
    await turn(r, "e2e4");
    r.deal();
    await r.score(new Map([["h0", { move: "d2d4", thinkMs: 1000 }]]));
    expect(r.nextStep()?.kind).toBe("lightsout");
    expect(r.begunStep()).toBeNull();
    const test = r.startStep() as { at: number; rounds: unknown[] };
    expect(test.rounds.length).toBeGreaterThan(0);
    // (Begun: no step is due, nothing plays, his move is next; a driver back mid-test finds it, never starting it again.)
    expect(r.nextStep()).toBeNull();
    expect(await r.playStep()).toBeNull();
    expect(r.boss!.powers!.lightsOut!.missed).toBeUndefined();
    expect(r.begunStep()).toMatchObject({ kind: "lightsout", when: "hisTurn", boss: "hollow" });
    // (Its verdict, the kind it was begun as: landed, and it's over.)
    const done = r.applyStep({ h0: 1 }, "lightsout");
    expect(done?.result).toEqual({ h0: 1 });
    expect(r.boss!.powers!.lightsOut!.missed).toEqual({ h0: 1 });
    expect(r.begunStep()).toBeNull();
    expect(r.applyStep({ h0: 0 }, "lightsout")).toBeNull();
  });

  it("comes at the start of his turn once the meter is full (its only warning: no RAGE!), with the test switch, or the test trigger", async () => {
    // The test switch: full as the 2nd turn begins; Lights out after the crowd's 2nd move.
    const r = raid({ patch: { bossPowerTest: "lightsout" } });
    await turn(r, "e2e4");
    expect(r.bossView()!.powers!.ultAt).toBe(2);
    expect(r.bossView()!.powers!.events.some((e) => e.kind === "warn")).toBe(false);
    // (The meter shows full for this turn: the screens draw it so while ultAt is set.)
    expect(rageOf(r.boss)).not.toBeNull();
    r.deal();
    expect(dueKind(r)).toBeNull();
    await r.score(new Map([["h0", { move: "d2d4", thinkMs: 1000 }]]));
    expect(dueKind(r)).toBe("lightsout");
    // The trigger does nothing now: it's on its way.
    expect(triggerUltimate(r.boss).ok).toBe(false);
    const test = startLightsOut(r);
    expect(test.at).toBe(2);
    expect(dueKind(r)).toBeNull();
    // Spent: the meter empty and held so through the next turn (his extra move, if any, comes before it), then it
    // fills again.
    await r.playBoss();
    expect(rageOf(r.boss)).toBe(0);
    expect(r.bossView()!.powers!.paused).toBe(true);
    expect(r.bossView()!.powers!.lightsAt).toBe(2);
    expect(lightsOutDue(r.boss)).toBe(false);
    await turn(r, "g1f3");
    expect(r.boss!.powers!.ultAt).toBeUndefined();
    expect(r.bossView()!.powers!.paused).toBe(false);
    expect(lightsOutDue(r.boss)).toBe(false);

    // The trigger, pressed during the crowd's turn: it comes as his turn begins.
    const t = raid();
    t.deal();
    expect(t.triggerUltimate()).toBe(true);
    await t.score(new Map([["h0", { move: "e2e4", thinkMs: 1000 }]]));
    expect(dueKind(t)).toBe("lightsout");
    // Pressed while he thinks: at the start of his next turn.
    const u = raid();
    u.deal();
    await u.score(new Map([["h0", { move: "e2e4", thinkMs: 1000 }]]));
    expect(u.triggerUltimate()).toBe(true);
    expect(dueKind(u)).toBe("lightsout");
    // (It's there for as long as he's to move; his move doesn't change that it's due next time he is.)
    await u.playBoss();
    expect(u.bossView()!.powers!.ultNext).toBe(true);
    u.deal();
    await u.score(new Map([["h0", { move: "d2d4", thinkMs: 1000 }]]));
    expect(dueKind(u)).toBe("lightsout");
  });

  it("costs 10 a piece not found, for everyone still in (bots from the seed); it isn't a move, and it happens once", async () => {
    const r = raid({ bots: 4, patch: { bossPowerTest: "lightsout" } });
    await turn(r, "e2e4");
    r.deal();
    await r.score(new Map([["h0", { move: "d2d4", thinkMs: 1000 }]]));
    const before = new Map(r.state.players.map((p) => [p.id, { ...p }]));
    const crowdMoves = r.boss!.crowdMoves;
    const test = startLightsOut(r);
    const all = test.rounds.reduce((n, x) => n + x.pieces.length, 0);
    const missed = landDue(r, "lightsout", { h0: 2 });
    expect(missed.h0).toBe(2);
    expect(r.player("h0").stageScore).toBe(before.get("h0")!.stageScore - 2 * BOSS_POWERS.lightsOutMiss);
    for (const p of r.state.players.filter((x) => x.isBot)) {
      expect(missed[p.id]).toBe(botLightsMisses(r.boss!.powers!.seed, p.id, test.rounds));
      expect(p.stageScore).toBe(before.get(p.id)!.stageScore - missed[p.id]! * BOSS_POWERS.lightsOutMiss);
      expect(missed[p.id]).toBeLessThanOrEqual(all);
    }
    // Not a move: nothing else changes.
    for (const p of r.state.players) {
      const b = before.get(p.id)!;
      expect([p.stageRounds, p.finalLosses.length, p.misses ?? 0, p.bankMs]).toEqual([b.stageRounds, b.finalLosses.length, b.misses ?? 0, b.bankMs]);
    }
    expect(r.boss!.crowdMoves).toBe(crowdMoves);
    // Once: a second verdict is dropped (no longer due), the first one kept.
    expect(r.applyStep({ h0: 6 }, "lightsout")).toBeNull();
    // (And by his own rule, below the runner's due check: a second verdict hands back the first, charging nothing.)
    expect(hollowBattle.finishLightsOut(battleOf(r), { h0: 6 })).toEqual(missed);
    expect(r.boss!.powers!.lightsOut!.missed).toEqual(missed);
    expect(r.player("h0").stageScore).toBe(before.get("h0")!.stageScore - 2 * BOSS_POWERS.lightsOutMiss);
    // A person with nothing found (no taps at all) missed every piece.
    const q = raid({ patch: { bossPowerTest: "lightsout" } });
    await turn(q, "e2e4");
    q.deal();
    await q.score(new Map([["h0", { move: "d2d4", thinkMs: 1000 }]]));
    const s0 = q.player("h0").stageScore;
    startLightsOut(q);
    expect(landDue(q, "lightsout", {}).h0).toBe(6);
    expect(q.player("h0").stageScore).toBe(s0 - 6 * BOSS_POWERS.lightsOutMiss);
  });

  it("leaves the board and the dark squares as they were; the battle goes on with his move", async () => {
    const r = raid({ patch: { bossPowerTest: "lightsout" } });
    await turn(r, "e2e4");
    r.deal();
    await r.score(new Map([["h0", { move: "d2d4", thinkMs: 1000 }]]));
    const fen = fenOf(r);
    const dark = r.darkSquares();
    startLightsOut(r);
    landDue(r, "lightsout", {});
    expect(fenOf(r)).toBe(fen);
    expect(r.darkSquares()).toEqual(dark);
    await r.playBoss();
    expect(fenOf(r)).not.toBe(fen);
    expect(r.bossView()!.powers!.dark!.map((d) => d.square)).toEqual(expect.arrayContaining(dark.filter((sq) => r.darkSquares().includes(sq))));
  });
});

describe("Hollow's Lights out: the crowd's find rate, and his extra move below it (Eric, Oct 10)", () => {
  it("the find rate: everything found over everything asked, held at 70% or more", () => {
    expect(BOSS_POWERS.lightsOutHold).toBe(0.7);
    expect(lightsHeld({ found: 7, asked: 10 })).toBe(true);
    expect(lightsHeld({ found: 69, asked: 100 })).toBe(false);
    expect(lightsHeld({ found: 70, asked: 100 })).toBe(true);
    // Alone, 6 pieces: 5 found holds (83%), 4 doesn't (67%).
    expect(lightsHeld({ found: 5, asked: 6 })).toBe(true);
    expect(lightsHeld({ found: 4, asked: 6 })).toBe(false);
    expect(lightsHeld({ found: 0, asked: 0 })).toBe(true);
    expect(lightsRate({ found: 0, settled: 0 })).toBeNull();
    expect(lightsRate({ found: 3, settled: 4 })).toBe(0.75);
  });

  it("the running count: a person's every try settles a piece (all of a round once it's over); a bot's finds count as each round ends", () => {
    const rounds = [{ pieces: ["q"] }, { pieces: ["r", "n"] }, { pieces: ["b", "k", "p"] }];
    const a = [{ found: ["d5"], used: 1 }, { found: ["a5"], used: 1 }];
    const b = [{ found: [], used: 1 }, { found: [], used: 0 }];
    const bot = [1, 2, 1];
    // Round 1 over, round 2 open: a found 2 of 2 settled, b 0 of 1, the bot 1 of 1 (round 2 not yet).
    expect(lightsTally(rounds, 1, [a, b], [bot])).toEqual({ found: 3, settled: 4, asked: 18 });
    // Round 2 over: all of it settled for everyone, the bot's two found.
    expect(lightsTally(rounds, 2, [a, b], [bot])).toEqual({ found: 5, settled: 9, asked: 18 });
    // All over: settled is asked; found over asked is the rate (6 of 18: under the line).
    const end = lightsTally(rounds, 3, [a, b], [bot]);
    expect(end).toEqual({ found: 6, settled: 18, asked: 18 });
    expect(lightsHeld(end)).toBe(false);
    // Nothing yet: nothing settled.
    expect(lightsTally(rounds, 0, [[], []], [bot])).toEqual({ found: 0, settled: 0, asked: 18 });
  });

  it("bots now find 85%, 75% and 65% by round, so a crowd of bots sits near the line, either side of it", () => {
    expect(BOSS_POWERS.lightsOutBotHit).toEqual([0.85, 0.75, 0.65]);
    const rounds = chooseLightsOut(START_FEN, "b", 3);
    let held = 0;
    let rate = 0;
    for (let seed = 0; seed < 300; seed++) {
      // A crowd of 6 bots, from this battle's seed.
      const found = Array.from({ length: 6 }, (_, i) => botLightsFound(seed, `bot${i}`, rounds));
      const t = lightsTally(rounds, 3, [], found);
      rate += t.found / t.asked;
      if (lightsHeld(t)) held++;
    }
    expect(rate / 300).toBeGreaterThan(0.68);
    expect(rate / 300).toBeLessThan(0.76);
    expect(held).toBeGreaterThan(60);
    expect(held).toBeLessThan(240);
  });

  it("decides it as the test ends: under the line, his extra move is due; at or over it, none", async () => {
    const r = raid({ patch: { bossPowerTest: "lightsout" } });
    await turn(r, "e2e4");
    r.deal();
    await r.score(new Map([["h0", { move: "d2d4", thinkMs: 1000 }]]));
    startLightsOut(r);
    landDue(r, "lightsout", { h0: 2 });
    expect(r.boss!.powers!.lightsOut).toMatchObject({ found: 4, asked: 6, extra: "due" });
    const q = raid({ patch: { bossPowerTest: "lightsout" } });
    await turn(q, "e2e4");
    q.deal();
    await q.score(new Map([["h0", { move: "d2d4", thinkMs: 1000 }]]));
    startLightsOut(q);
    landDue(q, "lightsout", { h0: 1 });
    expect(q.boss!.powers!.lightsOut).toMatchObject({ found: 5, asked: 6 });
    expect(q.boss!.powers!.lightsOut!.extra).toBeUndefined();
    await q.playBoss();
    expect(dueKind(q)).toBeNull();
    // Bots count: everyone still in, people from their taps and bots from the seed (the meter's count, at its end).
    const w = raid({ bots: 4, patch: { bossPowerTest: "lightsout" } });
    await turn(w, "e2e4");
    w.deal();
    await w.score(new Map([["h0", { move: "d2d4", thinkMs: 1000 }]]));
    const test = startLightsOut(w);
    const live = w.lightsTally({ h0: test.rounds.map((x) => ({ found: x.answers.slice(0, x.pieces.length), used: x.pieces.length })) }, test.rounds.length);
    landDue(w, "lightsout", { h0: 0 });
    expect(w.boss!.powers!.lightsOut).toMatchObject({ found: live.found, asked: live.asked });
    expect(live.settled).toBe(live.asked);
  });

  it("the extra move's candidates: the crowd's turn passed, quiet moves only (no capture, check or promotion, never a stalemate)", () => {
    // The crowd in check (or without a move): no pass, no extra move.
    expect(passTurn("4k3/8/8/8/8/8/5q2/4K3 w - - 0 1")).toBeNull();
    const fen = "4k3/8/8/6b1/4P3/2n5/1p6/R3K3 w - - 0 1";
    const passed = passTurn(fen)!;
    expect(sideToMove(passed)).toBe("b");
    const c = extraMoveCandidates(passed);
    expect(c).toEqual(expect.arrayContaining(["c3d5", "e8d7", "g5e3"]));
    for (const m of ["c3e4", "g5h4", "g5d2", "b2b1q", "b2a1q"]) expect(c, m).not.toContain(m);
    for (const m of c) {
      const after = applyMove(passed, m);
      expect(inCheck(after), m).toBe(false);
      expect(pieceAt(passed, m.slice(2, 4)), m).toBeNull();
    }
    // A move that would leave the crowd no move (a stalemate) is out too.
    const lone = passTurn("8/8/8/8/8/7q/2k5/K7 w - - 0 1")!;
    expect(legalMoves(lone)).toContain("h3b3");
    expect(extraMoveCandidates(lone)).not.toContain("h3b3");
    expect(extraMoveCandidates(lone)).not.toContain("h3h1");
    expect(extraMoveCandidates(lone)).toContain("h3h4");
  });

  it("the extra move gains him at most a couple of points: the best within the cap either way, never a mate line; none, he skips it", () => {
    expect(BOSS_POWERS.lightsOutExtraGain).toBe(3);
    const scored = [
      { move: "a", expected: 0.6 },
      { move: "b", expected: 0.52 },
      { move: "c", expected: 0.53 },
      { move: "d", expected: 0.4 },
      { move: "e", expected: 0.52, mate: 4 },
      { move: "f", expected: 0.515 },
    ];
    expect(pickExtraMove(scored, 0.5, ["a", "b", "c", "d", "e", "f"])).toBe("c");
    expect(pickExtraMove(scored, 0.5, ["a", "b", "d", "e", "f"])).toBe("b");
    // Only candidates count; nothing within the cap: null.
    expect(pickExtraMove(scored, 0.5, ["a", "d", "e"])).toBeNull();
    expect(pickExtraMove(scored, 0.5, ["c"], 2)).toBeNull();
  });

  it("from the engine: a candidate within the cap, by the same searches as his moves", async () => {
    const fen = applyMove(applyMove(START_FEN, "e2e4"), "e7e5");
    const e = fakeEngine();
    const m = await extraMoveFrom(e, fen);
    const passed = passTurn(fen)!;
    if (m) {
      expect(extraMoveCandidates(passed)).toContain(m);
      const before = 1 - (await e.topMoves(fen, 1))[0]!.expected;
      const got = (await e.scoreMoves(passed, [m]))[0]!.expected;
      expect(Math.abs(got - before) * 100).toBeLessThanOrEqual(BOSS_POWERS.lightsOutExtraGain + 1e-9);
    }
    // The crowd in check: none.
    expect(await extraMoveFrom(e, "4k3/8/8/8/8/8/5q2/4K3 w - - 0 1")).toBeNull();
  });

  it("in a battle: after his own move he plays the extra one before the crowd's turn (a base where the turn passed); unscored, once", async () => {
    // An engine whose scores are all even: every quiet move is within the cap.
    const even: EngineLike = { ...fakeEngine(), topMoves: async (f, n) => legalMoves(f).sort().slice(0, n).map((move) => ({ move, expected: 0.5 })), scoreMoves: async (f, ms) => [...ms].map((move) => ({ move, expected: 0.5 })) };
    const r = raid({ patch: { bossPowerTest: "lightsout" } });
    await turn(r, "e2e4");
    r.deal();
    await r.score(new Map([["h0", { move: "d2d4", thinkMs: 1000 }]]));
    startLightsOut(r);
    landDue(r, "lightsout", {});
    expect(dueKind(r)).toBeNull(); // his own move first
    await r.playBoss();
    expect(dueKind(r)).toBe("extra");
    const before = r.boards.get(0)!;
    const crowdMoves = r.boss!.crowdMoves;
    const scores = r.state.players.map((p) => p.stageScore);
    const m = await playDue(r, "extra", [even]);
    expect(m).not.toBeNull();
    const after = r.boards.get(0)!;
    expect(after.history).toEqual([...before.history, m]);
    expect(sideToMove(after.fen)).toBe("w");
    expect(after.bases?.some((b) => b.ply === before.history.length && sideToMove(b.fen) === "b")).toBe(true);
    // Every replay plays from the base: the history ends on the board's position.
    expect(fenAtPly(after.history, after.history.length, after.bases).split(" ")[0]).toBe(after.fen.split(" ")[0]);
    expect(pieceAt(before.fen, m!.slice(2, 4))).toBeNull();
    expect(inCheck(after.fen)).toBe(false);
    const v = r.bossView()!;
    expect(v.lastMove?.move).toBe(m);
    expect(v.powers!.lightsExtra).toBe("played");
    expect(v.powers!.events.some((e) => e.kind === "extra")).toBe(true);
    // Not the crowd's: nothing scored, its turn count the same; once.
    expect(r.boss!.crowdMoves).toBe(crowdMoves);
    expect(r.state.players.map((p) => p.stageScore)).toEqual(scores);
    expect(dueKind(r)).toBeNull();
    expect(r.applyStep(legalMoves(after.fen)[0]!, "extra")).toBeNull();
    // The crowd's turn goes on as usual, and the game after it.
    r.deal();
    await r.score(new Map([["h0", { move: legalMoves(after.fen).sort()[0]!, thinkMs: 1000 }]]));
    expect(r.boss!.crowdMoves).toBe(crowdMoves + 1);
    await r.playBoss();
    expect(r.boards.get(0)!.history.length).toBe(after.history.length + 2);
  });

  it("no answer (or anything but a candidate): a quiet candidate from the battle's seed, never a skip (audit pass 3, item 25); it lapses if the crowd's turn goes ahead", async () => {
    const setup = async () => {
      const r = raid({ patch: { bossPowerTest: "lightsout" } });
      await turn(r, "e2e4");
      r.deal();
      await r.score(new Map([["h0", { move: "d2d4", thinkMs: 1000 }]]));
      startLightsOut(r);
      landDue(r, "lightsout", {});
      await r.playBoss();
      return r;
    };
    const a = await setup();
    const candidates = extraMoveCandidates(passTurn(fenOf(a))!);
    const standIn = landDue(a, "extra", null);
    expect(candidates).toContain(standIn);
    expect(a.bossView()!.powers!.lightsExtra).toBe("played");
    expect(a.boards.get(0)!.lastMove).toBe(standIn);
    expect(dueKind(a)).toBeNull();
    // A capture isn't a candidate: the same seeded stand-in (the battle's seed and turn, never the answer's).
    const b = await setup();
    const capture = legalMoves(passTurn(fenOf(b))!).find((m) => pieceAt(fenOf(b), m.slice(2, 4)));
    expect(landDue(b, "extra", capture ?? "a1a1")).toBe(standIn);
    expect(b.bossView()!.powers!.lightsExtra).toBe("played");
    // A driver that deals the crowd's turn instead: once the crowd has moved, it's no longer due.
    const c = await setup();
    c.deal();
    await c.score(new Map([["h0", { move: legalMoves(fenOf(c)).sort()[0]!, thinkMs: 1000 }]]));
    await c.playBoss();
    expect(dueKind(c)).toBeNull();
  });
});

describe("Hollow in the Crowd's boss final", () => {
  it("starts from the starting position too", () => {
    const b: BossState = { id: "hollow", elo: 1500, crowdSide: "w", crowdMoves: 0, sinceKill: 0, kills: [], powers: initPowers(1, START_FEN, "w") };
    const next = prepareTurn(b, START_FEN);
    expect(next.powers!.bulbs).toBe(1);
    expect(next.powers!.dark).toEqual([]);
    expect(next.powers!.events).toEqual([]);
  });
});

describe("the quiet around Lights out (BOSS_POWERS.ultQuiet; the review of #1396, item 1)", () => {
  it("Boss alone: the dark's move for you is owed, never held by the quiet, and the turn ends", async () => {
    // (Boss alone with his bulbs, two out already: the next wrong try is the 3rd. His first move covers a square that outlasts the quiet.)
    const r = raid({ patch: { ...BOSS_ALONE_SCORING, bossNoStrikes: true, hollowBulbs: true, hollowBulbsOut: 2 } });
    await turn(r, "e2e4");
    // (Lights out, pulled on the crowd's turn: at the start of his turn; nothing missed, so no extra move.)
    r.deal();
    expect(r.triggerUltimate()).toBe(true);
    await r.score(new Map([["h0", { move: "d2d4", thinkMs: 1000 }]]));
    expect(dueKind(r)).toBe("lightsout");
    startLightsOut(r);
    landDue(r, "lightsout", {});
    await r.playBoss();
    // (The turn after it: his quiet holds, the dark from before still out. A wrong try into it: from a dark square to one it can't reach.)
    r.deal();
    expect(r.calm()).toBe(true);
    const legal = legalMoves(fenOf(r));
    const wrong = r.darkSquares().flatMap((d) => ["a3", "h3", "a6", "h6", "d5"].filter((t) => t !== d && !legal.includes(`${d}${t}`)).map((t) => `${d}${t}`))[0]!;
    expect(wrong).toBeTruthy();
    expect(r.darkTry("h0", wrong)).toMatchObject({ kind: "wrong", bulbs: 3, forced: true });
    expect(dueKind(r, "crowdPick")).toBe("dark");
    const forced = await playDue(r, "dark", undefined, "crowdPick");
    expect(legal).toContain(forced);
    expect(r.crowdAllowed()).toEqual([forced]);
    const report = await r.score(new Map([["h0", { move: forced, thinkMs: 1000 }]]));
    expect(report.boards[0]!.result.playedMove).toBe(forced);
    expect(r.bossToMove()).toBe(true);
  });
});
