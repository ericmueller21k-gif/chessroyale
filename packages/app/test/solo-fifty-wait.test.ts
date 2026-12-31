import { beforeAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS, RAID_SETTINGS, modeSettings, type Settings } from "@chessroyale/core";
import { legalMoves, type UciEngine } from "@chessroyale/chess";
import { loadOpenings, SoloMatch } from "../src/solo.ts";

// (The opening library is its own chunk, loaded on first use: solo.ts.)
beforeAll(() => loadOpenings());

/** A stand-in engine: its searches answer at once with the first legal moves. */
const engine = {
  topMoves: async (fen: string, n: number) => legalMoves(fen).slice(0, n).map((move) => ({ move, expected: 0.5 })),
  scoreMoves: async (_fen: string, moves: string[]) => moves.map((move) => ({ move, expected: 0.5 })),
  topMovesAt: async (fen: string) => legalMoves(fen).slice(0, 1).map((move) => ({ move, expected: 0.5 })),
  playAtElo: async (fen: string) => legalMoves(fen)[0]!,
} as unknown as UciEngine;

describe("a solo 50 v 50's turn", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", () => Promise.reject(new Error("offline")));
    vi.stubGlobal("location", { search: "" });
    // (Maia's worker never answers: its loading step ends, then the boss plays Stockfish.)
    vi.stubGlobal("Worker", class { onmessage = null; onerror = null; postMessage() {} terminate() {} });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("is revealed as soon as it's scored, yours and the other team's (Dec 31: it waited 1.26 s and 0.66 s for the bots' marks)", async () => {
    const m = new SoloMatch([engine], "Ann", { ...DEFAULT_SETTINGS, ...modeSettings("crowd", { augments: false }) } as Settings);
    const waits: Record<string, number> = {};
    let scoringAt = 0;
    let kind = "";
    let turn = "";
    m.subscribe(() => {
      if (m.phase.kind === kind) return;
      kind = m.phase.kind;
      if (kind === "play" || kind === "watching") turn = kind;
      if (kind === "scoring") scoringAt = Date.now();
      if (kind === "reveal") waits[turn] = Date.now() - scoringAt;
    });
    m.start();
    for (let i = 0; i < 1200 && Object.keys(waits).length < 2; i++) {
      const p = m.phase;
      if (p.kind === "play") m.submit(legalMoves(p.board.fen)[0]!);
      await vi.advanceTimersByTimeAsync(50);
    }
    expect(Object.keys(waits).sort()).toEqual(["play", "watching"]);
    for (const [who, ms] of Object.entries(waits)) expect(ms, who).toBeLessThanOrEqual(100);
    m.dispose();
  }, 30_000);

  it("not a boss battle's: a Solo raid still waits for the bots' marks, every one lit before the reveal", async () => {
    const m = new SoloMatch([engine], "Ann", { ...DEFAULT_SETTINGS, ...RAID_SETTINGS, bossFixedElo: 1600, bossId: "gingerbread" } as Settings, false, true);
    let [scoringAt, waited, marks, alive] = [0, -1, 0, 0];
    m.subscribe(() => {
      if (m.phase.kind === "scoring" && !scoringAt) [scoringAt, alive] = [Date.now(), m.runner.alive().length];
      if (m.phase.kind === "scoring") marks = m.done.size;
      if (m.phase.kind === "reveal" && waited < 0) waited = Date.now() - scoringAt;
    });
    m.start();
    for (let i = 0; i < 1200 && waited < 0; i++) {
      const p = m.phase;
      if (p.kind === "play") m.submit((m.runner.crowdAllowed() ?? legalMoves(p.board.fen))[0]!);
      await vi.advanceTimersByTimeAsync(50);
    }
    expect(waited).toBeGreaterThanOrEqual(1_200);
    expect(alive).toBe(50);
    expect(marks).toBe(alive);
    m.dispose();
  }, 30_000);
});
