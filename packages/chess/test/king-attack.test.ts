import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, RAID_SETTINGS, mulberry32, type Settings } from "@chessroyale/core";
import {
  KING_ATTACK,
  KING_ATTACKERS,
  LAST_STAND,
  lastStandMs,
  MATE_TEST_MOVES,
  MatchRunner,
  bossShowMs,
  bossTurnShowMs,
  crowdMated,
  fenAfter,
  gameEnd,
  hasKingAttack,
  kingAttackHits,
  lastStandAttackHits,
  legalMoves,
  mateAttackDue,
  mateMoments,
  powerMomentMs,
  sanLineToUci,
  type EngineLike,
  type Opening,
} from "../src/index.ts";
import { recordedGame } from "./boss-kit-lib.ts";

// A boss's attack on a king (Hollow's first; Eric, Oct 10): its beats, where it fits in the God King's Last Stand, how
// long a mate holds the screen for it (solo and the server agree through bossTurnShowMs), and the mate test switch.

describe("the attack's beats (KING_ATTACK)", () => {
  it("drops in, lashes ten times, leaps off: in about 2.5 to 3 s", () => {
    const hits = kingAttackHits();
    expect(hits).toHaveLength(KING_ATTACK.lashes);
    expect(hits[0]).toBe(KING_ATTACK.lashAt);
    expect(KING_ATTACK.lashAt).toBeGreaterThan(KING_ATTACK.landAt);
    hits.forEach((t, i) => i && expect(t - hits[i - 1]!).toBe(KING_ATTACK.lashEveryMs));
    expect(hits.at(-1)! + KING_ATTACK.lashEveryMs).toBeLessThanOrEqual(KING_ATTACK.leaveAt);
    expect(KING_ATTACK.leaveAt).toBeLessThan(KING_ATTACK.ms);
    expect(KING_ATTACK.ms).toBeGreaterThanOrEqual(2500);
    expect(KING_ATTACK.ms).toBeLessThanOrEqual(3000);
  });

  it("fits the Last Stand without making it longer: from the slide back to the stagger", () => {
    expect(lastStandMs()).toBe(LAST_STAND.endMs);
    expect(LAST_STAND.attackAt).toBeGreaterThanOrEqual(LAST_STAND.slideAt);
    expect(LAST_STAND.attackAt).toBeGreaterThan(LAST_STAND.bannerAt + LAST_STAND.bannerMs);
    const hits = lastStandAttackHits();
    expect(hits[0]).toBe(LAST_STAND.attackAt + KING_ATTACK.lashAt);
    expect(hits.at(-1)!).toBeLessThan(LAST_STAND.staggerAt);
    // He leaps off as the God King starts to stagger, gone before he collapses.
    expect(LAST_STAND.attackAt + KING_ATTACK.leaveAt).toBeLessThanOrEqual(LAST_STAND.staggerAt);
    expect(LAST_STAND.attackAt + KING_ATTACK.ms).toBeLessThan(LAST_STAND.collapseAt);
  });

  it("at a mate: the king topples at the last lash, and the result waits for all of it", () => {
    expect(KING_ATTACK.toppleAt).toBeGreaterThanOrEqual(kingAttackHits().at(-1)!);
    expect(KING_ATTACK.toppleAt + KING_ATTACK.toppleMs).toBeLessThanOrEqual(KING_ATTACK.ms);
    expect(KING_ATTACK.mateHoldMs).toBeGreaterThanOrEqual(KING_ATTACK.mateAt + KING_ATTACK.ms + 300);
  });
});

describe("how long the boss's move holds the screen (bossTurnShowMs)", () => {
  const MATED = fenAfter(MATE_TEST_MOVES.concat("d8h4"));
  const notMated = fenAfter(MATE_TEST_MOVES.concat("d8e7"));
  const view = (id: string, fen: string, extra: object = {}) => ({ id, crowdSide: "w" as const, board: { fen }, lastMove: {} as { captured?: string }, ...extra });

  it("reads a mate of the crowd from the board", () => {
    expect(gameEnd(MATED, [])).toBe("checkmate");
    expect(crowdMated(MATED, "w")).toBe(true);
    expect(crowdMated(MATED, "b")).toBe(false);
    expect(crowdMated(notMated, "w")).toBe(false);
  });

  it("holds for the attack at a mate by a boss that has one (every playable boss but the Hidden Boss, and the holiday dungeon's minions), the same alone or in a raid", () => {
    expect(KING_ATTACKERS).toEqual(["clown", "gingerbread", "grex", "hollow", "bigboy", "sawyer", "pig", "alfil", "hopper", "smudgy", "moo", "gardener", "tiger", "folio", "timber", "dash", "zebra", "bramble", "gingerbread-man", "little-snowman", "little-reindeer", "abominable-snowman", "santa"]);
    for (const id of KING_ATTACKERS) {
      expect(hasKingAttack(id)).toBe(true);
      expect(mateAttackDue(view(id, MATED))).toBe(true);
      expect(bossTurnShowMs(view(id, MATED))).toBe(KING_ATTACK.mateHoldMs);
      expect(bossTurnShowMs(view(id, MATED), true)).toBe(KING_ATTACK.mateHoldMs);
    }
  });

  it("keeps today's hold for every other boss, and for any move that isn't a mate", () => {
    for (const id of ["recluse", "golem", "dragon"]) {
      expect(hasKingAttack(id)).toBe(false);
      expect(bossTurnShowMs(view(id, MATED))).toBe(bossShowMs({}));
      expect(bossTurnShowMs(view(id, MATED), true)).toBe(bossShowMs({}, true));
    }
    expect(bossTurnShowMs(view("hollow", notMated))).toBe(bossShowMs({}));
    const events = [{ kind: "dark" as const, turn: 3 }];
    expect(bossTurnShowMs(view("hollow", notMated, { powers: { events } }))).toBe(bossShowMs({}) + powerMomentMs(events));
    expect(bossTurnShowMs(view("hollow", notMated, { lastMove: { captured: "q" } }))).toBe(bossShowMs({ captured: "q" }));
  });

  it("at a mate, his fifth carrot's moments first (the pull and his win), then the attack; any other power's moments never", () => {
    const fifth = [
      { kind: "carrot" as const, turn: 9 },
      { kind: "carrotWin" as const, turn: 9 },
    ];
    expect(mateMoments(fifth)).toEqual(fifth);
    for (const alone of [false, true]) {
      expect(bossTurnShowMs(view("hopper", MATED, { powers: { events: fifth } }), alone)).toBe(bossShowMs({}, alone) + powerMomentMs(fifth) + KING_ATTACK.mateHoldMs);
      expect(bossTurnShowMs(view("hopper", MATED, { lastMove: { captured: "q" }, powers: { events: fifth } }), alone)).toBe(bossShowMs({ captured: "q" }, alone) + powerMomentMs(fifth) + KING_ATTACK.mateHoldMs);
    }
    // (A pull with no win, or another boss's events: left out at a mate, as before.)
    const others: { kind: "carrot" | "dark" | "warn"; turn: number }[][] = [[{ kind: "carrot", turn: 9 }], [{ kind: "dark", turn: 3 }], [{ kind: "warn", turn: 3 }]];
    for (const events of others) {
      expect(mateMoments(events)).toEqual([]);
      expect(bossTurnShowMs(view("hopper", MATED, { powers: { events } }))).toBe(KING_ATTACK.mateHoldMs);
      expect(bossTurnShowMs(view("hollow", MATED, { powers: { events } }))).toBe(KING_ATTACK.mateHoldMs);
    }
    // (Not a mate: the fifth's usual hold.)
    expect(bossTurnShowMs(view("hopper", notMated, { powers: { events: fifth } }))).toBe(bossShowMs({}) + powerMomentMs(fifth));
  });
});

describe("the mate test switch (settings.bossMateTest, ?mate=1 in solo)", () => {
  /** An engine that must not be asked: the switch plays the mate itself. */
  const engine: EngineLike = {
    topMoves: async (fen, n) => legalMoves(fen).slice(0, n).map((move) => ({ move, expected: 0.5 })),
    scoreMoves: async (_fen, moves) => moves.map((move) => ({ move, expected: 0.5 })),
    playAtElo: async () => {
      throw new Error("the engine was asked");
    },
  };
  const LINE = sanLineToUci(["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6", "O-O", "Be7", "Re1", "b5"]);
  const opening: Opening = { id: "o", eco: "", name: "Test", family: "Test", unusual: false, moves: LINE, namedPlies: LINE.length, expected: { 10: 0.52, 11: 0.48, 12: 0.52 } };
  const raid = (bossId: string, mate = true) =>
    new MatchRunner({
      settings: { ...DEFAULT_SETTINGS, ...RAID_SETTINGS, bossFixedElo: 1500, bossId, ...(mate ? { bossMateTest: true } : {}) } as Settings,
      rng: mulberry32(3),
      engines: [engine],
      library: [opening],
      entrants: [{ id: "h0", name: "H", isBot: false }],
    });

  it("starts after 1.f3 e5 2.g4 with the crowd White and the boss to move; the boss mates at once", async () => {
    for (const id of ["hollow", "bigboy", "gingerbread"]) {
      const r = raid(id);
      expect(r.boards.get(0)!.history).toEqual(MATE_TEST_MOVES);
      expect(r.boss!.crowdSide).toBe("w");
      expect(r.bossView()!.powers?.claimed).toBeUndefined();
      expect(r.bossToMove()).toBe(true);
      expect(await r.playBoss()).toBe("d8h4");
      const view = r.bossView()!;
      expect(crowdMated(view.board.fen, "w")).toBe(true);
      // (Every one of them attacks the mated king now: Big Boy and Ginger too, Oct 18.)
      expect(mateAttackDue(view)).toBe(true);
      expect(r.stageComplete() || r.isOver()).toBe(true);
    }
  });

  it("a move that ends the board's game sets up no new turn's powers, even with one due (review of #275, N-2)", async () => {
    for (const id of ["gingerbread", "hollow", "grex"]) {
      const r = raid(id);
      const p = r.boss!.powers!;
      // (A power due as the crowd's turn would begin, and the warning too.)
      r.state = { ...r.state, boss: { ...r.state.boss!, powers: { ...p, nextPassive: 0, charge: 1e9 } } };
      expect(await r.playBoss()).toBe("d8h4");
      expect(r.boss!.powers!.turn).toBe(p.turn);
      expect(r.boss!.powers!.events).toEqual(p.events);
    }
  });

  it("changes nothing without it", () => {
    const r = raid("hollow", false);
    expect(r.boards.get(0)!.history).toEqual([]);
    expect(r.bossToMove()).toBe(false);
  });
});

describe("the spare test switch (settings.bossSpareTest: e2e's solo battles, where a test drives the page)", () => {
  /** An engine whose every answer is the mate (Qh4#) while it's on the board, as a strong boss's search would be. */
  const MATE = "d8h4";
  const engine: EngineLike = {
    topMoves: async (fen, n) => [...legalMoves(fen)].sort((a, b) => Number(b === MATE) - Number(a === MATE)).slice(0, n).map((move) => ({ move, expected: move === MATE ? 1 : 0.5 })),
    scoreMoves: async (_fen, moves) => moves.map((move) => ({ move, expected: move === MATE ? 1 : 0.5 })),
    playAtElo: async (fen) => (legalMoves(fen).includes(MATE) ? MATE : legalMoves(fen)[0]!),
  };
  const LINE = sanLineToUci(["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6", "O-O", "Be7", "Re1", "b5"]);
  const OPENING: Opening = { id: "o", eco: "", name: "Test", family: "Test", unusual: false, moves: LINE, namedPlies: LINE.length, expected: { 10: 0.52, 11: 0.48, 12: 0.52 } };
  /** 1.f3 e5 2.g4, the boss (Black) to move with a mate in one (the mate switch's start, the switch itself off once it's set up). */
  const mateOnBoard = (spare: boolean) => {
    const settings = { ...DEFAULT_SETTINGS, ...RAID_SETTINGS, bossFixedElo: 1500, bossId: "hollow", bossMateTest: true, ...(spare ? { bossSpareTest: true } : {}) } as Settings;
    const r = new MatchRunner({ settings, rng: mulberry32(3), engines: [engine], library: [OPENING], entrants: [{ id: "h0", name: "H", isBot: false }] });
    settings.bossMateTest = false;
    return r;
  };

  it("on: with a mate in one on the board, he plays another move and the game goes on", async () => {
    const r = mateOnBoard(true);
    expect(r.boards.get(0)!.history).toEqual(MATE_TEST_MOVES);
    const move = await r.playBoss();
    expect(move).not.toBe(MATE);
    expect(gameEnd(r.bossView()!.board.fen, [])).toBeNull();
    expect(r.stageComplete() || r.isOver()).toBe(false);
  });

  it("off: the same position, he mates", recordedGame(async () => {
    const r = mateOnBoard(false);
    expect(await r.playBoss()).toBe(MATE);
    expect(crowdMated(r.bossView()!.board.fen, "w")).toBe(true);
  }));
});
