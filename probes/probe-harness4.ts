// Round 4's probe harness (review/online-audit-fixes-delta3): judges-ring.ts with `pick` (each person's pick, from the legal moves best
// first) and `serve("capped")`, the engine container's own rule (engine/server.mjs: more than 8 moves is a 400, which containerScore
// turns into null, as a timeout).
// The judges in a public 50 v 50 with k devices, every one on White and bots filling the rest (the delta review of #1194's probe harness,
// made a test helper): judges-audit.test.ts's pairMatch for any number of devices, a step on to the next round's jobs that any of them can
// sit out, and the engine server answering honestly, not at all, or refusing for the day's budget. `bystanders`: people who never send a
// speed check, so never judge (a ring's third account, or anyone else whose results stand on the judges' numbers).
//
// Good for counting draws, marks and audits; not for measuring a lie's points or anything timed (the delta review 2 of #1194, N3). People
// get no time to pick after the first round (`stageRounds: []`: each round's deadline is its start), so only round 1's job carries their
// picks: a lie about one's own pick touches nothing after it, and the rounds are short (a 5-minute rest spans about 30 of these jobs, where
// real rounds of 25 to 30 s fit about 10).
import { expect } from "vitest";
import { DEFAULT_SETTINGS, JUDGES, modeSettings, mulberry32, type JudgeConfig } from "@chessroyale/core";
import { legalMoves, runJudgeJob, sanLineToUci, type EngineLike, type JudgeJob, type JudgeReport, type MoveScore, type Opening, type ServerMessage } from "@chessroyale/chess";
import { LobbyCore, newLobbyRecord, type ServerScoreRequest } from "../src/lobby.ts";
import { truth, honest } from "./judges-ring.ts";

const hash = (s: string) => {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0) / 4294967296;
};
const line = sanLineToUci(["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6", "O-O", "Be7", "Re1", "b5", "Bb3", "d6", "c3", "O-O", "h3", "Nb8", "d4", "Nbd7", "c4"]);
const library: Opening[] = Array.from({ length: 30 }, (_, i) => ({ id: `o${i}`, eco: "C95", name: `Opening ${i}`, family: `Family ${i}`, unusual: false, moves: line, namedPlies: 21, expected: Object.fromEntries(Array.from({ length: 22 }, (_, n) => [n, 0.5])) }));
/** The modified app's quiet lie: its own pick lifted to the best's score, nothing else touched (under JUDGES.soloBlame). */
export const quiet = (own: string) => (r: JudgeReport): JudgeReport => {
  const best = Math.max(...r.top.map((m) => m.expected));
  const fix = (list: MoveScore[]) => list.map((m) => (m.move === own ? { ...m, expected: best } : m));
  return { ...r, top: fix(r.top), extra: fix(r.extra) };
};
type Msg = ServerMessage;

/**
 * `k` devices (p1…pk, accounts u1…uk) in a public 50 v 50. `server`: the engine server woke as the match began (LobbyIO.serverEngine);
 * `serverSetUp`: it's set up here (LobbyIO.serverSetUp; unset: as `server`).
 */
export function ringMatch4(o: { timed?: boolean; pick?: (best: string[], id: string) => string; k: number; bystanders?: number; judges?: Partial<JudgeConfig>; judgeSeed?: number; server?: boolean; serverSetUp?: boolean }) {
  let now = 1_000_000;
  const inbox = new Map<string, Msg[]>();
  const serverAsks: ServerScoreRequest[] = [];
  const sent: { id: string; moves: number }[] = [];
  const ids = Array.from({ length: o.k }, (_, i) => `p${i + 1}`);
  const bys = Array.from({ length: o.bystanders ?? 0 }, (_, i) => `p${o.k + i + 1}`);
  const make = (seed: number) =>
    new LobbyCore(
      newLobbyRecord("JUDGE", now),
      {
        now: () => now,
        send: (id, msg) => inbox.set(id, [...(inbox.get(id) ?? []), { ...msg, now } as Msg]),
        judges: { ...JUDGES, ...(o.judges ?? {}) },
        judgeRng: mulberry32(o.judgeSeed ?? 3),
        serverEngine: o.server ?? true,
        ...(o.serverSetUp !== undefined ? { serverSetUp: o.serverSetUp } : {}),
        serverScore: (req) => void serverAsks.push(req),
      },
      library,
      mulberry32(seed),
      { ...DEFAULT_SETTINGS, ...modeSettings("crowd", { augments: false }), ...(o.timed ? {} : { stageRounds: [] }), roundsPerStage: 1, firstStageRounds: 1, boardIntroSeconds: 0 },
    );
  let core = make(1);
  for (let seed = 1; ; seed++) {
    core = make(seed);
    inbox.clear();
    for (let i = 1; i <= o.k; i++) {
      core.connect(undefined, `P${i}`, "phone", false, null, undefined, `u${i}`);
      core.message(`p${i}`, { t: "speed", nps: 300_000 });
    }
    for (let i = 1; i <= (o.bystanders ?? 0); i++) core.connect(undefined, `B${i}`, "phone", false, null, undefined, `v${i}`);
    core.message("p1", { t: "start" });
    for (let i = 0; i < 40 && core.record.phase !== "play"; i++) {
      now += 1000;
      while (core.nextAlarm && core.nextAlarm <= now) core.alarm();
    }
    if (core.save().runner!.state.players.every((p) => p.isBot || p.colour === "w")) break;
    expect(seed).toBeLessThan(5000);
  }
  // (Matchmade: the lobby the queue made, as PLAY's.)
  core.record.auto = { fillAt: null };
  const last = <T extends Msg["t"]>(id: string, t: T) => [...(inbox.get(id) ?? [])].reverse().find((m) => m.t === t) as Extract<Msg, { t: T }> | undefined;
  const advance = (ms: number) => {
    now += ms;
    while (core.nextAlarm && core.nextAlarm <= now) core.alarm();
  };
  const seen = new Set<string>();
  let picked = "";
  let hosted = "";
  type Skip = string[] | ((judges: string[]) => string[]);
  type Lie = (r: JudgeReport, judge: string) => JudgeReport;
  /**
   * One step of play: everyone picks the worst move on the board; the round's new jobs are answered at once by their judges, honestly or
   * with `lie`, but those in `skip` (or those it names of a job's judges); a round the host is asked to score (too few devices can judge),
   * it scores honestly. Returns the new jobs and their judges, if any; else the lobby moves on 500 ms.
   */
  const step = async (skip: Skip = [], lie?: Lie) => {
    const r = last("p1", "round");
    if (core.record.phase === "play" && r?.board && r.key !== picked) {
      const fen = r.board.fen;
      const best = legalMoves(fen).sort((a, b) => truth(fen, b) - truth(fen, a));
      for (const id of [...ids, ...bys]) core.message(id, { t: "pick", key: r.key, move: o.pick ? o.pick(best, id) : best[best.length - 1]! });
      picked = r.key;
    }
    const fresh = Object.values(core.record.judges?.tasks ?? {}).filter((t) => !seen.has(t.job.id));
    if (core.record.phase === "scoring" && fresh.length) {
      const jobs = fresh.map((t) => ({ id: t.job.id, judges: [...t.judges] }));
      for (const t of fresh) seen.add(t.job.id);
      for (const id of ids) {
        const m = last(id, "judge");
        for (const job of (m?.jobs ?? []) as JudgeJob[]) {
          const mine = jobs.find((j) => j.id === job.id && j.judges.includes(id));
          if (!mine || (typeof skip === "function" ? skip(mine.judges) : skip).includes(id)) continue;
          const rep = await runJudgeJob(honest, job);
          core.message(id, { t: "judged", key: m!.key, id: job.id, report: lie ? lie(rep, id) : rep });
        }
      }
      return jobs;
    }
    const host = core.record.hostId;
    const req = host ? last(host, "scoreRequest") : undefined;
    if (host && req && core.record.phase === "scoring" && core.record.scoreRequest?.key === req.key && hosted !== req.key) {
      hosted = req.key;
      const boards = req.jobs.map((j) => {
        const exp = Object.fromEntries(legalMoves(j.fen).map((m) => [m, truth(j.fen, m)]));
        const best = Object.keys(exp).reduce((a, b) => (exp[b]! > exp[a]! ? b : a));
        return { boardId: j.boardId, bestMove: best, bestExpected: exp[best]!, expectedAfter: exp, botPicks: Object.fromEntries(j.bots.map((b) => [b.id, best])), botThinkMs: {} };
      });
      core.message(host, { t: "scores", key: req.key, boards });
    }
    advance(500);
    return undefined;
  };
  /** Plays on to the next round's jobs (step). */
  const judgeNext = async (skip: Skip = [], lie?: Lie) => {
    for (let i = 0; i < 400; i++) {
      const jobs = await step(skip, lie);
      if (jobs) return jobs;
    }
    throw new Error("no next job");
  };
  /** Plays on for `ms` (step): the jobs given in that time. */
  const playOn = async (ms: number, lie?: Lie) => {
    const until = now + ms;
    const jobs: { id: string; judges: string[] }[] = [];
    while (now < until && core.record.phase !== "results") jobs.push(...((await step([], lie)) ?? []));
    return jobs;
  };
  /** A judge that sat out answers its jobs now, honestly. */
  const answerLate = async (id: string) => {
    const m = last(id, "judge")!;
    for (const job of m.jobs as JudgeJob[]) core.message(id, { t: "judged", key: m.key, id: job.id, report: await runJudgeJob(honest, job) });
  };
  /** The engine server answers everything asked of it: honestly, not at all (an error or a timeout), or refusing for the day's budget. */
  const serve = (answer: "honest" | "none" | "refused" | "capped" = "honest") => {
    for (const req of serverAsks.splice(0)) {
      const over = answer === "capped" && new Set(req.moves).size > 8;
      sent.push({ id: req.id, moves: new Set(req.moves).size });
      core.serverScored(req.id, (answer === "honest" || answer === "capped") && !over ? req.moves.map((move): MoveScore => ({ move, expected: truth(req.fen, move) })) : null, answer === "refused");
    }
  };
  /** Ends the match now (its results to everyone): the private finishMatch, as other tests reach it. */
  const finish = () => (core as unknown as { finishMatch(): void }).finishMatch();
  return { get core() { return core; }, get now() { return now; }, ids, bys, last, advance, judgeNext, playOn, answerLate, serve, finish, serverAsks, sent };
}
