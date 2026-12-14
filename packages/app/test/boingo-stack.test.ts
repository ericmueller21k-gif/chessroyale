/**
 * Boingo's tower on screen (Dec 14; components/BoingoStack.tsx, Boingo.tsx): the tiles it draws by the clock and your taps (the row on
 * clipped to the board, the tiles that missed falling off), the dock's lines short enough for a 360 px phone (the brief: 12 characters
 * at most), and his verdict's piece kept on the board until his pie hits it.
 */
import { describe, expect, it } from "vitest";
import { BOSS_POWERS, stackRowStarts, stackTapsFor } from "@chessroyale/core";
import { STACK_LINES, STACK_RESULT, BOINGO_UI, stackBanner, stackLine } from "../src/components/Boingo.tsx";
import { stackDock, stackStage, stackTiles } from "../src/components/BoingoStack.tsx";
import type { BossView, StackView } from "../src/game.ts";
import { NetMatch } from "../src/net.ts";

const S = BOSS_POWERS.boingoStack;
const view = (taps: number[], extra: Partial<StackView> = {}): StackView => ({ key: "s-1", at: 0, taps, play: true, ...extra });

describe("Boingo's tower on screen", () => {
  it("draws only the row's tiles over the board while it slides, and the tiles that missed falling off after a stop", () => {
    // Row 1 just started: all three off the board at the left, nothing drawn; a step later, one tile in.
    expect(stackTiles([], S.introMs, true).tiles).toEqual([]);
    expect(stackTiles([], S.introMs + S.stepMs[0]! + 1, true).tiles).toEqual([{ col: 0, row: 0 }]);
    // A stop with one tile off the board's left: two stay, and the third (off the board) is never drawn.
    const taps = [S.stepMs[0]! * 2 + 5];
    const t = stackRowStarts(taps, S.introMs)[0]! + taps[0]!;
    expect(stackTiles(taps, t + 1, true).tiles.filter((x) => x.row === 0)).toEqual([{ col: 0, row: 0 }, { col: 1, row: 0 }]);
    // Row 2 over it half off the row below: the overhang falls, then is gone.
    const run = [...stackTapsFor(1, 0).slice(0, 1)];
    const t2 = stackRowStarts(run, S.introMs)[1]!;
    const two = [...run, 0 + (S.stepMs[1]! * 7 + 5)];
    const stop2 = t2 + two[1]!;
    const falling = stackTiles(two, stop2 + 100, true).tiles.filter((x) => x.row === 1 && x.fall !== undefined);
    expect(falling.length).toBeGreaterThan(0);
    expect(stackTiles(two, stop2 + 2000, true).tiles.some((x) => x.fall !== undefined)).toBe(false);
  });

  it("the dock's lines fit a 360 px phone (12 characters at most) at every stage, watching too", () => {
    const boss = { powers: null } as unknown as Pick<BossView, "powers">;
    const lines = [
      stackDock(boss, view([]), 100),
      stackDock(boss, view([]), S.introMs + 50),
      stackDock(boss, view(stackTapsFor(3)), 60_000),
      stackDock(boss, view(stackTapsFor(8)), 60_000),
      stackDock(boss, view([], { play: false }), 100),
      stackDock({ powers: { stack: { turn: 3, done: { height: 8, runs: 1, outcome: "top" } } } } as unknown as Pick<BossView, "powers">, view(stackTapsFor(8), { doneAt: 1 }), 2),
      stackDock({ powers: { stack: { turn: 3, done: { height: 0, runs: 0, outcome: "none" } } } } as unknown as Pick<BossView, "powers">, view([], { doneAt: 1 }), 2),
    ];
    for (const l of lines) expect(l.line.length, l.line).toBeLessThanOrEqual(12);
    expect(stackStage(view([]), S.introMs + 50).stage).toBe("slide");
  });

  it("his verdict's banner says what it did; his lines are his, several a verdict", () => {
    expect(stackBanner({ height: 8, shape: "p" })).toEqual({ title: "TO THE TOP!", sub: "Boingo loses a pawn" });
    expect(stackBanner({ height: 6 })).toEqual({ title: "SO CLOSE!", sub: "Nothing happens" });
    expect(stackBanner({ height: 4, shape: "p" }).sub).toBe("He takes your pawn");
    expect(stackBanner({ height: 1, shape: "n" }).sub).toBe("He takes your knight");
    expect(stackBanner({ height: 1 }).sub).toBe("Nothing he can take");
    expect(stackBanner({ height: 8 })).toEqual({ title: "TO THE TOP!", sub: "He keeps his pawns" });
    for (const set of Object.values(STACK_LINES)) expect(set.length).toBeGreaterThanOrEqual(3);
  });

  it("his line never says other than the banner: picked by what he took, or that he took nothing (the review of #1413, L2)", () => {
    const keys = ["a", "b", "c", "d", "e", "f", "g", "h"];
    const said = (m: { height: number; shape?: "p" | "n" | "b" | "r" }) => new Set(keys.map((key) => stackLine({ key, ...m })));
    const within = (m: { height: number; shape?: "p" | "n" | "b" | "r" }, set: readonly string[]) => [...said(m)].every((l) => set.includes(l));
    // (A low tower with no rook, bishop or knight to take: his pawn lines, as the banner says "He takes your pawn".)
    expect(within({ height: 1, shape: "p" }, STACK_LINES.pawn)).toBe(true);
    expect(within({ height: 1, shape: "r" }, STACK_LINES.piece)).toBe(true);
    expect(within({ height: 4, shape: "p" }, STACK_LINES.pawn)).toBe(true);
    // (Nothing he can take, at any height that takes: the lines for nothing taken.)
    expect(within({ height: 1 }, STACK_LINES.none)).toBe(true);
    expect(within({ height: 4 }, STACK_LINES.none)).toBe(true);
    expect(within({ height: 6 }, STACK_LINES.safe)).toBe(true);
    expect(within({ height: 8 }, STACK_LINES.top)).toBe(true);
    expect(within({ height: 8, shape: "p" }, STACK_LINES.top)).toBe(true);
    // (Several lines a verdict.)
    expect(said({ height: 1 }).size).toBeGreaterThan(1);
  });

  it("keeps the piece his verdict takes on the board until his pie hits it", () => {
    const fen = "rnbqkbnr/ppp1pppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    const boss = { id: "clown", crowdMoves: 2, powers: { stack: { turn: 3, done: { height: 8, runs: 1, outcome: "top", square: "d7", piece: "p", side: "b" } } } } as unknown as BossView;
    const shown = (moments: { kind: string; at: number }[], now: number) => BOINGO_UI.shownBoard!({ boss, moments: moments as never, now, fen, orientation: "white" });
    // (Before his moment, as the pieces come back, and during it until the hit: his pawn there.)
    expect(shown([], 0)?.fen.split(" ")[0]).toBe("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR");
    expect(shown([{ kind: "stackResult", at: 1000 }], 1000 + STACK_RESULT.hitAt - 1)?.still).toBe(true);
    expect(shown([{ kind: "stackResult", at: 1000 }], 1000 + STACK_RESULT.hitAt)).toBeNull();
    // (Another turn: never.)
    expect(BOINGO_UI.shownBoard!({ boss: { ...boss, crowdMoves: 3 } as BossView, moments: [], now: 0, fen, orientation: "white" })).toBeNull();
  });
});

describe("Boingo's tower online (net.ts; the review of #1413, M1)", () => {
  /** A device in a match (no socket: what it sends is kept), and the tower as the server says it (`at`: ms ago). */
  function device() {
    const m = new NetMatch("TEST", "Ann", async () => []);
    (m as unknown as { onMessage(x: object): void }).onMessage({ now: Date.now(), t: "welcome", playerId: "me", token: "t", code: "TEST" });
    const sent: object[] = [];
    const inner = m as unknown as { send(x: object): void; stackHeard(st: { key: string; at: number; doneAt?: number }): void; stackSend(): void; stackStop(): void; stack: StackView | null };
    inner.send = (x) => void sent.push(x);
    const hear = (ago: number, doneAt?: number) => inner.stackHeard({ key: "s-1", at: Date.now() - ago, ...(doneAt !== undefined ? { doneAt } : {}) });
    return { inner, sent, hear };
  }

  it("a device that hears of the tower after its intro watches, and says so at once: a run with no taps", () => {
    const { inner, sent, hear } = device();
    hear(S.introMs + 500);
    expect(sent).toEqual([{ t: "stackRun", key: "s-1", taps: [] }]);
    // (Heard again before the verdict: said again, the server keeping the first; with its verdict: nothing more.)
    hear(S.introMs + 600);
    expect(sent).toHaveLength(2);
    hear(S.introMs + 700, Date.now());
    expect(sent).toHaveLength(2);
    inner.stackStop();
  });

  it("a run that has ended is sent again when the same tower is heard of again before its verdict (a send while the socket was closed is lost)", () => {
    const { inner, sent, hear } = device();
    hear(100);
    expect(sent).toEqual([]);
    inner.stack!.taps = stackTapsFor(0);
    inner.stackSend();
    expect(sent).toEqual([{ t: "stackRun", key: "s-1", taps: stackTapsFor(0) }]);
    hear(5000);
    expect(sent).toEqual([{ t: "stackRun", key: "s-1", taps: stackTapsFor(0) }, { t: "stackRun", key: "s-1", taps: stackTapsFor(0) }]);
    hear(6000, Date.now());
    expect(sent).toHaveLength(2);
    inner.stackStop();
  });
});
