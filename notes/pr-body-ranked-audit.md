## The ranked audit's fixes

**Lane: full** (ratings, ranks, fair play, stored data: a new column). **Label: `full-e2e`.** Branch `claude/ranked-audit-fixes`, from main
at `1327cd4`.

The ranked review (`review.md` and `probes/` on branch `review/fable-ranked`) found five gaping issues and six promises the code didn't
keep. This PR fixes issues 1 to 5 and section 2's promises in the brief's order, one commit each. Every probe is now a real test that
passes (`packages/server/test/ranked-audit.test.ts`, and probe 3 in `duel-queue.test.ts`); where I part from a probe is below. Each call has
its own note in `docs/decisions/2026-12-03-*.md`; `ranked.md`, `matchmaking.md`, `fairplay.md`, `accounts.md` and `town-square.md` follow.

1. **No hold for a player in review** (`2026-12-03-ranked-no-hold.md`). `recordDuel` rates them like anyone: their games, dodges and leaves
   move both ranks. `LEFT_OUT` keeps them off the ladder while the case is open, a person's ban still repays their victims, and a cleared
   player keeps their games. A cheating report counts toward a review only from an account that shared a match with the player (a 1 v 1
   game, or a result of the same lobby within `RANK_PROTECTION.crowdMatchMs`); a stranger's is kept and opens a watch. 1 v 1 games count
   toward "new". Every new ranked account starts at 1500, never `users.rating` (which seeded a rowless account up to 2400). The probe: 50
   thrown games now reach ladder 2276-2330 (before 2868, past the top tiers' floor).
2. **No free dodge after seeing the opponent** (`2026-12-03-ranked-free-dodge.md`). A game is a town game only once the hub has seated it
   (`DuelGame.townSeated`; `town=1` is the app's hint). A game's own players can't watch it. The queue's Cancel by a player told of the
   game (the code, or the town seating them) is their dodge, as a no-show is. I picked this over "watchers learn nothing before both
   connect": the town shows the seated pair to everyone there, so hiding the watcher's view alone closes nothing.
3. **Farming between accounts** (`2026-12-03-ranked-farming.md`). `RANKED_1V1.pair`: past 3 rated games against each other in 24 hours
   the pair's games are unranked (kept for fair play: `ranked_1v1_games.unrated`), and neither gains more than 40 RP from the other in
   that window. `newAccounts.winShare` 0.5: an established player's win over an account with fewer than 10 games gains half. Numbers from
   `packages/sim/scripts/farm-estimate.ts` (400 games, a Paragon V player winning all):

   | Feeder | Before | After |
   | --- | --- | --- |
   | One 2400 account throwing | Radiant II (2695) | Paragon IV (1345; 9 games rated) |
   | Throwaways, 10 games each | Sublime I (2368) | Illustrious II (1842) |
   | Throwaways, 4 games each | Radiant IV (2505) | Sublime II (2310) |
   | Throwaways, 1 game each | Radiant III (2589) | Radiant IV (2519) |

   One-game throwaways barely slow: the ladder follows the hidden rating, which climbs against accounts that always lose. Each needs its
   own signed-in account and browser, and a busy queue pairs new accounts with new accounts first. A collusion signal in fair play is the
   next lever if it shows up.
4. **One game at a time** (`2026-12-03-ranked-one-game.md`). The queue remembers each account's latest game; a first ask while it's open
   (another tab or device) is refused: 409, "You're already in a 1 v 1 game. Finish it before you start another one."
5. **A game's socket** (`2026-12-03-duel-socket-hello.md`). The rate and size cap is the online audit's shared limiter (#1194 already
   wires `DuelGame`; reused, not copied). Added here: a hello again on the same socket is answered to that socket alone from the room,
   with no D1 read, no storage write and nothing sent to the other player.
6. **Promises** (`2026-12-03-ranked-promises.md`). Residents never move a person's rank: a resident's game with a player outside the engine
   pool is unranked for both, and residents are off the ladder and the top tiers' counts (a pooled player's game with one counts as
   played, so the silent pool stays silent). Rank Protection's line says points come back from a player later banned. The area page says
   the device rule is a browser's cookie. A delayed ticket's wait counts from when its delay ends. The Handbook says Season 1 has no end
   date and ranks don't fade. "Both are ranked" is #1194's.
7. **The nightly ladder check isn't built** (`2026-12-03-ladder-check-skipped.md`): with no stored placement ladder, dodge marks deleted
   after `LEAVES.keepDays` and the pool's release rewinding to a snapshot, it can't be right in about 100 lines. It needs one record of
   every ladder move first (the audit's "six writers").

**Where I part from the probes:** probe 1 asserted the held account's row stays untouched (the old behavior) and two strangers put it in
review; the test now asserts the opposite of both, and spaces its 50 games a day apart so the pair limit doesn't mask the hold. Probe 3
asked `QueueCore` alone to refuse, but only the game knows it's over, so it's a matchmaker test.

**Merging with #1194:** both change `recordDuel`'s "recorded before" branch and `ranked-store.test.ts`. Resolve by taking #1194's replay
(points from the row) with `isHeld` gone: `if (unranked) return { change: null, coins: 0, unranked: true, ...conduct };` in its place.

### What players see

- **1 v 1 result card:** "Unranked game" for a 4th game against the same person within 24 hours, and for a game against a resident.
- **Rank points:** at most 40 RP from one person a day; a win over an account with fewer than 10 games earns half (losses to one already
  cost half). New accounts place from 1500.
- **Leaving:** Cancel pressed after the game reached you (its code, or the town seating you) is a dodge: "Left before it started: −5 RP".
- **A second tab or device:** "You're already in a 1 v 1 game. Finish it before you start another one."
- **Watching your own town game:** refused, "You're playing in this game."
- **A player in review** sees their rank move as anyone's.
- **Handbook, 1 v 1:** "Rank you can win from one person is limited. Only your first 3 games a day against the same person are ranked, and
  together they can't earn you more than 40 RP. Once you've played 10 ranked games, a game against an account with fewer moves your rank
  half as much, win or lose." and "This is Season 1. It has no end date yet, and your rank stays where it is while you're away."
- **Rank Protection (Handbook and the Ranks pop-up):** "If you lose rank points to a player who is later banned for cheating, you get every
  point back." (was "If you lose rating to a player we later confirm was cheating, you get every point back.")

### Checks changed (old → new)

None guards a rule in `docs/rules/eric.md`.
- `ranked-store.test.ts`: "a player fair play holds (in review) keeps their rank as it is and earns nothing" → "a player in review plays
  like anyone: both ranks move, and a cleared player keeps the games"; "a new player's hidden rating starts at their account's rating from
  other modes" → "every new player's hidden rating starts at the same seed"; "a player fair play holds keeps their rank: the mark, no fee"
  → "a player in review pays a dodge like anyone"; the streak's and the points' held checks removed; "five placements", "the peak", "the
  streak" and "the last 20" space their same-pair games a day (or 9 hours) apart, checks unchanged.
- `duel-room.test.ts`: "the queue's Cancel the moment it was paired (never connected to it)" no longer marks the code delivered; new: after
  the code was delivered, it's their dodge.
- `duel-queue.test.ts`: "the game is made with the town's flag" → made plain, the town's seating makes it a town game; the delayed queue's
  pair order ["a", "d"] → ["d", "a"] (its wait counts from the delay's end); the S4 Cancel test's name.
- `duel-do.test.ts`: the town helper seats through `townSeated`.
- `fairplay.test.ts`, `test-accounts.test.ts`: reporters share a game with the player first; "a new account" counts 1 v 1 games.
- `ladder.test.ts`: residents left out (was "residents and the rest stay"); `residents.test.ts`: off 1 v 1's top places.
- `rank-protection.test.ts`: the five placement games a day apart, checks unchanged. `account-data.test.ts`: `unrated` pinned.
- `fairplay-duel-detection.test.ts`: the pair limit lifted for that file (its games are dozens between two accounts within minutes).
- Added: core's farming block, `ranked-audit.test.ts`, one game at a time, own players can't watch, the town's word, the repeat hello, the
  Handbook's new lines.

### Tests

Locally: the typecheck; core, server and Handbook unit tests (all pass); e2e on the phone project: `ranked-1v1.spec.ts` and
`town-ranked.spec.ts` (13 passed, 1 skipped), and `fairplay.spec.ts`'s silent pool and Rank Protection tests (2 passed). The full suite
runs on CI with `full-e2e`.

### For Eric

- **Your playtests against residents are now unranked** ("Unranked game", nothing moves): ranked progression needs a second person. The
  residents design said your ratings would move; this brief reverses it. Say if you'd rather keep resident games rated before launch.
- **Season end and inactivity decay** are your design call: today a top-100 place is kept by never playing again.
- **Rank Protection's line** changed from the one you approved on Dec 2, to say what's true; reword it if you like.
- **The numbers:** 3 rated games and 40 RP a day between the same two people, half points from new accounts.

### Review fixes (Dec 3, the independent review's findings; head `993aa32`)

This section supersedes item 6's residents sentence and the first "For Eric" line above.

- **M1 (the director's call: the review's option 1;** `2026-12-03-residents-rated.md`). `residentMeetsPerson` is gone: a resident's game is
  rated for everyone, as the residents design said, so neither a result card nor a resident's profile tells a resident from a person or
  lists the silent pool. Residents stay off the ladder and the top tiers' counts (`LEFT_OUT`). The Handbook's 1 v 1 section and the terms
  say "The ranked 1 v 1 queue includes computer practice players we run, and they can move your rank like any opponent." ("computer" is
  added to the brief's words, so nobody reads them as staff.) The terms' "don't play with bots or scripts" is now "don't use bots or
  scripts to play". The area page's rule says the same. The probe `resident-profile` is a test that a resident's profile shows everyone
  it played, mixed.
- **S1** (`2026-12-03-ranked-review-fixes.md`). Each account's open game is also in the matchmaker's storage (`playing:<uid>`), written
  before anyone hears the code, deleted once an ask finds the game over or it's three hours old. Where I differ from the brief: the keys
  are read once as the object starts, not on each miss, because an await before the line made a second player miss a running batch
  (eight queue tests broke on it). Tests: the eviction probe (a new instance over the same storage refuses the second device), every phase
  before the end (waiting, versus, the vote, the overlay), and the old key's sweep.
- **S2.** `townSeated(told)`: only the players who searched from the town count as told; a home player still on "Finding opponent…" cancels
  for free. The review's remaining gap (a second account in that town plus a client that stops asking) is left, as it advised.
- **S3.** A `townSeated` that throws frees the table, as one that answers no does. One test covers both branches.
- **S4.** The socket's hello flag is set before the first hello's D1 reads and read again just before the check: a burst of 20 hellos costs
  one hello's reads and write (tested). The area page and the hello decision say the per-socket rate and size limits arrive with #1194,
  which merges first.
- **S5** (`2026-12-03-new-accounts-cap.md`). `newAccounts.pointsPerDay` = 80 (one division): an established player gains at most 80 RP in
  24 hours from all new accounts together (core `newCapped`; server `newToday` reads each game's `pre`). `farm-estimate.ts`, 400 wins over
  2.8 days:

  | Feeder | Before the PR | The PR | With the cap (80) |
  | --- | --- | --- | --- |
  | Throwaways, 1 game each | Radiant III (2589) | Radiant IV (2519) | Paragon II (1465) |
  | Throwaways, 4 games each | Radiant IV (2505) | Sublime II (2310) | Paragon II (1465) |
  | Throwaways, 10 games each | Sublime I (2368) | Illustrious II (1842) | Paragon II (1465) |
  | One 2400 account throwing | Radiant II (2695) | Paragon IV (1345) | Paragon IV (1345) |

  40 gives Paragon IV (1345); 120 Paragon I (1585); 160 Illustrious IV (1705). An honest player's win over a new account is about 10 RP,
  so 80 binds after about eight such wins a day, mostly in launch weeks. **Finding 3 is bounded at 80 RP a day, not closed** (corrected by
  the delta review's S1, below). What's left: the farmer's
  hidden rating still climbs (2269 after 400 one-game throwaways), but 50 even games against real 1500s bring it back to 1824 and the
  ladder to Gold II (1084), so it buys no lasting rank; and a new account's 5 placement wins over fresh accounts still place it at
  Illustrious II (1900), since placements move no points.
- **S6.** The probe `unrated-owed` is a test, and so is each other survivor: the pool's undo, the profile's filter, `pairToday`'s end
  bound, the retry's answer, the phases (S1) and the town's false branch (S3). Each fails under the review's mutation (checked).
- **Nits.** 1: a retry answers from the row's `unrated`. 2: `SHARED_MATCH` reads a range, so it can use the index. 3: the area page says a
  dodge's fee stands in an unranked game and a leave's doesn't. 4: xp.ts's comment says review now only holds back play coins (the
  behavior is unchanged). 5: the area page says an unranked game still pays XP and play coins.

**What players see (new):** the 1 v 1 Handbook says "normal chess against one opponent" and that the queue includes computer practice
players we run; a new bullet, "New accounts move your rank less", adds "Wins over such accounts can earn you at most 80 RP a day"; the
terms add the practice players' line and reword the bots line. A resident's game ends rated, as before the PR. A home player's Cancel
during a town seating is free again.

**Checks changed (old → new):**
- `ranked-audit.test.ts`: "a resident never moves a person's rank: unranked for both" → "a resident's game is rated for everyone"; added
  the resident's profile, the profile's filter, the home player's Cancel at a town seating, the new accounts' cap and the S6 block.
- `duel-do.test.ts`: "townSeated makes it one and both players told of it" → "its town searchers told of it (S2)"; the hello test adds a
  burst.
- `duel-queue.test.ts`: the town seating test also checks who's told; added the eviction, phases, sweep and table-freeing tests. The storage
  mocks in it, `matchmaker.test.ts`, `crowd-party.test.ts` and `squads-queue.test.ts` gained `delete` and `list`.
- `core ranked.test.ts`: added `newCapped`. `handbook.test.ts`: added the practice players' line and the cap's line.
- No guard test in `docs/rules/eric.md` is changed.

**Tests:** typecheck; core and server unit tests (2,641 pass); the app, anticheat and chess unit tests; e2e on the phone project:
`ranked-1v1.spec.ts`, `town-ranked.spec.ts`, `handbook.spec.ts` (17 passed, 2 skipped). CI runs everything (`full-e2e`).

**For Eric:** your 1 v 1 games against residents are rated again, as the residents design said, and the Handbook and terms now say the
queue includes practice players we run. The new number is 80 RP a day from new accounts; say if you'd like it tighter or looser.

### Delta review fixes (Dec 3, the delta review's findings on `993aa32`)

This section supersedes the "Review fixes" M1's sentence "Residents stay off the ladder and the top tiers' counts", and its cap line under
"What players see".

- **M1 (the director's call: the delta review's option 1, consistent with round 2's;** `2026-12-03-residents-on-ladder.md`). `LEFT_OUT`
  loses its resident arm: residents are on the ladder and count toward the top tiers' places, as the residents design had it, so a pooled
  player can't read the pool from the board. The Handbook's 1 v 1 line and the terms now say our practice players "can move your rank like
  any opponent, and they appear on the ladder." The cost: a program can hold a person's place, and at launch the strong residents may fill
  the board's top. The ladder-tell probe is a test in `residents.test.ts`: at launch a resident is listed between the people around it, and
  at the top a resident at 3100 is first and the person at 3000 second.
- **M2** (`2026-12-03-new-accounts-cap.md`). `newToday` sums an established player's points against new accounts, losses included, so the
  80 RP cap is on the net. The farm's bound is unchanged: a farmer who wins every game nets what they gain, and a thrown loss costs what it
  frees. The review's server probe is a test: 30 fresh accounts in a day, 60% won, now ends above 1225 (it ended at 1197) and every win
  pays. A second test checks that a loss makes room again and the net stays at most 80. The Handbook says "Games against such accounts can
  earn you at most 80 RP a day, counting what you lose to them."
- **S1. Finding 3 is bounded at 80 RP a day, not closed.** The decision note says so, and the S5 item above is corrected. A farmer who keeps
  going with three throwaways a day reaches Sublime II in 30 days and Radiant I in 60 (the review's `farm-month.ts`). Closing it needs fair
  play's signal (most rated wins over new accounts that lost and then stopped playing) or a season-long cap on RP from new accounts, which
  would bind honest launch players. That's for the director and fair play.
- **Nit 1.** A test for each survivor worth one, each checked to fail under its mutation: `newToday`'s `< ?5` (an opponent with exactly 10
  games is established) and its end bound (a game recorded late), the retry's `row.unrated` (a pair's last rated game retried after a late
  game raised the pair's count), fair play's range lower bound (the target's 50 v 50 result recorded first), and the matchmaker's forget
  guard. **A fix that test found:** Ann presses PLAY on two devices while her old game is slow to answer. The first is seated in a new game;
  the second, once the guard has kept that game's key, went on to search, so it could be seated in a second game at once. It now hears the
  new game (`playing`), and `matchmaking.md` says so. **Deferred:** the sweep at seating (`takeForgottenPlaying`) and its newer-game guard,
  and `rememberPlaying`'s `at` comparison, only tidy storage or run at startup with memory empty, and the startup sweep deletes old keys
  anyway (the review says they can stay). `newToday`'s `unrated` and `event` filters are equivalent mutants (those rows store no points).
- **Nit 2.** `ladder.ts`'s comment says residents are on the ladder.
- **Nit 3.** #1194 (the per-socket limits) is still open. It has to merge before this PR, or this PR ships without them: the director's to keep.

**What players see (new):** the 1 v 1 Handbook and the terms say our practice players appear on the ladder, and residents are listed on it.
The cap line reads "Games against such accounts can earn you at most 80 RP a day, counting what you lose to them." A player who meets many
new accounts and wins most games no longer loses rank over the day.

**Checks changed (old → new):**
- `residents.test.ts`: "off 1 v 1's top places since Dec 3" (the person at 3000 first) → "in 1 v 1's top places" (the resident at 3100
  first, the person second); added the two ladder tests.
- `ladder.test.ts`: "… test accounts and residents are left out of the list" → "… test accounts are left out; the rest stay, residents too"
  (the resident listed 2nd of 3).
- `handbook.test.ts`: the practice players' line and the cap's line, as reworded.
- `ranked-audit.test.ts`: added the net cap (the probe), a loss making room, the 10-game opponent, the late game, and the retry after the
  pair's count changed.
- `duel-queue.test.ts`: added the two-devices test (its `duels()` mock gained `statusGates`). `fairplay.test.ts`: added the lower bound.
  `core ranked.test.ts`: `newCapped` with a net below the gains, and below 0.
- No guard test in `docs/rules/eric.md` is changed.

**Tests:** typecheck; core, server and Handbook unit tests (2,677 pass); e2e on the phone project: `handbook.spec.ts`, `home-ranked.spec.ts` (the ladder), `ranked-1v1.spec.ts` and `matchmaking.spec.ts` (32 passed, 2
  skipped). CI runs everything (`full-e2e`).

**For Eric:** residents are on the ladder again, as the residents design had it, and the Handbook and terms say so. At launch the strong
ones may fill the board's top; the other choice was to keep them off and accept that the board shows who is pooled. Throwaway accounts as a
supply of wins are slowed to 80 RP a day, not stopped.

### Delta review 2 (review/ranked-audit-fixes-delta2, at 2a491679): SHIP

No Musts; round 2's M1 and M2 closed; 10 of 12 mutations caught. Fixed in `ad0a8382`: S1, the board's pooled-opponents route (main's
behavior, accepted) is now written in `ranked.md` and `fairplay.md` instead of the area page claiming the opposite; nit 3, the internal
handbook has this PR's rules (wins over new accounts at half, the 80 RP net a day, the pair's 3 games and 40 RP, residents rated and on
the ladder); nit 4, the promises note points on to the ladder decision. Left for a follow-up: nit 1, a test for the net cap's draw branch.
