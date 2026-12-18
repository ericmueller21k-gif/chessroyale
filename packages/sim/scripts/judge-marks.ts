/**
 * The players a public 50 v 50 marks unaudited (paid as a solo game, unranked) when the engine server can't check the judges, and the size
 * of the judges' requests to it (the delta reviews 2 and 3 of #1194; their probes judge-marks.ts and judge-marks4.ts, kept here). The real
 * lobby (LobbyCore), k honest devices judging (phones at 350k nodes/s, computers at 1.1M: each answers its job after JUDGES.jobNodes at its
 * speed), every other seat a bot, the host scoring when too few devices can judge, the match ended at the last job (finishMatch, so owed
 * audits fail closed). The engine server answers through the judges tests' shared fake (server test/engine-fake.ts: the container's 8-move
 * rule behind lobby-do.ts serve's split, on its one queue with a request's 12 s from when it's sent: the delta review 4, m2):
 * - honest: every request answered;
 * - blip: the first audit after the 10th job gets no answer (a rest of JUDGES.serverRestMs);
 * - spent: every audit and lone check refused for the day's budget;
 * - down: no request answered all match (an outage).
 * Rounds are the sim's short ones (people pick in round 1 only: a 5-minute rest spans about 30 jobs, a real one about 10).
 *
 * The second table: the judges' requests in timed rounds (people get the real time to pick, every round), each person picking at random
 * (the most distinct moves: an upper bound) or the best move (the fewest), with the groups each needs (judges.ts judgeGroups) and its time
 * on the container from when it's sent (engine-fake.ts searchMs: about 2.5 s a 2M-node search, as engine-container.yml measures it; a split
 * request's groups share ENGINE_SERVER.splitSearches searches' nodes), any wait behind the lobby's own requests included.
 * Fake engine (a hash), so the counts are of the rules, never of chess.
 *
 *   npx tsx packages/sim/scripts/judge-marks.ts [seeds] [modes]
 */
import { DEFAULT_SETTINGS, ENGINE_SERVER, JUDGES, modeSettings, mulberry32 } from "@chessroyale/core";
import { legalMoves, runJudgeJob, sanLineToUci, type EngineLike, type JudgeJob, type Opening, type ServerMessage } from "@chessroyale/chess";
import { LobbyCore, newLobbyRecord, type ServerScoreRequest } from "../../server/src/lobby.ts";
import { clockedAsks, serveAll, type Served, type ServerMode } from "../../server/test/engine-fake.ts";

const hash = (s: string) => {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0) / 4294967296;
};
const truth = (fen: string, m: string) => 0.3 + 0.4 * hash(fen + m);
const honest: EngineLike = {
  topMoves: async (fen, n) => legalMoves(fen).map((move) => ({ move, expected: truth(fen, move) })).sort((a, b) => b.expected - a.expected).slice(0, n),
  scoreMoves: async (fen, moves) => [...new Set(moves)].sort().map((move) => ({ move, expected: truth(fen, move) })),
  scoreMovesAt: async (fen, moves) => [...new Set(moves)].sort().map((move) => ({ move, expected: truth(fen, move) })),
};
const line = sanLineToUci(["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6", "O-O", "Be7", "Re1", "b5", "Bb3", "d6", "c3", "O-O", "h3", "Nb8", "d4", "Nbd7", "c4"]);
const library: Opening[] = Array.from({ length: 30 }, (_, i) => ({ id: `o${i}`, eco: "C95", name: `Opening ${i}`, family: `Family ${i}`, unusual: false, moves: line, namedPlies: 21, expected: Object.fromEntries(Array.from({ length: 22 }, (_, n) => [n, 0.5])) }));

type Device = "phone" | "computer";
const NPS: Record<Device, number> = { phone: 350_000, computer: 1_100_000 };
type Mode = "honest" | "blip" | "spent" | "down";
type Picks = "random" | "best";

/** One public 50 v 50 of `rounds` jobs with these devices. */
async function match(devices: Device[], seed: number, rounds: number, mode: Mode, timed?: Picks) {
  let now = 1_000_000;
  const inbox = new Map<string, ServerMessage[]>();
  const server = clockedAsks(() => now, (t) => advance(Math.max(0, t - now)));
  const asks = server.asks;
  const core = new LobbyCore(
    newLobbyRecord("MARKS", now),
    { now: () => now, send: (id, msg) => inbox.set(id, [...(inbox.get(id) ?? []).slice(-20), msg as ServerMessage]), judgeRng: mulberry32(seed * 7919), serverEngine: true, serverScore: server.ask },
    library,
    mulberry32(seed),
    { ...DEFAULT_SETTINGS, ...modeSettings("crowd", { augments: false }), ...(timed ? {} : { stageRounds: [] }), roundsPerStage: 1, firstStageRounds: 1, boardIntroSeconds: 0 },
  );
  const ids = devices.map((_, i) => `p${i + 1}`);
  devices.forEach((d, i) => {
    core.connect(undefined, `P${i + 1}`, d, false, null, undefined, `u${i + 1}`);
    core.message(`p${i + 1}`, { t: "speed", nps: NPS[d] });
  });
  core.message("p1", { t: "start" });
  const advance = (ms: number) => {
    now += ms;
    while (core.nextAlarm && core.nextAlarm <= now) core.alarm();
  };
  for (let i = 0; i < 60 && core.record.phase !== "play"; i++) advance(1000);
  core.record.auto = { fillAt: null };
  const last = <T extends ServerMessage["t"]>(id: string, t: T) => [...(inbox.get(id) ?? [])].reverse().find((m) => m.t === t) as Extract<ServerMessage, { t: T }> | undefined;
  const served: Served[] = [];
  let jobs = 0;
  let blipped = false;
  const modeOf = (req: ServerScoreRequest): ServerMode => {
    if (mode === "down") return "none";
    if (mode === "spent" && req.audit) return "refused";
    if (mode === "blip" && req.audit && jobs >= 10 && !blipped) {
      blipped = true;
      return "none";
    }
    return "honest";
  };
  const picked = new Set<string>();
  const seen = new Set<string>();
  let hosted = "";
  let hostRounds = 0;
  while (jobs < rounds && core.record.phase !== "results") {
    for (const id of ids) {
      const r = last(id, "round");
      if (core.record.phase === "play" && r?.board && !picked.has(`${id}:${r.key}`)) {
        picked.add(`${id}:${r.key}`);
        const legal = legalMoves(r.board.fen);
        const fen = r.board.fen;
        const move = timed === "best" ? legal.reduce((a, b) => (truth(fen, b) > truth(fen, a) ? b : a)) : legal[Math.floor(hash(r.key + id) * legal.length)]!;
        core.message(id, { t: "pick", key: r.key, move });
      }
    }
    // (Too few devices can judge: the host scores, honestly.)
    const host = core.record.hostId;
    const req = host ? last(host, "scoreRequest") : undefined;
    if (host && req && core.record.phase === "scoring" && !core.record.judges?.tasks && core.record.scoreRequest?.key === req.key && hosted !== req.key) {
      hosted = req.key;
      hostRounds++;
      jobs++;
      const boards = req.jobs.map((j) => {
        const exp = Object.fromEntries(legalMoves(j.fen).map((m) => [m, truth(j.fen, m)]));
        const best = Object.keys(exp).reduce((a, b) => (exp[b]! > exp[a]! ? b : a));
        return { boardId: j.boardId, bestMove: best, bestExpected: exp[best]!, expectedAfter: exp, botPicks: Object.fromEntries(j.bots.map((b) => [b.id, best])), botThinkMs: {} };
      });
      core.message(host, { t: "scores", key: req.key, boards });
      continue;
    }
    const fresh = Object.values(core.record.judges?.tasks ?? {}).filter((t) => !seen.has(t.job.id));
    if (core.record.phase !== "scoring" || !fresh.length) {
      advance(250);
      served.push(...serveAll(core, asks, truth, modeOf, server.clock));
      continue;
    }
    for (const t of fresh) {
      seen.add(t.job.id);
      jobs++;
      // (Each answers after its search at its speed, the faster first: the lobby measures it so.)
      const order = [...t.judges].map((id) => ({ id, at: (JUDGES.jobNodes * 1000) / NPS[devices[ids.indexOf(id)]!] })).sort((a, b) => a.at - b.at);
      let waited = 0;
      for (const { id, at } of order) {
        advance(Math.max(0, at - waited));
        waited = at;
        const m = last(id, "judge");
        const job = (m?.jobs as JudgeJob[] | undefined)?.find((j) => j.id === t.job.id);
        if (job) core.message(id, { t: "judged", key: m!.key, id: job.id, report: await runJudgeJob(honest, job) });
      }
      for (let i = 0; i < 4 && asks.length; i++) served.push(...serveAll(core, asks, truth, modeOf, server.clock));
    }
  }
  if (core.record.phase !== "results") (core as unknown as { finishMatch(): void }).finishMatch();
  return { marked: Object.keys(core.record.unaudited ?? {}).length, unvouched: !!core.record.unvouched, hostRounds, served };
}

// (The lobby's own log lines off: only the tables are printed.)
const print = console.log.bind(console);
console.log = () => undefined;
const seeds = Number(process.argv[2] ?? 2);
const modes = (process.argv[3] ?? "honest,blip,spent,down").split(",") as Mode[];
const phones = (n: number): Device[] => Array(n).fill("phone");
const SETS: [string, Device[]][] = [
  ["6 phones", phones(6)],
  ["10 phones", phones(10)],
  ["30 phones", phones(30)],
  ["60 phones", phones(60)],
  ["5 computers, 35 phones", [...Array(5).fill("computer"), ...phones(35)]],
];

print(`Players marked (of the devices); matches unvouched (of ${seeds}); rounds the host scored. ${seeds} seeds, 80 jobs a match, the shared fake engine server.\n`);
print(`| Devices | ${modes.join(" | ")} |`);
print(`| --- | ${modes.map(() => "---").join(" | ")} |`);
const over: Served[] = [];
for (const [name, devices] of SETS) {
  const cells: string[] = [];
  for (const mode of modes) {
    let marked = 0, unv = 0, host = 0;
    for (let s = 1; s <= seeds; s++) {
      const m = await match(devices, s, 80, mode);
      marked += m.marked;
      unv += m.unvouched ? 1 : 0;
      host += m.hostRounds;
      if (mode === "honest") over.push(...m.served);
    }
    cells.push(`${(marked / seeds).toFixed(1)} of ${devices.length}; ${unv}; ${(host / seeds).toFixed(1)}`);
  }
  print(`| ${name} | ${cells.join(" | ")} |`);
}
const kinds = (list: Served[]) => {
  const out: Record<string, number> = {};
  for (const s of list) if (s.groups.length > 1) out[s.id.split(":")[0]!] = (out[s.id.split(":")[0]!] ?? 0) + 1;
  return JSON.stringify(out);
};
print(`\nShort rounds, honest: ${over.length} requests, ${over.filter((s) => s.groups.length > 1).length} over ${ENGINE_SERVER.movesMax} moves (${kinds(over)}).`);

print(`\nThe judges' requests in timed rounds (honest server; ${seeds} seeds, 80 jobs a match): each needs 1 search, or groups (judgeGroups) sharing ${ENGINE_SERVER.splitSearches} searches' nodes. Time: on the container's queue from when it's sent, the lobby's own requests ahead of it included (no other lobby's); over ${ENGINE_SERVER.requestMs / 1000} s it's no answer.\n`);
print("| Devices | People pick | Requests | Over 8 moves | 2 groups | 3 groups | 4+ groups | Most moves | Average time | Longest | Over 12 s |");
print("| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |");
for (const [name, devices] of SETS) {
  for (const picks of ["random", "best"] as Picks[]) {
    const all: Served[] = [];
    for (let s = 1; s <= seeds; s++) all.push(...(await match(devices, s, 80, "honest", picks)).served);
    const g = (n: number) => all.filter((x) => (n === 4 ? x.groups.length >= 4 : x.groups.length === n)).length;
    const ms = all.map((x) => x.ms ?? 0);
    const avg = ms.reduce((a, x) => a + x, 0) / Math.max(1, ms.length);
    const pct = (n: number) => `${n} (${((100 * n) / Math.max(1, all.length)).toFixed(0)}%)`;
    print(`| ${name} | ${picks} | ${all.length} | ${pct(all.filter((x) => x.groups.length > 1).length)} | ${g(2)} | ${g(3)} | ${g(4)} | ${Math.max(0, ...all.map((x) => x.moves))} | ${(avg / 1000).toFixed(2)} s | ${(Math.max(0, ...ms) / 1000).toFixed(2)} s | ${ms.filter((x) => x > ENGINE_SERVER.requestMs).length} |`);
  }
}
