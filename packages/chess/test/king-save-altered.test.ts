import { describe, expect, it } from "vitest";
import { BOSS_ROSTER, DEFAULT_SETTINGS, mulberry32, type BossPowerState, type BossState, type BrambleState, type HoneyComb } from "@chessroyale/core";
import { FOLIO_FRESH, MatchRunner, applyMove, boardAltered, bossRules, honeyLands, legalMoves, lineSquares, materialOf, pieceAt, type BossRules, type EngineLike } from "../src/index.ts";
import { KIT_OPENING, kitSettings } from "./boss-kit-lib.ts";

/**
 * The God King's Last Stand sits out while a boss's power has changed the board (Eric, Oct 24: inside Babur's burning
 * hoop his save took back a capture, fearing a recapture the hoop's walls forbid; boardAltered in boss-powers.ts,
 * docs/decisions/2026-10-24-king-save-off-on-altered-boards.md). The move stands, nothing is spent, and once the board
 * is plain again he saves as before.
 */

/** A scripted judge: the crowd's `blunder()` gives away 47 points from 55%, every other move a little under the best. */
function judge(blunder: () => string): EngineLike {
  const exp = (fen: string, move: string) => (move === blunder() ? 0.08 : 0.55 - 0.001 * legalMoves(fen).indexOf(move));
  const ranked = (fen: string, moves: readonly string[]) => moves.map((move) => ({ move, expected: exp(fen, move) })).sort((a, b) => b.expected - a.expected);
  return {
    topMoves: async (fen, n) => ranked(fen, legalMoves(fen)).slice(0, n),
    topMovesAt: async (fen, n, _nodes, only) => ranked(fen, only ?? legalMoves(fen)).slice(0, n),
    scoreMoves: async (fen, moves) => ranked(fen, [...new Set(moves)]),
    playAtElo: async (fen) => ranked(fen, legalMoves(fen))[0]?.move ?? "0000",
  };
}

/** Don Dough with nothing on the board: no dough, no gold, no rise (his next drop far off). */
const ZEBRA_FRESH = { lumps: [], drops: 0, next: 99, rises: [], squashes: [], gold: [], gilds: [] };

type Patch = (fen: string) => Partial<BossPowerState>;

/** Chandy with nothing of his on the board. */
const CHANDY_FRESH = { moves: 0, locks: [], upgrades: 0, unlocked: [], meter: 0, used: 0 };

/** A battle against `id`, the crowd White to move on `fen` (the game so far when not given), its powers patched. */
function battle(id: string, patch: Patch = () => ({}), fen?: string) {
  let blunder = "";
  // (The save on the battle's first move: the first-five-moves rule, lastStandFromMove, off here; last-stand.test.ts.)
  const settings = kitSettings({ boss: id, test: "", maxMoves: 50 }, { lastStandFrom: DEFAULT_SETTINGS.lastStandFrom, lastStandFromMove: 0 });
  const r = new MatchRunner({ settings, rng: mulberry32(7), engines: [judge(() => blunder)], library: [KIT_OPENING], entrants: [{ id: "h0", name: "H", isBot: false }], raidSide: "w" });
  const boardId = r.state.boards[0]!;
  if (fen) {
    const board = r.boards.get(boardId)!;
    r.boards.set(boardId, { ...board, fen, bases: [...(board.bases ?? []).filter((x) => x.ply !== board.history.length), { ply: board.history.length, fen }] });
  }
  const at = r.boards.get(boardId)!.fen;
  const boss = r.state.boss!;
  r.state = { ...r.state, boss: { ...boss, powers: { ...boss.powers!, ...patch(at) } } };
  return {
    r,
    fen: at,
    /** The crowd plays `move` (else its first allowed move), which the judge calls a blunder unless `bad` is false: the Last Stand, if he came. */
    async play(move?: string, bad = true) {
      r.deal();
      const pick = move ?? (r.crowdAllowed() ?? legalMoves(at))[0]!;
      blunder = bad ? pick : "";
      const res = await r.score(new Map([["h0", { move: pick, thinkMs: 1000 }]]));
      return res.boards[0]!.lastStand;
    },
  };
}

/** The Last Stand on the crowd's next move against `id` with `patch` on the board (the move: the first allowed). */
async function saves(id: string, patch?: Patch, fen?: string): Promise<boolean> {
  const b = battle(id, patch, fen);
  expect(b.r.state.boss!.id).toBe(id);
  return !!(await b.play());
}

// Squares on the game so far (KIT_OPENING: the Ruy Lopez's main line, White to move; the crowd White).
const crowdPiece = (fen: string) => legalMoves(fen).find((m) => pieceAt(fen, m.slice(0, 2))?.type === "n")!.slice(0, 2);
const emptyTarget = (fen: string) => legalMoves(fen).find((m) => !pieceAt(fen, m.slice(2, 4)))!.slice(2, 4);
const hisPawns = (fen: string) => ["a6", "b5", "c7", "d6", "f7", "g7", "h7"].filter((sq) => pieceAt(fen, sq)?.type === "p" && pieceAt(fen, sq)?.color === "b");

describe("the God King's Last Stand on a board a boss has changed: Eric's case", () => {
  // His queen on d4 takes the pawn on e5 that shares her ring (the hoop at d4: d4, e4, d5, e5). In plain chess f6xe5 takes
  // her back, so the judge calls it a blunder; the hoop's wall forbids that reply.
  const RING = "6k1/8/5p2/4p3/3Q4/8/8/6K1 w - - 0 1";

  it("inside a hoop, the queen's capture of the pawn in her ring stands: no save, nothing spent", async () => {
    const b = battle("tiger", () => ({ hoops: { blocks: ["d4"], at: 0, left: 2, gain: null } }), RING);
    expect(boardAltered(b.r.state.boss, RING)).toBe(true);
    expect(await b.play("d4e5")).toBeUndefined();
    const boss = b.r.state.boss!;
    expect(b.r.boards.get(b.r.state.boards[0]!)!.fen).toBe(applyMove(RING, "d4e5"));
    expect(boss.lastStand).toBeUndefined();
    expect(boss.barred).toBeUndefined();
    expect(boss.kingCharges).toBe(3);
    expect(boss.crowdMoves).toBe(1);
  });

  it("the same capture with no hoop, where f6xe5 is a real reply: he saves it, as before", async () => {
    const b = battle("tiger", () => ({ hoops: null }), RING);
    expect(boardAltered(b.r.state.boss, RING)).toBe(false);
    expect(await b.play("d4e5")).toMatchObject({ move: "d4e5", loss: 47 });
    expect(b.r.boards.get(b.r.state.boards[0]!)!.fen).toBe(RING);
    expect(b.r.state.boss!.barred).toBe("d4e5");
  });

  it("the test switch (?laststand=1) still calls him on any board", async () => {
    const b = battle("tiger", () => ({ hoops: { blocks: ["d4"], at: 0, left: 2, gain: null } }), RING);
    b.r.forceLastStand = true;
    expect(await b.play("d4e5")).toMatchObject({ move: "d4e5" });
  });
});

/**
 * Every boss with powers, by its BOSS_ROSTER id: the states of his that change the board (each: the save sits out while
 * it's on, and comes again once it's gone), or why none does. A new boss fails "every boss is audited" until it's here.
 */
const BRAMBLE_FRESH: BrambleState = { since: Number.MAX_SAFE_INTEGER, secret: 0, sent: 0, landed: 0, last: null, comb: null, sealed: null };
const TIMBER_FRESH = { prog: [0, 0, 0, 0, 0], done: [], n: 0, since: 0, wseed: 1, drops: 0, gnaws: 0 };
// (`fen`: the board the boss's case needs, where the kit's opening can't show it: Santa's, whose battle starts from his own opening, with no capture yet.)
const AUDIT: Record<string, { on: Record<string, Patch>; off: Patch; fen?: string } | { none: string }> = {
  gingerbread: {
    on: {
      "a frozen piece": (f) => ({ frozen: { square: crowdPiece(f), piece: "n", until: 3 } }),
      "the blizzard": (f) => ({ ultAt: 1, blizzard: { turn: 1, square: crowdPiece(f) } }),
    },
    off: () => ({ frozen: null, blizzard: null }),
  },
  clown: {
    on: {
      "a pie": (f) => ({ pies: [{ square: emptyTarget(f), until: 3 }] }),
      "the funhouse's turned board": () => ({ funhouse: { turn: 1, side: 90 } }),
    },
    off: () => ({ pies: [], funhouse: null }),
  },
  grex: {
    on: {
      "a tile ablaze": (f) => ({ fire: [{ square: emptyTarget(f), lit: 1 }] }),
      "the Roman candle's shadows": (f) => ({ candle: { at: 1, left: 4, next: 1, waves: [{ lands: 3, shots: 2, squares: [emptyTarget(f), "h6"] }] } }),
    },
    off: () => ({ fire: [], candle: null }),
  },
  hollow: { on: { "a square in the dark": (f) => ({ dark: [{ square: crowdPiece(f), at: 1, until: 3 }] }) }, off: () => ({ dark: [] }) },
  // (Big Boy's toys count only where they take away the reply the save would replay (Eric's (b), Nov 18; bigboy.test.ts). This
  // scripted judge names no reply, and an unknown reply keeps the save off while his toys stand, as before.)
  bigboy: {
    on: {
      "his tower": (f) => ({ tower: { square: emptyTarget(f), height: 3, at: 1 } }),
      "his scattered blocks": (f) => ({ scatter: { from: "a8", height: 1, squares: [emptyTarget(f)], by: "boss", at: 1, until: 3 } }),
    },
    off: () => ({ tower: null, scatter: null }),
  },
  pig: {
    on: { "the turn after his lasso drag": () => ({ drag: { turn: 1, from: "c2", to: "c2", piece: "p" } }) },
    off: () => ({ drag: null, showdown: null, pull: null }),
  },
  sawyer: {
    on: {
      "the board saw": () => ({ boardSaw: { at: 1, until: 3 } }),
      "a saw cut": () => ({ cut: { a: "d3", b: "e3", at: 1, until: 3 } }),
      "his first move, a pawn's": () => ({ split: undefined }),
    },
    off: () => ({ boardSaw: null, cut: null, split: { turn: 0, pawn: null, square: null, halves: [], waiting: true } }),
  },
  alfil: {
    on: { "two pawns marked for the fusion": (f) => ({ tusks: { turn: 1, at: 0, pawns: hisPawns(f).slice(0, 2) } }) },
    off: () => ({ tusks: null, airborne: null }),
  },
  hopper: {
    on: { "the carrots, the race on": () => ({ carrots: { at: 0, squares: ["a3", "h3"], pulls: [], crowdMoves: 0, bossMoves: 0 } }) },
    off: () => ({ carrots: null, hop: null }),
  },
  smudgy: {
    on: { "his rook hiding as a pawn": (f) => ({ camo: { side: "a", step: 2, missed: 0, due: null, square: hisPawns(f)[0]!, swap: { at: 0, rook: "a8", pawn: hisPawns(f)[0]! } } }) },
    off: () => ({}),
  },
  moo: {
    on: { "a stunned piece": (f) => ({ moo: { moves: 3, stun: { turn: 1, squares: [crowdPiece(f)] }, full: null } }) },
    off: () => ({ moo: { moves: 3, stun: null, full: null } }),
  },
  gardener: {
    on: { "a plant": (f) => ({ garden: { since: 0, base: 0, plants: [{ square: emptyTarget(f), at: 0, until: 3 }], waterings: 1 } }) },
    off: () => ({}),
  },
  tiger: { on: { "the burning hoops": () => ({ hoops: { blocks: ["d3"], at: 0, left: 2, gain: null } }) }, off: () => ({ hoops: null }) },
  folio: {
    on: {
      "a folded piece": (f) => ({ folio: { ...FOLIO_FRESH, folded: { square: crowdPiece(f), piece: "n", at: 1, until: 3 } } }),
      "the Crease": () => ({ crease: { line: "4|5", at: 1, until: 4, side: "w" } }),
    },
    off: () => ({ crease: null, folio: FOLIO_FRESH }),
  },
  recluse: { none: "his passive blocks the God King's help: the Last Stand never comes against him anyway" },
  // (Timber's drop and his Gnaw change the board at his turn's end: that crowd turn the save sits out, as Babur's landing.)
  timber: {
    on: {
      "a piece of his just dropped": () => ({ workshop: { ...TIMBER_FRESH, drops: 1, last: { at: 0, piece: "n", square: "a5" } } }),
      "a pawn of yours just gnawed": () => ({ workshop: { ...TIMBER_FRESH, gnaws: 1, gnaw: { at: 0, square: "h2", scraps: 8 } } }),
    },
    off: () => ({ workshop: TIMBER_FRESH }),
  },
  // (Dash's slaps and his scramble take time, never a square or a move: the save works as ever.)
  dash: { none: "his powers change no square and limit no move: the save works as ever" },
  // (Don Dough's dough stops his own pieces' moves onto it, and the turn a piece rose changed the board outside a move: the save sits
  // those out. A gold piece takes a crowd pawn's capture away only when one could take it: that turn too.)
  zebra: {
    on: {
      "a lump of his dough": (f) => ({ zebra: { ...ZEBRA_FRESH, lumps: [{ n: 0, slot: 0, piece: "p", square: emptyTarget(f), left: 3, at: 0 }], drops: 1 } }),
      "the turn a piece of his rose": () => ({ zebra: { ...ZEBRA_FRESH, drops: 1, rises: [{ at: 0, side: "boss", n: 0, piece: "p", square: "a6" }] } }),
    },
    off: () => ({ zebra: ZEBRA_FRESH }),
  },
  // (Chandy's meter's moves limit your turn (the scatter shot's squares, the beam, his shields, rapid fire's dizzy pieces) or aim at
  // your queen (the queen lock): the save sits those out. His locks limit nothing: they only steer his move.)
  chandy: {
    on: {
      "a scatter shot's squares": (f) => ({ chandy: { ...CHANDY_FRESH, scatter: { spot: "a3", squares: [emptyTarget(f)], turn: 1 } } }),
      "the beam": () => ({ chandy: { ...CHANDY_FRESH, beam: { rank: 3, file: "b", squares: ["a3", "b3", "c3", "d3", "e3", "f3", "g3", "h3", "b1", "b2", "b4", "b5", "b6", "b7", "b8"], turn: 1 } } }),
      "his shields": (f) => ({ chandy: { ...CHANDY_FRESH, shields: { squares: hisPawns(f).slice(0, 2), turn: 1 } } }),
      "rapid fire's dizzy pieces": (f) => ({ chandy: { ...CHANDY_FRESH, dizzy: { squares: [crowdPiece(f)], turn: 1 } } }),
      "the queen lock's aim": () => ({ chandy: { ...CHANDY_FRESH, aim: { square: "d1", turn: 1 } } }),
    },
    off: () => ({ chandy: { ...CHANDY_FRESH, locks: [{ square: "e4", piece: "p", at: 0 }] } }),
  },
  // (Birdie's warned turn: a piece of yours left on his line is smashed as his turn begins, a board his train changes: the save sits it
  // out. With no warning, plain chess: his ride and his fall leave nothing on your next turn's board.)
  birdie: {
    on: { "a piece of yours warned for his train": (f) => ({ birdie: { next: 99, warn: { turn: 1, line: crowdPiece(f)[0]!, squares: lineSquares(crowdPiece(f)[0]!, "w"), square: crowdPiece(f), piece: "n" } } }) },
    off: () => ({ birdie: { next: 99, warn: null, ride: { at: 0, line: "a", squares: lineSquares("a", "w"), square: "a2", piece: "p" }, fell: { at: 0 } } }),
  },
  // (The Stranger's Frostfire: a piece of yours frozen this turn, its square to burn the turn after next: a turn it limits and a board
  // it changes outside a move, so the save sits it out. With no strike on, plain chess.)
  stranger: {
    on: { "a piece of yours frozen, its square to burn": (f) => ({ stranger: { next: 99, strike: { turn: 1, square: crowdPiece(f), piece: "n", frozenUntil: 1, burnAt: 3 }, burn: null } }) },
    off: () => ({ stranger: { next: 99, strike: null, burn: null } }),
  },
  // (Santa's naughty and nice, Dec 18: while his naughty pawn is on the board, your capture of his nice pawn is no move: a turn his hats
  // limit, so the save sits it out. With the naughty pawn gone, or no capture of the nice pawn on the board, plain chess.)
  santa: {
    on: { "his nice pawn safe from your capture": () => ({ santa: { naughty: "h7", nice: "e5" } }) },
    off: () => ({ santa: { naughty: null, nice: "e5" } }),
    fen: "6k1/5ppp/8/4p3/3P4/8/5PPP/6K1 w - - 0 1",
  },
  // (The Abominable Snowman's freezes, Dec 21: a piece of yours frozen this turn, by his Snowball or his Avalanche, is a turn it limits,
  // so the save sits it out. Nothing frozen: plain chess.)
  "abominable-snowman": {
    on: { "a piece of yours frozen": (f) => ({ snowman: { held: { turn: 1, squares: [crowdPiece(f)] } } }) },
    off: () => ({ snowman: { held: null } }),
  },
  // (Bramble, Dec 27: the honeycomb takes the piece that steps on it, a sealed piece can't move and is eaten outside a move, and a bubble
  // that landed changed the board outside one: the save sits those turns out. A warning, a bubble that popped, or a piece eaten before his
  // last move leaves plain chess. His save played through: the describe below.)
  bramble: {
    on: {
      "his honeycomb": () => ({ bramble: { ...BRAMBLE_FRESH, comb: { color: "light", at: 0, left: 4, wiped: [] } } }),
      "a sealed piece waiting": (f) => ({ bramble: { ...BRAMBLE_FRESH, sealed: crowdPiece(f) } }),
      "the turn a bubble of his landed": () => ({ bramble: { ...BRAMBLE_FRESH, sent: 1, landed: 1, last: { at: 0, shape: "p", square: "a6", gain: null } } }),
    },
    off: () => ({ warnAt: 0, bramble: { ...BRAMBLE_FRESH, sent: 1, last: { at: 0, shape: "p", square: null, gain: null }, eaten: { at: 0, square: "e4", piece: "n" } } }),
  },
};

describe("the God King's Last Stand on a board a boss has changed: every boss", () => {
  it("every boss with powers is audited (a new one is added to AUDIT here)", () => {
    expect(Object.keys(AUDIT).sort()).toEqual(BOSS_ROSTER.filter((d) => d.powers).map((d) => d.id).sort());
    expect(bossRules({ id: "recluse" })?.blocksKing).toBe(true);
  });

  for (const [id, a] of Object.entries(AUDIT)) {
    if ("none" in a) continue;
    for (const [what, on] of Object.entries(a.on))
      it(`${id}: ${what}: the save sits out; once it's gone, he saves again`, async () => {
        expect(await saves(id, on, a.fen), "while it's on").toBe(false);
        expect(await saves(id, a.off, a.fen), "once it's gone").toBe(true);
      });
  }

  it("what isn't a change to the board leaves him as he was: Alfil's elephants (bishops in every way), Moo's Full Moon, Folio's Draft mark (a warning, limiting nothing)", async () => {
    expect(await saves("alfil", () => ({ elephants: ["c8"] }))).toBe(true);
    expect(await saves("folio", (f) => ({ folio: { ...FOLIO_FRESH, mark: { square: crowdPiece(f), piece: "n", attacker: "a6", by: "p", line: [], at: 1, until: 2 } } }))).toBe(true);
    expect(await saves("moo", () => ({ moo: { moves: 3, stun: null, full: { at: 0, left: 2 } } }))).toBe(true);
  });
});

describe("the God King's Last Stand around Bramble's powers, played through", () => {
  const his = (r: MatchRunner) => r.boss!.powers!.bramble!;
  const fenOf = (r: MatchRunner) => r.boards.get(r.state.boards[0]!)!.fen;
  const COMB: HoneyComb = { color: "light", at: 0, left: 4, wiped: [] };
  const on = (bramble: Partial<BrambleState>, fen: string, more: Partial<BossPowerState> = {}) =>
    battle("bramble", () => ({ material: materialOf(fen, "b"), ...more, bramble: { ...BRAMBLE_FRESH, ...bramble } }), fen);

  it("called by his test switch over a comb: the move taken back springs nothing, and the piece is back on its cell, safe", async () => {
    // (The knight stands on e4, a cell; the queen's move to d3 lands on one.)
    const FEN = "4k3/pppppppp/8/8/4N3/8/PPP2PPP/3QK3 w - - 0 1";
    const b = on({ comb: COMB }, FEN, { ultAt: 0 });
    b.r.forceLastStand = true;
    expect(await b.play("d1d3")).toMatchObject({ move: "d1d3" });
    expect(fenOf(b.r)).toBe(FEN);
    expect(his(b.r)).toMatchObject({ comb: COMB, sealed: null });
    expect(b.r.boss!.powers!.events.filter((e) => e.kind.startsWith("comb"))).toEqual([]);
    // (The re-pick is off the comb: it counts as one of its turns, and the knight still stands on its cell.)
    expect(b.r.crowdAllowed()).not.toContain("d1d3");
    expect(await b.play("h2h3")).toBeUndefined();
    expect(his(b.r)).toMatchObject({ comb: { left: 3 }, sealed: null });
    expect(pieceAt(fenOf(b.r), "e4")).toEqual({ color: "w", type: "n" });
  });

  it("called by his test switch over a sealed piece: it stays sealed where it is, and is eaten after the re-pick", async () => {
    // (The knight on e4 shields your king from the rook on e8: it can go once the king has left the file.)
    const FEN = "4r1k1/8/8/8/4N3/8/PPP5/4K3 w - - 0 1";
    const b = on({ sealed: "e4" }, FEN, { ultAt: 0 });
    b.r.forceLastStand = true;
    expect(await b.play("e1d1")).toMatchObject({ move: "e1d1" });
    expect(fenOf(b.r)).toBe(FEN);
    expect(his(b.r).sealed).toBe("e4");
    expect(await b.play("e1f1")).toBeUndefined();
    expect(his(b.r).sealed).toBeNull();
    expect(pieceAt(fenOf(b.r), "e4")).toBeNull();
  });

  it("the turn after he ate a piece: a save takes your move back to that board, and never brings the piece back", async () => {
    const b = on({ comb: COMB }, "4k3/pppppppp/8/8/8/2N5/PPP2PPP/3QK3 w - - 0 1", { ultAt: 0 });
    expect(await b.play("c3e4"), "no save while the comb is down").toBeUndefined();
    expect(his(b.r)).toMatchObject({ comb: null, sealed: null });
    b.r.applyBossMove("a7a6");
    const before = fenOf(b.r);
    expect(pieceAt(before, "e4")).toBeNull();
    expect(await b.play("d1d7")).toMatchObject({ move: "d1d7" });
    expect(fenOf(b.r)).toBe(before);
    expect(legalMoves(before).some((m) => m.startsWith("e4"))).toBe(false);
    expect(await b.play("h2h3")).toBeUndefined();
    expect(fenOf(b.r)).toBe(applyMove(before, "h2h3"));
  });

  it("the turn the comb is warned: the save lays nothing, and the comb comes once, before his move after the re-pick", async () => {
    const FEN = "4k3/pppppppp/8/8/8/2N5/PPP2PPP/3QK3 w - - 0 1";
    const b = on({}, FEN, { warnAt: 0 });
    expect(await b.play("d1d7")).toMatchObject({ move: "d1d7" });
    expect(fenOf(b.r)).toBe(FEN);
    expect(his(b.r).comb).toBeNull();
    expect(b.r.boss!.powers).toMatchObject({ warnAt: 0 });
    expect(await b.play("h2h3")).toBeUndefined();
    expect(b.r.bossMoveMoment("h7h6", "light")).toBeGreaterThan(0);
    b.r.applyBossMove("h7h6");
    expect(his(b.r).comb).toMatchObject({ color: "light", left: 4, wiped: [] });
    expect(b.r.boss!.powers!.ults).toBe(1);
  });

  // (He's a pawn short, so a bubble may land.)
  const SHORT = "4k3/1ppppppp/8/8/8/2N5/PPP2PPP/3QK3 w - - 0 1";
  const secret = Array.from({ length: 200 }, (_, i) => i).find((i) => honeyLands({ sent: 0, landed: 0, secret: i }))!;

  it("a bubble waiting: the save doesn't send it; it goes once, at the end of his turn after the re-pick", async () => {
    const b = on({ since: -1e9, secret }, SHORT);
    expect(await b.play("d1d7")).toMatchObject({ move: "d1d7" });
    expect(fenOf(b.r)).toBe(SHORT);
    expect(his(b.r)).toMatchObject({ sent: 0, landed: 0, last: null });
    expect(await b.play("h2h3")).toBeUndefined();
    expect(b.r.balloonAsk()).not.toBeNull();
    b.r.applyBossMove("h7h6", false, { balloon: "a5" });
    expect(his(b.r)).toMatchObject({ sent: 1, landed: 1, last: { square: "a5" } });
    expect(pieceAt(fenOf(b.r), "a5")).toEqual({ color: "b", type: "p" });
  });

  it("a bubble just landed: no save that turn; the save on the next leaves his new piece where it stands", async () => {
    const b = on({ since: -1e9, secret }, SHORT);
    expect(await b.play("h2h3", false)).toBeUndefined();
    expect(b.r.balloonAsk()).not.toBeNull();
    b.r.applyBossMove("h7h6", false, { balloon: "a5" });
    expect(await b.play("c3e4"), "the turn it landed").toBeUndefined();
    b.r.applyBossMove("g7g6");
    const before = fenOf(b.r);
    expect(await b.play("d1d7")).toMatchObject({ move: "d1d7" });
    expect(fenOf(b.r)).toBe(before);
    expect(pieceAt(before, "a5")).toEqual({ color: "b", type: "p" });
  });
});

describe("the gate is one rule for every boss: a new boss's limits count with no edit", () => {
  const POWERS = { seed: 1, turn: 1, material: 39, lost: 0, nextPassive: 2, events: [] };
  const stub = { id: "stub", crowdSide: "w", crowdMoves: 0, powers: POWERS } as unknown as BossState;
  const base: BossRules = { id: "stub", ultimate: () => false, passive() {} };
  const fen = KIT_OPENING.moves.reduce((f, m) => applyMove(f, m), "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1");

  it("a stub boss with nothing on: not altered", () => {
    expect(boardAltered(stub, fen, base)).toBe(false);
    expect(boardAltered(stub, fen, { ...base, crowdFilter: (allowed) => allowed })).toBe(false);
    expect(boardAltered({ ...stub, powers: undefined } as BossState, fen, { ...base, powerTurn: () => true })).toBe(false);
  });

  it("a stub boss whose new filter takes away one of the crowd's moves, or anything stopping his: altered", () => {
    expect(boardAltered(stub, fen, { ...base, crowdFilter: (allowed) => allowed.slice(1) })).toBe(true);
    expect(boardAltered(stub, fen, { ...base, bossStops: () => () => false })).toBe(true);
    expect(boardAltered(stub, fen, { ...base, powerTurn: () => true })).toBe(true);
    expect(boardAltered(stub, fen, { ...base, altersBoard: () => true })).toBe(true);
  });
});
