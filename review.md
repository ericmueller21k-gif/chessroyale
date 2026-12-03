# PR 1195, the ranked audit's fixes: delta review 2 (Dec 3, 2026; head 4876d234, since the reviewed head 993aa32)

Read: the commits since 993aa32 without main's merges (d45ccfac, the round-3 fixes, and 40897eb6, the Handbook test's conflict markers
removed), the "Delta review fixes" section of `notes/pr-body-ranked-audit.md`, round 2's `review.md`, `docs/areas/ranked.md` and
`fairplay.md`, and the code each fix touches (`LEFT_OUT` and every query that uses it, the profile and its "Top N%", `newToday`,
`recordDuel`, core `rankedGame` and `newCapped`, the matchmaker's `duelNext`, the queue's `enqueue`, `rankedErase` and `purgeDuelGames`,
Rank Protection's points back). I checked the merge 4876d234 for conflicts in these files (none) and grepped the tree for leftover
conflict markers (none). I ran the touched tests on the head (161 pass), wrote one probe, and ran 12 mutations against the round-3 fixes.
CI on the head: `unit` and `chess` passed; the e2e shards were still running when I looked.

**Verdict: SHIP.** No Musts. Residents can no longer be told from people anywhere I looked. The net cap is right in every case I tried,
the forget-guard fix is sound, and 10 of the 12 mutations are caught (one survivor is equivalent, the other is the untested draw branch).
One Should, which comes from main rather than this PR: the board still shows who is pooled, through pooled opponents. Its fix in this PR
is one line in `ranked.md`, which today claims the opposite. The design question goes to the director and fair play.

## The round-2 findings on the new head

| Finding | State on 4876d234 |
| --- | --- |
| M1: the ladder told residents from people | **Closed.** `LEFT_OUT` (`ranked-schema.ts:148`) is the only filter for the 1 v 1 board, its count, `shownAbove`, `placeOf`, `topPlace` and the mode ladders (`mode-ranks-schema.ts`), and it no longer has a resident arm. No other code path treats a resident differently in anything a player sees: the profile's "Top N%" (`accounts.ts publicProfile`) has no resident filter, name search finds them, the app has no resident branch, and a resident's game is rated (round 2). Round 2's probe passes inverted as two tests in `residents.test.ts`. Putting the arm back fails 4 tests. |
| M2: the 80 RP cap counted wins only | **Closed.** `newToday` sums the stored points, losses included, and `newCapped` reads the net. Every case is below. Round 2's probe is a test, and the gains-only mutation fails 2 tests. |
| S1: finding 3 is bounded, not closed | **Done.** The decision note, `ranked.md:241`, `settings.ts` and the PR body say "bounded at 80 RP a day". |
| Nit 1: surviving mutations | **Done.** Each new test fails under its mutation (table below). |
| Nits 2 and 3 | Done (`ladder.ts:19`). #1194 merging first is still the director's to keep. |

## Shoulds

### S1. The board still shows a pooled player that they're pooled, through their pooled opponents (main's, not this PR's)

`ranked-schema.ts:148` (`LEFT_OUT`'s `'pool'`), `ladder.ts:27`; `docs/areas/ranked.md:597-599`; probe `probes/pool-tell.probe.test.ts`.

- **What happens.** A pooled player meets residents and other pooled players (`queue.ts poolMayMeet`). Residents are listed now, but
  pooled players are in `LEFT_OUT`, so the pooled opponents are missing from the board even though their profiles show placed ranks. An
  honest player's opponents are almost always listed, because they never meet the pool and rarely meet anyone under review. The probe,
  at launch with everyone listed: Pia's (pooled) board is `Ann, Kestrel, Pia, Bo`. Her resident opponent Kestrel is there and her pooled
  opponent Quinn (ladder 1240) isn't. Ann's opponents Kestrel and Bo are both listed. At the top, the pooled Quinn (3050) shows
  Transcendent on his profile, and the board gives places 1 and 2 to Kestrel (3100) and Ann (3000).
- **Why only a Should.** This is main's behavior (main's `LEFT_OUT` has `'pool'` and no resident arm), and this PR goes back to it. Nov 25
  accepted part of it ("A third party can also notice a pooled friend missing from the ladder": `fairplay.md:633-636`,
  `2026-11-25-ladder.md`). That note doesn't cover the route round 2's M1 used: a pooled player checking their own opponents. It's a
  weaker signal than round 2's ("some opponents missing" rather than "none listed"), but it's the same harm.
- **But the area page now claims the opposite.** `ranked.md:598-599` says that no result card, profile or ladder "tells a resident from
  a person or shows who is pooled". The first half is true. The second isn't.
- **Fix in this PR (one line).** In `ranked.md:598-599`, end the sentence at "tells a resident from a person" and add: "Pooled players
  are left off the board (`LEFT_OUT`), so a pooled player can find their pooled opponents missing from it (fairplay.md, 'The ladder and
  a left-out player')." Add the same route to that `fairplay.md` note.
- **For the director and fair play (not this PR).** There's no cheap fix. Listing pooled players on the board gives a suspected cheater a
  place until the lock or release, and Rank Protection's paying of pool victims counts on pooled players staying off the leaderboards
  (`fairplay.md:120`). Showing pooled players to pooled viewers only means places that depend on the viewer, which Nov 25 turned down.
  Recording it as an accepted cost is the least work.

## Nits

1. **The draw branch of the net cap has no test.** In `ranked.ts:229`, mutating `score > 0` to `score >= 1` (draws never capped)
   survives. A draw pays an established player points only against a new account rated above them, so a farmer gets little from it.
   One test would cover it: after a full 80 RP from fresh accounts, Ann draws a fresh account whose hidden rating is set above hers and
   gains 0.
2. **`newToday`'s `id != ?4` is an equivalent mutant.** The game's own row is there only on a retry whose first try went in, and that
   path answers from the row and never uses `day`. Leave it as it is.
3. **The internal handbook doesn't have this PR's rules** (the whole PR, not this delta). `packages/app/internal/faq-content.ts:460`
   (and `docs/internal/handbook.md:140`) still says only that losses to new accounts cost half. It's missing that wins over them gain
   half, the same pair's 3 rated games and RP cap a day, the 80 RP net cap, and that residents are rated and on the ladder. CLAUDE.md
   says it holds every number from the settings. Fix: one sentence from `RANKED_1V1.pair` and `newAccounts`, then
   `npm run handbook:internal`.
4. **`docs/decisions/2026-12-03-ranked-promises.md:6`** still says residents are off the ladder. Its "reversed the same day" pointer
   leads to `residents-rated.md`, which now points on to `residents-on-ladder.md`, so the chain is complete. Adding the ladder file to
   the first pointer would save a reader one hop. Optional.

## The net cap, case by case

All of these are read from `recordDuel` (`ranked.ts:206-330`), core `rankedGame` (`core/src/ranked.ts:360`) and `newToday` (`:166`).

- **What's summed is what really moved.** The stored points are the ladder's real change: never below Wood 5 0
  (`Math.max(…, 0 - ladder)`), with a leave's fee taken off (`change.points - fee`, the fee being the ladder's real drop). So "a thrown
  loss costs what it frees" holds exactly, a leave included.
- **Draws.** `day` is worked out for any score above 0, so a draw that gains points is capped, and one that loses points counts in the net
  (untested: nit 1).
- **A negative net** leaves more than 80 of room (`Math.max(0, 80 - fromNew)`), so the net in the window stays at most 80. A farmer's
  long-run pace stays at 80 a day: each extra point of room was paid for with a real loss in the same window. Core tests −20 → 100.
  The server tests that a loss makes room for at most what it cost.
- **The 24-hour window.** The start is `> endedAt - 24h` (round 2's test) and the end `<= endedAt` (new test). A game recorded late sees
  only games that ended before it, so the window can go over 80 by one game. That needs D1 to fail during the late game, which a
  player can't cause. Accepted, as `pairToday` does.
- **A retried recording.** `newToday` runs inside the retry loop (`ranked.ts:229`), so a try that lost its row to a changed record reads
  the net again. A try whose row went in answers from the row (`row.unrated`, tested). With one game at a time, two games of one account
  ending together come only through a failed `status()`, and the record check refuses the second write anyway.
- **A deleted throwaway** doesn't drop out of the net within the window. `rankedErase` removes the deleted side's `pre` only in slim
  games (`moves = ''`, after 30 days). A rated game always has 2 or more moves, because `canAbort` turns a resign before that into an
  abort.
- **Rank Protection's points back.** A loss to a new account that a person later bans stays negative in its row after the points come
  back, so it keeps its room. That only matters if the ban lands within 24 hours, and it's worth half a loss per banned throwaway. Not
  worth code.

## The forget-guard fix (`matchmaker.ts:138-142`)

Sound. The new check runs only for a first ask (`uid` is null when a ticket is sent), so a device asking with its own ticket that was
just seated still gets its seat and never a `playing` refusal. `forgetPlaying` deletes `open` when it's still the latest, so `newer`
can only be a game seated during the `status()` wait (`rememberPlaying` runs only at startup, before any ask). That game is minutes old,
so answering `playing` with it is right, and the second device never searches. A `status()` that fails counts as over, as before. The
queue's own rule (`enqueue`: one ticket per account, in line or being seated) stops the other two-ticket routes.

## Mutations (`probes/mutate3.py`, 12: 10 caught)

| Mutation | Result |
| --- | --- |
| The resident arm back in `LEFT_OUT` | Caught (4 tests: ladder 1, residents 3) |
| `newToday` sums gains only (`MAX(0, …)`) | Caught (2) |
| Core: room never above the cap after a negative net | Caught (core) |
| Draws never capped (`score > 0` → `>= 1`) | **Survived** (nit 1) |
| `newToday` `< ?5` → `<= ?5` | Caught |
| `newToday`'s end bound dropped | Caught |
| `newToday` counts this game too (`id != ?4` dropped) | Survived, equivalent (nit 2) |
| Retry: `was = unranked` | Caught |
| Fair play's range lower bound | Caught |
| The forget guard dropped | Caught |
| The `newer` answer dropped | Caught |
| The `newer` answer gives the old code | Caught |

## What held up

- **M1 closed at the source.** There's one list (`LEFT_OUT`) for every board, count and place, so the board, the top tiers' places and the
  profiles can't disagree about a resident. The Handbook and terms say "they appear on the ladder", which makes the promise true.
- **The tests are the probes.** Round 2's ladder probe and its server cap probe are now tests, each failing under the mutation it guards.
- **The writing.** The Handbook's and terms' new lines are whole sentences and say what's true ("counting what you lose to them").

## Probes

On this branch, in `probes/`.

- `pool-tell.probe.test.ts` (S1): passes on 4876d234, showing the tell. To run it: `cp probes/pool-tell.probe.test.ts packages/server/test/
  && npx vitest run packages/server/test/pool-tell.probe.test.ts`.
- `mutate3.py`: the 12 mutations above. It restores each file after its run. Run it from the repo root, one copy at a time, since it
  edits source files.

**SHIP** (S1's one-line correction to `ranked.md` can go in this PR or the next).
