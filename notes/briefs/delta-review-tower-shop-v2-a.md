# Delta review: PR #1316, tower shop v2 phase A, the review's fixes

Model Opus, effort **xhigh**, read-only (no pushes to the PR branch). Full lane: tickets and stored data. Time box about 30 minutes.
PR: https://github.com/ericmueller21k-gif/chessroyale/pull/1316, branch `claude/tower-shop-v2-a`. Review only `git diff f3f74b7f 8cee643a`
(the fixes commit 3f5285e3). The first review: `notes/review-tower-shop-v2-a.md`; the fix brief: `notes/briefs/tower-shop-v2-a-fixes.md`
(both on `claude/director-notes`). CI on 8cee643a: the full suite, 0 failed, 0 flaky.

## Check
1. Each finding (M1, m1 to m4, call 3, the nits) is fixed at its cause, with a test that fails without the fix.
2. **What the fixes could break:** `Fight.with` (old saved fights without it; a guest who left the room; the mark cleared on every end:
   `partyFloorWrite`, `settleStale`, a free leave); the new partial index `tower_runs_guests` (its SQL, that the guards use it, D1 creates
   it on existing databases); `tower_shop.floor` (existing rows read NULL); `startTowerFloor` refusing while another floor of yours is
   under way (can a player get stuck: a room that ended without writing, a stale copy?); the solo roll moved into the end's batch (a
   retry or a reload doesn't roll twice); the refused unused refresh (409) and "No new items".
3. The two tests the helper changed (the buy race, the e2e refresh): the new versions still test what the old ones meant to.
4. The gap left open (decision note, call 11: a party START doesn't check members' solo floors under way): say how big it is. The
   director plans it for phase B.

## Output
Write `notes/delta-review-tower-shop-v2-a.md` on `claude/director-notes` (`git pull --rebase` first): a verdict line (MERGE / MERGE
AFTER FIXES / BLOCK), then findings ranked Blocker, Major, Minor, each with file:line, the failing case and the fix. Push it, then end
with a short report.
