import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, JUDGES, modeSettings, mulberry32, type JudgeConfig } from "@chessroyale/core";
import { legalMoves, runJudgeJob, sanLineToUci, type EngineLike, type JudgeJob, type JudgeReport, type MoveScore, type Opening, type ServerMessage } from "@chessroyale/chess";
import { LobbyCore, newLobbyRecord, type ServerScoreRequest } from "../src/lobby.ts";
import { drawJudges, measuredNps, type JudgeCandidate } from "../src/judges.ts";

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
  const serverAsks: ServerScoreRequest[] = [];
  const make = (seed: number) =>
    new LobbyCore(
      newLobbyRecord("JUDGE", now),
      { now: () => now, send: (id, msg) => inbox.set(id, [...(inbox.get(id) ?? []), { ...msg, now } as Msg]), judges: { ...JUDGES, ...judges }, judgeRng: mulberry32(judgeSeed), serverEngine: true, serverScore: (req) => void serverAsks.push(req) },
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
    for (const req of serverAsks.splice(0)) core.serverScored(req.id, req.moves.map((move) => ({ move, expected: truth(req.fen, move) })));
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
    for (const id of ["p1", "p2"]) expect(L.core.record.judges!.devices[id]!.why).toEqual([expect.stringMatching(/^failed audit on .*points off the engine server's$/)]);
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

  it("an honest pair audited: the server's numbers, nobody struck; the server down: the agreed numbers stand, and the match fails closed", async () => {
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
    expect(M.core.record.judges!.stats).toMatchObject({ serverAudit: 1, serverFailed: 1, strikes: 0, auditMissed: 1 });
    // (It fails closed (the review of #1194, S3): the match pays as a solo game and isn't ranked; its fair-play evidence is kept.)
    expect(M.core.record.unaudited).toMatch(/didn't answer an audit/);
    expect(M.core.record.unvouched).toBeUndefined();
  });

  it("the day's checks spent (a refusal): the audit fails closed, no more checks are asked, and verdicts still are (the review of #1194, S3)", async () => {
    const L = pairMatch({ auditShare: 1 });
    await L.round();
    expect(L.serverAsks.map((r) => r.id.split(":")[0])).toEqual(["audit"]);
    for (const req of L.serverAsks.splice(0)) L.core.serverScored(req.id, null, true);
    expect(L.core.record.unaudited).toMatch(/checks on the engine server are spent/);
    expect(L.core.record.judges!.checksSpent).toBe(true);
    // (A refusal isn't a failure: the server isn't resting, so the agreed job's close calls still go to it as a re-check, if it has any.)
    expect(L.core.record.judges!.restUntil).toBeUndefined();
    expect(L.serverAsks.every((r) => r.id.startsWith("recheck:") && !r.audit)).toBe(true);
  });

  it("a hung engine server costs one wait, then rests: no audits or lone checks asked until JUDGES.serverRestMs passes (the review of #1194, S3)", async () => {
    const L = pairMatch({ auditShare: 1 });
    await L.round();
    expect(L.serverAsks.map((r) => r.id.split(":")[0])).toEqual(["audit"]);
    L.serverAsks.splice(0);
    // (Never answered: the lobby's own wait, SERVER_WAIT_MS, 14 s, ends it.)
    L.advance(14_000);
    expect(L.core.record.judges!.stats).toMatchObject({ serverFailed: 1 });
    expect(L.core.record.judges!.restUntil).toBeGreaterThan(0);
    expect(L.core.record.unaudited).toMatch(/didn't answer an audit/);
    // The next round's job, inside the rest: the pair's second job together is due an audit (JUDGES.pairAudits), but nothing goes to
    // the engine server, and the round takes no wait.
    await L.judgeNext();
    expect(L.serverAsks).toEqual([]);
    expect(L.core.record.phase).not.toBe("scoring");
    expect(L.core.record.judges!.stats).toMatchObject({ serverAudit: 1, auditMissed: 2 });
    // Once the rest is over, the server is asked again.
    L.advance(JUDGES.serverRestMs);
    L.serverAsks.splice(0);
    await L.judgeNext();
    expect(L.serverAsks.map((r) => r.id.split(":")[0])).toEqual(["audit"]);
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
