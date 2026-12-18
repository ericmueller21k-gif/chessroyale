import { describe, expect, it } from "vitest";
import { BOSS_POWERS, BOSS_ROSTER, DEFAULT_SETTINGS, HOPPER_NAME, RAID_SETTINGS, chooseBoss, isPlayable, menuBosses, mulberry32, type Settings } from "@chessroyale/core";
import {
  HOPPER_FX,
  LEAPFROG_TEST_MOVES,
  MatchRunner,
  POWER_FX,
  START_FEN,
  applyMove,
  BOSS_OPENING,
  bossRules,
  bounceOption,
  fenAtPly,
  gameEndWith,
  hopFrom,
  hopOptions,
  hopperBattle,
  hopperStepKind,
  isHop,
  kingAttacked,
  legalMoves,
  mateInOne,
  newBoard,
  pieceAt,
  powerTurn,
  queenSlain,
  rageOf,
  sanLineToUci,
  sideToMove,
  stockfishRefuses,
  triggerUltimate,
  type EngineLike,
  type NetBoss,
  type Opening,
  type StepPick,
} from "../src/index.ts";
import { dueKind, landDue, playDue } from "./steps-lib.ts";
import { materialOf } from "../src/bosses/base.ts";

/**
 * Chub & Chirp (the hopper; Eric, Oct 18): Leapfrog. At the start of his turn, a pawn of his nose to nose with one of
 * the crowd's hops over it to the empty square beyond, never onto the crowd's last two ranks (no instant queen), never
 * one that leaves his king attacked or gives check; then he plays his move. The engine picks when several can. At most
 * hopMax (2) a battle. docs/decisions/2026-10-18-hopper-leapfrog.md. Their ultimate, the Carrot Patch: carrots.test.ts.
 */

const hash = (s: string) => {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0) / 4294967296;
};
/** A stand-in engine: every legal move scored by a hash (or `score`), best first; the boss plays a hashed legal move. */
function fakeEngine(score: (fen: string, m: string) => number = (fen, m) => 0.3 + 0.4 * hash(fen + m)): EngineLike {
  return {
    topMoves: async (fen, n) =>
      legalMoves(fen)
        .map((move) => ({ move, expected: score(fen, move) }))
        .sort((a, b) => b.expected - a.expected || (a.move < b.move ? -1 : 1))
        .slice(0, n),
    scoreMoves: async (fen, moves) => [...new Set(moves)].sort().map((move) => ({ move, expected: score(fen, move) })),
    playAtElo: async (fen) => {
      const l = legalMoves(fen).sort();
      return l[Math.floor(hash(fen) * l.length)]!;
    },
  };
}
const LINE = sanLineToUci(["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6", "O-O", "Be7", "Re1", "b5"]);
const opening = (moves: string[]): Opening => ({ id: "o", eco: "", name: "Test", family: "Test", unusual: false, moves, namedPlies: moves.length, expected: { 10: 0.52, 11: 0.48, 12: 0.52 } });
const SETTINGS = (patch: Partial<Settings> = {}) => ({ ...DEFAULT_SETTINGS, ...RAID_SETTINGS, bossFixedElo: 2000, bossId: "hopper", lastStandFrom: 999, ...patch }) as Settings;

/** A Boss alone against him (met as the test link does: his art isn't built yet). */
function raid(o: { patch?: Partial<Settings>; seed?: number; engine?: EngineLike; side?: "w" | "b"; moves?: string[] } = {}) {
  return new MatchRunner({ settings: SETTINGS(o.patch), rng: mulberry32(o.seed ?? 5), engines: [o.engine ?? fakeEngine()], library: [opening(o.moves ?? LINE)], entrants: [{ id: "h0", name: "H", isBot: false }], ...(o.side ? { raidSide: o.side } : {}) });
}
const fenOf = (r: MatchRunner) => r.boards.get(0)!.fen;
/**
 * His material counted from a position of our own (`fen`): the swap isn't a loss of his, which would fill his meter and bring the
 * quiet around an ultimate (BOSS_POWERS.ultQuiet).
 */
function counted(r: MatchRunner, fen: string): MatchRunner {
  const boss = r.boss!;
  r.state = { ...r.state, boss: { ...boss, powers: { ...boss.powers!, material: materialOf(fen, boss.crowdSide === "w" ? "b" : "w") } } };
  return r;
}
/** Your move (or the first allowed), as the crowd's pick. */
async function crowd(r: MatchRunner, move?: string) {
  r.deal();
  const allowed = r.crowdAllowed() ?? legalMoves(fenOf(r));
  await r.score(new Map([["h0", { move: move ?? [...allowed].sort()[0]!, thinkMs: 1000 }]]));
}
/** One crowd turn, then his: his Carrot Patch's cast (his whole turn) if it's due, else the hop if one is due, then his move. Returns the hop. */
async function turn(r: MatchRunner, move?: string) {
  await crowd(r, move);
  if (r.isOver() || r.stageComplete()) return null;
  if (dueKind(r) === "carrots") {
    landDue(r, "carrots", null);
    return null;
  }
  const hop = dueKind(r) === "hop" ? await playDue(r, "hop") : null;
  if (r.bossToMove()) await r.playBoss();
  return hop;
}
/** No position a power leaves may be one the engine refuses, or one where the side not to move is in check. */
const sound = (fen: string) => {
  expect(stockfishRefuses(fen)).toBeNull();
  expect(kingAttacked(fen, sideToMove(fen) === "w" ? "b" : "w")).toBe(false);
};
const B = "b" as const;
/** A step's square it started from (a hop's or a bounce's). */
const fromOf = (step: unknown) => (step as { from: string }).from;
const W = "w" as const;
/** His promotions in a position (him to move). */
const promotions = (fen: string) => legalMoves(fen).filter((m) => m.length === 5);
/** The position after these moves (SAN) from the start. */
const after = (san: string[]) => sanLineToUci(san).reduce((f, m) => applyMove(f, m), START_FEN);

describe("Chub & Chirp: who they are", () => {
  it("are on the roster as hopper (🐇), named in one constant, with Leapfrog and the Carrot Patch, an offset in the others' range", () => {
    const def = BOSS_ROSTER.find((b) => b.id === "hopper")!;
    expect(HOPPER_NAME).toBe("Chub & Chirp");
    expect(def).toMatchObject({ name: HOPPER_NAME, icon: "🐇", kit: HOPPER_NAME, powers: { passive: "leapfrog", ultimate: "carrotpatch" } });
    const others = BOSS_ROSTER.filter(isPlayable).map((b) => b.offset);
    expect(def.offset).toBeGreaterThanOrEqual(Math.min(...others));
    expect(def.offset).toBeLessThanOrEqual(Math.max(...others));
  });

  it("are live with their art (Oct 18): met at random, on every menu, picked by name", () => {
    const def = BOSS_ROSTER.find((b) => b.id === "hopper")!;
    expect(isPlayable(def)).toBe(true);
    const met = new Set<string>();
    for (let roll = 0; roll < 1; roll += 0.01) met.add(chooseBoss(roll).id);
    expect(met).toContain("hopper");
    expect(chooseBoss(0.5, "hopper").id).toBe("hopper");
    for (const admin of [false, true]) for (const r of [false, true]) expect(menuBosses({ admin, raid: r }).map((b) => b.id)).toContain("hopper");
    expect(raid().boss!.id).toBe("hopper");
  });
});

describe("Leapfrog: which pawns hop (hopOptions)", () => {
  it("his pawn nose to nose with yours hops over it to the empty square beyond: two squares on, yours untouched", () => {
    const fen = "4k3/8/8/4p3/4P3/8/8/4K3 b - - 0 1";
    const { options, refused } = hopOptions(fen, B);
    expect(refused).toEqual([]);
    expect(options).toEqual([{ from: "e5", over: "e4", to: "e3", fen: "4k3/8/8/8/4P3/4p3/8/4K3 b - - 0 1" }]);
    // He still moves after it (him to move), and the position is one the engine plays.
    expect(sideToMove(options[0]!.fen)).toBe("b");
    sound(options[0]!.fen);
  });

  it("as White (the crowd Black: ?side=b), the other way up", () => {
    const { options } = hopOptions("4k3/8/8/4p3/4P3/8/8/4K3 w - - 0 1", W);
    expect(options.map((o) => [o.from, o.over, o.to])).toEqual([["e4", "e5", "e6"]]);
  });

  it("only over a pawn of yours directly in front of his (no other piece, no pawn of his own, nothing beside it), and only on his turn", () => {
    expect(hopOptions("4k3/8/8/4p3/4N3/8/8/4K3 b - - 0 1", B)).toEqual({ options: [], refused: [] });
    expect(hopOptions("4k3/8/8/4p3/4p3/8/8/4K3 b - - 0 1", B)).toEqual({ options: [], refused: [] });
    expect(hopOptions("4k3/8/8/4p3/3P4/8/8/4K3 b - - 0 1", B)).toEqual({ options: [], refused: [] });
    expect(hopOptions("4k3/8/8/4p3/4P3/8/8/4K3 w - - 0 1", B)).toEqual({ options: [], refused: [] });
  });

  it("never when the square beyond isn't empty, either side's piece", () => {
    expect(hopOptions("4k3/8/8/4p3/4P3/4N3/8/4K3 b - - 0 1", B)).toEqual({ options: [], refused: [{ from: "e5", why: "blocked" }] });
    expect(hopOptions("4k3/8/8/4p3/4P3/4n3/8/4K3 b - - 0 1", B).refused).toEqual([{ from: "e5", why: "blocked" }]);
  });

  it("never onto your back rank (Eric: no instant queen), either way up", () => {
    expect(hopOptions("4k3/8/8/8/8/4p3/4P3/K7 b - - 0 1", B)).toEqual({ options: [], refused: [{ from: "e3", why: "lastRank" }] });
    expect(hopOptions("k7/4p3/4P3/8/8/8/8/4K3 w - - 0 1", W)).toEqual({ options: [], refused: [{ from: "e6", why: "lastRank" }] });
  });

  it("never onto the rank before it either: his move comes straight after the hop, so from there he'd queen before you move (either way up)", () => {
    // (The review's line, the crowd White: 1.e3 e5 2.a3 e4 3.a4. A hop to e2, then exd1=Q or exf1=Q.)
    const white = after(["e3", "e5", "a3", "e4", "a4"]);
    expect(hopOptions(white, B)).toEqual({ options: [], refused: [{ from: "e4", why: "nextToLast" }] });
    // (The crowd Black, a French: 1.e4 e6 2.e5 a6. A hop to e7, then exd8=Q or exf8=Q.)
    const black = after(["e4", "e6", "e5", "a6"]);
    expect(hopOptions(black, W)).toEqual({ options: [], refused: [{ from: "e5", why: "nextToLast" }] });
    // (Bare: nothing to take, the square ahead free; the hop would still put his pawn one push from queening.)
    expect(hopOptions("4k3/8/8/K7/4p3/4P3/8/8 b - - 0 1", B).refused).toEqual([{ from: "e4", why: "nextToLast" }]);
    expect(hopOptions("8/8/4p3/4P3/k7/8/8/4K3 w - - 0 1", W).refused).toEqual([{ from: "e5", why: "nextToLast" }]);
  });

  it("never one that frees another pawn of his to promote (it blocks a pin on it): he'd queen before you move; a promotion he already had doesn't stop it", () => {
    // (Your bishop on h8 pins his b2 pawn to his king on a1; a hop to d4 would block the diagonal: b1=Q.)
    const pinned = "7B/8/3p4/3P4/6K1/8/1p6/k7 b - - 0 1";
    expect(promotions(pinned)).toEqual([]);
    expect(hopOptions(pinned, B)).toEqual({ options: [], refused: [{ from: "d6", why: "promote" }] });
    // (The other way up: your bishop on h1 pins his b7 pawn to his king on a8; a hop to d5 would block it.)
    expect(hopOptions("K7/1P6/8/6k1/3p4/3P4/8/7b w - - 0 1", W)).toEqual({ options: [], refused: [{ from: "d3", why: "promote" }] });
    // (No bishop: b1=Q was his already; the hop didn't make it.)
    const had = "8/8/3p4/3P4/6K1/8/1p6/k7 b - - 0 1";
    expect(promotions(had)).toHaveLength(4);
    expect(hopOptions(had, B).options.map((o) => o.to)).toEqual(["d4"]);
  });

  it("never a pinned pawn: his king left attacked", () => {
    // (The d5 pawn stands between your bishop on g2 and his king on c6.)
    expect(hopOptions("8/8/2k5/3p4/3P4/8/6B1/4K3 b - - 0 1", B)).toEqual({ options: [], refused: [{ from: "d5", why: "pinned" }] });
  });

  it("in check as his turn begins: none (it waits; he answers the check with his move)", () => {
    // (Your bishop on b5 checks his king on e8; a hop of the e5 pawn can't answer it.)
    expect(hopOptions("4k3/8/8/1B2p3/4P3/8/8/4K3 b - - 0 1", B)).toEqual({ options: [], refused: [{ from: "e5", why: "inCheck" }] });
  });

  it("never one that gives check: the pawn itself, or a line it opens", () => {
    expect(hopOptions("8/8/4k3/2p5/2P5/8/3K4/8 b - - 0 1", B)).toEqual({ options: [], refused: [{ from: "c5", why: "check" }] });
    // (His bishop on b8 behind the d6 pawn, your king on h2: the hop opens the diagonal.)
    expect(hopOptions("1bk5/8/3p4/3P4/8/8/7K/8 b - - 0 1", B)).toEqual({ options: [], refused: [{ from: "d6", why: "check" }] });
  });

  it("clears the en passant square, starts the fifty-move count again, keeps castling and the move number", () => {
    // (You just played d2-d4 past his e4 pawn: d3 was his to take en passant.)
    const fen = "r3k2r/8/8/7p/3Pp2P/8/8/R3K2R b KQkq d3 7 30";
    expect(legalMoves(fen)).toContain("e4d3");
    const [o] = hopOptions(fen, B).options;
    expect(o).toMatchObject({ from: "h5", over: "h4", to: "h3" });
    expect(o!.fen).toBe("r3k2r/8/8/8/3Pp2P/7p/8/R3K2R b KQkq - 0 30");
    expect(legalMoves(o!.fen)).not.toContain("e4d3");
  });

  it("never one that leaves him without a move (no stalemate by a power)", () => {
    // (His king boxed in by your queen; the hopped pawn blocked by your knight, nothing to take.)
    expect(hopOptions("k7/2Q5/8/4p3/4P3/8/4N3/4K3 b - - 0 1", B)).toEqual({ options: [], refused: [{ from: "e5", why: "noMove" }] });
  });

  it("never one that gives him a mate in one he didn't have (nothing decisive he gets that the crowd can't answer)", () => {
    // (The hop opens b8-h2 for his queen: Qh2 mates, the knight on g4 guarding it, the bishop on c4 taking f1.)
    const fen = "kq6/1p6/3p4/3P4/2b3n1/8/5PP1/6K1 b - - 0 1";
    expect(mateInOne(fen)).toBeNull();
    expect(hopOptions(fen, B)).toEqual({ options: [], refused: [{ from: "d6", why: "mate" }] });
    // A mate in one he already had doesn't stop it (the hop didn't make it): his queen on h8 mates on h2 either way.
    const had = "k6q/1p6/3p4/3P4/2b3n1/8/5PP1/6K1 b - - 0 1";
    expect(mateInOne(had)).not.toBeNull();
    expect(hopOptions(had, B).options.map((o) => o.from)).toEqual(["d6"]);
  });

  it("several at once: each pawn that can, in square order, each refused one with its reason", () => {
    const fen = "4k3/8/8/p2pp2p/P2PP2P/3N4/8/4K3 b - - 0 1";
    const { options, refused } = hopOptions(fen, B);
    expect(options.map((o) => o.from)).toEqual(["a5", "e5", "h5"]);
    expect(refused).toEqual([{ from: "d5", why: "blocked" }]);
    for (const o of options) sound(o.fen);
  });
});

describe("Leapfrog: the engine's pick (hopFrom)", () => {
  it("the hop best for him (him to move: the engine's own score of each), equals in the order given; no engine, none", async () => {
    const fen = "4k3/8/8/p3p2p/P3P2P/8/8/4K3 b - - 0 1";
    const fens = hopOptions(fen, B).options.map((o) => o.fen);
    expect(fens).toHaveLength(3);
    // (The engine likes the h-pawn's hop best.)
    const engine = fakeEngine((f) => (pieceAt(f, "h3") ? 0.8 : 0.5));
    expect(await hopFrom([engine], fen, fens)).toEqual({ fen: fens[2] });
    expect(await hopFrom([fakeEngine(() => 0.5)], fen, fens)).toEqual({ fen: fens[0] });
    expect(await hopFrom([], fen, fens)).toBeNull();
    expect(await hopFrom([engine], fen, [])).toBeNull();
  });
});

describe("Leapfrog in a battle", () => {
  /** A battle from a position of our own (the crowd to move: a base on the board at its ply). */
  const from = (fen: string, o: Parameters<typeof raid>[0] = {}) => {
    const r = raid(o);
    const board = r.boards.get(0)!;
    r.boards.set(0, { ...board, fen, bases: [...(board.bases ?? []), { ply: board.history.length, fen }] });
    return counted(r, fen);
  };
  /** Pawns nose to nose on the a, d, e and h files, nothing in the way: four hops to choose from after your rook's move. */
  const FOUR = "r3k3/8/8/p2pp2p/P2PP2P/8/8/R3K3 w - - 0 20";

  it("the test switch (?power=leapfrog): from 1.e4 e5, the crowd to move: whatever you play first, his e5 pawn hops over your e4 (and the other way up)", async () => {
    for (const side of [W, B]) {
      const r = raid({ patch: { bossPowerTest: "leapfrog" }, side });
      expect(r.boss!.crowdSide).toBe(side);
      expect(r.boards.get(0)!.history).toEqual(LEAPFROG_TEST_MOVES[side]);
      expect(r.boss!.startPly).toBe(LEAPFROG_TEST_MOVES[side].length);
      const fen = fenOf(r);
      expect(sideToMove(fen)).toBe(side);
      // Every first move you could play leaves the hop due.
      for (const m of legalMoves(fen)) {
        const { options } = hopOptions(applyMove(fen, m), side === "w" ? "b" : "w");
        expect(options.map((o) => o.from), m).toEqual([side === "w" ? "e5" : "e4"]);
      }
    }
  });

  it("at the start of his turn: the hop, a base on the board at its ply (no move added), its moment with this turn's; then his move", async () => {
    const r = raid({ patch: { bossPowerTest: "leapfrog" } });
    await crowd(r, "g1f3");
    expect(r.bossToMove()).toBe(true);
    expect(dueKind(r)).toBe("hop");
    // (One pawn can hop: nothing to weigh, no engine asked.)
    expect(r.stepAsk()).toBeNull();
    const plies = r.boards.get(0)!.history.length;
    const hop = landDue(r, "hop", null)!;
    expect(hop).toEqual({ at: 1, from: "e5", over: "e4", to: "e3" });
    const board = r.boards.get(0)!;
    expect(board.history).toHaveLength(plies);
    expect(board.bases).toContainEqual({ ply: plies, fen: board.fen });
    expect(pieceAt(board.fen, "e3")).toEqual({ color: "b", type: "p" });
    expect(pieceAt(board.fen, "e5")).toBeNull();
    expect(pieceAt(board.fen, "e4")).toEqual({ color: "w", type: "p" });
    expect(fenAtPly(board.history, plies, board.bases)).toBe(board.fen);
    const p = r.boss!.powers!;
    expect(p.hop).toEqual(hop);
    expect(p.hops).toBe(1);
    expect(p.events.at(-1)).toEqual({ kind: "hop", turn: p.turn, square: "e3", squares: ["e5", "e4", "e3"] });
    // One a turn: none again before his move; he still moves.
    expect(dueKind(r)).toBeNull();
    expect(r.applyStep(null, "hop")).toBeNull();
    expect(r.bossToMove()).toBe(true);
    // (Even when others could still hop: after one of four, three still could, and none comes before his move.)
    const four = from(FOUR);
    await crowd(four, "a1b1");
    expect(fromOf(landDue(four, "hop", null))).toBe("a5");
    expect(hopOptions(fenOf(four), B).options.map((o) => o.from)).toEqual(["d5", "e5", "h5"]);
    expect(dueKind(four)).toBeNull();
    expect(four.applyStep(null, "hop")).toBeNull();
    expect(four.boss!.powers!.hops).toBe(1);
    const move = await r.playBoss();
    expect(legalMoves(board.fen)).toContain(move);
    expect(r.boards.get(0)!.history).toHaveLength(plies + 1);
    // Your turn right after it doesn't count for fair play; the one after does (unless another hop came).
    expect(powerTurn(r.boss)).toBe(true);
    await turn(r);
    expect(powerTurn(r.boss)).toBe(r.boss!.powers!.hop!.at === r.boss!.crowdMoves);
  });

  it("the review's line in a battle (the crowd White: 1.e3 e5 2.a3 e4 3.a4): no hop to e2, and his move can't queen", async () => {
    const r = from(after(["e3", "e5", "a3", "e4"]));
    await crowd(r, "a3a4");
    expect(r.bossToMove()).toBe(true);
    expect(dueKind(r)).toBeNull();
    expect(pieceAt(fenOf(r), "e4")).toEqual({ color: "b", type: "p" });
    expect(promotions(fenOf(r))).toEqual([]);
    expect((await r.playBoss()).length).toBe(4);
  });

  it("several can: the host's (or this device's) engine picks; anything that isn't one of them (an older app's move, none), the first", async () => {
    const r = from(FOUR);
    await crowd(r, "a1b1");
    const c = (r.stepAsk() as StepPick).candidates;
    expect(c).toHaveLength(4);
    expect(fromOf(landDue(r, "hop", c[2]!))).toBe("e5");
    for (const pick of ["e2e4", "", null]) {
      const s = from(FOUR);
      await crowd(s, "a1b1");
      expect(fromOf(landDue(s, "hop", pick))).toBe("a5");
    }
    // This device's engines: the one best for him (hopFrom).
    const best = from(FOUR, { engine: fakeEngine((f) => (pieceAt(f, "h3") ? 0.9 : 0.4)) });
    await crowd(best, "a1b1");
    expect(fromOf(await playDue(best, "hop"))).toBe("h5");
  });

  it("at most hopMax (2) a battle: nose to nose after that, nothing", async () => {
    expect(BOSS_POWERS.hopMax).toBe(2);
    const r = from(FOUR);
    let hops = 0;
    let stopped = 0;
    for (let t = 0; t < 10 && !r.isOver() && !r.stageComplete(); t++) {
      // (Your rook or king only: your pawns stay where they are.)
      await crowd(r, legalMoves(fenOf(r)).filter((m) => pieceAt(fenOf(r), m.slice(0, 2))?.type !== "p").sort()[0]);
      if (r.isOver() || r.stageComplete()) break;
      // (His Carrot Patch, if his meter fills meanwhile: the cast is his whole turn.)
      if (dueKind(r) === "carrots") {
        landDue(r, "carrots", null);
        continue;
      }
      const could = hopOptions(fenOf(r), "b").options.length > 0;
      // (Turf's hop-around shares the step: only a hop counts.)
      const step = dueKind(r) === "hop" ? await playDue(r, "hop") : null;
      if (step && isHop(step)) hops++;
      else if (could && hops === 2) stopped++;
      expect(r.boss!.powers!.hops ?? 0).toBeLessThanOrEqual(2);
      if (r.bossToMove()) await r.playBoss();
    }
    expect(hops).toBe(2);
    expect(r.boss!.powers!.hops).toBe(2);
    expect(stopped).toBeGreaterThan(0);
  });

  it("the boss view carries the hop (optional: older apps ignore it), as JSON; his moment's length is the server's and the screens'", async () => {
    const r = raid({ patch: { bossPowerTest: "leapfrog" } });
    expect((JSON.parse(JSON.stringify(r.bossView())) as NetBoss).powers!.hop).toBeNull();
    await turn(r, "g1f3");
    const v = JSON.parse(JSON.stringify(r.bossView())) as NetBoss;
    expect(v.powers!.hop).toEqual({ at: 1, from: "e5", over: "e4", to: "e3" });
    expect(POWER_FX.hop).toBe(HOPPER_FX.hop);
  });

  it("QUEEN SLAIN! never again in his thinking after the hop", () => {
    const board = { history: ["d1d8"], bases: [{ ply: 0, fen: "3qk3/8/8/8/8/8/8/3QK3 w - - 0 1" }], captures: [{ ply: 1, side: "w" as const, from: "d1", to: "d8", piece: "q" as const, color: "b" as const }] };
    const view = { crowdSide: "w" as const, crowdMoves: 5, board, powers: { events: [] as { kind: string }[] } };
    expect(queenSlain(view)).toBe(true);
    expect(queenSlain({ ...view, powers: { events: [{ kind: "hop" }], hop: { at: 5 } } })).toBe(false);
    expect(queenSlain({ ...view, powers: { events: [], hop: { at: 4 } } })).toBe(true);
  });

  it("a runner restored from its snapshot (as every lobby event restores it) works the hop out the same", async () => {
    const r = raid({ patch: { bossPowerTest: "leapfrog" } });
    await crowd(r, "g1f3");
    const restored = MatchRunner.restore(structuredClone(r.snapshot()), { settings: SETTINGS({ bossPowerTest: "leapfrog" }), rng: mulberry32(5), engines: [fakeEngine()], library: [opening(LINE)] });
    expect(dueKind(restored)).toBe("hop");
    expect(restored.stepAsk()).toEqual(r.stepAsk());
  });
});

describe("the Pawn Bounce (Eric, Nov 22): the crowd's first double push knocked back a square, once a battle", () => {
  /** A battle from a position of our own (the crowd to move: a base on the board at its ply). */
  const from = (fen: string, o: Parameters<typeof raid>[0] = {}) => {
    const r = raid(o);
    const board = r.boards.get(0)!;
    r.boards.set(0, { ...board, fen, bases: [...(board.bases ?? []), { ply: board.history.length, fen }] });
    return counted(r, fen);
  };

  it("bounceOption: the crowd's double push, either way up, back to the square it passed, the en passant square gone; anything else, none", () => {
    expect(BOSS_POWERS.pawnBounceMax).toBe(1);
    const e4 = applyMove(START_FEN, "e2e4");
    const back = bounceOption(e4, B, "e2e4");
    expect(back).toEqual({ from: "e4", to: "e3", fen: "rnbqkbnr/pppppppp/8/8/8/4P3/PPPP1PPP/RNBQKBNR b KQkq - 0 1" });
    sound((back as { fen: string }).fen);
    // (The other way up: the crowd Black, him White.)
    expect(bounceOption(after(["Nf3", "e5"]), W, "e7e5")).toEqual({ from: "e5", to: "e6", fen: "rnbqkbnr/pppp1ppp/4p3/8/8/5N2/PPPPPPPP/RNBQKB1R w KQkq - 0 2" });
    // (The en passant square goes with it: his d4 pawn could take en passant; after it, it can take on e3 as ever.)
    const ep = applyMove("4k3/8/8/8/3p4/8/4P3/4K3 w - - 0 30", "e2e4");
    expect(ep.split(" ")[3]).toBe("e3");
    const epBack = bounceOption(ep, B, "e2e4") as { fen: string };
    expect(epBack.fen).toBe("4k3/8/8/8/3p4/4P3/8/4K3 b - - 0 30");
    expect(legalMoves(epBack.fen)).toContain("d4e3");
    // Not a double push of the crowd's pawn standing where it landed: none.
    expect(bounceOption(applyMove(START_FEN, "e2e3"), B, "e2e3")).toBeNull();
    expect(bounceOption(applyMove(START_FEN, "g1f3"), B, "g1f3")).toBeNull();
    expect(bounceOption(e4, B, null)).toBeNull();
    expect(bounceOption(after(["e4", "e5"]), B, "e7e5")).toBeNull();
    expect(bounceOption("4k3/8/8/8/4Q3/8/8/4K3 b - - 1 30", B, "e2e4")).toBeNull();
  });

  it("each skip: his king in check, the square behind taken, either king attacked after it, a mate in one he didn't have", () => {
    // (The push checks his king: he answers it with his move.)
    expect(bounceOption(applyMove("8/8/8/4k3/8/8/3P4/4K3 w - - 0 30", "d2d4"), B, "d2d4")).toEqual({ why: "inCheck" });
    // (The square it passed taken: no game reaches it, but the rule says so.)
    expect(bounceOption("4k3/8/8/8/4P3/4n3/8/4K3 b - - 0 30", B, "e2e4")).toEqual({ why: "blocked" });
    // (Your push blocked his rook's check: back, it would bare your king.)
    expect(bounceOption(applyMove("4k3/8/8/8/r6K/8/4P3/8 w - - 0 30", "e2e4"), B, "e2e4")).toEqual({ why: "exposed" });
    // (Back on e3, your pawn would check his king on f4.)
    expect(bounceOption(applyMove("8/8/8/8/5k2/8/4P3/4K3 w - - 0 30", "e2e4"), B, "e2e4")).toEqual({ why: "check" });
    // (Off e4, his queen's line to g2 opens: Qxg2 mate, which he didn't have.)
    const mated = applyMove("k5r1/1q6/8/8/8/8/4P1PP/5R1K w - - 0 30", "e2e4");
    expect(mateInOne(mated)).toBeNull();
    expect(bounceOption(mated, B, "e2e4")).toEqual({ why: "mate" });
    expect(mateInOne((bounceOption(mated.replace("k5r1", "k7"), B, "e2e4") as { fen: string }).fen)).toBeNull();
  });

  it("in a battle: at the start of his turn, before his move: a base at its ply (no move added), its moment with this turn's; then his move; once a battle", async () => {
    const r = raid({ side: W });
    await crowd(r, "e2e4");
    expect(r.bossToMove()).toBe(true);
    expect(dueKind(r)).toBe("hop");
    // (No hop to pick: nothing to ask.)
    expect(r.stepAsk()).toBeNull();
    // (Its cap from the settings it's given: none at pawnBounceMax 0, review of #883.)
    const battle = (r as unknown as { battle: Parameters<typeof hopperBattle.due>[0] }).battle;
    expect(hopperBattle.due(battle, { ...BOSS_POWERS, pawnBounceMax: 0 })).toBe(false);
    const plies = r.boards.get(0)!.history.length;
    const step = landDue(r, "hop", null)!;
    expect(step).toEqual({ at: 1, from: "e4", to: "e3" });
    expect(isHop(step)).toBe(false);
    const board = r.boards.get(0)!;
    expect(board.history).toHaveLength(plies);
    expect(board.bases).toContainEqual({ ply: plies, fen: board.fen });
    expect(fenAtPly(board.history, plies, board.bases)).toBe(board.fen);
    expect(pieceAt(board.fen, "e3")).toEqual({ color: "w", type: "p" });
    expect(pieceAt(board.fen, "e4")).toBeNull();
    expect(board.fen.split(" ")[3]).toBe("-");
    // (The last move shown is the bounce: your pawn is no longer where the push put it; review of #883.)
    expect(board.lastMove).toBe("e4e3");
    sound(board.fen);
    const p = r.boss!.powers!;
    expect(p.pawnBounce).toEqual(step);
    expect(p.pawnBounces).toBe(1);
    expect(p.hop ?? null).toBeNull();
    expect(p.events.at(-1)).toEqual({ kind: "pawnBounce", turn: p.turn, square: "e3", squares: ["e4", "e3"] });
    // One a turn: nothing more before his move; he still moves, from the bounced position.
    expect(dueKind(r)).toBeNull();
    expect(r.applyStep(null, "hop")).toBeNull();
    const move = await r.playBoss();
    expect(legalMoves(board.fen)).toContain(move);
    // The boss view carries it (optional: older apps ignore it), as JSON; your turn after it doesn't count for fair play.
    expect((JSON.parse(JSON.stringify(r.bossView())) as NetBoss).powers!.pawnBounce).toEqual({ at: 1, from: "e4", to: "e3" });
    expect(POWER_FX.pawnBounce).toBe(HOPPER_FX.pawnBounce);
    expect(powerTurn(r.boss)).toBe(true);
    // Once a battle: your next double push stays where it is.
    const push = legalMoves(fenOf(r)).filter((m) => m[1] === "2" && m[3] === "4" && pieceAt(fenOf(r), m.slice(0, 2))?.type === "p").sort()[0]!;
    await crowd(r, push);
    expect(pieceAt(fenOf(r), push.slice(2, 4))).toEqual({ color: "w", type: "p" });
    const again = dueKind(r) === "hop" ? landDue(r, "hop", null) : null;
    expect(again && !isHop(again)).toBeFalsy();
    expect(r.boss!.powers!.pawnBounces).toBe(1);
    expect(powerTurn(r.boss)).toBe(!!again);
  });

  it("a push it can't bounce waits for your next double push", async () => {
    // (His army all there, so his meter stays low: no Carrot Patch cast takes his turn.)
    const r = from("rnbq1bnr/pppppppp/8/8/5k2/8/P3P3/4K3 w - - 0 30", { side: W });
    await crowd(r, "e2e4");
    expect(bounceOption(fenOf(r), B, "e2e4")).toEqual({ why: "check" });
    expect(dueKind(r)).toBeNull();
    await r.playBoss();
    await crowd(r, "a2a4");
    // (The cast is first on his sheet: not due, the bounce comes.)
    expect(dueKind(r)).not.toBe("carrots");
    expect(dueKind(r)).toBe("hop");
    expect(landDue(r, "hop", null)).toEqual({ at: 2, from: "a4", to: "a3" });
  });

  it("one power a turn, the bounce first: with a hop due too, the hop waits for his next turn", async () => {
    const r = raid({ patch: { bossPowerTest: "leapfrog" }, side: W });
    await crowd(r, "d2d4");
    expect(hopOptions(fenOf(r), B).options.map((o) => o.from)).toEqual(["e5"]);
    expect(landDue(r, "hop", null)).toEqual({ at: 1, from: "d4", to: "d3" });
    expect(r.boss!.powers!.hop ?? null).toBeNull();
    expect(dueKind(r)).toBeNull();
    await r.playBoss();
    const quiet = legalMoves(fenOf(r)).includes("g1f3") ? "g1f3" : "b1c3";
    await crowd(r, quiet);
    expect(landDue(r, "hop", null)).toEqual({ at: 2, from: "e5", over: "e4", to: "e3" });
  });

  it("Leapfrog hops that same turn: no bounce after it, even one the hop makes possible", async () => {
    // (Your push blocked his rook's check, so it can't come back: it would bare your king. His c6 pawn hops over your c5 onto
    // c4, between his rook and your king: back now, it no longer would, but one power a turn.)
    const r = from("4k3/8/2p5/2P5/r6K/8/4P3/8 w - - 0 30", { side: W });
    await crowd(r, "e2e4");
    expect(bounceOption(fenOf(r), B, "e2e4")).toEqual({ why: "exposed" });
    expect(landDue(r, "hop", null)).toEqual({ at: 1, from: "c6", over: "c5", to: "c4" });
    expect(bounceOption(fenOf(r), B, "e2e4")).toMatchObject({ from: "e4", to: "e3" });
    expect(dueKind(r)).toBeNull();
    expect(r.boss!.powers!.pawnBounces ?? 0).toBe(0);
  });

  it("a double push in the opening the battle starts from isn't yours: none", () => {
    const r = raid({ side: B });
    r.boards.set(0, newBoard(0, { ...BOSS_OPENING, moves: ["g1f3", "e7e5"] }, 2));
    expect(r.bossToMove()).toBe(true);
    expect(bounceOption(fenOf(r), W, "e7e5")).toMatchObject({ from: "e5", to: "e6" });
    expect(dueKind(r)).toBeNull();
  });

  it("QUEEN SLAIN! never again in his thinking after the bounce", () => {
    const board = { history: ["d1d8"], bases: [{ ply: 0, fen: "3qk3/8/8/8/8/8/8/3QK3 w - - 0 1" }], captures: [{ ply: 1, side: "w" as const, from: "d1", to: "d8", piece: "q" as const, color: "b" as const }] };
    const view = { crowdSide: "w" as const, crowdMoves: 5, board, powers: { events: [] as { kind: string }[] } };
    expect(queenSlain({ ...view, powers: { events: [{ kind: "pawnBounce" }], pawnBounce: { at: 5 } } })).toBe(false);
    expect(queenSlain({ ...view, powers: { events: [], pawnBounce: { at: 4 } } })).toBe(true);
  });
});

// (A bigger run of the same, 120 battles with strikes: reports/hopper-sim.md, "The fuzz".)
describe("Leapfrog: the ground rules, over many battles (a fuzz, as #267's review)", () => {
  it("every hop and move leaves a legal position the engine plays, with a move or a real ending; replays match; never the last two ranks or a new promotion; never past the cap", async () => {
    const counts: Record<string, number> = {};
    for (let seed = 1; seed <= 10; seed++) {
      const r = raid({ seed, side: seed % 2 ? W : B, patch: seed % 3 ? { bossPowerTest: "leapfrog" } : {} });
      const rng = mulberry32(seed * 7919);
      const his = r.boss!.crowdSide === "w" ? "b" : "w";
      for (let t = 0; t < 36 && !r.isOver() && !r.stageComplete(); t++) {
        r.deal();
        const allowed = r.crowdAllowed() ?? legalMoves(fenOf(r));
        // (Pawn moves first, often: they make nose-to-nose pawns.)
        const pawns = allowed.filter((m) => pieceAt(fenOf(r), m.slice(0, 2))?.type === "p");
        const pool = pawns.length && rng() < 0.6 ? pawns : allowed;
        await r.score(new Map([["h0", { move: [...pool].sort()[Math.floor(rng() * pool.length)]!, thinkMs: 1000 }]]));
        if (r.isOver() || r.stageComplete()) break;
        // (His Carrot Patch, if his meter fills: the cast is his whole turn.)
        if (dueKind(r) === "carrots") {
          landDue(r, "carrots", null);
          continue;
        }
        if (dueKind(r) === "hop") {
          const before = fenOf(r);
          const step = (await playDue(r, "hop"))!;
          const board = r.boards.get(0)!;
          sound(board.fen);
          expect(legalMoves(board.fen).length).toBeGreaterThan(0);
          expect(fenAtPly(board.history, board.history.length, board.bases)).toBe(board.fen);
          expect(gameEndWith(board.history, board.bases)).toBeNull();
          expect(board.fen.split(" ")[5]).toBe(before.split(" ")[5]);
          // (No instant queen either way: every promotion his move has now, he had before.)
          for (const m of promotions(board.fen)) expect(promotions(before)).toContain(m);
          expect(r.bossToMove()).toBe(true);
          // (One a turn: nothing more before his move.)
          expect(dueKind(r)).toBeNull();
          const kind = hopperStepKind(step);
          // (Turf's hop-around: nothing on the board moves; the square he lands on is his, with no piece on it.)
          if (kind === "turfHop") {
            const hop = step as { hops: string[]; to: string };
            counts.turfHops = (counts.turfHops ?? 0) + 1;
            expect(board.fen).toBe(before);
            expect(pieceAt(board.fen, hop.to)).toBeNull();
            expect(r.boss!.powers!.turf!.owner[hop.to.charCodeAt(0) - 97 + 8 * (Number(hop.to[1]) - 1)]).toBe("b");
          } else {
            expect(board.fen.split(" ")[3]).toBe("-");
            expect(kingAttacked(board.fen, his)).toBe(false);
          }
          if (kind === "pawnBounce") {
            const bounce = step as { from: string; to: string };
            // (The Pawn Bounce: the crowd's pawn its double push brought one square back, from the move just played.)
            counts.bounces = (counts.bounces ?? 0) + 1;
            expect(board.history.at(-1)).toBe(`${bounce.from[0]}${Number(bounce.from[1]) + (his === "b" ? -2 : 2)}${bounce.from}`);
            expect(Math.abs(Number(bounce.to[1]) - Number(bounce.from[1]))).toBe(1);
            expect(pieceAt(board.fen, bounce.to)).toEqual({ color: r.boss!.crowdSide, type: "p" });
            expect(pieceAt(board.fen, bounce.from)).toBeNull();
          } else if (isHop(step)) {
            const hop = step;
            counts.hops = (counts.hops ?? 0) + 1;
            expect(Number(hop.to[1])).not.toBe(his === "b" ? 1 : 8);
            expect(Number(hop.to[1])).not.toBe(his === "b" ? 2 : 7);
            expect(Math.abs(Number(hop.to[1]) - Number(hop.from[1]))).toBe(2);
            expect(pieceAt(board.fen, hop.to)).toEqual({ color: his, type: "p" });
            expect(pieceAt(board.fen, hop.over)?.type).toBe("p");
          }
        }
        expect(r.boss!.powers!.hops ?? 0).toBeLessThanOrEqual(BOSS_POWERS.hopMax);
        expect(r.boss!.powers!.pawnBounces ?? 0).toBeLessThanOrEqual(BOSS_POWERS.pawnBounceMax);
        if (r.bossToMove()) await r.playBoss();
        const board = r.boards.get(0)!;
        expect(stockfishRefuses(board.fen)).toBeNull();
        expect(fenAtPly(board.history, board.history.length, board.bases)).toBe(board.fen);
      }
    }
    // (Enough hops to mean something: the test switch's battles alone bring one each. And bounces: the crowd pushes pawns often.)
    expect(counts.hops).toBeGreaterThanOrEqual(6);
    expect(counts.bounces).toBeGreaterThanOrEqual(5);
    expect(counts.turfHops).toBeGreaterThanOrEqual(5);
  }, 90_000);
});
