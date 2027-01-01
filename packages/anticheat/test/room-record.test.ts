import { serialize } from "node:v8";
import { describe, expect, it } from "vitest";
import { FAIRPLAY } from "@chessroyale/core";
import { atRoomWatch, crowdPicks, matchSignals, playerLevel, READERS, roomPicks, roomReader, roomRecord, type CrowdBoard, type CrowdGame, type FairMove } from "../src/index.ts";

const R = FAIRPLAY.room;
const fen = "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 12";
/** A pick in a room of 40 rated about 1500: a quarter found the best move, half a good one. */
const pick = (move: "best" | "second" | "good" | "bad", ply = 24): FairMove => ({
  ply, fen, move: { best: "f1b5", second: "d2d4", good: "b1c3", bad: "a2a3" }[move], best: "f1b5", loss: { best: 0, second: 2, good: 4, bad: 12 }[move],
  bestExp: 0.55, near: 2, gap: 2, crowd: 40, crowdFound: 10, thinkMs: 5000, away: 0, legal: 27, top: ["f1b5", "d2d4", "f1c4"],
  room: { f1b5: [10, 16000, 0], d2d4: [8, 12160, 2], b1c3: [10, 14800, 4], a2a3: [12, 17040, 12] },
});
const match = (moves: readonly Parameters<typeof pick>[0][], ply?: number): FairMove[] => moves.map((m) => pick(m, ply));
/** Nine picks as people rated about 1500 play here, and as an engine does. */
const person = match(["best", "bad", "good", "second", "bad", "good", "best", "bad", "second"]);
const engine = match(["best", "best", "second", "best", "best", "best", "best", "best", "second"]);
const record = (...ms: (readonly FairMove[])[]) => roomRecord(ms.map((m) => roomPicks(m)));

describe("the room record (Jan 1)", () => {
  it("a person's picks read near 0 however many matches; an engine's reach watch", () => {
    for (const n of [1, 10, 30]) expect(atRoomWatch(record(...Array.from({ length: n }, () => person))), String(n)).toBe(false);
    expect(atRoomWatch(record(engine, engine, engine))).toBe(true);
    expect(record(person, engine, person, engine).best).toBeGreaterThan(record(person, person, engine).best);
  });

  it("the same picks say less where the room found them too", () => {
    const easy = engine.map((m): FairMove => ({ ...m, room: { f1b5: [36, 54000, 0], a2a3: [4, 5600, 12] } }));
    expect(record(easy, easy, easy).best).toBeLessThan(record(engine, engine, engine).best);
  });

  it("a prepared opening doesn't count by itself: the picks after it must say so too", () => {
    const opening = match(Array.from({ length: 9 }, () => "best" as const), R.latePly - 2);
    expect(record(opening, opening, opening)).toMatchObject({ best: 0, both: 0 });
    const then = [...opening, ...person];
    expect(atRoomWatch(record(then, then, then))).toBe(false);
  });

  it("reads the newest matches only, and nothing that has no room: Squads, and matches from before it was kept", () => {
    const old = Array.from({ length: R.matches }, () => roomPicks(person));
    expect(atRoomWatch(roomRecord([...old, ...Array.from({ length: 5 }, () => roomPicks(engine))]))).toBe(false);
    const bare = engine.map(({ room: _room, ...m }) => m);
    expect(roomPicks(bare)).toEqual([]);
    expect(matchSignals(bare, null).room).toBeUndefined();
    expect(roomRecord([undefined, []])).toEqual({ best: 0, both: 0, matches: 0, moves: 0 });
  });

  it("is kept with the match's summary, small, and adds a watch there and nothing more", () => {
    const at = (m: readonly FairMove[], i: number, score = 0) => ({ ...matchSignals(m, null), score, at: 1e12 - i });
    const s = matchSignals(engine, null);
    expect(s.room).toEqual(roomPicks(engine));
    expect(JSON.stringify(s.room).length).toBeLessThan(60 * engine.length);
    const engines = [0, 1, 2, 3].map((i) => at(engine, i));
    expect(playerLevel(engines, 1e12 + 1)).toEqual({ level: "watch", path: "room", reasons: [expect.stringMatching(/^the room record: 36 moves of 4 matches read /)] });
    // Beside a match at the watch bar: both reasons, and today's watch.
    const both = playerLevel([at(person, 9, FAIRPLAY.levels.watch), ...engines], 1e12 + 1);
    expect(both).toMatchObject({ level: "watch", reasons: [`a match scored ${FAIRPLAY.levels.watch}`, expect.stringMatching(/^the room record/)] });
    expect(both.path).toBeUndefined();
    // However much it reads.
    const sure = Array.from({ length: 30 }, (_, i) => at(engine, i));
    expect(roomRecord(sure.map((m) => m.room)).best).toBeGreaterThan(20);
    expect(playerLevel(sure, 1e12 + 1).level).toBe("watch");
  });
});

describe("the room's answers, kept with each pick", () => {
  const board = (people: readonly (readonly [string, string, number])[]): CrowdBoard => ({
    fenBefore: fen, legal: 27, last: null, scored: [{ move: "f1b5", expected: 0.56, loss: 0 }, { move: "d2d4", expected: 0.54, loss: 2.04 }],
    players: people.map(([playerId, move, loss]) => ({ playerId, move, loss })),
  });
  const [ann, bo, cy, di, res] = [["ann", "f1b5", 0], ["bo", "d2d4", 2.04], ["cy", "d2d4", 2.04], ["di", "f1b5", 0], ["res", "d2d4", 2.04]] as const;
  const ratings = { ann: 1900, bo: 1400, cy: 1701, di: null };

  it("how many picked each move, their ratings together and what it gave away: no name, no id; a resident only in a resident's", () => {
    const out = crowdPicks([board([ann, bo, cy, di, res])], new Set(["ann", "bo", "cy", "di", "res"]), new Set(["res"]), {}, ratings);
    const real = { f1b5: [2, 1900 + FAIRPLAY.signals.crowdRating, 0], d2d4: [2, 3101, 2] };
    expect(out.get("ann")![0]).toMatchObject({ room: real, rated: 1900 });
    expect(out.get("di")![0]).toMatchObject({ room: real, rated: FAIRPLAY.signals.crowdRating });
    expect(out.get("res")![0]!.room).toEqual({ ...real, d2d4: [3, 3101 + FAIRPLAY.signals.crowdRating, 2] });
    expect(JSON.stringify(out.get("ann"))).not.toMatch(/"(ann|bo|cy|di|res)"/);
  });

  it("a room counts only with enough others in it (room.others)", () => {
    const people = new Set(["ann", "bo", "cy", "di"]);
    const mine = crowdPicks([board([ann, bo, cy, di])], people, new Set(), {}, ratings).get("ann")![0]!;
    expect([mine.crowd, roomPicks([mine]).length]).toEqual([3, 0]);
    expect([R.others - 1, R.others].map((crowd) => roomPicks([{ ...mine, crowd }]).length)).toEqual([0, 1]);
  });

  it("one's own pick is read out of it: the same reading as a room without them", () => {
    const people = new Set(["ann", "bo", "cy", "di"]);
    const mine: FairMove = { ...crowdPicks([board([ann, bo, cy, di])], people, new Set(), {}, ratings).get("ann")![0]!, crowd: R.others };
    const { rated: _own, ...others } = { ...mine!, room: { f1b5: [1, FAIRPLAY.signals.crowdRating, 0], d2d4: [2, 3101, 2] } } as FairMove;
    expect(roomPicks([mine!])).toEqual(roomPicks([others]));
    expect(roomPicks([{ ...mine!, rated: undefined }])).not.toEqual(roomPicks([others]));
  });

  it("a position's answers are stored once for everybody in it: a long match of 100 stays as small as before they were kept", () => {
    const moves = ["f1b5", "f1c4", "d2d4", "b1c3", "a2a3", "h2h3", "d2d3", "c2c3", "f1e2", "g2g3"];
    const ids = Array.from({ length: 100 }, (_, i) => `p${i}`);
    const fair: FairMove[][] = ids.map(() => []);
    for (let r = 0; r < 20; r++) {
      const all = crowdPicks([board(ids.map((id, i) => [id, moves[(i * 7 + r) % 10]!, 1.5] as const))], new Set(ids), new Set(), {});
      ids.forEach((id, i) => fair[i]!.push(...all.get(id)!));
    }
    const size = (x: unknown) => serialize(x).length;
    const bare = fair.map((ms) => ms.map(({ room: _room, rated: _rated, top, ...m }) => ({ ...m, top: [...top!] })));
    expect(size(fair)).toBeLessThan(1.1 * size(bare));
  });
});

describe("the full file's Reader of the room record", () => {
  const game = (moves: readonly FairMove[], i: number, kept = true): CrowdGame => ({ at: 1000 - i, mode: "crowd", summary: matchSignals(moves, null), moves: kept ? moves : null, deepWait: false });
  const read = (games: CrowdGame[]) => roomReader({ duel: [], crowd: games, duelWaiting: 0 });

  it("is in the list; above 3 for an engine's matches, below 0 for a person's, the same once the moves are deleted", () => {
    expect(READERS.some((r) => r.read === roomReader && r.of.mode === "crowd")).toBe(true);
    const e = read([0, 1, 2, 3].map((i) => game(engine, i)))!;
    expect(e).toMatchObject({ games: 4, moves: 36, from: 997, to: 1000 });
    expect(e.evidence).toBeGreaterThan(3);
    expect(read([0, 1, 2, 3].map((i) => game(engine, i, false)))!.evidence).toBe(e.evidence);
    expect(read([0, 1, 2, 3, 4, 5].map((i) => game(person, i)))!.evidence).toBeLessThan(0);
  });

  it("reads the deep check's numbers where there are some", () => {
    const deep = engine.map((m): FairMove => ({ ...m, deep: { best: "b1c3", rank: 9, loss: 9, top: ["b1c3", "c2c3", "a2a3"] } }));
    expect(read([0, 1, 2].map((i) => game(deep, i)))!.evidence).not.toBe(read([0, 1, 2].map((i) => game(engine, i)))!.evidence);
  });

  it("too little says nothing", () => {
    expect(read([game(engine, 0)])).toBeNull();
    expect(read([game(engine.slice(0, 2), 0), game(person.slice(0, 2), 1)])).toBeNull();
  });
});
