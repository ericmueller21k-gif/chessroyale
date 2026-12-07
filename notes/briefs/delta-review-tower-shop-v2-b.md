# Delta review: PR #1318, tower shop v2 phase B, the review's fixes (06ea9965..4b8e41d1)

Model Opus, effort **xhigh**, read-only (no pushes to the PR branch). Time box about 35 minutes.
PR: https://github.com/ericmueller21k-gif/chessroyale/pull/1318, branch `claude/tower-shop-v2-b`, head 4b8e41d1.
Read: the review `notes/review-tower-shop-v2-b.md`, the fix brief `notes/briefs/tower-shop-v2-b-fixes.md` (the director's calls), and
the fix round's list `notes/fixes-1318.md`, all on `claude/director-notes`. The diff: `git diff 06ea9965 4b8e41d1`.

## Look hardest at
1. Each finding (M1, m1-m6, nits) fixed at its cause, with a test that fails without it. M1 especially: every boss's `everyTurn` still
   runs on a quiet turn, no power slips through it, and Hush can neither be spent on nothing nor wait forever.
2. What the fixes could break: `chargeTurn` (m4) on every path that re-deals a turn, solo and the room, the team bank, the Dice Block's
   existing tests; `BossRules.calm` and `warned` (m5) on the five bosses it touched; `met.queens` counted at a counted end only, never
   twice, and never lost on a free leave (m1); m2's give-back in the leave's batch, exactly once, never a rolled Dice Block.
3. The test sweep: the slot-only counter helper doesn't hide a real bug (Extra Life's own tests still deal it); the changed checks
   (list in notes/fixes-1318.md) are sound. No guard test of Eric's rules may change.
4. Screens: `notes/assets/tower-shop-v2/fixes-1318-*.png` at every key size; nothing hidden or shifting; text per docs/rules/writing.md.

## Output
Write `notes/delta-review-tower-shop-v2-b.md` on `claude/director-notes` (`git pull --rebase` first): a verdict line (MERGE / MERGE AFTER
FIXES / BLOCK), then findings ranked Blocker, Major, Minor, each with file:line, the failing case and the fix. Push it, then end with a
short report.
