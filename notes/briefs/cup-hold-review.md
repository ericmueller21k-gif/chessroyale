# Independent review: a Weekly Cup prize waits while its winner's case is open

Read-only review of `claude/anticheat-modes` at **941631e469baa1c77bdff76eebab62773b2c2fe5** (body: `notes/pr-body-anticheat-modes.md`; rules: `rules-common.md`,
CLAUDE.md, docs/areas/events.md and fairplay.md on that branch). Full lane: money, fair play, a stored column. Don't wait on CI. About 45 minutes.

Look for, with your own probes (branch `review/anticheat-modes`, not for merging):
1. **Money:** can any prize be paid twice, or to the wrong account? Two sign-offs at once, the cron beside a press, "Pay this prize anyway" beside the normal press, a retry after a failure
   halfway, an account deleted or banned between the page and the press, a tie, a prize with no winner.
2. **The hold:** a case opened or closed between the page and the press; a winner locked after payment; every level that should hold does, and nothing holds forever (a deep check that
   never answers; a winner whose games can't be read).
3. **Disqualification after a partial sign-off.** Today 2nd moves up and keeps 2nd's coins, no chest. The author is asked to pay the difference and the chest instead: say how
   you'd make that safe against paying twice.
4. **The new column** on a database that already has events in every state; the one-time setting of `unread`; schema load on real local D1 (`schema-fast.test.ts` rules, LIKE limits).
5. **The fault it fixes** (a game settled late counted as read): is the fix complete?
6. Nothing a player sees points at a winner under review: the event page, notes, the API's raw answer, the profile, emails, Discord.
7. Changed checks: each really is what the body says.

Verdict first (ship, ship after fixes, or stop), then findings by weight with file:line and how you proved each. To the director and to the author (session_01JuCWRvVwKi8PHCK3Q5ZajN).
Anything about a way to get coins that is open today goes by message only, never on a public branch.
