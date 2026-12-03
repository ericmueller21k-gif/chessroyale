## 1 v 1 fair play on real games at scale: 5,125 random clean players, 1,100 improvers, 1,000 new accounts, 600 in 1+1

Full lane (fair play). Brief: `notes/briefs/anticheat-real-games-scale.md`. Players see nothing new, and no setting changes: timing's
bullet numbers went back to blitz's after the review (rule 4 is unread, below). What would be measured, and when a bar would change
here, were pushed before any number was read (`docs/decisions/2026-12-02-anticheat-real-scale.md`); its "What came of it" says what the
rules gave. The full numbers: `reports/anticheat-real.md`, "At scale (Dec 3)".

**Squashed (the review's M3):** this PR is one commit on main, the final tree of `claude/anticheat-real-scale` (#1198, closed, at
`73de141a`). That branch's first wording named exact climbs, ratings and game numbers of real clean players; the squash keeps it out of main's history.

### What changed

- `reports/anticheat-real.md`: the "At scale" section, first. The first run's text stays as it was, with a line where the scale run
  narrows one of its gaps, and "How to run it" has the scale run's commands.
- `docs/decisions/2026-12-02-anticheat-real-scale.md`: what came of the rules set beforehand, the call made after the numbers (below),
  and why the report describes reviewed clean players only by kind.
- `packages/core/src/settings.ts`: the timing comment only. Bullet (1+1 and 2+1) still uses blitz's numbers; the comment says why and
  what rule 4 needs.
- `packages/sim/scripts/anticheat-real/scale.ts`: the read's last steps (rule 2 read on the fit half, `READ_BARS` for a proposal's
  catch, the slow total's highest) and, since the review, rule 4's count, the 2+1 timing read, the 99th-percentile fit and the rise's
  spread in `tables`. The rest of the pipeline and the decision note as set beforehand reached main through #1190.
- `docs/areas/fairplay.md`: the bars paragraph, the timing line and the gaps carry the scale numbers.

### Numbers (today's rules on main: #1157 and the slow total, #1190)

- **Random clean players:** 3 of 5,125 reviewed over 30 games, 0.6 per 1,000 (95% range 0.2 to 1.7); at watch or review 2.7. Within
  Maia's range 0.5 (2 of 4,335), past it 1.3 (1 of 790). Reweighted to the month's players 0.29 (0.03 to 1.6).
- **The tail fit, within Maia's range:** 0.48 per 1,000 over 30 games at today's bars; the run's far tail is heavier, and fitted past
  the 99th percentile (picked after seeing it) it gives 0.76, or 0.91 with every path fitted that way. With the past-range path, about
  0.7 to 1.1 overall. The definition of done's limit is 5.
- **Improvers read anchored miss the definition of done:** 6 of 1,100 reviewed (5.5, 2.5 to 12), rapid ones 11 (4.4 to 28), on main's
  rules (5 with #1157 alone, 3 before it). Engine preparation at four moves a game: 888 per 1,000 reviewed (755, 608).
- **New accounts:** 1 of 1,000 reviewed (1.0, 0.2 to 5.6). **1+1 bullet:** 0 of 600 (0 to 6.4), one at watch by the 2nd/3rd check.
- **Clean highest against the bars:** one game 8.07 (bar 8), the run 22.3 (14), two in a row 9.73 (11), the 2nd/3rd check 11.98 (watch
  6, review 20), the slow total's 99.9th percentile 13.0 (14).
- **Marked players and planted engine users** read as the first run's did: the marked and gone 7% within 10 games (16% of those whose
  results stood out), against the definition of done's 90%; an engine on every move 97% within 10 games, on 40% of moves 39%.
- **The rules set beforehand:** no bar up; no joint step down; no bullet bar; timing's bullet numbers unread (rule 4's count needs the
  sealed data).

### The call made here

Rule 2 didn't name which lowered bars it tests. The steps the first run's report tabled lower all three bars together, and the call,
made after the numbers were read, is that rule 2 tests those; they fail. Read as the rule was meant (no clean player newly reviewed),
**the run's review at 12 alone passes all three conditions**, so this call is the only thing that kept a bar from moving here. The
reasons to keep it out anyway: honest improvers go 5.5 → 9.1 per 1,000 (rapid 11 → 20); the run's tail is heavier than the
90th-percentile fit that rule 2 reads (at 10, 7 held-out runs against a range of 0 to 4); with every path fitted past the 99th
percentile the clean rate goes 0.91 → 1.41. Keeping every bar is the safer side for honest players, but proposal 3 should be weighed
knowing the rule set beforehand says yes.

### Proposals for the director and Eric (not done here)

1. **Improvers miss the definition of done, on main's rules** (5.5 per 1,000, rapid 11). This comes from #1157 and the slow total
   (#1190), not this PR: before #1157 they read 2.7, with #1157 alone 4.5. #1190's "real clean players paid nothing in 320" doesn't hold
   at this scale: the slow total adds 1 of 1,100 improvers reviewed and 1 of 5,125 random clean players at watch. The two buy engine
   preparation's catch at four moves (608 → 755 → 888) and the slow total's catch of part-time engine users. Eric's call: keep both and
   measure again on HunChess's own climbers, or give some back.
2. **Keep today's bars.** Measured 0.6 per 1,000, fitted 0.48 to 0.91 within the range; no joint step down meets the rules.
3. **The run's review at 12, not recommended, though rule 2 as meant says yes.** The one lowering with real catch (within 10 games: an
   engine on 40% of moves 39% → 47%, on 30% 10% → 16%), and it reviews no new random clean player; the costs are in "The call made
   here". The slow total shipped Dec 3 for the same users; watch its catch first.
4. **Two in a row at 10, not worth it.** No planted kind gains more than a point within 10 games.
5. **Timing's blitz and rapid numbers from this run** (fit halves of 1,741 and 588 players; rapid's move half a standard deviation in
   three parts). Reviewer facts only. The numbers are in the report.
6. **A wider read past Maia's range:** 1 of 790 reviewed (0.2 to 7.1); every player over 2400 in the month would settle those bars.
7. **An active player's year:** at ten ranked games a day, a 5.7% to 10.5% chance of one false review in a year (blocks of 30 games,
   a slight undercount).
8. **The 2nd/3rd check's watch at 6, kept.**

### Review fixes (review on `review/anticheat-real-scale`, at `a1d0bca`)

- **M3 (pushed first, `5b44bcc`).** Reviewed or watched clean players are described only by kind: speed, a 300-wide band, "a new
  account who climbed several hundred". No exact climb, rating or game number in the report, area page, notes or settings comments. The
  decision note says the sample's hash is public (no salt; Lichess's file and API are public) and why the report keeps to kinds. No salt
  added in code. The live PR body never held those figures. The director squashed the branch into this PR.
- **M1.** The rule 2 record (report and note) now says: two clean players already reach today's bars, so read word for word condition
  1 fails every lowering; read as meant (newly reviewed), the run alone at 12 meets rule 2; the joint-steps call made after the numbers
  is what kept it out, with the review's three reasons. "Fails all three" is now "fails the first two" (6, 9, 10). Every lowering is now
  read the same way, as meant: two in a row alone at 10 fails the third. No bar changed.
- **M2.** `tim()` now counts the players with all seven parts and each part's own count, and `tables` prints rule 4's verdict on the
  all-seven count. That count needs the sealed data, which I don't hold, so `timing.clean.bullet` is back to blitz's (main's values),
  rule 4 is recorded as unread in the report, the note, the settings comment and the area page, and 1+1's fitted numbers wait in the
  report for the count.
- **S1.** The settings comment and the area page say bullet covers 1+1 and 2+1 alike, and that rule 4 would make 2+1 read 1+1's
  numbers, unmeasured. `tables` now prints the 380 random clean 2+1 players' 10-game timing scores (median, 99th, highest) under the
  setting's bullet and under the 1+1 fit half's. Unread: needs the sealed data.
- **S2.** Improvers are first among the proposals and in "In short": they miss the definition of done on main's rules (5.5; rapid 11),
  and #1190's "real clean players paid nothing" doesn't hold at scale. "Whose range reaches past" and "adds about 0.1" are gone.
- **S3.** "Within Maia's range" sits beside the fitted rate everywhere, with the past-range term (about 0.7 to 1.1 overall).
- **S4.** `tables` now fits past the 99th percentile too (the run table at 9 to 16, pairs at 8 to 10, and the per-30 rate with the run
  or all three paths fitted that way, at today's bars, the run at 12 and 7/10/12) and prints the improvers' rise (median, 90th,
  highest). The report labels the 99th as picked after seeing the tail. I checked by hand that the report's 99th-percentile run table
  follows from one exponential past the run's 99th percentile (6.5, mean excess about 2.2); that `tables` reproduces 0.76 and 0.91
  exactly needs a keyed run.
- **Nits.** Marked players: 2,394, with 36 read in 1+1 too (at least 30 among them). The bands' 23 missing players are named as a
  miscopy that `cands.json` would place (it moves the reweighted rate by under 0.01). Both "within the range" counts are labeled (4,469
  with a game within, 4,335 with none past). `READ_BARS` throws unless it's three finite numbers. `readRecs` reads the newest of the
  whole read and one complete split (parts are now `read-<tag>.p<i>of<n>.json`). The reweighted rate has a stratified range (Fay and
  Feuer's gamma interval over the bands' counts: 0.03 to 1.6; watch 0.9 to 4.4). The year's exposure says it slightly undercounts. "In
  short" has the catch (7%, 16%, against 90%). The timing comparison is flagged as partly in-sample, and `tables` shows the held-out
  half apart. "The tables it pointed to" is now "the steps the first run's report tabled".

**Needs a keyed read of the sealed data (left as is):** rule 4's all-seven count (and with it bullet's numbers); the 2+1 timing read;
the held-out timing comparison; which of 85,012 and the band counts is miscopied; `tables` reproducing 0.76 and 0.91. One
`npx tsx packages/sim/scripts/anticheat-real/scale.ts tables main` on the box with the cache prints all of them.
That read won't happen: the run's private key was on the scale helper's box, which is gone, so these stay unread for good. Rule 4
would need a new keyed run before bullet gets numbers of its own.

### Privacy (the brief's rules)

Nothing committed or uploaded holds a name, a game id, a time or a label, and since the review no exact climb, rating or game number of
a clean player our check reviews or watches. The runs went from the throwaway branch `claude/anticheat-scale-batch` (to delete); every
runner sealed its output under the run's key, whose private half was in the local cache on the scale helper's box, which is gone. The plan names a side only by where its game
sits in the month's public file. Batch runs: 46937263133 (scan), 46950580208, 46985045097, 47005027918 (judging); about 280
runner-hours over 14 hours.

### Checks changed (old → new)

- No test check changed or removed.
- No setting changed against main: `timing.clean.bullet` is blitz's numbers as on main (this branch had set 1+1's before the review).

### Tests run

`npm run typecheck` (passes); the sim package has no test files; anticheat (all, 132, pass). `tables` run on made-up records (no real
data) to check the new code end to end: the 99th fits, rule 4's count, the timing table, `readRecs` picking one complete split, and
`READ_BARS=8/11` refused. Before the review: server `fairplay-duel-detection` and `fairplay-duel` (57); every set read on today's code,
10,255 player sets, none incomplete.

### Delta review fixes (Dec 3, `44386b03`)

The delta review (`review/anticheat-real-scale-delta`) asked for text fixes and a few lines of `scale.ts`; no bar or setting moved.
- **M1.** Rule 4 is closed unread, and the report, the note, the settings comment and the area page say so: the run's private key went
  with the scale helper's box, so the count can't be made from this run, and bullet (1+1 and 2+1) keeps blitz's numbers until a new run
  measures bullet. The note and the report's "The run's own limits" list what stays unread for good: rule 4's count and each timing
  part's own count, the 2+1 timing read, the 1+1 held-out half's timing scores, which of 85,012 and the band counts is miscopied, and
  whether `tables` gives 0.76 and 0.91 from this run's data. 1+1's fit-half numbers are labeled as this run's alone, never to be applied.
- **M2 (text).** The note's last privacy sentence says the first wording still sits on #1198's closed PR and on branches the director is
  deleting, and that Eric has asked for GitHub to purge #1198's commits. Update it once that's done.
- **M3.** The improvers' highest rise reads "over 1,000"; `tables` still prints the exact figure.
- **S1.** The report and the note name #1198 (closed) for the 1+1 numbers, and both "Timing score" rows say they were read with them
  and that main never used them.
- **Nits.** The "about 0.1 per 1,000" clause is gone. `READ_BARS` refuses empty or non-positive fields (`8/11/`, `0/11/14`). `READ_PART`
  needs whole numbers with 0 ≤ i < n, and `readRecs` takes a split only with exactly the indices 0 to n−1. The docstring names the
  parts `read-<tag>.p<i>of<n>.json`.
- **Checked.** `npm run typecheck` passes. `tables` on made-up records only: a whole read, a four-way split, a stale incomplete split
  beside a whole one, a split missing p0 with a stray p3of3 and one with a stray p5of3 (both refused), `READ_BARS` with `8/11/`,
  `0/11/14`, `a/11/12` and `8/11` refused and `7/10/12`, `7.5/10/12` and `5/6/7` read, and `READ_PART` with `4/4`, `1.5/4`, `-1/4`,
  `x` and `0/0` refused.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuEWr25D5Ms8bzaF9T
