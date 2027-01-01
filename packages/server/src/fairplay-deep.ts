/**
 * Fair play's deep re-check: a flagged player's counted moves searched again on the engine server (native Stockfish
 * 17.1, the full network, FAIRPLAY.deep.nodes), over every legal move of the position: the candidates are the engine's
 * own, never the judges' list, which a device sent and could have forged (the outside review of Nov 10, finding 3). One search lists
 * the engine's own best 8 (ENGINE_MOVES_MAX), and a pick outside them gets a second beside the best 7 of those (Dec 31; before, every
 * legal move in groups of 8, about 5 searches a position). The answers are kept for the rest of the room, who met the same positions
 * (`fairplay_positions`): written here alone, from our own engine. It answers the question the judges' quick
 * search can't settle on its own: are the picks the moves a strong engine plays, far more often than even a very strong
 * player's would be? A ban needs this confirmation (core/fairplay.ts, playerLevel).
 *
 * Eric's computing rule: the game first, then players' devices, then our servers where truly needed. Detection uses
 * the server's own record of each match and the server's own engine, never a device's say-so; and this heavy work
 * runs from the Worker's schedule: cases in review at once, the rest off-peak, within its own daily budget, on its own
 * container instance ("fairplay-1", fairplay-engine.ts), so a match's re-checks never wait behind it.
 */
import { legalMoves, stockfishRefuses } from "@chessroyale/chess";
import { FAIRPLAY } from "@chessroyale/core";
import { matchSignals, referenceStrength, skipReason, type FairMove, type FairSummary } from "@chessroyale/anticheat";
import { databaseDown, type Sql } from "./accounts.ts";
import { LINKED_SQL, RELEASE_WATCH, relevel, type CaseMailer } from "./fairplay.ts";
import { ENGINE_MOVES_MAX } from "./judges.ts";
import { counted } from "./query-count.ts";

/** A position's legal moves, or none (a position chess.js can't read: never searched). */
function legalOf(fen: string): string[] {
  try {
    return legalMoves(fen);
  } catch {
    return [];
  }
}

/**
 * One deep search over some moves (null: over every legal one, the engine's own best ENGINE_MOVES_MAX answered): each one's expected score
 * (the mover's), or null when the server can't answer.
 */
export type DeepSearch = (fen: string, moves: readonly string[] | null) => Promise<{ move: string; expected: number }[] | null>;

/** Takes `n` searches from today's budget, all or none; false when fewer are left (the 1 v 1 check shares it: fairplay-duel.ts). */
export async function takeBudget(sql: Sql, now: number, n = 1, key = "", cap: number = FAIRPLAY.deep.dailySearches): Promise<boolean> {
  const day = new Date(now).toISOString().slice(0, 10) + key;
  const took = await sql.first<{ searches: number }>(
    "INSERT INTO fairplay_budget (day, searches) SELECT ?1, ?2 WHERE ?2 <= ?3 ON CONFLICT (day) DO UPDATE SET searches = searches + ?2 WHERE searches + ?2 <= ?3 RETURNING searches",
    day,
    n,
    cap,
  );
  return !!took;
}

/** Gives `n` searches back to today's budget (searches taken and never sent). */
export async function giveBudget(sql: Sql, now: number, n: number, key = ""): Promise<void> {
  if (n > 0) await sql.run("UPDATE fairplay_budget SET searches = MAX(0, searches - ?) WHERE day = ?", n, new Date(now).toISOString().slice(0, 10) + key);
}

/** Where a search's budget comes from. */
export interface Budget {
  take(n: number): Promise<boolean>;
  give(n: number): Promise<void>;
}

type Scores = { move: string; expected: number }[];
/** A position's kept answers: the engine's best moves (`top`), and each pick outside them searched since, as `outside` scores it. */
interface Kept {
  top: Scores;
  more: Scores;
}
/** The kept answers of the positions a run has met; `changed`: those to store (saveKept). */
interface KeptAnswers {
  at: Map<string, Kept>;
  changed: Set<string>;
}

/**
 * A kept answer's key: all that changes it. The position whole (its clocks too: the engine counts the fifty moves), the nodes and the
 * engine's build. A boss's rules never reach the search: it plays chess over legalMoves (a move a boss's power made isn't counted).
 */
const keptKey = (fen: string) => `${FAIRPLAY.deep.engine}|${FAIRPLAY.deep.nodes}|${fen}`;

/** Reads the kept answers of some positions, in one query. */
async function loadKept(sql: Sql, kept: KeptAnswers, fens: readonly string[]): Promise<void> {
  const keys = [...new Set(fens.map(keptKey))].filter((k) => !kept.at.has(k));
  if (!keys.length) return;
  for (const r of await sql.all<{ key: string; scores: string }>("SELECT key, scores FROM fairplay_positions WHERE key IN (SELECT value FROM json_each(?))", JSON.stringify(keys))) {
    kept.at.set(r.key, JSON.parse(r.scores) as Kept);
  }
}

/** Stores the answers found since the last time, in one query. */
async function saveKept(sql: Sql, kept: KeptAnswers, now: number): Promise<void> {
  if (!kept.changed.size) return;
  const rows = [...kept.changed].map((key) => [key, JSON.stringify(kept.at.get(key)!)]);
  kept.changed.clear();
  await sql.run(
    "INSERT OR REPLACE INTO fairplay_positions (key, scores, at) SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]'), ?2 FROM json_each(?1)",
    JSON.stringify(rows),
    now,
  );
}

/** A pick outside the engine's best moves, searched beside the first of them (`two`): its score on the first search's scale, as far from the best as it was there. */
export function outside(pick: string, top: Scores, two: Scores): number | null {
  const own = two.find((x) => x.move === pick);
  const rest = two.filter((x) => x.move !== pick);
  return own && rest.length && top.length ? Math.max(...top.map((x) => x.expected)) + own.expected - Math.max(...rest.map((x) => x.expected)) : null;
}

/**
 * A position's scores: the engine's own best moves and the pick, from the kept answers or searched (at most `most` searches, each from the
 * budget; an answer paid for is kept even when the next can't be). `scores` null when it can't be finished now: `silent`, the server gave no
 * answer; else the budget or the run's share is short.
 */
export async function searchPosition(
  search: DeepSearch,
  kept: KeptAnswers,
  fen: string,
  legal: readonly string[],
  pick: string,
  most: number,
  budget: Budget,
): Promise<{ scores: Scores | null; made: number; silent: boolean }> {
  const key = keptKey(fen);
  let made = 0;
  const ask = async (moves: readonly string[] | null): Promise<Scores | null | "short"> => {
    if (made >= most || !(await budget.take(1))) return "short";
    made++;
    return search(fen, moves);
  };
  const store = (k: Kept) => {
    kept.at.set(key, k);
    kept.changed.add(key);
    return k;
  };
  let k = kept.at.get(key);
  if (!k) {
    const top = await ask(legal.length > ENGINE_MOVES_MAX ? null : legal);
    if (!top || top === "short") return { scores: null, made, silent: !top };
    k = store({ top, more: [] });
  }
  if (!k.top.concat(k.more).some((x) => x.move === pick)) {
    const best = [...k.top].sort((a, b) => b.expected - a.expected).slice(0, ENGINE_MOVES_MAX - 1);
    const two = await ask([pick, ...best.map((x) => x.move)]);
    if (!two || two === "short") return { scores: null, made, silent: !two };
    const expected = outside(pick, k.top, two);
    if (expected === null) return { scores: null, made, silent: true };
    k = store({ top: k.top, more: [...k.more, { move: pick, expected }] });
  }
  return { scores: [...k.top, ...k.more.filter((x) => x.move === pick)], made, silent: false };
}

/** Whether `now` is off-peak (FAIRPLAY.deep.offPeakUtc). */
export function offPeak(now: number): boolean {
  const h = new Date(now).getUTCHours();
  const [from, to] = FAIRPLAY.deep.offPeakUtc;
  return from <= to ? h >= from && h < to : h >= from || h < to;
}

/** The deep re-check of one move: the search's best of the candidates, the pick's rank among them, its loss, the top 3. */
export function deepResult(pick: string, scores: readonly { move: string; expected: number }[]): FairMove["deep"] | null {
  const own = scores.find((x) => x.move === pick);
  if (!own) return null;
  const sorted = [...scores].sort((a, b) => b.expected - a.expected);
  const best = sorted[0]!;
  return {
    best: best.move,
    rank: 1 + sorted.filter((x) => x.expected > own.expected + 1e-9).length,
    loss: Math.round(Math.max(0, (best.expected - own.expected) * 100) * 100) / 100,
    top: sorted.slice(0, 3).map((x) => x.move),
  };
}

/**
 * A position any engine answers (two kings): asked when a search gets no answer, so a position that never gets one is told from a server
 * that's down or still starting (it sleeps after 3 idle minutes, so a scheduled run's first search often meets it asleep).
 */
export const KNOWN = { fen: "8/8/8/8/8/8/8/K6k w - - 0 1", moves: ["a1a2", "a1b1", "a1b2"] } as const;

interface QueueRow {
  id: number;
  user_id: string;
  played_at: number;
  moves: string;
}

/** SQL: whether the match `m` is among the first `release.lookAt` since its player's pooling (`p`, their pool row): at most that many index rows. */
const FIRST_OF_POOL = (m: string, p: string) => `${m}.played_at > ${p}.since
       AND ${m}.played_at <= COALESCE((SELECT n.played_at FROM fairplay_matches n WHERE n.user_id = ${p}.user_id AND n.played_at > ${p}.since ORDER BY n.played_at, n.id LIMIT 1 OFFSET ${FAIRPLAY.release.lookAt - 1}), ${m}.played_at)`;
/** SQL: a match passed over `deep.failTries` times (its position gets no answer): behind every other. */
const FAILED_SQL = (m: string) => `COALESCE(${m}.deep_fails, 0) >= ${FAIRPLAY.deep.failTries}`;
/**
 * SQL: whether the match `m` (its case `c`) is one the crowd's one look reads (fairplay.ts crowdPoolAct): among the first `release.lookAt`
 * since the pooling of a player the crowd pooled, for the first time and not locked. Newest first, the queue never got to those while
 * newer matches kept coming, and an honest player waited for good (Dec 22). At most `lookAt` index rows a waiting match, by the pool's key:
 * a ROW_NUMBER over the pooled players' matches read 8 million rows for 20 players of 2,000 each. A look with a failed match (FAILED_SQL)
 * can't finish, so until that's answered its matches wait as any pooled player's and hold up nobody else's look.
 */
const LOOK_JOIN = `LEFT JOIN anticheat_pool look ON look.user_id = m.user_id AND c.status = 'pool' AND look.mode = 'crowd' AND look.again = 0 AND look.locked_at IS NULL AND ${FIRST_OF_POOL("m", "look")}
       AND m.user_id NOT IN (SELECT f.user_id FROM fairplay_matches f JOIN anticheat_pool fp ON fp.user_id = f.user_id WHERE f.deep_queued = 1 AND ${FAILED_SQL("f")} AND ${FIRST_OF_POOL("f", "fp")})`;

/** SQL: the matches waiting for the deep re-check that anyone acts on (`m`, the case `c`, `look`: LOOK_JOIN). */
const QUEUE_SQL = `FROM fairplay_matches m LEFT JOIN fairplay_cases c ON c.user_id = m.user_id
     ${LOOK_JOIN}
     WHERE m.deep_queued = 1 AND m.user_id NOT IN (SELECT id FROM users WHERE resident = 1) AND m.user_id NOT IN (SELECT user_id FROM anticheat_pool WHERE locked_at IS NOT NULL)`;
/** The day's searches made for the crowd's one look, beside the day's own count (fairplay_budget's key). */
const LOOK_KEY = ":look";

/** Whether some of today (UTC, from `now` on) is off-peak: the look's share can still be spent. */
function offPeakLeft(now: number): boolean {
  const day = Math.floor(now / 86_400_000) * 86_400_000;
  for (let h = new Date(now).getUTCHours(); h < 24; h++) if (offPeak(day + h * 3_600_000)) return true;
  return false;
}

/**
 * How many of today's searches are still kept for the crowd's one look (`deep.lookShare` of the day's, less what its matches have had):
 * 0 with none of its matches waiting, or once today's off-peak hours, the only ones it's read in, are over.
 */
async function lookKept(sql: Sql, now: number): Promise<number> {
  if (!offPeakLeft(now)) return 0;
  const had = (await sql.first<{ searches: number }>("SELECT searches FROM fairplay_budget WHERE day = ?", new Date(now).toISOString().slice(0, 10) + LOOK_KEY))?.searches ?? 0;
  const left = Math.floor(FAIRPLAY.deep.dailySearches * FAIRPLAY.deep.lookShare) - had;
  return left > 0 && (await sql.first(`SELECT 1 AS n ${QUEUE_SQL} AND look.user_id IS NOT NULL LIMIT 1`)) ? left : 0;
}

/**
 * One scheduled run: matches waiting for the deep re-check (queueDeep: every match still kept of a player with a
 * flagged match or an open case), cases in review, players on the closer watch after a Release (fairplay.ts RELEASE_WATCH) and accounts
 * linked to a pooled one (LINKED_SQL) first and at any hour, the rest only off-peak (`all` ignores the hours: an admin asking): next the
 * matches a pooled player's one look reads (LOOK_JOIN), the oldest first whoever's, then the rest of watch's and the pool's, the newest first. While
 * a look waits, its share of the day is kept for it (lookKept), and off-peak its matches go before all others until that's spent, so it
 * never waits for good. When a search gets no answer, KNOWN is asked, then the position again: KNOWN silent too, the server is down, so the
 * run ends and nothing is counted; the position alone silent, its match has had a try and is passed over for the run (at most `failTries`
 * matches a run), and after `deep.failTries` tries it waits behind every other, in a random order, so each still has its turn. Each counted
 * move is read once; a match is done when all of them are (or can't be). Outside a review, a ban or the engine pool (off-peak,
 * beside watch) a match is checked only as far as a ban could need (FAIRPLAY.levels.banMatchChecked counted moves), then leaves the queue undone: a review queues the rest again
 * (setCase). The player's level is worked out again afterwards. Returns how many searches it made (a position's whole budget). A
 * resident's matches are never searched (residents.ts: they'd spend the engine server's day before a real player's), nor those of a player
 * locked in the pool (HunChess AntiCheat, Eric, Dec 2: "No need to waste resources"; fairplay-pool.ts). `queries`: its share of D1's in the
 * scheduled run (index.ts), with `levelQueries` of it kept for each player whose level it works out at the end: a match that might not
 * fit waits for the next run whole, but for the run's first, so a short share never splits a match where `perRun` wouldn't.
 */
export async function deepCheckRun(db: Sql, search: DeepSearch, now: number, opts: { mail?: CaseMailer; all?: boolean; userId?: string; perRun?: number; queries?: number; failed?: (e: Error) => void } = {}): Promise<{ searches: number; matches: number }> {
  const dp = FAIRPLAY.deep;
  const perRun = opts.perRun ?? dp.perRun;
  const { sql, used } = counted(db);
  const failed = opts.failed ?? console.error;
  const quiet = opts.all || offPeak(now);
  // (Released from the engine pool lately, not pooled or banned again: the closer watch (fairplay.ts RELEASE_WATCH), checked as a review is.
  // So is an account linked to a pooled one (Fable 1.4, fairplay.ts LINKED_SQL): first, at any hour and in full.)
  const watched = `((c.status IS NOT NULL AND c.status NOT IN ('pool', 'banned') AND ${RELEASE_WATCH("m.user_id", "?1")}) OR (c.status IS NOT NULL AND ${LINKED_SQL("c", now)}))`;
  let kept = await lookKept(sql, now);
  const rows = await sql.all<QueueRow & { status: string | null; watched: number; look: number; stuck: number }>(
    `SELECT m.id, m.user_id, m.played_at, m.moves, ${FAILED_SQL("m")} AS stuck, c.status, ${watched} AS watched, look.user_id IS NOT NULL AS look ${QUEUE_SQL} ${opts.userId ? "AND m.user_id = ?2" : ""}
     ORDER BY stuck, CASE WHEN ${FAILED_SQL("m")} THEN random() END, ${quiet && kept ? "look.user_id IS NULL, " : ""}CASE WHEN c.status = 'review' OR watched THEN 0 WHEN look.user_id IS NOT NULL THEN 1 WHEN c.status IN ('watch', 'pool') THEN 2 ELSE 3 END,
       CASE WHEN look.user_id IS NOT NULL THEN m.played_at END, m.played_at DESC LIMIT 50`,
    now - FAIRPLAY.release.watchDays * 86_400_000,
    ...(opts.userId ? [opts.userId] : []),
  );
  let searches = 0;
  let matches = 0;
  const touched = new Set<string>();
  const answers: KeptAnswers = { at: new Map(), changed: new Set() };
  let begun = false;
  // (The look's searches this run, counted against its share of the day at the end; the matches passed over.)
  let looked = 0;
  let passed = 0;
  for (const row of rows) {
    if (!quiet && row.status !== "review" && !row.watched) continue;
    if (searches >= perRun || (touched.size >= dp.perRunPlayers && !touched.has(row.user_id))) break;
    let moves: FairMove[];
    try {
      moves = JSON.parse(row.moves) as FairMove[];
    } catch {
      await sql.run("UPDATE fairplay_matches SET deep_done = 1, deep_queued = 0 WHERE id = ?", row.id);
      continue;
    }
    // (A query a search, at most 2 a position still to read, 7 for the kept answers and to store the match, and its player's level: past the run's share of D1's, it waits.)
    const toRead = Math.min(2 * moves.filter((m) => !m.deep && skipReason(m) === null).length, perRun - searches);
    if (begun && used() + toRead + 7 + dp.levelQueries * new Set([...touched, row.user_id]).size > (opts.queries ?? Infinity)) break;
    begun = true;
    // (Anyone else's matches leave the look what's kept for it.)
    const budget: Budget = { take: (n) => takeBudget(sql, now, n, "", dp.dailySearches - (row.look ? 0 : kept)), give: (n) => giveBudget(sql, now, n) };
    let complete = true;
    let changed = false;
    let silent = false;
    let unread = "";
    let down = false;
    const before = searches;
    // (No answer: KNOWN, then the position again, both from the day's budget. Not for a match that has had its tries: it's asked once.)
    const ask: DeepSearch = async (fen, moves) => {
      const got = await search(fen, moves);
      if (got || row.stuck) return got;
      down = true;
      if (!(await budget.take(2))) return null;
      searches++;
      // (Asked the same way: a container from before `top`, seen while a deploy rolls out, answers neither, so no match is blamed for it.)
      if (!(await search(KNOWN.fen, moves && KNOWN.moves))) {
        await budget.give(1);
        return null;
      }
      down = false;
      searches++;
      return search(fen, moves);
    };
    // (Outside a review or a ban, as far as a ban could need and no further: the day's budget goes round more players. The review of
    // #610, m4. A banned case is checked in full, as a review's: a person's ban and its appeal rest on every counted move (delta m4-a). So
    // is a pooled one's: a person's Release reads how they play in the pool, and the pool's data is kept (the #618 review, m1). And a
    // released one's on the closer watch: the one-match ban bar needs levels.banOneDeepChecked moves checked, more than the cap.)
    const cap = row.status === "review" || row.status === "banned" || row.status === "pool" || row.watched ? Infinity : FAIRPLAY.levels.banMatchChecked;
    let checked = moves.filter((m) => m.deep && skipReason(m) === null).length;
    let capped = false;
    // (A match that throws has had a try, as one whose position gets no answer: the others are still read.)
    let broke: unknown;
    try {
      await loadKept(sql, answers, moves.filter((m) => !m.deep && skipReason(m) === null).map((m) => m.fen));
      for (const m of moves) {
        // (A position Stockfish refuses is never sent, so it never gets an answer: passed over rather than waited on, or
        // the queue would stop at it every run. No game makes one: engine.ts, containerScore.)
        if (m.deep || skipReason(m) !== null || stockfishRefuses(m.fen)) continue;
        // (A pick that isn't legal here gets no result, and no search.)
        const legal = legalOf(m.fen);
        if (!legal.includes(m.move)) continue;
        if (checked >= cap) {
          capped = true;
          break;
        }
        const { scores, made, silent: noAnswer } = await searchPosition(ask, answers, m.fen, legal, m.move, perRun - searches, budget);
        searches += made;
        if (!scores) {
          // The day's budget or this run's share is short, or the server didn't answer: the rest on a later run.
          complete = false;
          silent = noAnswer;
          unread = m.fen;
          break;
        }
        const d = deepResult(m.move, scores);
        if (d) {
          m.deep = d;
          changed = true;
          checked++;
        }
      }
      await saveKept(sql, answers, now);
      if (changed || complete) await saveDeep(sql, row, moves, complete ? (capped ? "capped" : "done") : "waiting");
      if (changed) touched.add(row.user_id);
    } catch (e) {
      broke = e;
      complete = false;
      silent = true;
      down = false;
      unread = String(e);
    }
    if (complete) matches++;
    if (row.look) {
      looked += searches - before;
      kept = Math.max(0, kept - (searches - before));
    }
    if (complete) continue;
    if (!silent || down) break;
    if (broke) failed(new Error(`fair play deep re-check: match ${row.id} failed: ${unread}`));
    // (Our database down is no fault of the match: passed over for this run, never counted.)
    if (!row.stuck && !(broke && databaseDown(broke))) {
      // (Not written: the match is only tried again sooner.)
      const had = await sql.first<{ deep_fails: number }>("UPDATE fairplay_matches SET deep_fails = COALESCE(deep_fails, 0) + 1 WHERE id = ? RETURNING deep_fails", row.id).catch(() => null);
      if (had?.deep_fails === dp.failTries) failed(new Error(`fair play deep re-check: match ${row.id} waits behind every other: a position of it got no answer ${dp.failTries} times (${unread})`));
    }
    if (++passed >= dp.failTries) break;
  }
  // (Within the day's limit by itself: each of them is in the day's count too.)
  if (looked) await takeBudget(sql, now, looked, LOOK_KEY).catch((e: Error) => failed(e));
  for (const userId of touched) await relevel(sql, userId, now, opts.mail).catch((e: unknown) => failed(new Error(`fair play deep re-check: ${userId}'s level failed: ${String(e)}`)));
  return { searches, matches };
}

/** A stored match's summary worked out again from its moves, measured against the player's strength as it was before that match (as when it was first scored). */
async function summaryOf(sql: Sql, row: Pick<QueueRow, "user_id" | "played_at">, moves: readonly FairMove[]): Promise<FairSummary> {
  const before = await sql.all<{ perf: number | null }>(
    "SELECT perf FROM fairplay_matches WHERE user_id = ? AND played_at < ? ORDER BY played_at DESC LIMIT 10",
    row.user_id,
    row.played_at,
  );
  const rating = (await sql.first<{ rating: number | null }>("SELECT rating FROM users WHERE id = ?", row.user_id))?.rating ?? null;
  return matchSignals(moves, referenceStrength(before.map((b) => b.perf), rating));
}

/**
 * Stores a match's moves with their deep results, and its summary and score worked out again: "done" (every counted move), "capped"
 * (out of the queue, not done: a review queues it again) or "waiting" (still queued).
 */
async function saveDeep(sql: Sql, row: QueueRow, moves: FairMove[], state: "done" | "capped" | "waiting"): Promise<void> {
  const summary = await summaryOf(sql, row, moves);
  await sql.run(
    "UPDATE fairplay_matches SET moves = ?, summary = ?, score = ?, perf = ?, deep_done = ?, deep_queued = ?, deep_fails = 0 WHERE id = ?",
    JSON.stringify(moves),
    JSON.stringify(summary),
    summary.score,
    summary.perf,
    state === "done" ? 1 : 0,
    state === "waiting" ? 1 : 0,
    row.id,
  );
}
