import { describe, expect, it } from "vitest";
import { Chess, type Square } from "chess.js";
import { DICE_FACES, DICE_MOVES, DICE_PIECE, TOWER_SHOP, diceMove, mulberry32, type DiceFace, type DiceMoveId, type DiceRoll, type Settings } from "@chessroyale/core";
import {
  DICE_STEP,
  MatchRunner,
  NO_MARKS,
  applyMove,
  diceAny,
  diceCan,
  diceHeldSquares,
  diceMarks,
  editCandidates,
  hisTurnFen,
  holdCandidates,
  itemCandidates,
  legalMoves,
  mateInOne,
  moveCandidates,
  pieceAt,
  pieceCandidates,
  stockfishRefuses,
  trackedPieces,
} from "../src/index.ts";
import { answerStep } from "../src/bosses/index.ts";
import { KIT_OPENING, fakeEngine, kitBattles, kitBosses, kitSettings, kitThrees, runBattle, sideBattle, towerBosses, type KitBattle } from "./boss-kit-lib.ts";

/**
 * The Dice Block (Eric, Dec 6; chess tower-dice.ts; docs/decisions/2026-12-06-dice-block.md): where each face and each boss move may land,
 * checked with chess.js over many seeded positions; each face and move rolled and landed through the runner's step, the boss kit's
 * checks on every position after it; the holds binding his moves and shielding his held pieces for as long as they last; the refusals.
 */

const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };

/** Seeded positions from random games of 6 to 70 plies, the side to move as the crowd, not in check, the game going on. */
function positions(n: number, seed: number): string[] {
  const rng = mulberry32(seed);
  const out: string[] = [];
  while (out.length < n) {
    let fen = new Chess().fen();
    const plies = 6 + Math.floor(rng() * 64);
    for (let i = 0; i < plies; i++) {
      const moves = legalMoves(fen);
      if (!moves.length) break;
      const takes = moves.filter((m) => new Chess(fen).get(m.slice(2, 4) as Square));
      const pool = takes.length && rng() < 0.45 ? takes : moves;
      fen = applyMove(fen, pool[Math.floor(rng() * pool.length)]!);
    }
    if (legalMoves(fen).length && !new Chess(fen).inCheck()) out.push(fen);
  }
  return out;
}

/** The material `side` has hanging (attacked by a cheaper piece, or attacked and undefended), by chess.js. */
function hanging(fen: string, side: "w" | "b"): number {
  const c = new Chess(fen);
  const them = side === "w" ? "b" : "w";
  let total = 0;
  for (const row of c.board())
    for (const p of row) {
      if (!p || p.color !== side || p.type === "k") continue;
      const att = c.attackers(p.square, them);
      if (att.length && (att.some((s) => VALUE[c.get(s)!.type]! < VALUE[p.type]!) || !c.attackers(p.square, side).length)) total += VALUE[p.type]!;
    }
  return total;
}

/** chess.js's checks every edit must pass: you to move, not in check, a move to make, the engine reads it, no more of yours hanging, no new mate in one. */
function guarded(before: string, after: string, where: string) {
  const a = new Chess(after);
  const crowd = before.split(" ")[1] as "w" | "b";
  expect(a.turn(), where).toBe(crowd);
  expect(a.inCheck(), where).toBe(false);
  expect(a.moves().length, where).toBeGreaterThan(0);
  expect(a.isGameOver(), where).toBe(false);
  expect(stockfishRefuses(after), where).toBeNull();
  expect(hanging(after, crowd), where).toBeLessThanOrEqual(hanging(before, crowd));
  if (!mateInOne(before)) expect(mateInOne(after), where).toBeNull();
}

/** The squares whose piece differs, as chess.js reads both. */
function changed(before: string, after: string): string[] {
  const b = new Chess(before);
  const a = new Chess(after);
  const out: string[] = [];
  for (const f of "abcdefgh")
    for (let r = 1; r <= 8; r++) {
      const sq = `${f}${r}` as Square;
      const x = b.get(sq);
      const y = a.get(sq);
      if ((x?.type ?? "") + (x?.color ?? "") !== (y?.type ?? "") + (y?.color ?? "")) out.push(sq);
    }
  return out;
}

describe("the Dice Block: where each face and move may land (pure, over many seeded positions)", () => {
  const all = positions(120, 2026_12_06);

  it("a piece face: its piece on an empty square of your ranks 2 to 4 (a pawn) or your half, never hanging, never a marked square, and every edit guard", () => {
    let seen = 0;
    for (const [n, fen] of all.entries()) {
      const crowd = fen.split(" ")[1] as "w" | "b";
      for (const face of DICE_FACES.filter((f) => f !== "boss")) {
        const marked = new Set(n % 3 ? [] : ["d3", "e3", "d6", "e6"]);
        for (const after of pieceCandidates(face, fen, crowd, 5, n, { ...NO_MARKS, marked })) {
          const where = `${face} in ${fen} -> ${after}`;
          const sq = changed(fen, after);
          expect(sq, where).toHaveLength(1);
          const p = new Chess(after).get(sq[0] as Square)!;
          expect(p.type + p.color, where).toBe(DICE_PIECE[face] + crowd);
          const mine = crowd === "w" ? Number(sq[0]![1]) : 9 - Number(sq[0]![1]);
          expect(mine, where).toBeLessThanOrEqual(4);
          if (face === "pawn") expect(mine, where).toBeGreaterThanOrEqual(2);
          expect(marked.has(sq[0]!), where).toBe(false);
          guarded(fen, after, where);
          seen++;
        }
      }
    }
    expect(seen).toBeGreaterThan(500);
  });

  it("all 8 pawns: no ninth pawn and no third knight, bishop or rook, nor a second queen, ever lands (the engine refuses them)", () => {
    const start = new Chess().fen();
    const afterE4 = applyMove(applyMove(start, "e2e4"), "e7e5");
    for (const face of ["pawn", "knight", "bishop", "rook", "queen"] as DiceFace[]) expect(pieceCandidates(face, afterE4, "w", 1, 1), face).toEqual([]);
    expect(diceCan(afterE4, "w", 1, 1).faces).toEqual(["boss"]);
  });

  it("the edits: Tusks fuses two of your pawns into a bishop, Gnaw eats one of his pawns, Leapfrog hops your pawn over his, the drag moves one of his pieces a square", () => {
    const seen: Record<string, number> = {};
    for (const [n, fen] of all.entries()) {
      const crowd = fen.split(" ")[1] as "w" | "b";
      const them = crowd === "w" ? "b" : "w";
      for (const move of ["tusks", "gnaw", "leapfrog", "drag"] as DiceMoveId[]) {
        for (const after of editCandidates(move, fen, crowd, 3, n)) {
          const where = `${move} in ${fen} -> ${after}`;
          const sq = changed(fen, after);
          const b = new Chess(fen);
          const a = new Chess(after);
          if (move === "tusks") {
            expect(sq, where).toHaveLength(2);
            expect(sq.every((s) => b.get(s as Square)?.type === "p" && b.get(s as Square)?.color === crowd), where).toBe(true);
            expect(sq.filter((s) => a.get(s as Square)?.type === "b" && a.get(s as Square)?.color === crowd), where).toHaveLength(1);
          }
          if (move === "gnaw") {
            expect(sq, where).toHaveLength(1);
            expect(b.get(sq[0] as Square)?.type + (b.get(sq[0] as Square)?.color ?? ""), where).toBe(`p${them}`);
            expect(a.get(sq[0] as Square), where).toBeFalsy();
          }
          if (move === "leapfrog" || move === "drag") {
            expect(sq, where).toHaveLength(2);
            const [x, y] = sq.map((s) => b.get(s as Square));
            const mover = x ?? y!;
            expect(move === "leapfrog" ? mover.type === "p" && mover.color === crowd : mover.type !== "p" && mover.type !== "k" && mover.color === them, where).toBe(true);
          }
          guarded(fen, after, where);
          seen[move] = (seen[move] ?? 0) + 1;
        }
      }
    }
    for (const move of ["tusks", "gnaw", "drag"]) expect(seen[move] ?? 0, move).toBeGreaterThan(20);
    expect(seen.leapfrog ?? 0).toBeGreaterThan(0);
  });

  it("the holds: only his pieces (never his king) that would have a move on his turn; Freeze one of his 3 most valuable, Super Freeze a 3 x 3 of two or more", () => {
    for (const [n, fen] of all.entries()) {
      const crowd = fen.split(" ")[1] as "w" | "b";
      const them = crowd === "w" ? "b" : "w";
      const his = hisTurnFen(fen);
      const movers = new Set(his ? legalMoves(his).map((m) => m.slice(0, 2)) : []);
      for (const move of DICE_MOVES.filter((m) => diceMove(m).hold)) {
        const h = diceMove(move).hold!;
        for (const c of holdCandidates(move, fen, crowd, 9, n)) {
          const squares = c.split(",");
          for (const sq of squares) {
            const p = pieceAt(fen, sq);
            expect(p?.color, `${move} ${sq} in ${fen}`).toBe(them);
            expect(p?.type).not.toBe("k");
            expect(movers.has(sq)).toBe(true);
          }
          if (h.block) {
            expect(squares.length).toBeGreaterThanOrEqual(2);
            const fs = squares.map((s) => s.charCodeAt(0));
            const rs = squares.map((s) => Number(s[1]));
            expect(Math.max(...fs) - Math.min(...fs)).toBeLessThanOrEqual(2);
            expect(Math.max(...rs) - Math.min(...rs)).toBeLessThanOrEqual(2);
          } else expect(squares.length).toBeLessThanOrEqual(h.count);
        }
      }
    }
  });

  it("M2 (the review of #1305): nothing a boss hides or tracks is caught, moved, eaten, hopped over, fused or landed on", () => {
    let seen = 0;
    let left = 0;
    for (const [n, fen] of all.slice(0, 60).entries()) {
      const crowd = fen.split(" ")[1] as "w" | "b";
      // (About a third of the squares hidden, pieces and empty squares alike: Hollow's dark, a hidden rook, tracked pieces.)
      const rng = mulberry32(n + 1);
      const hidden = new Set([..."abcdefgh"].flatMap((f) => [1, 2, 3, 4, 5, 6, 7, 8].map((r) => `${f}${r}`)).filter(() => rng() < 0.33));
      const marks = { ...NO_MARKS, hidden };
      for (const move of DICE_MOVES) {
        const hold = !!diceMove(move).hold;
        const free = moveCandidates(move, fen, crowd, 3, n).length;
        const kept = moveCandidates(move, fen, crowd, 3, n, marks);
        left += free - kept.length;
        for (const c of kept) {
          const where = `${move} in ${fen} -> ${c} (hidden ${[...hidden].join()})`;
          // (A hold's pieces; an edit's changed squares, and a hop's pawn hopped over, between its two squares.)
          const sq = hold ? c.split(",") : changed(fen, c);
          if (move === "leapfrog") sq.push(`${sq[0]![0]}${(Number(sq[0]![1]) + Number(sq[1]![1])) / 2}`);
          for (const x of sq) expect(hidden.has(x), where).toBe(false);
          seen++;
        }
      }
      for (const face of DICE_FACES.filter((f) => f !== "boss"))
        for (const after of pieceCandidates(face, fen, crowd, 5, n, marks)) {
          expect(hidden.has(changed(fen, after)[0]!), `${face} in ${fen} -> ${after}`).toBe(false);
          seen++;
        }
    }
    // (Plenty still land, and the hidden squares left some out.)
    expect(seen).toBeGreaterThan(200);
    expect(left).toBeGreaterThan(20);
  });

  it("m4: diceAny (the menu's question, stopping at the first that can) answers as diceCan does; with nothing that can land, no", () => {
    for (const [n, fen] of all.slice(0, 60).entries()) {
      const crowd = fen.split(" ")[1] as "w" | "b";
      const marks = n % 2 ? NO_MARKS : { ...NO_MARKS, hidden: new Set([..."abcdefgh"].flatMap((f) => ["1", "2", "3", "4", "5", "6", "7", "8"].map((r) => f + r)).filter((_, i) => i % 3 === n % 3)) };
      expect(diceAny(fen, crowd, 4, n, marks), fen).toBe(diceCan(fen, crowd, 4, n, marks).faces.length > 0);
    }
    const everywhere = { ...NO_MARKS, hidden: new Set([..."abcdefgh"].flatMap((f) => ["1", "2", "3", "4", "5", "6", "7", "8"].map((r) => f + r))) };
    expect(diceAny(all[0]!, all[0]!.split(" ")[1] as "w" | "b", 4, 0, everywhere)).toBe(false);
    expect(diceCan(all[0]!, all[0]!.split(" ")[1] as "w" | "b", 4, 0, everywhere).faces).toEqual([]);
  });

  it("what can land: a face or move only with a candidate; the boss face only with a move", () => {
    for (const [n, fen] of all.slice(0, 40).entries()) {
      const crowd = fen.split(" ")[1] as "w" | "b";
      const can = diceCan(fen, crowd, 4, n);
      for (const f of DICE_FACES.filter((x) => x !== "boss")) expect(can.faces.includes(f), f).toBe(pieceCandidates(f, fen, crowd, 4, n, NO_MARKS, 1).length > 0);
      expect(can.faces.includes("boss")).toBe(can.moves.length > 0);
    }
  });
});

/** A floor carrying a Dice Block, rolled on the crowd's turn `rollAt` (its moves made), the test switch forcing `force`. */
const floor = (force: string, boss: string, seed: number, rollAt: number, extra: Partial<Settings> = {}): KitBattle => ({
  boss,
  seed,
  side: "w",
  test: "",
  triggerFrom: 99,
  strikes: [],
  maxMoves: 40,
  opening: KIT_OPENING,
  patch: { towerFloor: 4, towerItems: [{ item: "dice-block", holder: "you", seed: seed * 31 }], towerDiceTest: force, ...extra } satisfies Partial<Settings>,
  crowdTurn: (r) => {
    if (r.boss!.crowdMoves === rollAt) r.rollDice("you");
  },
});

describe("the Dice Block in the match (the runner's step, the boss kit's checks on every position)", () => {
  it("each face and each boss move rolls once, lands as the turn begins again, and the battle goes on", async () => {
    const landed: Record<string, number> = {};
    // (The kit's start keeps all 8 pawns: only the boss face can land at first. A few captures in, every face can.)
    for (const force of [...DICE_FACES.filter((f) => f !== "boss"), ...DICE_MOVES])
      for (const [boss, seed, at] of [["gingerbread", 3, 12], ["clown", 8, 18], ["alfil", 5, 6]] as const) {
        let r: MatchRunner | null = null;
        const run = await runBattle(floor(force, boss, seed, at), null, (runner) => (r = runner));
        expect(run.failures, `${force} against ${boss}`).toEqual([]);
        const roll = r!.state.towerItems?.[0]?.roll;
        if (!roll) continue;
        expect(roll.at).toBe(at);
        expect(roll.done, `${force} against ${boss}: landed`).toBeTruthy();
        if (roll.face === force || roll.move === force) landed[force] = (landed[force] ?? 0) + 1;
        expect(run.played[DICE_STEP]).toBe(1);
        expect(run.events.has(roll.move ? "diceCast" : "dice")).toBe(true);
        expect(r!.bossView()!.towerItems?.[0]?.roll?.done).toEqual(roll.done);
      }
    // (Every face and move landed in one of these battles at least.)
    for (const force of [...DICE_FACES.filter((f) => f !== "boss"), ...DICE_MOVES]) expect(landed[force] ?? 0, force).toBeGreaterThanOrEqual(force === "leapfrog" ? 0 : 1);
  }, 300_000);

  it("B1 (the review of #1305): no piece lands while Alfil's Slam has yours in the air when it would make a ninth pawn as they come down", async () => {
    // (The review's case: Alfil, seed 7, crowd White, the trigger from turn 2, a pawn forced. Rolled at the first turn the Slam has your
    // pieces up while you have 8 pawns counting them (move 1 here; the review's game reached it at your 11th move before main moved on).
    // Before the fix the pawn landed and the kit stopped as they came down: "White has more than 8 pawns".)
    const pawns = (fen: string) => [...fen.split(" ")[0]!].filter((c) => c === "P").length;
    let at = -1;
    let r: MatchRunner | null = null;
    const k: KitBattle = {
      ...floor("pawn", "alfil", 7, -1),
      triggerFrom: 2,
      crowdTurn: (x) => {
        const air = x.boss!.powers?.airborne ?? [];
        if (at >= 0 || !air.length || x.diceRefusal("you")) return;
        if (pawns(x.boards.get(x.state.boards[0]!)!.fen) + air.filter((p) => p.piece === "p").length !== 8) return;
        at = x.boss!.crowdMoves;
        x.rollDice("you");
      },
    };
    const run = await runBattle(k, null, (runner) => (r = runner));
    expect(run.failures).toEqual([]);
    // (The case still tests what it means to: it was rolled with pieces in the air; the pawn face couldn't land, so it wasn't drawn.)
    expect(at).toBeGreaterThanOrEqual(0);
    const roll = r!.state.towerItems?.[0]?.roll;
    expect(roll?.at).toBe(at);
    expect(roll?.can.faces).not.toContain("pawn");
    expect(roll?.face).not.toBe("pawn");
  }, 120_000);

  it("B1: the pieces in the air count in the guard both the dice and the piece items use (a ninth pawn, a third knight, the Extra Pawn)", () => {
    // (Six white pawns on the board, two in the air; two knights on it.)
    const fen = "r1bqkb1r/pppppppp/2n2n2/8/8/2N2N2/PP1PP1PP/R1BQKB1R w KQkq - 4 4";
    const up = { ...NO_MARKS, aloft: ["P", "P"] };
    expect(pieceCandidates("pawn", fen, "w", 3, 4).length).toBeGreaterThan(0);
    expect(pieceCandidates("pawn", fen, "w", 3, 4, up)).toEqual([]);
    expect(pieceCandidates("knight", fen, "w", 3, 4).length).toBeGreaterThan(0);
    expect(pieceCandidates("knight", fen, "w", 3, 4, up)).toEqual([]);
    expect(diceCan(fen, "w", 3, 4, up).faces).not.toContain("pawn");
    expect(itemCandidates("extra-pawn", fen, "w", 3, 4).length).toBeGreaterThan(0);
    expect(itemCandidates("extra-pawn", fen, "w", 3, 4, up)).toEqual([]);
    // (One pawn in the air: a pawn still lands, as eight.)
    expect(pieceCandidates("pawn", fen, "w", 3, 4, { ...NO_MARKS, aloft: ["P"] }).length).toBeGreaterThan(0);
  });

  it("once a floor, never in check, only on your turn; the menu says why", async () => {
    const settings = kitSettings({ boss: "gingerbread", test: "", maxMoves: 30 }, { towerFloor: 4, towerItems: [{ item: "dice-block", holder: "you", seed: 9 }], towerDiceTest: "boss" });
    const r = new MatchRunner({ settings, rng: mulberry32(4), engines: [fakeEngine()], library: [KIT_OPENING], entrants: [{ id: "h0", name: "H", isBot: false }], raidSide: "w" });
    expect(r.diceRefusal("you")).toBeNull();
    expect(r.diceRefusal("ann")).toBe("none");
    const roll = r.rollDice("you");
    expect(roll?.face).toBe("boss");
    expect(r.nextStep()?.kind).toBe(DICE_STEP);
    expect(r.rollDice("you")).toBeNull();
    expect(r.diceRefusal("you")).toBe("used");
    await r.playStep([fakeEngine()]);
    expect(r.state.towerItems?.[0]?.roll?.done).toBeTruthy();
    expect(r.nextStep()?.kind).not.toBe(DICE_STEP);
    // (Check: a floor whose crowd is in check can't roll.)
    const checked = kitSettings({ boss: "gingerbread", test: "", maxMoves: 30 }, { towerFloor: 4, towerItems: [{ item: "dice-block", holder: "you", seed: 9 }], bossMateTest: true });
    const c = new MatchRunner({ settings: checked, rng: mulberry32(4), engines: [fakeEngine()], library: [KIT_OPENING], entrants: [{ id: "h0", name: "H", isBot: false }], raidSide: "w" });
    const id = c.state.boards[0]!;
    const b = c.boards.get(id)!;
    c.boards.set(id, { ...b, fen: "4k3/8/8/8/8/8/3q4/4K3 w - - 0 1" });
    expect(c.diceRefusal("you")).toBe("check");
  });

  it("the refilling test switch (Eric's preview, Dec 9: settings.towerUnlimitedTest): once a turn of yours (Eric, Dec 9: three on one turn \"bugged the game\"), Roll live again on your next turn once the roll has landed, never while it's weighed; each roll drawn afresh", async () => {
    const settings = kitSettings({ boss: "gingerbread", test: "", maxMoves: 30 }, { towerFloor: 4, towerItems: [{ item: "dice-block", holder: "you", seed: 9 }], towerUnlimitedTest: true });
    const r = new MatchRunner({ settings, rng: mulberry32(4), engines: [fakeEngine()], library: [KIT_OPENING], entrants: [{ id: "h0", name: "H", isBot: false }], raidSide: "w" });
    const first = r.rollDice("you");
    expect(first?.n).toBeUndefined();
    expect(r.diceRefusal("you")).toBe("used");
    await r.playStep([fakeEngine()]);
    expect(r.state.towerItems?.[0]?.roll?.done).toBeTruthy();
    // (Landed, but on this same turn: not again until your next.)
    expect(r.diceRefusal("you")).toBe("used");
    expect(r.rollDice("you")).toBeNull();
    // (Through a battle: one roll on each turn of yours, each the next count.)
    const rolls: { at: number; n: number; again: string | null }[] = [];
    const k: KitBattle = {
      ...floor("pawn", "gingerbread", 9, -1, { towerUnlimitedTest: true }),
      maxMoves: 8,
      crowdTurn: (x) => {
        const roll = x.diceRefusal("you") ? null : x.rollDice("you");
        if (roll) rolls.push({ at: roll.at, n: roll.n ?? 0, again: x.diceRefusal("you") });
      },
    };
    const run = await runBattle(k, null);
    expect(run.failures).toEqual([]);
    expect(rolls.length).toBeGreaterThanOrEqual(3);
    rolls.forEach((x, i) => expect(x).toEqual({ at: i, n: i, again: "used" }));
  }, 120_000);

  it("a roll's ask is its own (the cause of Eric's three rolls, Dec 9): a second roll at the same place on an unchanged board (a hold moves nothing) never lands as the first", async () => {
    const settings = kitSettings({ boss: "gingerbread", test: "", maxMoves: 30 }, { towerFloor: 4, towerItems: [{ item: "dice-block", holder: "you", seed: 9 }], towerDiceTest: "moonbeam" });
    const r = new MatchRunner({ settings, rng: mulberry32(4), engines: [fakeEngine()], library: [KIT_OPENING], entrants: [{ id: "h0", name: "H", isBot: false }], raidSide: "w" });
    expect(r.rollDice("you")?.move).toBe("moonbeam");
    expect((r.stepAsk() as { move?: string; hold?: true }).hold).toBe(true);
    await r.playStep([fakeEngine()]);
    const fen = r.boards.get(r.state.boards[0]!)!.fen;
    // (Another roll at the same place, as the switch's next one on this board: Tusks.)
    const kept = [...r.state.towerItems!];
    kept[0] = { ...kept[0]!, roll: { at: kept[0]!.roll!.at, can: { faces: ["boss"], moves: ["tusks"] }, face: "boss", move: "tusks", n: 1 } };
    r.state = { ...r.state, towerItems: kept };
    const ask = r.stepAsk() as { move?: string; hold?: true; candidates: string[] };
    expect(ask.move).toBe("tusks");
    expect(ask.hold).toBeUndefined();
    await r.playStep([fakeEngine()]);
    const done = r.state.towerItems![0]!.roll!.done!;
    expect(done.square).toBeTruthy();
    expect(r.boards.get(r.state.boards[0]!)!.fen).not.toBe(fen);
  });

  it("online: the host's answer must be one of the server's candidates (anything else lands the first); answerStep routes it by kind", async () => {
    const settings = kitSettings({ boss: "gingerbread", test: "", maxMoves: 30 }, { towerFloor: 4, towerItems: [{ item: "dice-block", holder: "uid-a", seed: 77 }], towerDiceTest: "drag" });
    const r = new MatchRunner({ settings, rng: mulberry32(4), engines: [], library: [KIT_OPENING], entrants: [{ id: "h0", name: "H", isBot: false }], raidSide: "w" });
    // (A tower floor starts from the starting position, where nothing of his can be dragged: a middlegame instead.)
    const id = r.state.boards[0]!;
    r.boards.set(id, { ...r.boards.get(id)!, fen: "r1bq1rk1/2p1bppp/p1np1n2/1p2p3/4P3/1BP2N1P/PP1P1PP1/RNBQR1K1 w - - 0 10" });
    expect(r.rollDice("uid-a")?.move).toBe("drag");
    const ask = r.stepAsk() as { candidates: string[]; move: string };
    expect(ask.move).toBe("drag");
    expect(ask.candidates.length).toBeGreaterThan(1);
    const done = r.applyStep("8/8/8/8/8/8/8/8 w - - 0 1", DICE_STEP);
    expect(r.boards.get(r.state.boards[0]!)!.fen).toBe(ask.candidates[0]);
    expect(done?.step.moment?.(done.result, DICE_STEP)).toBe("diceCast");
    expect(await answerStep({ boss: "gingerbread", kind: DICE_STEP, ask: { face: "boss", move: "drag", candidates: [] } }, [fakeEngine()], ask.candidates[0]!)).toBe("");
    const picked = await answerStep({ boss: "gingerbread", kind: DICE_STEP, ask }, [fakeEngine()], ask.candidates[0]!);
    expect(ask.candidates).toContain(picked);
  });
});

/** The piece faces and the boss moves the test switch can force. */
const PIECE_FORCES = DICE_FACES.filter((f) => f !== "boss") as string[];
const MOVE_FORCES = [...DICE_MOVES] as string[];

/** What a roll may never touch now: every square a boss on the side hides or tracks (Hollow's dark, trackedPieces). */
const hiddenNow = (r: MatchRunner) => new Set([...r.darkSquares(), ...r.sideBosses().flatMap((b) => trackedPieces(b).map(([, sq]) => sq))]);

/**
 * A floor with the bosses' powers live (`k`: kit battle 1's, the passive switched on; a floor of several, the kit's), a Dice Block forced
 * to `force`, rolled at the first turn where a boss has your pieces in the air, or from the 3rd on where one hides or tracks something,
 * else at turn 13 (the trigger pulled by then).
 */
function liveFloor(k: KitBattle, force: string, seen: { hidden: Set<string>; aloft: number; at: number }): KitBattle {
  return {
    ...k,
    maxMoves: 22,
    patch: { ...k.patch, towerFloor: 4, towerItems: [{ item: "dice-block", holder: "you", seed: k.seed * 31 }], towerDiceTest: force },
    crowdTurn: (r) => {
      const n = r.boss!.crowdMoves;
      if (seen.at >= 0 || r.diceRefusal("you")) return;
      const hidden = hiddenNow(r);
      const aloft = r.sideBosses().reduce((t, b) => t + (b.powers?.airborne?.length ?? 0), 0);
      if (!aloft && (n < 3 || !hidden.size) && n < 13) return;
      if (!r.rollDice("you")) return;
      Object.assign(seen, { hidden, aloft, at: n });
    },
  };
}

/** The squares a landed roll touched: a piece's square, an edit's from and to, a hold's pieces. */
const touched = (done: NonNullable<DiceRoll["done"]>) => [done.square, done.from, ...(done.squares ?? [])].filter((x): x is string => !!x);

describe("the Dice Block against every tower boss with his powers live (the review of #1305: the cause B1 and M2 got through)", () => {
  it("two forces against each boss alone, his passive on and his trigger live, and a few floors of three: the kit's checks on every position, and no roll touches what a boss hides or tracks", async () => {
    const battles: [KitBattle, string][] = [];
    // (Each boss alone, his passive on: a boss move with kit battle 1's trigger (from turn 12), each move in turn, boss by boss; and the
    // pawn, the face rolled most, with the trigger from turn 2, his ultimate under way early (Alfil's Slam: your pieces in the air, B1).)
    for (const [i, id] of towerBosses().entries()) {
      const k = kitBattles(kitBosses().find((d) => d.id === id)!, 22)[0]!;
      battles.push([k, MOVE_FORCES[i % MOVE_FORCES.length]!], [{ ...k, seed: k.seed + 100, triggerFrom: 2 }, "pawn"]);
    }
    for (const [j, three] of kitThrees(6).entries()) battles.push([sideBattle(three, 0, 22), MOVE_FORCES[(2 * j + 1) % MOVE_FORCES.length]!], [sideBattle(three, 1, 22), PIECE_FORCES[j % PIECE_FORCES.length]!]);
    let rolled = 0;
    let withHidden = 0;
    for (const [k, force] of battles) {
      const seen = { hidden: new Set<string>(), aloft: 0, at: -1 };
      let r: MatchRunner | null = null;
      const run = await runBattle(liveFloor(k, force, seen), null, (runner) => (r = runner));
      const where = `${k.bosses?.join(" + ") ?? k.boss} seed ${k.seed}, ?dice=${force}`;
      expect(run.failures, where).toEqual([]);
      const roll = r!.state.towerItems?.[0]?.roll;
      if (seen.at < 0 || !roll) continue;
      rolled++;
      if (seen.hidden.size) withHidden++;
      expect(roll.done, `${where}: landed`).toBeTruthy();
      for (const sq of touched(roll.done!)) expect(seen.hidden.has(sq), `${where}: the roll touched ${sq}, hidden or tracked (${[...seen.hidden].join()})`).toBe(false);
    }
    // (Most battles reach a roll; some with something hidden or tracked; the whole sweep in about a minute.)
    expect(rolled).toBeGreaterThan(battles.length * 0.7);
    expect(withHidden).toBeGreaterThan(5);
  }, 300_000);

  it("Hollow's dark (the delta review of #1305, minor 1): a hold rolled at the first turn the dark covers a piece of his never catches a dark square", async () => {
    // (The review's case: Hollow alone, kit battle 1, seed 1474, ?dice=moonbeam: Moonbeam caught his piece on c5 with the runner's
    // `hidden` missing the dark.)
    const k = kitBattles(kitBosses().find((d) => d.id === "hollow")!, 22)[0]!;
    let covered = 0;
    for (const seed of [1474, 1475, 1476]) {
      for (const force of ["moonbeam", "flurry", "superFreeze"]) {
        const seen = { dark: new Set<string>(), at: -1 };
        let r: MatchRunner | null = null;
        const battle: KitBattle = {
          ...k,
          seed,
          maxMoves: 22,
          patch: { ...k.patch, towerFloor: 4, towerItems: [{ item: "dice-block", holder: "you", seed: seed * 31 }], towerDiceTest: force },
          crowdTurn: (x) => {
            if (seen.at >= 0 || x.diceRefusal("you")) return;
            const dark = x.darkSquares();
            const board = new Chess(x.boards.get(x.state.boards[0]!)!.fen);
            const his = x.boss!.crowdSide === "w" ? "b" : "w";
            if (!dark.some((sq) => board.get(sq as Square)?.color === his)) return;
            if (!x.rollDice("you")) return;
            Object.assign(seen, { dark: new Set(dark), at: x.boss!.crowdMoves });
          },
        };
        const run = await runBattle(battle, null, (runner) => (r = runner));
        const where = `hollow seed ${seed}, ?dice=${force}`;
        expect(run.failures, where).toEqual([]);
        const roll = r!.state.towerItems?.[0]?.roll;
        if (seen.at < 0 || !roll?.done) continue;
        covered++;
        for (const sq of touched(roll.done)) expect(seen.dark.has(sq), `${where}: the roll caught ${sq}, under his dark (${[...seen.dark].join()})`).toBe(false);
      }
    }
    // (Most of them roll with a piece of his under the dark.)
    expect(covered).toBeGreaterThanOrEqual(5);
  }, 120_000);
});

describe("the Dice Block's holds: his pieces held for his moves, and safe from yours while held (the held pieces' rule, mirrored)", () => {
  it("Freeze: his piece can't move for his next 2 moves; while held, a piece of his that isn't a pawn isn't taken; then both wear off", () => {
    // (A level middlegame, White to move: his knight on f6 and bishop on e7 among his pieces.)
    const fen = "r1bq1rk1/2p1bppp/p1np1n2/1p2p3/4P3/1BP2N1P/PP1P1PP1/RNBQR1K1 w - - 0 10";
    const items = [{ roll: { at: 5, can: { faces: [], moves: [] }, face: "boss", move: "freeze", done: { squares: ["f6"], pieces: ["bn"] } } }];
    // (His turn after your 6th move: f6 held. Your turn after it: the knight shielded.)
    const his = hisTurnFen(fen)!;
    const marks6 = diceMarks(items, 6, his)!;
    expect(marks6.pieces?.some((m) => m.square === "f6" && m.held && m.binds === "bosses")).toBe(true);
    expect(marks6.pieces?.some((m) => m.square === "f6" && m.shieldFrom === "all" && m.binds === "crowd")).toBe(true);
    // (On the turn rolled (5) it holds him only; after his 2nd held move (7) still; from your 8th, nothing.)
    expect(diceMarks(items, 5, fen)!.pieces?.every((m) => m.binds === "bosses")).toBe(true);
    expect(diceMarks(items, 7, fen)).toBeTruthy();
    expect(diceMarks(items, 8, fen)).toBeNull();
    // (The piece gone from its square, or another there: the mark binds nothing.)
    expect(diceMarks(items, 6, fen.replace("p1np1n2", "p1np4"))).toBeNull();
    // (The squares the screens draw ice on.)
    expect(diceHeldSquares(items, 6, fen)).toEqual([{ square: "f6", kind: "frozen", move: "freeze" }]);
    expect(diceHeldSquares(items, 8, fen)).toEqual([]);
  });

  it("m1 (the review of #1305): a caught square lets go once a move since the hold has left it or landed on it; the ice never shows on a hidden square", () => {
    const fen = "r1bq1rk1/2p1bppp/p1np1n2/1p2p3/4P3/1BP2N1P/PP1P1PP1/RNBQR1K1 w - - 0 10";
    const his = hisTurnFen(fen)!;
    const items = [{ roll: { at: 5, can: { faces: [], moves: [] }, face: "boss", move: "freeze", done: { squares: ["f6"], pieces: ["bn"], ply: 10 } } }];
    const before = Array.from({ length: 10 }, (_, i) => `h${(i % 2) + 2}h${(i % 2) + 3}`);
    // (Moves elsewhere since: still held. One of yours took on f6 and his other knight retook there: that knight is never held.)
    expect(diceMarks(items, 6, his, [...before, "a2a3"])?.pieces?.some((m) => m.square === "f6")).toBe(true);
    expect(diceMarks(items, 6, his, [...before, "e4f6", "d7f6"])).toBeNull();
    expect(diceHeldSquares(items, 6, fen, [...before, "e4f6", "d7f6"])).toEqual([]);
    // (A move that left it, the piece back by any way later: let go too. A move before the hold landed counts for nothing.)
    expect(diceMarks(items, 6, his, [...before, "f6g4", "g4f6"])).toBeNull();
    expect(diceMarks(items, 6, his, [...before.slice(0, 9), "e4f6", "a2a3"])?.pieces?.length).toBeGreaterThan(0);
    // (A square a boss hides now: no ice drawn there, though the hold still binds.)
    expect(diceHeldSquares(items, 6, fen, before, new Set(["f6"]))).toEqual([]);
    expect(diceMarks(items, 6, his, before)).toBeTruthy();
  });

  it("through the runner: a frozen piece of his never moves while held, and your moves never take it then", async () => {
    let checked = 0;
    for (const [boss, seed] of [["gingerbread", 4], ["clown", 11], ["grex", 6], ["moo", 13]] as const) {
      const seen: { held: string[]; at: number }[] = [];
      let roller: MatchRunner | null = null;
      const k = floor("freeze", boss, seed, 4);
      const run = await runBattle(k, null, (r, fen, who) => {
        roller = r;
        const roll = r.state.towerItems?.[0]?.roll;
        if (!roll?.done?.squares) return;
        const n = r.boss!.crowdMoves;
        const held = diceHeldSquares(r.state.towerItems, n, fen, r.boards.get(r.state.boards[0]!)!.history).map((h) => h.square);
        if (!held.length) return;
        const allowed = who === "boss" ? r.bossAllowed() : r.crowdAllowed();
        const legal = legalMoves(fen);
        if (!allowed) return;
        if (who === "boss") {
          // (A held piece doesn't move, unless every move he has is one of them: the lift.)
          if (allowed.length < legal.length) for (const m of allowed) expect(held.includes(m.slice(0, 2)), `${boss}: ${m} moves a held piece in ${fen}`).toBe(false);
        } else {
          for (const m of allowed) {
            const taken = m.slice(2, 4);
            if (held.includes(taken) && pieceAt(fen, taken)?.type !== "p") throw new Error(`${boss}: ${m} takes a held piece in ${fen}`);
          }
        }
        seen.push({ held, at: n });
        checked++;
      });
      expect(run.failures, boss).toEqual([]);
      expect(roller).toBeTruthy();
    }
    expect(checked).toBeGreaterThan(4);
  }, 240_000);
});
