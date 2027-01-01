import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EXTRA_CHECKS as E, RANKED_1V1 } from "@chessroyale/core";
import { START_FEN, applyMove, legalMoves } from "@chessroyale/chess";
import { popularSpots } from "../src/checks-openings.ts";

/** A 1 v 1's extra check run in the real bot game (checks-run.ts, duel.ts's hold and release), the engine answering at once. */
const line = "e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6 d2d3 d7d6 e1g1 e8g8 f1e1 a7a6 c4b3 c5a7 h2h3 h7h6 b1d2 f8e8 d2f1 c8e6 c1e3 e6b3 d1b3 a7e3 e1e3 a8b8 a1d1 d8d7 f1g3 d7e6".split(" ");
const spread = (fen: string) => legalMoves(fen).slice(0, 5).map((move, i) => ({ move, expected: 0.6 - i * 0.01 }));
vi.mock("../src/engine.ts", () => ({
  pauseEngines: () => undefined,
  ownEngine: async () => ({ topMovesAt: async (fen: string, n: number) => (n === E.looks ? spread(fen) : [{ move: script(fen), expected: 0.5 }]), playAtElo: async (fen: string) => script(fen) }),
}));
vi.mock("../src/boss-brain.ts", async (real) => ({ ...(await real<object>()), maiaAllowed: () => false }));

/** The line's move in each of its positions; anywhere else, the first legal one. */
const book = new Map<string, string>();
line.reduce((fen, m) => (book.set(fen, m), applyMove(fen, m)), START_FEN);
const script = (fen: string) => book.get(fen) ?? legalMoves(fen)[0]!;
/** Into your turn that a check begins (the middle of EXTRA_CHECKS.startMs: these tests' chance is a half). */
const startMs = (E.startMs[0] + E.startMs[1]) / 2;

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const ms = (n: number) => vi.advanceTimersByTimeAsync(n);

/** The bot game with `you` on this side, played along `line` until your move at `upTo`. */
async function game(you: "w" | "b", upTo: number, kind: "jump" | "back" | "open") {
  const { BotDuel } = await import("../src/duel.ts");
  const { DuelChecks, CHECK_TRY } = await import("../src/checks-run.ts");
  vi.spyOn(Math, "random").mockReturnValue(you === "w" ? 0.1 : 0.9);
  const g = new BotDuel(2_500);
  vi.spyOn(Math, "random").mockReturnValue(0.5);
  const events: [string, Record<string, unknown>][] = [];
  const check = new DuelChecks(g, { ...CHECK_TRY, kind, from: null }, (k, d) => void events.push([k, d]), undefined, null, () => ["London System", "Queen's Gambit Declined", "Scotch Game"].map((n) => popularSpots().find((s) => s.name === n)!));
  g.pick("blitz");
  for (let i = 0; i < 4_000; i++) {
    const s = g.snapshot();
    const ply = s.moves.length;
    if (s.end) throw new Error(`over: ${s.end.reason}`);
    if (s.phase === "play" && (ply % 2 ? "b" : "w") === s.you) {
      if (ply >= upTo) return { g, check, events };
      await ms(300);
      g.move(line[ply]!);
    }
    await ms(100);
  }
  throw new Error("never there");
}

describe("an extra check in the bot game", () => {
  for (const you of ["w", "b"] as const)
    it(`jump around as ${you}: your own moves asked at three spots, the clocks stopped, then two fast moves in the real game`, async () => {
      const { g, check, events } = await game(you, you === "w" ? 28 : 27, "jump");
      const before = g.snapshot();
      expect(before.you).toBe(you);
      expect(check.ready()).toBe(true);
      expect(check.start()).toBe(true);
      expect(check.start(), "one at a time").toBe(false);
      await ms(startMs);
      const stopped = g.snapshot();
      expect(stopped.running).toBe(false);
      await ms(E.noticeMs);
      for (let n = 0; n < 3; n++) {
        expect(check.view(Date.now())).toMatchObject({ step: "jump", earlier: true, yours: false });
        await ms(E.stillMs + 1_000);
        const v = check.view(Date.now())!;
        expect(v.yours).toBe(true);
        expect(v.ply % 2, "a position with your move to make").toBe(you === "w" ? 0 : 1);
        expect(v.ply).toBeGreaterThanOrEqual(2 * (E.spotFrom - 1));
        expect(v.ply).toBeLessThan(before.moves.length - 2);
        expect(v.lastMove).toBe(line[v.ply - 1]);
        // (The second spot: nothing played in time.)
        if (n !== 1) expect(check.move(line[v.ply]!)).toBe(true);
        else await ms((E.spotSeconds - 1) * 1000 + E.slackMs);
        await ms(E.landMs);
      }
      const spots = events.filter(([k]) => k === "spot").map(([, d]) => d);
      expect(spots.map((d) => [d.same, d.out])).toEqual([[true, false], [false, true], [true, false]]);
      expect(spots[0]!.ms).toBeGreaterThanOrEqual(1_000);
      expect(spots[0]!.ms).toBeLessThan(1_200);
      // The real game is as it was: nothing moved, no time gone.
      expect(g.snapshot().moves).toEqual(before.moves);
      expect(g.snapshot().clocks).toEqual(stopped.clocks);
      await ms(E.otherMs + E.fastNoticeMs);
      for (let n = 0; n < 2; n++) {
        const v = check.view(Date.now())!;
        expect(v).toMatchObject({ step: "fast", earlier: false, yours: true, fen: g.snapshot().fen });
        await ms(500);
        check.move(legalMoves(v.fen)[0]!);
        expect(check.view(Date.now())!.yours).toBe(false);
        await ms(E.botFastMs[1] + 300);
      }
      const after = g.snapshot();
      expect(after.moves.length).toBe(before.moves.length + 4);
      expect(check.over()).toBe(true);
      expect(check.view(Date.now())).toBeUndefined();
      expect(after.running).toBe(true);
      // (The increment for each fast move, and none of the time it all took.)
      const inc = after.clock!.incrementSeconds * 1000;
      expect(after.clocks[you]).toBe(stopped.clocks[you] + 2 * inc);
      expect(after.clocks[you === "w" ? "b" : "w"]).toBe(stopped.clocks[you === "w" ? "b" : "w"] + 2 * inc);
      expect(Date.now() - after.turnAt).toBeLessThan(1_500);
      check.dispose();
      g.dispose();
    });

  it("play it back: a different move has the right one played for you; out of fast seconds costs 5% of the starting time, once", async () => {
    const { g, check, events } = await game("w", 20, "back");
    const before = g.snapshot();
    expect(check.start()).toBe(true);
    await ms(startMs + E.noticeMs);
    expect(check.view(Date.now())!.ply).toBe(16);
    check.move(line[16]!);
    check.move(legalMoves(check.view(Date.now())!.fen).find((m) => m !== line[17])!);
    expect(check.view(Date.now())!.yours).toBe(false);
    await ms(E.wrongMs);
    check.move(line[18]!);
    check.move(line[19]!);
    expect(events.filter(([k]) => k === "back").map(([, d]) => d.same)).toEqual([true, false, true, true]);
    expect(check.view(Date.now())!.steps).toEqual(["done", "missed", "done", "done"]);
    await ms(500 + E.otherMs + E.fastNoticeMs);
    expect(check.view(Date.now())!.step).toBe("fast");
    const stopped = g.snapshot().clocks;
    await ms(E.fastSeconds * 1000 + E.slackMs);
    const after = g.snapshot();
    expect(after.moves).toEqual(before.moves);
    expect(after.running).toBe(true);
    const { clockAt } = await import("../src/duel.ts");
    expect(clockAt(after, "w", Date.now())).toBe(stopped.w - after.clock!.baseSeconds * 1000 * E.costShare);
    expect(after.clocks.b).toBe(stopped.b);
    check.dispose();
    g.dispose();
  });

  it("three openings: known moves for both sides, a wrong one put right, out of time; then the real game as it was", async () => {
    const { g, check, events } = await game("w", 20, "open");
    const before = g.snapshot();
    expect(check.start()).toBe(true);
    await ms(startMs);
    expect(check.view(Date.now())).toMatchObject({ step: "notice", title: "Openings" });
    const clocks = g.snapshot().clocks;
    const view = () => check.view(Date.now())!;
    const shown = async (name: string) => {
      expect(view()).toMatchObject({ step: "open", title: name, earlier: true, yours: false, line: expect.stringMatching(/move$/) });
      // (A tap before it's asked goes nowhere: never to the real game.)
      expect(check.move(legalMoves(view().fen)[0]!)).toBe(true);
      await ms(E.stillMs);
      expect(view().yours).toBe(true);
      expect(view().moves).toHaveLength(view().ply);
    };
    await ms(E.noticeMs);
    // Known ones all the way, the second not the most common.
    await shown("London System");
    for (const m of ["c7c5", "c2c3", "d8b6"]) {
      await ms(400);
      check.move(m);
    }
    expect(view().steps).toEqual(["done", "done", "done"]);
    await ms(E.openLandMs);
    // Not known: the usual one is played. Then a known one that nothing known follows, and a last one.
    await shown("Queen's Gambit Declined");
    check.move("a2a4");
    expect(view()).toMatchObject({ line: "Not that one", yours: false });
    await ms(E.wrongMs);
    expect(view()).toMatchObject({ steps: ["missed", "now", "next"], lastMove: "c4d5", line: "Black's move" });
    check.move("e6d5");
    check.move("c1g5");
    await ms(E.openLandMs);
    // One move, then nothing until the time is up: the rest play themselves.
    await shown("Scotch Game");
    check.move("g8f6");
    await ms(E.openSeconds * 1000 + E.slackMs + 2 * E.outMs);
    expect(view().steps).toEqual(["done", "missed", "missed"]);
    const open = events.filter(([k]) => k === "open").map(([, d]) => d);
    expect(open.map((d) => [d.n, d.step, d.known, d.same, d.out])).toEqual([
      [1, 1, true, true, false], [1, 2, true, true, false], [1, 3, true, false, false],
      [2, 1, false, false, false], [2, 2, true, true, false], [2, 3, true, true, false],
      [3, 1, true, true, false], [3, 2, false, false, true], [3, 3, false, false, true],
    ]);
    expect(open.slice(0, 2).map((d) => d.ms), "the first from when the position appears").toEqual([E.stillMs + 400, 400]);
    expect(open.map((d) => d.plain), "the take-backs test nothing").toEqual([false, false, false, false, true, false, false, false, true]);
    expect(open.every((d) => d.own === false)).toBe(true);
    expect(g.snapshot().moves).toEqual(before.moves);
    expect(g.snapshot().clocks).toEqual(clocks);
    await ms(E.openLandMs + E.otherMs + E.fastNoticeMs);
    expect(view()).toMatchObject({ step: "fast", earlier: false, yours: true, fen: before.fen });
    expect(view().moves).toBeUndefined();
    check.dispose();
    g.dispose();
  });

  it("an opening's known move with nothing known after it: it counts, and the usual one is played", async () => {
    const { g, check, events } = await game("w", 20, "open");
    check.start();
    await ms(startMs + E.noticeMs + E.stillMs);
    const spot = popularSpots().find((s) => s.name === "London System")!;
    const real = spot.next;
    const fen = check.view(Date.now())!.fen;
    (spot as { next: typeof real }).next = (f) => (f === applyMove(fen, "e7e6") ? [] : real(f));
    check.move("e7e6");
    expect(check.view(Date.now())).toMatchObject({ line: "That works too", yours: false });
    await ms(E.wrongMs);
    expect(check.view(Date.now())).toMatchObject({ lastMove: "c7c5", steps: ["done", "now", "next"], yours: true });
    expect(events.at(-1)![1]).toMatchObject({ known: true, same: false, out: false });
    (spot as { next: typeof real }).next = real;
    check.dispose();
    g.dispose();
  });

  it("the cost never takes a clock under its floor, nor gives one time", async () => {
    const { g, check } = await game("w", 20, "back");
    const { clockAt } = await import("../src/duel.ts");
    for (const floor of [200_000, 10_000_000]) {
      g.hold();
      const was = g.snapshot().clocks.w;
      g.release(10_000_000, floor);
      expect(clockAt(g.snapshot(), "w", Date.now())).toBe(Math.min(was, floor));
    }
    check.dispose();
    g.dispose();
  });

  it("somebody who always moves within a second still gets one", async () => {
    const { g, check } = await game("w", 12, "back");
    expect(check.start()).toBe(true);
    let turns = 0;
    for (let i = 0; i < 400 && !check.view(Date.now()); i++) {
      const s = g.snapshot();
      if (s.moves.length % 2 === 0) {
        await ms(600);
        if (check.view(Date.now())) break;
        turns++;
        g.move(script(s.fen));
      }
      await ms(100);
    }
    expect(check.view(Date.now())).toBeDefined();
    expect(turns).toBeLessThanOrEqual(3);
    check.dispose();
    g.dispose();
  });

  it("resigned in the middle of a check: the game is over and the check is gone", async () => {
    const { g, check } = await game("w", 20, "back");
    check.start();
    await ms(startMs + E.noticeMs);
    expect(check.view(Date.now())!.step).toBe("back");
    g.resign();
    expect(g.snapshot().end?.reason).toBe("resign");
    expect(check.view(Date.now())).toBeUndefined();
    await ms(60_000);
    expect(check.view(Date.now())).toBeUndefined();
    check.dispose();
    g.dispose();
  });

  it("not in the opening, and not before there are three spots to jump to", async () => {
    const { g, check } = await game("w", 12, "jump");
    expect(check.ready()).toBe(false);
    expect(check.start()).toBe(false);
    expect(RANKED_1V1.firstMoveSeconds).toBeGreaterThan(0);
    check.dispose();
    g.dispose();
  });
});
