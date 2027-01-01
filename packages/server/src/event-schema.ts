/**
 * The Weekly Cup's tables (docs/areas/events.md; made with the rest of the schema in accounts.ts). D1 is the event's record: who's in,
 * every game and its result, the payouts and the winners' chests; the event's Durable Object (event-do.ts) is only its clock. Additive:
 * nothing older reads or writes these, and a database without them reads as no events yet.
 */
export const EVENT_SCHEMA = [
  // One row per week's event (`id` "wc-2026-12-05", core's cupId). `status`: scheduled (sign-up and check-in), running, checking (over,
  // prizes held for fair play's checks, then waiting for a person's sign-off), done (signed off), cancelled (an admin's, `note` the line
  // players read), called_off (too few checked in).
  // `rounds`: set as it starts (core's roundsFor); `round`: the round being played (0 before); `prizes`: an admin's prize table for this
  // event only (JSON list of coins), else WEEKLY_CUP.prizes; `paid`: the paid places (core's paidPlaces, from `checked_in`); `paused`: an
  // admin paused pairing between rounds.
  `CREATE TABLE IF NOT EXISTS events (
    id TEXT PRIMARY KEY,
    kind TEXT NOT NULL,
    starts_at INTEGER NOT NULL,
    status TEXT NOT NULL,
    rounds INTEGER,
    round INTEGER NOT NULL DEFAULT 0,
    round_at INTEGER,
    prizes TEXT,
    note TEXT,
    paid INTEGER,
    checked_in INTEGER,
    paused INTEGER NOT NULL DEFAULT 0,
    ended_at INTEGER,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS events_start ON events (starts_at)`,
  // Who's in (one row per account and event). `name` and `seed` (the 1 v 1 hidden rating) as they signed up;
  // `checked_in_at`: checked in (a late joiner as they join); `paused`: missed a game, not paired until they tap I'm back; `withdrawn_at`:
  // left the event (every round left counts 0); `struck`: disqualified by a person (fair play: left out of the standings, their games
  // forfeit wins for their opponents); `place`: their final place.
  `CREATE TABLE IF NOT EXISTS event_entries (
    event_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    name TEXT NOT NULL,
    seed REAL NOT NULL,
    registered_at INTEGER NOT NULL,
    checked_in_at INTEGER,
    paused INTEGER NOT NULL DEFAULT 0,
    withdrawn_at INTEGER,
    struck INTEGER NOT NULL DEFAULT 0,
    place INTEGER,
    PRIMARY KEY (event_id, user_id)
  )`,
  `CREATE INDEX IF NOT EXISTS event_entries_user ON event_entries (user_id, registered_at)`,
  // Every game (and bye: `black_id` NULL, `board` 0 and up past the last board) of every round. `code`: its 1 v 1 game object's code
  // while it's played; `game_id`: its row in ranked_1v1_games once recorded (fair play's checks read it there); `result` NULL while it's
  // played, "0-0" a double forfeit; `forfeit` 1: decided without a game (a first move that never came, a result a person set, a removed
  // player's game, or a board whose game never answered: `reason` no_show, admin or no_answer for those).
  `CREATE TABLE IF NOT EXISTS event_games (
    event_id TEXT NOT NULL,
    round INTEGER NOT NULL,
    board INTEGER NOT NULL,
    white_id TEXT NOT NULL,
    black_id TEXT,
    code TEXT,
    game_id TEXT,
    result TEXT,
    reason TEXT,
    forfeit INTEGER NOT NULL DEFAULT 0,
    started_at INTEGER NOT NULL,
    ended_at INTEGER,
    PRIMARY KEY (event_id, round, board)
  )`,
  `CREATE INDEX IF NOT EXISTS event_games_white ON event_games (white_id, event_id)`,
  `CREATE INDEX IF NOT EXISTS event_games_black ON event_games (black_id, event_id)`,
  // The prizes, one row per paid place's player. `coins`: the prize for their place; `paid_coins`: what was paid (the coins as signed off;
  // a paid prize is final). `status`: held (fair play's checks running), checked (waiting for a person's sign-off of the whole event; `why`
  // a note for them), paid, void (struck, or no longer in a paid place). `asked_at`: the deep check was first asked for their games (the
  // hold counts from it); `seen_at`: they closed its notice.
  `CREATE TABLE IF NOT EXISTS event_payouts (
    event_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    place INTEGER NOT NULL,
    coins INTEGER NOT NULL,
    paid_coins INTEGER NOT NULL DEFAULT 0,
    chest INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL,
    why TEXT,
    asked_at INTEGER,
    decided_by TEXT,
    decided_at INTEGER,
    paid_at INTEGER,
    seen_at INTEGER,
    PRIMARY KEY (event_id, user_id)
  )`,
  // The winner's secret chest: one per account, ever (the key). `opened_at`, `item_id`, `def`: opened, to this ride (an `items` row, crate
  // WEEKLY_CUP.chestCrate). A ledger balance while unopened (asset kind `event_chest`).
  `CREATE TABLE IF NOT EXISTS event_chests (
    user_id TEXT PRIMARY KEY,
    event_id TEXT NOT NULL,
    granted_at INTEGER NOT NULL,
    opened_at INTEGER,
    item_id TEXT,
    def TEXT
  )`,
  // Every admin action on an event (who, when, what), and the clock's line when its step failed twice in a row (`by` "clock").
  `CREATE TABLE IF NOT EXISTS event_log (
    at INTEGER NOT NULL,
    event_id TEXT NOT NULL,
    by TEXT NOT NULL,
    action TEXT NOT NULL,
    detail TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS event_log_event ON event_log (event_id, at)`,
];

/** Columns the Weekly Cup adds to older tables. */
export const EVENT_COLUMNS: { table: string; column: string; type: string; then?: string[] }[] = [
  // An event game in ranked_1v1_games (its event's id; NULL: a ranked game): kept there so every fair-play check of 1 v 1 games reads it,
  // and left out of everything that reads ranks (it moves none: docs/areas/events.md).
  { table: "ranked_1v1_games", column: "event", type: "TEXT" },
  // When the round being played starts (its games' clocks; core's roundStartAt, the Weekly Cup audit's issue 4): set with the round as
  // it's paired, shown on the page until then. `round_at` stays the pairing's own time (its claim).
  { table: "events", column: "round_starts_at", type: "INTEGER" },
  // When a person first signed the event off, kept when it waits for another sign-off (a player who moved up or was cleared). With it,
  // once: a prize left in the old `person` status (gone since the audit's fixes) waits for the sign-off like any checked prize, so it's
  // never skipped (N4).
  {
    table: "events",
    column: "signed_off_at",
    type: "INTEGER",
    then: ["UPDATE events SET signed_off_at = updated_at WHERE status = 'done'", "UPDATE event_payouts SET status = 'checked' WHERE status = 'person'"],
  },
  // A token every write the places and prizes are worked out from replaces (events.ts rework, payPrize, signOff, undoDisqualify): rework
  // writes only while it's the one it read, so two disqualifications at once never write over each other (the review's M1).
  { table: "events", column: "version", type: "TEXT" },
  // 1: the deep check hasn't read every one of the winner's event games, so the prize waits at the sign-off (events.ts WAITS_SQL) until it
  // has or a person pays it anyway. With it, once: the prizes checked before this whose note says so, and the other ones not signed off
  // yet go back to their checks, which ask for every game now.
  {
    table: "event_payouts",
    column: "unread",
    type: "INTEGER NOT NULL DEFAULT 0",
    then: [
      "UPDATE event_payouts SET unread = 1 WHERE status = 'checked' AND why IS NOT NULL AND why NOT LIKE 'The payout failed%'",
      "UPDATE event_payouts SET status = 'held', why = NULL, asked_at = NULL WHERE status = 'checked' AND unread = 0 AND event_id IN (SELECT id FROM events WHERE status = 'checking')",
    ],
  },
  // Whether the chest was in what's paid (as `paid_coins` for the coins): a player who moves up after being paid is owed the rest (events.ts
  // rework). With it, once: the prizes paid before this.
  { table: "event_payouts", column: "paid_chest", type: "INTEGER NOT NULL DEFAULT 0", then: ["UPDATE event_payouts SET paid_chest = chest WHERE paid_at IS NOT NULL"] },
];
