/**
 * Many judges, the lobby's side (pure helpers; the flow is in lobby.ts). See DECISIONS.md, "Many judges".
 */
import { ENGINE_SERVER, type JudgeConfig } from "@chessroyale/core";
import { jobAllows, legalMoves, type JudgedBoard, type JudgeJob, type JudgeReport, type MoveScore } from "@chessroyale/chess";
import { fallbackTop } from "./squads-bots.ts";

/** The most moves the engine server searches at once (its 400 past it): ENGINE_SERVER.movesMax. */
export const ENGINE_MOVES_MAX = ENGINE_SERVER.movesMax;

/**
 * A position's legal moves in as few groups as the engine server takes (at most ENGINE_MOVES_MAX each), as near equal
 * in size as they can be (17 moves: 6, 6 and 5, never 8, 8 and 1, which would search the lone move eight times as
 * deep), the played move first. Searches of the same position at the same nodes, over about as many moves each, give
 * comparable expected scores, so the groups' answers together score every move.
 */
export function moveGroups(legal: readonly string[], played: string): string[][] {
  const order = [played, ...legal.filter((m) => m !== played)].filter((m) => legal.includes(m));
  const count = Math.ceil(order.length / ENGINE_MOVES_MAX);
  const groups: string[][] = [];
  for (let g = 0, at = 0; g < count; g++) {
    const size = Math.floor(order.length / count) + (g < order.length % count ? 1 : 0);
    groups.push(order.slice(at, at + size));
    at += size;
  }
  return groups;
}

/** What the lobby knows about a device that can judge (by player id). */
export interface JudgeDevice {
  /**
   * Its engine's speed (nodes per second) as the device reports it from its speed check: its own word, so never what judges are drawn
   * by (measuredNps). Read for a boss's checks (a fast tablet) and deep checks on devices (off).
   */
  nps: number;
  strikes: number;
  /**
   * The judge's build its page runs, as it names it with its speed check (duelJudgeVersion). "": none named, or two in one match (a reload
   * after a deploy), so which one its numbers came from isn't known.
   */
  build?: string;
  /** Jobs it has been given, and answered. */
  jobs: number;
  answered: number;
  /** Its last answer times (ms, a job sent to its answer that held together), at most JUDGES.speedSamples: its measured speed. */
  ms?: number[];
  /**
   * Jobs sent to it, still in their window and unanswered, by job id, each with when it was sent (missedWindows takes out the others). A
   * job lost with its connection isn't kept.
   */
  open?: Record<string, number>;
  /** It let a job's whole window pass, and has answered none in time since. */
  quiet?: true;
  /** Windows it let pass this match (jobs sent together are one). */
  misses?: number;
  /** The judged round it was last sent a job in (JudgesRecord.rounds). */
  round?: number;
  /** Why it was struck, for its account's fair-play record (written with the match's results; at most a few). */
  why?: string[];
}

/** Takes out a device's open jobs whose window (`windowMs`) is over: it's quiet, each window counted once. */
export function missedWindows(d: JudgeDevice, now: number, windowMs: number): void {
  const over = Object.entries(d.open ?? {}).filter(([, at]) => now - at >= windowMs);
  if (!over.length) return;
  for (const [job] of over) delete d.open![job];
  d.quiet = true;
  d.misses = (d.misses ?? 0) + new Set(over.map(([, at]) => at)).size;
}

/** How a board's scores were settled. */
export type JudgeHow = "agreed" | "verdict" | "majority" | "audit" | "single" | "fallback" | "none";

/** One board's scoring job in progress (online, many judges). */
export interface JudgeTask {
  boardId: number;
  job: JudgeJob;
  /** The bots' ids, in the job's order. */
  botIds: string[];
  /** Judges answering it now, and everyone ever given it. */
  judges: string[];
  tried: string[];
  /** How many judges it was meant to have (fewer connected: as many as there were). */
  want: number;
  /** When it was sent (and to whom, when). */
  sentAt: number;
  sent: Record<string, number>;
  reports: Record<string, JudgeReport>;
  /** Each report as worked out (null: it didn't hold together). */
  boards: Record<string, JudgedBoard | null>;
  /** After the first answer: how long the second has (then the engine server checks the first alone). */
  waitUntil?: number;
  /**
   * The engine server can't check one judge's answer alone this time (there's none, it refused for the day's budget, it failed, or it's
   * resting after a failure): the other judge keeps its whole window to answer and match (the review of #1194, M1).
   */
  noLone?: true;
  /**
   * Waiting on the engine server (a verdict on a disagreement, a re-check of close calls, an audit of an agreed job, or one judge's
   * answer alone), or with no server, on a third device's second opinion (two of three decide); since when. While it checks one judge's
   * answer alone ("lone"), the other judge's answer can still settle the job first.
   */
  server?: {
    kind: ServerKind;
    id: string;
    at: number;
    /** Moves asked that no device listed (extraMoves): they score, and never blame. */
    extra?: string[];
    /** One judge's answer sent at once, as this pair's agreed job is always audited: the listed moves asked. The partner agreeing, it's their audit. */
    early?: string[];
  };
  done?: { board: JudgedBoard; how: JudgeHow };
  /** A dispute that went to a third device too (its second opinion decides the blame, not distance from the verdict). */
  refereed?: boolean;
  /** Two capable judges re-check the close calls themselves (deep checks on devices). */
  deep?: boolean;
  /** The third device asked, and (settled two of three) the two devices that agreed. */
  refereeBy?: string;
  majorityPair?: string[];
  /** Deep checks: each device's re-check of the close calls, as it comes (by player id). */
  deepReports?: Record<string, MoveScore[]>;
  /** Waiting for these devices' re-checks until then (the quick numbers are settled). */
  awaitDeep?: { from: string[]; until: number };
  /** Two re-checks that disagreed, kept for blame when the engine server's re-check comes. */
  deepBoards?: Record<string, JudgedBoard | null>;
  /** The close calls' re-check on players' devices, the engine server unable to make it (lobby.ts deviceCheck). */
  check?: DeviceCheck;
}

/**
 * A job's close calls re-checked by players' devices, as the engine server can't (lobby.ts deviceCheck): two devices search the same moves
 * at the same nodes, and only numbers both give alike are used. One that differs, is late, leaves or answers junk ends it.
 */
export interface DeviceCheck {
  /** What each device is sent: the job with `again`, its anchor first. */
  job: JudgeJob;
  /** The devices still to answer. */
  waiting: string[];
  /** The answers that hold together and score every move asked, by device. */
  answers: Record<string, MoveScore[]>;
  /** When it ends whatever has come: never past the round's own 15 s. */
  until: number;
  /** Over: the numbers both gave (null: none, the quick numbers stand). */
  found?: MoveScore[] | null;
}

/** The end of a device check's id: the job's, then this. */
export const CHECK_ID = "~check";

/** The UTC day a time is in (the day's searches start again at midnight UTC: engine.ts `today`). */
export const utcDay = (at: number): number => Math.floor(at / 86_400_000);

/** What the lobby waits on the engine server (or a third device) for. */
export type ServerKind = "verdict" | "recheck" | "referee" | "audit" | "lone";

/** Counts for the logs and the harness (reports/many-judges.md). */
export interface JudgeStats {
  jobs: number;
  agreed: number;
  disagreed: number;
  single: number;
  fallback: number;
  invalid: number;
  replaced: number;
  /**
   * Engine server searches: verdicts, checks after the fact (a late answer's dispute), re-checks of close calls, audits of agreed jobs
   * (and those that failed), one judge's answer alone; and ones it couldn't answer.
   */
  serverVerdict: number;
  serverSpot: number;
  serverRecheck: number;
  serverAudit: number;
  auditFailed: number;
  /**
   * Jobs the engine server couldn't check where audits are due: audits drawn it couldn't make (refused, failing or resting), and answers
   * used alone. Each fails closed for the job's judges (LobbyRecord.unaudited).
   */
  auditMissed: number;
  /** Checks put on the residents' host's replay queue because the day's checks were spent (lobby.ts verifyAfter, Dec 4). */
  replayQueued: number;
  serverLone: number;
  serverFailed: number;
  /** Disputes settled by two of three devices (no engine server). */
  majority: number;
  strikes: number;
  benched: number;
  /** Referee answers (a third device on a disagreement) and spot checks that found a judge off. */
  refereed: number;
  spotCaught: number;
  /** Late second answers (after the job was settled on the first): matching it, or not. */
  lateAgreed: number;
  lateDisagreed: number;
  /** Re-checks on devices (deviceCheck, and deep checks where they're on): jobs with one, those that agreed, disagreed, or came too late. */
  deepJobs: number;
  deepAgreed: number;
  deepDisagreed: number;
  deepLate: number;
}

export const emptyStats = (): JudgeStats => ({
  jobs: 0,
  agreed: 0,
  disagreed: 0,
  single: 0,
  fallback: 0,
  invalid: 0,
  replaced: 0,
  serverVerdict: 0,
  serverSpot: 0,
  serverRecheck: 0,
  serverAudit: 0,
  auditFailed: 0,
  auditMissed: 0,
  replayQueued: 0,
  serverLone: 0,
  serverFailed: 0,
  majority: 0,
  strikes: 0,
  benched: 0,
  refereed: 0,
  spotCaught: 0,
  lateAgreed: 0,
  lateDisagreed: 0,
  deepJobs: 0,
  deepAgreed: 0,
  deepDisagreed: 0,
  deepLate: 0,
});

/**
 * A device's speed as the lobby measured it (the outside review of Dec 3): JUDGES.jobNodes over the median of its last answer times, so a
 * claimed speed buys nothing and one quick answer moves it little. None measured yet: `defaultNps`. At least 10,000, at most `maxNps`.
 */
export function measuredNps(d: Pick<JudgeDevice, "ms"> | undefined, cfg: Pick<JudgeConfig, "defaultNps" | "jobNodes" | "maxNps">): number {
  const ms = d?.ms ?? [];
  if (!ms.length) return cfg.defaultNps;
  const s = [...ms].sort((a, b) => a - b);
  const mid = s.length >> 1;
  const median = s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
  return Math.round(Math.max(10_000, Math.min(cfg.maxNps, (cfg.jobNodes * 1000) / Math.max(1, median))));
}

/** A device's weight when judges are drawn: faster devices more often, and less once it has jobs this round. */
export function judgeWeight(nps: number, load: number, cfg: Pick<JudgeConfig, "speedWeight">): number {
  return Math.pow(Math.max(1, nps) / 100_000, cfg.speedWeight) / (1 + load);
}

/**
 * A device that can judge: its seat, its speed, whose it is (`owner`: the account; none: the seat's own) and its class
 * (`kind`: a computer or a phone; none: one class for all).
 */
export interface JudgeCandidate {
  id: string;
  nps: number;
  owner?: string;
  kind?: "computer" | "phone";
  /** It let a whole window pass (JudgeDevice.quiet, or JUDGES.quietMisses of them): drawn only when no other device is left. */
  quiet?: true;
}

const ownerOf = (d: JudgeCandidate) => d.owner ?? d.id;

/** What `drawJudges` reads: the weight, and (each optional, none: no limit) the caps and the class threshold. */
export type DrawConfig = Pick<JudgeConfig, "speedWeight"> & Partial<Pick<JudgeConfig, "maxNps" | "medianCap" | "pairClassMin" | "pairClassShare">>;

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

/**
 * Draws `count` different judges at random by weight, leaving out `exclude`. Never two of one owner, nor one whose owner
 * is excluded: two judges that agree are accepted unchecked, so they must be two people (2026-11-10-device-trust.md).
 * Never beside a device it judged with last round (`apart`: each device's partners then) while anyone else can judge, so two
 * accounts are never the same pair job after job (the outside review of Dec 3, issue 2); the excluded devices count as beside it.
 * A quiet device (JudgeCandidate.quiet) is drawn only once no other is left, last round's partner included.
 * A speed counts at most `maxNps` and `medianCap` times the median of `devices` (a claimed speed buys little in a
 * lobby of phones). Each judge after the first, and the first when `kind` is given (a refill beside a remaining judge),
 * comes from that class (computer with computer) only while the class has `pairClassMin` other owners left, and at least
 * `pairClassShare` of the lobby's owners; else from everyone, so a pair finishes together but a class an attacker fills
 * can't pick the second (2026-11-10-judge-pairing.md).
 */
export function drawJudges(
  rng: () => number,
  devices: readonly JudgeCandidate[],
  count: number,
  cfg: DrawConfig,
  load: Map<string, number> = new Map(),
  exclude: ReadonlySet<string> = new Set(),
  kind?: JudgeCandidate["kind"],
  apart: (id: string) => readonly string[] = () => [],
): string[] {
  const cap = Math.min(cfg.maxNps ?? Infinity, cfg.medianCap && devices.length ? cfg.medianCap * median(devices.map((d) => d.nps)) : Infinity);
  const owners = new Set(devices.filter((d) => exclude.has(d.id)).map(ownerOf));
  let pool = devices.filter((d) => !exclude.has(d.id) && !owners.has(ownerOf(d)));
  const out: string[] = [];
  // (Each device already on the job, or drawn, keeps its last partners off it while others are left.)
  const away = new Set<string>([...exclude].flatMap((id) => apart(id)));
  const minOwners = Math.max(cfg.pairClassMin ?? 1, Math.ceil((cfg.pairClassShare ?? 0) * new Set(devices.map(ownerOf)).size));
  let paired = kind !== undefined;
  while (out.length < count && pool.length) {
    const answering = pool.filter((d) => !d.quiet);
    const able = answering.length ? answering : pool;
    const fresh = able.filter((d) => !away.has(d.id));
    const open = fresh.length ? fresh : able;
    const same = paired ? open.filter((d) => d.kind === kind) : open;
    const from = same.length && new Set(same.map(ownerOf)).size >= minOwners ? same : open;
    const weights = from.map((d) => judgeWeight(Math.min(d.nps, cap), load.get(d.id) ?? 0, cfg));
    const total = weights.reduce((a, b) => a + b, 0);
    let x = rng() * total;
    let i = 0;
    while (i < from.length - 1 && x >= weights[i]!) x -= weights[i++]!;
    const chosen = from[i]!;
    out.push(chosen.id);
    if (!paired) {
      paired = true;
      kind = chosen.kind;
    }
    pool = pool.filter((d) => ownerOf(d) !== ownerOf(chosen));
    for (const id of apart(chosen.id)) away.add(id);
  }
  return out;
}

/**
 * Judges for every board: the costliest jobs first (more picks to score), so they get the pick of the fast devices;
 * each device's weight drops with every job it already has this round, which spreads the work.
 */
export function assignJudges(
  rng: () => number,
  boards: readonly { boardId: number; cost: number }[],
  devices: readonly JudgeCandidate[],
  perJob: number,
  cfg: DrawConfig,
  apart?: (id: string) => readonly string[],
): Map<number, string[]> {
  const load = new Map<string, number>();
  const out = new Map<number, string[]>();
  for (const b of [...boards].sort((x, y) => y.cost - x.cost || x.boardId - y.boardId)) {
    const judges = drawJudges(rng, devices, perJob, cfg, load, new Set(), undefined, apart);
    for (const j of judges) load.set(j, (load.get(j) ?? 0) + 1);
    out.set(b.boardId, judges);
  }
  return out;
}

/**
 * Players whose picks can decide this stage's cut: still in, and within `width` points of the cut line (the
 * stage scores either side of it). Nobody when there's no cut.
 */
export function cutBubble(standings: readonly { id: string; points: number; out: boolean }[], keep: number, width: number): Set<string> {
  const alive = standings.filter((s) => !s.out).sort((a, b) => b.points - a.points);
  if (keep <= 0 || keep >= alive.length) return new Set();
  const line = (alive[keep - 1]!.points + alive[keep]!.points) / 2;
  return new Set(alive.filter((s) => Math.abs(s.points - line) <= width).map((s) => s.id));
}

/** A job's seed for the bots' picks (from the round's key and the board, so the plan and the job agree). */
export function seedFor(key: string, boardId: number): number {
  let h = 2166136261;
  for (const c of `${key}#${boardId}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

// ---------------- The judges' requests in groups the engine container takes ----------------
//
// The container searches at most ENGINE_SERVER.movesMax moves at once (engine/server.mjs answers 400 to more), and a verdict, an audit or
// a lone check names the job's picks, the bots' picks and both judges' top moves: often more than 8 in a crowd (the delta review 3 of
// #1194, M1). Such a request goes in groups, every one with the anchor (the request's first move: the board's best), so each group's
// numbers can be put on the first group's scale. lobby-do.ts serve searches them (engine.ts serverJudgeAt); every test's fake engine
// server answers through the same two functions (test/engine-fake.ts).

/**
 * A request's moves in searches the container takes: one, as asked, when they fit (each move once); else the anchor (`moves[0]`) in every
 * group with near-equal shares of the rest (16 others: the anchor with 6, 5 and 5, never 7, 7 and 2, which would search two moves far
 * deeper than the rest).
 */
export function judgeGroups(moves: readonly string[], max: number = ENGINE_SERVER.movesMax): string[][] {
  const unique = [...new Set(moves)];
  if (unique.length <= max) return unique.length ? [unique] : [];
  const [anchor, ...rest] = unique as [string, ...string[]];
  const count = Math.ceil(rest.length / (max - 1));
  const groups: string[][] = [];
  for (let g = 0, at = 0; g < count; g++) {
    const size = Math.floor(rest.length / count) + (g < rest.length % count ? 1 : 0);
    groups.push([anchor, ...rest.slice(at, at + size)]);
    at += size;
  }
  return groups;
}

/**
 * The groups' answers as one (null if any group has none): the first group's as they are, and each later group's moved by the anchor's
 * difference from the first (kept 0 to 1), its anchor dropped. A group that left the anchor out is taken as it is.
 */
export function mergeGroups(anchor: string | undefined, answers: readonly (readonly MoveScore[] | null)[]): MoveScore[] | null {
  if (!answers.length || answers.some((a) => !a)) return null;
  const at = (a: readonly MoveScore[]) => a.find((m) => m.move === anchor)?.expected;
  const base = at(answers[0]!);
  const out = [...answers[0]!];
  const seen = new Set(out.map((m) => m.move));
  for (const a of answers.slice(1)) {
    const here = at(a!);
    const shift = base !== undefined && here !== undefined ? base - here : 0;
    for (const m of a!) {
      if (seen.has(m.move)) continue;
      seen.add(m.move);
      out.push(shift ? { ...m, expected: Math.min(1, Math.max(0, m.expected + shift)) } : m);
    }
  }
  return out;
}

/**
 * Each group's node count: one search, the request's; split, ENGINE_SERVER.splitSearches searches' nodes shared among the groups, so a
 * split request's time on the container stays well under half its 12 s (the delta review 4 of #1194, M1).
 */
export function groupNodes(nodes: number, groups: number): number {
  return groups <= 1 ? nodes : Math.round((nodes * ENGINE_SERVER.splitSearches) / groups);
}

/**
 * The moves a check asks the engine server besides the `listed` ones (JUDGES.checkExtra): the first `n` of the server's own quick look (no
 * engine: squads-bots.ts fallbackTop) that no device listed and the job allows. Never a move that sets off Sawyer's Saw Swap (`job.swap`):
 * the server scores it as plain chess has it, which could make it the best wrongly.
 */
export function extraMoves(job: JudgeJob, listed: readonly string[], n: number): string[] {
  const max = Math.min(n, ENGINE_MOVES_MAX - 1);
  if (max <= 0) return [];
  const legal = new Set(legalMoves(job.fen));
  const out: string[] = [];
  try {
    for (const { move } of fallbackTop(job.fen, legal.size)) {
      if (out.length >= max) break;
      if (legal.has(move) && !listed.includes(move) && !out.includes(move) && jobAllows(job, move) && !job.swap?.[move]) out.push(move);
    }
  } catch {
    // (A position the quick look can't read, a Chess960 one say: the check goes with the listed moves alone.)
  }
  return out;
}

/** The added moves' search: beside the anchor, at ENGINE_SERVER.extraSearch of the request's nodes; null with none to add. */
export function extraSearch(anchor: string | undefined, extra: readonly string[], nodes: number): { moves: string[]; nodes: number } | null {
  if (anchor === undefined || !extra.length) return null;
  return { moves: [anchor, ...extra], nodes: Math.round(nodes * ENGINE_SERVER.extraSearch) };
}

/** The listed moves' answer with the added search's on its scale (mergeGroups); as it is when that search went unanswered. */
export function withExtra(anchor: string | undefined, listed: MoveScore[] | null, extra: readonly MoveScore[] | null): MoveScore[] | null {
  return listed && extra ? mergeGroups(anchor, [listed, extra]) : listed;
}

/** The engine server's search for the judges and the re-checks: 2M nodes (engine.ts SERVER_RECHECK_NODES). */
export const SERVER_NODES = 2_000_000;

/** A judges' request's node count (lobby-do.ts serve): the server's search shared among the round's boards, at least 400k. */
export function serveNodes(boards: number): number {
  return Math.max(400_000, Math.round(SERVER_NODES / Math.max(1, boards)));
}

/** A judges' check for the residents' host: one the day's checks couldn't cover (lobby.ts verifyAfter), or `own` (distant). The queue: judge-replays.ts. */
export interface JudgeReplay {
  /** The match's id and the job's: "<code>:<lobby created>:<job id>". */
  id: string;
  /**
   * An audit of two devices' agreed numbers (both accounts struck), one device's answer used alone (its account), or two devices' re-check
   * of close calls (both; `board` has those moves alone, as they scored them: lobby.ts replayCheck).
   * `own`: numbers found far from the engine server's, to be worked out again on the devices' own build before any strike (Jan 1).
   */
  kind: "audit" | "lone" | "recheck" | "own";
  /** The match, as its own strikes name it (lobby-do.ts writeResult: "<code>:<created>"). */
  match: string;
  /** The judges' accounts a failed replay strikes: only those whose pages run this build (lobby.ts accountsOf). */
  accounts: string[];
  fen: string;
  /** The request's moves, the board's best first (the groups' anchor), as the live check would have sent them. */
  moves: string[];
  /** The live check's node count (judges.ts serveNodes): split among the groups as the live one is (groupNodes). */
  nodes: number;
  job: JudgeJob;
  /** The numbers that scored the job: the agreed board, or the lone answer's. `own`: the device's, as it sent them. */
  board: JudgedBoard;
  /** An audit's or a lone answer's: the device's numbers as it sent them, where `board` may have been re-checked or trimmed since. */
  sent?: JudgedBoard;
  /** `own`: what was found, for the account's record if the host's numbers differ. */
  why?: string;
}

/** A few moves' scores as a board (a re-check's: no bots, no replies). */
export function scoresBoard(scores: readonly MoveScore[]): JudgedBoard {
  const best = scores.reduce((a, b) => (b.expected > a.expected ? b : a));
  const moves = scores.map((m) => m.move);
  return { bestMove: best.move, bestExpected: best.expected, expectedAfter: Object.fromEntries(scores.map((m) => [m.move, m.expected])), botPicks: [], botPowerUps: [], replies: {}, mates: {}, rechecked: moves };
}
