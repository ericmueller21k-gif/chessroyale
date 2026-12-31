/**
 * One-sided pairs in ranked 1 v 1, for the review page's pairs tab (Dec 31, 2026; anticheat pairs.ts, FAIRPLAY.duel.pairs;
 * reports/one-sided-pairs.md). Worked out from the stored games when the tab is opened: nothing is stored, no case is opened and no
 * account's level moves. Only a person looks at it.
 */
import { FAIRPLAY } from "@chessroyale/core";
import { oneSided, pairRead, type PairGame, type PairRead } from "@chessroyale/anticheat";
import type { Sql } from "./accounts.ts";

export interface OneSidedPair extends PairRead {
  winner: { id: string; name: string | null };
  loser: { id: string; name: string | null };
  /** The rank points the winner gained from the other in these games, losses taken off. */
  points: number;
  lastAt: number;
}

interface PairRow {
  a: string;
  b: string;
  white_id: string;
  result: string;
  pre: string;
  white_points: number | null;
  black_points: number | null;
  ended_at: number;
}

/** SQL: a rated game between two people (no Weekly Cup game, none past the pair's daily limit, no test ladder's), since ?1. */
const RATED = `ended_at > ?1 AND event IS NULL AND unrated IS NULL AND test_ladder IS NULL AND pre IS NOT NULL AND result != 'aborted'`;

const ratingOf = (pre: string, side: "w" | "b") => {
  const p = (JSON.parse(pre) as Partial<Record<"w" | "b", { r: number; rd: number }>>)[side];
  return p ? { rating: p.r, rd: p.rd } : null;
};

/**
 * The pairs of the last `days` with `minGames` rated games against each other and one side far above its expected score, the furthest
 * first. Residents and test accounts are left out (programs lose to nobody on purpose), and so is a deleted account's side.
 */
export async function oneSidedPairs(sql: Sql, now: number, s: typeof FAIRPLAY.duel.pairs = FAIRPLAY.duel.pairs): Promise<OneSidedPair[]> {
  const since = now - s.days * 86_400_000;
  const rows = await sql.all<PairRow>(
    `WITH pairs AS (
       SELECT MIN(white_id, black_id) AS a, MAX(white_id, black_id) AS b, COUNT(*) AS n,
         ABS(SUM(CASE result WHEN '1/2-1/2' THEN 0 WHEN '1-0' THEN 1 ELSE -1 END * CASE WHEN white_id < black_id THEN 1 ELSE -1 END)) AS lead
       FROM ranked_1v1_games WHERE ${RATED} GROUP BY 1, 2 HAVING n >= ?2 AND lead >= (2 * ?3 - 1) * n - 0.001 ORDER BY lead DESC LIMIT ?4
     ), people AS (
       SELECT a, b FROM pairs WHERE a IN (SELECT id FROM users WHERE resident IS NULL AND test IS NOT 1) AND b IN (SELECT id FROM users WHERE resident IS NULL AND test IS NOT 1)
     )
     SELECT p.a, p.b, g.white_id, g.result, g.pre, g.white_points, g.black_points, g.ended_at
     FROM people p JOIN ranked_1v1_games g ON g.white_id = p.a AND g.black_id = p.b WHERE ${RATED}
     UNION ALL
     SELECT p.a, p.b, g.white_id, g.result, g.pre, g.white_points, g.black_points, g.ended_at
     FROM people p JOIN ranked_1v1_games g ON g.white_id = p.b AND g.black_id = p.a WHERE ${RATED}`,
    since,
    s.minGames,
    s.minShare,
    s.read,
  );
  const pairs = new Map<string, { a: string; b: string; games: PairGame[]; pa: number; pb: number; lastAt: number }>();
  for (const r of rows) {
    const [mine, theirs] = r.white_id === r.a ? (["w", "b"] as const) : (["b", "w"] as const);
    const me = ratingOf(r.pre, mine);
    const opp = ratingOf(r.pre, theirs);
    if (!me || !opp) continue;
    const key = `${r.a} ${r.b}`;
    const p = pairs.get(key) ?? { a: r.a, b: r.b, games: [], pa: 0, pb: 0, lastAt: 0 };
    p.games.push({ me, opp, score: r.result === "1/2-1/2" ? 0.5 : (r.result === "1-0") === (mine === "w") ? 1 : 0 });
    p.pa += (mine === "w" ? r.white_points : r.black_points) ?? 0;
    p.pb += (mine === "w" ? r.black_points : r.white_points) ?? 0;
    p.lastAt = Math.max(p.lastAt, r.ended_at);
    pairs.set(key, p);
  }
  const found = [...pairs.values()]
    .map((p) => ({ ...p, read: pairRead(p.games) }))
    .filter((p) => oneSided(p.read, s))
    .sort((x, y) => Math.abs(y.read.z) - Math.abs(x.read.z))
    .slice(0, s.shown);
  if (!found.length) return [];
  const names = new Map((await sql.all<{ id: string; name: string | null }>(`SELECT id, name FROM users WHERE id IN (SELECT value FROM json_each(?))`, JSON.stringify(found.flatMap((p) => [p.a, p.b])))).map((u) => [u.id, u.name]));
  return found.map(({ a, b, read, pa, pb, lastAt }) => {
    const person = (id: string) => ({ id, name: names.get(id) ?? null });
    // (From the winner's side, whichever account it is.)
    return read.z > 0
      ? { ...read, winner: person(a), loser: person(b), points: pa, lastAt }
      : { games: read.games, score: read.games - read.score, expected: read.games - read.expected, z: -read.z, winner: person(b), loser: person(a), points: pb, lastAt };
  });
}
