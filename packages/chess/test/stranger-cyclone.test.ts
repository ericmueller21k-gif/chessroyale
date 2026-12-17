import { describe, expect, it } from "vitest";
import { BATTLE_TOWER, BOSS_POWERS, floorPower, floorUltimates, mulberry32, type Settings } from "@chessroyale/core";
import { MatchRunner, POWER_FX, STRANGER_FX, applyMove, bossAllowed, legalMoves, pieceAt, strangerTurnMs, type EngineLike } from "../src/index.ts";
import { CYCLONE_SCENE, CYCLONE_TEST, cycloneAlone, cycloneCheck, cycloneExposure, cycloneFen, cycloneHeld, cycloneOptions, cycloneRoom, cycloneScores, cycloneSquares, cycloneVanish, pickCyclone, type CycloneAsk } from "../src/bosses/stranger.ts";
import { powerRoll } from "../src/bosses/base.ts";
import { kingAttacked } from "../src/rules.ts";
import { KIT_OPENING, fakeEngine, kitSettings } from "./boss-kit-lib.ts";

/**
 * The Stranger's Cyclone (Eric, Dec 13; docs/decisions/2026-12-13-stranger-cyclone.md; bosses/stranger.ts): his queen, a rook or a
 * bishop stands on three squares at the start of his turn, one real and two fakes; he never moves a fake, leaves the real one for
 * cycloneHold of his turns unless it's in danger, and the fakes left vanish after; a fake you take vanishes in a poof.
 */

const S = BOSS_POWERS.stranger;
const fenOf = (r: MatchRunner) => r.boards.get(r.state.boards[0]!)!.fen;
const stOf = (r: MatchRunner) => r.boss!.powers!.stranger!;
const queens = (fen: string, color: "w" | "b") => [..."abcdefgh"].flatMap((f) => [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `${f}${n}`)).filter((sq) => pieceAt(fen, sq)?.type === "q" && pieceAt(fen, sq)?.color === color);

/** An engine that scores a position by the square his queen stands on (`at`: square to his expected score), else 0.5. */
const byQueen = (at: Readonly<Record<string, number>>, color: "w" | "b" = "b"): EngineLike => ({
  ...fakeEngine(),
  topMovesAt: async (fen) => {
    const q = queens(fen, color);
    return [{ move: [...legalMoves(fen)].sort()[0]!, expected: q.length === 1 ? (at[q[0]!] ?? 0.5) : 0.5 }];
  },
});

function battle(seed: number, test = "cyclone", patch: Partial<Settings> = {}, engines: EngineLike[] = [fakeEngine()], side: "w" | "b" = "w") {
  const settings = kitSettings({ boss: "stranger", test, maxMoves: 60 }, patch);
  return new MatchRunner({ settings: { ...settings, bossUnfinished: true }, rng: mulberry32(seed), engines, library: [KIT_OPENING], entrants: [{ id: "h0", name: "H", isBot: false }], raidSide: side });
}

async function crowdMove(r: MatchRunner, pick?: (fen: string, allowed: string[]) => string | undefined) {
  r.deal();
  const fen = fenOf(r);
  const allowed = r.crowdAllowed() ?? legalMoves(fen);
  const move = pick?.(fen, allowed) ?? [...allowed].sort()[0]!;
  return r.score(new Map([["h0", { move, thinkMs: 1000 }]]));
}

/** A crowd move that takes nothing of the Cyclone's (the first such allowed move). */
const quiet = (r: MatchRunner) => (fen: string, allowed: string[]) => allowed.filter((m) => !cycloneSquares(stOf(r).cyclone).includes(m.slice(2, 4)) && !pieceAt(fen, m.slice(2, 4))).sort()[0];

/** The test switch's battle to its Cyclone: the crowd's first move, then his turn with the step due. */
async function toCyclone(seed = 3, engines: EngineLike[] = [fakeEngine()], side: "w" | "b" = "w") {
  const r = battle(seed, "cyclone", {}, engines, side);
  await crowdMove(r, (_f, allowed) => allowed.find((m) => m === (side === "w" ? "a2a3" : "a7a6")));
  expect(r.bossToMove()).toBe(true);
  return r;
}

describe("the Cyclone's squares (cycloneOptions, cycloneRoom)", () => {
  it("his queen first, then a rook, then a bishop; never a king, knight or pawn; the seed's pick of that kind", () => {
    // Black (him) to move, four pawns gone: queen d8, rooks a8 and h8, bishop c8, knights.
    const all = "r1bqk2r/2p2p2/2n2n2/3pp3/8/2N2N2/PPPPPPPP/R1BQKB1R b KQkq - 0 5";
    expect(cycloneOptions(all, 1, 4)?.piece).toBe("q");
    // No queen: a rook (the one with room); no rook with room either: a bishop; only knights and pawns: none.
    expect(cycloneOptions("4k2r/p1p2p1p/2n2n2/3pp3/8/8/PPPPPPPP/4K3 b k - 0 5", 1, 4)?.piece).toBe("r");
    expect(cycloneOptions("4kb2/pppp1p2/8/8/8/8/PPPPPPPP/4K3 b - - 0 5", 1, 4)?.piece).toBe("b");
    expect(cycloneOptions("1n2k1n1/pppppppp/8/8/8/8/PPPPPPPP/4K3 b - - 0 5", 1, 4)).toBeNull();
    // Two rooks with room: the seed's pick, the same for the same seed and turn.
    const two = "r3k2r/1ppppp1p/8/8/8/8/PPPPPPPP/4K3 b - - 0 5";
    const picks = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((seed) => cycloneOptions(two, seed, 4)!.from));
    expect([...picks].sort()).toEqual(["a8", "h8"]);
    expect(cycloneOptions(two, 3, 4)).toEqual(cycloneOptions(two, 3, 4));
  });

  it("two more of its kind must be a position the engine takes (Stockfish: no more pieces than promotions could make)", () => {
    // All eight of his pawns and his whole army: no copies fit, so none comes; two pawns gone: his queen; a rook gone and a pawn: a rook.
    expect(cycloneOptions("r1bqk2r/pppp1ppp/2n2n2/4p3/8/2N2N2/PPPPPPPP/R1BQKB1R b KQkq - 0 5", 1, 4)).toBeNull();
    expect(cycloneOptions("r1bqk2r/pp1p1p1p/2n2n2/4p3/8/2N2N2/PPPPPPPP/R1BQKB1R b KQkq - 0 5", 1, 4)?.piece).toBe("q");
    expect(cycloneOptions("4k2r/pppp1pp1/2n5/4p3/8/8/PPPPPPPP/4K3 b k - 0 5", 1, 4)?.piece).toBe("r");
    expect(cycloneOptions("4k2r/pppp1ppp/2n5/4p3/8/8/PPPPPPPP/4K3 b k - 0 5", 1, 4)).toBeNull();
  });

  it("its room: empty squares a move of it lands on now, taking nothing, the en passant square left out, none giving check from there", () => {
    // His rook on d8: d7, d6, d5 down the file (d4 is your pawn: a capture, left out), c8 and b8 along the rank (e8 his king).
    const fen = "1r1rk3/8/8/8/3P4/8/8/4K3 b - - 0 1";
    expect(cycloneRoom(fen, "d8")).toEqual(["c8", "d5", "d6", "d7"]);
    // A square that checks your king (e1 on the e-file): never. His rook on a2 could go to e2 (check): left out.
    expect(cycloneRoom("4k3/8/8/8/8/8/r7/4K3 b - - 0 1", "a2")).not.toContain("e2");
    expect(cycloneRoom("4k3/8/8/8/8/8/r7/4K3 b - - 0 1", "a2")).toContain("a5");
    // The en passant square (your pawn just went d2-d4: d3) is never one of them.
    expect(cycloneRoom("4k3/8/8/8/3P4/8/q7/4K3 b - d3 0 1", "a2")).not.toContain("d3");
    // A piece pinned to his king: not fit (his rook on e5 between his e8 king and your e1 rook).
    expect(cycloneOptions("4k3/8/8/4r3/8/8/8/4R1K1 b - - 0 1", 1, 4)).toBeNull();
    // His king in check: no Cyclone.
    expect(cycloneOptions("4k3/8/8/8/8/8/q7/4R1K1 b - - 0 1", 1, 4)).toBeNull();
  });

  it("every square of its three leaves a position a game can have: neither king attacked, his move, the engine takes it", () => {
    for (const fen of [CYCLONE_TEST.w.replace(" w ", " b "), "r1bqk2r/2p2p2/2n2n2/3pp3/8/2N2N2/PPPPPPPP/R1BQKB1R b KQkq - 0 5"]) {
      const o = cycloneOptions(fen, 1, 4)!;
      expect(o.room.length).toBeGreaterThanOrEqual(2);
      for (const sq of o.room) {
        const alone = cycloneAlone(fen, o.from, sq);
        expect(kingAttacked(alone, "w") || kingAttacked(alone, "b"), sq).toBe(false);
        expect(alone.split(" ")[1]).toBe("b");
      }
      const three = cycloneFen(fen, o.from, [o.from, ...o.room.slice(0, 2)])!;
      expect(three).not.toBeNull();
      expect(queens(three, "b").length).toBe(3);
      expect(kingAttacked(three, "w")).toBe(false);
      expect(legalMoves(three).length).toBeGreaterThan(0);
      // A square already taken: not a Cyclone.
      expect(cycloneFen(fen, o.from, [o.from, "e1", o.room[0]!])).toBeNull();
    }
    // A rook taken off its corner: castling with it is gone (whichever of the three is real), the other side's kept.
    const rook = "r3k3/1ppppppp/8/8/8/8/PPPPPPPP/4K3 b q - 0 5";
    const o = cycloneOptions(rook, 1, 4)!;
    expect(o.from).toBe("a8");
    expect(cycloneFen(rook, "a8", ["a8", ...o.room.slice(0, 2)])!.split(" ")[2]).toBe("-");
  });
});

describe("the Cyclone's pick (the host's scores, the server's choice: pickCyclone, cycloneCheck)", () => {
  const ask: CycloneAsk = { from: "d8", piece: "q", room: ["e7", "f6", "g5", "h4"] };
  const p = (x: number) => 1 / (1 + Math.exp(-x * BOSS_POWERS.bouncePawnLogit));

  it("its other two squares are the best for him within cycloneGain pawns of staying put either way, a1 first after its own; the real one by the roll", () => {
    // f6 is a pawn better, g5 half a pawn, e7 the same, h4 two pawns (past the cap): f6 and g5; the roll puts the real one on any of the three.
    const scores = new Map([["d8", p(0)], ["e7", p(0)], ["f6", p(S.cycloneGain)], ["g5", p(0.5)], ["h4", p(2)]]);
    expect(pickCyclone("d8", scores, S, 0)).toEqual({ squares: ["d8", "f6", "g5"], real: "d8" });
    expect(pickCyclone("d8", scores, S, 0.5)?.real).toBe("f6");
    expect(pickCyclone("d8", scores, S, 0.99)?.real).toBe("g5");
    // (B1 of the review: the order says nothing. g5 scores above f6 here, and the two still come a1 first.)
    expect(pickCyclone("d8", new Map([["d8", p(0)], ["f6", p(0.2)], ["g5", p(0.8)], ["h4", p(-0.5)]]), S, 0)?.squares).toEqual(["d8", "f6", "g5"]);
    // A square much worse than staying put (a piece left to be taken) is never one of them: e7 a pawn worse is, g5 and h4 aren't.
    expect(pickCyclone("d8", new Map([["d8", p(0)], ["e7", p(-S.cycloneGain)], ["f6", p(-0.1)], ["g5", p(-3)], ["h4", p(-2)]]), S, 0)?.squares).toEqual(["d8", "e7", "f6"]);
    // Fewer than two within the cap either way: none (it may come next turn).
    expect(pickCyclone("d8", new Map([["d8", p(0)], ["e7", p(3)], ["f6", p(2)], ["g5", p(0.4)]]), S, 0)).toBeNull();
    expect(pickCyclone("d8", new Map([["d8", p(0)], ["e7", p(-3)], ["f6", p(-2)], ["g5", p(0.4)]]), S, 0)).toBeNull();
    // The test switch (no roll): the real one stays put, its two the best of any of its squares.
    expect(pickCyclone("d8", new Map([["d8", p(0)], ["e7", p(-5)], ["f6", p(-4)], ["g5", p(-6)]]))).toEqual({ squares: ["d8", "e7", "f6"], real: "d8" });
    // Fewer than two other squares scored: none.
    expect(pickCyclone("d8", new Map([["d8", 0.5], ["e7", 0.6]]))).toBeNull();
  });

  it("which one is real is the server's draw from the battle's secret seed, never the host's scores (B2): over many seeds each of the three about equally", () => {
    // The same scores every time (what the host sends): the same three squares, and the real one on each about a third of the time.
    const scores = new Map([["d8", p(0)], ["e7", p(0.2)], ["f6", p(0.9)], ["g5", p(-0.3)], ["h4", p(-4)]]);
    const count = new Map<string, number>();
    for (let seed = 1; seed <= 600; seed++) {
      const pick = pickCyclone("d8", scores, S, powerRoll(seed, "cyclone-real", 4))!;
      expect(pick.squares).toEqual(["d8", "e7", "f6"]);
      count.set(pick.real, (count.get(pick.real) ?? 0) + 1);
    }
    for (const sq of ["d8", "e7", "f6"]) expect(count.get(sq) ?? 0, sq).toBeGreaterThan(160);
  });

  it("an answer is checked: only the ask's squares, each once, a number 0 to 1, its own square among them", () => {
    expect(cycloneCheck("d8:0.5 e7:0.52 f6:0.4", ask)).toEqual(new Map([["d8", 0.5], ["e7", 0.52], ["f6", 0.4]]));
    for (const bad of ["", "e7:0.5 f6:0.5", "d8:0.5 a1:0.5 e7:0.5", "d8:0.5 e7:0.5 e7:0.6", "d8:1.5 e7:0.5", "d8:x e7:0.5", "d8 e7"]) expect(cycloneCheck(bad, ask), bad).toBeNull();
    expect(cycloneCheck(null, ask)).toBeNull();
  });

  it("the host's scores: the piece alone on each square, him to move, at the glance's budget; no engine, none", async () => {
    const fen = CYCLONE_TEST.w.replace(" w ", " b ");
    const o = cycloneOptions(fen, 1, 4)!;
    const asked: string[] = [];
    const engine: EngineLike = { ...fakeEngine(), topMovesAt: async (pos, _n, nodes, moves) => (asked.push(pos), expect(nodes).toBe(BOSS_POWERS.bounceScreenNodes), expect(moves?.every((m) => !queens(pos, "b").includes(m.slice(0, 2)))).toBe(true), [{ move: legalMoves(pos)[0]!, expected: 0.5 }]) };
    const answer = await cycloneScores([engine], fen, o);
    expect(answer.split(" ").map((x) => x.split(":")[0])).toEqual([o.from, ...o.room]);
    expect(asked.every((pos) => queens(pos, "b").length === 1)).toBe(true);
    expect(await cycloneScores([], fen, o)).toBe("");
  });
});

describe("the Cyclone in a battle (the test switch ?power=cyclone)", () => {
  it("its start makes it certain (LESSONS, Folio's Draft): after your first move that doesn't check him, it's due; after any reply of his, a fake is yours to take", () => {
    for (const side of ["w", "b"] as const) {
      const start = CYCLONE_TEST[side];
      const his = side === "w" ? "b" : "w";
      for (const first of legalMoves(start)) {
        const fen = applyMove(start, first);
        if (kingAttacked(fen, his)) continue;
        const o = cycloneOptions(fen, 1, 1);
        // (The e2e's own first move, a2a3 / a7a6, and every other quiet one: the queen and her four squares.)
        if (first === (side === "w" ? "a2a3" : "a7a6")) expect(o, first).toEqual({ from: side === "w" ? "d8" : "d1", piece: "q", room: side === "w" ? ["e7", "f6", "g5", "h4"] : ["e2", "f3", "g4", "h5"] });
        // (Any other: his queen, or a rook where your move took her squares.)
        expect(["q", "r"], first).toContain(o?.piece);
      }
      // After the e2e's first move: whichever two squares hold the fakes, every reply of his (the three held) leaves you one to take.
      const fen = applyMove(start, side === "w" ? "a2a3" : "a7a6");
      const o = cycloneOptions(fen, 1, 1)!;
      for (let i = 0; i < o.room.length; i++)
        for (let j = i + 1; j < o.room.length; j++) {
          const fakes = [o.room[i]!, o.room[j]!];
          const three = cycloneFen(fen, o.from, [o.from, ...fakes])!;
          const held = [o.from, ...fakes];
          for (const reply of legalMoves(three).filter((m) => !held.includes(m.slice(0, 2)))) {
            const after = applyMove(three, reply);
            expect(legalMoves(after).some((m) => fakes.includes(m.slice(2, 4))), `${fakes.join(",")} after ${reply}`).toBe(true);
          }
        }
    }
  });

  it("comes at the start of his turn: three of his queens, one real (never in the view), his move still to come; the scene's length", async () => {
    const r = await toCyclone(3);
    const before = fenOf(r);
    expect(r.nextStep("hisTurn")!.kind).toBe("cyclone");
    const done = await r.playStep([fakeEngine()], "hisTurn");
    const c = stOf(r).cyclone!;
    expect(c.from).toBe("d8");
    expect(c.squares[0]).toBe("d8");
    expect(c.squares.length).toBe(3);
    // (The test switch: the real one stays put, so a test knows the fakes.)
    expect(c.real).toBe("d8");
    expect(c.fakes).toEqual(c.squares.slice(1).sort());
    expect(queens(fenOf(r), "b").sort()).toEqual([...c.squares].sort());
    expect(queens(before, "b")).toEqual(["d8"]);
    expect(r.bossToMove()).toBe(true);
    // What every device sees: the squares, never which one is real.
    expect(done!.result).toEqual({ at: 1, piece: "q", from: "d8", landed: c.squares, squares: [...c.squares].sort() });
    const view = r.bossView()!.powers!.stranger!;
    expect(view.cyclone).toEqual(done!.result);
    expect(JSON.stringify(r.bossView())).not.toMatch(/"real"|"fakes"/);
    expect(r.boss!.powers!.events.at(-1)).toMatchObject({ kind: "cyclone", square: "d8", shape: "q", squares: c.squares });
    expect(r.nextStep("hisTurn")).toBeNull();
    expect(STRANGER_FX.cyclone).toBe(CYCLONE_SCENE.ms);
    expect(POWER_FX.cyclone).toBe(CYCLONE_SCENE.ms);
  });

  it("all three held alike, the turn it landed, then all but any in danger; after cycloneHold of his turns the fakes vanish as your turn begins", async () => {
    const r = await toCyclone(5);
    await r.playStep([fakeEngine()], "hisTurn");
    let fakes: string[] = [];
    let freed = 0;
    for (let k = 0; k < S.cycloneHold; k++) {
      expect(r.bossToMove()).toBe(true);
      const fen = fenOf(r);
      const c = stOf(r).cyclone!;
      const three = cycloneSquares(c);
      // (Free to move: none the turn it landed; then any in danger were it the real one, the same whichever is: cycloneHeld.)
      const free = k === 0 ? [] : three.filter((sq) => cycloneExposure(fen, sq, three.filter((x) => x !== sq)) >= S.cycloneDanger);
      const allowed = bossAllowed(r.boss!, fen) ?? legalMoves(fen);
      expect([...new Set(allowed.map((m) => m.slice(0, 2)).filter((sq) => three.includes(sq)))].sort(), `his turn ${k + 1}`).toEqual(free);
      freed += free.length;
      const move = await r.playBoss();
      fakes = c.fakes.map((x) => (x === move.slice(0, 2) ? move.slice(2, 4) : x)).sort();
      // The real one held: still on its square; a fake that moved still a fake.
      if (k < S.cycloneHold - 1) {
        expect(stOf(r).cyclone, `after his move ${k + 1}`).toMatchObject({ real: "d8", fakes });
        r.deal();
        expect(r.boss!.powers!.events.some((e) => e.kind === "cycloneGone")).toBe(false);
        await crowdMove(r, quiet(r));
      }
    }
    // (The test switch's fakes stand where your knights take them: from his second turn they were free to move.)
    expect(freed).toBeGreaterThan(0);
    // The hold over: the fakes gone after his move, their poof as your turn begins; the real one where it stood.
    expect(stOf(r).cyclone).toBeNull();
    expect(queens(fenOf(r), "b")).toEqual(["d8"]);
    r.deal();
    expect(r.boss!.powers!.events.find((e) => e.kind === "cycloneGone")).toMatchObject({ squares: fakes });
    expect(r.bossView()!.powers!.stranger).toMatchObject({ gone: { squares: fakes } });
    // A board base at his move's ply: the replay agrees.
    const board = r.boards.get(r.state.boards[0]!)!;
    expect(board.bases?.at(-1)).toEqual({ ply: board.history.length, fen: board.fen });
  });

  it("a fake you take vanishes in a poof, his line picked; it costs him nothing on his meter and no block plays; the real one taken: the rest vanish at once", async () => {
    const r = await toCyclone(7);
    await r.playStep([fakeEngine()], "hisTurn");
    const c = stOf(r).cyclone!;
    await r.playBoss();
    const lost = r.boss!.powers!.lost;
    const material = r.boss!.powers!.material;
    // Your knight takes a fake (the test switch's position: every square of his queen's is one your knights reach).
    const fake = c.fakes[0]!;
    await crowdMove(r, (_f, allowed) => allowed.find((m) => m.slice(2, 4) === fake));
    expect(pieceAt(fenOf(r), fake)?.color).toBe("w");
    const poof = r.boss!.powers!.events.find((e) => e.kind === "cyclonePoof")!;
    expect(poof).toMatchObject({ square: fake, shape: "q" });
    expect(typeof poof.pick).toBe("number");
    expect(stOf(r).cyclone).toMatchObject({ real: "d8", fakes: c.fakes.filter((x) => x !== fake) });
    expect(r.boss!.powers!.material).toBe(material - 9);
    // His turn's hold: the poof's, never his block (a fake isn't a loss of his).
    expect(strangerTurnMs(r.bossView())).toBe(STRANGER_FX.cyclonePoof);
    await r.playBoss();
    r.deal();
    expect(r.boss!.powers!.lost).toBe(lost);
  });

  it("the real one taken: an ordinary capture, and the fakes left vanish at once (the start of his turn)", async () => {
    const r = await toCyclone(9);
    await r.playStep([fakeEngine()], "hisTurn");
    await r.playBoss();
    // (Which one is real is the server's state alone, so a test may make it one your knight can take: e7, f6, g5 or h4.)
    const c = stOf(r).cyclone!;
    const fake = c.fakes[0]!;
    r.state = { ...r.state, boss: { ...r.boss!, powers: { ...r.boss!.powers!, stranger: { ...stOf(r), cyclone: { ...c, real: fake, fakes: [...c.fakes.filter((x) => x !== fake), "d8"].sort() } } } } };
    const lost = r.boss!.powers!.lost;
    await crowdMove(r, (_f, allowed) => allowed.find((m) => m.slice(2, 4) === fake));
    expect(r.boss!.powers!.events.some((e) => e.kind === "cyclonePoof")).toBe(false);
    expect(r.boss!.powers!.events.find((e) => e.kind === "cycloneGone")).toMatchObject({ squares: [...c.fakes.filter((x) => x !== fake), "d8"].sort() });
    expect(stOf(r).cyclone).toBeNull();
    expect(queens(fenOf(r), "b")).toEqual([]);
    await r.playBoss();
    r.deal();
    expect(r.boss!.powers!.lost).toBe(lost + 9);
  });

  it("at most cycloneMax a battle, never while fakes stand, and never before cycloneFrom without the switch", async () => {
    const r = await toCyclone(11);
    let came = 0;
    for (let i = 0; i < 80 && !r.stageComplete() && r.boss!.crowdMoves < 30; i++) {
      if (r.bossToMove()) {
        const due = r.nextStep("hisTurn");
        if (due) {
          expect(stOf(r).cyclone ?? null).toBeNull();
          await r.playStep([fakeEngine()], "hisTurn");
          if (stOf(r).cyclone) came++;
          continue;
        }
        await r.playBoss();
        continue;
      }
      await crowdMove(r, quiet(r));
    }
    expect(came).toBe(S.cycloneMax);
    expect(stOf(r).cyclones).toBe(S.cycloneMax);
  });
});

describe("the real one's danger (cycloneExposure, cycloneHeld)", () => {
  it("what taking it would win you: its value undefended (the fakes never defend), its value less your cheapest attacker's defended", () => {
    // His queen d5, your knight c3 attacks it; his pawn e6 defends it: 9 - 3 = 6.
    expect(cycloneExposure("4k3/8/4p3/3q4/8/2N5/8/4K3 b - - 0 1", "d5", [])).toBe(6);
    // Defended only by a fake (his queen on d8 behind it): undefended, 9.
    expect(cycloneExposure("3qk3/8/8/3q4/8/2N5/8/4K3 b - - 0 1", "d5", ["d8"])).toBe(9);
    // Attacked by your queen, defended: nothing (the trade is even).
    expect(cycloneExposure("4k3/8/4p3/3q4/8/8/3Q4/4K3 b - - 0 1", "d5", [])).toBe(0);
    // Not attacked: 0. A fake blocks your rook's line to it, as on the board.
    expect(cycloneExposure("4k3/8/8/3q4/8/8/8/3RK3 b - - 0 1", "d5", [])).toBe(9);
    expect(cycloneExposure("4k3/8/8/3q4/3q4/8/8/3RK3 b - - 0 1", "d5", ["d4"])).toBe(0);
  });

  it("held: all three alike until the fakes vanish; from his turn after it landed, any in danger were it the real one may move", () => {
    // His three queens d5, a6 and h5; your knight c3 attacks d5, his pawn e6 defends it (9 - 3 = 6, past cycloneDanger).
    const fen = "4k3/8/q3p3/3q3q/8/2N5/8/4K3 b - - 0 1";
    const c = { at: 4, piece: "q", from: "d5", squares: ["d5", "a6", "h5"], real: "d5", fakes: ["a6", "h5"] };
    // The turn it landed: all three stay. From his next: d5 may move, the other two held.
    expect(cycloneHeld(c, fen, 4)).toEqual(["a6", "d5", "h5"]);
    expect(cycloneHeld(c, fen, 5)).toEqual(["a6", "h5"]);
    // Whichever is real, the same (a fake in danger may move too).
    expect(cycloneHeld({ ...c, real: "a6", fakes: ["d5", "h5"] }, fen, 5)).toEqual(["a6", "h5"]);
    // Nothing in danger: all three, through the hold and after it until they vanish; a moved real one too.
    const safe = "4k3/8/q3p3/3q3q/8/8/8/4K3 b - - 0 1";
    for (const at of [4, 4 + S.cycloneHold - 1, 4 + S.cycloneHold, 40]) expect(cycloneHeld(c, safe, at), `at ${at}`).toEqual(["a6", "d5", "h5"]);
    expect(cycloneHeld({ ...c, moved: true }, safe, 5)).toEqual(["a6", "d5", "h5"]);
    // The real one taken (your knight on d5 now) and the fakes waiting: the two.
    expect(cycloneHeld({ ...c, real: null }, "4k3/8/q3p3/3N3q/8/8/8/4K3 b - - 0 1", 5)).toEqual(["a6", "h5"]);
  });

  it("his moves never tell which one is real (B3): bossAllowed is the same with the real one on each of the three, held, in danger or with no other move", async () => {
    const r = await toCyclone(21);
    await r.playStep([fakeEngine()], "hisTurn");
    const st = stOf(r);
    const at = (fen: string, c: object, crowdMoves: number) => bossAllowed({ ...r.boss!, crowdMoves, powers: { ...r.boss!.powers!, stranger: { ...st, cyclone: c as never } } }, fen);
    const cases: [string, string[], number][] = [
      // (Held and safe; d5 in danger; nothing else can move (his king a8 boxed): the limit lifts for all three.)
      ["4k3/8/q3p3/3q3q/8/8/8/4K3 b - - 0 1", ["a6", "d5", "h5"], 5],
      ["4k3/8/q3p3/3q3q/8/2N5/8/4K3 b - - 0 1", ["a6", "d5", "h5"], 5],
      ["4k3/8/q3p3/3q3q/8/2N5/8/4K3 b - - 0 1", ["a6", "d5", "h5"], 4],
      ["k7/1R6/1K6/3q4/8/8/q7/7q b - - 0 1", ["a2", "d5", "h1"], 5],
      // (The test switch's own: his queen d8 and two of e7, f6, g5, h4, each your knights take.)
      [fenOf(r), st.cyclone!.squares, 5],
    ];
    for (const [fen, three, crowdMoves] of cases) {
      const lists = three.map((real) => at(fen, { at: 4, piece: "q", from: three[0], squares: three, real, fakes: three.filter((x) => x !== real) }, crowdMoves));
      for (const list of lists) expect(list, `${fen} at ${crowdMoves}`).toEqual(lists[0]);
    }
    // (And the case of no other move really lifts: every legal move, so null.)
    expect(at("k7/1R6/1K6/3q4/8/8/q7/7q b - - 0 1", { at: 4, piece: "q", from: "d5", squares: ["a2", "d5", "h1"], real: "d5", fakes: ["a2", "h1"] }, 5)).toBeNull();
  });

  it("the fakes vanish only into a position a game can have: never opening a king to attack (they wait)", () => {
    // His fake on e5 shields his e8 king from your e1 rook, the crowd to move: not now.
    expect(cycloneVanish("4k3/8/8/4q3/8/8/8/4RK2 w - - 0 1", ["e5"])).toBeNull();
    // Elsewhere: gone.
    expect(cycloneVanish("4k3/8/8/q7/8/8/8/3RK3 w - - 0 1", ["a5"])).toBe("4k3/8/8/8/8/8/8/3RK3 w - - 0 1");
  });
});

describe("which passive on which floor (BATTLE_TOWER.bossFloorPowers)", () => {
  it("Frostfire on 10, the Cyclone on 20 to 90 (the list's last entry repeating); outside the tower Frostfire; his ultimates by floor as their own list has them", () => {
    expect(BATTLE_TOWER.bossFloorPowers.stranger).toEqual(["frostfire", "cyclone"]);
    expect(floorPower(10, "stranger")).toBeNull();
    for (const f of [20, 30, 40, 50, 60, 70, 80, 90]) expect(floorPower(f, "stranger"), `floor ${f}`).toBe("cyclone");
    for (const f of [0, 5, 21, 100]) expect(floorPower(f, "stranger")).toBeNull();
    expect(floorPower(20, "gingerbread")).toBeNull();
    expect(floorPower(undefined, "stranger")).toBeNull();
    expect(floorUltimates(20, "stranger")).toEqual(["gravity", "soulblade"]);
    expect(floorUltimates(30, "stranger")).toEqual(["soulblade", "storm"]);
    const on = (patch: Partial<Settings>, test = "") => battle(13, test, patch).boss!.powers!.stranger?.passive ?? "frostfire";
    expect(on({ towerFloor: 10 })).toBe("frostfire");
    expect(on({ towerFloor: 20 })).toBe("cyclone");
    expect(on({ towerFloor: 30 })).toBe("cyclone");
    expect(on({})).toBe("frostfire");
    expect(on({}, "cyclone")).toBe("cyclone");
    // (`?power=frostfire` keeps Frostfire on a Cyclone floor, for its tests.)
    expect(on({ towerFloor: 20 }, "frostfire")).toBe("frostfire");
  });

  /** A floor 20 battle from the test switch's start (two of his pawns down, so copies of his queen fit) to its first Cyclone, or 12 moves. */
  async function floorCyclone(seed: number) {
    const r = battle(seed, "", { towerFloor: 20 });
    // (A fresh game has all his pawns: no copies of his queen fit until two are gone. This one starts two down, the test switch's.)
    const id = r.state.boards[0]!;
    r.boards.set(id, { ...r.boards.get(id)!, fen: CYCLONE_TEST.w, bases: [{ ply: 0, fen: CYCLONE_TEST.w }] });
    const kinds = new Set<string>();
    let first: number | null = null;
    for (let i = 0; i < 60 && !r.stageComplete() && r.boss!.crowdMoves < 12 && first === null; i++) {
      if (r.bossToMove()) {
        if (r.nextStep("hisTurn")?.kind === "cyclone") {
          await r.playStep([fakeEngine()], "hisTurn");
          if (stOf(r).cyclone) first = r.boss!.crowdMoves;
          continue;
        }
        await r.playBoss();
        continue;
      }
      r.deal();
      for (const e of r.boss!.powers!.events) kinds.add(e.kind);
      await crowdMove(r, quiet(r));
    }
    return { r, kinds, first };
  }

  it("floor 20: no Frostfire strike ever; the Cyclone from his turn after your move cycloneFrom (from a start whose count allows it)", async () => {
    const { kinds, first } = await floorCyclone(17);
    expect(kinds.has("frostfire")).toBe(false);
    expect(first).toBe(S.cycloneFrom);
  });

  it("off the test switch, the real one is the server's draw from the battle's seed, on any of the three (B2)", async () => {
    const at = new Set<number>();
    for (const seed of [17, 18, 19, 20, 21, 22, 23, 24]) {
      const { r } = await floorCyclone(seed);
      const c = stOf(r).cyclone!;
      const i = Math.min(2, Math.floor(powerRoll(r.boss!.powers!.seed, "cyclone-real", c.at) * 3));
      expect(c.real, `seed ${seed}`).toBe(c.squares[i]);
      expect(c.squares.slice(1), `seed ${seed}`).toEqual([...c.squares.slice(1)].sort());
      at.add(i);
    }
    expect(at.size).toBe(3);
  });
});

describe("solo and online agree (the host's answer, the server's check)", () => {
  it("the server's ask, the host's scores, the same three squares and the same real one as solo's own engines; an answer off its list: nothing", async () => {
    const engine = byQueen({ e7: 0.52, f6: 0.6, g5: 0.55, h4: 0.4 });
    const solo = await toCyclone(19, [engine]);
    const online = await toCyclone(19, [engine]);
    const bad = await toCyclone(19, [engine]);
    expect(fenOf(online)).toBe(fenOf(solo));
    await solo.playStep([engine], "hisTurn");
    const due = online.nextStep("hisTurn")!;
    const ask = online.stepAsk("hisTurn") as CycloneAsk;
    expect(ask).toEqual({ from: "d8", piece: "q", room: ["e7", "f6", "g5", "h4"] });
    const answer = await due.step.answer!([engine], fenOf(online), ask, due.kind);
    online.applyStep(answer, "cyclone", "hisTurn");
    expect(fenOf(online)).toBe(fenOf(solo));
    expect(stOf(online).cyclone).toEqual(stOf(solo).cyclone);
    expect(stOf(online).cyclone!.squares).toEqual(["d8", "f6", "g5"]);
    // An answer naming a square that isn't the ask's (an old tab, a cheat): nothing comes, and it may next turn.
    const before = fenOf(bad);
    bad.applyStep("d8:0.5 a1:0.9 b1:0.9", "cyclone", "hisTurn");
    expect(fenOf(bad)).toBe(before);
    expect(stOf(bad).cyclone ?? null).toBeNull();
    expect(stOf(bad).cyclones ?? 0).toBe(0);
    expect(bad.nextStep("hisTurn")).toBeNull();
  });
});
