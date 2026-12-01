import { describe, expect, it } from "vitest";
import { FAIRPLAY } from "@chessroyale/core";
import { START_FEN, applyMove, legalMoves, type JudgeReport } from "@chessroyale/chess";
import { duelJudgePlies, duelPositions } from "@chessroyale/chess/duel";
import { createGuest, ensureSchema } from "../src/accounts.ts";
import { caseDetail } from "../src/admin.ts";
import { caseOf, decide, reportPlayer } from "../src/fairplay.ts";
import { acceptJudging, duelFlagList, duelRun, duelServerRun, judgeRequest, settleGame } from "../src/fairplay-duel.ts";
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
