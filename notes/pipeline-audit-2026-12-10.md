# Pipeline audit, bloat sweep (Dec 10, 2026; run Dec 11 after the usage reset)

Read-only. Code at `origin/main` 2d43e70b (#1351, Dec 10 21:05 CST). Compared against Dec 7 (notes/pipeline-audit-2026-12-07.md, base
60a01e46 = #1315). 321 commits and 35 PRs merged since (#1316-#1351) over 4.1 days, about a third of the last period's pace (115 PRs
in 3.3 days): the week's usage hold. Features since then: the tower shop v2 (a-c, icons, tickets at the start, tap-only), the world
engine (#1333) and rooms on it (#1342, #1344, #1347), challenge loading (#1343), the Hidden Boss room's players box, tablet across a
laptop, multi-boss tower rating, the Stranger's Gravity Well (#1351), and Dec 7's "bosses spare tests" (H1 of the last sweep).

Sources (all `gh api` REST): every `e2e` and `check` run created since Dec 7 01:30 UTC (206 e2e: 35 completed on main, 73 on PRs,
98 PR runs cancelled; 193 check). Per-spec times from the `e2e-summary` artifacts of the three newest green main runs (48503764016,
48372253700, 48361058107) against Dec 7's same three runs (re-read today: total 29,181 s, matching Dec 7's 29,179). Intermittent
failures from the summaries of all four red main runs. Unit timing from the `unit` job of every green main `check` run (34) and the
vitest logs of the newest three plus the Dec 7 base. Bundle from the Vite output in a shard's build log, Dec 7 (47729155453) and Dec
10 (48503764016). **LOC re-measured at both revisions with one script** (`git grep -c`, src counting .ts/.tsx/.css/.js/.mjs), so
its absolute numbers differ from Dec 7's printed ones (app src 320,681 at the base here, 279,080 there); the change column is like
for like.

## What landed since Dec 7

- **Q1, Q2 (caps in prep-pr), done** (8dc898a2, `notes/tools/caps.sh`, Dec 7). They worked: notes −83% words per day, bodies back under
  Dec 3's level (N2 below). Three PRs went past them (see N2).
- **Q3 (delete `claude/geometry-tolerances`), not done.** Still there with `claude/trailer-v2`, `stills/reel-music`, `stills/reel-music-fable`.
- **H1 ("the game ended a move early"), fixed at its cause** (Dec 7, `bossesSpare` in e2e/helpers.ts, decision 2026-12-07-boss-spares-tests):
  pig:260 and xp:568 haven't come back in 35 main runs, nor have profile:524 or town-street-render:80. Close all four.
- **H2 (boss-side), closed by the director with no change** (Dec 7 follow-up). boss-side went 1,140 → 1,250 s (+10%) with 2 more tests
  (Dec 8's God King boxes): feature.

## Trend (Dec 7 → Dec 10)

| Metric | Dec 7 | Dec 10 | Change | Flag |
| --- | --- | --- | --- | --- |
| LOC app src / test | 320,681 / 53,291 | 333,918 / 54,732 | +4.1% / +2.7% | World engine: engine3d.ts 2,009, world/engine.ts 2,445, world/pen.ts 1,715 (town+world 96,572 → 107,386) |
| LOC chess src / test | 34,694 / 33,809 | 35,664 / 34,734 | +2.8% / +2.7% | |
| LOC server src / test | 47,298 / 63,491 | 48,375 / 65,668 | +2.3% / +3.4% | |
| LOC core src / test | 18,898 / 8,263 | 19,349 / 8,468 | +2.4% / +2.5% | |
| LOC anticheat / sim (all) | 3,975 / 20,814 | 3,976 / 21,062 | 0 / +1.2% | |
| settings.ts | 8,046 | 8,214 | +2.1% | |
| scripts/ lines; `frames-*` | 25,149; 38 | 26,433; 39 | +5.1% | |
| e2e lines / spec files | 59,794 / 136 | 61,378 / 136 | +2.6% / 0 | |
| Unit tests (static `it(`/`test(`) | 7,659 in 525 files | 7,837 in 533 | +2.3% | |
| Unit tests run on CI | 6,754 | 6,900 | +2.2% | |
| Unit time, CI (vitest Duration) | 365 s | **550-593 s** (newest three) | +51-62% | **Not code (N3):** same files, same tests, ~1.6× slower on some runners |
| `unit` job, all green main runs | 457 s median | 480 s median (n=34): two groups, 358-489 s and 529-629 s | +5% | Runner speed |
| `check` wall, PR (median; p25, p75) | 9.2 min (7.5, 11.8) | 8.2 (7.4, 10.3; n=94) | −11% | |
| `check` wall, main (median) | 9.8 | 8.6 (n=34) | −12% | |
| E2e test time, full run (3-run avg) | 29,181 s (phone 19,225, desktop 9,956) | 31,674 s (phone 20,843, desktop 10,831) | +8.5% | Under 10%; mostly feature (N1) |
| Slowest 10 specs (s, avg; phone/desktop) | boss-side 1,140; shop 1,079; town 1,068; battle-tower 1,052; desktop-board 914; town-chat 747; recluse 740; boss-challenge 701; boss-bar-same 647; dash 626 | **battle-tower 1,504 (1,103/401)**; shop 1,291 (969/322); boss-side 1,250 (531/719); **town-chat 1,090 (824/266)**; town 1,070 (754/316); desktop-board 938 (2/936); boss-challenge 820 (682/138); recluse 738 (642/95); dash 684 (402/282); town-controls 633 (402/231) | battle-tower +43%; town-chat +46%; shop +20%; boss-challenge +17% | N1 |
| Other specs up ≥60 s | | town-street-render 299 → 545 (+82%); town-controls 420 → 633 (+51%); town-fixed 273 → 461 (+69%); town-afk 327 → 477 (+46%); town-street 285 → 373; town-street-load 199 → 271; account 97 → 157 | | town-street-render 11 → 20 tests, town-street-load 12 → 17, battle-tower 39 → 47: feature. town-chat, town-controls, town-fixed, town-afk, account: **same tests** (N1) |
| Shards (each run's test seconds, fastest-slowest) | 571-1,223; 831-1,256; 827-1,185 | 941-1,208; 907-1,297; 997-1,550 | avg of maxima 1,221 → 1,352 s (+11%) | Runner speed and the town family (N1) |
| CI wall, full main run (all; green) | 25.3; 25.0 (p25 22.4, p75 35.8) | 23.8; 23.9 (n=34; p25 22.3, p75 26.9) | −6% / −4% | p75 fell 9 min: fewer pushes, less waiting on the run before |
| CI wall, today's main runs (Dec 10 CST) | | 22.9 (green, #1350); **26.8 (red, #1351: two flakes that passed on retry)** | | Main is red now (N4) |
| CI wall, PR e2e | 22.6 (p25 17.1, p75 27.7) | 23.4 (n=73; p25 20.8, p75 26.0) | +4% | |
| Red main runs | 19 of 82 (23%) | **4 of 34 (12%)**, all flaky-only (no hard failure) | halved | N4 |
| `waitForTimeout` (literal ms) | 422 in 101 files; 147 ≥ 1 s (314 s) | 442 in 101; 153 ≥ 1 s (325 s) | +5% | |
| Remote branches | 176 | 133 (79 stills, 49 claude, 3 design, 1 audit, main) | −24% | |
| docs/ images | 475 files, 180.9 MiB | 475, 180.9 MiB | flat | |
| Tracked files, total | 362.8 MB (4,467) | 366.1 MB (4,596) | +0.9% | 1.4 MB of it is stills under `notes/` on main (Q1) |
| `packages/app/public` | 77.4 MB | 77.4 MB | flat | |
| Bundle, main chunk (min / gzip) | 1,741 / 622 kB | 1,757 / 624 kB | +0.9% | |
| **Bundle, all JS (min)** | 6,049 kB | **6,742 kB** | **+11.5%** | **Feature, lazy (N5):** the world engine. New: engine 514 (three.js and world/engine.ts), render 420 (town/render.ts split out), BossCharacter 337, engine3d 87, challenge 47, pen 29, camera 26. Gone: you-look 455 → 4, Recluse 335, Town 268 → 189, ShopRoom 156 → 93 |
| Other chunks (min kB) | CSS 622; boss-blitz 464; you-look 455; stranger-storm.webp 388; openings 351; Recluse 335; kits 325; game-screens 294; Town 268; still.jpg 164 | CSS 631; engine 514; boss-blitz 464; render 420; stranger-storm.webp 388; openings 351; BossCharacter 337; kits 325; game-screens 301; Town 189 | | |
| PR bodies | n=115: median 37 lines, 496 words; 52 over 40 (45%), 25 over 60 | **n=35: median 34 lines, 423 words; 12 over 40 (34%), 4 over 60**; longest #1333 2,155 words, #1351 1,777, #1344 1,591, #1329 1,015 | −8% / −15% | Caps working (N2) |
| Decision notes | 150 in 3.3 days, 56,628 words (~17,000/day); median 207; 78 over 200, 13 over 1,000 | **48 in 4.1 days, 11,915 words (~2,900/day); median 214; 28 over 200, 4 over 250, 1 over 1,000** (stranger-gravity-well-look 1,196) | **words per day −83%** | Caps working (N2) |
| Area pages | 11,643 lines | 12,573 | +8.0% | **town-square.md 1,830 → 2,451 lines (+34%), 54,060 words** (N2): #1333 added 539 lines |

**Grew more than 10% with no feature reason:**
- **The town specs on the same tests** (N1): town-chat +46%, town-controls +51%, town-fixed +69%, town-afk +46%, account +62%. Per-run
  numbers swing 2× (town-chat 709-1,855 s), so part of it is runner speed; the step up lines up with the rooms-engine merges of Dec 9.
- **town-square.md +34% in one period** (N2), against the 5-lines-per-PR cap.
- Not code: unit Duration +51-62% (N3, runner speed).

**Grew more than 10% with a feature reason:** all JS in the bundle (the world engine, lazy chunks; the main chunk +0.9%), battle-tower
(+8 tests), town-street-render (+9 tests), the slowest shard's test seconds (shared with N1).

**Fell:** red main runs (23% → 12%), decision-note words per day (−83%), PR bodies (−15% words), `check` wall (−11-12%), main e2e wall
p75 (35.8 → 26.9 min), remote branches (−24%).

## Quick wins (under 30 minutes each, director-sized)

- **Q1. Take `notes/` off main, and make prep-pr strip it.** Main carries 22 hand-off files under `notes/` (11 stills, 1.4 MB from #1324
  `notes/assets/recluse-players-box/`, plus `notes/assets/town-render-pass/` and 9 `notes/pr-body-*.md`), added Dec 6-7. rules-common
  says never commit `notes/` on a work branch; prep-pr.sh strips `review/` and root markers (lines 10-11) but not `notes/`. Add
  `git cat-file -e HEAD:notes 2>/dev/null && git rm -r -q notes` beside line 10 (the cause), and remove the folder from main in one light
  PR. 15 min.
- **Q2. Delete `claude/geometry-tolerances`** (carried since Nov 26). 2 min. The other three still wait on Eric's yes.
- **Q3. Re-run the two flakes on main's red run, or fix forward** (N4): boss-side:420 [desktop] and stranger:270 [phone]. Merge-on-green
  says only fixes merge while main is red.

## N1. The town specs got slower on the same tests

- **Evidence.** Same test counts since Dec 7: town-chat 40, town-controls 16, town-fixed 20, town-afk 14, account 3; +46% to +69% each.
  Totals per main run: 29,148-29,239 s through Dec 8 22:52, then 29,656 (#1333), 31,928 (#1343), 32,826 (#1347), 31,794, 30,403.
  Per spec the runs swing up to 2×, so a single run proves nothing; the three-run average does.
- **Likely cause.** The rooms on the world engine (#1342, #1344, #1347, Dec 9): every town entry and room now loads three.js and the
  engine chunk, and the suite-wide `penDrawsAll` fixture (helpers.ts) listens to every console line. A look, not a fix yet.
- **Helper (H1).** Opus `high`, read-only first, 45 min: time one town-chat test before (60a01e46) and after (main) locally, find where
  the seconds go (load curtain, engine warm-up, a wait), then one fix in the shared path if one shows. If it is the load curtain
  (Eric's "load first, then show" rule), report it and change nothing.

## N2. Caps worked for bodies and notes; area pages grew instead

- **Evidence.** Notes ~17,000 → ~2,900 words a day; 13 → 1 over 1,000 words. Bodies 52 of 115 → 12 of 35 over 40 lines. The three
  long ones went through with LONG=1 or around prep (#1333 world engine 108 lines, #1344 108, #1351 139; notes stranger-gravity-well-look
  1,196 and -well 763, rooms-one-path 733 words). **The detail moved to the area page:** town-square.md is 2,451 lines and 54,060 words
  (about 70k tokens), and every helper in the town reads it (impact.mjs names it).
- **Change (director, 20 min, Q-sized).** caps.sh: also count lines added to each `docs/areas/*.md` and refuse over 30 without LONG=1
  ("edit in place; design goes in docs/ideas/").
- **Helper (H2).** Haiku or Opus `medium`, 45 min, docs only: split the world engine out of town-square.md into `docs/areas/world-engine.md`
  (its own area: rooms, pen, lens, lightmap), and cut town-square.md's dated history lines to the current behavior. Target under 1,200
  lines. Saves every town helper ~35k tokens per read.

## N3. Unit time: runner speed, not code

The newest three `unit` jobs ran 550-593 s against 365 s at the base. The same files took longer by the same factor (crates.test, 37
tests unchanged, 22 → 37 s; squads-lone 14 → 25 s; tests sum 778 → 1,188-1,286 s; transform and prepare up too), on the same runner
image (ubuntu-26.04 20261129.15.1). Over all 34 green main runs the job splits into two groups (358-489 s and 529-629 s); median 480 s,
+5%. No change proposed; `check` (8.6 min) still ends well before e2e (24 min).

## N4. Intermittent failures on main since Dec 7

4 red of 34 (12%), each red only for a test that passed on its retry (the Nov 10 rule). No hard failure on main in the period.
- **Already fixed:** shop:1686 Boingo's crate tease (Dec 8 00:57; 33c34b70), boss-side:473 the God King's sword raise (Dec 8 12:58;
  e8a30922), town-controls:253 "right goes south" (Dec 9 08:24; ce49a4f1, #1346).
- **Open (both in the newest run, #1351, so main is red now):**
  - `boss-side.spec.ts:420` [desktop]: Moo's entrance words 8.1 px over his head, 10 expected (`boss-side.spec.ts:454`). First seen.
  - `stranger.spec.ts:270` [phone]: a ratio 0.222, under 0.2 expected (`stranger.spec.ts:477`), on the spec #1351 changed the same day.
- **Pattern.** The geometry and timing flakes are fixed within a day, as before; Dec 7's "game ended early" family is gone since `bossesSpare`.

## N5. The bundle: two town renderers while the engine moves in

All JS +693 kB (+11.5%), all lazy: three.js now arrives with `world/engine.ts` (engine chunk, 514 kB) by a dynamic import in
`town/engine3d.ts`, and `town/render.ts` (4,968 lines, unchanged) became its own 420 kB chunk because both renderers import from it
(Town.tsx lines 74 and 81). The main chunk barely moved (+16 kB). Not bloat while the move runs; **carried:** when the town's switch
(`ENGINE_3D`) settles on one renderer, retire the other's code (the 2D drawing in render.ts or engine3d), and the bundle should drop by
roughly the render chunk.

## Helper-sized

- **H1. The town specs' slowdown** (N1). Opus `high`, 45 min, read-only first.
- **H2. Split town-square.md** (N2). Opus `medium`, 45 min, docs only, light lane.
- **Carried, still open:** retire or sample the migration checks (the layer twins, boss-kit-parity) when the boss migration closes
  (Eric's OK); desktop-board's time (938 s, a guard test, Eric's OK); one renderer for the town (N5) when the engine switch settles;
  folding the town's four measuring scripts into one (after the render work ends).
