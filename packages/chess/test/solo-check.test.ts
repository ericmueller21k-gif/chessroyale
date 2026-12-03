import { describe, expect, it } from "vitest";
import { CROWD_SETTINGS, DEFAULT_SETTINGS, SOLO_CHECK } from "@chessroyale/core";
import { START_FEN, applyMove, chess960Fen, checkSoloLog, withoutPiece, type BoardState, type MatchRunner, type SoloLog } from "../src/index.ts";
import { kitBattles, kitBosses, runBattle } from "./boss-kit-lib.ts";

/**
 * A solo game's check before it pays (Dec 3, the money review's issue 1; solo-check.ts, SOLO_CHECK): the server replays what the
 * device sends. A real game must always pass (every boss's battle, as the boss kit plays it); a made-up one that isn't a game of
 * chess, or claims more than its boards hold, mustn't.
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

describe("what the check takes", () => {
  it("a boss battle won by mate: every move legal, your turns counted, the win shown", () => {
    expect(boss({ turns: whiteTurns(SCHOLAR), boards: [{ history: SCHOLAR }], side: "w" })).toEqual({ ok: true, turns: 4, won: true });
    // (Lost: the board shows his mate, so a claimed win doesn't stand; the game still counts.)
    const fools = ["f2f3", "e7e5", "g2g4", "d8h4"];
    expect(boss({ turns: whiteTurns(fools), boards: [{ history: fools }], side: "w" })).toEqual({ ok: true, turns: 2, won: false });
    // (As Black, his mate is yours.)
    expect(boss({ turns: [], boards: [{ history: fools }], side: "b" })).toEqual({ ok: true, turns: 0, won: true });
  });

  it("a win with no mate stands only where the battle's cap could have ended it: DEFAULT_SETTINGS.bossMaxMoves of your moves", () => {
    const shuffle = (n: number) => Array.from({ length: n }, (_, i) => [["g1f3", "g8f6"], ["f3g1", "f6g8"]][i % 2]!).flat();
    const short = shuffle(DEFAULT_SETTINGS.bossMaxMoves - 1);
    expect(boss({ turns: whiteTurns(short), boards: [{ history: short }], side: "w" })).toEqual({ ok: true, turns: DEFAULT_SETTINGS.bossMaxMoves - 1, won: false });
    const capped = shuffle(DEFAULT_SETTINGS.bossMaxMoves);
    expect(boss({ turns: whiteTurns(capped), boards: [{ history: capped }], side: "w" })).toEqual({ ok: true, turns: DEFAULT_SETTINGS.bossMaxMoves, won: true });
    // (A 50 v 50: its move limit, by the last position's move number.)
    const limit = CROWD_SETTINGS.crowdMoveLimit!;
    const crowd = (h: string[]) => checkSoloLog({ turns: [], boards: [{ history: h }], side: "w" }, { mode: "crowd", won: true, ms: null });
    expect(crowd(shuffle(limit - 2))).toMatchObject({ ok: true, won: false });
    expect(crowd(shuffle(limit - 1))).toMatchObject({ ok: true, won: true });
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

  it("your turns are counted up to what the boards hold (a turn a board can't have had isn't paid), never refused for it", () => {
    const turns = whiteTurns(SCHOLAR);
    // (Four turns on a board of one move of yours: two counted, one a board may end on a turn not played yet.)
    expect(boss({ turns, boards: [{ history: ["e2e4"] }], side: "w" }, false)).toEqual({ ok: true, turns: 2, won: false });
  });

  it("Classic: its turns, each legal where it was played; the win is the device's (no boards to show it)", () => {
    expect(checkSoloLog({ turns: whiteTurns(SCHOLAR) }, { mode: "classic", won: true, ms: 10 * MIN })).toEqual({ ok: true, turns: 4, won: true });
    expect(checkSoloLog({ turns: [[START_FEN, "e2e5"]] }, { mode: "classic", won: true, ms: 10 * MIN })).toEqual({ ok: false, why: "an illegal move" });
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

  it("more turns than the server's clock allows: SOLO_CHECK.minMsPerTurn each (a result sent again has no time to check)", () => {
    const n = good.turns.length;
    expect(boss(good, true, n * SOLO_CHECK.minMsPerTurn - 1)).toMatchObject({ ok: false, why: "too fast" });
    expect(boss(good, true, n * SOLO_CHECK.minMsPerTurn)).toMatchObject({ ok: true });
    expect(boss(good, true, null)).toMatchObject({ ok: true });
  });

  it("a record past the limits costs nothing to refuse", () => {
    const many = Array.from({ length: SOLO_CHECK.maxTurns + 1 }, () => [START_FEN, null]);
    expect(boss({ turns: many as [string, null][], boards: [{ history: [] }], side: "w" })).toMatchObject({ ok: false, why: "too long" });
    expect(boss({ turns: [], boards: Array.from({ length: SOLO_CHECK.maxBoards + 1 }, () => ({ history: [] })), side: "w" })).toMatchObject({ ok: false });
    expect(boss({ turns: [], boards: [{ history: Array.from({ length: SOLO_CHECK.maxPlies + 1 }, () => "g1f3") }], side: "w" })).toMatchObject({ ok: false });
  });
});

describe("every boss's battle, as the boss kit plays it (solo's order of steps, his powers forced on early), passes the check", () => {
  for (const def of kitBosses()) {
    it(`${def.id}: its boards replay, and every turn of the crowd's is one the boards hold`, async () => {
      for (const battle of kitBattles(def, 20)) {
        // (As SoloMatch.soloLog keeps them: the latest of each board, and one a new board replaced as it was.)
        const seen = new Map<number, BoardState>();
        const done: BoardState[] = [];
        let runner: MatchRunner | null = null;
        const note = (r: MatchRunner) => {
          for (const [id, b] of r.boards) {
            const was = seen.get(id);
            if (was && was !== b && !(b.history.length >= was.history.length && was.history.every((m, i) => b.history[i] === m))) done.push(was);
            seen.set(id, b);
          }
        };
        const turns: [string, null][] = [];
        await runBattle(battle, null, (r, fen, who) => {
          runner = r;
          note(r);
          if (who === "crowd") turns.push([fen, null]);
        });
        if (runner) note(runner);
        const boards = [...done, ...seen.values()].map((b) => ({ history: b.history, ...(b.bases?.length ? { bases: b.bases } : {}) }));
        const where = `${def.id}, ?power=${battle.test || "none"}, seed ${battle.seed}`;
        expect(checkSoloLog({ turns, boards, side: battle.side }, { mode: "boss", won: false, ms: null }), where).toEqual({ ok: true, turns: turns.length, won: false });
      }
    }, 120_000);
  }
});
