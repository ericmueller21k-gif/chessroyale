import { describe, expect, it } from "vitest";
import { FAIRPLAY } from "@chessroyale/core";
import { FITTED_GAMES, READERS, everyMove, fullFile, hardMoves, type DuelGameInput, type DuelMove, type Fits } from "../src/index.ts";

/** The two Readers with fitted numbers (Jan 1, 2027; fitted-readers.ts). Read with the real fit, and with a plain one: the person's chances are Maia's own. */
const plain: Fits = { near: [0, 1, 0, 0, 0, 0, 0, 0], ok: [0, 0, 1, 0, 0, 0, 0, 0], mu: Array(7).fill(0) as number[], sigma: Array(7).fill(1) as number[] };
type Kind = 0 | 1 | 2;
const move = (i: number, kind: Kind, human: readonly [number, number]): DuelMove => ({ ply: 20 + 2 * i, move: kind ? "a2a3" : "e2e4", best: "e2e4", loss: [0, 3, 30][kind]!, rank: kind * 3 + 1, bestExp: 0.55, gap: 3, near: 1, sound: 3, legal: 30, thinkMs: 5000, human });
/** Games of 12 judged moves, every third one hard; `plays` says which kind of move the player finds. */
const games = (n: number, plays: (game: number, i: number, hard: boolean) => Kind, o: Partial<DuelGameInput> = {}) => ({
  crowd: [],
  duelWaiting: 0,
  duel: Array.from({ length: n }, (_, g): DuelGameInput => ({ id: `G${g}`, at: 1_000_000 - 1000 * g, source: "devices", score: 1, rating: 1500, opp: 1500, rd: 60, level: 1500, moves: Array.from({ length: 12 }, (_, i) => move(i, plays(g, i, i % 3 === 2), i % 3 === 2 ? [0.1, 0.1] : [0.6, 0.2])), ...o })),
});
// A person at exactly their level: of ten easy ones 6 near the best, 2 good, 2 mistakes; of ten hard ones 1, 1 and 8.
const person = (g: number, i: number, hard: boolean): Kind => {
  const k = (7 * g + 3 * i) % 10;
  const [near, good] = hard ? [1, 2] : [6, 8];
  return k < near ? 0 : k < good ? 1 : 2;
};
const engine = (g: number, i: number, hard: boolean): Kind => (hard ? 0 : person(g, i, hard));
const fits = [plain, FAIRPLAY.file.fits];
const both = fits.flatMap((f) => [hardMoves(f), everyMove(f)]);

describe("the two Readers with fitted numbers", () => {
  it("are on the list on trial: in the stored file, out of the readings and the sum", () => {
    const f = fullFile(games(30, engine));
    expect(f.trial.map((r) => r.name)).toEqual(["1 v 1, hard moves", "1 v 1, newest games together"]);
    expect(f.readings.map((r) => r.name)).not.toContain("1 v 1, hard moves");
    expect(f.sum).toBe(fullFile(games(30, engine), READERS.filter((r) => !r.trial)).sum);
  });

  it("say nothing under the smallest number of games, and read no cleared game or one past Maia's range", () => {
    for (const read of both) {
      expect(read(games(FITTED_GAMES - 1, person))).toBeNull();
      expect(read(games(FITTED_GAMES, person))).not.toBeNull();
      expect(read(games(FITTED_GAMES, engine, { above: true }))).toBeNull();
      expect(read(games(FITTED_GAMES, engine, { kept: { a: [] } as never }))).toBeNull();
    }
  });

  it("read the newest 25 games and no more: older ones, an engine's or a person's, change nothing", () => {
    for (const read of both) expect(read(games(100, (g, i, h) => (g < FITTED_GAMES ? person : engine)(g, i, h)))).toEqual(read(games(FITTED_GAMES, person)));
  });

  it("speak for a person who plays like their level, and against one who finds the hard moves", () => {
    for (const read of both) {
      expect(read(games(30, person))!.evidence).toBeLessThan(0);
      expect(read(games(30, engine))!.evidence).toBeGreaterThan(3);
    }
  });

  it("read from move 15 on by the game's own count: a person who prepared every move before it reads the same", () => {
    // (Move 15 is plies 28 and 29: the 5th move here, as they start at ply 20.)
    expect(FAIRPLAY.file.fromMove).toBe(15);
    for (const read of both) {
      expect(read(games(30, (g, i, h) => (i < 4 ? 0 : person(g, i, h))))).toEqual(read(games(30, person)));
      expect(read(games(30, (g, i, h) => (i < 5 ? 0 : person(g, i, h))))!.evidence).not.toBe(read(games(30, person))!.evidence);
      // A game that ended before it isn't one of theirs to read.
      const short = games(FITTED_GAMES, person);
      expect(read({ ...short, duel: short.duel.map((g, k) => (k ? g : { ...g, moves: g.moves.slice(0, 4) })) })).toBeNull();
    }
  });
});
