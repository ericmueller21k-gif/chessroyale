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
async function game(you: "w" | "b", upTo: number, kind: "jump" | "back" | "open", more: Partial<import("../src/checks-run.ts").CheckSettings> = {}) {
  const { BotDuel } = await import("../src/duel.ts");
  const { DuelChecks, CHECK_TRY } = await import("../src/checks-run.ts");
  vi.spyOn(Math, "random").mockReturnValue(you === "w" ? 0.1 : 0.9);
  const g = new BotDuel(2_500);
  vi.spyOn(Math, "random").mockReturnValue(0.5);
  const events: [string, Record<string, unknown>][] = [];
  const check = new DuelChecks(g, { ...CHECK_TRY, kind, from: null, ...more }, (k, d) => void events.push([k, d]), undefined, null, () => ["London System", "Queen's Gambit Declined", "Scotch Game"].map((n) => popularSpots().find((s) => s.name === n)!));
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

  /** The step on screen, the position's moves asked for after the other side's is played. */
  async function asked(check: { view: (now: number) => import("../src/checks.ts").DuelCheckView | undefined; move: (m: string) => boolean }, name: string) {
    const view = () => check.view(Date.now())!;
    expect(view()).toMatchObject({ step: "open", title: name, earlier: true, yours: false });
    const before = view().moves!.length;
    // (A tap before it's asked goes nowhere: never to the real game.)
    expect(check.move(legalMoves(view().fen)[0]!)).toBe(true);
    await ms(E.stillMs);
    expect(view()).toMatchObject({ yours: true, ply: before + 1 });
    expect(view().moves, "their move, played for you").toHaveLength(before + 1);
  }

  it("three openings, one move of yours in each: a known one, one that isn't, out of time; then the real game as it was", async () => {
    const { g, check, events } = await game("w", 20, "open", { openMoves: 1, both: false });
    const before = g.snapshot();
    const view = () => check.view(Date.now())!;
    expect(check.start()).toBe(true);
    await ms(startMs);
    expect(view()).toMatchObject({ step: "notice", title: "Openings", steps: ["next", "next", "next"] });
    const clocks = g.snapshot().clocks;
    await ms(E.noticeMs);
    await asked(check, "London System");
    await ms(400);
    expect(view().ply, "its most common move played first: six half-moves deep").toBe(6);
    check.move("g1f3");
    expect(view()).toMatchObject({ steps: ["done", "now", "next"], lastMove: "g1f3", yours: false });
    await ms(E.openLandMs);
    await asked(check, "Queen's Gambit Declined");
    check.move("a2a4");
    expect(view()).toMatchObject({ line: "Not that one", yours: false });
    expect(check.move("c4d5"), "one answer").toBe(true);
    await ms(E.wrongMs);
    expect(view()).toMatchObject({ steps: ["done", "missed", "now"], lastMove: "c4d5" });
    await ms(E.openLandMs);
    await asked(check, "Scotch Game");
    await ms(E.openFirstSeconds * 1000 + E.slackMs);
    expect(view()).toMatchObject({ line: "Time's up", yours: false });
    await ms(E.wrongMs);
    expect(view()).toMatchObject({ steps: ["done", "missed", "missed"], lastMove: "g8f6" });
    const open = events.filter(([k]) => k === "open").map(([, d]) => d);
    expect(open.map((d) => [d.n, d.step, d.known, d.same, d.out, d.own, d.plain])).toEqual([[1, 1, true, false, false, false, false], [2, 1, false, false, false, false, false], [3, 1, false, false, true, false, false]]);
    expect(open[0]!.ms).toBe(400);
    expect(g.snapshot().moves).toEqual(before.moves);
    expect(g.snapshot().clocks).toEqual(clocks);
    await ms(E.openLandMs + E.otherMs + E.fastNoticeMs);
    expect(view()).toMatchObject({ step: "fast", earlier: false, yours: true, fen: before.fen });
    expect(view().moves).toBeUndefined();
    check.dispose();
    g.dispose();
  });

  it("both sides' moves, in order: more seconds for the first, and each says whose it is", async () => {
    const { g, check, events } = await game("w", 20, "open");
    const view = () => check.view(Date.now())!;
    check.start();
    await ms(startMs + E.noticeMs);
    await asked(check, "London System");
    expect(view()).toMatchObject({ line: "White's move", seconds: { w: E.openFirstSeconds } });
    expect(view().steps).toHaveLength(9);
    await ms(1_000);
    check.move("c2c3");
    expect(view()).toMatchObject({ line: "Black's move", yours: true, seconds: { w: E.openSeconds } });
    await ms(600);
    check.move("a7a6");
    expect(view()).toMatchObject({ line: "Not that one", yours: false });
    await ms(E.wrongMs);
    expect(view()).toMatchObject({ line: "White's move", yours: true, lastMove: "b8c6" });
    await ms(E.openSeconds * 1000 + E.slackMs);
    expect(view().line).toBe("Time's up");
    await ms(E.wrongMs + E.openLandMs);
    await asked(check, "Queen's Gambit Declined");
    const open = events.filter(([kind]) => kind === "open").map(([, d]) => d);
    expect(open.map((d) => [d.step, d.mine, d.known, d.out, d.ms])).toEqual([[1, true, true, false, 1_000], [2, false, false, false, 600], [3, true, false, true, E.openSeconds * 1000 + E.slackMs]]);
    check.dispose();
    g.dispose();
  });

  it("two moves in an opening: theirs between them is played for you; a known move that nothing known follows still counts", async () => {
    const { g, check, events } = await game("w", 20, "open", { openMoves: 2, both: false });
    const view = () => check.view(Date.now())!;
    check.start();
    await ms(startMs + E.noticeMs);
    await asked(check, "London System");
    check.move("c2c3");
    await ms(E.landMs);
    expect(view()).toMatchObject({ yours: true, lastMove: "b8c6", steps: ["done", "now", "next", "next", "next", "next"] });
    check.move("b1d2");
    await ms(E.openLandMs);
    const spot = popularSpots().find((s) => s.name === "Queen's Gambit Declined")!;
    const real = spot.next;
    await asked(check, spot.name);
    const aside = applyMove(view().fen, "g1f3");
    (spot as { next: typeof real }).next = (f) => (f === aside ? [] : real(f));
    check.move("g1f3");
    expect(view()).toMatchObject({ line: "That works too", yours: false });
    await ms(E.wrongMs);
    expect(view()).toMatchObject({ lastMove: "c4d5", steps: ["done", "done", "done", "now", "next", "next"] });
    expect(events.at(-1)![1]).toMatchObject({ known: true, same: false, out: false });
    (spot as { next: typeof real }).next = real;
    check.dispose();
    g.dispose();
  });

  it("the name after: hidden until you've answered", async () => {
    const { g, check } = await game("w", 20, "open", { named: false, openMoves: 1 });
    check.start();
    await ms(startMs + E.noticeMs);
    await asked(check, "An opening");
    check.move("c2c3");
    expect(check.view(Date.now())!.title).toBe("London System");
    await ms(E.openLandMs);
    await asked(check, "An opening");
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
