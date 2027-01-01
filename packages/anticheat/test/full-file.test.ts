import { describe, expect, it } from "vitest";
import { FAIRPLAY } from "@chessroyale/core";
import { addUp, duelKeep, fullFile, inWords, matchSignals, shareEvidence, type CrowdGame, type DuelGameInput, type DuelMove, type FairMove, type PlayerGames, type Reading } from "../src/index.ts";

/** The full file (Jan 1, 2027; full-file.ts): every Reader over every stored game, added up without counting the same moves twice. */

const HOUR = 3_600_000;
const NOW = 1000 * HOUR;
const move = (ply: number, loss: number, human: readonly [number, number]): DuelMove => ({ ply, move: "a2a3", best: loss === 0 ? "a2a3" : "b2b3", loss, rank: loss === 0 ? 1 : 2, bestExp: 0.55, gap: 3, near: 1, sound: 3, legal: 30, thinkMs: 4000, human });
/** The `k`th newest game: `share` of its 24 moves the engine's where a person finds it 6% of the time, the rest a person's own. */
const duel = (k: number, share: number, o: Partial<DuelGameInput> = {}): DuelGameInput => ({
  id: `G${k}`,
  at: NOW - k * HOUR,
  moves: Array.from({ length: 24 }, (_, i) => (i < share * 24 ? move(8 + 2 * i, 0, [0.06, 0.24]) : move(8 + 2 * i, [0, 4, 12, 0, 2, 25, 0, 3, 8, 0][i % 10]!, [0.5, 0.3]))),
  source: "devices",
  score: 1,
  rating: 1500,
  opp: 1500,
  rd: 60,
  level: 1620,
  ...o,
});
const pick = (i: number, engine: boolean): FairMove => ({ ply: 14 + 2 * i, fen: "", move: engine ? "f1b5" : "a2a3", best: "f1b5", loss: engine ? 0 : 12, bestExp: 0.55, near: 1, gap: 3, crowd: 40, crowdFound: engine ? 4 : 24, thinkMs: 5000, away: 0, legal: 27 });
const match = (k: number, engine: boolean, n = 12): CrowdGame => {
  const moves = Array.from({ length: n }, (_, i) => pick(i, engine));
  return { at: NOW - k * HOUR, mode: "crowd", summary: matchSignals(moves, 1500), moves, deepWait: false };
};
const list = <T>(n: number, f: (k: number) => T) => Array.from({ length: n }, (_, k) => f(k));
const games = (o: Partial<PlayerGames>): PlayerGames => ({ duel: [], crowd: [], duelWaiting: 0, ...o });
const evidence = (f: ReturnType<typeof fullFile>, name: string) => f.readings.find((r) => r.name === name)?.evidence;

describe("the evidence of some moves", () => {
  it("is above 0 for an engine user's, below 0 for a person's, 0 for none", () => {
    expect(shareEvidence([])).toBe(0);
    expect(shareEvidence(Array(20).fill(5))).toBeGreaterThan(20);
    expect(shareEvidence(Array(20).fill(0.3))).toBeLessThan(-1);
  });

  it("sees a part-time user: a fifth of the moves the engine's, the rest a person's", () => {
    // (A person's own moves average a ratio of 1: here 0.5 and 1.5 in turn.)
    expect(shareEvidence([...Array(20).fill(12), ...list(80, (i) => (i % 2 ? 0.5 : 1.5))])).toBeGreaterThan(10);
  });

  it("people who play as the model says they do read 20 to 1 or more in under 1 of 20, however many games", () => {
    let x = 7;
    const random = () => (x = (x * 16807) % 2147483647) / 2147483647;
    const person = (n: number) =>
      Array.from({ length: n }, (_, k) => ({
        ...duel(k, 0),
        moves: Array.from({ length: 24 }, (_, i) => {
          const human: readonly [number, number] = random() < 0.3 ? [0.1, 0.3] : [0.5, 0.3];
          const r = random();
          return move(8 + 2 * i, r < human[0] ? 0 : r < human[0] + human[1] ? 4 : 25, human);
        }),
      }));
    for (const n of [5, 30]) expect(list(300, () => fullFile(games({ duel: person(n) })).sum).filter((e) => e >= 3).length).toBeLessThan(15);
  });

  it("stays a number for hundreds of games", () => {
    expect(Number.isFinite(shareEvidence(Array(5000).fill(15)))).toBe(true);
    expect(Number.isFinite(shareEvidence(Array(5000).fill(0.01)))).toBe(true);
  });

  it("in words: both ways, and nothing when it says nothing", () => {
    expect(inWords(3)).toBe("about 20 times likelier from an engine user than from an honest player of that level");
    expect(inWords(-1.1)).toBe("about 3 times likelier from an honest player of that level than from an engine user");
    expect(inWords(0.3)).toBe("no likelier from an engine user than from an honest player of that level");
    expect(inWords(40)).toContain("more than 1,000 times");
  });
});

describe("the full file", () => {
  it("an engine user's games read high in both modes, a person's below 0", () => {
    const cheat = fullFile(games({ duel: list(12, (k) => duel(k, 1)), crowd: list(5, (k) => match(k, true)) }));
    expect(evidence(cheat, "1 v 1, against their level")).toBeGreaterThan(20);
    expect(evidence(cheat, "Crowd, match scores")).toBeGreaterThan(5);
    expect(cheat.sum).toBeGreaterThan(20);
    const person = fullFile(games({ duel: list(12, (k) => duel(k, 0)), crowd: list(5, (k) => match(k, false)) }));
    expect(evidence(person, "1 v 1, against their level")).toBeLessThan(0);
    expect(evidence(person, "Crowd, match scores")).toBeLessThan(0);
    expect(person.sum).toBeLessThan(0);
  });

  it("the newest games and the older ones are read apart, no game by both; a cleared game is left out and said so", () => {
    const w = FAIRPLAY.duel.windowGames;
    const old = list(8, (k) => duel(w + k, 1));
    const f = fullFile(games({ duel: [...list(w, (k) => duel(k, 0)), ...old] }));
    const [newest, older] = ["1 v 1, against their level", "1 v 1, older games"].map((n) => f.readings.find((r) => r.name === n)!);
    expect([newest!.games, older!.games]).toEqual([w, 8]);
    expect(newest!.from).toBeGreaterThan(older!.to);
    expect(newest!.evidence).toBeLessThan(0);
    expect(older!.evidence).toBeGreaterThan(20);
    const cleared = fullFile(games({ duel: [...list(w, (k) => duel(k, 0)), ...old.map((g) => ({ ...g, moves: [], kept: duelKeep(g) }))] }));
    expect(evidence(cleared, "1 v 1, older games")).toBeUndefined();
    expect(cleared.missing).toContain("8 games of 1 v 1 left out: cleared, so their moves are deleted.");
  });

  it("a game past Maia's range is left out and said so: strong is not an engine", () => {
    const f = fullFile(games({ duel: list(6, (k) => duel(k, 1, { above: true, level: FAIRPLAY.duel.human.levelMax, rating: 2600 })) }));
    expect(f.readings).toEqual([]);
    expect(f.sum).toBe(0);
    expect(f.missing.join(" ")).toContain(`6 games of 1 v 1 left out: past ${FAIRPLAY.duel.human.levelMax}`);
  });

  it("a game's first 4 judged moves never count: a person who prepared them reads the same", () => {
    const own = list(8, (k) => duel(k, 0));
    const prepared = own.map((g) => ({ ...g, moves: g.moves.map((m, i) => (i < 4 ? move(m.ply, 0, [0.06, 0.24]) : m)) }));
    expect(fullFile(games({ duel: prepared })).readings).toEqual(fullFile(games({ duel: own })).readings);
  });

  it("games that give no reading are said so: an improver's, not priced yet at the top of their rating", () => {
    const climbing = { level: 1500, top: 1620 };
    const f = fullFile(games({ duel: list(6, (k) => duel(k, 1, climbing)) }));
    expect(f.readings).toEqual([]);
    expect(f.missing).toContain("6 games of 1 v 1 left out: no counted move past the first 4, or none priced yet at the level a review reads.");
    const priced = list(6, (k) => duel(k, 1, climbing)).map((g) => ({ ...g, moves: g.moves.map((m) => ({ ...m, humanTop: [0.5, 0.3] as const })) }));
    expect(evidence(fullFile(games({ duel: priced })), "1 v 1, against their level")).toBeLessThan(evidence(fullFile(games({ duel: list(6, (k) => duel(k, 1)) })), "1 v 1, against their level")!);
  });

  it("the deep check's numbers stand where it read a game", () => {
    const f = fullFile(games({ duel: list(6, (k) => duel(k, 1, { deep: duel(k, 0).moves })) }));
    expect(evidence(f, "1 v 1, against their level")).toBeLessThan(0);
    expect(f.games.deep).toBe(6);
  });

  it("too few games say nothing, and what's still coming is counted", () => {
    const f = fullFile(games({ duel: [duel(0, 1, { deepWait: true })], crowd: [match(0, true), match(1, true, 2)], duelWaiting: 2 }));
    expect(f.readings).toEqual([]);
    expect(f.waiting).toBe(3);
    expect(f.missing).toEqual([
      "Too little in their 1 v 1 games for any check to say anything.",
      "Too little in their crowd matches for any check to say anything.",
      "2 games of 1 v 1 still waiting for some of their numbers.",
      "1 game still waiting for the deep check.",
      "1 crowd match left out of the match scores: fewer than 4 counted moves.",
    ]);
    expect(fullFile(games({})).missing).toEqual(["No checked 1 v 1 games.", "No crowd matches."]);
  });

  it("says it when one mode has too little to read and the other has a reading; a short match whose moves are deleted is counted once; the deep check's count is of the games whose moves are kept", () => {
    const five = list(5, (k) => match(k, true));
    const gone = (g: CrowdGame): CrowdGame => ({ ...g, moves: null, summary: { ...g.summary, deepChecked: 3 } });
    const f = fullFile(games({ duel: [duel(0, 1, { deep: duel(0, 1).moves }), duel(1, 1)], crowd: [...five, gone(match(6, true)), gone(match(7, true, 2))] }));
    expect(f.missing).toEqual([
      "Too little in their 1 v 1 games for any check to say anything.",
      "1 crowd match read from its summary: the moves are deleted.",
      "1 crowd match left out of the match scores: fewer than 4 counted moves.",
    ]);
    expect(f.games).toEqual({ duel: 2, crowd: 7, deep: 1 });
  });

  it("checks of the same games are averaged, different games added: a check said twice, or one over all the games, never adds the same games again", () => {
    const newest = { mode: "1 v 1", part: "newest" } as const;
    const older = { mode: "1 v 1", part: "older" } as const;
    const all = { mode: "1 v 1" } as const;
    const crowd = { mode: "crowd" } as const;
    // (An average of how much likelier, 30 to 1 and 2 to 1 being 16 to 1: a weak reading beside a strong one takes at most the log of their number.)
    expect(addUp([{ of: newest, evidence: Math.log(30) }, { of: newest, evidence: Math.log(2) }, { of: older, evidence: 1 }, { of: crowd, evidence: -1 }])).toBeCloseTo(Math.log(16), 2);
    expect(addUp([{ of: newest, evidence: 10 }, { of: newest, evidence: -50 }])).toBeCloseTo(10 - Math.log(2), 2);
    expect(addUp([{ of: newest, evidence: 4 }, { of: newest, evidence: 4 }])).toBe(4);
    expect(addUp([{ of: newest, evidence: 4 }, { of: older, evidence: 2 }, { of: all, evidence: 6 }])).toBe(6);
    expect(addUp([{ of: all, evidence: 3 }])).toBe(3);
    expect(addUp([])).toBe(0);
  });

  it("a new check is one line in the list; one that gives no number is left out", () => {
    const say = (evidence: number): Reading => ({ name: "New", evidence, games: 1, moves: 1, from: 0, to: 1, said: "" });
    expect(fullFile(games({}), [{ read: () => say(2), of: { mode: "crowd" } }, { read: () => say(NaN), of: { mode: "crowd" } }, { read: () => null, of: { mode: "1 v 1" } }])).toMatchObject({ readings: [{ name: "New" }], sum: 2 });
  });

  it("Squads' matches are read pick by pick from what each match kept, its moves deleted; a room's matches aren't", () => {
    const squads = (k: number, engine: boolean): CrowdGame => {
      const moves = Array.from({ length: 16 }, (_, i): FairMove => ({ ...pick(i, engine), ply: 20 + 2 * i, loss: engine ? 0 : [0, 3, 8, 12][i % 4]!, crowd: 0, crowdFound: 0 }));
      return { at: NOW - k * HOUR, mode: "squads", summary: JSON.parse(JSON.stringify(matchSignals(moves, 1500))), moves: null, deepWait: false };
    };
    const read = (f: ReturnType<typeof fullFile>) => f.readings.find((r) => r.name === "Squads, every pick");
    expect(read(fullFile(games({ crowd: list(4, (k) => squads(k, true)) })))).toMatchObject({ games: 4, moves: 64, of: { mode: "crowd" } });
    expect(read(fullFile(games({ crowd: list(4, (k) => squads(k, true)) })))!.evidence).toBeGreaterThan(3);
    expect(read(fullFile(games({ crowd: list(4, (k) => squads(k, false)) })))!.evidence).toBeLessThan(0);
    // 50 v 50 keeps no such counts, and another mode without a room (a raid alone) isn't Squads.
    expect(match(0, true).summary.tally).toBeUndefined();
    expect(read(fullFile(games({ crowd: [...list(4, (k) => match(k, true)), ...list(4, (k) => ({ ...squads(k, true), mode: "boss" }))] })))).toBeUndefined();
  });

  it("a check on trial is kept apart: out of the readings and the sum", () => {
    const say = (name: string, evidence: number): Reading => ({ name, evidence, games: 1, moves: 1, from: 0, to: 1, said: "" });
    const f = fullFile(games({}), [{ read: () => say("Proven", 2), of: { mode: "crowd" } }, { read: () => say("New", 9), of: { mode: "1 v 1" }, trial: true }]);
    expect(f).toMatchObject({ readings: [{ name: "Proven" }], sum: 2, trial: [{ name: "New", evidence: 9 }] });
    // Plain answers, the first on trial: slow ones show only there.
    const slow = list(5, (k) => duel(k, 0, { speed: "blitz", moves: Array.from({ length: 24 }, (_, i) => ({ ...move(12 + 2 * i, 0, [0.5, 0.3]), clockMs: 120_000, thinkMs: i % 4 ? 1500 + 200 * i : 4500, ...(i % 4 ? {} : { legal: 1 }) })) }));
    const real = fullFile(games({ duel: slow }));
    expect(real.trial).toMatchObject([{ name: "1 v 1, plain answers", moves: 30 }]);
    expect(real.readings.map((r) => r.name)).not.toContain("1 v 1, plain answers");
    // Quick moves priced at the lower level too: the same.
    const quick = list(3, (k) => duel(k, 0, { rating: 2200, level: 2320, low: 1520, moves: Array.from({ length: 20 }, (_, i) => ({ ...move(12 + 2 * i, 0, [0.06, 0.24]), clockMs: 120_000, thinkMs: 1000, humanPlayed: 0.1, humanLow: 0.3 })) }));
    const q = fullFile(games({ duel: quick }));
    expect(q.trial.map((r) => r.name)).toContain("1 v 1, quick moves");
    expect(q.readings.map((r) => r.name)).not.toContain("1 v 1, quick moves");
  });
});
