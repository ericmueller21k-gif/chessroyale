import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, RAID_SETTINGS, bannerPlusMs, championDown, countedOf, lastStandBar, lastStandDue, mulberry32, soloPartySettings, type DiceMoveId, type Settings, type TowerItemPlay } from "@chessroyale/core";
import { LAST_STAND, lastStandMs, MatchRunner, blunderCost, fenAfter, lastStandHits, legalMoves, sanLineToUci, toSan, type EngineLike, type Opening, type UciEngine } from "../src/index.ts";
import { createNodeEngine } from "../src/node.ts";

/** A raid from the Ruy Lopez, 10 plies in, White (the crowd) to move. */
const RUY = sanLineToUci(["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6", "O-O", "Be7"]);
const opening = (moves: string[]): Opening => ({ id: "o", eco: "", name: "Test", family: "Test", unusual: false, moves, namedPlies: moves.length, expected: { [moves.length]: 0.52 } });

const hash = (s: string) => {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0) / 4294967296;
};

/**
 * A scripted judge: in every position the crowd's `best` move is worth `bestExpected`, the `blunder` (when legal)
 * `blunderExpected`, and every other move a little less than the best. The blunder's line can carry the boss's
 * best reply and a mate (from the mover's side), as a real search's does.
 */
function judge(script: { best?: string; bestExpected: number; blunder: string; blunderExpected: number; reply?: string; mate?: number }): EngineLike {
  const exp = (fen: string, move: string) =>
    move === script.blunder ? script.blunderExpected : move === script.best ? script.bestExpected : script.bestExpected - 0.02 - 0.05 * hash(fen + move);
  const line = (fen: string, move: string, expected = exp(fen, move)) => ({
    move,
    expected,
    ...(move === script.blunder && script.reply ? { reply: script.reply } : {}),
    ...(move === script.blunder && script.mate !== undefined ? { mate: script.mate } : {}),
  });
  return {
    async topMoves(fen, n) {
      const legal = legalMoves(fen);
      const best = script.best && legal.includes(script.best) ? script.best : null;
      return legal
        .map((move) => line(fen, move, best || move !== legal[0] ? exp(fen, move) : script.bestExpected))
        .sort((a, b) => b.expected - a.expected)
        .slice(0, n);
    },
    async scoreMoves(fen, moves) {
      return moves.map((move) => line(fen, move));
    },
  };
}

/**
 * Solo boss raid (just you), the God King with all his charges unless told otherwise. These tests are about the save
 * itself, from the battle's first move: the first-five-moves rule (lastStandFromMove) is off here unless patched in, and
 * has its own tests below ("not on the crowd's first five moves").
 */
function raid(engine: EngineLike, patch: Partial<Settings> = {}, players = 1, side?: "w") {
  // (Grex: the boss this seed met before Big Boy joined the draw.)
  const settings = { ...DEFAULT_SETTINGS, ...RAID_SETTINGS, raidOpening: true, bossFixedElo: 2000, bossId: "grex", lastStandFromMove: 0, ...patch } as Settings;
  return new MatchRunner({
    settings,
    rng: mulberry32(5),
    engines: [engine],
    library: [opening(RUY)],
    ...(side ? { raidSide: side } : {}),
    entrants: Array.from({ length: players }, (_, i) => ({ id: `h${i}`, name: `H${i}`, isBot: false })),
  });
}

const BLUNDER = "f3g5"; // Ng5?: hangs the knight to the queen on d8 in the Ruy Lopez position
const pick = (move: string | null) => new Map([["h0", { move, thinkMs: 1000 }]]);

describe("the God King's Last Stand: the rule", () => {
  it("the bar starts at lastStandLoss (higher while he has charges) and falls to the floor over lastStandDecayMoves", () => {
    // (The bar from the first move: the first-five-moves rule off, its own test below.)
    const s = { ...DEFAULT_SETTINGS, lastStandLoss: 30, lastStandChargedExtra: 5, lastStandLossFloor: 14, lastStandDecayMoves: 20, lastStandFromMove: 0 };
    expect(lastStandBar(0.55, 0, 0, s)).toBe(30);
    expect(lastStandBar(0.55, 0, 3, s)).toBe(35);
    expect(lastStandBar(0.55, 10, 0, s)).toBe(22);
    expect(lastStandBar(0.55, 20, 0, s)).toBe(14);
    expect(lastStandBar(0.55, 45, 0, s)).toBe(14);
    expect(lastStandBar(0.55, 45, 1, s)).toBe(19);
    expect(lastStandDue(30, 0.4, 0, 0, s)).toBe(true);
    expect(lastStandDue(29.9, 0.6, 0, 0, s)).toBe(false);
  });

  it("Eric's option 3 (Oct 10): lost only under 20%, and under 40% the bar is half the chances left (all in settings)", () => {
    const s = DEFAULT_SETTINGS;
    expect(s).toMatchObject({ lastStandFrom: 20, lastStandShareBelow: 40, lastStandShare: 0.5 });
    // From 40% up, the plain bar, as before (35 on move 1 with charges).
    expect(lastStandBar(0.4, 0, 3, s)).toBe(35);
    expect(lastStandBar(0.8, 0, 3, s)).toBe(35);
    // Under 40%, half of what's left, when that's lower than the plain bar.
    expect(lastStandBar(0.39, 0, 3, s)).toBeCloseTo(19.5, 9);
    expect(lastStandBar(0.25, 0, 3, s)).toBeCloseTo(12.5, 9);
    expect(lastStandBar(0.2, 0, 0, s)).toBeCloseTo(10, 9);
    // Late in a long battle with no charges the plain bar (13) can be the lower: it stands.
    expect(lastStandBar(0.39, s.lastStandDecayMoves, 0, s)).toBe(s.lastStandLossFloor);
    // (On the crowd's 6th move, 5 played: the first he can save since Eric, Nov 2.)
    // A big blunder at 25% (to 5%: 20 points, 80% of what was left) calls for him; a 10-point slip there doesn't.
    expect(lastStandDue(20, 0.25, 5, 3, s)).toBe(true);
    expect(lastStandDue(10, 0.25, 5, 3, s)).toBe(false);
    // Eric's game 1 as PR #129 replayed it: from 19%, the hung queen (9 points). Under 20% is lost: never.
    expect(lastStandDue(19, 0.19, 5, 3, s)).toBe(false);
    expect(lastStandDue(10, 0.2, 5, 3, s)).toBe(true);
    // Eric's game 2: the queen hung on move 1, from 72% to 0. Since Nov 2 that move stands (the first five moves are
    // the crowd's own); the same blunder on move 6 is far over the plain bar.
    expect(lastStandDue(72, 0.72, 0, 3, s)).toBe(false);
    expect(lastStandDue(72, 0.72, 5, 3, s)).toBe(true);
    // The engine's judgment, not the material: a sacrifice it likes gives nothing away, in any position.
    expect(lastStandDue(0, 0.6, 5, 3, s)).toBe(false);
    expect(lastStandDue(6, 0.6, 30, 0, s)).toBe(false);
    expect(lastStandDue(0, 0.3, 5, 3, s)).toBe(false);
    expect(lastStandDue(5, 0.3, 30, 0, s)).toBe(false);
  });

  it("not on the crowd's first five moves of the battle (Eric, Nov 2): the 5th never, the 6th as before", () => {
    const s = DEFAULT_SETTINGS;
    expect(s.lastStandFromMove).toBe(5);
    // `crowdMoves` is the crowd's moves already played in the battle: the move judged is the crowdMoves + 1th. A lost
    // queen from a winning position, the biggest disaster there is, on the 1st to 5th move: never.
    for (let played = 0; played < 5; played++) expect(lastStandDue(99, 0.99, played, 3, s), `move ${played + 1}`).toBe(false);
    // The 6th: the save as before, with its usual bar (the bar's fall still counts from the battle's first move).
    expect(lastStandDue(99, 0.99, 5, 3, s)).toBe(true);
    expect(lastStandDue(lastStandBar(0.55, 5, 3, s), 0.55, 5, 3, s)).toBe(true);
    expect(lastStandDue(lastStandBar(0.55, 5, 3, s) - 0.1, 0.55, 5, 3, s)).toBe(false);
    // Off with 0: from the first move, as before Nov 2.
    expect(lastStandDue(99, 0.99, 0, 3, { ...s, lastStandFromMove: 0 })).toBe(true);
  });

  it("a disaster: the move is taken back, the scores stand, he falls (his charges go), and the crowd picks again without it", async () => {
    const runner = raid(judge({ bestExpected: 0.55, blunder: BLUNDER, blunderExpected: 0.08 }));
    const before = runner.boards.get(0)!.fen;
    expect(runner.boss!.kingCharges).toBe(3);
    runner.deal();
    const r = await runner.score(pick(BLUNDER));
    const b = r.boards[0]!;
    expect(b.result.playedMove).toBe(BLUNDER);
    expect(b.lastStand).toEqual({ move: BLUNDER, loss: 47, bar: 35, before: 0.55, after: 0.08 });
    // Taken back: the board is as it was, the crowd still to move, and it's still crowd move 1.
    expect(runner.boards.get(0)!.fen).toBe(before);
    expect(runner.bossToMove()).toBe(false);
    expect(runner.boss!.crowdMoves).toBe(0);
    // His charges are gone with him; he has fallen.
    expect(runner.boss!.kingCharges).toBe(0);
    expect(runner.boss!.lastStand).toEqual({ atMove: 1, move: BLUNDER, loss: 47, bar: 35, charges: 3, fen: before, bestMove: b.bestMove, before: 0.55, after: 0.08 });
    expect(runner.bossView()!.barred).toBe(BLUNDER);
    // The scores stand: the raw loss is on your record (ratings), and the boss's strikes weigh it as it counted (after
    // the opening allowance: a raid starts at move 6; docs/decisions/2026-10-15-opening-allowance-and-ties.md).
    expect(runner.player("h0").lossesByStage.flat()).toEqual([47]);
    expect(runner.player("h0").finalLosses).toEqual([countedOf(b.result.players[0]!)]);
    // The re-pick: an ordinary scored round, with the blunder off the table.
    runner.deal();
    const again = await runner.score(pick("d2d3"));
    expect(again.boards[0]!.lastStand).toBeUndefined();
    expect(again.boards[0]!.result.playedMove).toBe("d2d3");
    expect(runner.boss!.barred).toBeUndefined();
    expect(runner.boss!.crowdMoves).toBe(1);
    expect(runner.bossToMove()).toBe(true);
  });

  it("scores are the same with or without the Last Stand", async () => {
    const engine = judge({ bestExpected: 0.55, blunder: BLUNDER, blunderExpected: 0.08 });
    const players = ["h0", "h1", "h2"];
    const picks = new Map(players.map((id, i) => [id, { move: i < 2 ? BLUNDER : "d2d4", thinkMs: 1000 }]));
    const a = raid(engine, {}, 3);
    const b = raid(engine, { lastStandFrom: 999 }, 3);
    a.deal();
    b.deal();
    const ra = await a.score(picks);
    const rb = await b.score(picks);
    expect(ra.boards[0]!.lastStand).toBeDefined();
    expect(rb.boards[0]!.lastStand).toBeUndefined();
    expect(ra.boards[0]!.result.players).toEqual(rb.boards[0]!.result.players);
    expect(a.leaderboard().map((s) => [s.id, s.points])).toEqual(b.leaderboard().map((s) => [s.id, s.points]));
  });

  it("not when the crowd was already lost, nor for a mistake under the bar", async () => {
    const lost = raid(judge({ bestExpected: 0.19, blunder: BLUNDER, blunderExpected: 0.0 }));
    lost.deal();
    expect((await lost.score(pick(BLUNDER))).boards[0]!.lastStand).toBeUndefined();
    expect(lost.bossToMove()).toBe(true);
    // 32 points at move 1: over the plain bar (30) but under the bar while he holds charges (35).
    const small = raid(judge({ bestExpected: 0.55, blunder: BLUNDER, blunderExpected: 0.23 }));
    small.deal();
    expect((await small.score(pick(BLUNDER))).boards[0]!.lastStand).toBeUndefined();
    // With no charges left, the plain bar: the same mistake calls for him.
    const spent = raid(judge({ bestExpected: 0.55, blunder: BLUNDER, blunderExpected: 0.23 }));
    spent.state = { ...spent.state, boss: { ...spent.state.boss!, kingCharges: 0 } };
    spent.deal();
    expect((await spent.score(pick(BLUNDER))).boards[0]!.lastStand).toMatchObject({ loss: 32, bar: 30 });
  });

  it("in a weak position (20-40%), a move that throws away half the chances left calls for him; a smaller slip doesn't", async () => {
    // At 25%, Ng5?? leaves the knight to the queen: 25% to 5%, 20 points, far under the plain bar (35) but over half
    // of what was left (12.5).
    const weak = raid(judge({ bestExpected: 0.25, blunder: BLUNDER, blunderExpected: 0.05 }));
    const before = weak.boards.get(0)!.fen;
    weak.deal();
    const r = await weak.score(pick(BLUNDER));
    expect(r.boards[0]!.lastStand).toEqual({ move: BLUNDER, loss: 20, bar: 12.5, before: 0.25, after: 0.05 });
    expect(weak.boards.get(0)!.fen).toBe(before);
    expect(weak.boss!.lastStand).toMatchObject({ atMove: 1, charges: 3, bar: 12.5 });
    // 10 points from 25% (40% of what was left): played.
    const slip = raid(judge({ bestExpected: 0.25, blunder: BLUNDER, blunderExpected: 0.15 }));
    slip.deal();
    expect((await slip.score(pick(BLUNDER))).boards[0]!.lastStand).toBeUndefined();
    expect(slip.bossToMove()).toBe(true);
  });

  it("a sacrifice the engine likes never calls for him: in a healthy position, or in a weak one", async () => {
    // Ng5 gives up the knight, but this judge rates it the best move (as a sound sacrifice is): nothing given away.
    for (const bestExpected of [0.62, 0.3]) {
      const sac = raid(judge({ best: BLUNDER, bestExpected, blunder: BLUNDER, blunderExpected: bestExpected }));
      sac.deal();
      const r = await sac.score(pick(BLUNDER));
      expect(r.boards[0]!.bestMove).toBe(BLUNDER);
      expect(r.boards[0]!.lastStand).toBeUndefined();
      expect(sac.bossToMove()).toBe(true);
    }
    // A speculative one the engine thinks a little worse (6 points, from 62%): still the crowd's to play.
    const speculative = raid(judge({ bestExpected: 0.62, blunder: BLUNDER, blunderExpected: 0.56 }));
    speculative.deal();
    expect((await speculative.score(pick(BLUNDER))).boards[0]!.lastStand).toBeUndefined();
  });

  it("the bar falls the longer the battle goes without one: a smaller mistake is enough later on", async () => {
    // 20 points: nothing on move 1, but after enough quiet crowd moves (the floor is under 20), he steps in.
    const engine = judge({ bestExpected: 0.55, blunder: BLUNDER, blunderExpected: 0.35 });
    const early = raid(engine);
    early.deal();
    expect((await early.score(pick(BLUNDER))).boards[0]!.lastStand).toBeUndefined();
    const late = raid(engine);
    late.state = { ...late.state, boss: { ...late.state.boss!, crowdMoves: late.settings.lastStandDecayMoves } };
    late.deal();
    const r = await late.score(pick(BLUNDER));
    expect(r.boards[0]!.lastStand).toMatchObject({ loss: 20, bar: late.settings.lastStandLossFloor + late.settings.lastStandChargedExtra });
  });

  it("the first five moves in a match (Eric, Nov 2): the battle's 5th move stands, its 6th is saved; the test switch still forces him", async () => {
    const engine = judge({ bestExpected: 0.55, blunder: BLUNDER, blunderExpected: 0.05 });
    const on = { lastStandFromMove: DEFAULT_SETTINGS.lastStandFromMove };
    // The battle's 1st move, though the game is at move 6 (the raid starts 10 plies into the Ruy Lopez): the moves
    // count from the battle's start, whatever the opening. The blunder is played.
    const first = raid(engine, on);
    expect(first.boards.get(0)!.fen.endsWith(" 6")).toBe(true);
    first.deal();
    expect((await first.score(pick(BLUNDER))).boards[0]!.lastStand).toBeUndefined();
    expect(first.bossToMove()).toBe(true);
    // The 5th (4 played): played too.
    const fifth = raid(engine, on);
    fifth.state = { ...fifth.state, boss: { ...fifth.state.boss!, crowdMoves: 4 } };
    const fen = fifth.boards.get(0)!.fen;
    fifth.deal();
    expect((await fifth.score(pick(BLUNDER))).boards[0]!.lastStand).toBeUndefined();
    expect(fifth.boards.get(0)!.fen).not.toBe(fen);
    expect(fifth.boss!.crowdMoves).toBe(5);
    expect(fifth.boss!.lastStand).toBeUndefined();
    // The 6th (5 played): he saves it, as before.
    const sixth = raid(engine, on);
    sixth.state = { ...sixth.state, boss: { ...sixth.state.boss!, crowdMoves: 5 } };
    sixth.deal();
    const r = await sixth.score(pick(BLUNDER));
    expect(r.boards[0]!.lastStand).toMatchObject({ move: BLUNDER, loss: 50 });
    expect(sixth.boss!.lastStand).toMatchObject({ atMove: 6 });
    expect(sixth.boards.get(0)!.fen).toBe(fen);
    // The test switch (?laststand=1) still calls him on the battle's 1st move.
    const forced = raid(engine, on);
    forced.forceLastStand = true;
    forced.deal();
    expect((await forced.score(pick(BLUNDER))).boards[0]!.lastStand?.move).toBe(BLUNDER);
    expect(forced.boss!.lastStand).toMatchObject({ atMove: 1 });
  });

  it("once per game; never when the God King plays the move himself", async () => {
    const engine = judge({ bestExpected: 0.55, blunder: BLUNDER, blunderExpected: 0.05 });
    const runner = raid(engine);
    runner.deal();
    runner.kingCallers.add("h0");
    const k = await runner.score(pick(null));
    expect(k.boards[0]!.king).toBe(true);
    expect(k.boards[0]!.lastStand).toBeUndefined();
    await runner.playBoss();
    // (On a plain board: Grex's first fire tile, lit as crowd move 2 begins, is put out. The Last Stand sits out on a
    // board a boss has changed: king-save-altered.test.ts.)
    expect(runner.boss!.powers!.fire?.length).toBe(1);
    runner.state = { ...runner.state, boss: { ...runner.boss!, powers: { ...runner.boss!.powers!, fire: [] } } };
    // Now the disaster: he takes it.
    runner.deal();
    expect((await runner.score(pick(BLUNDER))).boards[0]!.lastStand).toBeDefined();
    runner.deal();
    await runner.score(pick(legalMoves(runner.boards.get(0)!.fen).find((m) => m !== BLUNDER)!));
    // He has fallen: the next disaster is played.
    while (runner.bossToMove()) await runner.playBoss();
    const fen = runner.boards.get(0)!.fen;
    const worst = (await engine.topMoves(fen, 99)).at(-1)!.move;
    runner.deal();
    const r = await runner.score(pick(worst));
    expect(r.boards[0]!.lastStand).toBeUndefined();
    expect(runner.boards.get(0)!.fen).not.toBe(fen);
  });

  it("the re-pick: bots never pick the barred move, it isn't the best, and the boss's strike waits for it", async () => {
    // Ten players (the 50 v 50 final's size): two humans, eight bots; the blunder forced by the test switch.
    const settings = { ...DEFAULT_SETTINGS, ...RAID_SETTINGS, raidOpening: true, bossFixedElo: 2000, minSurvivors: 1 } as Settings;
    const engine = judge({ best: "d2d4", bestExpected: 0.55, blunder: "d2d4", blunderExpected: 0.55 });
    const runner = new MatchRunner({
      settings,
      rng: mulberry32(9),
      engines: [engine],
      library: [opening(RUY)],
      entrants: [
        { id: "h0", name: "H0", isBot: false },
        { id: "h1", name: "H1", isBot: false },
        ...Array.from({ length: 8 }, (_, i) => ({ id: `b${i}`, name: `B${i}`, isBot: true, skill: 0.1 })),
      ],
    });
    runner.state = { ...runner.state, boss: { ...runner.state.boss!, minSurvivors: 1, sinceKill: 2 } };
    runner.forceLastStand = true;
    runner.deal();
    const r = await runner.score(new Map([["h0", { move: "d2d4", thinkMs: 1000 }], ["h1", { move: "d2d4", thinkMs: 1000 }]]));
    expect(r.boards[0]!.lastStand?.move).toBe("d2d4");
    // The strike was due after this round, but waits for the re-pick.
    expect(runner.bossKillDue()).toBe(false);
    runner.deal();
    expect(Object.values(runner.botPicksFor(0, [...runner.groups.values()][0]!, await engine.topMoves(runner.boards.get(0)!.fen, 8)))).not.toContain("d2d4");
    const again = await runner.score(new Map([["h0", { move: "d2d4", thinkMs: 1000 }], ["h1", { move: "c2c3", thinkMs: 1000 }]]));
    const b = again.boards[0]!;
    // The barred move isn't the best on offer any more; a pick of it counts as no move.
    expect(b.bestMove).not.toBe("d2d4");
    expect(b.result.playedMove).not.toBe("d2d4");
    expect(b.result.players.find((p) => p.playerId === "h0")!.move).toBeNull();
    expect(runner.bossKillDue()).toBe(true);
  });

  it("solo's party (Dec 30): his charges go to you, never to your bots, so a bot's arrow never shows a power-up's best move, only its own pick, the one scored", async () => {
    const base = { ...DEFAULT_SETTINGS, ...RAID_SETTINGS, raidOpening: true, bossFixedElo: 2000 } as Settings;
    const team = [{ name: "Bea", rating: 600 }, { name: "Cal", rating: 600 }];
    // (Every other move is far below d2d4: the turn a bot holding a power-up would spend it on. As a raid's bot does: below.)
    for (const party of [true, false]) {
      const settings = { ...base, ...(party ? soloPartySettings(team, base) : {}) } as Settings;
      const engine = judge({ best: "d2d4", bestExpected: 0.55, blunder: "c2c3", blunderExpected: 0.05 });
      const entrants = [{ id: "you", name: "You", isBot: false }, ...["bot0", "bot1"].map((id) => ({ id, name: id, isBot: true, skill: 0.1 }))];
      const runner = new MatchRunner({ settings, rng: mulberry32(9), engines: [engine], library: [opening(RUY)], entrants });
      runner.forceLastStand = true;
      runner.deal();
      const stand = await runner.score(new Map([["you", { move: "c2c3", thinkMs: 1000 }]]));
      expect(stand.boards[0]!.lastStand).toBeTruthy();
      const left = (id: string) => runner.state.players.find((p) => p.id === id)!.powerUps;
      expect(left("you")).toBeGreaterThan(0);
      for (const id of ["bot0", "bot1"]) expect(left(id)).toBe(party ? 0 : left("you"));
      // What's shown before you move (the plan) is what's scored.
      runner.deal();
      const shown = Object.fromEntries(await runner.planBotPicks());
      const r = await runner.score(new Map([["you", { move: legalMoves(runner.boards.get(0)!.fen)[0]!, thinkMs: 1000 }]]));
      for (const id of ["bot0", "bot1"]) expect(r.boards[0]!.result.players.find((p) => p.playerId === id)!.move).toBe(shown[id]);
    }
  });

  it("the move he took back doesn't bring the boss's strike closer, and the strike still weighs that round's picks", async () => {
    // Found in a 50 v 50 boss final: a Last Stand on the move after a strike, and the next strike came two crowd
    // moves later, because the taken-back round counted toward it as a move. Five players: three blunder.
    const settings = { ...DEFAULT_SETTINGS, ...RAID_SETTINGS, raidOpening: true, bossFixedElo: 2000 } as Settings;
    const engine = judge({ bestExpected: 0.55, blunder: "d2d4", blunderExpected: 0.08 });
    const ids = ["h0", "h1", "h2", "h3", "h4"];
    const runner = new MatchRunner({ settings, rng: mulberry32(9), engines: [engine], library: [opening(RUY)], entrants: ids.map((id) => ({ id, name: id, isBot: false })) });
    // The boss has just struck, after crowd move 5 (the Last Stand waits for the 6th: lastStandFromMove). (Late in the
    // game, past the opening allowance, so every point the picks below give away counts: the board's move number is 20.)
    runner.state = { ...runner.state, boss: { ...runner.state.boss!, minSurvivors: 1, crowdMoves: 5, sinceKill: 0 } };
    const late = runner.boards.get(0)!;
    runner.boards.set(0, { ...late, fen: late.fen.replace(/\d+$/, "20") });
    runner.deal();
    const picks = (blunderers: string[], blunder: string, others: string) =>
      new Map(ids.map((id) => [id, { move: blunderers.includes(id) ? blunder : others, thinkMs: 1000 }]));
    const r = await runner.score(picks(["h0", "h1", "h2"], "d2d4", (await engine.topMoves(runner.boards.get(0)!.fen, 1))[0]!.move));
    expect(r.boards[0]!.lastStand?.move).toBe("d2d4");
    expect(runner.state.boss).toMatchObject({ crowdMoves: 5, sinceKill: 0 });
    expect(runner.bossView()!.strikeIn).toBe(settings.bossKillEvery);
    // The re-pick (crowd move 6), then moves 7 and 8: the three play the best, the other two a little worse (2 to 7
    // points a move); h1 plays the worse move once too, so one of the three is clearly the worst (a tie waits). The
    // strike comes after move 8, as it would have without him.
    const due: number[] = [];
    for (let i = 0; i < 3; i++) {
      while (runner.bossToMove()) await runner.playBoss();
      runner.deal();
      const top = await engine.topMoves(runner.boards.get(0)!.fen, 2);
      await runner.score(picks(i === 1 ? ["h0", "h2"] : ["h0", "h1", "h2"], top[0]!.move, top[1]!.move));
      if (runner.bossKillDue()) due.push(runner.state.boss!.crowdMoves);
    }
    expect(due).toEqual([8]);
    // It weighs all four rounds since its last strike, the taken-back one too, so one of the three who blundered there
    // (47 points) goes, not h3 or h4 (at most 28). Leaving that round out, the three would have lost nothing.
    expect(["h0", "h1", "h2"]).toContain(runner.bossKill());
  });

  it("what it loses: the boss's best reply from the judge's own search, and a mate it allows, on the record", async () => {
    // The scripted search's line for the blunder: the boss answers h6, and mates in 7.
    const reply = "h7h6";
    const runner = raid(judge({ bestExpected: 0.55, blunder: BLUNDER, blunderExpected: 0.08, reply, mate: -7 }));
    runner.deal();
    const b = (await runner.score(pick(BLUNDER))).boards[0]!;
    expect(b.lastStand).toMatchObject({ move: BLUNDER, reply, mateIn: 7, before: 0.55, after: 0.08 });
    expect(runner.boss!.lastStand).toMatchObject({ reply, mateIn: 7, fen: b.fenBefore, bestMove: b.bestMove });
    // A reply that isn't legal after the move is dropped; a mate for the crowd isn't one it allows.
    const odd = raid(judge({ bestExpected: 0.55, blunder: BLUNDER, blunderExpected: 0.08, reply: "e2e4", mate: 4 }));
    odd.deal();
    const o = (await odd.score(pick(BLUNDER))).boards[0]!.lastStand!;
    expect(o.reply).toBeUndefined();
    expect(o.mateIn).toBeUndefined();
  });

  it("his leftover charges become power-ups for everyone still in: the engine's top 3, never brilliant", async () => {
    const engine = judge({ bestExpected: 0.55, blunder: BLUNDER, blunderExpected: 0.08 });
    const runner = raid(engine, {}, 3);
    expect(runner.state.players.map((p) => p.powerUps)).toEqual([0, 0, 0]);
    runner.deal();
    await runner.score(new Map(["h0", "h1", "h2"].map((id) => [id, { move: BLUNDER, thinkMs: 1000 }])));
    // He fell with 3 charges: 3 power-ups each (lastStandPowerUps per charge), and they're on the leaderboard.
    expect(runner.boss!.lastStand!.charges).toBe(3);
    expect(runner.state.players.map((p) => p.powerUps)).toEqual([3, 3, 3]);
    expect(runner.leaderboard().map((s) => s.powerUps)).toEqual([3, 3, 3]);
    // The re-pick: h0 uses one and plays the engine's best. It's an ordinary pick, marked as a power-up move (so it
    // can never count as brilliant: see brilliance), and it costs one power-up.
    runner.deal();
    const best = (await engine.topMoves(runner.boards.get(0)!.fen, 8)).find((m) => m.move !== BLUNDER)!.move;
    const r = await runner.score(
      new Map([
        ["h0", { move: best, thinkMs: 1000, usedPowerUp: true }],
        ["h1", { move: legalMoves(runner.boards.get(0)!.fen).find((m) => m !== best && m !== BLUNDER)!, thinkMs: 1000 }],
        ["h2", { move: null, thinkMs: 20000 }],
      ]),
    );
    const mine = r.boards[0]!.result.players.find((p) => p.playerId === "h0")!;
    expect(mine.usedPowerUp).toBe(true);
    expect(runner.player("h0").powerUps).toBe(2);
    expect(runner.player("h0").powerUpsUsed).toBe(1);
    expect(runner.player("h1").powerUps).toBe(3);
  });

  it("no charges left when he falls: no power-ups", async () => {
    const runner = raid(judge({ bestExpected: 0.55, blunder: BLUNDER, blunderExpected: 0.08 }));
    runner.state = { ...runner.state, boss: { ...runner.state.boss!, kingCharges: 0 } };
    runner.deal();
    expect((await runner.score(pick(BLUNDER))).boards[0]!.lastStand).toBeDefined();
    expect(runner.boss!.lastStand!.charges).toBe(0);
    expect(runner.player("h0").powerUps).toBe(0);
  });

  it("its timeline: about 11 s, the warning first (1.2–1.5 s), every beat in order, 25 slashes with damage numbers the same on every screen", () => {
    expect(lastStandMs()).toBeGreaterThanOrEqual(9200);
    // (A second longer since Oct 15: its cut-in, like every banner; and since Oct 24 the banners' extra.)
    expect(lastStandMs()).toBeLessThanOrEqual(11500 + bannerPlusMs());
    expect(LAST_STAND.warnMs).toBeGreaterThanOrEqual(1200);
    expect(LAST_STAND.warnMs).toBeLessThanOrEqual(1500);
    // The warning only adds to it: everything after starts warnMs later than it used to (the freeze at 250 ms, the end at
    // 9.6 s: 8.6 s before the cut-in got its extra second, Oct 15; and the banners' extra since Oct 24).
    expect(LAST_STAND.freezeAt - LAST_STAND.warnMs).toBe(250);
    expect(LAST_STAND.endMs - LAST_STAND.warnMs).toBe(9600 + bannerPlusMs());
    const beats = [0, LAST_STAND.badgeAt, LAST_STAND.warnMs, LAST_STAND.freezeAt, LAST_STAND.leapAt, LAST_STAND.fallAt, LAST_STAND.crashAt, LAST_STAND.bannerAt, LAST_STAND.bannerAt + LAST_STAND.bannerMs, LAST_STAND.slideAt, LAST_STAND.slashAt, LAST_STAND.slashAt + LAST_STAND.slashes * LAST_STAND.slashEveryMs, LAST_STAND.staggerAt, LAST_STAND.collapseAt, LAST_STAND.fadeAt, LAST_STAND.fadeAt + LAST_STAND.fadeMs, LAST_STAND.endMs];
    expect([...beats].sort((a, b) => a - b)).toEqual(beats);
    const hits = lastStandHits("e2e4");
    expect(hits).toHaveLength(25);
    expect(hits).toEqual(lastStandHits("e2e4"));
    expect(hits.every((h) => h >= 6 && h <= 14)).toBe(true);
    expect(new Set(hits).size).toBeGreaterThan(3);
  });
});

describe("the God King's Last Stand: real blunders, the real judge", () => {
  let engine: UciEngine;
  beforeAll(async () => {
    // The judge as the game runs it on a phone: the top 8 at engineNodes, close calls re-checked at recheckNodes.
    engine = await createNodeEngine({ nodes: DEFAULT_SETTINGS.engineNodes, hashMb: 16 });
  }, 30_000);
  afterAll(() => engine.close());

  // Real raid starts (named openings, 10 plies in, White to move), and an early blunder in each, on crowd move 6 (5
  // played: the first he can save, lastStandFromMove) with all three of his charges: the highest bar he ever saves at.
  const cases: [string, string[], string, "q" | "n" | "b"][] = [
    ["hangs the queen: Sicilian, Open", sanLineToUci(["e4", "c5", "Nf3", "d6", "d4", "cxd4", "Nxd4", "Nf6", "Nc3", "Nc6"]), "Qg4", "q"],
    ["hangs a knight to a pawn: Queen's Gambit Declined, Exchange", sanLineToUci(["d4", "d5", "c4", "e6", "Nc3", "Nf6", "cxd5", "exd5", "Bg5", "c6"]), "Ne4", "n"],
    ["hangs a bishop: King's Indian, Fianchetto", sanLineToUci(["d4", "Nf6", "c4", "g6", "Nc3", "Bg7", "Nf3", "d6", "g3", "O-O"]), "Bh6", "b"],
  ];
  for (const [name, moves, san, piece] of cases) {
    it(`${name}: ${san} calls for the Last Stand on the battle's 6th move`, async () => {
      const runner = new MatchRunner({
        // (Grex: the boss this seed met before Big Boy joined the draw.)
        settings: { ...DEFAULT_SETTINGS, ...RAID_SETTINGS, raidOpening: true, bossFixedElo: 3190, bossId: "grex" } as Settings,
        rng: mulberry32(1),
        engines: [engine],
        library: [opening(moves)],
        entrants: [{ id: "h0", name: "H0", isBot: false }],
      });
      const fen = fenAfter(moves);
      const blunder = legalMoves(fen).find((m) => toSan(fen, m).replace(/[+#]$/, "") === san)!;
      expect(blunder).toBeTruthy();
      runner.state = { ...runner.state, boss: { ...runner.state.boss!, crowdMoves: 5 } };
      runner.deal();
      const r = await runner.score(pick(blunder));
      const stand = r.boards[0]!.lastStand;
      expect(stand, `the judge gave ${blunder} a loss of ${r.boards[0]!.scored.find((m) => m.move === blunder)?.loss}`).toBeDefined();
      expect(stand!.bar).toBe(Math.round(lastStandBar(stand!.before!, 5, 3, runner.settings) * 10) / 10);
      expect(stand!.loss).toBeGreaterThan(stand!.bar + 5);
      expect(runner.boards.get(0)!.fen).toBe(fen);
      // What it loses, from the judge's own search: the boss's best reply takes the piece.
      expect(stand!.reply, "the boss's reply").toBeDefined();
      expect(blunderCost(fen, blunder, stand!.reply, stand!.mateIn)).toEqual({ kind: "piece", piece });
      expect(stand!.before! - stand!.after!).toBeCloseTo(stand!.loss / 100, 2);
    }, 60_000);
  }

  it("a sacrifice the engine likes isn't a blunder: Légal's 6.Nxe5!, the queen left to Bxd1, doesn't call for him", async () => {
    // (Bxd1 loses to Bxf7+ Ke7 Nd5#: the engine rates the queen offer the best move, so it gives nothing away.)
    const moves = sanLineToUci(["e4", "e5", "Nf3", "d6", "Bc4", "Bg4", "Nc3", "Nc6", "h3", "Bh5"]);
    const runner = new MatchRunner({
      settings: { ...DEFAULT_SETTINGS, ...RAID_SETTINGS, raidOpening: true, bossFixedElo: 3190, bossId: "grex" } as Settings,
      rng: mulberry32(1),
      engines: [engine],
      library: [opening(moves)],
      entrants: [{ id: "h0", name: "H0", isBot: false }],
    });
    const fen = fenAfter(moves);
    const sac = legalMoves(fen).find((m) => toSan(fen, m) === "Nxe5")!;
    runner.deal();
    const r = await runner.score(pick(sac));
    const b = r.boards[0]!;
    expect(b.result.playedMove).toBe(sac);
    expect(b.scored.find((m) => m.move === sac)!.loss).toBeLessThan(5);
    expect(b.lastStand).toBeUndefined();
    expect(runner.boards.get(0)!.fen).not.toBe(fen);
  }, 60_000);
});

describe("the champion's Last Stand on a Battle Tower floor (Eric, Dec 23: \"We need to turn back on the God King saving in Battle Tower\")", () => {
  const disaster = (blunder = BLUNDER) => judge({ bestExpected: 0.55, blunder, blunderExpected: 0.08 });
  const all = (players: number, move: string) => new Map(Array.from({ length: players }, (_, i) => [`h${i}`, { move, thinkMs: 1000 }]));

  it.each([
    ["alone, one boss", 1, ["gingerbread"]],
    ["alone, two bosses", 1, ["gingerbread", "clown"]],
    ["alone, three bosses", 1, ["gingerbread", "clown", "hollow"]],
    ["a party, one boss", 3, ["gingerbread"]],
    ["a party, three bosses", 3, ["gingerbread", "clown", "hollow"]],
  ] as const)("%s: he saves once a floor and gets up again, his charges and your items still his to use", async (_, players, bosses) => {
    // (Several bosses always start from the first position: g4 there.)
    const blunder = bosses.length > 1 ? "g2g4" : BLUNDER;
    const holder = players > 1 ? "ann" : "you";
    const r = raid(disaster(blunder), { towerFloor: 4, bossId: bosses[0], ...(bosses.length > 1 ? { bossIds: [...bosses], bossAvoid: "" } : {}), towerItems: [{ item: "extra-time", holder }, { item: "extra-strike", holder }] }, players, "w");
    const before = r.boards.get(0)!.fen;
    const powerUps = r.alive().map((p) => p.powerUps);
    r.deal();
    const saved = await r.score(all(players, blunder));
    expect(saved.boards[0]!.lastStand).toMatchObject({ move: blunder, loss: 47 });
    expect(r.boards.get(0)!.fen).toBe(before);
    expect(r.boss!).toMatchObject({ crowdMoves: 0, barred: blunder, kingCharges: 3, lastStand: { atMove: 1, move: blunder, back: true } });
    expect(championDown(r.bossView())).toBe(false);
    // (His charges stayed his: none became power-ups.)
    expect(r.alive().map((p) => p.powerUps)).toEqual(powerUps);
    // Eric, Dec 7: "he dies and then he can't use any of his moves". Now your items and his own strike work on the very next move.
    r.deal();
    expect(r.useTowerItem(holder, "extra-time", "h0")).toBe(true);
    expect(r.useTowerItem(holder, "extra-strike", "h0")).toBe(true);
    expect((await r.score(all(players, "d2d3"))).boards[0]!.result.playedMove).toBe("d2d3");
    expect(r.boss!.barred).toBeUndefined();
    await r.playBoss();
    r.deal();
    // (Whoever of the bosses is in focus now, the save is the floor's: spent.)
    expect(r.boss!.lastStand).toMatchObject({ atMove: 1, back: true });
    const calls = r.alive().map((p) => r.callStrike(p.id));
    expect(calls.some((c) => c.struck)).toBe(true);
    expect(r.boss!.kingCharges).toBe(2);
    if (legalMoves(r.boards.get(0)!.fen).includes(blunder)) expect((await r.score(all(players, blunder))).boards[0]!.lastStand).toBeUndefined();
  });

  it("the same rules as in Boss Battle: not on your first five moves, not for a slip under the bar, not from a lost position", async () => {
    const on = { towerFloor: 4, bossId: "gingerbread" };
    const first = raid(disaster(), { ...on, lastStandFromMove: DEFAULT_SETTINGS.lastStandFromMove });
    first.deal();
    expect((await first.score(pick(BLUNDER))).boards[0]!.lastStand).toBeUndefined();
    for (const script of [{ bestExpected: 0.55, blunderExpected: 0.23 }, { bestExpected: 0.19, blunderExpected: 0 }]) {
      const r = raid(judge({ ...script, blunder: BLUNDER }), on);
      r.deal();
      expect((await r.score(pick(BLUNDER))).boards[0]!.lastStand).toBeUndefined();
    }
  });

  it.each(["freeze", "roadblock"] as const)("a %s of yours holding something as the bosses answer: he sits out and stays ready, as when a boss's power has changed the board", async (item) => {
    const r = raid(disaster(), { towerFloor: 4, bossId: "gingerbread", towerItems: [{ item, holder: "you" }] });
    const hold = item === "freeze" ? { squares: ["d8"], pieces: ["bq"] } : { squares: ["g5"] };
    r.state = { ...r.state, towerItems: [{ item, holder: "you", used: { at: 0 }, hold: { ...hold, ply: r.boards.get(0)!.history.length } }] };
    r.deal();
    expect((await r.score(pick(BLUNDER))).boards[0]!.lastStand).toBeUndefined();
    expect(r.boss!.lastStand).toBeUndefined();
    expect(r.boss!.kingCharges).toBe(3);
  });

  // (Each used on your first turn. A piece caught is safe from your captures for one turn after his last held move; a pawn never is. A
  // Roadblock's square, and a pawn caught, bind nobody once his last held move is made.)
  const roll = (move: DiceMoveId, square: string, piece: string) => ({ item: "dice-block", holder: "you", roll: { at: 0, can: { faces: [], moves: [] }, face: "boss", move, done: { squares: [square], pieces: [piece] } } }) as const;
  const freeze = { item: "freeze", holder: "you", used: { at: 0 }, hold: { squares: ["d8"], pieces: ["bq"] } } as const;
  const roadblock = { item: "roadblock", holder: "you", used: { at: 0 }, hold: { squares: ["g5"] } } as const;
  it.each([
    ["a Freeze's last turn, his queen only safe from you", freeze, 2, false],
    ["the turn after it", freeze, 3, true],
    ["a Dice Block's Moonbeam as he answers, a pawn held", roll("moonbeam", "a6", "bp"), 0, false],
    ["the turn after it, the pawn free", roll("moonbeam", "a6", "bp"), 1, true],
    ["a Dice Block's Moonbeam's last turn, his queen only safe from you", roll("moonbeam", "d8", "bq"), 1, false],
    ["the turn after a Roadblock's one move", roadblock, 1, true],
  ] as const)("your items' holds, turn by turn: %s", async (_, item, crowdMoves, saves) => {
    const r = raid(disaster(), { towerFloor: 4, bossId: "gingerbread", towerItems: [{ item: item.item, holder: "you" }] });
    r.state = { ...r.state, boss: { ...r.state.boss!, crowdMoves }, towerItems: [structuredClone(item) as unknown as TowerItemPlay] };
    r.deal();
    expect(!!(await r.score(pick(BLUNDER))).boards[0]!.lastStand).toBe(saves);
  });

  it("off the tower he still falls for the rest of the battle", async () => {
    const r = raid(disaster());
    r.deal();
    await r.score(pick(BLUNDER));
    expect(r.boss!.lastStand!.back).toBeUndefined();
    expect(championDown(r.bossView())).toBe(true);
  });
});
