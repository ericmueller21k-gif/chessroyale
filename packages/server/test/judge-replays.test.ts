import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { JUDGES, JUDGE_REPLAY, modeSettings, DEFAULT_SETTINGS } from "@chessroyale/core";
import { deepCheck, distanceFrom, judgedBoard, legalMoves, quickPart, runJudgeJob, verdictBoard, verdictMoves, type JudgeJob, type JudgeReport, type MoveScore, type UciEngine } from "@chessroyale/chess";
import { duelJudgeVersion } from "@chessroyale/chess/duel";
import { createNodeEngine } from "@chessroyale/chess/node";
import { createGuest, ensureSchema, getUser, type Sql } from "../src/accounts.ts";
import { deleteAccount } from "../src/account-data.ts";
import { purgeReplays, queueReplay, replayDrops, replayList, replayQueue, replayVerdict, type JudgeReplay } from "../src/judge-replays.ts";
import { memoryDb } from "./memory-db.ts";
import { honest, truth } from "./judges-ring.ts";
import { STOCKFISH_RELEASE, ownReport, replayPass, type ReplayEngine, type ReplayJob } from "../../../scripts/residents/replay.ts";

/**
 * Verify after for the judges' checks (judge-replays.ts; docs/decisions/2026-12-04-judge-verify-after.md): the queue in D1, the verdict
 * the Worker works out from the residents' host's numbers, its strikes, and the keep past which a waiting check strikes no one.
 */

/** A sharp position, its job's moves, and a deeper check's numbers for them. */
const SHARP = {"fen": "r1b1r1k1/2p2ppp/1p1p4/p1bPq2n/4Pp1Q/8/P1P1N1PP/1RB2RNK b - - 1 19", "picks": ["c5g1", "c8a6", "e8e7", "f4f3", "f7f6", "g7g6", "h5f6", "h7h6"], "check": {"c5g1": 0.9995, "c8a6": 1, "e8e7": 0.152, "f4f3": 0.999, "f7f6": 1, "g7g6": 1, "h5f6": 1, "h7h6": 1}} as { fen: string; picks: string[]; check: Record<string, number> };
const T0 = Date.UTC(2026, 11, 4, 12);
const HOUR = 3_600_000;
const FEN = "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3";

/** An honest pair's agreed job (judges-ring's engine: every move's number from `truth`), as the lobby would queue it. */
async function checkOf(id: string, accounts: string[], kind: JudgeReplay["kind"] = "audit", said: (r: JudgeReport) => JudgeReport = (r) => r): Promise<JudgeReplay> {
  const rules = modeSettings("crowd", { augments: false });
  const job: JudgeJob = {
    id,
    fen: FEN,
    picks: legalMoves(FEN).slice(0, 3).sort(),
    bots: [{ skill: 5, powerUps: 0 }],
    seed: 7,
    rules: { botCandidateMoves: rules.botCandidateMoves ?? DEFAULT_SETTINGS.botCandidateMoves, botRandomMoveChance: DEFAULT_SETTINGS.botRandomMoveChance, botPowerUpLoss: DEFAULT_SETTINGS.botPowerUpLoss },
  };
  const report = said(await runJudgeJob(honest, quickPart(job)));
  const board = judgedBoard(quickPart(job), report)!;
  const listed = verdictMoves(job, [report, report], [board, board]);
  const moves = [board.bestMove, ...listed.filter((m) => m !== board.bestMove)];
  return { id: `ABCDE:${T0}:${id}`, kind, match: `ABCDE:${T0}`, accounts, fen: FEN, moves, nodes: 2_000_000, job, board, sent: board };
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

/** A lie past the line on any position: its best at 1, every other move at 0. */
const gross = (r: JudgeReport): JudgeReport => {
  const best = r.top.reduce((a, b) => (b.expected > a.expected ? b : a)).move;
  const fix = (l: MoveScore[]) => l.map((m) => ({ ...m, expected: m.move === best ? 1 : 0 }));
  return { ...r, top: fix(r.top), extra: fix(r.extra) };
};
/** The host's own run of every job listed for one (kind `own`), as an honest device on the devices' build answers, posted. */
const runOwn = async (sql: Sql, now: number, said: (r: JudgeReport) => JudgeReport = (r) => r) => {
  const out = [];
  for (const { id, job } of (await replayList(sql, 10, now)).own) out.push(await replayVerdict(sql, { id, report: said(await runJudgeJob(honest, job)), engine: duelJudgeVersion() }, now));
  return out;
};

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
  it("a replay alike strikes no one; one that differs by JUDGES.soloBlame or more is run again on the devices' own build, and only numbers that differ from it strike each account, once; the row goes with its verdict", async () => {
    const { sql, a, b } = await world();
    await queueReplay(sql, await checkOf("r1/0", [a, b]), T0);
    await queueReplay(sql, await checkOf("r2/0", [a, b], "audit", gross), T0 + 1);
    // (The same check again changes nothing.)
    await queueReplay(sql, await checkOf("r1/0", [a, b]), T0 + 2);
    const { jobs } = await replayList(sql, 10, T0 + 60_000);
    expect(jobs.map((j) => j.id)).toEqual([`ABCDE:${T0}:r1/0`, `ABCDE:${T0}:r2/0`]);
    // (The live check's groups: at most 8 moves each, the anchor in every one, the nodes shared as serverJudgeAt shares them.)
    for (const j of jobs) for (const s of j.searches) expect(s.moves.length).toBeLessThanOrEqual(8);
    expect(await replayVerdict(sql, { id: jobs[0]!.id, answers: answersFor(jobs[0]!) }, T0 + 120_000)).toMatchObject({ ok: true, off: 0, struck: 0 });
    const failed = await replayVerdict(sql, { id: jobs[1]!.id, answers: answersFor(jobs[1]!) }, T0 + 120_000);
    // (Distance alone: nobody struck yet, and the job is listed to be run as the devices ran it.)
    expect(failed).toMatchObject({ ok: true, struck: 0, again: true });
    expect((failed as { off: number }).off).toBeGreaterThanOrEqual(JUDGES.soloBlame);
    for (const user of [a, b]) expect(await strikesOf(sql, user)).toEqual([]);
    expect(await runOwn(sql, T0 + 125_000)).toEqual([expect.objectContaining({ ok: true, struck: 2 })]);
    for (const user of [a, b]) {
      expect(await strikesOf(sql, user)).toEqual([{ reason: expect.stringMatching(new RegExp(`^judge strikes in match ABCDE:${T0}: failed audit on r2/0, replayed after the day's checks were spent.*our own run of the job on the devices' build differs too`)) }]);
      expect((await sql.first<{ status: string }>("SELECT status FROM fairplay_cases WHERE user_id = ?", user))?.status).toBe("watch");
    }
    expect(await waiting(sql)).toBe(0);
    // (Its answer again: nothing waits, nothing more is written.)
    expect(await replayVerdict(sql, { id: jobs[1]!.id, answers: answersFor(jobs[1]!) }, T0 + 130_000)).toMatchObject({ ok: false, status: 409 });
    expect(await strikesOf(sql, a)).toHaveLength(1);
  });

  it("a lone answer's replay strikes its own account alone; answers that aren't the listed searches' are refused and the check waits", async () => {
    const { sql, a, b } = await world();
    await queueReplay(sql, await checkOf("r3/0", [a], "lone", gross), T0);
    const [ask] = (await replayList(sql, 10, T0)).jobs;
    expect(await replayVerdict(sql, { id: ask!.id, answers: [] }, T0)).toMatchObject({ ok: false, status: 400 });
    expect(await replayVerdict(sql, { id: ask!.id, answers: ask!.searches.map(() => [{ move: "a1a8", expected: 0.5 }]) }, T0)).toMatchObject({ ok: false, status: 400 });
    expect(await waiting(sql)).toBe(1);
    expect(await replayVerdict(sql, { id: ask!.id, answers: answersFor(ask!) }, T0)).toMatchObject({ ok: true, struck: 0, again: true });
    expect(await runOwn(sql, T0)).toEqual([expect.objectContaining({ struck: 1 })]);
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
    await queueReplay(sql, await checkOf("r6/0", [a, b], "audit", gross), T0);
    // (An admin looking takes nothing: the review of #1249, V5.)
    expect((await replayList(sql, 10, T0, false)).jobs).toHaveLength(1);
    expect((await replayList(sql, 10, T0)).jobs).toHaveLength(1);
    expect((await replayList(sql, 10, T0 + 60_000)).jobs).toHaveLength(0);
    const [ask] = (await replayList(sql, 10, T0 + JUDGE_REPLAY.retryMinutes * 60_000 + 1)).jobs;
    expect(ask).toBeDefined();
    await sql.run("DELETE FROM users WHERE id = ?", b);
    expect(await replayVerdict(sql, { id: ask!.id, answers: answersFor(ask!) }, T0 + HOUR)).toMatchObject({ ok: true, struck: 0, again: true });
    expect(await runOwn(sql, T0 + HOUR)).toEqual([expect.objectContaining({ struck: 1 })]);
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

describe("numbers found far off, run again on the devices' own build before any strike (docs/decisions/2027-01-01-own-build-before-a-strike.md)", () => {
  /** A lobby's finding, queued as it queues one (lobby.ts distant). */
  const found = async (sql: Sql, id: string, accounts: string[], said?: (r: JudgeReport) => JudgeReport) =>
    queueReplay(sql, { ...(await checkOf(id, accounts, "own", said)), moves: [], nodes: 0, why: `failed audit on ${id}` }, T0);
  /** One move's number a little or a lot lower. */
  const lower = (by: number) => (r: JudgeReport): JudgeReport => ({ ...r, top: r.top.map((m, i) => (i === 1 ? { ...m, expected: m.expected - by } : m)) });

  it("a replay that fails honest devices, then our own run that gives their numbers: nobody is struck", async () => {
    const { sql, a, b } = await world();
    for (const kind of ["audit", "lone"] as const) {
      await queueReplay(sql, await checkOf(`h-${kind}/0`, [a, b], kind), T0);
      const [ask] = (await replayList(sql, 10, T0)).jobs;
      expect(await replayVerdict(sql, { id: ask!.id, answers: answersFor(ask!, farOff(ask!)) }, T0)).toMatchObject({ ok: true, struck: 0, again: true });
      expect(await runOwn(sql, T0)).toEqual([{ ok: true, off: 0, struck: 0 }]);
    }
    for (const user of [a, b]) expect(await strikesOf(sql, user)).toEqual([]);
    expect(await sql.first("SELECT 1 AS x FROM fairplay_cases")).toBeNull();
    expect(await waiting(sql)).toBe(0);
  });

  it("our run is compared with the numbers as sent, whatever was re-checked or trimmed since; a check kept without them strikes nobody", async () => {
    const { sql, a, b } = await world();
    const check = await checkOf("s1/0", [a, b]);
    const since = { ...check.board, expectedAfter: Object.fromEntries(Object.entries(check.board.expectedAfter).map(([m, x]) => [m, m === check.board.bestMove ? x : x / 2])) };
    for (const [n, sent] of [check.board, undefined].entries()) {
      await queueReplay(sql, { ...check, id: `ABCDE:${T0}:s${n}/0`, board: since, sent }, T0);
      const [ask] = (await replayList(sql, 10, T0)).jobs;
      const far = ask!.searches.map((s) => s.moves.map((move) => ({ move, expected: move === check.board.bestMove ? 1 : 0 })));
      expect(await replayVerdict(sql, { id: ask!.id, answers: far }, T0)).toMatchObject({ ok: true, struck: 0, ...(sent ? { again: true } : {}) });
      expect(await runOwn(sql, T0)).toEqual(sent ? [{ ok: true, off: 0, struck: 0 }] : []);
      expect(await waiting(sql)).toBe(0);
    }
    for (const user of [a, b]) expect(await strikesOf(sql, user)).toEqual([]);
  });

  it("a lobby's finding: alike, or within JUDGES.blameMargin, no strike; further, or a move the job never scores, a strike each", async () => {
    const { sql, a, b } = await world();
    const junk = (r: JudgeReport): JudgeReport => ({ ...r, top: [...r.top.slice(0, -1), { move: legalMoves(FEN).find((m) => ![...r.top, ...r.extra].some((x) => x.move === m))!, expected: 0.01 }] });
    const cases: [string, ((r: JudgeReport) => JudgeReport) | undefined, number][] = [["same", undefined, 0], ["near", lower((JUDGES.blameMargin - 1) / 100), 0], ["far", lower((JUDGES.blameMargin + 1) / 100), 2], ["junk", junk, 2]];
    for (const [name, said, struck] of cases) {
      await found(sql, `${name}/0`, [a, b], said);
      // (Never listed as a search for the engine server's Stockfish.)
      expect((await replayList(sql, 10, T0, false)).jobs).toEqual([]);
      expect(await runOwn(sql, T0), name).toEqual([expect.objectContaining({ ok: true, struck })]);
      expect(await waiting(sql)).toBe(0);
    }
    for (const user of [a, b]) expect((await strikesOf(sql, user)).map((r) => /failed audit on (\w+)/.exec(r.reason)![1])).toEqual(["far", "junk"]);
  });

  it("nothing is struck without a run to go by: another build's is refused, a report that isn't one too, a deploy of another build drops the check, and so does the keep", async () => {
    const { sql, a, b } = await world();
    await found(sql, "n1/0", [a, b], gross);
    const [{ id, job }] = (await replayList(sql, 10, T0)).own as [{ id: string; job: JudgeJob }];
    const report = await runJudgeJob(honest, job);
    expect(await replayVerdict(sql, { id, report, engine: "an older build" }, T0)).toMatchObject({ ok: false, status: 409 });
    expect(await replayVerdict(sql, { id, report: { top: [], extra: [] }, engine: duelJudgeVersion() }, T0)).toMatchObject({ ok: false, status: 400 });
    expect(await replayVerdict(sql, { id, answers: [] }, T0)).toMatchObject({ ok: false });
    expect(await waiting(sql)).toBe(1);
    await sql.run("UPDATE judge_replays SET own = json_set(own, '$.build', 'an older build')");
    expect(await replayVerdict(sql, { id, report, engine: duelJudgeVersion() }, T0)).toEqual({ ok: true, off: null, struck: 0 });
    expect(await waiting(sql)).toBe(0);
    await found(sql, "n2/0", [a, b], gross);
    expect(await replayVerdict(sql, { id: `ABCDE:${T0}:n2/0`, report, engine: duelJudgeVersion() }, T0 + JUDGE_REPLAY.keepHours * HOUR + 1)).toMatchObject({ ok: false, status: 409 });
    for (const user of [a, b]) expect(await strikesOf(sql, user)).toEqual([]);
  });

  it("a deploy of another build while a check waits, before or after it's searched: dropped, nobody struck", async () => {
    const { sql, a, b } = await world();
    const nodes = DEFAULT_SETTINGS.engineNodes;
    for (const kind of ["audit", "lone", "recheck"] as const)
      for (const searched of [false, true]) {
        // (A re-check's job is its moves alone.)
        const check = await checkOf(`${kind}-${searched}/0`, [a, b], kind);
        await queueReplay(sql, kind === "recheck" ? { ...check, job: { ...check.job, again: check.moves } } : check, T0);
        const [ask] = (await replayList(sql, 10, T0)).jobs;
        const search = (now: number) => replayVerdict(sql, { id: ask!.id, answers: answersFor(ask!, farOff(ask!)) }, now);
        try {
          if (searched) expect(await search(T0), kind).toMatchObject({ struck: 0, again: true });
          DEFAULT_SETTINGS.engineNodes = nodes + 50_000;
          if (!searched) {
            const out = await search(T0);
            expect(out, kind).toMatchObject({ ok: true, struck: 0 });
            expect(out).not.toHaveProperty("again");
          } else for (const { id, job } of (await replayList(sql, 10, T0)).own) expect(await replayVerdict(sql, { id, report: gross(await runJudgeJob(honest, quickPart(job))), engine: duelJudgeVersion() }, T0), kind).toEqual({ ok: true, off: null, struck: 0 });
        } finally {
          DEFAULT_SETTINGS.engineNodes = nodes;
        }
        expect(await waiting(sql)).toBe(0);
      }
    for (const user of [a, b]) expect(await strikesOf(sql, user)).toEqual([]);
  });

  it("taken and never answered, it's listed again; the host restarted halfway, or its answers sent twice: one verdict, nobody honest struck", async () => {
    const { sql, a, b } = await world();
    await queueReplay(sql, await checkOf("t1/0", [a, b]), T0);
    const [ask] = (await replayList(sql, 10, T0)).jobs;
    const search = { id: ask!.id, answers: answersFor(ask!, farOff(ask!)) };
    expect(await replayVerdict(sql, search, T0)).toMatchObject({ again: true });
    expect(await replayVerdict(sql, search, T0)).toMatchObject({ ok: false });
    expect((await replayList(sql, 10, T0)).own).toHaveLength(1);
    expect((await replayList(sql, 10, T0 + 60_000)).own).toEqual([]);
    const later = T0 + JUDGE_REPLAY.retryMinutes * 60_000 + 1;
    const [own] = (await replayList(sql, 10, later)).own;
    const mine = { id: own!.id, report: await runJudgeJob(honest, own!.job), engine: duelJudgeVersion() };
    expect(await replayVerdict(sql, mine, later)).toEqual({ ok: true, off: 0, struck: 0 });
    expect(await replayVerdict(sql, mine, later)).toMatchObject({ ok: false, status: 409 });
    for (const user of [a, b]) expect(await strikesOf(sql, user)).toEqual([]);
  });

  it("the table as it was before `own`, rows in it: the column is added, its rows stay and strike nobody, and the old Worker's writes still go in", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    await sql.run("ALTER TABLE judge_replays DROP COLUMN own");
    await sql.run("UPDATE meta SET value = 'before' WHERE key = 'schema'");
    const a = (await createGuest(sql, T0, "Ann")).user.id;
    const r = await checkOf("o/0", [a]);
    const old = (id: string) => sql.run("INSERT INTO judge_replays (id, kind, match, accounts, fen, moves, nodes, job, board, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", id, r.kind, r.match, JSON.stringify(r.accounts), r.fen, JSON.stringify(r.moves), r.nodes, JSON.stringify(r.job), JSON.stringify(r.board), T0);
    await old("o1");
    await ensureSchema(sql, {});
    await old("o2");
    expect(await sql.all("SELECT id, own FROM judge_replays ORDER BY id")).toEqual([{ id: "o1", own: null }, { id: "o2", own: null }]);
    for (const ask of (await replayList(sql, 10, T0)).jobs) expect(await replayVerdict(sql, { id: ask.id, answers: answersFor(ask, farOff(ask)) }, T0)).toMatchObject({ ok: true, struck: 0 });
    expect(await waiting(sql)).toBe(0);
    expect(await strikesOf(sql, a)).toEqual([]);
  });

  it("the real engines: a sharp position's job, run again in Node with another history, is the device's numbers exactly", { timeout: 120_000 }, async () => {
    const rules = { botCandidateMoves: DEFAULT_SETTINGS.botCandidateMoves, botRandomMoveChance: DEFAULT_SETTINGS.botRandomMoveChance, botPowerUpLoss: DEFAULT_SETTINGS.botPowerUpLoss };
    const job: JudgeJob = { id: "sharp/0", fen: SHARP.fen, picks: SHARP.picks, bots: [], seed: 1, rules };
    const opts = { nodes: DEFAULT_SETTINGS.engineNodes, hashMb: DEFAULT_SETTINGS.engineHashMb };
    const [device, host] = [await createNodeEngine(opts), await createNodeEngine(opts)] as [UciEngine, UciEngine];
    try {
      const board = judgedBoard(job, await runJudgeJob(device, job))!;
      await host.topMoves(FEN, 3);
      const { sql, a, b } = await world();
      const check = verdictBoard(job, Object.entries(SHARP.check).map(([move, expected]) => ({ move, expected })), board)!;
      expect(distanceFrom(check, board)).toBeGreaterThanOrEqual(JUDGES.soloBlame);
      await queueReplay(sql, { id: "S:1:sharp/0", kind: "own", match: "S:1", accounts: [a, b], fen: job.fen, moves: [], nodes: 0, job, board, why: "failed audit" }, T0);
      const [ask] = (await replayList(sql, 10, T0)).own;
      expect(await replayVerdict(sql, { id: ask!.id, report: await ownReport(host, ask!.job), engine: duelJudgeVersion() }, T0)).toEqual({ ok: true, off: 0, struck: 0 });
      // A re-check's job (`again`): its one search alone, exact too.
      const again: JudgeJob = { ...job, again: SHARP.picks.slice(0, 3), recheck: { ...DEFAULT_SETTINGS, recheckNodes: 300_000 } };
      expect(await ownReport(host, again)).toEqual({ top: [], extra: [], deep: await deepCheck(device, again, undefined) });
      // A deep check's job (`recheck`): the app sends its quick part, then the re-check; the host runs it whole.
      const deep: JudgeJob = { ...job, recheck: { ...DEFAULT_SETTINGS, recheckNodes: 300_000 } };
      const quick = await runJudgeJob(device, quickPart(deep));
      const sent = judgedBoard(deep, { ...quick, deep: (await deepCheck(device, deep, quick)) ?? [] });
      expect(judgedBoard(deep, await ownReport(host, deep))).toEqual(sent);
    } finally {
      device.close();
      host.close();
    }
  });
});

describe("the residents' replay loop (scripts/residents/replay.ts)", () => {
  const world = () => {
    const errors: string[] = [];
    return { errors, w: { stopping: () => false, error: (e: string) => void errors.push(e), log: () => undefined, paused: () => undefined } };
  };
  /** The devices' build, never asked for here. */
  const noOwn = { get: async () => Promise.reject(new Error("not asked for")), reset: () => undefined };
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
    expect(await replayPass(api as never, w, { get: async () => engine, reset: () => undefined }, noOwn)).toBe(true);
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
    expect(await replayPass(api as never, w, { get: async () => engine, reset: () => void resets++ }, noOwn)).toBe(false);
    expect(posts).toEqual([]);
    expect(resets).toBe(1);
    expect(errors).toEqual(["replay-engine"]);
  });

  it("a job listed to be run again is run on the devices' own build and posted with it; a build that fails posts nothing and is dropped, and the searches go on", async () => {
    const own = (await checkOf("o1/0", ["u1"])).job;
    const posts: unknown[] = [];
    const api = { request: async (method: string, _p: string, o?: { body?: unknown }) => (method === "GET" ? { status: 200, body: { jobs: [job], own: [{ id: "X:1:o1/0", job: own }] } } : (posts.push(o?.body), { status: 200, body: {} })) };
    const engine: ReplayEngine = { score: async (_f, moves) => moves.map((move) => ({ move, expected: 0.5 })), stop: () => undefined };
    const { w, errors } = world();
    expect(await replayPass(api as never, w, { get: async () => engine, reset: () => undefined }, { get: async () => honest as UciEngine, reset: () => undefined })).toBe(true);
    expect(posts).toEqual([{ id: "X:1:o1/0", report: await runJudgeJob(honest, own), engine: duelJudgeVersion() }, expect.objectContaining({ id: job.id })]);
    posts.length = 0;
    let resets = 0;
    expect(await replayPass(api as never, w, { get: async () => engine, reset: () => undefined }, { get: async () => Promise.reject(new Error("no engine")), reset: () => void resets++ })).toBe(true);
    expect(posts).toEqual([expect.objectContaining({ id: job.id })]);
    expect([resets, errors]).toEqual([1, ["replay-own"]]);
  });

  it("a run of ours that never answers is given up after a minute: its engine dropped, nothing posted for it, and the searches go on", async () => {
    vi.useFakeTimers();
    try {
      const own = (await checkOf("o2/0", ["u1"])).job;
      const posts: unknown[] = [];
      const api = { request: async (method: string, _p: string, o?: { body?: unknown }) => (method === "GET" ? { status: 200, body: { jobs: [job], own: [{ id: "X:1:o2/0", job: own }] } } : (posts.push(o?.body), { status: 200, body: {} })) };
      const engine: ReplayEngine = { score: async (_f, moves) => moves.map((move) => ({ move, expected: 0.5 })), stop: () => undefined };
      const never = () => new Promise<never>(() => undefined);
      // (Silent at its start, or at its first search.)
      for (const get of [never, async () => ({ topMoves: never, scoreMoves: never }) as unknown as UciEngine]) {
        posts.length = 0;
        let resets = 0;
        const { w, errors } = world();
        const pass = replayPass(api as never, w, { get: async () => engine, reset: () => undefined }, { get, reset: () => void resets++ });
        await vi.advanceTimersByTimeAsync(59_000);
        expect([posts, resets]).toEqual([[], 0]);
        await vi.advanceTimersByTimeAsync(2_000);
        expect(await pass).toBe(true);
        expect(posts).toEqual([expect.objectContaining({ id: job.id })]);
        expect([resets, errors]).toEqual([1, ["replay-own"]]);
      }
    } finally {
      vi.useRealTimers();
    }
  });

  it("its Stockfish is the engine container's own file (engine/Dockerfile)", () => {
    const dockerfile = readFileSync(new URL("../../../engine/Dockerfile", import.meta.url), "utf8");
    expect(dockerfile).toContain(`ADD ${STOCKFISH_RELEASE} `);
  });
});
