import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { BOSS_POWERS, TOWER_SHOP, bestMoveTickets, mulberry32, type Settings } from "@chessroyale/core";
import { MatchRunner, bestMoveFound, legalMoves, type EngineLike } from "../src/index.ts";
import { KIT_OPENING, kitSettings } from "./boss-kit-lib.ts";

/**
 * Best-move tickets and the Crystal Ball's helped moves (v2, Dec 7, phase C; chess tower-best.ts, tower-uses.ts, the runner's
 * countBestMoves and useTowerItem): the rules against the design's measurement (mockups/tower-shop-v2/best-move-gap.mjs, the fair-play
 * bank at a gap of 0.10), and through the runner: none before your 9th move, at most 3 a floor, never a move the Crystal Ball showed, and
 * the cap of helped moves whatever a client sends.
 */

interface BankPosition {
  ply: number;
  fen: string;
  last: string | null;
  lastCap: boolean;
  top: [string, number][];
}

describe("best moves: the rules (pure)", () => {
  const turn = { fenBefore: "r1bqk1nr/ppp2ppp/3p2n1/1P2P3/3pN3/P7/1BPP1PPP/R2QKB1R w KQkq - 0 11", crowdMoves: 10, lastCapture: null, scored: [{ move: "b2d4", expected: 0.62 }, { move: "a3a4", expected: 0.5 }] };
  it("your 9th move on, the best by the gap and played, not decided, not a recapture, not out of check", () => {
    expect(bestMoveFound({ ...turn, move: "b2d4" })).toBe(true);
    expect(bestMoveFound({ ...turn, move: "a3a4" })).toBe(false);
    expect(bestMoveFound({ ...turn, move: null })).toBe(false);
    // (Your 9th move has 8 made before it.)
    expect(bestMoveFound({ ...turn, move: "b2d4", crowdMoves: TOWER_SHOP.bestMove.fromMove - 1 })).toBe(true);
    expect(bestMoveFound({ ...turn, move: "b2d4", crowdMoves: TOWER_SHOP.bestMove.fromMove - 2 })).toBe(false);
    expect(bestMoveFound({ ...turn, move: "b2d4", scored: [{ move: "b2d4", expected: 0.55 }, { move: "a3a4", expected: 0.5 }] })).toBe(false);
    expect(bestMoveFound({ ...turn, move: "b2d4", scored: [{ move: "b2d4", expected: 0.97 }, { move: "a3a4", expected: 0.5 }] })).toBe(false);
    expect(bestMoveFound({ ...turn, move: "b2d4", lastCapture: "d4" })).toBe(false);
    expect(bestMoveFound({ ...turn, move: "b2d4", lastCapture: "e4" })).toBe(true);
    expect(bestMoveFound({ ...turn, move: "b2d4", scored: [{ move: "b2d4", expected: 0.62 }] })).toBe(false);
    // (Out of check: the White king on e1 checked by a rook on e8.)
    expect(bestMoveFound({ ...turn, fenBefore: "4r1k1/8/8/8/8/8/8/R3K3 w - - 0 30", move: "e1d2", scored: [{ move: "e1d2", expected: 0.6 }, { move: "e1f2", expected: 0.4 }] })).toBe(false);
    expect(bestMoveTickets(TOWER_SHOP.bestMove.perFloor + 2)).toBe(TOWER_SHOP.bestMove.perFloor);
    expect([bestMoveTickets(2), bestMoveTickets(0), bestMoveTickets(-1), bestMoveTickets(1.5), bestMoveTickets("3")]).toEqual([2, 0, 0, 0, 0]);
  });

  it("calibrated at the design's one setting: on the fair-play bank, a gap of 0.10 qualifies 120 of the 960 positions after move 8 (12.5%), rule 3 leaving out 75 (best-move-gap.out.md)", () => {
    expect(TOWER_SHOP.bestMove.gap).toBe(0.1);
    const bank = JSON.parse(gunzipSync(readFileSync(new URL("../../sim/data/fairplay-bank.json.gz", import.meta.url))).toString()) as { positions: BankPosition[] }[];
    const after8 = bank.flatMap((g) => g.positions).filter((p) => p.ply >= 16);
    // (The side to move's moves made: half the game's plies, rounded down.)
    const asTurn = (p: BankPosition) => ({
      fenBefore: p.fen,
      scored: p.top.map(([move, expected]) => ({ move, expected })),
      move: p.top[0]?.[0] ?? null,
      crowdMoves: Math.floor(p.ply / 2),
      lastCapture: p.lastCap && p.last ? p.last.slice(2, 4) : null,
    });
    const gapOnly = after8.filter((p) => p.top.length >= 2 && p.top[0]![1] - p.top[1]![1] >= TOWER_SHOP.bestMove.gap);
    const found = after8.filter((p) => bestMoveFound(asTurn(p)));
    expect(after8).toHaveLength(960);
    expect(found).toHaveLength(120);
    expect(gapOnly.length - found.length).toBe(75);
  });
});

/** The move the stand-in engine calls best in `fen` among `moves`: one picked by the position (so a game doesn't go round in circles). */
function bestOf(fen: string, moves: readonly string[]): string {
  let h = 0;
  for (const ch of fen.split(" ")[0]!) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return [...moves].sort()[h % moves.length]!;
}

/**
 * An engine whose numbers make every turn a best move's: one move (bestOf) scores 0.6, every other 0.45 (a gap of 0.15, not decided). The
 * bosses play their best the same way.
 */
function gapEngine(): EngineLike {
  const ranked = (fen: string) => {
    const moves = legalMoves(fen).sort();
    const top = bestOf(fen, moves);
    return [top, ...moves.filter((m) => m !== top)].map((move, i) => ({ move, expected: i === 0 ? 0.6 : 0.45 }));
  };
  return {
    topMoves: async (fen, n) => ranked(fen).slice(0, n),
    scoreMoves: async (fen, moves) => ranked(fen).filter((m) => moves.includes(m.move)),
    topMovesAt: async (fen, n) => ranked(fen).slice(0, n),
    playAtElo: async (fen) => ranked(fen)[0]?.move ?? "0000",
  };
}

const runner = (towerItems: Settings["towerItems"], seed = 4, boss = "gingerbread", test = "", entrants = [{ id: "h0", name: "H", isBot: false }]) =>
  new MatchRunner({
    settings: kitSettings({ boss, test, maxMoves: 60 }, { towerFloor: 3, towerItems }),
    rng: mulberry32(seed),
    engines: [gapEngine()],
    library: [KIT_OPENING],
    entrants,
    raidSide: "w",
  });

/** Plays the crowd's turn with its best move (the bosses' turn and any steps first): the turn's report, or null once the battle is over. */
/** Plays on to the crowd's turn (the bosses' steps and move, the steps as the crowd's turn begins), dealt: false once the battle is over. */
async function toCrowdTurn(r: MatchRunner): Promise<boolean> {
  const engines = [gapEngine()];
  for (let i = 0; i < 40; i++) {
    if (r.isOver() || r.stageComplete()) return false;
    if (r.bossToMove()) {
      if (r.nextStep("hisTurn")) await r.playStep(engines, "hisTurn");
      else await r.playBoss(engines[0]!);
      continue;
    }
    if (r.nextStep()) {
      await r.playStep(engines);
      continue;
    }
    r.deal();
    return true;
  }
  return false;
}

/** Plays the crowd's turn, every one of `ids` picking its best move (the bosses' turn and any steps first): the turn's report, or null once the battle is over. */
async function bestTurn(r: MatchRunner, ids = ["h0"]) {
  if (!(await toCrowdTurn(r))) return null;
  const fen = r.boards.get(r.state.boards[0]!)!.fen;
  const move = bestOf(fen, r.crowdAllowed() ?? legalMoves(fen));
  return r.score(new Map(ids.map((id) => [id, { move, thinkMs: 1000 }])));
}

/** Whether the turn just scored (its report's board) was a best move by the rules alone (tower-best.ts), the square taken on before it as given. */
const qualified = (rep: Awaited<ReturnType<MatchRunner["score"]>>, lastCapture: string | null) => {
  const b = rep.boards[0]!;
  return bestMoveFound({ fenBefore: b.fenBefore, scored: b.scored, move: b.result.playedMove, crowdMoves: TOWER_SHOP.bestMove.fromMove - 1, lastCapture });
};
const takenOn = (r: MatchRunner) => {
  const board = r.boards.get(r.state.boards[0]!)!;
  return board.captures?.find((c) => c.ply === board.history.length)?.to ?? null;
};

describe("best moves and the Crystal Ball through the runner (a tower floor)", () => {
  it("none before your 9th move; at most 3 a floor; the turn the Crystal Ball helped never counts, and isn't a power turn", async () => {
    const r = runner([{ item: "crystal-ball", holder: "you" }]);
    while ((r.boss?.crowdMoves ?? 0) < TOWER_SHOP.bestMove.fromMove - 1 && !r.boss?.result) expect(await bestTurn(r)).not.toBeNull();
    expect(r.boss!.result).toBeFalsy();
    expect(r.state.bestMoves).toBeUndefined();
    // (Your 9th move: the Crystal Ball first, on your turn, for you.)
    expect(await toCrowdTurn(r)).toBe(true);
    expect(r.useRefusal("you", "crystal-ball", false, "h0")).toBe(null);
    expect(r.useTowerItem("you", "crystal-ball", "h0")).toBe(true);
    expect(r.state.towerItems?.[0]?.used).toEqual({ at: TOWER_SHOP.bestMove.fromMove - 1, by: "h0" });
    const fen = r.boards.get(r.state.boards[0]!)!.fen;
    const helped = await r.score(new Map([["h0", { move: bestOf(fen, r.crowdAllowed() ?? legalMoves(fen)), thinkMs: 1000 }]]));
    expect(helped.boards[0]!.power).toBeFalsy();
    expect(r.state.bestMoves?.h0 ?? 0).toBe(0);
    // (Used once a floor.)
    expect(r.useRefusal("you", "crystal-ball", false, "h0")).toBe("used");
    let counted = 0;
    for (let i = 0; i < 30 && !r.boss?.result; i++) {
      const before = r.state.bestMoves?.h0 ?? 0;
      const rep = await bestTurn(r);
      if (!rep) break;
      const after = r.state.bestMoves?.h0 ?? 0;
      if (after > before) {
        counted++;
        expect(rep.boards[0]!.power).toBeFalsy();
        expect(rep.boards[0]!.king).toBeFalsy();
      }
      expect(after).toBeLessThanOrEqual(TOWER_SHOP.bestMove.perFloor);
    }
    expect(counted).toBeGreaterThan(0);
    expect(r.state.bestMoves?.h0).toBe(Math.min(counted, TOWER_SHOP.bestMove.perFloor));
    // (The view carries them: a party's result screen says each member's own.)
    expect(r.bossView()!.bestMoves?.h0).toBe(r.state.bestMoves?.h0);
  }, 60_000);

  it("the cap of helped moves holds whatever a client sends: five Crystal Balls listed for one player give three helped moves, each on its own turn", async () => {
    const five = Array.from({ length: 5 }, () => ({ item: "crystal-ball", holder: "you" }));
    const r = runner(five);
    const used: boolean[] = [];
    for (let turn = 0; turn < 5 && !r.boss?.result; turn++) {
      if (!(await toCrowdTurn(r))) break;
      // (Two tries a turn: the second never helps the same move again.)
      used.push(r.useTowerItem("you", "crystal-ball", "h0"));
      expect(r.useTowerItem("you", "crystal-ball", "h0")).toBe(false);
      const fen = r.boards.get(r.state.boards[0]!)!.fen;
      await r.score(new Map([["h0", { move: bestOf(fen, r.crowdAllowed() ?? legalMoves(fen)), thinkMs: 1000 }]]));
    }
    // (One of each item goes into a floor in play; a list with five (a client that sends more) still gives three.)
    expect(used).toEqual([true, true, true, false, false]);
    expect((r.state.towerItems ?? []).filter((p) => p.used?.by === "h0").map((p) => p.used!.at)).toEqual([0, 1, 2]);
    expect(TOWER_SHOP.helpedMax).toBe(3);
    expect(r.useRefusal("you", "crystal-ball", false, "h0")).toBe("helped");
  }, 60_000);

  it("a turn the Crystal Ball helped anyone counts no best move for anyone: Ann uses it, Bo plays the same move, and neither earns one (the review of #1319, m2)", async () => {
    const two = ["h0", "h1"];
    const r = runner([{ item: "crystal-ball", holder: "ann" }], 4, "gingerbread", "", [{ id: "h0", name: "Ann", isBot: false }, { id: "h1", name: "Bo", isBot: false }]);
    while ((r.boss?.crowdMoves ?? 0) < TOWER_SHOP.bestMove.fromMove - 1 && !r.boss?.result) expect(await bestTurn(r, two)).not.toBeNull();
    expect(r.state.bestMoves).toBeUndefined();
    // (Your 9th move: Ann's Crystal Ball, and both pick the move it shows.)
    expect(await toCrowdTurn(r)).toBe(true);
    const lastCapture = takenOn(r);
    expect(r.useTowerItem("ann", "crystal-ball", "h0")).toBe(true);
    const fen = r.boards.get(r.state.boards[0]!)!.fen;
    const move = bestOf(fen, r.crowdAllowed() ?? legalMoves(fen));
    const rep = await r.score(new Map(two.map((id) => [id, { move, thinkMs: 1000 }])));
    // (A best move by the rules, on a turn that isn't a power turn: only the ball keeps it from counting, for Bo as for Ann.)
    expect(qualified(rep, lastCapture)).toBe(true);
    expect(rep.boards[0]!.power).toBeFalsy();
    expect(r.state.bestMoves).toBeUndefined();
    // (The turns after it count for both alike.)
    for (let i = 0; i < 20 && !(r.state.bestMoves?.h0 ?? 0) && !r.boss?.result; i++) if (!(await bestTurn(r, two))) break;
    expect(r.state.bestMoves?.h0 ?? 0).toBeGreaterThan(0);
    expect(r.state.bestMoves?.h1).toBe(r.state.bestMoves?.h0);
  }, 60_000);

  it("a best move that Folio's Revision crosses out earns nothing: the board goes back, and so does the ticket (the review of #1319, m1)", async () => {
    const was = BOSS_POWERS.revisionFrom;
    // (Revision comes right after your 9th move, the first that can count.)
    (BOSS_POWERS as { revisionFrom: number }).revisionFrom = TOWER_SHOP.bestMove.fromMove;
    try {
      const r = runner([], 4, "folio", "revision");
      while ((r.boss?.crowdMoves ?? 0) < TOWER_SHOP.bestMove.fromMove - 1 && !r.boss?.result) expect(await bestTurn(r)).not.toBeNull();
      expect(r.state.bestMoves).toBeUndefined();
      expect(await toCrowdTurn(r)).toBe(true);
      const lastCapture = takenOn(r);
      const fen = r.boards.get(r.state.boards[0]!)!.fen;
      const rep = await r.score(new Map([["h0", { move: bestOf(fen, r.crowdAllowed() ?? legalMoves(fen)), thinkMs: 1000 }]]));
      expect(qualified(rep, lastCapture)).toBe(true);
      // (Crossed out by Revision: a power turn.)
      expect(rep.boards[0]!.power).toBe(true);
      expect(r.state.bestMoves).toBeUndefined();
    } finally {
      (BOSS_POWERS as { revisionFrom: number }).revisionFrom = was;
    }
  }, 60_000);
});
