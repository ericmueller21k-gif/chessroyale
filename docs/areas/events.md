# Events: the Weekly Cup

Lane: the director (`hub` for the home card and the pop-up, `ranked` for seeds, `fairplay` for the prize hold). A free weekly tournament
(Eric, Dec 3): 7 rounds of Blitz 3+2, Swiss, never rated, every Saturday at 2:00 PM New York time (shown in each player's own time).
The top 8 win coins and 1st place also wins a secret chest. Design and the reasons: [docs/ideas/weekly-tournament.md](../ideas/weekly-tournament.md)
(Eric approved it Dec 3, 02:15 UTC); the legal call: [docs/decisions/2026-12-03-weekly-cup-legal.md](../decisions/2026-12-03-weekly-cup-legal.md);
the build's calls: [docs/decisions/2026-12-03-weekly-cup-build.md](../decisions/2026-12-03-weekly-cup-build.md); the review's fixes:
[docs/decisions/2026-12-03-weekly-cup-review-fixes.md](../decisions/2026-12-03-weekly-cup-review-fixes.md).

## How it works today

- **The week.** Each event is a row in D1 (`events`, id `wc-YYYY-MM-DD`, its New York date). The 15-minute cron makes this week's and
  next week's (`ensureEvents`), so there are always two ahead. Sign-up opens 6 hours after the previous Saturday's start
  (`signUpOpensAfterHours`), or earlier if an admin moved the event earlier. Check-in is the last 15 minutes (`checkInMinutes`), and
  signing up in those minutes checks you in too.
- **Who may enter** (`entryRefusal` in core, `refusalFor` on the server): a signed-in account (email or Google), at least 7 days old,
  with 10 rated 1 v 1 games, in the US or Canada (Cloudflare's country; elsewhere the page and standings show and Register is greyed
  with the line), and not sharing a device (fair play's devices, 30 days) with another entrant. At most 512 entrants. The cap and the
  device rule are inside the sign-up's INSERT, so two sign-ups at once can't both pass. Each refusal is a line from `WEEKLY_CUP_TEXT`,
  shown under the greyed button. **Fair play never refuses an entry** (the review's M5): a line only held accounts got would tell them
  they're held, so watch, review, pool and linked accounts play like anyone and their prizes go to a person; a banned account can't sign
  in.
- **The start.** The event's clock is a Durable Object, `EventRoom` (`event-do.ts`, binding `EVENTS`), woken by the cron in the last 30
  minutes and by itself after that. D1 is the truth and the clock only acts on it: every step reads the rows and writes with guards, so
  a restart or a second wake changes nothing (a wake that comes mid-step brings another step at once). At the start, fewer than 8
  checked in calls it off (`minEntrants`); otherwise it runs with 7 rounds (8 from 129 players, 9 from 257: `moreRoundsFrom`), never more
  than the field can play without a rematch.
- **Rounds.** Swiss pairing (FIDE's Dutch system, simplified, with backtracking: `pairRound` in `packages/core/src/weekly-cup.ts`): by
  points, then seed (the hidden 1 v 1 rating); never a rematch; colors balanced. In a field up to 16 a round is paired only if the
  rounds after it can still be paired too (the look-ahead: 8 players over 7 rounds is everyone meeting everyone). An odd player out gets a
  bye (1 point, once each; colors give way before a second bye). When players have left and no pairing without a rematch is left, the
  event ends there and keeps the rounds it played as its rounds. Each
  game is a 1 v 1 game object (`DuelGame`) in the event's mode: the control fixed at Blitz 3+2, no time-control vote, no abort, 30 s
  for each side's first move (a missed one loses the game: `no_first_move`), and draws can be offered only from move 30. A round pairs 1
  minute after its last game ends (`breakMs`). A player who loses by not moving is paused (not paired) until they tap I'm back; a
  player who withdraws scores 0 for every round left. Late sign-up stays open through round 3 (`lateJoinThrough`), checked in at once;
  a player who registered and missed check-in joins the same way (the page shows them Join now, greyed with the closed line once round 3
  begins). An account deleted mid-event is withdrawn.
  A game the clock hasn't heard from in 20 minutes is asked for its result (`gameCheckMs`); one with no answer in 2 hours is a double
  forfeit.
- **Event games are never rated.** They're kept in `ranked_1v1_games` with `event` set and no points, so every fair-play check reads
  them, and every rank reader skips them (`AND event IS NULL`). They earn XP and coins by the usual rules (a forfeit is too short for
  any). The end screen has no rank slot.
- **Standings** (`swissStandings`): points, then Buchholz Cut 1, Buchholz, Sonneborn-Berger, wins, and the direct encounter. An unplayed
  round counts as a virtual opponent with the player's own points. A player struck by an admin has their games scored as forfeit
  wins for their opponents.
- **Prizes.** 24,000 / 12,000 / 6,000 / 4,000 / 3,000 / 2,000 / 1,500 / 1,000 coins (`prizes`), earned coins. One paid place for each 4
  players checked in (`paidPer`), up to the table's length (an admin's table for the event counts, longer or shorter); 1st is always
  paid in full. Players tied on everything split the places' coins, rounded up. A place with no coins is no prize.
- **The hold before payouts.** When the event ends it moves to `checking` and each prize row is `held`. The cron asks fair play's deep
  check (tier 0) on each winner's games (`eventDeepCheck`). A prize is paid when they're read, unless a person must look: 1st place
  always; anyone fair play is watching, holding or has linked; anyone reported on one of their event games (by its code, case or not);
  games the deep check gave up on; or checks that took longer than 72 hours (`holdHours`). A prize whose payout fails goes to a person
  with the error, and the rest are still paid. The players just below the paid places, to 12th (`checkTop`), are checked too, in case a
  disqualification moves them up. The event is `done` when nothing is held or waiting for a person.
- **A disqualification after the payouts.** Each prize keeps what's paid of it (`paid_coins`). A player a disqualification moves up is
  held again for the difference (the new 1st for the chest too, under the one-per-account guard), through the checks and a person as
  any prize, and paid as its own ledger op (`event:<event>:<ledger id>:to<coins>`; the first payment is `event:<event>:<ledger id>`). A
  player moved down keeps what they were paid. **Not yet (a follow-up):** taking back a banned player's paid prize (the review's S6).
  It needs a take-back of earned coins only, the unopened chest or its ride, and a hook from fair play's ban; until then the struck
  player keeps what they were paid.
- **The secret chest.** 1st place wins one chest per account, ever (`event_chests`, keyed by account; a second win pays the coins only).
  It holds one ride drawn at random from the rides the winner doesn't own yet (any ride if they own them all), in its normal colors,
  never tradeable (`tradeable()` refuses the `weekly-chest` crate's items). Its contents stay hidden until it's opened from home's
  prize note (`Open the chest`). The ledger moves it in and out with the coins (`eventChestIn` / `eventChestOut`).
- **Home.** Boss Battle, Auto chess and Events side by side, a third wide each, the row the same height as before. The Events card's
  chip counts down to the next event (or says LIVE). Its pop-up has the quests overlay's look: the countdown to the millisecond (days,
  hours, minutes, seconds and ms; written straight into the page each frame), the 1st prize as a pile of gold and the secret chest,
  Enter (Sign up until Dec 3; or You're in, or Watch games while it runs) and View all payouts, which swaps the payout table into the
  same space so nothing moves. **It opens by itself once per event's week**: on a signed-in account's first home visit once sign-up is
  open, only for an account that can enter (the list's `refusal` is null; Dec 3) and unless you're already in; remembered per account
  on the device (`hunchess.events.seen`, account → event); never over the walkthrough, a search or another notice, and only as home's
  one pop-up of the visit after a first finished game (`first-games.ts`, [hub.md](hub.md); it waits for the next home visit). A computer's side menu has Events under Ladder.
- **The event's page** (`/events/<id>`): the start in your time and the countdown, Register / Unregister (it asks first), Check in, Join
  now (greyed with its line when you can't join), I'm back, Withdraw; the prizes; the rules in plain words, with a link to the
  Handbook's official Weekly Cup rules (`#weekly-cup-rules`: HunChess LLC, the tiebreaks in order, payment within 72 hours once checked,
  cancel or move, public results); who's in (the count only while `PLAYER_COUNTS.show` is on); live standings with your
  row pinned; every game with Watch; the podium at the end. A phone has tabs for standings and games. Past winners
  (`/events/past`) lists the last 10 events' top 3.
- **Your game.** When a round pairs, the app pulls you into your game wherever you are (unless you're in another match or Squads). The
  title reads "Weekly Cup · Round N · Board M". The end screen's first button is Back to the event.
- **The live window** on a computer's home features board 1 of the round being played while an event runs, and the final round's
  board 1 when it comes.
- **Kill switch:** `PAUSE_EVENTS` ("events" in `PAUSABLE`). Sign-up and the pop-up stop, and an event due to start is cancelled with
  the paused line. A running event finishes.
- **Admin** (`/admin/events`): this week's and next week's events, each with Cancel (with a line players read), Move (a new start),
  Set prizes (this event's table), Pause or Resume pairing and End early (no prizes); then the prizes waiting, each with Pay, Hold or
  Disqualify (which strikes the player and works the places and prizes out again), a top-up showing what's paid; then the last five
  weeks' paid prizes, each with Disqualify (a cheat found after the payout). Every action that changed something is written to
  `event_log`.

## Where the code is

| What | Where |
| --- | --- |
| Settings and lines | `packages/core/src/settings.ts` (`WEEKLY_CUP`, `WEEKLY_CUP_TEXT`) |
| Schedule, pairing, standings, prizes, eligibility, the chest's draw, the API's answer types | `packages/core/src/weekly-cup.ts` |
| A game's event mode (fixed control, no abort, first move, draw offers) | `packages/chess/src/duel/rules.ts` (`fixed`, `event`) |
| D1 tables | `packages/server/src/event-schema.ts` |
| Sign-up, rounds, results, standings, payouts, the chest, the page's reads | `packages/server/src/events.ts` |
| The event's clock | `packages/server/src/event-do.ts` (`EventRoom`) |
| The API and the admin page | `packages/server/src/events-api.ts` |
| The cron's part | `packages/server/src/events-cron.ts` |
| Event games in the game object | `packages/server/src/duel-room.ts`, `duel-do.ts` (`recordEvent`), `ranked.ts` (`recordEventGame`) |
| The prize hold's deep check | `packages/server/src/fairplay-duel.ts` (`eventDeepCheck`) |
| The app's list, countdown and pop-up rule | `packages/app/src/events.ts` |
| The card, pop-up, prize note, the event's page and Past winners | `packages/app/src/events/EventsUI.tsx`, `events.css` |
| The Handbook's section | `packages/app/src/handbook/content.ts` (`weeklyCup`) |

## Data stored

| Table | What | Kept |
| --- | --- | --- |
| `events` | Each week: start, status (scheduled, running, checking, done, called_off, cancelled), rounds, the round being played, an admin's prize table or note, paid places, checked-in count | For good (Past winners) |
| `event_entries` | Who signed up: name at sign-up, seed, sign-up and check-in times, paused, withdrawn, struck, final place | For good; on account deletion the row becomes "Deleted player" under a new id that names nobody (the standings stay whole) |
| `event_games` | Each board: players, the game's code and its `ranked_1v1_games` id, result, how it ended, forfeit | For good; on account deletion the player's id is replaced the same way |
| `event_payouts` | Each prize: place, coins, what's paid of them, chest, status (held, person, paid, void), why, who decided, when | For good; on account deletion the id is replaced the same way |
| `event_chests` | One per account: which event, when granted and opened, the ride | With the account (the ledger closes it on deletion) |
| `event_log` | Admin actions | For good (an account's id in it is replaced on deletion) |
| `ranked_1v1_games.event` | The event's id on its games (null for ranked games) | As the game row |

## Settings

`WEEKLY_CUP` in `packages/core/src/settings.ts`: the schedule (weekday, hour, minute, zone), control, rounds and `moreRoundsFrom`,
`signUpOpensAfterHours`, `checkInMinutes`, `lateJoinThrough`, `firstMoveSeconds`, `drawFromMove`, `breakMs`, `gameCheckMs`,
`minEntrants`, `maxEntrants`, eligibility (`minAccountDays`, `minRatedGames`, `deviceDays`, `countries`), `prizes`, `paidPer`,
`checkTop`, `holdHours`, `chestCrate`, and the app's polling (`pollLiveMs`, `pollIdleMs`).

## Tests

- `packages/core/test/weekly-cup.test.ts`: the schedule across daylight saving, rounds by turnout and the field, pairing (round 1, byes,
  floats; hundreds of random 8- to 12-player events over 7 rounds with no rematch or color break; never a rematch; colors before a second
  bye), standings and tiebreaks, struck players, paid places and ties (an admin's short table), a simulated event, eligibility, the
  chest's draw.
- `packages/chess/test/duel-rules.test.ts`: the event mode.
- `packages/server/test/events.test.ts`, `events-do.test.ts`: sign-up and each refusal (fair play none), one entry per device (two at
  once too), a missed check-in joining late, rounds and results (forfeits, double forfeits), the finish, payouts and the hold (reports,
  unread games, a failed row, an admin's short table), a disqualified winner before and after the others were paid, the admin page's paid
  list, one chest per account; the clock's steps (called off, cancelled while paused, rounds after the break, a late game asked, 8
  players meeting everyone once, an early end with no pairing left). `fairplay-duel-detection.test.ts`: a game the deep check gave up on
  is unread.
- `packages/server/test/duel-room.test.ts`: event games in the game object.
- `packages/app/test/events.test.ts`: the pop-up once a week (per account, per event, never for a guest, an entrant or a paused week).
- `e2e/events.spec.ts`: a small event on the real server (sign up, pulled into your game, a forfeit win, your point in the standings,
  home's card LIVE, the pop-up's payouts in the same space); Unregister asking first and a missed check-in's Join now; the home row; the
  pop-up opening by itself. Every other test's browser keeps the
  Cup out of its way (`hunchess.events.quiet`, set by e2e/helpers.ts: no pop-up by itself, no Cup board in the live window); a test of
  them sets `hunchess.events.test`. The spec's own event is cancelled after each test, pass or fail.

## Rules for this area

- D1 is the truth; the clock only acts on it. Every write that moves an event on is guarded in its statement (a round claimed by its
  `round_at`, a result written only once, a prize paid only while held), so two wakes or a restart never double anything.
- A prize is never paid before fair play has read the winner's games, and 1st place always waits for a person.
- Never a rematch: when none is left, the event ends. Fair play never refuses an entry; it holds the prize instead.
- Event games are never rated: any new reader of `ranked_1v1_games` that counts rank or rating must skip `event IS NOT NULL` rows.
- A pop-up that opens by itself needs its switch in `e2e/helpers.ts`, or it blocks every signed-in test's taps on home. The same for
  anything a live test event changes on other players' screens (the live window): e2e runs share one server.
