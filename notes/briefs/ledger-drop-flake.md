# Fix a flaky server unit test: the boss battle's token drop (Opus, effort xhigh: the ledger, tokens)

On Dec 8 the `unit` job on #1332 (head e83e1909, a change to an e2e spec only; the same test passed on its parent e9bfce55) failed once:
`packages/server/test/ledger-do.test.ts` > "an online boss battle's token drop …" > "a room that stops after writing the drop and before
storing that it did drops nothing more when it plays on; the same code's next match drops again", at line 193:
`expect(tokens()).toBe(2)` got 1 (the second match under the same code dropped nothing, or not yet). Run 48026781549, job 147341322415.

Find the cause, then fix it (CLAUDE.md "Fix the cause"). First decide which it is: (a) the game: a second match under the same code
can, depending on timing (fake timers, `vi.setSystemTime(Date.now() + 60_000)`, `startedAt`), get the first match's drop key
`drop:<code>:<match start>:<ledger id>` and so never drop: a real token lost for a player; or (b) the test: `second.ring(() => phase()
=== "results")` returns before the background result write (`rt.settle()`) lands the drop. If (a), fix lobby-do.ts so each match's key
is its own, and say how often a real player would hit it. If (b), wait for what the test means (the result saved), never loosen the
count. Run the test many times (e.g. 200 with `--repeat`/a loop, or with its timing pinned) before and after, and give the counts.

Branch `claude/ledger-drop-flake` from main. A short decision note. Run `node scripts/impact.mjs --diff` before pushing. Lane: full if the
game changes (money), targeted if only the test. PR body in `notes/pr-body.md` on your branch. Push, send_message to
session_01JuCWRuPpvjpkJLcU3sM3cR, stop. Don't open a PR. Commits end with only `Claude-Session: <your session URL>`. American English.
