# Pipeline audit, bloat sweep (Nov 30, 2026)

Read-only. Code at `origin/main` 7936696a (#1090). Compared against Nov 26 (notes/pipeline-audit-2026-11-26.md, base 5134b2e = #984).
466 commits and 106 PRs merged since (#978-#1091). Features since then: the Stranger (rules, swords, ultimate, storm art, music),
town phases 2-4 (one picture service, the bake, loading by district, the doubled test town), town ranked (1 v 1 from a park table),
mode ranks, boss architecture phases 0-4 (steps as data, the parity checks, the e2e boss harness), the fair play boss and tower
results guard, crate riders and the Nov 27 crates, the Maia online checker, town snow, and nine online specs now also run on the
computer (e0ba6a2e, Eric's OK).

Sources:
- GitHub API: all 807 workflow runs since Nov 26 15:52 UTC (to Nov 30 05:42): 101 completed main e2e runs (4 more cancelled), 154 PR
  e2e runs (152 more cancelled), 199 PR `check` runs (84 cancelled), 104 main `check` runs.
- Job times: the `unit` and `chess` jobs of 98 green `check` runs spread over Nov 27-30 (every third), against Nov 26's n=30.
- Per-spec e2e times: the `e2e-summary` artifacts of **three** green first-attempt main runs (46348870561, 46333345252, 46326668438,
  Nov 30) averaged, against **two** from before 5134b2e (45846914256, 45836765940, Nov 26). **Method change:** Nov 26's report
  used one run each; today's re-read of two Nov 26 runs shows the same spec swinging up to ±40% between runs on the same day
  (town.spec 826 vs 1,552 s, shop 911 vs 1,453), so single-run growth figures are not trustworthy. Nov 26 column below is the
  two-run average, not the figure printed on Nov 26.
- Intermittent failures: the `e2e-summary` artifacts of all 28 red main runs (421 shard files).
- Unit: vitest's `Duration` line of three `unit` jobs at the median job time (~420 s), against Nov 26's run 45845268431; per-file
  times from one slow job (141640591717) and Nov 26's job, used only for ratios within a run.
- Bundle: local `vite build` of 7936696a today (15.6 s). LOC, tests, waits, sizes: both revisions measured today from `git show` with
  the same scripts as Nov 26 (they reproduce Nov 26's figures exactly).
- Branches: `git ls-remote` plus GitHub's compare API for every `claude/*` branch. `stills/*` content not re-measured.

## What landed since Nov 26

- **Q3 (PR body cap in the brief, 40-line warning), done. It worked:** PR body median 34 → 27 lines, 502 → 367 words; over 40 lines
  34 of 88 → 11 of 106; over 60 lines 8 → 1.
- **Q4 (designs are not decisions), done in practice. It worked:** decision-note words per day −66% (10,439 → 3,597); median 224 →
  131 words; none over 1,000 (7 on Nov 26); 7 of 93 over 200 words (63 of 109).
- **N2 (chess half 1 the long pole), done another way:** Nov 27's `KIT_PAIR_SHARE` (a PR plays 1 in 4 of boss-kit-side's pairs) cut
  half 1 421 → 383 s. Q1 (typecheck to half 2) not done; no longer the right move (N1 below: unit is the long pole now).
- **Q2 (videos off git), not done.** `stills/trailer-v2` (159 MiB), `stills/reel-music`, `stills/reel-music-fable` still there. The
  30-day rule takes the trailer about Dec 23.
- **H1 (desktop-board), not done:** 912 → 914 s. **H4 (split boss-challenge), not done**, but it fell 714 → 662 s on its own.
  **H5 (retire the layer twins), not done:** the four `*-layer-twin.test.ts` files are still in chess half 1.
- **H2 (geometry tolerances):** `claude/geometry-tolerances` was pushed Nov 26 20:15 and never opened as a PR. None of the seven
  geometry asserts listed on Nov 26 recurred on main since, so it can be dropped with the branch.
- **H6 (ranked-1v1, tiger):** both flat since (260, 301 s): nothing to do.

## Trend (Nov 26 → Nov 30)

| Metric | Nov 26 | Nov 30 | Change | Flag |
| --- | --- | --- | --- | --- |
| LOC app src / test | 291,073 / 46,086 | 301,395 / 49,616 | +3.5% / +7.7% | |
| LOC chess src / test | 30,588 / 30,753 | 32,584 / 32,166 | +6.5% / +4.6% | |
| LOC server src / test | 32,636 / 40,933 | 33,795 / 43,278 | +3.6% / +5.7% | |
| LOC core src / test | 14,766 / 6,363 | 16,124 / 7,218 | +9.2% / **+13.4%** | Feature: mode-ranks.test (518), boss-guard.test (188), crates, tower |
| settings.ts | 6,300 | 6,734 | +6.9% | |
| scripts/ lines; `frames-*` scripts | 15,291; 37 | 16,049; 38 | +5.0% | storm art (Python), bake-town, frames-stranger-storm |
| e2e lines / spec files | 53,138 / 132 | 55,753 / 134 | +4.9% / +2 (stranger, town-ranked) | |
| Unit tests (static `it(`/`test(`) | 6,006 in 434 files | 6,355 in 452 files | +5.8% | |
| Unit time, CI (vitest Duration, a median job) | 287 s (5,170 tests, 360 files; tests 606 s summed) | **~396 s (~5,540 tests, 377 files; tests ~884 s)** | **+38% for +7% tests** | **N1** |
| `unit` job (median; p25, p75) | 363 s (n=30) | **423 s (382, 506; n=98)** | **+16%** | **Now the long pole of `check`. N1** |
| Chess halves (job medians) | half 1 421 s; half 2 304 s | half 1 383 (p75 431); half 2 283 | −9% / −7% | kit-side sampling (Nov 27) |
| `check` PR wall | 8.8 min (n=143) | 8.3 (n=199; p25 6.8, p75 9.0) | −6% | |
| E2e test time, full run (2-3 run avg) | 25,744 s (phone 17,181, desktop 8,563) | 27,478 s (phone 18,192, desktop 9,286) | +6.7% (desktop +8.4%) | Desktop: e0ba6a2e (nine online specs on the computer, Eric's OK) |
| Slowest 10 specs (s, avg; phone/desktop) | town-chat 1,100; shop 965; battle-tower 936; desktop-board 912; town 780; recluse 769; boss-challenge 714; boss-bar-same 593; dash 565; town-street 400 | **town 1,227 (846/381)**; town-chat 1,152 (884/268); shop 1,027 (763/264); desktop-board 914 (0/913); battle-tower 806 (571/235); recluse 743 (652/91); **town-street 691 (466/225)**; boss-challenge 662 (552/110); dash 648 (390/258); boss-bar-same 596 | **town +57%**; town-street +73%; dash +15%; battle-tower −14% | **town: no feature reason found. N2** |
| Other specs that grew >25% (≥150 s) | | solo 189 → 262 (+39%); hopper 166 → 254; hollow 228 → 313; pig 126 → 188; global-chat 118 → 176; folio 131 → 172; maia 144 → 180; new: town-ranked 217, stranger 187 | | hopper/hollow/pig/folio/maia/global-chat: their desktop runs (e0ba6a2e). town-street: 12 → 21 tests. **solo: 2 tests, unchanged. N2** |
| Fell >20% | | town-afk 366 → 268; birdie 286 → 228 | | |
| Shards (fastest-slowest, per run) | 590-1,196; 766-1,312 | 823-1,126; 793-1,413; 814-1,269 | flat (noise ±150 s) | Shard 1 is town.spec alone (1,290 s summed) |
| CI wall, full main run | median 20.1 min (n=79; green 19.8; p75 23.1) | **21.1 (n=101; green 21.2; p25 19.8, p75 22.6; max 47.8)** | +5% (green +7%) | |
| CI wall, today's main runs (Nov 30) | | 23.8, 26.2, 21.3, 21.1 (red), 14.7 (a re-run of the failed job) | | |
| CI wall, PR e2e | 18.4 (n=122) | 19.0 (n=154; p25 12.9, p75 21.3) | +3% | 152 PR runs cancelled by newer pushes |
| Red main runs | 22 of 79 (28%) | 28 of 101 (28%); 26 `FLAKY_RED` only, 2 with a real failure | flat | 34 flaky or failed tests in 30 places. N3 |
| `waitForTimeout` | 390 in 91 files; 133 ≥ 1 s (276.7 s) | 399 in 91 files; 139 ≥ 1 s (302.4 s) | +2.3% (+9.3% by seconds) | |
| Remote branches | 185: 117 stills, 41 claude, 24 review, 2 design, main | **220: 122 stills, 94 claude, 0 review, 3 design, main** | **+19%; `claude/*` +129%** | **No feature reason. N4** |
| docs/ images | 475 files, 180.9 MiB | 475 files, 180.9 MiB | flat | The gate holds |
| Tracked files, total | 356.2 MB | 362.0 MB | +1.6% | |
| `packages/app/public` | 85.0 MB | 87.5 MB | +2.9% | stranger-loop.mp3 |
| Bundle, main chunk (min / gzip) | 1,474 / 522 kB | 1,545 / 547 kB | +4.8% / +4.8% | |
| Other chunks (min kB) | CSS 531; boss-blitz 458; you-look 441; game-screens 351; openings 351; kits 282; Town 222; hidden boss 202; ShopRoom 147; Faq 142; sound-worker 124 | CSS 541; boss-blitz 464; you-look 443; stranger-storm.webp 388 (new); openings 351; kits 324; Recluse (hidden bosses) 312; game-screens 282; Town 251; still.jpg 164; ShopRoom 153; Faq 147; sound-worker 127 | kits **+15%**; hidden bosses **+55%**; Town **+13%**; game-screens −20% | Feature: the Stranger (in the hidden-boss chunk and kits); Town: phases 2-4. Note only |
| Vite build | 15.3 s | 15.6 s | flat | |
| PR bodies | n=88: median 34 lines, 502 words; 34 over 40, 8 over 60 | n=106: median 27 lines, 367 words; 11 over 40, 1 over 60; longest #1000 1,279 words, #1051 1,031, #1088 1,026 | **−21% / −27%** | Q3 worked |
| Decision notes | 109 in 3.5 days, 36,535 words; median 224 | 93 in 3.6 days, 12,877 words; median 131 / 8 lines; 7 over 200, 0 over 1,000; longest dash-hang-on-2 422 | **words per day −66%** | Q4 worked |
| Area pages | 9,047 lines | 9,260 | +2.4% | |

**Grew more than 10% with no feature reason:**
- **Unit time** (vitest Duration +38%, job median +16%) for +7% tests (N1). About 140 s of it is new or grown heavy files (below);
  the rest is the same files running slower on a slower sample: one job's per-file ratios are not a measurement, so N1 counts only
  the named files.
- **town.spec** +57% (780 → 1,227 s), desktop +84% (207 → 381), for one more test (28 → 29) and no new waits (N2). **solo.spec** +39%
  with the same two tests (N2).
- **`claude/*` branches** +129% (41 → 94) (N4).

**Grew more than 10% with a feature reason:** core tests (mode ranks, the boss guard), town-street (+9 tests), the desktop runs of
the nine online specs (e0ba6a2e), the kits / hidden-boss / Town chunks (the Stranger, town phases).

**Fell:** PR bodies (−27% words), decision-note words per day (−66%), chess halves (−9%, −7%), `check` PR wall (−6%), battle-tower
(−14%), town-afk (−27%), birdie (−20%), game-screens chunk (−20%).

## Quick wins (under 30 minutes each, director-sized)

- **Q1. Take the two boss parity files off the unit job** (N1). `.github/workflows/check.yml`: the `unit` job's `vitest run --exclude
  "packages/chess/test/**"` also excludes `packages/server/test/boss-kit-parity.test.ts` and `packages/server/test/boss-step-answers.test.ts`,
  and chess half 2 (now 283 s, the shortest) runs them after its own files. In a slow job they are 69 s and 35 s; at the median about
  50 and 25. Expected: unit 423 → about 350 s, half 2 283 → about 360 s, so `check` about 1 min faster at the median. A `check.yml`
  edit is a gate edit: Eric's OK, as Nov 26's Q1. (Cleaner later: once boss architecture phase 1 closes, these parity checks retire
  with the layer twins, H2.)
- **Q2. Review and mockup branches under `claude/` get the cleanup's 3-day rule** (N4). `.github/workflows/branch-cleanup.yml`
  line 74: the case `review/*|audit/*)` becomes `review/*|audit/*|claude/*-review|claude/*-review-[0-9]*|claude/*-delta|claude/*-mockup*|claude/*-preview)`.
  It's the same rule Eric OK'd on Nov 19 for review branches ("Yes, it can delete those"), extended to where they're pushed now. 55
  of the 94 `claude/*` branches are reviews or deltas and 15 are mockups, previews or designs; none ever merges. 10 min.
- **Q3. Delete the two dead branches named on Nov 26** (`claude/geometry-tolerances`: its seven asserts never recurred; the video
  stills branches once Eric says the trailer has a home outside git). 5 min plus Eric's yes on the videos.

## N1. Unit tests: the long pole of `check` again

- **Evidence.** vitest Duration 287 → ~396 s at the median job (three samples 393-398 s); summed test time 606 → ~884 s; tests +7%,
  files +17. Job median 363 → 423 s (p75 506), now above chess half 1 (383). New or grown heavy files (slow-job seconds, Nov 26 →
  Nov 30): boss-kit-parity 35 → 69 (36 → 38 tests), boss-step-answers new 35 (2 tests: "every step asked in the parity battles"),
  town-bake new 34 (6), king-attack 8 → 35 (114 → 189 tests), town-doubled new 22 (4), stranger new 19 (20). Same-count files in that
  slow job ran +73% too (characters 24 → 45 s, squads-lobby 23 → 41, same tests), which is runner speed, not code: not counted.
- **Cause.** The boss architecture's migration checks (parity battles, step answers) run every battle on every PR, the way the layer
  twins did; the town bake test bakes a real town per run.
- **Change.** Q1 now. H2: retire the parity checks with the twins when the migration closes, or sample their battles on PRs (every one
  on main), as Nov 27 did for boss-kit-side (`KIT_PAIR_SHARE`, docs/decisions/2026-11-27-kit-side-sample.md).
- **Saving.** About 1 min per PR from Q1; about 1-2 more from H2.

## N2. town.spec and solo.spec grew with no test change

- **Evidence.** town.spec 780 → 1,227 s (2-3 run averages; phone 574 → 846, desktop 207 → 381), 28 → 29 tests; its only changes are
  the deploy test's music off (88691003), the table card's Ranked button (94e47a77), and e000f466 (a boss's theme loads on challenge).
  town-chat is flat (1,100 → 1,152), so it's not every town test. solo.spec 189 → 262 s, two tests, one commit. Shard 1 is town.spec
  alone, so it sets the floor of the main run (1,290 s summed over the shard's workers).
- **Not diagnosed here.** Candidates: town phase 4's loading by district (#1073) waiting longer for `townReady` per test, or the e2e
  build baking the doubled test town (`TOWN_DOUBLED=1` since Nov 29) and every town test loading the bigger manifest. One traced run of
  town.spec at both revisions would tell (H1).
- **Saving.** If it's a per-test load cost, about 400 s of runner time per main run and the 1,290 s shard back to about 850.

## N3. Intermittent failures on main since Nov 26

28 red runs of 101 (28%, flat). 26 were `FLAKY_RED` only; 2 had a real failure (town-fixed:388 desktop, votes:54 desktop, Nov 28),
both fixed at their cause the same day. 34 flaky or failed tests in 30 places.

- **Already fixed at their cause (a fix merged after the last red run):** town-fixed:388 ×3 (#1063, #1068), votes:54 ×2 (#1058),
  town-desktop:390 (#1091, today), boss-result:108 (#1074), home-ranked:719 (#1067), grex:298 (#1065), town-chat:1218 (#1061),
  town-rows:147 (afc3c91f), ranked-1v1:489 (#1049), ranked-1v1:141 (#1045), squads-replay:125 (#1042), stranger:98 (#1041),
  town-ranked:105 (#1039), town:225 (#1080), town:1418 (rides pace), moo:158 and global-chat:46 (flakes-ec5b), birdie-home:98
  (birdie-flakes), xp:81, dash:778 and shop:493 (#987).
- **Still open (no fix found after their last red run; each once in 101 runs unless noted):**
  - `town-afk.spec.ts:97` [phone] "the pictures made for her are let go as she leaves" (Expected 0, Received 1): **twice**, Nov 28
    21:13 and Nov 29 03:00, the second after its fix (#1059, 21:43) landed. The fix waits a beat; the cause is still open.
  - `welcome-crate.spec.ts:36` [phone], Nov 29 17:12: "You earned a Welcome…" text not found.
  - `squads-test-tools.spec.ts:42` [phone], Nov 28 00:20: count 3, got 0.
  - `recluse.spec.ts:116` [phone], Nov 27 17:13: 10 against 11 (a move count off by one: the N5 "game ended a move early" pattern).
  - `zebra.spec.ts:89` [desktop], Nov 27 02:15: "play" against "results" (same pattern).
  - `battle-tower.spec.ts:907` [phone], Nov 27 08:17; `shop.spec.ts:2065` [desktop], Nov 27 06:51; `board-tools.spec.ts:234` and
    `public-profile.spec.ts:907` [phone], both in one run Nov 27 14:44 (one slow runner, two specs: likely load, not logic).
  - Boss phase 4 (Nov 29) moved recluse, zebra and battle-tower onto the shared harness, which may have fixed those three without
    naming them; none has recurred in the ~70 main runs since.
- **Pattern.** 20 of the 30 places were fixed at their cause within hours, by a helper per flake (the standing rule working). The
  repeat (town-afk:97) is the one to look at: a fix that waits longer is a fix of the symptom.

## N4. `claude/*` branches doubled

- **Evidence.** `claude/*` 41 → 94; `review/*` 24 → 0. GitHub's compare: 91 of 94 diverged from main (none merged), 55 of them named
  `*-review`, `*-review-2` or `*-delta`, 15 `*-mockup`, `*-preview`, `*-design` or art sheets. The oldest dates from Oct 15.
- **Cause.** Reviews are now pushed as `claude/<pr>-review` (recent briefs name `origin/claude/...-review:REVIEW.md`),
  so the cleanup's `review/*` rule no longer sees them; mockups never had a rule.
- **Change.** Q2 (the rule follows the names). No new checker.
- **Saving.** About 70 branches now and ~15 a day of growth; `git ls-remote` and fetches stay short.

## Helper-sized

- **H1. Why town.spec and solo.spec slowed** (N2): one traced run of each at 5134b2e and 7936696a, the per-test time and what the
  town waits on (`townReady`, the manifest, the district loads). Opus `medium`, read-only first, 45 min; a fix PR only if the cause
  is a per-test cost in the test build.
- **H2. Retire or sample the migration checks** (N1): the four layer twins (chess half 1) and the two boss parity files (unit), once
  the layer migration and boss architecture phase 1 are closed; until then, sample the parity battles on PRs like `KIT_PAIR_SHARE`.
  Opus `high`, 1 h, a decision note naming when; a gate edit, so Eric's OK.
- **H3. town-afk:97 at its cause** (N3): the picture release raced, not waited for. Opus `high`, 45 min, targeted lane.
- **Carried from Nov 26, still open:** desktop-board's time (reach each screen once and resize in place; a guard test, Eric's OK);
  splitting boss-challenge.spec is no longer needed (662 s).
