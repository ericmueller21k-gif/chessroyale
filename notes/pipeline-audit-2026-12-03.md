# Pipeline audit, bloat sweep (Dec 3, 2026)

Read-only. Code at `origin/main` 76b80386 (#1205). Compared against Nov 30 (notes/pipeline-audit-2026-11-30.md, base 7936696a = #1090).
955 commits and 83 PRs merged since (#1114-#1205), over 3.5 days. Features since then: payments PRs 7-11 (refunds, the admin pages,
closed accounts), HunChess AntiCheat (the new `packages/anticheat`, 1 v 1 duel detection, the silent pool, the slow total, real-scale
sims), rank protection, guest limits, mode ranks PR 4, the Weekly Cup (events), the accounts and money audits' fixes, our own chess
sounds, 50 v 50 mid-game votes and standings, the town shop, the layout sweep, tablet portrait, streamer mode, and the batch workflow
(`batch.yml`, sims on up to 40 runners, Dec 2).

Sources:
- GitHub API: every `e2e` and `check` run since Nov 30 05:42 UTC: 75 completed main e2e runs (32 cancelled), 173 PR e2e runs (224
  cancelled by newer pushes), 91 main and 224 PR `check` runs. Job times: all 75 main e2e runs; every third green `check` run (104).
- Per-spec e2e times: the `e2e-summary` artifacts of three green first-attempt main runs today (47142824203, 47119423490,
  47106867354) averaged, against the same three Nov 30 runs the last report used (re-read today; their total reproduces 27,478 s).
- Intermittent failures: the `e2e-summary` artifacts of all 17 red main runs.
- Unit: vitest's `Duration` line of the three `unit` jobs nearest the median job time, plus per-file times from job 144157022641
  (today). The slow file was re-run locally with `--reporter=verbose` for per-test times.
- Bundle: local `vite build` of 76b80386 today (two runs).
- **Method change, LOC:** the Nov 30 revision was re-measured today with one script (`.ts`/`.tsx` under `src`, `*.test.ts(x)` in the
  package) so both columns match; app src reads lower than Nov 30's printed figure because CSS is no longer counted.

## What landed since Nov 30

- **Q1 (parity file off the unit job), done** (check.yml line 69; `boss-step-answers` folded into `boss-kit-parity`, in chess half 2).
  It worked for what it moved, but the unit job grew anyway: a new file is now its long pole (N1).
- **Q2 (cleanup rule follows the names), half done:** `claude/*-review`, `-review-N` and `-delta` are now in the 3-day rule
  (branch-cleanup.yml line 74); `claude/*` fell 94 → 66. Mockups, previews and designs are still not covered.
- **Q3 (dead branches), not done:** `claude/geometry-tolerances`, `stills/trailer-v2`, `stills/reel-music`, `stills/reel-music-fable`
  are all still there.
- **H1 (town.spec slowdown), resolved on its own:** town 1,227 → 974 s, town-chat 1,152 → 839 (#1152's service-worker fix, #1171's
  page clock, #1147's split). Nothing to do.
- **H3 (town-afk:97), no recurrence** in 75 main runs. Nor any of Nov 30's other eight open flakes (welcome-crate:36,
  squads-test-tools:42, recluse:116, zebra:89, battle-tower:907, shop:2065, board-tools:234, public-profile:907). Close them all.
- **H2 (retire migration checks), not done;** desktop-board (889 s) still carried.

## Trend (Nov 30 → Dec 3)

| Metric | Nov 30 | Dec 3 | Change | Flag |
| --- | --- | --- | --- | --- |
| LOC app src / test | 263,762 / 49,016 | 268,329 / 50,507 | +1.7% / +3.0% | |
| LOC chess src / test | 32,584 / 31,288 | 33,214 / 31,439 | +1.9% / +0.5% | |
| LOC server src / test | 33,795 / 42,748 | **42,406 / 52,702** | **+25% / +23%** | Feature: payments 7-11 (purchases +1,083, payments-admin 631), duel detection (fairplay-duel +1,547), events (849), rank protection (290), mode ranks (383); tests to match (duel detection 1,186, refunds 833, accounts-audit 755) |
| LOC core src / test | 16,124 / 7,218 | 17,335 / 7,480 | +7.5% / +3.6% | |
| LOC anticheat (new) / sim | 0 / 10,276 | 3,933 / **20,054** | new / **+95%** | Feature: anticheat sims (pool, real-scale, theory, rank protection) |
| settings.ts | 6,734 | **7,466** | **+10.9%** | Feature: anticheat, payments, events, rank protection blocks |
| scripts/ lines; `frames-*` scripts | 19,077; 38 | 21,707; 38 | +13.8% | Feature: make-sounds.py (own sounds), anticheat real-scale scripts |
| e2e lines / spec files | 55,530 / 134 | 58,130 / 136 | +4.7% / +2 (town-street split in three) | |
| Unit tests (static `it(`/`test(`) | 6,355 in 452 files | 7,042 in 486 files | +10.8% | Feature (the server's new tests) |
| Unit time, CI (vitest Duration, three jobs near the median) | ~396 s (~5,540 tests) | **~450 s (406-458; 5,928-6,116 tests)** | **+13%** | **N1: one file is 235-324 s of it** |
| `unit` job (median; p25, p75; n=104) | 423 s (382, 506) | **482 s (428, 565)** | **+14%** | **N1** |
| Chess halves (job medians) | half 1 383 s; half 2 283 s | half 1 336; half 2 290 | −12% / +2% | half 2 took the parity file (Q1) |
| `check` wall, PR (median; p25, p75) | 8.3 min (6.8, 9.0) | **10.4 (8.2, 16.2; n=224)** | **+25%** | unit +1 min; the rest is runner queue (N2) |
| `check` wall, main (median; p75) | | 10.2 (15.2); today 8.5-92.2 | | Early Dec 3: 38-92 min, queue (N2) |
| E2e test time, full run (3-run avg) | 27,478 s (phone 18,192, desktop 9,286) | 27,478 s (phone 18,033, desktop 9,447) | flat | |
| Slowest 10 specs (s, avg; phone/desktop) | town 1,227; town-chat 1,152; shop 1,027; desktop-board 914; battle-tower 806; recluse 743; town-street 691; boss-challenge 662; dash 648; boss-bar-same 596 | shop 1,000 (741/259); town 974 (677/297); desktop-board 889 (0/889); battle-tower 883 (626/257); town-chat 839 (643/196); recluse 741 (647/94); boss-challenge 695 (582/113); dash 641 (373/268); boss-bar-same 620; boss-side 572 (193/379) | town −21%, town-chat −27%; battle-tower +10% | |
| Other specs moving >25% (≥150 s) | | squads 105 → 298 (+185%); crowd-play 327 → 490 (+50%); town-fixed 241 → 320 (+33%); global-chat 176 → 132; town-street 691 → 252 + render 274 + load 223 (749, +8%) | | squads: 5 → 9 tests (fair play, mode ranks). crowd-play: 13 → 15 (mid-game votes). town-fixed: same 20 tests, three runs 410 / 247 / 304 s: run noise, note only |
| Shards (fastest-slowest, per run) | 823-1,126; 793-1,413; 814-1,269 | 832-1,282; 805-1,033; 657-1,022 | flat | Shard job medians 918-1,054 s: well balanced |
| CI wall, full main run (all; green) | 21.1 min; 21.2 (n=101) | **24.5; 24.2 (n=74; p25 21.6, p75 33.0)** | **+16%** | **Runner queue, not tests: the slowest shard's run time is flat (median ~17.5 min). N2** |
| CI wall, today's main runs (Dec 3) | | 202.8 (red), 142.8, 49.0 (red), 29.6, 27.9, 33.0 (red), 25.5, 24.2, 44.7, 19.3, 19.9, 32.0 (red), 30.1 | | The first two waited 126 and 110 min for runners behind batch sims (N2) |
| CI wall, PR e2e | 19.0 (n=154) | **24.0 (n=173; p25 19.9, p75 36.9)** | **+26%** | Same queue (N2) |
| Red main runs | 28 of 101 (28%) | **17 of 75 (23%)**; 15 flaky only, 2 with a real failure | −5 pts | N3 |
| `waitForTimeout` | 431 in 95 files; 138 ≥ 1 s (301 s) | 440 in 100 files; 140 ≥ 1 s (304 s) | +2% | |
| Remote branches | 220: 122 stills, 94 claude, 0 review, 3 design, main | 269: 124 stills, 66 claude, **75 review**, 3 design, main | +22% | All 75 review branches are under 3 days old (8 Dec 1, 31 Dec 2, 36 Dec 3): the rule is working; it is the review volume (full-lane PRs) |
| docs/ images | 475 files, 180.9 MiB | 475 files, 180.9 MiB | flat | The gate holds |
| Tracked files, total; `.git` clone | 362.0 MB | 367.3 MB; 388 MB | +1.5% | |
| `packages/app/public` | 87.5 MB | 87.7 MB | flat | |
| Bundle, main chunk (min / gzip) | 1,545 / 547 kB | 1,627 / 575 kB | +5.3% / +5.0% | |
| Other chunks (min kB) | CSS 541; boss-blitz 464; you-look 443; stranger-storm.webp 388; openings 351; kits 324; Recluse 312; game-screens 282; Town 251; still.jpg 164; ShopRoom 153 | **CSS 596**; boss-blitz 464; you-look 449; stranger-storm.webp 388; openings 351; kits 324; Recluse 318; game-screens 284; Town 252; still.jpg 164; ShopRoom 153; sound-worker 130; Handbook 56 | **CSS +10.2%**; the rest flat | Feature: events.css (Weekly Cup, 1,078 lines) and styles.css (+1,831: layout sweep, coin pop-up, standings, tablet portrait) |
| Vite build | 15.6 s | 22.7-25.5 s (this container, 4 cores) | not comparable | Different machine; re-measure both revisions in one container next time |
| PR bodies | n=106: median 27 lines, 367 words; 11 over 40, 1 over 60 | **n=109: median 32 lines, 424 words; 32 over 40, 20 over 60**; longest #1193 3,580 words, #1143 3,004, #1192 2,871, #1200 2,346 | **+19% / +16%; over 60: 1 → 20** | **N4** |
| Decision notes | 93 in 3.6 days, 12,877 words (3,597/day); median 131; 7 over 200, 0 over 1,000 | **145 in 3.5 days, 48,217 words (~13,900/day); median 205; 75 over 200, 9 over 1,000**; longest anticheat-anchored-review 2,112, anticheat-real-scale 1,905, anticheat-slow-total 1,460, refunds 1,309 | **words per day +287%** | **N4** |
| Area pages | 9,260 lines | **10,660** | **+15%** | fairplay.md +528, payments.md +369: feature, but see N4 |

**Grew more than 10% with no feature reason:**
- **The unit job** (+14%) and so `check` (N1): one test file, `fairplay-duel-detection.test.ts`, runs 235-324 s by itself on CI.
- **CI wall** (main e2e +16%, PR e2e +26%, `check` +25%) with flat test and shard times: runner queue behind batch sims (N2).
- **PR bodies and decision notes** (N4): the Nov 26 caps' gains are gone in three days.

**Grew more than 10% with a feature reason:** server src and tests (payments, anticheat, events, rank protection), `packages/sim`
(anticheat sims), settings.ts, scripts/, unit test count, CSS (Weekly Cup, layout sweep), squads.spec and crowd-play.spec (new tests).

**Fell:** red main runs (28% → 23%), town.spec (−21%), town-chat (−27%), chess half 1 (−12%), `claude/*` branches (−30%).

## Quick wins (under 30 minutes each, director-sized)

- **Q1. Batch sims leave room for CI** (N2). `.github/workflows/batch.yml`, the runner matrix (line 69): add `max-parallel: 20`.
  Evidence: early Dec 3, up to ~70 batch runners (10 + 30 + 18 + 12 for the anticheat sims) were queued with main's e2e; main runs
  47000726196 and 47028009349 waited 126 and 110 min for shards; 16 of 75 main e2e runs had a shard wait over 5 min (633 runner-queue
  minutes in all), and `check` on main ran 38-92 min in the same hours. A sim of 40 runners then takes twice as long, at a time nobody
  is waiting on it, and main's run (15 shards plus `check`'s 4 jobs = 19) always fits beside it. Not a quality gate: no Eric OK
  needed, though Eric's "Don't we have 40" (Dec 2) is the reason it's 40: say so in the decision note. 10 min.
- **Q2. Mockup branches into the cleanup's 3-day rule** (Nov 30's Q2, its other half). branch-cleanup.yml line 74: add
  `claude/*-mockup*|claude/*-preview|claude/*-design` to the case. 5 min.
- **Q3. Delete `claude/geometry-tolerances`** (carried from Nov 26; its asserts never recurred in 176 main runs since). 2 min. The
  three video stills branches still wait on Eric's yes (the 30-day rule takes `stills/trailer-v2` about Dec 23 anyway).
- **Q4. The briefs point at the caps again** (N4). rules-common.md lines 48-49 already cap the PR body (40 lines) and the decision
  note (10 lines, ~120 words), but of the 207 briefs written or edited since Nov 30, 19 mention the 40-line cap and 5 cite
  rules-common or RULES.md at all. Add one line to the brief template (or the top of every new brief): "Read
  notes/briefs/rules-common.md; its PR-body and decision-note caps apply." 15 min.

## N1. The unit job's long pole is one file

- **Evidence.** `packages/server/test/fairplay-duel-detection.test.ts` (52 tests, 1,186 lines, new since Nov 30) runs 324 s (job
  144157022641) and 235 s (an earlier job, 45 tests) on CI, against a next-slowest file of 36 s (town-paint-lazy). The unit job's
  wall (vitest Duration 406-458 s) is that file plus collect and setup. Locally: 231 s, of which six tests take 155 s: "engine help on a
  move every other game" 42 s, "only 1 v 1's own pooling is released" 39 s, "short games never count toward the release" 20 s, "the
  release: 10 solid pool games" 19 s, "a second pooling within againDays" 19 s, "the release reads every pool game" 17 s. Each plays
  30 games or more through the real SQL path, settling every game (`play(s, 30, dose)`, line 521), and the first plays its 30 games
  twice.
- **Cause, to confirm.** About 1.4 s per settled game in a test means each settle re-reads and re-scores the player's whole window
  (the slow total over the newest 30 games of 90 days, #1190). If so, the server pays the same per ranked 1 v 1 game in production:
  worth knowing before launch, not only for CI.
- **Change.** H1: profile one settle; if detection re-scores every game per settle, keep each game's score once (the fix of the
  cause, which also speeds the server); if the cost is the test's own setup, build the 30-game history once per `describe` (in
  `beforeAll`) and play only the last games under test.
- **Saving.** The unit job falls to about the next-longest work (~200-250 s): `check` about 4 min faster per PR and on main; chess
  half 1 (336 s) becomes its long pole again.

## N2. CI wall time grew from queueing, not from tests

- **Evidence.** The slowest shard's run time is flat (shard job medians 918-1,054 s; whole-suite test time 27,478 s both days), yet
  main e2e wall went 21.1 → 24.5 min (p75 33.0) and PR e2e 19.0 → 24.0 (p75 36.9). Queue per shard: median 3 s, p75 up to 167 s;
  16 of 75 main runs had a shard queued over 5 min. `check`'s jobs show the same (queue p75 187-256 s against a 3 s median). The
  worst hours line up with the batch sims (Dec 2-3: 9 batch dispatches early Dec 3 alone, 2 to 30 runners each) and with the
  day's ~75 PR e2e runs (224 more cancelled by newer pushes, each having started shards first).
- **Change.** Q1 (batch `max-parallel`). Not proposed: cutting e2e's 15 shards (they are balanced and fast once started).
- **Saving.** Most of the +3.4 min median and the 110-126 min outliers; `check` back near 8 min when no batch runs.

## N3. Intermittent failures on main since Nov 30

17 red runs of 75 (23%). 15 were flaky-only; 2 had a real failure, both fixed the same hour (Dec 1 03:45: xp:81 and piece-sounds:24,
both projects, from #1122's own sounds, fixed by #1124 and 29d19c24; Dec 2 20:16: xp:82 desktop, fixed by #1173). 22 flaky or failed
tests in 21 places.

- **Already fixed at their cause (a fix merged after the last red run):** xp:81/82 and piece-sounds:24 (#1124, #1173), town-fixed:224
  (d09327b2), global-chat:248 (0f8f4d0d), autochess:1633 (#1145), smudgy:283 (#1146), town:225 (#1152), live-window:24 (#1158),
  zebra-home:285 (#1162), profile:710 ×2 (#1185, boxes to 0.1 px), grex:285 and crowd-play:328 (#1197). Nov 30's nine open ones: none
  recurred in 75 runs.
- **Still open (no fix found after their last red run; once each in 75 runs):**
  - `fairplay.spec.ts:208` [phone], Dec 3 15:21 (today): the silent pool in ranked 1 v 1, `toBeTruthy` got null. New with #1196 /
    #1200 (anticheat pool); the newest, so the first to look at.
  - `fairplay.spec.ts:207` [phone], Dec 2 10:36: the boss results guard's table, 12 rows expected, 0 found.
  - `town-street-render.spec.ts:244` [desktop], Dec 3 06:49: WebGL context lost, "back" still true.
  - `boss-powers.spec.ts:379` [phone], Nov 30 10:38: Boingo's pie, "play" against "results": the game ended a move early, the same
    pattern as Nov 30's recluse:116 and zebra:89 (now three bosses).
  - `votes.spec.ts:54` [desktop], Nov 30 06:31: "pawns still hidden after 1.5 s". Its third time: fixed by #1058 on Nov 28 and back.
  - `town-street.spec.ts:309` [phone] (now `town-street-render.spec.ts:158`), Nov 30 10:38: your tag not pixel for pixel after a pixel
    ratio change. It compares pixels, so #1185's box helper did not cover it.
  - `autochess-board.spec.ts:559` [phone], Dec 2 04:50: a sale's `buy` attribute; #1140/#1145 fixed the load and the cash-in, not the
    sale.
- **Pattern.** As on Nov 30: 13 of 21 places fixed at their cause within hours. Two repeat shapes are worth one cause each rather than
  one fix per spec: "the game ended a move early" (boss-powers:379, recluse:116, zebra:89) and a fixed wait that a slow runner outruns
  (votes:54's 1.5 s, the third time).

## N4. PR bodies and decision notes are long again

- **Evidence.** PR bodies: median 27 → 32 lines, 367 → 424 words; over 60 lines 1 → 20 (#1193 3,580 words, #1143 3,004, #1192 2,871,
  #1200 2,346). Decision notes: 145 new in 3.5 days, 48,217 words (13,900 a day against 3,597; median 131 → 205; 75 over 200 words,
  9 over 1,000: anticheat-anchored-review 2,112, anticheat-real-scale 1,905, anticheat-slow-total 1,460, refunds 1,309). Area pages
  +1,400 lines (fairplay.md +528, payments.md +369).
- **Cause.** Almost all the long ones are full-lane work (anticheat, payments, the accounts and money audits) whose briefs (207 since Nov 30)
  mostly don't point at rules-common's caps (19 mention the 40 lines, 5 cite the file); reviews' findings are copied into the decision notes and PR bodies (the notes named
  `*-review`, the bodies listing M1-M5, S1-S5, N1-N7).
- **Change.** Q4 (every brief points at rules-common's caps, which are already right). The review's text stays on its `review/*` branch; the PR body links it.
- **Saving.** Each 2,000-word note or body is re-read by every later helper that opens the area: the Nov 30 level saved about
  10,000 words a day of writing and every later read of it.

## Helper-sized

- **H1. The duel-detection test's cost, at its cause** (N1): profile one settle in `fairplay-duel-detection.test.ts`; decide whether
  detection re-scores the whole window per game (fix in `packages/server/src/fairplay-duel.ts`, keep each game's score) or the test
  rebuilds its history per test (`beforeAll`). Opus `xhigh` if the fix is in the server's fair play (a fair-play change, full lane);
  `high` if test-only. 1 h. Expected: `check` about 4 min faster.
- **H2. "The game ended a move early" in boss e2e** (N3): boss-powers:379, recluse:116, zebra:89 all read "results" when the test
  expected "play". One cause (likely the bots' or the boss's reply racing the test's last move on a slow runner, or the shared
  harness's move count) rather than three spec fixes. Opus `high`, 45 min, read-only first.
- **H3. Today's two fairplay.spec flakes** (N3): :208 (silent pool, today) and :207 (boss results guard, Dec 2). Opus `high`,
  45 min, targeted lane (fairplay area).
- **Carried, still open:** retire or sample the migration checks (the layer twins, boss-kit-parity) when the boss migration closes
  (Nov 30's H2, Eric's OK); desktop-board's time (889 s, Nov 26's H1, a guard test, Eric's OK).
