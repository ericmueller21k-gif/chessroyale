# Back on the page after a sleep: the 50 v 50 and Squads ask for the match afresh, so the clock is right

**The problem.** A phone's own clock can stop while it sleeps. The app then took a message that had waited for it as just sent, and the turn's clock was wrong by that wait.

**What changed**
- 50 v 50 and boss raids: shown again after more than 5 s hidden in a live match, the page asks for the turn on a second socket, made beside the first. It takes over at its first word, so the server never sees the player leave.
- Squads: the page sends its `sync` on the socket it has.
- What waited for the page while it was hidden never sets the clock.
- At most one ask at a time. None when waiting for a match, finished, solo or in a tutorial.
- A turn sent again keeps the pick, a power-up's moves, the boss's strike and its time, and fair play's look-away count. Its messages are drawn as one.
- The numbers are `WAKE` in settings.ts. The 1 v 1 and auto chess share `link.ts` but don't ask for any of this.

**What a player sees**
- The right clock after a sleep.
- "Reconnecting…" waits 1.5 s after the page is shown again, in the 50 v 50, raids and Squads. A connection that is really down is therefore said up to 1.5 s later than before. No layout or text changed, so there are no stills.

**Measured**
- Browser test, 50 v 50, asleep as a turn began: main 2.07 to 2.10 s off (3 of 3 runs); this branch within the test's 0.25 s (6 of 6).
- Simulation with assumed delays, 10 to 40 s asleep, clocks over 0.2 s off in the 50 v 50 on wifi: 90% before, 0.3% after (LTE 3.2%, poor signal 17.2%). The "after" figures count only the late-message rule, not the fresh ask.
- **Not verified on a real phone:** whether a phone stops that clock with the socket still open.

**Lane:** targeted. CI runs every spec, because `net.ts` and `link.ts` reach every screen.

**Tests**
- New: `packages/app/test/wake-fresh.test.ts` (10), and two in `e2e/back-into-match.spec.ts` (50 v 50 on a phone and a computer, Squads on a phone). Both e2e tests fail on main's app code. The Squads one fails there on the missing `sync`, not on a wrong clock: its clocks were within 0.25 s on main too.
- All of `packages/app/test`: 5338 passed, 4 skipped. Typecheck passes. Not run here: the other e2e specs and the other packages' unit tests.
- A raid's strike and power-up are covered by a unit test, not in a browser.
- Changed checks, old → new: none.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRt4mBXR2VqpAxbUiSj
