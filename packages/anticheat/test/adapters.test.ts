import { describe, expect, it } from "vitest";
import { FAIRPLAY } from "@chessroyale/core";
import { crowdPicks, skipReason, squadsPick, type CrowdBoard, type SquadsPickBoard } from "../src/index.ts";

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

  it("its picks are skipped as the score skips any: the book, a boss power; a premove counts (only its time is left out)", () => {
    const [ann] = crowdPicks([board()], people, residents, {}).get("ann")!;
    const [bo] = crowdPicks([board()], people, residents, { bo: { premove: true } }).get("bo")!;
    expect([{ ...ann!, ply: 2 }, ann!, { ...bo!, power: true }, bo!].map((m) => skipReason(m))).toEqual(["book", null, "bossPower", null]);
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

  it("Squads' skips go in with the pick and are the score's skips: a token's lines, a teammate's pick first, a block's turn", () => {
    const token = squadsPick(board(), { move: "f1b5", thinkMs: 1, engineToken: true }, top, {})!;
    const copied = squadsPick(board(), { move: "d2d4", thinkMs: 1, teammate: true }, top, {})!;
    const blocked = squadsPick(board({ power: true }), { move: "d2d4", thinkMs: 1 }, top, {})!;
    const plain = squadsPick(board(), { move: "d2d4", thinkMs: 1 }, top, {})!;
    expect([token, copied, blocked, plain].map((m) => [skipReason(m), m.crowd])).toEqual([
      ["engineToken", 0],
      ["teammate", 0],
      ["bossPower", 0],
      [null, 0],
    ]);
    expect(squadsPick(board({ last: "c5b5" }), { move: "d2d4", thinkMs: 1 }, top, {})).toMatchObject({ recapture: true });
    expect(FAIRPLAY.deep.candidates).toBeGreaterThanOrEqual(3);
  });
});
