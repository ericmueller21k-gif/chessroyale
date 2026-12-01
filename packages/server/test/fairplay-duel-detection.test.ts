import { describe, expect, it } from "vitest";
import { FAIRPLAY, RANKED_1V1, duelAnchorLevel } from "@chessroyale/core";
import { START_FEN, applyMove, legalMoves, type JudgeReport } from "@chessroyale/chess";
import { duelJudgePlies, duelPositions } from "@chessroyale/chess/duel";
import { createGuest, ensureSchema } from "../src/accounts.ts";
import { caseDetail } from "../src/admin.ts";
import { caseOf, decide, reportPlayer } from "../src/fairplay.ts";
import { acceptJudging, checkDuelGames, duelDigestLine, duelFlagList, duelRelevel, duelRun, duelServerRun, judgeAsks, judgeRequest, residentHuman, residentJudging, residentsHumanList, residentsJudgeList, settleGame } from "../src/fairplay-duel.ts";
import type { DeepSearch } from "../src/fairplay-deep.ts";
import { recordDuel, type FinishedDuel } from "../src/ranked.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * Ranked 1 v 1's automatic checks (fairplay-duel.ts; Eric, Dec 1): both players' devices score a finished game, each player's moves taken
 * from the other's device and checked against their own's; a dispute or a missing device asks for the engine server, in core's order and
 * within 1 v 1's share of the day's budget; a player whose games read as an engine's goes to review, never a ban.
 */

const T0 = 1_800_000_000_000;
const MIN = 60_000;

/** A long legal game (no early end), the same for a seed: a move picked from the legal ones by a simple generator. */
function line(seed: number, plies = 60): string[] {
  let x = seed;
  const moves: string[] = [];
  let fen = START_FEN;
  for (let i = 0; i < plies; i++) {
    const legal = legalMoves(fen);
    if (!legal.length) break;
    x = (x * 1103515245 + 12345) % 2147483648;
    const m = legal[x % legal.length]!;
    moves.push(m);
    fen = applyMove(fen, m);
  }
  return moves;
}

/**
 * A device's report for one ply, as the judge's job makes one: the top 8 moves (each legal move's score from `score`), then the pick if
 * outside them. `score(move, played)`: the mover's expected score.
 */
function report(fen: string, played: string, score: (m: string, played: boolean) => number): JudgeReport {
  const all = legalMoves(fen).map((m) => ({ move: m, expected: score(m, m === played) }));
  const top = [...all].sort((a, b) => b.expected - a.expected).slice(0, 8);
  return { top, extra: top.some((t) => t.move === played) ? [] : [all.find((a) => a.move === played)!] };
}
const hash = (m: string) => [...m].reduce((a, ch) => a + ch.charCodeAt(0), 0);
/** An engine user's numbers: the played move the best by 5+ points (not an only move), the rest spread below. */
const engine = (m: string, played: boolean) => (played ? 0.56 : 0.5 - (hash(m) % 30) / 100);
/** An honest player's: the played move 6 points behind the best in every other position of theirs. */
const human = (ply: number) => (m: string, played: boolean) => (played ? (Math.floor(ply / 2) % 2 === 0 ? 0.5 : 0.56) : 0.56 - (hash(m) % 30) / 100);

/** Both devices' reports for a game: `w` scores White's moves this way, `b` Black's. */
function reports(moves: string[], who: { w: (ply: number) => (m: string, p: boolean) => number; b: (ply: number) => (m: string, p: boolean) => number }) {
  const fens = duelPositions(moves);
  return Object.fromEntries(duelJudgePlies(moves).map((p) => [String(p), report(fens[p]!, moves[p]!, (p % 2 === 0 ? who.w : who.b)(p))]));
}

/** Maia's chances as our residents' program would price a side: [near the engine's best, good] (a person almost never finds it, or plays it plainly). */
const RARE = [0.03, 0.12] as const;
const PLAIN = [0.5, 0.3] as const;

/** Our residents' program pricing every side waiting (the human-move check), each side's moves at the chances given for it. */
async function price(sql: Awaited<ReturnType<typeof setup>>["sql"], at: { w: readonly [number, number]; b: readonly [number, number] }, now: number) {
  for (let i = 0; i < 50; i++) {
    const { sides } = await residentsHumanList(sql, 20);
    if (!sides.length) return;
    for (const s of sides) await residentHuman(sql, { game: s.game, side: s.side, level: s.level, back: s.back, prices: Object.fromEntries(s.plies.map((p) => [p.ply, [at[s.side][0], at[s.side][1], at[s.side][0]]])) }, now);
  }
}

async function setup() {
  const { sql } = memoryDb();
  await ensureSchema(sql);
  const ann = (await createGuest(sql, T0, "Ann")).user;
  const bob = (await createGuest(sql, T0, "Bob")).user;
  let n = 0;
  const play = async (moves: string[], endedAt: number, players = { w: ann.id, b: bob.id }, result: FinishedDuel["result"] = "1-0") => {
    // (Its code, the id's first 5 letters, as a report names it.)
    const id = `G${"ABCDEFGHJKLMNPQRSTUVWXYZ"[n++ % 24]}AAA-${endedAt}`;
    await recordDuel(sql, { id, players, control: "blitz", result, reason: "resign", moves, times: moves.map(() => 3000), startedAt: endedAt - 5 * MIN, endedAt } satisfies FinishedDuel, async () => false);
    return id;
  };
  return { sql, ann, bob, play };
}
const row = (sql: Awaited<ReturnType<typeof setup>>["sql"], id: string) =>
  sql.first<{ checked: string | null; judged: string | null; fair_at: number | null; server_wait: number; pre: string | null }>("SELECT checked, judged, fair_at, server_wait, pre FROM ranked_1v1_games WHERE id = ?", id);

describe("both devices score a finished game", () => {
  it("the request names every ply from the book on, both sides'; the game keeps each side's rating before it", async () => {
    const { sql, play } = await setup();
    const moves = line(1);
    const id = await play(moves, T0);
    const req = judgeRequest(id, moves)!;
    expect(req.plies[0]).toBe(FAIRPLAY.signals.bookPlies);
    expect(req.plies.length).toBe(moves.length - FAIRPLAY.signals.bookPlies);
    expect(JSON.parse((await row(sql, id))!.pre!)).toEqual({ w: { r: 1500, rd: 350, g: 0 }, b: { r: 1500, rd: 350, g: 0 } });
    expect(judgeRequest("X", moves.slice(0, 6))).toBeNull();
  });

  it("both alike: settled at once, each player's moves from the other's device, agreed", async () => {
    const { sql, ann, bob, play } = await setup();
    const moves = line(2);
    const id = await play(moves, T0);
    const r = reports(moves, { w: () => engine, b: human });
    expect(await acceptJudging(sql, ann, { game: id, reports: r }, T0 + MIN)).toMatchObject({ ok: true, settled: false });
    expect((await row(sql, id))!.judged).not.toBeNull();
    expect(await acceptJudging(sql, bob, { game: id, reports: r }, T0 + 2 * MIN)).toMatchObject({ ok: true, settled: true });
    const g = (await row(sql, id))!;
    expect(g.judged).toBeNull();
    expect(g.fair_at).toBe(T0 + 2 * MIN);
    const checked = JSON.parse(g.checked!);
    const whites = duelJudgePlies(moves).filter((p) => p % 2 === 0).length;
    expect(checked.w).toMatchObject({ src: "devices", done: true, n: { agreed: whites, alone: 0, disputed: 0, missing: 0 } });
    expect(checked.w.m).toHaveLength(whites);
    const d = (await caseDetail(sql, ann.id))!;
    expect(d.duels[0]!.check).toMatchObject({ src: "devices", done: true });
    expect(d.duels[0]!.check!.moves[0]).toMatchObject({ ply: 8, move: moves[8], best: moves[8], rank: 1, loss: 0, thinkMs: 3000 });
    // (Late answers change nothing; the answer never says what was kept: the review of #1120, N2.)
    expect(await acceptJudging(sql, bob, { game: id, reports: r }, T0 + 3 * MIN)).toEqual({ ok: true, settled: true });
  });

  it("a ply the devices disagree on is left out and asks for the engine server; a report that doesn't hold together is dropped", async () => {
    const { sql, ann, bob, play } = await setup();
    const moves = line(3);
    const id = await play(moves, T0);
    const honest = reports(moves, { w: human, b: human });
    // Ann's device says her ply 8 lost 30 points less than it did (a forged number for her own move), and sends one report that's nonsense.
    const forged = { ...honest, "8": report(duelPositions(moves)[8]!, moves[8]!, engine), "9": { top: [{ move: "zz", expected: 2 }], extra: [] } };
    expect(await acceptJudging(sql, ann, { game: id, reports: forged }, T0 + MIN)).toEqual({ ok: true, settled: false });
    await acceptJudging(sql, bob, { game: id, reports: honest }, T0 + MIN);
    // (Ann's device never scored ply 9 for Bob, so it isn't complete until the schedule settles it.)
    expect((await row(sql, id))!.fair_at).toBeNull();
    expect(await duelRun(sql, null, T0 + (FAIRPLAY.duel.settleMinutes + 1) * MIN)).toMatchObject({ settled: 1 });
    const c = JSON.parse((await row(sql, id))!.checked!);
    expect(c.w.n).toMatchObject({ disputed: 1, missing: 0 });
    expect(c.w.want).toBe("the devices disagreed");
    expect(c.w.m.map((p: number[]) => p[0])).not.toContain(8);
    // Bob's ply 9 came only from Bob's own device: never used alone.
    expect(c.b.n).toMatchObject({ missing: 1 });
    expect(c.b.m.map((p: number[]) => p[0])).not.toContain(9);
    expect((await row(sql, id))!.server_wait).toBe(1);
  });

  it("one device never answers: the schedule settles it; the other player's moves stand on the answering device alone", async () => {
    const { sql, bob, play } = await setup();
    const moves = line(4);
    const id = await play(moves, T0);
    await acceptJudging(sql, bob, { game: id, reports: reports(moves, { w: human, b: human }) }, T0 + MIN);
    // (Not yet: the devices have settleMinutes.)
    expect(await duelRun(sql, null, T0 + 10 * MIN)).toMatchObject({ settled: 0 });
    await duelRun(sql, null, T0 + (FAIRPLAY.duel.settleMinutes + 1) * MIN);
    const c = JSON.parse((await row(sql, id))!.checked!);
    expect(c.w.n.alone).toBeGreaterThan(0);
    expect(c.w.n.missing).toBe(0);
    expect(c.b.m).toEqual([]);
    expect(c.b.want).toBe("a device's numbers missing");
  });

  it("only a player in the game posts; a game from before the checks takes nothing", async () => {
    const { sql, play } = await setup();
    const eve = (await createGuest(sql, T0, "Eve")).user;
    const moves = line(5);
    const id = await play(moves, T0);
    expect(await acceptJudging(sql, eve, { game: id, reports: {} }, T0)).toMatchObject({ ok: false, status: 404 });
    expect(await acceptJudging(sql, eve, { nope: 1 }, T0)).toMatchObject({ ok: false, status: 400 });
    await sql.run("UPDATE ranked_1v1_games SET pre = NULL WHERE id = ?", id);
    expect(await duelRun(sql, null, T0 + 60 * MIN)).toMatchObject({ settled: 0 });
  });
});

describe("a flag from the games, for a person", () => {
  it("engine-like games put the player in review (their rank held), listed on the 1 v 1 tab with their signals; never a ban", async () => {
    const { sql, ann, bob, play } = await setup();
    for (let k = 0; k < 8; k++) {
      const moves = line(10 + k);
      const id = await play(moves, T0 + k * 10 * MIN);
      const r = reports(moves, { w: () => engine, b: human });
      await acceptJudging(sql, ann, { game: id, reports: r }, T0 + k * 10 * MIN + MIN);
      await acceptJudging(sql, bob, { game: id, reports: r }, T0 + k * 10 * MIN + MIN);
      await price(sql, { w: RARE, b: PLAIN }, T0 + k * 10 * MIN + 2 * MIN);
    }
    const c = await caseOf(sql, ann.id);
    expect(c?.status).toBe("review");
    expect(c?.reason).toMatch(/^1 v 1: \d+ games/);
    expect(await caseOf(sql, bob.id)).toBeNull();
    const list = await duelFlagList(sql);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ userId: ann.id, level: "review", status: "review" });
    expect(list[0]!.signals!.evidence).toBeGreaterThanOrEqual(FAIRPLAY.duel.levels.evidenceMin);
    const d = (await caseDetail(sql, ann.id, { email: false, now: T0 + 90 * MIN }))!;
    expect(d.duel).toMatchObject({ level: "review" });
    // (Her games wait for the engine server, reported-or-in-review first.)
    expect(JSON.parse((await sql.first<{ checked: string }>("SELECT checked FROM ranked_1v1_games ORDER BY ended_at DESC LIMIT 1"))!.checked).w.want).toMatch(/review/);
  });

  it("a person's Clear: off the 1 v 1 tab at once, and the games before it never counted again", async () => {
    const { sql, ann, bob, play } = await setup();
    for (let k = 0; k < 6; k++) {
      const moves = line(20 + k);
      const id = await play(moves, T0 + k * 10 * MIN);
      const r = reports(moves, { w: () => engine, b: human });
      await acceptJudging(sql, ann, { game: id, reports: r }, T0 + k * 10 * MIN + MIN);
      await acceptJudging(sql, bob, { game: id, reports: r }, T0 + k * 10 * MIN + MIN);
      await price(sql, { w: RARE, b: PLAIN }, T0 + k * 10 * MIN + 2 * MIN);
    }
    expect((await caseOf(sql, ann.id))?.status).toBe("review");
    await decide(sql, ann.id, "clear", "admin:someone", "a strong player; the games look human to me", T0 + 70 * MIN);
    expect(await duelFlagList(sql)).toEqual([]);
    expect((await caseDetail(sql, ann.id, { email: false, now: T0 + 71 * MIN }))!.duel).toMatchObject({ level: "none", signals: { games: 0 } });
    // One more game like them: only it is read since the Clear (one game: the fast path's, nothing of the games before).
    const moves = line(29);
    const id = await play(moves, T0 + 80 * MIN);
    const r = reports(moves, { w: () => engine, b: human });
    await acceptJudging(sql, ann, { game: id, reports: r }, T0 + 81 * MIN);
    await acceptJudging(sql, bob, { game: id, reports: r }, T0 + 81 * MIN);
    await price(sql, { w: RARE, b: PLAIN }, T0 + 81 * MIN);
    const after = (await caseDetail(sql, ann.id, { email: false, now: T0 + 82 * MIN }))!.duel!;
    expect(after.signals.games).toBe(1);
    expect(after.reasons.join(" ")).toMatch(/one game reads as an engine's/);
  });

  it("a resident is never acted on", async () => {
    const { sql, ann, bob, play } = await setup();
    await sql.run("UPDATE users SET resident = 1 WHERE id = ?", ann.id);
    for (let k = 0; k < 8; k++) {
      const moves = line(30 + k);
      const id = await play(moves, T0 + k * 10 * MIN);
      const r = reports(moves, { w: () => engine, b: human });
      await acceptJudging(sql, bob, { game: id, reports: r }, T0 + k * 10 * MIN + MIN);
      await acceptJudging(sql, ann, { game: id, reports: r }, T0 + k * 10 * MIN + MIN);
    }
    expect(await caseOf(sql, ann.id)).toBeNull();
    expect(await duelFlagList(sql)).toEqual([]);
  });
});

describe("the engine server: in order, within 1 v 1's share of the day's budget", () => {
  const legalScores: DeepSearch = async (_fen, moves) => moves.map((m) => ({ move: m, expected: 0.3 + (hash(m) % 29) / 100 }));

  it("a reported game before the rest; a side done keeps the devices' counts and leaves the queue", async () => {
    const { sql, ann, bob, play } = await setup();
    const ids: string[] = [];
    const lines = [line(40, 20), line(41, 20)];
    for (let k = 0; k < 2; k++) ids.push(await play(lines[k]!, T0 + k * MIN));
    // (No device answered either game: both sides of both wait.)
    await duelRun(sql, null, T0 + 60 * MIN);
    await reportPlayer(sql, bob, ann.id, "Cheating", ids[0]!.slice(0, 5), T0 + 61 * MIN);
    const calls: string[] = [];
    const search: DeepSearch = async (fen, moves) => (calls.push(fen), legalScores(fen, moves));
    const first = await duelServerRun(sql, search, T0 + 62 * MIN, { perRun: 30 });
    expect(first.sides).toBeGreaterThanOrEqual(1);
    // The older game first (reported), Ann's side: its first position searched before anything of the newer game's.
    expect(calls[0]).toBe(duelPositions(lines[0]!)[8]);
    const c0 = JSON.parse((await row(sql, ids[0]!))!.checked!);
    expect(c0.w).toMatchObject({ src: "server", done: true, n: { missing: expect.any(Number) } });
    expect(c0.w.want ?? null).toBeNull();
  });

  it("never past 1 v 1's share of the day (FAIRPLAY.duel.server.daily), nor the day's budget", async () => {
    const { sql, play } = await setup();
    await play(line(50, 24), T0);
    await duelRun(sql, null, T0 + 60 * MIN);
    const day = new Date(T0 + 62 * MIN).toISOString().slice(0, 10);
    await sql.run("INSERT INTO fairplay_budget (day, searches) VALUES (?, ?)", `${day}:1v1`, FAIRPLAY.duel.server.daily - 2);
    const r = await duelServerRun(sql, legalScores, T0 + 62 * MIN, { perRun: 100 });
    expect(r.searches).toBe(0);
    expect((await sql.first<{ searches: number }>("SELECT searches FROM fairplay_budget WHERE day = ?", day))?.searches ?? 0).toBe(0);
    // (A day's budget spent elsewhere: nothing either, and 1 v 1's share given back.)
    await sql.run("UPDATE fairplay_budget SET searches = 0 WHERE day = ?", `${day}:1v1`);
    await sql.run("INSERT INTO fairplay_budget (day, searches) VALUES (?, ?)", day, FAIRPLAY.deep.dailySearches);
    expect((await duelServerRun(sql, legalScores, T0 + 62 * MIN, { perRun: 100 })).searches).toBe(0);
    expect((await sql.first<{ searches: number }>("SELECT searches FROM fairplay_budget WHERE day = ?", `${day}:1v1`))!.searches).toBe(0);
  });

  it("settling twice does nothing the second time", async () => {
    const { sql, play } = await setup();
    const id = await play(line(60, 30), T0);
    expect(await settleGame(sql, id, T0 + 60 * MIN)).toBe(true);
    expect(await settleGame(sql, id, T0 + 61 * MIN)).toBe(false);
  });
});

describe("the review of #1120: disputes, moves one device sent alone, residents' games, the server's queue", () => {
  /** A side's stored check and the row's queue mark. */
  const side = async (sql: Awaited<ReturnType<typeof setup>>["sql"], id: string, c: "w" | "b") => {
    const g = (await row(sql, id))!;
    return { ...(JSON.parse(g.checked ?? "{}")[c] ?? {}), wait: g.server_wait };
  };

  it("M1: a dispute on a player's own moves goes to the engine server first (tier 0); disputes against two different opponents put them at watch", async () => {
    const { sql, ann, bob, play } = await setup();
    const cat = (await createGuest(sql, T0, "Cat")).user;
    for (const [k, opp] of [[0, bob], [1, cat]] as const) {
      const moves = line(70 + k);
      const id = await play(moves, T0 + k * 10 * MIN, { w: ann.id, b: opp.id });
      // Ann's device says her own (human) moves were the engine's best; the other device scores them as they were.
      await acceptJudging(sql, opp, { game: id, reports: reports(moves, { w: human, b: human }) }, T0 + k * 10 * MIN + MIN);
      await acceptJudging(sql, ann, { game: id, reports: reports(moves, { w: () => engine, b: human }) }, T0 + k * 10 * MIN + MIN);
      const s = await side(sql, id, "w");
      expect(s.n.disputed).toBeGreaterThan(0);
      expect(s).toMatchObject({ want: "the devices disagreed", t: 0, wait: 1 });
      // (The other player's moves both devices agreed on stand.)
      expect((await side(sql, id, "b")).n.disputed).toBe(0);
    }
    const c = await caseOf(sql, ann.id);
    expect(c?.status).toBe("watch");
    expect(c?.reason).toMatch(/disagreed on the numbers \(one of the two lied; the engine server's check says which\) in games against 2 different opponents/);
    // (Charged to both accounts: each opponent has one, so neither is at watch.)
    for (const opp of [bob, cat]) expect((await caseOf(sql, opp.id))?.status ?? "none").toBe("none");
  });

  it("M2: an opponent's forged numbers alone never put a player in review; the games go to the engine server first", async () => {
    const { sql, ann, bob, play } = await setup();
    const ids: string[] = [];
    for (let k = 0; k < 6; k++) {
      const moves = line(80 + k);
      const id = await play(moves, T0 + k * 10 * MIN);
      ids.push(id);
      // Ann's device alone: Bob's human moves forged as the engine's best. Bob's device never posts (his phone closed).
      await acceptJudging(sql, ann, { game: id, reports: reports(moves, { w: human, b: () => engine }) }, T0 + k * 10 * MIN + MIN);
      await duelRun(sql, null, T0 + k * 10 * MIN + (FAIRPLAY.duel.settleMinutes + 1) * MIN);
      await price(sql, { w: PLAIN, b: RARE }, T0 + k * 10 * MIN + (FAIRPLAY.duel.settleMinutes + 2) * MIN);
    }
    expect((await caseOf(sql, bob.id))?.status ?? "none").not.toBe("review");
    expect((await duelFlagList(sql)).find((f) => f.userId === bob.id)).toMatchObject({ level: "watch" });
    const s = await side(sql, ids.at(-1)!, "b");
    expect(s.n.alone).toBeGreaterThan(0);
    expect(s.u.length).toBe(s.n.alone);
    expect(s).toMatchObject({ t: 0, wait: 1 });
  });

  it("M3: in a game against a resident nobody's device is asked; our residents' program scores the person's moves, counted as agreed", async () => {
    const { sql, ann, bob, play } = await setup();
    await sql.run("UPDATE users SET resident = 1 WHERE id = ?", bob.id);
    const moves = line(90);
    const id = await play(moves, T0);
    expect(await judgeAsks(sql, { id, moves, players: { w: ann.id, b: bob.id } })).toEqual({});
    // The program's list: Ann's plies only.
    const list = await residentsJudgeList(sql);
    expect(list.games).toEqual([{ game: id, moves, plies: duelJudgePlies(moves).filter((p) => p % 2 === 0) }]);
    // Ann's own post changes nothing (the resident's numbers are ours).
    await acceptJudging(sql, ann, { game: id, reports: reports(moves, { w: human, b: human }) }, T0 + MIN);
    expect((await row(sql, id))!.fair_at).toBeNull();
    // The program's numbers (Ann played the engine's best): settled at once, agreed, and a review from this one game.
    expect(await residentJudging(sql, { game: id, reports: reports(moves, { w: () => engine, b: human }) }, T0 + 2 * MIN)).toEqual({ ok: true, settled: true });
    // (Our program prices her moves: a person at her level almost never finds them.)
    await price(sql, { w: RARE, b: PLAIN }, T0 + 3 * MIN);
    const s = await side(sql, id, "w");
    expect(s).toMatchObject({ src: "resident", done: true, n: { agreed: list.games[0]!.plies.length, alone: 0, disputed: 0, missing: 0 } });
    expect(JSON.parse((await row(sql, id))!.checked!).b).toBeUndefined();
    expect((await caseOf(sql, ann.id))?.status).toBe("review");
    expect((await residentsJudgeList(sql)).games).toEqual([]);
    // (Never for a game between two people, nor speaking for a person.)
    const id2 = await play(line(91), T0 + 10 * MIN, { w: ann.id, b: (await createGuest(sql, T0, "Dan")).user.id });
    expect(await residentJudging(sql, { game: id2, reports: {} }, T0 + 11 * MIN)).toMatchObject({ ok: false, status: 404 });
  });

  it("M3: a resident's game the program hasn't scored waits residentWaitHours, then the engine server; two residents' games settle with nothing to check", async () => {
    const { sql, ann, bob, play } = await setup();
    await sql.run("UPDATE users SET resident = 1 WHERE id = ?", bob.id);
    const id = await play(line(92), T0);
    expect(await duelRun(sql, null, T0 + (FAIRPLAY.duel.settleMinutes + 1) * MIN)).toMatchObject({ settled: 0 });
    expect(await duelRun(sql, null, T0 + (FAIRPLAY.duel.residentWaitHours * 60 + 1) * MIN)).toMatchObject({ settled: 1 });
    expect(await side(sql, id, "w")).toMatchObject({ src: "resident", want: "a device's numbers missing" });
    expect((await row(sql, id))!.server_wait).toBeGreaterThan(0);
    // Two residents: nothing asked, settled at once.
    await sql.run("UPDATE users SET resident = 1 WHERE id = ?", ann.id);
    const moves = line(93);
    const both = await play(moves, T0 + 10 * MIN);
    expect(await judgeAsks(sql, { id: both, moves, players: { w: ann.id, b: bob.id } })).toEqual({});
    expect((await row(sql, both))!.fair_at).not.toBeNull();
  });

  it("S5: two accounts on one device: every ply disputed, tier 0", async () => {
    const { sql, ann, bob, play } = await setup();
    for (const u of [ann, bob]) await sql.run("INSERT INTO fairplay_devices (device, user_id, first_seen, last_seen) VALUES ('d1', ?, ?, ?)", u.id, T0, T0);
    const moves = line(94);
    const id = await play(moves, T0);
    const r = reports(moves, { w: () => engine, b: human });
    await acceptJudging(sql, ann, { game: id, reports: r }, T0 + MIN);
    await acceptJudging(sql, bob, { game: id, reports: r }, T0 + MIN);
    for (const c of ["w", "b"] as const) {
      const s = await side(sql, id, c);
      expect(s).toMatchObject({ sd: 1, m: [], want: "the two accounts share a device", t: 0, wait: 1 });
      expect(s.n.disputed).toBe(duelJudgePlies(moves).filter((p) => p % 2 === (c === "w" ? 0 : 1)).length);
    }
    // (Not a review on numbers nobody could check; the server first.)
    expect((await caseOf(sql, ann.id))?.status ?? "none").not.toBe("review");
  });

  it("S1: a server check cut short keeps the devices' check standing, the level still reads it", async () => {
    const { sql, ann, bob, play } = await setup();
    const moves = line(95);
    const id = await play(moves, T0);
    const r = reports(moves, { w: () => engine, b: human });
    await acceptJudging(sql, ann, { game: id, reports: r }, T0 + MIN);
    await acceptJudging(sql, bob, { game: id, reports: r }, T0 + MIN);
    expect(await checkDuelGames(sql, async (_f, ms) => ms.map((m) => ({ move: m, expected: 0.5 })), ann.id, T0 + 2 * MIN, 7)).toMatchObject({ games: 0 });
    const s = await side(sql, id, "w");
    expect(s).toMatchObject({ src: "devices", done: true });
    expect(s.p.length).toBeGreaterThan(0);
    expect(s.m.length).toBeGreaterThan(10);
    expect((await caseDetail(sql, ann.id, { email: false, now: T0 + 3 * MIN }))!.duel).toMatchObject({ signals: { games: 1 } });
  });

  it("S2: a position the engine server keeps failing on is passed over for the next, and after failTries stops waiting", async () => {
    const { sql, play } = await setup();
    const stuck = await play(line(96, 20), T0);
    const fine = await play(line(97, 20), T0 + MIN);
    await duelRun(sql, null, T0 + 60 * MIN);
    // (The stuck game's every position fails; the other's answer.)
    const bad = new Set(duelPositions(line(96, 20)));
    const search: DeepSearch = async (fen, moves) => (bad.has(fen) ? null : moves.map((m) => ({ move: m, expected: 0.3 + (hash(m) % 29) / 100 })));
    const first = await duelServerRun(sql, search, T0 + 61 * MIN, { perRun: 1000 });
    expect(first.sides).toBeGreaterThanOrEqual(1);
    expect((await side(sql, fine, "w")).src).toBe("server");
    let runs = 1;
    while ((await row(sql, stuck))!.server_wait > 0 && runs < 10) {
      // (Fresh waiting sides each run, so the server answers someone and the failures count.)
      await play(line(100 + runs, 20), T0 + (60 + runs) * MIN);
      await duelRun(sql, null, T0 + (100 + runs) * MIN);
      await duelServerRun(sql, search, T0 + (100 + runs) * MIN, { perRun: 1000 });
      runs++;
    }
    expect((await side(sql, stuck, "w")).f).toBe(FAIRPLAY.duel.server.failTries);
    expect((await side(sql, stuck, "w")).want ?? null).toBeNull();
    // A server that's down for everyone: nothing counted against anyone.
    const down = await play(line(120, 20), T0 + 200 * MIN);
    await duelRun(sql, null, T0 + 260 * MIN);
    await duelServerRun(sql, async () => null, T0 + 261 * MIN, { perRun: 1000 });
    expect((await side(sql, down, "w")).f ?? 0).toBe(0);
  });

  it("S3: the queue reads by the tier kept on the row: an older upset is reached past newer games of lower tiers", async () => {
    const { sql, play } = await setup();
    const upset = await play(line(130, 20), T0);
    const newer = [await play(line(131, 20), T0 + MIN), await play(line(132, 20), T0 + 2 * MIN), await play(line(133, 20), T0 + 3 * MIN)];
    const settled = (r: number, opp: number) => JSON.stringify({ w: { r, rd: 60, g: 50 }, b: { r: opp, rd: 60, g: 50 } });
    await sql.run("UPDATE ranked_1v1_games SET pre = ? WHERE id = ?", settled(1500, 1900), upset);
    for (const id of newer) await sql.run("UPDATE ranked_1v1_games SET pre = ? WHERE id = ?", settled(1500, 1500), id);
    await duelRun(sql, null, T0 + 60 * MIN);
    expect((await row(sql, upset))!.server_wait).toBe(2);
    for (const id of newer) expect((await row(sql, id))!.server_wait).toBe(4);
    const calls: string[] = [];
    await duelServerRun(sql, async (fen, moves) => (calls.push(fen), moves.map((m) => ({ move: m, expected: 0.4 }))), T0 + 61 * MIN, { perRun: 5, limit: 2 });
    expect(calls[0]).toBe(duelPositions(line(130, 20))[8]);
  });

  it("S4: settling goes on until the run's query budget, not ten games; the digest warns when the oldest waits too long", async () => {
    const { sql, play } = await setup();
    for (let k = 0; k < 14; k++) await play(line(140 + k, 12), T0 + k * 1000);
    expect((await duelRun(sql, null, T0 + 60 * MIN, { queries: 60 })).settled).toBeLessThan(14);
    expect((await duelRun(sql, null, T0 + 60 * MIN)).settled).toBeGreaterThan(0);
    expect(await sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM ranked_1v1_games WHERE fair_at IS NULL")).toEqual({ n: 0 });
    // (New accounts' first games tier 2, from their tenth on tier 3.)
    expect(await duelDigestLine(sql, T0 + 60 * MIN)).toBe("**1 v 1:** review 0, watch 0; 0 games waiting to settle; the engine server: tier 2: 10 (the oldest 1 h), tier 3: 4 (the oldest 1 h); 0 games waiting for the human-move check's prices.");
    await play(line(160, 12), T0 + 61 * MIN);
    expect(await duelDigestLine(sql, T0 + 61 * MIN + (FAIRPLAY.duel.residentWaitHours + FAIRPLAY.duel.alertHours + 1) * 3_600_000)).toMatch(/^⚠️ \*\*1 v 1:\*\*.* 1 games waiting to settle \(the oldest \d+ h\)/);
  });

  it("N3: a level back to none while the case still holds them: a note for a person", async () => {
    const { sql, ann, bob, play } = await setup();
    const moves = line(170);
    const id = await play(moves, T0);
    const r = reports(moves, { w: () => engine, b: human });
    await acceptJudging(sql, ann, { game: id, reports: r }, T0 + MIN);
    await acceptJudging(sql, bob, { game: id, reports: r }, T0 + MIN);
    await price(sql, { w: RARE, b: PLAIN }, T0 + MIN);
    expect((await caseOf(sql, ann.id))?.status).toBe("review");
    // The engine server finds her moves weren't the best after all; once our program has priced its moves, her level is worked out again.
    await checkDuelGames(sql, async (_f, ms) => ms.map((m, i) => ({ move: m, expected: i === 0 ? 0.2 : 0.5 })), ann.id, T0 + 2 * MIN, 1000);
    await price(sql, { w: PLAIN, b: PLAIN }, T0 + 3 * MIN);
    const log = await sql.all<{ action: string; reason: string }>("SELECT action, reason FROM fairplay_log WHERE user_id = ? ORDER BY id", ann.id);
    expect(log.at(-1)).toMatchObject({ action: "note", reason: expect.stringMatching(/^1 v 1: their level is back to none \(it was review/) });
    expect((await caseOf(sql, ann.id))?.status).toBe("review");
    expect(await duelFlagList(sql)).toEqual([]);
  });
});

describe("the delta review of #1120: who a dispute is charged to, the server finishing what it starts, the residents' list", () => {
  const side = async (sql: Awaited<ReturnType<typeof setup>>["sql"], id: string, c: "w" | "b") => {
    const g = (await row(sql, id))!;
    return { ...(JSON.parse(g.checked ?? "{}")[c] ?? {}), wait: g.server_wait };
  };
  /** The engine server's numbers: each position's played move as an honest player's (6 points behind the best in every other position). */
  const truth = (lines: string[][]): DeepSearch => {
    const plyOf = new Map<string, { ply: number; played: string }>();
    for (const l of lines) duelPositions(l).forEach((fen, ply) => plyOf.set(fen, { ply, played: l[ply]! }));
    return async (fen, moves) => {
      const at = plyOf.get(fen);
      return moves.map((m) => ({ move: m, expected: at ? human(at.ply)(m, m === at.played) : 0.4 }));
    };
  };

  // (Three games, a server pass over each side and a second victim: 5.3 s on a busy CI runner, over the 5 s default.)
  it("D1: two forgers dispute an honest player's moves: charged to all three until the server checks her sides, then only to the forgers", async () => {
    const { sql, ann, bob, play } = await setup();
    const cat = (await createGuest(sql, T0, "Cat")).user;
    const lines: string[][] = [];
    const ids: string[] = [];
    for (const [k, forger] of [[0, bob], [1, cat]] as const) {
      const moves = line(300 + k);
      lines.push(moves);
      const id = await play(moves, T0 + k * 10 * MIN, { w: ann.id, b: forger.id });
      ids.push(id);
      // The forger's device posts Ann's (human) moves as the engine's; Ann's device posts the truth.
      await acceptJudging(sql, forger, { game: id, reports: reports(moves, { w: () => engine, b: human }) }, T0 + k * 10 * MIN + MIN);
      await acceptJudging(sql, ann, { game: id, reports: reports(moves, { w: human, b: human }) }, T0 + k * 10 * MIN + MIN);
      expect(Object.keys((await side(sql, id, "w")).dv ?? {}).length).toBeGreaterThan(0);
    }
    expect((await caseOf(sql, ann.id))?.status).toBe("watch");
    // The server checks both of Ann's sides: it agrees with her device. Her disputes drop; each forger keeps theirs.
    for (let k = 0; k < 6 && (await sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM ranked_1v1_games WHERE server_wait > 0"))!.n; k++)
      await duelServerRun(sql, truth(lines), T0 + (30 + k) * MIN, { perRun: 1000 });
    for (const id of ids) expect(await side(sql, id, "w")).toMatchObject({ src: "server", dr: "own" });
    // (Her level waits for the server's moves to be priced: S1.)
    expect((await duelFlagList(sql)).find((f) => f.userId === ann.id)).toBeTruthy();
    await price(sql, { w: PLAIN, b: PLAIN }, T0 + 40 * MIN);
    expect((await duelFlagList(sql)).find((f) => f.userId === ann.id)).toBeUndefined();
    const log = await sql.all<{ action: string; reason: string }>("SELECT action, reason FROM fairplay_log WHERE user_id = ? ORDER BY id", ann.id);
    expect(log.at(-1)).toMatchObject({ action: "note", reason: expect.stringMatching(/^1 v 1: their level is back to none/) });
    // (A forger who does it against a second victim reaches watch: the dispute is theirs now.)
    const dan = (await createGuest(sql, T0, "Dan")).user;
    const moves = line(310);
    const id = await play(moves, T0 + 60 * MIN, { w: dan.id, b: bob.id });
    await acceptJudging(sql, bob, { game: id, reports: reports(moves, { w: () => engine, b: human }) }, T0 + 61 * MIN);
    await acceptJudging(sql, dan, { game: id, reports: reports(moves, { w: human, b: human }) }, T0 + 61 * MIN);
    expect((await caseOf(sql, bob.id))?.status).toBe("watch");
  }, 30_000);

  it("D2: under steady load (a new tier-0 side every run) the server still finishes the sides it started, the oldest evidence first", async () => {
    const { sql, ann, bob, play } = await setup();
    const lines: string[][] = [];
    let done = 0;
    const firstId: string[] = [];
    for (let run = 0; run < 8; run++) {
      const moves = line(400 + run, 60);
      lines.push(moves);
      const id = await play(moves, T0 + run * 15 * MIN);
      if (!run) firstId.push(id);
      // (A dispute on Ann's moves each time: tier 0.)
      await acceptJudging(sql, bob, { game: id, reports: reports(moves, { w: human, b: human }) }, T0 + run * 15 * MIN + MIN);
      await acceptJudging(sql, ann, { game: id, reports: reports(moves, { w: () => engine, b: human }) }, T0 + run * 15 * MIN + MIN);
      done += (await duelServerRun(sql, truth(lines), T0 + run * 15 * MIN + 2 * MIN, { perRun: 40 })).sides;
    }
    expect(done).toBeGreaterThanOrEqual(2);
    expect(await side(sql, firstId[0]!, "w")).toMatchObject({ src: "server", done: true });
  });

  it("S-b: two sides the server can't search at the head of the queue don't block the one behind them; their failures count", async () => {
    const { sql, play } = await setup();
    const good = await play(line(500, 20), T0);
    const stuck = [await play(line(501, 20), T0 + MIN), await play(line(502, 20), T0 + 2 * MIN)];
    await duelRun(sql, null, T0 + 60 * MIN);
    const bad = new Set([...duelPositions(line(501, 20)), ...duelPositions(line(502, 20))]);
    const search: DeepSearch = async (fen, moves) => (bad.has(fen) ? null : moves.map((m) => ({ move: m, expected: 0.3 + (hash(m) % 29) / 100 })));
    for (let k = 0; k < 3; k++) await duelServerRun(sql, search, T0 + (61 + k) * MIN, { perRun: 1000 });
    expect((await side(sql, good, "w")).src).toBe("server");
    expect((await side(sql, stuck[0]!, "w")).f).toBeGreaterThanOrEqual(1);
  });

  it("S-c: the residents' list filters before its limit and settles a fully scored game; late numbers for a game settled as missing count", async () => {
    const { sql, ann, bob, play } = await setup();
    await sql.run("UPDATE users SET resident = 1 WHERE id = ?", bob.id);
    // Three games the program scored whole, whose settle never ran (it threw after the numbers were kept).
    const full: string[] = [];
    for (let k = 0; k < 3; k++) {
      const moves = line(600 + k);
      const id = await play(moves, T0 + k * MIN);
      full.push(id);
      const plies = duelJudgePlies(moves).filter((p) => p % 2 === 0);
      await sql.run("UPDATE ranked_1v1_games SET judged = ? WHERE id = ?", JSON.stringify({ b: Object.fromEntries(plies.map((p) => [p, [p, moves[p], 0, 1, 0.5, null, 1, 2, 0]])) }), id);
    }
    const next = await play(line(610), T0 + 10 * MIN);
    const list = await residentsJudgeList(sql, 3, T0 + 20 * MIN);
    expect(list.games.map((g) => g.game)).toEqual([next]);
    for (const id of full) expect((await row(sql, id))!.fair_at).not.toBeNull();
    // A game the program never got to settles as missing past the residents' wait; its numbers still count after.
    const late = await play(line(611), T0 + 11 * MIN);
    await duelRun(sql, null, T0 + 11 * MIN + (FAIRPLAY.duel.residentWaitHours * 60 + 1) * MIN);
    expect(await side(sql, late, "w")).toMatchObject({ src: "resident", want: "a device's numbers missing" });
    expect((await residentsJudgeList(sql, 20, T0 + 30 * 60 * MIN)).games.map((g) => g.game)).toContain(late);
    const moves = line(611);
    const all = Object.fromEntries(Object.entries(reports(moves, { w: human, b: human })).filter(([p]) => Number(p) % 2 === 0));
    expect(await residentJudging(sql, { game: late, reports: all }, T0 + 30 * 60 * MIN)).toEqual({ ok: true, settled: true });
    const s = await side(sql, late, "w");
    expect(s.n).toMatchObject({ missing: 0, agreed: Object.keys(all).length });
    expect(s.want ?? null).toBeNull();
    expect(s.wait).toBe(0);
    void ann;
  });
});

describe("the human-move check (v2): the level, our program's prices, the look-back", () => {
  const side = async (sql: Awaited<ReturnType<typeof setup>>["sql"], id: string, c: "w" | "b") => JSON.parse((await row(sql, id))!.checked ?? "{}")[c] ?? {};
  /** Both devices agree on a game: Ann (White) the engine's moves, Bob a person's. */
  const agreed = async (s: Awaited<ReturnType<typeof setup>>, moves: string[], at: number) => {
    const id = await s.play(moves, at);
    const r = reports(moves, { w: () => engine, b: human });
    await acceptJudging(s.sql, s.ann, { game: id, reports: r }, at + MIN);
    await acceptJudging(s.sql, s.bob, { game: id, reports: r }, at + MIN);
    return id;
  };

  it("a settled game: each person's side read against who they were (their trail), its moves listed for pricing with their scored classes", async () => {
    const s = await setup();
    const moves = line(700);
    const id = await agreed(s, moves, T0);
    const w = await side(s.sql, id, "w");
    // (A new account: the top of its rating; no trail yet.)
    expect(w).toMatchObject({ L: duelAnchorLevel({ r: 1500, rd: 350 }, null), A: null });
    expect(w.m[0]).toHaveLength(10);
    expect(JSON.parse((await s.sql.first<{ trail: string }>("SELECT trail FROM fairplay_duel_trail WHERE user_id = ?", s.ann.id))!.trail)).toEqual([[1500, 350]]);
    const { sides } = await residentsHumanList(s.sql, 20);
    expect(sides.map((x) => x.side).sort()).toEqual(["b", "w"]);
    const ws = sides.find((x) => x.side === "w")!;
    expect(ws).toMatchObject({ game: id, level: w.L, back: false, moves });
    expect(ws.plies).toHaveLength(w.m.length);
    // Ann played the best every time: it's in the near class of each ply.
    for (const p of ws.plies) expect(p.near).toContain(moves[p.ply]);
    // A trail `anchor.games` long: the next game is read against that many games ago, plus growth.
    const trail = Array.from({ length: FAIRPLAY.duel.human.anchor.games }, () => [1200, 60]);
    await s.sql.run("UPDATE fairplay_duel_trail SET trail = ? WHERE user_id = ?", JSON.stringify(trail), s.ann.id);
    await s.sql.run("UPDATE ranked_1v1 SET rating = 2000, rd = 60 WHERE user_id = ?", s.ann.id);
    const id2 = await agreed(s, line(701), T0 + 60 * MIN);
    const pre = JSON.parse((await row(s.sql, id2))!.pre!).w;
    expect(await side(s.sql, id2, "w")).toMatchObject({ L: duelAnchorLevel({ r: pre.r, rd: pre.rd }, { r: 1200, rd: 60 }), A: 1200 });
    expect(JSON.parse((await s.sql.first<{ trail: string }>("SELECT trail FROM fairplay_duel_trail WHERE user_id = ?", s.ann.id))!.trail)).toHaveLength(FAIRPLAY.duel.human.anchor.games);
  });

  it("the program's prices: only at the level asked, each a probability; with nothing left the game leaves the list; one game can then flag", async () => {
    const s = await setup();
    const id = await agreed(s, line(710), T0);
    const { sides } = await residentsHumanList(s.sql, 20);
    const ws = sides.find((x) => x.side === "w")!;
    const prices = Object.fromEntries(ws.plies.map((p) => [p.ply, [RARE[0], RARE[1], RARE[0]]]));
    expect(await residentHuman(s.sql, { game: id, side: "w", level: ws.level + 100, back: false, prices }, T0 + 2 * MIN)).toMatchObject({ ok: false, status: 409 });
    // (Nonsense is dropped: out of range, or near and good past 1.)
    const bad = { [ws.plies[0]!.ply]: [1.2, 0, 0], [ws.plies[1]!.ply]: [0.7, 0.7, 0.1] };
    expect(await residentHuman(s.sql, { game: id, side: "w", level: ws.level, back: false, prices: bad }, T0 + 2 * MIN)).toEqual({ ok: true, done: false });
    expect(Object.keys((await side(s.sql, id, "w")).h.v)).toEqual([]);
    expect(await residentHuman(s.sql, { game: id, side: "w", level: ws.level, back: false, prices }, T0 + 2 * MIN)).toEqual({ ok: true, done: false });
    expect((await caseOf(s.sql, s.ann.id))?.status).toBe("review");
    const d = (await caseDetail(s.sql, s.ann.id, { email: false, now: T0 + 3 * MIN }))!;
    expect(d.duel!.reasons.join(" ")).toMatch(/one game reads as an engine's: .* against a person at \d+/);
    expect(d.duels[0]!.human).toMatchObject({ level: ws.level, priced: ws.plies.length });
    expect(d.duels[0]!.check!.moves.some((m) => m.find && m.person === RARE[0])).toBe(true);
    // Bob's side priced: nothing left, the game leaves the list.
    const bs = sides.find((x) => x.side === "b")!;
    expect(await residentHuman(s.sql, { game: id, side: "b", level: bs.level, back: false, prices: Object.fromEntries(bs.plies.map((p) => [p.ply, [0.5, 0.3, 0.5]])) }, T0 + 2 * MIN)).toEqual({ ok: true, done: true });
    expect((await residentsHumanList(s.sql, 20)).sides).toEqual([]);
  });

  it("a side the engine server checks is priced again (its scored moves are its own); the level waits for it", async () => {
    const s = await setup();
    const id = await agreed(s, line(720), T0);
    await price(s.sql, { w: RARE, b: PLAIN }, T0 + 2 * MIN);
    expect((await side(s.sql, id, "w")).h).toBeTruthy();
    await checkDuelGames(s.sql, async (_f, ms) => ms.map((m, i) => ({ move: m, expected: i === 0 ? 0.6 : 0.5 })), s.ann.id, T0 + 3 * MIN, 1000);
    const w = await side(s.sql, id, "w");
    expect(w.src).toBe("server");
    expect(w.h).toBeUndefined();
    expect((await residentsHumanList(s.sql, 20)).sides.find((x) => x.game === id && x.side === "w")).toBeTruthy();
  });

  it("the look-back: at watch or review, earlier games are asked again at who they were before them, and read once priced", async () => {
    const s = await setup();
    const d = FAIRPLAY.duel;
    // Earlier games, priced as a person's: then the newest ones as an engine's.
    for (let k = 0; k < d.windowGames + 3; k++) {
      const moves = line(730 + k);
      const id = await s.play(moves, T0 + k * 10 * MIN);
      const r = reports(moves, { w: k < 3 ? human : () => engine, b: human });
      await acceptJudging(s.sql, s.ann, { game: id, reports: r }, T0 + k * 10 * MIN + MIN);
      await acceptJudging(s.sql, s.bob, { game: id, reports: r }, T0 + k * 10 * MIN + MIN);
      await price(s.sql, { w: k < 3 ? PLAIN : RARE, b: PLAIN }, T0 + k * 10 * MIN + 2 * MIN);
    }
    expect((await caseOf(s.sql, s.ann.id))?.status).toBe("review");
    // (Our program priced them as it went, the look-back's too: asked again here to watch the ask.)
    const rows = await s.sql.all<{ id: string; checked: string }>("SELECT id, checked FROM ranked_1v1_games ORDER BY ended_at");
    expect(rows.filter((r) => JSON.parse(r.checked).w.hbL !== undefined).map((r) => r.id)).toEqual(rows.slice(0, 3).map((r) => r.id));
    for (const r of rows.slice(0, 3)) await s.sql.run("UPDATE ranked_1v1_games SET checked = json_remove(checked, '$.w.hb'), human_wait = 1 WHERE id = ?", r.id);
    const backs = (await residentsHumanList(s.sql, 20)).sides.filter((x) => x.back && x.side === "w");
    expect(backs.length).toBe(3);
    // (Who she was before them: the oldest of those games' own level.)
    expect(backs[0]!.level).toBe((await side(s.sql, rows[0]!.id, "w")).L);
    await price(s.sql, { w: PLAIN, b: PLAIN }, T0 + 200 * MIN);
    const v = (await caseDetail(s.sql, s.ann.id, { email: false, now: T0 + 201 * MIN }))!.duel!;
    expect(v.signals.back).toMatchObject({ games: 3, climb: 0 });
  });
});

describe("the v2 review's fixes: the level while prices wait, after a decision, past Maia's range, the pricing list's order", () => {
  const side = async (sql: Awaited<ReturnType<typeof setup>>["sql"], id: string, c: "w" | "b") => JSON.parse((await row(sql, id))!.checked ?? "{}")[c] ?? {};
  /** Both devices agree on a game: Ann (White) the engine's moves, Bob a person's. */
  const agreed = async (s: Awaited<ReturnType<typeof setup>>, moves: string[], at: number) => {
    const id = await s.play(moves, at);
    const r = reports(moves, { w: () => engine, b: human });
    await acceptJudging(s.sql, s.ann, { game: id, reports: r }, at + MIN);
    await acceptJudging(s.sql, s.bob, { game: id, reports: r }, at + MIN);
    return id;
  };
  const wait = async (sql: Awaited<ReturnType<typeof setup>>["sql"], id: string) => (await sql.first<{ human_wait: number }>("SELECT human_wait FROM ranked_1v1_games WHERE id = ?", id))!.human_wait;

  it("S1: the engine server checks a reviewed game: her level stays review while its moves wait for their prices, then follows them", async () => {
    const s = await setup();
    await agreed(s, line(900), T0);
    await price(s.sql, { w: RARE, b: PLAIN }, T0 + 2 * MIN);
    expect((await duelFlagList(s.sql))[0]).toMatchObject({ userId: s.ann.id, level: "review" });
    // (Its scored moves are the server's own, so they wait to be priced again: nothing is read meanwhile.)
    await checkDuelGames(s.sql, async (_f, ms) => ms.map((m, i) => ({ move: m, expected: i === 0 ? 0.6 : 0.5 })), s.ann.id, T0 + 3 * MIN, 1000);
    expect((await duelFlagList(s.sql))[0]).toMatchObject({ userId: s.ann.id, level: "review" });
    const log = await s.sql.all<{ action: string; reason: string | null }>("SELECT action, reason FROM fairplay_log WHERE user_id = ? ORDER BY id", s.ann.id);
    expect(log.some((l) => /back to none/.test(l.reason ?? ""))).toBe(false);
    // Priced as the engine's moves again: still review.
    await price(s.sql, { w: RARE, b: PLAIN }, T0 + 4 * MIN);
    expect((await duelFlagList(s.sql))[0]).toMatchObject({ userId: s.ann.id, level: "review" });
    expect((await caseOf(s.sql, s.ann.id))?.status).toBe("review");
  });

  it("S2: after a person's decision, a game is read at least at the top of the rating she had then, not as who she was 50 games before", async () => {
    const s = await setup();
    const a = FAIRPLAY.duel.human.anchor;
    await s.sql.run("INSERT INTO fairplay_duel_trail (user_id, trail) VALUES (?, ?)", s.ann.id, JSON.stringify(Array.from({ length: a.games }, () => [1300, 60])));
    await s.sql.run("UPDATE ranked_1v1 SET rating = 1800, rd = 60 WHERE user_id = ?", s.ann.id);
    const before = await agreed(s, line(910), T0);
    // (No decision: who she was 50 games before, plus growth.)
    expect((await side(s.sql, before, "w")).L).toBe(1300 + a.rdTimes * 60 + a.growth);
    expect(await decide(s.sql, s.ann.id, "clear", "admin:someone", "a real improver; the games look human", T0 + 10 * MIN)).toMatchObject({ ok: true });
    const after = await agreed(s, line(911), T0 + 20 * MIN);
    const pre = JSON.parse((await row(s.sql, after))!.pre!).w as { r: number; rd: number };
    expect((await side(s.sql, after, "w")).L).toBe(Math.round(pre.r + a.rdTimes * pre.rd));
  });

  it("V2: past Maia's range (rating + 2 deviations past levelMax): one game reviews from its own bar; a new account seeded high isn't past it (N1)", async () => {
    const s = await setup();
    await s.sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, last_at) VALUES (?, 2450, 60, 40, 20, 20, 0, ?)", s.ann.id, T0 - MIN);
    const id = await agreed(s, line(920), T0);
    expect(JSON.parse((await row(s.sql, id))!.pre!).w).toMatchObject({ r: 2450, rd: 60 });
    expect(await side(s.sql, id, "w")).toMatchObject({ L: FAIRPLAY.duel.human.levelMax, hi: 1 });
    await price(s.sql, { w: RARE, b: PLAIN }, T0 + 2 * MIN);
    expect((await caseOf(s.sql, s.ann.id))?.status).toBe("review");
    const d = (await caseDetail(s.sql, s.ann.id, { email: false, now: T0 + 3 * MIN }))!.duel!;
    expect(d).toMatchObject({ level: "review", signals: { above: 1, fast: null, aboveRun: { games: 1, bar: FAIRPLAY.duel.above.review[0]![1], server: false } } });
    expect(d.reasons.join(" ")).toMatch(/read past the top of Maia's range \(2500\): .* they count only toward their own bars/);
    // A new account seeded at 1900 from other modes (1900 ± 350): read at the top of the range, not past it (a settled deviation decides).
    const t = await setup();
    await t.sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, last_at) VALUES (?, 1900, ?, 0, 0, 0, 0, NULL)", t.ann.id, RANKED_1V1.rating.startRd);
    const g = await agreed(t, line(921), T0);
    expect(JSON.parse((await row(t.sql, g))!.pre!).w).toMatchObject({ r: 1900, rd: RANKED_1V1.rating.startRd });
    const w = await side(t.sql, g, "w");
    expect(w.L).toBe(FAIRPLAY.duel.human.levelMax);
    expect(w.hi).toBeUndefined();
  });

  it("past Maia's range at watch: the game goes to the engine server first (tier 0), and its full-depth check makes the review (Dec 1, top players)", async () => {
    const s = await setup();
    const A = FAIRPLAY.duel.above;
    await s.sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, last_at) VALUES (?, 2450, 60, 40, 20, 20, 0, ?)", s.ann.id, T0 - MIN);
    const id = await agreed(s, line(930), T0);
    // (Moves a person at the top of Maia's range finds 40% of the time: over the watch bar, under the review bar, on the devices' numbers.)
    await price(s.sql, { w: [0.4, 0.3], b: PLAIN }, T0 + 2 * MIN);
    const v = (await duelRelevel(s.sql, s.ann.id, T0 + 3 * MIN))!.verdict;
    expect(v).toMatchObject({ level: "watch", deepFirst: [id], serverFirst: [] });
    expect(v.signals.aboveRun!.evidence).toBeGreaterThanOrEqual(A.watch[0]![1]);
    expect(v.signals.aboveRun!.evidence).toBeLessThan(A.review[0]![1]);
    expect((await caseOf(s.sql, s.ann.id))?.status).toBe("watch");
    expect(await side(s.sql, id, "w")).toMatchObject({ src: "devices", t: 0, want: "past Maia's range at watch: the engine server's full-depth check" });
    expect((await row(s.sql, id))!.server_wait).toBe(1);
    // The engine server's run takes it (her moves its best each time), our residents' program prices it again: a review on the server's bar.
    const search: DeepSearch = async (_f, ms) => ms.map((m, i) => ({ move: m, expected: i === 0 ? 0.56 : 0.5 - i / 100 }));
    expect((await duelServerRun(s.sql, search, T0 + 4 * MIN, { perRun: 1000 })).sides).toBeGreaterThanOrEqual(1);
    expect(await side(s.sql, id, "w")).toMatchObject({ src: "server", done: true });
    await price(s.sql, { w: [0.4, 0.3], b: PLAIN }, T0 + 5 * MIN);
    expect((await caseOf(s.sql, s.ann.id))?.status).toBe("review");
    const d = (await caseDetail(s.sql, s.ann.id, { email: false, now: T0 + 6 * MIN }))!.duel!;
    expect(d).toMatchObject({ level: "review", deepFirst: [], signals: { aboveRun: { games: 1, bar: A.server[0]![1], server: true } } });
    expect(d.reasons.join(" ")).toMatch(/one game past Maia's range reads as an engine's: evidence [\d.]+ over \d+ agreed counted moves \(the bar 12, the engine server's check\)/);
  });

  it("N3: a side the program fails to price lets go of the held level at once", async () => {
    const s = await setup();
    const id = await agreed(s, line(925), T0);
    await price(s.sql, { w: RARE, b: PLAIN }, T0 + 2 * MIN);
    // (Reviewed; the engine server checks the game, its moves wait to be priced again: held at review, S1.)
    await checkDuelGames(s.sql, async (_f, ms) => ms.map((m, i) => ({ move: m, expected: i === 0 ? 0.6 : 0.5 })), s.ann.id, T0 + 3 * MIN, 1000);
    expect((await duelFlagList(s.sql))[0]).toMatchObject({ userId: s.ann.id, level: "review" });
    const w = await side(s.sql, id, "w");
    expect(await residentHuman(s.sql, { game: id, side: "w", level: w.L, back: false, failed: true }, T0 + 4 * MIN)).toEqual({ ok: true, done: false });
    // (Nothing priced to read: back to none, and a note for a person, who can release her.)
    expect(await duelFlagList(s.sql)).toEqual([]);
    const log = await s.sql.all<{ reason: string | null }>("SELECT reason FROM fairplay_log WHERE user_id = ? ORDER BY id", s.ann.id);
    expect(log.some((l) => /back to none/.test(l.reason ?? ""))).toBe(true);
    expect(await duelRelevel(s.sql, s.ann.id, T0 + 5 * MIN)).not.toHaveProperty("held");
  });

  it("N3: after a person's decision, a game waiting for its prices doesn't hold the level from before it", async () => {
    const s = await setup();
    await agreed(s, line(926), T0);
    await price(s.sql, { w: RARE, b: PLAIN }, T0 + 2 * MIN);
    expect((await duelFlagList(s.sql))[0]).toMatchObject({ userId: s.ann.id, level: "review" });
    expect(await decide(s.sql, s.ann.id, "clear", "admin:someone", "the games look human", T0 + 10 * MIN)).toMatchObject({ ok: true });
    // A new game settles and waits for its prices: what's read is only it, unpriced, so none; the review from before isn't held.
    await agreed(s, line(927), T0 + 20 * MIN);
    expect(await s.sql.first("SELECT level FROM fairplay_duel WHERE user_id = ?", s.ann.id)).toBeNull();
    const v = await duelRelevel(s.sql, s.ann.id, T0 + 21 * MIN);
    expect(v).toMatchObject({ verdict: { level: "none" }, acted: "none" });
    expect(v).not.toHaveProperty("held");
  });

  it("S3: new games are priced before the look-back's; an earlier side is asked again only when its level moves back.move or more", async () => {
    const s = await setup();
    const d = FAIRPLAY.duel;
    const ids: string[] = [];
    for (let k = 0; k < d.windowGames + 3; k++) {
      ids.push(await agreed(s, line(930 + k), T0 + k * 10 * MIN));
      await price(s.sql, { w: RARE, b: PLAIN }, T0 + k * 10 * MIN + 2 * MIN);
    }
    expect((await caseOf(s.sql, s.ann.id))?.status).toBe("review");
    const earlier = ids.slice(0, 3);
    for (const id of earlier) expect(await wait(s.sql, id)).toBe(0);
    // A new game: its sides are listed before the look-back's (the fourth earlier game joins the look-back).
    const fresh = await agreed(s, line(950), T0 + 200 * MIN);
    const first = (await residentsHumanList(s.sql, 2)).sides;
    expect(first.map((x) => [x.game, x.back])).toEqual([
      [fresh, false],
      [fresh, false],
    ]);
    expect((await residentsHumanList(s.sql, 20)).sides.filter((x) => x.back).map((x) => x.game)).toEqual([ids[3]]);
    await price(s.sql, { w: RARE, b: PLAIN }, T0 + 201 * MIN);
    // The look-back's level moves a little (the window slid): the earlier sides aren't asked again.
    const oldest = ids[0]!;
    const L = (await side(s.sql, oldest, "w")).L as number;
    await s.sql.run("UPDATE ranked_1v1_games SET checked = json_set(checked, '$.w.L', ?) WHERE id = ?", L + d.human.back.move - 1, oldest);
    await agreed(s, line(951), T0 + 210 * MIN);
    for (const id of earlier) expect(await wait(s.sql, id)).toBe(0);
    await price(s.sql, { w: RARE, b: PLAIN }, T0 + 211 * MIN);
    // It moves back.move: asked again, after the new game's own.
    await s.sql.run("UPDATE ranked_1v1_games SET checked = json_set(checked, '$.w.L', ?) WHERE id = ?", L + d.human.back.move, oldest);
    await agreed(s, line(952), T0 + 220 * MIN);
    for (const id of earlier) expect(await wait(s.sql, id)).toBe(2);
    expect((await residentsHumanList(s.sql, 2)).sides.every((x) => !x.back)).toBe(true);
  });

  it("S4: a side the program fails to price is marked and listed after every other; priced later, its mark goes", async () => {
    const s = await setup();
    const g1 = await agreed(s, line(960), T0);
    const g2 = await agreed(s, line(961), T0 + 10 * MIN);
    const head = (await residentsHumanList(s.sql, 1)).sides[0]!;
    expect(head.game).toBe(g1);
    expect(await residentHuman(s.sql, { game: g1, side: head.side, level: head.level, back: false, failed: true }, T0 + 20 * MIN)).toEqual({ ok: true, done: false });
    expect((await side(s.sql, g1, head.side)).hf).toBe(T0 + 20 * MIN);
    // (The game's other side still comes first among g1's; its failed side waits behind g2's.)
    const order = (await residentsHumanList(s.sql, 20)).sides.map((x) => `${x.game}:${x.side}`);
    expect(order.at(-1)).toBe(`${g1}:${head.side}`);
    expect(order.indexOf(`${g2}:w`)).toBeLessThan(order.indexOf(`${g1}:${head.side}`));
    // Three failed sides never hold up a fourth (the program asks for three at a time).
    const [a, b, c] = order.slice(0, 3).map((k) => k.split(":") as [string, "w" | "b"]);
    for (const [game, sd] of [a!, b!]) await residentHuman(s.sql, { game, side: sd, level: (await side(s.sql, game, sd)).L, back: false, failed: true }, T0 + 21 * MIN);
    expect((await residentsHumanList(s.sql, 3)).sides[0]).toMatchObject({ game: c![0], side: c![1] });
    await residentHuman(s.sql, { game: g1, side: head.side, level: head.level, back: false, prices: Object.fromEntries(head.plies.map((p) => [p.ply, [0.5, 0.3, 0.5]])) }, T0 + 30 * MIN);
    expect((await side(s.sql, g1, head.side)).hf).toBeUndefined();
  });
});
