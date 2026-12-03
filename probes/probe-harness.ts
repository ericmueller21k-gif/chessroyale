// A copy of judges-audit.test.ts's pairMatch, with the clock, the server switch and the judges' random source as arguments.
import { expect } from "vitest";
import { DEFAULT_SETTINGS, JUDGES, modeSettings, mulberry32, type JudgeConfig } from "@chessroyale/core";
import { legalMoves, runJudgeJob, sanLineToUci, type EngineLike, type JudgeJob, type JudgeReport, type MoveScore, type Opening, type ServerMessage } from "@chessroyale/chess";
import { LobbyCore, newLobbyRecord, type ServerScoreRequest } from "../src/lobby.ts";

const hash = (s: string) => {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0) / 4294967296;
};
const line = sanLineToUci(["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6", "O-O", "Be7", "Re1", "b5", "Bb3", "d6", "c3", "O-O", "h3", "Nb8", "d4", "Nbd7", "c4"]);
const library: Opening[] = Array.from({ length: 30 }, (_, i) => ({ id: `o${i}`, eco: "C95", name: `Opening ${i}`, family: `Family ${i}`, unusual: false, moves: line, namedPlies: 21, expected: Object.fromEntries(Array.from({ length: 22 }, (_, n) => [n, 0.5])) }));
export const truth = (fen: string, m: string) => 0.3 + 0.4 * hash(fen + m);
export const honest: EngineLike = {
  topMoves: async (fen, n) => legalMoves(fen).map((move) => ({ move, expected: truth(fen, move) })).sort((a, b) => b.expected - a.expected).slice(0, n),
  scoreMoves: async (fen, moves) => [...new Set(moves)].sort().map((move) => ({ move, expected: truth(fen, move) })),
  scoreMovesAt: async (fen, moves) => [...new Set(moves)].sort().map((move) => ({ move, expected: truth(fen, move) })),
};
/** The pair's pick lifted to the best's score, nothing else touched (judges-audit.test.ts's `quiet`). */
export const quiet = (own: string) => (r: JudgeReport): JudgeReport => {
  const best = Math.max(...r.top.map((m) => m.expected));
  const fix = (list: MoveScore[]) => list.map((m) => (m.move === own ? { ...m, expected: best } : m));
  return { ...r, top: fix(r.top), extra: fix(r.extra) };
};
type Msg = ServerMessage;

export function pairMatch(o: { judges?: Partial<JudgeConfig>; auto?: boolean; server?: boolean; judgeSeed?: number } = {}) {
  let now = 1_000_000;
  const inbox = new Map<string, Msg[]>();
  const serverAsks: ServerScoreRequest[] = [];
  const make = (seed: number) =>
    new LobbyCore(
      newLobbyRecord("JUDGE", now),
      { now: () => now, send: (id, msg) => inbox.set(id, [...(inbox.get(id) ?? []), { ...msg, now } as Msg]), judges: { ...JUDGES, ...(o.judges ?? {}) }, judgeRng: mulberry32(o.judgeSeed ?? 3), serverEngine: o.server ?? true, serverScore: (req) => void serverAsks.push(req) },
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
      core.message(`p${i}`, { t: "speed", nps: 300_000 });
    }
    core.message("p1", { t: "start" });
    for (let i = 0; i < 40 && core.record.phase !== "play"; i++) {
      now += 1000;
      while (core.nextAlarm && core.nextAlarm <= now) core.alarm();
    }
    if (core.save().runner!.state.players.every((p) => p.isBot || p.colour === "w")) break;
    expect(seed).toBeLessThan(2000);
  }
  if (o.auto ?? true) core.record.auto = { fillAt: null };
  const last = <T extends Msg["t"]>(id: string, t: T) => [...(inbox.get(id) ?? [])].reverse().find((m) => m.t === t) as Extract<Msg, { t: T }> | undefined;
  const advance = (ms: number) => {
    now += ms;
    while (core.nextAlarm && core.nextAlarm <= now) core.alarm();
  };
  /** Both pick the worst move on the board; returns the jobs to answer by hand. */
  const pickWorst = () => {
    const r = last("p1", "round")!;
    const fen = r.board!.fen;
    const worst = legalMoves(fen).sort((a, b) => truth(fen, a) - truth(fen, b))[0]!;
    for (const id of ["p1", "p2"]) core.message(id, { t: "pick", key: r.key, move: worst });
    expect(core.record.phase).toBe("scoring");
    const best = Math.max(...legalMoves(fen).map((m) => truth(fen, m)));
    return { fen, worst, trueLoss: (best - truth(fen, worst)) * 100 };
  };
  const answer = async (id: string, lie?: (r: JudgeReport) => JudgeReport) => {
    const m = last(id, "judge")!;
    for (const job of m.jobs as JudgeJob[]) {
      const report = await runJudgeJob(honest, job);
      core.message(id, { t: "judged", key: m.key, id: job.id, report: lie ? lie(report) : report });
    }
  };
  const serve = (answer: "honest" | "none" = "honest") => {
    for (const req of serverAsks.splice(0)) core.serverScored(req.id, answer === "none" ? null : req.moves.map((move) => ({ move, expected: truth(req.fen, move) })));
  };
  return { get core() { return core; }, last, advance, pickWorst, answer, serve, serverAsks };
}
