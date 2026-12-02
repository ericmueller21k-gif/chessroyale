1 v 1 fair play on real games: the bars set on real players, an engine's 2nd or 3rd choice, timing and hard finds as facts (brief
`notes/briefs/duel-detection-real-games.md`; decision `docs/decisions/2026-12-02-anticheat-real-games.md`, its definition of done pushed
before any numbers; report `reports/anticheat-real.md`). FULL lane (fair play, settings).

**The data:** Lichess's open database for May 2026 (CC0), 62.9 million rated games on our clocks; a hashed eighth of all players plus every
titled one; 40,000 of them labeled from Lichess's public account data within its API's limits (722 marked, 249 marked and gone). Each
sampled player's games run through our own judge (top 8 at 250,000 nodes, the app's WebAssembly build), Maia's pricing at the level the
check reads them against, and `duelLevel`, replayed game by game. The last 6,872 sides ran on GitHub Actions (batch runs 46853727622,
46879735280) from a shard file with no names, ids, times or labels. The cache is never committed; the report has counts only.

**Definition of done:**
1. False reviews ≤ 5 per 1,000 clean players over 30 games: **met.** 0 of 236 at random, 0 of 51 fast improvers, 0 of 108 new accounts
   (95% range 0 to 16 per 1,000 on the 236); none at watch either. A fitted tail: 0.3 to 0.4 per 1,000 at the new bars.
2. ≥ 90% of marked-and-gone reviewed within 10 games: **not met, and not readable on Lichess's marks.** 8% (21% of those whose results were
   far above their rating; 0% of the 35 sandbagger-like). Their games give the check ~8 counted moves each (half their moves come after the
   game is decided) and many look like smurfs or sandbaggers. Engine users planted on real positions: every move 93% within 10, 87% within 5.
3. New checks ship only if they add catches at a bar ≤ 0.5% of clean players cross: the 2nd/3rd-choice check does; hard finds and timing
   don't, so they're shown to the reviewer and never flag; the mistake level doesn't separate and stays out.

**What changed**
1. **Bars on real players:** `fast` 8 / 11 (was 11 / 15), `levels` watch 10 / review 14 (was 12 / 20). Clean players' highest: one game
   5.8, run 7.3. Past Maia's range unchanged (lowering it broke the #1126 review's N3 guard and gained little).
2. **An engine's 2nd or 3rd choice** (anticheat `duelSecondChances`, `duelSecondRatio`; `second` watch 6, review 20): a mixture against a
   player on the judge's 2nd/3rd best, from the check's own `near` and `sound`. Real clean max 2.5; the planted chooser reads 55 over 10
   games and is reviewed within 10 whenever within Maia's range (69% of all), where the old check reviewed 1%.
3. **Hard finds** (anticheat `duelFinds`, Eric's idea) and **timing** (anticheat `duelTiming`, Fable's idea 1; each game's speed and each move's
   clock from the stored control and think times: `duelSpeedOf`, `duelClocks`, the server's `inputOf`): in `signals` for the reviewer,
   bars off. Hard finds separate the marked players best (AUC 0.73) but as a watch caught no one the level didn't. Timing adds to accuracy
   on Lichess's evaluations over 40 games (31% vs 17% caught at a 1% bar) but separated too weakly over 10 games on our numbers (0.58).
4. **Pipeline** `packages/sim/scripts/anticheat-real/` (scan, labels, judge with a `batch` mode for Actions, timing, analyze).

**The sim disagrees (for the director and Eric):** at these settings, after the review's fixes (batch run 46921333794),
`reports/fairplay-duel.md` puts its held-out honest people at 67 per 1,000 (was 6; 105 before the fixes), improvers 244 to 415 (were 24 / 48;
470 / 530 before the fixes), returning 306 (58; 369). Its engine user on the 2nd or 3rd choice is reviewed 51% within 30 games (100% before
the fixes) and is at watch within 5 every time: as it climbs, its games read as anchored and count toward the watch only. Its people are Stockfish at a reduced skill, which weakens itself by
picking among its own top moves: it plays the engine's 2nd/3rd choice by construction and reads more engine-like than any real player
(variants in the report). The brief and Fable's point 10 say to set bars on real people; on real people these settings review no one. If
you'd rather keep the sim's bars: `fast` back to 11 / 15, `levels` to 12 / 20 and `second.review` off (999), and the sim reads 5.5 (a
variant run), with the 2nd/3rd check as a watch only. The sim's deep-check queue
grows to ~1,310 sides a day ($3.84) because nearly all its Stockfish people reach watch; real clean players reached none.

**Player-visible:** none (the review page's reasons and the reviewer's brief). **Stored data:** none new (the server reads `control`).
**Checks changed:** anticheat `duel-fairplay.test.ts` (moved from core by #1139): "the evidence alone decides" now isolates the run's bars with hard finds off (the
part-time games' rare finds would also make a watch with a bar); "a person's game of the same length doesn't cross" reads 16 best moves
where people find them half the time instead of 24 (24 read 9.9 against the new bar of 8; no real clean game passed 5.8). Added: the 2nd/3rd
model, timing (person, relay, time trouble, untimed games), clocks and speeds, hard finds (off as a flag; with a bar, only past
`minExpected`). Server tests unchanged and passing.
**Proved:** typecheck; anticheat, core and server unit tests (2,557, after merging main with #1139); the real-data analysis at the final settings; one pooled sim run (400 players).


## Review fixes (the #1155 review: `review.md` on `review/anticheat-real-games`)

Decision: `docs/decisions/2026-12-02-anticheat-real-games-fixes.md`. Each fix has a test that fails without it (revert probes below).
- **M1:** the lock doubles the 2nd/3rd check's review too (`duelLockSettings`; settings' and decide.ts's comments). Pooled at 20, a player
  is no longer locked by reading 20 again in the pool.
- **M2:** an anchored game counts toward the 2nd/3rd check's watch only, as the main check's (`signals.second.evidence` makes the watch,
  `reviewEvidence`, over the games not anchored, the review). **Real improvers re-read anchored** on GitHub Actions from a throwaway
  branch (`anchored.ts`; runs 46902035451, the month's scan, and 46905060428, the judging): 103 clean improvers (of 1,688 sampled players with 80+ games who climbed past the anchor:
  their games 51 to 80, 3,090 games, 785 anchored) **none reviewed or at watch**; highest one game 4.9, run 9.0, 2nd/3rd 4.7 (watch 6).
- **S1:** the review page shows `signals.second`, `rareFinds` and `timing`; `DUEL_ABOUT` names the 2nd/3rd check; the 1 v 1 tab lists reviews
  first, then by the level's strongest reason (`signals.strongest`: evidence over its own bar), and its Evidence column shows that reason.
- **S2:** hard finds' and timing's "never" is `null` (was 999).
- **S3:** within Maia's range the 2nd/3rd check (and hard finds) read the deep check's numbers where it read a game.
- **S4:** the report's "What the numbers don't show": the two-in-a-row path, an active player's yearly exposure (0.4% at a game a day,
  1.2% at three, 4% at ten, extrapolated), the within-range sample (~175, 0 to 21 per 1,000), the sim's prepared players and why, Maia's
  levels on Lichess's ratings against our pool's. Two narrowed with the re-read's data: two in a row on clean pairs peaks at 4.6 (bar 11).
  **Engine preparation planted on real players** (the judge's best on their first counted moves after theory, every game): reviewed 942 per
  1,000 at eight a game (874 at the old bars), 602 at four (243 old), 29 at two. **For the director and Eric:** memorized engine lines read
  as engine use; real players' own lines past public theory recur for only 0.05 to 0.21 moves a game, so no bar changed. The option if deep
  preparation is a kind to keep: leave out moves that repeat a player's own earlier games past theory (a named later item).
- **S5 (privacy):** **squash-merge this PR**: `0474b0af` and `5cf8e399` added the shard file, `fa6087a2` deleted it, and a merge commit
  would keep the blob in `main`. `judge.ts`'s advice, the report's how-to and `.gitignore` now say batches run from a throwaway branch.
  The re-read's runners sealed their output under a key made for the run (private half never left the box); its plan (game time, clock,
  both ratings, side, level) was only on `claude/anticheat-anchored-batch` (its tip reset after the runs; please delete the branch: this session can't). Drop
  `notes/pr-body.md` before merging.
- **S6:** tests for a review at `second.review`, none under `minGames`, the lock bar, and the server's clocks (with the increment) and speed.
- **Nits:** timing reads the games at the newest game's speed. The 1st + 2nd/3rd mix is a named later item (area page's open items).

**Checks changed (old → new):** anticheat `decide.test.ts` "the lock's bars": also `second.review` doubled and `second.watch` kept (was
neither). `duel-fairplay.test.ts` "hard finds … off as a flag": `finds.watch > 100` → `finds.watch` is null. **Added:** decide "the 2nd/3rd
check's review doubles too"; duel-fairplay "a review at `second.review` … a watch just under it", "never with fewer than `minGames` solid
games", "an anchored game counts toward its watch only", "within Maia's range it reads the deep check's numbers", timing "never flags while
its bar is null", "a window of mixed speeds"; server "the tab lists reviews first …" and "timing reads each move's clock … and the game's
speed". None removed.
**Revert probes (each turns a test red):** no `second.review` doubling; anchored games in the 2nd/3rd review; the devices' read instead of
the deep check's; no `minGames` guard; no 2nd/3rd review or watch; the mixed-speed filter; the strongest reason without the 2nd/3rd check;
on the server no clocks, no speed, no increment, the old `ORDER BY`.
**Proved (fixes):** typecheck (core, anticheat, sim, server); anticheat, core and server unit tests (2,566).

## Delta review (`review.md` on `review/anticheat-real-games-delta`)

- **Should 3 (a):** a guard for the 2nd/3rd check's review games. At `minGames` 3, two games not anchored and one anchored, every move a
  2nd/3rd choice, read as a watch; with `solidIn` in `secondReview` the test turns red (it read a review on two games).
- **Should 3 (b):** the server's tab test now checks that the Signals column shows the 2nd/3rd check, hard finds and timing; dropping them
  from `duelNumbers` turns it red.
- **Should 2:** the duel sim re-run once at the head on GitHub Actions (batch run 46921333794, `fairplay-duel 400 30`, 40 runners, the same
  args as 46890827850). Only `reports/fairplay-duel.md` is committed. Steady held-out people 105 → 67 per 1,000; improvers 470 / 530 →
  244 / 415; returning 369 → 306; the engine user on its 2nd or 3rd choice reviewed within 30 games 100% → 51% (all at watch within 5);
  the deep check's queue 1,264 → 1,309 sides a day ($3.71 → $3.84). Prepared players, engine users past Maia's range and on every move are
  unchanged. `reports/anticheat-real.md`'s sim table and text now carry these numbers.
- **Nit (`strongestReason`):** a watch from an anchored game or pair over the fast path's bars, or from a run past Maia's range other than
  the one nearest its review bar, now names that path (`readGames` keeps `fastWatchHit` and `aboveWatchRun`). Before, an anchored game's
  watch named no reason at all.
- **Left as they are:** should 1 (squash and the shard's exposure) is the director's call. The nits on the 2nd/3rd bars against the deep
  check's group and `inR.solid` against `dev.solid` need no change now.

**Checks changed (old → new):** anticheat `duel-fairplay.test.ts` "a game anchored below who they are now counts toward a watch only": also
checks the one anchored game's strongest reason is "one game" past `fast.one` (was not checked). Server `fairplay-duel-detection.test.ts`
"the tab lists reviews first …": also checks the 2nd/3rd, hard-finds and timing readings in the Signals column (was not checked).
**Added:** duel-fairplay "a review needs `minGames` solid games not anchored: two not anchored and one anchored is a watch". None removed.
**Revert probes (each turns a test red):** `solidIn` in `secondReview`; the readings dropped from `duelNumbers`; the strongest reason
without the fix (it read null).
**Proved (delta):** typecheck (every package); anticheat and the server's fair-play tests (240 of 240 in 12 files); one sim run on GitHub
Actions.

https://claude.ai/code/session_01JuCWRuPpvjpkJLcU3sM3cR

---
_Generated by [Claude Code](https://claude.ai/code)_
