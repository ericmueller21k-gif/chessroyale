import { describe, expect, it } from "vitest";
import { AUTOCHESS, AUTOCHESS_QUICK } from "@chessroyale/core";
import { workOutFight } from "../../server/src/autochess-fight.ts";
import { filmOf, frameAt } from "../src/autochess/film.ts";

/** An online fight is played back from the server's moves (autochess/film.ts), and ends when the server says it does. */
describe("an online fight's playback", () => {
  // (Its second one: a pawn cashes in.)
  const CASHES = "8/P7/8/8/8/6k1/7p/7K w - - 0 1";
  const START = "4k3/pp3n2/8/8/8/8/1P2R1P1/4K3 w - - 0 1";

  for (const [name, cfg] of [["the real steps", AUTOCHESS], ["a test's quick steps", AUTOCHESS_QUICK]] as const)
    it(`ends with the server's position at the server's time (${name})`, async () => {
      const fight = (await workOutFight(START, cfg))!;
      const film = await filmOf({ fen: START, stars: { e2: 2 }, moves: fight.result.moves }, cfg);
      expect(film.at(-1)!.fen).toBe(fight.result.fen);
      expect(film.at(-1)!.plies).toBe(fight.result.moves.length);
      expect(film.at(-1)!.at).toBe(fight.ms);
      expect(film.map((f) => f.at)).toEqual(film.map((f) => f.at).sort((a, b) => a - b));
      expect(film.filter((f) => f.cashIn).length).toBe(fight.result.cashIns.w + fight.result.cashIns.b);
    });

  it("a pawn that cashes in stands on the last rank for its pause, and the film still ends at the server's time", async () => {
    const fight = (await workOutFight(CASHES, AUTOCHESS))!;
    const film = await filmOf({ fen: CASHES, stars: {}, moves: fight.result.moves }, AUTOCHESS);
    const i = film.findIndex((f) => f.cashIn);
    expect(film[i]).toMatchObject({ cashIn: "a8", fen: expect.stringMatching(/^P7/) });
    expect(film[i + 1]!.at - film[i]!.at).toBe(AUTOCHESS.cashInMs);
    expect(film[i + 1]!.fen).toMatch(/^8\//);
    expect(film.at(-1)!.at).toBe(fight.ms);
  });

  it("each frame says which pieces are taken so far; a pawn that cashes in isn't one", async () => {
    const took = async (fen: string, moves: string[]) => (await filmOf({ fen, stars: {}, moves }, AUTOCHESS)).map((f) => f.took.map((t) => t.color + t.captured).join(" "));
    expect(await took("4k3/8/8/3p4/4P3/8/4p3/4K3 w - - 0 1", ["e4d5", "e8d7", "e1e2"])).toEqual(["", "wp", "wp", "wp wp"]);
    // (White's pawn cashes in; Black's takes a knight as it does, and is gone when the king steps there.)
    const film = await took("8/P7/8/8/8/6k1/7p/6NK w - - 0 1", ["a7a8q", "h2g1q", "h1g1"]);
    expect([film[0], film.at(-1)]).toEqual(["", "bn"]);
  });

  it("the moves so far give the same frames as the whole fight: what is on the board never changes as more come", async () => {
    const { moves } = (await workOutFight(START, AUTOCHESS))!.result;
    const whole = await filmOf({ fen: START, stars: {}, moves }, AUTOCHESS);
    const part = await filmOf({ fen: START, stars: {}, moves: moves.slice(0, 4) }, AUTOCHESS);
    expect(whole.slice(0, part.length)).toEqual(part);
  });

  it("shows the frame that is due", () => {
    const film = [0, 600, 1200].map((at) => ({ at, fen: "", last: null, plies: 0, stars: {}, took: [] }));
    expect([0, 599, 600, 5000].map((ms) => frameAt(film, ms))).toEqual([0, 0, 1, 2]);
  });
});
