# Review: #1157, an anchored 1 v 1 game read for a review at the top of the rating

Read-only, full lane, head `f712fdc`. `npm run typecheck` passes; the touched tests pass (anticheat, server `fairplay-duel*`,
`residents-human`). No sim run: the cases below are unit probes, and the sims' numbers come from the PR's reports.

**Verdict: no must.** The change does what Fable's point 5 asked. It also quietly closes a hole on main for pooled climbers (S2), which
needs saying and a guard. S1, S3 and S5 are a few lines each and belong in this PR; S4 asks for evidence the PR's claim leans on.

## Should

- **S1. A deep read with no top prices wipes out the game's review read** (`packages/server/src/fairplay-duel.ts:1009`). Within the range
  the deep read replaces the devices'. A deep POST for a side with `T` but no `topPrices` keeps an empty `dht`, and nothing asks again.
  Failing case: three anchored games, the engine every move. With the devices' top prices they read review (97.3). With such a deep
  read they read **watch (0)**, for good. The residents' host restarts on a deploy only once its games end (ops.md), so an older program
  answers the new server's asks for a while. Fix: refuse (400) a deep POST for a side with `T` whose `topPrices` doesn't cover the group.
- **S2. The lock for a pooled climber now rests on `T`, untested, and the open item misdescribes main** (`fairplay-duel.ts:751`,
  `docs/areas/fairplay.md:436`). A pool game is read at the pooled `level` but anchored against the live rating. So every pool game after
  a climb into the pool, or a win there, is anchored, and main's review, the lock's too, never reads one. Failing case (`poolRead`):
  pooled at 1,800, pool level 1,770, live rating +10 a game, the engine every move.
  - With no top prices (main, and this PR while they wait), it's **never locked in 30 pool games**. With them it's locked after 1.
  - With the engine every 3rd move: never, against 3 (2 at the pooled level, the sim's read). The sim's "84% locked in 8" isn't the server's.
  - Ask: say so in the decision and the area page. Add a server test that a pooled player whose rating rose gets locked; skipping `T` for
    pooled players alone passes every test now. Then the director's call: anchor pool games against the pooled record (`base`), as the
    sim does.
- **S3. The review level jumps with a wide deviation** (`packages/anticheat/src/duel-fairplay.ts:267`). `duelGameAnchored` uses the settled
  deviation and `duelReviewTop` the live one. Failing case: rated 1,700 with rd 150 (about 8 weeks away). Climbed 200 (1,500 then): watch
  at 1,770, **review at 2,000**. Climbed 140: not anchored, both at 1,830. The bigger climb is read 170 points more leniently for a review.
  Fix: `min(rd, minRd)` in `duelReviewTop`, the level where the game stops being anchored. No test pins it (R14).
- **S4. The real improver evidence carries over only in part** (decision, "What it costs"; the PR body's "That is this change's read").
  - It holds as far as it goes. The 51 who climbed 150+ were read at the top; the 103 were read unanchored with Maia lower. None were
    reviewed (95% bounds about 57 and 36 per 1,000), with this change's read.
  - Our game differs in three ways the reads don't cover:
    - (a) Both reads took each player's main speed only. Our 1 v 1 rating is one across every clock, bullet 1+1 to rapid (`ranked_1v1`),
      so a player who climbs by moving from bullet to rapid is read at the top of a bullet-made rating. The watch-only anchor was their cushion.
    - (b) Real climbs are mild (median 192 over 80 games). The costly sim kind (590 per 1,000) climbs 500 in 50, and the pool sim's
      improvers climb only 300 in 60.
    - (c) A release puts rating and rank back to the pooling (`closePool`). A falsely pooled steep climber loses about 30 games' climb, is
      then read further below their strength, and is likely pooled again within 90 days (a person).
  - Ask:
    - Cut the 103 by climb (350+ in 50 games).
    - Add a mixed-speed read under one rating, or make it an open item.
    - Add the steep kind to the pool sim (one batch run).
    - Name in the decision: prepared players pooled 9.5 → 17.1 per 1,000, and honest players locked at 1× 2 → 8 (1.5× not rerun).
- **S5. Two more load-bearing lines are unguarded.** Each reverted alone passes every test.
  - `humanWaitOf`'s top (`fairplay-duel.ts:560`, R10): without it a game's `human_wait` drops to 0 once both sides' `L` prices are in. The
    list only scans `human_wait > 0`, so `T` is never asked for and no anchored game is ever reviewed. The test passes only because Bob's
    side is still waiting.
  - The two-in-a-row path at the top (`duel-fairplay.ts:865`, R4b).
  - Add a test for each: price both sides at `L` first, then expect the `T` ask; two anchored games, each under 8 at the top, together
    over 11.

## Nits

- **N1** `duel-fairplay.ts:1085`: "N not priced there yet" also counts games settled before the deploy, which never get `T`. Count only
  games with `typeof g.top === "number"`.
- **N2** `scripts/residents/human.ts:45`: `HumanWork.deep`'s type leaves out `topPrices`. The body carries it only through the spread,
  and no test covers the loop posting it.
- **N3** `fairplay-duel.ts:150`: `humanPlayed` stays at `L`, so the case page's "a person finds this N%" is the watch level's for a review
  read at the top.
- **N4** The hold while top prices wait (R9) and `priced`'s level check (R8) are unpinned too. Both are low risk: `T` never changes.
- **N5** The past-range watch reads an anchored game at the top too (`aboveWatchRun`), while the comments say "its watch within the
  range".

## The second pricing, as asked

- **Hold:** the hold only stops a fall. It ends on a failure (`hf`) or when the game leaves the window, and a player can't stall it: only
  our program prices. A ply skipped without failing holds the level until then, as `L` does today.
- **Late prices:** late prices give a watch-only read, so they mean a delay.
- **Trust:** `T` reuses the devices' classes, so there's no new trust surface.
- **Cost:** about 2 s more per anchored side, and about 80 ms of Maia per deep ply against 7.6 s. Most pool games become anchored; it's
  still about 1%.
- **Pool sim:** the honest 28.6 per 1,000 as an upper bound for real players is fair. `lockTimes` 2 holds there (0 of 15,363 locked).

**Revert-probes.** Each line was reverted alone and the touched tests run. The read at the top (R1), the one-game path (R2), the 2nd/3rd
check (R3), past the range (R4), `T` at settle (R5), the POST (R6), `dht` (R7), the list (R11), the deep list (R12) and the deep check's
pricing (R13) each fail a test. R4b, R8, R9, R10 and R14 fail none.
