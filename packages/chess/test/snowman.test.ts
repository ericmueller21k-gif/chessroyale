import { describe, expect, it } from "vitest";
import { BOSS_POWERS, DEFAULT_SETTINGS, RAID_SETTINGS, bossDef, mulberry32, type BossPowerSettings, type BossState, type Settings } from "@chessroyale/core";
import { MatchRunner, POWER_FX, SNOWMAN_BEATS, SNOWMAN_FX, bossRules, crowdAllowed, heldIn, icedSquares, initPowers, legalMoves, pieceAt, powerTurn, prepareTurn, sanLineToUci, snowmanHeldOn, superBox, triggerUltimate, type EngineLike, type Opening } from "../src/index.ts";

/**
 * The Abominable Snowman's powers (bosses/snowman.ts; docs/decisions/2026-12-21-snowman-powers.md): his Snowball (one of your pieces
 * frozen for a turn, every few turns, at random from the seed, never the king, always a move left) and his Avalanche (from the rage
 * meter, warned a turn ahead: your pieces in the 3 x 3 round your most crowded one frozen for a turn), the held pieces' rule they ride
 * on, fair play's skip, and their moments' lengths.
 */

const RUY_FEN = "r1bqk2r/1pppbppp/p1n2n2/4p3/B3P3/5N2/PPPP1PPP/RNBQ1RK1 w kq - 6 6";
const ID = "abominable-snowman";

function battle(fen: string, seed = 7, patch: Partial<BossState> = {}): BossState {
  return { id: ID, elo: 1800, crowdSide: "w", crowdMoves: 0, sinceKill: 0, kills: [], powers: initPowers(seed, fen, "w"), ...patch };
}
/** Turns 1..n begin, the position unchanged (`test`: the test switch). */
function turns(b: BossState, fen: string, n: number, test = "", s: BossPowerSettings = BOSS_POWERS): BossState[] {
  const out: BossState[] = [];
  for (let t = 1; t <= n; t++) {
    b = prepareTurn({ ...b, crowdMoves: t - 1 }, fen, test, s);
    out.push(b);
  }
  return out;
}
const kinds = (b: BossState) => b.powers!.events.map((e) => e.kind);

describe("the Abominable Snowman on the roster", () => {
  it("is his dungeon's own boss with his two powers, and his rules are registered", () => {
    expect(bossDef(ID)!.powers).toEqual({ passive: "snowball", ultimate: "avalanche" });
    expect(bossRules({ id: ID })?.id).toBe(ID);
    expect(BOSS_POWERS.rageSpeed[ID]).toBeGreaterThan(1);
  });
});

describe("his Snowball", () => {
  it("freezes one of your pieces as every snowballEvery-th turn begins from the first passive turn, for that turn only", () => {
    const seen = turns(battle(RUY_FEN), RUY_FEN, 12);
    const balls = seen.flatMap((b, i) => b.powers!.events.filter((e) => e.kind === "snowball").map((e) => ({ turn: i + 1, square: e.square! })));
    const every = BOSS_POWERS.snowman.snowballEvery;
    expect(balls.map((x) => x.turn)).toEqual([2, 2 + every, 2 + 2 * every, 2 + 3 * every].filter((t) => t <= 12));
    for (const { turn, square } of balls) {
      const b = seen[turn - 1]!;
      // (Your piece, never the king, with a move of its own.)
      const piece = pieceAt(RUY_FEN, square)!;
      expect(piece.color).toBe("w");
      expect(piece.type).not.toBe("k");
      expect(legalMoves(RUY_FEN).some((m) => m.startsWith(square))).toBe(true);
      // Held that turn: its moves left out, the turn skipped by fair play, its ice shown.
      expect(snowmanHeldOn(b.powers, turn)).toEqual([square]);
      expect(crowdAllowed(b, RUY_FEN)!.some((m) => m.startsWith(square))).toBe(false);
      expect(crowdAllowed(b, RUY_FEN)!.length).toBeGreaterThan(0);
      expect(powerTurn(b, RUY_FEN)).toBe(true);
      expect(icedSquares(b, RUY_FEN)).toEqual([square]);
      // The next turn it's free again.
      const after = seen[turn]!;
      if (after) {
        expect(snowmanHeldOn(after.powers, turn + 1)).toEqual([]);
        expect(powerTurn(after, RUY_FEN)).toBe(false);
      }
    }
  });

  it("is the same from the same seed and differs across seeds (at random among your pieces with a move)", () => {
    const pick = (seed: number) => turns(battle(RUY_FEN, seed), RUY_FEN, 2)[1]!.powers!.events.find((e) => e.kind === "snowball")!.square;
    expect(pick(7)).toBe(pick(7));
    expect(new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(pick)).size).toBeGreaterThan(2);
  });

  it("never leaves you without a move: a king and one pawn with a move, and no snowball lands", () => {
    const fen = "4k3/8/8/8/8/8/P7/K7 w - - 0 1";
    // (The pawn is the only piece but the king; freezing it still leaves the king's moves, so it lands.)
    const b = turns(battle(fen), fen, 2)[1]!;
    expect(kinds(b)).toContain("snowball");
    expect(crowdAllowed(b, fen)!.length).toBeGreaterThan(0);
    // A lone king: nothing to freeze, so no snowball, and he tries again next turn.
    const lone = "4k3/8/8/8/8/8/8/K7 w - - 0 1";
    const seen = turns(battle(lone), lone, 3);
    expect(seen.flatMap(kinds)).not.toContain("snowball");
    expect(seen[1]!.powers!.nextPassive).toBe(3);
  });

  it("the test switch (?power=snowball) throws one every turn", () => {
    const seen = turns(battle(RUY_FEN), RUY_FEN, 4, "snowball");
    expect(seen.map((b) => kinds(b).includes("snowball"))).toEqual([true, true, true, true]);
  });
});

describe("his Avalanche", () => {
  it("is warned as a turn begins, then freezes your pieces in the 3 x 3 round your most crowded one, for that turn, a legal move kept", () => {
    const seen = turns(battle(RUY_FEN), RUY_FEN, 4, "avalanche");
    const warnAt = seen.findIndex((b) => kinds(b).includes("warn"));
    const at = seen.findIndex((b) => kinds(b).includes("avalanche"));
    expect(warnAt).toBeGreaterThanOrEqual(0);
    expect(at).toBe(warnAt + 1);
    const b = seen[at]!;
    const e = b.powers!.events.find((x) => x.kind === "avalanche")!;
    expect(e.square).toBeTruthy();
    expect(e.squares!.length).toBeGreaterThan(1);
    for (const sq of e.squares!) {
      expect(superBox(e.square!)).toContain(sq);
      expect(pieceAt(RUY_FEN, sq)!.color).toBe("w");
      expect(pieceAt(RUY_FEN, sq)!.type).not.toBe("k");
    }
    expect(snowmanHeldOn(b.powers, at + 1)).toEqual(e.squares);
    const allowed = crowdAllowed(b, RUY_FEN)!;
    expect(allowed.length).toBeGreaterThan(0);
    for (const m of allowed) expect(heldIn(RUY_FEN, m, e.squares!)).toBe(false);
    expect(powerTurn(b, RUY_FEN)).toBe(true);
    // (No snowball on the turn it comes: the passive waits.)
    expect(kinds(b)).not.toContain("snowball");
    // Gone as the next turn begins.
    const next = prepareTurn({ ...b, crowdMoves: at + 1 }, RUY_FEN);
    expect(snowmanHeldOn(next.powers, at + 2)).toEqual([]);
  });

  it("comes at most avalancheMax times a battle", () => {
    expect(bossRules({ id: ID })!.ultimateMax).toBe(BOSS_POWERS.snowman.avalancheMax);
    const seen = turns(battle(RUY_FEN), RUY_FEN, 120);
    expect(seen.filter((b) => kinds(b).includes("avalanche"))).toHaveLength(BOSS_POWERS.snowman.avalancheMax);
    // (His snowballs go on, and the admins' trigger refuses.)
    const last = seen.at(-1)!;
    expect(seen.slice(-10).some((b) => kinds(b).includes("snowball"))).toBe(true);
    expect(triggerUltimate(last).ok).toBe(false);
  });
});

describe("his moments", () => {
  it("are in POWER_FX at their own lengths, each landing after its banner", () => {
    expect(POWER_FX.snowball).toBe(SNOWMAN_FX.snowball);
    expect(POWER_FX.avalanche).toBe(SNOWMAN_FX.avalanche);
    expect(SNOWMAN_BEATS.snowball.iceAt).toBeLessThan(SNOWMAN_BEATS.snowball.total);
    expect(SNOWMAN_BEATS.avalanche.settleAt).toBeLessThan(SNOWMAN_BEATS.avalanche.total);
  });
});

describe("fair play on his frozen turns (the review of #1587, S1: a third of your turns on his 3-minute clock)", () => {
  const RUY = sanLineToUci(["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6", "O-O", "Be7"]);
  // (RUY's line: the battle's board is set to RUY_FEN, its end, before the turn is dealt.)
  const opening: Opening = { id: "o", eco: "", name: "Test", family: "Test", unusual: false, moves: RUY, namedPlies: RUY.length, expected: { [RUY.length]: 0.52 } };
  const idle: EngineLike = { topMoves: async () => [], scoreMoves: async () => [], playAtElo: async (fen) => legalMoves(fen).sort()[0]! };
  /** His battle on the Ruy Lopez (RUY_FEN) with a snowball every turn (the test switch), your turn dealt: a piece of yours frozen. */
  function frozenTurn() {
    const settings = { ...DEFAULT_SETTINGS, ...RAID_SETTINGS, bossFixedElo: 1800, bossId: ID, bossPowerTest: "snowball", lastStandFrom: 999 } as Settings;
    const r = new MatchRunner({ settings, rng: mulberry32(3), engines: [idle], library: [opening], entrants: [{ id: "h0", name: "H", isBot: false }], raidSide: "w" });
    const id = r.state.boards[0]!;
    const board = r.boards.get(id)!;
    r.boards.set(id, { ...board, fen: RUY_FEN, bases: [...(board.bases ?? []).filter((x) => x.ply !== board.history.length), { ply: board.history.length, fen: RUY_FEN }] });
    r.deal();
    const fen = r.boards.get(id)!.fen;
    const legal = legalMoves(fen);
    const allowed = r.crowdAllowed(id)!;
    expect(allowed.length).toBeLessThan(legal.length);
    expect(powerTurn(r.state.boss, fen)).toBe(true);
    const frozenMove = legal.find((m) => !allowed.includes(m))!;
    /** The judge's numbers: `best` tops every move, the rest a little under it, one after another (`only`: just these moves scored). */
    const judge = (best: string, only: readonly string[] = legal) => {
      const expectedAfter = Object.fromEntries(only.map((m, i) => [m, m === best ? 0.6 : 0.5 - i * 0.001]));
      const may = only.filter((m) => allowed.includes(m)).sort((a, b) => expectedAfter[b]! - expectedAfter[a]!)[0]!;
      return { bestMove: may, bestExpected: expectedAfter[may]!, expectedAfter };
    };
    return { r, id, fen, legal, allowed, frozenMove, judge };
  }

  it("counts when every move was scored and the engine's best of them all wasn't frozen: plain chess with worse moves held", () => {
    const t = frozenTurn();
    const best = t.allowed[0]!;
    const round = t.r.resolveBoard(t.id, ["h0"], { h0: t.allowed[1]! }, t.judge(best));
    expect(round.power).toBeUndefined();
    expect(round.bestMove).toBe(best);
    // (Your pick's loss is what plain chess gives it: against the best of every move, the one you could play.)
    expect(round.result.players[0]!.loss).toBeGreaterThan(0);
  });

  it("is left out when the frozen piece held the best move, when not every move was scored, or when it left you one move", () => {
    const t = frozenTurn();
    expect(t.r.resolveBoard(t.id, ["h0"], { h0: t.allowed[0]! }, t.judge(t.frozenMove)).power).toBe(true);
    // (A device judge's top moves only: whether a frozen move was best can't be told.)
    expect(t.r.resolveBoard(t.id, ["h0"], { h0: t.allowed[0]! }, t.judge(t.allowed[0]!, t.allowed)).power).toBe(true);
    // (Every piece of yours frozen but the king, whose one move is Kh1: forced, never counted, whatever the numbers.)
    const boss = t.r.state.boss!;
    const held = boss.powers!.snowman!.held!;
    const mine = ["a2", "b2", "c2", "d2", "f2", "g2", "h2", "e4", "f3", "a4", "b1", "c1", "d1", "f1"];
    t.r.state = { ...t.r.state, boss: { ...boss, powers: { ...boss.powers!, snowman: { held: { ...held, squares: mine } } } } };
    expect(t.r.crowdAllowed(t.id)).toEqual(["g1h1"]);
    expect(t.r.resolveBoard(t.id, ["h0"], { h0: "g1h1" }, t.judge("g1h1")).power).toBe(true);
  });
});
