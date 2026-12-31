import { beforeAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS, modeSettings, type Settings } from "@chessroyale/core";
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
});
