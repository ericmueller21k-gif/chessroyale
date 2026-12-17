/**
 * The Hidden Boss's measuring stick (Eric, Dec 13: "We should put somewhere in a database like the amount of challenges and record it
 * so that we can make adjustments. Like we should see the average ELO of the players challenging it, how far they get, who wins, and
 * then we can adjust it... It should have its separate sort of measuring stick like that"; docs/decisions/2026-12-14-recluse-stats.md,
 * docs/areas/bosses.md, "His measuring stick").
 *
 * One row a fight against him online (`recluse_fights`: his room's fight, and any other lobby battle he's in), written once as the
 * lobby reaches its results (lobby-do.ts, beside the results), keyed by the lobby's code and the fight's start so a retry writes
 * nothing twice; the people who fought him beside it, one row each with their account and their rating at the fight's start
 * (`recluse_fighters`, the account's data: account-data.ts). The admins' page (/admin/ops) adds them up in SQL by rating band, one
 * table for each strength setting in force, and lists the latest few; nothing a player sees.
 *
 * Its own file, importing core alone: accounts.ts loads its schema, and the lobby (pure, which the sim's scripts load without the Workers'
 * types) builds the row with it, so not even accounts.ts's types (its SQL is accounts.ts's Sql, structurally: FightSql).
 */
import { BOSS_POWERS, RECLUSE_CHILD, RECLUSE_ONLINE, RECLUSE_PHASE2, RECLUSE_STATS, childTop, maiaTopRating, type RecluseStrength } from "@chessroyale/core";

/** A statement for a batch (accounts.ts Stmt). */
export interface Stmt {
  sql: string;
  params: unknown[];
}
/** The SQL this file uses: accounts.ts Sql's reads and batch, structurally. */
export interface FightSql {
  first<T>(sql: string, ...params: unknown[]): Promise<T | null>;
  all<T>(sql: string, ...params: unknown[]): Promise<T[]>;
  batch(statements: readonly Stmt[]): Promise<void>;
}

export const RECLUSE_STATS_SCHEMA = [
  // One row a fight against the Hidden Boss online (recluse-stats.ts): when, where, the team's size and average rating at the start, his
  // strength settings in force, how far it got, and how it ended. Naming nobody: the people are in recluse_fighters.
  `CREATE TABLE IF NOT EXISTS recluse_fights (
    id TEXT PRIMARY KEY,
    at INTEGER NOT NULL,
    ended_at INTEGER NOT NULL,
    kind TEXT NOT NULL,
    test INTEGER NOT NULL,
    people INTEGER NOT NULL,
    bots INTEGER NOT NULL,
    rated INTEGER NOT NULL,
    avg_rating INTEGER,
    strength TEXT NOT NULL,
    child_beaten INTEGER,
    man_beaten INTEGER NOT NULL,
    boards_won INTEGER,
    hearts_lost INTEGER,
    outcome TEXT NOT NULL,
    how TEXT NOT NULL,
    detail TEXT NOT NULL
  )`,
  "CREATE INDEX IF NOT EXISTS recluse_fights_at ON recluse_fights (at)",
  // The people in each fight (one row each, with an account): their seat (their place in the fight's people at its start), account and
  // rating then. Deleting the account deletes its rows (account-data.ts).
  `CREATE TABLE IF NOT EXISTS recluse_fighters (
    fight TEXT NOT NULL,
    seat INTEGER NOT NULL,
    user_id TEXT NOT NULL,
    rating INTEGER,
    PRIMARY KEY (fight, seat)
  )`,
  "CREATE INDEX IF NOT EXISTS recluse_fighters_user ON recluse_fighters (user_id)",
];

/**
 * Where the fight was: his room's (the town, `PartyLobby.room`), a Battle Tower party's floor, a Boss Battle party's, another raid (an
 * admin's), or a 50 v 50's boss final (unreached since its rework, kept for the day it's back).
 */
export type FightKind = "room" | "tower" | "party" | "raid" | "final";
/** How it ended for the team: they beat him ("won"), he won ("lost"), a draw, or no result (his move never came: recluse1/2's none). */
export type FightOutcome = "won" | "lost" | "draw" | "none";
/**
 * How it ended: on the four boards ("boards"); else his form's end: a mate (either way; an admin's 🏆 too, a test fight), the bullet
 * clock ("time"), a draw by the rules ("draw"), the moves run out ("moves": bossMaxMoves, the engine's verdict
 * deciding it either way), nobody left to finish it ("left": phase 2 too, when everyone left and it was wrapped up), or no result ("none").
 */
export type FightEnd = "boards" | "mate" | "time" | "draw" | "moves" | "left" | "none";

/** His strength settings in force for a fight: the row's `strength` (JSON), and its table on the admins' page. */
export interface FightStrength {
  /** The child's Maia ramp (RECLUSE_CHILD: from `start`, `step` more every `everyPlies` moves on the board, up to `top`); null: no child form. */
  child: { start: number; step: number; everyPlies: number; top: number } | null;
  /** His adult form: Maia raw at `maia`, his moves asked at level `elo`; the bullet clock's bank and its increment (s). */
  man: { maia: number; elo: number; bulletBank: number; bulletIncrement: number };
  /** Phase 2 online: RECLUSE_ONLINE.strength and its nodes and window; each board's hearts, bank (s) and a slow move (s). */
  phase2: { preset: RecluseStrength; nodes: number; windowCp: number; hearts: number; bankSeconds: number; slowMoveSeconds: number };
}

/** His strength settings now (`elo`: his adult form's level in this battle, the runner's boss.elo; `child`: his fight starts as the child). */
export function fightStrength(elo: number, child: boolean): FightStrength {
  const p2 = RECLUSE_ONLINE.strengths[RECLUSE_ONLINE.strength];
  return {
    child: child ? { start: RECLUSE_CHILD.startRating, step: RECLUSE_CHILD.stepRating, everyPlies: RECLUSE_CHILD.everyPlies, top: childTop() } : null,
    man: { maia: maiaTopRating(), elo, bulletBank: BOSS_POWERS.bulletBankSeconds, bulletIncrement: BOSS_POWERS.bulletIncrementSeconds },
    phase2: { preset: RECLUSE_ONLINE.strength, nodes: p2.nodes, windowCp: p2.windowCp, hearts: RECLUSE_PHASE2.hearts, bankSeconds: RECLUSE_PHASE2.bankSeconds, slowMoveSeconds: RECLUSE_PHASE2.slowMoveSeconds },
  };
}

/** A person in the fight at its start: their player id in the lobby, their account (null: none) and their stored rating (null: none yet). */
export interface FightPerson {
  player: string;
  account: string | null;
  rating: number | null;
}

/**
 * Kept in the lobby's record from his fight's first intro (LobbyRecord.recluseFight): its start, the people then (in seat order), the
 * bots, his strength settings, and the moves on the board in his child form once it fell.
 */
export interface FightStart {
  at: number;
  people: FightPerson[];
  bots: number;
  strength: FightStrength;
  /** Moves on the board (both sides') in his child form, set as it fell; missing while it stands (or with no child form). */
  childPlies?: number;
  /** His bullet clock ran out (set as the match ends: the runner keeps it for that event only, never in what's stored). */
  timedOut?: true;
  /**
   * Phase 2's boards handed to a bot as their person left (lobby.ts leaveMatch): the bot's id → the person's player id, so a leaver's
   * board keeps their seat and its hearts count (the review of #1414, M1).
   */
  handed?: Record<string, string>;
}

/** A phase 2 board as the fight ended: who played it (a person's player id, or a bot's), its result, the hearts left and its moves. */
export interface FightBoardIn {
  player: string;
  result: { winner: "crowd" | "boss" | "draw"; how: string } | null;
  hearts: number;
  plies: number;
}

/** What the lobby knows as the fight ends (LobbyCore.recluseFight). */
export interface FightEndIn {
  /** The lobby's code: with the start, the row's id. */
  code: string;
  start: FightStart;
  endedAt: number;
  kind: FightKind;
  /** A test fight: a test switch made the lobby, an admin's 🏆 or ultimate trigger touched it, a practice seat, or the room filled by an admin's test bots. */
  test: boolean;
  /** The form phase 1 ended in (his adult form once phase 2 began), its result (null: none), the bullet clock ran out, the moves ran out. */
  form: "child" | "adult";
  result: "crowd" | "boss" | "draw" | null;
  timedOut: boolean;
  movesOut: boolean;
  /** Phase 1 ended with no result (his move never came: recluse1's `none`). */
  noResult: boolean;
  /** Everyone had left, and the match was wrapped up early (lobby.ts wrapUpIfEmpty). */
  left?: boolean;
  /** Moves on the board (both sides') in the form phase 1 ended in. */
  plies: number;
  /** Phase 2 (null: it never began): its boards, no result, and whether every board was won. */
  phase2: { boards: FightBoardIn[]; noResult: boolean; beaten: boolean } | null;
}

/**
 * A phase 2 board in the row's detail: the seat of the person who played it (null: a bot's; a person who left keeps their seat, a bot
 * playing their board on), its result for the team, how, hearts left, moves.
 */
export interface FightBoard {
  seat: number | null;
  result: "won" | "lost" | "draw" | null;
  how: string | null;
  hearts: number;
  plies: number;
}

/** One fight's row (recluse_fights) and its people's (recluse_fighters). */
export interface FightRow {
  id: string;
  at: number;
  endedAt: number;
  kind: FightKind;
  test: boolean;
  people: number;
  bots: number;
  /** The people with a rating, and their average (rounded; null: none). */
  rated: number;
  avgRating: number | null;
  /** FightStrength as JSON: the admins' page groups by it. */
  strength: string;
  /** 1: his child form fell; 0: it didn't; null: the fight had none. */
  childBeaten: 0 | 1 | null;
  manBeaten: 0 | 1;
  /** Phase 2's boards won (null: phase 2 never began) and the hearts its people lost (their boards only; bots' boards left out). */
  boardsWon: number | null;
  heartsLost: number | null;
  outcome: FightOutcome;
  how: FightEnd;
  /** JSON {child, man, boards}: the moves in each form (null: not met) and each phase 2 board (FightBoard), or null with no phase 2. */
  detail: string;
  fighters: { seat: number; account: string; rating: number | null }[];
}

/** The row for a fight as it ended (pure: the lobby hands it what it knows). */
export function fightRow(f: FightEndIn): FightRow {
  const { start } = f;
  const ratings = start.people.map((p) => p.rating).filter((r): r is number => typeof r === "number" && Number.isFinite(r));
  const seatOf = (player: string) => {
    const who = start.handed?.[player] ?? player;
    const i = start.people.findIndex((p) => p.player === who);
    return i >= 0 ? i : null;
  };
  const boards: FightBoard[] | null = f.phase2
    ? f.phase2.boards.map((b) => ({
        seat: seatOf(b.player),
        result: !b.result ? null : b.result.winner === "crowd" ? "won" : b.result.winner === "boss" ? "lost" : "draw",
        how: b.result?.how ?? null,
        hearts: b.hearts,
        plies: b.plies,
      }))
    : null;
  const hearts = start.strength.phase2.hearts;
  const [outcome, how]: [FightOutcome, FightEnd] = f.phase2
    ? f.phase2.noResult
      ? ["none", "none"]
      : [f.phase2.beaten ? "won" : "lost", f.left ? "left" : "boards"]
    : f.noResult
      ? ["none", "none"]
      : f.result === "crowd"
        ? // (His adult form beaten with no phase 2 to follow: a win. His child's fall that went no further: nobody left to finish it.)
          f.form === "adult"
          ? ["won", f.movesOut ? "moves" : "mate"]
          : ["lost", "left"]
        : f.result === "boss"
          ? ["lost", f.timedOut ? "time" : f.movesOut ? "moves" : "mate"]
          : f.result === "draw"
            ? ["draw", f.movesOut ? "moves" : "draw"]
            : ["lost", "left"];
  const childBeaten = start.strength.child === null ? null : start.childPlies !== undefined || f.form === "adult" || (f.form === "child" && f.result === "crowd") ? 1 : 0;
  const manBeaten = f.phase2 || (f.form === "adult" && f.result === "crowd") ? 1 : 0;
  const childPlies = f.form === "child" ? f.plies : (start.childPlies ?? null);
  return {
    id: `${f.code}:${start.at}`,
    at: start.at,
    endedAt: f.endedAt,
    kind: f.kind,
    test: f.test,
    people: start.people.length,
    bots: start.bots,
    rated: ratings.length,
    avgRating: ratings.length ? Math.round(ratings.reduce((a, b) => a + b, 0) / ratings.length) : null,
    strength: JSON.stringify(start.strength),
    childBeaten,
    manBeaten,
    boardsWon: boards ? boards.filter((b) => b.result === "won").length : null,
    heartsLost: boards ? boards.reduce((n, b) => n + (b.seat === null ? 0 : Math.max(0, hearts - b.hearts)), 0) : null,
    outcome,
    how,
    detail: JSON.stringify({ child: start.strength.child === null ? null : childPlies, man: f.form === "adult" ? f.plies : null, boards }),
    fighters: start.people.flatMap((p, seat) => (p.account ? [{ seat, account: p.account, rating: p.rating }] : [])),
  };
}

/**
 * The statements that write a fight (one batch: all or none). Keyed: the fight by its id, each person by the fight and their seat, so
 * a write tried again adds nothing. A person whose account is gone (deleted mid-fight) gets no row, as recordResult skips them.
 */
export function fightStatements(row: FightRow): Stmt[] {
  return [
    {
      sql: `INSERT OR IGNORE INTO recluse_fights (id, at, ended_at, kind, test, people, bots, rated, avg_rating, strength, child_beaten, man_beaten, boards_won, hearts_lost, outcome, how, detail)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [row.id, row.at, row.endedAt, row.kind, row.test ? 1 : 0, row.people, row.bots, row.rated, row.avgRating, row.strength, row.childBeaten, row.manBeaten, row.boardsWon, row.heartsLost, row.outcome, row.how, row.detail],
    },
    ...row.fighters.map((p) => ({
      // (Signed-in accounts only: a guest gets no row, and nothing of a guest's is ever carried to an account. Eric, Dec 14. The same test
      // as friends.ts SIGNED_IN, written out: importing it pulls the accounts module into the app's and e2e's typecheck.)
      sql: "INSERT OR IGNORE INTO recluse_fighters (fight, seat, user_id, rating) SELECT ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM users WHERE id = ? AND (email IS NOT NULL OR google_sub IS NOT NULL))",
      params: [row.id, p.seat, p.account, p.rating, p.account],
    })),
  ];
}

/** Writes a fight (fightStatements). */
export const writeFight = (sql: FightSql, row: FightRow): Promise<void> => sql.batch(fightStatements(row));

/** One group's sums from SQL: a strength setting's fights in one rating band (`band`: an index into the bands, -1 no rating). */
export interface FightSums {
  strength: string;
  band: number;
  fights: number;
  /** The people with a rating, and their ratings added up (each fight's average times its rated people). */
  rated: number;
  ratingSum: number;
  /** Fights that had his child form, and those where it fell. */
  childMet: number;
  childBeaten: number;
  manBeaten: number;
  /** Fights that reached phase 2; of them, those decided (not no result), those won, and the boards won and people's hearts lost in the decided ones. */
  phase2: number;
  phase2Decided: number;
  phase2Won: number;
  boardsWon: number;
  heartsLost: number;
  won: number;
  noResult: number;
  /** The group's latest fight's start: the newest setting's table first. */
  last: number;
}

/** The band index of `rating` (bands' lower edges, rising): 0 under the first edge; -1 no rating. As the SQL's CASE does. */
export function bandOf(rating: number | null, bands: readonly number[] = RECLUSE_STATS.bands): number {
  if (rating === null) return -1;
  const i = bands.findIndex((edge) => rating < edge);
  return i === -1 ? bands.length : i;
}

/** A band's name: "Under 1000", "1000 to 1199", …, "2000 and up", "No rating". */
export function bandName(band: number, bands: readonly number[] = RECLUSE_STATS.bands): string {
  if (band < 0) return "No rating";
  if (band === 0) return `Under ${bands[0]}`;
  if (band >= bands.length) return `${bands[bands.length - 1]} and up`;
  return `${bands[band - 1]} to ${bands[band]! - 1}`;
}

/**
 * The fights since `since` added up in SQL by strength setting and rating band (test fights left out): one read through the index on
 * `at`, its answer a few rows (settings × bands), whatever the table's size.
 */
export async function fightSums(sql: FightSql, since: number, bands: readonly number[] = RECLUSE_STATS.bands): Promise<FightSums[]> {
  const band = `CASE WHEN avg_rating IS NULL THEN -1 ${bands.map((_, i) => `WHEN avg_rating < ? THEN ${i}`).join(" ")} ELSE ${bands.length} END`;
  const decided = "boards_won IS NOT NULL AND outcome <> 'none'";
  return sql.all<FightSums>(
    `SELECT strength, ${band} AS band, COUNT(*) AS fights, SUM(rated) AS rated, SUM(COALESCE(avg_rating, 0) * rated) AS ratingSum,
       SUM(CASE WHEN child_beaten IS NULL THEN 0 ELSE 1 END) AS childMet, SUM(COALESCE(child_beaten, 0)) AS childBeaten, SUM(man_beaten) AS manBeaten,
       SUM(CASE WHEN boards_won IS NULL THEN 0 ELSE 1 END) AS phase2, SUM(CASE WHEN ${decided} THEN 1 ELSE 0 END) AS phase2Decided,
       SUM(CASE WHEN ${decided} AND outcome = 'won' THEN 1 ELSE 0 END) AS phase2Won, SUM(CASE WHEN ${decided} THEN boards_won ELSE 0 END) AS boardsWon,
       SUM(CASE WHEN ${decided} THEN COALESCE(hearts_lost, 0) ELSE 0 END) AS heartsLost,
       SUM(CASE WHEN outcome = 'won' THEN 1 ELSE 0 END) AS won, SUM(CASE WHEN outcome = 'none' THEN 1 ELSE 0 END) AS noResult, MAX(at) AS last
     FROM recluse_fights WHERE at >= ? AND test = 0 GROUP BY strength, band`,
    ...bands,
    since,
  );
}

/** A count and what it's out of (`of` 0: nothing to count, shown as a dash). */
export interface Rate {
  n: number;
  of: number;
}
/** A rate as a whole percent (null: out of nothing). */
export const pct = (r: Rate): number | null => (r.of > 0 ? Math.round((100 * r.n) / r.of) : null);

/** One line of the admins' table: a band (or "All"). */
export interface BandLine {
  name: string;
  fights: number;
  /** The average challenger's rating: each rated person once (null: nobody rated). */
  avgRating: number | null;
  childBeaten: Rate;
  manBeaten: Rate;
  /** Of the fights that reached phase 2 and were decided: those won. */
  phase2Won: Rate;
  /** Of the decided phase 2 fights: the boards won and people's hearts lost, on average a fight (null: none). */
  boardsWon: number | null;
  heartsLost: number | null;
  /** The team beat him (of every fight). */
  won: Rate;
  noResult: number;
}

/** One strength setting's table: its settings, a line a band with fights (rising), then "All". */
export interface StrengthTable {
  strength: FightStrength | null;
  /** The setting as stored (unreadable JSON: shown as is). */
  raw: string;
  last: number;
  bands: BandLine[];
  all: BandLine;
}

const sumsLine = (name: string, groups: readonly FightSums[]): BandLine => {
  const add = (k: keyof Omit<FightSums, "strength">) => groups.reduce((n, g) => n + (Number(g[k]) || 0), 0);
  const decided = add("phase2Decided");
  const rated = add("rated");
  const fights = add("fights");
  return {
    name,
    fights,
    avgRating: rated ? Math.round(add("ratingSum") / rated) : null,
    childBeaten: { n: add("childBeaten"), of: add("childMet") },
    manBeaten: { n: add("manBeaten"), of: fights },
    phase2Won: { n: add("phase2Won"), of: decided },
    boardsWon: decided ? Math.round((10 * add("boardsWon")) / decided) / 10 : null,
    heartsLost: decided ? Math.round((10 * add("heartsLost")) / decided) / 10 : null,
    won: { n: add("won"), of: fights },
    noResult: add("noResult"),
  };
};

/** The admins' tables from the SQL's sums (pure): one a strength setting, its latest fight's first; in each, its bands rising, then All. */
export function fightTables(sums: readonly FightSums[], bands: readonly number[] = RECLUSE_STATS.bands): StrengthTable[] {
  const by = new Map<string, FightSums[]>();
  for (const s of sums) by.set(s.strength, [...(by.get(s.strength) ?? []), s]);
  return [...by.entries()]
    .map(([raw, groups]) => {
      let strength: FightStrength | null = null;
      try {
        strength = JSON.parse(raw) as FightStrength;
      } catch {
        strength = null;
      }
      const order = (b: number) => (b < 0 ? Infinity : b);
      const lines = [...groups].sort((a, b) => order(a.band) - order(b.band)).map((g) => sumsLine(bandName(g.band, bands), [g]));
      return { strength, raw, last: Math.max(...groups.map((g) => Number(g.last) || 0)), bands: lines, all: sumsLine("All", groups) };
    })
    .sort((a, b) => b.last - a.last);
}

/** A strength setting in words, for its table's heading. */
export function strengthLabel(s: FightStrength | null, raw = ""): string {
  if (!s) return `Settings: ${raw}`;
  // (A row from an older shape of the settings: shown raw, never a broken page. The review of #1414, N2.)
  try {
    return strengthWords(s);
  } catch {
    return `Settings: ${raw}`;
  }
}

function strengthWords(s: FightStrength): string {
  const child = s.child ? `Child: Maia ${s.child.start}, +${s.child.step} every ${s.child.everyPlies} moves, up to ${s.child.top}` : "No child form";
  const man = `Man: Maia ${s.man.maia} (level ${s.man.elo}), bullet ${s.man.bulletBank} s + ${s.man.bulletIncrement} s`;
  const p2 = `Phase 2: ${s.phase2.preset} (${s.phase2.nodes.toLocaleString("en-US")} nodes, ${s.phase2.windowCp} cp), ${s.phase2.hearts} hearts, ${s.phase2.bankSeconds / 60} min, ${s.phase2.slowMoveSeconds} s a move`;
  return `${child} · ${man} · ${p2}`;
}

/** A fight as the admins' page lists it (the latest few). */
export interface FightListed {
  id: string;
  at: number;
  kind: FightKind;
  test: number;
  people: number;
  bots: number;
  avg_rating: number | null;
  child_beaten: number | null;
  man_beaten: number;
  boards_won: number | null;
  outcome: FightOutcome;
  how: FightEnd;
}

/** The admins' view of the fights since `days` days before `now`: the tables, the test fights left out, and the latest few (tests too). */
export interface FightsView {
  days: number;
  tables: StrengthTable[];
  tests: number;
  latest: FightListed[];
}

/** The page's `?fights=` days: a whole number from 1 to RECLUSE_STATS.maxDays, else RECLUSE_STATS.days. */
export function fightDays(asked: string | null): number {
  const n = Number(asked);
  return Number.isInteger(n) && n >= 1 && n <= RECLUSE_STATS.maxDays ? n : RECLUSE_STATS.days;
}

/** The admins' view: three reads at once, each through the index on `at` (the sums, the test fights' count, the latest few). */
export async function fightsView(sql: FightSql, now: number, days: number = RECLUSE_STATS.days): Promise<FightsView> {
  const since = now - days * 86_400_000;
  const [sums, tests, latest] = await Promise.all([
    fightSums(sql, since),
    sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM recluse_fights WHERE at >= ? AND test = 1", since),
    sql.all<FightListed>(
      "SELECT id, at, kind, test, people, bots, avg_rating, child_beaten, man_beaten, boards_won, outcome, how FROM recluse_fights WHERE at >= ? ORDER BY at DESC LIMIT ?",
      since,
      RECLUSE_STATS.latest,
    ),
  ]);
  return { days, tables: fightTables(sums), tests: tests?.n ?? 0, latest };
}

/**
 * The player's own fights for "Download my data" (account-data.ts): when, where, their rating at the start, and how far the fight got;
 * through the index on recluse_fighters' account.
 */
export function fightsDownload(sql: FightSql, userId: string): Promise<Record<string, unknown>[]> {
  return sql.all<Record<string, unknown>>(
    `SELECT f.at AS started_at, f.ended_at, f.kind, p.rating, f.people, f.bots, f.child_beaten, f.man_beaten, f.boards_won, f.outcome, f.how
     FROM recluse_fighters p JOIN recluse_fights f ON f.id = p.fight WHERE p.user_id = ? ORDER BY f.at`,
    userId,
  );
}


/** Deleting the account: its rows in the fights go (each fight's own row stays: its numbers, naming nobody). */
export const fightsErase = (userId: string): Stmt[] => [{ sql: "DELETE FROM recluse_fighters WHERE user_id = ?", params: [userId] }];
