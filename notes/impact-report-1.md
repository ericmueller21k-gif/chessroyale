# The impact map: first helper report (Dec 6), the #1283 xhigh review

The helper: a read-only review, 11 min, $6.00, 71 steps, 14.6M tokens re-read. That's in line with the #1277 riders review, which took
10 min.

## What it used
- The area pages to read: battle-tower.md, and the bosses.md rules on engine-refused positions and bases.
- **The guard warning.** It flagged that `banners.test.ts` guards an Eric rule, which became finding 8; that check is usually missed.
- The full-lane hint.
- That `Hud.tsx` runs every e2e spec.

## What it missed or got wrong
1. **Who reads the changed data.** It follows imports, so it missed the fair-play guard reading tower floors (finding 7) and the party
   room's START (finding 1, the blocker). Both came from reading code.
2. **A noisy unit-test list:** 92 "direct" tests, with unrelated boss tests (alfil, birdie) starred.
3. **Its own files in the diff:** `--diff` counted untracked files, so the copied scripts showed up as part of the change.
4. **Other branches:** it found none, because it didn't fetch ("0 recent of 1 known").

## Time
- It runs in about 5 s.
- It saved about 10 min of finding pages, rules and guards; reading its long lists cost about 3 back. Net, about 7 min saved on an
  11-minute job.

## Worth it?
Yes for orientation and the guard warning. It doesn't replace reading the code, and the blocker came from reading code. Adjustments
proposed (a small job, Opus medium):
- (a) Star only the tests that import a changed module directly and are named after it; cap the starred list at 10.
- (b) `--diff` leaves out untracked files that are identical to origin/main, and the script's own files.
- (c) `--fetch` by default when the remote-branch list is older than a day.
- (d) A "readers" section: changed exported names (types, fields, functions) grepped across `packages/*/src`, so data consumers show
  (it would have pointed at fairplay-bosses.ts and squads-do.ts).

A second data point comes from the #1283 fix helper, which runs it before starting and with `--diff` before pushing.

## Second data point: the #1283 fix helper (xhigh build, 30 min, $15.45)
- **Plan run** (the 11 files the brief named): 5.5 s, 164 lines.
  - It found the right pages, the guard warning, the full lane, and a ★ test (`account-data.test.ts`) that turned out to need a change
    (the pinned columns).
  - It missed that the guard's code lives in `packages/anticheat/src/boss-guard.ts`, because `fairplay.md` calls it "core" and the map
    passed that on (a stale area page). It can't foresee a schema change.
- **`--diff`:** 4.4 s. Over the whole PR (44 files) it starred 107 unit tests, too many to act on, and it picked up an untracked
  scratch spec.
- **Net:** about 10 min saved for about 350 lines of output read.
- **Same lesson as the first data point:** good for orientation and guards, too noisy on tests, and blind to readers. Adjustments (a)
  to (d) stand. Add (e): `--diff` should list only what changed since the branch's last push (or `--since <sha>`), so a fix round
  isn't buried under the whole PR.
- **Doc fix:** `docs/areas/fairplay.md` says "core `boss-guard.ts`"; it's anticheat.

## Data point 3: the #1283 delta review (Dec 6, xhigh, read-only)
- Gave: the right area pages (battle-tower, fairplay, accounts) with line pointers; the `ACCOUNT_STORES` rule (sent it to check delete
  and download); the `banners.test.ts` guard; "admin.ts runs every spec"; no other branch touching the files.
- Missed: the room's step ask/answer flow (`playBoss`, `applyStep`) and the ledger's `applyOp` atomicity, which two findings hinged on;
  `TowerItem.tsx`, the chip's sibling that copies its logic without importing it (the review's major finding). Siblings by name or
  folder aren't in the map: adjustment (f) below.
- Noise: the unit-test list (44 direct, 397 via settings.ts) and the general lessons, too broad to use. Same as points 1 and 2.
- Time: about 5 s to run, about 10 min saved, about 2 min lost to noise.
- (f) For each changed file, list files in the same folder whose names share its stem (TowerItemChip ↔ TowerItem) as "siblings to
  check for the same logic".
