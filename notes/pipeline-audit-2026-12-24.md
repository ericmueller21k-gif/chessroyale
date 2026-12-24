# Pipeline audit, bloat sweep (Dec 24, 2026)

Read-only. Code at `origin/main` 9e3a9a53 (#1792, Dec 24 11:39 CST), compared with Dec 21 (`notes/pipeline-audit-2026-12-21.md`, base
3cbe17d9). **194 merges in 3.5 days, about 55 a day** (Dec 21's period: 24 a day). Features since: seven champions with their shop, tab and
capsule, the five tutorials, the languages' words through `t()`, the dungeon's server save, two boards in the maze, Auto chess between two
people, beta testers, and about 20 layout and flake PRs.

Sources (REST, read only): every `check` and `e2e` run created from Dec 21 05:45 to Dec 24 17:48 UTC (1,302 runs), every job of each, the
`e2e-summary` of every shard (4,963 usable), the plan logs of 398 PR runs, per-test times from two green main runs' logs. Spec times are
medians over a day's main runs (17 on Dec 21, 20 on Dec 24), not three-run averages: one spec swings from 360 to 903 s on the same code. The
bundle: both revisions built side by side. Lines counted with one script at both revisions (scopes differ a little from Dec 21's; its
server test and e2e counts read lower).

## Quick wins (director, under 30 minutes each)

1. **Cap the shard's "Build the app" step at 2 minutes** (`.github/workflows/e2e.yml:152`, `timeout-minutes: 2`). The slow machine showed
   itself there: 223 s, when the other 6,273 builds took 43 s (median), 54 s (p99) and 69 s at most. No test has run by then, so nothing is
   hidden, and the red step names the reason. On #1785's run it would have freed the machine 54 minutes sooner and ended the run at about 37
   minutes instead of 60. Risk: a change that really makes the build pass 2 minutes turns every shard red, which is easy to see. Section A.
2. **Stop the run page from saying "No test failed" when a shard was cut off** (`e2e.yml:243-244`). It said so for #1785's run, but shard 12
   had 14 failed tests, 11 of them failed on the retry too. They look like the slow machine's doing, but a real hang would get the same
   sentence and the same advice to re-run. Change: when the shards are `cancelled`, say a shard stopped before its tests ended and to read its
   log. And keep what it knew: have `e2e/ci-summary.ts` write its record as tests end, and let "Keep the summary" (`e2e.yml:164`) run after a
   cut (`always()`). Today a cut shard leaves no record at all. 30 min, CI config.
3. **Drop two queued jobs.** (a) Skipping e2e for docs-only PRs (Dec 21's H2): 15 runs since Dec 21 changed only docs or other paths no
   browser test needs, at 12 machine-minutes each: 3 hours of 1,409. (b) town-controls' doubling (Dec 21's H1): section D. Saves two helper jobs.
4. **Put the `full-e2e` label on when a PR is ready, not when it opens** (`notes/tools/open-pr.sh` adds it at opening). A labeled PR runs all
   180 specs on every push: 121 labeled runs, 74 of them replaced by a later push of the same branch (280 of 1,409 PR shard-hours). About 44%
   of unlabeled runs are full anyway, so the estimate is 55 shard-hours in 3.5 days (4%). The head that merges must still have its full run,
   so the gate is the same; the risk is forgetting the label, so the merge step should check for it.

## Helper PRs, ranked

1. **Load the champions on demand.** The main chunk is 2,504 kB (881 gzip), **+22% in 3.5 days**. The seven champions' drawings, lines, sounds
   and effects are 412 kB of its 4,512 kB before minifying, so about 230 kB minified and 80 gzip, and every visitor downloads them on the home
   screen. Cause: `characters/champions.ts:13-28` and `characters/champion-voices.ts:10-21` import all of them, and `godKing.ts:25`,
   `sound.ts:43`, `components/GodKing.tsx:9` and `screens/Settings.tsx:20` import those. Fix: names, prices and tips stay; the rest loads for
   the champion you wear, behind the match's loading screen as `match-load.ts` does for art. 2 hours, targeted lane. Risk: a champion shown
   before he's loaded (shop, capsule, preview), so those screens' specs run. The next champion adds about 33 kB more until this is done.
2. **Dec 21's H3 (load two boards, Santa's match and trades on demand) isn't done** and still applies: `App.tsx:55-58` and `:92`,
   `PublicProfile.tsx:9-10`. Its 100-150 kB estimate stands, not re-measured. Same helper as 1, 1 hour more.
3. **Keep town specs apart when shards are planned** (`e2e/ci-select.mjs:141`, `assign`). It balances time only, so one of today's shards held
   2,306 s of town specs while six held none. In shards with 700 s or more of other town specs, a town spec runs about 17% slower than alone
   (780 and 1,721 measurements) and other specs 5% slower. Estimate: 600 s of test time a full run (1.3%), and calmer town specs. 1 hour, the
   `ci-select` tests. Risk: low; which specs run doesn't change.
4. **Try 18 shards for main's full run only** (`e2e/ci-select.mjs:26`, now 15 for main and PRs alike). The plan is even (27 minutes each) but
   machines differ by 20%, so the slowest shard takes 36. Estimate: 36 → about 31 minutes, for about 5 more machine-minutes of setup a run.
   Risk: with the pool full (section C) it only moves the wait to PRs. After 3, for a day, then measure.

## Needs Eric (each one lowers what the tests cover, so none is a quick win)

- **The tutorials' walks**: 3,650 s, 8% of the suite. Each part is walked by the box rule in both projects (1,137 s), by the "stands still"
  rule at three computer windows (1,029 s), and by its own play test. The two rules overlap on a computer (`e2e/tutorial-box.ts:29` and
  `:176`): both look for the same faults at each step. Folding the box rule's computer half into the other would save about 550 s, but the
  windows only it uses would need a place or be lost.
- **Tutorial play tests on one project** (boss, crowd, squads, town: about 270 s): the same taps on phone and computer.
- **Old branches**: 47 `claude/*` branches (not stills) have tips over 7 days old; 26 are from before December. The director left them on Dec
  21 as possible lost work.
- **Stills kept 7 days after a merge** (his Nov 23 rule): at 55 merges a day that is 125 `stills/*` and 67 `claude/*-stills` branches.
  2 days would cut most of them.

## Trend (Dec 21 → Dec 24)

| Metric | Dec 21 | Dec 24 | Change | Flag |
| --- | --- | --- | --- | --- |
| Lines, app src / test | 368,598 / 62,427 | 398,226 / 70,014 | +8.0% / **+12.2%** | Feature: champions, tutorials |
| Lines, chess src / test | 38,424 / 38,507 | 40,956 / 41,794 | +6.6% / +8.5% | |
| Lines, server src / test | 66,831 / 81,958 | 70,830 / 91,659 | +6.0% / **+11.8%** | Feature: saves, champions, load |
| Lines, core src / test | 22,570 / 9,637 | 23,414 / 9,803 | +3.7% / +1.7% | |
| Lines, anticheat / sim / scripts | 3,976 / 28,884 / 28,064 | 4,089 / 29,577 / 28,694 | +2.8% / +2.4% / +2.2% | |
| settings.ts | 9,229 | 9,639 | +4.4% | |
| e2e lines / spec files | 69,337 / 153 | 81,987 / 180 | **+18% / +18%** | Feature |
| E2e tests run, full run | 1,543 | 2,080 | **+35%** | Feature |
| Unit tests (static), files | 8,878 in 598 | 9,764 in 668 | +10% / +12% | Feature |
| `unit` job (median) | 544 s | 654 s on Dec 24 before the split | **+20%** | More than the +10% tests: section B |
| **E2e test time, full run** | 34,012 s (phone 22,132, desktop 11,880) | **47,220 s** (29,554; 17,666) | **+39%** | New specs and new tests in old ones; section C |
| **Machine time, main's full run** | 5.4 h | **7.2 h** | **+33%** | Same |
| Main e2e, created to end (median) | 30.9 min (Dec 21) | **57.1 min** (Dec 24); 45.3 over the period | **+85%** | Section C |
| - of it, run only / slowest shard | 28.2 / 27.5 min | 42.5 / 36.3 min | +51% / +32% | |
| PR e2e wall (median; p75; p90) | 28.5; 60.2; not kept | 34.3; 48.3; 69.2 | **+20%**; −20% | |
| `check` wall (median; p75), main | 11.4; 17.4 | 15.5; 21.1 | **+36%** | Before the split; 8.6 after (4 runs) |
| `check` wall (median; p75), PR | 13.2; 26.5 | 13.6; 18.6 | +3%; −30% | 8.9 after the split (9 runs) |
| Red main e2e runs | 14 of 87 (16%) | 23 of 96 (24%) | **+8 points** | Section D: 1 known cause open |
| `waitForTimeout` (calls; ≥ 1 s) | 490; 168 (353 s) | 579; 204 (558 s) | **+18%; time +58%** | One wait is 115 s: section C |
| docs/ images | 475, 180.9 MiB | 475, 180.9 MiB | flat | |
| Tracked files | 374.1 MB (5,152) | 378.9 MB (5,744) | +1.3% | |
| `packages/app/public` | 83.3 MB | 83.5 MB | flat | |
| **Main chunk (min / gzip)** | 2,048 / 720 kB | **2,504 / 881 kB** | **+22%** | Feature code, but loaded by everyone: helper PR 1 |
| Main CSS | 715 kB | 758 kB | +6% | |
| All JS (min) | 7,495 kB | 8,568 kB | **+14%** | Feature |
| Other large chunks (kB) | engine 516; chandy 460; render 426; ChandyDodge 395; openings 350 | engine 516; chandy 461; ChandyDodge 396; render 367; openings 351 | render −14% | |
| PR bodies, median (lines / words) | 26 / 370; 15% over 40 | 31 / 430; **5% over 40** | **+19% / +16%** | No feature reason; still under the cap |
| Decision notes | 165 in 7 days, 5,400 words a day | 189 in 3.5 days, 9,300 words a day | **words a day +72%** | Twice the merges; median 188 → 163, over 250: 17 → 2 |
| Area pages | 14,667 lines | 15,262 | +4.1% | |
| Remote branches | 196 | 284 (125 stills, 151 claude) | **+45%** | Merges, with the 7-day rule |

**Slowest 10 specs now** (Dec 21 → Dec 24, s, both projects): boss-side 1,444 → 1,581; shop 1,238 → 1,298; silly-fit new, 1,199; two-boards
176 → 1,160 (6 → 18 tests); desktop-board 963 → 986; battle-tower-shared 777 → 985; battle-tower 759 → 956; recluse 730 → 924; hollow 317 →
799; boss-challenge 763 → 788. Slowest single tests: multiplayer:19 330 s, desktop-board:684 303 s, town-chat-history:53 279 s (4 minutes of
it a real wait).

**Grew more than 10% without a feature reason:** `unit`'s time beyond its test count, and PR body length. The e2e, `check` and queue times
grew from features, but the cost lands on every PR.

## A. The shard cut at 60 minutes (run 51626087511, shard 12, attempt 1)

- **How often:** one shard cut, one hung. Of 6,131 shard jobs started since Dec 21, shard 12 is the only one cut at the limit. Of the 4,963 with a record, none ran at
  half speed or worse (against the day's median for the same specs: p90 1.20, p99 1.39, most 1.90). One `unit` job was also cut, at its
  15-minute limit (run 51610144588), but its setup ran at normal speed; #1787 has since halved that job.
- **A second machine hung, differently:** run 50952236452's shard 9 (`claude/silly-tips`, Dec 22) held its slot for 68 minutes without
  recording a single step, past its own 60-minute limit, until the run was canceled at 03:29 UTC. No setting in the workflow catches that.
  The director's CI watcher could: a job "in progress" for 10 minutes with no step is a dead machine, so cancel that run and re-run it.
- **This machine** was 4 to 5 times slow from the start: containers 114 s (median 28), `npm ci` 51 s (10), build 223 s (43). It finished 77
  tries (tests and their retries) of a 138-test shard in 50 minutes. Attempt 2 was still running at 17:59 UTC, so whether those 14 tests pass on a normal machine isn't
  known here: check it before merging #1785.
- **What makes one slow machine cost less:** quick win 1 (the machine is let go after about 6 minutes) and quick win 2 (a cut shard's failures
  stay visible). GitHub only re-runs a failed job once the whole run has ended, so the run still waits for its other shards. Lowering the
  60-minute limit isn't worth it: a passing shard took 46 minutes on Dec 24.

## B. The unit job in two halves (#1787)

- 13 finished runs since. The longest job fell from 654 s (Dec 24's median before it; p90 861, most 916) to **409 s (most 534)**, about 4 minutes
  less, and far from the 15-minute cut. `check` took 8.6 minutes on main (20.1 before it that day) and 8.9 on PRs (15.9), but part of that is a
  shorter queue in those hours: count on 4 minutes.
- Cost: one more slot a run and about 2 machine-minutes (17.5 → 19.6).
- The halves are even (half 1 301-534 s, half 2 249-405 s). Nothing to rebalance yet.

## C. Why main's run takes an hour

- **The suite grew by 13,200 s.** New spec files are about 7,000 s of it (tutorials 3,650, silly-fit 1,199, dungeon-save 632, pawn-size 545) and
  new tests in old files about 5,750. The 60 spec files nobody edited didn't move (9,442 → 9,517 s).
- **The pool is 40 jobs at once**, not the "about 20" of Dec 21's report: it peaked at exactly 40 every day. It was at 38 or more 45% of Dec 22,
  46% of Dec 23 and 29% of Dec 24. Shards on PRs waited 2 minutes (median), 10 (p75), 23 (p90).
- **Most PR runs are full runs:** 244 of 398 (61%), 121 by label and 123 by a shared file. The most common shared files: `Play.tsx` (13
  branches), `settings.ts` (10), `RaceTower.tsx`, `ShopRoom.tsx`, `account.ts` (8 each). `ShopRoom.tsx` is alone to blame 10 times and
  `OwnBoard.tsx` 7; following `ShopRoom.tsx` through the code, as `traced` does for others, is worth a look, but it changes what runs.
- **Superseded runs:** 200 PR runs were canceled part way (201 machine-hours, 9% of e2e). Runs a later push of the branch made obsolete add up to
  674 of 1,409 PR shard-hours. Fewer pushes to an open PR is the only cheap lever; quick win 4 is the part of it that's free.
- **One long wait:** `e2e/dungeon-santa-arrival.spec.ts:481` sleeps 115 s for `LEAVING.awayMs` (2 minutes). A switch for that one match, as
  `CUTSCENE_HOLD_MS` is for cutscenes, saves about 100 s. Do it when that file is next open.

## D. Intermittent failures on main

23 red runs of 96, 22 different tests. In 5 of the runs a test failed twice; in the rest it passed on the retry.

- **Open:** `languages.spec.ts:174`, the home flake (known, fixed in #1783, waiting for Eric).
- **Seen once with no fix found, quiet since:** `hidden-boss-room.spec.ts:137` ("the bots move", desktop, run 51048445013, 67 main runs since)
  and `two-boards.spec.ts:70` ("nothing moves as one board ends first", desktop, run 51069767772, 64 since). No action.
- **Open on PRs only:** `boss-smoke.spec.ts:100` [phone], Wrangler, passed on the retry twice (runs of `easy-stand-in`, Dec 23 09:34 UTC, and
  `est-rating`, Dec 24 03:37). c746322ce made the test say what it saw; read that the next time.
- **Already fixed:** friends:252, dungeon-save:169, :510 and :646, birdie:417 (two causes), kill-switches:67, stranger:101 and :849,
  town-chat-box:535, champion-capsule:123, landing:604, alfil:32, maia:348, tutorial-box (tower, and the boss until "watch"),
  town-street-render:515, timber:65, crate-banner:508, and town-afk (Dec 21's open one: 43489c88e, a random name tag the filter refused; matched
  by time and subject, not reproduced). recluse:92 hasn't come back.
- **Dec 21's H4, the starved-runner study, can close.** Shards on machines at least 10% slow had a red or flaky test 4.0% of the time (43 of
  1,073), the others 2.0% (76 of 3,890). Slow machines about double the odds (less, really: a failure
  lengthens its own shard), but two thirds of the failures came at normal speed, and each fix
  above was in the test or the game.
- **Dec 21's H1, town-controls "doubled", can close.** Nobody edited it. Its daily median is 504 to 597 s, and on the same code single runs go
  from 360 to 903 s, so one run a day read as a trend. Part of the swing is its neighbors: helper PR 3.

## What Dec 21 queued

- Q1 and Q3 (stills under `claude/`): done (#1590, and the line in rules-common). The 67 left are under 7 days old.
- Q2 (`ci-timings.json`): the director skipped it, since CI uses main's last green run. Still right.
- H1, H4: not done; close them (section D). H2: not done; drop it (quick win 3). H3: not done; still worth it (helper PR 2).
- Carried, unchanged: the migration checks when the boss migration closes, desktop-board's time (986 s, a guard test), folding the town's
  measuring scripts, `claude/trailer-v2`.

## What came of it (the director, Dec 24, 18:10 UTC)

- **Quick wins 1 and 2:** #1793. **3:** both jobs dropped. **4:** taken (RULES.md: `full-e2e` goes on when a PR is ready for its last run).
- **Helper PRs 1 and 2:** one job, claude/load-on-demand.
- **Helper PR 3 (town specs kept apart): checked first and dropped.** On 40 green main runs a town spec with 700 s or more of other town specs beside it runs 7% slower (4 to 11%), not 17%: a slow machine
  inflates a spec and its measured neighbors together. Spreading them would save 160 to 360 s of 48,000 (0.3 to 0.8%) and perhaps 90 s on the slowest shard. Don't queue it again without new numbers.
- **Helper PR 4 (18 shards on main): not now.** About 5.5 minutes off main's run for 5.5 more machine-minutes, but in 7 of 16 runs a shard already waited 10 to 36 minutes for a machine.
