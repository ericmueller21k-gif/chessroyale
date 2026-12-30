Title: The dock's line test waits until each width is drawn

Fixes the retry that turned main red (884a1ffcc, run 52694847615): `boss-dock.spec.ts:507`, phone, "Missed: a random move was picked (3 of 3)", 24 px
too wide. The fault was the test's. Nothing changes for players.

**Cause:** the test writes its lines straight into the dock, then goes from 410 to 390 px so the dock fits them. In the failing attempt no frame was
drawn between the two widths, so the dock saw no change. The line kept the fit of the one before until the dock's own 200 ms tick, and the test
measured it about 30 ms later. The game's own lines are fitted as they're drawn, before they show.

**Proof:** 410 px, the words and 390 px sent at once, 20 times each: 15 failed with the old waits (22 px here), 0 with the new one.

**Checks changed:** none. In `boss-dock.spec.ts:507` the waits changed: two frames → until the page has drawn that width, and one added at 410 px.
No time limit raised, no guard file touched.

**Tests:** the e2e typecheck; the test itself on the phone.
**Lane:** light (one spec and a decision note).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvRbsXWv4pDyWUX8u1
