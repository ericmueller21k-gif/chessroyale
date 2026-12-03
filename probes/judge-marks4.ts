/**
 * PROBE (review/online-audit-fixes-delta3): round 3's judge-marks.ts with the host answering when too few devices can judge, the match
 * ended at the last job (finishMatch, so owed audits fail closed), and a third mode, "capped": the engine server healthy, but held to its
 * container's own rule (engine/server.mjs: more than 8 moves is a 400, which containerScore turns into null, as a timeout). It also counts
 * the requests of each kind over 8 moves. Run from the repo root: npx tsx <this file> [seeds]
 *
 * Round 3's header follows.
 * PROBE (review/online-audit-fixes-delta2): judge-audits.ts's match, counting the players marked unaudited when the day's checks are spent
 * from the start, or after one blip (the first audit after the 10th job unanswered: a rest). Run from the repo root:
 *   npx tsx probes/judge-marks.ts [seeds]
 * How many audits a public 50 v 50 makes under the judges' repeat rule (the delta review of #1194, S2): the real lobby (LobbyCore), k
 * honest devices judging (phones at 350k nodes/s, computers at 1.1M: each answers its job after JUDGES.jobNodes at its speed, so the draw
 * weighs them by the lobby's own measure), every other seat a bot, the engine server answering at once. For each agreed job it notes the
 * two accounts and whether the judges' random source drew it (JUDGES.auditShare), then counts the audits a match two ways from the same
 * jobs: by pair (a pair of accounts' second job together: the pair rule, JUDGES.pairAudits) and by account (any account's second agreed
 * job, with any partner). The second is always at least the first (a pair's second job is each of its accounts' second too), and the
 * draws are the same (the lobby draws once per agreed job either way), so the difference is the rule alone. Fake engine (a hash), so
 * the counts are of the draw, never of chess.
 *
 *   npx tsx packages/sim/scripts/judge-audits.ts [seeds]
 */
import { DEFAULT_SETTINGS, JUDGES, modeSettings, mulberry32 } from "@chessroyale/core";
import { legalMoves, runJudgeJob, sanLineToUci, type EngineLike, type JudgeJob, type MoveScore, type Opening, type ServerMessage } from "@chessroyale/chess";
import { LobbyCore, newLobbyRecord, type ServerScoreRequest } from "../packages/server/src/lobby.ts";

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

/** A ring device: a phone of a ring of accounts on one modified app, answering at once (so measured as fast as the draw allows). */
type Device = "phone" | "computer" | "ring";
const NPS: Record<Device, number> = { phone: 350_000, computer: 1_100_000, ring: 350_000 };
const answerMs = (d: Device) => (d === "ring" ? 1 : (JUDGES.jobNodes * 1000) / NPS[d]);

/** An agreed job: its two accounts, whether the random source drew it for an audit, and whether both judges were the ring's. */
interface Job {
  accounts: string[];
  drawn: boolean;
  ring: boolean;
}

/** One public 50 v 50 of `rounds` jobs with these devices: each agreed job's two accounts and whether the random source drew it. */
async function match(devices: Device[], seed: number, rounds: number, mode: "spent" | "blip" | "capped" | "honest") {
  let now = 1_000_000;
  const inbox = new Map<string, ServerMessage[]>();
  const asks: ServerScoreRequest[] = [];
  const core = new LobbyCore(
    newLobbyRecord("AUDIT", now),
    { now: () => now, send: (id, msg) => inbox.set(id, [...(inbox.get(id) ?? []).slice(-20), msg as ServerMessage]), judgeRng: mulberry32(seed * 7919), serverEngine: true, serverScore: (req) => void asks.push(req) },
    library,
    mulberry32(seed),
    { ...DEFAULT_SETTINGS, ...modeSettings("crowd", { augments: false }), stageRounds: [], roundsPerStage: 1, firstStageRounds: 1, boardIntroSeconds: 0 },
  );
  const ids = devices.map((_, i) => `p${i + 1}`);
  devices.forEach((d, i) => {
    core.connect(undefined, `P${i + 1}`, d === "computer" ? "computer" : "phone", false, null, undefined, `u${i + 1}`);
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
  let blipped = false;
  const sizes: Record<string, { n: number; over8: number }> = {};
  let hosted = "";
  let hostRounds = 0;
  let blipAt = 0;
  const serve = () => {
    for (const req of asks.splice(0)) {
      const kind = req.id.includes("~ref") ? "ref" : req.id.split(":")[0]!;
      const k = (sizes[kind] ??= { n: 0, over8: 0 });
      k.n++;
      if (new Set(req.moves).size > 8) k.over8++;
      // spent: every audit and lone check refused for the day's budget. blip: the first audit after the 10th job gets no answer (a rest).
      if (mode === "spent" && req.audit) core.serverScored(req.id, null, true);
      else if (mode === "blip" && req.audit && jobs.length >= 10 && !blipped) {
        blipped = true;
        blipAt = jobs.length;
        core.serverScored(req.id, null, false);
      } else if (mode === "capped" && new Set(req.moves).size > 8) core.serverScored(req.id, null, false);
      else core.serverScored(req.id, req.moves.map((move): MoveScore => ({ move, expected: truth(req.fen, move) })));
    }
  };
  const picked = new Set<string>();
  const seen = new Set<string>();
  const jobs: Job[] = [];
  let inRest = 0;
  const account = (id: string) => core.record.accounts?.[id] ?? id;
  while (jobs.length < rounds && core.record.phase !== "results") {
    for (const id of ids) {
      const r = last(id, "round");
      if (core.record.phase === "play" && r?.board && !picked.has(`${id}:${r.key}`)) {
        picked.add(`${id}:${r.key}`);
        const legal = legalMoves(r.board.fen);
        core.message(id, { t: "pick", key: r.key, move: legal[Math.floor(hash(r.key + id) * legal.length)]! });
      }
    }
    const fresh = Object.values(core.record.judges?.tasks ?? {}).filter((t) => !seen.has(t.job.id));
    // (Too few devices can judge: the host scores, honestly.)
    const host = core.record.hostId;
    const req = host ? last(host, "scoreRequest") : undefined;
    if (host && req && core.record.phase === "scoring" && !core.record.judges?.tasks && core.record.scoreRequest?.key === req.key && hosted !== req.key) {
      hosted = req.key;
      hostRounds++;
      const boards = req.jobs.map((j) => {
        const exp = Object.fromEntries(legalMoves(j.fen).map((m) => [m, truth(j.fen, m)]));
        const best = Object.keys(exp).reduce((a, b) => (exp[b]! > exp[a]! ? b : a));
        return { boardId: j.boardId, bestMove: best, bestExpected: exp[best]!, expectedAfter: exp, botPicks: Object.fromEntries(j.bots.map((b) => [b.id, best])), botThinkMs: {} };
      });
      core.message(host, { t: "scores", key: req.key, boards });
      jobs.push({ accounts: [], drawn: false, ring: false });
      continue;
    }
    if (core.record.phase !== "scoring" || !fresh.length) {
      advance(250);
      continue;
    }
    for (const t of fresh) {
      seen.add(t.job.id);
      const judges = [...t.judges];
      // (Each answers after its search at its speed, the faster first: the lobby measures it so.)
      const order = judges.map((id) => ({ id, at: answerMs(devices[ids.indexOf(id)]!) })).sort((a, b) => a.at - b.at);
      const agreedBefore = core.record.judges!.stats.agreed;
      let waited = 0;
      for (const { id, at } of order) {
        advance(Math.max(0, at - waited));
        waited = at;
        const m = last(id, "judge");
        const job = (m?.jobs as JudgeJob[] | undefined)?.find((j) => j.id === t.job.id);
        if (job) core.message(id, { t: "judged", key: m!.key, id: job.id, report: await runJudgeJob(honest, job) });
      }
      const audited = asks.some((q) => q.id === `audit:${t.job.id}`);
      // (Agreed: the lobby's count went up. Its round may be over already, the task gone with it.)
      const ring = judges.every((id) => devices[ids.indexOf(id)] === "ring");
      if (core.record.judges!.stats.agreed > agreedBefore) jobs.push({ accounts: judges.map(account).sort(), drawn: audited, ring });
      if ((core.record.judges?.restUntil ?? 0) > now) inRest++;
      for (let i = 0; i < 4 && asks.length; i++) serve();
    }
  }
  const owedLeft = Object.keys(core.record.judges?.owed ?? {}).length;
  if (core.record.phase !== "results") (core as unknown as { finishMatch(): void }).finishMatch();
  const marked = Object.keys(core.record.unaudited ?? {}).length;
  return { sizes, hostRounds, owedLeft, jobs: jobs.length, marked, humans: devices.length, missed: core.record.judges!.stats.auditMissed, blipAt, restRounds: inRest, unvouched: !!core.record.unvouched, lobbyMs: now };
}


const seeds = Number(process.argv[2] ?? 1);
const phones = (n: number): Device[] => Array(n).fill("phone");
const SETS: [string, Device[]][] = [
  ["6 phones", phones(6)],
  ["10 phones", phones(10)],
  ["30 phones", phones(30)],
  ["60 phones", phones(60)],
  ["5 computers, 35 phones", [...Array(5).fill("computer"), ...phones(35)]],
];
const modes = (process.argv[3] ?? "honest,capped").split(",") as ("spent" | "blip" | "capped" | "honest")[];
console.log(`| Devices | ${modes.map((m) => `${m}: players marked; matches unvouched; host-scored rounds; requests over 8 moves`).join(" | ")} |`);
console.log(`| --- | ${modes.map(() => "---").join(" | ")} |`);
for (const [name, devices] of SETS) {
  const cells: string[] = [];
  for (const mode of modes) {
    let marked = 0, unv = 0, host = 0;
    const sizes: Record<string, { n: number; over8: number }> = {};
    for (let s = 1; s <= seeds; s++) {
      const m = await match(devices, s, 80, mode);
      marked += m.marked; unv += m.unvouched ? 1 : 0; host += m.hostRounds;
      for (const [k, v] of Object.entries(m.sizes)) { const o = (sizes[k] ??= { n: 0, over8: 0 }); o.n += v.n; o.over8 += v.over8; }
    }
    const over = Object.entries(sizes).filter(([k]) => k !== "recheck").map(([k, v]) => `${k} ${v.over8}/${v.n}`).join(", ");
    cells.push(`${(marked / seeds).toFixed(1)} of ${devices.length}; ${unv} of ${seeds}; ${(host / seeds).toFixed(1)}; ${over}`);
  }
  console.log(`| ${name} | ${cells.join(" | ")} |`);
}
