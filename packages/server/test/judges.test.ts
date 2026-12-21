import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, FAIRPLAY, JUDGES, modeSettings, mulberry32, type JudgeConfig, type Settings } from "@chessroyale/core";
import { type FairMove } from "@chessroyale/anticheat";
import { deepCheck, deepTargets, judgedBoard, legalMoves, runJudgeJob, runQuickJob, sanLineToUci, type EngineLike, type JudgeJob, type JudgeReport, type MoveScore, type Opening, type ServerMessage } from "@chessroyale/chess";
import { LobbyCore, newLobbyRecord, type ServerScoreRequest } from "../src/lobby.ts";
import { assignJudges, cutBubble, drawJudges, measuredNps, seedFor } from "../src/judges.ts";
import { clockedAsks, deviceRechecks, serveAll, type DeviceAsk } from "./engine-fake.ts";

const hash = (s: string) => {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0) / 4294967296;
};
const line = sanLineToUci(["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6", "O-O", "Be7", "Re1", "b5", "Bb3", "d6", "c3", "O-O", "h3", "Nb8", "d4", "Nbd7", "c4"]);
const library: Opening[] = Array.from({ length: 30 }, (_, i) => ({
  id: `o${i}`,
  eco: "C95",
  name: `Opening ${i}`,
  family: `Family ${i}`,
  unusual: false,
  moves: line,
  namedPlies: 21,
  expected: Object.fromEntries(Array.from({ length: 22 }, (_, n) => [n, 0.5])),
}));

/** The honest engine: each move's score a hash of the position and the move. */
const truth = (fen: string, m: string) => 0.3 + 0.4 * hash(fen + m);
const honest: EngineLike = {
  topMoves: async (fen, n) =>
    legalMoves(fen)
      .map((move) => ({ move, expected: truth(fen, move) }))
      .sort((a, b) => b.expected - a.expected)
      .slice(0, n),
  scoreMoves: async (fen, moves) => [...new Set(moves)].sort().map((move) => ({ move, expected: truth(fen, move) })),
  scoreMovesAt: async (fen, moves) => [...new Set(moves)].sort().map((move) => ({ move, expected: truth(fen, move) })),
};
/** The engine server: the truth, with a little noise (a deeper search never matches a phone's exactly). */
const deep = (fen: string, moves: readonly string[]): MoveScore[] => moves.map((move) => ({ move, expected: Math.min(1, truth(fen, move) + 0.01 * (hash("d" + move) - 0.5)) }));
/** A cheater: its own pick (it knows it) scored as good as the best. */
function cheat(own: string | undefined): (job: JudgeJob, r: JudgeReport) => JudgeReport {
  return (job, r) => {
    const best = Math.max(...r.top.map((m) => m.expected));
    const lift = (list: MoveScore[]) => list.map((m) => (m.move === own ? { ...m, expected: best } : m));
    return { ...r, top: lift(r.top), extra: lift(r.extra), ...(r.deep ? { deep: lift(r.deep) } : {}) };
  };
}

type Msg = ServerMessage;

function setup(opts: { judges?: Partial<JudgeConfig>; server?: boolean; settings?: Partial<Settings> } = {}) {
  let now = 1_000_000;
  const inbox = new Map<string, Msg[]>();
  // (The engine server on a clock: the container's one queue, a request's 12 s from when it's sent; engine-fake.ts.)
  const server = clockedAsks(() => now, (t) => advance(Math.max(0, t - now)));
  const serverAsks = server.asks;
  // (The devices' re-checks when the engine server can't make them: honest, answered as soon as the test's step is over.)
  const rechecks = deviceRechecks(truth);
  const make = (seed: number) =>
    new LobbyCore(
      newLobbyRecord("JUDGE", now),
      {
        now: () => now,
        send: (id, msg) => void (rechecks.caught(id, msg) || inbox.set(id, [...(inbox.get(id) ?? []), { ...msg, now } as Msg])),
        judges: { ...JUDGES, ...opts.judges },
        judgeRng: mulberry32(3),
        serverEngine: !!opts.server,
        serverScore: server.ask,
      },
      library,
      mulberry32(seed),
      // Crowd 50 v 50: one board; the team to move picks (bots fill the seats), and every device judges.
      { ...DEFAULT_SETTINGS, ...modeSettings("crowd", { augments: false }), stageRounds: [], roundsPerStage: 1, firstStageRounds: 1, boardIntroSeconds: 0, ...opts.settings },
    );
  let core = make(7);
  const take = (id: string, t: Msg["t"]) => {
    const all = inbox.get(id) ?? [];
    inbox.set(id, all.filter((m) => m.t !== t));
    return all.filter((m) => m.t === t);
  };
  const last = <T extends Msg["t"]>(id: string, t: T) => [...(inbox.get(id) ?? [])].reverse().find((m) => m.t === t) as Extract<Msg, { t: T }> | undefined;
  const advance = (ms: number) => {
    now += ms;
    while (core.nextAlarm && core.nextAlarm <= now) core.alarm();
  };
  /** A device answers its judge jobs (honestly unless `lie` changes the report). */
  const answer = async (id: string, lie?: (job: JudgeJob, r: JudgeReport) => JudgeReport) => {
    const jobs = (take(id, "judge") as Extract<Msg, { t: "judge" }>[]).flatMap((m) => m.jobs.map((job) => ({ job, key: m.key })));
    for (const { job, key } of jobs) {
      const r = await runJudgeJob(honest, job);
      core.message(id, { t: "judged", key, id: job.id, report: lie ? lie(job, r) : r });
    }
    flush();
    return jobs.length;
  };
  /**
   * A device answers its jobs as today's app does: the quick part, then (if the job carries one) its re-check.
   * `deepLie` changes the re-check; `noDeep` never sends it.
   */
  const answerSplit = async (id: string, opts: { deepLie?: (d: MoveScore[]) => MoveScore[]; noDeep?: boolean } = {}) => {
    const jobs = (take(id, "judge") as Extract<Msg, { t: "judge" }>[]).flatMap((m) => m.jobs.map((job) => ({ job, key: m.key })));
    for (const { job, key } of jobs) {
      const quick = await runQuickJob(honest, job);
      core.message(id, { t: "judged", key, id: job.id, report: quick });
      const deep = opts.noDeep ? null : await deepCheck(honest, job, quick);
      if (deep) core.message(id, { t: "judgedDeep", key, id: job.id, deep: opts.deepLie ? opts.deepLie(deep) : deep });
    }
    flush();
    return jobs.map((j) => j.job);
  };
  /** The engine server answers what it was asked (null: it's down), through the shared fake (engine-fake.ts: the container's rule). */
  const serve = (down = false) => {
    serveAll(core, serverAsks, (fen, move) => deep(fen, [move])[0]!.expected, down ? "none" : "honest", server.clock);
    flush();
  };
  const flush = () => rechecks.flush(core);
  /**
   * n people join (each reporting its speed unless `old`), the match starts, the first round begins. The tests want
   * every person picking in the same rounds, so the lobby's seed is one that puts them all on White (the first to
   * move): searched for here, a new lobby each try.
   */
  const begin = (n: number, nps: number[] = [], old: number[] = [], computers: number[] = [0], residents: number[] = []) => {
    for (let seed = 1; ; seed++) {
      core = make(seed);
      inbox.clear();
      serverAsks.length = 0;
      for (let i = 0; i < n; i++) {
        core.connect(undefined, `P${i + 1}`, computers.includes(i) ? "computer" : "phone", false, null, undefined, undefined, null, null, false, {}, false, residents.includes(i));
        if (!old.includes(i)) core.message(`p${i + 1}`, { t: "speed", nps: nps[i] ?? 400_000 });
      }
      core.message("p1", { t: "start" });
      for (let i = 0; i < 40 && core.record.phase !== "play"; i++) advance(1000);
      expect(core.record.phase).toBe("play");
      if (core.save().runner!.state.players.every((p) => p.isBot || p.colour === "w")) return;
      expect(seed, `no lobby seed up to ${seed} puts all ${n} people on White`).toBeLessThan(2000);
    }
  };
  /**
   * On to the people's next turn (White's; false if the match ends first). Black's moves are the bots' (the people
   * watch): the devices judge those too, honestly, or the host scores them.
   */
  const nextTurn = async () => {
    const key = core.record.round?.key;
    for (let i = 0; i < 400 && core.record.phase !== "results"; i++) {
      const fen = core.record.phase === "play" && core.record.round?.key !== key ? last("p1", "round")?.board?.fen : undefined;
      if (fen && fen.split(" ")[1] === "w") return true;
      for (const id of core.record.humans.map((h) => h.id)) await answer(id);
      serve();
      const host = core.record.hostId;
      const req = host ? last(host, "scoreRequest") : undefined;
      if (host && req && core.record.scoreRequest?.key === req.key) {
        const boards = req.jobs.map((j) => {
          const exp = Object.fromEntries(legalMoves(j.fen).map((m) => [m, truth(j.fen, m)]));
          const best = Object.keys(exp).reduce((a, b) => (exp[b]! > exp[a]! ? b : a));
          return { boardId: j.boardId, bestMove: best, bestExpected: exp[best]!, expectedAfter: exp, botPicks: Object.fromEntries(j.bots.map((b) => [b.id, best])), botThinkMs: {} };
        });
        core.message(host, { t: "scores", key: req.key, boards });
      }
      advance(500);
    }
    expect(core.record.phase).toBe("results");
    return false;
  };
  /** Everyone picks: the first legal move unless told otherwise. */
  const pickAll = (n: number, moves: Record<string, string> = {}) => {
    for (let i = 1; i <= n; i++) {
      const id = `p${i}`;
      const r = last(id, "round");
      if (!r?.board || r.watching) continue;
      core.message(id, { t: "pick", key: r.key, move: moves[id] ?? legalMoves(r.board.fen)[0]! });
    }
  };
  const judgesOf = () => Object.values(core.record.judges?.tasks ?? {})[0]?.judges ?? [];
  return { get core() { return core; }, take, last, advance, answer, answerSplit, serve, begin, nextTurn, pickAll, judgesOf, serverAsks, rechecks: rechecks.asks, flush, inbox, get now() { return now; } };
}

describe("many judges: the lobby", () => {
  it("helpers: draws favor fast devices, never repeat, spread the load; the cut bubble; stable seeds", () => {
    const rng = mulberry32(1);
    const devices = [{ id: "pc", nps: 1_500_000 }, { id: "phone", nps: 250_000 }, { id: "old", nps: 120_000 }];
    const counts: Record<string, number> = { pc: 0, phone: 0, old: 0 };
    for (let i = 0; i < 2000; i++) {
      const two = drawJudges(rng, devices, 2, JUDGES);
      expect(new Set(two).size).toBe(2);
      for (const j of two) counts[j]!++;
    }
    expect(counts.pc).toBeGreaterThan(counts.phone!);
    expect(counts.phone).toBeGreaterThan(counts.old!);
    const plan = assignJudges(rng, Array.from({ length: 8 }, (_, i) => ({ boardId: i, cost: 8 })), devices, 2, JUDGES);
    expect([...plan.values()].every((j) => j.length === 2)).toBe(true);
    const per = [...plan.values()].flat().reduce<Record<string, number>>((a, j) => ({ ...a, [j]: (a[j] ?? 0) + 1 }), {});
    expect(Object.keys(per)).toHaveLength(3);
    const st = [10, 8, 6, 5, 4, -20].map((points, i) => ({ id: `x${i}`, points, out: false }));
    expect([...cutBubble(st, 3, 1)].sort()).toEqual(["x2", "x3"]);
    expect(cutBubble(st, 0, 5).size).toBe(0);
    expect(seedFor("1-1-5", 0)).toBe(seedFor("1-1-5", 0));
    expect(seedFor("1-1-5", 0)).not.toBe(seedFor("1-1-6", 0));
  });

  it("two honest judges agree: their numbers are used, nobody else is asked, and the host isn't sent the old score request", async () => {
    const L = setup();
    L.begin(3, [1_000_000, 300_000, 300_000]);
    // The round's judges were drawn as it started, and told to search the board while players think.
    const plan = L.core.record.judges!.plan!;
    const planned = Object.values(plan.byBoard)[0]!;
    expect(planned).toHaveLength(2);
    for (const id of planned) expect(L.last(id, "prefetch")?.plan?.seed).toBeTypeOf("number");
    L.pickAll(3);
    expect(L.core.record.phase).toBe("scoring");
    expect(L.last("p1", "scoreRequest")).toBeUndefined();
    expect(L.judgesOf()).toEqual(planned);
    // The job names nobody.
    const job = L.last(planned[0]!, "judge")!.jobs[0]!;
    expect(JSON.stringify(job)).not.toMatch(/"p\d"/);
    expect(job.picks).toHaveLength(3);
    for (const id of planned) await L.answer(id);
    expect(L.core.record.phase).toBe("reveal");
    const rev = L.last("p3", "reveal")!;
    expect(rev.judged).toBe(true);
    for (const [m, e] of Object.entries(rev.expectedAfter)) expect(e).toBeCloseTo(truth(job.fen, m), 9);
    expect(L.core.record.judges!.stats).toMatchObject({ jobs: 1, agreed: 1, disagreed: 0, serverVerdict: 0, strikes: 0 });
    expect(L.serverAsks).toHaveLength(0);
  });

  it("a cheater on one of two judges never changes the result: the server's verdict (or two of three devices, if sooner) decides, and the cheater is struck, then benched", async () => {
    const L = setup({ server: true, settings: { firstStageRounds: 12 } });
    // (All computers: so p1 is paired with judges that answer as fast, and the match lasts the rounds the test needs.)
    L.begin(3, [1_000_000, 900_000, 800_000], [], [0, 1, 2]);
    let rounds = 0;
    for (let i = 0; i < 8 && L.core.record.judges!.devices.p1!.strikes < 2; i++) {
      if (i > 0 && !(await L.nextTurn())) break;
      const r = L.last("p1", "round")!;
      if (!r.board) break; // p1 is out
      const fen = r.board.fen;
      // p1 (the fastest, so often a judge) picks a middling move and scores it as the best.
      const ranked = legalMoves(fen).sort((a, b) => truth(fen, b) - truth(fen, a));
      const mine = ranked[4]!;
      L.pickAll(3, { p1: mine });
      const judges = L.judgesOf();
      for (const id of judges) await L.answer(id, id === "p1" ? cheat(mine) : undefined);
      L.serve();
      // Any second opinion (the third device) answers honestly; then the server's re-check or verdict.
      for (const id of ["p1", "p2", "p3"].filter((x) => !judges.includes(x))) await L.answer(id);
      L.serve();
      expect(L.core.record.phase).toBe("reveal");
      const rev = L.last("p2", "reveal")!;
      const p1 = rev.picks.find((p) => p.playerId === "p1")!;
      // Never the cheater's number: p1's pick keeps its true loss (to within the server's noise).
      const best = Math.max(...Object.values(rev.expectedAfter));
      expect(p1.loss!).toBeGreaterThan(1);
      expect(Math.abs(p1.loss! - (best - truth(fen, mine)) * 100)).toBeLessThan(1.5);
      rounds++;
    }
    const stats = L.core.record.judges!.stats;
    expect(rounds).toBeGreaterThanOrEqual(2);
    expect(L.core.record.judges!.devices.p1!.strikes).toBe(2);
    expect(stats.benched).toBe(1);
    expect(stats.disagreed).toBe(stats.serverVerdict);
    expect(L.core.record.judges!.devices.p2!.strikes + L.core.record.judges!.devices.p3!.strikes).toBe(0);
  });

  it("with only two devices and no engine server, a disagreement falls back to the more trusted judge, and the round goes on", async () => {
    const L = setup({ server: false });
    L.begin(2, [1_000_000, 300_000]);
    L.pickAll(2);
    const job = L.last("p1", "judge")!.jobs[0]!;
    expect(job.recheck).toBeUndefined(); // (its close calls are re-checked once it is settled: device-recheck.test.ts)
    await L.answer("p1");
    await L.answer("p2", cheat(job.picks[0]));
    expect(L.core.record.phase).toBe("reveal");
    expect(L.core.record.judges!.stats).toMatchObject({ disagreed: 1, fallback: 1, serverVerdict: 0 });
  });

  it("with no engine server, a disagreement waits for a third device: two of three decide, and the odd one out is struck", async () => {
    const L = setup({ server: false });
    L.begin(3);
    L.pickAll(3);
    const [liar, honestOne] = L.judgesOf() as [string, string];
    const job = L.last(liar, "judge")!.jobs[0]!;
    const worst = [...job.picks].sort((x, y) => truth(job.fen, x) - truth(job.fen, y))[0]!;
    await L.answer(liar, cheat(worst));
    await L.answer(honestOne);
    expect(L.core.record.phase).toBe("scoring");
    const third = ["p1", "p2", "p3"].find((x) => x !== liar && x !== honestOne)!;
    await L.answer(third);
    expect(L.core.record.phase).toBe("reveal");
    expect(L.core.record.judges!.stats).toMatchObject({ disagreed: 1, majority: 1, fallback: 0 });
    expect(L.core.record.judges!.devices[liar]!.strikes).toBe(1);
    const rev = L.last(third, "reveal")!;
    expect(rev.expectedAfter[worst]).toBeCloseTo(truth(job.fen, worst), 9);
  });

  it("a late judge (the outside review of Dec 3, issue 3): after the grace the first answer goes to the engine server; the late answer can still settle it first; else the server's numbers score it", async () => {
    // (No cut for a while: the people's first picks mustn't put them out before their next turn.)
    const L = setup({ server: true, judges: { graceMs: 300, graceFactor: 0.5 }, settings: { firstStageRounds: 20 } });
    L.begin(4);
    L.pickAll(4);
    const [first, late] = L.judgesOf() as [string, string];
    L.advance(1000);
    await L.answer(first);
    expect(L.core.record.phase).toBe("scoring");
    // Grace: the longer of 300 ms and half the first's time (500 ms).
    L.advance(450);
    expect(L.serverAsks.some((r) => r.id.startsWith("lone:"))).toBe(false);
    L.advance(100);
    // One answer never stands on its own: the engine server is asked, and the round waits.
    expect(L.serverAsks.some((r) => r.id.startsWith("lone:"))).toBe(true);
    expect(L.core.record.phase).toBe("scoring");
    // The late answer comes before the server's: the two agree, and settle it as two answers do.
    expect(await L.answer(late)).toBe(1);
    L.serve(); // (the lone check's answer, now ignored, and any re-check of close calls)
    expect(L.core.record.phase).toBe("reveal");
    expect(L.core.record.judges!.stats).toMatchObject({ serverLone: 1, agreed: 1, single: 0, serverVerdict: 0 });
    expect(L.core.record.unvouched).toBeUndefined();
    // The people's next turn: the late judge never answers: the engine server's numbers score the job, and nothing rests on one device.
    await L.nextTurn();
    L.pickAll(4);
    const [f2, l2] = L.judgesOf() as [string, string];
    const job = L.last(f2, "judge")!.jobs[0]!;
    L.advance(1000);
    await L.answer(f2);
    L.advance(600);
    expect(L.core.record.phase).toBe("scoring");
    L.serve();
    expect(L.core.record.phase).toBe("reveal");
    const rev = L.last(f2, "reveal")!;
    for (const m of job.picks) expect(rev.expectedAfter[m]).toBeCloseTo(deep(job.fen, [m])[0]!.expected, 9);
    expect(L.core.record.judges!.stats).toMatchObject({ serverLone: 2, single: 0 });
    L.core.disconnect(l2);
    expect(L.core.record.unvouched).toBeUndefined();
  });

  it("a late judge with no engine server: it keeps its whole window to match, and an answer never matched counts only for its own round (the review of #1194, M1)", async () => {
    const L = setup({ server: false, judges: { graceMs: 300, graceFactor: 0.5 } });
    L.begin(3);
    L.pickAll(3);
    const [first, late] = L.judgesOf() as [string, string];
    L.advance(1000);
    await L.answer(first);
    // Far past the grace: with nothing to check the first answer alone, the job waits for its partner.
    L.advance(6000);
    expect(L.core.record.phase).toBe("scoring");
    expect(await L.answer(late)).toBe(1);
    expect(L.core.record.phase).toBe("reveal");
    expect(L.core.record.judges!.stats).toMatchObject({ agreed: 1, single: 0, serverLone: 0 });
    expect(L.core.record.unvouched).toBeUndefined();
    const picks = () => Object.values(L.core.record.fair ?? {}).reduce((n, list) => n + list.length, 0);
    const recorded = picks();
    expect(recorded).toBeGreaterThan(0);
    // The people's next turn: a judge never answers. Only once its window is over is the other's answer used alone; that board's
    // picks build no fair-play case this round, and the match is as vouched as before.
    await L.nextTurn();
    const before = picks();
    L.pickAll(3);
    const [f2] = L.judgesOf() as [string, string];
    L.advance(1000);
    await L.answer(f2);
    L.advance(12_000);
    expect(L.core.record.phase).toBe("scoring");
    L.advance(3000);
    L.flush();
    expect(L.core.record.phase).toBe("reveal");
    expect(L.core.record.judges!.stats).toMatchObject({ single: 1 });
    expect(L.core.record.unvouched).toBeUndefined();
    expect(picks()).toBe(before);
  });

  it("the lobby measures each device's speed from its own answer times, never its claim (the review of #1194, S2)", async () => {
    const L = setup({ server: false });
    // (p1 claims the top speed; it buys nothing.)
    L.begin(3, [3_000_000, 300_000, 300_000]);
    L.pickAll(3);
    const [a, b] = L.judgesOf() as [string, string];
    L.advance(700);
    await L.answer(a);
    L.advance(500);
    await L.answer(b);
    const devices = L.core.record.judges!.devices;
    expect(devices[a]!.ms).toEqual([700]);
    expect(devices[b]!.ms).toEqual([1200]);
    // (What the draw reads: JUDGES.jobNodes over the median time.)
    expect(measuredNps(devices[a], JUDGES)).toBe(Math.round((JUDGES.jobNodes * 1000) / 700));
    expect(measuredNps(devices[b], JUDGES)).toBeLessThan(measuredNps(devices[a], JUDGES));
  });

  it("the lobby keeps last round's pair apart: never the same two judges two rounds running while a third can judge (the review of #1194, S2)", async () => {
    const L = setup({ server: false });
    L.begin(3);
    const pairs: string[] = [];
    for (let round = 0; round < 10 && L.core.record.phase !== "results"; round++) {
      for (let i = 0; i < 200 && L.core.record.phase !== "scoring"; i++) {
        L.pickAll(3);
        L.advance(250);
      }
      const [x, y] = [...L.judgesOf()].sort() as [string, string];
      pairs.push(`${x}|${y}`);
      // (Who judged beside whom, kept for the next round's draw.)
      expect(L.core.record.judges!.partners).toEqual({ [x]: [y], [y]: [x] });
      for (const id of ["p1", "p2", "p3"]) await L.answer(id);
      L.serve();
    }
    expect(pairs.length).toBeGreaterThanOrEqual(6);
    for (let i = 1; i < pairs.length; i++) expect(pairs[i], `round ${i + 1} drew round ${i}'s pair again`).not.toBe(pairs[i - 1]);
  });

  it("the engine server refusing a lone check at once (the day's checks spent): the partner's answer a moment late still settles the job (the review of #1194, M1)", async () => {
    const L = setup({ server: true });
    L.begin(3);
    L.pickAll(3);
    const [first, late] = L.judgesOf() as [string, string];
    await L.answer(first);
    L.advance(JUDGES.graceMs + 50);
    // (On the audits' slice of the day's searches, as an audit: engine.ts checksCap.)
    expect(L.serverAsks.map((r) => [r.id.split(":")[0], r.audit])).toEqual([["lone", true]]);
    L.serve(true);
    L.advance(300);
    expect(L.core.record.phase).toBe("scoring");
    await L.answer(late);
    L.serve();
    expect(L.core.record.phase).toBe("reveal");
    expect(L.core.record.judges!.stats).toMatchObject({ serverLone: 1, agreed: 1, single: 0, serverFailed: 1 });
    expect(L.core.record.unvouched).toBeUndefined();
  });

  it("a cheater whose honest partner was late: its lie never scores the job (the outside review's issue 3), and it's caught when the late answer comes", async () => {
    const L = setup({ server: true });
    L.begin(3);
    L.pickAll(3);
    const [liar, honestOne] = L.judgesOf() as [string, string];
    const job = L.last(liar, "judge")!.jobs[0]!;
    // The liar lifts the worst pick to the best, answering at once.
    const worst = [...job.picks].sort((x, y) => truth(job.fen, x) - truth(job.fen, y))[0]!;
    await L.answer(liar, cheat(worst));
    L.advance(5000);
    L.serve(); // (the engine server scores it from the one answer)
    expect(L.core.record.phase).not.toBe("scoring");
    const rev = L.last(liar, "reveal")!;
    // The server's number for the worst pick, never the liar's (its true loss stands).
    expect(rev.expectedAfter[worst]).toBeCloseTo(deep(job.fen, [worst])[0]!.expected, 9);
    await L.answer(honestOne);
    expect(L.core.record.judges!.stats.lateDisagreed).toBe(1);
    // The third device's second opinion, and the server, settle the blame.
    for (const id of ["p1", "p2", "p3"]) await L.answer(id);
    L.serve();
    expect(L.core.record.judges!.devices[liar]!.strikes).toBeGreaterThanOrEqual(1);
    expect(L.core.record.judges!.devices[honestOne]!.strikes).toBe(0);
    // Each strike goes on the account's record with the match's results: kept here with why.
    expect(L.core.record.judges!.devices[liar]!.why?.length).toBe(L.core.record.judges!.devices[liar]!.strikes);
  });

  it("a device with a strike is never trusted alone: the job waits for its partner; a benched host stops hosting", async () => {
    const L = setup({ server: false });
    L.begin(3);
    L.pickAll(3);
    const [a, b] = L.judgesOf() as [string, string];
    L.core.record.judges!.devices[a]!.strikes = 1;
    await L.answer(a);
    L.advance(3000);
    expect(L.core.record.phase).toBe("scoring");
    await L.answer(b);
    expect(L.core.record.phase).toBe("reveal");
    expect(L.core.record.judges!.stats.agreed).toBe(1);
    // Benched devices: the host's work goes to someone else.
    for (const id of ["p1", "p2"]) L.core.record.judges!.devices[id]!.strikes = 2;
    await L.nextTurn();
    L.pickAll(3);
    expect(L.last("p3", "scoreRequest")!.key).toBe(L.core.record.scoreRequest!.key);
  });

  it("a judge that drops before answering is replaced; one whose answer doesn't hold together is struck and replaced", async () => {
    const L = setup();
    L.begin(4);
    L.pickAll(4);
    const [a, b] = L.judgesOf() as [string, string];
    L.core.disconnect(a);
    const now = L.judgesOf();
    expect(now).not.toContain(a);
    expect(now).toHaveLength(2);
    const fresh = now.find((x) => x !== b)!;
    await L.answer(b, (_job, r) => ({ ...r, top: [] }));
    expect(L.core.record.judges!.devices[b]!.strikes).toBe(1);
    expect(L.core.record.phase).toBe("scoring");
    for (const id of L.judgesOf()) await L.answer(id);
    expect(L.core.record.phase).toBe("reveal");
    expect(L.judgesOf()).toEqual([]);
    expect(fresh).toBeTruthy();
    expect(L.core.record.judges!.stats.replaced).toBeGreaterThanOrEqual(2);
  });

  it("one device that can judge (or an old app that never reported its speed): the host scores as before", () => {
    const L = setup();
    L.begin(2, [], [1]);
    L.pickAll(2);
    expect(L.last("p1", "scoreRequest")).toBeTruthy();
    expect(L.last("p1", "judge")).toBeUndefined();
    const solo = setup();
    solo.begin(1);
    solo.pickAll(1);
    expect(solo.last("p1", "scoreRequest")).toBeTruthy();
  });

  it("the switch: judges off, the host scores", () => {
    const L = setup({ judges: { on: false } });
    L.begin(3);
    L.pickAll(3);
    expect(L.last("p1", "scoreRequest")).toBeTruthy();
    expect(L.core.record.judges?.tasks).toBeUndefined();
  });

  it("the host can't slip its own scores in while judges are at work", async () => {
    const L = setup();
    L.begin(3);
    L.pickAll(3);
    const key = L.core.record.round!.key;
    L.core.message("p1", { t: "scores", key, boards: [{ boardId: 0, bestMove: "a2a3", bestExpected: 0.5, expectedAfter: {}, botPicks: {}, botThinkMs: {} }] });
    expect(L.core.record.phase).toBe("scoring");
    for (const id of L.judgesOf()) await L.answer(id);
    expect(L.core.record.phase).toBe("reveal");
  });

  it("a Crowd bot plan that doesn't follow from the seed earns its sender a strike", async () => {
    const L = setup();
    L.begin(3);
    const prefetch = Object.values(L.core.record.judges!.plan!.byBoard)[0]!;
    const sender = prefetch[0]!;
    const plan = L.last(sender, "prefetch")!.plan!;
    const r = L.last(sender, "round")!;
    const wrong = Object.fromEntries(plan.bots.map((b) => [b.id, legalMoves(r.board!.fen).at(-1)!]));
    L.core.message(sender, { t: "botPlan", key: plan.key, picks: wrong, powerUps: [] });
    L.pickAll(3);
    for (const id of L.judgesOf()) await L.answer(id);
    expect(L.core.record.phase).toBe("reveal");
    expect(L.core.record.judges!.devices[sender]!.strikes).toBe(plan.bots.length ? 1 : 0);
  });

  it("judgedBoard on a report from the honest stand-in holds together (sanity for the fakes above)", async () => {
    const j: JudgeJob = { id: "x", fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", picks: ["e2e4"], bots: [{ skill: 4, powerUps: 0 }], seed: 1, rules: { botCandidateMoves: 8, botRandomMoveChance: 0.02, botPowerUpLoss: 15 } };
    expect(judgedBoard(j, await runJudgeJob(honest, j))).toBeTruthy();
  });
});

describe("deep checks on players' computers (the switch on)", () => {
  const on = { deepOnDevices: true };
  /** A deep search that never matches a phone's exactly (as two different devices' re-checks would if one lied). */
  const off = (d: MoveScore[]) => d.map((m, i) => (i === d.length - 1 ? { ...m, expected: Math.max(0, m.expected - 0.2) } : m));

  it("two capable computers judge and re-check the close calls themselves: no engine server at all", async () => {
    const L = setup({ server: true, judges: on });
    L.begin(4, [1_000_000, 900_000, 300_000, 300_000], [], [0, 1]);
    L.pickAll(4, { p3: legalMoves(L.last("p3", "round")!.board!.fen)[5]!, p4: legalMoves(L.last("p4", "round")!.board!.fen)[9]! });
    expect([...L.judgesOf()].sort()).toEqual(["p1", "p2"]);
    const job = L.last("p1", "judge")!.jobs[0]!;
    // The depth both fit in 3 s with headroom: the slower does 900k x 0.85 x 3 = 2.3M, so the server's 2M.
    expect(job.recheck?.recheckNodes).toBe(2_000_000);
    for (const id of ["p1", "p2"]) await L.answerSplit(id);
    expect(L.core.record.phase).toBe("reveal");
    expect(L.serverAsks).toHaveLength(0);
    const st = L.core.record.judges!.stats;
    expect(st.deepJobs).toBe(1);
    expect(st.serverRecheck).toBe(0);
    if (st.deepAgreed) expect(L.last("p3", "reveal")!.judged).toBe(true);
  });

  it("the node count follows the slower computer: 500k nodes/s fits 1.2M in the window", () => {
    const L = setup({ server: true, judges: on });
    L.begin(3, [500_000, 2_000_000, 300_000], [], [0, 1]);
    L.pickAll(3);
    expect(L.last("p1", "judge")!.jobs[0]!.recheck?.recheckNodes).toBe(1_200_000);
  });

  it("phones never re-check, however fast; with one capable computer the engine server re-checks as before", async () => {
    const L = setup({ server: true, judges: on });
    L.begin(3, [1_000_000, 3_000_000, 3_000_000], [], [0]);
    L.pickAll(3);
    const job = L.last(L.judgesOf()[0]!, "judge")!.jobs[0]!;
    expect(job.recheck).toBeUndefined();
    expect(L.core.record.judges!.stats.deepJobs).toBe(0);
  });

  it("re-checks that disagree: the engine server re-checks, and the device further from it is struck", async () => {
    const L = setup({ server: true, judges: on });
    L.begin(4, [1_000_000, 1_000_000, 300_000, 300_000], [], [0, 1]);
    // Picks that are close calls, so there's something to re-check.
    const fen = L.last("p1", "round")!.board!.fen;
    const ranked = legalMoves(fen).sort((a, b) => truth(fen, b) - truth(fen, a));
    L.pickAll(4, { p1: ranked[3]!, p2: ranked[4]!, p3: ranked[5]!, p4: ranked[6]! });
    await L.answerSplit("p1");
    await L.answerSplit("p2", { deepLie: off });
    const st = L.core.record.judges!.stats;
    if (!st.deepJobs || L.core.record.phase === "reveal") return; // (nothing to re-check in this position)
    expect(st.deepDisagreed).toBe(1);
    expect(L.serverAsks.map((r) => r.id)).toEqual([expect.stringMatching(/^recheck:/)]);
    L.serve();
    expect(L.core.record.phase).toBe("reveal");
  });

  it("re-checks that don't come in time: the engine server re-checks", async () => {
    const L = setup({ server: true, judges: on });
    L.begin(4, [1_000_000, 1_000_000, 300_000, 300_000], [], [0, 1]);
    const fen = L.last("p1", "round")!.board!.fen;
    const ranked = legalMoves(fen).sort((a, b) => truth(fen, b) - truth(fen, a));
    L.pickAll(4, { p1: ranked[3]!, p2: ranked[4]!, p3: ranked[5]!, p4: ranked[6]! });
    await L.answerSplit("p1");
    await L.answerSplit("p2", { noDeep: true });
    if (L.core.record.phase === "reveal") return; // (nothing to re-check)
    expect(L.serverAsks).toHaveLength(0);
    L.advance(JUDGES.deepWaitMs + 10);
    expect(L.core.record.judges!.stats.deepLate).toBe(1);
    expect(L.serverAsks.map((r) => r.id)).toEqual([expect.stringMatching(/^recheck:/)]);
    L.serve();
    expect(L.core.record.phase).toBe("reveal");
  });

  it("a knocked-out player's device keeps judging (and re-checking) while its page is open", async () => {
    const L = setup({ server: true, judges: on, settings: { firstStageRounds: 20 } });
    L.begin(3, [1_000_000, 1_000_000, 1_000_000], [], [0, 1, 2]);
    // p3 is out of the match (its page stays open, watching).
    const runner = (L.core as unknown as { runner: { state: { players: { id: string; alive: boolean }[] } } }).runner;
    runner.state.players.find((p) => p.id === "p3")!.alive = false;
    let judged = false;
    let lastKey = "";
    for (let round = 0; round < 12 && !judged; round++) {
      for (let i = 0; i < 120 && !(L.core.record.phase === "play" && L.core.record.round?.key !== lastKey); i++) L.advance(250);
      lastKey = L.core.record.round!.key;
      L.pickAll(3);
      if (round > 0) {
        // (Out, never in the round: no board to play. Since the 50 v 50 rework's Spectate (C3) a cut player watches the board as the
        // team not picking does: `watching`.)
        const r = L.last("p3", "round");
        expect(r?.board == null || r?.watching === true).toBe(true);
        expect(r?.alive).toBe(false);
        judged = L.judgesOf().includes("p3");
      }
      for (const id of L.judgesOf()) await L.answerSplit(id);
      L.serve();
    }
    expect(judged).toBe(true);
  });

  it("a disagreement with three capable devices: two of three settle score and strike before the server's verdict comes (asked at once, so never slower)", async () => {
    const L = setup({ server: true });
    L.begin(4, [1_000_000, 1_000_000, 1_000_000, 300_000], [], [0, 1, 2]);
    L.pickAll(4);
    const [liar, honestOne] = L.judgesOf() as [string, string];
    const job = L.last(liar, "judge")!.jobs[0]!;
    const worst = [...job.picks].sort((x, y) => truth(job.fen, x) - truth(job.fen, y))[0]!;
    await L.answer(liar, cheat(worst));
    await L.answer(honestOne);
    expect(L.core.record.phase).toBe("scoring");
    const third = ["p1", "p2", "p3"].find((x) => x !== liar && x !== honestOne)!;
    await L.answerSplit(third);
    L.serve();
    expect(L.core.record.phase).toBe("reveal");
    expect(L.core.record.judges!.stats).toMatchObject({ majority: 1, serverVerdict: 1 });
    expect(L.core.record.judges!.devices[liar]!.strikes).toBe(1);
    expect(L.last(third, "reveal")!.expectedAfter[worst]).toBeLessThan(truth(job.fen, worst) + 0.02);
  });

  it("two humans left, both judging their own picks: an honest pair agrees", async () => {
    const L = setup({ server: false });
    L.begin(2, [1_000_000, 300_000]);
    L.pickAll(2);
    expect([...L.judgesOf()].sort()).toEqual(["p1", "p2"]);
    for (const id of ["p1", "p2"]) await L.answerSplit(id);
    expect(L.core.record.phase).toBe("reveal");
    expect(L.core.record.judges!.stats.agreed).toBe(1);
  });
});

describe("the best move is the highest-scored pick (docs/decisions/2026-10-16-the-best-move-is-the-highest-scored.md)", () => {
  const ranked = (fen: string) => legalMoves(fen).sort((a, b) => truth(fen, b) - truth(fen, a));
  /**
   * The honest engine, except that its second search (a pick outside the top moves, searched with more of the budget)
   * scores the position's worst move 6 points above its best. Its deep search says what each move is really worth.
   */
  const inflated: EngineLike = {
    ...honest,
    scoreMoves: async (fen, moves) => [...new Set(moves)].sort().map((move) => ({ move, expected: move === ranked(fen).at(-1) ? truth(fen, ranked(fen)[0]!) + 0.06 : truth(fen, move) })),
  };
  /** A device answers its jobs with that engine (two such devices agree exactly). */
  const answerWith = async (L: ReturnType<typeof setup>, id: string, engine: EngineLike) => {
    const jobs = (L.take(id, "judge") as Extract<Msg, { t: "judge" }>[]).flatMap((m) => m.jobs.map((job) => ({ job, key: m.key })));
    for (const { job, key } of jobs) L.core.message(id, { t: "judged", key, id: job.id, report: await runJudgeJob(engine, job) });
    L.flush();
  };
  /** The reveal never charges a pick of the best move, and no pick scores above it. */
  const consistent = (rev: Extract<Msg, { t: "reveal" }>) => {
    const best = rev.expectedAfter[rev.bestMove!]!;
    for (const p of rev.picks) {
      if (!p.move) continue;
      if (p.move === rev.bestMove) expect(p.loss).toBe(0);
      expect(rev.expectedAfter[p.move]!).toBeLessThanOrEqual(best);
    }
  };
  /** Three people on White: p1 and p3 pick the best move, p2 the worst (which the second search scores above it). */
  const start = (L: ReturnType<typeof setup>, residents: number[] = []) => {
    L.begin(3, [1_000_000, 900_000, 300_000], [], [0], residents);
    const fen = L.last("p1", "round")!.board!.fen;
    const [first, worst] = [ranked(fen)[0]!, ranked(fen).at(-1)!];
    L.pickAll(3, { p1: first, p2: worst, p3: first });
    return { fen, first, worst };
  };

  it("two judges agree; the engine server re-checks the pick above the first line with it (the anchor); unanswered, two devices do; and with no answer from them either, the pick above it is the best", async () => {
    const L = setup({ server: true });
    const { first, worst } = start(L);
    for (const id of L.judgesOf()) await answerWith(L, id, inflated);
    expect(L.core.record.judges!.stats).toMatchObject({ agreed: 1, disagreed: 0 });
    // The first line loses 6 points to it: a close call, so the pick above it is searched again with the first line.
    expect(L.serverAsks).toHaveLength(1);
    expect(L.serverAsks[0]!.moves[0]).toBe(first);
    expect(L.serverAsks[0]!.moves).toContain(worst);
    // The server can't answer: two devices are asked for the same search. They don't either: the judges' numbers stand, the pick above
    // the first line the best.
    const moves = [...L.serverAsks[0]!.moves];
    L.core.serverScored(L.serverAsks.splice(0)[0]!.id, null);
    expect(L.rechecks.map((a) => a.job.again)).toEqual([moves, moves]);
    L.advance(JUDGES.deepWaitMs + JUDGES.refereeWaitMs);
    expect(L.core.record.phase).toBe("reveal");
    const rev = L.last("p1", "reveal")!;
    expect(rev.bestMove).toBe(worst);
    expect(rev.picks.find((p) => p.playerId === "p1")!.loss).toBeCloseTo(6, 9);
    consistent(rev);
  });

  it("residents alone (residents.ts): the engine server is never asked; a real person in the match, connected or away, turns it back on", async () => {
    for (const people of [[], ["p3"], ["p3 away"]]) {
      const L = setup({ server: true });
      const { first, worst } = start(L, people.length ? [0, 1] : [0, 1, 2]);
      expect(L.core.record.humans.map((h) => !!h.resident)).toEqual([true, true, !people.length]);
      // (A real person's phone locked as the round is judged (the review's M1): still in the match, so still checked.)
      if (people.includes("p3 away")) L.core.disconnect("p3");
      for (const id of L.judgesOf()) await answerWith(L, id, inflated);
      // (With a person here, the close call goes to the engine server as ever. Down here, or never asked with residents alone, the devices
      // re-check it themselves: the first line is the best.)
      expect(L.serverAsks, people.join()).toHaveLength(people.length ? 1 : 0);
      if (people.length) L.serve(true);
      expect(L.core.record.phase).toBe("reveal");
      expect(L.last("p1", "reveal")!.bestMove, people.join()).toBe(first);
    }
  });

  it("residents' picks (residents.ts): in a resident's own crowd for fair play, never in a real person's (the review's m4)", async () => {
    const fairOf = async (residents: number[]) => {
      const L = setup({ server: false });
      const { first, worst } = start(L, residents);
      for (const id of L.judgesOf()) await answerWith(L, id, inflated);
      expect(L.core.record.phase).toBe("reveal");
      return { first, worst, row: (id: string) => L.core.fairMoves(id)[0]! };
    };
    const found = (row: FairMove) => (row.loss <= FAIRPLAY.signals.foundLoss ? 1 : 0);
    // Nobody a resident: everyone's crowd is the two others (p1 and p3 picked the first line, p2 the worst).
    const all = await fairOf([]);
    expect(all.row("p1")).toMatchObject({ crowd: 2, crowdFound: found(all.row("p3")) + found(all.row("p2")), picks: { [all.first]: 1, [all.worst]: 1 } });
    // p2 a resident: the real people's crowd leaves its pick out; its own row keeps everyone.
    const one = await fairOf([1]);
    for (const [me, them] of [["p1", "p3"], ["p3", "p1"]] as const) {
      expect(one.row(me)).toMatchObject({ crowd: 1, crowdFound: found(one.row(them)), picks: { [one.first]: 1 } });
      expect(one.row(me).picks).not.toHaveProperty(one.worst);
    }
    expect(one.row("p2")).toMatchObject({ crowd: 2, crowdFound: found(one.row("p1")) + found(one.row("p3")), picks: { [one.first]: 2 } });
  });

  it("the engine server's re-check weighs the first line against it, like for like: the better one is the best", async () => {
    const L = setup({ server: true });
    const { fen, first, worst } = start(L);
    for (const id of L.judgesOf()) await answerWith(L, id, inflated);
    L.serve();
    const rev = L.last("p1", "reveal")!;
    expect(rev.bestMove).toBe(first);
    expect(rev.picks.find((p) => p.playerId === "p1")!.loss).toBe(0);
    // p2's pick is charged what the deep search says it gives away (to within the server's noise).
    expect(Math.abs(rev.picks.find((p) => p.playerId === "p2")!.loss! - (truth(fen, first) - truth(fen, worst)) * 100)).toBeLessThan(1.5);
    consistent(rev);
  });

  it("devices that re-check themselves (no engine server) anchor it the same way and agree", async () => {
    const L = setup({ server: false });
    const { first } = start(L);
    for (const id of L.judgesOf()) await answerWith(L, id, inflated);
    expect(L.core.record.phase).toBe("reveal");
    expect(L.core.record.judges!.stats).toMatchObject({ agreed: 1, disagreed: 0 });
    const rev = L.last("p1", "reveal")!;
    expect(rev.bestMove).toBe(first);
    consistent(rev);
  });

  /** Every strike so far, by device. */
  const strikes = (L: ReturnType<typeof setup>) => Object.fromEntries(Object.entries(L.core.record.judges!.devices).map(([id, d]) => [id, d.strikes]));

  it("an older app and this one, judging together as shipped (engine server up, devices don't re-check): their reports agree, the round resolves, nobody is struck", async () => {
    const L = setup({ server: true });
    start(L);
    const [older, newer] = L.judgesOf() as [string, string];
    // The quick part is the same code in both versions (the top moves, then the picks outside them).
    for (const { job, key } of (L.take(older, "judge") as Extract<Msg, { t: "judge" }>[]).flatMap((m) => m.jobs.map((job) => ({ job, key: m.key })))) {
      expect(job.recheck).toBeUndefined();
      L.core.message(older, { t: "judged", key, id: job.id, report: await runQuickJob(inflated, job) });
    }
    await answerWith(L, newer, inflated);
    expect(L.core.record.judges!.stats).toMatchObject({ agreed: 1, disagreed: 0 });
    L.serve();
    expect(L.core.record.phase).toBe("reveal");
    consistent(L.last("p1", "reveal")!);
    expect(Object.values(strikes(L)).every((n) => n === 0)).toBe(true);
  });

  it("devices that re-check (no engine server): an older app answers one as a whole job, and its re-check counts; one that sends none holds the round no longer than a third device's time, and isn't struck", async () => {
    for (const sends of [true, false]) {
      const L = setup({ server: false });
      const { first } = start(L);
      for (const id of L.judgesOf()) {
        for (const { job, key } of (L.take(id, "judge") as Extract<Msg, { t: "judge" }>[]).flatMap((m) => m.jobs.map((job) => ({ job, key: m.key })))) {
          L.core.message(id, { t: "judged", key, id: job.id, report: await runQuickJob(inflated, job) });
        }
      }
      // Both are asked for the re-check; the older app knows nothing of `again`: it answers the whole job, then its own re-check of it.
      const [older, newer] = L.rechecks.splice(0) as [DeviceAsk, DeviceAsk];
      const { again: _again, ...whole } = older.job;
      const quick = await runQuickJob(inflated, whole);
      L.core.message(older.id, { t: "judged", key: older.key, id: older.job.id, report: quick });
      if (sends) L.core.message(older.id, { t: "judgedDeep", key: older.key, id: older.job.id, deep: (await deepCheck(inflated, whole, quick))! });
      L.core.message(newer.id, { t: "judgedDeep", key: newer.key, id: newer.job.id, deep: (await deepCheck(inflated, newer.job, undefined))! });
      if (!sends) {
        expect(L.core.record.phase).toBe("scoring");
        // (A third device is here to ask, p3 or whoever didn't judge, but it says nothing either.)
        L.advance(JUDGES.deepWaitMs);
        L.rechecks.splice(0);
        L.advance(JUDGES.refereeWaitMs);
        expect(L.core.record.judges!.stats.deepLate).toBe(1);
      } else expect(L.last("p1", "reveal")!.bestMove).toBe(first);
      expect(L.core.record.phase).toBe("reveal");
      consistent(L.last("p1", "reveal")!);
      expect(Object.values(strikes(L)).every((n) => n === 0)).toBe(true);
    }
  });

  it("deep checks on computers with the engine server up: an older app's re-check, without the pick above the first line, is never blamed", async () => {
    const L = setup({ server: true, judges: { deepOnDevices: true } });
    L.begin(4, [1_000_000, 1_000_000, 300_000, 300_000], [], [0, 1]);
    const fen = L.last("p1", "round")!.board!.fen;
    const [first, worst] = [ranked(fen)[0]!, ranked(fen).at(-1)!];
    // p3's pick is a close call of its own, so the older app re-checks something too.
    L.pickAll(4, { p1: first, p2: worst, p3: ranked(fen)[3]!, p4: first });
    expect([...L.judgesOf()].sort()).toEqual(["p1", "p2"]);
    const jobs = (id: string) => (L.take(id, "judge") as Extract<Msg, { t: "judge" }>[]).flatMap((m) => m.jobs.map((job) => ({ job, key: m.key })));
    for (const { job, key } of jobs("p1")) {
      // The older app: its quick part, then its re-check anchored on the first line, without the pick above it.
      const quick = await runQuickJob(inflated, job);
      L.core.message("p1", { t: "judged", key, id: job.id, report: quick });
      const targets = deepTargets(job, quick)!;
      expect(targets.best).toBe(first);
      expect(targets.flagged).toContain(worst);
      const older = targets.flagged.filter((m) => m !== worst);
      expect(older.length).toBeGreaterThan(0);
      L.core.message("p1", { t: "judgedDeep", key, id: job.id, deep: await inflated.scoreMovesAt!(job.fen, [first, ...older], job.recheck!.recheckNodes) });
    }
    for (const { job, key } of jobs("p2")) {
      const quick = await runQuickJob(inflated, job);
      L.core.message("p2", { t: "judged", key, id: job.id, report: quick });
      L.core.message("p2", { t: "judgedDeep", key, id: job.id, deep: (await deepCheck(inflated, job, quick))! });
    }
    // The two re-checks disagree (only one weighed the pick above the first line): the engine server re-checks.
    expect(L.core.record.judges!.stats.deepDisagreed).toBe(1);
    L.serve();
    expect(L.core.record.phase).toBe("reveal");
    expect(L.last("p1", "reveal")!.bestMove).toBe(first);
    expect(strikes(L)).toMatchObject({ p1: 0, p2: 0 });
  });

  it("deep checks on computers: a re-check that leaves out an ordinary close call (not an older app's pattern) is still blamed", async () => {
    const L = setup({ server: true, judges: { deepOnDevices: true } });
    L.begin(4, [1_000_000, 1_000_000, 300_000, 300_000], [], [0, 1]);
    // Close calls, and nothing above the first line (the honest engine).
    const fen = L.last("p1", "round")!.board!.fen;
    L.pickAll(4, { p1: ranked(fen)[3]!, p2: ranked(fen)[4]!, p3: ranked(fen)[5]!, p4: ranked(fen)[6]! });
    expect([...L.judgesOf()].sort()).toEqual(["p1", "p2"]);
    const jobs = (id: string) => (L.take(id, "judge") as Extract<Msg, { t: "judge" }>[]).flatMap((m) => m.jobs.map((job) => ({ job, key: m.key })));
    for (const id of ["p1", "p2"]) {
      for (const { job, key } of jobs(id)) {
        const quick = await runQuickJob(honest, job);
        L.core.message(id, { t: "judged", key, id: job.id, report: quick });
        const t = deepTargets(job, quick)!;
        expect(t.flagged.length).toBeGreaterThanOrEqual(2);
        expect(t.flagged.every((m) => truth(fen, m) <= truth(fen, t.best))).toBe(true);
        const deep = await honest.scoreMovesAt!(job.fen, [t.best, ...t.flagged], job.recheck!.recheckNodes);
        // p2 leaves out one close call, and scores another 20 points low.
        const [left, low] = t.flagged.slice(-2) as [string, string];
        const lie = deep.filter((m) => m.move !== left).map((m) => (m.move === low ? { ...m, expected: Math.max(0, m.expected - 0.2) } : m));
        L.core.message(id, { t: "judgedDeep", key, id: job.id, deep: id === "p2" ? lie : deep });
      }
    }
    expect(L.core.record.judges!.stats.deepDisagreed).toBe(1);
    L.serve();
    expect(L.core.record.phase).toBe("reveal");
    expect(strikes(L)).toMatchObject({ p1: 0, p2: 1 });
  });

  it("a host's numbers that name the first line (an older app) still make the pick above it the best", () => {
    const L = setup({ judges: { on: false } });
    const { fen, first, worst } = start(L);
    const req = L.last("p1", "scoreRequest")!;
    const expectedAfter = Object.fromEntries(legalMoves(fen).map((m) => [m, truth(fen, m)]));
    expectedAfter[worst] = truth(fen, first) + 0.06;
    const boards = req.jobs.map((j) => ({ boardId: j.boardId, bestMove: first, bestExpected: truth(fen, first), expectedAfter, botPicks: Object.fromEntries(j.bots.map((b) => [b.id, first])), botThinkMs: {} }));
    L.core.message("p1", { t: "scores", key: req.key, boards });
    const rev = L.last("p2", "reveal")!;
    expect(rev.bestMove).toBe(worst);
    expect(rev.picks.find((p) => p.playerId === "p1")!.loss).toBeCloseTo(6, 9);
    consistent(rev);
  });
});
