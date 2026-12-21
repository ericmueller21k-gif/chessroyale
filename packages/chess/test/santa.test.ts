import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, RAID_SETTINGS, mulberry32, type Settings } from "@chessroyale/core";
import { MatchRunner, SANTA_MISSING, START_FEN, bossIntroTimeline, bossPowers, bossRules, kingAttacked, legalMoves, matingMoves, missingPiece, openingSceneMs, pieceAt, stockfishRefuses, withoutPiece } from "../src/index.ts";
import { KIT_OPENING, fakeEngine } from "./boss-kit-lib.ts";

/**
 * Santa's missing piece (bosses/santa.ts; Eric's brief, Dec 17): one of his own pawns is gone at the start, and he throws a knight or a
 * bishop from his bag onto that pawn's own square (Eric, Dec 20). The new piece never gives check to your king.
 */

const SEEDS = Array.from({ length: 400 }, (_, i) => (i * 2654435761) >>> 0);
/** White's turn passed to Black, the position unchanged (a starting position: no en passant square to clear). */
const blackToMove = (fen: string) => fen.replace(" w ", " b ");

describe("Santa's missing piece: the rules", () => {
  it("takes one of his eight pawns and puts a knight or a bishop on that pawn's own square, for every seed", () => {
    for (const seed of SEEDS) {
      const m = missingPiece(START_FEN, "b", seed)!;
      expect(m, `seed ${seed}`).not.toBeNull();
      expect(m.pawn).toMatch(/^[a-h]7$/);
      expect(["n", "b"]).toContain(m.piece);
      expect(m.square, `seed ${seed}`).toBe(m.pawn);
      expect(pieceAt(m.fen, m.square)).toEqual({ color: "b", type: m.piece });
      // (Nothing else moved: taking the new piece off and putting the pawn back gives the starting position.)
      const undone = withoutPiece(m.fen, m.square);
      expect(undone).toBe(withoutPiece(START_FEN, m.pawn));
    }
  });

  it("never gives check, leaves neither side a mate in one, and the engine plays the position (every seed, his side either color)", () => {
    for (const seed of SEEDS)
      for (const his of ["b", "w"] as const) {
        const m = missingPiece(START_FEN, his, seed)!;
        const where = `seed ${seed}, his ${his}: ${m.piece} on ${m.square}`;
        expect(stockfishRefuses(m.fen), where).toBeNull();
        expect(kingAttacked(m.fen, "w") || kingAttacked(m.fen, "b"), where).toBe(false);
        expect(legalMoves(m.fen).length, where).toBeGreaterThan(0);
        expect(matingMoves(m.fen), where).toEqual([]);
        expect(matingMoves(blackToMove(m.fen)), where).toEqual([]);
      }
  });

  it("his side as White loses a white pawn and gets a white piece", () => {
    const m = missingPiece(START_FEN, "w", 77)!;
    expect(m.pawn).toMatch(/^[a-h]2$/);
    expect(pieceAt(m.fen, m.square)).toEqual({ color: "w", type: m.piece });
  });

  it("is random over his pawns and the two pieces: every pawn, both pieces at about even odds, always on the pawn's own square", () => {
    const all = SEEDS.map((seed) => missingPiece(START_FEN, "b", seed)!);
    expect(new Set(all.map((m) => m.pawn)).size).toBe(8);
    const knights = all.filter((m) => m.piece === "n").length;
    expect(knights).toBeGreaterThan(SEEDS.length * 0.4);
    expect(knights).toBeLessThan(SEEDS.length * 0.6);
    expect(all.every((m) => m.square === m.pawn)).toBe(true);
    // (Each pawn about an eighth of the time: none under half its share.)
    for (const f of "abcdefgh") expect(all.filter((m) => m.pawn === `${f}7`).length, f).toBeGreaterThan(SEEDS.length / 16);
  });

  it("is the same for the same seed", () => {
    expect(missingPiece(START_FEN, "b", 12345)).toEqual(missingPiece(START_FEN, "b", 12345));
  });

  it("picks another of his pawns when the seed's pawn's square fails the guards", () => {
    // (His only pawns are d7 and h7, and your king is on e5: a knight on d7 would check it, a bishop on d7 wouldn't, and neither piece
    // checks it from h7. So a knight always goes to h7, and a bishop goes to either.)
    const fen = "4k3/3p3p/8/4K3/8/8/8/8 w - - 0 1";
    const all = SEEDS.slice(0, 60).map((seed) => missingPiece(fen, "b", seed)!);
    for (const m of all) {
      expect(m.square).toBe(m.pawn);
      expect(kingAttacked(m.fen, "w")).toBe(false);
      if (m.piece === "n") expect(m.pawn).toBe("h7");
    }
    expect(all.some((m) => m.piece === "n")).toBe(true);
    expect(all.some((m) => m.piece === "b" && m.pawn === "d7")).toBe(true);
  });

  it("does nothing on a board where he has no pawn", () => {
    expect(missingPiece("4k3/8/8/8/8/8/PPPPPPPP/4K3 w - - 0 1", "b", 1)).toBeNull();
  });
});

describe("Santa's missing piece: his battle", () => {
  const start = (seed: number, raidSide: "w" | "b" = "w") => {
    const settings = { ...DEFAULT_SETTINGS, ...RAID_SETTINGS, bossId: "santa", bossAloneMaia: 1800, bossDifficulty: 0, bossUnfinished: false, bossHidden: false, bossPowerTest: "" } as Settings;
    return new MatchRunner({ settings, rng: mulberry32(seed), engines: [fakeEngine()], library: [KIT_OPENING], entrants: [{ id: "h0", name: "H", isBot: false }], raidSide });
  };

  it("has his opening in his rules, beside his naughty and nice (santa-hats.test.ts)", () => {
    const rules = bossRules({ id: "santa" })!;
    expect(rules.opening?.setUp).toBeTypeOf("function");
    expect(bossPowers({ id: "santa" })).toEqual({ passive: "naughtynice", ultimate: "sleighride" });
  });

  it("starts from the starting position less his pawn, with his piece on its square, the board's base the same, and the view saying so", () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const r = start(seed);
      const view = r.bossView()!;
      const board = r.boards.get(r.state.boards[0]!)!;
      const m = r.state.boss!.powers!.missing!;
      expect(view.id).toBe("santa");
      expect(view.missing).toEqual(m);
      // (His view's powers carry his two hats alone, never a pawn his missing piece took: santa-hats.test.ts.)
      expect(view.powers?.santa?.naughty).not.toBe(m.pawn);
      expect(view.powers?.santa?.nice).not.toBe(m.pawn);
      expect(board.history).toEqual([]);
      expect(board.bases?.[0]).toEqual({ ply: 0, fen: board.fen });
      expect(pieceAt(board.fen, m.square)).toEqual({ color: "b", type: m.piece });
      expect(m.square).toBe(m.pawn);
      expect(view.crowdSide).toBe("w");
      // (Nothing limits your first move: no capture of his nice pawn is on the board.)
      r.deal();
      expect(r.crowdAllowed()).toBeNull();
    }
  });

  it("is his side's pawn and piece when you play Black", () => {
    const r = start(3, "b");
    const m = r.state.boss!.powers!.missing!;
    const board = r.boards.get(r.state.boards[0]!)!;
    expect(r.bossView()!.crowdSide).toBe("b");
    expect(m.pawn).toMatch(/^[a-h]2$/);
    expect(pieceAt(board.fen, m.square)).toEqual({ color: "w", type: m.piece });
  });

  it("is the same battle from the same seed", () => {
    expect(JSON.stringify(start(9).bossView())).toBe(JSON.stringify(start(9).bossView()));
  });
});

describe("Santa's missing piece: its time in the intro", () => {
  it("makes his intro longer by the scene's length and no other boss's", () => {
    for (const plies of [0, 8]) {
      const plain = bossIntroTimeline(plies);
      const his = bossIntroTimeline(plies, false, false, openingSceneMs({ missing: { pawn: "e7", piece: "n", square: "e5" } }));
      expect(his.claimAt).toBe(plain.claimAt);
      expect(his.bannerAt - plain.bannerAt).toBe(SANTA_MISSING.ms);
      expect(his.total - plain.total).toBe(SANTA_MISSING.ms);
    }
    expect(openingSceneMs(null)).toBe(0);
    expect(openingSceneMs({})).toBe(0);
  });

  it("has its beats in order, the piece landing as its flight ends, with time for his verdict before START!", () => {
    const b = SANTA_MISSING;
    const order = [b.askAt, b.bagAt, b.reachAt, b.pullAt, b.throwAt, b.landAt, b.verdictAt, b.ms];
    expect([...order].sort((x, y) => x - y)).toEqual(order);
    expect(b.throwAt + b.flyMs).toBe(b.landAt);
    expect(b.ms - b.verdictAt).toBeGreaterThanOrEqual(700);
  });
});
