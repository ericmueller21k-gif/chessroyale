# Pipeline audit, bloat sweep (Dec 28, 2026)

Read-only. Code at `origin/main` 1e80c82b (#1868), compared with Dec 24 (`notes/pipeline-audit-2026-12-24.md`, base 9e3a9a53). **78 merges
in 3.5 days, about 22 a day** (55 a day before). Features since: sign-up with a password, the trade check and payments work, tutorial crates,
Bramble's battle, two champions, and a wave of about 20 "tight" fix PRs on Dec 24.

Sources (REST, read only): the 459 `check` and `e2e` runs created from Dec 24 18:06 to Dec 28 05:11 UTC, all their jobs, 1,746 shard records, the
plan logs of 162 PR runs, and the logs of three green main runs. Both revisions were built and counted here with one script, so a few Dec 24
line counts differ from that report's. "Real run" means a run that finished; canceled ones are left out.

## Quick wins (director, under 30 minutes each, same tests)

1. **Run full e2e runs on 20 shards, not 15** (`e2e/ci-select.mjs:26` `MAX_SHARDS`, the numbers in `packages/server/test/ci-select.test.ts:163-166`,
   and the "15" in ops.md and CLAUDE.md). CI's own planner, given main's last green times, plans 28 minutes a shard with 15 and 21 with 20. The
   slowest shard really takes 36.6 minutes (its machine is about 21% slow), so expect about 28. **Saving: about 8 minutes on every full run, main's and
   PRs' alike; there were about 20 a day.** Cost: 5 more setups of 100 s, 8 machine-minutes a run (2%). The two reasons against it on Dec 24 have
   weakened: only 6 of the 61 full runs since Dec 25 06:00 UTC had a shard wait over 2 minutes, one of them over 10; and GitHub now gives more than
   the 40 machines at once that report measured (45 or more for 3.6 hours on Dec 24, 63 at the most). On a crowded day it neither helps nor hurts much.
2. **Split `notes/STATUS.md`.** It is 1.49 MB and 8,452 lines (819 KB on Dec 10), too long to read whole, and RULES.md:30 tells a restarted
   session to read it. The newest entry is at line 1,970. The top is Dec 14 and the bottom is Dec 22, and HANDOFF.md section 4 says to read the
   top 70 lines and the bottom 45, so a restarted director would start from a two-week-old state. Move everything before Dec 26 to
   `STATUS-archive.md`, keep one place for new entries (the top), and correct RULES.md:30 and HANDOFF.md. `CHANGELOG.md` has been stale since Nov 2:
   drop it from the reading list. Saves a wrong start after the next restart, and most of the reading.

## Helper PRs

1. **Take Bramble's and the Hidden Boss's drawings out of the first download.** 1 to 2 hours, targeted lane. Every other boss's drawing already loads with
   the match; these two are in the main chunk because of one import each:
   - Bramble, 50 kB: `components/Board.tsx:5` imports `bramble-show.ts`, whose line 14 imports `characters/bramble-wild.ts`, which imports `bramble.ts`.
   - The Hidden Boss, 37 kB: `solo.ts:5` and `net.ts:112` (through `recluse-online.ts:12`) import `recluse-phase2.ts`, whose line 2 imports
     `characters/recluse.ts` to add up how long his animations last.

   **Saving: 87 kB, 32 kB gzip, 4% of what every visitor downloads first** (measured by cutting those modules out of the built file). Bramble (these
   files, his rules and his sounds) is 71 of the 117 kB the main chunk grew since #1798; the Hidden Boss was there before. Fix: load both through the match's screens, or keep the few lengths and points they need in a small file of numbers.
   Then add one line to the boss recipe: nothing `Board.tsx`, `solo.ts` or `net.ts` imports may import a boss's drawing. Risk: a boss's first frame if a
   drawing comes late; `boss-smoke`, `recluse` and `bramble` specs cover it.

## Needs Eric

- **`e2e/boss-powers.spec.ts:158` (Ginger's Freeze) isn't on his list of guard tests to approve, and it fails the most often of the open ones:** four PR
  runs of about 104. Cause known (STATUS, Dec 25): on turn 6 the engine's game sometimes leaves no move after which the freeze can come. All four
  ended in "no move kept", two of them from the same position. Fix: start the battle from a fixed position that always has one. No check
  changes. It is a guard file, so ask with the four he already has.
- **`e2e/town-tags.spec.ts:86`:** the fix is written and waits for his yes. It turned main red twice in this period (Dec 26 and Dec 28).
- **Follow `ShopRoom.tsx` through the code instead of running everything.** It alone made 6 PR runs full (43 of 626 PR shard-hours). Taking it off the
  `full` list isn't enough: the town's area then picks 25 specs and misses the tower, the Hidden Boss's room and the tower tutorial, so it needs an
  area with every spec that enters a room. Worth about 25 shard-hours a period (4%). PRs would test less; main would still test everything.
- **The repository is 3.1 GB on GitHub** (538 MB on Nov 9). GitHub asks for under 1 GB and strongly advises under 5. Files that are only on stills branches come to about 1.29 GB,
  on the notes branch 420 MB, on other side branches 790 MB (`design/trailer-music` 120, `claude/boss-art` 115). Nothing is slow because of it today: the
  daily cleanup, which fetches everything, takes 75 to 100 s. Two choices are his: stills kept 2 days after a merge instead of 7, and unlinked ones 7 days
  instead of 30 (142 `stills/*` and 13 `claude/*-stills` branches now); and the 58 other branches with tips over 7 days old. GitHub frees the space later,
  on its own schedule, so I can't promise a size.
- **The tutorials' walks** (from Dec 24): 3,696 s now, still 8% of the suite. The two box rules still overlap on a computer (about 550 s). With 20
  shards that is worth under a minute a run, so I'd leave it.

## Trend (Dec 24 → Dec 28)

| Metric | Dec 24 | Dec 28 | Change | Flag |
| --- | --- | --- | --- | --- |
| Lines, app src / test | 402,132 / 70,688 | 414,722 / 73,575 | +3.1% / +4.1% | |
| Lines, server src / test | 71,114 / 82,302 | 83,669 / 90,492 | **+18%** / +10% | 10,005 of the 12,555 are one word list, `common-passwords.ts` (sign-up). Without it +3.6% |
| Lines, chess src / test | 41,536 / 42,010 | 42,119 / 42,704 | +1.4% / +1.7% | |
| Lines, core src / test | 23,514 / 9,895 | 23,971 / 10,136 | +1.9% / +2.4% | |
| Lines, anticheat / sim / scripts | 4,111 / 23,011 / 24,927 | 4,111 / 23,057 / 25,007 | flat | |
| settings.ts | 9,639 | 9,759 | +1.2% | |
| e2e lines / spec files | 82,385 / 180 | 87,182 / 186 | +5.8% / +3.3% | |
| E2e tests passed, full run | 2,090 | 2,242 | +7.3% | |
| Unit tests (static), files | 9,754 in 668 | 10,172 in 708 | +4.3% / +6.0% | 12,553 run |
| Unit test time, all jobs added up | not kept | about 2,330 s (app 904, other packages 735, chess 693) | | Medians of three main runs |
| Longest `unit` half (median) | 409 s | 411 s on PRs, 410 on main | flat | |
| **E2e test time, full run** (median of the day's main runs) | 47,533 s | 50,810 s (phone 32,038; desktop 18,772) | +6.9% | |
| Machine time, main's full run | 7.2 h | 7.7 h | +7% | |
| Main e2e, created to end (median) | 45.3 min over the period | 43.2; 37 to 39 since Dec 26 | −5% | |
| - slowest shard | 36.3 min | 36.5 min | flat | |
| PR e2e wall (median; p75; p90) | 34.3; 48.3; 69.2 | 38.8; 79.7; 135.2 | **+13%; +65%; +95%** | Dec 24's wave only (median 115 min that evening); 35 to 40 min every day since |
| `check` wall (median; p75), main | 8.6 after the split | 9.1; 16.0 | +6% | |
| `check` wall (median; p75), PR | 8.9 after the split | 9.2; 19.4 | +3% | |
| PR shard-hours; made obsolete by a later push | 1,409; 48% | 626; 40% | −8 points | |
| Red main e2e runs | 23 of 96 (24%) | 10 of 43 (23%) | flat | Two causes open |
| `waitForTimeout` of 1 s or more (fixed numbers) | 203, 557 s | 228, 661 s | **+12%; +19%** | New specs; the longest new one is 6 s |
| docs/ images | 475, 180.9 MiB | 475, 180.9 MiB | flat | |
| Tracked files | 378.9 MB (5,744) | 383.8 MB (5,982) | +1.3% | |
| `packages/app/public` | 83.5 MB | 86.1 MB | +3.1% | |
| GitHub repository size | not kept (538 MB on Nov 9) | 3,126 MB | | Needs Eric |
| **Main chunk (min / gzip)** | 2,505 / 881 kB | 2,323 / 812 kB | **−7% / −8%** | 2,205 right after #1798, so **+5% since** |
| Main CSS | 759 kB | 771 kB | +1.6% | |
| All JS (min) | 8,580 kB | 8,829 kB | +2.9% | |
| Other large chunks (kB) | engine 516; chandy 461; ChandyDodge 396; render 367; openings 351 | 516; 461; 411; 367; 351 | flat | |
| PR bodies, median (lines / words) | 31 / 430; 5% over 40 | 27 / 390; none over 40 | −13% / −9% | |
| Decision notes | 189, 9,300 words a day, median 163 | 81, about 4,400 words a day, median 186 | **median +14%** | No feature reason; 5 over 250 words (2 before) |
| Area pages | 15,334 lines | 15,452 | +0.8% | |
| Remote branches | 284 | 238 (142 `stills/*`, 89 `claude/*`) | −16% | |

**Slowest 10 specs** (s, both projects; medians of the first 6 and the last 12 main runs of the period): boss-side 1,614 → 1,570; shop 1,168 → 1,410; silly-fit 1,303 → 1,310;
battle-tower-shared 985 → 1,095; battle-tower 951 → 1,011; two-boards 1,192 → 993; desktop-board 988 → 990; recluse 936 → 923; boss-challenge 752 →
801; boss-dock 766 → 789. One spec swings by half on the same code (shop 1,041 to 1,887), so shop's +21% is inside its noise. Slowest single tests: multiplayer:19 330 s,
desktop-board:722 300 s, town-chat-history:53 282 s (four minutes of it a real wait).

**Grew more than 10% without a feature reason:** the decision notes' median length only.

## Intermittent failures on main

Ten red runs of 43, 13 different tests. Two of the runs were town-tags and one was town-chat; the causes of the other seven are fixed.

- **Open, cause known:** `town-tags:86`. Someone else in the same town walks off or leaves between the test's two readings. On 1e80c82b it failed both tries;
  that run's re-run was still going at the time of writing.
- **Open, cause not known:** `town-chat:868`, once (run 52190265042, 536bdc13). Chat was turned on and none of the earlier lines came within 12 s. Not reproduced in
  186 tries. #1866 makes the test record what the chat asked, so read that the next time.
- **Open on PRs only:** `boss-powers:158` (Needs Eric).
- **Seen once on a PR, no fix found, quiet since:** `ranked-1v1:325` and `xp:385` (Dec 24-25). No action. `fairplay:74` (Dec 25) is probably fixed
  by e163f1197, which came in with sign-up (#1762) after it failed.
- **Already fixed:** tutorial-still tower (#1800, a real fault in the rooms' cards), dungeon-save:206 and :113 (#1832), boss-bubble:27 (#1833), battle-tower:225 (d5fc981e), friends:687
  (#1841), hidden-boss-room:137, friends:721 and tutorial-box crowd (#1856), boss-challenge:717 and quests:433 (#1859). On PRs: languages (#1783),
  tower-party:86 and :642, boss-result:339 and :408, welcome-chest:20, folio:103, squads-play:728, moo:270, town:910, silly-fit:137. Each fix's
  commit is on main and none has failed on main since.
- Dec 24's two "seen once": hidden-boss-room:137 came back on Dec 26 and is fixed; two-boards:70 hasn't come back.

## What Dec 24 proposed

- **Quick win 1, the build's 2-minute cap:** done (#1793) and it worked: on Dec 26 one slow machine was let go at 120 s (#1847's shard 3). The other 2,309 builds took 65 s at most.
- **Quick win 2, a cut shard keeps its record:** done (#1793). No shard has been cut in its tests since, so it's unproven in use.
- **Quick win 3, two jobs dropped:** done.
- **Quick win 4, the `full-e2e` label when a PR is ready:** in use. Shard-hours made obsolete by a later push fell from 48% to 40%.
- **Helper PR 1, champions on demand:** done (#1798): 2,505 → 2,205 kB.
- **Helper PR 2, two boards, Santa's match and trades on demand:** done (#1798). Santa's match keeps 2 kB in the main file on purpose.
- **Helper PR 3, town specs kept apart:** dropped by the director with numbers. No longer worth it.
- **Helper PR 4, 18 shards on main:** worth it now, at 20 and for PRs too (quick win 1).
- **Tutorials' walks, and their play tests on one project:** still open, no longer worth it.
- **Old branches and stills kept 7 days:** still open, still worth it (Needs Eric).
- **The 115 s wait in `dungeon-santa-arrival.spec.ts:483`:** still there. Worth it only when that file is next open: the planner already runs other tests beside it.
- **`ShopRoom.tsx` traced:** still open, small (Needs Eric).
- **Carried:** the migration checks stay until the boss migration closes. `desktop-board`'s time (990 s) is a guard test. I didn't re-check the town's measuring scripts or `claude/trailer-v2`.
