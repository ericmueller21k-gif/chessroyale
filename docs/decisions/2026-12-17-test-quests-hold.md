# The `?quests=` test switch holds its list across the XP day's turn (Dec 17)

PR #1448's run had `e2e/xp.spec.ts:467` show +470 XP for +170 on its first try (CI run 50003687151). The try began at 07:59:59 UTC,
a second before the XP day turned (08:00 UTC). The test's `?quests=` list was set on the old day; the game's result landed on the new
one, which dealt a third daily over the test's two. One account in six is dealt "Win a Boss Battle" there, and the won boss game paid
its 300 XP. Nothing is wrong for players: a new day's deal at a game's end is the design.
- It is the third spec caught this way (xp-rewards, Nov 15; quests.spec, Dec 14: [2026-12-14-xp-day-turn-tests.md](2026-12-14-xp-day-turn-tests.md)).
  Each time one spec got a guard (`oneXpDay`) that the next spec didn't call. Eric's rule (Nov 13): fix the cause, not add a checker.
- **The cause fixed:** the switch's route now sets its list held (`setTestQuests`'s `hold`, `packages/server/src/quests.ts`): nothing is
  dealt over it, whatever the day. Test servers only (`TEST_SWITCHES`); a player's quests are dealt exactly as before.
- A deal already under way when the list is set deals nothing over it either: its claim never takes a held row. (The first version
  missed this. `e2e/quests.spec.ts:323` and `:396`, run here before CI, showed six quests for three: the tests read their quests while
  the app sets them.)
- Tests: `packages/server/test/quests.test.ts`, "the test switch's hold" (the same game across the turn, held +170 and not held +470)
  and "a deal that read the account before the test switch's list was set".
- `oneXpDay` stays where a test's daily reward or streak needs one day; no spec was changed.
