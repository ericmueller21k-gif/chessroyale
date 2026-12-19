import { describe, expect, it } from "vitest";
import { BOSS_POWERS, DEFAULT_SETTINGS, RAID_SETTINGS, mulberry32, type SantaHats, type Settings } from "@chessroyale/core";
import { MatchRunner, START_FEN, bossMoveFrom, bossPowers, bossRules, crowdAllowed, hatMarks, hatPick, hatSteer, hatsAfter, legalMoves, missingPiece, naughtySafe, pieceAt, powerTurn, santaStop, stopReason, trackedPieces } from "../src/index.ts";
import { KIT_OPENING, crowdPick, fakeEngine } from "./boss-kit-lib.ts";
import type { EngineLike } from "../src/index.ts";
import { dueKind, playDue } from "./steps-lib.ts";

/**
 * Santa's naughty and nice (bosses/santa.ts; Eric's brief, Dec 17): two of his pawns wear hats. You can't capture his nice pawn
 * while his naughty pawn is on the board (the board layer's rule, which lifts on a turn it would leave you no move); a hat comes off
 * a pawn that promotes; he guards his naughty pawn and pushes his nice one.
 */

const SEEDS = Array.from({ length: 300 }, (_, i) => (i * 2654435761) >>> 0);
const S = BOSS_POWERS;

const start = (seed: number, raidSide: "w" | "b" = "w") => {
  const settings = { ...DEFAULT_SETTINGS, ...RAID_SETTINGS, bossId: "santa", bossAloneMaia: 1800, bossDifficulty: 0, bossUnfinished: false, bossHidden: false, bossPowerTest: "", maxMoves: 60 } as Settings;
  return new MatchRunner({ settings, rng: mulberry32(seed), engines: [fakeEngine()], library: [KIT_OPENING], entrants: [{ id: "h0", name: "H", isBot: false }], raidSide });
};
const fenOf = (r: MatchRunner) => r.boards.get(r.state.boards[0]!)!.fen;
const hatsOf = (r: MatchRunner): SantaHats => r.boss!.powers!.santa!;
/** The battle moved onto `fen` (you: White), his hats as given. */
function onPosition(r: MatchRunner, fen: string, santa: SantaHats) {
  const id = r.state.boards[0]!;
  const board = r.boards.get(id)!;
  r.boards.set(id, { ...board, fen, bases: [...(board.bases ?? []).filter((x) => x.ply !== board.history.length), { ply: board.history.length, fen }] });
  const boss = r.state.boss!;
  r.state = { ...r.state, boss: { ...boss, crowdSide: "w", powers: { ...boss.powers!, santa } } };
}
async function crowdMove(r: MatchRunner, pick?: (fen: string, allowed: string[]) => string) {
  r.deal();
  const fen = fenOf(r);
  const allowed = r.crowdAllowed() ?? legalMoves(fen);
  const move = pick ? pick(fen, allowed) : crowdPick(fen, allowed, mulberry32(fen.length * 31 + allowed.length));
  await r.score(new Map([["h0", { move, thinkMs: 1000 }]]));
  return move;
}

describe("Santa's naughty and nice: which pawns", () => {
  it("picks two different pawns of his, never the square his missing pawn left, every pawn in turn, the same for the same seed", () => {
    const seen = { naughty: new Set<string>(), nice: new Set<string>() };
    for (const seed of SEEDS) {
      const made = missingPiece(START_FEN, "b", seed)!;
      const hats = hatPick(made.fen, "b", seed);
      expect(hats.naughty, `seed ${seed}`).toMatch(/^[a-h]7$/);
      expect(hats.nice, `seed ${seed}`).toMatch(/^[a-h]7$/);
      expect(hats.naughty).not.toBe(hats.nice);
      for (const sq of [hats.naughty!, hats.nice!]) expect(pieceAt(made.fen, sq), `seed ${seed} ${sq}`).toEqual({ color: "b", type: "p" });
      expect(hatPick(made.fen, "b", seed)).toEqual(hats);
      seen.naughty.add(hats.naughty!);
      seen.nice.add(hats.nice!);
    }
    expect(seen.naughty.size).toBe(8);
    expect(seen.nice.size).toBe(8);
  });

  it("is his side's pawns when you play Black, and no hats at all with fewer than two pawns", () => {
    const hats = hatPick(START_FEN, "w", 7);
    expect(hats.naughty).toMatch(/^[a-h]2$/);
    expect(hats.nice).toMatch(/^[a-h]2$/);
    expect(hatPick("4k3/4p3/8/8/8/8/8/4K3 w - - 0 1", "b", 7)).toEqual({ naughty: null, nice: null });
  });
});

describe("Santa's naughty and nice: the hats follow the pawns", () => {
  const hats: SantaHats = { naughty: "d5", nice: "a7" };
  const fen = "rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2";

  it("a move of neither pawn changes nothing (the same object back)", () => {
    expect(hatsAfter(fen, "g1f3", hats)).toBe(hats);
  });
  it("a hatted pawn that moves takes its hat along, a capture of its own too", () => {
    const his = fen.replace(" w ", " b ");
    expect(hatsAfter(his, "d5d4", hats)).toEqual({ naughty: "d4", nice: "a7" });
    expect(hatsAfter(his, "d5e4", hats)).toEqual({ naughty: "e4", nice: "a7" });
    expect(hatsAfter(his, "a7a5", hats)).toEqual({ naughty: "d5", nice: "a5" });
  });
  it("a hatted pawn that is taken is gone, en passant too", () => {
    expect(hatsAfter(fen, "e4d5", hats)).toEqual({ naughty: null, nice: "a7" });
    const ep = "rnbqkbnr/ppp1pppp/8/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3";
    expect(hatsAfter(ep, "e5d6", hats)).toEqual({ naughty: null, nice: "a7" });
  });
  it("a pawn's hat comes off when it promotes (the director's call)", () => {
    const promo = "4k3/8/8/8/8/8/p5p1/4K3 b - - 0 40";
    expect(hatsAfter(promo, "a2a1q", { naughty: "a2", nice: "g2" })).toEqual({ naughty: null, nice: "g2" });
    expect(hatsAfter(promo, "g2g1n", { naughty: "a2", nice: "g2" })).toEqual({ naughty: "a2", nice: null });
  });
});

describe("Santa's naughty and nice: the rule", () => {
  const fen = "rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2";

  it("you can't capture his nice pawn while his naughty pawn is on the board: the move is off your allowed moves, and the dock's reason is his", () => {
    const r = start(4);
    onPosition(r, fen, { naughty: "a7", nice: "d5" });
    const allowed = crowdAllowed(r.boss, fen)!;
    expect(allowed).not.toContain("e4d5");
    expect(allowed).toEqual(legalMoves(fen).filter((m) => m !== "e4d5"));
    expect(stopReason(r.boss, fen, "e4d5")).toBe("nice");
    expect(stopReason(r.boss, fen, "e4e5")).toBeNull();
    expect(santaStop(hatsOf(r), fen, "e4d5")).toBe("nice");
    // (A turn the rule takes a move away is a power's turn; one it takes nothing from isn't.)
    expect(powerTurn(r.boss, fen)).toBe(true);
    expect(powerTurn(r.boss, START_FEN)).toBe(false);
  });

  it("en passant is a capture too", () => {
    const r = start(4);
    const ep = "rnbqkbnr/ppp1pppp/8/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3";
    onPosition(r, ep, { naughty: "a7", nice: "d5" });
    expect(legalMoves(ep)).toContain("e5d6");
    expect(crowdAllowed(r.boss, ep)).not.toContain("e5d6");
  });

  it("his naughty pawn can always be captured, and once it's gone (taken, or promoted: the director's call) the nice pawn can be too", () => {
    const r = start(4);
    onPosition(r, fen, { naughty: "d5", nice: "a7" });
    expect(crowdAllowed(r.boss, fen)).toBeNull();
    onPosition(r, fen, { naughty: null, nice: "d5" });
    expect(crowdAllowed(r.boss, fen)).toBeNull();
    expect(stopReason(r.boss, fen, "e4d5")).toBeNull();
    expect(hatMarks({ naughty: null, nice: "d5" })).toBeNull();
    expect(hatMarks({ naughty: "a7", nice: null })).toBeNull();
  });

  it("lifts on a turn it would leave you no move (the board layer's rule: always a legal move)", () => {
    const r = start(4);
    // (His nice pawn on g2 checks your king on h1; his rook holds the h-file and his bishop g1: only Kxg2.)
    const only = "6kr/p7/8/2b5/8/8/6p1/7K w - - 0 40";
    expect(legalMoves(only)).toEqual(["h1g2"]);
    onPosition(r, only, { naughty: "a7", nice: "g2" });
    expect(crowdAllowed(r.boss, only)).toBeNull();
  });

  it("binds you alone: nothing of his is ever stopped by it", () => {
    const marks = hatMarks({ naughty: "a7", nice: "d5" })!;
    expect(marks.pieces).toEqual([{ square: "d5", kind: "nice", shieldFrom: "all", binds: "crowd", by: "santa" }]);
  });
});

describe("Santa's naughty and nice: how he plays the two pawns", () => {
  // (1. e4 e5 2. Nf3: his e5 pawn is attacked by your knight and nothing of his defends it.)
  const hanging = "rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2";

  it("knows when his naughty pawn is safe: not attacked, or defended", () => {
    expect(naughtySafe(hanging, "b", "e5")).toBe(false);
    expect(naughtySafe(hanging, "b", "a7")).toBe(true);
    expect(naughtySafe("rnbqkbnr/ppp2ppp/3p4/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 3", "b", "e5")).toBe(true);
  });

  it("the guard: a pick that leaves his naughty pawn hanging gives way to the best move within guardMargin that leaves it safe", () => {
    const hats: SantaHats = { naughty: "e5", nice: "h7" };
    const top = [
      { move: "a7a6", expected: 0.5 },
      { move: "d7d6", expected: 0.47 },
      { move: "b8c6", expected: 0.46 },
    ];
    expect(hatSteer(hanging, "a7a6", top, hats)).toBe("d7d6");
    // (Too dear: past guardMargin pawns of his best, his pick stands.)
    const dear = [
      { move: "a7a6", expected: 0.5 },
      { move: "d7d6", expected: 0.2 },
    ];
    expect((Math.log(0.5 / 0.5) - Math.log(0.2 / 0.8)) / S.bouncePawnLogit).toBeGreaterThan(S.santa.guardMargin);
    expect(hatSteer(hanging, "a7a6", dear, hats)).toBe("a7a6");
    // (Never a move walking into a mate, and never one the turn doesn't allow.)
    expect(hatSteer(hanging, "a7a6", [top[0]!, { ...top[1]!, mate: -2 }], hats)).toBe("a7a6");
    expect(hatSteer(hanging, "a7a6", top, hats, ["a7a6", "b8c6"])).toBe("b8c6");
    // (A pick that already guards it stands.)
    expect(hatSteer(hanging, "d7d6", top, hats)).toBe("d7d6");
  });

  it("the push: with his naughty pawn safe, a move of his nice pawn within pushMargin of his best is played instead of his pick", () => {
    const hats: SantaHats = { naughty: "a7", nice: "h7" };
    const near = [
      { move: "b8c6", expected: 0.5 },
      { move: "h7h6", expected: 0.44 },
      { move: "h7h5", expected: 0.45 },
    ];
    expect(hatSteer(hanging, "b8c6", near, hats)).toBe("h7h5");
    const far = [
      { move: "b8c6", expected: 0.5 },
      { move: "h7h5", expected: 0.35 },
    ];
    expect(hatSteer(hanging, "b8c6", far, hats)).toBe("b8c6");
    // (His pick is his nice pawn's already: it stands.)
    expect(hatSteer(hanging, "h7h6", near, hats)).toBe("h7h6");
  });

  it("the push never costs the guard: his nice pawn stays put when its move would leave the naughty pawn hanging", () => {
    // (His naughty pawn on e5, attacked by your knight, is defended only by his nice pawn on d6.)
    const fen = "rnbqkbnr/ppp2ppp/3p4/4p3/4P3/5N1P/PPPP1PP1/RNBQKB1R b KQkq - 0 3";
    const top = [
      { move: "g8f6", expected: 0.5 },
      { move: "d6d5", expected: 0.49 },
    ];
    expect(hatSteer(fen, "g8f6", top, { naughty: "e5", nice: "d6" })).toBe("g8f6");
  });

  it("without both hats, or without the engine's lines, his pick stands", () => {
    const top = [{ move: "d7d6", expected: 0.9 }];
    expect(hatSteer(hanging, "a7a6", top, { naughty: null, nice: "h7" })).toBe("a7a6");
    expect(hatSteer(hanging, "a7a6", top, { naughty: "e5", nice: null })).toBe("a7a6");
    expect(hatSteer(hanging, "a7a6", top, null)).toBe("a7a6");
    expect(hatSteer(hanging, "a7a6", [], { naughty: "e5", nice: "h7" })).toBe("a7a6");
  });
});

describe("Santa's naughty and nice: his move, solo and online alike (bossMoveFrom's hats)", () => {
  // (1. e4 e5 2. Nf3: his e5 pawn, in the black cap, is attacked and undefended. The engine's own pick leaves it there.)
  const hanging = "rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2";
  const TOP = [
    { move: "a7a6", expected: 0.5 },
    { move: "d7d6", expected: 0.47 },
    { move: "b8c6", expected: 0.46 },
  ];
  const engine = (): EngineLike => ({
    topMoves: async (_f: string, n: number) => TOP.slice(0, n),
    scoreMoves: async (_f: string, moves: readonly string[]) => moves.map((m) => ({ move: m, expected: TOP.find((t) => t.move === m)?.expected ?? 0.1 })),
    playAtElo: async () => "a7a6",
  });
  const play = (hats: SantaHats | null) => bossMoveFrom(engine(), hanging, 1800, 1000, "elo", mulberry32(3), [5, 15], undefined, null, undefined, null, null, false, null, null, hats);

  it("steers the engine's pick by the two hats, from the lines the same search scored, and leaves it alone with a hat off or no hats", async () => {
    expect(await play(null)).toBe("a7a6");
    expect(await play({ naughty: "e5", nice: "h7" })).toBe("d7d6");
    expect(await play({ naughty: null, nice: "h7" })).toBe("a7a6");
    expect(await play({ naughty: "e5", nice: null })).toBe("a7a6");
  });

  it("the battle hands its hats to his move on his turn alone, and none once either pawn is gone (the online request carries the same)", async () => {
    const r = start(5);
    expect(r.bossHats()).toBeNull();
    await crowdMove(r);
    expect(r.bossToMove()).toBe(true);
    expect(r.bossHats()).toEqual(hatsOf(r));
    const boss = r.state.boss!;
    r.state = { ...r.state, boss: { ...boss, powers: { ...boss.powers!, santa: { ...hatsOf(r), naughty: null } } } };
    expect(r.bossHats()).toBeNull();
  });
});

describe("Santa's naughty and nice: his battle", () => {
  it("has his powers on the roster, his rule in his rules, and the meter for his ultimate (the Sleigh Ride: santa-sleigh.test.ts)", () => {
    expect(bossPowers({ id: "santa" })).toEqual({ passive: "naughtynice", ultimate: "sleighride" });
    const rules = bossRules({ id: "santa" })!;
    expect(rules.layer).toBeTypeOf("function");
    const r = start(2);
    expect(r.boss!.powers!.noUlt).toBeUndefined();
  });

  it("starts with both hats on his pawns, in the view every screen draws, and tracked as his pieces", () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const r = start(seed);
      const hats = hatsOf(r);
      const view = r.bossView()!;
      expect(view.powers!.santa).toEqual(hats);
      expect(view.powers!.noUlt).toBeUndefined();
      for (const sq of [hats.naughty!, hats.nice!]) expect(pieceAt(fenOf(r), sq)).toEqual({ color: "b", type: "p" });
      expect(hats.naughty).not.toBe(r.boss!.powers!.missing?.square);
      expect(trackedPieces(r.boss!)).toEqual([
        ["naughty pawn", hats.naughty],
        ["nice pawn", hats.nice],
      ]);
    }
    const black = start(3, "b");
    expect(hatsOf(black).naughty).toMatch(/^[a-h]2$/);
  });

  it("through whole battles: each hat stays on a pawn of his until that pawn is taken or promotes, you are never allowed to take the nice pawn while the naughty one is on the board, his Sleigh Rides included (a hat rides with its pawn)", async () => {
    let captures = 0;
    let rides = 0;
    for (const seed of [11, 12, 13, 14, 15, 16, 17, 18]) {
      const r = start(seed);
      for (let turn = 0; turn < 40 && !r.isOver(); turn++) {
        const before = hatsOf(r);
        const fen = fenOf(r);
        const allowed = r.crowdAllowed() ?? legalMoves(fen);
        // (You hunt: a capture of a hatted pawn whenever one is allowed.)
        const hunt = (f: string, ok: string[]) => ok.find((m) => m.slice(2, 4) === before.naughty) ?? ok.find((m) => m.slice(2, 4) === before.nice) ?? crowdPick(f, ok, mulberry32(f.length * 31 + ok.length + seed));
        if (before.naughty && before.nice && legalMoves(fen).some((m) => !allowed.includes(m))) expect(allowed.some((m) => m.slice(2, 4) === before.nice && pieceAt(fen, before.nice!)), `seed ${seed} turn ${turn}`).toBe(false);
        const move = await crowdMove(r, hunt);
        if (move.slice(2, 4) === before.naughty || move.slice(2, 4) === before.nice) captures++;
        const check = () => {
          const hats = hatsOf(r);
          for (const sq of [hats.naughty, hats.nice]) if (sq) expect(pieceAt(fenOf(r), sq), `seed ${seed} turn ${turn} ${sq}`).toEqual({ color: "b", type: "p" });
          expect(r.bossView()!.powers!.santa).toEqual(hats);
        };
        check();
        if (r.isOver() || !r.bossToMove()) break;
        // (His ride, when the meter has filled: before his move, and the hats are checked where it left them.)
        if (dueKind(r) === "sleigh") {
          await playDue(r, "sleigh");
          rides++;
          check();
        }
        await r.playBoss(fakeEngine());
        check();
        // (His passive puts no event in the queue: the only ones are his ultimate's.)
        expect((r.boss!.powers!.events ?? []).map((e) => e.kind).filter((k) => k !== "warn" && k !== "sleigh")).toEqual([]);
      }
    }
    expect(rides).toBeGreaterThan(0);
    // (The hunt found hatted pawns to take in these battles: the checks above ran on real captures.)
    expect(captures).toBeGreaterThan(0);
  });
});
