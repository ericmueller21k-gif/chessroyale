# Fix round: PR #1376 (test ladder), the review's findings

Effort xhigh (ranked, accounts, the server). Opus. Full lane. Runs alone. Push WIP at each real step.

The PR: branch `claude/test-ladder` (head 46921f4b), body `notes/pr-body-test-ladder.md`. The review: `notes/review-test-ladder.md`
(both on claude/director-notes). Fix on the same branch (`git fetch origin claude/test-ladder && git checkout -B claude/test-ladder
origin/claude/test-ladder`; merge `origin/main` in if it's behind; never rebase or force-push).

Fix all five:
1. The index for LEFT_OUT's new clause (`users_test_ladder`, partial, as the review gives it), plus a test that the plan is a search.
2. Nothing is recorded unless the switch is still on at the end (recordTestLadder and the dodge path return early; the INSERT guarded by
   the switch; return null, never throw). Refuse a second open test game (the one-game-at-a-time check). Tests: Off mid-game, then the
   game ends by flag / Win: no rank row, no conduct mark, no game row.
3. Other players can't see or feel the climbed rank: Squads' turn-order badge, the Weekly Cup's seed and public page, and the mode
   ratings' first seed treat the 1 v 1 row as missing while `test_ladder = 1`. A test per read.
4. An account that's no longer an admin with the switch on is switched off (and reset) before it queues.
5. The audit table: the stale-session and Origin checks on the POST routes; the PR body says POST. Test-ladder games and dodges stay
   out of the ops counts (gamesPlayed, ranked.dodge, ranked.leave).

Update the PR body (`notes/pr-body-test-ladder.md`: add a "Review round" section, changed checks old -> new) and the decision note.
Run the server unit tests and the ranked-1v1 spec's test-ladder test locally. Then report to the director,
session_01JuCWRsjucXVmvWfxQAC7Dn, by send_message. `node scripts/impact.mjs --since <46921f4b>` before pushing. Read
notes/briefs/rules-common.md first. Commit messages end only with your Claude-Session line. American English.
