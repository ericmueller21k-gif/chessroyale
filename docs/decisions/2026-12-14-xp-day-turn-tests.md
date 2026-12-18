# Tests that set quests wait out the XP day's turn (Dec 14)

#1415's run had `e2e/quests.spec.ts:430` time out on its first try. The try began at 07:59:58 UTC, 1.5 s before the XP day turned
(08:00 UTC, and Monday's week too). The test set its quests on Sunday, and the game's result landed on Monday, which dealt a new daily
and weekly. The game finished one of them, and its "Quest done!" card covered the Home button. xp-rewards had the same story on Nov 15
and a guard of its own, `oneXpDay`. It now lives in `e2e/helpers.ts`, and every quests test runs it first (within 6 minutes of the
turn, it waits the turn out and adds the wait to the test's time). Test-only, light lane.
