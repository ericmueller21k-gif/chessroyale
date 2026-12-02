import { describe, expect, it } from "vitest";
import { FAIRPLAY } from "@chessroyale/core";
import { acCounted, asDuelInput, crowdGame, crowdPicks, duelGame, duelLevel, squadsPick, type CrowdBoard, type DuelGameInput, type DuelMove, type SquadsPickBoard } from "../src/index.ts";

const move = (ply: number, over: Partial<DuelMove> = {}): DuelMove => ({ ply, move: "e2e4", best: "e2e4", loss: 0, rank: 1, bestExp: 0.55, gap: 6, near: 1, legal: 30, thinkMs: 4000, ...over });

describe("the 1 v 1 adapter", () => {
  const input: DuelGameInput = {
    at: 1_000,
    id: "g1",
    moves: [move(16, { human: [0.4, 0.3], humanPlayed: 0.2, sound: 3, away: 1 }), move(18, { loss: 9, rank: 3, recapture: true }), move(20, { legal: 1 })],
    deep: [move(16, { human: [0.4, 0.3] })],
    source: "devices",
    score: 1,
    rating: 1600,
    opp: 1550,
    rd: 80,
    level: 1700,
    anchor: 1500,
    above: false,
    disputed: 1,
    oppId: "u2",
  };

  it("makes each move a standard record: the player, the mode, who scored it, the skip flag", () => {
    const g = duelGame("u1", input);
    expect(g).toMatchObject({ player: "u1", mode: "1v1", ranked: true, game: "g1", at: 1_000, rating: 1600, rd: 80, level: 1700 });
    expect(g.moves.map((m) => [m.by, m.skip, m.rating, m.mode])).toEqual([
      ["devices", null, 1600, "1v1"],
      ["devices", "recapture", 1600, "1v1"],
      ["devices", "forced", 1600, "1v1"],
    ]);
    expect(g.moves[0]).toMatchObject({ human: [0.4, 0.3], humanPlayed: 0.2, sound: 3, away: 1 });
    expect(g.deep![0]!.by).toBe("residents");
    expect(acCounted(g.moves)).toHaveLength(1);
    expect(duelGame("u1", { ...input, source: "resident" }).moves[0]!.by).toBe("residents");
  });

  it("gives 1 v 1's scorer back every number it had, so the level is the same", () => {
    const back = asDuelInput(duelGame("u1", input));
    expect(back).toEqual(input);
    const games = [input, { ...input, id: "g2", at: 2_000 }, { ...input, id: "g3", at: 3_000, source: "server" as const }];
    expect(duelLevel(games.map((g) => asDuelInput(duelGame("u1", g))), 1600, 4_000)).toEqual(duelLevel(games, 1600, 4_000));
  });
});

describe("the crowd adapter (the lobby's noteFair)", () => {
  const fen = "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 12";
  const board = (over: Partial<CrowdBoard> = {}): CrowdBoard => ({
    fenBefore: fen,
    legal: 27,
    scored: [
      { move: "f1b5", expected: 0.56, loss: 0 },
      { move: "d2d4", expected: 0.54, loss: 2 },
      { move: "b1c3", expected: 0.5, loss: 6 },
    ],
    last: "b8c6",
    players: [
      { playerId: "ann", move: "f1b5", loss: 0 },
      { playerId: "bo", move: "d2d4", loss: 2 },
      { playerId: "cy", move: "f1b5", loss: 0 },
      { playerId: "res", move: "f1b5", loss: 0 },
      { playerId: "pu", move: "f1b5", loss: 0, usedPowerUp: true },
      { playerId: "bot", move: "b1c3", loss: 6 },
      { playerId: "prac", move: "f1b5", loss: 0 },
    ],
    ...over,
  });
  const people = new Set(["ann", "bo", "cy", "res", "pu"]);
  const residents = new Set(["res"]);

  it("measures each person against the other real people in the same position; a resident against everyone", () => {
    const out = crowdPicks([board()], people, residents, { ann: { thinkMs: 3_000, away: 1 }, bo: { thinkMs: 500, premove: true } });
    expect([...out.keys()]).toEqual(["ann", "bo", "cy", "res", "pu"]);
    // (Ann's crowd: Bo and Cy; the resident, the power-up user, the bot and the practice player in nobody's real crowd.)
    expect(out.get("ann")![0]).toMatchObject({ ply: 22, move: "f1b5", best: "f1b5", crowd: 2, crowdFound: 1, picks: { d2d4: 1, f1b5: 1 }, thinkMs: 3_000, away: 1, near: 2, gap: 2, legal: 27 });
    expect(out.get("bo")![0]).toMatchObject({ crowd: 2, crowdFound: 2, premove: true, loss: 2 });
    expect(out.get("res")![0]).toMatchObject({ crowd: 3, crowdFound: 2 });
    expect(out.get("pu")![0]).toMatchObject({ powerUp: true, crowd: 3 });
    expect(out.get("ann")![0]!.top).toEqual(["f1b5", "d2d4", "b1c3"]);
  });

  it("takes the engine's own numbers where a boss's judge changed them, and marks a boss power and a recapture", () => {
    const out = crowdPicks([board({ fairScored: [{ move: "d2d4", expected: 0.6, loss: 0 }, { move: "f1b5", expected: 0.5, loss: 7 }], power: true, last: "e5d4" })], people, residents, {});
    expect(out.get("ann")![0]).toMatchObject({ best: "d2d4", loss: 7, bestExp: 0.6, power: true, recapture: true, crowdFound: 1 });
  });

  it("reads stored picks back as records: skip flags, the crowd, the deep re-check's numbers as the server's", () => {
    const [ann] = crowdPicks([board()], people, residents, {}).get("ann")!;
    const [bo] = crowdPicks([board()], people, residents, { bo: { premove: true } }).get("bo")!;
    const g = crowdGame("ann", "crowd", true, "ABCDE", 9_000, 1500, [
      { ...ann!, ply: 2 },
      { ...ann!, deep: { best: "d2d4", rank: 2, loss: 1.5 } },
      { ...bo!, power: true },
      bo!,
    ]);
    expect(g).toMatchObject({ player: "ann", mode: "crowd", ranked: true, game: "ABCDE", at: 9_000, rating: 1500 });
    expect(g.moves.map((m) => m.skip)).toEqual(["book", null, "bossPower", "premove"]);
    expect(g.moves[1]).toMatchObject({ by: "server", best: "d2d4", loss: 1.5, rank: 2, crowd: { n: 2, found: 1 } });
    expect(g.moves[0]!.by).toBe("devices");
    expect(acCounted(g.moves)).toHaveLength(2);
  });
});

describe("the Squads adapter (the recording job's, #1129)", () => {
  const fen = "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 12";
  const top = [
    { move: "f1b5", expected: 0.6 },
    { move: "d2d4", expected: 0.55 },
    { move: "b1c3", expected: 0.5 },
  ];
  const board = (over: Partial<SquadsPickBoard> = {}): SquadsPickBoard => ({ fen, legal: 27, last: "b8c6", picks: [{ move: "d2d4" }, { move: "a2a3" }], ...over });

  it("records a pick against the board's best (the judge's or a teammate's pick), with no crowd", () => {
    const m = squadsPick(board(), { move: "d2d4", thinkMs: 4_200.4 }, top, {});
    expect(m).toMatchObject({ ply: 22, move: "d2d4", best: "f1b5", loss: 5, bestExp: 0.6, near: 1, gap: 5, crowd: 0, crowdFound: 0, thinkMs: 4_200, away: 0, legal: 27, top: ["f1b5", "d2d4", "b1c3"] });
    // (A pick outside the top scored from the position after it.)
    expect(squadsPick(board(), { move: "a2a3", thinkMs: 1 }, top, { a2a3: 0.3 })).toMatchObject({ move: "a2a3", loss: 30 });
    // (A teammate's pick better than the judge's best is the board's best.)
    expect(squadsPick(board(), { move: "f1b5", thinkMs: 1 }, top, { a2a3: 0.7 })).toMatchObject({ best: "a2a3", loss: 10 });
  });

  it("an unscored pick outside the top is a lower bound: recorded only when it's surely a miss; no top moves, nothing", () => {
    expect(squadsPick(board(), { move: "a2a3", thinkMs: 1 }, top, {})).toMatchObject({ move: "a2a3", loss: 10 });
    const flat = top.map((t) => ({ ...t, expected: 0.6 }));
    expect(squadsPick(board(), { move: "a2a3", thinkMs: 1 }, flat, {})).toBeNull();
    expect(squadsPick(board(), { move: "d2d4", thinkMs: 1 }, [], {})).toBeNull();
  });

  it("Squads' skips go in with the pick and read back as the record's: a token's lines, a teammate's pick first, a block's turn", () => {
    const token = squadsPick(board(), { move: "f1b5", thinkMs: 1, engineToken: true }, top, {})!;
    const copied = squadsPick(board(), { move: "d2d4", thinkMs: 1, teammate: true }, top, {})!;
    const blocked = squadsPick(board({ power: true }), { move: "d2d4", thinkMs: 1 }, top, {})!;
    const plain = squadsPick(board(), { move: "d2d4", thinkMs: 1 }, top, {})!;
    const g = crowdGame("ann", "squads", false, "SQUAD", 5_000, 1500, [token, copied, blocked, plain]);
    expect(g.moves.map((m) => [m.mode, m.skip, m.crowd?.n])).toEqual([
      ["squads", "engineToken", 0],
      ["squads", "teammate", 0],
      ["squads", "bossPower", 0],
      ["squads", null, 0],
    ]);
    expect(acCounted(g.moves)).toHaveLength(1);
    expect(squadsPick(board({ last: "c5b5" }), { move: "d2d4", thinkMs: 1 }, top, {})).toMatchObject({ recapture: true });
    expect(FAIRPLAY.deep.candidates).toBeGreaterThanOrEqual(3);
  });
});
