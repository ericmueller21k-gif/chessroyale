import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { CROWD_SETTINGS, DEFAULT_SETTINGS, midgameVote, pregameVotes, type Settings } from "@chessroyale/core";
import { START_FEN, applyMove, baseAt, checkSoloLog, isChess960Fen, legalMoves, type UciEngine } from "@chessroyale/chess";
import { loadOpenings, SoloMatch } from "../src/solo.ts";

// (The opening library is its own chunk, loaded on first use: solo.ts.)
beforeAll(() => loadOpenings());

/**
 * An honest solo game passes the server's check as the app sends it (SoloMatch.soloLog; chess's checkSoloLog; the delta review of
 * #1192, S3): a record the check refuses pays nothing at all, so a rule that refuses a real game costs an honest player everything for
 * it. The boss kit plays every boss's battle through the check (solo-check.test.ts); these play the two other solo modes on the app's
 * own SoloMatch: a 50 v 50 from a Freestyle start, started over by the vote after the first cut (a new board under the same id, the old
 * one kept as it stood at your last turn on it), and a Classic game.
 */
describe("an honest solo game's record passes the check (soloLog, checkSoloLog)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", () => Promise.reject(new Error("offline")));
    vi.stubGlobal("location", { search: "" });
    vi.stubGlobal("Worker", class { onmessage = null; onerror = null; postMessage() {} terminate() {} });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  /**
   * The moves that don't end the game (no mate or stalemate; all of them when every move does). Near-random play mated before the
   * first cut about 1 game in 270 (3 of 800 seeded games, Dec 5), so the restart vote was never held: nobody here ends it early.
   */
  const calmAt = new Map<string, string[]>();
  const calm = (fen: string) => {
    let moves = calmAt.get(fen);
    if (!moves) {
      const all = legalMoves(fen);
      const ok = all.filter((m) => legalMoves(applyMove(fen, m)).length > 0);
      calmAt.set(fen, (moves = ok.length ? ok : all));
    }
    return moves;
  };
  /** A stand-in engine: the bots' searches list the first calm moves; your pick (the last calm move) scores best, so you stay in. */
  const engine = {
    topMoves: async (fen: string, n: number) => calm(fen).slice(0, n).map((move) => ({ move, expected: 0.5 })),
    scoreMoves: async (fen: string, moves: string[]) => moves.map((move) => ({ move, expected: move === calm(fen).at(-1) ? 0.9 : 0.5 })),
    scoreMovesAt: async (fen: string, moves: string[]) => moves.map((move) => ({ move, expected: move === calm(fen).at(-1) ? 0.9 : 0.5 })),
    topMovesAt: async (fen: string) => calm(fen).slice(0, 1).map((move) => ({ move, expected: 0.5 })),
    playAtElo: async (fen: string) => calm(fen)[0]!,
  } as unknown as UciEngine;

  /** Plays to the results: your pick on each of your turns (the last calm move), and your vote in each vote (`votes`: by its id). */
  async function playOut(m: SoloMatch, votes: Record<string, string> = {}): Promise<{ held: string[] }> {
    const held: string[] = [];
    let voted = "";
    for (let i = 0; i < 20_000 && m.phase.kind !== "results"; i++) {
      const p = m.phase;
      if (p.kind === "play") {
        const fen = (p as { board: { fen: string } }).board.fen;
        const allowed = m.runner.crowdAllowed() ?? legalMoves(fen);
        const mine = calm(fen).at(-1)!;
        m.submit(allowed.includes(mine) ? mine : allowed[0]!);
      } else if (p.kind === "vote" && p.vote.result === null && voted !== p.vote.key) {
        const def = p.vote.id === "restart" || p.vote.id === "time" ? midgameVote(p.vote.id, m.settings) : pregameVotes(m.settings)[p.vote.index]!;
        held.push(def.id);
        voted = p.vote.key;
        const option = def.options.findIndex((o) => o.id === votes[def.id]);
        if (option >= 0) m.castVote(option);
      } else if (p.kind === "stageBreak" && m.settings.mode !== "crowd") m.continueFromBreak(); // (Classic's Next.)
      await vi.advanceTimersByTimeAsync(250);
    }
    expect(m.phase.kind).toBe("results");
    return { held };
  }

  for (const [start, restart, what] of [
    ["freestyle", "random", "a Freestyle start, started over after the first cut on a new shuffle"],
    ["normal", "restart", "the usual start, started over after the first cut from the same start (its positions come again on the new board)"],
  ] as const) {
    it(`a 50 v 50 from ${what}`, async () => {
      // (The bots don't vote (voteBotSkip), so yours decides.)
      const settings = { ...DEFAULT_SETTINGS, ...CROWD_SETTINGS, augments: true, voteBotSkip: 1 } as Settings;
      const m = new SoloMatch([engine], "Ann", settings);
      m.start();
      const { held } = await playOut(m, { start, restart });
      expect(held).toContain("restart");
      const log = m.soloLog();
      // (The game as it ended, and the board the restart replaced.)
      expect(log.boards!.length).toBe(2);
      const starts = log.boards!.map((b) => baseAt(0, b.bases).fen);
      if (start === "freestyle") {
        expect(starts.every(isChess960Fen)).toBe(true);
        expect(starts[0]).not.toBe(starts[1]);
      } else expect(starts).toEqual([START_FEN, START_FEN]);
      expect(log.turns.length).toBeGreaterThan(10);
      expect(checkSoloLog(log, { mode: "crowd", won: false, ms: null })).toEqual({ ok: true, turns: log.turns.length, won: false });
      m.dispose();
    }, 120_000);
  }

  it("a Classic game", async () => {
    const m = new SoloMatch([engine], "Ann", { ...DEFAULT_SETTINGS } as Settings);
    m.start();
    await playOut(m);
    const log = m.soloLog();
    expect(log.boards).toBeUndefined();
    expect(log.turns.length).toBeGreaterThan(5);
    expect(checkSoloLog(log, { mode: "classic", won: true, ms: null })).toEqual({ ok: true, turns: log.turns.length, won: false });
    m.dispose();
  }, 120_000);
});
