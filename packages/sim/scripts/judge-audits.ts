/**
 * How many audits a public 50 v 50 makes under the judges' repeat rule (the delta review of #1194, S2): the real lobby (LobbyCore), k
 * honest devices judging (phones at 350k nodes/s, computers at 1.1M: each answers its job after JUDGES.jobNodes at its speed, so the draw
 * weighs them by the lobby's own measure), every other seat a bot, the engine server answering at once. For each agreed job it notes the
 * two accounts and whether the judges' random source drew it (JUDGES.auditShare), then counts the audits a match two ways from the same
 * jobs: by pair (a pair of accounts' second job together: the pair rule, JUDGES.pairAudits) and by account (any account's second agreed
 * job, with any partner). The second is always at least the first (a pair's second job is each of its accounts' second too), and the
 * draws are the same (the lobby draws once per agreed job either way), so the difference is the rule alone. Fake engine (a hash), so
 * the counts are of the draw, never of chess. The engine server answers through the judges tests' shared fake (server test/engine-fake.ts).
 *
 *   npx tsx packages/sim/scripts/judge-audits.ts [seeds]
 */
import { DEFAULT_SETTINGS, JUDGES, modeSettings, mulberry32 } from "@chessroyale/core";
import { legalMoves, runJudgeJob, sanLineToUci, type EngineLike, type JudgeJob, type MoveScore, type Opening, type ServerMessage } from "@chessroyale/chess";
import { LobbyCore, newLobbyRecord, type ServerScoreRequest } from "../../server/src/lobby.ts";
// (The engine server as every judges test meets it: the container's 8-move rule behind lobby-do.ts serve's split.)
import { serveAll } from "../../server/test/engine-fake.ts";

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
async function match(devices: Device[], seed: number, rounds: number) {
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
  const serve = () => {
    serveAll(core, asks, truth);
  };
  const picked = new Set<string>();
  const seen = new Set<string>();
  const jobs: Job[] = [];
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
      for (let i = 0; i < 4 && asks.length; i++) serve();
    }
  }
  return jobs;
}

const RULES = ["pair", "both", "account"] as const;
type Rule = (typeof RULES)[number];

/**
 * Each rule's audits of these jobs, and the ring's jobs left unaudited (where its lie would stand). `pair`: a pair of accounts' second
 * job together (JUDGES.pairAudits, as shipped); `both`: both accounts' second agreed job, with any partners; `account`: either one's.
 * Where a rule didn't force one, the audit is the random source's draw, the same under every rule (the lobby draws once per agreed job).
 */
function count(jobs: Job[]) {
  const pairs = new Map<string, number>();
  const accounts = new Map<string, number>();
  const audits: Record<Rule, number> = { pair: 0, both: 0, account: 0 };
  const ringFree: Record<Rule, number> = { pair: 0, both: 0, account: 0 };
  for (const j of jobs) {
    const key = j.accounts.join("|");
    const n = (pairs.get(key) ?? 0) + 1;
    pairs.set(key, n);
    const ns = j.accounts.map((a) => {
      const k = (accounts.get(a) ?? 0) + 1;
      accounts.set(a, k);
      return k;
    });
    const forced: Record<Rule, boolean> = { pair: n >= JUDGES.pairAudits, both: ns.every((k) => k >= JUDGES.pairAudits), account: ns.some((k) => k >= JUDGES.pairAudits) };
    for (const r of RULES) {
      // (The lobby ran the pair rule: where it forced none, its audit was the draw's.)
      const audited = r === "pair" ? j.drawn : forced[r] || j.drawn;
      if (audited) audits[r]++;
      else if (j.ring) ringFree[r]++;
    }
  }
  return { jobs: jobs.length, ringJobs: jobs.filter((j) => j.ring).length, audits, ringFree };
}

const seeds = Number(process.argv[2] ?? 3);
const ROUNDS = 80;
const phones = (n: number): Device[] => Array(n).fill("phone");
const SETS: [string, Device[]][] = [
  ["2 phones", phones(2)],
  ["4 phones", phones(4)],
  ["6 phones", phones(6)],
  ["10 phones", phones(10)],
  ["30 phones", phones(30)],
  ["60 phones", phones(60)],
  ["5 computers, 35 phones", [...Array(5).fill("computer"), ...phones(35)]],
  ["20 computers, 40 phones", [...Array(20).fill("computer"), ...phones(40)]],
  ["a ring of 3 alone", Array(3).fill("ring")],
  ["a ring of 5 alone", Array(5).fill("ring")],
  ["a ring of 5, 25 phones", [...Array(5).fill("ring"), ...phones(25)]],
  ["a ring of 5, 55 phones", [...Array(5).fill("ring"), ...phones(55)]],
];
console.log(`Audits a match of ${ROUNDS} agreed jobs (the ring's unaudited jobs, where its lie would stand), ${seeds} seeds each, by rule:\n`);
console.log("| Devices | By pair (shipped) | Both accounts' second | Either account's second |");
console.log("| --- | --- | --- | --- |");
for (const [name, devices] of SETS) {
  const c = { jobs: 0, ringJobs: 0, audits: { pair: 0, both: 0, account: 0 }, ringFree: { pair: 0, both: 0, account: 0 } };
  for (let s = 1; s <= seeds; s++) {
    const m = count(await match(devices, s, ROUNDS));
    c.jobs += m.jobs;
    c.ringJobs += m.ringJobs;
    for (const r of RULES) {
      c.audits[r] += m.audits[r];
      c.ringFree[r] += m.ringFree[r];
    }
  }
  const per = (x: number) => ((x / c.jobs) * ROUNDS).toFixed(x / c.jobs < 0.1 ? 1 : 0);
  const cell = (r: Rule) => `${per(c.audits[r])}${c.ringJobs ? ` (${per(c.ringFree[r])})` : ""}`;
  console.log(`| ${name} | ${cell("pair")} | ${cell("both")} | ${cell("account")} |`);
}
