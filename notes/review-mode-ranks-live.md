# Review: #1252, claude/mode-ranks-live (c1de3df7)

**Verdict: merge after fixes.** The rank math is right. The last-place rule handles a lone finisher, a field all tied, leavers and
1st-over-last in both modes. Seeding has no path left from `users.rating`. Every read, write and view goes through `modeRanksOn`, so
`PAUSE_MODE_RANKS` always wins and a test server still records. The changed checks are right and none is weaker. One thing must change
before merge: **F1**, the new leave lock is skipped by any request that carries a `ticket` parameter, and the matchmaker turns a ticket it
never issued into a fresh search. A locked player gets round it with `?ticket=x`, and the PR's own test asserts that path. The fix is
one condition per route and one test line. **F2** should go in the same PR (small): a leave in a 50 v 50 that didn't count is still
marked, and only counted matches clear the window, so a party of friends in otherwise-bot lobbies can be locked for good. **F3** (the
mode ranks' fair-play hold) and **F4** (Rank Protection for Squads) are for before launch, not this merge. On the brief's question:
Rank Protection's missing Squads statement is a follow-up before launch, not a block (F4 says why). N1 to N6 are nits.

Independent review, full lane (ranks, stored data, fair play). I read the diff first, then the PR body and the decision note, and
checked them against the code. origin/main (2bd0d26e, after #1249) is an ancestor of the branch.

## What I ran

- `npm run typecheck` (every package and e2e): clean.
- `npx vitest run packages/core packages/server`: 179 files, 2,994 tests, all pass. `packages/app/test/internal-handbook.test.ts`
  (changed by the PR): 63 pass.
- A scratch check of my own, not pushed: `QueueCore.enqueue("ticket-0001", now)` on a queue that never issued it returns a new ticket,
  known and first in line (F1).
- No e2e, no sims (the brief's budget).

## Findings

### F1. Must fix before merge: any `ticket` parameter skips the lock (50 v 50's and Squads' PLAY)

- **Where:** `packages/server/src/index.ts:383` (`/api/play`) and `:564` (`/api/squads/play`): the lock is read only when the request
  has no `ticket` parameter. Then `mm.next(…, ticket && /^[\w-]{8,64}$/.test(ticket) ? ticket : null)` (`:413`, `:571`), and
  `QueueCore.enqueue` (`queue.ts:160`) makes a new ticket for one it doesn't know.
- **Scenario:** a locked player sends `POST /api/play?ticket=x`. The lock isn't read. `x` fails the format test, so the matchmaker gets
  `null` and starts a new search; a well-formed made-up ticket (`ticket-0001`) does the same, since the queue doesn't know it. The
  player is seated in a ranked 50 v 50. Squads the same. `mode-leaves.test.ts:115` asserts exactly this request goes through.
- **Why 1 v 1 doesn't have it:** `duelNext` answers `expired` for a ticket it doesn't know (`matchmaker.ts:125`), and the Worker
  re-reads the lock on every ask with a ticket (`index.ts:656`). The PR reused 1 v 1's numbers and lines but not that re-read.
- **It also covers the brief's race:** a lock that begins while the player is already in line (a leave on another device) is never
  read today.
- **Fix:** read the lock on every ask, ticket or not: drop `!url.searchParams.get("ticket") &&` from both conditions. That's two indexed
  D1 reads per ask, and an ask with a ticket only comes while servers are busy. Change `mode-leaves.test.ts:115` to expect the 403. (To
  match 1 v 1 exactly, ask the matchmaker first and refuse only when no `code` came back, so a ticket already placed still gets its
  lobby. Either is fine; the first is less code.) Update the decision note's call 3 and ranked.md ("read as the search starts").
- **A follow-up before launch, not this PR:** the queue isn't the only way in. A matchmade lobby admits anyone with its code while it
  fills (`lobby.ts:1381`, `squads-lobby.ts:792`), and codes are shown on screen (Streamer mode hides them). A Squads party also takes
  new members during its search (`squads-party.ts:343` guards only 50 v 50 parties). The place that closes every path is the seat:
  `readModeSeat` in both objects already reads D1 for that person as they sit, as the guest's daily 50 v 50 is claimed at the seat.

### F2. Should fix in this PR: a leave in a 50 v 50 that didn't count is marked, and nothing clears it

- **Where:** `packages/server/src/mode-ranks.ts:257-258` (`recordModeResult`) and `:306-307` (`recordModeRank`): the "nothing to move"
  branch writes the mark both when the player is held and when there was nobody to compare with. `marksInWindow`
  (`core/src/ranked-leaves.ts:69`) only drops a mark through counted matches.
- **Scenario:** two friends play 50 v 50 as a party at a quiet hour; the other 98 seats are bots. Their two devices judge each other,
  so the match is vouched as usual, and each one's field is empty (party members aren't in each other's field), so nothing counts.
  Each leave after move 1 (a resign, or away past 2 minutes) is marked with their unchanged `games`. The 8th locks 50 v 50 for 24
  hours, and every leave after it locks it again for 24 hours, until they finish 20 counted matches against other real players. The
  same for a player whose only other people in the lobby are guests (a guest's seat is never read into the ranks). The brief asked for
  "counted matches only"; the PR body lists this as an open call.
- **Not hit:** a person alone with bots (Eric's usual playtest). One device scores the round (`lobby.ts:3660`), the match is
  unvouched, and `writeResult` records no mode rank, so no mark. Squads isn't hit either: a squad whose matches ran on its own party's
  devices has no people for the rank.
- **Fix:** mark a leave only where the match had someone to compare with, held or not (a held leave with a field stays marked, as 1 v
  1's). In both functions: `const counted = fresh ? work.rankOf(fresh.record) : null; const done = work.held ? null : counted;`, and
  in the nothing-to-move branch write the mark only when `counted` is non-null. Tests: a leave with nobody to compare with writes no
  `ranked_conduct` row; a held leave with a field still does. Fix the PR body's and the note's line ("still marked … only counted
  matches clear the window").

### F3. Before launch, the director's call: the mode ranks' fair-play hold

- **Where:** `lobby-do.ts:1119` (`held = !eligibleForRanked`), `recordModeResult`/`recordModeRank` (held: the result with `rp` null).
- The PR keeps the hold, and its body answers the feeding half of Dec 3's reason (feeding in 50 v 50 is spread over the field). The
  other half of `2026-12-03-ranked-no-hold.md` was the freeze, and it is easier here. Any account that shared the lobby can report
  (99 others), and 3 reporters within 7 days (2 for an account with fewer than 10 online matches; `settings.ts:6222`, `:6226`) open a
  review. While it's open, both mode ranks stand still. Their results go in with `rp` null, and I found nothing that ranks them once
  the case is cleared, so an honest player loses those matches' progress for good. 1 v 1 since Dec 3 keeps rating a player in review
  and keeps them off the ladder instead. That note's line 10 left this "for the mode ranks, off for players"; they're on now.
- **Not a merge blocker:** main reaches Eric alone. **Recommendation:** decide before launch. Matching 1 v 1 (no hold; off the mode
  ladders while the case is open; a ban repays the victims) needs F4 first, since Squads' victims would rely on Rank Protection.

### F4. Before launch, not a blocker: Rank Protection doesn't list Squads (the brief's question)

- A follow-up before launch, as ranked.md names it. It shouldn't hold this PR. main deploys to Eric alone, so no Squads cheater with
  victims exists yet. The fix needs its own design: a squad's share of its loss to the banned player's squad, never their own squad,
  and `rp_opponents` written by `recordModeRank`, which it doesn't write yet. It also needs its own full-lane review. Holding this PR
  for it would hold Eric's ask with no player better off.
- Put it on STATUS's launch list with F1's seat check and F3. If F3 drops the hold, F4 lands first.

### Nits

- **N1.** `crowdLastPlace` (`core/src/mode-ranks.ts:310`) has no caller outside the tests now. Drop it, or keep the tests on
  `crowdIsLast` alone.
- **N2.** `lastPlaceRule`'s comment says "some real player finished strictly ahead", but the code counts a leaver placed ahead too.
  The test asserts it ("Gone after they were cut … they are last, as before"), and it's the safer reading. Say "placed strictly ahead"
  so nobody "fixes" it later.
- **N3.** `lockedAnswer` counts every mode's lock as `ranked.locked` (`index.ts:741`). A per-mode name would let ops tell 1 v 1's from
  the others'.
- **N4.** `withLive` is the same helper in three test files, and it edits the shared settings object. That's safe under vitest's
  per-file isolation, but one shared test helper would do.
- **N5.** The players' Handbook doesn't say a 50 v 50 or Squads leave can lock the mode, though the refusal line now reaches players.
  The PR leaves it to R2; make sure it lands there (CLAUDE.md: rules explained on screen).
- **N6.** `mode-leaves.test.ts` runs every lock case on a test server. One line each for the lock with the live switch alone (no
  `TEST_SWITCHES`) and with `MODE_RANKS_LIVE` off would pin the gate.

## What I checked and found right

### The last-place rule (both modes)

- **A lone finisher:** a leaver takes the last place still open, so every rival who left is placed behind the one who stayed. The
  best place is theirs, so they aren't last and their RP stands. Tested.
- **A field all tied:** best equals worst, so nobody is last. Tested at 7th and at 1st (1st never loses RP; the weaker player gains).
- **Leavers:** placed at or below the worst place a stayer has, they're last. Their result against anyone ahead is 0 anyway.
- **A leaver placed ahead of a stayer cut before they left:** the stayer is last, as before. It only matters with a tie at the bottom,
  and it's the conservative way (N2).
- **Writes mid-match:** a person not placed yet is at 0, so they count as ahead. Places are given from the bottom up, so the answer at
  a cut's write is the answer at the end.
- **1st over last:** the `else if` in `modePoints` (`:164`). The rule can't make a 1st place last now (nothing is placed ahead of 1),
  and a finish flagged both keeps its gain. Tested.
- **Squads:** the same rule over people, each at their own place (a leaver at the worst their squad could still finish). With placement
  alone it can't change a result: a squad at or below the worst stayer's place scores 0 or exactly its expected result against each
  squad, so the result never exceeds the expected one (the same terms summed in the same order). Writes before the lobby ends
  (`squadsSettled`) give the end's answer, since every squad still in is ahead of the place written.

### Seeding

- `modeRecordOf` no longer selects `u.rating`. `KnownRatings` lost `account`, so the typecheck refuses it anywhere. The core, store and
  Durable Object tests each assert that a Rating is ignored (Ann 2300 with 1 v 1 at 1700 seeds at 1700; Bo at 2000 starts at 1500).
- 50 v 50 seeds from the 1 v 1 hidden rating (rated games only; everyone from 1500 since Dec 3). Squads seeds from 50 v 50, else 1 v 1.
  A player with no ranked record anywhere starts at 1500 with RD 350.
- A note, not a finding: a 1 v 1 row made before Dec 3 was seeded from `users.rating`, and with few games it still carries that seed
  into a new 50 v 50 rank. That's pre-launch data only, and RD 350 with three placements washes most of it out.
- `seedRating` stays, rightly: 1 v 1's `newRankedRecord` and the mode seed's clamp use it.

### The per-mode lock

- `marksOf` and `rankedLeaves` take the mode, and 1 v 1's default and SQL are unchanged. A mark's `games` and `gamesNow` both count
  the mode's own counted matches. These modes have no dodges, so `lockedLine` ignoring the lock kind for them is right.
- Gated on `modeRanksOn` and `PAUSE_LEAVE_PENALTIES`, and no marks are written while the penalties rest.
- **The party:** the lock is read before the party holds a ticket. The party's ticket is kept on the server, so it can't be made up.
  The locked answer's empty ticket makes the next ask (a minute later) read the lock again. 50 v 50 parties refuse new members while
  searching. A party nobody is connected to still closes after `partyIdleMinutes`, since the asks don't refresh `activeAt`, so a locked
  party doesn't sit asking for a day.
- **The app:** 50 v 50's PLAY shows the 403's message as its error line (App.tsx). Squads' PLAY returns it as its error. The 50 v 50
  party line now shows the server's line, the same words while servers are busy. Squads' party screen already showed `busy.message`.
  Showing the party that a member is locked is fine (Eric's "nothing hidden").

### The switch

- Every place reads `modeRanksOn`: the seat reads (`lobby-do.ts:140`, `squads-do.ts:409`), the writes (`lobby-do.ts:304`,
  `squads-do.ts:284`), the ladder (`ladder.ts:205`), the profile (`api.ts:454`), `/api/xp` (`api.ts:1115`) and the lock
  (`modeLockOf`). `PAUSE_MODE_RANKS` wins everywhere, and a test server records with the switch off.

### The changed checks

- Each change the PR body lists is right, and none is weaker. The seed checks now prove the Rating is ignored, which is stronger. The
  off cases are kept through `withLive`, and `PAUSE_MODE_RANKS` without a test server is new. The ladder's refusal is kept with
  `?mode=classic`. The one check that should change is `mode-leaves.test.ts:115` (F1).

### The decision note and the PR body

- Both match the code, except where F1 and F2 would change it: call 3's "read as the search starts, not on asks in line" and the
  body's "only counted matches clear the window".
- The judges' paragraph (what 50 v 50's RP rests on after #1249): I agree with (a) to (c). Anything past that is #1249's review.
