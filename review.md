# Delta review of #1200: 1 v 1 fair play on real games at scale (the squash of #1198)

Commit `ba269fd5` on main's `0a076cac` (branch `claude/anticheat-real-scale-squashed`), full lane: fair play. I read CLAUDE.md, the
area page, the brief, the PR body and #1198's review (`review/anticheat-real-scale` at `08a5dca`, a review of `a1d0bca`), then the diff
against main. Line numbers below are the squashed tree's. This review quotes none of the first wording's figures.

**Verdict: FIX FIRST.** Every Must is text, one word of the report, or deleting branches. No bar or setting has to move.

## What checks out

- **The squash.** One commit whose parent is main's tip. Its five files are identical to #1198's final tree (`73de141a`), and its
  `settings.ts` hunk against main is the same as #1198's against its own base. No earlier #1198 commit is an ancestor of it. The commit
  message has no attribution line and no figures.
- **M3 in the tree.** I searched the five files, and every file in the tree, for the first wording's climbs, ratings and game
  numbers: none is there. The three reviewed random clean players, the reviewed new account, the six improvers and the 1+1 watch are
  described by speed, a 300-wide band and "several hundred". The per-player figures left (8.07, 22.3, 13.4, 1.73, 11.98, 8.05 and the
  like) are evidence values: matching them needs the judge and Maia over the sample, which shows anyone no more than rerunning the
  published pipeline would. The one exception is M3 below. The director's notes hold none of the figures either.
- **M1 (the rule 2 record) is closed.** The report (`reports/anticheat-real.md:284-308`) and the note (`2026-12-02-anticheat-real-scale.md:56-80`)
  give both readings, read every lowering as meant, say the run alone at 12 passes and that the call made after the numbers kept it out,
  and give the three reasons. Each claim matches the rule 2 table: today's 2 reach; 7/10/12 reaches 5 at 1.34; 6/9/10 reaches 28 at
  4.33 with the held-out runs outside; 7/11/14 reaches 5 at 1.22; 8/10/14 reaches 2 at 0.46; 8/11/12 reaches the same 2 players at
  0.50 with every held-out count inside; catch +8, +6, +7.
- **M2 (rule 4's count) is closed in code.** `tim()` counts the players with all seven parts and each part's own count, and `tables`
  gives rule 4's verdict on the all-seven count. On made-up records it printed 267 of 320, the same as my generator's own count.
  `timing.clean.bullet` equals main's (blitz's numbers), and no line of `settings.ts` outside comments differs from main.
- **S1.** The settings comment and the area page say 2+1 is bullet. `score10` (`scale.ts:1158-1159`) is `duelTiming`'s own sum
  (`duel-fairplay.ts:727-730`).
- **S3** is done in every place the fitted rate appears.
- **S4.** `tables` fits past the 99th percentile. The report's run table follows from one exponential past the run's 99th percentile
  (6.5) with a mean excess of about 2.21 (14.5, 9.2, 3.7, 1.5, 0.6), and the 90th's from about 1.43 (7.7, 3.8, 0.9, 0.2, 0.06). The
  per-30 rates follow from those: 0.48, 0.76 (I get 0.77), 0.91 (0.92), 1.41 (1.42) and 0.64. They agree with each other; whether
  `tables` gives them from the data can't be checked now (M1).
- **Ranges.** I recomputed every new Wilson range (3/5,125, 14/5,125, the bands, speeds, within and past, N, I under each rule set and
  each speed, 10/1,100, 7/357, B, 2+1) and the Fay and Feuer interval for the reweighted rates: 0.29 (0.025 to 1.61) and 2.2 (0.92 to
  4.40). The year's exposure (0.6, 1.7, 5.7%; 1.1, 3.3, 10.5%) and the Poisson cells (0.9 gives 0 to 3, 1.1 gives 0 to 4, 2.8 gives 0
  to 6) are right.
- **The report, the note and the area page agree** with each other and with the rules as set: rule 1 no (0.6, 0.2 to 1.7; fitted 0.48
  to 0.91 within the range, about 0.7 to 1.1 overall), rule 2 no joint step, rule 3 no (0 of 600, 0 to 6.4), rule 4 unread. Improvers
  5.5 and rapid 11; preparation 888 and 988; the year 5.7% to 10.5%.
- **No setting rests on an unread item.** The bars are main's, bullet's timing numbers are blitz's, and timing never flags
  (`timing.watch` is null).
- **scale.ts.** `npm run typecheck` passes, and it covers `packages/sim/scripts`. `tables` ran end to end on 3,380 made-up records: a
  whole read, a four-way split, a stale incomplete split left out, `READ_BARS=8/11` and `READ_BARS=a/11/12` refused, and
  `READ_BARS=7/10/12` moving every row that reads the bars.
- **CI** on `ba269fd5`: `check`, unit, chess and all 15 e2e shards passed (the `full-e2e` label is on).

## Musts

**M1. The items that need the run's key are recorded as waiting for a read, never as unread for good.**
`reports/anticheat-real.md:36-38, 51, 62-63, 146, 240-245, 298, 348`; `docs/decisions/2026-12-02-anticheat-real-scale.md:62-65, 86-87`;
`packages/core/src/settings.ts:6243-6245`; `docs/areas/fairplay.md:420-422`.

- **What happens.** Every committed place says the count "needs the sealed data", that rule 4 is "unread until it's made" or "until
  the count is made", that `tables` "prints it", that `cands.json` "would show which", that the held-out half is "shown apart" and that
  proposal 5's counts "come from the keyed read". Only the PR body, which doesn't reach main, says the key went with the scale helper's
  box and none of this will be read.
- **Why it matters.** Main's record leaves rule 4 open. The report keeps 1+1's fit-half numbers "should 300 or more have all seven"
  (`:241-243`), so a later run's count could be used to apply this run's numbers, or someone could wait for a read that can't come. The
  note's privacy paragraph says the exact figures "stay in the sealed cache" (`:86-87`), which no one can open now.
- **Fix (text only).**
  - The note's "What came of it", item 4: rule 4 is closed unread. The run's private key was on the scale helper's box, which is gone,
    so the count can't be made from this run. Bullet keeps blitz's numbers until a new run measures 1+1 under rules written before its
    numbers.
  - The note: one paragraph listing what stays unread for good: rule 4's count, the 2+1 timing read, the held-out timing comparison,
    which of 85,012 and the band counts is miscopied, and whether `tables` gives 0.76 and 0.91 (they agree with the run table by hand).
    At `:86-87`, say that no one can read the exact figures now.
  - The report: the same at `:36-38`, `:51` and `:298`. At `:240-243`, drop "until the count is made" and label 1+1's numbers as this
    run's fit half's, never to be applied (a new run fits its own). At `:146`, `tables` prints these fits for a future run, and whether
    it gives 0.76 and 0.91 from this run's data was never checked. Say the same of the held-out comparison (`:245`), the miscopy
    (`:62-63`) and proposal 5's per-part counts (`:348`).
  - `settings.ts:6243-6245` and `fairplay.md:420-422`: rule 4 was never read (the run's key is gone), so bullet (1+1 and 2+1 alike) uses
    blitz's numbers until a new run measures bullet. Keep the 2+1 caution as a note for that run.

**M2. The first wording is still public, and #1198's review spells out how to find one of the players.**
Branch `claude/anticheat-real-scale` (`73de141a`); `refs/pull/1198/head` (the same commit, which GitHub keeps for the closed PR); branch
`review/anticheat-real-scale` (its `review.md`, M3); branch `claude/anticheat-scale-batch`; the note's `:87-88`.

- **What happens.** The squash keeps the figures out of main, and the note says so. They are still one click from #1198's page and on
  two public branches. The earlier review's M3 quotes them, with the filter that leaves one account, so it reads as a recipe. That is
  what M3 set out to stop.
- **The throwaway branch.** `claude/anticheat-scale-batch` is still there, though the PR body says it's to be deleted. Its plan files
  hold no names or labels, but nothing needs them now.
- **Fix.** This isn't a change to #1200's tree.
  - Before or at the merge, the director deletes `claude/anticheat-real-scale`, `review/anticheat-real-scale` and
    `claude/anticheat-scale-batch`.
  - GitHub keeps #1198's commits under `refs/pull/1198/head` after its branch is deleted. Only GitHub Support can purge them, and
    asking is Eric's call because it's his account, so ask him.
  - The note's last privacy sentence then says where the first wording still is, or that it was purged.

**M3. The improvers' highest rise is an exact climb, and it singles out one real clean player.**
`reports/anticheat-real.md:188` (the figure after "highest"); `scale.ts:1129` prints it.

- **What happens.** Anyone can rebuild the improver candidates from public data: the eighth's unsalted hash, the improver rule and
  the ratings in Lichess's May 2026 file. The rise is public too, so the highest one leads to a single account with no engine. The
  report then says 11 of these 1,100 are at watch or review.
- **Why it matters.** Whether that account is among the 11 can't be checked now, because the key is gone. So the note's own rule
  can't be shown to hold for it: no exact climb of a clean player the check reviews or watches.
- **Fix.** Write "over 1,000" or drop the highest. `tables` can keep printing the exact figure, since its output stays on the box
  that runs it.

## Shoulds

**S1. The report and the note point at a state main never had.**
`reports/anticheat-real.md:121-123` ("the 1+1 numbers this branch first set") and `:240-241` ("This branch first set bullet's
numbers"); `docs/decisions/2026-12-02-anticheat-real-scale.md:64`.

- **What happens.** After the squash, no commit on main holds those numbers, and "this branch" names nothing a reader of main can
  find.
- **Two rows depend on those numbers.** The random clean players' "Timing score" row (`:115`) includes 380 2+1 players read with them.
  1+1's "Timing score" row (`:231`) was read with them too. Main never used those numbers, and with the key gone neither row can be
  read again under main's.
- **Fix.** Write "#1198 (closed) first set 1+1's fitted numbers; these timing rows were read with them, and main never used them", and
  label both rows that way.

## Nits

- `reports/anticheat-real.md:204` still says improvers "add about 0.1 per 1,000 to the overall rate". The arithmetic is right, but the
  PR body says this was removed. `:36-37` already makes the point ("the overall rate barely moves, but as a kind they're past the
  limit"), so drop the clause at `:204` or make it match.
- `scale.ts:59-61`: `READ_BARS` turns an empty field into 0 (`Number("")`). `READ_BARS=8/11/` sets the run's review to 0, and a
  `read` then reviews everyone. Check each field against a number pattern, or require it to be above 0.
- `scale.ts:853`: `READ_PART` isn't checked. `READ_PART=4/4` reads nobody into `p4of4`. `readRecs` (`:898-904`) counts a split's files
  but not their indices, so p1 to p4 of 4 would pass as a whole split with a quarter of the players missing. On made-up files, p0, p1
  and a stray p5 of 3 were taken as a whole split. Require integers with 0 ≤ i < n, and indices 0 to n−1 in `readRecs`.
- `scale.ts:851`: the docstring names the parts `read-<tag>.p<i>.json`. They're `read-<tag>.p<i>of<n>.json`.

## What I ran

- `npm ci`, then `npm run typecheck`: passes.
- `scale.ts tables` on made-up records only (a generator in my scratchpad; no real data was on this box): a whole read, a four-way
  split, a stale incomplete split, a stray index, and `READ_BARS` with 8/11, a/11/12, 7/10/12, an empty value and 8/11/.
- I recomputed by hand the Wilson ranges, the Fay and Feuer intervals, the tail fits from the report's percentiles, the per-30 rates,
  the year's exposure and the Poisson cells.
- Searches: the old figures over the squashed tree and the director's notes; `git ls-remote` for the branches and PR refs; #1198's and
  #1200's bodies and comments (read only).
