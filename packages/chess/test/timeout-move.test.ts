import { describe, expect, it } from "vitest";
import { CROWD_MISSES, DEFAULT_SETTINGS, RAID_SETTINGS, TIMEOUT_MOVE, modeSettings, mulberry32, timeoutRandom, type Settings } from "@chessroyale/core";
import { MatchRunner, START_FEN, chess960Fen, flagMove, isChess960Fen, sanLineToUci, legalMoves, materialSlips, sideToMove, timeoutChoices, timeoutMove, type EngineLike, type Opening, type ScoredMove } from "../src/index.ts";
import { allowsMateInOne } from "../src/squads/board.ts";

/**
 * The move played when your time runs out (TIMEOUT_MOVE; Eric, Dec 2: "a move that ... doesn't lose you the game, but it
 * shouldn't be like a top engine move", the same in every mode; docs/decisions/2026-12-02-timeout-move.md).
 */

const S = TIMEOUT_MOVE;
/** White's knight on d5 is attacked by the c6 pawn: only its four retreats (b4, c3, e3, f4) leave nothing to be taken. */
const KNIGHT = "rnbqkbnr/pp1ppppp/2p5/3N4/8/8/PPPPPPPP/R1BQKBNR w KQkq - 0 3";
const RETREATS = ["d5b4", "d5c3", "d5e3", "d5f4"];
/** White's rook guards the back rank: every rook move up the d-file lets Re1 mate. */
const BACK_RANK = "4r1k1/5ppp/8/8/8/8/P4PPP/3R2K1 w - - 0 1";
/** The same in Chess960 (white may castle with the d1 rook, a field chess.js can't read): every rook move up the d-file lets Re1 mate. */
const BACK_RANK_960 = "4r1k1/5ppp/8/8/8/8/5PPP/3R2K1 w D - 0 1";
/** 1.e4 e5 2.Nf3 Qh4: Black's queen hangs to Nxh4. */
const QUEEN = "rnb1kbnr/pppp1ppp/8/4p3/4P2q/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3";
/** The Ruy Lopez exchange, 4.Bxc6: Black must take back on c6 or be a piece down. */
const RUY = "r1bqkbnr/1ppp1ppp/p1B5/4p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 0 4";
/** The judge's numbers: each move's loss, its expected score from a level game's 0.5 (or `top`'s, the best's). */
const scored = (...xs: [string, number][]): ScoredMove[] => xs.map(([move, loss]) => ({ move, loss, expected: 0.5 - loss / 100 }));
const from = (top: number, ...xs: [string, number][]): ScoredMove[] => xs.map(([move, loss]) => ({ move, loss, expected: top - loss / 100 }));
const hangs = (fen: string, best: string, m: string) => materialSlips(fen, best, [m], S.materialPawns).get(m) === "gave";

describe("the timeout move's rule", () => {
  it("is one settings block: skip the top 3, a loss of 6 to 15 points, no material given up, the game kept, a win never thrown", () => {
    expect(TIMEOUT_MOVE).toEqual({ skipTop: 3, minLoss: 6, lossCap: 15, materialPawns: 1, level: 0.5, keepMargin: 10, maxDrop: 30, safeAllowed: 2 });
  });

  it("never one of the judge's top skipTop moves while one below them loses minLoss to lossCap; one at random of those, seeded, one draw", () => {
    const list = from(0.6, ["e2e4", 0], ["d2d4", 1], ["g1f3", 2], ["c2c4", 3], ["e2e3", 5], ["h2h3", 6], ["g2g3", 9], ["b1c3", 12], ["a2a3", 15], ["b2b3", 16]);
    // (c2c4 and e2e3 lose under minLoss, b2b3 over lossCap: never while the band has a move. The band's ends count.)
    expect(timeoutChoices(START_FEN, null, list)).toEqual(["a2a3", "b1c3", "g2g3", "h2h3"]);
    const seen = new Set<string>();
    for (let seed = 0; seed < 80; seed++) {
      let draws = 0;
      const m = timeoutMove(START_FEN, null, list, (n) => (draws++, Math.floor(mulberry32(seed)() * n)))!;
      expect(draws).toBe(1);
      const loss = list.find((x) => x.move === m)!.loss;
      expect(loss >= S.minLoss && loss <= S.lossCap).toBe(true);
      seen.add(m);
    }
    expect([...seen].sort()).toEqual(["a2a3", "b1c3", "g2g3", "h2h3"]);
    // (A band move must keep the game too: from a best of 0.5, at most keepMargin under it, so the 12 and the 15 are out.)
    expect(timeoutChoices(START_FEN, null, from(0.5, ["e2e4", 0], ["d2d4", 1], ["g1f3", 2], ["h2h3", 6], ["g2g3", 9], ["b1c3", 12], ["a2a3", 15]))).toEqual(["g2g3", "h2h3"]);
  });

  it("never hangs a piece while a safe move exists, the judge's loss for it whatever", () => {
    // (Every move below the top here loses a band's worth by these numbers; the exchange check still keeps the ones leaving the
    // knight to be taken out.)
    const list = from(0.6, ["d5c3", 0], ["d5e3", 1], ["d5f4", 2], ["e2e4", 7], ["d5b4", 8], ["g1f3", 9], ["c2c4", 10]);
    expect(timeoutChoices(KNIGHT, null, list)).toEqual(["d5b4"]);
    for (const m of ["e2e4", "g1f3", "c2c4"]) expect(hangs(KNIGHT, "d5c3", m)).toBe(true);
  });

  it("nothing in the band below the top: the kept one nearest it (the costliest under minLoss, else the least-bad over lossCap); else the weakest top move that keeps the game", () => {
    // (Every move close: the costliest of those below the top, so not moving still costs what it can.)
    expect(timeoutChoices(START_FEN, null, scored(["e2e4", 0], ["d2d4", 1], ["g1f3", 2], ["c2c4", 2], ["e2e3", 3], ["g2g3", 4], ["b1c3", 5]))).toEqual(["b1c3"]);
    // (A queen the other side hung, the best at 0.95: every move but taking it loses 40 or more. Passing it up is the cost of not
    // moving, since the best takes material (a won game may then drop to about level): the least-bad safe one below the top.)
    expect(timeoutChoices(QUEEN, null, from(0.95, ["f3h4", 0], ["f3e5", 40], ["d2d3", 44], ["b1c3", 45], ["d1e2", 46], ["f1d3", 47], ["a2a3", 48], ["g2g3", 50]))).toEqual(["b1c3"]);
    // (A won game with nothing to take, the best at 0.95: a quiet move never throws it back to level (more than maxDrop under
    // the best); within maxDrop, the least-bad over the band; none, the weakest top move.)
    expect(timeoutChoices(START_FEN, null, from(0.95, ["e2e4", 0], ["d2d4", 1], ["g1f3", 2], ["c2c4", 25], ["b1c3", 55]))).toEqual(["c2c4"]);
    expect(timeoutChoices(START_FEN, null, from(0.95, ["e2e4", 0], ["d2d4", 1], ["g1f3", 2], ["c2c4", 50], ["b1c3", 55]))).toEqual(["g1f3"]);
    // (A recapture you need, the best at 0.5: passing it up leaves 0.2, so the weakest top move that keeps the game plays.)
    expect(timeoutChoices(KNIGHT, null, from(0.5, ["d5c3", 0], ["g1f3", 3], ["d5e3", 4], ["d5b4", 25], ["d5f4", 30]))).toEqual(["d5e3"]);
    // (Every move below the top leaves the knight to be taken: the same, so a forced move is still found.)
    expect(timeoutChoices(KNIGHT, null, scored(["d5c3", 0], ["d5e3", 1], ["e2e4", 2], ["g1f3", 3], ["c2c4", 4]))).toEqual(["d5e3"]);
    // (Nothing below or in the top keeps the game but the best: it.)
    expect(timeoutChoices(KNIGHT, null, from(0.5, ["d5c3", 0], ["d5e3", 30], ["d5b4", 30], ["d5f4", 40]))).toEqual(["d5c3"]);
  });

  it("keeps to the moves allowed, measured from the best of them; none allowed, nothing", () => {
    const list = scored(["e2e4", 0], ["d2d4", 1], ["g1f3", 2], ["c2c4", 3], ["e2e3", 4]);
    // (e2e4 not allowed: d2d4 is the best open, g1f3, c2c4 and e2e3 the top 3 from it.)
    expect(timeoutChoices(START_FEN, ["d2d4", "g1f3", "c2c4", "e2e3"], list)).toEqual(["e2e3"]);
    expect(timeoutMove(START_FEN, [], list, () => 0)).toBeNull();
  });

  it("without the judge's numbers (Squads): any move that gives up nothing and allows no mate in one; never `exclude` unless nothing else may", () => {
    expect(timeoutChoices(KNIGHT, null, [])).toEqual(RETREATS);
    // (The back rank: the rook's moves up the d-file give up nothing but let Re1 mate.)
    const back = timeoutChoices(BACK_RANK, null, []);
    expect(back.length).toBeGreaterThan(5);
    for (const m of ["d1d2", "d1d3", "d1d4", "d1d5", "d1d6", "d1d7", "d1d8", "d1e1"]) expect(back).not.toContain(m);
    expect(timeoutChoices(KNIGHT, null, [], S, { exclude: ["d5b4", "d5c3", "d5e3"] })).toEqual(["d5f4"]);
    expect(timeoutChoices(KNIGHT, ["d5c3"], [], S, { exclude: ["d5c3"] })).toEqual(["d5c3"]);
    // (Nothing safe, here both moves allowed letting Re1 mate: the one the exchange check rates best, the first of equals.)
    expect(timeoutChoices(BACK_RANK, ["d1d3", "d1d2"], [])).toEqual(["d1d2"]);
    // (One move scored alone, as the lobby's no-judge fallback gives when nobody picked (its first legal move at 0.5), counts as none.)
    expect(timeoutChoices(KNIGHT, null, scored(["e2e4", 0]))).toEqual(RETREATS);
  });

  it("without numbers, a recapture you need is made: a capture on the other side's last square that nets materialPawns or more", () => {
    // (4.Bxc6: four of Black's six safe-looking moves leave him a piece down. The recapture: bxc6 or dxc6.)
    expect(timeoutChoices(RUY, null, [])).toEqual(expect.arrayContaining(["b7c6", "d7c6", "d8e7"]));
    expect(timeoutChoices(RUY, null, [], S, { lastTo: "c6" })).toEqual(["b7c6", "d7c6"]);
    // (Nothing to take on the last square: the safe moves as ever.)
    expect(timeoutChoices(KNIGHT, null, [], S, { lastTo: "c6" })).toEqual(RETREATS);
  });

  it("Chess960 (a freestyle start): the mate check reads its position, whose castling field chess.js can't", () => {
    expect(isChess960Fen(BACK_RANK_960)).toBe(true);
    expect(allowsMateInOne(BACK_RANK_960, "d1d2")).toBe(true);
    expect(allowsMateInOne(BACK_RANK_960, "d1c1")).toBe(false);
    const back = timeoutChoices(BACK_RANK_960, null, []);
    for (const m of ["d1d2", "d1d3", "d1d5", "d1d7"]) expect(back).not.toContain(m);
    expect(back).toEqual(expect.arrayContaining(["d1c1", "h2h3"]));
    const fen = chess960Fen(100);
    expect(timeoutChoices(fen, null, []).length).toBeGreaterThan(5);
    expect(timeoutChoices(fen, null, legalMoves(fen).map((move, i) => ({ move, expected: 0.6 - i / 100, loss: i })))).toEqual(legalMoves(fen).slice(6, 16).sort());
  });

  it("Dash's flag is the timeout move, drawn with his seed and the turn", () => {
    const list = from(0.6, ["e2e4", 0], ["d2d4", 1], ["g1f3", 2], ["c2c4", 6], ["e2e3", 8], ["g2g3", 9]);
    const allowed = legalMoves(START_FEN);
    const seen = new Set<string>();
    for (let seed = 0; seed < 100; seed++) {
      const m = flagMove(seed, 7, START_FEN, allowed, list)!;
      expect(timeoutChoices(START_FEN, allowed, list)).toContain(m);
      expect(flagMove(seed, 7, START_FEN, allowed, list)).toBe(m);
      seen.add(m);
    }
    expect(seen.size).toBe(3);
    expect(flagMove(3, 7, KNIGHT, legalMoves(KNIGHT), [])).toMatch(/^d5(b4|c3|e3|f4)$/);
  });
});

describe("the timeout limit (Eric, Dec 3: \"we have some allowance for it, but it can't be abused\")", () => {
  it("the first two timeouts in a game get the safe move, every one after a random one; past CROWD_MISSES.allowed (the 4th) you're removed", () => {
    expect([1, 2, 3, 4, 5].map((n) => timeoutRandom(n))).toEqual([false, false, true, true, true]);
    expect(CROWD_MISSES.allowed).toBe(3);
  });

  it("the random stage: every move allowed (never `exclude` unless nothing else may), with no safety check, by the site's one draw", () => {
    // (The knight on d5 hangs to the c6 pawn: the safe stage plays only its four retreats, the random stage any legal move.)
    expect(timeoutChoices(KNIGHT, null, [])).toEqual(RETREATS);
    expect(timeoutChoices(KNIGHT, null, [], S, { random: true })).toEqual([...legalMoves(KNIGHT)].sort());
    // (With the judge's numbers too: his top moves are no longer left out.)
    const list = from(0.6, ["e2e4", 0], ["d2d4", 1], ["g1f3", 2], ["c2c4", 6], ["e2e3", 8], ["g2g3", 9]);
    expect(timeoutChoices(START_FEN, null, list, S, { random: true })).toEqual([...legalMoves(START_FEN)].sort());
    expect(timeoutChoices(KNIGHT, RETREATS, [], S, { random: true, exclude: ["d5b4"] })).toEqual(["d5c3", "d5e3", "d5f4"]);
    expect(timeoutChoices(KNIGHT, ["d5b4"], [], S, { random: true, exclude: ["d5b4"] })).toEqual(["d5b4"]);
    let draws = 0;
    const hung = new Set<string>();
    for (let n = 0; n < 40; n++) {
      const m = timeoutMove(KNIGHT, null, [], (k) => (draws++, n % k), S, { random: true })!;
      if (!RETREATS.includes(m)) hung.add(m);
    }
    expect(draws).toBe(40);
    expect(hung.size).toBeGreaterThan(0);
  });

  it("Dash's flag in the random stage: any move allowed, drawn with his seed and the turn, the same every time", () => {
    const list = from(0.6, ["e2e4", 0], ["d2d4", 1], ["g1f3", 2], ["c2c4", 6], ["e2e3", 8], ["g2g3", 9]);
    const allowed = legalMoves(START_FEN);
    const seen = new Set<string>();
    for (let seed = 0; seed < 100; seed++) {
      const m = flagMove(seed, 7, START_FEN, allowed, list, true)!;
      expect(allowed).toContain(m);
      expect(flagMove(seed, 7, START_FEN, allowed, list, true)).toBe(m);
      seen.add(m);
    }
    // (The safe stage drew from 3 moves here; the random stage from all 20.)
    expect(seen.size).toBeGreaterThan(10);
  });
});

/** The judge's stand-in: every legal move, a point apart by a hash, best first, so the top 8 all lie within lossCap. */
const hash = (s: string) => {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0) / 4294967296;
};
const ranked = (fen: string) =>
  legalMoves(fen)
    .map((move) => ({ move, h: hash(fen + move) }))
    .sort((a, b) => a.h - b.h)
    .map((x, i) => ({ move: x.move, expected: 0.55 - 0.01 * i }));
const tight: EngineLike = {
  topMoves: async (fen, n) => ranked(fen).slice(0, n),
  scoreMoves: async (fen, moves) => ranked(fen).filter((m) => moves.includes(m.move)),
};
const library: Opening[] = [{ id: "start", eco: "", name: "Starting position", family: "Starting position", unusual: false, moves: ["e2e4"], namedPlies: 1, expected: { 0: 0.5, 1: 0.5 } }];
const humans = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `h${i}`, name: `H${i}`, isBot: false }));

describe("the timeout move in a match (the runner: solo's and the lobby's)", () => {
  it("50 v 50: the pick made for each miss and the team's move when nobody picked are the timeout move, never the engine's top 3", async () => {
    const settings: Settings = { ...DEFAULT_SETTINGS, ...modeSettings("crowd"), lobbySize: 6, groupSize: 6 };
    let turns = 0;
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const runner = new MatchRunner({ settings, rng: mulberry32(seed), engines: [tight], library, entrants: humans(6) });
      for (let i = 0; i < 3; i++) {
        runner.deal();
        const b = (await runner.score(new Map())).boards[0]!;
        const from = timeoutChoices(b.fenBefore, null, b.scored);
        expect(from.length).toBeGreaterThan(0);
        expect(b.scored.slice(0, S.skipTop).map((m) => m.move)).not.toContain(b.result.playedMove);
        expect(from).toContain(b.result.playedMove);
        expect(b.result.players.every((p) => p.move === null && from.includes(p.defaultMove!))).toBe(true);
        turns++;
      }
    }
    expect(turns).toBe(18);
  });

  it("50 v 50's limit (Eric, Dec 3): each team's turns nobody picked, 2 safe then random; each miss's pick by your own misses; the 4th removes you; seeded, kept by a restore", async () => {
    const settings: Settings = { ...DEFAULT_SETTINGS, ...modeSettings("crowd"), lobbySize: 6, groupSize: 6 };
    const play = async (seed: number, rounds: number) => {
      const runner = new MatchRunner({ settings, rng: mulberry32(seed), engines: [tight], library, entrants: humans(6) });
      const out = [];
      for (let i = 0; i < rounds; i++) {
        runner.deal();
        out.push(await runner.score(new Map()));
      }
      return { runner, out };
    };
    let unsafe = 0;
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const { runner, out } = await play(seed, 7);
      out.forEach((report, i) => {
        // (Team turns alternate: White's team on rounds 0, 2, 4, 6; Black's on 1, 3, 5. Each team's n-th is its n-th miss each.)
        const b = report.boards[0]!;
        const n = Math.floor(i / 2) + 1;
        expect(b.timeoutNo, `round ${i}`).toBe(n);
        const safe = timeoutChoices(b.fenBefore, null, b.scored);
        if (n <= S.safeAllowed) expect(safe).toContain(b.result.playedMove);
        else {
          expect(legalMoves(b.fenBefore)).toContain(b.result.playedMove);
          if (!safe.includes(b.result.playedMove)) unsafe++;
        }
        for (const p of b.result.players) {
          expect(p.missNo).toBe(n);
          expect(n <= S.safeAllowed ? safe : legalMoves(b.fenBefore)).toContain(p.defaultMove);
          if (n > S.safeAllowed && !safe.includes(p.defaultMove!)) unsafe++;
        }
        // (The 4th miss: everyone on the team that missed it is removed for being away; before it, nobody.)
        expect(report.away ?? [], `round ${i}`).toEqual(n > CROWD_MISSES.allowed ? b.playerIds : []);
      });
      expect(runner.state.timeouts).toEqual({ w: 4, b: 3 });
      // (The same seed plays the same moves.)
      const again = await play(seed, 7);
      expect(again.out.map((r) => [r.boards[0]!.result.playedMove, r.boards[0]!.result.players.map((p) => p.defaultMove)])).toEqual(out.map((r) => [r.boards[0]!.result.playedMove, r.boards[0]!.result.players.map((p) => p.defaultMove)]));
    }
    // (Random means random: across the seeds, moves the safe stage would never play.)
    expect(unsafe).toBeGreaterThan(0);
    // A restore (the lobby's, between messages) keeps the count: White's 3rd turn nobody picked is its 3rd.
    const { runner } = await play(1, 4);
    const back = MatchRunner.restore(runner.snapshot(), { settings, rng: mulberry32(9), engines: [tight], library });
    back.deal();
    const b = (await back.score(new Map())).boards[0]!;
    expect(sideToMove(b.fenBefore)).toBe("w");
    expect(b.timeoutNo).toBe(3);
  });

  it("50 v 50 from a freestyle start (Chess960), nobody picks: the timeout move, no error (it threw on chess.js's reading of the castling field)", async () => {
    const settings: Settings = { ...DEFAULT_SETTINGS, ...modeSettings("crowd"), lobbySize: 6, groupSize: 6, crowdStart: "freestyle" };
    const runner = new MatchRunner({ settings, rng: mulberry32(3), engines: [tight], library, entrants: humans(6) });
    for (let i = 0; i < 3; i++) {
      runner.deal();
      const b = (await runner.score(new Map())).boards[0]!;
      expect(isChess960Fen(b.fenBefore)).toBe(true);
      const from = timeoutChoices(b.fenBefore, null, b.scored);
      expect(from).toContain(b.result.playedMove);
      expect(b.result.players.every((p) => from.includes(p.defaultMove!))).toBe(true);
    }
  });

  it("a boss raid nobody picked: the timeout move, never the engine's best, the same on every replay; no Last Stand on it", async () => {
    const settings = { ...DEFAULT_SETTINGS, ...RAID_SETTINGS, bossFixedElo: 2000, bossId: "grex" } as Settings;
    const play = async () => {
      const lib: Opening[] = [{ ...library[0]!, moves: sanLineToUci(["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6", "O-O", "Be7", "Re1"]), namedPlies: 11, expected: { 10: 0.52 } }];
      const runner = new MatchRunner({ settings, rng: mulberry32(4), engines: [tight], library: lib, entrants: humans(6) });
      runner.deal();
      return (await runner.score(new Map())).boards[0]!;
    };
    const b = await play();
    expect(b.result.playedMove).not.toBe(b.bestMove);
    expect(b.scored.slice(0, S.skipTop).map((m) => m.move)).not.toContain(b.result.playedMove);
    expect(timeoutChoices(b.fenBefore, null, b.scored)).toContain(b.result.playedMove);
    expect(b.lastStand).toBeUndefined();
    expect((await play()).result.playedMove).toBe(b.result.playedMove);
  });
});
