/**
 * Boingo's tower, his second ultimate (Eric, Dec 14; docs/decisions/2026-12-14-boingo-stack.md): the mini-game's rules (core stack.ts:
 * each row's slide, off the board past each edge, a tap, what stays, the height), his two ultimates by turns, and the verdict in a battle
 * (the crowd's median, what each height does, the piece taken off and its guards, judged once).
 */
import { describe, expect, it } from "vitest";
import { BOSS_POWERS, TOWER_SHOP, mulberry32, stackTapsFor, stackAt, stackHeightsOf, stackMaxMs, stackMedian, stackOutcome, stackRowStarts, stackRun, stackTickets, stackX, type Settings } from "@chessroyale/core";
import { MatchRunner, boingoUltimate, kingAttackers, legalMoves, pieceAt, stackPick, stackTake, stackVerdict } from "../src/index.ts";
import { KIT_OPENING, crowdPick, fakeEngine, kitSettings } from "./boss-kit-lib.ts";
import { battleOf, dueKind, landDue } from "./steps-lib.ts";
import { boingoBattle } from "../src/bosses/boingo.ts";

const S = BOSS_POWERS.boingoStack;

/** The tap that stops row `row` (`width` wide) with its left end on column `col`: the middle of the first step it stands there. */
function tapAt(row: number, width: number, col: number): number {
  for (let n = 0; n < 200; n++) if (stackX(row, width, n) === col) return n * S.stepMs[row]! + Math.floor(S.stepMs[row]! / 2);
  throw new Error(`row ${row} never stands on ${col}`);
}

/** A run that stacks `height` rows straight up over column `col` (row 1's left end there), then misses (a tap with the row all off the board). */
function runOf(height: number, col = 2): number[] {
  const taps: number[] = [];
  for (let k = 0; k < height; k++) taps.push(tapAt(k, Math.min(S.widths[k]!, k === 0 ? S.widths[0]! : S.widths[k]!), col));
  // (Each row's width: its own widest, all of the row below having stayed, so the next row lines up on `col`.)
  return height < S.widths.length ? [...taps, 0] : taps;
}

describe("Boingo's tower: a row's slide", () => {
  it("comes in from off the board, travels its own width past each edge before it turns back; odd rows from the left, even from the right", () => {
    // Row 1 (3 wide): all off at the left, one square a step to all off at the right (left end on 8), then back.
    expect([0, 1, 3, 11, 12, 22].map((n) => stackX(0, 3, n))).toEqual([-3, -2, 0, 8, 7, -3]);
    // Row 2 comes in from the right.
    expect([0, 1, 11, 22].map((n) => stackX(1, 3, n))).toEqual([8, 7, -3, 8]);
    // A row of 1: -1 to 8.
    expect([0, 9, 18].map((n) => stackX(6, 1, n))).toEqual([-1, 8, -1]);
    // By time: one square every stepMs of its row, each row a little faster.
    expect(stackAt(0, 3, S.stepMs[0]! * 4 + 1)).toBe(1);
    expect(S.stepMs.every((ms, i) => i === 0 || ms < S.stepMs[i - 1]!)).toBe(true);
    expect([...S.widths]).toEqual([3, 3, 3, 2, 2, 2, 1, 1]);
  });
});

describe("Boingo's tower: a run", () => {
  it("straight up is the top: every row stays, the widths squeeze to 2 then 1", () => {
    const run = stackRun(runOf(8));
    expect(run).toMatchObject({ height: 8, ok: true });
    expect(run.rows.map((r) => r.width)).toEqual([3, 3, 3, 2, 2, 2, 1, 1]);
    expect(run.rows.every((r) => r.kept)).toBe(true);
  });

  it("each height: rows stacked, then a miss (the row all off the board) ends it", () => {
    for (let h = 0; h < 8; h++) expect(stackRun(runOf(h))).toMatchObject({ height: h, ok: true });
  });

  it("a tap with part of the row off the board keeps only what's over the row below; the next row is that wide", () => {
    // Row 1 stopped with its left end on -1: only a1 and b1 are on the board (two stay); row 2 then is 2 wide.
    const t1 = tapAt(0, 3, -1);
    const run = stackRun([t1, 0]);
    expect(run.rows[0]).toMatchObject({ width: 3, x: -1, kept: [0, 1] });
    expect(run.rows[1]).toMatchObject({ width: 2, kept: null });
    expect(run.height).toBe(1);
    // A row half off the row below: the overhang falls.
    const run2 = stackRun([tapAt(0, 3, 2), tapAt(1, 3, 3), 0]);
    expect(run2.rows[1]).toMatchObject({ width: 3, x: 3, kept: [3, 4] });
    expect(run2.rows[2]!.width).toBe(2);
  });

  it("no tap on a row is a miss there (its time ran out); no taps at all, a miss on row 1", () => {
    expect(stackRun([])).toMatchObject({ height: 0, ok: true });
    expect(stackRun([tapAt(0, 3, 2)])).toMatchObject({ height: 1, ok: true });
    expect(stackRun([]).ms).toBe(S.rowMs);
  });

  it("a run the rules can't have counts as a miss on row 1: not a list, a tap past its row's time, taps after a miss, too many taps", () => {
    for (const bad of [null, "x", [Number.NaN], [-1], [S.rowMs], [0, 100], [...runOf(8), 100], [tapAt(0, 3, 2), "a"]]) expect(stackRun(bad)).toMatchObject({ height: 0, ok: false });
  });

  it("the stand-in's and the test switch's runs (stackTapsFor) stack exactly the height asked", () => {
    for (let h = 0; h <= 8; h++) for (const col of [0, 2, 5]) expect(stackRun(stackTapsFor(h, col)).height).toBe(h);
  });

  it("its rows' starts and its longest time", () => {
    const taps = [1000, 500];
    expect(stackRowStarts(taps, S.introMs)).toEqual([S.introMs, S.introMs + 1000 + S.gapMs, S.introMs + 1000 + S.gapMs + 500 + S.gapMs]);
    expect(stackMaxMs()).toBe(S.introMs + 8 * (S.rowMs + S.gapMs) + S.holdMs + S.outroMs);
  });
});

describe("Boingo's tower: what a height does, and the crowd's", () => {
  it("the top: he loses a pawn; 6 or 7: nothing; 3 to 5: a pawn of yours; 0 to 2: a stronger piece", () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8].map((h) => stackOutcome(h))).toEqual(["piece", "piece", "piece", "pawn", "pawn", "pawn", "safe", "safe", "top"]);
  });

  it("a crowd counts the median of those who tapped (an even count: the lower middle); none tapped but someone there: 0; nobody: none", () => {
    expect(stackMedian([5, 1, 8])).toBe(5);
    expect(stackMedian([3, 6])).toBe(3);
    expect(stackMedian([])).toBeNull();
    const runs = { a: runOf(5), b: runOf(7), c: [], d: runOf(2) };
    // (c sent a run with no tap: they didn't play; e sent nothing.)
    expect(stackVerdict(runs, ["a", "b", "c", "d", "e"])).toEqual({ height: 5, runs: 3 });
    expect(stackVerdict({ ...runs, f: runOf(1) }, ["a", "b", "c", "d", "f"])).toEqual({ height: 2, runs: 4 });
    expect(stackVerdict(runs, ["a", "b"])).toEqual({ height: 5, runs: 2 });
    expect(stackVerdict({ c: [] }, ["c"])).toEqual({ height: 0, runs: 0 });
    expect(stackVerdict({}, ["a"])).toBeNull();
    // (A run the rules can't have still played: a miss on row 1.)
    expect(stackVerdict({ a: [S.rowMs + 1] }, ["a"])).toEqual({ height: 0, runs: 1 });
  });

  it("on a tower floor, tickets by height: 1,000 for the top, then 250, 100, 50, 25, 25 (Eric, Dec 14); at most runsMax runs", () => {
    expect([...TOWER_SHOP.stackTickets]).toEqual([25, 25, 25, 25, 25, 50, 100, 250, 1000]);
    expect(stackTickets([8])).toBe(1000);
    expect(stackTickets([0, 3, 7])).toBe(25 + 25 + 250);
    expect(stackTickets([8, 8, 8, 8, 8])).toBe(4000);
    expect(stackTickets([9, -1, 2.5, "8"])).toBe(0);
    expect(stackTickets("8")).toBe(0);
    // A solo floor's runs as sent: each height worked out again (one the rules can't have: 0).
    expect(stackHeightsOf([runOf(8), runOf(4), [S.rowMs]], Infinity)).toEqual([8, 4, 0]);
    expect(stackHeightsOf(null, Infinity)).toEqual([]);
    // Only those that fit the server's clock since the floor began (the review of #1413, H1): a gap before each (the first's, then the
    // later ones'), then the run's own time; the first that doesn't fit and the rest left out.
    const own = (taps: number[]) => S.introMs + stackRun(taps).ms + S.holdMs + S.outroMs;
    const [a, b] = [runOf(8), runOf(4)];
    const both = S.minGapMs[0] + own(a) + S.minGapMs[1] + own(b);
    expect(stackHeightsOf([a, b, a], both)).toEqual([8, 4]);
    expect(stackHeightsOf([a, b, a], both - 1)).toEqual([8]);
    expect(stackHeightsOf([a, b], S.minGapMs[0] + own(a) - 1)).toEqual([]);
    expect(stackHeightsOf([a, b], own(a) + own(b), [0, 0])).toEqual([8, 4]);
    // (The gaps, measured from the rules: the first tower's at crowd turn 3 at the earliest, the next 17 turns after the last.)
    expect([...S.minGapMs]).toEqual([2 * 800 + 1700, 17 * 800 + 2 * 1700 + 5200 + 3 * 2600]);
  });
});

describe("Boingo's two ultimates", () => {
  it("by turns, the first from the seed (both seen), and the test switches pick one", () => {
    const firsts = new Set<string>();
    for (let seed = 1; seed < 40; seed++) {
      const a = boingoUltimate(seed, 0);
      firsts.add(a);
      expect(boingoUltimate(seed, 1)).not.toBe(a);
      expect(boingoUltimate(seed, 2)).toBe(a);
    }
    expect([...firsts].sort()).toEqual(["funhouse", "stack"]);
    expect(boingoUltimate(1, 0, "stack")).toBe("stack");
    expect(boingoUltimate(1, 1, "stack")).toBe("stack");
    expect(boingoUltimate(1, 0, "funhouse")).toBe("funhouse");
  });
});

describe("Boingo's tower: the piece taken off", () => {
  it("never a king; never one that leaves the side not to move in check or gives a check; one of his pawns at the top", () => {
    // White (the crowd) to move. Ba5 looks at e1 through d2: the d2 pawn shields the crowd's king.
    const quiet = "4k3/3pp3/8/b7/8/8/3PPP2/3RK3 w - - 0 1";
    expect(stackTake(quiet, "e1")).toBeNull();
    expect(stackTake(quiet, "e8")).toBeNull();
    // Taking d2 would give the crowd's king a check it didn't have: refused. f2 is fine, and so is his d7.
    expect(stackTake(quiet, "d2")).toBeNull();
    expect(stackTake(quiet, "f2")).not.toBeNull();
    expect(stackTake(quiet, "d7")).not.toBeNull();
    // His e7 pawn shields his king from the crowd's rook: taking it leaves the side not to move in check, refused.
    expect(stackTake("4k3/4p3/8/8/8/8/8/4RK2 w - - 0 1", "e7")).toBeNull();
    // His pawn that blocks the crowd's pawn on the seventh: taking it would hand the crowd a promotion, refused.
    expect(stackTake("1n2k3/1P6/8/8/8/8/8/4K3 w - - 0 1", "b8")).toBeNull();
    // An empty square: nothing to take.
    expect(stackTake(quiet, "h4")).toBeNull();
  });

  it("never a second check on a king already in check, nor a new checker revealed behind one taken off (the review of #1413, L1)", () => {
    // The crowd's king in check from b4; its e2 pawn shields it from the e8 rook: taking e2 gives a second check, refused. f2 changes no check.
    const checked = "4r2k/8/8/8/1b6/8/4PP2/4K3 w - - 0 1";
    expect(kingAttackers(checked, "w")).toEqual(["b4e1"]);
    expect(stackTake(checked, "e2")).toBeNull();
    expect(stackTake(checked, "f2")).not.toBeNull();
    // His d2 pawn checks the crowd's king with his a5 bishop behind it: taking the pawn (the top) leaves a check from the bishop, refused.
    const behind = "4k3/8/8/b7/8/8/3p4/4K3 w - - 0 1";
    expect(kingAttackers(behind, "w")).toEqual(["d2e1"]);
    expect(stackTake(behind, "d2")).toBeNull();
  });

  it("the pick by outcome: the top his pawn, a pawn of yours, a rook, bishop or knight of yours (never the queen; none: a pawn); safe none", () => {
    const fen = "r3k3/ppp5/8/8/8/8/PPP5/RN1QK3 w Q - 0 1";
    const top = stackPick(fen, "w", "top", 3, 4)!;
    expect(pieceAt(fen, top.square)).toEqual({ color: "b", type: "p" });
    const pawn = stackPick(fen, "w", "pawn", 3, 4)!;
    expect(pieceAt(fen, pawn.square)).toEqual({ color: "w", type: "p" });
    const piece = stackPick(fen, "w", "piece", 3, 4)!;
    expect(["a1", "b1"]).toContain(piece.square);
    // Taking the a1 rook takes its castling right with it.
    const rook = stackPick("4k3/8/8/8/8/8/8/R3K3 w Q - 0 1", "w", "piece", 1, 1)!;
    expect(rook.square).toBe("a1");
    expect(rook.fen.split(" ")[2]).toBe("-");
    // Only a queen and pawns: a pawn.
    expect(stackPick("4k3/8/8/8/8/8/PP6/3QK3 w - - 0 1", "w", "piece", 1, 1)!.piece).toBe("p");
    // Nothing he can take: none.
    expect(stackPick("4k3/8/8/8/8/8/8/3QK3 w - - 0 1", "w", "piece", 1, 1)).toBeNull();
    expect(stackPick(fen, "w", "safe", 3, 4)).toBeNull();
    // The seed's pick among them, the same every time.
    expect(stackPick(fen, "w", "pawn", 3, 4)).toEqual(pawn);
  });
});

describe("Boingo's tower in a battle", () => {
  const entrants = [{ id: "h0", name: "H", isBot: false }];
  function battle(seed: number, test = "stack", people = entrants) {
    const settings: Settings = kitSettings({ boss: "clown", test, maxMoves: 60 });
    return new MatchRunner({ settings, rng: mulberry32(seed), engines: [fakeEngine()], library: [KIT_OPENING], entrants: people, raidSide: "w" });
  }
  const fenOf = (r: MatchRunner) => r.boards.get(r.state.boards[0]!)!.fen;
  async function crowdMove(r: MatchRunner) {
    r.deal();
    const fen = fenOf(r);
    const allowed = r.crowdAllowed() ?? legalMoves(fen);
    const move = crowdPick(fen, allowed, mulberry32(fen.length * 31 + allowed.length));
    await r.score(new Map(r.alive().map((p) => [p.id, { move, thinkMs: 1000 }])));
  }
  /** Plays to the tower (?power=stack: warned as the second turn begins, it comes as the third does). */
  async function toStack(seed: number, people = entrants) {
    const r = battle(seed, "stack", people);
    await crowdMove(r);
    await r.playBoss(fakeEngine());
    expect(dueKind(r)).toBeNull();
    expect(r.boss!.powers!.boingoUlt).toBe("stack");
    await crowdMove(r);
    await r.playBoss(fakeEngine());
    expect(dueKind(r)).toBe("stack");
    return r;
  }

  for (const [h, outcome] of [
    [8, "top"],
    [6, "safe"],
    [4, "pawn"],
    [1, "piece"],
  ] as const)
    it(`a height of ${h}: ${outcome}; the board changed outside a move with a base; judged once`, async () => {
      const r = await toStack(5 + h);
      const before = fenOf(r);
      const board = r.boards.get(r.state.boards[0]!)!;
      const done = landDue(r, "stack", { h0: runOf(h) }, "h0");
      expect(done).toMatchObject({ height: h, runs: 1, outcome });
      const after = fenOf(r);
      if (outcome === "safe") {
        expect(done!.square).toBeUndefined();
        expect(after).toBe(before);
      } else {
        expect(done!.square).toBeTruthy();
        const was = pieceAt(before, done!.square!)!;
        expect(was.color).toBe(outcome === "top" ? "b" : "w");
        if (outcome !== "piece") expect(was.type).toBe("p");
        else expect(["r", "b", "n", "p"]).toContain(was.type);
        expect(pieceAt(after, done!.square!)).toBeNull();
        const b2 = r.boards.get(r.state.boards[0]!)!;
        expect(b2.bases?.some((x) => x.ply === board.history.length && x.fen === after)).toBe(true);
        expect(r.boss!.powers!.events.some((e) => e.kind === "stackResult" && e.square === done!.square && e.height === h)).toBe(true);
      }
      // (Solo keeps your taps with the height, for a tower floor's tickets.)
      expect(r.boss!.powers!.stacks).toEqual([{ height: h, taps: runOf(h) }]);
      // Judged once: a second answer is dropped, and by his own rule hands back the first verdict.
      expect(dueKind(r)).not.toBe("stack");
      expect(r.applyStep({ h0: runOf(8) }, "stack")).toBeNull();
      expect(boingoBattle.finishStack(battleOf(r), { h0: runOf(8) })).toEqual(done);
      expect(fenOf(r)).toBe(after);
      // The crowd's turn goes on, with a legal move.
      expect(legalMoves(after).length).toBeGreaterThan(0);
    });

  it("a crowd: the median of those who tapped; nobody at the screen (the sims, the kit): nothing happens, no moment", async () => {
    const people = [
      { id: "a", name: "A", isBot: false },
      { id: "b", name: "B", isBot: false },
      { id: "c", name: "C", isBot: false },
      { id: "bot", name: "Bot", isBot: true },
    ];
    const r = await toStack(31, people);
    const done = landDue(r, "stack", { a: runOf(7), b: runOf(4), c: runOf(8), bot: runOf(0) });
    expect(done).toMatchObject({ height: 7, runs: 3, outcome: "safe" });
    expect(r.boss!.powers!.stacks).toEqual([{ height: 7 }]);
    const r2 = await toStack(32);
    const before = fenOf(r2);
    // (A battle of bots only: nobody plays it. The kit's stand-in plays a run for each person still in.)
    const none = boingoBattle.finishStack(battleOf(r2), {});
    expect(none).toMatchObject({ outcome: "none", runs: 0 });
    expect(dueKind(r2)).not.toBe("stack");
    expect(boingoBattle.stackDue(battleOf(r2))).toBe(false);
    expect(fenOf(r2)).toBe(before);
    expect(r2.boss!.powers!.stacks ?? []).toEqual([]);
  });

  it("his ultimates by turns in one battle: the trigger brings the one named, then the other", async () => {
    const r = battle(41, "");
    await crowdMove(r);
    await r.playBoss(fakeEngine());
    const seed = r.boss!.powers!.seed;
    const first = boingoUltimate(seed, 0);
    expect(r.triggerUltimate()).toBe(true);
    await crowdMove(r);
    await r.playBoss(fakeEngine());
    expect(r.boss!.powers!.ults).toBe(1);
    if (first === "stack") {
      expect(dueKind(r)).toBe("stack");
      landDue(r, "stack", { h0: runOf(6) }, "h0");
    } else expect(r.boss!.powers!.funhouse?.turn).toBe(r.boss!.crowdMoves + 1);
    expect(r.boss!.powers!.boingoUlt).toBe(first);
    expect(boingoUltimate(seed, 1)).not.toBe(first);
  });
});
