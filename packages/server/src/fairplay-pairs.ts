/**
 * One-sided ranked 1 v 1 for the review page's pairs tab (Dec 31, 2026; anticheat pairs.ts, FAIRPLAY.duel.pairs; reports/one-sided-pairs.md):
 * one-sided pairs, and accounts that gain from many others (Jan 1). Worked out from the stored games when the tab is opened: no case is
 * opened and no account's level moves. Only a person looks at it, and what they've looked at stays off it until the games after that are
 * one-sided by themselves (`lookedAt`).
 */
import { FAIRPLAY } from "@chessroyale/core";
import { gainsFromMany, manyBars, oneSided, pairRead, type PairGame, type PairRead } from "@chessroyale/anticheat";
import type { Sql, Stmt } from "./accounts.ts";

interface Person {
  id: string;
  name: string | null;
}

export interface OneSidedPair extends PairRead {
  winner: Person;
  loser: Person;
  /** The rank points the winner gained from the other in these games, losses taken off. */
  points: number;
  lastAt: number;
}

/** An account that won far more than its ratings said against several others: those pairs, the furthest first, and their sums. */
export interface ManySided {
  winner: Person;
  from: OneSidedPair[];
  games: number;
  score: number;
  expected: number;
  points: number;
  lastAt: number;
}

/** What the tab shows. `cut`: a list had more candidates than it reads, so it may be missing some. */
export interface OneSided {
  pairs: OneSidedPair[];
  many: ManySided[];
  cut: { pairs: boolean; many: boolean };
}

interface PairRow {
  a: string;
  b: string;
  /** How many accounts each of them has many.minGames games or more with. */
  ra: number;
  rb: number;
  /** How many pairs each list could have read (`read`, `many.read`: how many it does). */
  owns: number | null;
  gains: number | null;
  white_id: string;
  result: string;
  pre: string;
  white_points: number | null;
  black_points: number | null;
  ended_at: number;
}

/** One game of a pair (`a` before `b`), from a's side, with the points each side's rank moved. */
interface Game extends PairGame {
  at: number;
  pa: number;
  pb: number;
}

const DAY = 86_400_000;

/** SQL: a rated game between two people (no Weekly Cup game, none past the pair's daily limit, no test ladder's), since ?1. */
const RATED = `ended_at > ?1 AND event IS NULL AND unrated IS NULL AND test_ladder IS NULL AND pre IS NOT NULL AND result != 'aborted'`;

/** SQL: how many more of a pair's games the first of them (`a`, the lower id) won than the other. */
const LEAD = `SUM(CASE result WHEN '1/2-1/2' THEN 0 WHEN '1-0' THEN 1 ELSE -1 END * CASE WHEN white_id < black_id THEN 1 ELSE -1 END)`;

const ratingOf = (pre: string, side: "w" | "b") => {
  const p = (JSON.parse(pre) as Partial<Record<"w" | "b", { r: number; rd: number }>>)[side];
  return p ? { rating: p.r, rd: p.rd } : null;
};

/** A pair's games after `since`, from the side of whoever did better than the ratings said. */
function readOf(a: string, b: string, games: readonly Game[], since: number): OneSidedPair {
  const g = games.filter((x) => x.at > since);
  const read = pairRead(g);
  const up = read.z > 0;
  const person = (id: string): Person => ({ id, name: null });
  return {
    ...(up ? read : { games: read.games, score: read.games - read.score, expected: read.games - read.expected, z: -read.z }),
    winner: person(up ? a : b),
    loser: person(up ? b : a),
    points: g.reduce((t, x) => t + (up ? x.pa : x.pb), 0),
    lastAt: g.reduce((t, x) => Math.max(t, x.at), 0),
  };
}

/**
 * The one-sided pairs of the last `days` (`minGames` rated games against each other, one side far above its expected score), and the
 * accounts that gain from several others (each pair past `many`'s bars; anticheat gainsFromMany), the furthest first. Residents and test accounts
 * are left out (programs lose to nobody on purpose), and so is a deleted account's side. The SQL only narrows down which pairs are read,
 * each list up to its own most (`cut`: it had more); after a look, a pair whose newer games lean one way is read too, since all of its
 * games together may not. The games are gone through once, each looked up among those pairs (CROSS JOIN keeps SQLite to that order): going
 * from pair to games walks all of a busy player's games for every pair of theirs.
 */
export async function oneSidedPairs(sql: Sql, now: number, s: typeof FAIRPLAY.duel.pairs = FAIRPLAY.duel.pairs): Promise<OneSided> {
  const since = now - s.days * DAY;
  const [rows, looks] = await Promise.all([
    sql.all<PairRow>(
      `WITH apart AS (SELECT id FROM users WHERE resident IS NOT NULL OR test = 1),
       met AS (
         SELECT MIN(white_id, black_id) AS a, MAX(white_id, black_id) AS b, COUNT(*) AS n, ${LEAD} AS lead
         FROM ranked_1v1_games WHERE ${RATED} AND white_id NOT IN (SELECT id FROM apart) AND black_id NOT IN (SELECT id FROM apart)
         GROUP BY 1, 2 HAVING n >= ?2
       ), regulars AS (SELECT id, COUNT(*) AS n FROM (SELECT a AS id FROM met UNION ALL SELECT b FROM met) GROUP BY id),
       leans AS (
         SELECT *, COUNT(*) OVER (PARTITION BY up) AS others FROM (SELECT *, CASE WHEN lead > 0 THEN a ELSE b END AS up FROM met)
         WHERE ABS(lead) >= (2 * ?4 - 1) * n - 0.001
       ), fits AS (
         SELECT a, b, n, lead, n >= ?3 AS own, others >= ?5 AND others >= ?6 * (SELECT r.n FROM regulars r WHERE r.id = up) AS gain FROM leans
         WHERE EXISTS (SELECT 1 FROM users WHERE id = a) AND EXISTS (SELECT 1 FROM users WHERE id = b)
       ), ranked AS MATERIALIZED (
         SELECT a, b, own, gain, SUM(own) OVER (ORDER BY ABS(lead) DESC, a, b ROWS UNBOUNDED PRECEDING) AS own_at,
           SUM(gain) OVER (ORDER BY 1.0 * lead * lead / n DESC, a, b ROWS UNBOUNDED PRECEDING) AS gain_at
         FROM fits WHERE own OR gain
       ), newer AS (
         SELECT MIN(white_id, black_id) AS a, MAX(white_id, black_id) AS b, COUNT(*) AS n, ${LEAD} AS lead
         FROM fairplay_looked l JOIN ranked_1v1_games g ON (g.white_id = l.a AND g.black_id = l.b) OR (g.black_id = l.a AND g.white_id = l.b)
         WHERE ${RATED} AND ended_at > l.at GROUP BY l.rowid HAVING n >= ?2 AND ABS(lead) >= (2 * ?4 - 1) * n - 0.001
       ), picked AS (
         SELECT a, b FROM ranked WHERE (own AND own_at <= ?7) OR (gain AND gain_at <= ?8) UNION SELECT a, b FROM newer
       ), pairs AS MATERIALIZED (
         SELECT p.a, p.b, ra.n AS ra, rb.n AS rb, (SELECT SUM(own) FROM ranked) AS owns, (SELECT SUM(gain) FROM ranked) AS gains
         FROM picked p JOIN regulars ra ON ra.id = p.a JOIN regulars rb ON rb.id = p.b
       )
       SELECT p.a, p.b, p.ra, p.rb, p.owns, p.gains, g.white_id, g.result, g.pre, g.white_points, g.black_points, g.ended_at
       FROM ranked_1v1_games g CROSS JOIN pairs p ON p.a = MIN(g.white_id, g.black_id) AND p.b = MAX(g.white_id, g.black_id) WHERE ${RATED}`,
      since,
      Math.min(s.minGames, s.many.minGames),
      s.minGames,
      s.minShare,
      s.many.accounts,
      s.many.ofRegulars,
      s.read,
      s.many.read,
    ),
    sql.all<{ list: LookedList; a: string; b: string; at: number }>("SELECT list, a, b, at FROM fairplay_looked"),
  ]);
  const seen = new Map(looks.map((l) => [`${l.list} ${l.a} ${l.b}`, l.at]));
  const byPair = new Map<string, { a: string; b: string; games: Game[] }>();
  const regulars = new Map<string, number>();
  for (const r of rows) {
    regulars.set(r.a, r.ra).set(r.b, r.rb);
    const white = r.white_id === r.a;
    const [me, opp] = [ratingOf(r.pre, white ? "w" : "b"), ratingOf(r.pre, white ? "b" : "w")];
    if (!me || !opp) continue;
    const key = `${r.a} ${r.b}`;
    const p = byPair.get(key) ?? { a: r.a, b: r.b, games: [] };
    const [pw, pb] = [r.white_points ?? 0, r.black_points ?? 0];
    p.games.push({ me, opp, score: r.result === "1/2-1/2" ? 0.5 : (r.result === "1-0") === white ? 1 : 0, at: r.ended_at, pa: white ? pw : pb, pb: white ? pb : pw });
    byPair.set(key, p);
  }
  const cut = { pairs: (rows[0]?.owns ?? 0) > s.read, many: (rows[0]?.gains ?? 0) > s.many.read };
  const furthest = (x: OneSidedPair, y: OneSidedPair) => y.z - x.z;
  const pairs = [...byPair]
    .map(([key, p]) => readOf(p.a, p.b, p.games, seen.get(`pair ${key}`) ?? 0))
    .filter((p) => oneSided(p, s))
    .sort(furthest)
    .slice(0, s.shown);
  const gains = new Map<string, OneSidedPair[]>();
  for (const { a, b, games } of byPair.values())
    for (const [id, other] of [[a, b], [b, a]] as const) {
      const r = readOf(a, b, games, seen.get(`many ${id} ${other}`) ?? 0);
      if (r.winner.id === id && oneSided(r, manyBars(s))) gains.set(id, [...(gains.get(id) ?? []), r]);
    }
  const sum = (from: OneSidedPair[], of: (p: OneSidedPair) => number) => from.reduce((t, p) => t + of(p), 0);
  const many = [...gains.values()]
    .filter((from) => gainsFromMany(from.length, regulars.get(from[0]!.winner.id) ?? 0, s))
    .map((from): ManySided => ({ winner: from[0]!.winner, from: from.sort(furthest), games: sum(from, (p) => p.games), score: sum(from, (p) => p.score), expected: sum(from, (p) => p.expected), points: sum(from, (p) => p.points), lastAt: Math.max(...from.map((p) => p.lastAt)) }))
    .sort((x, y) => y.from.length - x.from.length || y.score - y.expected - (x.score - x.expected))
    .slice(0, s.shown);
  const people = [...pairs, ...many.flatMap((m) => m.from)].flatMap((p) => [p.winner, p.loser]);
  if (!people.length) return { pairs, many, cut };
  const names = new Map((await sql.all<Person>(`SELECT id, name FROM users WHERE id IN (SELECT value FROM json_each(?))`, JSON.stringify([...new Set(people.map((p) => p.id))]))).map((u) => [u.id, u.name]));
  for (const p of people) p.name = names.get(p.id) ?? null;
  return { pairs, many, cut };
}

/** The tab's two lists, as a look names them. */
export type LookedList = "pair" | "many";

/**
 * An admin has looked at a row of the tab, up to the last game it showed (`upTo`): a pair, or one account (`id`) that gains from many and the
 * others its row named. From then only later games between them count on that list; an account the row didn't name keeps all of its
 * games. Looks older than the tab's window go, since no game is that old. Not in fair play's log: a line there by an admin reads as a
 * decision on the account, and this is none. False: nothing was kept (an account that isn't there, or a row that can't be).
 */
export async function lookedAt(sql: Sql, list: LookedList, id: string, others: readonly string[], upTo: number, by: string, now: number, s: typeof FAIRPLAY.duel.pairs = FAIRPLAY.duel.pairs): Promise<boolean> {
  if (!Number.isSafeInteger(upTo) || upTo <= 0 || (list === "pair" && others.length !== 1)) return false;
  const there = (await sql.all<{ id: string }>("SELECT id FROM users WHERE id IN (SELECT value FROM json_each(?))", JSON.stringify([id, ...others]))).map((u) => u.id);
  const from = there.filter((o) => o !== id);
  if (!there.includes(id) || !from.length) return false;
  const rows = from.map((o) => (list === "pair" && o < id ? [o, id] : [id, o]));
  const batch: Stmt[] = [
    { sql: "DELETE FROM fairplay_looked WHERE at <= ?", params: [now - s.days * DAY] },
    {
      sql: `INSERT INTO fairplay_looked (list, a, b, at, by) SELECT ?, json_extract(value, '$[0]'), json_extract(value, '$[1]'), ?, ? FROM json_each(?) WHERE true
        ON CONFLICT (list, a, b) DO UPDATE SET at = MAX(at, excluded.at), by = excluded.by`,
      params: [list, Math.min(upTo, now), by, JSON.stringify(rows)],
    },
  ];
  await sql.batch(batch);
  return true;
}
