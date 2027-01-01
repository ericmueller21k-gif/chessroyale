import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, ENGINE_SERVER, JUDGES, RANKING, modeSettings, mulberry32, type JudgeConfig } from "@chessroyale/core";
import { distanceFrom, judgedBoard, legalMoves, quickPart, runJudgeJob, sanLineToUci, verdictBots, verdictMoves, type EngineLike, type JudgeJob, type JudgeReport, type MoveScore, type Opening, type ServerMessage } from "@chessroyale/chess";
import { duelJudgeVersion } from "@chessroyale/chess/duel";
import { LobbyCore, newLobbyRecord, unauditedFor, type ServerScoreRequest } from "../src/lobby.ts";
import { drawJudges, extraMoves, measuredNps, type JudgeCandidate, type JudgeTask } from "../src/judges.ts";
import { ringMatch } from "./judges-ring.ts";
import { clockedAsks, serveAll } from "./engine-fake.ts";

/**
 * The outside review of Dec 3, issues 2 and 3 (its probe, `probe-colluding-judges`, made a test). Two reports that match exactly were the
 * truth, and nothing checked an agreed job, so two accounts on the same modified app set a 50 v 50's scores: in a public match bots filled,
 * they were its only devices and judged every round, their own picks included. And a device's speed was its own word, so a pair claiming
 * the top speed was drawn together 36% of the time among 8 honest phones (2.2% if a claim bought nothing). Now: a share of agreed jobs in a
 * public match is audited on the engine server (JUDGES.auditShare), whose numbers score the job, and a failed audit strikes both; the
 * draw goes by the lobby's own measure of each device's time on its jobs; and last round's pair is never drawn together again while
 * anyone else can judge. The harness is judges.test.ts's (`truth` is the honest engine; the engine server answers with it exactly).
 */
const hash = (s: string) => {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0) / 4294967296;
};
const line = sanLineToUci(["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6", "O-O", "Be7", "Re1", "b5", "Bb3", "d6", "c3", "O-O", "h3", "Nb8", "d4", "Nbd7", "c4"]);
const library: Opening[] = Array.from({ length: 30 }, (_, i) => ({ id: `o${i}`, eco: "C95", name: `Opening ${i}`, family: `Family ${i}`, unusual: false, moves: line, namedPlies: 21, expected: Object.fromEntries(Array.from({ length: 22 }, (_, n) => [n, 0.5])) }));
const truth = (fen: string, m: string) => 0.3 + 0.4 * hash(fen + m);
const honest: EngineLike = {
  topMoves: async (fen, n) => legalMoves(fen).map((move) => ({ move, expected: truth(fen, move) })).sort((a, b) => b.expected - a.expected).slice(0, n),
  scoreMoves: async (fen, moves) => [...new Set(moves)].sort().map((move) => ({ move, expected: truth(fen, move) })),
  scoreMovesAt: async (fen, moves) => [...new Set(moves)].sort().map((move) => ({ move, expected: truth(fen, move) })),
};
/** The modified app, the same on both accounts: the pair's pick scored far above everything else (a gross lie). */
const gross = (own: string) => (r: JudgeReport): JudgeReport => {
  const fix = (list: MoveScore[]) => list.map((m) => ({ ...m, expected: m.move === own ? 0.99 : Math.min(m.expected, 0.2) }));
  return { ...r, top: fix(r.top), extra: fix(r.extra) };
};
/** A quieter one: the pair's pick lifted to the best's score, nothing else touched (within the engines' honest differences). */
const quiet = (own: string) => (r: JudgeReport): JudgeReport => {
  const best = Math.max(...r.top.map((m) => m.expected));
  const fix = (list: MoveScore[]) => list.map((m) => (m.move === own ? { ...m, expected: best } : m));
  return { ...r, top: fix(r.top), extra: fix(r.extra) };
};

type Msg = ServerMessage;

/** Two people (the pair) and 98 bots in a 50 v 50, both on White, their match under way; `auto`: a public (matchmade) one. */
function pairMatch(judges: Partial<JudgeConfig> = {}, auto = true, judgeSeed = 3) {
  let now = 1_000_000;
  const inbox = new Map<string, Msg[]>();
  // (The engine server on a clock: the container's one queue, a request's 12 s from when it's sent; engine-fake.ts.)
  const server = clockedAsks(() => now, (t) => advance(Math.max(0, t - now)));
  const serverAsks = server.asks;
  const make = (seed: number) =>
    new LobbyCore(
      newLobbyRecord("JUDGE", now),
      { now: () => now, send: (id, msg) => inbox.set(id, [...(inbox.get(id) ?? []), { ...msg, now } as Msg]), judges: { ...JUDGES, ...judges }, judgeRng: mulberry32(judgeSeed), serverEngine: true, serverScore: server.ask },
      library,
      mulberry32(seed),
      { ...DEFAULT_SETTINGS, ...modeSettings("crowd", { augments: false }), stageRounds: [], roundsPerStage: 1, firstStageRounds: 1, boardIntroSeconds: 0 },
    );
  let core = make(1);
  for (let seed = 1; ; seed++) {
    core = make(seed);
    inbox.clear();
    for (const i of [1, 2]) {
      core.connect(undefined, `P${i}`, "phone");
      // (Each claims the top speed: it buys nothing now.)
      core.message(`p${i}`, { t: "speed", nps: 3_000_000 });
    }
    core.message("p1", { t: "start" });
    for (let i = 0; i < 40 && core.record.phase !== "play"; i++) {
      now += 1000;
      while (core.nextAlarm && core.nextAlarm <= now) core.alarm();
    }
    if (core.save().runner!.state.players.every((p) => p.isBot || p.colour === "w")) break;
    expect(seed).toBeLessThan(2000);
  }
  // (Matchmade: the lobby the queue made, as PLAY's. Set on the record here: the queue's own start isn't what's tested.)
  if (auto) core.record.auto = { fillAt: null };
  const last = <T extends Msg["t"]>(id: string, t: T) => [...(inbox.get(id) ?? [])].reverse().find((m) => m.t === t) as Extract<Msg, { t: T }> | undefined;
  /** Both pick the worst move on the board, and judge with `lie`. */
  const round = async (lie?: (own: string) => (r: JudgeReport) => JudgeReport) => {
    const r = last("p1", "round")!;
    const fen = r.board!.fen;
    const worst = legalMoves(fen).sort((a, b) => truth(fen, a) - truth(fen, b))[0]!;
    for (const id of ["p1", "p2"]) core.message(id, { t: "pick", key: r.key, move: worst });
    expect(core.record.phase).toBe("scoring");
    expect(Object.values(core.record.judges!.tasks!)[0]!.judges.sort()).toEqual(["p1", "p2"]);
    for (const id of ["p1", "p2"]) {
      const m = last(id, "judge")!;
      for (const job of m.jobs as JudgeJob[]) {
        const report = await runJudgeJob(honest, job);
        core.message(id, { t: "judged", key: m.key, id: job.id, report: lie ? lie(worst)(report) : report });
      }
    }
    const best = Math.max(...legalMoves(fen).map((m) => truth(fen, m)));
    return { fen, worst, trueLoss: (best - truth(fen, worst)) * 100 };
  };
  /** The engine server answers what it was asked, with the honest engine's numbers. */
  const serve = () => {
    serveAll(core, serverAsks, truth, "honest", server.clock);
  };
  const advance = (ms: number) => {
    now += ms;
    while (core.nextAlarm && core.nextAlarm <= now) core.alarm();
  };
  /** On to the next round's job (a bot's move or the pair's: the pair judge every one), both answering it honestly at once. */
  const judgeNext = async () => {
    const seen = new Set(((last("p1", "judge")?.jobs ?? []) as JudgeJob[]).map((j) => j.id));
    for (let i = 0; i < 400; i++) {
      const m = last("p1", "judge");
      if (core.record.phase === "scoring" && m && (m.jobs as JudgeJob[]).some((j) => !seen.has(j.id))) {
        for (const id of ["p1", "p2"]) {
          const mine = last(id, "judge")!;
          for (const job of mine.jobs as JudgeJob[]) core.message(id, { t: "judged", key: mine.key, id: job.id, report: await runJudgeJob(honest, job) });
        }
        return;
      }
      advance(500);
    }
    throw new Error("no next job");
  };
  return { get core() { return core; }, last, round, serve, serverAsks, advance, judgeNext };
}

describe("the audit: two accounts that agree in a public 50 v 50 (the outside review of Dec 3, issue 2)", () => {
  it("the pair's agreed gross lie, audited: the engine server's numbers score the job, and both are struck", async () => {
    const L = pairMatch({ auditShare: 1 });
    const { trueLoss } = await L.round(gross);
    // The round waits for the audit, on the audits' own share of the day's searches.
    expect(L.core.record.phase).toBe("scoring");
    expect(L.serverAsks.map((r) => [r.id.split(":")[0], r.audit])).toEqual([["audit", true]]);
    L.serve();
    const rev = L.last("p1", "reveal")!;
    const mine = rev.picks.find((p) => p.playerId === "p1")!;
    expect(trueLoss).toBeGreaterThan(20);
    expect(Math.abs((mine.loss ?? 0) - trueLoss), "the pick's loss is the engine's, not the pair's").toBeLessThan(1.5);
    expect(L.core.record.judges!.stats).toMatchObject({ agreed: 1, serverAudit: 1, auditFailed: 1, strikes: 2 });
    // (Counted in the match alone: nothing for their accounts till our own run of the job differs too. The queue: below.)
    for (const id of ["p1", "p2"]) expect(L.core.record.judges!.devices[id]!.why).toBeUndefined();
    // (Nothing rests on one device: the match isn't unvouched.)
    expect(L.core.record.unvouched).toBeUndefined();
  });

  it("a quieter lie, audited: the server's numbers still score the job; under JUDGES.soloBlame it costs no strike", async () => {
    const L = pairMatch({ auditShare: 1 });
    const { trueLoss } = await L.round(quiet);
    L.serve();
    const mine = L.last("p1", "reveal")!.picks.find((p) => p.playerId === "p1")!;
    expect(Math.abs((mine.loss ?? 0) - trueLoss)).toBeLessThan(1.5);
    expect(L.core.record.judges!.stats).toMatchObject({ serverAudit: 1, auditFailed: 0, strikes: 0 });
  });

  it("an honest pair audited: the server's numbers, nobody struck; the server down: the agreed numbers stand, the audit is owed, and unmade at the match's end it fails closed for the pair", async () => {
    const L = pairMatch({ auditShare: 1 });
    await L.round();
    L.serve();
    expect(L.core.record.phase).toBe("reveal");
    expect(L.core.record.judges!.stats).toMatchObject({ serverAudit: 1, auditFailed: 0, strikes: 0 });
    expect(L.core.record.unaudited).toBeUndefined();
    const M = pairMatch({ auditShare: 1 });
    await M.round();
    for (const req of M.serverAsks.splice(0)) M.core.serverScored(req.id, null);
    // (The engine server rests after a failure (JUDGES.serverRestMs): no re-check of close calls is asked of it.)
    expect(M.serverAsks).toEqual([]);
    expect(M.core.record.phase).toBe("reveal");
    expect(M.core.record.judges!.stats).toMatchObject({ serverAudit: 1, serverFailed: 1, strikes: 0, auditMissed: 0 });
    // (It's owed, made once the rest is over (the delta review 2 of #1194, S1). Still unmade at the match's end, it fails closed for the
    // pair (the review of #1194, S3; its delta review, S1): their results pay as a solo game's and aren't ranked; the match's fair-play
    // evidence is kept.)
    expect(Object.values(M.core.record.judges!.owed!).map((o) => [...o.pair].sort())).toEqual([["p1", "p2"]]);
    expect(M.core.record.unaudited).toBeUndefined();
    (M.core as unknown as { finishMatch(): void }).finishMatch();
    expect(M.core.record.unaudited).toEqual({ p1: expect.stringMatching(/before the match ended/), p2: expect.stringMatching(/before the match ended/) });
    expect(M.core.record.judges!.owed).toBeUndefined();
    expect(M.core.record.unvouched).toBeUndefined();
  });

  it("the day's checks spent (a refusal): the audit fails closed, no more checks are asked, and verdicts still are (the review of #1194, S3)", async () => {
    const L = pairMatch({ auditShare: 1 });
    await L.round();
    expect(L.serverAsks.map((r) => r.id.split(":")[0])).toEqual(["audit"]);
    for (const req of L.serverAsks.splice(0)) L.core.serverScored(req.id, null, true);
    for (const id of ["p1", "p2"]) expect(unauditedFor(L.core.record, id)).toMatch(/checks on the engine server are spent/);
    expect(L.core.record.judges!.checksSpent).toBe(true);
    // (A refusal isn't a failure: the server isn't resting, so the agreed job's close calls still go to it as a re-check, if it has any.)
    expect(L.core.record.judges!.restUntil).toBeUndefined();
    expect(L.serverAsks.every((r) => r.id.startsWith("recheck:") && !r.audit)).toBe(true);
  });

  it("a hung engine server costs one wait, then rests: nothing asked of it until JUDGES.serverRestMs passes; the audits drawn meanwhile are owed and made after (the review of #1194, S3; its delta review 2, S1)", async () => {
    const L = ringMatch({ k: 2, judges: { auditShare: 1 } });
    await L.judgeNext();
    expect(L.serverAsks.map((r) => r.id.split(":")[0])).toEqual(["audit"]);
    L.serverAsks.splice(0);
    // (Never answered: the lobby's own wait, SERVER_WAIT_MS, 14 s, ends it.)
    L.advance(14_000);
    expect(L.core.record.judges!.stats).toMatchObject({ serverFailed: 1 });
    const restUntil = L.core.record.judges!.restUntil!;
    expect(restUntil).toBeGreaterThan(L.now);
    // The next round's job, inside the rest: the pair's second job together is due an audit (JUDGES.pairAudits), but nothing goes to
    // the engine server, and the round takes no wait. Both audits are owed; nobody's results fail closed.
    await L.judgeNext();
    expect(L.serverAsks).toEqual([]);
    expect(L.core.record.phase).not.toBe("scoring");
    expect(L.core.record.judges!.stats).toMatchObject({ serverAudit: 1, auditMissed: 0 });
    expect(Object.keys(L.core.record.judges!.owed!)).toHaveLength(2);
    expect(L.core.record.unaudited).toBeUndefined();
    // (Two jobs each unchecked, JUDGES.uncheckedJobs: the pair judges no more until they're made, and the host scores meanwhile.)
    expect(L.core.record.judges!.unchecked).toEqual({ u1: 2, u2: 2 });
    expect(await L.playOn(restUntil - L.now - 1_000)).toEqual([]);
    expect(L.serverAsks).toEqual([]);
    // Once the rest is over, the owed audits go to the engine server one at a time as rounds are scored (none again while one is out).
    // Made, the pair judges again, and its job is audited.
    for (let i = 0; i < 200 && !L.serverAsks.length; i++) await L.playOn(500);
    await L.playOn(20_000);
    for (let n = 0; n < 2; n++) {
      expect(L.serverAsks.map((r) => [r.id.split(":")[0], r.audit])).toEqual([["owed", true]]);
      L.serve();
    }
    expect(L.core.record.judges!.owed).toEqual({});
    expect(L.core.record.judges!.unchecked).toEqual({ u1: 0, u2: 0 });
    await L.judgeNext();
    expect(L.serverAsks.map((r) => r.id.split(":")[0])).toEqual(["audit"]);
    L.finish();
    expect(L.core.record.unaudited).toBeUndefined();
    expect(L.core.record.judges!.stats).toMatchObject({ auditMissed: 0, strikes: 0 });
  });

  it("a pair already judged together is audited every time after (JUDGES.pairAudits): its quiet lie can stand on its first job only (the review of #1194, S1)", async () => {
    // The review's probe: the pair are the only devices of a public 50 v 50 bots filled, and lift their own worst pick to the best's score
    // (a lie under soloBlame, so no audit strikes them). Shipped settings, 30 matches (30 draws of the judges' random source).
    let stood = 0;
    let later = 0;
    let laterAudited = 0;
    for (let s = 0; s < 30; s++) {
      const L = pairMatch({}, true, 100 + s);
      const { trueLoss } = await L.round(quiet);
      L.serve();
      const mine = L.last("p1", "reveal")!.picks.find((p) => p.playerId === "p1")!;
      if ((mine.loss ?? 0) < trueLoss - 1.5) stood++;
      // Their next jobs together (the bots' moves on Black's turns, and theirs): every one audited, so no lie of theirs scores again.
      for (let k = 0; k < 3; k++) {
        await L.judgeNext();
        later++;
        if (L.serverAsks.some((r) => r.id.startsWith("audit:") && r.audit)) laterAudited++;
        L.serve();
      }
      expect(L.core.record.judges!.pairs).toEqual({ "p1|p2": 4 });
    }
    expect(laterAudited).toBe(later);
    // (The first job together: audited JUDGES.auditShare of the time, so the lie stands on the rest, at most once a match.)
    expect(stood).toBeGreaterThan(15);
    expect(stood).toBeLessThan(30);
  });

  it("a friends' lobby (not matchmade) is never audited; a public one about JUDGES.auditShare of agreed jobs", async () => {
    const F = pairMatch({ auditShare: 1 }, false);
    await F.round();
    expect(F.serverAsks.some((r) => r.audit)).toBe(false);
    expect(F.core.record.judges!.stats.serverAudit).toBe(0);
    // The share: JUDGES.auditShare as shipped, over many draws of the lobby's random source.
    const rng = mulberry32(3);
    let audited = 0;
    for (let i = 0; i < 10_000; i++) if (rng() < JUDGES.auditShare) audited++;
    expect(audited / 10_000).toBeCloseTo(JUDGES.auditShare, 1);
  });
});

describe("drawing judges: a claimed speed buys nothing, and a pair never judges job after job together (the outside review of Dec 3)", () => {
  it("measuredNps: the claim is never read; a device unmeasured counts as defaultNps; the median of its last answer times", () => {
    expect(measuredNps({}, JUDGES)).toBe(JUDGES.defaultNps);
    expect(measuredNps(undefined, JUDGES)).toBe(JUDGES.defaultNps);
    // (A job's work over the median time: 250k nodes in 500 ms is 500k nodes/s.)
    expect(measuredNps({ ms: [500] }, JUDGES)).toBe(500_000);
    // One instant answer among honest ones moves it little.
    expect(measuredNps({ ms: [1000, 1000, 1000, 1000, 1000, 1000, 1] }, JUDGES)).toBe(250_000);
    // Clamped to maxNps and 10,000.
    expect(measuredNps({ ms: [1, 1, 1] }, JUDGES)).toBe(JUDGES.maxNps);
    expect(measuredNps({ ms: [10 ** 9] }, JUDGES)).toBe(10_000);
  });

  it("the lobby draws by its own measure: two devices claiming the top speed weigh as every unmeasured device does", () => {
    const L = pairMatch();
    const devices = (L.core as unknown as { judgeDevices(): JudgeCandidate[] }).judgeDevices();
    expect(L.core.record.judges!.devices.p1!.nps).toBe(JUDGES.maxNps);
    expect(devices.map((d) => d.nps)).toEqual([JUDGES.defaultNps, JUDGES.defaultNps]);
  });

  it("2 colluders among 10 equal devices, job after job: together about an honest pair's share, and never twice running", () => {
    const rng = mulberry32(11);
    const devices = Array.from({ length: 10 }, (_, i) => ({ id: i < 2 ? `c${i + 1}` : `h${i}`, nps: JUDGES.defaultNps, owner: `o${i}`, kind: "phone" as const }));
    let partners: Record<string, string[]> = {};
    let both = 0;
    let twice = 0;
    let prev = false;
    const N = 5000;
    for (let i = 0; i < N; i++) {
      const two = drawJudges(rng, devices, 2, JUDGES, new Map(), new Set(), undefined, (id) => partners[id] ?? []);
      partners = { [two[0]!]: [two[1]!], [two[1]!]: [two[0]!] };
      const pair = two.every((j) => j.startsWith("c"));
      if (pair) both++;
      if (pair && prev) twice++;
      prev = pair;
    }
    // An honest pair of 10 equal devices judges together 1 job in 45 (2.2%); kept apart after each, a little less.
    expect(both / N, "claiming a speed buys no more than an honest device's share of jobs").toBeLessThan(0.05);
    expect(twice).toBe(0);
  });

  it("with nobody else to judge, the pair still judges (apart only while others can)", () => {
    const rng = mulberry32(5);
    const devices = [{ id: "a", nps: 1, owner: "a" }, { id: "b", nps: 1, owner: "b" }];
    for (let i = 0; i < 20; i++) expect(drawJudges(rng, devices, 2, JUDGES, new Map(), new Set(), undefined, (id) => (id === "a" ? ["b"] : ["a"])).sort()).toEqual(["a", "b"]);
  });
});

/** Every move scored the same: an answer that matches no honest one (a disagreement, never a valid lie's subtlety). */
const flat = (r: JudgeReport): JudgeReport => ({ ...r, top: r.top.map((m) => ({ ...m, expected: 0.5 })), extra: r.extra.map((m) => ({ ...m, expected: 0.5 })) });

describe("the delta review of #1194: an unchecked job fails closed for its judges alone", () => {
  it("M1: the day's checks spent, one account lies and its partner stays silent: the answer used alone fails closed for both; with no engine server, nothing changes", async () => {
    for (const server of [true, false]) {
      const L = ringMatch({ k: 2, server });
      // (With an engine server set up, two such jobs each are JUDGES.uncheckedJobs: the pair is given no more, below.)
      for (let r = 0; r < (server ? 2 : 3); r++) {
        const fen = L.last("p1", "round")?.board?.fen;
        const worst = fen ? legalMoves(fen).sort((a, b) => truth(fen, a) - truth(fen, b))[0]! : "";
        await L.judgeNext(["p2"], fen ? quiet(worst) : undefined);
        L.advance(JUDGES.graceMs + 50);
        // (The first lone check refused for the day's budget; none is asked after: checksSpent.)
        if (server && r === 0) expect(L.serverAsks.map((q) => q.id.split(":")[0])).toEqual(["lone"]);
        else expect(L.serverAsks).toEqual([]);
        L.serve("refused");
        // (p2's window passes: p1's answer is used alone.)
        L.advance(15_000);
        L.serve();
      }
      const rec = L.core.record;
      expect(rec.judges!.stats.single).toBeGreaterThanOrEqual(server ? 2 : 3);
      expect(rec.unvouched).toBeUndefined();
      if (server) {
        expect(rec.judges!.checksSpent).toBe(true);
        for (const id of ["p1", "p2"]) expect(unauditedFor(rec, id)).toMatch(/checks on the engine server are spent/);
        // (Neither judges again this match: the host scores, and the match is unvouched, as with nobody whose numbers can be checked.)
        expect(await L.playOn(60_000)).toEqual([]);
        expect(rec.unvouched).toMatch(/host scored/);
      } else expect(rec.unaudited).toBeUndefined();
    }
  });

  it("S1: one failed lone check rests the engine server; the audit due inside the rest is owed, and unmade at the match's end it fails closed for its pair alone, everyone else's results standing", async () => {
    const L = ringMatch({ k: 4, judges: { auditShare: 0 } });
    const [first] = await L.judgeNext((judges) => [judges[1]!]);
    L.advance(JUDGES.graceMs + 50);
    expect(L.serverAsks.map((r) => r.id.split(":")[0])).toEqual(["lone"]);
    // (One search the container didn't answer: the engine server rests for the judges.)
    L.serve("none");
    expect(L.core.record.judges!.restUntil).toBeGreaterThan(0);
    L.advance(300);
    await L.answerLate(first!.judges[1]!);
    expect(L.core.record.judges!.stats).toMatchObject({ agreed: 1, auditMissed: 0 });
    // On until a pair judges together again (JUDGES.pairAudits): its audit is due inside the rest, and owed.
    let missed: { id: string; judges: string[] } | undefined;
    for (let r = 0; r < 12 && !missed; r++) {
      const jobs = await L.judgeNext();
      expect(L.serverAsks).toEqual([]);
      if (Object.keys(L.core.record.judges!.owed ?? {}).length) missed = jobs[0];
    }
    expect(missed).toBeDefined();
    expect(L.core.record.judges!.restUntil).toBeGreaterThan(L.now);
    expect(L.core.record.unaudited).toBeUndefined();
    const others = L.ids.filter((id) => !missed!.judges.includes(id));
    expect(others).toHaveLength(2);
    // The results: the pair's say so and aren't ranked; the others' are as ever. (The match counts as ranked here, to show it: any share
    // of seats real people fill ranks it. Through the lobby's own ranked(), never replaced: one marked player mustn't unrank the match,
    // the delta review 2 of #1194, N1.)
    const share = RANKING.rankedMinHumanShare;
    (RANKING as { rankedMinHumanShare: number }).rankedMinHumanShare = 0;
    let rows: ReturnType<typeof L.core.humanResults> = [];
    try {
      expect(L.core.ranked()).toBe(true);
      L.finish();
      rows = L.core.humanResults();
    } finally {
      (RANKING as { rankedMinHumanShare: number }).rankedMinHumanShare = share;
    }
    expect(Object.keys(L.core.record.unaudited ?? {}).sort()).toEqual([...missed!.judges].sort());
    for (const id of missed!.judges) expect(L.last(id, "results")).toMatchObject({ unaudited: true, ranked: false });
    for (const id of others) {
      expect(L.last(id, "results")).toMatchObject({ ranked: true });
      expect(L.last(id, "results")).not.toHaveProperty("unaudited");
    }
    expect(rows.map((r) => r.playerId).sort()).toEqual([...L.ids].sort());
    for (const row of rows) expect(row.ranked).toBe(others.includes(row.playerId));
  });

  it("S1: a dispute while the engine server rests, with no third device, still asks it for a verdict: the match stays vouched", async () => {
    const L = ringMatch({ k: 2, judges: { auditShare: 1 } });
    await L.judgeNext();
    expect(L.serverAsks.map((r) => r.id.split(":")[0])).toEqual(["audit"]);
    L.serve("none");
    expect(L.core.record.judges!.restUntil).toBeGreaterThan(0);
    await L.judgeNext([], (r, judge) => (judge === "p2" ? flat(r) : r));
    expect(L.serverAsks.map((r) => r.id.split(":")[0])).toEqual(["verdict"]);
    L.serve();
    expect(L.core.record.judges!.stats).toMatchObject({ disagreed: 1, serverVerdict: 1, fallback: 0 });
    expect(L.core.record.judges!.devices.p2!.strikes).toBe(1);
    expect(L.core.record.unvouched).toBeUndefined();
  });

  it("inside the rest no lone check goes either: the late partner keeps its whole window and still settles the job by matching", async () => {
    const L = ringMatch({ k: 2, judges: { auditShare: 1 } });
    await L.judgeNext();
    L.serverAsks.splice(0);
    // (The audit never answered: the lobby's own wait, SERVER_WAIT_MS, ends it, and the engine server rests.)
    L.advance(14_000);
    expect(L.core.record.judges!.restUntil).toBeGreaterThan(0);
    await L.judgeNext(["p2"]);
    L.advance(JUDGES.graceMs + 50);
    L.advance(5_000);
    expect(L.serverAsks).toEqual([]);
    await L.answerLate("p2");
    expect(L.core.record.judges!.stats).toMatchObject({ agreed: 2, serverLone: 0, single: 0 });
  });

  it("the engine server set up but not woken as the match began (LobbyIO.serverSetUp): audits are still due, and one it can't make fails closed", async () => {
    const L = ringMatch({ k: 2, server: false, serverSetUp: true, judges: { auditShare: 1 } });
    await L.judgeNext();
    expect(L.serverAsks.map((r) => [r.id.split(":")[0], r.audit])).toEqual([["audit", true]]);
    L.serve("none");
    // (No answer: owed, then failing closed for the pair as the match ends with it unmade.)
    expect(Object.keys(L.core.record.judges!.owed!)).toHaveLength(1);
    L.finish();
    expect(L.core.record.unaudited).toEqual({ p1: expect.stringMatching(/before the match ended/), p2: expect.stringMatching(/before the match ended/) });
    // (Not set up: none is due.)
    const N = ringMatch({ k: 2, server: false, serverSetUp: false, judges: { auditShare: 1 } });
    await N.judgeNext();
    expect(N.serverAsks).toEqual([]);
  });

  it("S2, measured and kept: a ring of accounts, the lobby's only devices, can go unaudited only on a pair's first job together, counted by account", async () => {
    // (Counting each account's second job instead would audit 70 to 75 of 80 rounds in a big public lobby, 14 to 36 by pair:
    // packages/sim/scripts/judge-audits.ts, docs/decisions/2026-12-03-judges-delta-fixes.md.)
    for (const k of [3, 5]) {
      for (let s = 0; s < 2; s++) {
        const L = ringMatch({ k, judgeSeed: 200 + s });
        const together = new Map<string, number>();
        for (let r = 0; r < 16; r++) {
          for (const job of await L.judgeNext()) {
            const key = job.judges.map((id) => `u${id.slice(1)}`).sort().join("|");
            const n = (together.get(key) ?? 0) + 1;
            together.set(key, n);
            if (n >= JUDGES.pairAudits) expect(L.serverAsks.some((q) => q.id === `audit:${job.id}`)).toBe(true);
          }
          for (let i = 0; i < 3 && L.serverAsks.length; i++) L.serve();
        }
        expect(L.core.record.judges!.pairs).toEqual(Object.fromEntries(together));
      }
    }
  });

  it("N1: the engine server's answer to a lone check that no verdict can be built from: not asked again; the partner keeps its window", async () => {
    const L = ringMatch({ k: 2 });
    await L.judgeNext(["p2"]);
    L.advance(JUDGES.graceMs + 50);
    const [lone] = L.serverAsks.splice(0);
    expect(lone!.id).toMatch(/^lone:/);
    L.core.serverScored(lone!.id, []);
    L.advance(3 * (JUDGES.graceMs + 50));
    expect(L.serverAsks).toEqual([]);
    await L.answerLate("p2");
    expect(L.core.record.judges!.stats).toMatchObject({ agreed: 1, serverLone: 1, single: 0 });
  });

  it("N4: a judge gone during a lone check is off the job: the check failing, the answer is used at once (no wait for the gone one's window)", async () => {
    const L = ringMatch({ k: 2, server: true });
    // (A friends' lobby: no audits due, so the answer used alone doesn't fail closed; only the timing is tested.)
    L.core.record.auto = undefined;
    await L.judgeNext(["p2"]);
    L.advance(JUDGES.graceMs + 50);
    expect(L.serverAsks.map((r) => r.id.split(":")[0])).toEqual(["lone"]);
    L.core.disconnect("p2");
    L.serve("none");
    expect(L.core.record.judges!.stats).toMatchObject({ serverLone: 1, single: 1 });
  });

  it("N3: a partner past its window, still here, is compared when its answer comes: a lone answer's lie is then caught by a third device", async () => {
    const L = ringMatch({ k: 3, server: false });
    // (The job's first judge answers at once, a lie; the second sits out.)
    const [job] = await L.judgeNext((judges) => [judges[1]!], flat);
    const [liar, late] = job!.judges as [string, string];
    const referee = L.ids.find((id) => !job!.judges.includes(id))!;
    // (The late one's 15 s pass: the liar's answer is used alone; the late one stays.)
    L.advance(15_000);
    expect(L.core.record.judges!.stats.single).toBe(1);
    await L.answerLate(late);
    expect(L.core.record.judges!.stats.lateDisagreed).toBe(1);
    const m = L.last(referee, "judge")!;
    const ref = (m.jobs as JudgeJob[]).find((j) => j.id.endsWith("~ref"))!;
    L.core.message(referee, { t: "judged", key: m.key, id: ref.id, report: await runJudgeJob(honest, ref) });
    expect(L.core.record.judges!.devices[liar]!.strikes).toBe(1);
    expect(L.core.record.judges!.devices[late]!.strikes).toBe(0);
  });
});

describe("the delta review 2 of #1194: a pair unchecked twice judges no more; a rest's audits are owed; a dispute with no verdict fails closed", () => {
  /** The modified app's lie inside a rest: every move scored as the best (and its re-check of close calls, the judges' own during a rest). */
  const flatTop = (r: JudgeReport): JudgeReport => {
    const best = Math.max(...r.top.map((m) => m.expected));
    const lifted = (list: MoveScore[]) => list.map((m) => ({ ...m, expected: best }));
    return { ...r, top: lifted(r.top), extra: lifted(r.extra), ...(Array.isArray(r.deep) ? { deep: lifted(r.deep) } : {}) };
  };

  it("D1 (M1): a pair whose second job goes unchecked gets no more jobs: inside a rest its lie scores that one job at most, and once its owed audits are made, each of its jobs is audited", async () => {
    const L = ringMatch({ k: 2, bystanders: 1, judges: { auditShare: 1 } });
    // (Each round's scores as the lobby applies them: the lie stood where every move on the board is scored as the best.)
    let lied = 0;
    const core = L.core as unknown as { applyScores: (b: { bestExpected: number; expectedAfter: Record<string, number> }[], ...rest: unknown[]) => void };
    const apply = core.applyScores.bind(core);
    core.applyScores = (boards, ...rest) => {
      for (const b of boards) {
        const v = Object.values(b.expectedAfter);
        if (v.length >= 3 && v.every((x) => Math.abs(x - b.bestExpected) < 1e-9)) lied++;
      }
      return apply(boards, ...rest);
    };
    // Round 1: honest; its audit gets no answer (one blip): the engine server rests for JUDGES.serverRestMs, and the audit is owed.
    await L.judgeNext();
    expect(L.serverAsks.map((r) => r.id.split(":")[0])).toEqual(["audit"]);
    L.serve("none");
    const restUntil = L.core.record.judges!.restUntil!;
    // Inside the rest both lie. Their second job together is due an audit it can't have: owed too, and two jobs each unchecked
    // (JUDGES.uncheckedJobs), so they're given no more. The host scores the rest's rounds, and the match is unvouched: nobody whose numbers
    // can be checked is left, and the bystander's results don't stand on the pair's.
    await L.judgeNext([], flatTop);
    expect(L.core.record.judges!.unchecked).toEqual({ u1: 2, u2: 2 });
    expect(await L.playOn(restUntil - L.now - 1_000, flatTop)).toEqual([]);
    expect(L.serverAsks).toEqual([]);
    expect(lied).toBeLessThanOrEqual(1);
    expect(L.core.record.unvouched).toMatch(/host scored/);
    expect(L.core.record.unaudited).toBeUndefined();
    // After the rest the owed audits are made, and the pair judges again, every job of theirs audited (JUDGES.pairAudits): the engine
    // server's numbers score it, so their lie never scores unchecked again.
    for (let i = 0; i < 200 && !L.serverAsks.length; i++) await L.playOn(500);
    for (let n = 0; n < 2; n++) {
      expect(L.serverAsks.map((r) => r.id.split(":")[0])).toEqual(["owed"]);
      L.serve();
    }
    for (let r = 0; r < 3; r++) {
      await L.judgeNext([], flatTop);
      expect(L.serverAsks.map((q) => q.id.split(":")[0])).toContain("audit");
      L.serve();
    }
    expect(lied).toBeLessThanOrEqual(1);
    L.finish();
    expect(L.core.record.unaudited).toBeUndefined();
  });

  it("S1: a blip the engine server recovers from costs nobody: the audits drawn in its rest are owed, made after it one at a time, and nobody's results fail closed", async () => {
    const L = ringMatch({ k: 6, judges: { auditShare: 1, serverRestMs: 30_000 } });
    await L.judgeNext();
    L.serve("none");
    const restUntil = L.core.record.judges!.restUntil!;
    const inRest = await L.playOn(restUntil - L.now - 1_000);
    expect(inRest.length).toBeGreaterThan(0);
    expect(L.serverAsks).toEqual([]);
    const owed = Object.keys(L.core.record.judges!.owed!).length;
    expect(owed).toBe(inRest.length + 1);
    // (At most JUDGES.uncheckedJobs - 1 each is unchecked, or the device is out until its audits are made: two still judge.)
    expect(L.core.record.unvouched).toBeUndefined();
    // After the rest: one owed audit at a time, each answered honestly.
    for (let n = 0; n < owed; n++) {
      for (let i = 0; i < 200 && !L.serverAsks.some((q) => q.id.startsWith("owed:")); i++) {
        await L.playOn(500);
        const others = L.serverAsks.filter((x) => !x.id.startsWith("owed:"));
        L.serverAsks.splice(0, L.serverAsks.length, ...L.serverAsks.filter((x) => x.id.startsWith("owed:")));
        serveAll(L.core, others, truth);
      }
      expect(L.serverAsks.map((q) => q.id.split(":")[0])).toEqual(["owed"]);
      L.serve();
    }
    expect(L.core.record.judges!.owed).toEqual({});
    expect(Object.values(L.core.record.judges!.unchecked!).every((n) => n === 0)).toBe(true);
    L.finish();
    expect(L.core.record.unaudited).toBeUndefined();
    expect(L.core.record.unvouched).toBeUndefined();
    expect(L.core.record.judges!.stats).toMatchObject({ auditMissed: 0, strikes: 0 });
  });

  it("S1: an owed audit made after the rest still strikes a gross lie; one refused for the day's budget fails closed at once", async () => {
    /** The pair's gross lie: the top move scored far above everything else. */
    const gross1 = (r: JudgeReport): JudgeReport => {
      const top = r.top[0]!.move;
      const fix = (list: MoveScore[]) => list.map((m) => ({ ...m, expected: m.move === top ? 0.99 : 0.2 }));
      return { ...r, top: fix(r.top), extra: fix(r.extra) };
    };
    for (const answer of ["honest", "refused"] as const) {
      const L = ringMatch({ k: 2, judges: { auditShare: 1 } });
      await L.judgeNext();
      L.serve("none");
      // (Inside the rest the pair lies grossly: owed, and the pair is out until its audits are made.)
      await L.judgeNext([], gross1);
      expect(Object.keys(L.core.record.judges!.owed!)).toHaveLength(2);
      for (let i = 0; i < 1_000 && !L.serverAsks.length; i++) await L.playOn(500);
      expect(L.serverAsks.map((q) => q.id.split(":")[0])).toEqual(["owed"]);
      const rec = L.core.record;
      if (answer === "honest") {
        L.serve();
        L.serve();
        expect(rec.judges!.stats).toMatchObject({ auditFailed: 1 });
        expect([rec.judges!.devices.p1!.strikes, rec.judges!.devices.p2!.strikes]).toEqual([1, 1]);
        expect(rec.unaudited).toBeUndefined();
      } else {
        L.serve("refused");
        expect(rec.judges!.checksSpent).toBe(true);
        for (const id of ["p1", "p2"]) expect(unauditedFor(rec, id)).toMatch(/checks on the engine server are spent/);
        // (No more is asked: the checks are spent. The other, still owed, fails closed as the match ends.)
        expect(Object.keys(rec.judges!.owed!)).toHaveLength(1);
        await L.playOn(30_000);
        expect(L.serverAsks).toEqual([]);
      }
    }
  });

  it("D3 (S2): during a rest, a dispute whose third device never answers fails closed for the job's three devices, the match staying vouched; in a friends' lobby it's unvouched as before", async () => {
    for (const friends of [false, true]) {
      const L = ringMatch({ k: 3, judges: { auditShare: 1 } });
      // A blip: the first audit gets no answer; the engine server rests.
      await L.judgeNext();
      L.serve("none");
      expect(L.core.record.judges!.restUntil).toBeGreaterThan(L.now);
      if (friends) L.core.record.auto = undefined;
      // A dispute next round: one judge lies; the third device, its referee, never answers.
      let liar: string | undefined;
      const [job] = await L.judgeNext((judges) => {
        liar = judges[0];
        return [];
      }, (r, judge) => (judge === liar ? flat(r) : r));
      const t = L.core.record.judges!.tasks![job!.id]!;
      expect([t.server?.kind, L.serverAsks]).toEqual(["referee", []]);
      const three = [...job!.judges, t.refereeBy!].sort();
      L.advance(JUDGES.refereeWaitMs + 100);
      expect(L.core.record.judges!.stats.fallback).toBe(1);
      if (friends) expect(L.core.record.unvouched).toMatch(/disagreed with no verdict/);
      else {
        expect(L.core.record.unvouched).toBeUndefined();
        expect(Object.keys(L.core.record.unaudited!).sort()).toEqual(three);
      }
    }
  });

  it("nobody answers a job (the follow-ups of #1453): every pick scores the same, and it fails closed for the devices given it; in a friends' lobby the match is unvouched", async () => {
    // (Before: two accounts, the lobby's only devices, that never answered had every job scored the same, their bots picking at random,
    // and the match paid and ranked as checked.)
    for (const friends of [false, true]) {
      const L = ringMatch({ k: 2 });
      if (friends) L.core.record.auto = undefined;
      const [job] = await L.judgeNext(["p1", "p2"]);
      expect(job!.judges.sort()).toEqual(["p1", "p2"]);
      expect(L.core.record.unvouched).toBeUndefined();
      L.advance(15_000 + 100);
      expect(L.core.record.judges!.stats.fallback).toBe(1);
      expect(L.serverAsks).toEqual([]);
      if (friends) {
        expect(L.core.record.unvouched).toBe("nobody could score a job: every pick scored the same");
        expect(L.core.record.unaudited).toBeUndefined();
      } else {
        expect(L.core.record.unvouched).toBeUndefined();
        for (const id of ["p1", "p2"]) expect(unauditedFor(L.core.record, id)).toBe("nobody could score a job it was given");
      }
    }
  });

  describe("the review of #1508: a job is settled as nobody could only once no device given it can still answer", () => {
    /** A device back after a dropped connection (its seat's token). */
    const back = (L: ReturnType<typeof ringMatch>, id: string) => L.core.connect(L.core.save().humans.find((h) => h.id === id)!.token, undefined, "phone");

    it("1: both judges of a two-device ring dropping for a second fail nothing: the job waits, each back gets it again, and their answers settle it", async () => {
      const L = ringMatch({ k: 2 });
      const [job] = await L.judgeNext(["p1", "p2"]);
      const t = L.core.record.judges!.tasks![job!.id]!;
      L.advance(2_000);
      for (const id of ["p1", "p2"]) L.core.disconnect(id);
      // (Before: settled as nobody could at once, failing it closed for both.)
      expect(t.done).toBeUndefined();
      expect(L.core.record.unaudited).toBeUndefined();
      L.advance(1_000);
      for (const id of ["p1", "p2"]) {
        back(L, id);
        expect((L.last(id, "judge")!.jobs as JudgeJob[]).map((j) => j.id)).toContain(job!.id);
      }
      for (const id of ["p1", "p2"]) await L.answerLate(id);
      L.serve();
      expect(t.done).toBeDefined();
      expect(L.core.record.judges!.stats).toMatchObject({ agreed: 1, fallback: 0 });
      expect(L.core.record.unaudited).toBeUndefined();
      expect(L.core.record.unvouched).toBeUndefined();
    });

    it("1: a mass close (five devices) fails nothing while they can come back; back, the two that answer first settle it", async () => {
      const L = ringMatch({ k: 5 });
      const [job] = await L.judgeNext(L.ids);
      const t = L.core.record.judges!.tasks![job!.id]!;
      L.advance(1_000);
      // (Each drop draws another device while one is here: in the end nearly every device was given the job, and before, each was
      // failed closed at once (the review counted 4 of 5).)
      for (const id of L.ids) L.core.disconnect(id);
      expect(t.done).toBeUndefined();
      expect(L.core.record.unaudited).toBeUndefined();
      const tried = [...t.tried];
      expect(tried.length).toBeGreaterThan(2);
      for (const id of L.ids) back(L, id);
      // (Back on it only while it's short of judges: the first two back that were given it. Before, every device back was on it again,
      // each recomputing the job: round 2 of the review, S1.)
      const first = L.ids.filter((id) => tried.includes(id)).slice(0, 2);
      expect(t.judges).toEqual(first);
      for (const id of tried) await L.answerLate(id);
      L.serve();
      expect(t.done).toBeDefined();
      expect(t.judges).toEqual(first);
      // (The others' answers, come while it had its judges or after it settled, aren't heard.)
      for (const id of tried.filter((x) => !first.includes(x))) expect(t.reports[id]).toBeUndefined();
      expect(L.core.record.judges!.stats).toMatchObject({ agreed: 1, fallback: 0 });
      expect(L.core.record.unaudited).toBeUndefined();
    });

    it("1: the window a dropped judge comes back to is the one it had; once every window is over, nobody could", async () => {
      const L = ringMatch({ k: 2 });
      const [job] = await L.judgeNext(["p1", "p2"]);
      const t = L.core.record.judges!.tasks![job!.id]!;
      L.advance(1_000);
      for (const id of ["p1", "p2"]) L.core.disconnect(id);
      L.advance(13_000);
      back(L, "p1");
      expect(t.judges).toEqual(["p1"]);
      L.advance(900);
      expect(t.done).toBeUndefined();
      L.advance(200);
      expect(t.done?.how).toBe("none");
      for (const id of ["p1", "p2"]) expect(unauditedFor(L.core.record, id)).toBe("nobody could score a job it was given");
    });

    it("1: a judge past its window that answers a moment later, while the job is still open, is heard", async () => {
      const L = ringMatch({ k: 3 });
      const [job] = await L.judgeNext((judges) => judges);
      const t = L.core.record.judges!.tasks![job!.id]!;
      const [a] = job!.judges as [string, string];
      const c = L.ids.find((id) => !job!.judges.includes(id))!;
      L.advance(15_000 + 100);
      // (Both timed out: the third device has the job.)
      expect(t.judges).toEqual([c]);
      await L.answerLate(a);
      // (Before: ignored, as it was no longer on the job.)
      expect(t.reports[a]).toBeDefined();
      expect(t.judges).toContain(a);
      await L.answerLate(c);
      L.serve();
      expect(t.done).toBeDefined();
      expect(L.core.record.judges!.stats).toMatchObject({ agreed: 1, fallback: 0 });
      expect(L.core.record.unaudited).toBeUndefined();
    });

    it("S1 (round 2): a judge that drops, comes back and drops again draws nobody new: back while a replacement has its place, it stays off the job", async () => {
      // (Before: each return put it on the job again and each drop drew one more device, so a device could cycle until its partner was
      // drawn beside it, and the two answering first trimmed the honest judge.)
      const L = ringMatch({ k: 4 });
      const [job] = await L.judgeNext((judges) => judges);
      const t = L.core.record.judges!.tasks![job!.id]!;
      const [a] = job!.judges as [string, string];
      L.advance(1_000);
      L.core.disconnect(a);
      expect(t.judges).toHaveLength(2);
      expect(t.judges).not.toContain(a);
      const tried = [...t.tried];
      expect(tried).toHaveLength(3);
      const replaced = L.core.record.judges!.stats.replaced;
      const given = L.last(a, "judge")!.now;
      for (let i = 0; i < 3; i++) {
        L.advance(500);
        back(L, a);
        expect(t.judges).not.toContain(a);
        // (Not sent the job again, and its answer, from before it dropped, isn't heard.)
        expect(L.last(a, "judge")!.now).toBe(given);
        await L.answerLate(a);
        expect(t.reports[a]).toBeUndefined();
        L.core.disconnect(a);
      }
      expect(t.tried).toEqual(tried);
      expect(L.core.record.judges!.stats.replaced).toBe(replaced);
      for (const id of [...t.judges]) await L.answerLate(id);
      L.serve();
      expect(t.done).toBeDefined();
      expect(t.judges).not.toContain(a);
      expect(L.core.record.judges!.stats).toMatchObject({ agreed: 1, fallback: 0 });
      expect(L.core.record.unaudited).toBeUndefined();
    });

    it("S1 (round 2): a judge back while a replacement had its place gets the job again as soon as the job is short, in the window it had", async () => {
      const L = ringMatch({ k: 3 });
      const [job] = await L.judgeNext((judges) => judges);
      const t = L.core.record.judges!.tasks![job!.id]!;
      const [a, b] = job!.judges as [string, string];
      const c = L.ids.find((id) => !job!.judges.includes(id))!;
      L.advance(1_000);
      L.core.disconnect(a);
      expect([...t.judges].sort()).toEqual([b, c].sort());
      back(L, a);
      expect(t.judges).not.toContain(a);
      const window = t.sent[a];
      L.advance(1_000);
      for (const id of [b, c]) L.core.disconnect(id);
      // (Before: it waited out the windows with a here but never given the job, then failed it closed for all three.)
      expect(t.judges).toEqual([a]);
      expect(t.sent[a]).toBe(window);
      expect(L.last(a, "judge")!.now).toBe(L.now);
      expect((L.last(a, "judge")!.jobs as JudgeJob[]).map((j) => j.id)).toEqual([job!.id]);
      back(L, b);
      expect(t.judges).toEqual([a, b]);
      for (const id of [a, b]) await L.answerLate(id);
      L.serve();
      expect(t.done).toBeDefined();
      expect(L.core.record.judges!.stats).toMatchObject({ agreed: 1, fallback: 0 });
      expect(L.core.record.unaudited).toBeUndefined();
    });

    it("S-a (round 2's delta review): one back while the job was full is on it again once the job is short but not empty, so a lone answer during a rest fails nobody closed", async () => {
      // (Both orders: its partner answers before the last drop, or after.)
      for (const answerFirst of [false, true]) {
        const L = ringMatch({ k: 3 });
        const [job] = await L.judgeNext((judges) => judges);
        const t = L.core.record.judges!.tasks![job!.id]!;
        const [a, b] = job!.judges as [string, string];
        const c = L.ids.find((id) => !job!.judges.includes(id))!;
        L.advance(1_000);
        L.core.disconnect(a);
        expect([...t.judges].sort()).toEqual([b, c].sort());
        back(L, a);
        expect(t.judges).not.toContain(a);
        const window = t.sent[a];
        // (The engine server rests: no lone check, so an answer alone would be used alone, failing it closed for every device given it.)
        L.core.record.judges!.restUntil = L.now + 10 * 60_000;
        L.advance(1_000);
        if (answerFirst) await L.answerLate(b);
        L.core.disconnect(c);
        // (No device left untried: a, here and in its window, is on the job again. Before: b alone, its answer used alone, and all three
        // marked unaudited, a included.)
        expect(t.judges).toEqual([b, a]);
        expect(t.sent[a]).toBe(window);
        expect(L.last(a, "judge")!.now).toBe(L.now);
        expect((L.last(a, "judge")!.jobs as JudgeJob[]).map((j) => j.id)).toEqual([job!.id]);
        if (!answerFirst) await L.answerLate(b);
        expect(t.done).toBeUndefined();
        await L.answerLate(a);
        expect(t.done?.how).toBe("agreed");
        expect(L.core.record.judges!.stats).toMatchObject({ agreed: 1, single: 0, fallback: 0 });
        expect(L.core.record.unaudited).toBeUndefined();
      }
    });

    it("N-1, N-4 (round 2's delta review): a job short of judges goes to as many devices back as it needs, the latest window's end first", async () => {
      const L = ringMatch({ k: 5 });
      const [job] = await L.judgeNext((judges) => judges);
      const t = L.core.record.judges!.tasks![job!.id]!;
      const [a, b] = job!.judges as [string, string];
      /** Drops one judge (another drawn in its place) and brings it back, off the job: returns the one drawn. */
      const swap = (id: string) => {
        L.advance(500);
        const before = [...t.tried];
        L.core.disconnect(id);
        const [drawn] = t.tried.filter((x) => !before.includes(x));
        expect(drawn).toBeDefined();
        back(L, id);
        expect(t.judges).not.toContain(id);
        return drawn!;
      };
      const c = swap(a);
      const d = swap(b);
      const e = swap(c);
      expect([...t.judges].sort()).toEqual([d, e].sort());
      const given = Object.fromEntries([a, b, c].map((id) => [id, L.last(id, "judge")!.now]));
      L.advance(500);
      L.core.disconnect(d);
      // (Every device tried: one back is on it, c, whose window ends last.)
      expect(t.judges).toEqual([e, c]);
      L.core.disconnect(e);
      expect(t.judges).toHaveLength(2);
      expect(t.judges[0]).toBe(c);
      // (Exactly two were given it again: the cap, `want`.)
      expect([a, b, c].filter((id) => L.last(id, "judge")!.now !== given[id])).toHaveLength(2);
      for (const id of [...t.judges]) await L.answerLate(id);
      L.serve();
      expect(t.done?.how).toBe("agreed");
      expect(L.core.record.unaudited).toBeUndefined();
    });

    it("N-3 (round 2's delta review): a device benched, or at its unchecked jobs' limit, is never put back on a job it dropped, nor heard on it", async () => {
      for (const why of ["benched", "at its limit"] as const) {
        const L = ringMatch({ k: 3 });
        const [job] = await L.judgeNext((judges) => judges);
        const t = L.core.record.judges!.tasks![job!.id]!;
        const [a, b] = job!.judges as [string, string];
        const c = L.ids.find((id) => !job!.judges.includes(id))!;
        L.advance(1_000);
        L.core.disconnect(a);
        back(L, a);
        const given = L.last(a, "judge")!.now;
        const jr = L.core.record.judges!;
        if (why === "benched") jr.devices[a]!.strikes = JUDGES.strikes;
        else jr.unchecked = { [L.core.record.accounts![a]!]: JUDGES.uncheckedJobs };
        L.advance(1_000);
        for (const id of [b, c]) L.core.disconnect(id);
        // (Before: a, the only device here, was given the job alone.)
        expect(t.judges).toEqual([]);
        expect(L.last(a, "judge")!.now).toBe(given);
        // (Nor heard if it answers the job it had: it would be the job's only judge.)
        await L.answerLate(a);
        expect(t.reports[a]).toBeUndefined();
        // (The job waits for b and c, in their windows; it never waits for a.)
        expect(t.done).toBeUndefined();
        L.advance(15_000);
        expect(t.done?.how).toBe("none");
      }
    });

    it("B1 (the top-up's review): a job left waiting only on a device another job's outcome just put at its limit is settled at once, never left untimed in scoring", async () => {
      // (Classic on DEFAULT_SETTINGS: 8 jobs a round, so two settle in one judgeTick (the Crowd ring has one a round). Three devices and a
      // bystander in a public match with the engine server set up, no audits drawn: a job nobody could score fails closed.)
      let now = 1_000_000;
      const inbox = new Map<string, Msg[]>();
      const core = new LobbyCore(
        newLobbyRecord("JUDGE", now),
        { now: () => now, send: (id, msg) => inbox.set(id, [...(inbox.get(id) ?? []), msg as Msg]), judges: { ...JUDGES, auditShare: 0, pairAudits: 1_000 }, judgeRng: mulberry32(3), serverEngine: true, serverScore: () => {} },
        library,
        mulberry32(1),
        DEFAULT_SETTINGS,
      );
      const advance = (ms: number) => {
        now += ms;
        while (core.nextAlarm && core.nextAlarm <= now) core.alarm();
      };
      for (const i of [1, 2, 3]) {
        core.connect(undefined, `P${i}`, "phone", false, null, undefined, `u${i}`);
        core.message(`p${i}`, { t: "speed", nps: 300_000 });
      }
      core.connect(undefined, "B1", "phone", false, null, undefined, "v1");
      core.message("p1", { t: "start" });
      for (let i = 0; i < 60 && core.record.phase !== "play"; i++) advance(1_000);
      core.record.auto = { fillAt: null };
      for (let i = 0; i < 200 && core.record.phase !== "scoring"; i++) advance(500);
      const tasks = Object.values(core.record.judges!.tasks!);
      expect(tasks).toHaveLength(8);
      // (j = [y, z] ahead of j1 = [a, z] in the round's jobs: three devices, so two jobs with different pairs share one judge.)
      const j = tasks[0]!;
      const j1 = tasks.find((t) => t.judges.filter((x) => j.judges.includes(x)).length === 1)!;
      const z = j.judges.find((x) => j1.judges.includes(x))!;
      const y = j.judges.find((x) => x !== z)!;
      const a = j1.judges.find((x) => x !== z)!;
      for (const id of [a, y, z]) {
        const m = [...(inbox.get(id) ?? [])].reverse().find((x) => x.t === "judge") as Extract<Msg, { t: "judge" }>;
        for (const job of m.jobs as JudgeJob[]) if (job.id !== j.job.id && job.id !== j1.job.id) core.message(id, { t: "judged", key: m.key, id: job.id, report: await runJudgeJob(honest, job) });
      }
      expect(tasks.filter((t) => !t.done)).toEqual([j, j1]);
      // (a's account has one job unchecked this match: one more and it's at its limit.)
      expect(JUDGES.uncheckedJobs).toBe(2);
      const account = core.record.accounts![a]!;
      core.record.judges!.unchecked = { [account]: 1 };
      advance(1_000);
      core.disconnect(y);
      // (a is drawn in y's place: its window on j ends a second after the others'.)
      expect(j.judges).toEqual([z, a]);
      advance(1_000);
      for (const id of [a, z]) core.disconnect(id);
      expect([j.judges, j1.judges, j.done, j1.done]).toEqual([[], [], undefined, undefined]);
      // (One judgeTick as the first windows end: j still waits for a, whose window is open; j1 is settled as nobody could, failing it closed
      // for a and z, which takes a's account to its limit, so j no longer waits for a. Before: nothing timed j, the lobby's timer was gone,
      // and the match stayed in scoring for good.)
      advance(j.sentAt + 15_000 - now);
      expect(j1.done?.how).toBe("none");
      expect(j.done?.how).toBe("none");
      expect(core.record.unaudited).toMatchObject({ [a]: expect.any(String), [y]: expect.any(String), [z]: expect.any(String) });
      expect(core.record.phase).not.toBe("scoring");
    });

    it("N3 (round 2): the third device of a dispute answering on the job's own id isn't heard: its answer is a second opinion", async () => {
      const L = ringMatch({ k: 3 });
      let liar: string | undefined;
      const [job] = await L.judgeNext((judges) => {
        liar = judges[0];
        return [];
      }, (r, judge) => (judge === liar ? flat(r) : r));
      const t = L.core.record.judges!.tasks![job!.id]!;
      const third = t.refereeBy!;
      expect(third).toBeDefined();
      const m = L.last(third, "judge")!;
      const ref = (m.jobs as JudgeJob[]).find((j) => j.id.endsWith("~ref"))!;
      const plain = { ...ref, id: job!.id };
      L.core.message(third, { t: "judged", key: m.key, id: plain.id, report: await runJudgeJob(honest, plain) });
      expect(t.reports[third]).toBeUndefined();
      expect([...t.judges].sort()).toEqual([...job!.judges].sort());
      L.serve();
      expect(t.done).toBeDefined();
      L.core.message(third, { t: "judged", key: m.key, id: plain.id, report: await runJudgeJob(honest, plain) });
      expect(t.reports[third]).toBeUndefined();
    });

    it("2: the board's own people who were never given the job (they never judge) fail closed too, not only its silent judges", async () => {
      const L = ringMatch({ k: 2, bystanders: 1 });
      const [job] = await L.judgeNext(["p1", "p2"]);
      const sj = L.core.record.scoreRequest!.jobs.find((j) => j.boardId === L.core.record.judges!.tasks![job!.id]!.boardId)!;
      expect(Object.keys(sj.humanPicks)).toContain("p3");
      L.advance(15_000 + 100);
      expect(L.core.record.judges!.stats.fallback).toBe(1);
      for (const id of ["p1", "p2"]) expect(unauditedFor(L.core.record, id)).toBe("nobody could score a job it was given");
      // (Before: p3, whose picks the job scored, was paid as checked.)
      expect(unauditedFor(L.core.record, "p3")).toBe("nobody could score their board's job");
      // (Not counted as a judge whose job went unchecked: JudgesRecord.unchecked.)
      expect(L.core.record.judges!.unchecked?.["v1"]).toBeUndefined();
      expect(L.core.record.unvouched).toBeUndefined();
    });

    it("N2 (round 2): one of the board's people with no pick in the job (nothing of theirs was scored) isn't marked", async () => {
      // (p3's pick doesn't go in: an illegal move.)
      const L = ringMatch({ k: 2, bystanders: 1, timed: true, pick: (best, id) => (id === "p3" ? "a1a1" : best[best.length - 1]!) });
      const [job] = await L.judgeNext(["p1", "p2"]);
      const sj = L.core.record.scoreRequest!.jobs.find((j) => j.boardId === L.core.record.judges!.tasks![job!.id]!.boardId)!;
      expect(sj.humanPicks).toHaveProperty("p3", null);
      L.advance(15_000 + 100);
      expect(L.core.record.judges!.stats.fallback).toBe(1);
      for (const id of ["p1", "p2"]) expect(unauditedFor(L.core.record, id)).toBe("nobody could score a job it was given");
      expect(unauditedFor(L.core.record, "p3")).toBeUndefined();
    });

    it("4: a board nobody could score builds no fair-play case: its picks all scored the same", async () => {
      const L = ringMatch({ k: 2, bystanders: 1 });
      await L.judgeNext(["p1", "p2"]);
      L.advance(15_000 + 100);
      expect(L.core.record.judges!.stats.fallback).toBe(1);
      for (let i = 0; i < 10 && L.core.record.phase === "scoring"; i++) L.advance(500);
      expect(L.core.record.phase).not.toBe("scoring");
      // (Before: every pick on it was noted as the engine's best.)
      expect(Object.values(L.core.record.fair ?? {}).flat()).toEqual([]);
    });

    it("5: a friends' match nobody could score is unvouched, and its results say no device could check some moves", async () => {
      const L = ringMatch({ k: 2 });
      L.core.record.auto = undefined;
      await L.judgeNext(["p1", "p2"]);
      L.advance(15_000 + 100);
      expect(L.core.record.unvouched).toBe("nobody could score a job: every pick scored the same");
      L.finish();
      expect(L.last("p1", "results")).toMatchObject({ unvouched: true, unscored: true });
      // (One device's word alone, as before: no `unscored`.)
      const M = ringMatch({ k: 2 });
      M.core.record.auto = undefined;
      (M.core as unknown as { unvouch(why: string): void }).unvouch("the host scored a round alone");
      M.finish();
      expect(M.last("p1", "results")).toMatchObject({ unvouched: true });
      expect(M.last("p1", "results")!.unscored).toBeUndefined();
    });
  });

  it("N1: a two-of-three job's missed audit fails closed for the two that matched (the judge and the third device), not the one struck", async () => {
    const L = ringMatch({ k: 3, judges: { auditShare: 1 } });
    // (The day's checks spent: no audit can be made. Verdicts still can.)
    L.core.record.judges!.checksSpent = true;
    let liar: string | undefined;
    const [job] = await L.judgeNext((judges) => {
      liar = judges[0];
      return [];
    }, (r, judge) => (judge === liar ? flat(r) : r));
    const honestJudge = job!.judges.find((j) => j !== liar)!;
    const referee = L.ids.find((id) => !job!.judges.includes(id))!;
    // The third device answers first, matching the honest judge: two of three.
    const m = L.last(referee, "judge")!;
    const ref = (m.jobs as JudgeJob[]).find((j) => j.id.endsWith("~ref"))!;
    L.core.message(referee, { t: "judged", key: m.key, id: ref.id, report: await runJudgeJob(honest, ref) });
    expect(L.core.record.judges!.stats).toMatchObject({ majority: 1, auditMissed: 1 });
    expect(Object.keys(L.core.record.unaudited!).sort()).toEqual([honestJudge, referee].sort());
    expect(L.core.record.judges!.devices[liar!]!.strikes).toBe(1);
  });
});

describe("the delta review 3 of #1194: the engine container's 8 moves, a refused request, a failed verdict with a third device out", () => {
  /** Whether a board is a flat lie's: every move scored the same. */
  const isFlat = (b: { bestExpected: number; expectedAfter: Record<string, number> }) => Object.values(b.expectedAfter).every((x) => Math.abs(x - b.bestExpected) < 1e-9);

  it("E1 (M1): 6 phones in timed rounds, everyone picking the best (and one bystander the 10th best): audits over 8 moves go in groups the container takes and are made; no rest, nobody marked, the match vouched", async () => {
    for (const outlier of [false, true]) {
      const L = ringMatch({ k: 6, bystanders: 1, timed: true, pick: (best, id) => (outlier && id === "p7" ? best[Math.min(9, best.length - 1)]! : best[0]!) });
      const start = L.now;
      while (L.now - start < 14 * 60_000 && L.core.record.phase !== "results") {
        await L.playOn(2_000);
        L.serve();
        expect(L.core.record.judges?.restUntil).toBeUndefined();
      }
      const audits = L.sent.filter((x) => /^(audit|owed):/.test(x.id));
      console.log(`E1${outlier ? " (one outlier)" : ""}: requests ${L.sent.length}, audits ${audits.length}, moves ${JSON.stringify(audits.map((x) => x.moves))}, in groups ${JSON.stringify(audits.map((x) => x.groups))}`);
      expect(audits.length).toBeGreaterThan(2);
      if (outlier) expect(audits.some((x) => x.groups.length > 1)).toBe(true);
      for (const x of L.sent) for (const g of x.groups) expect(g).toBeLessThanOrEqual(ENGINE_SERVER.movesMax);
      expect(L.core.record.judges!.stats).toMatchObject({ auditMissed: 0, serverFailed: 0 });
      if (L.core.record.phase !== "results") L.finish();
      expect(L.core.record.unaudited).toBeUndefined();
      expect(L.core.record.unvouched).toBeUndefined();
    }
  }, 60_000);

  it("E2 (M1): one answer padded with every legal move can't switch the checks off: its audit asks only the moves the job decides, and audits go on being made", async () => {
    const L = ringMatch({ k: 2, bystanders: 1, timed: true, judges: { auditShare: 1 }, pick: (best) => best[0]! });
    let legal = 0;
    // (Both judges list every legal move, with honest numbers: they agree, and nobody is struck.)
    await L.judgeNext([], (r) => {
      const fen = Object.values(L.core.record.judges!.tasks!)[0]!.job.fen;
      const named = new Set([...r.top, ...r.extra].map((m) => m.move));
      legal = legalMoves(fen).length;
      return { ...r, extra: [...r.extra, ...legalMoves(fen).filter((m) => !named.has(m)).map((move) => ({ move, expected: truth(fen, move) }))] };
    });
    const [audit] = L.serverAsks;
    expect(audit!.id).toMatch(/^audit:/);
    expect(new Set(audit!.moves).size).toBeLessThan(legal);
    L.serve();
    const start = L.now;
    while (L.now - start < 20 * 60_000 && L.core.record.phase !== "results") {
      await L.playOn(2_000);
      L.serve();
    }
    const made = L.sent.filter((x) => /^(audit|owed):/.test(x.id)).length;
    console.log(`E2: after one padded answer (${legal} legal moves, its audit ${new Set(audit!.moves).size}), audits made in 20 minutes ${made}`);
    expect(made).toBeGreaterThan(5);
    expect(L.core.record.judges!.restUntil).toBeUndefined();
    expect(L.core.record.judges!.stats).toMatchObject({ auditMissed: 0, auditFailed: 0, strikes: 0 });
    expect(L.core.record.unvouched).toBeUndefined();
  }, 60_000);

  it("E3 (M2): a padded, lying answer from a device reporting the top speed, in a dispute: the engine server's verdict decides, the liar is struck, and the honest partner and third device are unmarked", async () => {
    const L = ringMatch({ k: 3, bystanders: 1, timed: true, pick: (best) => best[0]! });
    L.core.message("p1", { t: "speed", nps: 50_000_000 });
    let lieJob: string | undefined;
    /** p1, the modified app: every legal move listed, each scored as the best. */
    const lie = (r: JudgeReport, judge: string): JudgeReport => {
      if (judge !== "p1") return r;
      const t = Object.values(L.core.record.judges!.tasks!).find((x) => x.judges.includes("p1"))!;
      lieJob = t.job.id;
      const best = Math.max(...r.top.map((m) => m.expected));
      return { ...r, top: r.top.map((m) => ({ ...m, expected: best })), extra: legalMoves(t.job.fen).filter((m) => !r.top.some((x) => x.move === m)).map((move) => ({ move, expected: best })) };
    };
    for (let i = 0; i < 10 && !lieJob; i++) {
      await L.judgeNext([], lie);
      if (!lieJob) L.serve();
    }
    const t = L.core.record.judges!.tasks![lieJob!]!;
    const partner = t.judges.find((j) => j !== "p1")!;
    expect(t.server?.kind).toBe("verdict");
    L.serve();
    const rec = L.core.record;
    expect(t.done?.how).toBe("verdict");
    expect(isFlat(t.done!.board)).toBe(false);
    // (With a third device on it, its answer says who's to blame.)
    await L.answerLate(t.refereeBy!);
    expect(rec.judges!.devices.p1!.strikes).toBe(1);
    expect(rec.judges!.devices[partner]!.strikes).toBe(0);
    for (const id of [partner, t.refereeBy!]) expect(unauditedFor(rec, id)).toBeUndefined();
    expect(rec.unvouched).toBeUndefined();
  });

  it("M2: a verdict with no answer, or rejected, while the third device is still out: it settles the job two of three in its window, the liar struck, nobody marked", async () => {
    for (const mode of ["none", "rejected"] as const) {
      const L = ringMatch({ k: 3, judges: { auditShare: 0 } });
      let liar: string | undefined;
      const [job] = await L.judgeNext((judges) => {
        liar = judges[0];
        return [];
      }, (r, judge) => (judge === liar ? flat(r) : r));
      const t = L.core.record.judges!.tasks![job!.id]!;
      const honestJudge = job!.judges.find((j) => j !== liar)!;
      expect(t.server?.kind).toBe("verdict");
      L.serve(mode);
      // (Before, the fallback came at once, before the third device had searched.)
      expect(t.server?.kind).toBe("referee");
      expect(L.core.record.judges!.stats.fallback).toBe(0);
      await L.answerLate(t.refereeBy!);
      L.serve();
      const rec = L.core.record;
      expect(rec.judges!.stats).toMatchObject({ majority: 1, fallback: 0 });
      expect(isFlat(t.done!.board)).toBe(false);
      expect(rec.judges!.devices[liar!]!.strikes).toBe(1);
      for (const id of [honestJudge, t.refereeBy!]) expect(unauditedFor(rec, id)).toBeUndefined();
      expect(rec.unvouched).toBeUndefined();
      // (A rejection is no blip: no rest. No answer rests the server, as before.)
      if (mode === "rejected") expect(rec.judges!.restUntil).toBeUndefined();
      else expect(rec.judges!.restUntil).toBeGreaterThan(L.now);
    }
  });

  it("M2: a dispute with no verdict and no second opinion in time: the fallback's pick is the judges' random draw, whatever speed a device reports", async () => {
    const picks: string[] = [];
    let liarWins = 0;
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      for (const nps of [50_000_000, 10_000]) {
        const L = ringMatch({ k: 3, judgeSeed: seed });
        let liar: string | undefined;
        const [job] = await L.judgeNext((judges) => {
          liar = judges[0];
          return [];
        }, (r, judge) => (judge === liar ? flat(r) : r));
        L.core.message(liar!, { t: "speed", nps });
        const t = L.core.record.judges!.tasks![job!.id]!;
        L.serve("none");
        L.advance(JUDGES.refereeWaitMs + 100);
        expect(L.core.record.judges!.stats.fallback).toBe(1);
        const won = isFlat(t.done!.board);
        if (nps === 10_000) expect(won ? liar : "honest").toBe(picks.at(-1));
        else {
          picks.push(won ? liar! : "honest");
          if (won) liarWins++;
        }
      }
    }
    // (Before, the device reporting the higher speed won every time.)
    console.log(`fallback: the liar's answer kept ${liarWins} of 8, whatever speed it reports`);
    expect(liarWins).toBeGreaterThan(0);
    expect(liarWins).toBeLessThan(8);
  });

  it("M1: a request the container rejects (its 400) fails that job closed at once, with no rest and nothing owed; an owed audit rejected fails closed and the next is asked at once", async () => {
    const L = ringMatch({ k: 2, judges: { auditShare: 1 } });
    await L.judgeNext();
    expect(L.serverAsks.map((q) => q.id.split(":")[0])).toEqual(["audit"]);
    L.serve("rejected");
    expect(L.core.record.judges!.restUntil).toBeUndefined();
    expect(L.core.record.judges!.owed ?? {}).toEqual({});
    for (const id of ["p1", "p2"]) expect(unauditedFor(L.core.record, id)).toMatch(/can't search their job/);
    // An owed audit: a blip rests the server, two audits are owed, the first is asked after the rest and rejected.
    const M = ringMatch({ k: 2, judges: { auditShare: 1 } });
    await M.judgeNext();
    M.serve("none");
    await M.judgeNext();
    expect(Object.keys(M.core.record.judges!.owed!)).toHaveLength(2);
    for (let i = 0; i < 1_000 && !M.serverAsks.length; i++) await M.playOn(500);
    const [first] = M.serverAsks.map((q) => q.id);
    expect(first).toMatch(/^owed:/);
    M.serve("rejected");
    expect(M.core.record.judges!.restUntil).toBeLessThanOrEqual(M.now);
    for (const id of ["p1", "p2"]) expect(unauditedFor(M.core.record, id)).toMatch(/can't search their job/);
    expect(M.serverAsks.map((q) => q.id.split(":")[0])).toEqual(["owed"]);
    expect(M.serverAsks[0]!.id).not.toBe(first);
  });

  it("M1: an owed audit is asked at most JUDGES.owedTries times with no answer, then fails closed for its pair alone, and those behind it are made", async () => {
    const L = ringMatch({ k: 4, bystanders: 1, judges: { auditShare: 1 } });
    await L.judgeNext();
    const [audit] = L.serverAsks;
    const stuck = audit!.id.replace(/^audit:/, "owed:");
    const pair = Object.values(L.core.record.judges!.tasks!)[0]!.judges;
    L.serve("none");
    const asked: string[] = [];
    const start = L.now;
    while (L.now - start < 25 * 60_000 && L.core.record.phase !== "results") {
      await L.playOn(2_000);
      asked.push(...L.serverAsks.filter((q) => q.id.startsWith("owed:")).map((q) => q.id));
      L.serve((q) => (q.id === stuck ? "none" : "honest"));
    }
    const rec = L.core.record;
    console.log(`owed tries: ${stuck} asked ${asked.filter((x) => x === stuck).length} times; other owed audits made ${asked.filter((x) => x !== stuck).length}; marked ${JSON.stringify(Object.keys(rec.unaudited ?? {}))}`);
    expect(asked.filter((x) => x === stuck)).toHaveLength(JUDGES.owedTries);
    expect(asked.filter((x) => x !== stuck).length).toBeGreaterThan(0);
    expect(rec.judges!.owed ?? {}).toEqual({});
    expect(Object.keys(rec.unaudited ?? {}).sort()).toEqual([...pair].sort());
    for (const id of pair) expect(unauditedFor(rec, id)).toMatch(/owed audit \(2 tries\)/);
  }, 60_000);

  it("M1: an owed audit asked and never answered (lost: a minute with no word) is a try too: asked again, then failed closed", async () => {
    const L = ringMatch({ k: 4, bystanders: 1, judges: { auditShare: 1 } });
    await L.judgeNext();
    const stuck = L.serverAsks[0]!.id.replace(/^audit:/, "owed:");
    const pair = Object.values(L.core.record.judges!.tasks!)[0]!.judges;
    L.serve("none");
    let asked = 0;
    const start = L.now;
    while (L.now - start < 15 * 60_000 && L.core.record.judges?.owed?.[stuck.slice(5)]) {
      await L.playOn(2_000);
      // (Its request is lost on the way: never answered. Everything else is answered honestly.)
      asked += L.serverAsks.filter((q) => q.id === stuck).length;
      L.serverAsks.splice(0, L.serverAsks.length, ...L.serverAsks.filter((q) => q.id !== stuck));
      L.serve();
    }
    expect(asked).toBe(JUDGES.owedTries);
    expect(L.core.record.judges!.owed?.[stuck.slice(5)]).toBeUndefined();
    for (const id of pair) expect(unauditedFor(L.core.record, id)).toMatch(/owed audit \(2 tries\)/);
    // (No rest for a lost request: it's not an answer.)
    expect(L.core.record.judges!.restUntil ?? 0).toBeLessThanOrEqual(L.now);
  }, 60_000);
});

describe("the delta review 4 of #1194: one list of a job's moves, the container's queue, a verdict that strikes nobody", () => {
  /** A legal move outside the report's top moves and the job's picks: what a padded report can add (the review's phantom), its worst. */
  const phantomOf = (fen: string, r: JudgeReport, picks: readonly string[]) => {
    const named = new Set([...r.top.map((m) => m.move), ...r.extra.map((m) => m.move), ...picks]);
    return legalMoves(fen).sort((a, b) => truth(fen, a) - truth(fen, b)).find((m) => !named.has(m))!;
  };
  /** The judge's job in the ring's open tasks. */
  const taskOf = (L: ReturnType<typeof ringMatch>, judge: string) => Object.values(L.core.record.judges!.tasks!).find((x) => x.judges.includes(judge))!;
  /** The modified app's padding: one more legal move in `extra`, scored `at` (above the true best). */
  const pad = (L: ReturnType<typeof ringMatch>, at: number, got: { move?: string }) => (r: JudgeReport, judge: string): JudgeReport => {
    const t = taskOf(L, judge);
    got.move ??= phantomOf(t.job.fen, r, t.job.picks);
    return { ...r, extra: [...r.extra, { move: got.move, expected: at }] };
  };
  /** The scored board's number for the padded move is never the devices': none, or the engine server's own when it added the move itself (JUDGES.checkExtra). */
  const serversOwn = (t: JudgeTask, move: string) => {
    const e = t.done!.board.expectedAfter[move];
    if (e !== undefined) expect(e).toBeCloseTo(truth(t.job.fen, move), 9);
  };
  /** Every move a job's boards carry is in the request (verdictBoard takes no other number from a judge). */
  const carried = (boards: readonly ({ expectedAfter: Record<string, number> } | null | undefined)[]) => [...new Set(boards.flatMap((b) => Object.keys(b?.expectedAfter ?? {})))];

  it("P1 (B1): a dispute with no third device, the liar the job's first judge (the verdict's template): its padded move is on no board and in no request; padding alone starts no dispute, and with a real lie the liar is struck, never its honest partner", async () => {
    for (const lies of [false, true]) {
      const L = ringMatch({ k: 2, bystanders: 1, judges: { auditShare: 0 } });
      let liar: string | undefined;
      const got: { move?: string } = {};
      const [job] = await L.judgeNext(
        (judges) => {
          liar = judges[0];
          return [];
        },
        (r, judge) => {
          if (judge !== liar) return r;
          const padded = pad(L, 0.99, got)(r, judge);
          // (The real lie: its worst listed move lifted to 0.99, its best.)
          const worst = [...padded.top].sort((a, b) => a.expected - b.expected)[0]!.move;
          return lies ? { ...padded, top: padded.top.map((m) => (m.move === worst ? { ...m, expected: 0.99 } : m)) } : padded;
        },
      );
      const t = L.core.record.judges!.tasks![job!.id]!;
      const partner = job!.judges.find((j) => j !== liar)!;
      for (const j of job!.judges) expect(t.boards[j]!.expectedAfter[got.move!]).toBeUndefined();
      if (lies) {
        expect(t.server?.kind).toBe("verdict");
        const asked = L.serverAsks[0]!;
        expect(asked.moves).not.toContain(got.move!);
        for (const m of carried(job!.judges.map((j) => t.boards[j]))) expect(asked.moves).toContain(m);
      } else expect(t.server?.kind).not.toBe("verdict");
      L.serve();
      const d = L.core.record.judges!.devices;
      console.log(`P1${lies ? " (with a real lie)" : ""}: phantom ${got.move}; strikes liar ${d[liar!]!.strikes}, honest partner ${d[partner]!.strikes}; done ${t.done?.how}`);
      expect(d[partner]!.strikes).toBe(0);
      expect(d[liar!]!.strikes).toBe(lies ? 1 : 0);
      serversOwn(t, got.move!);
    }
  });

  it("P2 (B1): a late answer's spot check (no third device): the request names every move both boards carry, and the honest late partner is never struck", async () => {
    for (const lies of [false, true]) {
      const L = ringMatch({ k: 2, bystanders: 1, judges: { auditShare: 0 } });
      let liar: string | undefined;
      let partner: string | undefined;
      const got: { move?: string } = {};
      const [job] = await L.judgeNext(
        (judges) => {
          [liar, partner] = judges as [string, string];
          return [partner];
        },
        (r, judge) => {
          if (judge !== liar) return r;
          const t = taskOf(L, judge);
          // (A real lie, under JUDGES.soloBlame so the lone check passes it: its own pick lifted to the best's score.)
          return pad(L, 0.99, got)(lies ? quiet(t.job.picks[0]!)(r) : r, judge);
        },
      );
      const t = L.core.record.judges!.tasks![job!.id]!;
      for (let i = 0; i < 40 && !L.serverAsks.length; i++) L.advance(500);
      expect(L.serverAsks[0]?.id).toMatch(/^lone:/);
      L.serve();
      expect(t.done?.how).toBe("verdict");
      serversOwn(t, got.move!);
      await L.answerLate(partner!);
      const spot = L.serverAsks.find((q) => q.id.startsWith("late:"));
      if (lies) {
        expect(spot).toBeDefined();
        const boards = Object.values(L.core.record.judges!.spots![spot!.id]!.boards);
        for (const b of boards) expect(b.expectedAfter[got.move!]).toBeUndefined();
        for (const m of carried(boards)) expect(spot!.moves).toContain(m);
      } else expect(spot).toBeUndefined();
      L.serve();
      const d = L.core.record.judges!.devices;
      console.log(`P2${lies ? " (with a real lie)" : ""}: spot check ${spot ? `of ${spot.moves.length} moves` : "none (the late answer matched)"}; strikes liar ${d[liar!]!.strikes}, honest late partner ${d[partner!]!.strikes}`);
      expect(d[partner!]!.strikes).toBe(0);
      expect(d[liar!]!.strikes).toBe(lies ? 1 : 0);
    }
  });

  it("P3 and P4 (B1): a ring's audit, both judges padding the same move at 1.00: no board carries it, the audit names every move the boards carry, and the scored board is the engine server's", async () => {
    const L = ringMatch({ k: 2, bystanders: 1, judges: { auditShare: 1 } });
    const got: { move?: string } = {};
    const reports: JudgeReport[] = [];
    const [job] = await L.judgeNext([], (r, judge) => {
      const out = pad(L, 1, got)(r, judge);
      reports.push(out);
      return out;
    });
    const t = L.core.record.judges!.tasks![job!.id]!;
    const boards = job!.judges.map((j) => t.boards[j]!);
    for (const b of boards) expect(b.expectedAfter[got.move!]).toBeUndefined();
    // (P4: verdictMoves names every move either board carries, whatever the reports list.)
    expect(carried(boards).filter((m) => !verdictMoves(t.job, reports, boards).includes(m))).toEqual([]);
    const asked = L.serverAsks[0]!;
    expect(asked.id).toMatch(/^audit:/);
    for (const m of carried(boards)) expect(asked.moves).toContain(m);
    L.serve();
    expect(t.done!.how).toBe("audit");
    serversOwn(t, got.move!);
    for (const [m, e] of Object.entries(t.done!.board.expectedAfter)) expect(e).toBeCloseTo(truth(t.job.fen, m), 9);
    expect(L.core.record.judges!.stats.auditFailed).toBe(0);
  });

  it("P5 (B1): a ring's padded move never reaches fair play: the bystander's fair-play move is the same as with an honest pair", async () => {
    const round1 = async (padded: boolean) => {
      const L = ringMatch({ k: 2, bystanders: 1, judges: { auditShare: 1 } });
      const got: { move?: string } = {};
      await L.judgeNext([], (r, judge) => (padded ? pad(L, 1, got)(r, judge) : r));
      L.serve();
      for (let i = 0; i < 10 && !L.core.record.fair; i++) L.advance(500);
      return L.core.record.fair?.["p3"]?.[0];
    };
    const honestMove = await round1(false);
    const paddedMove = await round1(true);
    expect(honestMove).toBeDefined();
    expect(paddedMove).toEqual(honestMove);
  });

  it("P6 (m1): honest numbers on a different top 8 start a verdict that strikes nobody: its bots pick from the verdict's own numbers, never the liar's list, and its groups share 1.5 searches' nodes, the server's added moves 0.25 more", async () => {
    const L = ringMatch({ k: 2, bystanders: 1, judges: { auditShare: 0 } });
    let liar: string | undefined;
    const [job] = await L.judgeNext(
      (judges) => {
        liar = judges[0];
        return [];
      },
      (r, judge) => {
        if (judge !== liar) return r;
        const fen = taskOf(L, judge).job.fen;
        const picks = taskOf(L, judge).job.picks;
        const byTruth = legalMoves(fen).sort((a, b) => truth(fen, b) - truth(fen, a));
        const mine = [byTruth[0]!, ...byTruth.slice(-7)].map((move) => ({ move, expected: truth(fen, move) }));
        const named = new Set(mine.map((m) => m.move));
        return { ...r, top: mine, extra: picks.filter((p) => !named.has(p)).map((move) => ({ move, expected: truth(fen, move) })) };
      },
    );
    const t = L.core.record.judges!.tasks![job!.id]!;
    expect(t.server?.kind).toBe("verdict");
    const liarBots = t.boards[liar!]!.botPicks;
    L.serve();
    const sent = L.sent.at(-1)!;
    const d = L.core.record.judges!.devices;
    const board = t.done!.board;
    console.log(`P6: verdict of ${sent.moves} moves in groups ${JSON.stringify(sent.groups)} at ${JSON.stringify(sent.nodes)} nodes, ${sent.ms} ms; strikes ${JSON.stringify(Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v.strikes])))}; bots ${board.botPicks.join(",") === liarBots.join(",") ? "the liar's" : "the verdict's own"}`);
    expect(t.done!.how).toBe("verdict");
    for (const j of job!.judges) expect(d[j]!.strikes).toBe(0);
    expect(board.botPicks).toEqual(verdictBots(t.job, board).botPicks);
    expect(board.botPicks).not.toEqual(liarBots);
    for (const m of board.botPicks) expect(board.expectedAfter[m]).toBeDefined();
    expect(sent.nodes!.slice(0, sent.groups.length).reduce((a, n) => a + n, 0)).toBeLessThanOrEqual(2_000_000 * ENGINE_SERVER.splitSearches + 1);
    expect(sent.nodes!.slice(sent.groups.length)).toEqual([2_000_000 * ENGINE_SERVER.extraSearch]);
    expect(sent.ms!).toBeLessThan(ENGINE_SERVER.requestMs / 2);
  });

  it("T1 (M1): after a rest, owed audits are asked only between rounds, never ahead of a round's own audit (even when one is answered mid-round), and every request is answered in time on the container's queue", async () => {
    const L = ringMatch({ k: 6, judges: { auditShare: 1, serverRestMs: 30_000 } });
    await L.judgeNext();
    L.serve("none");
    const restUntil = L.core.record.judges!.restUntil!;
    await L.playOn(restUntil - L.now + 1_000);
    const owed = Object.keys(L.core.record.judges!.owed ?? {}).length;
    expect(owed).toBeGreaterThan(1);
    /** The engine server answers the requests `which` names (on the ring's clock), the rest left waiting. */
    const serveSome = (which: (id: string) => boolean) => {
      const now = L.serverAsks.filter((q) => which(q.id));
      L.serverAsks.splice(0, L.serverAsks.length, ...L.serverAsks.filter((q) => !which(q.id)));
      L.sent.push(...serveAll(L.core, now, truth, "honest", L.clock));
    };
    const isOwed = (id: string) => id.startsWith("owed:");
    let midRound = 0;
    const start = L.now;
    while (L.now - start < 3 * 60_000 && Object.keys(L.core.record.judges!.owed ?? {}).length) {
      await L.playOn(500);
      // (An owed audit is answered only while a round is being scored, ahead of that round's own audit: its answer comes mid-round, when the
      // next owed audit must wait for the round's scores.)
      if (L.core.record.scoreRequest && L.serverAsks.some((q) => isOwed(q.id))) {
        midRound++;
        serveSome(isOwed);
      }
      serveSome((id) => !isOwed(id));
      expect(L.core.record.judges!.restUntil ?? 0).toBeLessThanOrEqual(restUntil);
    }
    const after = L.sent.filter((x) => x.ms !== undefined);
    console.log(`T1 (lobby): ${owed} owed, ${midRound} answered mid-round; asked while a round was scored: ${JSON.stringify([...new Set(L.askedScoring.map((id) => id.split(":")[0]))])}; longest ${Math.max(...after.map((x) => x.ms!))} ms`);
    expect(L.core.record.judges!.owed).toEqual({});
    expect(midRound).toBeGreaterThan(1);
    expect(L.askedScoring.filter(isOwed)).toEqual([]);
    expect(L.askedScoring.some((id) => id.startsWith("audit:"))).toBe(true);
    for (const x of after) expect(x.ms!).toBeLessThanOrEqual(ENGINE_SERVER.requestMs);
    L.finish();
    expect(L.core.record.unaudited).toBeUndefined();
  });
});

describe("verify after: a spent day's checks replayed on the residents' host (Dec 4, docs/decisions/2026-12-04-judge-verify-after.md)", () => {
  it("an audit past the day's budget lands on the queue and the job settles: nobody marked or benched, the pair's later audits queued too", async () => {
    const L = ringMatch({ k: 2, judges: { auditShare: 1 }, replay: true });
    const [first] = await L.judgeNext();
    expect(L.serverAsks.map((r) => r.id.split(":")[0])).toEqual(["audit"]);
    L.serve("refused");
    const rec = L.core.record;
    expect(rec.judges!.checksSpent).toBe(true);
    // (The round goes on with the agreed numbers, as an unaudited job's: its close calls re-checked, as any agreed job's.)
    expect(L.serverAsks.every((r) => r.id.startsWith("recheck:") && !r.audit)).toBe(true);
    L.serve();
    expect(rec.phase).not.toBe("scoring");
    expect(L.replays).toHaveLength(1);
    expect(L.replays[0]).toMatchObject({ id: `JUDGE:${rec.createdAt}:${first!.id}`, kind: "audit", match: `JUDGE:${rec.createdAt}`, nodes: 2_000_000 });
    expect([...L.replays[0]!.accounts].sort()).toEqual(["u1", "u2"]);
    // (The live audit's own request: its moves, the agreed best first, and the job and numbers the verdict is built from.)
    expect(L.replays[0]!.moves[0]).toBe(L.replays[0]!.board.bestMove);
    expect(L.replays[0]!.job.id).toBe(first!.id);
    // The pair's next jobs (each audited: JUDGES.pairAudits) go straight to the queue; nothing more is asked of the engine server.
    const later = await L.playOn(20_000);
    expect(later.length).toBeGreaterThan(0);
    expect(L.serverAsks.filter((r) => r.audit)).toEqual([]);
    expect(L.replays.length).toBe(1 + later.length);
    L.finish();
    expect(rec.unaudited).toBeUndefined();
    expect(rec.unvouched).toBeUndefined();
    expect(rec.judges!.unchecked ?? {}).toEqual({});
    expect(rec.judges!.stats).toMatchObject({ auditMissed: 0, replayQueued: L.replays.length });
  });

  it("the day's checks running out during a rest: the audits owed go on the queue, their judges unchecked no more", async () => {
    const L = ringMatch({ k: 2, judges: { auditShare: 1 }, replay: true });
    await L.judgeNext();
    L.serverAsks.splice(0);
    // (Never answered: the engine server rests, and the audits drawn meanwhile are owed: the pair judges no more until they're made.)
    L.advance(14_000);
    await L.judgeNext();
    expect(Object.keys(L.core.record.judges!.owed!)).toHaveLength(2);
    expect(L.core.record.judges!.unchecked).toEqual({ u1: 2, u2: 2 });
    // After the rest, the first owed audit is refused for the day's budget: it and the other are replayed after the fact instead.
    for (let i = 0; i < 2000 && !L.serverAsks.length; i++) await L.playOn(500);
    expect(L.serverAsks.map((r) => r.id.split(":")[0])).toEqual(["owed"]);
    L.serve("refused");
    expect(L.core.record.judges!.checksSpent).toBe(true);
    expect(L.core.record.judges!.owed).toEqual({});
    expect(L.core.record.judges!.unchecked).toEqual({ u1: 0, u2: 0 });
    expect(L.replays.map((r) => [r.kind, [...r.accounts].sort()])).toEqual([
      ["audit", ["u1", "u2"]],
      ["audit", ["u1", "u2"]],
    ]);
    // (Unchecked no more, the pair judges again.)
    expect((await L.playOn(20_000)).length).toBeGreaterThan(0);
    L.finish();
    expect(L.core.record.unaudited).toBeUndefined();
  });

  it("an answer used alone past the day's budget: replayed against its own account only, and nobody marked", async () => {
    const L = ringMatch({ k: 2, replay: true });
    const [job] = await L.judgeNext(["p2"]);
    L.advance(JUDGES.graceMs + 50);
    expect(L.serverAsks.map((q) => q.id.split(":")[0])).toEqual(["lone"]);
    L.serve("refused");
    // (p2's window passes: p1's answer is used alone, and goes on the queue.)
    L.advance(15_000);
    L.serve();
    const rec = L.core.record;
    expect(rec.judges!.stats.single).toBe(1);
    expect(L.replays).toHaveLength(1);
    expect(L.replays[0]).toMatchObject({ kind: "lone", accounts: ["u1"], id: `JUDGE:${rec.createdAt}:${job!.id}` });
    expect(rec.unaudited).toBeUndefined();
    // (Neither is benched: both judge on.)
    expect((await L.playOn(30_000)).some((j) => j.judges.length === 2)).toBe(true);
    L.finish();
    expect(rec.unaudited).toBeUndefined();
    expect(rec.unvouched).toBeUndefined();
  });
});

describe("the judging timer (Dec 18, docs/decisions/2026-12-18-judge-timer-spin.md)", () => {
  it("a lone answer's judge struck during its grace (an invalid late answer to another job): the job waits for its partner's window, the lobby's timer never fires again and again at one instant, and the job and round settle", async () => {
    let found = 0;
    for (let seed = 1; seed <= 20 && !found; seed++) {
      // (Two devices: with a third, the one that sat out isn't drawn in round 2, as it let its window pass.)
      const L = ringMatch({ k: 2, judgeSeed: seed, judges: { auditShare: 0 } });
      // Round 1: one judge sits out. Its partner's answer goes to the engine server alone, and the one that sat out owes a late answer.
      let owes: string | undefined;
      const [first] = await L.judgeNext((judges) => [(owes = judges[1]!)]);
      const owed = L.last(owes!, "judge")!;
      L.advance(JUDGES.graceMs + 50);
      L.serve();
      expect(L.core.record.judges!.late?.[first!.id]?.pending).toEqual([owes]);
      // Round 2: the one that owes judges and answers alone (its partner sits out), and gets its grace. (Else the next seed.)
      const [job] = await L.judgeNext((judges) => judges.filter((j) => j !== owes));
      if (!job!.judges.includes(owes!)) continue;
      found++;
      const t = L.core.record.judges!.tasks![job!.id]!;
      const grace = t.waitUntil!;
      expect(grace).toBeGreaterThan(L.now);
      // Before the grace ends, it's struck: its late answer to round 1's job doesn't hold together.
      const old = (owed.jobs as JudgeJob[]).find((j) => j.id === first!.id)!;
      L.core.message(owes!, { t: "judged", key: owed.key, id: old.id, report: { ...(await runJudgeJob(honest, old)), top: [] } });
      expect(L.core.record.judges!.devices[owes!]!.strikes).toBe(1);
      const from = L.alarms.length;
      // The grace ends. Struck, its answer is no longer trusted alone while its partner is still searching: the job waits for the
      // partner's whole window, as a struck judge's always does. (Before, the timer was armed again at the grace's end, already past:
      // the Durable Object's alarm fired at once, over and over, until the partner's window ended.)
      L.advance(grace - L.now + 50);
      expect(t.waitUntil).toBeUndefined();
      expect(t.done).toBeUndefined();
      expect(L.serverAsks.some((q) => q.id === `lone:${job!.id}`)).toBe(false);
      // The partner's window ends: the answer goes to the engine server alone, and the job and the round settle.
      L.advance(15_000);
      expect(t.server?.kind).toBe("lone");
      const fired = L.alarms.slice(from);
      expect(fired.length).toBeLessThanOrEqual(3);
      expect(new Set(fired).size).toBe(fired.length);
      L.serve();
      expect(t.done?.how).toBe("verdict");
      expect(L.core.record.judges!.stats.serverLone).toBe(2);
      // (The round's scores are in, and the match plays on: the next round's jobs.)
      expect(L.core.record.phase).not.toBe("scoring");
      expect((await L.playOn(30_000)).length).toBeGreaterThan(0);
    }
    expect(found).toBe(1);
  });
});

describe("a judging device that lets a whole window pass (docs/decisions/2026-12-31-quiet-judges.md)", () => {
  type Ring = ReturnType<typeof ringMatch>;
  const quiet = (L: Ring, id: string) => {
    const d = L.core.record.judges!.devices[id]!;
    return !!d.quiet || Object.values(d.open ?? {}).some((at) => L.now - at >= 15_000);
  };
  /** `rounds` more judged rounds, `silent` never answering, the engine server answering all it's asked: each round's judges. */
  const play = async (L: Ring, silent: string[], rounds: number) => {
    const judged: string[][] = [];
    for (let i = 0; i < rounds; i++) {
      const [job] = await L.judgeNext(silent);
      judged.push([...job!.judges].sort());
      for (let n = 0; n < 40 && L.core.record.phase === "scoring"; n++) {
        L.advance(500);
        L.serve();
      }
      expect(L.core.record.phase).not.toBe("scoring");
    }
    return judged;
  };
  /** Rounds go by until `id` has missed a window. */
  const untilQuiet = async (L: Ring, silent: string[], id = silent[0]!) => {
    for (let i = 0; i < 20 && !quiet(L, id); i++) {
      await play(L, silent, 1);
      if (Object.keys(L.core.record.judges!.devices[id]!.open ?? {}).length) L.advance(15_000);
    }
    expect(quiet(L, id)).toBe(true);
  };
  const copies = (L: Ring, id: string) => L.core.record.judges!.devices[id]!.round;

  it("isn't drawn again while two others can judge; every 6th round it's sent a copy of a job that nobody waits for; no strike, no note, nobody unaudited", async () => {
    const L = ringMatch({ k: 3, timed: true });
    await untilQuiet(L, ["p3"]);
    const from = L.core.record.judges!.rounds!;
    const sent: number[] = [];
    for (let i = 0; i < 13; i++) {
      expect(await play(L, ["p3"], 1)).toEqual([["p1", "p2"]]);
      if (copies(L, "p3") === L.core.record.judges!.rounds) sent.push(L.core.record.judges!.rounds!);
    }
    expect(sent.length).toBeGreaterThanOrEqual(2);
    expect(sent[1]! - sent[0]!).toBe(JUDGES.quietTryRounds + 1);
    expect(sent[0]! - from).toBeLessThanOrEqual(JUDGES.quietTryRounds + 1);
    expect(L.core.record.judges!.devices.p3).toMatchObject({ strikes: 0 });
    expect(L.core.record.judges!.devices.p3!.why).toBeUndefined();
    expect(L.core.record.unaudited).toBeUndefined();
    expect(L.core.record.unvouched).toBeUndefined();
  });

  it("who is audited doesn't change: with it left out, the pair left is audited every time after its first job", async () => {
    const L = ringMatch({ k: 3, timed: true, judges: { auditShare: 0 } });
    await untilQuiet(L, ["p3"]);
    await play(L, ["p3"], 1);
    const before = L.core.record.judges!.stats.serverAudit;
    await play(L, ["p3"], 8);
    expect(L.core.record.judges!.stats.serverAudit - before).toBe(8);
    expect(L.core.record.judges!.stats.auditMissed).toBe(0);
  });

  it("a copy answered in time makes it a judge again; one that doesn't hold together, or an answer after its window, doesn't", async () => {
    const L = ringMatch({ k: 3, timed: true });
    await untilQuiet(L, ["p3"]);
    // (Its answer to the job it missed, past the window: still quiet.)
    await L.answerLate("p3");
    expect(quiet(L, "p3")).toBe(true);
    const copy = async () => {
      for (let i = 0; i < 8; i++) {
        const [job] = await L.judgeNext(["p3"]);
        expect(job!.judges).not.toContain("p3");
        if (copies(L, "p3") === L.core.record.judges!.rounds) return L.last("p3", "judge")!;
        L.advance(1_000);
        L.serve();
      }
      throw new Error("no copy");
    };
    const m = await copy();
    const job = (m.jobs as JudgeJob[])[0]!;
    L.core.message("p3", { t: "judged", key: m.key, id: job.id, report: { ...(await runJudgeJob(honest, job)), top: [] } });
    expect(quiet(L, "p3")).toBe(true);
    const task = L.core.record.judges!.tasks?.[job.id];
    await L.answerLate("p3");
    expect(quiet(L, "p3")).toBe(false);
    // (It scored nothing and struck nobody.)
    if (task) expect(task.reports.p3).toBeUndefined();
    expect(L.core.record.judges!.devices.p3!.strikes).toBe(0);
    L.advance(1_000);
    L.serve();
    expect((await play(L, [], 4)).some((j) => j.includes("p3"))).toBe(true);
  });

  it("a party of two: once marked, its partner's answer goes to the engine server at once, with no grace; its own answer can still settle the job, and the grace is back", async () => {
    const L = ringMatch({ k: 2, timed: true });
    await L.judgeNext(["p2"]);
    expect(L.serverAsks).toEqual([]);
    L.advance(JUDGES.graceMs + 50);
    expect(L.serverAsks.map((q) => q.id.split(":")[0])).toEqual(["lone"]);
    L.serve();
    await untilQuiet(L, ["p2"]);
    const [job] = await L.judgeNext(["p2"]);
    const t = L.core.record.judges!.tasks![job!.id]!;
    expect(L.serverAsks.map((q) => q.id)).toEqual([`lone:${job!.id}`]);
    const agreed = L.core.record.judges!.stats.agreed;
    await L.answerLate("p2");
    expect(L.core.record.judges!.stats.agreed).toBe(agreed + 1);
    expect(quiet(L, "p2")).toBe(false);
    L.serve();
    expect(t.done).toBeDefined();
    await L.judgeNext(["p2"]);
    expect(L.serverAsks.filter((q) => q.id.startsWith("lone:"))).toEqual([]);
  });

  it("with no engine server to check its partner, the job keeps its whole window", async () => {
    const L = ringMatch({ k: 2, timed: true, server: false });
    for (let i = 0; i < 2; i++) {
      const [job] = await L.judgeNext(["p2"]);
      const t = L.core.record.judges!.tasks![job!.id]!;
      L.advance(14_900);
      expect(t.done).toBeUndefined();
      L.advance(200);
      expect(t.done?.how).toBe("single");
    }
  });

  it("two of three marked: the one that answers is on every job, never the two marked together", async () => {
    const L = ringMatch({ k: 3, timed: true });
    await untilQuiet(L, ["p2", "p3"], "p2");
    await untilQuiet(L, ["p2", "p3"], "p3");
    const judged = await play(L, ["p2", "p3"], 6);
    expect(judged.every((j) => j.length === 2 && j.includes("p1"))).toBe(true);
    expect(new Set(judged.map((j) => j.join())).size).toBe(2);
    expect(L.core.record.judges!.stats.fallback).toBe(0);
  });

  it("a job lost with its connection doesn't mark a device; a mark isn't lost by coming back", async () => {
    const L = ringMatch({ k: 2, timed: true });
    const back = (id: string) => L.core.connect(L.core.save().humans.find((h) => h.id === id)!.token, undefined, "phone");
    await L.judgeNext(["p2"]);
    L.advance(JUDGES.graceMs + 50);
    L.serve();
    L.core.disconnect("p2");
    back("p2");
    L.advance(15_000);
    expect(quiet(L, "p2")).toBe(false);
    await untilQuiet(L, ["p2"]);
    L.core.disconnect("p2");
    back("p2");
    expect(quiet(L, "p2")).toBe(true);
  });

  it("a job sent again on coming back has its whole time from then: half a second isn't a window", async () => {
    const L = ringMatch({ k: 2, timed: true, server: false });
    await L.judgeNext(["p1", "p2"]);
    L.advance(2_000);
    L.core.disconnect("p2");
    L.advance(12_500);
    L.core.connect(L.core.save().humans.find((h) => h.id === "p2")!.token, undefined, "phone");
    L.advance(600);
    L.core.disconnect("p2");
    expect(L.core.record.judges!.devices.p2!.quiet).toBeUndefined();
    expect(L.core.record.judges!.devices.p2!.misses ?? 0).toBe(0);
    // The same for one back while the job was full, put on it again once its replacement's partner drops.
    const M = ringMatch({ k: 3, timed: true, server: false });
    const [job] = await M.judgeNext(M.ids);
    const [x, y] = job!.judges as [string, string];
    M.advance(2_000);
    M.core.disconnect(x);
    M.core.connect(M.core.save().humans.find((h) => h.id === x)!.token, undefined, "phone");
    const t = M.core.record.judges!.tasks![job!.id]!;
    expect(t.judges).not.toContain(x);
    M.advance(12_500);
    M.core.disconnect(y);
    expect(t.judges).toContain(x);
    M.advance(600);
    M.core.disconnect(x);
    expect(M.core.record.judges!.devices[x]!.quiet).toBeUndefined();
  });

  it("after JUDGES.quietMisses windows missed, answering in time no longer puts it back in the draw while two others can judge; with one other, it judges, its grace back", async () => {
    for (const k of [3, 2]) {
      // (The pair of two never always audited here: such a pair has no grace to give back.)
      const L = ringMatch({ k, timed: true, ...(k === 2 ? { judges: { pairAudits: 99 } } : {}) });
      const id = `p${k}`;
      const d = () => L.core.record.judges!.devices[id]!;
      // (It misses a window, answers the next job it's sent in time, and again, then answers in time for good.)
      for (let i = 0; i < 80 && ((d().misses ?? 0) < JUDGES.quietMisses || d().quiet); i++) {
        await L.judgeNext([id]);
        if (d().quiet) await L.answerLate(id);
        else if (Object.keys(d().open ?? {}).length) {
          // (The engine server answers what it was asked first: a pair always audited has asked it already.)
          L.serve();
          L.advance(15_000);
        }
        for (let n = 0; n < 40 && L.core.record.phase === "scoring"; n++) {
          L.serve();
          L.advance(500);
        }
      }
      expect(d().misses).toBe(JUDGES.quietMisses);
      expect(d().quiet).toBeUndefined();
      expect((await play(L, [], 8)).every((j) => j.includes(id) === (k === 2))).toBe(true);
      if (k === 3) continue;
      const before = L.core.record.judges!.stats.serverLone;
      await L.judgeNext([id]);
      expect(L.core.record.judges!.stats.serverLone).toBe(before);
      expect(d().strikes).toBe(0);
    }
  });

  it("planned as the round began, its window over before the picks lock: another device has its place", async () => {
    // (Rarely: beside one that answers fast, an unmeasured device is drawn about 1 time in 10.)
    let found = 0;
    for (let seed = 1; seed <= 200 && !found; seed++) {
      const L = ringMatch({ k: 3, timed: true, judgeSeed: seed });
      const [job] = await L.judgeNext(["p3"]);
      if (!job!.judges.includes("p3")) continue;
      const sentAt = L.now;
      const key = L.core.record.round!.key;
      // (The engine server takes 5 s over the lone check, so the next round is under way as the window ends.)
      L.advance(5_000);
      for (let i = 0; i < 100 && !(L.core.record.phase === "play" && L.core.record.round!.key !== key); i++) {
        L.advance(100);
        L.serve();
      }
      const planned = Object.values(L.core.record.judges!.plan!.byBoard)[0]!;
      if (!planned.includes("p3") || L.now - sentAt >= 15_000) continue;
      found++;
      L.advance(15_000 - (L.now - sentAt));
      expect(L.core.record.phase).toBe("play");
      expect((await L.judgeNext(["p3"]))[0]!.judges.sort()).toEqual(["p1", "p2"]);
    }
    expect(found).toBe(1);
  });

  it("marked unaudited for a job nobody could check, it stays so once it's no longer drawn", async () => {
    const L = ringMatch({ k: 3, timed: true });
    let job: { id: string; judges: string[] } | undefined;
    for (let i = 0; i < 20 && !job?.judges.includes("p3"); i++) [job] = await L.judgeNext(["p3"]);
    L.advance(JUDGES.graceMs + 50);
    L.serve("none");
    L.advance(30_000);
    expect(Object.keys(L.core.record.unaudited ?? {})).toContain("p3");
    expect(quiet(L, "p3")).toBe(true);
    L.finish();
    expect(unauditedFor(L.core.record, "p3")).toBeDefined();
  });

  it("drawn only when no other is left, before last round's partner is kept apart; with none marked the draw is as it was", () => {
    const dev = (id: string, quiet?: true): JudgeCandidate => ({ id, nps: 250_000, ...(quiet ? { quiet } : {}) });
    const apart = (id: string) => (id === "a" ? ["b"] : id === "b" ? ["a"] : []);
    for (let s = 0; s < 200; s++) {
      expect(drawJudges(mulberry32(s), [dev("a"), dev("b"), dev("q", true)], 2, JUDGES, new Map(), new Set(), undefined, apart).sort()).toEqual(["a", "b"]);
      expect(drawJudges(mulberry32(s), [dev("a"), dev("q", true), dev("r", true)], 2, JUDGES)[0]).toBe("a");
      expect(drawJudges(mulberry32(s), [dev("a"), dev("q", true)], 1, JUDGES, new Map(), new Set(["a"]))).toEqual(["q"]);
    }
  });
});

describe("the engine server's own look beside the listed moves (JUDGES.checkExtra, docs/decisions/2026-12-31-judge-checks.md)", () => {
  /** A device's report from an engine that never lists `out`: the next best moves instead, every other move scored as it is. */
  const without = (fen: string, out: string): JudgeReport => {
    const all = legalMoves(fen).filter((m) => m !== out).map((move) => ({ move, expected: truth(fen, move) })).sort((a, b) => b.expected - a.expected);
    return { top: all.slice(0, 8), extra: all.slice(8) };
  };

  it("extraMoves: the first of the quick look no device listed, only moves the job allows, never one of the Saw Swap's; none for a position it can't read", () => {
    const fen = "r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 2 3";
    const job = { id: "j", fen, picks: [], bots: [], seed: 1, rules: { botCandidateMoves: 8, botRandomMoveChance: 0, botPowerUpLoss: 5 } } as unknown as JudgeJob;
    // (Mate in one, first of the look.)
    const all = extraMoves(job, [], 3);
    expect(all[0]).toBe("f3f7");
    expect(all).toHaveLength(3);
    expect(extraMoves(job, ["f3f7"], 3)).not.toContain("f3f7");
    expect(extraMoves({ ...job, barred: "f3f7" }, [], 3)).not.toContain("f3f7");
    expect(extraMoves({ ...job, allowed: ["a2a3", "h2h3"] }, ["a2a3"], 3)).toEqual(["h2h3"]);
    expect(extraMoves({ ...job, swap: { f3f7: fen } }, [], 3)).not.toContain("f3f7");
    expect(extraMoves(job, [], 0)).toEqual([]);
    expect(extraMoves(job, [], 50)).toHaveLength(ENGINE_SERVER.movesMax - 1);
    expect(extraMoves(job, legalMoves(fen), 3)).toEqual([]);
  });

  it("an audit and an answer checked alone: a better move no device listed becomes the board's best and blames nobody; with the look off, the listed best stands", async () => {
    for (const kind of ["audit", "lone"] as const) {
      for (const checkExtra of [7, 0]) {
        let found = 0;
        for (let seed = 1; seed <= 12 && !found; seed++) {
          const L = ringMatch({ k: 2, timed: true, judgeSeed: seed, judges: { auditShare: 1, checkExtra } });
          for (let i = 0; i < 6 && !found; i++) {
            let best = "";
            const [job] = await L.judgeNext(kind === "lone" ? ["p2"] : [], (r) => {
              const fen = Object.values(L.core.record.judges!.tasks!)[0]!.job.fen;
              best = [...legalMoves(fen)].sort((a, b) => truth(fen, b) - truth(fen, a))[0]!;
              return without(fen, best);
            });
            const t = L.core.record.judges!.tasks![job!.id]!;
            if (t.job.picks.includes(best)) break;
            for (let n = 0; n < 20 && !L.serverAsks.length; n++) L.advance(500);
            const asked = L.serverAsks[0]!;
            expect(asked.id).toBe(`${kind}:${job!.id}`);
            expect(asked.moves).not.toContain(best);
            const named = (asked.extra ?? []).includes(best);
            if (checkExtra === 0) expect(asked.extra).toBeUndefined();
            L.serve();
            if (checkExtra && !named) continue;
            found++;
            const listed = [...asked.moves].sort((a, b) => truth(t.job.fen, b) - truth(t.job.fen, a))[0];
            expect(t.done!.how).toBe(kind === "audit" ? "audit" : "verdict");
            expect(t.done!.board.bestMove).toBe(checkExtra ? best : listed);
            expect(Object.values(L.core.record.judges!.devices).map((d) => d.strikes)).toEqual([0, 0]);
          }
        }
        expect(found).toBe(1);
      }
    }
  });

  it("an added move far above everything listed scores the job and blames nobody, however far behind it leaves the devices' numbers", async () => {
    const low = (fen: string, move: string) => truth(fen, move) * 0.3;
    for (const kind of ["audit", "lone"] as const) {
      const L = ringMatch({ k: 2, timed: true, judges: { auditShare: 1 } });
      let done = 0;
      for (let i = 0; i < 10 && done < 3; i++) {
        const [job] = await L.judgeNext(kind === "lone" ? ["p2"] : [], (r) => {
          const fix = (l: MoveScore[]) => l.map((m) => ({ ...m, expected: m.expected * 0.3 }));
          return { ...r, top: fix(r.top), extra: fix(r.extra) };
        });
        const t = L.core.record.judges!.tasks![job!.id]!;
        for (let n = 0; n < 20 && !L.serverAsks.length; n++) L.advance(500);
        const [q] = L.serverAsks.splice(0);
        const [found] = q!.extra ?? [];
        L.core.serverScored(q!.id, [...q!.moves, ...(q!.extra ?? [])].map((move) => ({ move, expected: move === found ? 0.99 : low(t.job.fen, move) })));
        if (!found) continue;
        done++;
        expect(t.done!.how).toBe(kind === "audit" ? "audit" : "verdict");
        expect([t.done!.board.bestMove, t.done!.board.bestExpected]).toEqual([found, 0.99]);
        // (Every listed move is at 30 at most: the devices would be past the blame line if this move counted.)
        expect(99 - 30).toBeGreaterThan(JUDGES.soloBlame);
      }
      expect(done).toBe(3);
      expect(Object.values(L.core.record.judges!.devices).map((d) => d.strikes)).toEqual([0, 0]);
      expect(L.core.record.unaudited ?? {}).toEqual({});
    }
  });

  it("who is struck, benched or marked never changes with it: the same matches with and without, honest and not", async () => {
    let struck = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const ends = [];
      for (const checkExtra of [7, 0]) {
        const L = ringMatch({ k: 2, timed: true, judgeSeed: seed, judges: { checkExtra } });
        // (p2 once: every listed move scored the same; and once late, so its partner's answer is checked alone.)
        for (let i = 0; i < 10; i++) {
          await L.judgeNext(i === 6 ? ["p2"] : [], (r, judge) => (judge === "p2" && i === seed % 5 ? flat(r) : r));
          for (let n = 0; n < 4 && i === 6; n++) L.advance(500);
          L.serve();
        }
        const rec = L.core.record;
        ends.push({ strikes: Object.fromEntries(Object.entries(rec.judges!.devices).map(([id, d]) => [id, [d.strikes, d.why ?? []]])), unaudited: rec.unaudited ?? {}, unvouched: rec.unvouched ?? null });
        struck += rec.judges!.stats.strikes;
      }
      expect(ends[0]).toEqual(ends[1]);
    }
    expect(struck).toBeGreaterThan(0);
  });
});

describe("the audit asked at the first answer, for a pair whose agreed job is always audited (docs/decisions/2026-12-31-judge-checks.md)", () => {
  type Ring = ReturnType<typeof ringMatch>;
  /** p1 and p2 past their first job together, so every next one they agree on is audited (JUDGES.pairAudits). */
  const paired = async (over: Partial<Parameters<typeof ringMatch>[0]> = {}) => {
    const L = ringMatch({ k: 2, timed: true, judges: { auditShare: 0 }, ...over });
    await L.judgeNext();
    L.serve();
    expect(L.core.record.judges!.pairs).toEqual({ "u1|u2": 1 });
    return L;
  };
  /** Its best at 1, every other listed move at 0: far off on any position. */
  const gross = (r: JudgeReport): JudgeReport => {
    const best = r.top.reduce((a, b) => (b.expected > a.expected ? b : a)).move;
    const fix = (l: MoveScore[]) => l.map((m) => ({ ...m, expected: m.move === best ? 1 : 0 }));
    return { ...r, top: fix(r.top), extra: fix(r.extra) };
  };
  const task = (L: Ring, id: string) => L.core.record.judges!.tasks![id]!;

  it("asked once, for the moves the two's audit names; the partner agreeing meanwhile makes it their audit, with today's counts", async () => {
    const L = await paired();
    const [job] = await L.judgeNext(["p2"]);
    const t = task(L, job!.id);
    expect(L.serverAsks.map((q) => [q.id, q.audit])).toEqual([[`audit:${job!.id}`, true]]);
    const asked = [...L.serverAsks[0]!.moves];
    L.advance(300);
    await L.answerLate("p2");
    expect(L.serverAsks).toHaveLength(1);
    expect(t.server?.kind).toBe("audit");
    // (The list is the two's own, not one device's: the same as an audit asked with both answers in.)
    const both = verdictMoves(t.job, [t.reports.p1!, t.reports.p2!], [t.boards.p1!, t.boards.p2!]);
    expect([...asked].sort()).toEqual(both);
    expect(asked[0]).toBe(t.boards.p1!.bestMove);
    L.serve();
    expect(t.done!.how).toBe("audit");
    expect(L.core.record.judges!.stats).toMatchObject({ serverAudit: 1, serverLone: 0, agreed: 2, auditFailed: 0 });
    expect(L.core.record.judges!.pairs).toEqual({ "u1|u2": 2 });
  });

  it("a pair's first job, a friends' lobby and a judge with a strike keep the grace", async () => {
    const first = ringMatch({ k: 2, timed: true, judges: { auditShare: 0 } });
    await first.judgeNext(["p2"]);
    expect(first.serverAsks).toEqual([]);
    const friends = await paired();
    friends.core.record.auto = undefined;
    await friends.judgeNext(["p2"]);
    expect(friends.serverAsks).toEqual([]);
    const struck = await paired();
    struck.core.record.judges!.devices.p1!.strikes = 1;
    await struck.judgeNext(["p2"]);
    expect(struck.serverAsks).toEqual([]);
  });

  it("nothing sent to a device changes with it: until the job is settled the partner still out has the same messages, and so does the one that answered", async () => {
    const logs = [];
    for (const pairAudits of [2, 99]) {
      const L = await paired({ judges: { auditShare: 0, pairAudits } });
      const seen = (id: string) => (L.inbox.get(id) ?? []).length;
      await L.judgeNext(["p2"]);
      expect(L.serverAsks).toHaveLength(pairAudits === 2 ? 1 : 0);
      L.advance(400);
      logs.push(["p1", "p2"].map((id) => ({ n: seen(id), all: JSON.stringify(L.inbox.get(id)) })));
    }
    expect(logs[0]).toEqual(logs[1]);
  });

  it("a failed check strikes both, whether the partner agrees before the engine server's answer or after it", async () => {
    for (const before of [true, false]) {
      const L = await paired();
      const [job] = await L.judgeNext(["p2"], gross);
      const m = L.last("p2", "judge")!;
      const same = async () => L.core.message("p2", { t: "judged", key: m.key, id: job!.id, report: gross(await runJudgeJob(honest, (m.jobs as JudgeJob[])[0]!)) });
      const strikes = () => ["p1", "p2"].map((id) => L.core.record.judges!.devices[id]!.strikes);
      if (before) {
        await same();
        L.serve();
      } else {
        L.serve();
        expect(strikes()).toEqual([1, 0]);
        await same();
      }
      expect(strikes()).toEqual([1, 1]);
      expect(L.core.record.judges!.stats.auditFailed).toBe(1);
    }
  });

  it("asked for a list that isn't the two's audit: the audit is asked anew, and the early check's answer settles nothing", async () => {
    const L = await paired();
    const [job] = await L.judgeNext(["p2"]);
    const t = task(L, job!.id);
    const [first] = L.serverAsks.splice(0);
    // (Two devices that agree name the same moves; this list is cut short by hand.)
    t.server!.early = t.server!.early!.slice(1);
    await L.answerLate("p2");
    expect(L.serverAsks.map((q) => [q.id, q.moves])).toEqual([[`audit:${job!.id}~again`, first!.moves]]);
    L.core.serverScored(first!.id, first!.moves.map((move) => ({ move, expected: 0.5 })));
    expect([t.done!.how, L.core.record.phase]).toEqual(["agreed", "scoring"]);
    L.serve();
    expect(t.done!.how).toBe("audit");
    expect(Object.values(L.core.record.judges!.devices).map((d) => d.strikes)).toEqual([0, 0]);
  });

  it("the partner disagreeing: the early check is dropped, a verdict asked for both lists, and only the one off is struck", async () => {
    const L = await paired();
    const [job] = await L.judgeNext(["p2"], gross);
    const t = task(L, job!.id);
    await L.answerLate("p2");
    expect(L.serverAsks.map((q) => q.id)).toEqual([`audit:${job!.id}`, `verdict:${job!.id}`]);
    L.serve();
    expect(t.done!.how).toBe("verdict");
    expect(["p1", "p2"].map((id) => L.core.record.judges!.devices[id]!.strikes)).toEqual([1, 0]);
  });

  it("the engine server failing on it: the partner keeps its window, and their agreed job's audit is owed, as one asked with both answers in", async () => {
    const L = await paired();
    const [job] = await L.judgeNext(["p2"]);
    const t = task(L, job!.id);
    L.serve("none");
    expect(t.done).toBeUndefined();
    await L.answerLate("p2");
    expect(t.done!.how).toBe("agreed");
    expect(Object.keys(L.core.record.judges!.owed ?? {})).toEqual([job!.id]);
    expect(L.core.record.unaudited).toBeUndefined();
  });
});

describe("a dispute's third device that never answers (docs/decisions/2026-12-31-judge-checks.md)", () => {
  type Ring = ReturnType<typeof ringMatch>;
  /** Three devices, a dispute between two of them, `off` the one whose numbers are flat: the engine server's verdict in, the third still out. */
  const disputed = async () => {
    const L = ringMatch({ k: 3, timed: true, replay: true, pick: (best) => best[0]!, judges: { auditShare: 0 } });
    let off = "";
    const lie = (r: JudgeReport, judge: string): JudgeReport => {
      if (judge !== off) return r;
      const best = r.top.reduce((a, b) => (b.expected > a.expected ? b : a)).move;
      const fix = (l: MoveScore[]) => l.map((m) => ({ ...m, expected: m.move === best ? 1 : 0 }));
      return { ...r, top: fix(r.top), extra: fix(r.extra) };
    };
    const [job] = await L.judgeNext((judges) => {
      off = judges[0]!;
      return [];
    }, lie);
    const t = L.core.record.judges!.tasks![job!.id]!;
    const right = job!.judges.find((j) => j !== off)!;
    return { L, job: job!, t, off, right, third: t.refereeBy! };
  };
  const strikes = (L: Ring) => Object.fromEntries(Object.entries(L.core.record.judges!.devices).map(([id, d]) => [id, d.strikes]));

  it("silent for its minute: the one further from the verdict is struck then, as with no third device, never before and never the other", async () => {
    const { L, t, off, right, third } = await disputed();
    const from = L.now;
    L.serve();
    expect(t.done?.how).toBe("verdict");
    expect(Object.values(strikes(L))).toEqual([0, 0, 0]);
    while (L.now - from < 90_000 && !strikes(L)[off]) {
      await L.judgeNext([third]);
      for (let n = 0; n < 40 && L.core.record.phase === "scoring"; n++) {
        L.advance(500);
        L.serve();
      }
    }
    expect(L.now - from).toBeGreaterThan(60_000);
    expect(strikes(L)).toEqual({ [off]: 1, [right]: 0, [third]: 0 });
    expect(L.core.record.judges!.devices[off]!.why).toBeUndefined();
    expect(L.replays).toEqual([expect.objectContaining({ kind: "own", accounts: [`u${off.slice(1)}`], why: expect.stringContaining("never answered") })]);
    expect(L.core.record.judges!.referees).toEqual({});
  });

  it("small differences all round strike nobody: a strike needs the same margin with two answers as with one", async () => {
    const L = ringMatch({ k: 3, timed: true, judges: { auditShare: 0 } });
    /** A number up to 10 points from the truth, its own for each `by`. */
    const near = (by: string, fen: string, m: MoveScore): MoveScore => ({ ...m, expected: truth(fen, m.move) + (hash(by + m.move + fen) - 0.5) * 0.2 });
    let fen = "";
    const own = (r: JudgeReport, judge: string): JudgeReport => ({ ...r, top: r.top.map((m) => near(judge, fen, m)).sort((a, b) => b.expected - a.expected), extra: r.extra.map((m) => near(judge, fen, m)) });
    const from = L.now;
    for (let n = 0; L.now - from < 400_000 && L.core.record.phase !== "results" && n < 400; n++) {
      fen = L.last("p1", "round")?.board?.fen ?? fen;
      await L.judgeNext(["p3"], (r, judge) => ((fen = Object.values(L.core.record.judges!.tasks!)[0]!.job.fen), own(r, judge)));
      for (let i = 0; i < 40 && L.core.record.phase === "scoring"; i++) {
        L.advance(500);
        for (const req of L.serverAsks.splice(0)) L.core.serverScored(req.id, [...req.moves, ...(req.extra ?? [])].map((move) => near("server", req.fen, { move, expected: 0 })));
      }
    }
    expect(L.core.record.judges!.stats.disagreed).toBeGreaterThan(5);
    expect(Object.values(strikes(L))).toEqual([0, 0, 0]);
  });

  it("answering within its minute: its answer alone decides, once", async () => {
    const { L, off, right, third } = await disputed();
    L.serve();
    await L.answerLate(third);
    expect(strikes(L)).toEqual({ [off]: 1, [right]: 0, [third]: 0 });
    for (let i = 0; i < 4; i++) {
      await L.judgeNext();
      L.serve();
      L.advance(16_000);
    }
    expect(strikes(L)).toEqual({ [off]: 1, [right]: 0, [third]: 0 });
  });

  it("an answer that doesn't hold together counts as none: struck itself, and the verdict's distance blames, whichever came first", async () => {
    for (const verdictFirst of [true, false]) {
      const { L, job, off, right, third } = await disputed();
      const m = L.last(third, "judge")!;
      const bad = () => L.core.message(third, { t: "judged", key: m.key, id: `${job.id}~ref`, report: { top: [], extra: [] } });
      if (verdictFirst) L.serve();
      bad();
      if (!verdictFirst) L.serve();
      expect(strikes(L)).toEqual({ [off]: 1, [right]: 0, [third]: 1 });
    }
  });

  it("the match over: blamed if the third device's own window had passed, nobody if it still had time", async () => {
    for (const wait of [16_000, 1_000]) {
      const { L, off, right, third } = await disputed();
      L.serve();
      const n = L.core.record.judges!.referees!;
      const at = Object.values(n)[0]!.at;
      while (L.now - at < wait) L.advance(500);
      expect(L.now - at).toBeLessThan(60_000);
      (L.core as unknown as { finishMatch(): void }).finishMatch();
      expect(strikes(L)).toEqual({ [off]: wait > 15_000 ? 1 : 0, [right]: 0, [third]: 0 });
    }
  });
});

describe("numbers far from the engine server's wait for our own run on the devices' build (docs/decisions/2027-01-01-own-build-before-a-strike.md)", () => {
  type Ring = ReturnType<typeof ringMatch>;
  const ring = (k: number, over: Partial<Parameters<typeof ringMatch>[0]> = {}) => ringMatch({ k, timed: true, replay: true, ...over, judges: { auditShare: 0, ...over.judges } });
  /** The engine server answers with every move but the best at 0: an honest device's numbers come out far off it. */
  const serveFar = (L: Ring) => {
    for (const req of L.serverAsks.splice(0)) {
      const best = req.moves.reduce((a, b) => (truth(req.fen, b) > truth(req.fen, a) ? b : a));
      L.core.serverScored(req.id, [...req.moves, ...(req.extra ?? [])].map((move) => ({ move, expected: move === best ? 1 : 0 })));
    }
  };
  /** Its best at 1, every other listed move at 0. */
  const gross = (r: JudgeReport): JudgeReport => {
    const best = r.top.reduce((a, b) => (b.expected > a.expected ? b : a)).move;
    const fix = (l: MoveScore[]) => l.map((m) => ({ ...m, expected: m.move === best ? 1 : 0 }));
    return { ...r, top: fix(r.top), extra: fix(r.extra) };
  };
  const flip = (r: JudgeReport): JudgeReport => ({ ...r, top: r.top.map((m) => ({ ...m, expected: 1 - m.expected })).sort((a, b) => b.expected - a.expected), extra: r.extra.map((m) => ({ ...m, expected: 1 - m.expected })) });
  /** What each finding queued, and how far its numbers are from an honest run of the job it names (the host's: kind `own`). */
  const queued = async (L: Ring) =>
    Promise.all(
      L.replays.map(async (r) => {
        const ours = judgedBoard(r.job, await runJudgeJob(honest, r.job))!;
        return { kind: r.kind, accounts: [...r.accounts].sort(), alike: distanceFrom(ours, r.board) < JUDGES.blameMargin && Object.keys(r.board.expectedAfter).every((m) => m in ours.expectedAfter) };
      }),
    );
  const own = (accounts: string[], alike: boolean) => ({ kind: "own", accounts, alike });
  const notes = (L: Ring) => Object.values(L.core.record.judges!.devices).flatMap((d) => d.why ?? []);

  // Each way a distance from the engine server is found, the devices honest or not: nothing for an account's record, the numbers as sent queued.
  const ways: [string, (lie?: (r: JudgeReport) => JudgeReport, over?: Partial<Parameters<typeof ringMatch>[0]>) => Promise<Ring>, string[]][] = [
    ["an audit", async (lie, over) => {
      const L = ring(2, { ...over, judges: { auditShare: 1 } });
      await L.judgeNext([], lie);
      serveFar(L);
      return L;
    }, ["u1", "u2"]],
    ["one answer alone", async (lie, over) => {
      const L = ring(2, over);
      await L.judgeNext(["p2"], lie);
      for (let n = 0; n < 20 && !L.serverAsks.length; n++) L.advance(500);
      serveFar(L);
      return L;
    }, ["u1"]],
    ["an audit asked at the first answer", async (lie, over) => {
      const L = ring(2, { ...over, judges: { pairAudits: 1 } });
      await L.judgeNext(["p2"], lie);
      expect(L.serverAsks.map((r) => r.id.split(":")[0])).toEqual(["audit"]);
      serveFar(L);
      return L;
    }, ["u1"]],
    ["an owed audit", async (lie, over) => {
      const L = ring(2, { ...over, judges: { auditShare: 1 } });
      await L.judgeNext([], lie);
      L.serve("none");
      for (let n = 0; n < 2_000 && !L.serverAsks.some((r) => r.id.startsWith("owed:")); n++) await L.playOn(500);
      expect(L.serverAsks.some((r) => r.id.startsWith("owed:"))).toBe(true);
      const rest = L.serverAsks.filter((r) => !r.id.startsWith("owed:"));
      for (const r of rest) L.serverAsks.splice(L.serverAsks.indexOf(r), 1);
      serveFar(L);
      return L;
    }, ["u1", "u2"]],
  ];
  for (const [name, play, accounts] of ways)
    it(`${name}: honest devices go on no record, our own run being their numbers; changed numbers wait for it too`, async () => {
      const L = await play();
      expect(L.core.record.judges!.stats.strikes).toBe(accounts.length);
      expect(await queued(L)).toEqual([own(accounts, true)]);
      expect(notes(L)).toEqual([]);
      const M = await play(flip);
      expect(notes(M)).toEqual([]);
      for (const q of await queued(M)) expect(q).toEqual(own(accounts, false));
    });

  it("an audit replayed or owed after its close calls were re-checked keeps the pair's numbers as they sent them", async () => {
    for (const mode of ["refused", "none"] as const) {
      const L = ring(2, { byHand: true, bystanders: 1, pick: (best, id) => (id === "p3" ? best[7]! : ""), judges: { auditShare: 1 } });
      const [job] = await L.judgeNext();
      const t = L.core.record.judges!.tasks![job!.id]!;
      // (The server silent: two devices re-check the close calls meanwhile, and the job's numbers are no longer the pair's.)
      for (let n = 0; n < 30 && !L.rechecks.length; n++) L.advance(500);
      expect(L.rechecks).toHaveLength(2);
      for (const a of L.rechecks.splice(0)) L.core.message(a.id, { t: "judgedDeep", key: a.key, id: a.job.id, deep: a.job.again!.map((move, i) => ({ move, expected: truth(a.job.fen, move) - 0.05 * i })) });
      L.serve(mode);
      const kept = mode === "refused" ? L.replays.find((r) => r.kind === "audit")! : L.core.record.judges!.owed![job!.id]!;
      expect(kept.sent).toEqual(t.boards[job!.judges[0]!]);
      expect(kept.sent!.expectedAfter).not.toEqual(t.done!.board.expectedAfter);
      expect(distanceFrom(judgedBoard(quickPart(t.job), await runJudgeJob(honest, quickPart(t.job)))!, kept.sent!)).toBe(0);
    }
  });

  it("a dispute's verdict, with no third device and with one that never answers: the further one's own numbers are queued", async () => {
    for (const k of [2, 3]) {
      const L = ring(k);
      let off = "";
      const [job] = await L.judgeNext((judges) => ((off = judges[0]!), []), (r, judge) => (judge === off ? gross(r) : r));
      L.serve();
      if (k === 3) {
        const third = Object.values(L.core.record.judges!.referees!)[0]!.by;
        expect(L.replays).toEqual([]);
        for (let n = 0; n < 200 && !L.replays.length; n++) {
          await L.judgeNext([third]);
          for (let i = 0; i < 40 && L.core.record.phase === "scoring"; i++) {
            L.advance(500);
            L.serve();
          }
        }
      }
      expect(job).toBeDefined();
      expect(await queued(L)).toEqual([own([`u${off.slice(1)}`], false)]);
      expect(notes(L)).toEqual([]);
    }
  });

  it("a third device matches one of two: the odd one out goes on no record, its own numbers queued, honest or not", async () => {
    for (const honestOdd of [true, false]) {
      const L = ring(3);
      const other = honestOdd ? gross : (r: JudgeReport) => r;
      const odd = honestOdd ? (r: JudgeReport) => r : gross;
      let first = "";
      await L.judgeNext((judges) => ((first = judges[0]!), []), (r, judge) => (judge === first ? odd(r) : other(r)));
      const [id, ref] = Object.entries(L.core.record.judges!.referees!)[0]!;
      const asked = L.last(ref.by, "judge")!;
      const job = (asked.jobs as JudgeJob[]).find((j) => j.id === id)!;
      L.core.message(ref.by, { t: "judged", key: asked.key, id, report: other(await runJudgeJob(honest, job)) });
      // (The match counts it as before, and against nobody else.)
      expect(Object.entries(L.core.record.judges!.devices).filter(([, d]) => d.strikes).map(([p, d]) => [p, d.strikes])).toEqual([[first, 1]]);
      expect(await queued(L)).toEqual([own([`u${first.slice(1)}`], honestOdd)]);
      expect(L.replays[0]!.why).toMatch(/^differed from two others on /);
      expect(notes(L)).toEqual([]);
    }
  });

  it("a page open since before a deploy is never compared with our run: its honest numbers come from another build", async () => {
    for (const build of ["an older build", undefined]) {
      for (const [name, play, accounts] of ways) {
        const L = await play(undefined, { build: () => build });
        expect(L.core.record.judges!.stats.strikes, name).toBe(accounts.length);
        expect([L.replays, notes(L)], name).toEqual([[], []]);
      }
      // (Two on the new build, one on the old, all honest: the odd one out.)
      let old = "";
      const L = ring(3, { build: (id) => (id === "p1" ? build : duelJudgeVersion()) });
      for (let n = 0; n < 40 && !Object.keys(L.core.record.judges?.referees ?? {}).length; n++) await L.judgeNext((judges) => ((old = judges.includes("p1") ? "p1" : ""), []), (r, judge) => (judge === "p1" ? flip(r) : r));
      expect(old).toBe("p1");
      const [id, ref] = Object.entries(L.core.record.judges!.referees!)[0]!;
      const asked = L.last(ref.by, "judge")!;
      L.core.message(ref.by, { t: "judged", key: asked.key, id, report: await runJudgeJob(honest, (asked.jobs as JudgeJob[]).find((j) => j.id === id)!) });
      expect(L.core.record.judges!.devices.p1!.strikes).toBe(1);
      expect([L.replays, notes(L)]).toEqual([[], []]);
    }
    // (Of a pair, the one on this build alone.)
    const M = await ways[0]![1](undefined, { build: (id) => (id === "p1" ? "an older build" : duelJudgeVersion()) });
    expect(await queued(M)).toEqual([own(["u2"], true)]);
  });

  it("a page that names another build in the same match (a reload after a deploy) is never queued from then on; the same one again is", async () => {
    for (const [again, accounts] of [["an older build", ["u2"]], [undefined, ["u2"]], [duelJudgeVersion(), ["u1", "u2"]]] as const) {
      const L = ring(2, { judges: { auditShare: 1 } });
      L.core.message("p1", { t: "speed", nps: 300_000, build: again });
      // (Back on this one: its numbers from before can still be another's.)
      L.core.message("p1", { t: "speed", nps: 300_000, build: duelJudgeVersion() });
      await L.judgeNext();
      serveFar(L);
      expect(await queued(L)).toEqual([own([...accounts], true)]);
    }
  });

  it("with the day's checks spent, a job nobody's build can be checked on fails closed, as with no account; devices on another build re-check nothing", async () => {
    const L = ring(2, { build: () => "an older build", judges: { auditShare: 1 } });
    await L.judgeNext();
    L.serve("refused");
    expect(L.replays).toEqual([]);
    expect(Object.keys(L.core.record.unaudited ?? {}).sort()).toEqual(["p1", "p2"]);
    const M = ring(2, { build: () => "an older build", byHand: true, bystanders: 1, pick: (best, id) => (id === "p3" ? best[7]! : ""), judges: { auditShare: 1 } });
    await M.judgeNext();
    for (let n = 0; n < 30; n++) M.advance(500);
    expect(M.rechecks).toEqual([]);
  });

  it("the match still gives it no more jobs at JUDGES.strikes; with no queue, and for a device with no account, nothing is kept", async () => {
    const L = ring(2, { replay: false, judges: { auditShare: 1, strikes: 1 } });
    await L.judgeNext();
    serveFar(L);
    expect(L.core.record.judges!.stats).toMatchObject({ strikes: 2, benched: 2 });
    expect([L.replays, notes(L)]).toEqual([[], []]);
    const M = ring(2, { judges: { auditShare: 1 } });
    await M.judgeNext();
    M.core.record.accounts = { p2: "u2" };
    serveFar(M);
    expect(await queued(M)).toEqual([own(["u2"], true)]);
  });

  it("an answer that doesn't hold together is a strike at once, on its account's record: no distance in it", async () => {
    const L = ring(2);
    await L.judgeNext([], (r, judge) => (judge === "p1" ? { ...r, top: [] } : r));
    expect(L.core.record.judges!.devices.p1!.why).toEqual([expect.stringContaining("doesn't hold together")]);
    expect(L.replays).toEqual([]);
  });
});
