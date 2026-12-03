// Delta review of #1194: probe-harness.ts's match with k devices (all on White, bots filling the rest), and a step that plays on to the
// next round's jobs, every judge answering honestly at once (judges-audit.test.ts's judgeNext, for any number of devices).
import { expect } from "vitest";
import { DEFAULT_SETTINGS, JUDGES, modeSettings, mulberry32, type JudgeConfig } from "@chessroyale/core";
import { legalMoves, runJudgeJob, type JudgeJob, type JudgeReport, type MoveScore, type ServerMessage } from "@chessroyale/chess";
import { LobbyCore, newLobbyRecord, type ServerScoreRequest } from "../src/lobby.ts";
import { honest, truth } from "./probe-harness.ts";
import type { Opening } from "@chessroyale/chess";
import { sanLineToUci } from "@chessroyale/chess";

const line = sanLineToUci(["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6", "O-O", "Be7", "Re1", "b5", "Bb3", "d6", "c3", "O-O", "h3", "Nb8", "d4", "Nbd7", "c4"]);
const library: Opening[] = Array.from({ length: 30 }, (_, i) => ({ id: `o${i}`, eco: "C95", name: `Opening ${i}`, family: `Family ${i}`, unusual: false, moves: line, namedPlies: 21, expected: Object.fromEntries(Array.from({ length: 22 }, (_, n) => [n, 0.5])) }));
type Msg = ServerMessage;

export function ringMatch(o: { k: number; judges?: Partial<JudgeConfig>; judgeSeed?: number; server?: boolean; serverSetUp?: boolean }) {
  let now = 1_000_000;
  const inbox = new Map<string, Msg[]>();
  const serverAsks: ServerScoreRequest[] = [];
  const ids = Array.from({ length: o.k }, (_, i) => `p${i + 1}`);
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
      { ...DEFAULT_SETTINGS, ...modeSettings("crowd", { augments: false }), stageRounds: [], roundsPerStage: 1, firstStageRounds: 1, boardIntroSeconds: 0 },
    );
  let core = make(1);
  for (let seed = 1; ; seed++) {
    core = make(seed);
    inbox.clear();
    for (let i = 1; i <= o.k; i++) {
      core.connect(undefined, `P${i}`, "phone");
      core.message(`p${i}`, { t: "speed", nps: 300_000 });
    }
    core.message("p1", { t: "start" });
    for (let i = 0; i < 40 && core.record.phase !== "play"; i++) {
      now += 1000;
      while (core.nextAlarm && core.nextAlarm <= now) core.alarm();
    }
    if (core.save().runner!.state.players.every((p) => p.isBot || p.colour === "w")) break;
    expect(seed).toBeLessThan(5000);
  }
  core.record.auto = { fillAt: null };
  const last = <T extends Msg["t"]>(id: string, t: T) => [...(inbox.get(id) ?? [])].reverse().find((m) => m.t === t) as Extract<Msg, { t: T }> | undefined;
  const advance = (ms: number) => {
    now += ms;
    while (core.nextAlarm && core.nextAlarm <= now) core.alarm();
  };
  const seen = new Set<string>();
  /** Plays on to the next round's jobs; `skip`: devices that don't answer now. Returns the new jobs' ids. */
  const judgeNext = async (skip: string[] = [], lie?: (r: JudgeReport) => JudgeReport) => {
    for (let i = 0; i < 400; i++) {
      // People pick something when it's their turn (the worst move, all alike), so a round goes to scoring.
      const r = last("p1", "round");
      if (core.record.phase === "play" && r?.board && r.key !== (core.record as any).__picked) {
        const fen = r.board.fen;
        const worst = legalMoves(fen).sort((a, b) => truth(fen, a) - truth(fen, b))[0]!;
        for (const id of ids) core.message(id, { t: "pick", key: r.key, move: worst });
        (core.record as any).__picked = r.key;
      }
      const tasks = Object.values(core.record.judges?.tasks ?? {});
      const fresh = tasks.filter((t) => !seen.has(t.job.id));
      if (core.record.phase === "scoring" && fresh.length) {
        for (const t of fresh) seen.add(t.job.id);
        for (const id of ids) {
          if (skip.includes(id)) continue;
          const m = last(id, "judge");
          for (const job of (m?.jobs ?? []) as JudgeJob[]) {
            if (!fresh.some((t) => t.job.id === job.id && t.judges.includes(id))) continue;
            const rep = await runJudgeJob(honest, job);
            core.message(id, { t: "judged", key: m!.key, id: job.id, report: lie ? lie(rep) : rep });
          }
        }
        return fresh.map((t) => t.job.id);
      }
      advance(500);
    }
    throw new Error("no next job");
  };
  const answerLate = async (id: string) => {
    const m = last(id, "judge")!;
    for (const job of m.jobs as JudgeJob[]) core.message(id, { t: "judged", key: m.key, id: job.id, report: await runJudgeJob(honest, job) });
  };
  const serve = (answer: "honest" | "none" | "refused" = "honest") => {
    for (const req of serverAsks.splice(0))
      core.serverScored(req.id, answer === "honest" ? req.moves.map((move): MoveScore => ({ move, expected: truth(req.fen, move) })) : null, answer === "refused");
  };
  return { get core() { return core; }, ids, last, advance, judgeNext, answerLate, serve, serverAsks };
}
