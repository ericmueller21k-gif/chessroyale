/**
 * The judges' replay queue's table (judge-replays.ts; verify after, Dec 4). Its own file with nothing imported, as the other schemas
 * accounts.ts loads: judge-replays.ts itself imports fair play, which imports accounts.ts.
 */
export const JUDGE_REPLAYS_COLUMNS = [
  // (Jan 1: a check of kind `own`, what was found and the build it's run again on, as JSON; an audit or a lone answer: the numbers as sent.)
  { table: "judge_replays", column: "own", type: "TEXT" },
];

export const JUDGE_REPLAYS_SCHEMA = [
  // One row a check waiting for the residents' host; deleted at its verdict, or unreplayed after JUDGE_REPLAY.keepHours.
  `CREATE TABLE IF NOT EXISTS judge_replays (
    id TEXT PRIMARY KEY,
    kind TEXT NOT NULL,
    match TEXT NOT NULL,
    accounts TEXT NOT NULL,
    fen TEXT NOT NULL,
    moves TEXT NOT NULL,
    nodes INTEGER NOT NULL,
    job TEXT NOT NULL,
    board TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    taken_at INTEGER,
    own TEXT
  )`,
  "CREATE INDEX IF NOT EXISTS judge_replays_created ON judge_replays (created_at)",
];
