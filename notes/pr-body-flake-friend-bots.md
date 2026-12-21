# The friends list asks again: one dropped request no longer leaves the page on "Loading…"

**The flake** (main 910c4be8, run 50915148203, desktop): `friends.spec.ts:252`, "friend bots", expected 8 rows and got 0.

**The cause is in the game.** The failed attempt's page snapshot shows the Friends page still on "Loading…" after 5 s, with Daily Quests
lit, so the account had loaded and only `GET /api/friends` hadn't. The app asked for the list once per account: a request lost on the way
left a player on "Loading…" until something new arrived for them. Only the retry's trace was kept, so what lost the request isn't known.

**What changed**
- The account's first friends list is asked for a second time by itself after 400 ms, as the profile is (`friends.ts`).
- Both failing, the page says why, with Try again (Profile's `AccountTrouble`), and so it does when the account itself didn't load. While
  a list is on screen it's also asked for again each minute.
- The request goes through `api()`: one with no answer is given up after 15 s, and the site's gate is recognized.

**Players see**
- Friends, when the list can't load: a message and Try again in place of "Loading…" for good. New text: "HunChess couldn't load your
  friends just now. Please try again." The offline and signed-out lines are the Profile's.

**Tests** (none changed or removed)
- New in `e2e/friends.spec.ts`, phone and computer: the first request dropped, then the server failing. Fails on the old build in both.
- New in `packages/app/test/friends.test.ts`: two unit tests of the same.
- 20 runs in a row on both projects, no retries, for "friend bots" and the new test: 80 of 80 passed.
- The old build never failed on its own in 24 local tries, so the proof is the dropped request, not a repeat of CI's failure.

Still possible: a request that hangs (no answer at all) shows "Loading…" for up to 15 s before the second try, longer than the test's 5 s.

Lane: targeted. `docs/decisions/2026-12-21-friends-list-asks-again.md`; a lesson added.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtni4mNutA3j1iRyG5
