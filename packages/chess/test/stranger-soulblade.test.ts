import { describe, expect, it } from "vitest";
import { BOSS_POWERS, floorUltimates, mulberry32, type Settings } from "@chessroyale/core";
import { MatchRunner, POWER_FX, STRANGER_FX, applyMove, hisLoss, legalMoves, pieceAt, strangerTurnMs, type EngineLike } from "../src/index.ts";
import { SOUL_SCENE, SOUL_TEST, bladeCandidates, bladeFen, bladeFrom, ultInPlay } from "../src/bosses/stranger.ts";
import { kingAttacked } from "../src/rules.ts";
import { materialOf } from "../src/bosses/base.ts";
import { KIT_OPENING, fakeEngine, kitSettings } from "./boss-kit-lib.ts";

/**
 * The Stranger's Soul Blade (Eric, Dec 13; docs/decisions/2026-12-14-stranger-soul-blade.md; bosses/stranger.ts): once a battle, at the
 * start of his turn, his bishop (before a knight) and your rook leave the board, the pair the host's engines find best for him; never a
 * pair that leaves a position a game can't have; it waits without one.
 */

const fenOf = (r: MatchRunner) => r.boards.get(r.state.boards[0]!)!.fen;
const strangerOf = (r: MatchRunner) => r.boss!.powers!.stranger ?? null;
const pairs = (fen: string, held: string[] = []) => bladeCandidates(fen, "w", held).map((c) => `${c.piece}${c.minor}-${c.rook}`);

/** An engine that scores each position by `score` (him to move); any other position by the fake engine. */
const scoring = (score: (fen: string) => { expected: number; mate?: number } | null): EngineLike => {
  const fake = fakeEngine();
  return { ...fake, topMovesAt: async (fen, n, nodes) => {
    const s = score(fen);
    return s ? [{ move: [...legalMoves(fen)].sort()[0]!, ...s }] : fake.topMovesAt!(fen, n, nodes);
  } };
};

describe("Soul Blade's pairs", () => {
  it("his bishop before his knight, each with each of your rooks; castling rights go with a corner rook", () => {
    const fen = "4k3/8/2n1b3/8/8/8/8/R3K2R b KQ - 0 1";
    const list = bladeCandidates(fen, "w");
    expect(list.map((c) => c.piece)).toEqual(["b", "b"]);
    expect(list.map((c) => c.rook).sort()).toEqual(["a1", "h1"]);
    for (const c of list) {
      expect(pieceAt(c.fen, c.minor)).toBeNull();
      expect(pieceAt(c.fen, c.rook)).toBeNull();
      expect(pieceAt(c.fen, "c6")).toMatchObject({ type: "n", color: "b" });
      expect(c.fen.split(" ")[1]).toBe("b");
      expect(c.fen.split(" ")[2]).toBe(c.rook === "a1" ? "K" : "Q");
      expect(materialOf(fen, "b") - materialOf(c.fen, "b")).toBe(3);
      expect(materialOf(fen, "w") - materialOf(c.fen, "w")).toBe(5);
    }
    // (The same list every time, on every device.)
    expect(bladeCandidates(fen, "w")).toEqual(list);
  });

  it("a knight only when no bishop pair fits: his bishop pinned to his king by your queen", () => {
    const list = bladeCandidates("1n2k3/4b3/8/8/8/4Q3/8/R3R1K1 b - - 0 1", "w");
    expect(list.map((c) => c.piece)).toEqual(["n", "n"]);
    expect(list.map((c) => c.rook).sort()).toEqual(["a1", "e1"]);
  });

  it("never a pair that exposes his king, nor one that opens your king to his capture", () => {
    // His bishop e7 shields his king from your e1 rook: only with that rook.
    expect(pairs("4k3/4b3/8/8/8/8/8/R3R1K1 b - - 0 1")).toEqual(["be7-e1"]);
    // Your e2 rook shields your king from his e8 rook: never that one.
    expect(pairs("k1b1r3/8/8/8/8/8/4R3/4K2R b K - 0 1")).toEqual(["bc8-h1"]);
    for (const c of bladeCandidates("k1b1r3/8/8/8/8/8/4R3/4K2R b K - 0 1", "w")) expect(kingAttacked(c.fen, "w") || kingAttacked(c.fen, "b")).toBe(false);
  });

  it("never a promotion handed to him, never a dead draw, never while his king is in check", () => {
    // Your b1 rook blocks his b2 pawn: never that one.
    expect(pairs("4k3/8/4b3/8/8/8/1p6/1R2K2R b K - 0 1")).toEqual(["be6-h1"]);
    // His last piece for your last: king against king.
    expect(bladeFen("4k3/8/4b3/8/8/8/8/R3K3 b Q - 0 1", "e6", "a1")).toBeNull();
    expect(pairs("4k3/8/4b3/8/8/8/8/R3K3 b Q - 0 1")).toEqual([]);
    // In check from your e1 rook.
    expect(pairs("4k3/8/2n2b2/8/8/8/8/4RK1R b - - 0 1")).toEqual([]);
  });

  it("it waits: no bishop or knight of his, no rook of yours, or the pieces the held pieces' rule (or his Cyclone) keeps", () => {
    expect(pairs("4k3/8/8/8/8/8/8/R3K3 b Q - 0 1")).toEqual([]);
    expect(pairs("4k3/8/2n1b3/8/8/8/8/4K3 b - - 0 1")).toEqual([]);
    expect(pairs("4k3/8/2n1b3/8/8/8/8/R3K2R b KQ - 0 1", ["e6"]).sort()).toEqual(["nc6-a1", "nc6-h1"]);
    expect(pairs("4k3/8/2n1b3/8/8/8/8/R3K2R b KQ - 0 1", ["a1", "h1"])).toEqual([]);
  });

  it("the fallback's order: his piece with the fewest moves first, then your rook that reaches the most", () => {
    // His bishops: a8 boxed in by its own pawn (one move: none), f5 free. Your rooks: a1 (blocked by its pawn) and d4 (open).
    const fen = "b3k3/1p6/8/5b2/3R4/8/P7/R3K3 b Q - 0 1";
    const list = bladeCandidates(fen, "w");
    expect(list[0]).toMatchObject({ minor: "a8", rook: "d4" });
    expect(list.map((c) => c.minor)).toEqual(["a8", "a8", "f5", "f5"]);
  });
});

describe("Soul Blade's pick", () => {
  it("the pair best for him; a forced mate for him first; no engine, null", async () => {
    const list = bladeCandidates("4k3/8/2n1b3/8/8/8/8/R3K2R b KQ - 0 1", "w").map((c) => c.fen);
    expect(list.length).toBe(2);
    const [a, b] = list as [string, string];
    expect(await bladeFrom([scoring((f) => (f === a ? { expected: 0.6 } : f === b ? { expected: 0.7 } : null))], list)).toBe(b);
    expect(await bladeFrom([scoring((f) => (f === a ? { expected: 0.9 } : f === b ? { expected: 0.2 } : null))], list)).toBe(a);
    expect(await bladeFrom([scoring((f) => (f === a ? { expected: 0.99 } : f === b ? { expected: 0.5, mate: 4 } : null))], list)).toBe(b);
    expect(await bladeFrom([], list)).toBeNull();
    expect(await bladeFrom([fakeEngine()], [])).toBeNull();
  });
});

describe("Soul Blade in a battle (?power=soulblade)", () => {
  /** Plays a `?power=soulblade` battle to the step: his turn after the crowd's 2nd move. */
  async function toBlade(seed: number, patch: Partial<Settings> = {}, test = "soulblade", engine: EngineLike = fakeEngine()) {
    const settings = kitSettings({ boss: "stranger", test, maxMoves: 60 }, patch);
    const r = new MatchRunner({ settings: { ...settings, bossUnfinished: true }, rng: mulberry32(seed), engines: [engine], library: [KIT_OPENING], entrants: [{ id: "h0", name: "H", isBot: false }], raidSide: "w" });
    for (let i = 0; i < 20 && !r.nextStep("hisTurn"); i++) {
      if (r.bossToMove()) await r.playBoss();
      else {
        if (!test && r.boss!.crowdMoves === 1) expect(r.triggerUltimate()).toBe(true);
        r.deal();
        const allowed = r.crowdAllowed() ?? legalMoves(fenOf(r));
        await r.score(new Map([["h0", { move: [...allowed].sort()[0]!, thinkMs: 1000 }]]));
      }
    }
    return { r, engine };
  }

  it("warned on your 2nd turn, it comes at the start of his turn after your move: both pieces gone, his move next, once a battle", async () => {
    const { r, engine } = await toBlade(3);
    expect(strangerOf(r)!.ult).toBe("soulblade");
    expect(r.boss!.crowdMoves).toBe(2);
    expect(r.boss!.powers!.warnAt).toBe(2);
    expect(r.nextStep("hisTurn")!.kind).toBe("soulblade");
    const before = fenOf(r);
    const list = bladeCandidates(before, "w");
    expect(list.length).toBeGreaterThan(0);
    // (From the test switch's start: his bishops, never a knight.)
    expect(new Set(list.map((c) => c.piece))).toEqual(new Set(["b"]));
    const material = r.boss!.powers!.material;
    const done = await r.playStep([engine], "hisTurn");
    const blade = strangerOf(r)!.blade!;
    expect(done!.result).toEqual(blade);
    expect(blade).toMatchObject({ at: 2, before, piece: "b" });
    expect(pieceAt(before, blade.minor)).toMatchObject({ type: "b", color: "b" });
    expect(pieceAt(before, blade.rook)).toMatchObject({ type: "r", color: "w" });
    const board = r.boards.get(r.state.boards[0]!)!;
    expect(pieceAt(board.fen, blade.minor)).toBeNull();
    expect(pieceAt(board.fen, blade.rook)).toBeNull();
    expect(board.bases?.at(-1)).toEqual({ ply: board.history.length, fen: board.fen });
    expect(r.bossToMove()).toBe(true);
    const ev = r.boss!.powers!.events.find((e) => e.kind === "soulblade")!;
    expect(ev).toMatchObject({ square: blade.minor, shape: "b", squares: [blade.minor, blade.rook] });
    expect(r.boss!.powers!.ults).toBe(1);
    // (His material no longer counts his piece: no rage from it, no block for it. The crowd's move took nothing of his.)
    expect(r.boss!.powers!.material).toBe(material - 3);
    expect(hisLoss(board, "w")).toBe(0);
    expect(strangerTurnMs(r.bossView())).toBe(0);
    expect(r.nextStep("hisTurn")).toBeNull();
    // The rest of the battle: no second Soul Blade, no storm, the trigger refuses.
    const kinds = new Set<string>();
    for (let i = 0; i < 40 && !r.stageComplete() && r.boss!.crowdMoves < 12; i++) {
      if (r.bossToMove()) {
        expect(r.nextStep("hisTurn")).toBeNull();
        await r.playBoss();
        continue;
      }
      r.deal();
      for (const e of r.boss!.powers!.events.filter((x) => x.turn === r.boss!.crowdMoves + 1)) kinds.add(e.kind);
      expect(r.triggerUltimate()).toBe(false);
      const allowed = r.crowdAllowed() ?? legalMoves(fenOf(r));
      await r.score(new Map([["h0", { move: [...allowed].sort()[0]!, thinkMs: 1000 }]]));
    }
    for (const k of ["storm", "stormIce", "stormFire", "soulblade", "gravity", "warn"]) expect(kinds.has(k), k).toBe(false);
    expect(STRANGER_FX.soulblade).toBe(SOUL_SCENE.ms);
    expect(POWER_FX.soulblade).toBe(SOUL_SCENE.ms);
  });

  it("solo and online agree; the server lands only a pair on its own list, anything else the first on it", async () => {
    const solo = await toBlade(5);
    const online = await toBlade(5);
    const bad = await toBlade(5);
    expect(fenOf(online.r)).toBe(fenOf(solo.r));
    await solo.r.playStep([solo.engine], "hisTurn");
    const due = online.r.nextStep("hisTurn")!;
    const ask = online.r.stepAsk("hisTurn") as { candidates: string[] };
    const fen = fenOf(online.r);
    expect(ask.candidates).toEqual(bladeCandidates(fen, "w").map((c) => c.fen));
    const answer = await due.step.answer!([online.engine], fen, ask, due.kind);
    expect(ask.candidates).toContain(answer);
    online.r.applyStep(answer, "soulblade", "hisTurn");
    expect(fenOf(online.r)).toBe(fenOf(solo.r));
    expect(strangerOf(online.r)!.blade).toEqual(strangerOf(solo.r)!.blade);
    // Off the list (an old tab, a cheat: his queen and your king's rook): the first pair on the list lands instead.
    const first = bladeCandidates(fenOf(bad.r), "w")[0]!;
    bad.r.applyStep(fen.replace("rnbqkbnr", "rnb1kbnr"), "soulblade", "hisTurn");
    expect(fenOf(bad.r)).toBe(first.fen);
    expect(strangerOf(bad.r)!.blade).toMatchObject({ minor: first.minor, rook: first.rook });
    // No answer at all (no engine anywhere): the same.
    const none = await toBlade(5);
    none.r.applyStep(null, "soulblade", "hisTurn");
    expect(fenOf(none.r)).toBe(first.fen);
  });

  it("it waits while no pair fits, the warning kept, and comes once one does", async () => {
    const { r } = await toBlade(7);
    const board = r.boards.get(r.state.boards[0]!)!;
    const real = board.fen;
    // (The same position with your rooks gone: nothing to take.)
    const bare = real.replace(/R/g, "1").split(" ");
    bare[0] = bare[0]!.split("/").map((row) => row.replace(/\d+/g, (d) => String([...d].reduce((n, x) => n + Number(x), 0)))).join("/");
    bare[2] = bare[2]!.replace(/[KQ]/g, "") || "-";
    r.boards.set(board.id, { ...board, fen: bare.join(" ") });
    expect(r.nextStep("hisTurn")).toBeNull();
    expect(r.boss!.powers!.warnAt).toBe(2);
    r.boards.set(board.id, { ...board, fen: real });
    expect(r.nextStep("hisTurn")!.kind).toBe("soulblade");
  });

  it("the test switch's start: his bishops in the middle of the board; whatever you and he play first, a pair is there for your 2nd turn's warning", () => {
    for (const side of ["w", "b"] as const) {
      const fen = SOUL_TEST[side];
      const his = side === "w" ? "b" : "w";
      expect(fen.split(" ")[1]).toBe(side);
      // (His bishops off his back rank, both sides' rooks home.)
      const bishops = [..."abcdefgh"].flatMap((f) => [1, 2, 3, 4, 5, 6, 7, 8].map((r) => `${f}${r}`)).filter((sq) => pieceAt(fen, sq)?.type === "b" && pieceAt(fen, sq)?.color === his);
      expect(bishops.length).toBe(2);
      for (const sq of bishops) expect(["1", "8"]).not.toContain(sq[1]);
      let n = 0;
      for (const first of legalMoves(fen)) {
        const a = applyMove(fen, first);
        for (const reply of legalMoves(a)) {
          const b = applyMove(a, reply);
          const place = b.split(" ")[0]!;
          expect((side === "w" ? /R/ : /r/).test(place), `${first} ${reply}`).toBe(true);
          expect(his === "b" ? /[bn]/.test(place) : /[BN]/.test(place), `${first} ${reply}`).toBe(true);
          n++;
        }
      }
      expect(n).toBeGreaterThan(500);
    }
  });

  it("which battles bring it: the test switch alone; every floor of his from 20, after Gravity Well on 20 and first from 30; outside the tower never", () => {
    const ultOn = (patch: Partial<Settings>, test = "") => {
      const r = new MatchRunner({ settings: { ...kitSettings({ boss: "stranger", test, maxMoves: 60 }, patch), bossUnfinished: true }, rng: mulberry32(9), engines: [fakeEngine()], library: [KIT_OPENING], entrants: [{ id: "h0", name: "H", isBot: false }], raidSide: "w" });
      return { now: ultInPlay(r.boss!.powers), order: strangerOf(r)?.ultOrder ?? null };
    };
    expect(ultOn({}, "soulblade")).toEqual({ now: "soulblade", order: null });
    expect(ultOn({})).toEqual({ now: "storm", order: null });
    expect(floorUltimates(10, "stranger")).not.toContain("soulblade");
    for (const f of [20, 30, 40, 50, 60, 70, 80, 90]) expect(floorUltimates(f, "stranger"), `floor ${f}`).toContain("soulblade");
    expect(ultOn({ towerFloor: 10 })).toEqual({ now: "storm", order: null });
    expect(ultOn({ towerFloor: 20 })).toEqual({ now: "gravity", order: ["gravity", "soulblade"] });
    expect(ultOn({ towerFloor: 30 })).toEqual({ now: "soulblade", order: ["soulblade", "storm"] });
    expect(BOSS_POWERS.stranger.bladeMax).toBe(1);
  });
});
