# PR 1195, the ranked audit's fixes: delta review (Dec 3, 2026; head 993aa32, since the reviewed head 4d80766)

Read: the five commits since 4d80766 (no merges of main among them), the "Review fixes" section of `notes/pr-body-ranked-audit.md`, the
first review (`review.md` on `review/ranked-audit-fixes`), `docs/areas/ranked.md` and `fairplay.md`, and the code each fix touches
(the matchmaker and queue, the game object and its room, recording, the ladder and the profile's read). I re-ran the first review's
probes on 993aa32, wrote four new ones, ran 31 mutations against the delta's tests, and ran the first review's five S6 mutations again.

**Verdict: FIX FIRST.** Two Musts. The original M1 tells are gone, but the ladder board is still a tell, and it names the same thing
(M1 below). The new 80 RP cap counts only wins, so an honest player who meets many new accounts loses rank while winning (M2). M2 is a
one-line fix. M1 is Eric's call. S1, S2, S3, S4 and the nits are fixed and tested.

## The first review's findings on the new head

| Finding | State on 993aa32 |
| --- | --- |
| M1: unranked resident games expose the silent pool | **The result card and profile tells are closed.** A resident's game is rated for everyone, and probe E now shows the resident's recent games mixed (`Ann, Pia, Ann`, where it showed `Pia` alone). **The ladder is still a tell** (M1 below). |
| S1: one game at a time lasts only in memory | **Closed.** Probe A, adapted (the mock gains `list`/`delete`): a new instance over the same storage answers `playing`, and lets the account in once the game is over, deleting its key. |
| S2: the home player's Cancel at a town seating is a dodge | **Closed.** Probe B, adapted: with only the town searcher told, the home player's Cancel is called off; the town searcher's Cancel is still their dodge. |
| S3: a `townSeated` that throws leaves the table taken | **Closed.** Probe D now sees `townMatchOver` called. |
| S4: a burst of hellos skips the guard | **Closed in code.** The flag is set before the first await and read again before the check, and both mutations are caught. The per-socket limits still wait on #1194, which is open and unmerged (nit 3). |
| S5: one-game throwaways barely slowed | **Slowed to 80 RP a day, not closed** (S1 below). The cap also harms honest players (M2). |
| S6: seven surviving mutations | **Closed.** All five of the review's code mutations I re-ran are caught now (rank-protection's and the pool's `unrated IS NULL`, the profile's filter, `pairToday`'s end bound, the replay's answer); the phase mutation is caught by the delta's tests, and S3's test covers the town-false branch (I mutated only the throw). Probe C is a test now. |
| Nits 1 to 5 | Done. Nit 1's own test doesn't pin it (nit 1 below). |

## Musts

### M1. The ladder board still tells a resident from a person, so the silent pool is still readable

`packages/server/src/ranked-schema.ts:147` (`LEFT_OUT`'s resident arm), `packages/server/src/ladder.ts:27`; probe
`probes/ladder-tell.probe.test.ts`.

- **What happens.** Residents are in `LEFT_OUT`, so the season ladder never lists one. But a resident's rank on its profile, the versus
  screen and the result card is placed like anyone's (`rankOf`, `topPlace`). Any placed account missing from a board that covers its rank
  is a resident or a left-out player (pool, review, test, closed).
  - **At launch,** with fewer than `LADDER.size` (200) people placed, the board lists every person. The probe: Ann (1300), Bo (1225),
    the resident Kestrel (1280) and the pooled Pia (1250) all show placed ranks, and the board lists `["Ann", "Bo"]`.
  - **At the top, at any size,** about a third of residents spread over 1,800 to 2,900 (`RESIDENTS.ratings.top`) so that they reach the
    pool's strong players. Those residents end up in the board's range and are missing from it. The probe: a resident at 3100 and a
    person at 3000 both have place 1 and the same top tier, and the board lists only the person.
- **Why it's a Must.** It's M1's harm by another route. A pooled player meets only residents and other pooled players
  (`fairplay.md`), so a pooled player who finds that none of their opponents is on the board learns they're pooled. Before this PR
  residents were on the ladder ("real-looking players by design", the old `LEFT_OUT` comment); the PR's first commit took them off.
  The area page's new rule (`ranked.md:597`) says that no result card or profile tells a resident from a person. That's true, but it
  leaves out the board.
- **Fix (Eric's call; the director should take both options to him).**
  1. **(Recommended: one line, and it closes the tell.)** Remove the `resident = 1` arm from `LEFT_OUT`, so residents are on the ladder
     and count toward the top tiers' places again. The Handbook and terms already say the queue includes computer practice players we
     run, which move ranks like any opponent; add "and appear on the ladder" to that line. The cost is the audit's complaint: a program
     can hold a person's place, and at launch the strong residents may fill the board's top. Invert the check in `residents.test.ts`
     ("off 1 v 1's top places since Dec 3"), and fix `ladder.ts:19` and `ranked.md`.
  2. Keep residents off the board and accept that the pool is visible there. Then tell fair play that the pool works as a quarantine,
     not a secret, at the top and at launch, and record that in `fairplay.md`.
  There's no cheap middle ground. Showing residents on the board without counting their places gives two accounts the same place. Capping
  their ladders below the top tiers' floor parks them at one visible point.

### M2. The 80 RP cap counts wins and not losses, so an honest player loses rank while winning

`packages/server/src/ranked.ts:167` (`newToday`: `MAX(0, COALESCE(${me}_points, 0))`), `:226`; `packages/core/src/ranked.ts:333`
(`newCapped`). Probes `probes/cap-honest.probe.test.ts` (server) and `probes/cap-honest.ts` (a week, core).

- **What happens.** `newToday` sums only an established player's gains from new accounts, and `newCapped` stops wins at 80. Losses to new
  accounts still cost half their points. Once a player has won 80 RP from new accounts in 24 hours, every further win over a new account
  pays 0 and every loss to one still costs. New and established players are matched together whenever neither has anyone of their own kind
  in range after `crossAfterMs` (20 s). That happens most in launch weeks, when nearly everyone is new.
  - **Server probe:** Ann (Paragon V, 1225) plays 30 fresh accounts in a day and wins 18. Her 18 wins earn 80 RP and her 12 losses cost
    108 RP (72 of them after the cap), so she ends the day at 1197, below where she started.
  - **A week (core, `cap-honest.ts`):** 30 games a day against new accounts. At 60% wins she drops from Paragon V (1225) to Gold II (1082).
    Without the cap she would reach Paragon III (1380). At 55% she drops to Gold III (1026) instead of reaching Paragon IV (1304). At
    20 games a day and 55% wins she ends at 1207 instead of 1314.
- **Why it's a Must.** Fair scoring comes first. A player shouldn't lose rank over a week in which they won 60% of their games.
  `RANK_PROTECTION_TEXT.promise` says every ranked point you lose should be lost fairly.
- **Fix (small).** Cap the **net**: in `newToday`, sum `COALESCE(${me}_points, 0)` (losses included) instead of `MAX(0, …)`, and let
  `newCapped` read that net. The farming bound stays the same, because a farmer who wins every game has net equal to gross, and a loss
  thrown to free room costs as much as it frees. In the week sims the honest player then lands within one point of the uncapped result
  (1379 against 1380; `cap-honest.ts`, "cap 80 on the NET"). The server can keep computing `fromNew` only for a win or a draw, because a loss isn't
  capped; a negative net simply leaves more than 80 of room. Add the server probe as a test, since the
  mutation that makes the sum net survives today. Reword the Handbook line (`content.ts:218`): "Games against such accounts can earn you
  at most 80 RP a day, counting what you lose to them."

## Shoulds

### S1. Finding 3 is slowed to about a division a day, not closed

`docs/decisions/2026-12-03-new-accounts-cap.md`, the PR body ("Finding 3 is closed for rank points"); probe `probes/farm-month.ts`.

- **The numbers.** The PR's table runs 400 wins over 2.8 days, which shows three windows of 80. A farmer who keeps going gains 80 RP every
  24 hours for as long as they have throwaways. With 3 games each (the pair's limit) and real strength 1500:

  | Throwaways a day | Days | Where the farmer is | Hidden rating |
  | --- | --- | --- | --- |
  | 1 | 30 | Illustrious III (1766) | 1916 |
  | 2 | 30 | Sublime V (2078) | 2060 |
  | 3 | 30 | Sublime II (2291) | 2160 |
  | 3 | 60 | Radiant I (2782), the last division before the top tiers | 2438 |

  "50 even games bring it back" holds only if the farmer stops farming.
- **Cost to the attacker.** That's 90 throwaways a month, each with its own sign-in identity and browser profile. That's real effort,
  and the pace roughly matches a strong honest grinder's. That's why this is a Should.
- **Fix (the director's call).** Record finding 3 as "bounded at 80 RP a day" in STATUS and the decision note, not as closed. To close it,
  the fair-play signal the PR names would work: an account with most of its rated wins in 30 days over new accounts that lost to it and
  then stopped playing. A season-long cap on RP from new accounts would also close it, but it would bind honest launch players.

## Nits

1. **Mutations the delta's tests don't catch** (`probes/mutate.py`, 31 mutations: 20 caught, 11 survived, 2 of those equivalent):
   - `matchmaker.ts:148`, the forget's guard (`playingOf(uid) !== code`). It covers a second device's ticket being seated while the
     first ask waits on the old game's status. Without it, the new game is forgotten and that device gets a second game. One test would
     cover it: seat Ann from her ticket while her other device's `status()` is pending.
   - The sweep at seating (`takeForgottenPlaying`) and its newer-game guard. These only tidy storage, and the startup sweep catches old
     keys anyway.
   - `newToday`'s `< ?5` to `<= ?5` (an opponent with exactly 10 games counted as new) and its end bound `ended_at <= ?3`, the same gap
     `pairToday` had in the first review. Its `unrated` and `event` filters are equivalent mutants (those rows store no points), so leave
     them.
   - Nit 1's fix: `const was = row.unrated === 1` to `const was = unranked` survives. The test checks the answer, but never a case where
     working it out again would differ. A pair whose 4th game is recorded, then retried after a 5th game ended earlier, would pin it.
   - `fairplay.ts:750`, the range's lower bound (`a.played_at - ms` to `a.played_at`) survives. One test with the target's result
     recorded before the reporter's would cover it.
   - `queue.ts` `rememberPlaying`'s `at` comparison. It runs only at startup, when memory is empty, so it can stay or go.
2. **`ladder.ts:19` still says "residents are in."** It's wrong on this head. M1's fix decides which way to correct it.
3. **#1194 is open and unmerged** (checked just now). The area page and the hello decision now say it merges first, so the director has to
   keep that order, or this PR ships with no per-socket limits.

## What held up

- **S1's storage.** The key is written before anyone hears the code and restored inside `blockConcurrencyWhile` before any ask. Every end
  clears it on the next ask: a closed or aborted room answers `null`, and an over game answers `"over"`. `form` seats pairs one at a time,
  so the sweep can't delete a key written in the same batch. Keys older than three hours are deleted at startup and as memory lets them go.
  `byRegion` is off, so one matchmaker sees every ask (the decision note says D1 would be needed if it's turned on).
- **S2 to S4.** All three are correct, and each has a test that fails under its mutation (who's told in the matchmaker and in the room,
  the throw, the early flag and the re-read).
- **S5's core and server wiring.** `pre`'s `$.w.g` and `$.b.g` are the opponent's games before the game, the same count `isNewAccount`
  reads. Each half reads its color's index (`ranked_1v1_games_white` on `(white_id, ended_at)`, and `_black`). Mutations to the cap, its sides,
  the server's wiring, the column and the window start are all caught.
- **M1's original tells.** Probe E now shows a resident's recent games mixed, and the result card is rated for everyone. Probe C passes as
  a test.

## Probes

On this branch, in `probes/`. To run a probe test: `cp probes/<name>.probe.test.ts packages/server/test/ && npx vitest run
packages/server/test/<name>.probe.test.ts`. To run a script: `npx tsx probes/<name>.ts`.

- `ladder-tell.probe.test.ts` (M1): passes on 993aa32, showing the tell.
- `cap-honest.probe.test.ts` (M2): passes, showing the loss (1225 to 1197). After M2's fix it should fail on `end < 1225`. Keep it as a
  test with that line inverted.
- `cap-honest.ts` (M2, a week, gross against net) and `farm-month.ts` (S1): scripts.
- `r1-rerun.probe.test.ts`: the first review's probes A and B adapted to the new head. Both pass, showing the fixes.
- `mutate.py` (the delta's 31 mutations) and `mutate2.py` (the first review's S6, against `ranked-audit.test.ts`). Each restores the
  file after its run. Run them one at a time: they edit source files.
