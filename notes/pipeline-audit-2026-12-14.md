# Pipeline audit, bloat sweep (Dec 14, 2026)

Read-only. Code at `origin/main` 2b11af03 (#1414, Dec 14 01:51 CST). Compared against Dec 10 (notes/pipeline-audit-2026-12-10.md, base
2d43e70b = #1351). 288 commits and 51 PRs merged into main since (#1352-#1414) over 3.2 days: about 16 a day, nearly twice the last
period's pace. Features since then: per-boss match chunks (#1362) and lazy art (#1369), the town shop (#1379, #1381, #1384, #1386),
coins for crates and payments PR 8 (#1382, #1385), the 1 v 1 start (#1389), the sizes page (#1395), quiet around an ultimate (#1396),
the Stranger's meetings, Cyclone, Soul Blade and floor ultimates (#1397, #1401, #1408, #1411), Boingo's Big Top Tower (#1413), and 11
"main red" or flake fixes.

Sources (all `gh api` REST): every `e2e` and `check` run created since Dec 11 03:05 UTC (143 e2e: 60 completed on main, 83 on PRs, 60 PR
runs cancelled; 173 completed `check`). Per-spec times from the `e2e-summary` artifacts of the three newest green full main runs
(49220214758, 49205478343, 49202530463) against Dec 10's same three (48503764016, 48372253700, 48361058107; re-read today, 31,674 s,
matching Dec 10's figure). Intermittent failures from the summaries of all 10 red main runs. Unit timing from the `unit` job of all 63
green main `check` runs and the vitest logs of the newest three. Bundle from the Vite output in a shard's build log (49220214758). LOC
with Dec 10's script at both revisions (its base numbers match Dec 10's exactly). Unit-test and `waitForTimeout` counts were re-counted
at both revisions with one regex, so their absolute numbers differ slightly from Dec 10's printed ones; the change is like for like.

## What landed since Dec 10

- **Q1 (take `notes/` off main), done.** 22 files under `notes/` on main → 0; tracked size fell 1.9 MB.
- **Q2 (delete `claude/geometry-tolerances`), not done.** Carried since Nov 26, still there with `claude/trailer-v2`.
- **Q3 (main red, boss-side:420 and stranger:270), done** (#1353, Dec 11).
- **N2/H2 (split town-square.md), done.** town-square.md 2,451 → 1,699 lines; the new `docs/areas/world-engine.md` is 537. caps.sh now
  caps area-page growth at 30 lines a PR.
- **H1 (the town specs' slowdown), not done as a study.** The town family as a whole went 6,102 → 6,363 s (+4.3%): town-controls −24%,
  town-fixed −28%, town-afk −13%, but town-chat +27% and town +15% on the same tests (T1 below).

## Trend (Dec 10 → Dec 14)

| Metric | Dec 10 | Dec 14 | Change | Flag |
| --- | --- | --- | --- | --- |
| LOC app src / test | 333,918 / 54,732 | 342,903 / 56,310 | +2.7% / +2.9% | |
| LOC chess src / test | 35,664 / 34,734 | 37,208 / 36,912 | +4.3% / +6.3% | |
| LOC server src / test | 48,375 / 65,668 | 50,915 / 68,199 | +5.3% / +3.9% | Payments, coins for crates |
| LOC core src / test | 19,349 / 8,468 | 20,204 / 8,566 | +4.4% / +1.2% | |
| LOC anticheat / sim | 3,976 / 21,062 | 3,976 / 21,062 | 0 / 0 | |
| settings.ts | 8,214 | 8,523 | +3.8% | |
| scripts/ lines; `frames-*` | 26,433; 39 | 27,258; 41 | +3.1% | |
| e2e lines / spec files | 61,378 / 136 | 62,864 / 137 | +2.4% / +1 | sizes.spec.ts |
| Unit tests (static `it(`/`test(`), files | 7,831 in 530 | 8,098 in 550 | +3.4% | |
| Unit tests run on CI | 6,900 | 7,095 | +2.8% | |
| Unit time, CI (vitest Duration, newest three) | 550-593 s | 456-609 s | flat | collect is 247-321 s of it (import time) |
| `unit` job, all green main runs | 480 s median (n=34) | 490 s median (n=63; 361-664) | +2% | Runner speed, as Dec 10 N3 |
| Slowest unit files (s) | | fairplay-duel-detection 49; town-paint-lazy 41; stranger 37; characters 34; town-bake 26; king-attack 26; crates 25; squads-lobby 25; tower-boss-screens 24; gingerbread 20 | | |
| `check` wall, PR / main (median) | 8.2 / 8.6 min | 8.3 / 8.9 (n=110 / 63) | +1% / +3% | |
| E2e test time, full run (3-run avg) | 31,674 s (phone 20,843, desktop 10,831) | 32,351 s (phone 21,228, desktop 11,123) | +2.1% | |
| Slowest 10 specs (s, avg; phone/desktop) | battle-tower 1,504; shop 1,291; boss-side 1,250; town-chat 1,090; town 1,070; desktop-board 938; boss-challenge 820; recluse 738; dash 684; town-controls 633 | battle-tower 1,594 (1,183/411); **town-chat 1,382 (1,064/318)**; boss-side 1,277 (539/738); **town 1,235 (855/380)**; shop 1,169 (867/302); desktop-board 977 (2/975); boss-challenge 803 (668/134); recluse 758 (664/94); dash 657 (388/269); boss-bar-same 630 | town-chat +27%, town +15% (same tests); battle-tower +6% (+1 test); shop −9% | T1 |
| Other specs up ≥60 s | | stranger 205 → 408 (5 → 7 tests); ranked-1v1 331 → 426 (14 → 16); board-colors 36 → 129 (1 → 2); town-street-render 545 → 609 (same 13) | | Feature, except town-street-render (+12%, same tests) |
| Specs down ≥60 s | | town-controls 633 → 479; town-fixed 461 → 331; shop 1,291 → 1,169; town-afk 477 → 413 | | |
| Shards (each run's wall seconds, fastest-slowest) | 941-1,208; 907-1,297; 997-1,550 | 831-1,701; 942-1,494; 679-1,290 | **avg of maxima 1,352 → 1,495 s (+11%)** | **T1: town-chat's one phone job is the floor** |
| CI wall, full main run, created → end (all; green) | 23.8; 23.9 min (green p75 26.9) | **27.5; 27.3 (n=60; green p25 24.8, p75 38.4)** | **+16% / +14%** | **T2: queue wait, not work** |
| Main run work time (first job → last job), today's runs | | 23.4, 25.1, 25.1, 26.2, 29.8, 30.7 min | | The slowest shard is the whole run |
| CI wall, today's main runs (Dec 13-14 UTC, created → end, min) | 22.9, 26.8 | 23.6-54.1; median 27.9 (n=28 completed); 7 of them 40-54 (queued behind the run before) | | T2 |
| CI wall, PR e2e (all; green) | 23.4 (p25 20.8, p75 26.0) | 24.5; 23.6 (n=83; p25 16.7, p75 26.5) | +5% / +1% | |
| Red main runs | 4 of 34 (12%) | **10 of 60 (17%)**: 1 hard failure, 12 flaky records | +5 points | T3: 11 of 13 fixed |
| `waitForTimeout` (calls, files; ≥ 1 s) | 478 in 101; 154 (326 s) | 484 in 102; 154 (328 s) | +1.3% | |
| Remote branches | 133 | 135 (77 stills, 53 claude, 3 design, 1 audit, main) | +2 | |
| docs/ images | 475 files, 180.9 MiB | 475, 180.9 MiB | flat | |
| Tracked files, total | 366.1 MB (4,596) | 364.2 MB (4,740) | −0.5% | `notes/` off main |
| `packages/app/public` | 77.4 MB | 77.4 MB | flat | |
| Bundle, main chunk (min / gzip) | 1,757 / 624 kB | 1,859 / 659 kB | +5.8% / +5.6% | Under 10%; app src +2.7% |
| Bundle, CSS | 631 kB | 672 kB | +6.5% | Town shop and the shop's backgrounds |
| Bundle, all JS (min) | 6,742 kB | 6,985 kB | +3.6% | |
| Largest chunks (min kB) | CSS 631; engine 514; boss-blitz 464; render 420; stranger-storm.webp 388; openings 351; BossCharacter 337; kits 325; game-screens 301; Town 189 | CSS 672; engine 514; chandy 454; render 422; stranger-storm.webp 388; ChandyDodge 376; openings 351; stranger-well.webp 286 (new); Squads 254; kits 197; Town 190 | | #1362 split the match per boss: Rollup now names the shared boss chunks after a module in them (chandy ≈ boss-blitz, ChandyDodge ≈ BossCharacter); kits −128 |
| PR bodies | n=35: median 34 lines, 423 words; 12 over 40 (34%), 4 over 60 | n=63 merged: median 33 lines, 442 words; 18 over 40 (29%), **10 over 60 (16%)**; longest #1396 2,643 words (174 lines), #1388 2,163 (131), #1401 1,867 (114), #1413 1,623, #1389 1,506 | median flat; over 60 +5 points | T4 |
| Decision notes | 48 in 4.1 days, 11,915 words (~2,900/day); median 214; 4 over 250, 1 over 1,000 | **95 in 3.2 days, 24,980 words (~7,800/day); median 157; 24 over 250, 4 over 1,000** (stranger-cyclone 1,700, ult-quiet 1,359, duel-start 1,088, boingo-stack-fix-round 1,032) | **words a day +170%**; median −27% | **T4** |
| Area pages | 12,573 lines | 12,749 | +1.4% | town-square.md −31%, world-engine.md +537 (the split) |

**Grew more than 10% with no feature reason:**
- **Decision-note words a day, +170%** (T4). The median note shrank; the long tail came back: 24 notes over caps.sh's hard 250-word cap,
  which a note can't pass with LONG=1, so those PRs didn't go through caps.sh.
- **The slowest shard, +11%, and main's wall, +16%** (T1, T2): one spec file's phone job sets the floor, and twice the merge rate queues
  main runs behind each other.
- **town-chat +27%, town +15%, town-street-render +12%** on the same tests (T1). Per run they swing 2× (town-chat phone 684-1,308 s), so
  part of it is runner speed.
- **Red main runs 12% → 17%** (T3), though 11 of 13 records were fixed at their cause within the day.

**Grew more than 10% with a feature reason:** stranger (+2 tests), ranked-1v1 (+2), board-colors (+1), server LOC is under 10% (+5.3%).

**Fell:** tracked size (notes off main), town-square.md (−31%), town-controls, town-fixed and town-afk (−13% to −28%), shop's spec time
(−9%), kits chunk (−39%).

## Quick wins (under 30 minutes each, director-sized)

- **Q1. Find why caps.sh didn't run on #1389, #1396 and #1401, and run it where the director opens the PR** (T4). Their notes were 1,088,
  1,359 and 1,700 words in the branch before each PR opened (commits 0fec7dd2, a72174d4, 6b4864f7), and caps.sh refuses any note over 250
  words, LONG=1 or not. So the PR was opened without it. If opening a PR doesn't always pass through `prep-pr.sh` → `caps.sh`, make it
  (the cause), rather than adding a CI check. 20 min.
- **Q2. Delete `claude/geometry-tolerances`** (carried since Nov 26). 2 min.
- **Q3. Refresh `e2e/ci-timings.json`** from the newest green main run (`ci-summary-merge.mjs` prints it ready-made). The file sums to
  24,875 s against 32,351 measured, and 24 of 136 specs are missing from it (battle-tower, xp, town-afk among them). CI overlays main's
  last green run, so CI isn't hurt, but `ci-shard.mjs` locally and any plan that can't fetch the live records shard by it. Light lane, 10 min.

## T1. One spec file's phone job is the floor of every full run

- **Evidence.** The plan spreads whole files, each project one job (`e2e/ci-shard.mjs` lines 6-8). The slowest shard in each of the three
  newest runs: town-chat 1,711 s (shard 5, 1,701 s wall), town-chat 1,559 s (shard 7, 1,494 s), boss-challenge plus boss-smoke (shard 7,
  1,290 s). The median shard is about 1,100 s. town-chat is 28 tests, 1,064 s on phone alone (684-1,308 per run), with #1377 adding a
  held page clock to its scroll-back test (Dec 11). town.spec (855 s phone) and battle-tower (1,183 s phone) are the next floors.
- **Saving.** Splitting the three files in two brings the floor to the median shard: about 5-8 min off every full main run and every PR
  run that includes them.
- **Helper (H1).** Opus `medium`, 1 hour, test-only (light lane): split town-chat.spec.ts, town.spec.ts and battle-tower.spec.ts each into
  two files by topic, add them to `e2e/areas.json`, no test changes. Check with `node e2e/ci-shard.mjs` that the plan spreads them.

## T2. Main's wall is queue time at twice the merge rate

Work time for today's runs (first job to last) is 23.4-30.7 min, the slowest shard. Created-to-end runs to 40-54 min for 7 of 28 runs
on Dec 13-14: each waited for the run before (one main run at a time, a newer one replacing the waiting one). That is by design
(merge-on-green, Dec 5) and needs no change: T1's split shortens both.

## T3. Intermittent failures on main since Dec 10

10 red of 60 (17%): one hard failure (crowd:295, the podium's pawn at 320 px; fixed by #1370) and 12 flaky records.
- **Already fixed:** boss-side:420 and stranger:270 (#1353), fairplay:74 socket hang-up (#1357), town:1502 (#1359), battle-tower:1896
  (#1360), opening-animations:128 (#1365), crowd:295 (#1370), claw:86 (#1380), battle-tower:457 (#1391), chandy:228 (#1394), bigboy:220
  and pig:263 (#1407).
- **Open:** `town-street-render.spec.ts:81` and `:143` [desktop], run 49162464231 (Dec 13 20:53 UTC): the camera still 27 squares from
  (40,40) after a 20 s poll (`:116`), then the canvas never `data-ready` (`:147`). No commit since touched the spec, and it hasn't come back
  in the 14 green full main runs after. Watch; first seen.
- **Pattern.** Two of the fixes name a starved runner as the cause (#1377 town-chat, "on a starved runner"; #1407 power scenes, "read
  runner stalls"), and the open town-street-render miss looks the same (a camera that didn't move for 20 s). Each test now excuses or
  waits out the stall. Fixing the cause would mean giving each runner less to do at once (two workers per shard). H2 measures it.

## T4. Notes grew back; bodies mostly held

Decision notes went from ~2,900 to ~7,800 words a day; 24 of 95 are over 250 words, all fix rounds and feature notes from long boss PRs
(stranger-cyclone, ult-quiet, duel-start, boingo-stack-fix-round, birdie-train-softer 972). The body median held (33 lines) but 10 of 63
went over 60, three of them the same PRs. Q1 is the fix: the cap wasn't run, so its limit never applied.

## Helper-sized

- **H1. Split the three floor specs** (T1). Opus `medium`, 1 hour, light lane.
- **H2. The starved runner** (T3, and Dec 10's town slowdown). Opus `high`, read-only first, 1 hour: from the shard logs and the
  `e2e-summary` records, compare stall-excused or stall-retried tests across shards by how many 3D (town, world) jobs ran on the other
  worker at the same time. If the stalls follow 3D-on-both-workers, propose one change to the plan (`assign` in ci-select.mjs keeps two
  3D files off the same shard at once) or one worker for the 3D files. Report before changing anything.
- **Carried, still open:** retire or sample the migration checks when the boss migration closes (Eric's OK); desktop-board's time (977 s,
  a guard test, Eric's OK); one renderer for the town once `ENGINE_3D` settles (the 422 kB render chunk); folding the town's measuring
  scripts into one; `claude/trailer-v2` waits on Eric's yes.
