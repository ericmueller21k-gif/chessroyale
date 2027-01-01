import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { mulberry32 } from "@chessroyale/core";
import { duelLevel } from "@chessroyale/anticheat";
import { applyMove, legalMoves } from "@chessroyale/chess";
import { duelMoveFromScores, duelPositions } from "@chessroyale/chess/duel";
import { clocked, counts, duelInput, levelsOf, plant, price, ready, result, rowAt, type Kind, type Line, type Ply, type Row } from "../scripts/case-exam/lines.ts";
import { Sealed, makeKeys } from "../scripts/anticheat-real/seal.ts";
import { KINDS } from "../scripts/case-exam/kinds.ts";
import { answered, cast, castOf, make, today, type Answer, type Person } from "../scripts/case-exam/run.ts";
import { calibrated, gain, honest, marks, rows, upper95, type Sitter } from "../scripts/case-exam/score.ts";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

/** A legal game of random moves with made-up scores and chances, in the shared file's shape. */
function game(n: number, rnd: () => number, rating = 1500): Line {
  const moves: string[] = [];
  let fen = START;
  for (let i = 0; i < 50; i++) {
    const legal = legalMoves(fen);
    if (!legal.length) break;
    const m = legal[Math.floor(rnd() * legal.length)]!;
    moves.push(m);
    fen = applyMove(fen, m);
  }
  const fens = duelPositions(moves);
  const lv = [rating - 400, rating, rating + 400];
  const plies: Ply[] = [];
  for (let ply = 12; ply < moves.length; ply += 2) {
    const shuffled = legalMoves(fens[ply]!).map((m) => [rnd(), m] as const).sort((a, b) => a[0] - b[0]).map(([, m]) => m);
    if (shuffled.length < 12) continue;
    let e = 0.6;
    const scored = shuffled.slice(0, 11).map((m): [string, number] => [m, (e = Math.round((e - 0.015 * rnd()) * 1e4) / 1e4)]);
    const move = moves[ply]!;
    const top = scored.slice(0, 8);
    const scores: [string, number][] = top.some(([m]) => m === move) ? top : [...top, [move, 0.3]];
    const m = duelMoveFromScores(fens[ply]!, move, ply, moves[ply - 1]!, scores.map(([k, expected]) => ({ move: k, expected })))!;
    const maia = lv.map((): Row => shuffled.slice(0, 11).map((k): [string, number] => [k, Math.round((900 * rnd()) / 11) / 1e3]));
    const more = scored.slice(8).filter(([k]) => k !== move);
    const other = [scored[9]![0], scored[0]![0], scored[2]![0]].filter((k) => k !== move);
    const j: Ply = { ply, m, scores, maia, more, other };
    plies.push({ ...j, human: price(m, maia[1]!, more) });
  }
  return { p: 7, n, day: n / 3, tc: "300+3", speed: "blitz", side: "w", rating, opp: rating + 20, score: rnd() < 0.5 ? 1 : 0, rd: 60, then: rating, ...levelsOf(rating, 60, rating), level: rating, lv, term: "Normal", moves, think: moves.map(() => 4000), clock: moves.map((_, i) => 300 - Math.floor(i / 2)), plies };
}
const career = (games: number, seed = 5) => {
  const rnd = mulberry32(seed);
  return Array.from({ length: games }, (_, n) => game(n, rnd));
};
const every: Kind = KINDS.find((k) => k.name === "every move")!;
const never: Kind = { name: "never", story: "some", start: () => () => null };

describe("the exam's players", () => {
  it("leaves a player who never asks the engine exactly as they were", () => {
    const lines = career(6);
    const got = plant(lines, never, mulberry32(1));
    expect(got.lines).toEqual(lines);
    expect(got.engine.flat()).toEqual([]);
  });

  it("gives a real move and a planted one the same fields, whatever the judge recorded when it was scored", () => {
    // (As the first parts were scored: before the judge kept a move's place and its ties.)
    const old = career(6).map((l) => ({ ...l, plies: l.plies.map((j) => ({ ...j, m: Object.fromEntries(Object.entries(j.m!).filter(([k]) => k !== "place" && k !== "ties")) as unknown as Ply["m"] })) }));
    const fields = (ls: Line[]) => new Set(ls.flatMap((l, i) => ready(l, 1, i).plies.map((j) => Object.keys(j.m!).filter((k) => k !== "recapture").join())));
    const real = fields(old);
    expect(real.size).toBe(1);
    expect([...real][0]).toContain("place");
    expect(fields(plant(old, every, mulberry32(2)).lines)).toEqual(real);
    // And the numbers are the judge's own.
    expect(old.map((l, i) => ready(l, 1, i).plies.map((j) => j.m))).toEqual(career(6).map((l) => l.plies.map((j) => j.m)));
  });

  it("halves the clock of a player who gave up their increment, once", () => {
    const l = { ...career(1)[0]!, tc: "180+2", clock: [180, 180, 89, 178, 85, 170], think: [93_000, 4_000, 6_000, 10_000, 0, 5_000] };
    const got = clocked(l);
    expect(got.clock).toEqual([90, 180, 89, 178, 85, 170]);
    expect(got.think).toEqual([1_000, 4_000, 4_000, 10_000, 0, 5_000]);
    expect(clocked(got)).toEqual(got);
  });

  it("shows no reader the planting engine or the opponent's moves, honest or planted", () => {
    const lines = career(6);
    for (const l of [...lines, ...plant(lines, every, mulberry32(2)).lines].map((x, i) => ready(x, 1, i))) {
      expect(JSON.stringify(l)).not.toContain('"other"');
      expect(l.moves.every((m, i) => (i % 2 === 0) === (m !== ""))).toBe(true);
      expect(l.lv).toContain(l.level);
      if (l.top !== undefined) expect(l.lv).toContain(l.top);
      for (const j of l.plies) {
        if (!j.scores) continue;
        // The move played is among the judge's scores, ninth at most, and never repeated in `more`.
        expect(j.scores.length).toBeLessThanOrEqual(9);
        expect(j.scores.map(([m]) => m)).toContain(l.moves[j.ply]);
        expect(j.m!.move).toBe(l.moves[j.ply]);
        const nearGood = j.m!.classes.near.length + j.m!.classes.good.length;
        if (nearGood < 8) expect(j.more ?? []).toEqual([]);
        for (const [m] of j.more ?? []) expect(j.scores.some(([k]) => k === m)).toBe(false);
      }
    }
  });

  it("reads an honest player the same before and after the preparation", () => {
    const lines = career(12);
    const verdict = (ls: Line[]) => duelLevel(ls.map(duelInput), 1500, 1e12).signals.evidence;
    const seen = lines.map((l, i) => ready({ ...l, day: 25 * Math.sqrt(i / 12) }, 1, i));
    expect(seen.map(duelInput)).toEqual(lines.map((l, i) => ({ ...duelInput(l), at: duelInput(seen[i]!).at })));
    expect(verdict(seen)).toBe(verdict(lines));
    expect(seen.map((l) => l.day)).toEqual([0, 0.33, 0.67, 1, 1.33, 1.67, 2, 2.33, 2.67, 3, 3.33, 3.67]);
  });

  it("swaps in the engine's moves on counted plies and takes the honest move out", () => {
    const lines = career(4);
    const { lines: got, engine } = plant(lines, every, mulberry32(3));
    let swapped = 0;
    got.forEach((l, g) => {
      const counted = lines[g]!.plies.filter(counts).map((j) => j.ply);
      expect(engine[g]!.length).toBeGreaterThan(0);
      for (const ply of engine[g]!) {
        expect(counted).toContain(ply);
        const [was, now] = [lines[g]!.plies.find((j) => j.ply === ply)!, l.plies.find((j) => j.ply === ply)!];
        expect([...was.other!, ...was.scores!.map(([m]) => m)]).toContain(l.moves[ply]);
        if (was.m!.move !== now.m!.move && !was.scores!.slice(0, 8).some(([m]) => m === was.m!.move)) {
          expect(now.scores!.some(([m]) => m === was.m!.move)).toBe(false);
          swapped++;
        }
      }
    });
    expect(swapped).toBeGreaterThan(0);
  });

  it("lets an engine user's rating climb, the opponents' with it, and sets the level by the game's own rules", () => {
    const { lines } = plant(career(40), every, mulberry32(4));
    const last = lines.at(-1)!;
    expect(last.rating).toBeGreaterThan(1600);
    expect(last.opp - last.rating).toBeCloseTo(20, 6);
    expect(last.level).toBe(levelsOf(last.rating, 60, last.then).level);
  });

  it("moves results to the expected score, never past it", () => {
    const rnd = mulberry32(6);
    const mean = (was: number, now: number) => {
      let t = 0;
      for (let i = 0; i < 40_000; i++) t += result(rnd() < was ? 1 : 0, was, now, rnd());
      return t / 40_000;
    };
    expect(mean(0.5, 0.9)).toBeCloseTo(0.9, 1.5);
    expect(mean(0.5, 0.2)).toBeCloseTo(0.2, 1.5);
    expect(result(1, 0.5, 0.5, 0)).toBe(1);
  });

  it("reads Maia between the levels asked, and never past them", () => {
    const rows: Row[] = [[["e2e4", 0.4]], [["e2e4", 0.1]]];
    expect(rowAt(rows, [1000, 1400], 1200)[0]![1]).toBeCloseTo(0.2, 3);
    expect(rowAt(rows, [1000, 1400], 900)).toBe(rows[0]);
    expect(rowAt(rows, [1000, 1400], 2000)).toBe(rows[1]);
  });

  it("plays runs of 2 to 8 moves in most games (Eric's spikes)", () => {
    const pick = KINDS.find((k) => k.name === "runs of 2 to 8 moves, most games")!.start(mulberry32(8));
    let games = 0;
    for (let g = 0; g < 400; g++) {
      const on = Array.from({ length: 24 }, (_, k) => pick({ game: g, k, engine: ["e2e4"] } as never) !== null);
      const n = on.filter(Boolean).length;
      if (n) games++;
      expect(n === 0 || (n >= 2 && n <= 16)).toBe(true);
    }
    expect(games / 400).toBeGreaterThan(0.7);
    expect(games / 400).toBeLessThan(0.9);
  });
});

describe("the exam's marks", () => {
  const sitter = (p: number, kind: string | null, today: boolean, reader: boolean, engine = reader ? 0.9 : 0.05, tags: string[] = []): Sitter => {
    const at = { today: { flag: today }, reader: { flag: reader, engine, enough: true } };
    return { p, base: p % 1000, kind, rating: 1500, speed: "blitz", tags, weight: 1, at: { 30: at, 60: at, 90: at } };
  };

  it("gives exact limits: none of 3,000 shows at most 1.0 per 1,000", () => {
    expect(1000 * upper95(0, 3000)).toBeCloseTo(0.998, 2);
    expect(1000 * upper95(4, 2000)).toBeCloseTo(4.57, 1);
    expect(upper95(5, 5)).toBe(1);
  });

  it("counts the honest flagged and pairs the catch by person", () => {
    const all = [...Array.from({ length: 1000 }, (_, i) => sitter(i, null, i < 1, i < 2)), ...Array.from({ length: 200 }, (_, i) => sitter(5000 + i, "a", i < 40, i < 100))];
    expect(honest(all, 30)).toMatchObject({ n: 1000, today: 1, reader: 2 });
    const g = gain(all, 30);
    expect(g.gain).toBeCloseTo(0.3, 6);
    expect(g.low).toBeGreaterThan(0.2);
    expect(g.high).toBeLessThan(0.4);
  });

  it("counts a player it can't tell as not caught", () => {
    const s = sitter(1, "a", false, true);
    s.at[30] = { today: { flag: false }, reader: { flag: true, engine: 0.9, enough: false } };
    expect(gain([s], 30).reader).toBe(0);
  });

  it("reads a percentage at the share of engine users assumed", () => {
    const all = [...Array.from({ length: 1000 }, (_, i) => sitter(i, null, false, false, i < 10 ? 0.9 : 0.01)), ...Array.from({ length: 100 }, (_, i) => sitter(5000 + i, "a", false, true, i < 90 ? 0.9 : 0.2))];
    // 1% of honest and 90% of engine users are called 90%: at 5% engine users that's 0.045 / (0.045 + 0.0095).
    expect(calibrated(all, 30, 0.05, 0.85, 0.95).true).toBeCloseTo(0.826, 2);
  });

  it("shows every kind with the people behind it, and counts the kinds marked light neither way", () => {
    expect(KINDS.filter((k) => k.light).map((k) => k.name)).toEqual(["10% of moves", "sits at 2200, a human-like engine"]);
    const honestOnes = Array.from({ length: 2000 }, (_, i) => sitter(i, null, false, false));
    const caughtOnes = Array.from({ length: 100 }, (_, i) => sitter(5000 + i, "a", false, true));
    const like = Array.from({ length: 50 }, (_, i) => sitter(7000 + (i % 25), "like people", false, false));
    const set = { kept: [], spikes: [], light: ["like people"], rows: [] };
    expect(marks([...honestOnes, ...caughtOnes, ...like], set)).toEqual(marks([...honestOnes, ...caughtOnes], set));
    expect(rows([...honestOnes, ...caughtOnes, ...like], set)).toEqual([
      "a: 100 engine users from 100 people; 30 games 0 to 100% of 100, 60 games 0 to 100% of 100, 90 games 0 to 100% of 100",
      "like people (counts neither way): 50 engine users from 25 people; 30 games 0 to 0% of 50, 60 games 0 to 0% of 50, 90 games 0 to 0% of 50",
    ]);
  });

  it("fails a program that flags more honest people than today's rules by two", () => {
    const users = Array.from({ length: 200 }, (_, i) => sitter(5000 + i, i % 2 ? "a" : "kept", false, true));
    const set = { kept: ["kept"], spikes: ["a"], light: [], rows: ["new"] };
    const crowd = (flagged: number) => Array.from({ length: 2000 }, (_, i) => sitter(i, null, false, i < flagged, undefined, i > 1800 ? ["new"] : []));
    const met = (flagged: number) => marks([...crowd(flagged), ...users], set).find((m) => m.mark === "honest, 30 games")!.met;
    expect(met(1)).toBe(true);
    expect(met(2)).toBe(false);
    expect(marks([...crowd(0), ...users], set).filter((m) => m.mark.startsWith("catch")).every((m) => m.met)).toBe(true);
  });
});

describe("players who sit at 2200", () => {
  it("play decent moves, seldom the engine's first", () => {
    const lines = career(12).map((l) => ({ ...l, rating: 2200, opp: 2200 }));
    for (const k of KINDS.filter((x) => x.rated)) {
      const got = plant(lines, k, mulberry32(8));
      const asked = got.lines.flatMap((l, i) => l.plies.filter((j) => got.engine[i]!.includes(j.ply)).map((j) => j.m!));
      expect(asked.length).toBeGreaterThan(50);
      if (k.name.includes("set loss") || k.name.includes("4th")) {
        expect(Math.max(...asked.map((m) => m.loss))).toBeLessThanOrEqual(10);
        expect(asked.filter((m) => m.loss === 0).length / asked.length).toBeLessThan(0.1);
      }
    }
  });
});

describe("the exam's files", () => {
  const who = (p: number, extra?: string): Person => ({ p, set: "exam", band: 1500, clock: "blitz", tags: ["new"], weight: 2, ...(extra ? { extra } : {}) });
  const numbers = () => {
    const seen = new Map<string, number>();
    return (k: string) => seen.get(k) ?? (seen.set(k, 100 + seen.size), 100 + seen.size - 1);
  };

  it("seats each honest player once and an engine user a kind beside them, in the order played", () => {
    const lines = career(5);
    const people = [{ who: who(7), lines: [lines[3]!, lines[0]!, lines[4]!, lines[1]!, lines[2]!] }, { who: who(8, "new"), lines: career(4, 9) }];
    const got = [...cast(people, new Map([[7, [every, never]]]), numbers(), 1)];
    expect(got.map((x) => [x.answer.p, x.answer.base, x.answer.mark, x.answer.kind, x.answer.weight])).toEqual([
      [100, 100, "clean", undefined, 2],
      [101, 100, undefined, "every move", 0],
      [102, 100, undefined, "never", 0],
      [103, 103, "clean", undefined, 0],
    ]);
    for (const { answer, lines: l } of got) {
      expect(l.map((x) => x.n)).toEqual(l.map((_, i) => i));
      expect(l.every((x) => x.p === answer.p)).toBe(true);
    }
    // (Nothing in a line says who was planted: one who never asked reads like the player they came from.)
    expect(got[2]!.lines.map((l) => ({ ...l, p: 100 }))).toEqual(got[0]!.lines);
    // The engine's plies are the answers', one list a game, each a move of the player's own side.
    expect(got[1]!.answer.engine).toHaveLength(5);
    got[1]!.answer.engine!.forEach((plies, i) => expect(plies.every((x) => got[1]!.lines[i]!.moves[x])).toBe(true));
    expect(JSON.stringify(got[0]!.answer)).not.toContain("story");
  });

  it("plants every kind in as many people as asked, runs twice as many, no kind twice in one", () => {
    const people = Array.from({ length: 40 }, (_, i) => ({ p: i + 1, rating: 1000 + 40 * i }));
    const got = castOf(people, KINDS, 20, mulberry32(3));
    const near = people.filter((x) => x.rating >= 2000 && x.rating <= 2400).map((x) => x.p);
    for (const k of KINDS) {
      const who = [...got].filter(([, x]) => x.includes(k)).map(([p]) => p);
      expect(who.length).toBe(k.rated ? near.length : k.story === "spikes" ? 40 : 20);
      if (k.rated) expect(who.every((p) => near.includes(p))).toBe(true);
    }
    for (const ks of got.values()) expect(new Set(ks).size).toBe(ks.length);
    const each = people.map((x) => got.get(x.p)?.length ?? 0);
    expect(Math.max(...each) - Math.min(...each)).toBeLessThanOrEqual(1);
  });

  it("reads today's rules after each game, and only where the player has the games", () => {
    const lines = career(30).map((l, i) => ready(l, 1, i));
    // (Asked of the judge's own engine: the made-up second engine's first choice is the judge's tenth.)
    const alone = career(30).map((l) => ({ ...l, plies: l.plies.map(({ other: _, ...j }) => j) }));
    const planted = plant(alone, every, mulberry32(4)).lines.map((l, i) => ready(l, 1, i));
    expect(Object.keys(today(lines))).toEqual(["30"]);
    // (A few unreadable games don't cost a player their row.)
    expect(Object.keys(today(lines.slice(0, 27)))).toEqual(["30"]);
    expect(today(lines.slice(0, 26))).toEqual({});
    expect(today(planted)[30]!.flag).toBe(true);
  });

  it("scores a program only when it answers for every player once", () => {
    const row = (p: number | string) => ({ p, flag: false, engine: 0.1, enough: true });
    expect(answered([row("5"), row(6)], [5, 6]).get(5)).toEqual({ flag: false, engine: 0.1, enough: true });
    expect(answered([{ ...row(5), engine: 1 + 1e-14 }], [5]).get(5)!.engine).toBe(1);
    expect(() => answered([row(5)], [5, 6])).toThrow("1 of 2 players are missing");
    expect(() => answered([row(5), row("5")], [5, 6])).toThrow("twice");
    expect(() => answered([row(7)], [5, 6])).toThrow("unknown");
    expect(() => answered([{ ...row(5), engine: NaN }], [5])).toThrow("can't be read");
  });

  it("makes the same files from the same sealed parts, whatever folders they came in, and no engine user from a marked player", async () => {
    const dir = mkdtempSync(tmpdir() + "/case-exam-");
    try {
      const pub = makeKeys(dir + "/");
      const table = new Sealed(dir + "/people-table-learn-to0.sealed", pub);
      table.line(JSON.stringify([1, 2, 3].map((p) => ({ ...who(p), alt: p !== 3 }))));
      const made: string[] = [];
      for (const folders of [["a", "b"], ["z", "c"]]) {
        folders.forEach((f, i) => {
          mkdirSync(`${dir}/${folders.join("")}/${f}`, { recursive: true });
          const part = new Sealed(`${dir}/${folders.join("")}/${f}/people-learn-${i}-to0.sealed`, pub);
          for (const p of [1, 2, 3]) for (const l of career(30, p)) if (l.n % 2 === i) part.line(JSON.stringify({ ...l, p, plies: p === 3 ? l.plies.map(({ other: _, ...j }) => j) : l.plies }));
          part.line(JSON.stringify({ p: 1, n: 99, error: "missing" }));
        });
        const out = `${dir}/out-${folders.join("")}`;
        await make(`${dir}/${folders.join("")}`, dir + "/people-table-learn-to0.sealed", dir + "/key.pem", out, 5, 1, new Set([2]), [every]);
        made.push(readFileSync(out + "/answers.jsonl", "utf8") + gunzipSync(readFileSync(out + "/players.jsonl.gz")).toString("utf8"));
      }
      expect(made[1]).toBe(made[0]);
      const answers = made[0]!.split("\n").slice(0, 4).map((l) => JSON.parse(l) as Answer);
      expect(answers.map((a) => a.kind ?? a.mark).sort()).toEqual(["clean", "clean", "every move", "marked"]);
      // (Made from the one player with the second engine's read and no mark.)
      const from = answers.find((a) => a.kind)!.base;
      expect(answers.find((a) => a.p === from)).toMatchObject({ mark: "clean", alt: true });
      expect(made[0]!.split("\n").slice(4).filter(Boolean)).toHaveLength(4 * 30);
    } finally {
      rmSync(dir, { recursive: true });
    }
  }, 60_000);
});
