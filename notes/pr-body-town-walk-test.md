# The town's walk test taps a clear square

Fixes main's red: its full run at d23634b24 had one flaky test, `town-street-render.spec.ts` "/town (Dec 7: the world engine …", on the computer.

**What a player sees:** nothing. Only a test changes.

**Cause:** the test asked once where to tap the square two south of the start. When one of the town's bots stands on it, there's no clear point to tap, so the answer was null. Measured here over 100 s: a bot covered it for 0.2 s on the computer, and on the phone one stopped on it for the last 29 s.

**Fix:** it taps the first of three squares that's clear, with the helper the other town tests use (`townTap`), and checks you get to that one.

**Changed check (old → new):** the walk by a tap: always 2 squares south of the start → the first clear one of 2 south, 2 south and 2 east, or 2 south and 2 west. That you arrive on the tapped square, and that the arrow key then walks you on, are still checked. It guards no rule in `docs/rules/eric.md` (that one is the lost-context test in the same file).

**Checked:** 8 of 8 on phone and computer, no retries; each square walked on its own; typecheck.

**Lane:** light.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
