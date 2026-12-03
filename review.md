# Review of #1198: 1 v 1 fair play on real games at scale

Branch `claude/anticheat-real-scale` at `a1d0bca` (full lane: fair play). I read the diff against main, the decision note's history
(`git log -p`), `scale.ts`, `duelTiming` and the timing settings. I recomputed every Wilson range, the reweighting, the year's exposure
and the tail table's internal consistency. Read-only: I ran nothing against the sealed data.

**Verdict: FIX FIRST.** Fixing all three Musts means changing text and one count. No bar has to move.

## What checks out

- **The rules came before the numbers.** `b10ab2e` (Dec 2, 18:14 UTC, already on main through #1190) holds the four rules as first
  pushed. The first scale numbers on this branch arrive in `8d57153` (Dec 3, 01:35). `fa94a4c` only adds "What came of it". No rule's
  wording changed.
- **The Wilson 95% ranges** in the report and on the area page are all right. I recomputed 3/5,125, 14/5,125, each band, each speed,
  within and past the range, N, I under all three rule sets, I by speed, I's new accounts, B, and the proposal's 10/1,100 and 7/357.
- **The reweighting** is right: 0.29 for reviews and 2.2 for watch-or-review, from the band counts and the band rates.
- **The year's exposure** (0.6/1.7/5.7%, and 1.1/3.3/10.5%) follows from 0.48 and 0.91 over 365/30 blocks a year.
- **The tail table is internally consistent.** The one-game rows fall by about 3.1× a point, so the mean excess is about 0.88. The
  per-30 sums are about right too: 0.41 + 0.05 + 0.02 makes the 0.48, and the 99th-percentile run's 1.5/4,469 makes the 0.76.
- **The Poisson range** (`scale.ts:1025-1038`) is correct for these means; I hand-checked λ = 0.9, which gives 0 to 3.
- **`READ_BARS` really takes effect.** `duelLevel` reads `d = FAIRPLAY.duel` at call time, and nothing in `duel-fairplay.ts` caches a
  bar at module level.
- **Rules 1 and 3** are read correctly.
- **No names, game ids, times or Lichess labels are in the diff.** The deleted `notes/pr-body.md` (`fa94a4c`, then `5810b82`) holds
  nothing beyond the report. (The report's own quasi-identifiers are M3.)
- **The settings change can't flag anyone.** `timing.watch` is still null, and `duel-fairplay.ts:1050` and `:1126` gate on it.
- **CI.** When I read it, `check` was queued and the e2e shards were still running.

## Musts

**M1. The rule 2 record says the pre-set rule rejects every lowering. On the reading the rule was written for, it passes the run at
12.**
`docs/decisions/2026-12-02-anticheat-real-scale.md:57,61-65`; `reports/anticheat-real.md:265-275`

- **Scenario.** Condition 1 says "no random clean player within the range reaches the lowered bar". Two within-range clean players
  already reach today's bars (the rule 2 table's row for today shows 2). Read literally, no lowering can ever pass condition 1, so the
  condition can't tell one bar from another.
  - The rule was written when 0 of about 175 had been reviewed, so it means "no clean player newly reviewed".
  - On that reading, the run alone at 12 meets all three conditions. It reviews no new clean player or new account (report:283-284).
    The fit half reads 0.50 ≤ 1, and every held-out count is inside its range. Catch within 10 games rises 8, 6 and 7 points.
  - So the joint-steps call, made after the numbers, is what kept the run at 12 out of this PR. The note says the opposite: "It changes
    nothing here", and "Read on rule 2's terms anyway, none would pass".
- **The two readings are applied unevenly.** The run at 12 "fails the first" on the literal reading. Two in a row at 10 "fails the
  third" only, though on the literal reading it fails the first too.
- **"The next step (6, 9 and 10) fails all three" is unsupported** (note:57, report:267). No catch is reported at 6/9/10. The run at 12
  alone already adds 8 points, so condition 3 almost certainly holds there.
- **Fix: text only.**
  - Say that on the "newly reviewed" reading the run alone at 12 meets rule 2. The call that rule 2 tests joint steps, made after the
    numbers, is the only thing that kept it out of this PR.
  - Give the reasons to keep it out anyway:
    - honest improvers go from 5.5 to 9.1 per 1,000 reviewed, and rapid improvers from 11 to 20;
    - the run's tail is heavier than the 90th-percentile fit (the held-out runs at 10: 7 measured, against a range of 0 to 4);
    - the clean rate goes from 0.91 to 1.41 with every path fitted past the 99th percentile.
  - Change "fails all three" to "fails the first two".
  - Keep "no bar changed". It is the safer side for honest players. But the director and Eric should weigh proposal 2 knowing that the
    rule set beforehand, as meant, says yes.

**M2. Rule 4's count, 301 players "with the seven parts", is never counted. The rule's margin is one player.**
`reports/anticheat-real.md:33,220-221`; `packages/core/src/settings.ts:6188-6190`; `docs/areas/fairplay.md:420`;
`packages/sim/scripts/anticheat-real/scale.ts:1109-1117`

- **Scenario.**
  - `tim()` prints `n: rs.length`, which is the size of B's fit half. 301 of 600 is just what the hash split gives.
  - Each part's mean and spread is taken over the players for whom that part is a number. `duelTiming` leaves a part null below
    `minMoves` 60, `minScored` 30, `minRecaptures` 6 or `minSlow` 8. Over ten 1+1 games, some players will lack `recap` or
    `slowGood`.
  - Rule 4 needs "300 or more of them have the parts". If two of the 301 lack any one part, the rule says keep blitz's, and this PR's
    only setting change goes against the rule set beforehand.
- **Fix.**
  - In `tim()`, count the players with all seven parts, and each part's own count, and print them.
  - Apply rule 4 to the all-seven count.
  - If it's under 300, keep blitz's and say so in "What came of it".
  - If it's 300 or more, write the counts (and each part's) in the report and the settings comment.

**M3. The report describes real, unmarked players whom our check reviews, in enough detail to find them cheaply. The repo is public.**
`reports/anticheat-real.md:27-28,85-89,163-164,184-186`

- **Scenario.** Anyone can redo the sample:
  - The eighth is `fnv1a(name.toLowerCase()) % SAMPLE_MOD === 0` (`common.ts:29-30`), with no salt.
  - N's order is `fnv1a(name + "#new")` (`scale.ts:403`).
  - Both are public, and so are Lichess's May 2026 file and its account API.
- **The filter needs no engine:** an account made in May 2026, playing rapid, whose first rapid game was at 1500 and whose 30th sits
  at 1500 + 667 = 2,167, in the sampled eighth, among the first thousand or so in N's order. That likely leaves one account. The report
  then says our check reviews it for engine use, and that Lichess hasn't marked it.
- **The same holds for others:**
  - "a rapid new account who climbed 431 … reviewed at game 22";
  - "a blitz player who climbed 408 reads 33";
  - "about 2,000, who climbed 82 … game 12".
- **How this sits with the note.** The note's privacy rule (no name, game id, time or label) is kept to the letter. But the brief's
  "nothing identifying" is not kept.
- **Fix.**
  - Describe reviewed or watched clean players only by kind: speed, a 300-wide band, "a new account who climbed several hundred". Give
    no exact climb, rating or game number.
  - Keep the exact figures in the sealed cache.
  - `fa94a4c` already holds them on a public branch, and a merge commit keeps that in main's history. Whether to rewrite the branch (the
    author's own) before merging is the director's call.

## Shoulds

**S1. HunChess's 2+1 now reads against 1+1's timing numbers.**
`settings.ts:6208`. `duelSpeedOf` makes 120+1 bullet (the 1 v 1 controls list "bullet-blitz" 120+1, and
`duel-fairplay.test.ts:888` says so too).

- **Scenario.** Rule 4 named 1+1, so the change follows it. But a 2+1 player makes fewer instant moves than a 1+1 player:
  - 1+1's `fast` mean is 0.362, where blitz's was 0.271.
  - Read against 1+1's mean, that lower share adds to their score (sign −1).
  - The same goes for `cv` and the 4 s "slow".
- **Effect.** Timing never flags, so the cost is a reviewer reading an honest 2+1 player's timing as more relay-like.
- **Fix.**
  - Report the 380 random clean 2+1 players' timing scores (median, 99th, highest) under the new numbers and under blitz's.
  - Say in the settings comment and on the area page that 2+1 reads 1+1's numbers. If 2+1 reads clearly higher, keep blitz's for
    2+1 by splitting the speed.

**S2. The improvers' rate is past the definition of done, and the report understates it.**
`report:29-32,300-305`

- **Scenario.**
  - The definition of done (`2026-12-02-anticheat-real-games.md:21`) is at most 5 per 1,000 clean players reviewed over 30 games.
  - Improvers read 5.5 per 1,000, with rapid improvers at 11.
  - "Whose range reaches past the limit" suggests that only the upper end does; in fact both point estimates are past it.
  - "Add about 0.1 per 1,000 to the overall rate" makes the miss sound small.
- **The slow total's own rule fails at this scale too.** #1190's condition ("reviews no clean player today's rules don't", 0 of 320) is
  broken here: it adds 1 of 1,100 improvers reviewed and 1 of 5,125 random players at watch.
- **Fix.**
  - Say plainly that improvers miss the definition of done (5.5; rapid 11), on main's rules from #1157 and #1190 rather than this PR's.
  - Say that #1190's "real clean players paid nothing" doesn't hold at scale.
  - Put this first among the proposals for Eric.

**S3. The "fitted 0.48 to 0.91" leaves out the past-range path, and sits beside a measured 0.6 that includes it.**
`report:34-36`; `fairplay.md:429`

- **Scenario.** The fit is over `!allAbove` only (`scale.ts:979-991`). Past the range, 1 of 790 was reviewed, which adds about
  790/5,125 × 1.27 ≈ 0.2 per 1,000. Rule 1 is unaffected.
- **Fix.** Write "within Maia's range" beside the fitted rate, or add the past-range term (about 0.7 to 1.1 overall).

**S4. Headline numbers aren't produced by the committed script.**
`report:128-141` (the 99th-percentile fit, 0.76 and 0.91, which carry the year's 10.5%), `report:222-224` (the timing scores "with
blitz's", 5.9 and 16.9), `report:170-171` (the rise's 90th and highest), and the per-player details.

- **Scenario.** `tables()` fits only past the 90th percentile (`scale.ts:973-977`). These numbers came from one-off reads of the
  sealed data, so nobody can reproduce them from `tables`.
- **Fix.**
  - Add the 99th-percentile fit and its per-30 rate to `tables()`.
  - Say that the 99th threshold was picked after seeing the run's tail. That's fine for a pessimistic bound, but it should be
    labeled.

## Nits

- **Marked players are double-counted** (`report:9`). "2,430 marked players" is 2,394 plus 36 reads in 1+1, but only 2,400 marked
  accounts were labeled (`report:53`), so at least 30 of the 36 are the same players. Write "2,394 (36 read in 1+1 too)".
- **The band counts don't add up** (`report:47-48`). 18,443 + 22,310 + 24,011 + 15,429 + 4,263 + 533 = 84,989, not 85,012. Name the 23
  missing players.
- **Two different "within the range" counts.** The rule 2 table's "within the range" is `!allAbove`, meaning some game within it
  (`scale.ts:1054`, about 4,469 players). The first table's is "no game past it" (4,335). Label which is which.
- **`READ_BARS` fails silently** (`scale.ts:59-63`). `READ_BARS=8/11` leaves `review` undefined, so no run reviews anyone. Check for
  three finite numbers.
- **`readRecs` can mix reads** (`scale.ts:892-897`). It prefers a stale `read-<tag>.json` over newer parts, and it joins parts from
  different `READ_PART` splits. Name the parts with n, or clear old ones.
- **The reweighted 0.29 has no range.** Give a stratified range.
- **The year's exposure undercounts a little.** Disjoint 30-game blocks miss the windows that straddle two blocks, so call it a slight
  undercount.
- **"In short" leaves out the catch:** 7% of the marked and gone within 10 games, against the 90% target (16% where results stood
  out).
- **The timing comparison is partly in-sample** (`report:222-224`). "Read lower with their own numbers" is over all 600, half of whom
  set the numbers. Show the held-out half.
- **The rule didn't point to any table** (`note:61`). "The tables it pointed to": rule 2 as first pushed names no table. The steps are
  the first run's report's tables; say so.
