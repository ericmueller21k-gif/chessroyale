import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CROWD_CUTS, CROWD_MIDGAME, CROWD_START, DEFAULT_SETTINGS, PREGAME_VOTES, modeSettings, mulberry32, type Settings } from "@chessroyale/core";
import { FREESTYLE_OPENING, MatchRunner, START_FEN, baseAt, legalMoves, moveNumber, type EngineLike, type Opening } from "../src/index.ts";

// The 50 v 50's two votes during the game (Eric, Dec 3; docs/decisions/2026-12-03-crowd-midgame-votes.md): what each option does
// to the match on the runner (MatchRunner.applyMidgame), the same for the lobby and solo.

const library = JSON.parse(readFileSync(new URL("../data/openings.json", import.meta.url), "utf8")) as Opening[];
const hash = (s: string) => {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0) / 4294967296;
};
const fake: EngineLike = {
  async topMoves(fen, n) {
    return legalMoves(fen)
      .map((move) => ({ move, expected: 0.3 + 0.4 * hash(fen + move) }))
      .sort((a, b) => b.expected - a.expected)
      .slice(0, n);
  },
  async scoreMoves(fen, moves) {
    return moves.map((move) => ({ move, expected: 0.3 + 0.4 * hash(fen + move) }));
  },
};
const crowd: Settings = { ...DEFAULT_SETTINGS, ...modeSettings("crowd"), augments: true };
const entrants = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `b${i}`, name: `B${i}`, isBot: true, skill: 1 + (i % 20) }));
const startOption = (id: string) => PREGAME_VOTES.find((v) => v.id === "start")!.options.find((o) => o.id === id)!.patch;
const speed = (id: string) => PREGAME_VOTES.find((v) => v.id === "speed")!.options.find((o) => o.id === id)!.patch;

/** A runner played to just after its `cut`th cut, as the lobby and solo play it. */
async function toCut(settings: Settings, cut: number, seed = 5) {
  const runner = new MatchRunner({ settings, rng: mulberry32(seed), engines: [fake], library, entrants: entrants(100) });
  let cuts = 0;
  while (cuts < cut) {
    if (runner.endGameIfOver()) throw new Error("the game ended early");
    runner.deal();
    await runner.score(new Map());
    if (runner.endGameIfOver()) throw new Error("the game ended early");
    if (runner.stageComplete()) {
      runner.endStage();
      cuts++;
    }
  }
  return runner;
}
const board = (r: MatchRunner) => r.boards.get(r.state.boards[0]!)!;

describe("the 50 v 50's votes during the game on the runner (applyMidgame)", () => {
  it("Continue and Same time change nothing", async () => {
    const r = await toCut(crowd, 1);
    const before = JSON.stringify(r.snapshot());
    expect(r.applyMidgame("restart", "continue")).toEqual({});
    expect(r.applyMidgame("time", "same")).toEqual({});
    expect(JSON.stringify(r.snapshot())).toBe(before);
  }, 60_000);

  it("Restart: this game's start on a new board; the next cut after the new game's move 18 as before, the opening allowance again; scores stay, banks refill", async () => {
    const settings = { ...crowd, ...speed("blitz") };
    const r = await toCut(settings, 1);
    const old = board(r);
    expect(moveNumber(old.fen)).toBe(15);
    const scores = r.state.players.map((p) => [p.id, p.stageScore, p.streak, p.powerUps, p.alive]);
    // (Banks spent on the first 14 moves.)
    r.state = { ...r.state, players: r.state.players.map((p) => ({ ...p, bankMs: 1000 })) };
    const patch = r.applyMidgame("restart", "restart");
    expect(patch).toEqual({ crowdStageFrom: { stage: 1, move: 0 } });
    const b = board(r);
    expect(b.fen).toBe(START_FEN);
    expect(b.history).toEqual([]);
    expect(b.generation).toBe(old.generation + 1);
    expect(r.state.players.map((p) => [p.id, p.stageScore, p.streak, p.powerUps, p.alive])).toEqual(scores);
    for (const p of r.alive()) expect(p.bankMs).toBe(300_000);
    // The 34 a side play the new game's moves 1-18, then the cuts as before, to 23 a side.
    let plies = 0;
    while (!r.stageComplete()) {
      r.deal();
      const report = await r.score(new Map());
      // The opening allowance is back on the new game's first moves (its own move number).
      if (plies === 0) expect(report.boards[0]!.result.players.some((p) => (p.counted ?? p.loss ?? 0) < (p.loss ?? 0))).toBe(true);
      plies++;
    }
    expect(plies).toBe(36);
    expect(moveNumber(board(r).fen)).toBe(19);
    r.endStage();
    expect(r.alive().filter((p) => p.colour === "w").length - CROWD_CUTS[1]!.keep).toBeLessThanOrEqual(3);
  }, 120_000);

  it("Random opening: a new balanced opening 4 moves a side in, never one the match has had; the stage counts from its move 5", async () => {
    const r = await toCut({ ...crowd, ...startOption("random") }, 1, 9);
    const first = board(r).opening;
    expect(r.applyMidgame("restart", "random")).toEqual({ crowdStageFrom: { stage: 1, move: CROWD_START.randomOpeningMoves } });
    const b = board(r);
    expect(b.openingPlies).toBe(2 * CROWD_START.randomOpeningMoves);
    expect(b.history).toHaveLength(8);
    expect(moveNumber(b.fen)).toBe(5);
    expect(b.opening.family).not.toBe(first.family);
    expect(b.fen.split(" ")[1]).toBe("w");
    // Restart in a Random-opening game: that game's own opening again.
    const r2 = await toCut({ ...crowd, ...startOption("random") }, 1, 9);
    const own = board(r2);
    r2.applyMidgame("restart", "restart");
    expect([board(r2).opening.id, board(r2).history]).toEqual([own.opening.id, own.history.slice(0, own.openingPlies)]);
  }, 120_000);

  it("Freestyle stays Freestyle: Restart is the same shuffle, the middle option another shuffle", async () => {
    const r = await toCut({ ...crowd, ...startOption("freestyle") }, 1, 3);
    const start = baseAt(0, board(r).bases).fen;
    r.applyMidgame("restart", "restart");
    expect([board(r).opening.id, board(r).fen]).toEqual([FREESTYLE_OPENING.id, start]);
    r.applyMidgame("restart", "random");
    expect(board(r).opening.id).toBe(FREESTYLE_OPENING.id);
    expect(board(r).fen).not.toBe(start);
    expect(board(r).fen).not.toBe(START_FEN);
  }, 120_000);

  it("Double time doubles the move's limit, the seconds added each move and every bank still in, so every move gets twice the time", async () => {
    const r = await toCut({ ...crowd, ...speed("bullet") }, 1);
    const id = r.alive()[0]!.id;
    const before = r.allowedMsFor(id);
    const banks = new Map(r.state.players.map((p) => [p.id, p.bankMs]));
    expect(r.applyMidgame("time", "double")).toEqual({ moveClockSeconds: 20, timeIncrementSeconds: 4, moveClockSteps: [] });
    expect(r.moveClock()).toBe(20);
    for (const p of r.state.players) expect(p.bankMs).toBe(p.alive ? 2 * banks.get(p.id)! : banks.get(p.id)!);
    r.deal();
    expect(r.allowedMsFor(id)).toBe(2 * before);
  }, 60_000);

  it("Extra time: two each for everyone still in, spent as they start (none before the vote)", async () => {
    const r = await toCut(crowd, 1);
    const [a, b] = r.alive();
    expect(r.extraTimesLeft(a!.id)).toBe(0);
    expect(r.applyMidgame("time", "extra")).toEqual({ crowdExtraTime: true });
    expect(r.alive().every((p) => r.extraTimesLeft(p.id) === CROWD_MIDGAME.extraTimes)).toBe(true);
    expect(r.state.players.filter((p) => !p.alive).every((p) => r.extraTimesLeft(p.id) === 0)).toBe(true);
    r.spendExtraTimes({ [a!.id]: 2, [b!.id]: 1 });
    expect([r.extraTimesLeft(a!.id), r.extraTimesLeft(b!.id)]).toEqual([0, 1]);
    // (It survives the lobby's store.)
    const back = MatchRunner.restore(r.snapshot(), { settings: { ...crowd, crowdExtraTime: true }, rng: mulberry32(1), engines: [fake], library });
    expect(back.extraTimesLeft(b!.id)).toBe(1);
  }, 60_000);
});
