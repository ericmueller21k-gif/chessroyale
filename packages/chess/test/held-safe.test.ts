import { afterEach, describe, expect, it, vi } from "vitest";
import { BOSS_POWERS, type BossState } from "@chessroyale/core";
import { MatchRunner, bossAllowed, bestReplyFrom, bossMoveFrom, heldPawns, kingAttacked, legalMoves, pieceAt, swingBarred, takenSquare, takesHeld, withPiece, type EngineLike, type MoveScore } from "../src/index.ts";
import { KIT_OPENING, copyOf, fakeEngine, kitSettings, runBattle, type KitBattle } from "./boss-kit-lib.ts";

/**
 * The held pieces' rule (Eric, Dec 4: "you can't just freeze your queen and then take it for free"; docs/decisions/2026-12-04-held-piece-safe.md):
 * a crowd piece a boss's power kept from moving on the crowd's last turn can't be taken by the bosses' next move. A pawn can, unless the
 * capture gives check or swings the game by BOSS_POWERS.heldPawnSwing pawns. When every move he may play takes such a piece, he may.
 * Every hold on the board layer, every boss: the boss kit checks it in every battle too (its invariant 10).
 */

/** A boss state with `squares` safe from his move now (crowd White, him Black to move; no powers needed for the rule). */
const held = (squares: string[], at = 5): BossState => ({ elo: 1500, crowdSide: "w", crowdMoves: at, sinceKill: 0, kills: [], heldSafe: { at, squares } });

describe("the held pieces' rule, on a board", () => {
  // (His knight on e3 next to your queen on d1 and your pawn on g2; his king on e8.)
  const FEN = "4k3/8/8/8/8/4n3/6PP/3Q3K b - - 0 1";

  it("a held queen attacked isn't taken: every other move stays his", () => {
    expect(takesHeld(FEN, "e3d1", ["d1"])).toBe(true);
    const allowed = bossAllowed(held(["d1"]), FEN)!;
    expect(allowed).not.toContain("e3d1");
    expect(allowed.length).toBe(legalMoves(FEN).length - 1);
  });

  it("only his next move: a record from an earlier crowd move, or with the crowd to move, stops nothing", () => {
    expect(bossAllowed({ ...held(["d1"]), crowdMoves: 6 }, FEN)).toBeNull();
    expect(bossAllowed(held(["d1"]), FEN.replace(" b ", " w "))).toBeNull();
  });

  it("a held pawn may be taken, unless the capture gives check", () => {
    expect(takesHeld(FEN, "e3g2", ["g2"])).toBe(false);
    expect(bossAllowed(held(["g2"]), FEN)).toBeNull();
    // (His knight on e3 takes your pawn on g2 with check to your king on h4.)
    const check = "4k3/8/8/8/7K/4n3/6P1/8 b - - 0 1";
    expect(takesHeld(check, "e3g2", ["g2"])).toBe(true);
    expect(bossAllowed(held(["g2"]), check)).not.toContain("e3g2");
    // (The square a capture empties: en passant's is the pawn's, not where his pawn lands. In play a held pawn is never taken that way,
    // since the pawn that just double-stepped moved; the rule reads the square all the same: with check, it's off.)
    expect(takenSquare(FEN, "e3d1")).toBe("d1");
    expect(takenSquare(FEN, "e3f5")).toBeNull();
    const ep = "4k3/8/8/8/3pP3/8/5K2/8 b - e3 0 1";
    expect(takenSquare(ep, "d4e3")).toBe("e4");
    expect(takesHeld(ep, "d4e3", ["e4"])).toBe(true);
    expect(takesHeld(ep, "d4e3", ["e3"])).toBe(false);
  });

  it("his only move takes a held piece: he may (a held queen checking him, nothing else answers it)", () => {
    const only = "8/8/6pp/7k/5P1p/8/1n5P/3Q3K b - - 0 1";
    expect(legalMoves(only)).toEqual(["b2d1"]);
    expect(bossAllowed(held(["d1"]), only)).toBeNull();
  });

  it("every move he has takes one: the rule lifts (two ways to take your held queen checking him)", () => {
    const both = "8/8/6pp/7k/5P1p/8/1n5P/r2Q3K b - - 0 1";
    expect(legalMoves(both).sort()).toEqual(["a1d1", "b2d1"]);
    expect(bossAllowed(held(["d1"]), both)).toBeNull();
  });

  it("the held pawns he may still take now (his engine's swing check): heldSafe's pawns, his move only", () => {
    expect(heldPawns(held(["d1", "g2"]), FEN)).toEqual(["g2"]);
    expect(heldPawns({ ...held(["g2"]), crowdMoves: 6 }, FEN)).toEqual([]);
  });
});

describe("the held pawn's swing (his engine's own scores)", () => {
  const FEN = "4k3/8/8/8/8/4n3/6PP/3Q3K b - - 0 1";
  const score = (move: string, expected: number): MoveScore => ({ move, expected });
  // (His win chances at `cp` centipawns, as cpFromExpected reads them: half a pawn past the swing, and half a pawn short of it.)
  const at = (cp: number) => 1 / (1 + Math.exp(-0.00368208 * cp));
  const big = at((BOSS_POWERS.heldPawnSwing + 0.5) * 100);
  const small = at((BOSS_POWERS.heldPawnSwing - 0.5) * 100);

  it(`a capture gaining him ${BOSS_POWERS.heldPawnSwing} pawns or more over his best other move is off; a smaller gain stays`, () => {
    expect(swingBarred(FEN, [score("e3g2", big), score("e8e7", 0.5)], ["g2"])).toEqual(["e3g2"]);
    expect(swingBarred(FEN, [score("e3g2", small), score("e8e7", 0.5)], ["g2"])).toEqual([]);
    // (No held pawn, or nothing else scored to weigh it against: nothing barred.)
    expect(swingBarred(FEN, [score("e3g2", big), score("e8e7", 0.5)], [])).toEqual([]);
    expect(swingBarred(FEN, [score("e3g2", big)], ["g2"])).toEqual([]);
  });

  it("his engine's best move (Full Moon, a best reply) is weighed the same: a big swing plays his best other move", async () => {
    const engine: EngineLike = {
      topMoves: async (_fen, n) => [score("e3g2", big), score("e8e7", 0.5)].slice(0, n),
      topMovesAt: async (_fen, n) => [score("e3g2", big)].slice(0, n),
      scoreMoves: async (_fen, moves) => moves.map((m) => score(m, m === "e3g2" ? big : m === "e8e7" ? 0.5 : 0.3)),
    };
    expect(await bestReplyFrom(engine, FEN, 1000, null, ["g2"])).toBe("e8e7");
    expect(await bestReplyFrom(engine, FEN, 1000, null, null)).toBe("e3g2");
  });

  it("every kind of his move keeps off it: his strength's pick (held back or seeded), a slip, the King's strike, his best", async () => {
    // (An engine that wants the capture at every turn: its best line, its held-back pick, and close to it every other move.)
    const engine: EngineLike = {
      topMoves: async (fen, n) => legalMoves(fen).map((m) => score(m, m === "e3g2" ? big : m === "e8e7" ? 0.5 : 0.49)).sort((a, b) => b.expected - a.expected).slice(0, n),
      topMovesAt: async (_fen, n) => [score("e3g2", big)].slice(0, n),
      scoreMoves: async (_fen, moves) => moves.map((m) => score(m, m === "e3g2" ? big : m === "e8e7" ? 0.5 : 0.49)),
      playAtElo: async () => "e3g2",
    };
    for (const kind of ["elo", "stumble", "stagger", "best"] as const) {
      for (const seeded of [false, true]) {
        const move = await bossMoveFrom(engine, FEN, 1500, 1000, kind, () => 0.01, [5, 15], undefined, null, undefined, null, null, seeded, null, ["g2"]);
        expect(move, `${kind}${seeded ? ", seeded" : ""}`).not.toBe("e3g2");
      }
    }
    // (Without the held pawn, his pick is the capture: the check above is the swing's.)
    expect(await bossMoveFrom(engine, FEN, 1500, 1000, "elo", () => 0.01, [5, 15], undefined, null, undefined, null, null, false, null, null)).toBe("e3g2");
  });
});

/**
 * Each hold on the board layer, in a seeded battle with the kit's driver: at his move with a held piece safe, the piece made a queen and
 * one of his knights set beside it on a copy of the battle: his moves leave it, and the last check (applyBossMove) refuses the capture.
 */
const HOLDS: { name: string; boss: string; test: string; triggerFrom?: number }[] = [
  { name: "Ginger's Freeze", boss: "gingerbread", test: "freeze" },
  { name: "Ginger's Super Freeze", boss: "gingerbread", test: "superfreeze", triggerFrom: 60 },
  { name: "Ginger's Blizzard", boss: "gingerbread", test: "blizzard", triggerFrom: 1 },
  { name: "Boingo's pie freeze", boss: "clown", test: "pie" },
  { name: "Moo's Moonbeam stun", boss: "moo", test: "moonbeam" },
  { name: "Folio's fold", boss: "folio", test: "draft" },
  { name: "the Stranger's Frostfire freeze", boss: "stranger", test: "frostfire" },
  { name: "the Stranger's storm ice", boss: "stranger", test: "storm", triggerFrom: 1 },
  { name: "Chandy's rapid fire and beam", boss: "chandy", test: "dodge", triggerFrom: 1 },
];

const KNIGHT = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]] as const;
const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

/** `fen` (him to move) with your piece on `sq` a queen (unless that checks him) and one of his knights beside it, taking it legal. */
function attackHeld(fen: string, sq: string, crowd: "w" | "b"): { fen: string; capture: string } | null {
  const his = crowd === "w" ? "b" : "w";
  const queen = pieceAt(fen, sq)?.type === "q" ? fen : withPiece(fen, sq, { color: crowd, type: "q" });
  const f = kingAttacked(queen, his) ? fen : queen;
  for (const [df, dr] of KNIGHT) {
    const file = sq.charCodeAt(0) - 97 + df;
    const rank = Number(sq[1]) + dr;
    if (file < 0 || file > 7 || rank < 1 || rank > 8) continue;
    const from = `${"abcdefgh"[file]}${rank}`;
    if (pieceAt(f, from)) continue;
    const set = withPiece(f, from, { color: his, type: "n" });
    if (kingAttacked(set, crowd) || !legalMoves(set).includes(`${from}${sq}`)) continue;
    return { fen: set, capture: `${from}${sq}` };
  }
  return null;
}

describe("every hold on the board layer: a held queen attacked isn't taken by his next move", () => {
  afterEach(() => vi.restoreAllMocks());

  for (const h of HOLDS) {
    it(h.name, async () => {
      const refused = vi.spyOn(console, "error").mockImplementation(() => {});
      let checked = 0;
      let kitRan = 0;
      for (let seed = 1; seed <= 8 && !checked; seed++) {
        const k: KitBattle = { boss: h.boss, seed, side: "w", test: h.test, triggerFrom: h.triggerFrom ?? 12, strikes: [], maxMoves: 30, opening: KIT_OPENING };
        const settings = kitSettings(k);
        const run = await runBattle(k, null, (r: MatchRunner, fen, who) => {
          if (who !== "boss" || checked) return;
          const hs = r.boss!.heldSafe;
          if (!hs || hs.at !== r.boss!.crowdMoves) return;
          const sq = [...hs.squares].filter((s) => pieceAt(fen, s)?.type !== "p").sort((a, b) => VALUE[pieceAt(fen, b)!.type]! - VALUE[pieceAt(fen, a)!.type]!)[0];
          const set = sq ? attackHeld(fen, sq, r.boss!.crowdSide) : null;
          if (!sq || !set) return;
          const copy = copyOf(r, settings, [fakeEngine()]);
          const board = copy.boards.get(copy.state.boards[0]!)!;
          copy.boards.set(board.id, { ...board, fen: set.fen, bases: [...(board.bases ?? []).filter((x) => x.ply !== board.history.length), { ply: board.history.length, fen: set.fen }] });
          const allowed = copy.bossAllowed();
          expect(allowed, `${h.name}: his moves with your queen held on ${sq} and his knight beside it`).not.toBeNull();
          expect(allowed).not.toContain(set.capture);
          // (The last check, whoever picked it: a capture of the held queen never lands.)
          const played = copy.applyBossMove(set.capture, false, {});
          expect(played).not.toBe(set.capture);
          expect(pieceAt(copy.boards.get(board.id)!.fen, sq)).toEqual({ color: r.boss!.crowdSide, type: "q" });
          checked++;
        });
        expect(run.failures, run.failures.join("\n")).toEqual([]);
        kitRan += run.ran["held pieces safe from his move"] ?? 0;
      }
      expect(checked, `${h.name}: no held piece but a pawn at his move in 8 battles`).toBeGreaterThan(0);
      expect(kitRan, "the kit's invariant 10 looked at it too").toBeGreaterThan(0);
      expect(refused).toHaveBeenCalled();
    }, 60_000);
  }
});
