import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { JUDGES, JUDGE_REPLAY, modeSettings, DEFAULT_SETTINGS } from "@chessroyale/core";
import { judgedBoard, legalMoves, quickPart, runJudgeJob, verdictMoves, type JudgeJob, type MoveScore } from "@chessroyale/chess";
import { createGuest, ensureSchema, getUser, type Sql } from "../src/accounts.ts";
import { deleteAccount } from "../src/account-data.ts";
import { purgeReplays, queueReplay, replayDrops, replayList, replayQueue, replayVerdict, type JudgeReplay } from "../src/judge-replays.ts";
import { memoryDb } from "./memory-db.ts";
import { honest, truth } from "./judges-ring.ts";
import { STOCKFISH_RELEASE, replayPass, type ReplayEngine, type ReplayJob } from "../../../scripts/residents/replay.ts";

/**
 * Verify after for the judges' checks (judge-replays.ts; docs/decisions/2026-12-04-judge-verify-after.md): the queue in D1, the verdict
 * the Worker works out from the residents' host's numbers, its strikes, and the keep past which a waiting check strikes no one.
 */

const T0 = Date.UTC(2026, 11, 4, 12);
const HOUR = 3_600_000;
const FEN = "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3";

/** An honest pair's agreed job (judges-ring's engine: every move's number from `truth`), as the lobby would queue it. */
async function checkOf(id: string, accounts: string[], kind: JudgeReplay["kind"] = "audit"): Promise<JudgeReplay> {
  const rules = modeSettings("crowd", { augments: false });
  const job: JudgeJob = {
    id,
    fen: FEN,
    picks: legalMoves(FEN).slice(0, 3).sort(),
    bots: [{ skill: 5, powerUps: 0 }],
    seed: 7,
    rules: { botCandidateMoves: rules.botCandidateMoves ?? DEFAULT_SETTINGS.botCandidateMoves, botRandomMoveChance: DEFAULT_SETTINGS.botRandomMoveChance, botPowerUpLoss: DEFAULT_SETTINGS.botPowerUpLoss },
  };
  const report = await runJudgeJob(honest, quickPart(job));
  const board = judgedBoard(quickPart(job), report)!;
  const listed = verdictMoves(job, [report, report], [board, board]);
  const moves = [board.bestMove, ...listed.filter((m) => m !== board.bestMove)];
  return { id: `ABCDE:${T0}:${id}`, kind, match: `ABCDE:${T0}`, accounts, fen: FEN, moves, nodes: 2_000_000, job, board };
}

/** The host's answers to a listed check: the engine server's numbers (`truth`), one move moved by `lie` (expected score) if set. */
const answersFor = (ask: ReplayJob, lie?: { move: string; by: number }): MoveScore[][] =>
  ask.searches.map((s) => s.moves.map((move) => ({ move, expected: Math.min(1, Math.max(0, truth(ask.fen, move) + (lie?.move === move ? lie.by : 0))) })));

/**
 * A difference past the line: the second-best move the check names, put at 0 by the engine server (its loss then differs by its whole
 * expected score, at least 0.55 here: checked), the best unmoved.
 */
function farOff(ask: ReplayJob): { move: string; by: number } {
  const moves = [...new Set(ask.searches.flatMap((s) => s.moves))].sort((x, y) => truth(ask.fen, y) - truth(ask.fen, x));
  const move = moves[1]!;
  expect(truth(ask.fen, move)).toBeGreaterThanOrEqual(0.55);
  return { move, by: -truth(ask.fen, move) };
}

async function world() {
  const { sql } = memoryDb();
  await ensureSchema(sql);
  const a = (await createGuest(sql, T0, "Ann")).user.id;
  const b = (await createGuest(sql, T0, "Bo")).user.id;
  return { sql, a, b };
}

const strikesOf = (sql: Sql, user: string) => sql.all<{ reason: string }>("SELECT reason FROM fairplay_log WHERE user_id = ? AND by = 'judges'", user);
const waiting = async (sql: Sql) => (await sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM judge_replays"))!.n;

describe("the judges' replay queue (judge-replays.ts)", () => {
  it("a replay alike strikes no one; one that differs by JUDGES.soloBlame or more strikes each account, once; the row goes with its verdict", async () => {
    const { sql, a, b } = await world();
    await queueReplay(sql, await checkOf("r1/0", [a, b]), T0);
    await queueReplay(sql, await checkOf("r2/0", [a, b]), T0 + 1);
    // (The same check again changes nothing.)
    await queueReplay(sql, await checkOf("r1/0", [a, b]), T0 + 2);
    const { jobs } = await replayList(sql, 10, T0 + 60_000);
    expect(jobs.map((j) => j.id)).toEqual([`ABCDE:${T0}:r1/0`, `ABCDE:${T0}:r2/0`]);
    // (The live check's groups: at most 8 moves each, the anchor in every one, the nodes shared as serverJudgeAt shares them.)
    for (const j of jobs) for (const s of j.searches) expect(s.moves.length).toBeLessThanOrEqual(8);
    expect(await replayVerdict(sql, { id: jobs[0]!.id, answers: answersFor(jobs[0]!) }, T0 + 120_000)).toMatchObject({ ok: true, off: 0, struck: 0 });
    const failed = await replayVerdict(sql, { id: jobs[1]!.id, answers: answersFor(jobs[1]!, farOff(jobs[1]!)) }, T0 + 120_000);
    expect(failed).toMatchObject({ ok: true, struck: 2 });
    expect((failed as { off: number }).off).toBeGreaterThanOrEqual(JUDGES.soloBlame);
    for (const user of [a, b]) {
      expect(await strikesOf(sql, user)).toEqual([{ reason: expect.stringMatching(new RegExp(`^judge strikes in match ABCDE:${T0}: failed audit on r2/0, replayed after the day's checks were spent`)) }]);
      expect((await sql.first<{ status: string }>("SELECT status FROM fairplay_cases WHERE user_id = ?", user))?.status).toBe("watch");
    }
    expect(await waiting(sql)).toBe(0);
    // (Its answer again: nothing waits, nothing more is written.)
    expect(await replayVerdict(sql, { id: jobs[1]!.id, answers: answersFor(jobs[1]!) }, T0 + 130_000)).toMatchObject({ ok: false, status: 409 });
    expect(await strikesOf(sql, a)).toHaveLength(1);
  });

  it("a lone answer's replay strikes its own account alone; answers that aren't the listed searches' are refused and the check waits", async () => {
    const { sql, a, b } = await world();
    await queueReplay(sql, await checkOf("r3/0", [a], "lone"), T0);
    const [ask] = (await replayList(sql, 10, T0)).jobs;
    expect(await replayVerdict(sql, { id: ask!.id, answers: [] }, T0)).toMatchObject({ ok: false, status: 400 });
    expect(await replayVerdict(sql, { id: ask!.id, answers: ask!.searches.map(() => [{ move: "a1a8", expected: 0.5 }]) }, T0)).toMatchObject({ ok: false, status: 400 });
    expect(await waiting(sql)).toBe(1);
    expect(await replayVerdict(sql, { id: ask!.id, answers: answersFor(ask!, farOff(ask!)) }, T0)).toMatchObject({ ok: true, struck: 1 });
    expect(await strikesOf(sql, a)).toEqual([{ reason: expect.stringMatching(/its answer alone on r3\/0, replayed after the day's checks were spent/) }]);
    expect(await strikesOf(sql, b)).toEqual([]);
  });

  it("a host that's behind strikes no one: a check past JUDGE_REPLAY.keepHours isn't listed, its late answer is refused, and the schedule deletes it", async () => {
    const { sql, a, b } = await world();
    await queueReplay(sql, await checkOf("r4/0", [a, b]), T0);
    await queueReplay(sql, await checkOf("r5/0", [a, b]), T0);
    const late = T0 + JUDGE_REPLAY.keepHours * HOUR + 1;
    // (Taken while fresh, its answer comes after the keep: refused, and nobody struck even for a lie.)
    const [ask] = (await replayList(sql, 1, T0)).jobs;
    expect(await replayQueue(sql, T0)).toEqual({ waiting: 2, oldestMs: 0 });
    expect((await replayList(sql, 10, late)).jobs).toEqual([]);
    expect(await replayQueue(sql, late)).toEqual({ waiting: 0, oldestMs: null });
    expect(await replayVerdict(sql, { id: ask!.id, answers: answersFor(ask!, farOff(ask!)) }, late)).toMatchObject({ ok: false, status: 409 });
    expect(await purgeReplays(sql, late)).toBe(1);
    expect(await waiting(sql)).toBe(0);
    for (const user of [a, b]) expect(await strikesOf(sql, user)).toEqual([]);
    // (Each drop is noted for the alerts, Dec 5: the late answer's and the schedule's.)
    expect(await replayDrops(sql, T0)).toEqual([{ at: late, n: 1 }, { at: late, n: 1 }]);
    expect(await replayDrops(sql, late + 1)).toEqual([]);
  });

  it("a check taken isn't listed again until JUDGE_REPLAY.retryMinutes pass (its answer never came); an account deleted since the match isn't struck", async () => {
    const { sql, a, b } = await world();
    await queueReplay(sql, await checkOf("r6/0", [a, b]), T0);
    // (An admin looking takes nothing: the review of #1249, V5.)
    expect((await replayList(sql, 10, T0, false)).jobs).toHaveLength(1);
    expect((await replayList(sql, 10, T0)).jobs).toHaveLength(1);
    expect((await replayList(sql, 10, T0 + 60_000)).jobs).toHaveLength(0);
    const [ask] = (await replayList(sql, 10, T0 + JUDGE_REPLAY.retryMinutes * 60_000 + 1)).jobs;
    expect(ask).toBeDefined();
    await sql.run("DELETE FROM users WHERE id = ?", b);
    expect(await replayVerdict(sql, { id: ask!.id, answers: answersFor(ask!, farOff(ask!)) }, T0 + HOUR)).toMatchObject({ ok: true, struck: 1 });
    expect(await strikesOf(sql, b)).toEqual([]);
  });

  it("Delete account takes the account out of every check waiting, and the other judge's check stays", async () => {
    const { sql, a, b } = await world();
    await queueReplay(sql, await checkOf("r7/0", [a, b]), T0);
    await deleteAccount(sql, (await getUser(sql, a))!, T0 + 1);
    const row = await sql.first<{ accounts: string; data: string }>("SELECT accounts, job || board || moves AS data FROM judge_replays");
    expect(JSON.parse(row!.accounts)).toEqual([b]);
    expect(row!.data).not.toContain(a);
  });
});

describe("the residents' replay loop (scripts/residents/replay.ts)", () => {
  const world = () => {
    const errors: string[] = [];
    return { errors, w: { stopping: () => false, error: (e: string) => void errors.push(e), log: () => undefined, paused: () => undefined } };
  };
  const job: ReplayJob = { id: "X:1:r1/0", fen: FEN, searches: [{ moves: ["e1g1", "f1b5"], nodes: 1_500_000 }, { moves: ["e1g1", "d2d4"], nodes: 1_500_000 }] };

  it("searches each listed check's groups in order on the engine server's program and posts them", async () => {
    const posts: unknown[] = [];
    const api = {
      request: async (method: string, path: string, o?: { body?: unknown }) => {
        if (method === "GET") return { status: 200, body: { jobs: [job] } };
        posts.push({ path, ...(o?.body as object) });
        return { status: 200, body: { ok: true } };
      },
    };
    const asked: [string, string[], number][] = [];
    const engine: ReplayEngine = { score: async (fen, moves, nodes) => (asked.push([fen, moves, nodes]), moves.map((move) => ({ move, expected: 0.5 }))), stop: () => undefined };
    const { w, errors } = world();
    expect(await replayPass(api as never, w, { get: async () => engine, reset: () => undefined })).toBe(true);
    expect(asked).toEqual(job.searches.map((s) => [FEN, s.moves, s.nodes]));
    expect(posts).toEqual([{ path: "/api/admin/residents/replay", id: job.id, answers: job.searches.map((s) => s.moves.map((move) => ({ move, expected: 0.5 }))) }]);
    expect(errors).toEqual([]);
  });

  it("an engine that fails posts nothing (the check waits for the server to list it again) and is dropped", async () => {
    const posts: unknown[] = [];
    const api = { request: async (method: string) => (method === "GET" ? { status: 200, body: { jobs: [job, { ...job, id: "X:1:r2/0" }] } } : (posts.push(1), { status: 200, body: {} })) };
    let resets = 0;
    const { w, errors } = world();
    const engine: ReplayEngine = { score: async () => Promise.reject(new Error("the engine server answered 500")), stop: () => undefined };
    expect(await replayPass(api as never, w, { get: async () => engine, reset: () => void resets++ })).toBe(false);
    expect(posts).toEqual([]);
    expect(resets).toBe(1);
    expect(errors).toEqual(["replay-engine"]);
  });

  it("its Stockfish is the engine container's own file (engine/Dockerfile)", () => {
    const dockerfile = readFileSync(new URL("../../../engine/Dockerfile", import.meta.url), "utf8");
    expect(dockerfile).toContain(`ADD ${STOCKFISH_RELEASE} `);
  });
});
