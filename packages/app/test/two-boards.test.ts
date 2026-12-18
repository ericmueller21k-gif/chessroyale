import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TWO_BOARDS } from "@chessroyale/core";
import type { Phase } from "../src/game.ts";
import { TwoBoardMatch, type BoardGame, type TwoBoardResult } from "../src/two-boards.ts";

/** A board's game, driven by hand: its turns, its moves, the God King's charges on it and its result. */
class FakeBoard implements BoardGame {
  phase = { kind: "loading" } as Phase;
  decided: { bossResult?: "crowd" | "boss" | "draw" } | null = null;
  kingCalled = false;
  /** Its boss struck already (the runner's staggerNext): no strike here until it clears. */
  struck = false;
  charges: number | null = null;
  calls: boolean[] = [];
  disposed = false;
  private ply = 0;
  private listeners = new Set<() => void>();
  constructor(readonly id: number) {}
  subscribe(fn: () => void) {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  }
  start() {
    this.charges = 3;
    this.yourTurn();
  }
  /** Your move begins here (its clock at once, or `delay` ms on). */
  yourTurn(delay = 0, strike?: { at: number; until: number }, stall?: { at: number; until: number }) {
    this.kingCalled = false;
    const now = Date.now();
    this.phase = { kind: "play", board: { id: this.id, ply: this.ply } as never, startsAt: now + delay, deadline: now + 86_400_000, allowedMs: 86_400_000, ...(strike ? { strike: { calls: 1, needed: 1, mine: true, ...strike } } : {}), ...(stall ? { stall: { beat: "slam", ...stall } } : {}) } as Phase;
    this.emit();
  }
  /** Your move went in: the boss thinks. */
  moved() {
    this.ply += 2;
    this.phase = { kind: "boss", until: 0, thinking: true } as unknown as Phase;
    this.emit();
  }
  end(r: "crowd" | "boss" | "draw") {
    this.decided = { bossResult: r };
    this.emit();
  }
  kingCan(strike: boolean) {
    return !(strike && this.struck);
  }
  callKing(strike = false) {
    this.calls.push(strike);
    this.kingCalled = true;
    if (strike) this.struck = true;
    this.charges = (this.charges ?? 0) - 1;
    this.moved();
  }
  dispose() {
    this.disposed = true;
  }
  kingCharges() {
    return this.charges;
  }
  setKingCharges(n: number) {
    this.charges = n;
  }
  emit() {
    this.listeners.forEach((l) => l());
  }
}

const SEC = 1000;
const BANK = TWO_BOARDS.clock.bankSeconds * SEC;
const INC = TWO_BOARDS.clock.incrementSeconds * SEC;

function match(onResult?: (r: TwoBoardResult) => void) {
  let made: FakeBoard[] = [];
  const stops = { n: 0 };
  const m = new TwoBoardMatch(
    { opponents: [{ bossId: "gingerbread", maia: 900 }, { bossId: "grex", maia: 900 }], ...(onResult ? { onResult } : {}) },
    (_, i) => {
      const b = new FakeBoard(i + 1);
      made = i === 0 ? [b] : [...made, b];
      return b;
    },
    () => void stops.n++,
  );
  m.start();
  return { m, boards: () => made as [FakeBoard, FakeBoard], stops };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-17T12:00:00Z"));
});
afterEach(() => vi.useRealTimers());

describe("your one clock", () => {
  it("starts at the bank it shows (no increment for each board's first move), and runs at normal speed while both boards wait", () => {
    const { m } = match();
    expect(m.bankLeft()).toBe(BANK);
    vi.advanceTimersByTime(30 * SEC);
    expect(m.bankLeft()).toBe(BANK - 30 * SEC);
  });

  it("runs while one board waits, and stands still while none does", () => {
    const { m, boards } = match();
    const [a, b] = boards();
    a.moved();
    vi.advanceTimersByTime(10 * SEC);
    expect(m.bankLeft()).toBe(BANK - 10 * SEC);
    b.moved();
    vi.advanceTimersByTime(60 * SEC);
    expect(m.bankLeft()).toBe(BANK - 10 * SEC);
    expect(m.clockRun()).toBeUndefined();
  });

  it("adds the increment once for each move, however often the board's news comes", () => {
    const { m, boards } = match();
    const [a] = boards();
    const start = m.bankLeft();
    a.moved();
    a.yourTurn();
    expect(m.bankLeft()).toBe(start + INC);
    a.emit();
    a.emit();
    expect(m.bankLeft()).toBe(start + INC);
  });

  it("doesn't run before a turn's clock starts, nor while the God King strikes there", () => {
    const { m, boards } = match();
    const [a, b] = boards();
    b.moved();
    a.moved();
    const left = m.bankLeft();
    a.yourTurn(5 * SEC);
    vi.advanceTimersByTime(5 * SEC);
    expect(m.bankLeft()).toBe(left + INC);
    vi.advanceTimersByTime(2 * SEC);
    expect(m.bankLeft()).toBe(left + INC - 2 * SEC);
    const now = Date.now();
    a.moved();
    a.yourTurn(0, { at: now, until: now + 3 * SEC });
    const held = m.bankLeft();
    vi.advanceTimersByTime(3 * SEC);
    expect(m.bankLeft()).toBe(held);
    vi.advanceTimersByTime(SEC);
    expect(m.bankLeft()).toBe(held - SEC);
  });

  it("doesn't run during Dash's stall beat on a board (his skit holds its move clock)", () => {
    const { m, boards } = match();
    const [a, b] = boards();
    b.moved();
    a.moved();
    const now = Date.now();
    a.yourTurn(0, undefined, { at: now, until: now + 2 * SEC });
    const held = m.bankLeft();
    vi.advanceTimersByTime(2 * SEC);
    expect(m.bankLeft()).toBe(held);
    vi.advanceTimersByTime(SEC);
    expect(m.bankLeft()).toBe(held - SEC);
  });

  it("a move that comes after the clock ran out, before its timer fired (a woken phone), loses on time: no increment brings it back", () => {
    const results: TwoBoardResult[] = [];
    const { m, boards } = match((r) => results.push(r));
    const [a] = boards();
    // (Time passes with no timer firing, as on a phone asleep.)
    vi.setSystemTime(Date.now() + BANK + 5 * SEC);
    a.moved();
    a.yourTurn();
    expect(m.result).toMatchObject({ won: false, end: "time" });
    expect(results).toHaveLength(1);
  });

  it("running out loses the match and stops every board", () => {
    const results: TwoBoardResult[] = [];
    const { m, boards, stops } = match((r) => results.push(r));
    vi.advanceTimersByTime(BANK + 100);
    expect(m.result).toEqual({ won: false, end: "time", board: null, boards: [null, null] });
    expect(results).toHaveLength(1);
    expect(boards().every((b) => b.disposed)).toBe(true);
    expect(stops.n).toBe(1);
  });
});

describe("the God King", () => {
  it("asks which board, plays there, and his charges are one pool", () => {
    const { m, boards } = match();
    const [a, b] = boards();
    expect(m.kingCharges).toBe(3);
    m.callKing();
    expect(m.pick?.strike).toBe(false);
    m.pickBoard(1);
    expect(b.calls).toEqual([false]);
    expect(a.calls).toEqual([]);
    expect(m.pick).toBeNull();
    expect(m.kingCharges).toBe(2);
    expect(a.charges).toBe(2);
  });

  it("a tap elsewhere cancels with the charge kept; a board he can't act on isn't picked", () => {
    const { m, boards } = match();
    const [a, b] = boards();
    m.callKing(true);
    m.cancelPick();
    expect(m.pick).toBeNull();
    expect(m.kingCharges).toBe(3);
    a.moved();
    m.callKing(true);
    m.pickBoard(0);
    expect(a.calls).toEqual([]);
    expect(m.pick).not.toBeNull();
    m.pickBoard(1);
    expect(b.calls).toEqual([true]);
  });

  it("can't be called with no board waiting or no charge left", () => {
    const { m, boards } = match();
    const [a, b] = boards();
    a.moved();
    b.moved();
    m.callKing();
    expect(m.pick).toBeNull();
    a.yourTurn();
    a.setKingCharges(0);
    a.emit();
    m.callKing();
    expect(m.pick).toBeNull();
  });

  it("a strike glows only where it would be taken: a board whose boss is struck already isn't offered; none left, the Strike isn't picked", () => {
    const { m, boards } = match();
    const [a, b] = boards();
    b.struck = true;
    expect(m.canTakeKing(1, true)).toBe(false);
    expect(m.canTakeKing(1, false)).toBe(true);
    expect(m.canTakeKing(0, true)).toBe(true);
    m.callKing(true);
    m.pickBoard(1);
    expect(b.calls).toEqual([]);
    m.pickBoard(0);
    expect(a.calls).toEqual([true]);
    a.yourTurn();
    // (Both struck: no strike anywhere, his move still.)
    expect(m.kingReady(true)).toBe(false);
    expect(m.kingReady(false)).toBe(true);
    m.callKing(true);
    expect(m.pick).toBeNull();
  });

  it("the pick ends by itself once no board can take him", () => {
    const { m, boards } = match();
    const [a, b] = boards();
    b.moved();
    m.callKing();
    a.moved();
    expect(m.pick).toBeNull();
  });
});

describe("the result", () => {
  it("wins once every board is won, a won board waiting for the other", () => {
    const results: TwoBoardResult[] = [];
    const { m, boards } = match((r) => results.push(r));
    const [a, b] = boards();
    a.end("crowd");
    expect(m.result).toBeNull();
    expect(m.outcomes).toEqual(["won", null]);
    expect(m.waiting(0)).toBe(false);
    b.end("crowd");
    expect(m.result).toEqual({ won: true, end: "won", board: null, boards: ["won", "won"] });
    expect(results).toHaveLength(1);
  });

  it("a lost board ends the match at once, the other stopped", () => {
    const { m, boards } = match();
    const [a, b] = boards();
    b.end("boss");
    expect(m.result).toEqual({ won: false, end: "lost", board: 1, boards: [null, "lost"] });
    expect(a.disposed).toBe(true);
  });

  it("a drawn board is a loss", () => {
    const { m, boards } = match();
    const [a] = boards();
    a.end("draw");
    expect(m.result).toMatchObject({ won: false, end: "draw", board: 0 });
  });

  it("leaving is a loss; Try again restarts every board with a full clock", () => {
    const results: TwoBoardResult[] = [];
    const { m, boards } = match((r) => results.push(r));
    const first = boards();
    vi.advanceTimersByTime(100 * SEC);
    first[0].callKing();
    m.leave();
    expect(results.map((r) => r.end)).toEqual(["left"]);
    m.again();
    const second = boards();
    expect(second[0]).not.toBe(first[0]);
    expect(first.every((b) => b.disposed)).toBe(true);
    expect(m.round).toBe(2);
    expect(m.result).toBeNull();
    expect(m.bankLeft()).toBe(BANK);
    expect(m.kingCharges).toBe(3);
  });

  it("takes exactly as many opponents as the layout holds", () => {
    expect(() => new TwoBoardMatch({ opponents: [{ bossId: "grex", maia: 900 }] }, () => new FakeBoard(1))).toThrow();
  });
});
