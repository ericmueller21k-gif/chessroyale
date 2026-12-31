# Pipeline audit, bloat sweep (Dec 31, 2026)

Read-only. Code at `origin/main` 43a7a038 (#1981), compared with Dec 28 (`notes/pipeline-audit-2026-12-28.md`, base 1e80c82b). **110 merges in 3.5
days, about 31 a day** (22 a day before). Features since: the game in five more languages, Rush, Bramble's house and ride, two champions, the soundtrack
page, Focus mode, the 7 px round every board, party work.

Sources (REST, read only): the 596 `check` and `e2e` runs created from Dec 28 05:00 to Dec 31 17:50 UTC and all their jobs, the test records of 82 e2e
runs (all 64 finished runs on main), the plan logs of 119 full-size PR runs, one green run's test-by-test log. Both revisions were built and counted here
with one script, so a few Dec 28 counts differ from that report's. Savings marked "simulated" come from replaying recent main runs' test times through
`e2e/ci-select.mjs`; everything else marked "estimate" is one.

**In one line:** the languages guard went from 1 to 14% of the suite's time when the five languages landed. It ate most of what 20 shards saved, and it is
behind 9 of main's 24 red runs.

## Quick wins (director, under 30 minutes each, same tests)

1. **Merge `claude/test-retries-guards` (c69e1418) as soon as Eric says yes to question 7.** It has waited since Dec 30. The languages guard failed or
   needed a retry in **9 of the 24 red main runs**, 5 of them since the fix was ready. The branch makes the guard wait for the account and for a boss
   token's picture. By the logs, that covers the Weekly Cup misses (3 runs) and "a boss battle lost" (2 runs; the missing element looks like a token's picture).
   It also holds the only other open one, `squads-three-boards:337`. Each red run costs a look and often a re-run of about 40 minutes.
2. **Full runs on 24 shards instead of 20** (`e2e/ci-select.mjs:26`, `ci-select.test.ts`, ops.md, CLAUDE.md), the same edit as Dec 28's. Simulated over the
   last 10 main runs: slowest shard 34.5 → 28.8 minutes, **about 5 to 6 minutes a full run**. Cost: 4 more setups of 100 s, 7 machine-minutes a run (1%).
   Do it when helpers go back to two at once (Jan 1): on Dec 30, 40 or more machines were busy for 14 hours and 55 of 57 full PR runs had a shard
   waiting over 2 minutes. On a day like that it gains nothing.
3. **Put the `full-e2e` label on last, again.** 77 full PR runs were there because of the label (587 machine-hours of the PRs' 904). 48 of them were
   followed by another push of the same branch: 24 canceled (95 h), 13 passed (127 h), 11 failed (101 h; those found something). So up to **222 h, 25% of
   all PR machine time**, bought nothing, and on Dec 30 it was part of the queue. `gallant-hamilton-laoi45` alone had 12 labeled runs. RULES.md:430's rule
   is right; `open-pr.sh`'s fourth argument makes it easy to forget. Drop that argument, and add the label in the step that says "ready".
4. **Trim `notes/STATUS.md` again.** Split on Dec 28, it is already 833 lines and 168 KB, twice its own limit of 400. Move Dec 28 and 29 to the archive,
   and correct "Where things stand", which still describes Dec 29 to 30.

## Helper PRs, ranked

1. **Make the languages guard's pages cheaper** (`e2e/languages-guard.ts`, `boxes`). 2 hours. **It's a guard file, so it needs Eric's yes.**
   - Evidence: its five spec files took 629 s a run on Dec 28 and take 8,967 s now, 58% of the suite's growth. 94 tests; a screen in all languages opens 48
     pages (6 languages, 8 sizes) and takes about 125 s, 3 pages at a time. Each page is a new browser context with an empty cache, so each one downloads
     and compiles the 2.3 MB main file again and makes its own guest account.
   - Change: keep one context for each language and kind of device, and open the page fresh at each size in it (set the window's size, then
     `goto`). Every language, size, screen and check stays; only the browser's cache and the account are kept. Phone and computer
     sizes stay in separate contexts, as touch can't be changed on one.
   - Saving: not measurable without a run. If it makes them 40% cheaper, that's about 3,600 test-seconds and 1 machine-hour a run, and the slowest shard
     goes from 34.5 to 30.3 minutes (simulated). Read its first PR run before merging: if it saves under 20%, drop it.
   - Risk: something a page stores could reach the next size. English goes through the same steps, so a difference would show as a miss, not hide one.
2. **Teach the shard planner which files share both workers** (`ci-select.mjs`, `makespan`). 1 hour, light lane with its unit test. It counts every file as
   one job for one worker, but five kinds of file run their tests side by side (`mode: "parallel"`: the languages files, silly-fit, boss-bar-same,
   boss-bubble, boss-bubble-header). So on afe73b55 it planned 41 minutes for `languages.spec.ts` alone on shard 1. That shard ran its tests in 19 and then
   was empty while shard 5 took 38. Fix: count such a file as two halves (read the mode from the file, so no list goes stale). Simulated over 16 runs: 34.9 → 32.8
   minutes, **about 2 minutes a full run at no cost**; together with 24 shards, 27.3 (over 10 runs). Taking the median of three green runs in place of the last one adds under
   half a minute: not worth it.
3. **`packages/app/test/champion-fx.test.ts` draws every champion's effects four times.** 30 minutes, with the next change to that file. It is the
   slowest unit file, 156 s of the app's 918, in the longest half of `check`, and it grows with each champion. Its first two checks can share one drawing; the
   second drawing in "the same moment is the same picture" must stay. About 25% of its time, 10 to 15 s off `check` (estimate).

## Later, no action now

- **Before Rush opens to players:** its chunk is 1,598 kB (331 gzip), nearly all one text of baked drawings, loaded with `/rush`. It is admins only today
  and behind a loading screen. Loading each champion's drawings with the deck that has him is the obvious cut. Not while the pieces are still changing.
- **The soundtrack's songs (72 MB in `public/tracks`)** came with the page and cost CI about 1 s a checkout. But git keeps every version for good: if the
  songs are ever encoded again, put them in R2 in that change.

## Needs Eric

- **Question 7** (quick win 1) and the guard change in helper PR 1. Both together are the largest gain here.
- **Old branches:** 64 of the 111 that aren't stills have tips over 7 days old (58 on Dec 28), 33 of the 109 stills branches too. The repository shrank from
  3,126 to 2,729 MB after stills went to 2 days, so his yes to those worked.
- **`ShopRoom.tsx` traced** (from Dec 28): still open. No PR of this period ran everything because of it, so I'd leave it.

## Trend (Dec 28 → Dec 31)

"Rush" is Rush's own share of the change, by files with its name in their path.

| Metric | Dec 28 | Dec 31 | Change | Rush | Flag |
| --- | --- | --- | --- | --- | --- |
| Lines, app src | 410,086 | 437,352 | +6.6% | 10,834 of 27,266 | 4.0% without Rush |
| Lines, app test | 72,861 | 77,875 | +6.9% | 1,009 of 5,014 | |
| Lines, server src / test | 83,361 / 90,048 | 84,641 / 93,160 | +1.5% / +3.5% | 0 | |
| Lines, chess src / test | 41,528 / 42,486 | 44,392 / 45,047 | +6.9% / +6.0% | 2,801 of 2,864; 2,396 of 2,561 | |
| Lines, core src / test | 23,867 / 10,042 | 24,325 / 10,208 | +1.9% / +1.7% | 0 | |
| Lines, anticheat / sim / scripts | 4,089 / 22,895 / 28,630 | 4,089 / 23,908 / 29,071 | 0 / +4.4% / +1.5% | sim: all 1,013 | |
| settings.ts | 9,759 | 10,112 | +3.6% | | |
| e2e lines / spec files | 86,692 / 189 | 94,658 / 201 | +9.2% / +6.3% | 657 lines, 3 files | |
| E2e tests passed, full run | 2,245 | 2,571 | **+14.5%** | 3 files | Features: languages, 1 v 1, board edges |
| Unit tests (static), files | 10,192 in 708 | 10,764 in 767 | +5.6% / +8.3% | | 13,537 run (12,553) |
| Unit test time, all jobs added up | about 2,330 s | 2,681 s (app 918, chess 839, server 804, rest about 60) | **+15%** | | Median of 3 runs that ranged from 2,416 to 2,703; partly machine noise |
| Longest `unit` half, main (median by day) | 410 s | 423 to 491 s | +3 to 20% | | 423 on Dec 31 |
| **E2e test time, full run** (median of 8 runs) | 51,134 s (phone 32,376; desktop 18,744) | 65,434 s (44,611; 20,657) | **+28%** | 352 s | Languages 8,340 of the 14,300; 12 new specs 2,766 |
| **Machine time, main's full run** | 7.9 h | 10.0 h | **+27%** | | The same cause |
| Main e2e, created to end (median) | 43.2 min; 31 on Dec 28 with 20 shards | 45.7; 47 on Dec 31 | +6%; **+52% since Dec 28** | | The same cause, plus Dec 30's queue |
| - slowest shard | 36.5 min; 30.3 on Dec 28 | 39.2 on Dec 31 | +7%; **+29% since Dec 28** | | |
| PR e2e wall (median; p75; p90) | 38.8; 79.7; 135 min | 41.0; 57.1; 90.3 | +6%; −28%; −33% | | Median 54 on Dec 30, 21 on Dec 31 |
| `check` wall (median; p75), main | 9.1; 16.0 min | 12.1; 19.8 | **+33%; +24%** | | Dec 30's queue (17.7 that day); 9.2 on Dec 31 |
| `check` wall (median; p75), PR | 9.2; 19.4 | 11.7; 17.6 | **+27%**; −9% | | The same; 11.2 on Dec 31 |
| PR machine-hours; made obsolete by a later push | 626; 40% | 904; 43% | **+44%**; +3 points | | More PRs, pricier runs, the label (quick win 3) |
| **Red main e2e runs** | 10 of 43 (23%) | 24 of 64 (38%) | **+15 points** | | 9 are the languages guard |
| `waitForTimeout` of 1 s or more (fixed numbers) | 256, 706 s | 284, 805 s | **+11%; +14%** | none | New specs; two long ones, 30 s and 15 s |
| docs/ images | 475, 180.9 MiB | 475, 180.9 MiB | flat | | 327 (about 120 MB) no document names: already known |
| Tracked files | 383.8 MB (5,982) | 465.5 MB (6,649) | **+21%** | small | The soundtrack: 72 of the 82 MB |
| `packages/app/public` | 86.1 MB | 158.3 MB | **+84%** | 0 | The soundtrack |
| GitHub repository size | 3,126 MB | 2,729 MB | −13% | | |
| Main chunk (min / gzip) | 2,323 / 806 kB | 2,312 / 799 kB | −0.5% / −0.8% | | Dec 28's helper PR paid for the period's growth |
| Main CSS | 771 kB | 799 kB | +3.6% | | |
| All JS (min) | 8,821 kB | 12,446 kB | **+41%** | 1,598 kB in its main chunk | The five languages' words: 1,428 kB, in files by language and area |
| Other large chunks (kB) | engine 516; bosses 461; ChandyDodge 411; render 367; openings 351 | engine 516; bosses 540; ChandyDodge 425; render 371; openings 351 | bosses **+17%** | | The shared chunk of boss drawings, `bramble-circus` now; I didn't trace its growth |
| PR bodies, median (lines / words) | 27 / 390; none over 40 | 27 / 372; none over 40 | flat | | |
| Decision notes | 81, median 186 words | 113, median 189 | flat | | One over 250 words (269) |
| Area pages | 15,380 lines | 15,734 | +2.3% | 137 | |
| Remote branches | 238 (142 `stills/*`) | 220 (109 stills) | −8% | | |

**Slowest 10 specs** (s, both projects; medians of the first 8 and last 8 main runs): languages 467 → 2,278; languages-coins 29 → 1,973; boss-side 1,718 → 1,798;
languages-shop 59 → 1,660; silly-fit 1,322 → 1,651; languages-match 47 → 1,628; languages-places 28 → 1,429; shop 1,322 → 1,301; boss-dock 914 → 1,203;
tower-party 646 → 1,030. The specs outside the languages that were there on Dec 28 take the same time as before (median ratio about 1.0). Slowest single tests: multiplayer:19 336 s, tutorial-box:198 276 s,
desktop-board:722 270 s, town-chat-history:53 270 s.

**Grew more than 10% without a feature reason:** the red main runs, and the PR machine-hours spent on labeled runs. The rest above has one, but the
languages' costs far more than it needs to.

**What the two open clean-up branches will change:** `claude/lean-2-street` −13,473 / +698 lines (about 3% of app src); `claude/lean-10-tools` −1,301 lines and,
by the notes, about 4.4 MB. Neither moves CI time much.

## Intermittent failures on main

24 red runs of 64. By the brief's rule, only what's still open:

- **Open, fix written, waits for Eric (question 7): the languages guard**, "the same elements as English". 9 red runs: the Weekly Cup (c6985d7d, d78459ec, 456f3bf0), a boss
  battle lost (bbf1367a, 2ed48b17), end pages and a climb over (c1ec7dad, 3c6195ac, b73f7fa8), and one timeout on a slow machine (31328171). The end pages and the climb
  haven't come back since Dec 29; I couldn't prove from the logs that the branch covers them.
- **Open, same branch: `squads-three-boards:337`**, once (489177cc).
- **Already fixed** (a later commit names the cause, and none has failed on main since): bramble:114, crate-banner:464, formats:235, town-controls:265, king-attack:214,
  battle-tower:969, bramble-whole:172, boss-select:1056, boss-dock:507, hidden-boss-room:138, friends:718, autochess-online:168, shop:2666, boss-bar-same:283,
  boss-bar:63, boss-challenge:1490, bramble:167, and two more sent to the director by message.
- **Dec 28's open ones:** town-tags:86, town-chat:868 and boss-powers:158 haven't failed since.

The fixes keep up: every other new cause was read and fixed within hours. The two open ones are the ones that needed a yes.

## What Dec 28 proposed

- **20 shards:** done (#1870). It worked as planned that day: slowest shard 36.5 → 30.3 minutes. The languages then used it up.
- **Split STATUS.md:** done; needs it again (quick win 4).
- **Bramble's and the Hidden Boss's drawings out of the first download:** done (#1871). The main chunk is smaller than on Dec 28 despite this period's features.
- **boss-powers:158 and town-tags:86:** done.
- **Stills 2 days instead of 7:** done. Unlinked ones after 7 days instead of 30, and the old side branches: still open (Needs Eric).
- **ShopRoom.tsx traced:** open, no longer worth it.
- **The tutorials' walks; the 115 s wait in `dungeon-santa-arrival.spec.ts:483`:** open, not worth it on their own.

## I'd leave alone

The build per shard (48 s, never over 73), `npm ci` (10 s), checkout (10 s), `check`'s split in four, docs/'s pictures (already in hand), the main chunk, and
the area pages.
