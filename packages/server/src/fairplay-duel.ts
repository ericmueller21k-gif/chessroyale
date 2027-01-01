/**
 * Ranked 1 v 1's fair play (Eric, Dec 1: "1v1 is exactly where we need the biggest scrutiny"; docs/areas/fairplay.md, "1 v 1";
 * docs/decisions/2026-12-01-duel-detection*.md). Every ranked game is checked, and a player whose recent games read as an engine's is
 * flagged for a person: a review (their rank held), never a ban.
 *
 * Where the work runs (CLAUDE.md's computing priorities):
 *   - **Both players' devices**, once the game ends: each scores every position of the game after the book with the judge's search (the
 *     crowd's own job: chess duel/judge.ts) and posts its raw numbers with its build (`acceptJudging`). A player's moves are taken from the
 *     other player's device and checked against their own's: two honest answers on the same build are identical.
 *   - **Our residents' program** scores every ply the two devices didn't agree on (one never sent its numbers, they differ, or they come
 *     from two builds), and the person's moves in a game against a resident, on the same build (`residentsJudgeList` / `residentJudging`
 *     through /api/admin/residents/judge): ours, so they count as agreed, and a device whose numbers differ from ours on the same build
 *     lied (Dec 1, simplified: no side is left alone). Once a game both devices scored has settled, it scores a few plies of it too, drawn at
 *     random (`spotNumbers`, Jan 1). It prices every move with Maia (`residentsHumanList` / `residentHuman`).
 *   - **The deep check**, on the same host: the full network at FAIRPLAY.deep.nodes, one group of 8 moves a position (the move played,
 *     the judge's best and the moves Maia gives a person a real chance), for suspicious sides and a reported player's in core's order
 *     (duelDeepOrder; `residentsDeepList` / `residentDeep` through /api/admin/residents/deep). A game it read is read twice, the devices'
 *     numbers and its own, and the higher level stands.
 * Each side's check is kept on the game's row (`checked`, compact: packDuelMove), the devices' raw numbers only until it settles and the
 * drawn plies are in (`judged`); a side waiting for the deep check has its tier on the row (`server_wait`: tier + 1, 0 not waiting). The player's level
 * (core duelLevel) is worked out again after each check, kept for the review page (`fairplay_duel`), and acted on as far as
 * FAIRPLAY.enforcement lets detection: a watch, or a review.
 */
import { FAIRPLAY, RANKED_1V1, duelControl, ratingForLoss, WEEKLY_CUP } from "@chessroyale/core";
import { ODDS_REASON, duelAnchor, duelClocks, duelDeepOrder, duelDeepTier, duelFullTop, duelGameLevel, duelGameSignals, duelKeep, duelLevel, duelMixture, duelMoveRatio, duelReviewRatios, duelReviewTop, duelSkip, duelSpeedOf, isQuick, poolRead, quickKnown, quickLow, type DuelGameInput, type DuelKept, type DuelLevel, type DuelResult, type DuelMove, type DuelSource, type DuelVerdict } from "@chessroyale/anticheat";
import { legalMoves } from "@chessroyale/chess";
import { duelCountFrom, duelJudgePlies, duelMoveFromReport, duelMoveFromScores, duelPositions, packDuelMove, packedClasses, unpackDuelMove, type DuelPacked } from "@chessroyale/chess/duel";
import type { JudgeReport } from "@chessroyale/chess";
import type { Sql, User } from "./accounts.ts";
import { BACK_TO_NONE, ROOM_ONLY, roomOnly, LINKED_SQL, PLACED, caseOf, isResident, logCase, poolLeft, raiseCase, setCase, type Case } from "./fairplay.ts";
import { adoptPool, lockPool, notePooled, setPoolLevel } from "./fairplay-pool.ts";
import { SERVER_WAIT_SQL, WAIT_TIERS, raiseWaits } from "./fairplay-queue.ts";
import { ACCOUNT_THERE } from "./ledger.ts";
import { counted } from "./query-count.ts";
import { overloaded } from "./reads.ts";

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
  /** Times the player switched away from the game's page while playing it (never scored). */
  away?: number;
  /** The human-move check: Maia's chance a person at the game's level plays this move (once priced). */
  person?: number;
  /** A critical moment (a person at that level goes wrong here more often than not), and a move near the engine's best a person almost never finds. */
  crit?: true;
  find?: true;
}

/**
 * A side's plies: agreed by both devices on one build, scored by our residents' program (`ours`), and scored by nobody (`missing`: our
 * program's wait ran out); `builds`: plies the two devices scored on different builds (left to our program).
 */
export interface DuelCounts {
  agreed: number;
  ours: number;
  missing: number;
  builds?: number;
  /** Plies drawn for our program to score too, and how many it has (spotNumbers). */
  spot?: [drawn: number, scored: number];
}

/**
 * A side's check as stored (`checked`, by side): who scored it (`src`), whether it's done, when, the moves (`m`, packed; before Dec 1
 * `moves`), the counts, and why the deep check is wanted (`want`) at which tier (`t`). `sd`: the two accounts share a device (no device's
 * number counts: our program scored every ply). `x`: plies a device's numbers differed from our program's on the same build (`own`: the
 * mover's device; `theirs`: the other player's). `dm`, `dh`, `dat`: the deep check's moves, its prices and when. `f`, `fl`: the deep
 * check's failed tries (`duel.deep.failTries` and it stops waiting) and when it last failed (it waits behind its tier's others).
 */
interface Stored {
  /**
   * The human-move check: the level the side is read against and their rating `human.anchor.games` games before (set as it settles);
   * `hi`: that level is past Maia's range, read with a settled deviation (only its own bars read the game: the v2 review's V2, N1).
   */
  L?: number;
  A?: number | null;
  hi?: 1;
  /** Maia's chances for the side's moves at `L` (our residents' program's), and when it last failed to price them (`hf`: listed last). */
  h?: Prices;
  hf?: number;
  /**
   * Logged beside `h`, read by no live check (Jan 1, 2027): by ply, Maia's chance of each quick move at the lower level `low`, for a side
   * read at `L` (DuelMove's `humanLow`). Nothing waits for it: a side without it is priced.
   */
  q?: { L: number; low: number; v: Record<string, number> };
  /**
   * A game anchored below the top of their rating (core duelGameAnchored, set as it settles): the level a review reads it at (core
   * duelReviewTop: the top of their rating), `Thi` when that's past Maia's range, and Maia's chances there for the devices' moves (`ht`)
   * and the deep check's (`dht`). Fable's point 5, Dec 2: a second pricing, for anchored games only.
   */
  T?: number;
  Thi?: 1;
  ht?: Prices;
  dht?: Prices;
  /**
   * A pooled player's 1 v 1 record when pooled ([rating, deviation]), the one this pool game's level was set from: the anchor's test and
   * the review level read it, not the live rating (the #1157 review's S2; the pool sim's read). Pooled before any ranked 1 v 1 game:
   * the settled record whose top is the pool's level (the delta review's S1). Missing: not a pool game, read from its own rating.
   */
  R?: [number, number];
  src?: DuelSource;
  done: boolean;
  at: number;
  m?: DuelPacked[];
  moves?: DuelCheckedMove[];
  n?: DuelCounts;
  want?: string | null;
  t?: number;
  sd?: 1;
  x?: { own: number; theirs: number };
  /** When our program's scores last changed its moves (ms; spotNumbers): prices asked for before it are refused (residentHuman). */
  fixed?: number;
  /** The app versions the devices named (`own`: the mover's, `theirs`: the other player's), kept for a person (the #1127 review's N1). */
  a?: { own?: string; theirs?: string };
  dm?: DuelPacked[];
  dh?: Prices;
  dat?: number;
  f?: number;
  fl?: number;
  /** 1: the Weekly Cup asked the deep check for this side (eventDeepCheck): its request gone with no read then means nothing to read. */
  cup?: 1;
  /** Before Dec 1, simplified: the plies one device sent alone (no longer read: left out). */
  u?: number[];
}
/** Maia's chances at level `L`, by ply: [near the engine's best, good, the move played] (the human-move check's numbers). */
interface Prices {
  L: number;
  v: Record<string, [number, number, number]>;
}
type Checks = Partial<Record<Color, Stored>>;

/** A game's check for one side, read: its moves in full, and the deep check's when it read them. */
export interface DuelCheck {
  src: DuelSource;
  moves: DuelMove[];
  done: boolean;
  at: number;
  n: DuelCounts | null;
  want: string | null;
  /** The two accounts share a device (our program scored every ply). */
  sameDevice?: boolean;
  /** Plies a device's numbers differed from our program's on, on the same build: the mover's own, and the other player's. */
  lies?: { own: number; theirs: number };
  /** The app versions the devices named: the mover's (`own`) and the other player's (`theirs`). */
  apps?: { own?: string; theirs?: string };
  /** The deep check's moves (priced when it posted them), and when. */
  deep?: DuelMove[];
  deepAt?: number;
}

const parseJson = <T>(s: string | null): T | null => {
  try {
    const v = s ? (JSON.parse(s) as T) : null;
    return v && typeof v === "object" ? v : null;
  } catch {
    return null;
  }
};

/** A move with Maia's chances from `prices` (when they were taken at `level`); `top`'s at the side's review level (`humanTop`: Fable's point 5). */
function priced(m: DuelMove, prices: Prices | undefined, level: number | undefined, top?: Prices, topLevel?: number): DuelMove {
  const v = prices && prices.L === level ? prices.v[String(m.ply)] : undefined;
  const t = top && topLevel !== undefined && top.L === topLevel ? top.v[String(m.ply)] : undefined;
  return { ...m, ...(v ? { human: [v[0], v[1]] as const, humanPlayed: v[2] } : {}), ...(t ? { humanTop: [t[0], t[1]] as const, humanTopPlayed: t[2] } : {}) };
}

/** A quick move with its logged chance at the lower level (when the side was read at `level`). */
function withLow(m: DuelMove, q: Stored["q"], level: number | undefined): DuelMove {
  const v = q && q.L === level ? q.v[String(m.ply)] : undefined;
  return v === undefined ? m : { ...m, humanLow: v };
}

/**
 * A side's stored moves read back: none before `from`, the first ply that can count (duelCountFrom: a side stored before theory was left
 * out keeps no theory move).
 */
function unpackAll(ps: readonly DuelPacked[] | undefined, moves: readonly string[], times: readonly number[], away: readonly number[], from: number): DuelMove[] {
  if (!ps?.length) return [];
  return ps.map((p) => unpackDuelMove(p, moves, times, away)).filter((m): m is DuelMove => !!m && m.ply >= from);
}

function readCheck(s: Stored | undefined, moves: readonly string[], times: readonly number[], away: readonly number[] = []): DuelCheck | null {
  if (!s) return null;
  const from = duelCountFrom(moves);
  // (Plies one device sent alone, from before every ply was agreed: left out.)
  const alone = new Set(s.u ?? []);
  const list = s.m
    ? unpackAll(s.m, moves, times, away, from)
        .filter((m) => !alone.has(m.ply))
        .map((m) => withLow(priced(m, s.h, s.L, s.ht, s.T), s.q, s.L))
    : (s.moves ?? []).filter((m) => m.ply >= from).map((m) => ({ ply: m.ply, move: m.move, best: m.best, loss: m.loss, rank: m.rank, bestExp: 0.5, gap: null, near: 1, legal: 2, thinkMs: m.thinkMs }));
  const deep = s.dm ? unpackAll(s.dm, moves, times, away, from).map((m) => priced(m, s.dh, s.L, s.dht, s.T)) : undefined;
  return {
    src: s.src ?? "server",
    moves: list,
    done: !!s.done,
    at: s.at,
    n: s.n ?? null,
    want: s.want ?? null,
    sameDevice: !!s.sd,
    ...(s.x ? { lies: s.x } : {}),
    ...(s.a ? { apps: s.a } : {}),
    ...(deep ? { deep, deepAt: s.dat ?? s.at } : {}),
  };
}

/** A side's check as core's duelLevel reads it (null: not done). `opp`: the other side's stored check (the lies this side's device told). */
function inputOf(row: Pick<GameRow, "id" | "white_id" | "black_id" | "result" | "ended_at" | "pre" | "control" | "times">, c: Color, check: DuelCheck | null, mine: Stored | undefined, opp: Stored | undefined): DuelGameInput | null {
  if (!check?.done) return null;
  const pre = parseJson<Pre>(row.pre) ?? {};
  // (Timing reads each move's clock before it and the game's speed: Dec 2, real games.)
  const ctl = duelControl(row.control);
  const clocks = duelClocks(ctl.baseSeconds * 1000, ctl.incrementSeconds * 1000, splitTimes(row));
  const clocked = (ms: readonly DuelMove[]) => ms.map((m) => (clocks[m.ply] === undefined ? m : { ...m, clockMs: clocks[m.ply]! }));
  return {
    id: row.id,
    at: row.ended_at,
    moves: clocked(check.moves),
    source: check.src,
    speed: duelSpeedOf(ctl.baseSeconds, ctl.incrementSeconds),
    ...(check.deep?.length ? { deep: clocked(check.deep) } : {}),
    ...(!check.deep?.length && mine?.want && mine.t !== undefined ? { deepWait: true } : {}),
    score: scoreOf(row.result, c),
    rating: pre[c]?.r ?? null,
    opp: pre[other(c)]?.r ?? null,
    rd: pre[c]?.rd ?? null,
    oppId: c === "w" ? row.black_id : row.white_id,
    // (A device that lied: its owner alone, as our program's numbers say: Dec 1, simplified.)
    disputed: mine?.x?.own ?? 0,
    caused: opp?.x?.theirs ?? 0,
    level: mine?.L ?? null,
    anchor: mine?.A ?? null,
    // (Past Maia's range: its own bars, V2. A side from before the level was kept: from its rating.)
    ...(mine?.L !== undefined ? { above: mine.hi === 1 } : {}),
    // (An anchored game's review level, where its `humanTop` were priced: Fable's point 5.)
    ...(mine?.T !== undefined ? { top: mine.T, topAbove: mine.Thi === 1 } : {}),
    ...(mine?.q && mine.q.L === mine.L ? { low: mine.q.low } : {}),
    // (A pool game: read from their record when pooled, the #1157 review's S2.)
    ...(mine?.R ? { record: { r: mine.R[0], rd: mine.R[1] } } : {}),
  };
}

/** One side of a game's row as core's duelLevel reads it; null when there is nothing of theirs to read (a game with no moves checked yet counts only for its lies). */
function levelInput(row: GameRow, c: Color, checks: Checks): DuelGameInput | null {
  const input = inputOf(row, c, readCheck(checks[c], splitMoves(row), splitTimes(row), splitAway(row)), checks[c], checks[other(c)]);
  return input && (input.moves.length || input.disputed || input.caused) ? input : null;
}

/**
 * What the slow total keeps of a game being cleared (ranked.ts purgeDuelGames; the row's `kept`): each side's moves as it adds them up
 * (core duelKeep), as JSON, and nothing else of the game. `decided`: when each side's case was last decided; a game from before that is
 * never read again, so nothing is kept for that side. Null: nothing to keep.
 */
export function keptOfGame(row: GameRow, decided: Record<Color, number | null>): string | null {
  const checks = parseJson<Checks>(row.checked) ?? {};
  const kept: Partial<Record<Color, DuelKept>> = {};
  for (const c of ["w", "b"] as const) {
    const input = row.ended_at > (decided[c] ?? 0) ? levelInput(row, c, checks) : null;
    if (input) kept[c] = duelKeep(input);
  }
  return Object.keys(kept).length ? JSON.stringify(kept) : null;
}

/** A cleared game's side from its row's `kept`, as core's duelLevel reads it (null: nothing kept for them). */
function keptInput(row: Pick<GameRow, "id" | "ended_at"> & { kept: string | null }, c: Color): DuelGameInput | null {
  const kept = parseJson<Partial<Record<Color, DuelKept>>>(row.kept)?.[c];
  return kept ? { id: row.id, at: row.ended_at, moves: [], source: "devices", score: null, rating: null, opp: null, kept } : null;
}

/** What the reviewer reads first: moves checked, how many were near the engine's best, the average loss and the strength it shows. */
export function duelCheckSummary(moves: readonly DuelMove[] | null | undefined): { checked: number; best: number; avgLoss: number | null; strength: number | null } {
  if (!moves?.length) return { checked: 0, best: 0, avgLoss: null, strength: null };
  const avg = moves.reduce((s, m) => s + m.loss, 0) / moves.length;
  return { checked: moves.length, best: moves.filter((m) => m.rank === 1 || m.loss <= FAIRPLAY.deep.nearBestLoss).length, avgLoss: Math.round(avg * 10) / 10, strength: ratingForLoss(avg) };
}

/** Each side's rating, deviation and games before the game (recordDuel's `pre`). */
type Pre = Partial<Record<Color, { r: number; rd: number; g: number }>>;

export interface GameRow {
  id: string;
  white_id: string;
  black_id: string;
  result: string;
  moves: string;
  times: string;
  away: string | null;
  ended_at: number;
  checked: string | null;
  pre: string | null;
  control: string;
}
export const GAME_COLS = "id, white_id, black_id, result, moves, times, away, ended_at, checked, pre, control";
const splitMoves = (r: Pick<GameRow, "moves">) => (r.moves ? r.moves.split(" ") : []);
const splitTimes = (r: Pick<GameRow, "times">) => (r.times ? r.times.split(",").map(Number) : []);
const splitAway = (r: Pick<GameRow, "away">) => (r.away ? r.away.split(",").map(Number) : []);
const scoreOf = (result: string, c: Color): number | null => (result === "1/2-1/2" ? 0.5 : result === "1-0" ? (c === "w" ? 1 : 0) : result === "0-1" ? (c === "b" ? 1 : 0) : null);
const sideOf = (ply: number): Color => (ply % 2 === 0 ? "w" : "b");

// ---------------- The devices, and our residents' program beside them ----------------

/** What a device is asked to score once a ranked game ends (its outcome's `judge`): the game and the plies. */
export function judgeRequest(gameId: string, moves: readonly string[]): { game: string; plies: number[] } | null {
  const plies = duelJudgePlies(moves);
  return plies.length ? { game: gameId, plies } : null;
}

/**
 * Which of a game's players nobody checks, one read: residents (users.resident), and players locked in the pool (HunChess AntiCheat, Eric,
 * Dec 2: "it's effectively a black hole for them at that point. No need to waste resources"; fairplay-pool.ts). Their sides are never
 * scored, and a person playing them has their own moves scored by our residents' program, as against a resident.
 */
async function residentsOf(sql: Sql, ids: readonly string[]): Promise<Set<string>> {
  const marks = ids.map(() => "?").join(", ");
  const rows = await sql.all<{ id: string }>(`SELECT id FROM users WHERE resident = 1 AND id IN (${marks}) UNION SELECT user_id AS id FROM anticheat_pool WHERE locked_at IS NOT NULL AND user_id IN (${marks})`, ...ids, ...ids);
  return new Set(rows.map((r) => r.id));
}

/** SQL: the account in `col` (a users row's alias) is one nobody checks (residentsOf's): a resident, or locked in the pool. */
const unchecked = (col: string) => `(COALESCE(${col}.resident, 0) = 1 OR EXISTS (SELECT 1 FROM anticheat_pool p WHERE p.user_id = ${col}.id AND p.locked_at IS NOT NULL))`;

/**
 * What each player's device is asked to score once a ranked game ends (duel-do.ts, the outcome's `judge`): both devices, every ply, in every
 * game. Against a resident our residents' program scores the person's moves (`residentsJudgeList`), and the device's answer is dropped
 * (acceptJudging). Between two players nobody checks (residents, or locked in the pool) the game is marked settled
 * at once. A player locked in the pool is asked as anyone is, and their answer dropped (acceptJudging): a game with no job would tell them
 * (the #1139 review's m4).
 */
export async function judgeAsks(sql: Sql, game: { id: string; moves: readonly string[]; players: { w: string; b: string } }): Promise<{ w?: { game: string; plies: number[] }; b?: { game: string; plies: number[] } }> {
  const req = judgeRequest(game.id, game.moves);
  if (!req) return {};
  const ids = [game.players.w, game.players.b];
  if ((await residentsOf(sql, ids)).size === 2) await sql.run("UPDATE ranked_1v1_games SET fair_at = ended_at WHERE id = ? AND fair_at IS NULL", game.id);
  return { w: req, b: req };
}

/** The most a device posts at once (POST /api/1v1/judge): its body's size and plies. */
export const JUDGE_BODY_MAX = 600_000;

/**
 * The numbers in for a game until it settles: each device's by its side (`w`, `b`; a resident's side holds our program's, in a game
 * against a resident), our program's for a game between two people (`r`), the build each came from (`v`, chess duelJudgeVersion), and
 * each device's app version (`a`, for a person reading the case page).
 */
interface Judged {
  w?: Record<string, DuelPacked>;
  b?: Record<string, DuelPacked>;
  r?: Record<string, DuelPacked>;
  v?: Partial<Record<Color | "r", string>>;
  a?: Partial<Record<Color, string>>;
  /** Set as the game settles: the plies drawn for our program to score too (drawSpot). The numbers are then kept until it has (spotNumbers). */
  s?: number[];
}
// (The whole number, the move's place and its ties too: a device that changed only those would make its opponent's moves look like an engine's.)
const same = (x: DuelPacked | undefined, y: DuelPacked | undefined) => !!x && !!y && JSON.stringify(x) === JSON.stringify(y);
/** Whether a device's number is a lie beside our program's. One we packed before an update, with fewer entries (Jan 1), says nothing either way. */
const lied = (x: DuelPacked | undefined, y: DuelPacked) => !!x && x.length === y.length && !same(x, y);

/**
 * The number that stands for a person's ply, and how: our program's (`ours`: in a game against a resident, the resident's side holds
 * it), else both devices' when they agree on one build (`agreed`), else none yet (our program scores it). `shared`: the two accounts share a
 * device, so neither device's number counts.
 */
function plyOf(j: Judged, ply: number, resident: Record<Color, boolean>, shared: boolean): { packed: DuelPacked; how: "ours" | "agreed" } | null {
  const c = sideOf(ply);
  const key = String(ply);
  const ours = resident[other(c)] ? j[other(c)]?.[key] : j.r?.[key];
  if (ours) return { packed: ours, how: "ours" };
  if (resident[other(c)] || shared) return null;
  const theirs = j[other(c)]?.[key];
  const own = j[c]?.[key];
  return theirs && same(own, theirs) && !!j.v?.[c] && j.v[c] === j.v[other(c)] ? { packed: theirs, how: "agreed" } : null;
}

/** A person's plies with no number standing yet (plyOf): what our residents' program is asked to score. A resident's side isn't checked. */
function oursWanted(j: Judged, plies: readonly number[], resident: Record<Color, boolean>, shared: boolean): number[] {
  return plies.filter((p) => !resident[sideOf(p)] && !plyOf(j, p, resident, shared));
}

/** One person's side as the numbers stand (plyOf): its moves, how each was scored, and each device's differences from ours. */
function sideNumbers(j: Judged, plies: readonly number[], c: Color, resident: Record<Color, boolean>, shared: boolean): { m: DuelPacked[]; n: DuelCounts; x?: { own: number; theirs: number } } {
  const n: DuelCounts = { agreed: 0, ours: 0, missing: 0 };
  const x = { own: 0, theirs: 0 };
  let builds = 0;
  const m: DuelPacked[] = [];
  for (const p of plies.filter((q) => sideOf(q) === c)) {
    const got = plyOf(j, p, resident, shared);
    if (!resident[other(c)] && !shared) {
      const own = j[c]?.[String(p)];
      const theirs = j[other(c)]?.[String(p)];
      if (own && theirs && j.v?.[c] !== j.v?.[other(c)]) builds++;
      // (A device's number against ours on the same build: two honest answers there are identical, so a difference is a lie.)
      if (got?.how === "ours" && j.v?.r) {
        if (j.v[c] === j.v.r && lied(own, got.packed)) x.own++;
        if (j.v[other(c)] === j.v.r && lied(theirs, got.packed)) x.theirs++;
      }
    }
    if (!got) n.missing++;
    else {
      n[got.how]++;
      m.push(got.packed);
    }
  }
  if (builds) n.builds = builds;
  return { m, n, ...(x.own || x.theirs ? { x } : {}) };
}

/** `n` of each side's plies at random. */
function drawSpot(plies: readonly number[], n: number): number[] {
  return (["w", "b"] as const)
    .flatMap((c) => {
      const left = plies.filter((p) => sideOf(p) === c);
      return Array.from({ length: Math.min(n, left.length) }, () => left.splice(Math.floor((crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32) * left.length), 1)[0]!);
    })
    .sort((a, b) => a - b);
}

/**
 * What our program has yet to score of a settled game's draw (`s`): the drawn plies, then, where a device's number for one differs from
 * ours, every other ply. Whatever build the device names: the name is the device's own word (only what's charged to it asks for ours, `x`).
 */
function spotWanted(j: Judged, plies: readonly number[]): number[] {
  const drawn = j.s ?? [];
  const left = drawn.filter((p) => !j.r?.[p]);
  const differs = (p: number) => (["w", "b"] as const).some((c) => lied(j[c]?.[p], j.r![p]!));
  return left.length || !drawn.some(differs) ? left : plies.filter((p) => !j.r?.[p]);
}

/** Whether two accounts share a device marker (fairplay_devices): one person's two accounts can't check each other (the review's S5). */
async function sameDevice(sql: Sql, a: string, b: string): Promise<boolean> {
  return !!(await sql.first("SELECT 1 AS n FROM fairplay_devices x JOIN fairplay_devices y ON y.device = x.device WHERE x.user_id = ? AND y.user_id = ? LIMIT 1", a, b));
}

/** A version string as posted (a short label; anything else reads as no version). */
const versionOf = (v: unknown, max: number): string | null => (typeof v === "string" && v.length > 0 && v.length <= max ? v : null);

/** Posted reports worked out by the judge's own code, by ply: only the game's scored plies, and only reports that hold together. */
function packedOf(row: Pick<GameRow, "moves">, reports: Record<string, unknown>): Record<string, DuelPacked> {
  const moves = splitMoves(row);
  const wanted = new Set(duelJudgePlies(moves));
  const fens = duelPositions(moves);
  const patch: Record<string, DuelPacked> = {};
  for (const [k, report] of Object.entries(reports).slice(0, FAIRPLAY.duel.maxPlies)) {
    const ply = Number(k);
    if (!Number.isInteger(ply) || !wanted.has(ply)) continue;
    let m: ReturnType<typeof duelMoveFromReport> = null;
    try {
      m = duelMoveFromReport(fens[ply]!, moves[ply]!, ply, moves[ply - 1] ?? null, report as JudgeReport);
    } catch {
      m = null;
    }
    if (m) patch[String(ply)] = packDuelMove(m);
  }
  return patch;
}

/**
 * Some numbers for a game not yet settled, from a device (`w`, `b`) or our program (`r`, or a resident's side): each report worked out by
 * the judge's own code (a report that doesn't hold together is dropped), kept under its key with its build. Once every person's ply has a
 * number standing (plyOf), it settles at once. Answers only whether it has settled: never what was kept (the review's N2).
 */
async function takeNumbers(sql: Sql, row: GameRow & { fair_at: number | null }, key: Color | "r", reports: Record<string, unknown>, version: { engine: string | null; app: string | null }, now: number): Promise<boolean> {
  const plies = duelJudgePlies(splitMoves(row));
  const patch = packedOf(row, reports);
  if (Object.keys(patch).length) {
    const add: Judged = { [key]: patch, v: { [key]: version.engine ?? "?" }, ...(version.app && key !== "r" ? { a: { [key]: version.app } } : {}) };
    await sql.run("UPDATE ranked_1v1_games SET judged = json_patch(COALESCE(judged, '{}'), ?) WHERE id = ? AND fair_at IS NULL", JSON.stringify(add), row.id);
  }
  const fresh = await sql.first<{ judged: string | null; fair_at: number | null }>("SELECT judged, fair_at FROM ranked_1v1_games WHERE id = ?", row.id);
  if (!fresh || fresh.fair_at !== null) return true;
  const residents = await residentsOf(sql, [row.white_id, row.black_id]);
  const resident = { w: residents.has(row.white_id), b: residents.has(row.black_id) };
  const j = parseJson<Judged>(fresh.judged) ?? {};
  if (oursWanted(j, plies, resident, false).length) return false;
  // (Every ply agreed: unless one person's two accounts on one device scored each other.)
  if (!residents.size && (await sameDevice(sql, row.white_id, row.black_id)) && oursWanted(j, plies, resident, true).length) return false;
  return settleGame(sql, row.id, now);
}

/**
 * A device's numbers for some of a finished game's plies (POST /api/1v1/judge, `{ game, reports: { [ply]: JudgeReport }, version: { app,
 * engine } }`): only a player in the game, only while it hasn't settled (takeNumbers). Whether it has settled is told here, never to the app
 * (index.ts answers `{ ok }`).
 */
export async function acceptJudging(sql: Sql, user: Pick<User, "id">, body: unknown, now: number): Promise<{ ok: true; settled: boolean } | { ok: false; status: number; message: string }> {
  const b = body as { game?: unknown; reports?: unknown; version?: { app?: unknown; engine?: unknown } | null } | null;
  if (!b || typeof b.game !== "string" || !b.reports || typeof b.reports !== "object") return { ok: false, status: 400, message: "Bad request" };
  const row = await sql.first<GameRow & { fair_at: number | null }>(`SELECT ${GAME_COLS}, fair_at FROM ranked_1v1_games WHERE id = ?`, b.game);
  const side: Color | null = row?.white_id === user.id ? "w" : row?.black_id === user.id ? "b" : null;
  if (!row || !side) return { ok: false, status: 404, message: "Not found" };
  // (Locked in the pool: asked as anyone, answered as a game still open is, nothing taken (judgeAsks). Before the settled check: a game
  // between two locked players settles at once, and `settled: true` at a first post, which a normal game never answers, would tell them
  // (the #1139 delta review's D4).)
  if ((await residentsOf(sql, [user.id])).size) return { ok: true, settled: false };
  // (Settled already, or from before the checks: nothing more is taken.)
  if (row.fair_at !== null || row.pre === null) return { ok: true, settled: true };
  // (Against a resident: our program's numbers are the ones used, so the device's aren't kept.)
  if (await isResident(sql, side === "w" ? row.black_id : row.white_id)) return { ok: true, settled: false };
  const version = { engine: versionOf(b.version?.engine, 80), app: versionOf(b.version?.app, 40) };
  return { ok: true, settled: await takeNumbers(sql, row, side, b.reports as Record<string, unknown>, version, now) };
}

/** The most games the residents' program is handed at once, and the most rows a list reads to find them (it filters before its limit). */
const RESIDENT_LIST_MAX = 20;
const RESIDENT_SCAN = 100;

/** SQL: one of the game's players is noticed (fairplay_duel_noticed): our program reads it first, as soon as it ends, so closing the app gains nothing. */
const NOTICED_SQL = (g: string) => `EXISTS (SELECT 1 FROM fairplay_duel_noticed WHERE user_id IN (${g}.white_id, ${g}.black_id))`;
/** SQL: one of the game's players is in the silent pool: what's left of its draw comes before the others', as their release waits for it (poolAct). */
const POOLED_SQL = "EXISTS (SELECT 1 FROM fairplay_cases WHERE status = 'pool' AND user_id IN (white_id, black_id))";

/**
 * Until when a noticed player's new search meets nobody (the two-game rule): up to `odds.notice.holdMs`, while their last game still waits
 * for our program, so the answer can land before their next one. Null: no hold. Never sent to the app.
 */
export async function noticedHold(sql: Sql, userId: string, now: number): Promise<number | null> {
  const row = await sql.first(
    `SELECT 1 FROM fairplay_duel_noticed n JOIN ranked_1v1_games g ON (g.white_id = n.user_id OR g.black_id = n.user_id)
     WHERE n.user_id = ? AND g.ended_at > ? AND g.pre IS NOT NULL AND (g.fair_at IS NULL OR g.human_wait > 0) LIMIT 1`,
    userId,
    now - FAIRPLAY.duel.settleMinutes * 60_000,
  );
  return row ? now + FAIRPLAY.duel.odds.notice.holdMs : null;
}

/** A game's slot among the program's loops (one per core: the delta review's N-a), so two loops never take the same game. */
const slotOf = (id: string, slots: number) => [...id].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7) % slots;

/**
 * The residents' program's list (GET /api/admin/residents/judge, residents.ts), the oldest first: games not yet settled with a person's
 * plies our program must score (a game against a resident at once; a game between two people `duel.settleMinutes` after it ended, the
 * plies its devices didn't agree on), and games settled with plies nobody scored while a side still waits for the deep check (the late
 * numbers count: the delta review's S-c). Restart-safe: a game is listed until it settles. A listed game with nothing left to score is
 * settled right here. `slot`: the program's judge loop of `slots` (N-a).
 */
export async function residentsJudgeList(sql: Sql, limit = 5, now = Date.now(), slot: { k: number; n: number } | null = null): Promise<{ games: { game: string; moves: string[]; plies: number[] }[] }> {
  const want = Math.max(1, Math.min(RESIDENT_LIST_MAX, Math.floor(limit)));
  const mine = (id: string) => !slot || slot.n <= 1 || slotOf(id, slot.n) === slot.k;
  type Row = GameRow & { judged: string | null; rw: number | null; rb: number | null };
  const people = `JOIN users w ON w.id = g.white_id JOIN users b ON b.id = g.black_id`;
  const cols = GAME_COLS.split(", ").map((c) => `g.${c}`).join(", ");
  const games: { game: string; moves: string[]; plies: number[] }[] = [];
  const open = await sql.all<Row>(
    `SELECT ${cols}, g.judged, ${unchecked("w")} AS rw, ${unchecked("b")} AS rb FROM ranked_1v1_games g ${people}
     WHERE g.fair_at IS NULL AND g.pre IS NOT NULL AND NOT (${unchecked("w")} AND ${unchecked("b")})
     AND (${unchecked("w")} != ${unchecked("b")} OR g.ended_at < ? OR ${NOTICED_SQL("g")}) ORDER BY ${NOTICED_SQL("g")} DESC, g.ended_at LIMIT ?`,
    now - FAIRPLAY.duel.settleMinutes * 60_000,
    RESIDENT_SCAN,
  );
  for (const r of open) {
    if (games.length >= want) break;
    if (!mine(r.id)) continue;
    const moves = splitMoves(r);
    const resident = { w: r.rw === 1, b: r.rb === 1 };
    const j = parseJson<Judged>(r.judged) ?? {};
    const plies = duelJudgePlies(moves);
    const shared = !resident.w && !resident.b && (await sameDevice(sql, r.white_id, r.black_id));
    const need = oursWanted(j, plies, resident, shared);
    // (Everything scored, yet not settled (a settle that stopped halfway): settled now, so it never hides the next.)
    if (!need.length) await settleGame(sql, r.id, now);
    else games.push({ game: r.id, moves, plies: need });
  }
  if (games.length < want) {
    // (Settled with plies nobody scored, a side still waiting for the deep check: our program's late numbers count. The oldest of each
    // tier, read along the index of the few waiting (accounts.ts makes it, AFTER_COLUMNS): sorting every one waiting read them all.)
    const late = await sql.all<GameRow>(
      `SELECT * FROM (${WAIT_TIERS.map((k) => `SELECT * FROM (SELECT ${GAME_COLS} FROM ranked_1v1_games INDEXED BY ranked_1v1_games_wait WHERE server_wait = ${k} AND server_wait > 0 AND fair_at IS NOT NULL ORDER BY ended_at LIMIT ?1)`).join(" UNION ALL ")})
       ORDER BY ended_at LIMIT ?1`,
      RESIDENT_SCAN,
    );
    for (const r of late) {
      if (games.length >= want) break;
      if (!mine(r.id)) continue;
      const checks = parseJson<Checks>(r.checked) ?? {};
      const moves = splitMoves(r);
      const plies = (["w", "b"] as const).flatMap((c) => missingOf(checks[c], moves, c));
      if (plies.length) games.push({ game: r.id, moves, plies: plies.sort((a, b) => a - b) });
    }
  }
  if (games.length < want) {
    // (Last, so they hold nothing up: the plies drawn in settled games, spotNumbers. The rest of a game that differed comes after every
    // draw; the program reads the list again after each, judge.ts: a whole game takes about half a minute.)
    const rest: typeof games = [];
    const waiting = (and: string) =>
      sql.all<GameRow & { judged: string }>(`SELECT ${GAME_COLS}, judged FROM ranked_1v1_games INDEXED BY ranked_1v1_games_spot WHERE fair_at IS NOT NULL AND judged IS NOT NULL ${and} ORDER BY ended_at LIMIT ?`, RESIDENT_SCAN);
    // (A pooled player's first, the whole of a game that differed too: a release waits for it.)
    const pooled = await waiting(`AND ${POOLED_SQL}`);
    const first = new Set(pooled.map((r) => r.id));
    for (const r of [...pooled, ...(await waiting("")).filter((x) => !first.has(x.id))]) {
      if (games.length >= want) break;
      if (!mine(r.id)) continue;
      const moves = splitMoves(r);
      const j = parseJson<Judged>(r.judged);
      const plies = j ? spotWanted(j, duelJudgePlies(moves)) : [];
      if (!first.has(r.id) && plies.some((p) => !j!.s!.includes(p))) rest.push({ game: r.id, moves, plies });
      else if (plies.length) games.push({ game: r.id, moves, plies });
      // (Everything scored, not yet taken in; or a game with nothing drawn, whose numbers nobody needs.)
      else if (j?.s) await spotNumbers(sql, r, {}, null, now);
      else await sql.run("UPDATE ranked_1v1_games SET judged = NULL WHERE id = ? AND fair_at IS NOT NULL", r.id);
    }
    games.push(...rest.slice(0, want - games.length));
  }
  return { games };
}

/** A settled side's plies nobody scored, while it waits for the deep check (our program's late numbers fill them). */
function missingOf(s: Stored | undefined, moves: readonly string[], c: Color): number[] {
  if (!s || s.src === "server" || !s.n?.missing || !s.want) return [];
  const have = new Set((s.m ?? []).map((p) => p[0]));
  return duelJudgePlies(moves).filter((p) => sideOf(p) === c && !have.has(p));
}

/**
 * Our program's late numbers for a game settled with plies nobody scored (past `duel.programWaitHours`), while a side still waits for the
 * deep check (S-c): each report worked out as any, added to the side as ours; with nothing missing any more the side stops waiting, and
 * the player's level is worked out again. True while it still takes more.
 */
async function lateNumbers(sql: Sql, row: GameRow, reports: Record<string, unknown>, now: number): Promise<boolean> {
  const checks = parseJson<Checks>(row.checked) ?? {};
  const moves = splitMoves(row);
  const fens = duelPositions(moves);
  let more = false;
  for (const c of ["w", "b"] as const) {
    const s = checks[c];
    const wanted = new Set(missingOf(s, moves, c));
    if (!s || !wanted.size) continue;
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
    if (!add.length) {
      more = true;
      continue;
    }
    const n = s.n!;
    const missing = wanted.size - add.length;
    const next: Stored = { ...s, m: [...(s.m ?? []), ...add].sort((a, b) => a[0] - b[0]), n: { ...n, ours: n.ours + add.length, missing }, at: now };
    if (missing <= 0 && s.want === WANT_MISSING) {
      delete next.want;
      delete next.t;
    }
    more ||= missing > 0;
    checks[c] = next;
    // (Never onto a game cleared since it was read: it has its summary now, ranked.ts purgeDuelGames.)
    await sql.run("UPDATE ranked_1v1_games SET checked = ?, human_wait = ? WHERE id = ? AND moves != ''", JSON.stringify(checks), humanWaitOf(checks), row.id);
    await sql.run(`UPDATE ranked_1v1_games SET server_wait = ${SERVER_WAIT_SQL} WHERE id = ?`, row.id);
    await duelRelevel(sql, c === "w" ? row.white_id : row.black_id, now);
  }
  return more;
}

/**
 * Our program's numbers for the plies drawn in a settled game (docs/decisions/2027-01-01-duel-rescore.md). Once all it was asked for are in
 * (spotWanted), ours stand in the sides' stored numbers, and the devices' go. A ply whose numbers changed is priced again, and with the price
 * its player's level is worked out again, as after any check (residentHuman): it acts from then on and undoes nothing by itself. Answers
 * whether it still takes more.
 */
async function spotNumbers(sql: Sql, row: GameRow & { judged: string | null }, reports: Record<string, unknown>, engine: string | null, now: number): Promise<boolean> {
  const patch = packedOf(row, reports);
  // (Updated between two of its scorings: no one build stands for them all, so a difference is charged to nobody.)
  const was = parseJson<Judged>(row.judged)?.v?.r;
  const build = was !== undefined && was !== engine ? "two builds" : engine;
  if (Object.keys(patch).length)
    await sql.run(
      "UPDATE ranked_1v1_games SET judged = json_patch(judged, ?) WHERE id = ? AND fair_at IS NOT NULL AND json_extract(judged, '$.s') IS NOT NULL",
      JSON.stringify({ r: patch, v: { r: build ?? "?" } } satisfies Judged),
      row.id,
    );
  const fresh = await sql.first<{ judged: string | null; checked: string | null; human_wait: number }>("SELECT judged, checked, human_wait FROM ranked_1v1_games WHERE id = ?", row.id);
  const j = parseJson<Judged>(fresh?.judged ?? null);
  const checks = parseJson<Checks>(fresh?.checked ?? null);
  if (!fresh || !j?.s || !checks) return false;
  const plies = duelJudgePlies(splitMoves(row));
  if (spotWanted(j, plies).length) return true;
  const changed = new Map<Color, number>();
  for (const c of ["w", "b"] as const) {
    const s = checks[c];
    if (s?.src !== "devices") continue;
    const was = new Map((s.m ?? []).map((p) => [p[0], p]));
    const { m, n, x } = sideNumbers(j, plies, c, { w: false, b: false }, false);
    const moved = m.filter((p) => !same(was.get(p[0]), p)).map((p) => String(p[0]));
    const drawn = j.s.filter((p) => sideOf(p) === c);
    const next: Stored = { ...s, m, n: { ...n, spot: [drawn.length, drawn.length] }, ...(x ? { x } : {}) };
    if (moved.length) {
      changed.set(c, moved.length);
      // (Maia's chances were for the moves near the best by the old numbers: asked again for these plies.)
      for (const k of ["h", "ht", "q"] as const) if (next[k]) next[k] = { ...next[k]!, v: Object.fromEntries(Object.entries(next[k]!.v).filter(([p]) => !moved.includes(p))) } as never;
      delete next.hf;
      next.fixed = now;
    }
    checks[c] = next;
  }
  // (A side being priced right now is read by nobody yet: taken in once it is, at the list's next read.)
  if (changed.size && (fresh.human_wait === 1 || fresh.human_wait === 2)) return false;
  // (Only onto the row as read: a price, a deep read or a clearing that came between, and the list's next read takes it in.)
  const done = await sql.first(
    "UPDATE ranked_1v1_games SET checked = ?, judged = NULL, human_wait = ? WHERE id = ? AND checked = ? AND judged = ? RETURNING id",
    JSON.stringify(checks),
    humanWaitOf(checks),
    row.id,
    fresh.checked,
    fresh.judged,
  );
  // (A moved player stays moved (the release is their pool games'), so whoever looks at them is told what they were read on has changed. And
  // their release waited for these numbers (poolAct): read again now; moves that changed still wait for their prices.)
  for (const [c, uid] of done ? ([["w", row.white_id], ["b", row.black_id]] as const) : []) {
    if ((await caseOf(sql, uid))?.status !== "pool") continue;
    const n = changed.get(c);
    if (n) await logCase(sql, uid, "note", "detection", `1 v 1: our own program's scores changed ${n} of their moves in game ${row.id.slice(0, 5)}; their games are read on those now`, now);
    await duelRelevel(sql, uid, now);
  }
  return false;
}

/**
 * Our residents' program's numbers for a game (POST /api/admin/residents/judge, `{ game, reports, version: { engine } }`): in a game against
 * a resident, as the resident's; in a game between two people, as ours (`r`), for the plies its devices didn't agree on; for a game settled
 * with plies nobody scored, its late numbers. Never for a game between two residents.
 */
export async function residentJudging(sql: Sql, body: unknown, now: number): Promise<{ ok: true; settled: boolean } | { ok: false; status: number; message: string }> {
  const b = body as { game?: unknown; reports?: unknown; version?: { engine?: unknown } | null } | null;
  if (!b || typeof b.game !== "string" || !b.reports || typeof b.reports !== "object") return { ok: false, status: 400, message: "Bad request" };
  const row = await sql.first<GameRow & { fair_at: number | null; judged: string | null; rw: number | null; rb: number | null }>(
    `SELECT ${GAME_COLS.split(", ").map((c) => `g.${c}`).join(", ")}, g.fair_at, g.judged, ${unchecked("w")} AS rw, ${unchecked("b")} AS rb FROM ranked_1v1_games g LEFT JOIN users w ON w.id = g.white_id LEFT JOIN users b ON b.id = g.black_id WHERE g.id = ?`,
    b.game,
  );
  const reports = b.reports as Record<string, unknown>;
  const engine = versionOf(b.version?.engine, 80);
  if (row?.fair_at && row.judged) return { ok: true, settled: !(await spotNumbers(sql, row, reports, engine, now)) };
  // (Never a game between two residents: nobody is checked there.)
  if (!row || (row.rw === 1 && row.rb === 1)) return { ok: false, status: 404, message: "Not found" };
  if (row.fair_at !== null) return { ok: true, settled: !(await lateNumbers(sql, row, reports, now)) };
  if (row.pre === null) return { ok: true, settled: true };
  const key: Color | "r" = row.rw === 1 ? "w" : row.rb === 1 ? "b" : "r";
  return { ok: true, settled: await takeNumbers(sql, row, key, reports, { engine, app: null }, now) };
}

// ---------------- The human-move check: our residents' program prices the moves ----------------

/**
 * One side's moves for our residents' program to price: Maia's chances at `level` (its opponent read at the same level) for each ply's
 * scored moves. `best`: in a ply whose judge's top moves are all sound (core duelFullTop), the judge's best move's expected score, so the
 * program can score Maia's likely moves the judge didn't against it (`human.scoreChance`; Fable's point 7). `quick`: a quick move, whose
 * chance the program asks at `low` too (logged only: FAIRPLAY.duel.quick; never at a review level).
 */
export interface HumanAsk {
  game: string;
  side: Color;
  moves: string[];
  level: number;
  plies: { ply: number; near: string[]; good: string[]; best?: number; quick?: 1 }[];
  low?: number;
  /** When its moves were last changed by our program's scores (none: never): sent back with the prices. */
  fixed?: number;
}

/**
 * A side's plies not yet priced at its level (only those whose scored moves were kept: a pick from before the check can't be priced); `top`:
 * at an anchored side's review level (`T`, Fable's point 5).
 */
function unpriced(s: Stored | undefined, top = false): HumanAsk["plies"] {
  const level = top ? s?.T : s?.L;
  if (!s?.done || !s.m?.length || level === undefined) return [];
  const p = top ? s.ht : s.h;
  const have = p?.L === level ? p.v : {};
  const out: HumanAsk["plies"] = [];
  for (const p of s.m) {
    const c = packedClasses(p);
    if (!c || have[String(p[0])]) continue;
    const full = duelFullTop({ sound: c.near.length + c.good.length, legal: p[7] });
    out.push({ ply: p[0], ...c, ...(full ? { best: p[4] } : {}) });
  }
  return out;
}

/**
 * A side's place in the pricing list at one of its levels (the v2 review's S4): 1 its first prices are wanted, 2 the rest of it was priced
 * before (plies corrected or filled in since, spotNumbers and lateNumbers: behind every game not read yet), 3 the program failed on it (last, so one it can't price never holds up the
 * rest); 0 when nothing is left to price.
 */
const placeOf = (s: Stored | undefined, top: boolean): number => (!unpriced(s, top).length ? 0 : s!.hf !== undefined ? 3 : (top ? s!.ht : s!.h) ? 2 : 1);

/** A game's place in the pricing list: the first of its sides' (0: nothing left to price). */
function humanWaitOf(checks: Checks): number {
  const ks = (["w", "b"] as const).flatMap((c) => [placeOf(checks[c], false), placeOf(checks[c], true)]).filter((k) => k > 0);
  return ks.length ? Math.min(...ks) : 0;
}

/**
 * Writes a game's place in the pricing list (`human_wait`) as its sides were read, and only while they still are: a correction's place
 * (spotNumbers) never goes back to what came before it. One left behind is put right at the list's next read. Returns the place.
 */
async function keepWait(sql: Sql, r: Pick<GameRow, "id" | "checked"> | null): Promise<number> {
  const wait = humanWaitOf(parseJson<Checks>(r?.checked ?? null) ?? {});
  if (r) await sql.run("UPDATE ranked_1v1_games SET human_wait = ? WHERE id = ? AND checked = ?", wait, r.id, r.checked);
  return wait;
}

/**
 * The residents' program's pricing list (GET /api/admin/residents/human): settled games' sides whose moves aren't priced yet, those it
 * failed on last, the oldest first within each, each with its level (Maia reads its opponent at the same level) and every ply's scored
 * moves near the best and good; an anchored side twice, at its level and at its review level (`T`: Fable's point 5). A row with nothing left
 * to price leaves the list. `slot`: the program's loop of `slots` (as the judge's).
 */
export async function residentsHumanList(sql: Sql, limit = 3, slot: { k: number; n: number } | null = null): Promise<{ sides: HumanAsk[] }> {
  const want = Math.max(1, Math.min(RESIDENT_LIST_MAX, Math.floor(limit)));
  const rows = await sql.all<GameRow & { human_wait: number }>(`SELECT ${GAME_COLS}, human_wait FROM ranked_1v1_games g WHERE human_wait > 0 ORDER BY human_wait, ${NOTICED_SQL("g")} DESC, ended_at LIMIT ?`, RESIDENT_SCAN);
  const sides: (HumanAsk & { order: number })[] = [];
  // (The rows' own order: a noticed player's first.)
  const first = new Map(rows.map((r, i) => [r.id, i]));
  for (const r of rows) {
    if (slot && slot.n > 1 && slotOf(r.id, slot.n) !== slot.k) continue;
    const checks = parseJson<Checks>(r.checked) ?? {};
    // (Its place kept true: nothing left, or a place that moved.)
    const w = humanWaitOf(checks);
    if (w !== r.human_wait) await keepWait(sql, r);
    for (const c of ["w", "b"] as const) {
      // (Its level's prices, then an anchored side's at its review level: Fable's point 5.)
      for (const top of [false, true]) {
        const plies = unpriced(checks[c], top);
        if (plies.length) sides.push({ game: r.id, side: c, moves: splitMoves(r), level: top ? checks[c]!.T! : checks[c]!.L!, ...(checks[c]!.fixed !== undefined ? { fixed: checks[c]!.fixed } : {}), ...(top ? { plies } : withQuick(r, c, checks[c]!, plies)), order: placeOf(checks[c], top) });
      }
    }
  }
  return { sides: sides.sort((a, b) => a.order - b.order || first.get(a.game)! - first.get(b.game)!).slice(0, want).map(({ order: _o, ...x }) => x) };
}

/** A side's list with its quick moves marked and the level to ask them at (none: the lower level is past Maia's range, or theirs isn't known yet). */
function withQuick(r: GameRow, c: Color, s: Stored, plies: HumanAsk["plies"]): Pick<HumanAsk, "plies" | "low"> {
  const low = quickLow(s.L!);
  if (low === null || !quickKnown(s.L, parseJson<Pre>(r.pre)?.[c]?.r)) return { plies };
  const ctl = duelControl(r.control);
  const times = splitTimes(r);
  const clocks = duelClocks(ctl.baseSeconds * 1000, ctl.incrementSeconds * 1000, times);
  const legal = new Map(s.m!.map((p) => [p[0], p[7]]));
  const marked = plies.map((p) => (isQuick({ thinkMs: times[p.ply] ?? 0, clockMs: clocks[p.ply], legal: legal.get(p.ply) ?? 0 }) ? { ...p, quick: 1 as const } : p));
  return marked.some((p) => p.quick) ? { plies: marked, low } : { plies };
}

/** The quick moves' chances at the lower level as posted, for the plies `want`ed; anything but a probability is left out. */
function quickOf(raw: unknown, want: ReadonlySet<number>, was: Record<string, number>): Record<string, number> {
  const v = { ...was };
  if (!raw || typeof raw !== "object") return v;
  for (const [key, x] of Object.entries(raw)) if (want.has(Number(key)) && typeof x === "number" && x >= 0 && x <= 1) v[key] = Math.round(x * 10_000) / 10_000;
  return v;
}

/** Maia's chances as posted, each a probability and near + good at most 1, for the plies `want`ed. */
function pricesOf(raw: unknown, want: ReadonlySet<number>, was: Prices["v"] = {}): Prices["v"] {
  const v: Prices["v"] = { ...was };
  for (const [key, x] of Object.entries((raw ?? {}) as Record<string, unknown>)) {
    if (!want.has(Number(key)) || !Array.isArray(x) || x.length !== 3) continue;
    const [near, good, played] = x as unknown[];
    if (![near, good, played].every((n) => typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 1) || (near as number) + (good as number) > 1.0001) continue;
    const r4 = (n: unknown) => Math.round((n as number) * 10_000) / 10_000;
    v[key] = [r4(near), r4(good), r4(played)];
  }
  return v;
}

/**
 * The residents' program's prices for a side (POST /api/admin/residents/human, `{ game, side, level, prices: { [ply]: [near, good,
 * played] } }`): Maia's chances at the side's level, kept on the side (`h`), or at an anchored side's review level (`T`, kept as `ht`:
 * Fable's point 5); any other is refused (the side's level moved on). With nothing
 * left to price the game leaves the list; the player's level is worked out again (one game can be enough: the fast path). `failed: true`:
 * the program couldn't price it (marked, and listed after everything else until it can: the v2 review's S4). `quick` beside the prices:
 * the quick moves' chances at the lower level `low`, kept for later reading (`q`); their absence or faults change nothing else.
 */
export async function residentHuman(sql: Sql, body: unknown, now: number): Promise<{ ok: true; done: boolean } | { ok: false; status: number; message: string }> {
  const b = body as { game?: unknown; side?: unknown; level?: unknown; prices?: unknown; quick?: unknown; low?: unknown; fixed?: unknown; failed?: unknown } | null;
  const failed = b?.failed === true;
  if (!b || typeof b.game !== "string" || (b.side !== "w" && b.side !== "b") || typeof b.level !== "number" || (!failed && (!b.prices || typeof b.prices !== "object"))) return { ok: false, status: 400, message: "Bad request" };
  const c = b.side as Color;
  const row = await sql.first<GameRow>(`SELECT ${GAME_COLS} FROM ranked_1v1_games WHERE id = ?`, b.game);
  const s = row ? (parseJson<Checks>(row.checked) ?? {})[c] : undefined;
  if (!row || !s?.done) return { ok: false, status: 404, message: "Not found" };
  // (At its level, or an anchored side's review level: Fable's point 5. The two always differ: the review level is the higher.)
  const top = s.T !== undefined && s.T === b.level && s.L !== b.level;
  if (s.L === undefined || (s.L !== b.level && !top)) return { ok: false, status: 409, message: "Not at that level" };
  // (Asked for before our program's scores changed its moves: the chances are for the old ones. A program from before this sends nothing.)
  if (typeof b.fixed === "number" && b.fixed !== (s.fixed ?? 0)) return { ok: false, status: 409, message: "Its moves changed" };
  const uid = c === "w" ? row.white_id : row.black_id;
  if (failed) {
    await sql.run(`UPDATE ranked_1v1_games SET checked = json_set(checked, '$.${c}.hf', ?) WHERE id = ?`, now, row.id);
    await keepWait(sql, await sql.first<Pick<GameRow, "id" | "checked">>("SELECT id, checked FROM ranked_1v1_games WHERE id = ?", row.id));
    // (The level worked out again, which a side it can't price no longer holds: the delta review's N3.)
    await duelRelevel(sql, uid, now);
    return { ok: true, done: false };
  }
  const was = top ? s.ht : s.h;
  const want = new Set(unpriced(s, top).map((p) => p.ply));
  const v = pricesOf(b.prices, want, was?.L === b.level ? was.v : {});
  // (In the same write, so the two can't part; none, no key.)
  const low = top ? null : quickLow(b.level);
  // (Only chances asked at the level they're kept under: the setting may have changed since they were asked, or since the last post.)
  const lows = low === null || b.low !== low ? {} : quickOf(b.quick, want, s.q?.L === b.level && s.q.low === low ? s.q.v : {});
  const q = Object.keys(lows).length ? { L: b.level, low, v: lows } : null;
  await sql.run(`UPDATE ranked_1v1_games SET checked = json_remove(json_set(checked, '$.${c}.${top ? "ht" : "h"}', json(?)${q ? `, '$.${c}.q', json(?)` : ""}), '$.${c}.hf') WHERE id = ?`, JSON.stringify({ L: b.level, v }), ...(q ? [JSON.stringify(q)] : []), row.id);
  const wait = await keepWait(sql, await sql.first<Pick<GameRow, "id" | "checked">>("SELECT id, checked FROM ranked_1v1_games WHERE id = ?", row.id));
  await duelRelevel(sql, uid, now);
  return { ok: true, done: wait === 0 };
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
  await sql.run(`INSERT INTO fairplay_duel_trail (user_id, trail) SELECT ?, ? WHERE ${ACCOUNT_THERE} ON CONFLICT (user_id) DO UPDATE SET trail = excluded.trail`, userId, JSON.stringify(kept), userId);
}

/**
 * After a person's decision on their case, the top of their rating then (the v2 review's S2): the rating and deviation before their first
 * ranked game after it (ratings move only with games), plus `human.anchor.rdTimes` deviations. A level is never below it, so a cleared
 * improver isn't read as the player they were before the decision. Null without a decision.
 */
async function decisionTop(sql: Sql, userId: string, c?: Case | null): Promise<number | null> {
  const at = (c === undefined ? await caseOf(sql, userId) : c)?.decided_at ?? null;
  if (at === null) return null;
  const g = await sql.first<{ white_id: string; pre: string | null }>(
    "SELECT white_id, pre FROM ranked_1v1_games WHERE (white_id = ?1 OR black_id = ?1) AND ended_at > ?2 AND pre IS NOT NULL ORDER BY ended_at LIMIT 1",
    userId,
    at,
  );
  const p = g ? parseJson<Pre>(g.pre)?.[g.white_id === userId ? "w" : "b"] : undefined;
  return p ? p.r + FAIRPLAY.duel.human.anchor.rdTimes * p.rd : null;
}

/** Why a settled side waits for the deep check when nobody scored some of its plies (our program's wait ran out). */
const WANT_MISSING = "plies nobody scored (our program's wait ran out)";

/**
 * A game's check from the numbers in, for each person: our program's number for each ply where it scored one (a game against a resident:
 * every ply), else both devices' where they agree on one build, else none (left out, and the side asks for the deep check). A device whose
 * number differs from ours on the same build lied: charged to its owner (`x`). Two accounts sharing a device: no device's number counts.
 * A resident's side isn't checked. Then each person's level again, and whether the deep check is wanted for their side, at which tier.
 * False if it had settled.
 */
export async function settleGame(sql: Sql, id: string, now: number): Promise<boolean> {
  const row = await sql.first<GameRow & { fair_at: number | null; judged: string | null }>(`SELECT ${GAME_COLS}, fair_at, judged FROM ranked_1v1_games WHERE id = ?`, id);
  if (!row || row.fair_at !== null) return false;
  const moves = splitMoves(row);
  const j = parseJson<Judged>(row.judged) ?? {};
  const checks = parseJson<Checks>(row.checked) ?? {};
  const plies = duelJudgePlies(moves);
  const residents = await residentsOf(sql, [row.white_id, row.black_id]);
  const resident = { w: residents.has(row.white_id), b: residents.has(row.black_id) };
  const shared = !residents.size && (await sameDevice(sql, row.white_id, row.black_id));
  const people = (["w", "b"] as const).filter((c) => !resident[c]);
  // (A game both devices scored: our program scores a few of the moves they agreed on afterwards, spotNumbers. Nothing waits for it.)
  const how = residents.size ? [] : plies.map((p) => plyOf(j, p, resident, shared)?.how);
  const drawn = how.includes(undefined) ? [] : drawSpot(plies.filter((_, i) => how[i] === "agreed"), FAIRPLAY.duel.spotPlies);
  for (const c of people) {
    // (A side the engine server checked already, before Dec 1, keeps its check.)
    if (checks[c] && (checks[c]!.src ?? "server") === "server") continue;
    const { m, n, x } = sideNumbers(j, plies, c, resident, shared);
    if (drawn.length) n.spot = [drawn.filter((p) => sideOf(p) === c).length, 0];
    const apps = { ...(j.a?.[c] ? { own: j.a[c] } : {}), ...(j.a?.[other(c)] ? { theirs: j.a[other(c)] } : {}) };
    checks[c] = { src: resident[other(c)] ? "resident" : "devices", done: true, at: now, m, n, want: n.missing ? WANT_MISSING : null, ...(shared ? { sd: 1 as const } : {}), ...(x ? { x } : {}), ...(apps.own || apps.theirs ? { a: apps } : {}) };
  }
  // The human-move check's level for each person's side (who they were going in: their rating trail; never below the top of their rating
  // at a person's last decision but never above their rating's top now, S2 and N4; past Maia's range, its own bars, V2).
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
    // (A pooled player's games are read at who they were when pooled, HunChess AntiCheat: their 1 v 1 record then, set as their first pool
    // game settles and kept; the pool sim found the live rating made no difference, and it's the one a release restores.)
    const cs = await caseOf(sql, uid);
    const pool = cs?.status === "pool" ? await adoptPool(sql, uid, cs.updated_at, now) : null;
    const base = pool?.snap ? { r: pool.snap.rating, rd: pool.snap.rd } : { r: p.r, rd: p.rd };
    const a = pool?.level != null ? { level: pool.level, above: pool.above } : duelAnchor(base, then ? { r: then[0], rd: then[1] } : null, FAIRPLAY.duel, await decisionTop(sql, uid, cs));
    if (pool && pool.level == null) await setPoolLevel(sql, uid, a.level, a.above);
    s.L = a.level;
    s.A = then ? then[0] : null;
    if (a.above) s.hi = 1;
    else delete s.hi;
    // (A pool game is anchored against their record when pooled, the one its level was set from, as the pool sim reads it (the #1157
    // review's S2, the director's call): against the live rating, every pool game after a win there read as anchored, and the lock rested
    // on the second pricing alone.)
    if (pool?.snap) s.R = [pool.snap.rating, pool.snap.rd];
    // (Pooled before their first ranked 1 v 1 game, by the crowd or a person: no record to keep, so the settled record whose top is
    // the pool's level stands in. Their pool games are then never anchored by the live rating either, and both reads take the pool's
    // level. The #1157 delta review's S1: they could climb in the pool past the level and be read at the top of that climb.)
    else if (pool) s.R = [a.level - FAIRPLAY.duel.human.anchor.rdTimes * RANKED_1V1.rating.minRd, RANKED_1V1.rating.minRd];
    else delete s.R;
    // (Anchored below the top of their rating: priced there too, where a review reads it, as everyone else's games are read. Fable's point
    // 5, Dec 2: before, a review didn't read an anchored game at all.)
    const top = duelReviewTop({ level: a.level, rating: p.r, rd: p.rd, record: s.R ? { r: s.R[0], rd: s.R[1] } : null });
    delete s.T;
    delete s.Thi;
    if (top) {
      s.T = top.level;
      if (top.above) s.Thi = 1;
    }
  }
  const stamped = await sql.first<{ id: string }>(
    "UPDATE ranked_1v1_games SET checked = ?, judged = ?, fair_at = ?, human_wait = ? WHERE id = ? AND fair_at IS NULL RETURNING id",
    JSON.stringify(checks),
    drawn.length ? JSON.stringify({ ...j, s: drawn }) : null,
    now,
    humanWaitOf(checks),
    id,
  );
  if (!stamped) return false;
  for (const c of people) {
    const p = pre[c];
    if (p && trails[c]) await saveTrail(sql, c === "w" ? row.white_id : row.black_id, [...trails[c]!, [Math.round(p.r), Math.round(p.rd)]]);
  }
  // Each person's level again; then whether the deep check is wanted for their side.
  for (const c of people) {
    const verdict = (await duelRelevel(sql, c === "w" ? row.white_id : row.black_id, now))?.verdict ?? null;
    await waitFor(sql, { ...row, checked: JSON.stringify(checks) }, c, checks[c]!.want ?? null, verdict, now);
  }
  return true;
}

/**
 * Puts a side in the deep check's queue at its tier (core duelDeepTier: a player in review or the pool, or with a cheating report's place, or a new game of one at watch, tier 0)
 * when there's a reason: `why`, else the case or the place (candidateOf), the player's level, an upset, a new or fast-rising account. Nothing for a resident's
 * or a deleted player's side. Returns the tier, or null.
 */
async function waitFor(sql: Sql, row: GameRow, c: Color, why: string | null, verdict: DuelVerdict | null, now: number): Promise<number | null> {
  const cand = await candidateOf(sql, row, c, now);
  if (!cand) return null;
  const level = verdict && verdict.level !== "none" ? verdict.level : null;
  if (level) cand.asked = 0;
  const tier = duelDeepTier(cand);
  const reason =
    why ??
    cand.why ??
    (cand.linked
      ? "the player is linked to a pooled account"
      : level
        ? `the player's 1 v 1 level: ${level}`
        : tier === 1
          ? cand.watch ? "the player is at watch" : "an upset"
          : tier === 2
            ? "a new or fast-rising account"
            : null);
  if (!reason) return null;
  await want(sql, row.id, c, reason, tier);
  return tier;
}

/**
 * Marks a side as waiting for the deep check, why and at which tier; a side already waiting at that tier or a more urgent one keeps its
 * reason and tier. The row's `server_wait` keeps the most urgent of its sides'.
 */
async function want(sql: Sql, id: string, c: Color, why: string, tier: number, cup = false): Promise<void> {
  const asked = `CASE WHEN json_extract(checked, '$.${c}.want') IS NOT NULL AND json_extract(checked, '$.${c}.t') <= ?2 THEN checked ELSE json_set(checked, '$.${c}.want', ?1, '$.${c}.t', ?2) END`;
  await sql.run(
    `UPDATE ranked_1v1_games SET
       checked = ${cup ? `json_set(${asked}, '$.${c}.cup', 1)` : asked},
       server_wait = CASE WHEN server_wait > 0 AND server_wait <= ?2 + 1 THEN server_wait ELSE ?2 + 1 END
     WHERE id = ?3`,
    why,
    tier,
    id,
  );
}

// ---------------- The deep check (our residents' host) ----------------

/** One side for the deep check to read: the game's moves, the side's level (Maia's people at it pick the group and price it), the plies. */
export interface DeepAsk {
  game: string;
  side: Color;
  moves: string[];
  level: number;
  /** An anchored side's review level (`T`): the deep check prices its group there too (`topPrices`; Fable's point 5). */
  top?: number;
  /** Each ply to read, with the judge's best when the devices or our program scored it (the group always holds it). */
  plies: { ply: number; best: string | null }[];
}

/** A side's plies the deep check reads: the counted ones on the judge's numbers (book, forced, decided, only and recaptures left out), and any nobody scored. */
function deepPlies(s: Stored, moves: readonly string[], c: Color): { ply: number; best: string | null }[] {
  const have = new Map((s.m ?? []).map((p) => [p[0], p]));
  const out: { ply: number; best: string | null }[] = [];
  for (const p of duelJudgePlies(moves)) {
    if (sideOf(p) !== c) continue;
    const k = have.get(p);
    const m = k ? unpackDuelMove(k, moves, []) : null;
    if (m && duelSkip(m) !== null) continue;
    out.push({ ply: p, best: m?.best ?? null });
  }
  return out;
}

/** What the candidates of one pass read about their players, in a few bulk reads. */
interface Lookup {
  resident: Map<string, boolean>;
  status: Map<string, string>;
  /** Linked to a pooled account (Fable 1.4, fairplay.ts LINKED_SQL): every game first. */
  linked: Set<string>;
  rating: Map<string, number>;
  /** A cheating report gave them a place that lasts now (fairplay.ts PLACED). */
  placed: Set<string>;
  rise: Map<string, number | null>;
}

async function lookup(sql: Sql, rows: readonly GameRow[], now: number): Promise<Lookup> {
  const ids = [...new Set(rows.flatMap((r) => [r.white_id, r.black_id]))];
  const marks = (n: number) => Array.from({ length: n }, () => "?").join(", ");
  const none = !ids.length;
  const users = none ? [] : await sql.all<{ id: string; resident: number | null }>(`SELECT id, ${unchecked("users")} AS resident FROM users WHERE id IN (${marks(ids.length)})`, ...ids);
  const cases = none ? [] : await sql.all<{ user_id: string; status: string; linked: number }>(`SELECT c.user_id, CASE WHEN ${ROOM_ONLY("c", now)} THEN 'room' ELSE c.status END AS status, ${LINKED_SQL("c", now)} AS linked FROM fairplay_cases c WHERE c.user_id IN (${marks(ids.length)})`, ...ids);
  const ratings = none ? [] : await sql.all<{ user_id: string; rating: number }>(`SELECT user_id, rating FROM ranked_1v1 WHERE user_id IN (${marks(ids.length)})`, ...ids);
  // (A cheating report's place in the queue: fairplay.ts askDeep. By player: one place covers what they play while it lasts.)
  const placed = none ? [] : await sql.all<{ id: string }>(`SELECT u.id FROM users u WHERE u.id IN (${marks(ids.length)}) AND ${PLACED("u.id", now)}`, ...ids);
  return {
    resident: new Map(users.map((u) => [u.id, u.resident === 1])),
    status: new Map(cases.map((c) => [c.user_id, c.status])),
    linked: new Set(cases.filter((c) => c.linked).map((c) => c.user_id)),
    rating: new Map(ratings.map((r) => [r.user_id, r.rating])),
    placed: new Set(placed.map((u) => u.id)),
    rise: new Map(),
  };
}

/**
 * A side as core's order reads it (null: a resident's or a deleted player's): the tier it was asked at (kept on the row), a player at
 * watch's other games one tier below (D2), and when the deep check last failed on it (S-b).
 */
async function candidateOf(sql: Sql, row: GameRow, c: Color, now: number, look?: Lookup): Promise<(Parameters<typeof duelDeepTier>[0] & { userId: string; why: string | null }) | null> {
  const userId = c === "w" ? row.white_id : row.black_id;
  const l = look ?? (await lookup(sql, [row], now));
  if (!l.resident.has(userId) || l.resident.get(userId)) return null;
  const pre = parseJson<Pre>(row.pre) ?? {};
  const status = l.status.get(userId);
  const stored = (parseJson<Checks>(row.checked) ?? {})[c];
  // (A pooled player's games are deep-checked first, as a player in review's: HunChess AntiCheat, Dec 2. A cheating report's place is for
  // games read past Maia's range: FAIRPLAY.reports.placeDays.)
  const why = status === "review" ? "the player is in review" : status === "pool" ? "the player is in the pool" : stored?.hi && l.placed.has(userId) ? "a cheating report asked for it" : null;
  const cand = { userId, why, reported: why !== null, linked: l.linked.has(userId), asked: stored?.want ? (stored.t ?? null) : null, watch: status === "watch", failedAt: stored?.fl ?? null, won: scoreOf(row.result, c) === 1, rating: pre[c]?.r ?? null, opp: pre[other(c)]?.r ?? null, games: pre[c]?.g ?? null, rise: null as number | null, endedAt: row.ended_at };
  // (The rise only when it could change the tier: one read a player, once a pass.)
  if (duelDeepTier(cand) === 3) {
    if (!l.rise.has(userId)) l.rise.set(userId, await riseOf(sql, userId, now, l.rating.get(userId)));
    cand.rise = l.rise.get(userId) ?? null;
  }
  return cand;
}

/** A player's hidden rating gained over their last `duel.deep.riseGames` games (their rating now less before the oldest of them). */
async function riseOf(sql: Sql, userId: string, now: number, rating: number | undefined): Promise<number | null> {
  if (rating === undefined) return null;
  const back = await sql.first<{ white_id: string; pre: string | null }>(
    "SELECT white_id, pre FROM ranked_1v1_games WHERE (white_id = ?1 OR black_id = ?1) AND ended_at <= ?2 ORDER BY ended_at DESC LIMIT 1 OFFSET ?3",
    userId,
    now,
    FAIRPLAY.duel.deep.riseGames - 1,
  );
  const then = parseJson<Pre>(back?.pre ?? null)?.[back?.white_id === userId ? "w" : "b"]?.r;
  return then === undefined ? null : Math.round(rating - then);
}

/** How many of each tier's newest waiting games the deep check's list looks through for a player at watch, in review or the pool. */
export const DEEP_SCAN = 100;

/**
 * The deep check's list (GET /api/admin/residents/deep, residents.ts): the sides waiting, in core's order (duelDeepOrder) from two
 * looks: the first `duel.deep.candidates` by their stored tier, and among the newest DEEP_SCAN of each tier, those of a player at watch, in
 * review or the pool. An older game of theirs is found by its tier, which the case moved up (raiseWaits), as a cheating report's place does
 * (fairplay.ts askDeep). Each has its
 * level and plies. A side nobody acts on (a resident's, a deleted player's) or with nothing to read stops waiting. `slot`: the loop of
 * `slots`.
 */
export async function residentsDeepList(sql: Sql, limit = 1, now = Date.now(), slot: { k: number; n: number } | null = null): Promise<{ sides: DeepAsk[] }> {
  const want = Math.max(1, Math.min(RESIDENT_LIST_MAX, Math.floor(limit)));
  const n = FAIRPLAY.duel.deep.candidates;
  const cols = GAME_COLS.split(", ").map((c) => `g.${c}`).join(", ");
  // (Along the index of those waiting, a tier at a time: every waiting game was read before.)
  const newest = WAIT_TIERS.map((k) => `SELECT * FROM (SELECT ${GAME_COLS} FROM ranked_1v1_games INDEXED BY ranked_1v1_games_wait WHERE server_wait = ${k} AND server_wait > 0 ORDER BY ended_at DESC LIMIT ${DEEP_SCAN})`).join(" UNION ALL ");
  const first = await sql.all<GameRow>(
    `SELECT ${cols} FROM (${newest}) g
     WHERE EXISTS (SELECT 1 FROM fairplay_cases c WHERE c.user_id IN (g.white_id, g.black_id) AND c.status IN ('review', 'watch', 'pool') AND NOT ${ROOM_ONLY("c", now)})
     ORDER BY g.ended_at DESC LIMIT ?`,
    n,
  );
  const byTier = await sql.all<GameRow>(`SELECT ${GAME_COLS} FROM ranked_1v1_games WHERE server_wait > 0 ORDER BY server_wait, ended_at DESC LIMIT ?`, n);
  const rows = [...new Map([...first, ...byTier].map((r) => [r.id, r])).values()];
  const look = await lookup(sql, rows, now);
  const cands: (NonNullable<Awaited<ReturnType<typeof candidateOf>>> & { row: GameRow; c: Color })[] = [];
  const stop = async (row: GameRow, c: Color) => {
    await sql.run(`UPDATE ranked_1v1_games SET checked = json_remove(checked, '$.${c}.want', '$.${c}.t') WHERE id = ?`, row.id);
    await sql.run(`UPDATE ranked_1v1_games SET server_wait = ${SERVER_WAIT_SQL} WHERE id = ?`, row.id);
  };
  for (const row of rows) {
    const checks = parseJson<Checks>(row.checked) ?? {};
    for (const c of ["w", "b"] as const) {
      if (!checks[c]?.want) continue;
      const cand = await candidateOf(sql, row, c, now, look);
      if (cand) cands.push({ ...cand, row, c });
      // (A side nobody acts on: its wait ends.)
      else await stop(row, c);
    }
  }
  const sides: DeepAsk[] = [];
  const ended = new Set<string>();
  for (const cand of duelDeepOrder(cands)) {
    if (sides.length >= want) break;
    if (slot && slot.n > 1 && slotOf(cand.row.id, slot.n) !== slot.k) continue;
    const s = (parseJson<Checks>(cand.row.checked) ?? {})[cand.c]!;
    const moves = splitMoves(cand.row);
    const plies = s.L === undefined ? [] : deepPlies(s, moves, cand.c);
    if (!plies.length) {
      await stop(cand.row, cand.c);
      ended.add(cand.userId);
      continue;
    }
    sides.push({ game: cand.row.id, side: cand.c, moves, level: s.L!, ...(s.T !== undefined ? { top: s.T } : {}), plies });
  }
  // (Their level again, as after a read: a pooled player's release may have waited only for a side with nothing to read.)
  for (const userId of ended) await duelRelevel(sql, userId, now);
  return { sides };
}

const UCI = /^[a-h][1-8][a-h][1-8][qrbn]?$/;

/**
 * The deep check's read of a side (POST /api/admin/residents/deep, `{ game, side, level, scores: { [ply]: [[move, expected], ...] },
 * prices: { [ply]: [near, good, played] }, topPrices?: … }`): for each ply its listing asked for, the full network's scores of its group (the
 * move played among them), worked out by the judge's own code (duelMoveFromScores), and Maia's chances at the side's level over the group's
 * own classes (an anchored side's at its review level too, `topPrices`: Fable's point 5). Kept beside the devices' check (`dm`, `dh`,
 * `dht`), the side leaves the queue and the player's level is worked out again. `failed: true`: it
 * couldn't read it (marked and listed after its tier's others; after `duel.deep.failTries` it stops waiting).
 */
export async function residentDeep(sql: Sql, body: unknown, now: number): Promise<{ ok: true; done: boolean } | { ok: false; status: number; message: string }> {
  const b = body as { game?: unknown; side?: unknown; level?: unknown; scores?: unknown; prices?: unknown; topPrices?: unknown; failed?: unknown } | null;
  const failed = b?.failed === true;
  if (!b || typeof b.game !== "string" || (b.side !== "w" && b.side !== "b") || typeof b.level !== "number" || (!failed && (!b.scores || typeof b.scores !== "object"))) return { ok: false, status: 400, message: "Bad request" };
  const c = b.side as Color;
  const row = await sql.first<GameRow>(`SELECT ${GAME_COLS} FROM ranked_1v1_games WHERE id = ?`, b.game);
  const s = row ? (parseJson<Checks>(row.checked) ?? {})[c] : undefined;
  if (!row || !s?.done) return { ok: false, status: 404, message: "Not found" };
  if (s.L === undefined || s.L !== b.level) return { ok: false, status: 409, message: "Not at that level" };
  if (failed) {
    const f = (s.f ?? 0) + 1;
    const gone = f >= FAIRPLAY.duel.deep.failTries;
    await sql.run(
      gone
        ? `UPDATE ranked_1v1_games SET checked = json_set(json_remove(checked, '$.${c}.want', '$.${c}.t'), '$.${c}.f', ?, '$.${c}.fl', ?) WHERE id = ?`
        : `UPDATE ranked_1v1_games SET checked = json_set(checked, '$.${c}.f', ?, '$.${c}.fl', ?) WHERE id = ?`,
      f,
      now,
      row.id,
    );
    await sql.run(`UPDATE ranked_1v1_games SET server_wait = ${SERVER_WAIT_SQL} WHERE id = ?`, row.id);
    if (gone) {
      console.log(`fair play 1 v 1: the deep check failed ${f} times on game ${row.id} (${c}); the devices' numbers stand`);
      // (Nothing of it waits now: a pooled player's release may have waited only for this game.)
      await duelRelevel(sql, c === "w" ? row.white_id : row.black_id, now);
    }
    return { ok: true, done: false };
  }
  const moves = splitMoves(row);
  const fens = duelPositions(moves);
  const asked = new Set(deepPlies(s, moves, c).map((p) => p.ply));
  const dm: DuelPacked[] = [];
  for (const [key, raw] of Object.entries(b.scores as Record<string, unknown>)) {
    const ply = Number(key);
    if (!Number.isInteger(ply) || !asked.has(ply) || !Array.isArray(raw) || !raw.length || raw.length > FAIRPLAY.duel.deep.group + 1) continue;
    let legal: Set<string>;
    try {
      legal = new Set(legalMoves(fens[ply]!));
    } catch {
      continue;
    }
    const scores = (raw as unknown[]).flatMap((x) => (Array.isArray(x) && x.length === 2 && typeof x[0] === "string" && UCI.test(x[0]) && legal.has(x[0]) && typeof x[1] === "number" && Number.isFinite(x[1]) && x[1] >= 0 && x[1] <= 1 ? [{ move: x[0], expected: x[1] }] : []));
    const m = duelMoveFromScores(fens[ply]!, moves[ply]!, ply, moves[ply - 1] ?? null, scores);
    if (m) dm.push(packDuelMove(m));
  }
  if (!dm.length) return { ok: false, status: 400, message: "No scores" };
  dm.sort((x, y) => x[0] - y[0]);
  const plies = new Set(dm.map((p) => p[0]));
  // (An anchored side's group priced at its review level too, where a review reads it: Fable's point 5. A read without those prices is
  // refused: within the range the deep read replaces the devices', so it would leave a review nothing to read in that game for good,
  // and an older program answers a newer server's asks until its games end (the #1157 review's S1). The program posts a refused read
  // as failed; after `deep.failTries` the devices' read stands.)
  const dht = s.T !== undefined ? pricesOf(b.topPrices, plies) : null;
  if (dht && dm.some((p) => !dht[String(p[0])])) return { ok: false, status: 400, message: "No prices at the review level" };
  // (Its own fields only: the side's other numbers may have changed since they were read, spotNumbers.)
  const read: Partial<Stored> = { dm, dh: { L: s.L, v: pricesOf(b.prices, plies) }, ...(dht ? { dht: { L: s.T!, v: dht } } : {}), dat: now };
  const gone = ["want", "t", "f", "fl"].map((k) => `'$.${c}.${k}'`).join(", ");
  await sql.run(
    `UPDATE ranked_1v1_games SET checked = json_remove(json_set(checked, ${Object.keys(read).map((k) => `'$.${c}.${k}', json(?)`).join(", ")}), ${gone}) WHERE id = ?`,
    ...Object.values(read).map((v) => JSON.stringify(v)),
    row.id,
  );
  await sql.run(`UPDATE ranked_1v1_games SET server_wait = ${SERVER_WAIT_SQL} WHERE id = ?`, row.id);
  await duelRelevel(sql, c === "w" ? row.white_id : row.black_id, now);
  return { ok: true, done: true };
}

/**
 * The schedule's 1 v 1 pass: games between two residents marked settled; then games past `duel.programWaitHours` settle with what came
 * (our program didn't score them in time: those plies left out, the side asking for the deep check), the oldest first, until it has spent
 * `queries` of D1's (its share of the scheduled run's, index.ts; the review's S4: most games settle as their last numbers come in). Games
 * from before the checks (no `pre`) are left as they were. A game that fails to settle is logged and counted (`failed`, only when there's
 * one) and the rest still settle. It's tried again at the next run if it failed before its `fair_at` was written; after that it counts as
 * settled, and what was left (its players' levels, the ask for the deep check) isn't done again.
 */
export async function duelRun(sql: Sql, now: number, opts: { queries?: number } = {}): Promise<{ settled: number; failed?: number }> {
  const d = FAIRPLAY.duel;
  const budget = opts.queries ?? Infinity;
  const c = counted(sql);
  await endStaleWaits(c.sql, now);
  await c.sql.run(
    `UPDATE ranked_1v1_games SET fair_at = ? WHERE fair_at IS NULL AND pre IS NOT NULL AND ended_at < ?
     AND EXISTS (SELECT 1 FROM users w WHERE w.id = white_id AND ${unchecked("w")}) AND EXISTS (SELECT 1 FROM users b WHERE b.id = black_id AND ${unchecked("b")})`,
    now,
    now - d.settleMinutes * 60_000,
  );
  let settled = 0;
  let failed = 0;
  const tried = new Set<string>();
  while (c.used() < budget) {
    const next = await c.sql.all<{ id: string }>(
      `SELECT id FROM ranked_1v1_games WHERE fair_at IS NULL AND pre IS NOT NULL AND ended_at < ? AND id NOT IN (SELECT value FROM json_each(?)) ORDER BY ended_at LIMIT 20`,
      now - d.programWaitHours * 3_600_000,
      JSON.stringify([...tried]),
    );
    if (!next.length) break;
    for (const { id } of next) {
      if (c.used() >= budget) break;
      tried.add(id);
      try {
        if (await settleGame(c.sql, id, now)) settled++;
      } catch (e) {
        failed++;
        console.error(`fair play 1 v 1: settling ${id} failed: ${String(e)}`);
        // (The database has too much to do: the rest wait for the next run.)
        if (overloaded(e)) return { settled, failed };
      }
    }
  }
  return { settled, ...(failed ? { failed } : {}) };
}

/**
 * Ends the deep check's waits at tier 2 or 3 (new accounts, fast risers, plies nobody scored) for games `deep.waitDays` old or more: the
 * devices' numbers stand (the #1127 review's S5). At launch nearly every account is new, so tier 2 alone outgrows the host, and the list
 * and the late scan (residentsJudgeList) read the oldest waiting rows: a stale backlog would hide newer games. A side of a player at watch,
 * in review or the pool waits until it's read (the delta review's D2): the case moves it up as it comes (raiseWaits), and one still at tier
 * 2 or 3 here (it waited before that rule) goes up to that tier now, where the list finds it. One a cheating report's place asked for is at
 * tier 0 (fairplay.ts askDeep). Three statements a run; the last touches only rows whose every waiting side was at tier 2 or 3 (N-b).
 */
export async function endStaleWaits(sql: Sql, now: number): Promise<void> {
  const before = now - FAIRPLAY.duel.deep.waitDays * 86_400_000;
  for (const c of ["w", "b"] as const) {
    const user = c === "w" ? "white_id" : "black_id";
    await sql.run(
      `UPDATE ranked_1v1_games AS g SET checked = CASE
         WHEN EXISTS (SELECT 1 FROM fairplay_cases k WHERE k.user_id = g.${user} AND k.status IN ('review', 'pool')) THEN json_set(g.checked, '$.${c}.t', 0)
         WHEN EXISTS (SELECT 1 FROM fairplay_cases k WHERE k.user_id = g.${user} AND k.status = 'watch' AND NOT ${ROOM_ONLY("k", now)}) THEN json_set(g.checked, '$.${c}.t', 1)
         ELSE json_remove(g.checked, '$.${c}.want', '$.${c}.t') END
       WHERE g.server_wait > 0 AND g.ended_at < ? AND json_extract(g.checked, '$.${c}.want') IS NOT NULL AND COALESCE(json_extract(g.checked, '$.${c}.t'), 3) >= 2`,
      before,
    );
  }
  // (The index named, with its own WHERE beside ours: by itself SQLite picked the games' end times, and read a year of games every 15 minutes.)
  await sql.run(`UPDATE ranked_1v1_games INDEXED BY ranked_1v1_games_wait SET server_wait = ${SERVER_WAIT_SQL} WHERE server_wait > 0 AND server_wait > 2 AND ended_at < ?`, before);
}

/**
 * The case page's press (admin.ts, "Send their 1 v 1 games to the deep check"): the player's 20 newest settled sides it hasn't read go to
 * it at tier 0 (a person is waiting). Returns how many were sent.
 */
export async function checkDuelGames(sql: Sql, userId: string): Promise<{ games: number }> {
  const rows = await sql.all<GameRow>(`SELECT ${GAME_COLS} FROM ranked_1v1_games WHERE (white_id = ?1 OR black_id = ?1) AND fair_at IS NOT NULL ORDER BY ended_at DESC LIMIT 20`, userId);
  let games = 0;
  for (const row of rows) {
    const c: Color = row.white_id === userId ? "w" : "b";
    const s = (parseJson<Checks>(row.checked) ?? {})[c];
    if (!s?.done || s.dm || (s.src ?? "server") === "server" || s.L === undefined) continue;
    await want(sql, row.id, c, "a person asked for it", 0);
    games++;
  }
  return { games };
}

// ---------------- The level ----------------

/** Whether a side still waits for our residents' prices, at either of its levels (not one the program failed to price). */
const waitsForPrices = (s: Stored | undefined): boolean => s !== undefined && s.hf === undefined && (unpriced(s).length > 0 || unpriced(s, true).length > 0);

/**
 * A player's checked games as core's duelLevel reads them (a cleared one from its summary): the newest first, ended after `since` (the case's last decision weighed the
 * rest) and within the last `days` (the slow total's `slow.days` and `slow.games`, which hold 1 v 1's window: Fable's 1.1; the pool's release passes Infinity: every pool game since the pooling). `pricing`, when given, counts those whose own moves still wait for our residents' prices (S1: the level can't fall meanwhile);
 * not one the program failed to price (the delta review's N3: a side it can't price would hold the level for as long as it's in the window).
 */
export async function duelInputs(sql: Sql, userId: string, now: number, since = 0, pricing?: { n: number; at?: number[] }, max: number = Math.max(FAIRPLAY.duel.windowGames, FAIRPLAY.duel.slow.games), days: number = Math.max(FAIRPLAY.duel.windowDays, FAIRPLAY.duel.slow.days)): Promise<DuelGameInput[]> {
  const rows = await sql.all<GameRow & { kept: string | null }>(
    `SELECT ${GAME_COLS}, kept FROM ranked_1v1_games WHERE (white_id = ?1 OR black_id = ?1) AND ended_at > ?2 AND ended_at <= ?3 AND (checked IS NOT NULL OR kept IS NOT NULL) ORDER BY ended_at DESC LIMIT ?4`,
    userId,
    Number.isFinite(days) ? Math.max(since, now - days * DAY) : since,
    now,
    max * 2,
  );
  const out: DuelGameInput[] = [];
  for (const row of rows) {
    const c: Color = row.white_id === userId ? "w" : "b";
    const checks = parseJson<Checks>(row.checked) ?? {};
    const input = row.checked === null ? keptInput(row, c) : levelInput(row, c, checks);
    if (!input) continue;
    // (Its review level's prices too, for an anchored side: Fable's point 5.)
    if (pricing && waitsForPrices(checks[c])) pricing.n++, pricing.at?.push(row.ended_at);
    out.push(input);
    if (out.length >= max) break;
  }
  return out;
}

/**
 * What the odds over games in a row read beside a player's games since their case's last decision, `since` (anticheat DuelAround): when the
 * games not settled yet ended, and their last results before that decision, none from the silent pool: a pool game's record (`R`), or a locked
 * player's side, never checked (nor is anything of their game against a resident or another locked player; a cleared game keeps no moves, and
 * counts). The lift alone reads them: a player let out keeps the rating they had, so how far it's behind them too.
 */
export async function duelAround(sql: Sql, userId: string, now: number, since: number): Promise<{ waiting: number[]; before: DuelResult[] }> {
  const mine = "(white_id = ?1 OR black_id = ?1)";
  // (One query, as the pool's download works this out for each of its players.)
  const rows = await sql.all<Pick<GameRow, "white_id" | "result" | "pre" | "ended_at"> & { waits: number }>(
    `SELECT white_id, result, pre, ended_at, 1 AS waits FROM ranked_1v1_games WHERE ${mine} AND ended_at > ?2 AND ended_at <= ?3 AND fair_at IS NULL AND pre IS NOT NULL
     UNION ALL SELECT * FROM (SELECT white_id, result, pre, ended_at, 0 AS waits FROM ranked_1v1_games WHERE ${mine} AND ended_at <= ?4 AND pre IS NOT NULL
     AND ((checked IS NULL AND moves = '') OR (json_type(checked, CASE WHEN white_id = ?1 THEN '$.w' ELSE '$.b' END) IS NOT NULL AND json_type(checked, CASE WHEN white_id = ?1 THEN '$.w.R' ELSE '$.b.R' END) IS NULL)) ORDER BY ended_at DESC LIMIT ?5)`,
    userId,
    Math.max(since, now - FAIRPLAY.duel.windowDays * DAY),
    now,
    since,
    FAIRPLAY.duel.odds.results.games,
  );
  return {
    waiting: rows.filter((r) => r.waits).map((r) => r.ended_at),
    before: rows
      .filter((r) => !r.waits)
      .sort((a, b) => b.ended_at - a.ended_at)
      .map((r) => {
        const c: Color = r.white_id === userId ? "w" : "b";
        const pre = parseJson<Pre>(r.pre) ?? {};
        return { score: scoreOf(r.result, c), rating: pre[c]?.r ?? null, opp: pre[other(c)]?.r ?? null };
      }),
  };
}

/** A player's 1 v 1 level now from their checked games since their case's last decision (null for a resident or an unknown account). `pricing`: duelInputs'. */
export async function duelVerdict(sql: Sql, userId: string, now: number, pricing?: { n: number }): Promise<DuelVerdict | null> {
  if (!(await sql.first("SELECT 1 AS n FROM users WHERE id = ?", userId)) || (await isResident(sql, userId))) return null;
  const c = await caseOf(sql, userId);
  const rating = (await sql.first<{ rating: number }>("SELECT rating FROM ranked_1v1 WHERE user_id = ?", userId))?.rating ?? null;
  const since = c?.decided_at ?? 0;
  const unpriced = { n: 0, at: [] as number[] };
  const games = await duelInputs(sql, userId, now, since, unpriced);
  if (pricing) pricing.n = unpriced.n;
  const around = await duelAround(sql, userId, now, since);
  return duelLevel(games, rating, now, FAIRPLAY.duel, { ...around, waiting: [...around.waiting, ...unpriced.at] });
}

const rankOf = (s: string | null | undefined): number => (s === "banned" ? 4 : s === "pool" ? 3 : s === "review" ? 2 : s === "watch" ? 1 : 0);

/**
 * A player's 1 v 1 level worked out again (after a check of theirs), kept for the review page while it's watch or review, and acted on
 * as far as FAIRPLAY.enforcement lets detection: a watch, or a review (their online results and rank held: fairplay.ts setCase,
 * eligibleForRanked); "watch" enforcement holds a review to a watch, saying so. Only ever raises a case, and adds no line when it's
 * already there; never a ban, never the engine pool. Null for a resident or an unknown account.
 */
export async function duelRelevel(sql: Sql, userId: string, now: number): Promise<{ verdict: DuelVerdict; acted: "none" | "watch" | "review" | "pool" | "lock" | "release"; held?: true } | null> {
  const pricing = { n: 0 };
  const verdict = await duelVerdict(sql, userId, now, pricing);
  if (!verdict) return null;
  // (At watch past Maia's range: the newest game there the deep check hasn't read goes to it, tier 1, once a watch: the #1126 review's S5.)
  // (The two-game rule: noticed, so our program reads their next games first. Kept while a game still waits for its prices.)
  if (verdict.signals.odds.noticed || verdict.level !== "none") await sql.run(`INSERT INTO fairplay_duel_noticed (user_id, at) SELECT ?, ? WHERE ${ACCOUNT_THERE} AND NOT EXISTS (SELECT 1 FROM fairplay_cases WHERE user_id = ? AND status = 'banned')
       AND NOT EXISTS (SELECT 1 FROM anticheat_pool WHERE user_id = ? AND locked_at IS NOT NULL) ON CONFLICT (user_id) DO NOTHING`, userId, now, userId, userId, userId);
  else if (!pricing.n) await sql.run("DELETE FROM fairplay_duel_noticed WHERE user_id = ?", userId);
  for (const id of verdict.deepFirst) {
    const row = await sql.first<GameRow>(`SELECT ${GAME_COLS} FROM ranked_1v1_games WHERE id = ?`, id);
    const c: Color | null = row?.white_id === userId ? "w" : row?.black_id === userId ? "b" : null;
    const had = row && c ? (parseJson<Checks>(row.checked) ?? {})[c] : undefined;
    // (Never one the deep check gave up on: it would be asked again at once, for good. The next older one instead.)
    if (row && c && had && !had.dm && (had.f ?? 0) < FAIRPLAY.duel.deep.failTries && (had.src ?? "server") !== "server") {
      await want(sql, id, c, had.want ?? "past Maia's range at watch: the deep check reads it", 1);
      break;
    }
  }
  // (A game of theirs in the window still waiting for its prices can't lower their level: it stays as it was, the tab and the case page
  // with it, until the prices come. The v2 review's S1. Only a level kept after the case's last decision: the delta review's N3.)
  if (pricing.n) {
    const was = await sql.first<{ level: DuelLevel; at: number }>("SELECT level, at FROM fairplay_duel WHERE user_id = ?", userId);
    const decided = (await caseOf(sql, userId))?.decided_at ?? null;
    if (was && (decided === null || was.at > decided) && rankOf(was.level) > rankOf(verdict.level)) return { verdict: { ...verdict, level: was.level }, acted: "none", held: true };
  }
  if (verdict.level === "none") {
    // (Back to none while their case still holds them, from a 1 v 1 flag: a note for a person, who can release them. The review's N3.)
    const was = await sql.first<{ level: string }>("DELETE FROM fairplay_duel WHERE user_id = ? RETURNING level", userId);
    const c = await caseOf(sql, userId);
    // (Pooled: the pool's own read decides, HunChess AntiCheat; the level above is still kept for the page.)
    if (c?.status === "pool") return { verdict, acted: await poolAct(sql, userId, c, now) };
    if (was && c && (c.status === "review" || c.status === "watch") && c.reason?.startsWith("1 v 1:"))
      await logCase(sql, userId, "note", "detection", `${BACK_TO_NONE} (it was ${was!.level}: the deep check, or the games that raised it left the window); still ${c.status}, for a person to release`, now);
    return { verdict, acted: "none" };
  }
  // (Watch or more: every other side of theirs already waiting goes to tier 1: the delta review, D2.)
  await sql.batch(raiseWaits(userId, 1));
  const stored = await sql.first(
    `INSERT INTO fairplay_duel (user_id, level, score, verdict, at) SELECT ?, ?, ?, ?, ? WHERE ${ACCOUNT_THERE}
     ON CONFLICT (user_id) DO UPDATE SET level = excluded.level, score = excluded.score, verdict = excluded.verdict, at = excluded.at RETURNING user_id`,
    userId,
    verdict.level,
    verdict.score,
    JSON.stringify({ reasons: verdict.reasons, signals: verdict.signals }),
    now,
    userId,
  );
  if (!stored) return { verdict, acted: "none" };
  const watchOnly = (FAIRPLAY.enforcement as string) === "watch";
  // (HunChess AntiCheat, Dec 2: a review level pools them, quietly (core anticheat decide.ts), where enforcement pools; else a review.)
  const pools = (FAIRPLAY.enforcement as string) === "pool" || (FAIRPLAY.enforcement as string) === "ban";
  const aim = verdict.level === "review" && !watchOnly ? (pools ? "pool" : "review") : "watch";
  const c = await caseOf(sql, userId);
  if (c?.status === "pool") return { verdict, acted: await poolAct(sql, userId, c, now) };
  // (A case in review stays in review: a person decides, and the pool's release would close it with nobody looking. 1 v 1 pools only from
  // none or watch: the #1139 review's M1. Their level is on the 1 v 1 tab for that person.)
  // (At watch by the room record alone: 1 v 1's own watch is written all the same, and does all it does.)
  const room = aim === "watch" && c?.status === "watch" && (await roomOnly(sql, userId, now));
  if ((rankOf(c?.status) >= rankOf(aim) && !room) || (aim === "pool" && c?.status === "review")) return { verdict, acted: "none" };
  const why = verdict.reasons.join("; ");
  if (aim === "pool") {
    await setCase(sql, userId, "pool", "detection", why, now, null, "1v1");
    return { verdict, acted: "pool" };
  }
  await raiseCase(sql, userId, aim, "detection", verdict.level === "review" && watchOnly ? `1 v 1 level review, not acted on (watch only): ${why}` : why, now);
  return { verdict, acted: aim };
}

/**
 * A pooled player's ranked 1 v 1 pool games read again (HunChess AntiCheat; anticheat decide.ts poolRead; FAIRPLAY.anticheat): the lock past
 * `lockTimes` times the review bars (pooled until a person removes them; their own moves no longer scored from then), whoever pooled them;
 * or, for a player 1 v 1 pooled (the row's `mode`), the release once their pool games say a person's moves and not an engine's (setCase
 * undoes the pool's rating changes). Neither after `release.personAfterGames` games read: a person looks (notePooled). A second pooling is never released on its own, and a locked player's games aren't read.
 * Read at the rating they had when pooled. The newest `release.read` pool games since the pooling are read, however old, so short games
 * can be passed over and a player who plays rarely still gets out (the delta review's D1). Never released while a pool game that has ended
 * isn't settled, or its draw isn't scored yet (spotNumbers): it would be older than the decision, and never read. Each settling and each
 * draw scored reads them again (settleGame, spotNumbers).
 */
async function poolAct(sql: Sql, userId: string, c: Case, now: number): Promise<"none" | "lock" | "release"> {
  const pool = await adoptPool(sql, userId, c.updated_at, now);
  if (!pool || pool.lockedAt !== null) return "none";
  const pricing = { n: 0 };
  // (Every pool game since the pooling, however old: the release mustn't need ten solid games within 30 days (the delta review's D1); the
  // lock still reads only the last `windowDays` of them, in poolRead.)
  const games = await duelInputs(sql, userId, now, pool.since, pricing, FAIRPLAY.anticheat.release.read, Infinity);
  const rating = pool.snap?.rating ?? games.at(-1)?.rating ?? null;
  const read = poolRead(games, rating, now, { again: pool.again, locked: false, mode: pool.mode }, pricing.n);
  if (read.action === "lock" && (await lockPool(sql, userId, now))) {
    await sql.run("UPDATE fairplay_cases SET reason = ?, updated_at = ? WHERE user_id = ? AND status = 'pool'", read.why, now, userId);
    await logCase(sql, userId, "locked", "anticheat", `${read.why} (a person reviews them for a ban)`, now);
    return "lock";
  }
  if (read.action === "release") {
    const unsettled = await sql.first(
      "SELECT 1 AS n FROM ranked_1v1_games WHERE (white_id = ?1 OR black_id = ?1) AND ended_at > ?2 AND ended_at <= ?3 AND pre IS NOT NULL AND (fair_at IS NULL OR json_extract(judged, '$.s') IS NOT NULL) LIMIT 1",
      userId,
      Math.max(pool.since, now - FAIRPLAY.anticheat.release.settleHours * 3_600_000),
      now,
    );
    if (unsettled) return "none";
    await poolLeft(sql, userId, c.decided_at ?? 0, now);
    return (await setCase(sql, userId, "watch", "anticheat", read.why, now, null, null, c)) === "set" ? "release" : "none";
  }
  // (Only 1 v 1's own first pooling: the crowd's has its own rule, and a second one is a person's from the start.)
  if (pool.mode === "1v1" && !pool.again && read.readable >= FAIRPLAY.anticheat.release.personAfterGames) await notePooled(sql, userId, pool.since, read.readable, now);
  return "none";
}

/** A kept level (`fairplay_duel` d, their case c) nobody has decided on since: a release in the same pass is stamped with the same time, so at it counts. */
const UNDECIDED = "(c.decided_at IS NULL OR c.decided_at < d.at)";

/**
 * The review page's 1 v 1 tab: players at watch or review, with their numbers (none a person has decided on since: their next check says).
 * Reviews first, then by the level's strongest reason (core duelLevel's `signals.strongest`: its evidence over its bar), then the main
 * evidence: a review by the 2nd/3rd check alone has no main evidence (the #1155 review's S1).
 */
export async function duelFlagList(sql: Sql, limit = 200): Promise<{ userId: string; name: string | null; level: string; score: number; at: number; status: string | null; reasons: string[]; signals: DuelVerdict["signals"] | null }[]> {
  const rows = await sql.all<{ user_id: string; level: string; score: number; verdict: string; at: number; name: string | null; status: string | null }>(
    `SELECT d.user_id, d.level, d.score, d.verdict, d.at, u.name, c.status FROM fairplay_duel d LEFT JOIN users u ON u.id = d.user_id
     LEFT JOIN fairplay_cases c ON c.user_id = d.user_id WHERE ${UNDECIDED}
     ORDER BY CASE d.level WHEN 'review' THEN 0 ELSE 1 END, COALESCE(json_extract(d.verdict, '$.signals.strongest.over'), 0) DESC, d.score DESC LIMIT ?`,
    limit,
  );
  return rows.map((r) => {
    const v = parseJson<{ reasons: string[]; signals: DuelVerdict["signals"] }>(r.verdict);
    return { userId: r.user_id, name: r.name, level: r.level, score: r.score, at: r.at, status: r.status, reasons: v?.reasons ?? [], signals: v?.signals ?? null };
  });
}

/**
 * The daily digest's 1 v 1 line (alerts.ts through admin.ts fairPlayDigest): players flagged (the tab's), games waiting to settle (for their devices
 * or our program) and the oldest's age, sides waiting for the deep check by tier, games waiting for the human-move check's prices, and settled
 * games waiting for our program's own scores (spotNumbers). "⚠️" first when the oldest game waiting to settle is `duel.alertHours` past our program's wait, or a game settled that long ago still isn't
 * priced (the residents' program is down: detection is quietly stopping; the review's S4).
 */
export async function duelDigestLine(sql: Sql, now: number): Promise<string> {
  const d = FAIRPLAY.duel;
  const flagged = await sql.all<{ level: string; n: number }>(`SELECT d.level, COUNT(*) AS n FROM fairplay_duel d LEFT JOIN fairplay_cases c ON c.user_id = d.user_id WHERE ${UNDECIDED} GROUP BY d.level`);
  const settle = await sql.first<{ n: number; oldest: number | null }>("SELECT COUNT(*) AS n, MIN(ended_at) AS oldest FROM ranked_1v1_games WHERE fair_at IS NULL AND pre IS NOT NULL");
  const waits = await sql.all<{ t: number; n: number; oldest: number }>("SELECT server_wait AS t, COUNT(*) AS n, MIN(ended_at) AS oldest FROM ranked_1v1_games WHERE server_wait > 0 GROUP BY server_wait ORDER BY server_wait");
  // (A game priced before and corrected since, place 2, isn't late: it settled long ago and comes after the others.)
  const pricing = await sql.first<{ n: number; again: number; at: number | null }>("SELECT COALESCE(SUM(human_wait != 2), 0) AS n, COALESCE(SUM(human_wait = 2), 0) AS again, MIN(CASE WHEN human_wait != 2 THEN fair_at END) AS at FROM ranked_1v1_games WHERE human_wait > 0");
  const spot = await sql.first<{ n: number; at: number | null }>("SELECT COUNT(*) AS n, MIN(fair_at) AS at FROM ranked_1v1_games INDEXED BY ranked_1v1_games_spot WHERE fair_at IS NOT NULL AND judged IS NOT NULL");
  const pools = await sql.first<{ n: number; day: number; two: number; dayTwo: number }>(
    `SELECT COUNT(*) AS n, COALESCE(SUM(day), 0) AS day, COALESCE(SUM(two), 0) AS two, COALESCE(SUM(day AND two), 0) AS dayTwo
     FROM (SELECT at > ? AS day, reason LIKE ? AS two FROM fairplay_log WHERE action = 'pool' AND reason LIKE ?)`,
    now - DAY,
    `${ODDS_REASON} over 2 games%`,
    `${ODDS_REASON}%`,
  );
  const [day, all] = [[pools?.dayTwo ?? 0, (pools?.day ?? 0) - (pools?.dayTwo ?? 0)], [pools?.two ?? 0, (pools?.n ?? 0) - (pools?.two ?? 0)]];
  const hours = (t: number | null) => (t === null ? 0 : Math.max(0, Math.round((now - t) / 3_600_000)));
  const oldest = settle?.oldest ?? null;
  const unpricedAt = pricing?.at ?? null;
  const late = (oldest !== null && now - oldest > (d.programWaitHours + d.alertHours) * 3_600_000) || (unpricedAt !== null && now - unpricedAt > d.alertHours * 3_600_000);
  const n = (l: string) => flagged.find((f) => f.level === l)?.n ?? 0;
  return [
    `${late ? "⚠️ " : ""}**1 v 1:** review ${n("review")}, watch ${n("watch")};`,
    `${settle?.n ?? 0} games waiting to settle${settle?.n ? ` (the oldest ${hours(oldest)} h)` : ""};`,
    `the deep check: ${waits.length ? waits.map((w) => `tier ${w.t - 1}: ${w.n} (the oldest ${hours(w.oldest)} h)`).join(", ") : "nothing waiting"};`,
    `${pricing?.n ?? 0} games waiting for the human-move check's prices${pricing?.n ? ` (settled the longest ${hours(unpricedAt)} h ago)` : ""}${pricing?.again ? `, ${pricing.again} to price again` : ""}${spot?.n ? `; ${spot.n} settled games waiting for our program's own scores (the longest ${hours(spot.at)} h)` : ""}.`,
    `An engine's moves in games in a row, to the silent pool: in the last day ${day[0]} by two games and ${day[1]} by three to six, in all ${all[0]} and ${all[1]}.`,
  ].join(" ");
}

// ---------------- The case page ----------------

/** One read of a game's moves as the case page shows it: the moves, a summary, and the human-move check's read of them. */
export interface DuelRead {
  moves: DuelCheckedMove[];
  summary: ReturnType<typeof duelCheckSummary>;
  /**
   * The human-move check of this read: the level read against, moves priced and left out, the engine share it reads, critical moments and
   * moves a person almost never finds, mistakes made against those a person makes; the clock (median think time, ms) at critical moments
   * and at the rest; page switches while moving. `review`: an anchored game's review level (the top of their rating), whether that's past
   * Maia's range, and the engine share and moves priced there (`pooled`: a pool game's, the top of their record when pooled, not of
   * the rating the page shows): everything else here, each move's "a person plays it" too, is read at the game's own level, the watch's
   * (the #1157 review's N3).
   */
  human: { level: number; priced: number; p: number; crit: number; finds: number; mistakes: number; expected: number; critMs: number | null; restMs: number | null; away: number; review?: { level: number; above: boolean; p: number; priced: number; pooled?: true } } | null;
}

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
  check: (Omit<DuelCheck, "moves" | "deep"> & DuelRead) | null;
  /** The deep check's read, when it read the side. */
  deep: DuelRead | null;
  rating: number | null;
  opp: number | null;
};

/** A read of some moves for the case page (the devices' or the deep check's) against the game's level. */
function readFor(input: DuelGameInput | null, moves: readonly DuelMove[], deepRead: boolean): DuelRead {
  const level = input ? duelGameLevel(input) : null;
  const reads = new Map(moves.map((m) => [m.ply, level === null ? null : duelMoveRatio(m, level)]));
  const counted = moves.filter((m) => level !== null && duelSkip(m) === null);
  const med = (xs: number[]) => (xs.length ? [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]! : null);
  const sig = input && counted.length ? duelGameSignals({ ...input, moves, deepRead }) : null;
  const top = input ? duelReviewTop(input) : null;
  const rev = top ? duelMixture(duelReviewRatios({ ...input!, moves, deepRead })) : null;
  return {
    moves: moves.map((m) => {
      const rd = duelSkip(m) === null ? reads.get(m.ply) : null;
      return {
        ply: m.ply,
        move: m.move,
        best: m.best,
        rank: m.rank,
        loss: m.loss,
        thinkMs: m.thinkMs,
        ...(m.away ? { away: m.away } : {}),
        ...(m.humanPlayed !== undefined ? { person: m.humanPlayed } : {}),
        ...(rd?.crit ? { crit: true as const } : {}),
        ...(rd?.find ? { find: true as const } : {}),
      };
    }),
    summary: duelCheckSummary(moves),
    human:
      sig && level !== null
        ? {
            level,
            priced: sig.priced,
            p: sig.p,
            crit: sig.crit,
            finds: sig.finds,
            mistakes: sig.miss.made,
            expected: sig.miss.expected,
            critMs: med(counted.filter((m) => reads.get(m.ply)?.crit).map((m) => m.thinkMs)),
            restMs: med(counted.filter((m) => !reads.get(m.ply)?.crit).map((m) => m.thinkMs)),
            away: sig.away,
            ...(top && rev ? { review: { level: top.level, above: top.above, p: rev.p, priced: rev.moves, ...(input?.record ? { pooled: true as const } : {}) } } : {}),
          }
        : null,
  };
}

/** The games the case page shows. */
const SHOWN = 30;

/**
 * A player's kept 1 v 1 games for the case page (the newest 30: each with its opponent, whether it was reported, and its checks), and their
 * games as core's duelLevel reads them, with what the slow total kept of cleared ones (`inputs`; the case page's level comes from these,
 * with no read of its own). The inputs are read as detection reads them (duelInputs): from twice as many of the newest games, as some
 * have nothing to read, and the cleared ones within `slow.days`.
 */
export async function duelEvidence(sql: Sql, userId: string, now: number): Promise<{ games: DuelEvidence[]; inputs: DuelGameInput[]; unpriced: number[] }> {
  const reported = new Set((await sql.all<{ match: string }>("SELECT DISTINCT match FROM reports WHERE target = ? AND match IS NOT NULL", userId)).map((r) => r.match));
  const mine = `SELECT g.id, g.white_id, g.black_id, g.control, g.result, g.reason, g.moves, g.times, g.away, g.ended_at, g.checked, g.pre, g.kept, u.name FROM ranked_1v1_games g
     LEFT JOIN users u ON u.id = CASE WHEN g.white_id = ?1 THEN g.black_id ELSE g.white_id END WHERE (g.white_id = ?1 OR g.black_id = ?1) AND`;
  // (Whole games and cleared ones' summaries in one query: the pool's download runs this for each of its 50 players, within D1's queries
  // a request.)
  const rows = await sql.all<GameRow & { reason: string; kept: string | null; name: string | null }>(
    `SELECT * FROM (${mine} g.moves != '' ORDER BY g.ended_at DESC LIMIT ?2) UNION ALL SELECT * FROM (${mine} g.kept IS NOT NULL AND g.ended_at > ?3 ORDER BY g.ended_at DESC LIMIT ?2)`,
    userId,
    Math.max(SHOWN, FAIRPLAY.duel.windowGames, FAIRPLAY.duel.slow.games) * 2,
    now - FAIRPLAY.duel.slow.days * DAY,
  );
  const inputs: DuelGameInput[] = [];
  const waits: number[] = [];
  const games: DuelEvidence[] = [];
  for (const r of rows.filter((x) => x.kept === null)) {
    const color: Color = r.white_id === userId ? "w" : "b";
    const checks = parseJson<Checks>(r.checked) ?? {};
    const check = readCheck(checks[color], splitMoves(r), splitTimes(r), splitAway(r));
    const pre = parseJson<Pre>(r.pre) ?? {};
    const input = inputOf(r, color, check, checks[color], checks[other(color)]);
    if (input && (input.moves.length || input.disputed || input.caused)) inputs.push(input);
    if (input && (unpriced(checks[color]).length || unpriced(checks[color], true).length) && checks[color]!.hf === undefined) waits.push(r.ended_at);
    if (games.length >= SHOWN) continue;
    const { moves: _m, deep: _d, ...rest } = check ?? { moves: [], deep: undefined };
    games.push({
      id: r.id,
      color,
      opponent: { id: color === "w" ? r.black_id : r.white_id, name: r.name ?? "Deleted player" },
      control: r.control,
      result: r.result,
      reason: r.reason,
      endedAt: r.ended_at,
      moves: r.moves ? r.moves.split(" ").length : 0,
      reported: reported.has(r.id.slice(0, 5)),
      check: check ? { ...(rest as Omit<DuelCheck, "moves" | "deep">), ...readFor(input, check.moves, false) } : null,
      deep: check?.deep?.length ? readFor(input, check.deep, true) : null,
      rating: pre[color]?.r ?? null,
      opp: pre[other(color)]?.r ?? null,
    });
  }
  for (const r of rows) {
    const input = keptInput(r, r.white_id === userId ? "w" : "b");
    if (input) inputs.push(input);
  }
  return { games, inputs, unpriced: waits };
}

// ---------------- The Weekly Cup's prize hold (Dec 3; docs/areas/events.md) ----------------

/**
 * A prize winner's event games, for the payout (events.ts advancePayouts): each of their sides asked of the deep check at tier 0 once
 * it has settled ("a Weekly Cup prize"), and read once the deep check has read it, or dropped it with nothing to read (a short game: its
 * request gone after it was asked for this, `cup`, so a game that settled after an earlier run is still asked for). "waiting" while any
 * side isn't recorded, settled or read yet; `unread` (how many), and the prize goes to a person, when nothing more is coming: the deep check
 * gave up (`deep.failTries`), or the player was locked in the pool (the deep check drops a locked player's sides), or is or was when the
 * game settled, so it has no record of theirs (a game settles with its sides, in one write). Waiting for those held every other winner's
 * prize for the whole `holdHours`.
 */
export async function eventDeepCheck(sql: Sql, gameIds: readonly string[], userId: string): Promise<"waiting" | "read" | { unread: number }> {
  if (!gameIds.length) return "read";
  // (The lock read with them: a query of its own for each winner takes from the scheduled run's share of D1's.)
  const rows = await sql.all<GameRow & { fair_at: number | null; locked: number }>(
    `SELECT ${GAME_COLS}, fair_at, EXISTS (SELECT 1 FROM anticheat_pool WHERE user_id = ?2 AND locked_at IS NOT NULL) AS locked FROM ranked_1v1_games WHERE id IN (SELECT value FROM json_each(?1))`,
    JSON.stringify(gameIds),
    userId,
  );
  // (A game whose record isn't written yet is waited for like one that hasn't settled.)
  let waiting = new Set(gameIds).size - rows.length;
  let unread = 0;
  for (const row of rows) {
    const c: Color = row.white_id === userId ? "w" : "b";
    if (row.white_id !== userId && row.black_id !== userId) continue;
    const s = (parseJson<Checks>(row.checked) ?? {})[c];
    if (row.fair_at === null) {
      waiting++;
      continue;
    }
    if (s?.dm) continue;
    if (!s?.done || row.locked) {
      unread++;
      // (Asked for again if they're freed: the dropped request would read as nothing to read.)
      if (s?.cup) await sql.run(`UPDATE ranked_1v1_games SET checked = json_remove(checked, '$.${c}.cup') WHERE id = ?`, row.id);
      continue;
    }
    // (The deep check gave up on it: not read, so a person looks before the prize goes out.)
    if ((s.f ?? 0) >= FAIRPLAY.duel.deep.failTries) {
      unread++;
      continue;
    }
    if (s.want) {
      if ((s.t ?? Infinity) > 0) await want(sql, row.id, c, "a Weekly Cup prize", 0, true);
      waiting++;
      continue;
    }
    // (Asked before and its request gone with no read: nothing there to read.)
    if (s.cup) continue;
    await want(sql, row.id, c, "a Weekly Cup prize", 0, true);
    waiting++;
  }
  return waiting ? "waiting" : unread ? { unread } : "read";
}

/** One of the 1 v 1 check's reads of a winner's Cup games: its evidence, the bar a review starts at, and what honest players stay under. */
export interface CupRead {
  what: "one game" | "two games in a row" | "all their games" | "2nd and 3rd choices" | "above the range" | "an engine's moves, games in a row";
  evidence: number;
  bar: number;
  honest: number;
}
/** A winner's Cup games read on their own: how many of those they played are read, the moves weighed (0: none priced yet), each read, and how near a bar they are. */
export interface CupReading {
  read: number;
  played: number;
  moves: number;
  reads: CupRead[];
  mark: "over" | "near" | null;
}

/**
 * A prize winner's Cup games alone, read as the 1 v 1 check reads any games (duelLevel), for the person signing the event off. The check
 * itself weighs all their games together, and a few engine games can hide among many honest ones. `over`: these games alone reach a review.
 * `near`: they reach a watch, or read past what 999 in 1,000 honest players do (WEEKLY_CUP.honest). It changes nothing: no case, no hold.
 * Their results from before the Cup only lift the two-game rule's bar, as the live rule's: a strong player whose rating is still too low.
 */
export async function cupReading(sql: Sql, gameIds: readonly string[], userId: string): Promise<CupReading> {
  const rows = await sql.all<GameRow & { kept: string | null }>(`SELECT ${GAME_COLS}, kept FROM ranked_1v1_games WHERE id IN (SELECT value FROM json_each(?1)) AND (white_id = ?2 OR black_id = ?2)`, JSON.stringify(gameIds), userId);
  const unpricedAt: number[] = [];
  const inputs = rows
    .map((row) => {
      const c: Color = row.white_id === userId ? "w" : "b";
      const checks = parseJson<Checks>(row.checked) ?? {};
      if (waitsForPrices(checks[c])) unpricedAt.push(row.ended_at);
      return row.checked === null ? keptInput(row, c) : levelInput(row, c, checks);
    })
    .filter((g): g is DuelGameInput => g !== null);
  const D = FAIRPLAY.duel;
  const honest = WEEKLY_CUP.honest;
  // (Read as of the last game, so a card opened weeks later reads the same.)
  const last = Math.max(0, ...inputs.map((g) => g.at));
  // (Around them, what the live rule reads too: their results from before the Cup, which lift the two-game rule's bar, and the games still
  // waiting, which break a row. So does a ranked game of theirs between two Cup games, which the card doesn't read: a player paused for missing
  // a round may play one.)
  const first = Math.min(last, ...rows.map((r) => r.ended_at));
  const around = await duelAround(sql, userId, last, first - 1);
  const between = await sql.all<{ at: number }>("SELECT ended_at AS at FROM ranked_1v1_games WHERE (white_id = ?1 OR black_id = ?1) AND ended_at > ?2 AND ended_at < ?3 AND pre IS NOT NULL AND id NOT IN (SELECT value FROM json_each(?4))", userId, first, last, JSON.stringify(gameIds));
  const v = duelLevel(inputs, null, last, D, { ...around, waiting: [...around.waiting, ...unpricedAt, ...between.map((g) => g.at)] });
  const s = v.signals;
  const reads: CupRead[] = [
    ...(s.fast ? [{ what: s.fast.games === 1 ? ("one game" as const) : ("two games in a row" as const), evidence: s.fast.evidence, bar: s.fast.bar, honest: s.fast.games === 1 ? honest.one : honest.two }] : []),
    { what: "all their games", evidence: Math.max(s.evidence, s.reviewEvidence), bar: D.levels.review, honest: honest.run },
    { what: "2nd and 3rd choices", evidence: Math.max(s.second.evidence, s.second.reviewEvidence), bar: D.second.review, honest: honest.second },
    ...(s.aboveRun ? [{ what: "above the range" as const, evidence: s.aboveRun.evidence, bar: s.aboveRun.bar, honest: Math.round(10 * (s.aboveRun.bar - honest.aboveUnder)) / 10 }] : []),
    // (The two-game rule, only when it's over its bar: then it's what the mark rests on.)
    ...(s.odds.cross ? [{ what: "an engine's moves, games in a row" as const, evidence: s.odds.run!.evidence, bar: s.odds.run!.bar, honest: honest.row }] : []),
  ];
  const mark = v.level === "review" ? "over" : v.level === "watch" || reads.some((r) => r.evidence > r.honest) ? "near" : null;
  return { read: inputs.length, played: gameIds.length, moves: s.priced, reads, mark };
}
