# Events: the Weekly Cup

Lane: the director (`hub` for the home card and the pop-up, `ranked` for seeds, `fairplay` for the prize hold). A free weekly tournament
(Eric, Dec 3): 7 rounds of Blitz 3+2, Swiss, never rated, every Saturday at 2:00 PM New York time (shown in each player's own time).
The top 8 win coins and 1st place also wins a secret chest. Design and the reasons: [docs/ideas/weekly-tournament.md](../ideas/weekly-tournament.md)
(Eric approved it Dec 3, 02:15 UTC); the legal call: [docs/decisions/2026-12-03-weekly-cup-legal.md](../decisions/2026-12-03-weekly-cup-legal.md);
the build's calls: [docs/decisions/2026-12-03-weekly-cup-build.md](../decisions/2026-12-03-weekly-cup-build.md); the review's fixes:
[docs/decisions/2026-12-03-weekly-cup-review-fixes.md](../decisions/2026-12-03-weekly-cup-review-fixes.md); the audit's fixes (look, then pay):
[docs/decisions/2026-12-03-weekly-cup-audit-fixes.md](../decisions/2026-12-03-weekly-cup-audit-fixes.md) (its section 9: the review's fixes).

## How it works today

- **The week.** Each event is a row in D1 (`events`, id `wc-YYYY-MM-DD`, its New York date). The 15-minute cron makes this week's and
  next week's (`ensureEvents`), so there are always two ahead; no read ever writes. Sign-up opens 6 hours after the previous Saturday's start
  (`signUpOpensAfterHours`), or earlier if an admin moved the event earlier. Check-in is the last 15 minutes (`checkInMinutes`), and
  signing up in those minutes checks you in too.
- **Who may enter** (`entryRefusal` in core, `refusalFor` on the server): a signed-in account (email or Google), at least 7 days old,
  with 10 rated 1 v 1 games, in the US or Canada (Cloudflare's country; elsewhere the page and standings show and Register is greyed
  with the line), and not sharing a device (fair play's devices, 30 days) with another entrant. At most 512 entrants. The cap and the
  device rule are inside the sign-up's INSERT, so two sign-ups at once can't both pass. Each refusal is a line from `WEEKLY_CUP_TEXT`,
  shown under the greyed button. **Fair play never refuses an entry** (the review's M5): a line only held accounts got would tell them
  they're held, so watch, review, pool and linked accounts play like anyone, and the person signing the event off sees their case; a
  banned account can't sign in.
- **The start.** The event's clock is a Durable Object, `EventRoom` (`event-do.ts`, binding `EVENTS`), woken by the cron in the last 30
  minutes and by itself after that. D1 is the truth and the clock only acts on it: every step reads the rows and writes with guards, so
  a restart or a second wake changes nothing (a wake that comes mid-step brings another step at once). At the start, fewer than 8
  checked in calls it off (`minEntrants`); otherwise it runs with 7 rounds (8 from 129 players, 9 from 257: `moreRoundsFrom`), never more
  than the field can play without a rematch.
- **Rounds.** Swiss pairing (FIDE's Dutch system, simplified, with backtracking: `pairRound` in `packages/core/src/weekly-cup.ts`): by
  points, then seed (the hidden 1 v 1 rating); never a rematch; colors balanced. In a field up to 16 a round is paired only if the
  rounds after it can still be paired too (the look-ahead: 8 players over 7 rounds is everyone meeting everyone). The whole round's
  search has one budget (30 million player-looks, scaled to the field: at most about 0.2 s); past it, a fallback pairs the round (the
  first pairing in the Dutch order with no rematch, colors as the pairs' wishes allow), so a round can't freeze the clock. Boards go
  by the pair's points, at random among the same points (`boardOrder`), so board numbers never show the hidden ratings; the standings
  list a shared place by id for the same reason. An odd player out gets a
  bye (1 point, once each; colors give way before a second bye). When players have left and no pairing without a rematch is left, the
  event ends there and keeps the rounds it played as its rounds. Each
  game is a 1 v 1 game object (`DuelGame`) in the event's mode: the control fixed at Blitz 3+2, no time-control vote, no abort, 30 s
  for each side's first move (a missed one loses the game: `no_first_move`), and draws can be offered only from move 30. A round pairs 1
  minute after its last game ends (`breakMs`), and starts on the first whole minute at least 90 s later (`roundStartSeconds`, core's
  `roundStartAt`, kept as `events.round_starts_at`): its games show the versus moment until then, and the page and the game say "Round 3
  starts at 2:47 PM." A hidden tab asks every 60 s, so it finds the game in time. A test server (TEST_SWITCHES) starts rounds 2 s after
  pairing. A player who loses by not moving is paused (not paired) until they tap I'm back; a
  player who withdraws scores 0 for every round left. Late sign-up stays open through round 3 (`lateJoinThrough`), checked in at once;
  a player who registered and missed check-in joins the same way (the page shows them Join now, greyed with the closed line once round 3
  begins). An account deleted mid-event is withdrawn.
  A game the clock hasn't heard from in 20 minutes after its start is asked for its result (`gameCheckMs`). One with no answer, or only
  an error from its game object, gets one line in `event_log` (`BOARD_STUCK`), which the alerts page, and 2 hours on both players lose it
  (`no_answer`, decided without a game), neither paused. A person can set a board's result sooner, or remove a player (below).
  **A Cup game and a ranked game never clash:** the server refuses a ranked 1 v 1 search while you play in a running event (your game
  on, or rounds still to pair) and from your check-in to the start (until 15 minutes after it, if the event still hasn't started), on a
  search's first ask and each ask after it, dropping its ticket as a lockout does (`inCupPlay`, the line `WEEKLY_CUP_TEXT.inCup`), and the app never pulls you out of another 1 v 1 game
  still being played (`pullNow`): it pulls you in once that game is over, and cancels a ranked search as it does.
- **Event games are never rated.** They're kept in `ranked_1v1_games` with `event` set and no points, so every fair-play check reads
  them, and every rank reader skips them (`AND event IS NULL`). They earn XP and coins by the usual rules (a forfeit is too short for
  any). The end screen has no rank slot.
- **Standings** (`swissStandings`): points, then Buchholz Cut 1, Buchholz, Sonneborn-Berger, wins, and the direct encounter. An unplayed
  round counts as a virtual opponent with the player's own points. A player struck by an admin has their games scored as forfeit
  wins for their opponents.
- **Prizes.** 24,000 / 12,000 / 6,000 / 4,000 / 3,000 / 2,000 / 1,500 / 1,000 coins (`prizes`), earned coins. One paid place for each 4
  players checked in (`paidPer`), up to the table's length (an admin's table for the event counts, longer or shorter; once sign-up opens
  it can only go up: `prizeChangeRefusal`); 1st is always paid in full. Players level on every tiebreak are placed by their points in the games among them only when all of them
  met (Dec 6, the audit's item 11: inside the sort, a circle of wins went by the input's order); otherwise they share the place, split
  its places' coins, rounded up, and each player sharing 1st gets the secret chest. A
  place with no coins is no prize. **The floor:** a prize needs at least one finished game played over the board (not a bye, a forfeit or
  a result a person set) and more than 0 points; a paid place whose player doesn't meet it isn't paid, and nobody moves up into it.
- **Look, then pay** (the audit's first change). When the event ends it moves to `checking` and each prize row is `held`. The cron
  asks fair play's deep check (tier 0) on each winner's games (`eventDeepCheck`, `advancePayouts`; a locked player's are never scored, so they
  count as unread at once and hold up nobody else's prize); once they're read, or 72 hours after
  the prize was first asked for (`holdHours`), the prize is `checked`, and `unread` with a note when some games couldn't be read or the
  checks didn't finish. **The cron pays nothing.** A person signs the event off on `/admin/events` (`signOff`): every ready prize paid at
  once, each its own guarded ledger op (`event:<event>:<ledger id>`), and the event is `done` (`signed_off_at`) once none is left. Sign-off
  is greyed while any prize's checks run. **A prize waits** (`WAITS_SQL`, read again inside the payment's own statement) while its winner's
  case is in review, pooled or locked, or a game is `unread`: the others are paid without it, and it's ready when the case closes or the
  games are read. The silent pool holds it until an automatic release or a person's decision; a watch, the room record's too, holds nothing. **Pay this prize anyway** (`payWaiting`) pays it sooner; the log says who. The players' pages read Checking on every
  prize until the last is paid (`payoutShown`), so nobody can tell whose waits. **It pays what the person saw:** the card carries its prizes in a hidden field (`cardOf`), and a sign-off whose
  prizes changed since (a ban, the cron) pays nothing and says "The prizes changed since you opened the page. Look again." **A struck
  player is never paid:** every statement that pays or gives a prize refuses one, and a sign-off that finds a struck player's prize that
  isn't void works the places out again and asks for that look. The players
  just below the paid places, to 12th (`checkTop`), are asked too, so a disqualification that moves them up finds them read. An event
  waiting for sign-off gets one alert and a line in each morning digest (alerts.ts). "Needs you" (needs.ts) lists it too, as prizes waiting
  for fair play, with no due date, while every prize left waits.
- **Disqualify and Undo** (`disqualify`, `undoDisqualify`), from `/admin/events` or fair play's ban (setCase → `disqualifyBanned`, for
  an event running or not yet signed off). A struck player isn't paired again, leaves the standings, and their games count as forfeit
  wins for their opponents. Before the sign-off the places and prizes are worked out again (nothing is paid yet; a prize won again
  goes back through the checks once). That rework writes only while the event's `version` is the one it read, and reads again when
  another write landed first, so two disqualifications at once never undo each other. A strike and its undo bump the `version` in the
  same batch, so the finish (`finishEvent`) also writes nothing from a read a strike came after: the clock finishes it on its next step.
  Rework knows its writes went in by its own line in `event_log` (`rework`, its token). **Once prizes are paid** nothing is taken back: the struck
  player's goes void (never listed as a winner or Paid; the coins stay with them until the take-back follow-up), and **whoever moves up is
  owed the difference** in coins, and 1st's chest (`paid_coins`, `paid_chest`, `dueOf`). A person signs it off, after every other prize is
  settled; its op names what it brings them to (`event:<event>:<ledger id>:up:<coins>:<chest>`), so each is paid once. When the struck
  player was already paid, the card and the confirm name both players and the extra coins (`paidTwice`); whenever the event would pay more
  than its prizes, they give both totals. Undo puts the struck player's prize
  back; one cleared after the sign-off gets their place's prize through the checks and a sign-off of its own.
- **The secret chest.** 1st place wins one chest per account, ever (`event_chests`, keyed by account; a second win pays the coins only).
  It holds one ride drawn at random from the rides the winner doesn't own yet (any ride if they own them all), in its normal colors (never
  one of the five crate riders, which come only from a boss crate's rider tile: Eric, Dec 5; `cupChestRides`),
  never tradeable (`tradeable()` refuses the `weekly-chest` crate's items). Its contents stay hidden until it's opened from home's
  prize note (`Open the chest`); OK on a note whose chest is still shut only puts it away till the next home (Jan 2), as nothing else opens it. The ledger moves it in and out with the coins (`eventChestIn` / `eventChestOut`).
- **Home.** Boss Battle, Auto chess and Events side by side, a third wide each, the row the same height as before. The Events card's
  chip counts down to the next event (or says LIVE). Its pop-up has the quests overlay's look: the countdown to the second (days,
  hours, minutes and seconds; written straight into the page once a second), the 1st prize as a pile of gold and the secret chest,
  Enter (Sign up until Dec 3; or You're in, or Watch games while it runs) and View all payouts, which swaps the payout table into the
  same space so nothing moves. **It opens by itself once per event's week**: on a signed-in account's first home visit once sign-up is
  open, only for an account that can enter (the list's `refusal` is null; Dec 3) and unless you're already in; remembered per account
  on the device (`hunchess.events.seen`, account → the event and when it last opened by itself). Since Dec 17 ([decision](../decisions/2026-12-17-quests-pop-less.md)) it opens by itself at most once per
  `WEEKLY_CUP.popGapDays` (7), and never for an event you've opened, by itself or a tap; until you have, home's Events card shows a green dot on its corner (`unseenEvent`; not the computer's side menu, which would keep the Cup's poll running on every page). A tap counts as seen without starting the 7 days; never over the walkthrough, a search or another notice, and only as home's
  one pop-up of the visit after a first finished game (`first-games.ts`, [hub.md](hub.md); it waits for the next home visit). A computer's side menu has Events under Ladder (with no event coming, its page says so: `NoEvents`, Dec 22).
- **The event's page** (`/events/<id>`): the start in your time and the countdown, Register / Unregister (it asks first), Check in, Join
  now (greyed with its line when you can't join), I'm back, Withdraw; the prizes; the rules in plain words, with a link to the
  Handbook's official Weekly Cup rules (`#weekly-cup-rules`: HunChess LLC, the 8-player minimum and the early end, the tiebreaks in
  order, the prize floor, prizes that never go down once sign-up opens, payment after the checks and a person's review (no time a
  sign-off can't keep; the checks take up to 72 hours), disqualification, cancel or move (a running event too, with no prizes), public
  results); who's in (the count only while `PLAYER_COUNTS.show` is on); live standings with your
  row pinned; every game with Watch; the podium at the end. A phone has tabs for standings and games. A computer (from 860 px) has it on one
  screen with no scroll: the cup (trophy, name, big countdown, sign-up, then who's in or the standings and the games: tabs, side by side from
  1700 px), the prizes as coin piles by place, and the rules as a column against the chat, each box in its place in every state
  ([2026-12-14-cup-page-computer.md](../decisions/2026-12-14-cup-page-computer.md)). Past winners
  (`/events/past`) lists the last 10 events' top 3. Not loaded, each page says why with Try again and asks again by itself; an event that
  doesn't exist says so ("No such event.").
- **Your game.** When a round pairs, the app pulls you into your game wherever you are (unless you're in another match or Squads). The
  title reads "Weekly Cup · Round N · Board M". The end screen's first button is Back to the event. Pulled in from Auto chess, the
  Colosseum or a game you were watching, that page is left (a watched game's socket closed as you're pulled in), so Back to the event
  and Home land where they say (Dec 6, audit C, item 31: the Cup's pull-in and `goHome` in App.tsx).
- **The live window** on a computer's home features board 1 of the round being played while an event runs, and the final round's
  board 1 when it comes.
- **Kill switch:** `PAUSE_EVENTS` ("events" in `PAUSABLE`). Sign-up and the pop-up stop, and an event due to start is cancelled with
  the paused line. A running event finishes.
- **Admin** (`/admin/events`): **Waiting for sign-off**, a card per finished event with the field (registered, checked in, played at
  least one game over the board, withdrew, disqualified, paid places), the games (played over the board, forfeits and how many with
  neither player there, lost by both because the game never answered, set by a person, byes, and played games' length in plies: shortest, median, under 20), and each prize's player
  (checks and their note, fair play's case or link, reports in the event, account age and rated games, their games with plies, and
  devices shared with other paid places or entrants: fair play's devices; network addresses aren't kept, as the privacy page promises),
  Disqualify on each, Undo on each disqualified player, and Sign off and pay all. Each winner's Cup games are also read on their own (`cupReading`, beside `WEEKLY_CUP.honest`), marked when just under the bar. Their results from before the Cup only lift the two-game rule's bar, as in the live rule, so the card never says over it when the live rule wouldn't. In a reopened event, a paid prize's checks read "paid"
  with its date, and the pill counts only the prizes to pay. **This week and next:** Cancel (with a line players
  read), Move (a new start), Set prizes (this event's table; only up once sign-up opens), Pause or Resume pairing and End early (no
  prizes); while one runs, Set result (an open board: a win either way, a draw, or both lose; counted as decided without a game),
  Remove player (withdrawn, their game now lost by forfeit), Disqualify and Undo. **Signed off:** the last five weeks' paid prizes,
  each with Disqualify, and the disqualified with Undo. A refused action says why at the top of the page. Every action that changed
  something is written to `event_log` (with rework's line, and the clock's when its step fails twice in a row, which the alerts page).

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
| The alerts' lines (a failing clock, an event waiting for sign-off) | `packages/server/src/alerts.ts` |
| The ranked queue's refusal while you play in the Cup | `packages/server/src/index.ts` (`duelRoute`, `inCupPlay`) |
| Event games in the game object | `packages/server/src/duel-room.ts`, `duel-do.ts` (`recordEvent`), `ranked.ts` (`recordEventGame`) |
| The prize hold's deep check | `packages/server/src/fairplay-duel.ts` (`eventDeepCheck`) |
| The app's list, countdown and pop-up rule | `packages/app/src/events.ts` |
| The card, pop-up, prize note, the event's page and Past winners | `packages/app/src/events/EventsUI.tsx`, `events.css` |
| The Handbook's section | `packages/app/src/handbook/content.ts` (`weeklyCup`) |

## Data stored

| Table | What | Kept |
| --- | --- | --- |
| `events` | Each week: start, status (scheduled, running, checking: over and waiting for its checks and sign-off, done: signed off, called_off, cancelled), rounds, the round being played and when it starts (`round_starts_at`), an admin's prize table or note, paid places, checked-in count, the first sign-off (`signed_off_at`), and `version` (a token the finish's and rework's guards read; a strike, its undo, rework, the finish, the sign-off and a reopening change it) | For good (Past winners) |
| `event_entries` | Who signed up: name at sign-up, seed, sign-up and check-in times, paused, withdrawn, struck, final place | For good; on account deletion the row becomes "Deleted player" under a new id that names nobody (the standings stay whole) |
| `event_games` | Each board: players, the game's code and its `ranked_1v1_games` id, result, how it ended, forfeit | For good; on account deletion the player's id is replaced the same way |
| `event_payouts` | Each prize: place, coins, what's paid of them, chest, status (held: checks running, checked: waiting for sign-off, paid, void), the checks' note, whether games are unread (`unread`), whether the chest was paid (`paid_chest`), who signed off, when | For good; on account deletion the id is replaced the same way |
| `event_chests` | One per account: which event, when granted and opened, the ride | With the account (the ledger closes it on deletion) |
| `event_log` | Admin actions, rework's line (its token), and the clock's lines: its step failed twice in a row, or a board's game didn't answer | For good (an account's id in it is replaced on deletion) |
| `ranked_1v1_games.event` | The event's id on its games (null for ranked games) | As the game row |

## Settings

`WEEKLY_CUP` in `packages/core/src/settings.ts`: the schedule (weekday, hour, minute, zone), control, rounds and `moreRoundsFrom`,
`signUpOpensAfterHours`, `checkInMinutes`, `lateJoinThrough`, `firstMoveSeconds`, `drawFromMove`, `breakMs`, `gameCheckMs`, `roundStartSeconds`,
`minEntrants`, `maxEntrants`, eligibility (`minAccountDays`, `minRatedGames`, `deviceDays`, `countries`), `prizes`, `paidPer`,
`checkTop`, `holdHours`, `honest`, `chestCrate`, and the app's polling (`pollLiveMs`, `pollIdleMs`). From 16 s before a start (`startsNow`) everyone asks every `pollLiveMs`, and
  the server keeps its list 3 s and not 20, so the countdown's 0:00 turns into round 1 within seconds.

## Tests

- `packages/core/test/weekly-cup.test.ts`: the schedule across daylight saving, rounds by turnout and the field, a round's start on a
  whole minute, pairing (round 1, byes, floats; hundreds of random 8- to 12-player events over 7 rounds with no rematch or color break;
  never a rematch; colors before a second bye; the review's 511-player probe with a tenth leaving each round, every round paired well
  inside 2 s; the fallback past the budget), standings and tiebreaks (a shared place by id, never seed), struck players, paid places and
  ties (an admin's short table), a simulated event, eligibility, the chest's draw.
- `packages/chess/test/duel-rules.test.ts`: the event mode.
- `packages/server/test/events.test.ts`, `events-do.test.ts`: sign-up and each refusal (fair play none), one entry per device (two at
  once too), a missed check-in joining late, rounds and results (forfeits, double forfeits), the finish; look, then pay (the checks pay
  nothing, the sign-off pays every place once, two sign-offs at once), the review's three probes (accounts that never played aren't
  paid; a disqualified paid winner never shown; a ban disqualifies), the prize floor, disqualify and undo before and after the sign-off,
  a ban while it runs, the prize table only going up, the checks' notes, the sign-off page's facts and the admin page (its hidden field),
  a person's board result and removal, the ranked refusal (`inCupPlay`, check-in minutes too), the boards' order, the list's reads (no
  writes; at most 4 for an entrant), one chest per account; the second review's probes (a disqualification during a sign-off and during
  a payment, two at once, a ban between the page and the tap, the after-sign-off rule while a cleared player waits, the hold from the
  first ask, a Cup win needing a prize); the delta review's probes (a ban during the finish, a check that throws, rework's own line, a ban
  past an event that throws, the card's paid rows); the clock's steps (a finish a disqualification interrupted, called off, cancelled
  while paused, rounds after the break starting on their minute, a late game asked, a game object that only errors: logged once, both lose, neither paused, 8 players meeting everyone once, an
  early end with no pairing left).
  `alerts.test.ts`: the failing clock's page, a board not answering, the sign-off note and the digest's line. `fairplay-duel-detection.test.ts`: a game the deep
  check gave up on is unread; a winner's Cup games read alone. Waiting prizes: `events.test.ts`, its last seven.
- `packages/server/test/duel-room.test.ts`: event games in the game object (the versus moment until the round's start).
- `packages/app/test/events.test.ts`: the pop-up once a week (per account, per event, never for a guest, an entrant or a paused week;
  at most every 7 days, a tap marking it seen);
  the pull never out of another game being played; the round's start line. `handbook.test.ts`: the official rules' claims.
- `e2e/events.spec.ts`: a small event on the real server (sign up, pulled into your game, a forfeit win, your point in the standings,
  home's card LIVE, the pop-up's payouts in the same space); Unregister asking first and a missed check-in's Join now; the home row; the
  pop-up opening by itself (this week's rows made by the test, as the cron would). Every other test's browser keeps the
  Cup out of its way (`hunchess.events.quiet`, set by e2e/helpers.ts: no pop-up by itself, no Cup board in the live window); a test of
  them sets `hunchess.events.test`. The spec's own event is cancelled after each test, pass or fail.
  A test's write through `POST /api/e2e/sql` drops the server's kept copies of the list and pages (`forgetKept`, events-api.ts), so a
  row it makes shows on the next read, never up to 20 s later (Dec 5: events.spec:177 failed on a server whose list was read just before).

## Rules for this area

- D1 is the truth; the clock only acts on it. Every write that moves an event on is guarded in its statement (a round claimed by its
  `round_at`, a result written only once, a prize paid only while held), so two wakes or a restart never double anything.
- Nothing is paid before a person signs the event off, and the sign-off waits for fair play's checks of every prize (or their 72
  hours). A winner with an open case is paid only by a press of their own. The sign-off pays only the prizes on the card the person read. A paid prize is never taken back, and only a
  player who moves up is paid more. A prize needs a game played over the board
  and more than 0 points.
- Never pay a struck player: the condition is inside every statement that pays or gives a prize, never only in the code that reads first.
  Anything worked out from a read and written later is guarded on what it read (the finish's and rework's `version`).
- A read never writes (the cron makes the weeks), and the list stays a few reads: every entrant asks every 4 seconds while it runs.
- Never a rematch: when none is left, the event ends. A round's pairing is bounded (one budget, then the fallback). Fair play never
  refuses an entry; a person looks before any prize is paid, and a ban disqualifies from an open event.
- A Cup game never ends another game, and a ranked game never ends a Cup game.
- Event games are never rated: any new reader of `ranked_1v1_games` that counts rank or rating must skip `event IS NOT NULL` rows.
- A pop-up that opens by itself needs its switch in `e2e/helpers.ts`, or it blocks every signed-in test's taps on home. The same for
  anything a live test event changes on other players' screens (the live window): e2e runs share one server.
