import { describe, expect, it } from "vitest";
import { CROWD_SETTINGS, DEFAULT_SETTINGS, SOLO_CHECK } from "@chessroyale/core";
import { START_FEN, applyMove, chess960Fen, checkSoloLog, withoutPiece, type BoardState, type MatchRunner, type SoloLog } from "../src/index.ts";
import { kitBattles, kitBosses, pairInSample, runBattle, type KitBattle } from "./boss-kit-lib.ts";
import { longGame, madeUpGame } from "./solo-games.ts";

/**
 * A solo game's check before it pays (Dec 3, the money review's issue 1 and the review of #1192; solo-check.ts, SOLO_CHECK): the
 * server replays what the device sends. A real game must always pass (every boss's battle, as the boss kit plays it, to his move cap);
 * a record that isn't a game of chess, or claims more than its boards hold, mustn't.
 */

const MIN = 60_000;
/** A line of moves from `start` and the positions before each (White's are yours). */
function line(moves: readonly string[], start = START_FEN) {
  const fens: string[] = [];
  let fen = start;
  for (const m of moves) {
    fens.push(fen);
    fen = applyMove(fen, m);
  }
  return { fens, fen };
}
const SCHOLAR = ["e2e4", "e7e5", "f1c4", "b8c6", "d1h5", "g8f6", "h5f7"];
/** Your turns as White along a line. */
const whiteTurns = (moves: readonly string[], start = START_FEN): [string, string][] => {
  const { fens } = line(moves, start);
  return moves.map((m, i) => [fens[i]!, m] as [string, string]).filter((_, i) => i % 2 === 0);
};
const boss = (log: SoloLog, won = true, ms: number | null = 10 * MIN) => checkSoloLog(log, { mode: "boss", won, ms });
/** The knights out and back (the PR's first test helper): the start position comes again every 4 plies. */
const knights = (pairs: number) => Array.from({ length: pairs }, (_, i) => (i % 2 ? ["f3g1", "f6g8"] : ["g1f3", "g8f6"])).flat();

describe("what the check takes", () => {
  it("a boss battle won by mate: every move legal, your turns counted, the win shown", () => {
    expect(boss({ turns: whiteTurns(SCHOLAR), boards: [{ history: SCHOLAR }], side: "w" })).toEqual({ ok: true, turns: 4, won: true });
    // (Lost: the board shows his mate, so a claimed win doesn't stand; the game still counts.)
    const fools = ["f2f3", "e7e5", "g2g4", "d8h4"];
    expect(boss({ turns: whiteTurns(fools), boards: [{ history: fools }], side: "w" })).toEqual({ ok: true, turns: 2, won: false });
    // (As Black, his mate is yours.)
    expect(boss({ turns: [], boards: [{ history: fools }], side: "b" })).toEqual({ ok: true, turns: 0, won: true });
  });

  it("a win with no mate stands only where the battle's cap could have ended it: DEFAULT_SETTINGS.bossMaxMoves of your moves on a board", () => {
    const short = longGame(DEFAULT_SETTINGS.bossMaxMoves - 1);
    expect(boss({ turns: short.mine, boards: [{ history: short.history }], side: "w" })).toEqual({ ok: true, turns: DEFAULT_SETTINGS.bossMaxMoves - 1, won: false });
    const capped = longGame(DEFAULT_SETTINGS.bossMaxMoves);
    expect(boss({ turns: capped.mine, boards: [{ history: capped.history }], side: "w" })).toEqual({ ok: true, turns: DEFAULT_SETTINGS.bossMaxMoves, won: true });
    // (A 50 v 50: its move limit, after Black's move crowdMoveLimit as the runner ends it (crowdLimitReached), the move number counted
    // from the plies played (the delta review of #1192, D3 and Nit 2).)
    const limit = CROWD_SETTINGS.crowdMoveLimit!;
    const crowd = (n: number) => checkSoloLog({ turns: [], boards: [{ history: longGame(n).history }], side: "w" }, { mode: "crowd", won: true, ms: null });
    expect(crowd(limit - 1)).toMatchObject({ ok: true, won: false });
    expect(crowd(limit)).toMatchObject({ ok: true, won: true });
  });

  it("a power's change between moves (a base) is followed, as the runner builds the board: a burned piece, a Chess960 start", () => {
    // (Grex's fire after 1.e4 e5: the f7 pawn gone, so 2.Nf3 Kf7 is legal from there, and only from there.)
    const burned = withoutPiece(line(["e2e4", "e7e5"]).fen, "f7");
    const history = ["e2e4", "e7e5", "g1f3", "e8f7"];
    expect(boss({ turns: [], boards: [{ history, bases: [{ ply: 2, fen: burned }] }], side: "w" })).toMatchObject({ ok: true });
    expect(boss({ turns: [], boards: [{ history }], side: "w" })).toMatchObject({ ok: false, why: "an illegal board" });
    // (A Freestyle board: its start in a base at ply 0, its moves by Chess960's rules.)
    const fen960 = chess960Fen(0);
    const first960 = "a2a3";
    expect(boss({ turns: [[fen960, first960]], boards: [{ history: [first960], bases: [{ ply: 0, fen: fen960 }] }], side: "w" })).toEqual({ ok: true, turns: 1, won: false });
  });

  it("your turns count where a board holds their position (one turn a position); one the boards don't hold isn't paid, nor refused", () => {
    const turns = whiteTurns(SCHOLAR);
    // (Four turns on a board of one move of yours: only the start is a position of yours there.)
    expect(boss({ turns, boards: [{ history: ["e2e4"] }], side: "w" }, false)).toEqual({ ok: true, turns: 1, won: false });
    // (The same position sent as two turns, where the board had it once: one counted.)
    expect(boss({ turns: [turns[0]!, turns[0]!], boards: [{ history: ["e2e4"] }], side: "w" }, false)).toEqual({ ok: true, turns: 1, won: false });
    // (Your pick needn't be the move played (a crowd's or a team's), but it must be legal there.)
    expect(boss({ turns: [[START_FEN, "d2d4"]], boards: [{ history: ["e2e4"] }], side: "w" }, false)).toEqual({ ok: true, turns: 1, won: false });
    expect(boss({ turns: [[START_FEN, "e1e2"]], boards: [{ history: ["e2e4"] }], side: "w" }, false)).toEqual({ ok: false, why: "an illegal move" });
  });

  it("Classic: its turns, no position three times, your move legal there; never a win (its boards aren't sent)", () => {
    expect(checkSoloLog({ turns: whiteTurns(SCHOLAR) }, { mode: "classic", won: true, ms: 10 * MIN })).toEqual({ ok: true, turns: 4, won: false });
    expect(checkSoloLog({ turns: [[START_FEN, "e2e5"]] }, { mode: "classic", won: true, ms: 10 * MIN })).toEqual({ ok: false, why: "an illegal move" });
    // (The review of #1192, R1: one position and one move, 30 times.)
    const oneMove = Array.from({ length: 30 }, () => [START_FEN, "e2e4"] as [string, string]);
    expect(checkSoloLog({ turns: oneMove }, { mode: "classic", won: true, ms: 30 * MIN })).toEqual({ ok: false, why: "a position three times" });
    // (Twice is a real game's: a repetition, the third of which would have ended it.)
    expect(checkSoloLog({ turns: oneMove.slice(0, 2) }, { mode: "classic", won: true, ms: 30 * MIN })).toEqual({ ok: true, turns: 2, won: false });
  });

  it("the tests' made-up games (solo-games.ts) pass, every length, with and without the mate", () => {
    for (let n = 1; n <= 30; n++) {
      for (const mate of n >= 4 ? [false, true] : [false]) {
        const g = madeUpGame(n, mate);
        expect(boss({ turns: g.mine, boards: [{ history: g.history }], side: "w" }), `${n} turns${mate ? ", mate" : ""}`).toEqual({ ok: true, turns: n, won: mate });
        expect(checkSoloLog({ turns: g.mine }, { mode: "classic", won: true, ms: null })).toEqual({ ok: true, turns: n, won: false });
      }
    }
  });
});

describe("what the check refuses", () => {
  const good: SoloLog = { turns: whiteTurns(SCHOLAR), boards: [{ history: SCHOLAR }], side: "w" };
  it("no game, or one that isn't a game of chess", () => {
    for (const raw of [null, undefined, 1, "game", {}, { turns: "x" }, { turns: [["fen", "e2e4"]] }, { turns: [[START_FEN]] }, { turns: [[START_FEN, "e2e4", "x"]] }])
      expect(checkSoloLog(raw, { mode: "classic", won: false, ms: null })).toMatchObject({ ok: false });
    // (A boss battle or a 50 v 50 without its boards or your side.)
    expect(boss({ turns: good.turns })).toMatchObject({ ok: false, why: "no boards" });
    expect(boss({ ...good, side: undefined })).toMatchObject({ ok: false, why: "no boards" });
    expect(boss({ ...good, boards: [] })).toMatchObject({ ok: false, why: "no boards" });
  });

  it("an illegal move on a board or in a turn; a bad base", () => {
    expect(boss({ ...good, boards: [{ history: ["e2e4", "e7e5", "e1e3"] }] })).toMatchObject({ ok: false, why: "an illegal board" });
    expect(boss({ ...good, boards: [{ history: ["e2e4", "e2e4"] }] })).toMatchObject({ ok: false, why: "an illegal board" });
    expect(boss({ ...good, turns: [[START_FEN, "e1e2"]] })).toMatchObject({ ok: false, why: "an illegal move" });
    expect(boss({ ...good, boards: [{ history: SCHOLAR, bases: [{ ply: 99, fen: START_FEN }] }] })).toMatchObject({ ok: false });
    expect(boss({ ...good, boards: [{ history: SCHOLAR, bases: [{ ply: 2, fen: "not a fen" }] }] })).toMatchObject({ ok: false });
    // (A base that makes a later move illegal: the f-pawn gone, then ...f7f6.)
    expect(boss({ turns: [], boards: [{ history: ["e2e4", "f7f6"], bases: [{ ply: 1, fen: withoutPiece(line(["e2e4"]).fen, "f7") }] }], side: "w" })).toMatchObject({ ok: false });
  });

  it("a move after the board's game ended: the runner ends the battle at the third repetition (the review of #1192, R3)", () => {
    // (The PR's first helper: the knights out and back; the start comes a third time after 8 plies, so a 9th move is no game's.)
    expect(boss({ turns: [], boards: [{ history: knights(4) }], side: "w" })).toMatchObject({ ok: true });
    expect(boss({ turns: [], boards: [{ history: [...knights(4), "g1f3"] }], side: "w" })).toEqual({ ok: false, why: "an illegal board" });
    const helper = [...knights(26), ...SCHOLAR];
    expect(boss({ turns: whiteTurns(helper), boards: [{ history: helper }], side: "w" })).toEqual({ ok: false, why: "an illegal board" });
    // (A power's change starts the count again, as boardEnd counts from the latest base: Grex's fire on a pawn as the start came a
    // third time.)
    expect(boss({ turns: [], boards: [{ history: [...knights(4), "g1f3", "g8f6"], bases: [{ ply: 8, fen: withoutPiece(START_FEN, "a7") }] }], side: "w" })).toMatchObject({ ok: true });
  });

  it("a move after fifty moves or too little material ended the board's game (the delta review of #1192, S3)", () => {
    // (Fifty moves: the count at 99 in a base, one more move of no pawn and no capture ends it.)
    const fifty = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 99 50";
    expect(boss({ turns: [], boards: [{ history: ["g1f3"], bases: [{ ply: 0, fen: fifty }] }], side: "w" })).toMatchObject({ ok: true });
    expect(boss({ turns: [], boards: [{ history: ["g1f3", "g8f6"], bases: [{ ply: 0, fen: fifty }] }], side: "w" })).toEqual({ ok: false, why: "an illegal board" });
    // (Too little material: the king takes the last rook, and the game is over.)
    const rook = "8/8/8/4k3/8/8/3r4/4K3 w - - 0 1";
    expect(boss({ turns: [], boards: [{ history: ["e1d2"], bases: [{ ply: 0, fen: rook }] }], side: "w" })).toMatchObject({ ok: true });
    expect(boss({ turns: [], boards: [{ history: ["e1d2", "e5e4"], bases: [{ ply: 0, fen: rook }] }], side: "w" })).toEqual({ ok: false, why: "an illegal board" });
  });

  it("a Chess960 stretch ends where gameEnd960 ends it: the third repetition, fifty moves, too little material (the delta review of #1192, D2)", () => {
    // (The usual start written with castling rights by file: Chess960's rules.)
    const start960 = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w HAha - 0 1";
    const on = (history: string[], fen = start960) => boss({ turns: [], boards: [{ history, bases: [{ ply: 0, fen }] }], side: "w" });
    expect(on(knights(4))).toMatchObject({ ok: true });
    expect(on([...knights(4), "g1f3"])).toEqual({ ok: false, why: "an illegal board" });
    // (D2: the knights out and back to the cap, claimed as a won boss battle.)
    const shuffle = knights(60);
    expect(boss({ turns: whiteTurns(shuffle, start960), boards: [{ history: shuffle, bases: [{ ply: 0, fen: start960 }] }], side: "w" }, true, 60 * MIN)).toEqual({ ok: false, why: "an illegal board" });
    expect(on(["g1f3"], "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w HAha - 99 50")).toMatchObject({ ok: true });
    expect(on(["g1f3", "g8f6"], "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w HAha - 99 50")).toEqual({ ok: false, why: "an illegal board" });
    // (The rook takes the knight and the king takes the rook: two kings left.)
    const rook = "k7/n7/8/8/8/8/8/RK6 w A - 0 1";
    expect(on(["a1a7", "a8a7"], rook)).toMatchObject({ ok: true });
    expect(on(["a1a7", "a8a7", "b1c2"], rook)).toEqual({ ok: false, why: "an illegal board" });
  });

  it("a base that changes nothing, or a pass that would start the repetition count again (the delta review of #1192, D1)", () => {
    // (D1: the knights out and back to the cap, a base every 8 plies that is the position the board is already in.)
    const shuffle = knights(60);
    const same = Array.from({ length: 15 }, (_, k) => ({ ply: (k + 1) * 8, fen: START_FEN }));
    expect(boss({ turns: whiteTurns(shuffle), boards: [{ history: shuffle, bases: same }], side: "w" }, true, 60 * MIN)).toEqual({ ok: false, why: "an illegal board" });
    expect(boss({ turns: [], boards: [{ history: knights(2), bases: [{ ply: 2, fen: line(knights(1)).fen }] }], side: "w" })).toEqual({ ok: false, why: "an illegal board" });
    // (A pass every 8 plies (the same pieces, the other side to move), the knights then out and back from the other side: the count
    // goes through each pass, so the start comes a third time by the second pass.)
    const black = START_FEN.replace(" w ", " b ");
    const segment = (k: number) => (k % 2 ? ["g8f6", "g1f3", "f6g8", "f3g1"] : ["g1f3", "g8f6", "f3g1", "f6g8"]);
    const passing = Array.from({ length: 15 }, (_, k) => [...segment(k), ...segment(k)]).flat();
    const passes = Array.from({ length: 14 }, (_, k) => ({ ply: (k + 1) * 8, fen: k % 2 ? START_FEN : black }));
    expect(boss({ turns: [], boards: [{ history: passing.slice(0, 16), bases: passes.slice(0, 1) }], side: "w" })).toMatchObject({ ok: true });
    expect(boss({ turns: [], boards: [{ history: passing, bases: passes }], side: "w" }, true, 60 * MIN)).toEqual({ ok: false, why: "an illegal board" });
  });

  it("a base never counts as a move of yours: 59 of your moves and a base or two don't show the cap's win (the delta review of #1192, S3)", () => {
    const cap = DEFAULT_SETTINGS.bossMaxMoves;
    const short = longGame(cap - 1);
    expect(boss({ turns: short.mine, boards: [{ history: short.history, bases: [{ ply: 0, fen: START_FEN }] }], side: "w" })).toEqual({ ok: true, turns: cap - 1, won: false });
    // (A burn after 1.e4 e5, then 58 more of your moves.)
    const burned = withoutPiece(line(["e2e4", "e7e5"]).fen, "f7");
    const after = longGame(cap - 2, 1, burned);
    const history = ["e2e4", "e7e5", ...after.history];
    expect(boss({ turns: [], boards: [{ history, bases: [{ ply: 0, fen: START_FEN }, { ply: 2, fen: burned }] }], side: "w" })).toEqual({ ok: true, turns: 0, won: false });
    const capped = longGame(cap);
    expect(boss({ turns: capped.mine, boards: [{ history: capped.history, bases: [{ ply: 0, fen: START_FEN }] }], side: "w" })).toEqual({ ok: true, turns: cap, won: true });
  });

  it("a 50 v 50's move limit counts the plies played, never a base's move number (the delta review of #1192, D3)", () => {
    // (D3: a base at ply 0 at move 60, then 15 moves of the tests' made-up game.)
    const game = madeUpGame(15);
    const log: SoloLog = { turns: game.mine, boards: [{ history: game.history, bases: [{ ply: 0, fen: START_FEN.replace(/ 1$/, " 60") }] }], side: "w" };
    expect(checkSoloLog(log, { mode: "crowd", won: true, ms: 30 * MIN })).toEqual({ ok: true, turns: 15, won: false });
  });

  it("a power's change that puts the board back to a position its game already had (the review of #1192, R2); a Revision says so", () => {
    // (R2: 60 x e2e4, each put back to the start by a base.)
    const r2: SoloLog = { turns: Array.from({ length: 30 }, () => [START_FEN, "e2e4"] as [string, string]), boards: [{ history: Array.from({ length: 60 }, () => "e2e4"), bases: Array.from({ length: 61 }, (_, ply) => ({ ply, fen: START_FEN })) }], side: "w" };
    expect(boss(r2, true, 30 * MIN)).toEqual({ ok: false, why: "an illegal board" });
    // (Folio's Revision puts the board back to the position after ply `from`, and the repetition counts through it, as gameEndWith
    // counts it: the start twice before it, a third time after it ends the game.)
    const before = [...knights(3)];
    const revised = { ply: 6, fen: START_FEN, from: 4 };
    expect(boss({ turns: [], boards: [{ history: [...before, ...knights(2)], bases: [revised] }], side: "w" })).toMatchObject({ ok: true });
    expect(boss({ turns: [], boards: [{ history: [...before, ...knights(2), "g1f3"], bases: [revised] }], side: "w" })).toEqual({ ok: false, why: "an illegal board" });
    // (A Revision to a position its ply didn't have; the same change without `from`: neither is a power's.)
    expect(boss({ turns: [], boards: [{ history: [...before, ...knights(2)], bases: [{ ...revised, from: 2 }] }], side: "w" })).toEqual({ ok: false, why: "an illegal board" });
    expect(boss({ turns: [], boards: [{ history: [...before, ...knights(2)], bases: [{ ply: 6, fen: START_FEN }] }], side: "w" })).toEqual({ ok: false, why: "an illegal board" });
  });

  it("more turns than the server's clock allows: SOLO_CHECK.minMsPerTurn each (a result sent again has no time to check)", () => {
    const n = good.turns.length;
    expect(boss(good, true, n * SOLO_CHECK.minMsPerTurn - 1)).toMatchObject({ ok: false, why: "too fast" });
    expect(boss(good, true, n * SOLO_CHECK.minMsPerTurn)).toMatchObject({ ok: true });
    expect(boss(good, true, null)).toMatchObject({ ok: true });
  });

  it("a record past the limits costs nothing to refuse (the review of #1192, R5: the old limits' biggest record took 0.8 s)", () => {
    const many = Array.from({ length: SOLO_CHECK.maxTurns + 1 }, () => [START_FEN, null]);
    expect(boss({ turns: many as [string, null][], boards: [{ history: [] }], side: "w" })).toMatchObject({ ok: false, why: "too long" });
    expect(boss({ turns: [], boards: Array.from({ length: SOLO_CHECK.maxBoards + 1 }, () => ({ history: [] })), side: "w" })).toMatchObject({ ok: false });
    expect(boss({ turns: [], boards: [{ history: Array.from({ length: SOLO_CHECK.maxPlies + 1 }, () => "g1f3") }], side: "w" })).toMatchObject({ ok: false });
    const full = Array.from({ length: SOLO_CHECK.maxPlies }, () => "g1f3");
    expect(boss({ turns: [], boards: Array.from({ length: Math.ceil((SOLO_CHECK.maxAllPlies + 1) / SOLO_CHECK.maxPlies) }, () => ({ history: full })), side: "w" })).toMatchObject({ ok: false, why: "too long" });
    // (R5: 400 turns, 12 boards of 1,000 plies with 200 bases each.)
    const shuffle = knights(250);
    const r5: SoloLog = {
      turns: Array.from({ length: 400 }, () => [START_FEN, "g1f3"] as [string, string]),
      boards: Array.from({ length: 12 }, () => ({ history: shuffle, bases: Array.from({ length: 200 }, (_, k) => ({ ply: k * 4, fen: START_FEN })) })),
      side: "w",
    };
    // (The delta review's D8: 8 Chess960 boards of the knights out and back, a base that changes nothing every 4 plies.)
    const start960 = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w HAha - 0 1";
    const per = SOLO_CHECK.maxAllPlies / SOLO_CHECK.maxBoards;
    const d8: SoloLog = {
      turns: Array.from({ length: SOLO_CHECK.maxTurns }, () => [start960, "b1c3"] as [string, string]),
      boards: Array.from({ length: SOLO_CHECK.maxBoards }, () => ({ history: knights(per / 2), bases: Array.from({ length: per / 4 }, (_, k) => ({ ply: k * 4, fen: start960 })) })),
      side: "w",
    };
    const t = performance.now();
    expect(boss(r5, true, 60 * MIN)).toMatchObject({ ok: false });
    expect(boss(d8, true, 60 * MIN)).toEqual({ ok: false, why: "an illegal board" });
    expect(performance.now() - t).toBeLessThan(100);
    // (The worst a record within the limits costs: a chess.js move for every ply and every turn's pick, about 0.1 ms each, so about
    // 100 ms at most (measured Dec 3: 85 to 110 ms for 800 plies with a power's change at every one and 150 picks not played; a median of
    // 63 ms (60 to 169) for 8 Chess960 boards of 100 plies each with no position twice, ended as gameEnd960 ends them, and 150 picks not played).
    // A real boss battle's record costs 10 to 20 ms.)
    expect(SOLO_CHECK.maxAllPlies + SOLO_CHECK.maxTurns).toBeLessThanOrEqual(1000);
  });
});

/**
 * A battle the boss kit plays, sent as SoloMatch.soloLog sends it: the crowd's real picks (the reveal's position and the pick), every
 * board (the latest of each, and one a new board replaced as it was), and the crowd's side as the runner set it.
 */
async function kitLog(battle: KitBattle): Promise<{ log: SoloLog; runner: MatchRunner | null; result: string | null }> {
  const seen = new Map<number, BoardState>();
  const done: BoardState[] = [];
  let runner: MatchRunner | null = null;
  const note = (r: MatchRunner) => {
    runner = r;
    for (const [id, b] of r.boards) {
      const was = seen.get(id);
      if (was && was !== b && !(b.history.length >= was.history.length && was.history.every((m, i) => b.history[i] === m))) done.push(was);
      seen.set(id, b);
    }
  };
  const turns: [string, string | null][] = [];
  const run = await runBattle(battle, null, note, (r, fen, move) => {
    note(r);
    turns.push([fen, move]);
  });
  if (runner) note(runner);
  const boards = [...done, ...seen.values()].map((b) => ({ history: b.history, ...(b.bases?.length ? { bases: b.bases } : {}) }));
  const side = (runner as MatchRunner | null)?.boss?.crowdSide ?? battle.side;
  return { log: { turns, boards, side }, runner, result: run.result };
}

describe("every boss's battle, as the boss kit plays it (solo's order of steps, his powers forced on early), passes the check", () => {
  for (const def of kitBosses()) {
    it(`${def.id}: its boards replay, and every pick of the crowd's is a turn the boards hold`, async () => {
      for (const battle of kitBattles(def, 20)) {
        const { log } = await kitLog(battle);
        const where = `${def.id}, ?power=${battle.test || "none"}, seed ${battle.seed}`;
        expect(checkSoloLog(log, { mode: "boss", won: false, ms: null }), where).toEqual({ ok: true, turns: log.turns.length, won: false });
      }
    }, 120_000);
  }
});

describe("every boss's battle to his move cap: a win at the cap (or by mate) stands (the review of #1192, S4)", () => {
  // (One battle a boss: the first of his kit battles to reach DEFAULT_SETTINGS.bossMaxMoves, the win claimed there; a boss none of
  // whose battles reaches it (the boss mates first, or a draw) claims what his last one gave. A pull request plays a share of the
  // bosses, as the kit's long lists: pairInSample.)
  for (const [i, def] of kitBosses().entries()) {
    (pairInSample(i) ? it : it.skip)(`${def.id}: the crowd's picks counted, the win shown`, async () => {
      for (const [k, battle] of kitBattles(def, DEFAULT_SETTINGS.bossMaxMoves).entries()) {
        const { log, runner, result } = await kitLog(battle);
        const capped = ((runner as MatchRunner | null)?.boss?.crowdMoves ?? 0) >= DEFAULT_SETTINGS.bossMaxMoves;
        if (!capped && k < kitBattles(def, DEFAULT_SETTINGS.bossMaxMoves).length - 1) continue;
        const won = capped || result === "crowd";
        const where = `${def.id}, ?power=${battle.test || "none"}, seed ${battle.seed}, ${capped ? "at the cap" : `ended ${result}`}`;
        expect(checkSoloLog(log, { mode: "boss", won, ms: null }), where).toEqual({ ok: true, turns: log.turns.length, won });
        return;
      }
    }, 300_000);
  }
});
