# Pipeline audit, bloat sweep (Dec 21, 2026)

Read-only. Code at `origin/main` 3cbe17d9 (#1588, Dec 20 23:45 CST). Compared against Dec 14 (notes/pipeline-audit-2026-12-14.md, base
2b11af03 = #1414). **167 PRs merged in 7.0 days (#1415-#1588), about 24 a day** (Dec 14's period: 16 a day). Features since: translations
(es, de, fr, pt-BR, ru, and the length rule), the holiday dungeon (plan, maze, tokens, minions, gate, Santa's fight,
sleigh ride, blizzard, music, the Abominable Snowman), scoresheets and the forge, friend trades, two boards and match challenges, the
rooms (Moo, Sawyer, Chubchirp), the Claus and spring crates, throwaway-email blocking, security headers, the load test, guest lockdown,
and about 12 flake PRs.

Sources (all `gh api` REST): every `check` and `e2e` run created since Dec 14 07:51 UTC (1,246 runs: 87 completed e2e runs on main, 80
main runs replaced while waiting, 269 completed PR e2e runs, 198 PR runs cancelled; 114 main and 363 PR `check` runs). Job timing for the
60 newest green main `check` runs and a 60-run sample of PR `check` runs. Per-spec times from the `e2e-summary` artifacts of the three
newest green full main runs (50736212387, 50689142537, 50688000762) against Dec 14's same three (49220214758, 49205478343, 49202530463,
re-read today: 32,352 s, matching Dec 14's figure), plus one green main run a day for the town-controls trend. Intermittent failures from
the summaries of all 14 red main runs. Bundle from the Vite output in shard 1's log (50736212387). LOC with Dec 10's `git grep -c` script
(its base numbers match Dec 14's within 5 lines). Not re-measured this time: the slowest unit files (unit job time only).

## What landed since Dec 14

- **Q1 (find why caps.sh didn't run), partly.** Long notes fell from 24 of 95 (25%) to 17 of 165 (10%), and PRs over 60 lines from 16%
  to 3%, so the cap mostly holds now. 17 notes still pass 250 words, which caps.sh refuses outright, so a few PRs still open without it.
- **Q2 (delete `claude/geometry-tolerances`), not done.** Carried since Nov 26.
- **Q3 (refresh ci-timings.json), done** (#1418, Dec 14). Now a week old again: 140 entries for 153 spec files, 31,674 s for 34,637 measured.
- **H1 (split the floor specs), done** (#1419). battle-tower → battle-tower + battle-tower-shared (1,594 → 770 + 801 s), town-chat →
  town-chat + town-chat-box (1,382 → 577 + 498), town → town + town-looks (1,235 → 639 + 534). The three files no longer set the floor
  alone, but the slowest shard didn't shrink (T1).
- **H2 (the starved runner study), not done.** No decision note or branch for it.

## Trend (Dec 14 → Dec 21)

| Metric | Dec 14 | Dec 21 | Change | Flag |
| --- | --- | --- | --- | --- |
| LOC app src / test | 342,903 / 56,310 | 368,052 / 62,427 | +7.3% / **+10.9%** | Features: dungeon tokens 3,000+, scoresheets, trades, two boards; test growth matches |
| LOC chess src / test | 37,208 / 36,912 | 38,415 / 38,507 | +3.2% / +4.3% | |
| LOC server src / test | 50,915 / 68,199 | 66,831 / 73,601 | **+31.3%** / +7.9% | **Data, not code**: `throwaway-domains.ts` is 11,772 lines of a domain list. Without it +8.1% (trades, santa-match, scoresheets-store, lobby +562) |
| LOC core src / test | 20,204 / 8,566 | 22,570 / 9,637 | **+11.7% / +12.5%** | Feature: scoresheets.ts 574, settings +706 |
| LOC anticheat / sim | 3,976 / 21,062 | 3,976 / 22,156 | 0 / +5.2% | |
| settings.ts | 8,523 | 9,229 | +8.3% | |
| scripts/ lines; `frames-*` | 27,258; 41 | 28,266; 41 | +3.7% | |
| e2e lines / spec files | 62,864 / 137 | 68,032 / 153 | +8.2% / +16 | 13 feature specs, 3 split files |
| Unit tests (static `it(`/`test(`), files | 8,096 in 550 | 8,879 in 598 | +9.7% / +48 | |
| `unit` job, green main runs (median, n=60) | 490 s | **544 s (389-838)** | **+11%** | Tests +9.7%; in line |
| `chess (1)` / `chess (2)` jobs | | 183 / 214 s | | |
| `check` wall, main (median; p75) | 8.9 min | **11.4; 17.4** | **+28%** | **T2: runner queue**, not work |
| `check` wall, PR (median; p75) | 8.3 min | **13.2; 26.5** | **+59%** | **T2**: PR jobs wait for a runner, median 3 min, p90 24 min |
| E2e test time, full run (3-run avg) | 32,352 s (phone 21,228, desktop 11,123) | 34,637 s (phone 22,585, desktop 12,049) | +7.1% | All in new specs: the 136 specs in both runs fell 32,352 → 31,345 (−3%) |
| Slowest 10 specs (s, avg; phone/desktop) | battle-tower 1,594; town-chat 1,382; boss-side 1,277; town 1,235; shop 1,169; desktop-board 977; boss-challenge 803; recluse 758; dash 657; boss-bar-same 630 | boss-side 1,407 (611/796); shop 1,205 (899/306); desktop-board 944 (2/943); **town-controls 861 (544/318)**; battle-tower-shared 801; boss-challenge 770; battle-tower 770; recluse 739; town-street-render 640; boss-bar-same 639 | boss-side +10% (same 12 tests); **town-controls +80% (same 8 tests)** | **T1** |
| Other specs up ≥60 s | | ranked-tiers 66 → 237 (4 → 8 tests); town-street 404 → 485 (same 9); board-colors 130 → 201 (2 → 4); xp 529 → 598 (same 12, no commits); ranked-1v1 426 → 487 (16 → 18); squads-play 206 → 263 (same 9) | | Feature, except town-street (+20%) and squads-play (+28%), same tests |
| New specs (s) | | dungeon-tokens 283, two-boards 197, dungeon-santa-arrival 135, languages 132, dungeon-gate 119, scoresheets 96, santa 86, sawyer-home 84, chubchirp-home 84, moo-home 74, dungeon-last-stretch 71, trades, match-challenges | 1,459 s of feature specs | |
| Town family (16 specs, incl. splits) | 6,362 s | 6,441 s | +1% | The split costs nothing; town-controls' rise is offset |
| Shards (each run's wall s, fastest-slowest) | 831-1,701; 942-1,494; 679-1,290 | 929-1,610; 902-1,491; 1,057-1,542 | avg of maxima 1,495 → 1,548 (+3.5%) | T1: the floor moved to shop, town-controls + xp, battle-tower + town-looks |
| CI wall, full main e2e, created → end (all; green) | 27.5; 27.3 min | **29.6; 29.5 (n=86; p25 26.4, p75 42.0)** | +8% | T2 |
| CI wall, PR e2e (all; green) | 24.5; 23.6 | **28.5; 28.2 (n=263; p25 19.0, p75 60.2)** | **+16% / +19%; p75 2.3×** | **T2** |
| Red main runs | 10 of 60 (17%) | **14 of 87 (16%)**: 3 hard-failure records, 13 flaky records | flat | T3: 11 of 13 tests fixed |
| `waitForTimeout` (calls, files; ≥ 1 s) | 483 in 102; 154 (328 s) | 525 in 113; 168 (353 s) | +8.7% | New specs, in line |
| Remote branches | 135 (77 stills, 53 claude) | **196 (64 stills, 127 claude)** | **+45%; claude/ 2.4×** | **T4**: 67 are `claude/*-stills` |
| docs/ images | 475 files, 180.9 MiB | 475, 180.9 MiB | flat | |
| Tracked files, total | 364.2 MB (4,740) | 374.1 MB (5,152) | +2.7% | |
| `packages/app/public` | 77.4 MB | 83.3 MB | +7.6% | Feature: santa-loop.mp3 and dungeon-holiday-loop.mp3, 2.7 MB each |
| Bundle, main chunk (min / gzip) | 1,859 / 659 kB | **2,048 / 720 kB** | **+10.2%** / +9.2% | **T5**: two boards, Santa's match, scoresheets and trades load with the home screen |
| Bundle, main CSS | 672 kB | 715 kB | +6.4% | |
| Bundle, all JS (min) | 6,985 kB | 7,495 kB | +7.3% | |
| Largest chunks (min kB) | CSS 672; engine 514; chandy 454; render 422; stranger-storm.webp 388; ChandyDodge 376; openings 351; stranger-well.webp 286; Squads 254; kits 197; Town 190 | main 2,048; CSS 715; engine 516; chandy 460; render 426; ChandyDodge 395; stranger-storm.webp 388; openings 350; Squads 297; stranger-well.webp 286; kits 246; Town 188 | Squads +17%, kits +25% | Kits: Claus and spring crate art |
| Vite build | | 15.8 s | | |
| PR bodies | n=63: median 33 lines, 442 words; 18 over 40 (29%), 10 over 60 (16%) | n=169: **median 26 lines, 370 words; 25 over 40 (15%), 5 over 60 (3%)**; longest #1508 1,322 words, #1525 1,173, #1415 1,154 | **−21% median; over 60 −13 points** | Better |
| Decision notes | 95 in 3.2 days, 24,980 words (~7,800/day); median 157; 24 over 250, 4 over 1,000 | 165 in 7.0 days, 37,910 words (**~5,400/day**); median 188; 17 over 250 (10%), 1 over 1,000 (holiday-dungeon-plan, 5,986: a plan) | **words a day −31%** | Without the plan, ~4,600/day |
| Area pages | 12,749 lines | **14,667** | **+15%** | Feature: 10 new pages (dungeon-tokens 320, santa-match 210, dungeon-santa 205, scoresheets 149, snowman-quest 120, two-boards 90, dungeon-gate 91, dungeon-minions 74, languages, match-challenges); shop +138 |

**Grew more than 10% with no feature reason:**
- **`check` wall +28% on main, +59% on PRs; PR e2e p75 2.3×** (T2). The work per job barely moved (`unit` +11%, matching +9.7% tests);
  the jobs wait for a free runner.
- **town-controls +80% on the same 8 tests** (T1), steady in every run since Dec 18 (phone 278-333 s a run through Dec 17, 475-560 after).
- **town-street +20% and squads-play +28%** on the same tests (T1; smaller, and they swing ±40% between runs).
- **Remote branches +45%** (T4): `claude/*-stills` branches the cleanup doesn't recognize.
- **Bundle main chunk +10.2%** (T5): feature code, but code that could load on demand.

**Grew more than 10% with a feature reason:** server src (a data file), core src and test, app test, area pages (10 new areas), the
unit job, ranked-tiers, board-colors, kits and Squads chunks.

**Fell:** PR bodies (−21% median), decision-note words a day (−31%), the 136 specs both runs share (−3%), town-chat and town after the
split, stills/* branches (77 → 64).

## Director quick wins (under 30 minutes each)

- **Q1. Delete the abandoned branches** (T4). 67 `claude/*-stills` branches and 49 other `claude/*` branches have no pull request at all,
  and 9 more belong to closed, unmerged PRs; `claude/geometry-tolerances` (Nov 26) is among them. Delete those whose tip is over 7 days old
  and that no open PR names, after a glance at the list (`claude/director-notes` and `claude/trailer-v2` stay). 15 min; 196 → about 90
  branches; faster `git fetch` and `ls-remote` for every helper.
- **Q2. Refresh `e2e/ci-timings.json`** from the newest green main run (`ci-summary-merge.mjs` prints it). It sums to 31,674 s against
  34,637 measured and misses 13 of 153 spec files (every new dungeon spec, languages, two-boards, the split files). CI overlays main's
  last green run, so only local `ci-shard.mjs` and a plan without the live records are hurt. Light lane, 10 min.
- **Q3. Tell helpers to push stills to `stills/<topic>`, never `claude/<topic>-stills`** (T4: the cause). One line in rules-common.md and
  the stills section of the brief template; the cleanup already deletes `stills/*` 7 days after the PR naming it merges. 5 min; stops the
  branch count growing by about 10 a day.

## T1. town-controls doubled on the same tests

- **Evidence.** One green main run a day, phone/desktop s: Dec 14 278/164, Dec 15 290/168, Dec 16 282/159, Dec 17 333/162, **Dec 18
  475/249**, Dec 19 497/243, Dec 20 538/331, Dec 21 560/330. Same 8 tests throughout. Two commits touched the spec: 3a73f9c3 (`ranOn`
  waits in "drawn time", `polling: "raf"` with `timeout: 0`) and d1ec9776 (Dec 19, the town specs' sweep for checks that need a drawn
  frame, also touching town-fixed, town-street, town-tags). 3a73f9c3 reached main after the Dec 18 01:19 run (764cc4c3 doesn't contain
  it), so the first jump came from something else merged Dec 17-18, possibly app code, not the spec. town-street (+20%) also climbed
  after d1ec9776 (287 → 395 → 528 across the Dec 18, 19, 21 runs).
- **Saving.** Back to Dec 16's time is about 400 s of test time a full run, and town-controls with xp is the floor of one run in three
  (shard 14, 1,542 s): about 4 min off those runs.
- **Helper (H1).** Opus `high`, 1 hour, read-only first: list the commits merged between the Dec 17 02:44 and Dec 18 01:19 main runs
  (08890137..764cc4c3) that touch the town's app code or its e2e helpers; time town-controls locally at both ends and at the suspect
  commit; then fix the cause in the same light-lane PR.

## T2. The runner pool is the bottleneck now

- **Evidence.** The account runs at most about 20 jobs at once. A full main e2e run takes 15 shards plus `plan` and `result`, so while it
  runs (about 30 min, and main runs 10-27 times a day), every PR's `check` and e2e jobs share what's left. Measured on 60 PR `check` runs:
  `unit` ran 474 s (median) but waited 186 s (median), 715 s (p75), 1,446 s (p90) and up to 40 min for a runner; green main `check` jobs
  wait 7 s (median) but 5-6 min at p90. PR e2e wall p75 went from 26.5 to 60.2 min. At 24 merges a day the PR count is the driver, and
  198 of 467 PR e2e runs (42%) were cancelled by a newer push, after taking runners.
- **Options, in order of saving per effort:**
  1. **Main's full run on fewer shards when PRs are waiting** is not possible in Actions. **Fewer full main runs** is: main already runs one
     at a time with the newest replacing the waiting one (80 replaced). Nothing to change there.
  2. **Don't start a PR's e2e for a push that only changes docs.** Today a docs-only diff still runs the smoke set (`node
     e2e/ci-select.mjs files docs/areas/shop.md` → boss-character, boss-smoke, front-door, lobby-chat, on its own shards). The `plan` job
     can end with no shards when every changed path is under `docs/` (a `paths-ignore` on the trigger would leave `result` missing, so
     the plan is the place).
  3. **Cut the cancelled PR runs**: a helper that pushes work in progress at each real step (CLAUDE.md, "Helpers push work in progress")
     starts a PR e2e run per push once the PR is open. Opening the PR as draft and running e2e only on `ready_for_review` and later
     pushes (no workflow checks `draft` today: add `ready_for_review` to the trigger's types and skip the shards while the PR is a
     draft), keeps WIP pushes from taking runners. Helpers push and the director opens PRs, so this matters only where the director opens
     the PR before the helper's last push. Saves most of the 198 cancelled runs.
  4. **Larger runners** (a paid GitHub plan with more concurrent jobs) is Eric's money: recommend only if 2 and 3 don't bring PR `check`
     back under 10 min.
- **Saving.** Not measured per run: a cancelled run often stops a few minutes in. Estimate 10-25% of PR e2e runner time from 2 and 3,
  enough to take PR `check`'s p90 wait (24 min) down by half; re-measure a week after.

## T3. Intermittent failures on main since Dec 14

14 red of 87 completed main runs (16%): 16 records across 13 tests, 3 of them hard failures (town-controls:214 and
town-street-render:906 on Dec 17 21:11; languages:125 and dungeon-tokens:118 on Dec 19 04:21).
- **Already fixed:** alfil:215 (35f93b93), town-controls:214 (3a73f9c3), town-street-render:906 (aaa50834, ab213716), squads-play:172
  (c97b895f), boss-powers:158 (8c33242b, #1535; the two later red runs predate it), languages:111/125/133 (9d69924f), dungeon-tokens:118
  (2200f2f5, 754fa4c9), chat:81 (d2406dc8), crowd-play:187 (9d69924f), moo:270 (0a8e93e8), stranger:272 (4d1496e4). Dec 14's open
  town-street-render:81/:143 hasn't come back in 87 main runs: closed.
- **Open:**
  - `town-afk.spec.ts:248` [desktop], run 49997782204 (Dec 17 07:06 UTC): "a guest watches": a request answered 400 where 200 was
    expected. No commit since touched the spec; not seen again. A server answer, not a stall: worth one look at which call it is.
  - `recluse.spec.ts:92` [phone], run 50584443978 (Dec 20 05:09 UTC): the bullet clock read 11 where 10 was expected (a clock read a tick
    late). First seen; no commit since.
- **Pattern.** 9 of the 13 were fixed by making a check wait for a drawn frame or a settled state ("two frames after a resize", "measured
  at rest", "read the fall time from the page, not sampled frames"). Each fix is right, but the cause is the same one Dec 14 named: a
  runner too busy to draw. T2's queue and two workers per shard both point at load. H2 (carried) still applies.

## T4. Branches: stills under the wrong prefix

127 `claude/*` branches, none merged into main. 67 end in `-stills`: helpers pushed stills under `claude/` instead of `stills/`, so
branch-cleanup's 7-days-after-merge rule for `stills/*` never matches them (it runs daily and succeeds). 49 more have no PR (WIP, reviews,
mockups, October and November experiments: 26 are from before December). Q1 clears them; Q3 fixes the cause.

## T5. The main chunk passed 2 MB

2,048 kB (720 gzip), +10.2%. App.tsx now imports `two-boards.ts`, `two-boards-lines.ts`, `dungeon/holiday/santa-match-net.ts` eagerly;
Home imports `scoresheets/ItemForger.tsx`; PublicProfile imports `components/Trade.tsx` and `trades.ts`; Crates imports the scoresheets'
etchings. The dungeon-tokens screen is already lazy (`lazyGroup`, App.tsx:144). Moving two boards, Santa's match and trades behind
`lazyGroup` like it would take back most of this week's growth (estimate 100-150 kB, 35-50 gzip) from every first load on a phone.

## Helper PRs

- **H1. town-controls' doubling** (T1). Opus `high`, 1 hour, light lane: find the Dec 17-18 cause and fix it. Saves about 400 s of test
  time a full run and 4 min off one main run in three.
- **H2. Keep WIP pushes off the runners** (T2.3, T2.2). Opus `high` (CI config, the shared pipeline: full lane), 1 hour: e2e skips draft
  PRs and docs-only diffs; check `ci-select.mjs` for what a docs-only diff runs today. Estimate 10-25% of PR e2e runner time and about half of
  PR `check`'s p90 queue wait.
- **H3. Lazy-load two boards, Santa's match and trades** (T5). Opus `high`, 1 hour, targeted lane (the specs of those areas): 100-150 kB
  off the main chunk.
- **H4. The starved runner** (carried from Dec 14, T3's pattern). Opus `high`, read-only first, 1 hour: compare stall-excused tests
  across shards by what ran on the other worker; after H2 lands, re-measure, since fewer runs at once may change the answer.
- **Carried, still open:** retire or sample the migration checks when the boss migration closes (Eric's OK); desktop-board's time (944 s,
  a guard test, Eric's OK); one renderer for the town once `ENGINE_3D` settles (the 426 kB render chunk); folding the town's measuring
  scripts into one; `claude/trailer-v2` waits on Eric's yes.
