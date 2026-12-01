/**
 * Ranked 1 v 1's fair play (Eric, Dec 1: "1v1 is exactly where we need the biggest scrutiny"; docs/areas/fairplay.md, "1 v 1";
 * docs/decisions/2026-12-01-duel-detection.md). Every ranked game is checked, and a player whose recent games read as an engine's is
 * flagged for a person: a review (their rank held), never a ban.
 *
 * Where the work runs (CLAUDE.md's computing priorities):
 *   - **Both players' devices**, once the game ends: each scores every position of the game after the book with the judge's search (the
 *     crowd's own job: chess duel/judge.ts) and posts its raw numbers (`acceptJudging`). A player's moves are taken from the other
 *     player's device, never their own; their own device's numbers check it (the browser engine is deterministic, so two honest answers
 *     are identical). A ply the two disagree on is evidence against the player (one device lied): it goes to the engine server first,
 *     and disputes against `duel.disputeWatch` different opponents put them at watch. A ply the other's device never scored is left out
 *     and asks for the engine server; one only the other's device scored (`alone`) counts toward a watch, never a review. Two accounts
 *     on one device count as disputed (the review of #1120, M1, M2, S5).
 *   - **Our residents' program**, in a game against a resident: it scores the person's moves with the same judge on the same engine
 *     build (`residentsJudgeList` / `acceptJudging` through `/api/admin/residents/judge`): ours, so they count as agreed. The person's
 *     device isn't asked. A game it hasn't scored waits `duel.residentWaitHours`, then the engine server (the review's M3).
 *   - **The engine server** (fair play's instance, fairplay-1), when the devices are missing or disagree, or the game is suspicious (the
 *     player at watch or more, reported, an upset, new or fast rising): every legal move in groups of at most 8, within the deep re-check's
 *     day budget (FAIRPLAY.deep.dailySearches) and at most FAIRPLAY.duel.server.daily of it a day, in core's order (duelServerOrder):
 *     reported games and players in review, upsets, new or fast-rising accounts, the rest. What the budget doesn't reach keeps the devices'
 *     numbers; a game waiting when it's purged (RANKED_1V1.gamesKeepDays) is never server-checked.
 * Each side's check is kept on the game's row (`checked`, compact: packDuelMove), the devices' raw numbers only until it settles
 * (`judged`); a side waiting for the engine server has its tier on the row (`server_wait`: tier + 1, 0 not waiting). The player's
 * level (core duelLevel, the fast path included) is worked out again after each check, kept for the review page (`fairplay_duel`), and
 * acted on as far as FAIRPLAY.enforcement lets detection: a watch, or a review.
 */
import { FAIRPLAY, type DuelBack, type DuelLevel, duelAnchor, duelAnchorLevel, duelGameLevel, duelGameSignals, duelLevel, duelMoveRatio, duelServerOrder, duelServerTier, duelSkip, ratingForLoss, type DuelGameInput, type DuelMove, type DuelSource, type DuelVerdict } from "@chessroyale/core";
import { START_FEN, applyMove, legalMoves, stockfishRefuses } from "@chessroyale/chess";
import { duelJudgePlies, duelMoveFromReport, duelMoveFromScores, duelPositions, packDuelMove, packedClasses, unpackDuelMove, type DuelPacked } from "@chessroyale/chess/duel";
import type { JudgeReport } from "@chessroyale/chess";
import type { Sql, User } from "./accounts.ts";
import { caseOf, isResident, logCase, raiseCase } from "./fairplay.ts";
import { ENGINE_MOVES_MAX, dayBudget, giveBudget, moveGroups, searchPosition, takeBudget, type Budget, type DeepSearch } from "./fairplay-deep.ts";

export { ENGINE_MOVES_MAX, moveGroups };

type Color = "w" | "b";
const other = (c: Color): Color => (c === "w" ? "b" : "w");
const DAY = 86_400_000;

/** One checked move as the case page shows it. */
export interface DuelCheckedMove {
  ply: number;
  move: string;
  best: string;
  rank: number;
  loss: number;
  thinkMs: number;
  /** From one device alone (counts toward a watch only). */
  alone?: true;
  /** The human-move check: Maia's chance a person at the game's level plays this move (once priced). */
  person?: number;
  /** A critical moment (a person at that level goes wrong here more often than not), and a move near the engine's best a person almost never finds. */
  crit?: true;
  find?: true;
}

/** The devices' plies for a side: agreed by both devices, the other player's device alone, disputed, never scored by the other's. */
export interface DuelCounts {
  agreed: number;
  alone: number;
  disputed: number;
  missing: number;
}

/**
 * A side's check as stored (`checked`, by side): who checked (`src`; missing: the engine server, a check from before Dec 1), whether it's
 * done, when, the moves (`m`, packed; before Dec 1 `moves`), the devices' counts, and why the engine server is wanted (`want`) at which
 * tier (`t`). `u`: the plies of `m` one device sent alone (unverified). `sd`: the two accounts share a device (every ply disputed). `p`:
 * the engine server's moves so far, while its check isn't done (the devices' `m` stands until it is: the review's S1). `f`: the server's
 * failed tries on it (`duel.server.failTries` and it stops waiting: S2), and when it last failed (`fl`: it waits behind its tier's
 * others, the delta review's S-b). `dv`: both devices' numbers for each disputed ply, kept until the engine server checks the side; `dr`:
 * whose numbers the server's agree with ("own": the mover's device, so the scorer's lied; "theirs": the scorer's; "both": it can't tell).
 * A dispute is charged to both accounts until then (the delta review's D1).
 */
interface Stored {
  /**
   * The human-move check: the level the side is read against and their rating `human.anchor.games` games before (set as it settles);
   * `hi`: that level is past Maia's range, read with a settled deviation (only one game's bars read the game: the v2 review's V2, N1).
   */
  L?: number;
  A?: number | null;
  hi?: 1;
  /** Maia's chances for the side's moves at `L` (`h`), and at the look-back's level (`hbL` asked, `hb` priced): our residents' program's. */
  h?: Prices;
  hb?: Prices;
  hbL?: number;
  /** When our residents' program last failed to price the side at `L` (`hf`) or at `hbL` (`hbf`): it's listed last (the v2 review's S4). */
  hf?: number;
  hbf?: number;
  src?: DuelSource;
  done: boolean;
  at: number;
  m?: DuelPacked[];
  moves?: DuelCheckedMove[];
  n?: DuelCounts;
  want?: string | null;
  t?: number;
  u?: number[];
  sd?: 1;
  p?: DuelPacked[];
  f?: number;
  fl?: number;
  dv?: Record<string, [DuelPacked, DuelPacked]>;
  dr?: DisputeSide;
}
type DisputeSide = "own" | "theirs" | "both";
/** Maia's chances at level `L`, by ply: [near the engine's best, good, the move played] (the human-move check's numbers). */
interface Prices {
  L: number;
  v: Record<string, [number, number, number]>;
}
type Checks = Partial<Record<Color, Stored>>;

/** A game's check for one side, read: its moves in full (`alone` on those one device sent alone). */
export interface DuelCheck {
  src: DuelSource;
  moves: DuelMove[];
  done: boolean;
  at: number;
  n: DuelCounts | null;
  want: string | null;
  /** The two accounts share a device (every ply counted as disputed). */
  sameDevice?: boolean;
  /** The engine server's moves so far while its check isn't done (the devices' moves stand until it is). */
  serverSoFar?: number;
  /** A dispute's side, once the engine server checked it: whose device its numbers agree with (D1). */
  disputeSide?: DisputeSide;
}

const parseJson = <T>(s: string | null): T | null => {
  try {
    const v = s ? (JSON.parse(s) as T) : null;
    return v && typeof v === "object" ? v : null;
  } catch {
    return null;
  }
};

/** A move with Maia's chances from `prices` (when they were taken at `level`). */
function priced(m: DuelMove, prices: Prices | undefined, level: number | undefined): DuelMove {
  const v = prices && prices.L === level ? prices.v[String(m.ply)] : undefined;
  return v ? { ...m, human: [v[0], v[1]], humanPlayed: v[2] } : m;
}

function readCheck(s: Stored | undefined, moves: readonly string[], times: readonly number[], back = false): DuelCheck | null {
  if (!s) return null;
  const alone = new Set(s.u ?? []);
  const list = s.m
    ? s.m
        .map((p) => unpackDuelMove(p, moves, times))
        .filter((m): m is DuelMove => !!m)
        .map((m) => (alone.has(m.ply) ? { ...m, alone: true } : m))
        .map((m) => (back ? priced(m, s.hb, s.hbL) : priced(m, s.h, s.L)))
    : (s.moves ?? []).map((m) => ({ ply: m.ply, move: m.move, best: m.best, loss: m.loss, rank: m.rank, bestExp: 0.5, gap: null, near: 1, legal: 2, thinkMs: m.thinkMs }));
  return { src: s.src ?? "server", moves: list, done: !!s.done, at: s.at, n: s.n ?? null, want: s.want ?? null, sameDevice: !!s.sd, ...(s.p ? { serverSoFar: s.p.length } : {}), ...(s.dr ? { disputeSide: s.dr } : {}) };
}

/**
 * Disputed plies charged to each account (the delta review of #1120, D1: a dispute proves only that one of the two devices lied): to the
 * mover (their own device's numbers for their moves) and to the scorer (the other device's), both until the engine server checks the side,
 * then only to the one whose numbers it disagrees with ("both" while it can't tell). Never between two accounts on one device (S5: that's
 * no one device's word against another's).
 */
function disputesOf(s: Stored | undefined): { mover: number; scorer: number } {
  const n = s && !s.sd ? (s.n?.disputed ?? 0) : 0;
  return { mover: s?.dr === "own" ? 0 : n, scorer: s?.dr === "theirs" ? 0 : n };
}

/**
 * Whose numbers the engine server's agree with on a side's disputed plies: each ply votes for the device whose loss for the played move
 * is nearer the server's (by more than `duel.disputeTie` points; nearer is no vote), and the side goes with the most votes ("both" on a
 * tie: the server can't tell which device lied).
 */
export function disputeSide(server: readonly DuelPacked[], dv: Record<string, [DuelPacked, DuelPacked]>): DisputeSide {
  const by = new Map(server.map((p) => [p[0], p]));
  let own = 0;
  let theirs = 0;
  for (const [ply, [o, t]] of Object.entries(dv)) {
    const sv = by.get(Number(ply));
    if (!sv) continue;
    const dOwn = Math.abs(sv[2] - o[2]);
    const dTheirs = Math.abs(sv[2] - t[2]);
    if (Math.abs(dOwn - dTheirs) <= FAIRPLAY.duel.disputeTie) continue;
    if (dOwn < dTheirs) own++;
    else theirs++;
  }
  return own > theirs ? "own" : theirs > own ? "theirs" : "both";
}

/** A side's check as core's duelLevel reads it (null: not done). `opp`: the other side's stored check (the disputes this side's device caused). */
function inputOf(row: Pick<GameRow, "id" | "white_id" | "black_id" | "result" | "ended_at" | "pre">, c: Color, check: DuelCheck | null, mine: Stored | undefined, opp: Stored | undefined): DuelGameInput | null {
  if (!check?.done) return null;
  const pre = parseJson<Pre>(row.pre) ?? {};
  const server = check.src === "server";
  return {
    id: row.id,
    at: row.ended_at,
    moves: check.moves,
    source: check.src,
    score: scoreOf(row.result, c),
    rating: pre[c]?.r ?? null,
    opp: pre[other(c)]?.r ?? null,
    rd: pre[c]?.rd ?? null,
    oppId: c === "w" ? row.black_id : row.white_id,
    // (Charged to both accounts until the server says whose device lied: D1.)
    disputed: disputesOf(mine).mover,
    caused: disputesOf(opp).scorer,
    missing: server ? 0 : (check.n?.missing ?? 0),
    level: mine?.L ?? null,
    anchor: mine?.A ?? null,
    // (Past Maia's range: one game's bars only, V2. A side from before the level was kept: from its rating.)
    ...(mine?.L !== undefined ? { above: mine.hi === 1 } : {}),
  };
}

/** What the reviewer reads first: moves checked, how many were near the engine's best, the average loss and the strength it shows. */
export function duelCheckSummary(c: DuelCheck | null): { checked: number; best: number; avgLoss: number | null; strength: number | null } {
  if (!c?.moves.length) return { checked: 0, best: 0, avgLoss: null, strength: null };
  const avg = c.moves.reduce((s, m) => s + m.loss, 0) / c.moves.length;
  return { checked: c.moves.length, best: c.moves.filter((m) => m.rank === 1 || m.loss <= FAIRPLAY.deep.nearBestLoss).length, avgLoss: Math.round(avg * 10) / 10, strength: ratingForLoss(avg) };
}

/** Each side's rating, deviation and games before the game (recordDuel's `pre`). */
type Pre = Partial<Record<Color, { r: number; rd: number; g: number }>>;

interface GameRow {
  id: string;
  white_id: string;
  black_id: string;
  result: string;
  moves: string;
  times: string;
  ended_at: number;
  checked: string | null;
  pre: string | null;
}
const GAME_COLS = "id, white_id, black_id, result, moves, times, ended_at, checked, pre";
const splitMoves = (r: Pick<GameRow, "moves">) => (r.moves ? r.moves.split(" ") : []);
const splitTimes = (r: Pick<GameRow, "times">) => (r.times ? r.times.split(",").map(Number) : []);
const scoreOf = (result: string, c: Color): number | null => (result === "1/2-1/2" ? 0.5 : result === "1-0" ? (c === "w" ? 1 : 0) : result === "0-1" ? (c === "b" ? 1 : 0) : null);

// ---------------- The devices ----------------

/** What a device is asked to score once a ranked game ends (its outcome's `judge`): the game and the plies. */
export function judgeRequest(gameId: string, moves: readonly string[]): { game: string; plies: number[] } | null {
  const plies = duelJudgePlies(moves);
  return plies.length ? { game: gameId, plies } : null;
}

/** Which of a game's players are residents (users.resident), one read. */
async function residentsOf(sql: Sql, ids: readonly string[]): Promise<Set<string>> {
  const rows = await sql.all<{ id: string }>(`SELECT id FROM users WHERE resident = 1 AND id IN (${ids.map(() => "?").join(", ")})`, ...ids);
  return new Set(rows.map((r) => r.id));
}

/**
 * What each player's device is asked to score once a ranked game ends (duel-do.ts, the outcome's `judge`): between two people, both
 * devices every ply. Against a resident, neither: our residents' program scores the person's moves (`residentsJudgeList`), and the
 * person's own device has nothing to add. Between two residents nobody is checked: the game is marked settled at once.
 */
export async function judgeAsks(sql: Sql, game: { id: string; moves: readonly string[]; players: { w: string; b: string } }): Promise<{ w?: { game: string; plies: number[] }; b?: { game: string; plies: number[] } }> {
  const req = judgeRequest(game.id, game.moves);
  if (!req) return {};
  const residents = await residentsOf(sql, [game.players.w, game.players.b]);
  if (residents.size === 2) await sql.run("UPDATE ranked_1v1_games SET fair_at = ended_at WHERE id = ? AND fair_at IS NULL", game.id);
  return residents.size ? {} : { w: req, b: req };
}

/** The most a device posts at once (POST /api/1v1/judge): its body's size and plies. */
export const JUDGE_BODY_MAX = 600_000;

type Judged = Partial<Record<Color, Record<string, DuelPacked>>>;

/**
 * Whether every number a game waits for is in: each person's plies from the other side (a person's device, or the residents' program for
 * a resident), and, from a person, their own device's for their own plies (the check). A resident's side waits for nothing.
 */
function allIn(judged: Judged, plies: readonly number[], resident: Record<Color, boolean>): boolean {
  return (["w", "b"] as const).every((c) => {
    if (resident[c]) return true;
    const mine = plies.filter((p) => p % 2 === (c === "w" ? 0 : 1));
    return mine.every((p) => judged[other(c)]?.[String(p)] && (resident[other(c)] || judged[c]?.[String(p)]));
  });
}

/**
 * A device's numbers for some of a finished game's plies (POST /api/1v1/judge, `{ game, reports: { [ply]: JudgeReport } }`; our residents'
 * program through /api/admin/residents/judge as the game's resident): only a player in the game, only while it hasn't settled; each report
 * worked out by the judge's own code (a report that doesn't hold together is dropped), kept under the poster's side. Once every number
 * the game waits for is in, it settles at once (else the schedule settles it `duel.settleMinutes` after it ended, or
 * `duel.residentWaitHours` for a resident's game). Answers only whether it has settled: never what was kept (the review's N2).
 */
export async function acceptJudging(sql: Sql, user: Pick<User, "id">, body: unknown, now: number): Promise<{ ok: true; settled: boolean } | { ok: false; status: number; message: string }> {
  const b = body as { game?: unknown; reports?: unknown } | null;
  if (!b || typeof b.game !== "string" || !b.reports || typeof b.reports !== "object") return { ok: false, status: 400, message: "Bad request" };
  const row = await sql.first<GameRow & { fair_at: number | null; judged: string | null }>(`SELECT ${GAME_COLS}, fair_at, judged FROM ranked_1v1_games WHERE id = ?`, b.game);
  const side: Color | null = row?.white_id === user.id ? "w" : row?.black_id === user.id ? "b" : null;
  if (!row || !side) return { ok: false, status: 404, message: "Not found" };
  // (Settled already, or from before the checks: nothing more is taken.)
  if (row.fair_at !== null || row.pre === null) return { ok: true, settled: true };
  const moves = splitMoves(row);
  const plies = duelJudgePlies(moves);
  const wanted = new Set(plies);
  const fens = duelPositions(moves);
  const patch: Record<string, DuelPacked> = {};
  for (const [key, report] of Object.entries(b.reports as Record<string, unknown>).slice(0, FAIRPLAY.duel.maxPlies)) {
    const ply = Number(key);
    if (!Number.isInteger(ply) || !wanted.has(ply)) continue;
    let m: ReturnType<typeof duelMoveFromReport> = null;
    try {
      m = duelMoveFromReport(fens[ply]!, moves[ply]!, ply, moves[ply - 1] ?? null, report as JudgeReport);
    } catch {
      m = null;
    }
    if (m) patch[String(ply)] = packDuelMove(m);
  }
  if (Object.keys(patch).length) await sql.run("UPDATE ranked_1v1_games SET judged = json_patch(COALESCE(judged, '{}'), ?) WHERE id = ? AND fair_at IS NULL", JSON.stringify({ [side]: patch }), row.id);
  // Every number it waits for is in: settled now.
  const now2 = await sql.first<{ judged: string | null; fair_at: number | null }>("SELECT judged, fair_at FROM ranked_1v1_games WHERE id = ?", row.id);
  if (now2?.fair_at !== null) return { ok: true, settled: true };
  const residents = await residentsOf(sql, [row.white_id, row.black_id]);
  const all = allIn(parseJson<Judged>(now2.judged) ?? {}, plies, { w: residents.has(row.white_id), b: residents.has(row.black_id) });
  return { ok: true, settled: all ? await settleGame(sql, row.id, now) : false };
}

/** The most games the residents' program is handed at once, and the most rows a list reads to find them (it filters before its limit). */
const RESIDENT_LIST_MAX = 20;
const RESIDENT_SCAN = 100;

/** A game's slot among the program's judge loops (one per core: the delta review's N-a), so two loops never score the same game. */
const slotOf = (id: string, slots: number) => [...id].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7) % slots;

/**
 * The residents' program's list (GET /api/admin/residents/judge, residents.ts): games between a resident and a person whose person's
 * plies the resident's side hasn't scored, the oldest first: the game, its moves and the plies to score. It scores them with the judge's
 * own job on the same engine build as the app's and posts the numbers back as the resident (`residentJudging`). Restart-safe: a game it
 * never got to is still listed until it settles (`duel.residentWaitHours`, then the engine server), and after that while the person's side
 * waits for the server as missing (the program's late numbers still count: the delta review's S-c). The list filters before its limit
 * (fully scored games never hide the next), and a listed game with nothing left to score is settled right here. `slot`: the program's
 * judge loop of `slots` (N-a).
 */
export async function residentsJudgeList(sql: Sql, limit = 5, now = Date.now(), slot: { k: number; n: number } | null = null): Promise<{ games: { game: string; moves: string[]; plies: number[] }[] }> {
  const want = Math.max(1, Math.min(RESIDENT_LIST_MAX, Math.floor(limit)));
  const mine = (id: string) => !slot || slot.n <= 1 || slotOf(id, slot.n) === slot.k;
  type Row = { id: string; white_id: string; black_id: string; moves: string; judged: string | null; checked: string | null; rw: number | null; rb: number | null };
  const people = `JOIN users w ON w.id = g.white_id JOIN users b ON b.id = g.black_id`;
  const xor = `(COALESCE(w.resident, 0) = 1) != (COALESCE(b.resident, 0) = 1)`;
  const games: { game: string; moves: string[]; plies: number[] }[] = [];
  const open = await sql.all<Row>(
    `SELECT g.id, g.white_id, g.black_id, g.moves, g.judged, g.checked, w.resident AS rw, b.resident AS rb FROM ranked_1v1_games g ${people}
     WHERE g.fair_at IS NULL AND g.pre IS NOT NULL AND ${xor} ORDER BY g.ended_at LIMIT ?`,
    RESIDENT_SCAN,
  );
  for (const r of open) {
    if (games.length >= want) break;
    if (!mine(r.id)) continue;
    const moves = splitMoves(r);
    const person: Color = r.rw === 1 ? "b" : "w";
    const scored = parseJson<Judged>(r.judged)?.[other(person)] ?? {};
    const plies = duelJudgePlies(moves).filter((p) => p % 2 === (person === "w" ? 0 : 1) && !scored[String(p)]);
    // (Everything scored, yet not settled (a settle that stopped halfway): settled now, so it never hides the next.)
    if (!plies.length) await settleGame(sql, r.id, now);
    else games.push({ game: r.id, moves, plies });
  }
  if (games.length < want) {
    // (Settled as missing past the residents' wait, the person's side still waiting for the engine server: the late numbers count.)
    const late = await sql.all<Row>(
      `SELECT g.id, g.white_id, g.black_id, g.moves, g.judged, g.checked, w.resident AS rw, b.resident AS rb FROM ranked_1v1_games g ${people}
       WHERE g.server_wait > 0 AND g.fair_at IS NOT NULL AND ${xor} ORDER BY g.ended_at LIMIT ?`,
      RESIDENT_SCAN,
    );
    for (const r of late) {
      if (games.length >= want) break;
      if (!mine(r.id)) continue;
      const person: Color = r.rw === 1 ? "b" : "w";
      const s = (parseJson<Checks>(r.checked) ?? {})[person];
      if (!s || s.src !== "resident" || !s.n?.missing || !s.want) continue;
      const moves = splitMoves(r);
      const have = new Set((s.m ?? []).map((p) => p[0]));
      const plies = duelJudgePlies(moves).filter((p) => p % 2 === (person === "w" ? 0 : 1) && !have.has(p));
      if (plies.length) games.push({ game: r.id, moves, plies });
    }
  }
  return { games };
}

/**
 * The residents' program's late numbers for a game that settled with the person's plies missing (past `duel.residentWaitHours`), while
 * the person's side still waits for the engine server (S-c): each report worked out as any, added to the side's check as agreed; with
 * nothing missing any more the side stops waiting, and the person's level is worked out again. True while it still takes more.
 */
async function lateResident(sql: Sql, row: GameRow, person: Color, reports: Record<string, unknown>, now: number): Promise<boolean> {
  const checks = parseJson<Checks>(row.checked) ?? {};
  const s = checks[person];
  if (!s || s.src !== "resident" || !s.n?.missing || !s.want) return false;
  const moves = splitMoves(row);
  const fens = duelPositions(moves);
  const have = new Set((s.m ?? []).map((p) => p[0]));
  const wanted = new Set(duelJudgePlies(moves).filter((p) => p % 2 === (person === "w" ? 0 : 1) && !have.has(p)));
  const add: DuelPacked[] = [];
  for (const [key, report] of Object.entries(reports).slice(0, FAIRPLAY.duel.maxPlies)) {
    const ply = Number(key);
    if (!Number.isInteger(ply) || !wanted.has(ply)) continue;
    let m: ReturnType<typeof duelMoveFromReport> = null;
    try {
      m = duelMoveFromReport(fens[ply]!, moves[ply]!, ply, moves[ply - 1] ?? null, report as JudgeReport);
    } catch {
      m = null;
    }
    if (m) add.push(packDuelMove(m));
  }
  if (!add.length) return true;
  const missing = s.n.missing - add.length;
  const next: Stored = { ...s, m: [...(s.m ?? []), ...add].sort((a, b) => a[0] - b[0]), n: { ...s.n, agreed: s.n.agreed + add.length, missing }, at: now };
  // (Nothing missing: the side stops waiting, unless the server already started it, which then finishes what it began.)
  if (missing <= 0 && !s.p) {
    delete next.want;
    delete next.t;
  }
  checks[person] = next;
  await sql.run("UPDATE ranked_1v1_games SET checked = ?, human_wait = 1 WHERE id = ?", JSON.stringify(checks), row.id);
  await sql.run(
    `UPDATE ranked_1v1_games SET server_wait = CASE WHEN json_extract(checked, '$.w.want') IS NULL AND json_extract(checked, '$.b.want') IS NULL THEN 0 ELSE server_wait END WHERE id = ?`,
    row.id,
  );
  await duelRelevel(sql, person === "w" ? row.white_id : row.black_id, now);
  return missing > 0;
}

/** The residents' program's numbers for a game (POST /api/admin/residents/judge, `{ game, reports }`): taken as the game's resident's. */
export async function residentJudging(sql: Sql, body: unknown, now: number): Promise<{ ok: true; settled: boolean } | { ok: false; status: number; message: string }> {
  const game = (body as { game?: unknown } | null)?.game;
  if (typeof game !== "string") return { ok: false, status: 400, message: "Bad request" };
  const r = await sql.first<{ white_id: string; black_id: string; rw: number | null; rb: number | null }>(
    "SELECT g.white_id, g.black_id, w.resident AS rw, b.resident AS rb FROM ranked_1v1_games g LEFT JOIN users w ON w.id = g.white_id LEFT JOIN users b ON b.id = g.black_id WHERE g.id = ?",
    game,
  );
  // (Only a game between a resident and a person: the program never speaks for a person, nor checks a resident.)
  if (!r || (r.rw === 1) === (r.rb === 1)) return { ok: false, status: 404, message: "Not found" };
  const reports = (body as { reports?: unknown } | null)?.reports;
  // (A game already settled as missing: its late numbers, S-c.)
  const settled = await sql.first<GameRow & { fair_at: number | null }>(`SELECT ${GAME_COLS}, fair_at FROM ranked_1v1_games WHERE id = ?`, game);
  if (settled?.fair_at !== null && settled?.fair_at !== undefined && reports && typeof reports === "object") {
    return { ok: true, settled: !(await lateResident(sql, settled, r.rw === 1 ? "b" : "w", reports as Record<string, unknown>, now)) };
  }
  return acceptJudging(sql, { id: r.rw === 1 ? r.white_id : r.black_id }, body, now);
}

// ---------------- The human-move check: our residents' program prices the moves ----------------

/** One side's moves for our residents' program to price: Maia's chances at `level` (its opponent read at the same level) for each ply's scored moves. */
export interface HumanAsk {
  game: string;
  side: Color;
  moves: string[];
  level: number;
  /** The look-back's level (the side's `hb`), not the game's own (`h`). */
  back: boolean;
  plies: { ply: number; near: string[]; good: string[] }[];
}

/** A side's plies not yet priced at `level` (only those whose scored moves were kept: a pick from before the check can't be priced). */
function unpriced(s: Stored, prices: Prices | undefined, level: number): { ply: number; near: string[]; good: string[] }[] {
  const have = prices?.L === level ? prices.v : {};
  const out: { ply: number; near: string[]; good: string[] }[] = [];
  for (const p of s.m ?? []) {
    const c = packedClasses(p);
    if (c && !have[String(p[0])]) out.push({ ply: p[0], ...c });
  }
  return out;
}

/** What a side still asks of the program: its own level's prices, and the look-back's; `failed`: the program failed on it last time. */
function asksOf(s: Stored | undefined): { back: boolean; level: number; failed: boolean; plies: ReturnType<typeof unpriced> }[] {
  if (!s?.done || !s.m?.length) return [];
  const out: { back: boolean; level: number; failed: boolean; plies: ReturnType<typeof unpriced> }[] = [];
  if (s.L !== undefined) out.push({ back: false, level: s.L, failed: s.hf !== undefined, plies: unpriced(s, s.h, s.L) });
  if (s.hbL !== undefined) out.push({ back: true, level: s.hbL, failed: s.hbf !== undefined, plies: unpriced(s, s.hb, s.hbL) });
  return out.filter((a) => a.plies.length);
}

/**
 * An ask's place in the pricing list (the v2 review's S3 and S4): 1 a side's own prices (a new game's, or one the engine server checked:
 * a flag may wait on it), 2 the look-back's (earlier games, at most `human.back.games` a player), 3 an ask the program failed on (last,
 * so one it can't price never holds up the rest). A game's `human_wait` is its sides' first; 0 when nothing is left to price.
 */
const askOrder = (a: { back: boolean; failed: boolean }) => (a.failed ? 3 : a.back ? 2 : 1);
function humanWaitOf(checks: Checks): number {
  const ks = (["w", "b"] as const).flatMap((c) => asksOf(checks[c]).map(askOrder));
  return ks.length ? Math.min(...ks) : 0;
}

/**
 * The residents' program's pricing list (GET /api/admin/residents/human, residents.ts): settled games' sides whose moves aren't priced
 * yet, in `human_wait`'s order (askOrder: sides' own prices, then the look-back's, then those it failed on), the oldest first within each,
 * each with its level (Maia reads its opponent at the same level) and every ply's scored moves near the best and good. A row with nothing left to price leaves
 * the list. `slot`: the program's loop of `slots` (as the judge's: N-a).
 */
export async function residentsHumanList(sql: Sql, limit = 3, slot: { k: number; n: number } | null = null): Promise<{ sides: HumanAsk[] }> {
  const want = Math.max(1, Math.min(RESIDENT_LIST_MAX, Math.floor(limit)));
  const rows = await sql.all<GameRow & { human_wait: number }>(`SELECT ${GAME_COLS}, human_wait FROM ranked_1v1_games WHERE human_wait > 0 ORDER BY human_wait, ended_at LIMIT ?`, RESIDENT_SCAN);
  const sides: (HumanAsk & { order: number; at: number })[] = [];
  for (const r of rows) {
    if (slot && slot.n > 1 && slotOf(r.id, slot.n) !== slot.k) continue;
    const checks = parseJson<Checks>(r.checked) ?? {};
    const asks = (["w", "b"] as const).flatMap((c) => asksOf(checks[c]).map((a) => ({ ...a, c })));
    // (Its place kept true: nothing left, or a place that moved.)
    const w = humanWaitOf(checks);
    if (w !== r.human_wait) await sql.run("UPDATE ranked_1v1_games SET human_wait = ? WHERE id = ?", w, r.id);
    for (const a of asks) sides.push({ game: r.id, side: a.c, moves: splitMoves(r), level: a.level, back: a.back, plies: a.plies, order: askOrder(a), at: r.ended_at });
  }
  return { sides: sides.sort((a, b) => a.order - b.order || a.at - b.at).slice(0, want).map(({ order: _o, at: _a, ...x }) => x) };
}

/**
 * The residents' program's prices for a side (POST /api/admin/residents/human, `{ game, side, level, back, prices: { [ply]: [near, good,
 * played] } }`): Maia's chances at the level asked (any other level is refused: the side's level moved on), each a probability and near +
 * good at most 1, kept on the side (`h`, or `hb` for the look-back). With nothing left to price the game leaves the list; the player's
 * level is worked out again (one game can be enough: the fast path).
 */
export async function residentHuman(sql: Sql, body: unknown, now: number): Promise<{ ok: true; done: boolean } | { ok: false; status: number; message: string }> {
  const b = body as { game?: unknown; side?: unknown; level?: unknown; back?: unknown; prices?: unknown; failed?: unknown } | null;
  const failed = b?.failed === true;
  if (!b || typeof b.game !== "string" || (b.side !== "w" && b.side !== "b") || typeof b.level !== "number" || (!failed && (!b.prices || typeof b.prices !== "object"))) return { ok: false, status: 400, message: "Bad request" };
  const c = b.side as Color;
  const row = await sql.first<GameRow>(`SELECT ${GAME_COLS} FROM ranked_1v1_games WHERE id = ?`, b.game);
  const s = row ? (parseJson<Checks>(row.checked) ?? {})[c] : undefined;
  if (!row || !s?.done) return { ok: false, status: 404, message: "Not found" };
  const back = b.back === true;
  const level = back ? s.hbL : s.L;
  if (level === undefined || level !== b.level) return { ok: false, status: 409, message: "Not at that level" };
  // (The program couldn't price it: marked, and listed after everything else until it can. The v2 review's S4. Its own level's: the
  // player's level worked out again, which it no longer holds: the delta review's N3.)
  if (failed) {
    await sql.run(`UPDATE ranked_1v1_games SET checked = json_set(checked, '$.${c}.${back ? "hbf" : "hf"}', ?) WHERE id = ?`, now, row.id);
    const fresh = parseJson<Checks>((await sql.first<{ checked: string | null }>("SELECT checked FROM ranked_1v1_games WHERE id = ?", row.id))?.checked ?? null) ?? {};
    await sql.run("UPDATE ranked_1v1_games SET human_wait = ? WHERE id = ?", humanWaitOf(fresh), row.id);
    if (!back) await duelRelevel(sql, c === "w" ? row.white_id : row.black_id, now);
    return { ok: true, done: false };
  }
  const want = new Set(unpriced(s, back ? s.hb : s.h, level).map((p) => p.ply));
  const was = back ? s.hb : s.h;
  const v: Prices["v"] = was?.L === level ? { ...was.v } : {};
  for (const [key, x] of Object.entries(b.prices as Record<string, unknown>)) {
    if (!want.has(Number(key)) || !Array.isArray(x) || x.length !== 3) continue;
    const [near, good, played] = x as unknown[];
    if (![near, good, played].every((n) => typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 1) || (near as number) + (good as number) > 1.0001) continue;
    const r4 = (n: unknown) => Math.round((n as number) * 10_000) / 10_000;
    v[key] = [r4(near), r4(good), r4(played)];
  }
  // (Priced: its failure mark goes.)
  await sql.run(`UPDATE ranked_1v1_games SET checked = json_remove(json_set(checked, '$.${c}.${back ? "hb" : "h"}', json(?)), '$.${c}.${back ? "hbf" : "hf"}') WHERE id = ?`, JSON.stringify({ L: level, v }), row.id);
  const fresh = await sql.first<{ checked: string | null }>("SELECT checked FROM ranked_1v1_games WHERE id = ?", row.id);
  const checks = parseJson<Checks>(fresh?.checked ?? null) ?? {};
  const wait = humanWaitOf(checks);
  const done = wait === 0;
  await sql.run("UPDATE ranked_1v1_games SET human_wait = ? WHERE id = ?", wait, row.id);
  await duelRelevel(sql, c === "w" ? row.white_id : row.black_id, now);
  return { ok: true, done };
}

/** A player's rating and deviation before each of their last checked games, oldest first (fairplay_duel_trail). */
type Trail = [number, number][];

async function trailOf(sql: Sql, userId: string): Promise<Trail> {
  const t = parseJson<Trail>((await sql.first<{ trail: string }>("SELECT trail FROM fairplay_duel_trail WHERE user_id = ?", userId))?.trail ?? null);
  return Array.isArray(t) ? t.filter((x) => Array.isArray(x) && x.length === 2 && x.every((v) => typeof v === "number" && Number.isFinite(v))) : [];
}

/** Keeps the newest `human.anchor.games` of a trail. */
async function saveTrail(sql: Sql, userId: string, trail: Trail): Promise<void> {
  const kept = trail.slice(-FAIRPLAY.duel.human.anchor.games);
  await sql.run("INSERT INTO fairplay_duel_trail (user_id, trail) VALUES (?, ?) ON CONFLICT (user_id) DO UPDATE SET trail = excluded.trail", userId, JSON.stringify(kept));
}

/**
 * After a person's decision on their case, the top of their rating then (the v2 review's S2): the rating and deviation before their first
 * ranked game after it (ratings move only with games), plus `human.anchor.rdTimes` deviations. A level is never below it, so a cleared
 * improver isn't read as the player they were before the decision. Null without a decision.
 */
async function decisionTop(sql: Sql, userId: string): Promise<number | null> {
  const at = (await caseOf(sql, userId))?.decided_at ?? null;
  if (at === null) return null;
  const g = await sql.first<{ white_id: string; pre: string | null }>(
    "SELECT white_id, pre FROM ranked_1v1_games WHERE (white_id = ?1 OR black_id = ?1) AND ended_at > ?2 AND pre IS NOT NULL ORDER BY ended_at LIMIT 1",
    userId,
    at,
  );
  const p = g ? parseJson<Pre>(g.pre)?.[g.white_id === userId ? "w" : "b"] : undefined;
  return p ? p.r + FAIRPLAY.duel.human.anchor.rdTimes * p.rd : null;
}

/** Whether two accounts share a device marker (fairplay_devices): one person's two accounts can't check each other (the review's S5). */
async function sameDevice(sql: Sql, a: string, b: string): Promise<boolean> {
  return !!(await sql.first("SELECT 1 AS n FROM fairplay_devices x JOIN fairplay_devices y ON y.device = x.device WHERE x.user_id = ? AND y.user_id = ? LIMIT 1", a, b));
}

/**
 * A game's check from the numbers in, for each person: the other side's number for each of their plies (a person's device, or the
 * residents' program: ours, so it counts as agreed), checked against their own device's. Agreed counts; one the other's device sent
 * alone counts toward a watch only (`u`); a ply their own device disputed is evidence against them and goes to the engine server first;
 * a ply never scored is left out and asks for the server. Two accounts sharing a device: every ply disputed. A resident's side isn't
 * checked. Then each person's level again, and whether the engine server is wanted for their side, at which tier (core's tiers).
 * False if it had settled.
 */
export async function settleGame(sql: Sql, id: string, now: number): Promise<boolean> {
  const row = await sql.first<GameRow & { fair_at: number | null; judged: string | null }>(`SELECT ${GAME_COLS}, fair_at, judged FROM ranked_1v1_games WHERE id = ?`, id);
  if (!row || row.fair_at !== null) return false;
  const moves = splitMoves(row);
  const judged = parseJson<Judged>(row.judged) ?? {};
  const checks = parseJson<Checks>(row.checked) ?? {};
  const plies = duelJudgePlies(moves);
  const residents = await residentsOf(sql, [row.white_id, row.black_id]);
  const resident = { w: residents.has(row.white_id), b: residents.has(row.black_id) };
  const shared = !residents.size && (await sameDevice(sql, row.white_id, row.black_id));
  const people = (["w", "b"] as const).filter((c) => !resident[c]);
  for (const c of people) {
    // (A side the engine server checked already keeps its check.)
    if (checks[c] && (checks[c]!.src ?? "server") === "server") continue;
    const mine = plies.filter((p) => p % 2 === (c === "w" ? 0 : 1));
    const n: DuelCounts = { agreed: 0, alone: 0, disputed: 0, missing: 0 };
    const m: DuelPacked[] = [];
    const u: number[] = [];
    const dv: Record<string, [DuelPacked, DuelPacked]> = {};
    for (const p of mine) {
      const theirs = judged[other(c)]?.[String(p)];
      const own = judged[c]?.[String(p)];
      if (!theirs && !(shared && own)) n.missing++;
      else if (shared || (own && !resident[other(c)] && JSON.stringify(own) !== JSON.stringify(theirs))) {
        n.disputed++;
        // (Both versions until the server checks the side: D1.)
        if (!shared && own && theirs) dv[String(p)] = [own, theirs];
      } else {
        const verified = !!own || resident[other(c)];
        n[verified ? "agreed" : "alone"]++;
        m.push(theirs!);
        if (!verified) u.push(p);
      }
    }
    const want = shared ? "the two accounts share a device" : n.disputed ? "the devices disagreed" : n.missing ? "a device's numbers missing" : null;
    // (The engine server's moves so far and its failed tries, from a check a person started before it settled, carry on.)
    const was = checks[c];
    checks[c] = { src: resident[other(c)] ? "resident" : "devices", done: true, at: now, m, n, want, ...(u.length ? { u } : {}), ...(shared ? { sd: 1 as const } : {}), ...(Object.keys(dv).length ? { dv } : {}), ...(was?.p ? { p: was.p } : {}), ...(was?.f ? { f: was.f } : {}) };
  }
  // The human-move check's level for each person's side (who they were going in: their rating trail; never below the top of their rating
  // at a person's last decision but never above their rating's top now, S2 and N4; past Maia's range, one game's bars only, V2), and
  // whether our residents' program has moves to price.
  const pre = parseJson<Pre>(row.pre) ?? {};
  const trails: Partial<Record<Color, Trail>> = {};
  for (const c of people) {
    const p = pre[c];
    const s = checks[c];
    if (!p || !s) continue;
    const uid = c === "w" ? row.white_id : row.black_id;
    const t = await trailOf(sql, uid);
    trails[c] = t;
    const then = t.length >= FAIRPLAY.duel.human.anchor.games ? t[0]! : null;
    const a = duelAnchor({ r: p.r, rd: p.rd }, then ? { r: then[0], rd: then[1] } : null, FAIRPLAY.duel, await decisionTop(sql, uid));
    s.L = a.level;
    s.A = then ? then[0] : null;
    if (a.above) s.hi = 1;
    else delete s.hi;
  }
  const toPrice = humanWaitOf(checks);
  const stamped = await sql.first<{ id: string }>(
    "UPDATE ranked_1v1_games SET checked = ?, judged = NULL, fair_at = ?, human_wait = ? WHERE id = ? AND fair_at IS NULL RETURNING id",
    JSON.stringify(checks),
    now,
    toPrice,
    id,
  );
  if (!stamped) return false;
  for (const c of people) {
    const p = pre[c];
    if (p && trails[c]) await saveTrail(sql, c === "w" ? row.white_id : row.black_id, [...trails[c]!, [Math.round(p.r), Math.round(p.rd)]]);
  }
  // Each person's level again (it may ask for some of their games first); then whether the engine server is wanted for this side.
  for (const c of people) {
    const uid = c === "w" ? row.white_id : row.black_id;
    const verdict = (await duelRelevel(sql, uid, now))?.verdict ?? null;
    const s = checks[c]!;
    // (A dispute, or one device for both: tier 0. The verdict's own asks were set by duelRelevel.)
    await waitFor(sql, { ...row, checked: JSON.stringify(checks) }, c, s.want ?? null, !!s.sd || !!s.n?.disputed, verdict, now);
  }
  return true;
}

/**
 * Puts a side in the engine server's queue at its tier (core duelServerTier: `urgent` a dispute, a shared device or a verdict's ask,
 * and a player at watch or more, are tier 0) when there's a reason: `why`, else it's reported, urgent, an upset, a new or fast-rising
 * account. Nothing for a resident's or a deleted player's side. Returns the tier, or null.
 */
async function waitFor(sql: Sql, row: GameRow, c: Color, why: string | null, urgent: boolean, verdict: DuelVerdict | null, now: number): Promise<number | null> {
  const cand = await candidateOf(sql, row, c, now);
  if (!cand) return null;
  const level = verdict && verdict.level !== "none" ? verdict.level : null;
  cand.urgent = urgent || !!level;
  const tier = duelServerTier(cand);
  const reason = why ?? (cand.reported ? "reported, or the player is in review" : level ? `the player's 1 v 1 level: ${level}` : tier === 1 ? "an upset" : tier === 2 ? "a new or fast-rising account" : null);
  if (!reason) return null;
  await want(sql, row.id, c, reason, tier);
  return tier;
}

/**
 * Marks a side as waiting for the engine server, why and at which tier; a side already waiting at that tier or a more urgent one keeps
 * its reason and tier. The row's `server_wait` keeps the most urgent of its sides'.
 */
async function want(sql: Sql, id: string, c: Color, why: string, tier: number): Promise<void> {
  await sql.run(
    `UPDATE ranked_1v1_games SET
       checked = CASE WHEN json_extract(checked, '$.${c}.want') IS NOT NULL AND json_extract(checked, '$.${c}.t') <= ?2 THEN checked ELSE json_set(checked, '$.${c}.want', ?1, '$.${c}.t', ?2) END,
       server_wait = CASE WHEN server_wait > 0 AND server_wait <= ?2 + 1 THEN server_wait ELSE ?2 + 1 END
     WHERE id = ?3`,
    why,
    tier,
    id,
  );
}

// ---------------- The engine server ----------------

/** 1 v 1's share of the day's budget: FAIRPLAY.duel.server.daily of FAIRPLAY.deep.dailySearches, both counted. */
export const duelBudget = (sql: Sql, now: number): Budget => ({
  async take(n) {
    if (!(await takeBudget(sql, now, n, ":1v1", FAIRPLAY.duel.server.daily))) return false;
    if (await takeBudget(sql, now, n)) return true;
    await giveBudget(sql, now, n, ":1v1");
    return false;
  },
  async give(n) {
    await giveBudget(sql, now, n, ":1v1");
    await giveBudget(sql, now, n);
  },
});

/**
 * One side of a game on the engine server: each of the player's moves after the book against every legal move (groups of at most 8, the
 * played move's first), the searches within `maxSearches` and `budget`. A position whose groups can't all be searched waits for the next
 * try, whole; a side half checked carries on from where it stopped (`p`), the devices' moves standing until it's done (the review's S1).
 * Done, it's the side's check (`src` "server", the devices' counts kept). `failed`: the server didn't answer (not a short budget).
 */
async function serverCheckSide(sql: Sql, search: DeepSearch, row: GameRow, c: Color, now: number, maxSearches: number, budget: Budget): Promise<{ searches: number; done: boolean; failed: boolean; answered: boolean }> {
  const all = parseJson<Checks>(row.checked) ?? {};
  const had = all[c];
  if (had && (had.src ?? "server") === "server" && had.done) return { searches: 0, done: true, failed: false, answered: false };
  const moves = splitMoves(row);
  const prior = had?.p ?? [];
  const done = new Set(prior.map((p) => p[0]));
  const out = [...prior];
  const mine = c === "w" ? 0 : 1;
  let searches = 0;
  let complete = true;
  let failed = false;
  let answered = false;
  let fen = START_FEN;
  for (let ply = 0; ply < moves.length; ply++) {
    const move = moves[ply]!;
    if (ply % 2 === mine && ply >= FAIRPLAY.signals.bookPlies && !done.has(ply)) {
      const legal = legalOf(fen);
      // (A forced move tells nothing; a position Stockfish refuses is never sent: engine.ts.)
      if (legal.length > 1 && !stockfishRefuses(fen)) {
        const groups = moveGroups(legal, move);
        if (searches + groups.length > maxSearches) {
          complete = false;
          break;
        }
        const { scores, made } = await searchPosition(sql, search, fen, groups, now, budget);
        searches += made;
        if (!scores) {
          complete = false;
          failed = made > 0;
          break;
        }
        answered = true;
        const m = duelMoveFromScores(fen, move, ply, moves[ply - 1] ?? null, scores);
        if (m) out.push(packDuelMove(m));
      }
    }
    fen = applyMove(fen, move);
  }
  const sorted = out.sort((a, b) => a[0] - b[0]);
  // (Done: the server's moves are the check. Not yet: kept beside the devices' check, which stands; with none, an unfinished holder.)
  // (A dispute is settled by whose numbers the server's agree with: D1. The devices' versions go.)
  // (Its moves are priced again by our residents' program: the server's scored moves are its own.)
  const check: Stored = complete
    ? {
        src: "server",
        done: true,
        at: now,
        m: sorted,
        ...(had?.n ? { n: had.n } : {}),
        ...(had?.sd ? { sd: 1 as const } : {}),
        ...(had?.dv ? { dr: disputeSide(sorted, had.dv) } : {}),
        ...(had?.L !== undefined ? { L: had.L, A: had.A ?? null, ...(had.hi ? { hi: had.hi } : {}) } : {}),
        ...(had?.hbL !== undefined ? { hbL: had.hbL } : {}),
        want: null,
      }
    : { ...(had ?? { src: "devices", done: false, at: now, m: [] }), p: sorted, want: had?.want ?? "asked" };
  await sql.run(`UPDATE ranked_1v1_games SET checked = json_set(COALESCE(checked, '{}'), '$.${c}', json(?)) WHERE id = ?`, JSON.stringify(check), row.id);
  if (complete)
    await sql.run(
      `UPDATE ranked_1v1_games SET server_wait = CASE WHEN json_extract(checked, '$.${other(c)}.want') IS NULL THEN 0 ELSE COALESCE(json_extract(checked, '$.${other(c)}.t'), 3) + 1 END, human_wait = CASE WHEN fair_at IS NULL THEN human_wait ELSE 1 END WHERE id = ?`,
      row.id,
    );
  return { searches, done: complete, failed, answered };
}

function legalOf(fen: string): string[] {
  try {
    return legalMoves(fen);
  } catch {
    return [];
  }
}

/** What the candidates of one pass read about their players, in a few bulk reads (D1's queries per run are few: about 1,000 for every job). */
interface Lookup {
  resident: Map<string, boolean>;
  status: Map<string, string>;
  rating: Map<string, number>;
  reported: Set<string>;
  rise: Map<string, number | null>;
}

async function lookup(sql: Sql, rows: readonly GameRow[]): Promise<Lookup> {
  const ids = [...new Set(rows.flatMap((r) => [r.white_id, r.black_id]))];
  const codes = [...new Set(rows.map((r) => r.id.slice(0, 5)))];
  const marks = (n: number) => Array.from({ length: n }, () => "?").join(", ");
  const none = !ids.length;
  const users = none ? [] : await sql.all<{ id: string; resident: number | null }>(`SELECT id, resident FROM users WHERE id IN (${marks(ids.length)})`, ...ids);
  const cases = none ? [] : await sql.all<{ user_id: string; status: string }>(`SELECT user_id, status FROM fairplay_cases WHERE user_id IN (${marks(ids.length)})`, ...ids);
  const ratings = none ? [] : await sql.all<{ user_id: string; rating: number }>(`SELECT user_id, rating FROM ranked_1v1 WHERE user_id IN (${marks(ids.length)})`, ...ids);
  const reports = codes.length ? await sql.all<{ target: string; match: string }>(`SELECT DISTINCT target, match FROM reports WHERE match IN (${marks(codes.length)})`, ...codes) : [];
  return {
    resident: new Map(users.map((u) => [u.id, u.resident === 1])),
    status: new Map(cases.map((c) => [c.user_id, c.status])),
    rating: new Map(ratings.map((r) => [r.user_id, r.rating])),
    reported: new Set(reports.map((r) => `${r.target}:${r.match}`)),
    rise: new Map(),
  };
}

/**
 * A side waiting for the engine server as core's order reads it (null: a resident's or a deleted player's): urgent when its stored tier
 * is 0 (a dispute, a shared device, a verdict's ask); a player at watch's other games one tier below (D2); whether the server has started
 * it, and when it last failed on it (S-b).
 */
async function candidateOf(sql: Sql, row: GameRow, c: Color, now: number, look?: Lookup): Promise<(Parameters<typeof duelServerTier>[0] & { userId: string }) | null> {
  const userId = c === "w" ? row.white_id : row.black_id;
  const l = look ?? (await lookup(sql, [row]));
  if (!l.resident.has(userId) || l.resident.get(userId)) return null;
  const pre = parseJson<Pre>(row.pre) ?? {};
  const status = l.status.get(userId);
  const reported = l.reported.has(`${userId}:${row.id.slice(0, 5)}`) || status === "review";
  const stored = (parseJson<Checks>(row.checked) ?? {})[c];
  const urgent = stored?.t === 0;
  const games = pre[c]?.g ?? null;
  const won = scoreOf(row.result, c) === 1;
  const rating = pre[c]?.r ?? null;
  const opp = pre[other(c)]?.r ?? null;
  const cand = { userId, reported, urgent, watch: status === "watch", started: !!stored?.p?.length, failedAt: stored?.fl ?? null, won, rating, opp, games, rise: null as number | null, endedAt: row.ended_at };
  // (The rise only when it could change the tier: one read a player, once a pass.)
  if (duelServerTier(cand) === 3) {
    if (!l.rise.has(userId)) l.rise.set(userId, await riseOf(sql, userId, now, l.rating.get(userId)));
    cand.rise = l.rise.get(userId) ?? null;
  }
  return cand;
}

/** A player's hidden rating gained over their last `duel.server.riseGames` games (their rating now less before the oldest of them). */
async function riseOf(sql: Sql, userId: string, now: number, rating: number | undefined): Promise<number | null> {
  if (rating === undefined) return null;
  const back = await sql.first<{ white_id: string; pre: string | null }>(
    "SELECT white_id, pre FROM ranked_1v1_games WHERE (white_id = ?1 OR black_id = ?1) AND ended_at <= ?2 ORDER BY ended_at DESC LIMIT 1 OFFSET ?3",
    userId,
    now,
    FAIRPLAY.duel.server.riseGames - 1,
  );
  const then = parseJson<Pre>(back?.pre ?? null)?.[back?.white_id === userId ? "w" : "b"]?.r;
  return then === undefined ? null : Math.round(rating - then);
}

/**
 * One scheduled run of the engine server's 1 v 1 checks: the sides waiting (reported games and players in review or at watch, whatever
 * their age; sides it has started; the oldest games whose own evidence waits on it; then the `limit` first by their stored tier, the
 * newest first: the review's S3, the delta review's D2), in core's order (duelServerOrder), each checked until this run's `perRun`
 * searches or the day's 1 v 1 budget run out; the players' levels after each side done (both: a dispute's side settles whose device
 * lied, D1). A side the server fails on is marked (it waits behind its tier's others) and passed over for the next (S-b); its failures
 * count only in a run where the server answered a search (a position it can't take, not a server that's down), and after
 * `server.failTries` it stops waiting (the devices' numbers stand). Two failures before any answer end the run (the server is down).
 * Returns the searches made and the sides done.
 */
export async function duelServerRun(sql: Sql, search: DeepSearch, now: number, opts: { perRun?: number; limit?: number } = {}): Promise<{ searches: number; sides: number }> {
  const perRun = opts.perRun ?? FAIRPLAY.duel.server.perRun;
  const limit = opts.limit ?? FAIRPLAY.duel.server.candidates;
  const cols = GAME_COLS.split(", ").map((c) => `g.${c}`).join(", ");
  const first = await sql.all<GameRow>(
    `SELECT ${cols} FROM ranked_1v1_games g WHERE g.server_wait > 0 AND (
       EXISTS (SELECT 1 FROM reports r WHERE r.match = substr(g.id, 1, 5) AND r.target IN (g.white_id, g.black_id))
       OR EXISTS (SELECT 1 FROM fairplay_cases c WHERE c.user_id IN (g.white_id, g.black_id) AND c.status IN ('review', 'watch')))
     ORDER BY g.ended_at DESC LIMIT ?`,
    limit,
  );
  const started = await sql.all<GameRow>(
    `SELECT ${GAME_COLS} FROM ranked_1v1_games WHERE server_wait > 0 AND (json_extract(checked, '$.w.p') IS NOT NULL OR json_extract(checked, '$.b.p') IS NOT NULL) LIMIT ?`,
    limit,
  );
  const evidence = await sql.all<GameRow>(`SELECT ${GAME_COLS} FROM ranked_1v1_games WHERE server_wait = 1 ORDER BY ended_at LIMIT ?`, limit);
  const byTier = await sql.all<GameRow>(`SELECT ${GAME_COLS} FROM ranked_1v1_games WHERE server_wait > 0 ORDER BY server_wait, ended_at DESC LIMIT ?`, limit);
  const rows = [...new Map([...first, ...started, ...evidence, ...byTier].map((r) => [r.id, r])).values()];
  const look = await lookup(sql, rows);
  const cands: (NonNullable<Awaited<ReturnType<typeof candidateOf>>> & { row: GameRow; c: Color })[] = [];
  for (const row of rows) {
    const checks = parseJson<Checks>(row.checked) ?? {};
    for (const c of ["w", "b"] as const) {
      if (!checks[c]?.want) continue;
      const cand = await candidateOf(sql, row, c, now, look);
      if (cand) cands.push({ ...cand, row, c });
      // (A side nobody acts on: its wait ends.)
      else await sql.run(`UPDATE ranked_1v1_games SET checked = json_remove(checked, '$.${c}.want', '$.${c}.t') WHERE id = ?`, row.id);
    }
  }
  const budget = duelBudget(sql, now);
  let searches = 0;
  let sides = 0;
  let answered = false;
  const failed: (typeof cands)[number][] = [];
  for (const cand of duelServerOrder(cands)) {
    if (searches >= perRun || (failed.length >= 2 && !answered)) break;
    const fresh = await sql.first<GameRow>(`SELECT ${GAME_COLS} FROM ranked_1v1_games WHERE id = ?`, cand.row.id);
    if (!fresh) continue;
    const r = await serverCheckSide(sql, search, fresh, cand.c, now, perRun - searches, budget);
    searches += r.searches;
    answered ||= r.answered;
    if (r.done) {
      sides++;
      await duelRelevel(sql, cand.userId, now);
      // (A dispute's side settled: the other player's level too, whose device may be the one that lied.)
      const opp = cand.c === "w" ? fresh.black_id : fresh.white_id;
      if (parseJson<Checks>(fresh.checked)?.[cand.c]?.dv) await duelRelevel(sql, opp, now);
    } else if (r.failed) {
      failed.push(cand);
      // (Marked: it waits behind its tier's others from the next run.)
      await sql.run(`UPDATE ranked_1v1_games SET checked = json_set(checked, '$.${cand.c}.fl', ?) WHERE id = ?`, now, cand.row.id);
    }
    // (The run's searches or the day's budget spent.)
    else break;
  }
  // (Failures count only when the server answered a search this run: a position it can't take, not a server that's down.)
  if (answered)
    for (const cand of failed) {
      const f = ((parseJson<Checks>((await sql.first<{ checked: string | null }>("SELECT checked FROM ranked_1v1_games WHERE id = ?", cand.row.id))?.checked ?? null) ?? {})[cand.c]?.f ?? 0) + 1;
      if (f < FAIRPLAY.duel.server.failTries) await sql.run(`UPDATE ranked_1v1_games SET checked = json_set(checked, '$.${cand.c}.f', ?) WHERE id = ?`, f, cand.row.id);
      else {
        await sql.run(`UPDATE ranked_1v1_games SET checked = json_set(json_remove(checked, '$.${cand.c}.want', '$.${cand.c}.t'), '$.${cand.c}.f', ?) WHERE id = ?`, f, cand.row.id);
        console.log(`fair play 1 v 1: the engine server failed ${f} times on game ${cand.row.id} (${cand.c}); the devices' numbers stand`);
      }
    }
  // (Rows whose sides no longer want anything leave the queue.)
  await sql.run("UPDATE ranked_1v1_games SET server_wait = 0 WHERE server_wait > 0 AND json_extract(checked, '$.w.want') IS NULL AND json_extract(checked, '$.b.want') IS NULL");
  return { searches, sides };
}

/** An Sql that counts its queries (a batch counts its statements), for a job with a query budget. */
function counted(sql: Sql): { sql: Sql; used: () => number } {
  let n = 0;
  return {
    sql: {
      run: (q, ...p) => (n++, sql.run(q, ...p)),
      first: (q, ...p) => (n++, sql.first(q, ...p)),
      all: (q, ...p) => (n++, sql.all(q, ...p)),
      batch: (st) => ((n += st.length), sql.batch(st)),
    },
    used: () => n,
  };
}

/**
 * The schedule's 1 v 1 pass: games between two residents marked settled; then games whose numbers had their time settle with what came
 * (`duel.settleMinutes` after they ended, `duel.residentWaitHours` for a game against a resident), the oldest first, until the run has
 * spent `duel.settleQueries` of D1's queries (the review's S4: most games settle as their last numbers come in, so the backlog is the
 * games a device left early); then, with an engine server, its checks in order. Games from before the checks (no `pre`) are left as
 * they were.
 */
export async function duelRun(sql: Sql, search: DeepSearch | null, now: number, opts: { queries?: number } = {}): Promise<{ settled: number; searches: number; sides: number }> {
  const d = FAIRPLAY.duel;
  await sql.run(
    `UPDATE ranked_1v1_games SET fair_at = ? WHERE fair_at IS NULL AND pre IS NOT NULL AND ended_at < ?
     AND white_id IN (SELECT id FROM users WHERE resident = 1) AND black_id IN (SELECT id FROM users WHERE resident = 1)`,
    now,
    now - d.settleMinutes * 60_000,
  );
  const budget = opts.queries ?? d.settleQueries;
  const c = counted(sql);
  let settled = 0;
  const tried = new Set<string>();
  while (c.used() < budget) {
    const due = await c.sql.all<{ id: string }>(
      `SELECT g.id FROM ranked_1v1_games g WHERE g.fair_at IS NULL AND g.pre IS NOT NULL AND g.ended_at < ?1
       AND (g.ended_at < ?2 OR NOT EXISTS (SELECT 1 FROM users u WHERE u.id IN (g.white_id, g.black_id) AND u.resident = 1))
       ORDER BY g.ended_at LIMIT 20`,
      now - d.settleMinutes * 60_000,
      now - d.residentWaitHours * 3_600_000,
    );
    const next = due.filter((r) => !tried.has(r.id));
    if (!next.length) break;
    for (const { id } of next) {
      if (c.used() >= budget) break;
      tried.add(id);
      if (await settleGame(c.sql, id, now)) settled++;
    }
  }
  const r = search ? await duelServerRun(sql, search, now) : { searches: 0, sides: 0 };
  return { settled, ...r };
}

/**
 * The case page's press (admin.ts, "Check the counted moves with the engine server"): the player's kept games, reported ones first, then
 * the newest, each side of theirs not yet checked by the server, until `maxSearches` searches or the day's budget (the day's, not 1 v 1's
 * share: a person is waiting). Their level after. Returns the searches made and the games finished.
 */
export async function checkDuelGames(sql: Sql, search: DeepSearch, userId: string, now: number, maxSearches: number): Promise<{ searches: number; games: number }> {
  const reported = new Set((await sql.all<{ match: string }>("SELECT DISTINCT match FROM reports WHERE target = ? AND match IS NOT NULL", userId)).map((r) => r.match));
  const rows = await sql.all<GameRow>(`SELECT ${GAME_COLS} FROM ranked_1v1_games WHERE white_id = ?1 OR black_id = ?1 ORDER BY ended_at DESC LIMIT 20`, userId);
  const queue = [...rows.filter((r) => reported.has(r.id.slice(0, 5))), ...rows.filter((r) => !reported.has(r.id.slice(0, 5)))];
  let searches = 0;
  let games = 0;
  for (const row of queue) {
    const c: Color = row.white_id === userId ? "w" : "b";
    const had = (parseJson<Checks>(row.checked) ?? {})[c];
    if (had && (had.src ?? "server") === "server" && had.done) continue;
    if (searches >= maxSearches) break;
    const r = await serverCheckSide(sql, search, row, c, now, maxSearches - searches, dayBudget(sql, now));
    searches += r.searches;
    if (r.done) games++;
    else break;
  }
  if (games) await duelRelevel(sql, userId, now);
  return { searches, games };
}

// ---------------- The level ----------------

/**
 * A player's checked games as core's duelLevel reads them: the newest first, ended after `since` (the case's last decision weighed the
 * rest). `pricing`, when given, counts those whose own moves still wait for our residents' prices (S1: the level can't fall meanwhile);
 * not one the program failed to price (the delta review's N3: a side it can't price would hold the level for as long as it's in the window).
 */
export async function duelInputs(sql: Sql, userId: string, now: number, since = 0, pricing?: { n: number }): Promise<DuelGameInput[]> {
  const d = FAIRPLAY.duel;
  const rows = await sql.all<GameRow>(
    `SELECT ${GAME_COLS} FROM ranked_1v1_games WHERE (white_id = ?1 OR black_id = ?1) AND ended_at > ?2 AND ended_at <= ?3 AND checked IS NOT NULL ORDER BY ended_at DESC LIMIT ?4`,
    userId,
    Math.max(since, now - d.windowDays * DAY),
    now,
    d.windowGames * 2,
  );
  const out: DuelGameInput[] = [];
  for (const row of rows) {
    const c: Color = row.white_id === userId ? "w" : "b";
    const checks = parseJson<Checks>(row.checked) ?? {};
    const input = inputOf(row, c, readCheck(checks[c], splitMoves(row), splitTimes(row)), checks[c], checks[other(c)]);
    // (A game with no moves checked yet counts only for its disputes.)
    if (!input || (!input.moves.length && !input.disputed && !input.caused)) continue;
    if (pricing && asksOf(checks[c]).some((a) => !a.back && !a.failed)) pricing.n++;
    out.push(input);
    if (out.length >= d.windowGames) break;
  }
  return out;
}

/**
 * The look-back's games (FAIRPLAY.duel.human.back): a player's kept checked games since `since` before the window's newest
 * `windowGames`, at most `back.games`, the newest first, as core reads them: each side's moves priced at the look-back's level (`hbL`, who
 * they were before them). Only sides our residents' program has priced at that level; none (an empty list) until it has.
 */
export async function duelBackInputs(sql: Sql, userId: string, now: number, since = 0): Promise<DuelBack | null> {
  const d = FAIRPLAY.duel;
  const rows = await sql.all<GameRow>(
    `SELECT ${GAME_COLS} FROM ranked_1v1_games WHERE (white_id = ?1 OR black_id = ?1) AND ended_at > ?2 AND ended_at <= ?3 AND checked IS NOT NULL ORDER BY ended_at DESC LIMIT ?4 OFFSET ?5`,
    userId,
    since,
    now,
    d.human.back.games,
    d.windowGames,
  );
  const games: DuelGameInput[] = [];
  const own: DuelGameInput[] = [];
  for (const row of rows) {
    const c: Color = row.white_id === userId ? "w" : "b";
    const checks = parseJson<Checks>(row.checked) ?? {};
    const s = checks[c];
    if (s?.hbL === undefined || s.hb?.L !== s.hbL) continue;
    const input = inputOf(row, c, readCheck(s, splitMoves(row), splitTimes(row), true), s, checks[other(c)]);
    const mine = inputOf(row, c, readCheck(s, splitMoves(row), splitTimes(row)), s, checks[other(c)]);
    if (!input?.moves.length || !mine) continue;
    games.push({ ...input, level: s.hbL });
    own.push(mine);
  }
  return games.length ? { games, own } : null;
}

/**
 * Asks the look-back (FAIRPLAY.duel.human.back) for a player at watch or review: their kept games before the window, at most
 * `back.games`, priced again by our residents' program against who they were before them: the oldest of those games' own level (its
 * rating then, read generously; duelAnchorLevel from its rating before it when it has none). Each side is asked once since the case's
 * last decision, and again only when that level has moved `back.move` or more (the v2 review's S3: the window sliding by one game moved it
 * a little every game, and every earlier side was asked again); the list prices every new game first (askOrder).
 */
async function askBack(sql: Sql, userId: string, now: number, since: number): Promise<void> {
  const d = FAIRPLAY.duel;
  const rows = await sql.all<GameRow>(
    `SELECT ${GAME_COLS} FROM ranked_1v1_games WHERE (white_id = ?1 OR black_id = ?1) AND ended_at > ?2 AND ended_at <= ?3 AND checked IS NOT NULL ORDER BY ended_at DESC LIMIT ?4 OFFSET ?5`,
    userId,
    since,
    now,
    d.human.back.games,
    d.windowGames,
  );
  if (!rows.length) return;
  const oldest = rows.at(-1)!;
  const oc: Color = oldest.white_id === userId ? "w" : "b";
  const os = (parseJson<Checks>(oldest.checked) ?? {})[oc];
  const p = (parseJson<Pre>(oldest.pre) ?? {})[oc];
  const level = os?.L ?? (p ? duelAnchorLevel({ r: p.r, rd: p.rd }, null) : null);
  if (level === null) return;
  for (const row of rows) {
    const c: Color = row.white_id === userId ? "w" : "b";
    const s = (parseJson<Checks>(row.checked) ?? {})[c];
    if (!s?.done || !s.m?.length || (s.hbL !== undefined && Math.abs(s.hbL - level) < d.human.back.move)) continue;
    await sql.run(`UPDATE ranked_1v1_games SET checked = json_remove(json_set(checked, '$.${c}.hbL', ?), '$.${c}.hbf'), human_wait = CASE WHEN human_wait = 1 THEN 1 ELSE 2 END WHERE id = ?`, level, row.id);
  }
}

/**
 * A player's 1 v 1 level now from their checked games since their case's last decision, with the look-back once it's priced (null for a
 * resident or an unknown account). `pricing`: duelInputs'.
 */
export async function duelVerdict(sql: Sql, userId: string, now: number, pricing?: { n: number }): Promise<DuelVerdict | null> {
  if (!(await sql.first("SELECT 1 AS n FROM users WHERE id = ?", userId)) || (await isResident(sql, userId))) return null;
  const c = await caseOf(sql, userId);
  const rating = (await sql.first<{ rating: number }>("SELECT rating FROM ranked_1v1 WHERE user_id = ?", userId))?.rating ?? null;
  const since = c?.decided_at ?? 0;
  return duelLevel(await duelInputs(sql, userId, now, since, pricing), rating, now, FAIRPLAY.duel, await duelBackInputs(sql, userId, now, since));
}

const rankOf = (s: string | null | undefined) => (s === "banned" ? 4 : s === "pool" ? 3 : s === "review" ? 2 : s === "watch" ? 1 : 0);

/**
 * A player's 1 v 1 level worked out again (after a check of theirs), kept for the review page while it's watch or review, and acted on
 * as far as FAIRPLAY.enforcement lets detection: a watch, or a review (their online results and rank held: fairplay.ts setCase,
 * eligibleForRanked); "watch" enforcement holds a review to a watch, saying so. Only ever raises a case, and adds no line when it's
 * already there; never a ban, never the engine pool. Null for a resident or an unknown account.
 */
export async function duelRelevel(sql: Sql, userId: string, now: number): Promise<{ verdict: DuelVerdict; acted: "none" | "watch" | "review"; held?: true } | null> {
  const pricing = { n: 0 };
  const verdict = await duelVerdict(sql, userId, now, pricing);
  if (!verdict) return null;
  // (The games whose moves one device sent alone, or never scored, could carry more than the verified ones: the engine server first,
  // whatever the level: they never raise it on their own. The review's M2 and S3, the delta review's S-a.)
  for (const id of verdict.serverFirst) {
    const row = await sql.first<GameRow>(`SELECT ${GAME_COLS} FROM ranked_1v1_games WHERE id = ?`, id);
    const c: Color | null = row?.white_id === userId ? "w" : row?.black_id === userId ? "b" : null;
    const had = row && c ? (parseJson<Checks>(row.checked) ?? {})[c] : undefined;
    if (row && c && had && (had.src ?? "server") !== "server") await want(sql, id, c, had.want ?? "a flag waits on moves one device sent alone, or never scored", 0);
  }
  // (At watch on games past Maia's range: the newest of them go to the engine server first, tier 0, so its full-depth check (core's
  // `above.server` bars) can make the review the devices' numbers can't. Dec 1, top players.)
  for (const id of verdict.deepFirst) {
    const row = await sql.first<GameRow>(`SELECT ${GAME_COLS} FROM ranked_1v1_games WHERE id = ?`, id);
    const c: Color | null = row?.white_id === userId ? "w" : row?.black_id === userId ? "b" : null;
    const had = row && c ? (parseJson<Checks>(row.checked) ?? {})[c] : undefined;
    if (row && c && had && (had.src ?? "server") !== "server") await want(sql, id, c, had.want ?? "past Maia's range at watch: the engine server's full-depth check", 0);
  }
  // (A game of theirs in the window still waiting for its prices (a new one, or one the engine server checked: its scored moves are its
  // own, so it's priced again) can't lower their level: it stays as it was, the tab and the case page with it, until the prices come. The
  // v2 review's S1: the server's check of a reviewed game took the flag off and asked a person to release them. Only a level kept after
  // the case's last decision: one from before it is what the person weighed (the delta review's N3).)
  if (pricing.n) {
    const was = await sql.first<{ level: DuelLevel; at: number }>("SELECT level, at FROM fairplay_duel WHERE user_id = ?", userId);
    const decided = (await caseOf(sql, userId))?.decided_at ?? null;
    if (was && (decided === null || was.at > decided) && rankOf(was.level) > rankOf(verdict.level)) return { verdict: { ...verdict, level: was.level }, acted: "none", held: true };
  }
  if (verdict.level === "none") {
    // (Back to none while their case still holds them, from a 1 v 1 flag: a note for a person, who can release them. The review's N3.)
    const was = await sql.first<{ level: string }>("DELETE FROM fairplay_duel WHERE user_id = ? RETURNING level", userId);
    const c = was ? await caseOf(sql, userId) : null;
    if (c && (c.status === "review" || c.status === "watch") && c.reason?.startsWith("1 v 1:"))
      await logCase(sql, userId, "note", "detection", `1 v 1: their level is back to none (it was ${was!.level}: the engine server's checks, or the games that raised it left the window); still ${c.status}, for a person to release`, now);
    return { verdict, acted: "none" };
  }
  // (Watch or more: their games before the window are priced again against who they were before them: the look-back.)
  await askBack(sql, userId, now, (await caseOf(sql, userId))?.decided_at ?? 0);
  // (Watch or more: every other side of theirs already waiting goes to tier 1, below the games whose own evidence waits: the delta review, D2.)
  for (const c of ["w", "b"] as const)
    await sql.run(
      `UPDATE ranked_1v1_games SET checked = json_set(checked, '$.${c}.t', 1), server_wait = MIN(server_wait, 2) WHERE ${c === "w" ? "white_id" : "black_id"} = ? AND server_wait > 0 AND json_extract(checked, '$.${c}.t') > 1 AND json_extract(checked, '$.${c}.want') IS NOT NULL`,
      userId,
    );
  await sql.run(
    `INSERT INTO fairplay_duel (user_id, level, score, verdict, at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (user_id) DO UPDATE SET level = excluded.level, score = excluded.score, verdict = excluded.verdict, at = excluded.at`,
    userId,
    verdict.level,
    verdict.score,
    JSON.stringify({ reasons: verdict.reasons, signals: verdict.signals, parts: verdict.parts }),
    now,
  );
  const watchOnly = (FAIRPLAY.enforcement as string) === "watch";
  const aim = verdict.level === "review" && !watchOnly ? "review" : "watch";
  const c = await caseOf(sql, userId);
  if (rankOf(c?.status) >= rankOf(aim)) return { verdict, acted: "none" };
  const why = verdict.reasons.join("; ");
  await raiseCase(sql, userId, aim, "detection", verdict.level === "review" && watchOnly ? `1 v 1 level review, not acted on (watch only): ${why}` : why, now);
  return { verdict, acted: aim };
}

/** The review page's 1 v 1 tab: players at watch or review, the highest score first, with their numbers (none a person has decided on since: their next check says). */
export async function duelFlagList(sql: Sql, limit = 200): Promise<{ userId: string; name: string | null; level: string; score: number; at: number; status: string | null; reasons: string[]; signals: DuelVerdict["signals"] | null; parts: DuelVerdict["parts"] | null }[]> {
  const rows = await sql.all<{ user_id: string; level: string; score: number; verdict: string; at: number; name: string | null; status: string | null }>(
    `SELECT d.user_id, d.level, d.score, d.verdict, d.at, u.name, c.status FROM fairplay_duel d LEFT JOIN users u ON u.id = d.user_id
     LEFT JOIN fairplay_cases c ON c.user_id = d.user_id WHERE c.decided_at IS NULL OR c.decided_at <= d.at ORDER BY d.score DESC LIMIT ?`,
    limit,
  );
  return rows.map((r) => {
    const v = parseJson<{ reasons: string[]; signals: DuelVerdict["signals"]; parts: DuelVerdict["parts"] }>(r.verdict);
    return { userId: r.user_id, name: r.name, level: r.level, score: r.score, at: r.at, status: r.status, reasons: v?.reasons ?? [], signals: v?.signals ?? null, parts: v?.parts ?? null };
  });
}

/**
 * The daily digest's 1 v 1 line (alerts.ts through admin.ts fairPlayDigest): players flagged, games waiting to settle and the oldest's
 * age, sides waiting for the engine server by tier, games waiting for the human-move check's prices. "⚠️" first when the oldest game
 * waiting to settle is past `duel.alertHours` past its time, or a game settled that long ago still isn't priced (the schedule isn't
 * keeping up, or the residents' program is down: detection is quietly stopping; the review's S4).
 */
export async function duelDigestLine(sql: Sql, now: number): Promise<string> {
  const d = FAIRPLAY.duel;
  const flagged = await sql.all<{ level: string; n: number }>("SELECT level, COUNT(*) AS n FROM fairplay_duel GROUP BY level");
  const settle = await sql.first<{ n: number; oldest: number | null }>("SELECT COUNT(*) AS n, MIN(ended_at) AS oldest FROM ranked_1v1_games WHERE fair_at IS NULL AND pre IS NOT NULL");
  const waits = await sql.all<{ t: number; n: number; oldest: number }>("SELECT server_wait AS t, COUNT(*) AS n, MIN(ended_at) AS oldest FROM ranked_1v1_games WHERE server_wait > 0 GROUP BY server_wait ORDER BY server_wait");
  const pricing = await sql.first<{ n: number; oldest: number | null; at: number | null }>("SELECT COUNT(*) AS n, MIN(ended_at) AS oldest, MIN(fair_at) AS at FROM ranked_1v1_games WHERE human_wait > 0");
  const hours = (t: number | null) => (t === null ? 0 : Math.max(0, Math.round((now - t) / 3_600_000)));
  // (Due: past the residents' wait, the longest a game may rightly wait to settle.)
  const oldest = settle?.oldest ?? null;
  // (The human-move check's pricing waits on our residents' program: past `alertHours` since a game settled, it's down.)
  const unpriced = pricing?.at ?? null;
  const late = (oldest !== null && now - oldest > (d.residentWaitHours + d.alertHours) * 3_600_000) || (unpriced !== null && now - unpriced > d.alertHours * 3_600_000);
  const n = (l: string) => flagged.find((f) => f.level === l)?.n ?? 0;
  return [
    `${late ? "⚠️ " : ""}**1 v 1:** review ${n("review")}, watch ${n("watch")};`,
    `${settle?.n ?? 0} games waiting to settle${settle?.n ? ` (the oldest ${hours(oldest)} h)` : ""};`,
    `the engine server: ${waits.length ? waits.map((w) => `tier ${w.t - 1}: ${w.n} (the oldest ${hours(w.oldest)} h)`).join(", ") : "nothing waiting"};`,
    `${pricing?.n ?? 0} games waiting for the human-move check's prices${pricing?.n ? ` (settled the longest ${hours(unpriced)} h ago)` : ""}.`,
  ].join(" ");
}

// ---------------- The case page ----------------

/** One kept 1 v 1 game as the case page shows it. */
export type DuelEvidence = {
    id: string;
    color: Color;
    opponent: { id: string; name: string };
    control: string;
    result: string;
    reason: string;
    endedAt: number;
    moves: number;
    reported: boolean;
    check: (Omit<DuelCheck, "moves"> & { moves: DuelCheckedMove[] }) | null;
    summary: ReturnType<typeof duelCheckSummary>;
    rating: number | null;
    opp: number | null;
    /**
     * The human-move check of this game: the level read against, moves priced, the engine share it reads, critical moments and moves a
     * person almost never finds; the clock (median think time, ms) at critical moments and at the rest, for a person to weigh.
     */
    human: { level: number; priced: number; p: number; crit: number; finds: number; critMs: number | null; restMs: number | null } | null;
};

/**
 * A player's kept 1 v 1 games for the case page (the newest 30: each with its opponent, whether it was reported, and its check), and the
 * same games as core's duelLevel reads them (`inputs`, newest first; the case page's level comes from these, with no read of its own).
 */
export async function duelEvidence(sql: Sql, userId: string): Promise<{ games: DuelEvidence[]; inputs: DuelGameInput[] }> {
  const reported = new Set((await sql.all<{ match: string }>("SELECT DISTINCT match FROM reports WHERE target = ? AND match IS NOT NULL", userId)).map((r) => r.match));
  const rows = await sql.all<GameRow & { black_id: string; control: string; reason: string; name: string | null }>(
    `SELECT g.id, g.white_id, g.black_id, g.control, g.result, g.reason, g.moves, g.times, g.ended_at, g.checked, g.pre, u.name FROM ranked_1v1_games g
     LEFT JOIN users u ON u.id = CASE WHEN g.white_id = ?1 THEN g.black_id ELSE g.white_id END
     WHERE g.white_id = ?1 OR g.black_id = ?1 ORDER BY g.ended_at DESC LIMIT 30`,
    userId,
  );
  const inputs: DuelGameInput[] = [];
  const games = rows.map((r) => {
    const color: Color = r.white_id === userId ? "w" : "b";
    const checks = parseJson<Checks>(r.checked) ?? {};
    const check = readCheck(checks[color], splitMoves(r), splitTimes(r));
    const pre = parseJson<Pre>(r.pre) ?? {};
    const input = inputOf(r, color, check, checks[color], checks[other(color)]);
    if (input && (input.moves.length || input.disputed || input.caused)) inputs.push(input);
    // (The human-move check's read of each move, for the case page.)
    const level = input ? duelGameLevel(input) : null;
    const reads = new Map((check?.moves ?? []).map((m) => [m.ply, level === null ? null : duelMoveRatio(m, level)]));
    const counted = (check?.moves ?? []).filter((m) => level !== null && duelSkip(m) === null);
    const med = (xs: number[]) => (xs.length ? [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]! : null);
    const sig = input && counted.length ? duelGameSignals(input) : null;
    return {
      id: r.id,
      color,
      opponent: { id: color === "w" ? r.black_id : r.white_id, name: r.name ?? "Deleted player" },
      control: r.control,
      result: r.result,
      reason: r.reason,
      endedAt: r.ended_at,
      moves: r.moves ? r.moves.split(" ").length : 0,
      reported: reported.has(r.id.slice(0, 5)),
      check: check && {
        ...check,
        moves: check.moves.map((m) => {
          const rd = duelSkip(m) === null ? reads.get(m.ply) : null;
          return {
            ply: m.ply,
            move: m.move,
            best: m.best,
            rank: m.rank,
            loss: m.loss,
            thinkMs: m.thinkMs,
            ...(m.alone ? { alone: true as const } : {}),
            ...(m.humanPlayed !== undefined ? { person: m.humanPlayed } : {}),
            ...(rd?.crit ? { crit: true as const } : {}),
            ...(rd?.find ? { find: true as const } : {}),
          };
        }),
      },
      summary: duelCheckSummary(check),
      rating: pre[color]?.r ?? null,
      opp: pre[other(color)]?.r ?? null,
      human:
        sig && level !== null
          ? {
              level,
              priced: sig.priced,
              p: sig.p,
              crit: sig.crit,
              finds: sig.finds,
              critMs: med(counted.filter((m) => reads.get(m.ply)?.crit).map((m) => m.thinkMs)),
              restMs: med(counted.filter((m) => !reads.get(m.ply)?.crit).map((m) => m.thinkMs)),
            }
          : null,
    };
  });
  return { games, inputs };
}
