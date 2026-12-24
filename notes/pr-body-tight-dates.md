# When the day turns, and a phone's wrong clock

Found by moving the clock before New Year (tight job 11). **Lane: full** (quests, XP pay, the streak's day): a second reader before it merges.

**What changed**
- Quests are never dealt backward (`server/quests.ts`). A game that ended before 08:00 UTC and was paid after it dealt the old day again, so quests left the list or an extra one came. A later day's deal now stands. Of two deals at the same moment, one goes in and the other reads again.
- A 1 v 1 is paid for the day it ended (`duel-do.ts`), as raids and Squads already are, even when it's saved after the turn.
- Home left open past the turn reads the new day's quests by itself, 1 to 10 seconds after it, or at once when a phone that slept through it is back in view.
- Friends' invites and the leave lockouts end when the server's do on a phone whose clock is wrong. `/api/friends` and, with a lockout only, `/api/me` carry the server's time (`now`).

**What players see**
- The quests list no longer changes backward around the day's turn, and the pop-up no longer stays on "New quests in 1m" with yesterday's quests.
- On a phone with a wrong clock, invites and "1 v 1 opens in 19:58" show the true time left.
- No words, sizes or places changed, so there is no key-sizes sheet.

**Checks changed**
- `golden/me-answers.txt` (guards `/api/me` letter for letter): two accounts with a lockout gain one line each, `"now": 1797885000000`. Nothing else in it changed.
- `duel-do.test.ts`: the rig's `play` can save a game later than it ended. No old expectation changed.
- `friends.test.ts`: the stubbed answer now carries `now`. No old expectation changed.
- New: three tests in `quests.test.ts`, two in `e2e/quests.spec.ts`, and one each in `duel-do.test.ts`, `friends.test.ts`, `account-load.test.ts` and `quests-gap.test.ts`.
- None removed.

**Proof**
- On the old code the new quests, 1 v 1, invite and e2e tests fail. The lockout and countdown tests cover new functions and weren't run on it. The deleted-account test passes on both.
- Full typecheck passes, and so do the unit files around the change. The new e2e tests pass on phone and computer. The whole suite is CI's to run.

Note: `docs/decisions/2026-12-24-days-turn.md`. Area pages: accounts, ranked.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRt8wDRNTS1nxKTU67k
