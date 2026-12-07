import { describe, expect, it } from "vitest";
import { clockText, newGame, pieceAt, setUp, stepGame } from "../src/town/table-games.ts";
import { TOWN_FEEL } from "../src/town/feel.ts";

// The park's table games as the world engine shows them (Dec 7): a board is touched only when its game says it changed.
describe("a table's game", () => {
  /** A fixed sequence in place of Math.random. */
  const dice = (seq: number[]) => {
    let i = 0;
    return () => seq[i++ % seq.length]!;
  };

  it("starts set up: 32 pieces, white's on ranks 0 and 1, black's on 7 and 6, each on its own square", () => {
    const pcs = setUp();
    expect(pcs.length).toBe(32);
    expect(new Set(pcs.map((p) => `${p.f},${p.g}`)).size).toBe(32);
    expect(pcs.filter((p) => p.light).every((p) => p.f <= 1)).toBe(true);
    expect(pcs.filter((p) => !p.light).every((p) => p.f >= 6)).toBe(true);
  });

  it("changes only when a move is due: between moves, nothing to draw again", () => {
    const f = TOWN_FEEL;
    const g = newGame(1000);
    expect(stepGame(g, 1000)).toBe(false);
    expect(stepGame(g, 1000 + f.tableMoveMs - 1)).toBe(false);
    expect(g.moves).toBe(0);
    // Due: white moves (a pawn two squares up its file).
    const t = 1000 + f.tableMoveMs;
    expect(stepGame(g, t, dice([0.1, 0.4, 0.5]))).toBe(true);
    expect(g.moves).toBe(1);
    const moved = g.pcs.filter((p) => p.t0 === t);
    expect(moved.length).toBe(1);
    expect(moved[0]!.light).toBe(true);
    expect(moved[0]!.f).toBeGreaterThan(moved[0]!.fx);
    expect(g.busyTo).toBe(t + Math.max(f.tableSlideMs, f.tableTakeMs));
    // And again nothing until the next one.
    expect(stepGame(g, t + 1)).toBe(false);
    expect(stepGame(g, t + f.tableMoveMs)).toBe(true);
    expect(g.pcs.filter((p) => p.t0 === t + f.tableMoveMs)[0]!.light).toBe(false);
  });

  it("a moving piece slides from its square to the next and rests there; a taken piece leaves the board", () => {
    const f = TOWN_FEEL;
    const at = { f: 0, g: 0 };
    const pc = { f: 3, g: 4, light: true, kind: "P", fx: 1, fg: 4, t0: 500, gone: 0 };
    expect(pieceAt(pc, 500, at)).toBe(true);
    expect([at.f, at.g]).toEqual([1.5, 4.5]);
    pieceAt(pc, 500 + f.tableSlideMs / 2, at);
    expect(at.f).toBeGreaterThan(1.5);
    expect(at.f).toBeLessThan(3.5);
    pieceAt(pc, 500 + f.tableSlideMs, at);
    expect([at.f, at.g]).toEqual([3.5, 4.5]);
    pieceAt(pc, 99999, at);
    expect(at.f).toBe(3.5);
    const taken = { ...pc, gone: 800 };
    expect(pieceAt(taken, 799, at)).toBe(true);
    expect(pieceAt(taken, 800, at)).toBe(false);
  });

  it("after its moves the board is set up again, the same 32 pieces", () => {
    const f = TOWN_FEEL;
    const g = newGame(0);
    let t = 0;
    for (let k = 0; k < f.tableMoves; k++) expect(stepGame(g, (t += f.tableMoveMs))).toBe(true);
    expect(g.moves).toBe(f.tableMoves);
    expect(stepGame(g, (t += f.tableMoveMs))).toBe(true);
    expect(g.moves).toBe(0);
    expect(g.pcs).toEqual(setUp());
    expect(g.next).toBe(t + f.tableResetMs);
  });

  it("its clock reads minutes and two digits of seconds", () => {
    expect(clockText(0)).toBe("0:00");
    expect(clockText(7.9)).toBe("0:07");
    expect(clockText(75)).toBe("1:15");
    expect(clockText(600)).toBe("10:00");
    expect(clockText(-3)).toBe("0:00");
  });
});
