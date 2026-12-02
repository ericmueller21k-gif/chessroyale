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

**The sim disagrees (for the director and Eric):** at these settings `reports/fairplay-duel.md` puts its held-out honest people at 105 per
1,000 (was 6), improvers 470 to 530 (were 24 / 48), returning 369 (58). Its people are Stockfish at a reduced skill, which weakens itself by
picking among its own top moves: it plays the engine's 2nd/3rd choice by construction and reads more engine-like than any real player
(variants in the report). The brief and Fable's point 10 say to set bars on real people; on real people these settings review no one. If
you'd rather keep the sim's bars: `fast` back to 11 / 15, `levels` to 12 / 20 and `second.review` off (999), and the sim reads 5.5 (a
variant run), with the 2nd/3rd check as a watch only. The sim's deep-check queue
grows to ~1,260 sides a day ($3.71) because nearly all its Stockfish people reach watch; real clean players reached none.

**Player-visible:** none (the review page's reasons and the reviewer's brief). **Stored data:** none new (the server reads `control`).
**Checks changed:** anticheat `duel-fairplay.test.ts` (moved from core by #1139): "the evidence alone decides" now isolates the run's bars with hard finds off (the
part-time games' rare finds would also make a watch with a bar); "a person's game of the same length doesn't cross" reads 16 best moves
where people find them half the time instead of 24 (24 read 9.9 against the new bar of 8; no real clean game passed 5.8). Added: the 2nd/3rd
model, timing (person, relay, time trouble, untimed games), clocks and speeds, hard finds (off as a flag; with a bar, only past
`minExpected`). Server tests unchanged and passing.
**Proved:** typecheck; anticheat, core and server unit tests (2,557, after merging main with #1139); the real-data analysis at the final settings; one pooled sim run (400 players).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsbHChfM1H3GVcyDfL
