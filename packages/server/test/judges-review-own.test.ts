// Review probes, second look: the host's own run before a strike (branch review/anticheat-judges, never merged).
// Each says what an honest device should get; one marked "FINDING" fails on 8e33f47c5.
import { afterEach, describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, JUDGES, JUDGE_REPLAY, modeSettings } from "@chessroyale/core";
import { judgedBoard, legalMoves, quickPart, runJudgeJob, verdictMoves, type EngineLike, type JudgeJob, type JudgeReport, type MoveScore } from "@chessroyale/chess";
import { duelJudgeVersion } from "@chessroyale/chess/duel";
import { createGuest, ensureSchema, type Sql } from "../src/accounts.ts";
import { queueReplay, replayList, replayVerdict, type JudgeReplay } from "../src/judge-replays.ts";
import { replayPass } from "../../../scripts/residents/replay.ts";
import { memoryDb } from "./memory-db.ts";
import { honest, ringMatch, truth } from "./judges-ring.ts";

const T0 = Date.UTC(2027, 0, 1, 12);
const HOUR = 3_600_000;
const FEN = "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3";
const nodes = DEFAULT_SETTINGS.engineNodes;
afterEach(() => void (DEFAULT_SETTINGS.engineNodes = nodes));

/** The next build's honest numbers: every move a little elsewhere (another node count). */
const next: EngineLike = {
  topMoves: async (fen, n) => legalMoves(fen).map((move) => ({ move, expected: 0.3 + 0.4 * (1 - truth(fen, move)) })).sort((a, b) => b.expected - a.expected).slice(0, n),
  scoreMoves: async (fen, moves) => [...new Set(moves)].sort().map((move) => ({ move, expected: 0.3 + 0.4 * (1 - truth(fen, move)) })),
  scoreMovesAt: async (fen, moves) => [...new Set(moves)].sort().map((move) => ({ move, expected: 0.3 + 0.4 * (1 - truth(fen, move)) })),
};
const world = async () => {
  const { sql } = memoryDb();
  await ensureSchema(sql);
  return { sql, a: (await createGuest(sql, T0, "Ann")).user.id, b: (await createGuest(sql, T0, "Bo")).user.id };
};
const strikes = async (sql: Sql, user: string) => (await sql.all<{ reason: string }>("SELECT reason FROM fairplay_log WHERE user_id = ? AND by = 'judges'", user)).map((r) => r.reason);
const honestCheck = async (kind: JudgeReplay["kind"], accounts: string[], id = "a"): Promise<JudgeReplay> => {
  const rules = modeSettings("crowd", { augments: false });
  const job: JudgeJob = { id: `${id}/0`, fen: FEN, picks: legalMoves(FEN).slice(0, 3).sort(), bots: [], seed: 7, rules: { botCandidateMoves: rules.botCandidateMoves ?? DEFAULT_SETTINGS.botCandidateMoves, botRandomMoveChance: 0, botPowerUpLoss: 0 } };
  const report = await runJudgeJob(honest, quickPart(job));
  const board = judgedBoard(quickPart(job), report)!;
  const moves = [board.bestMove, ...verdictMoves(job, [report], [board]).filter((m) => m !== board.bestMove)];
  return { id: `M:${T0}:${id}/0`, kind, match: `M:${T0}`, accounts, fen: FEN, moves: kind === "own" ? [] : moves, nodes: kind === "own" ? 0 : 2_000_000, job: quickPart(job), board, sent: board, why: "x" };
};
/** Every check waiting, as the host would: the native engine far off (best 1, the rest 0), then the devices' build as it is now. */
const host = async (sql: Sql, now: number, build: EngineLike) => {
  const page = await replayList(sql, 10, now);
  for (const ask of page.jobs) {
    const best = ask.searches[0]!.moves[0]!;
    await replayVerdict(sql, { id: ask.id, answers: ask.searches.map((s) => s.moves.map((move) => ({ move, expected: move === best ? 1 : 0 }))) }, now);
  }
  const out = [];
  for (const { id, job } of [...page.own, ...(await replayList(sql, 10, now)).own]) out.push(await replayVerdict(sql, { id, report: await runJudgeJob(build, job), engine: duelJudgeVersion() }, now));
  return out;
};

describe("A: an honest device that two others contradict", () => {
  it("FINDING: two devices with the same changed numbers put a note on the honest one's account, with no run of ours", async () => {
    const L = ringMatch({ k: 3, timed: true, replay: true, judges: { auditShare: 0 } });
    // (Two modified apps, the same change: every move but the best at 0.)
    const gross = (r: JudgeReport): JudgeReport => {
      const best = r.top.reduce((x, y) => (y.expected > x.expected ? y : x)).move;
      const fix = (l: MoveScore[]) => l.map((m) => ({ ...m, expected: m.move === best ? 1 : 0 }));
      return { ...r, top: fix(r.top), extra: fix(r.extra) };
    };
    let good = "";
    await L.judgeNext((judges) => ((good = judges[0]!), []), (r, judge) => (judge === good ? r : gross(r)));
    const [id, ref] = Object.entries(L.core.record.judges!.referees!)[0]!;
    const m = L.last(ref.by, "judge")!;
    const job = (m.jobs as JudgeJob[]).find((j) => j.id === id)!;
    L.core.message(ref.by, { t: "judged", key: m.key, id, report: gross(await runJudgeJob(honest, job)) });
    const d = L.core.record.judges!.devices[good]!;
    console.log("A", good, JSON.stringify(d.why), "queued", JSON.stringify(L.replays.map((r) => [r.kind, r.accounts])));
    expect(d.strikes).toBe(1);
    expect(d.why ?? []).toEqual([]);
    expect(L.replays.map((r) => [r.kind, r.accounts])).toEqual([["own", [`u${good.slice(1)}`]]]);
  });
});

describe("A2: honest devices on two builds (a page open since before a deploy keeps its old files)", () => {
  it("FINDING: two honest devices on the new build contradict an honest one on the old: no note on its account", async () => {
    const L = ringMatch({ k: 3, timed: true, replay: true, judges: { auditShare: 0 } });
    // (Every job answered by hand: judgeNext's own are honest on one build.)
    const answers = new Map<string, JudgeReport>();
    let old = "";
    await L.judgeNext((judges) => ((old = judges[0]!), judges));
    const m0 = L.last(old, "judge")!;
    const job = (m0.jobs as JudgeJob[])[0]!;
    for (const id of ["p1", "p2", "p3"]) answers.set(id, await runJudgeJob(id === old ? next : honest, job));
    for (const t of Object.values(L.core.record.judges!.tasks!)) for (const j of [...t.judges]) L.core.message(j, { t: "judged", key: m0.key, id: job.id, report: answers.get(j)! });
    const [id, ref] = Object.entries(L.core.record.judges!.referees!)[0]!;
    L.core.message(ref.by, { t: "judged", key: L.last(ref.by, "judge")!.key, id, report: answers.get(ref.by)! });
    const d = L.core.record.judges!.devices[old]!;
    console.log("A2", old, JSON.stringify(d.why));
    expect(d.why ?? []).toEqual([]);
  });
});

describe("B: a deploy that changes the devices' build, between the answer and our run", () => {
  it("kept as `own` before the deploy: dropped, no strike", async () => {
    const { sql, a, b } = await world();
    await queueReplay(sql, await honestCheck("own", [a, b]), T0);
    DEFAULT_SETTINGS.engineNodes = nodes + 50_000;
    expect(await host(sql, T0 + HOUR, next)).toEqual([{ ok: true, off: null, struck: 0 }]);
    expect(await strikes(sql, a)).toEqual([]);
  });
  for (const kind of ["audit", "lone"] as const)
    it(`FINDING: kept as \`${kind}\` before the deploy, turned into \`own\` after it: honest devices get no strike`, async () => {
      const { sql, a, b } = await world();
      await queueReplay(sql, await honestCheck(kind, [a, b]), T0);
      DEFAULT_SETTINGS.engineNodes = nodes + 50_000;
      const out = await host(sql, T0 + HOUR, next);
      console.log("B", kind, JSON.stringify(out), JSON.stringify(await strikes(sql, a)));
      expect(await strikes(sql, a)).toEqual([]);
      expect(await strikes(sql, b)).toEqual([]);
    });
  it("FINDING: a page open since before the deploy, judging after it: its own build's honest numbers are no strike", async () => {
    const { sql, a } = await world();
    DEFAULT_SETTINGS.engineNodes = nodes + 50_000;
    await queueReplay(sql, await honestCheck("own", [a]), T0);
    const out = await host(sql, T0, next);
    console.log("C", JSON.stringify(out));
    expect(await strikes(sql, a)).toEqual([]);
  });
});

describe("D: our run late, gone, halfway, twice; old rows", () => {
  it("taken and never answered: listed again after retryMinutes, then past its keep nobody is struck", async () => {
    const { sql, a, b } = await world();
    await queueReplay(sql, await honestCheck("own", [a, b]), T0);
    expect((await replayList(sql, 10, T0)).own).toHaveLength(1);
    expect((await replayList(sql, 10, T0 + 60_000)).own).toHaveLength(0);
    const at = T0 + JUDGE_REPLAY.retryMinutes * 60_000 + 1;
    expect((await replayList(sql, 10, at)).own).toHaveLength(1);
    expect(await host(sql, T0 + JUDGE_REPLAY.keepHours * HOUR + 1, next)).toEqual([]);
    expect(await strikes(sql, a)).toEqual([]);
  });
  it("turned into `own`, the host restarted before our run, both answers sent twice: nobody honest struck, nothing left", async () => {
    const { sql, a, b } = await world();
    await queueReplay(sql, await honestCheck("audit", [a, b]), T0);
    const [ask] = (await replayList(sql, 10, T0)).jobs;
    const best = ask!.searches[0]!.moves[0]!;
    const body = { id: ask!.id, answers: ask!.searches.map((s) => s.moves.map((move) => ({ move, expected: move === best ? 1 : 0 }))) };
    expect(await replayVerdict(sql, body, T0)).toMatchObject({ again: true });
    expect(await replayVerdict(sql, body, T0)).toMatchObject({ ok: false });
    const [own] = (await replayList(sql, 10, T0 + HOUR)).own;
    const mine = { id: own!.id, report: await runJudgeJob(honest, own!.job), engine: duelJudgeVersion() };
    expect(await replayVerdict(sql, mine, T0 + HOUR)).toMatchObject({ ok: true, struck: 0 });
    expect(await replayVerdict(sql, mine, T0 + HOUR)).toMatchObject({ ok: false, status: 409 });
    expect(await strikes(sql, a)).toEqual([]);
  });
  it("the live table as it is now, rows in it: the column is added, the rows stay and strike nobody, and the old Worker's writes still go in", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    await sql.run("ALTER TABLE judge_replays DROP COLUMN own");
    await sql.run("UPDATE meta SET value = 'before' WHERE key = 'schema'");
    const a = (await createGuest(sql, T0, "Ann")).user.id;
    const r = await honestCheck("audit", [a]);
    const old = (id: string) => sql.run("INSERT INTO judge_replays (id, kind, match, accounts, fen, moves, nodes, job, board, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", id, r.kind, r.match, JSON.stringify(r.accounts), r.fen, JSON.stringify(r.moves), r.nodes, JSON.stringify(r.job), JSON.stringify(r.board), T0);
    await old("o1");
    await ensureSchema(sql, {});
    await ensureSchema(sql, {});
    await old("o2");
    expect(await sql.all("SELECT id, own FROM judge_replays ORDER BY id")).toEqual([{ id: "o1", own: null }, { id: "o2", own: null }]);
    expect(await host(sql, T0, next)).toEqual([]);
    expect(await strikes(sql, a)).toEqual([]);
  });
});

describe("E: what waits while our run goes", () => {
  it("an engine of ours that never answers holds up the pass (the engine server's searches give up after 60 s)", async () => {
    const api = { request: async (m: string) => ({ status: 200, body: m === "GET" ? { jobs: [{ id: "s", fen: FEN, searches: [{ moves: ["e2e4"], nodes: 1 }] }], own: [{ id: "o", job: (await honestCheck("own", ["u"])).job }] } : { ok: true } }) };
    let searched = false;
    const silent = { topMoves: () => new Promise<never>(() => undefined), scoreMoves: () => new Promise<never>(() => undefined) };
    const pass = replayPass(api as never, { stopping: () => false, error: () => undefined, log: () => undefined, paused: () => undefined } as never, { get: async () => ({ score: async () => ((searched = true), []), stop: () => undefined }), reset: () => undefined }, { get: async () => silent as never, reset: () => undefined });
    const done = await Promise.race([pass.then(() => "done"), new Promise((r) => setTimeout(() => r("still waiting"), 1_500))]);
    // (As it is on 8e33f47c5: still waiting, the next search never asked for. Nobody is struck; the checks wait and expire.)
    expect([done, searched, JUDGES.soloBlame]).toEqual(["still waiting", false, 60]);
  });
});
