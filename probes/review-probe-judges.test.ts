import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, JUDGES, modeSettings, mulberry32, type JudgeConfig } from "@chessroyale/core";
import { legalMoves, runJudgeJob, sanLineToUci, type EngineLike, type JudgeJob, type JudgeReport, type MoveScore, type Opening, type ServerMessage } from "@chessroyale/chess";
import { LobbyCore, newLobbyRecord, type ServerScoreRequest } from "../src/lobby.ts";

/**
 * REVIEW PROBES (review/fable-crowd, findings 2 and 3). Drop into packages/server/test/ and run:
 *   npx vitest run packages/server/test/review-probe-judges.test.ts
 * Both FAIL on main at 1327cd4: that is the finding. The harness is judges.test.ts's, cut down.
 *
 *   2. The first judge to answer decides the round when its partner is JUDGES.graceMs (150 ms) late (lobby.ts settleTask, 4093-4109):
 *      its numbers are used alone, the match is not marked `unvouched`, and the late honest answer changes nothing ("the scores used
 *      stand", lateAnswer 4400). With two devices and no engine server nobody is even struck.
 *   3. Two devices that tell the same lie "agree" (settleTask 4081): nothing checks them, ever. Two accounts in a quiet lobby are
 *      both judges of every round.
 */

const hash = (s: string) => {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0) / 4294967296;
};
const line = sanLineToUci(["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6", "O-O", "Be7", "Re1", "b5", "Bb3", "d6", "c3", "O-O", "h3", "Nb8", "d4", "Nbd7", "c4"]);
const library: Opening[] = Array.from({ length: 30 }, (_, i) => ({ id: `o${i}`, eco: "C95", name: `Opening ${i}`, family: `Family ${i}`, unusual: false, moves: line, namedPlies: 21, expected: Object.fromEntries(Array.from({ length: 22 }, (_, n) => [n, 0.5])) }));
/** The honest engine: each move's score a hash of the position and the move. */
const truth = (fen: string, m: string) => 0.3 + 0.4 * hash(fen + m);
const honest: EngineLike = {
  topMoves: async (fen, n) => legalMoves(fen).map((move) => ({ move, expected: truth(fen, move) })).sort((a, b) => b.expected - a.expected).slice(0, n),
  scoreMoves: async (fen, moves) => [...new Set(moves)].sort().map((move) => ({ move, expected: truth(fen, move) })),
  scoreMovesAt: async (fen, moves) => [...new Set(moves)].sort().map((move) => ({ move, expected: truth(fen, move) })),
};
/** The lie: this move scored as good as the best. */
const lift = (own: string) => (r: JudgeReport): JudgeReport => {
  const best = Math.max(...r.top.map((m) => m.expected));
  const up = (list: MoveScore[]) => list.map((m) => (m.move === own ? { ...m, expected: best } : m));
  return { ...r, top: up(r.top), extra: up(r.extra), ...(r.deep ? { deep: up(r.deep) } : {}) };
};
type Msg = ServerMessage;

function setup(judges: Partial<JudgeConfig> = {}, server = false) {
  let now = 1_000_000;
  const inbox = new Map<string, Msg[]>();
  const serverAsks: ServerScoreRequest[] = [];
  const make = (seed: number) =>
    new LobbyCore(
      newLobbyRecord("JUDGE", now),
      { now: () => now, send: (id, msg) => inbox.set(id, [...(inbox.get(id) ?? []), { ...msg, now } as Msg]), judges: { ...JUDGES, ...judges }, judgeRng: mulberry32(3), serverEngine: server, serverScore: (req) => void serverAsks.push(req) },
      library,
      mulberry32(seed),
      // (No opening allowance here, so a pick's loss is its raw loss; a long first stage, so nobody is cut.)
      { ...DEFAULT_SETTINGS, ...modeSettings("crowd", { augments: false }), stageRounds: [], roundsPerStage: 20, firstStageRounds: 20, boardIntroSeconds: 0 },
    );
  let core = make(1);
  const last = <T extends Msg["t"]>(id: string, t: T) => [...(inbox.get(id) ?? [])].reverse().find((m) => m.t === t) as Extract<Msg, { t: T }> | undefined;
  const advance = (ms: number) => {
    now += ms;
    while (core.nextAlarm && core.nextAlarm <= now) core.alarm();
  };
  const answer = async (id: string, lie?: (r: JudgeReport) => JudgeReport) => {
    const all = inbox.get(id) ?? [];
    inbox.set(id, all.filter((m) => m.t !== "judge"));
    const jobs = (all.filter((m) => m.t === "judge") as Extract<Msg, { t: "judge" }>[]).flatMap((m) => m.jobs.map((job: JudgeJob) => ({ job, key: m.key })));
    for (const { job, key } of jobs) {
      const r = await runJudgeJob(honest, job);
      core.message(id, { t: "judged", key, id: job.id, report: lie ? lie(r) : r });
    }
  };
  /** Two people, both on White (the first to move), each device's speed reported; the first round open. */
  const begin = () => {
    for (let seed = 1; seed < 2000; seed++) {
      core = make(seed);
      inbox.clear();
      for (const [i, device] of (["computer", "phone"] as const).entries()) {
        core.connect(undefined, `P${i + 1}`, device);
        core.message(`p${i + 1}`, { t: "speed", nps: i ? 300_000 : 3_000_000 });
      }
      core.message("p1", { t: "start" });
      for (let i = 0; i < 40 && core.record.phase !== "play"; i++) advance(1000);
      if (core.save().runner!.state.players.every((p) => p.isBot || p.colour === "w")) return;
    }
    throw new Error("no seed puts both people on White");
  };
  return { get core() { return core; }, last, advance, answer, begin, serverAsks };
}

/** The cheat's move (the worst legal move by the truth) and the honest player's (the best), and the round's key. */
function picks(L: ReturnType<typeof setup>) {
  const r = L.last("p1", "round")!;
  const fen = r.board!.fen;
  const byTruth = [...legalMoves(fen)].sort((a, b) => truth(fen, a) - truth(fen, b));
  const [worst, best] = [byTruth[0]!, byTruth.at(-1)!];
  L.core.message("p1", { t: "pick", key: r.key, move: worst });
  L.core.message("p2", { t: "pick", key: r.key, move: best });
  expect(L.core.record.phase).toBe("scoring");
  return { fen, worst, best, trueLoss: (truth(fen, best) - truth(fen, worst)) * 100 };
}

describe("review probes: what a judging device's word is worth", () => {
  it("finding 2: a judge that answers first and lies must not decide the round alone (two devices, no engine server)", async () => {
    const L = setup();
    L.begin();
    const { worst, trueLoss } = picks(L);
    expect(trueLoss).toBeGreaterThan(20);
    // p1 judges its own blunder as the best move, at once. Its honest partner (a phone still searching) is 200 ms behind.
    await L.answer("p1", lift(worst));
    L.advance(200);
    await L.answer("p2");
    L.advance(5000);
    const rev = L.last("p2", "reveal")!;
    const mine = rev.picks.find((p) => p.playerId === "p1")!;
    const d = L.core.record.judges!;
    console.log(`finding 2: p1's blunder (true loss ${trueLoss.toFixed(1)}) revealed with loss ${mine.loss}; strikes ${JSON.stringify(Object.fromEntries(Object.entries(d.devices).map(([k, v]) => [k, v.strikes])))}; stats ${JSON.stringify(d.stats)}; unvouched ${String(L.core.record.unvouched)}`);
    // What an outsider expects, any one of which would do: the blunder's loss stands, or the liar is struck, or the match is marked
    // as resting on one device's word. On main: loss 0, no strike, not unvouched.
    expect(mine.loss!, "the liar's blunder was revealed as the best move").toBeGreaterThan(trueLoss - 2);
    expect(d.devices.p1!.strikes + (L.core.record.unvouched ? 1 : 0), "nobody was struck and the match still pays in full").toBeGreaterThan(0);
  });

  it("finding 3: two devices telling the same lie must not be taken as the truth (the engine server up, never asked)", async () => {
    const L = setup({}, true);
    L.begin();
    const { worst, trueLoss } = picks(L);
    await L.answer("p1", lift(worst));
    await L.answer("p2", lift(worst));
    for (const req of L.serverAsks.splice(0)) L.core.serverScored(req.id, null);
    L.advance(20_000);
    const rev = L.last("p2", "reveal")!;
    const mine = rev.picks.find((p) => p.playerId === "p1")!;
    console.log(`finding 3: the blunder (true loss ${trueLoss.toFixed(1)}) revealed with loss ${mine.loss}; stats ${JSON.stringify(L.core.record.judges!.stats)}; unvouched ${String(L.core.record.unvouched)}`);
    expect(mine.loss!, "two colluding devices set the round's numbers").toBeGreaterThan(trueLoss - 2);
  });
});
