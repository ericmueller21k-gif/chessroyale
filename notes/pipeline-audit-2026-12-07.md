# Pipeline audit, bloat sweep (Dec 7, 2026)

Read-only. Code at `origin/main` 60a01e46 (#1315, Dec 6 19:27 CST). Compared against Dec 3 (notes/pipeline-audit-2026-12-03.md, base
76b80386 = #1205). 733 commits and 115 PRs merged since (#1194-#1315), over 3.3 days. Features since then: the Battle Tower's shop
(tickets, tower pieces, the seal's shop, the Dice Block), tower parties with bots, mode-ranks screens and live ranks, the day streak,
chat reports, handle filters and the guest chat view, country flags, the landing overhaul, the boss room at every key size (#1262),
the Dec 5-6 audits' fixes (A-E), the town stutter rounds and render pass, the judges' replay alerts, uptime checks, the impact map
(`scripts/impact.mjs`), merge-on-green.

Sources (all `gh api` REST):
- Every `e2e` and `check` run created after 76b80386 (Dec 3 17:30 UTC): 82 completed main e2e runs (34 more cancelled), 171 PR e2e
  runs (169 cancelled), 107 main and 226 PR `check` runs. Job times: every shard of all 63 green main e2e runs; every third green
  `check` run (107).
- Per-spec e2e times: the `e2e-summary` artifacts of the three newest green first-attempt main runs (47712801408, 47714755674,
  47729155453), averaged, against Dec 3's same three runs (re-read today; their total reproduces 27,478 s).
- Intermittent failures: the `e2e-summary` artifacts of all 19 red main runs.
- Unit: vitest's `Duration` line and per-file times from the `unit` jobs of today's three newest green main `check` runs.
- Bundle and LOC: **both revisions measured today in this container, with one script**, so the columns match each other (not
  always Dec 3's printed figures; where they differ, the re-measured base is shown).

## What landed since Dec 3

- **Q1 (batch `max-parallel: 20`), done** (#1208, batch.yml line 71). Only two batch runs since, so it hasn't been tested under load.
- **Q2 (mockup, preview and design branches into the 3-day rule), done** (#1208, branch-cleanup.yml line 76). Remote branches 269 → 176.
- **Q3 (delete `claude/geometry-tolerances`), not done:** it's still there, along with `claude/trailer-v2`, `stills/reel-music` and
  `stills/reel-music-fable` (Eric's yes is still needed for the last three).
- **Q4 (briefs point at the caps), not done in practice:** 23 of the 150 briefs written or edited since Dec 3 cite rules-common or
  the 40-line cap (15%, up from 9%). PR bodies and notes grew again (N2).
- **N1 / H1 (the duel-detection test), fixed at its cause** (#1215): `fairplay-duel-detection.test.ts` fell 324 → 42 s, and vitest's
  Duration 450 → ~365 s while the test count rose 10%.
- **H2 ("the game ended a move early"), not done, and it came back twice more** (N3).
- **H3 (the two fairplay.spec flakes), fixed** (#1219); neither recurred in 82 runs. Dec 3's other open flakes (town-street-render:244
  and :158, boss-powers:379, votes:54, autochess-board:559) didn't recur either. Close them.

## Trend (Dec 3 → Dec 7)

| Metric | Dec 3 | Dec 7 | Change | Flag |
| --- | --- | --- | --- | --- |
| LOC app src / test | 269,809 / 50,975 | 279,080 / 53,179 | +3.4% / +4.3% | |
| LOC chess src / test | 33,352 / 31,595 | 34,836 / 32,888 | +4.4% / +4.1% | |
| LOC server src / test | 42,600 / 52,958 | 47,508 / **62,761** | +11.5% / **+18.5%** | Feature: tower shop (tower-shop.ts 391, tower-items tests 443), events (+469 src, +814 tests), lobby +642, judges' audit (1,167 test lines), chat report (494). Plus `test/data/common-names.txt` (8,332 lines of data, handle filter): not code, counted only in `all` |
| LOC core src / test | 17,407 / 7,552 | 18,978 / 8,341 | +9.0% / **+10.4%** | Feature: tower shop, dice, streak; crates tests +168 |
| LOC anticheat, all / sim, all | 3,955 / 20,190 | 3,997 / 20,960 | +1.1% / +3.8% | |
| settings.ts | 7,466 | 8,046 | +7.8% | |
| scripts/ lines; `frames-*` scripts | 21,953; 38 | **25,421**; 38 | **+15.8%** | Feature: impact.mjs (1,109), reel landing slides (495), mode-ranks stills (306); and four town measuring scripts from the Dec 5-6 stutter work (perf-town, town-stutter, town-overlay-stills, town-render-pass: 1,017 lines), which town-square.md and code comments name as the town's tools: feature |
| e2e lines / spec files | 57,434 / 136 | 60,084 / 136 | +4.6% / 0 | |
| Unit tests (static `it(`/`test(`) | 7,048 in 486 files | 7,651 in 522 files | +8.6% | |
| Unit tests run on CI (`unit` job) | 5,928-6,116 | 6,754 | +10-14% | Feature |
| Unit time, CI (vitest Duration) | ~450 s | **~365 s (363-376)** | **−19%** | #1215. Collect is now 224-231 s of it (summed over workers) |
| `unit` job (median; p25, p75; n=107) | 482 s (428, 565) | 457 s (421, 567) | −5% | Still `check`'s long pole |
| Chess halves (job medians) | half 1 336 s; half 2 290 s | **half 1 177; half 2 159** | **−47% / −45%** | |
| `check` wall, PR (median; p25, p75) | 10.4 min (8.2, 16.2) | 9.2 (7.5, 11.8; n=226) | −12% | Queue gone (Q1 and few batch runs) |
| `check` wall, main (median; p75) | 10.2 (15.2) | 9.8 (13.3; n=107) | −4% | |
| E2e test time, full run (3-run avg) | 27,478 s (phone 18,033, desktop 9,447) | 29,179 s (phone 19,225, desktop 9,956) | +6.2% | 568 s of the 1,701 is boss-side (N1) |
| Slowest 10 specs (s, avg; phone/desktop) | shop 1,000; town 974; desktop-board 889; battle-tower 883; town-chat 839; recluse 741; boss-challenge 695; dash 641; boss-bar-same 620; boss-side 572 | **boss-side 1,140 (498/642)**; shop 1,079 (806/273); town 1,068 (747/321); battle-tower 1,052 (801/251); desktop-board 914 (0/914); town-chat 747 (568/180); recluse 740 (648/92); boss-challenge 701 (584/117); boss-bar-same 647 (647/0); dash 626 (372/255) | **boss-side +99%**; battle-tower +19%; town-chat −11% | N1 |
| Other specs moving ≥100 s or >25% (≥150 s) | | tower-party 90 → 193 (+114%); boss-bar 233 → 309 (+33%); quests 148 → 196 (+32%); squads-play 135 → 176 (+30%); global-chat 132 → 168 (+27%) | | tower-party: 4 → 8 tests (bots, the pick): feature. battle-tower: 31 → 39 tests (tower shop): feature. **boss-bar: same 13 tests, +33%; quests, squads-play, global-chat: no spec change** (run noise or slower app paths: one look in H2) |
| Shards (each run's test seconds, fastest-slowest) | 832-1,282; 805-1,033; 657-1,022 | 571-1,223; 831-1,256; 827-1,185 | slowest +10% (avg of maxima 1,112 → 1,221 s) | Whole file-projects are placed; the biggest (desktop-board desktop 914 s, shop phone 806, battle-tower phone 801) still fit under the slowest shard |
| Shard job (median, all 63 green main runs) | 918-1,054 s | 1,059 s | ~+5% | Queue median 3 s, p75 4 s (Dec 3: p75 up to 167 s) |
| CI wall, full main run (all; green) | 24.5; 24.2 (p25 21.6, p75 33.0) | 25.3; 25.0 (n=82; p25 22.4, p75 35.8) | +3% | p75 is the "one run at a time" group: a run waits for the one before it (e.g. 47697379088: 44.2 min, its shards ran 24 min with a 3 s queue) |
| CI wall, today's main runs (Dec 6 CST) | | 21.6, 24.9, 21.6, 22.4, 26.3, 25.0, 22.2, 25.1, 23.2, 25.9, 32.2, 24.4, 26.1, 21.0, 22.8, 44.2, **52.9 (red)**, 37.6, 23.0, 27.4, 22.2 (+6 cancelled by newer pushes) | | The one red run: shard 1 "lost communication with the server" at 52 min (a GitHub runner fault, no test failed; its log is gone) |
| CI wall, PR e2e | 24.0 (p25 19.9, p75 36.9) | 22.6 (n=171; p25 17.1, p75 27.7) | −6% | |
| Red main runs | 17 of 75 (23%) | 19 of 82 (23%); Dec 6 CST: 1 of 22 (a runner fault) | flat | N3 |
| `waitForTimeout` (literal ms, re-measured both) | 405 in 100 files; 140 ≥ 1 s (304 s) | 422 in 101 files; 147 ≥ 1 s (314 s) | +4% | |
| Remote branches | 269: 124 stills, 66 claude, 75 review, 3 design | **176**: 105 stills, 57 claude, 9 review, 1 audit, 3 design, main | **−35%** | Q2 working |
| docs/ images | 475 files, 180.9 MiB | 475 files, 180.9 MiB | flat | The gate holds |
| Tracked files, total | 367.2 MB | 362.8 MB | −1.2% | |
| `packages/app/public` | 87.7 MB | **77.4 MB** | **−12%** | |
| Bundle, main chunk (min / gzip) | 1,656 / 585 kB (re-built today) | 1,741 / 619 kB | +5.1% / +5.8% | Feature: Landing, Crates, SignIn, App, DiceBlock, the tower shop's art |
| Other chunks (min kB) | CSS 596; boss-blitz 464; you-look 449; stranger-storm.webp 388; openings 351; kits 324; Recluse 318; game-screens 284; Town 252; still.jpg 164; ShopRoom 153; sound-worker 133 | CSS 622; boss-blitz 464; you-look 453; stranger-storm.webp 388; openings 351; Recluse 335; kits 325; game-screens 294; Town 268; still.jpg 164; ShopRoom 156; sound-worker 141; AutoChess 113; birdie-cutscene.png 109 | CSS +4.4%; Town +6.4%; Recluse +5.2%; the rest ≤ 4% | |
| Vite build (this container, both revisions) | 21 s (12.0 s Vite) | 20 s (12.3 s Vite) | flat | |
| PR bodies | n=109: median 32 lines, 424 words; 32 over 40, 20 over 60 | **n=115: median 37 lines, 496 words; 52 over 40 (45%), 25 over 60**; longest #1194 5,345 words, #1231 3,922, #1195 3,697, #1228 2,836, #1283 2,355 | **+16% / +17%** | **N2** |
| Decision notes | 145 in 3.5 days, 48,217 words (~13,900/day); median 205; 75 over 200, 9 over 1,000 | **150 in 3.3 days, 56,628 words (~17,000/day); median 207; 78 over 200, 13 over 1,000**; longest dice-block 2,307, judges-delta3-fixes 2,143, weekly-cup-audit-fixes 1,873, tower-piece-items 1,528, tower-tickets 1,523, guest-chat-view 1,392 | **words per day +22%** | **N2** |
| Area pages | 10,704 lines | 11,687 | +9.2% | battle-tower.md +169, shop.md +106, town-square.md +96, ranked.md +72 |

**Grew more than 10% with no feature reason:**
- **boss-side.spec (+99%, +568 s for +2 test titles)** (N1). The ask (Eric, Dec 5) is a feature; the cost isn't: each boss plays a
  whole Stockfish battle to its result screen to look at it.
- **PR bodies and decision notes, for the second audit running** (N2). The CI warnings fire and are ignored.
- To look at, not flagged as bloat yet: boss-bar.spec +33% on the same 13 tests (H2).

**Grew more than 10% with a feature reason:** server src and tests, core tests, scripts/ (impact.mjs, the town's measuring scripts), battle-tower and tower-party
specs, unit test count.

**Fell:** vitest Duration (−19%), chess halves (−45%), `check` PR wall (−12%), PR e2e wall (−6%), remote branches (−35%),
`packages/app/public` (−12%), shard queueing (p75 167 s → 4 s).

## Quick wins (under 30 minutes each, director-sized)

- **Q1. The PR body cap at the place every body passes through** (N2, a fix of the cause rather than another warning). Every PR body
  goes through the director's `notes/tools/prep-pr.sh` (or `prep-pr2.sh`). Have it print the body's line and word counts and refuse
  a body over 40 lines (exit 1 with "move detail to the area page"), with a `--long` flag for full-lane PRs the director chooses to
  let through. The check.yml warning (line 61) stays as it is. Evidence: 52 of 115 bodies over 40 lines although the warning fired
  on every one of them; Dec 3's Q4 ("briefs cite the cap") reached 15% of briefs. 20 min.
- **Q2. The same for decision notes, in the helper's own last step.** rules-common.md line 49 caps a note at about 120 words; 78 of
  150 notes are over 200. Add to prep-pr.sh: `wc -w` every added `docs/decisions/*.md` and refuse over 250 words (the CI warning is
  at 200). The long ones are review findings and test lists copied in (judges-delta3-fixes 2,143, weekly-cup-audit-fixes 1,873):
  they go on the `review/*` branch or the area page. 10 min, with Q1.
- **Q3. Delete `claude/geometry-tolerances`** (carried since Nov 26; its asserts haven't come back in 258 main runs). 2 min.

## N1. boss-side.spec doubled for a sweep of still screens

- **Evidence.** `e2e/boss-side.spec.ts` 572 → 1,140 s (phone 192 → 498, desktop 379 → 642), identical in all three runs (±1 s), now
  the slowest spec. #1262 (Dec 5, "every key size", Eric's audit ask) added one test per boss in `BOSS_KITS` (lines 27-81): each
  loads `?brain=stockfish&pace=quick`, waits up to 60 s for play, plays to `results` (30 s), and only then steps through the key
  sizes (`waitForTimeout(400)` per size). The battle is played to reach the two screens being measured.
- **Change (helper, targeted lane; a guard test of Eric's Dec 4 and Dec 5 rules, so Eric's OK).** Reach both screens without
  playing: the battle screen right after `play`, then the result screen from a `?debug` end (a `results` jump, if `debug` has one; if
  not, add one) instead of a played-out game. Keep every boss and every key size: the check is the same, only the way in changes.
- **Saving.** About 400-500 s of test time a full run (runner minutes, not wall: spread over 15 shards and 2 workers it is ~15 s of
  wall). Worth doing because it also takes Stockfish out of a layout test (one less way to flake), not for speed.

## N2. PR bodies and decision notes, again

- **Evidence.** Bodies: median 32 → 37 lines, 424 → 496 words; 52 of 115 over 40 lines (45%), 25 over 60; the five longest
  2,355-5,345 words, all full-lane or audit PRs (#1194 online audit, #1231 town audit, #1195 ranked audit, #1228 guest chat view,
  #1283 tower pieces). Notes: 56,628 words in 3.3 days (~17,000 a day, +22% on Dec 3, +370% on Nov 30); 13 over 1,000 words.
- **Cause.** Dec 3 named it: the caps live in rules-common.md, which most briefs don't cite, and review findings are copied into the
  note and the body. Dec 3's fix (Q4, "briefs cite the caps") depended on every brief remembering, and it didn't take (15%). The CI
  warnings come after the writing is done and nobody reads them. So the fix goes where every body and note passes before it is
  published: the director's prep script (Q1, Q2), which is also outside the quality gates (no Eric OK needed).
- **Saving.** At Nov 30's level, about 13,000 words a day less writing, and every later helper that opens an area reads less.

## N3. Intermittent failures on main since Dec 3

19 red runs of 82 (23%). On Dec 6 (CST) 1 of 22, and that one was a GitHub runner fault (no test failed). 21 failing or flaky
places.

- **Real failures, fixed within hours:** front-door:87 ×2 (Dec 3, both projects); install:58, problems:67, town:416 ×2 (Dec 3
  21:55-22:16, fixed by #1224); battle-tower:113, zebra-home:102, tower-party:80 (Dec 4 03:01, the tower's walking keys, fixed by
  20b6adaa and #1242/#1251); events:101 ×2 (Dec 5 07:06-07:25, both projects, a 300 s timeout, fixed by #1267).
- **Flakes already fixed at their cause (a fix after the last red run, none since):** formats:136 (#1250), town-chat:1309
  (#1250, #1296), town-controls:514 (#1275), town:1194 (#1250), events:177 (#1256/#1267), chat:81 (#1259), town-street-render:258
  (#1273), formats:235 (#1279, #1286), battle-tower:294 (afb3bd04).
- **Still open (no fix found after their last red run; once each in 82 runs):**
  - `pig.spec.ts:260` [phone], Dec 4 04:13: Wrangler's SHOWDOWN, "play" expected, "results" got.
  - `xp.spec.ts:568` [phone], Dec 4 00:09: a solo battle left mid-game, the reload's card: "play" expected, "results" got.
  - `profile.spec.ts:524` [phone], Dec 4 00:09: the coin heads-up not visible.
  - `town-street-render.spec.ts:80` [phone], Dec 3 22:54: "only what's near": the boxes' plans worked out again with the camera
    still. Its fix (0e72104c) came before this run; the town's render work since (#1296, #1311) may have changed it.
- **Pattern.** "The game ended a move early" now has five specs: boss-powers:379, recluse:116, zebra:89 (Nov 30) and pig:260,
  xp:568 (Dec 4). Five spec-by-spec flakes with one shape is the "fix the cause" case (H1). The rest: 17 of 21 places fixed at
  their cause within a day, as on Dec 3.

## Helper-sized

- **H1. "The game ended a move early", at its cause** (Dec 3's H2, now five specs). All five poll `match.phase.kind` for "play" after
  a reload or a power and read "results": the game finished first. Likely one cause in the shared harness (a quick-paced bot or boss
  reply, or a clock, ending a short game before the test looks). Opus `high`, 45 min, read-only first, then one fix in `e2e/helpers.ts`
  or the debug params, not five spec edits.
- **H2. boss-side without the played battle** (N1). Opus `high`, 45 min, targeted lane, Eric's OK first (a guard test). While there,
  one look at boss-bar.spec (+33% on the same tests) and quests, squads-play and global-chat (+27-32%, no spec change).
- **Carried, still open:** retire or sample the migration checks (the layer twins, boss-kit-parity) when the boss migration closes
  (Eric's OK); desktop-board's time (914 s, a guard test, Eric's OK).
- **Not proposed:** folding the four town measuring scripts into one (1,017 lines; the area page and code comments point at each by
  name, so it isn't a 30-minute job, and the town's render work is still going on). Revisit when it ends.
- **Not proposed:** splitting the `unit` job. It is `check`'s long pole (457 s), but `check` (9-10 min) finishes well before the e2e
  run (22-25 min) that a merge also waits for, so it saves no one any time.

## Follow-up (director, Dec 7 07:35Z): N1 / H2 closed, no change
The helper (claude/boss-side-no-battle @ 13bbc699) measured it: no battle is played. The key-size test already ends with
`match.resign()` and the results show 0.1 s later. Per test ~15 s: start 2.5, boss intro 4.8, battle sizes 2, his result attack 2.9,
result sizes 2. The only lever is skipping the intro (~200 s of 1,225 s test time, seconds of wall over 15 shards), and it would change
what's measured (the entrance line counts toward "no sideways scroll"). Not worth weakening a guard test: closed. The +99% is the
Dec 5 feature itself (one test per boss). boss-bar +33%: same 14 bosses and spec since Dec 2, no local outlier: runner load.
