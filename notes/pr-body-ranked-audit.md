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

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuVFNNqNZ3t9ZkZbCC
